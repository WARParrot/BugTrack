// Рабочие экраны ролей (макеты 63_r21c3 «менеджер» и 64_r22c1 «разработчик»).
// URL: /role-workspace.html?id=<проект>&ticket=<тикет> — сводка по тикету для
// роли пользователя: свойства, действия роли и обсуждение в одном месте.

import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const alertEl = document.getElementById("alert");

const STATUS_LABELS = {
    OPEN: "OPEN",
    IN_PROGRESS: "IN PROGRESS",
    READY_FOR_REVIEW: "REVIEW",
    REOPENED: "REOPENED",
    CLOSED: "CLOSED",
    ARCHIVED: "ARCHIVED",
};

const PRIO_CODES = {
    CRITICAL: "P1",
    HIGH: "P2",
    MEDIUM: "P3",
    LOW: "P4",
};

const ROLE_WS_LABELS = {
    PROJECT_MANAGER: "менеджера",
    DEVELOPER: "разработчика",
    TESTER: "тестировщика",
};

const PRIO_LABELS = {
    CRITICAL: "P1",
    HIGH: "P2",
    MEDIUM: "P3",
    LOW: "P4",
};

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function wsButton(label, primary, onClick) {
    const btn = el("button", primary ? "btn btn-primary" : "btn", label);
    btn.type = "button";
    btn.addEventListener("click", onClick);
    return btn;
}

async function runAction(btn, fn) {
    btn.disabled = true;
    try {
        await fn();
        location.reload();
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось выполнить действие");
        btn.disabled = false;
    }
}

initProjectPage().then(async (ctx) => {
    if (!ctx) return;
    const { me, project, role } = ctx;
    const params = new URLSearchParams(location.search);
    const ticketId = params.get("ticket");
    const projectId = project.id;

    if (role !== "PROJECT_MANAGER" && role !== "DEVELOPER" && role !== "TESTER") {
        showError(alertEl, "Рабочий экран доступен менеджеру, разработчику и тестировщику");
        return;
    }

    document.getElementById("backLink").href = `/queue.html?id=${projectId}`;
    document.querySelector("h1").textContent = `Рабочий экран ${ROLE_WS_LABELS[role] ?? role}`;

    try {
        const tickets = await loadTickets(projectId);
        renderQueueSidebar(document.getElementById("sidebar"), tickets, projectId, me, ticketId);
    } catch {
        // боковая панель второстепенна
    }

    let ticket;
    let events = [];
    try {
        ({ ticket } = await api(`/tickets/${ticketId}`));
        ({ events } = await api(`/tickets/${ticketId}/events`));
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить тикет");
        return;
    }

    renderSummary(ticket, role);
    renderActions(ticket, role, me);
    renderComments(ticket, role, me);
    bindCommentForm(ticketId);
});

function renderSummary(ticket, role) {
    document.title = `${ticket.id.slice(0, 8).toUpperCase()} · Рабочий экран · BugTrack`;
    document.getElementById("wsMeta").textContent = `Проект · ${ticket.id.slice(0, 8).toUpperCase()}`;
    document.getElementById("wsTitle").textContent = ticket.title;

    const reviewer = role === "TESTER"
        ? null
        : `Проверяет: ${ticket.reviewer?.fullName ?? "—"}`;
    document.getElementById("wsStatus").textContent = [
        `Статус: ${STATUS_LABELS[ticket.status] ?? ticket.status}`,
        `Приоритет: ${PRIO_CODES[ticket.priority] ?? ticket.priority}`,
        reviewer,
    ].filter(Boolean).join(" · ");

    const props = [
        `Исполнитель: ${ticket.assignee?.fullName ?? "не назначен"}`,
        `Автор: ${ticket.reporter.fullName}`,
        `Дедлайн: ${ticket.deadline ? new Date(ticket.deadline).toLocaleDateString("ru-RU") : "—"}`,
        `Релиз: ${ticket.release?.version ?? "—"}`,
    ];
    if (role !== "PROJECT_MANAGER" && ticket.stepsToReproduce) {
        props.push(`Шаги: ${ticket.stepsToReproduce.split("\n")[0]}…`);
    }
    document.getElementById("wsProps").textContent = props.join(" · ");

    document.getElementById("wsCard").hidden = false;
}

function renderActions(ticket, role, me) {
    const actionsEl = document.getElementById("wsActions");
    actionsEl.replaceChildren();

    const openDetail = () => location.assign(`/ticket.html?id=${ticket.id}`);

    if (role === "PROJECT_MANAGER") {
        if (ticket.status === "OPEN" || ticket.status === "REOPENED") {
            actionsEl.append(wsButton("Назначить исполнителя", true, () =>
                location.assign(`/pick-developer.html?id=${ticket.projectId}&ticket=${ticket.id}`)));
        }
        if (ticket.status !== "ARCHIVED") {
            actionsEl.append(wsButton("Изменить приоритет", false, () =>
                location.assign(`/pick-priority.html?id=${ticket.projectId}&ticket=${ticket.id}`)));
            actionsEl.append(wsButton("Установить дедлайн", false, openDetail));
        }
        if (ticket.status === "CLOSED") {
            actionsEl.append(wsButton("В архив", false, () =>
                runAction(actionsEl.lastChild, () =>
                    api(`/tickets/${ticket.id}/archive`, { method: "POST" }))));
        }
    }

    if (role === "DEVELOPER" && ticket.assignee?.id === me.id) {
        if (ticket.status === "OPEN" || ticket.status === "REOPENED") {
            actionsEl.append(wsButton("Взять в работу", true, () =>
                runAction(actionsEl.querySelector(".btn-primary"), () =>
                    api(`/tickets/${ticket.id}/take`, { method: "POST" }))));
        }
        if (ticket.status === "IN_PROGRESS") {
            actionsEl.append(wsButton(ticket.mergeRequestUrl ? "Изменить MR" : "Прикрепить MR", false, () =>
                location.assign(`/attach-mr.html?id=${ticket.projectId}&ticket=${ticket.id}`)));
            actionsEl.append(wsButton("Передать на проверку", true, async () => {
                const btn = actionsEl.querySelector(".btn-primary");
                if (!ticket.mergeRequestUrl) {
                    location.assign(`/attach-mr.html?id=${ticket.projectId}&ticket=${ticket.id}&submit=1`);
                    return;
                }
                await runAction(btn, () => api(`/tickets/${ticket.id}/submit-fix`, {
                    method: "POST", body: { url: ticket.mergeRequestUrl },
                }));
                location.assign(`/fix-sent.html?id=${ticket.projectId}&ticket=${ticket.id}`);
            }));
        }
    }

    if (role === "TESTER") {
        if (ticket.status === "READY_FOR_REVIEW") {
            if (ticket.reviewer?.id !== me.id) {
                actionsEl.append(wsButton("Проверить", false, () =>
                    runAction(actionsEl.querySelector(".btn"), () =>
                        api(`/tickets/${ticket.id}/start-review`, { method: "POST" }))));
            }
            actionsEl.append(wsButton("Вернуть на доработку", false, () =>
                openReworkModal(ticket)));
            actionsEl.append(wsButton("Выбрать релиз", false, () =>
                location.assign(`/pick-release.html?id=${ticket.projectId}&ticket=${ticket.id}`)));
            actionsEl.append(wsButton("Подтвердить исправление и закрыть", true, () =>
                runAction(actionsEl.querySelector(".btn-primary"), async () => {
                    await api(`/tickets/${ticket.id}/close`, { method: "POST" });
                    location.assign(`/fix-confirmed.html?id=${ticket.projectId}&ticket=${ticket.id}`);
                })));
        }
    }

    actionsEl.append(wsButton("Открыть тикет", false, openDetail));
}

function openReworkModal(ticket) {
    const backdrop = document.getElementById("modalBackdrop");
    const card = document.getElementById("modalCard");
    const form = document.createElement("form");
    form.innerHTML = `
        <h2>Вернуть на доработку</h2>
        <p class="muted">Укажите, что нужно исправить — исполнитель получит уведомление.</p>
        <div class="alert" role="alert" hidden></div>
        <textarea name="reason" maxlength="2000" required
                  placeholder="Например: исправление не решает проблему"></textarea>
        <div class="modal-actions">
            <button type="submit" class="btn btn-primary">Вернуть на доработку</button>
            <button type="button" class="btn" data-close>Отмена</button>
        </div>`;

    form.querySelector("[data-close]").addEventListener("click", () => { backdrop.hidden = true; });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const alertEl = form.querySelector(".alert");
        const btn = form.querySelector("button[type=submit]");
        btn.disabled = true;
        try {
            const reason = new FormData(form).get("reason").trim();
            await api(`/tickets/${ticket.id}/reopen`, { method: "POST", body: { reason } });
            backdrop.hidden = true;
            location.assign(`/ticket-returned.html?id=${ticket.projectId}&ticket=${ticket.id}`);
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось вернуть тикет");
            btn.disabled = false;
        }
    });

    card.replaceChildren(form);
    backdrop.hidden = false;
}

function bindCommentForm(ticketId) {
    const form = document.getElementById("wsCommentForm");
    const text = document.getElementById("wsCommentText");
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const alertEl = form.querySelector(".alert");
        const button = form.querySelector("button[type=submit]");
        alertEl.hidden = true;
        button.disabled = true;
        try {
            await api(`/tickets/${ticketId}/comments`, { method: "POST", body: { text: text.value } });
            text.value = "";
            location.reload();
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось отправить комментарий");
            button.disabled = false;
        }
    });
}

function renderComments(ticket, role, me) {
    const commentsEl = document.getElementById("wsComments");
    const flat = [];
    for (const root of ticket.comments ?? []) {
        flat.push(root);
        for (const reply of root.replies ?? []) flat.push(reply);
    }
    document.getElementById("wsCommentCount").textContent = String(flat.length);

    commentsEl.replaceChildren();
    if (flat.length === 0) {
        commentsEl.append(el("p", "muted", "Комментариев пока нет."));
        return;
    }
    const canModerate = role === "PROJECT_MANAGER" || me.isAdmin;
    for (const c of flat.slice(-5).reverse()) {
        const card = el("div", "ws-comment");
        const head = el("p", "comment-head");
        head.append(el("span", "comment-author", c.author.fullName));
        head.append(el("span", null, ` · ${new Date(c.createdAt).toLocaleDateString("ru-RU")}`));

        const mine = c.author.id === me.id;
        if (ticket.status !== "ARCHIVED" && (mine || canModerate)) {
            const del = el("button", "btn btn-danger comment-delete", "Удалить");
            del.type = "button";
            del.addEventListener("click", () => openDeleteCommentModal(ticket, c));
            head.append(del);
        }

        card.append(head, el("p", "comment-text pre-wrap", c.text));
        commentsEl.append(card);
    }
    const openDetail = el("button", "btn", "Все комментарии");
    openDetail.type = "button";
    openDetail.addEventListener("click", () => location.assign(`/ticket.html?id=${ticket.id}`));
    commentsEl.append(openDetail);
}

function openDeleteCommentModal(ticket, comment) {
    const backdrop = document.getElementById("modalBackdrop");
    const card = document.getElementById("modalCard");
    const form = document.createElement("form");
    form.innerHTML = `
        <h2>Удалить комментарий?</h2>
        <p class="muted">Автор: ${comment.author.fullName}. Комментарий будет удалён безвозвратно.</p>
        <div class="alert" role="alert" hidden></div>
        <p class="comment-text pre-wrap modal-comment-text"></p>
        <div class="modal-actions">
            <button type="submit" class="btn btn-danger">Удалить комментарий</button>
            <button type="button" class="btn" data-close>Отмена</button>
        </div>`;
    form.querySelector(".modal-comment-text").textContent = comment.text;

    form.querySelector("[data-close]").addEventListener("click", () => { backdrop.hidden = true; });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const alertEl = form.querySelector(".alert");
        const btn = form.querySelector("button[type=submit]");
        btn.disabled = true;
        try {
            await api(`/tickets/${ticket.id}/comments/${comment.id}`, { method: "DELETE" });
            backdrop.hidden = true;
            location.reload();
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось удалить комментарий");
            btn.disabled = false;
        }
    });

    card.replaceChildren(form);
    backdrop.hidden = false;
}
