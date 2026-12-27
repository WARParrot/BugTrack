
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
const uploads = [];
let project = null;
const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024;

async function uploadFile(file) {
    const body = new FormData();
    body.append("file", file, file.name);
    const res = await fetch("/api/files", { method: "POST", body, credentials: "same-origin" });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, data?.error ?? `Ошибка ${res.status}`);
    return data.attachment;
}

async function uploadPicked() {
    if (pickedFiles.length === 0) return [];
    uploads.length = 0;
    const alert = form.querySelector(".alert");
    for (const file of pickedFiles) {
        renderFiles();
        try {
            const attachment = await uploadFile(file);
            uploads.push(attachment);
        } catch (e) {
            uploads.push({ fileName: file.name, failed: true, error: e instanceof ApiError ? e.message : "Ошибка загрузки" });
        }
    }
    const failed = uploads.filter((u) => u.failed);
    if (failed.length > 0) {
        showError(alert, `Не удалось загрузить: ${failed.map((f) => f.fileName).join(", ")} — ${failed[0].error}`);
        return null;
    }
    return uploads;
}

function renderFiles() {
    attachList.replaceChildren();
    if (pickedFiles.length === 0) {
        attachList.hidden = true;
        return;
    }
    const parts = [];
    pickedFiles.forEach((file, i) => {
        const uploaded = uploads[i];
        const state = uploaded?.failed ? " ⚠ ошибка" : uploaded ? " ✓ загружен" : " … загрузка";
        parts.push(`${file.name} (${Math.round(file.size / 1024)} КБ)${state}`);
    });
    attachList.textContent = `Файлы: ${parts.join("; ")}`;
    attachList.hidden = false;
}

function pickFiles(files) {
    const tooLarge = [];
    for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
            tooLarge.push(file.name);
            continue;
        }
        pickedFiles.push(file);
    }
    if (tooLarge.length > 0) {
        const alert = form.querySelector(".alert");
        alert.hidden = false;
        alert.textContent = `Файлы больше ${MAX_FILE_SIZE_MB} МБ не прикреплены: ${tooLarge.join(", ")}`;
    }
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
        btn.hidden = !radio.checked;;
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
        const uploaded = await uploadPicked();
        if (uploaded === null) {
            createBtn.disabled = false;
            return;
        }

        const { ticket } = await api(`/projects/${project.id}/tickets`, {
            method: "POST",
            body: payload,
        });

        for (const attachment of uploaded) {
            await api(`/tickets/${ticket.id}/attachments/upload`, {
                method: "POST",
                body: { attachmentId: attachment.id },
            });
        }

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
    const repoCode = ctx.project.repository?.name?.toUpperCase();
    document.getElementById("projectField").value =
        repoCode ? `${repoCode} · ${ctx.project.name}` : ctx.project.name;

    if (ctx.role === "PROJECT_MANAGER" || ctx.role === "TESTER") {
        loadTickets(projectId)
            .then((tickets) => renderQueueSidebar(document.getElementById("sidebar"), tickets, projectId, ctx.me))
            .catch(() => {
            });
    }
});

