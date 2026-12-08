// Форма «Создать проект» (макет 14_r05c2): выпадающие списки участников по ролям.
// При выборе пользователя список пополняется новым пустым селектом; смена
// пользователя в уже заполненном селекте новых списков не создаёт.

import { api, ApiError, initials, requireUser, showError } from "/app.js";

const ROLE_LABELS = {
    PROJECT_MANAGER: "Менеджер",
    DEVELOPER: "Разработчик",
    TESTER: "Тестировщик",
};

const form = document.getElementById("projectForm");
const alertEl = form.querySelector(".alert");
const saveBtn = document.getElementById("saveBtn");
const groups = [...form.querySelectorAll(".role-group")];

let users = [];

const isTaken = (user) =>
    [...form.querySelectorAll("select.role-pick")]
        .some((s) => s.value === user.id);

function optionLabel(user, role) {
    return `${user.fullName} · ${ROLE_LABELS[role]}`;
}

function refreshOptions() {
    for (const select of form.querySelectorAll("select.role-pick")) {
        const role = select.closest(".role-group").dataset.role;
        const current = select.value;
        const available = users.filter((u) => u.id === current || !isTaken(u));

        select.replaceChildren(
            new Option("— выберите участника —", ""),
            ...available.map((u) => new Option(optionLabel(u, role), u.id)),
        );
        select.value = current;
    }
}

function removePick(select) {
    const box = select.closest(".role-picks");
    select.closest(".pick-row").remove();
    if (!box.querySelector(".pick-row")) addEmptyPick(box);
    refreshOptions();
}

function addEmptyPick(box) {
    const row = document.createElement("div");
    row.className = "pick-row";

    const select = document.createElement("select");
    select.className = "role-pick";
    select.addEventListener("change", () => {
        if (select.value) {
            if (select === box.lastElementChild?.querySelector("select"))
                addEmptyPick(box);
            refreshOptions();
        } else {
            removePick(select);
        }
    });

    row.append(select);
    box.append(row);
    refreshOptions();
}

function selectedMembers() {
    const members = [];
    for (const group of groups) {
        const role = group.dataset.role;
        for (const select of group.querySelectorAll("select.role-pick")) {
            if (!select.value) continue;
            const user = users.find((u) => u.id === select.value);
            if (user) members.push({ email: user.email, role });
        }
    }
    return members;
}

function repositoryName(url) {
    const tail = url.split(/[/:]/).filter(Boolean).pop() ?? "";
    return tail.replace(/\.git$/i, "") || "repository";
}

async function submit(event) {
    event.preventDefault();
    alertEl.hidden = true;
    saveBtn.disabled = true;

    const data = Object.fromEntries(new FormData(form));
    const members = selectedMembers();
    const request = { name: data.name.trim(), description: data.description.trim(), members };
    if (data.repoUrl.trim()) {
        request.repository = { name: repositoryName(data.repoUrl.trim()), url: data.repoUrl.trim() };
    }

    try {
        const { project } = await api("/projects", { method: "POST", body: request });
        sessionStorage.setItem(
            "bugtrack:createdProject",
            JSON.stringify({
                name: project.name,
                members: project.members.length,
                repository: project.repository?.url ?? null,
            }),
        );
        location.assign(`/project-created.html?id=${project.id}`);
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось создать проект");
        saveBtn.disabled = false;
    }
}

requireUser().then((me) => {
    if (!me) return;
    document.querySelector(".avatar").textContent = initials(me.fullName);
    form.addEventListener("submit", submit);

    if (me.isAdmin) {
        document.getElementById("roleChip").textContent = "Администратор";
        document.getElementById("roleChip").hidden = false;
        api("/users")
            .then(({ users: list }) => {
                users = list.filter((u) => u.id !== me.id);
                for (const group of groups) addEmptyPick(group.querySelector(".role-picks"));
            })
            .catch((e) => {
                showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить пользователей");
                saveBtn.disabled = true;
            });
    } else {
        showError(alertEl, "Создавать проекты может администратор");
        saveBtn.disabled = true;
    }
});
