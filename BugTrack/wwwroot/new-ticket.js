// Форма «Новый тикет» (макеты 09_r03c3 и 56_r19c2): создание тикета тестировщиком
// или менеджером. Боковая панель «Очереди» рендерится по образцу queue.html.
// Выбранные файлы вложений показываются списком; сами файлы на сервер пока
// не отправляются — вложения необязательны.

import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const form = document.getElementById("ticketForm");
const alertEl = document.getElementById("alert");
const createBtn = document.getElementById("createBtn");
const cancelBtn = document.getElementById("cancelBtn");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const attachList = document.getElementById("attachList");

const pickedFiles = [];
let project = null;

function renderFiles() {
    attachList.replaceChildren();
    if (pickedFiles.length === 0) {
        attachList.hidden = true;
        return;
    }
    attachList.textContent = `Выбрано файлов: ${pickedFiles.length} — `;
    pickedFiles.forEach((file, i) => {
        if (i > 0) attachList.append(", ");
        attachList.append(file.name);
    });
    attachList.hidden = false;
}

function pickFiles(files) {
    for (const file of files) pickedFiles.push(file);
    renderFiles();
}

dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
    }
});
dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("drag");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag"));
dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("drag");
    pickFiles(e.dataTransfer.files);
});
fileInput.addEventListener("change", () => {
    pickFiles(fileInput.files);
    fileInput.value = "";
});

async function submit() {
    alertEl.hidden = true;
    form.querySelector(".alert").hidden = true;
    createBtn.disabled = true;

    const data = Object.fromEntries(new FormData(form));
    const payload = {
        title: data.title.trim(),
        description: data.description.trim(),
        priority: data.priority,
    };
    if (data.steps.trim()) payload.stepsToReproduce = data.steps.trim();

    try {
        const { ticket } = await api(`/projects/${project.id}/tickets`, {
            method: "POST",
            body: payload,
        });
        location.assign(`/ticket-created.html?id=${project.id}&ticket=${ticket.id}`);
    } catch (e) {
        showError(form.querySelector(".alert"), e instanceof ApiError ? e.message : "Не удалось создать тикет");
        createBtn.disabled = false;
    }
}

form.addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
});

initProjectPage().then((ctx) => {
    if (!ctx) return;
    project = ctx.project;
    const projectId = project.id;
    const queueUrl = `/queue.html?id=${projectId}`;

    document.getElementById("backLink").href = queueUrl;
    cancelBtn.href = queueUrl;
    // Поле «Проект»: «КОД · Название» по образцу макета (код — имя репозитория).
    const repoCode = ctx.project.repository?.name?.toUpperCase();
    document.getElementById("projectField").value =
        repoCode ? `${repoCode} · ${ctx.project.name}` : ctx.project.name;

    if (ctx.role === "PROJECT_MANAGER" || ctx.role === "TESTER") {
        loadTickets(projectId)
            .then((tickets) => renderQueueSidebar(document.getElementById("sidebar"), tickets, projectId, ctx.me))
            .catch(() => {
                // боковая панель второстепенна — форма должна работать и без неё
            });
    }
});

