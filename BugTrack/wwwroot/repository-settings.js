// Настройки репозитория проекта (макет 62_r21c2).
// ?id=<projectId> — обязательный параметр; страница доступна менеджеру проекта.

import { api, ApiError, initials, initProjectPage, showError } from "/app.js";
import { isActive, loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const alertEl = document.getElementById("alert");
const form = document.getElementById("repoForm");
const nameInput = document.getElementById("repoName");
const urlInput = document.getElementById("repoUrl");
const connectedLine = document.getElementById("connectedLine");
const saveBtn = document.getElementById("saveBtn");

const ctx = await initProjectPage();
if (ctx) {
    const { me, project, role } = ctx;

    document.querySelector(".topbar .avatar").textContent = initials(me.fullName);
    document.getElementById("pageTitle").textContent = `Репозиторий проекта ${project.name}`;

    const back = () => location.assign(`/project.html?id=${project.id}`);
    document.getElementById("cancelBtn").addEventListener("click", back);

    if (role === "PROJECT_MANAGER") {
        nameInput.value = project.repository?.name ?? "";
        urlInput.value = project.repository?.url ?? "";
        if (project.repository) {
            connectedLine.textContent = `Подключённый источник: ${project.repository.url}`;
            connectedLine.hidden = false;
        }

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            alertEl.hidden = true;
            saveBtn.disabled = true;
            try {
                await api(`/projects/${project.id}/repository`, {
                    method: "PUT",
                    body: { name: nameInput.value.trim() || "repository", url: urlInput.value.trim() },
                });
                location.replace(`/project.html?id=${project.id}`);
            } catch (e) {
                showError(alertEl, e instanceof ApiError ? e.message : "Не удалось сохранить репозиторий");
                saveBtn.disabled = false;
            }
        });
    } else {
        showError(alertEl, "Управлять репозиторием может менеджер проекта");
        saveBtn.disabled = true;
        nameInput.disabled = true;
        urlInput.disabled = true;
    }

    try {
        renderQueueSidebar(
            document.getElementById("sidebar"),
            await loadTickets(project.id), project.id, me,
        );
    } catch {
        // боковая панель не критична для страницы
    }
}
