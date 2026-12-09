
import { api, ApiError, initials, requireUser, showError } from "/app.js";

const alertEl = document.getElementById("alert");
const subtitleEl = document.getElementById("subtitle");
const titleEl = document.getElementById("title");
const groupedList = document.getElementById("groupedList");
const groupedListRows = document.getElementById("groupedListRows");
const dayHeading = document.getElementById("dayHeading");
const readSection = document.getElementById("readSection");
const readRows = document.getElementById("readRows");
const emptyCard = document.getElementById("emptyCard");

const STATUS_LABELS = {
    OPEN: "OPEN",
    IN_PROGRESS: "IN PROGRESS",
    READY_FOR_REVIEW: "REVIEW",
    REOPENED: "REOPENED",
    CLOSED: "CLOSED",
    ARCHIVED: "ARCHIVED",
};

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

function daysAgo(value) {
    const date = new Date(value);
    return Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
}

function dayLabel(value) {
    const n = daysAgo(value);
    if (n === 0) return "Сегодня";
    if (n === 1) return "Вчера";
    return new Date(value).toLocaleDateString("ru-RU");
}

function timeLabel(value) {
    const date = new Date(value);
    const time = date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    const n = daysAgo(value);
    if (n === 0) return time;
    if (n === 1) return `Вчера ${time}`;
    return `${date.toLocaleDateString("ru-RU")} ${time}`;
}

function unreadWord(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return "непрочитанное";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 11 || mod100 > 14)) return "непрочитанных";
    return "непрочитанных";
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function openButton(notification) {
    const btn = el("button", "btn", "Открыть");
    if (!notification.ticket) {
        btn.disabled = true;
        return btn;
    }
    btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
            if (!notification.isRead) {
                await api(`/notifications/${notification.id}/read`, { method: "POST" });
            }
        } catch {
        }
        location.assign(`/ticket.html?id=${notification.ticket.id}`);
    });
    return btn;
}

function statusChip(notification) {
    if (!notification.ticket) return null;
    const status = notification.ticket.status;
    return el("span", `badge status-chip s-${status}`, STATUS_LABELS[status] ?? status);
}

function deleteButton(notification) {
    const btn = el("button", "btn notif-delete", "Удалить");
    btn.title = "Удалить уведомление";
    btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
            await api(`/notifications/${notification.id}`, { method: "DELETE" });
            rowOf(btn)?.remove();
            updateCounters();
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось удалить уведомление");
            btn.disabled = false;
        }
    });
    return btn;
}

function rowOf(node) {
    return node.closest("article, .event-row");
}

function updateCounters() {
    const unreadLeft = groupedListRows.querySelectorAll(".notif-row").length;
    const readLeft = readRows.querySelectorAll(".event-row").length;

    if (unreadLeft === 0) {
        groupedList.hidden = true;
        if (readLeft === 0) {
            subtitleEl.textContent = "Уведомлений нет.";
            emptyCard.hidden = false;
            titleEl.textContent = "Уведомления";
        } else {
            subtitleEl.textContent = "Непрочитанных уведомлений нет.";
            titleEl.textContent = "Уведомления · всё прочитано";
            readSection.hidden = false;
        }
        return;
    }
    subtitleEl.textContent = `${unreadLeft} ${unreadWord(unreadLeft)}`;
    titleEl.textContent = "Уведомления";
    dayHeading.textContent = dayLabel(new Date());
}

function unreadRow(notification) {
    const row = el("article", "notif-row unread");

    const avatar = el("span", "notif-avatar",
        notification.actor ? initials(notification.actor.fullName) : "?");
    row.append(el("span", "notif-dot"), avatar);

    const main = el("div", "notif-main");
    main.append(
        el("p", "notif-text", notification.message),
        el("p", "notif-time", timeLabel(notification.createdAt)),
    );
    row.append(main);

    const side = el("div", "notif-side");
    const chip = statusChip(notification);
    if (chip) side.append(chip);
    side.append(openButton(notification));
    side.append(deleteButton(notification));
    row.append(side);
    return row;
}

function readRow(notification) {
    const row = el("article", "event-row");
    const text = el("p", "event-text");
    text.append(
        el("span", null, notification.message),
        el("span", "event-time", ` · ${timeLabel(notification.createdAt)}`),
    );
    row.append(text, openButton(notification), deleteButton(notification));
    return row;
}

function render(notifications) {
    const unread = notifications.filter((n) => !n.isRead);
    const read = notifications.filter((n) => n.isRead);

    if (notifications.length === 0) {
        titleEl.textContent = "Уведомления";
        subtitleEl.textContent = "Здесь появятся события по вашим проектам.";
        emptyCard.hidden = false;
        return;
    }

    titleEl.textContent = unread.length === 0 ? "Уведомления · всё прочитано" : "Уведомления";
    subtitleEl.textContent = unread.length === 0
        ? "Непрочитанных уведомлений нет."
        : `${unread.length} ${unreadWord(unread.length)}`;

    if (unread.length > 0) {
        dayHeading.textContent = dayLabel(unread[0].createdAt);
        groupedListRows.replaceChildren(...unread.map(unreadRow));
        groupedList.hidden = false;
    }

    if (unread.length === 0 && read.length > 0) {
        readRows.replaceChildren(...read.map(readRow));
        readSection.hidden = false;
    }
}

const me = await requireUser();
if (me) {
    document.querySelector(".avatar").textContent = initials(me.fullName);
    const roleChip = document.getElementById("roleChip");
    if (me.isAdmin) {
        roleChip.textContent = "Администратор";
        roleChip.hidden = false;
    }

    try {
        const { notifications } = await api("/notifications");
        render(notifications);
    } catch (e) {
        subtitleEl.hidden = true;
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить уведомления");
    }
}
