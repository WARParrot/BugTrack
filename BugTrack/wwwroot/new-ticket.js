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

// Выбор приоритета (макет 61_r21c1): список P1–P4 в диалоге.
const PRIORITIES = [
    { code: "CRITICAL", label: "P1 · Критический" },
    { code: "HIGH", label: "P2 · Высокий" },
    { code: "MEDIUM", label: "P3 · Средний" },
    { code: "LOW", label: "P4 · Низкий" },
];

function currentPriority() {
    return PRIORITIES.find((p) => p.code === document.getElementById("priority").value) ?? PRIORITIES[1];
}

function renderPriorityPicker() {
    const chosen = document.getElementById("priority").value;
    const list = document.createElement("div");
    list.className = "assign-card pick-card";

    for (const p of PRIORITIES) {
        const row = document.createElement("div");
        row.className = "pick-row";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "priorityChoice";
        radio.value = p.code;
        radio.checked = p.code === chosen;
        radio.addEventListener("change", () => {
            for (const other of list.querySelectorAll(".pick-row")) {
                other.classList.toggle("selected", other.contains(radio) && radio.checked);
            }
        });

        const label = document.createElement("label");
        label.className = "pick-name";
        label.textContent = p.label;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-primary";
        const shortCode = { CRITICAL: "P1", HIGH: "P2", MEDIUM: "P3", LOW: "P4" }[p.code];
        btn.textContent = `Выбрать ${shortCode}`;
        btn.hidden = p.code !== chosen;
        radio.addEventListener("change", () => {
            btn.hidden = !radio.checked;
        });
        btn.addEventListener("click", () => {
            document.getElementById("priority").value = p.code;
            document.getElementById("priorityBtn").textContent = p.label;
            document.getElementById("modalBackdrop").hidden = true;
        });

        row.append(radio, label, btn);
        list.append(row);
    }
    return list;
}

document.getElementById("priorityBtn").addEventListener("click", () => {
    const card = document.getElementById("modalCard");
    card.replaceChildren(
        Object.assign(document.createElement("h2"), { textContent: "Выбрать приоритет тикета" }),
        Object.assign(document.createElement("p"), {
            textContent: "Приоритет является обязательным полем тикета.",
            className: "muted",
        }),
        renderPriorityPicker(),
    );
    document.getElementById("modalBackdrop").hidden = false;
});

document.getElementById("modalBackdrop").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.hidden = true;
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

