// Страница «Проект создан» (макет 37_r13c1): итоги сохранения нового проекта.
// Данные берутся из API по ?id=; краткая сводка сохраняется формой создания.

import { api, ApiError, initials, requireUser, showError } from "/app.js";

const alertEl = document.getElementById("alert");
const projectNameEl = document.getElementById("projectName");
const membersItem = document.getElementById("membersItem");
const repoItem = document.getElementById("repoItem");
const overviewLink = document.getElementById("overviewLink");
const participantsLink = document.getElementById("participantsLink");

const me = await requireUser();
if (me) {
    document.querySelector(".avatar").textContent = initials(me.fullName);
    if (me.isAdmin) {
        const roleChip = document.getElementById("roleChip");
        roleChip.textContent = "Администратор";
        roleChip.hidden = false;
    }

    const id = new URLSearchParams(location.search).get("id");
    if (!id) {
        location.replace("/projects.html");
    } else {
        try {
            const { project } = await api(`/projects/${id}`);
            projectNameEl.textContent = project.name;
            if (project.members.length > 1) membersItem.hidden = false;
            if (project.repository) {
                repoItem.hidden = false;
                repoItem.textContent = `Репозиторий подключён: ${project.repository.url}`;
            }
            overviewLink.href = `/project.html?id=${project.id}`;
            overviewLink.hidden = false;
            participantsLink.href = `/participants.html?id=${project.id}`;
            participantsLink.hidden = false;
        } catch (e) {
            if (e instanceof ApiError && e.status === 401) location.replace("/login.html");
            else showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить проект");
        }
    }
}
