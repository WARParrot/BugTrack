// Назначение исполнителя тикета (макеты 21_r07c3, 27_r09c3 и 45_r15c3).
// pick-developer.html   — список разработчиков проекта;
// assign-ticket.html    — подтверждение назначения выбранного разработчика.

import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const alertEl = document.getElementById("alert");

const params = new URLSearchParams(location.search);
const ticketId = params.get("ticket");

initProjectPage().then(async (ctx) => {
    if (!ctx) return;
    const { me, project } = ctx;

    if (ctx.role !== "PROJECT_MANAGER") {
        showError(alertEl, "Назначать исполнителя может менеджер проекта");
        return;
    }

    const queueUrl = `/queue.html?id=${project.id}`;
    document.getElementById("backLink").href = queueUrl;

    try {
        renderQueueSidebar(document.getElementById("sidebar"), await loadTickets(project.id), project.id, me, ticketId);
    } catch {
        // боковая панель второстепенна
    }

    if (document.getElementById("devList")) {
        await renderPickList(project);
    } else {
        await renderConfirm(project);
    }
});

async function renderPickList(project) {
    const statusHint = document.getElementById("pageHint");
    const devList = document.getElementById("devList");
    const pageTitle = document.getElementById("pageTitle");

    try {
        const { ticket } = await api(`/tickets/${ticketId}`);
        pageTitle.textContent = `Назначить исполнителя · ${ticket.id.slice(0, 8).toUpperCase()}`;
        statusHint.textContent = `Тикет «${ticket.title}» · приоритет ${ticket.priority}`;

        const developers = project.members
            .filter((m) => m.role === "DEVELOPER")
            .map((m) => m.user);

        if (developers.length === 0) {
            statusHint.textContent = "В проекте нет разработчиков — сначала добавьте участников.";
            return;
        }

        devList.replaceChildren(...developers.map((dev) => devRow(dev, project, ticket)));
        devList.hidden = false;
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить тикет");
    }
}

function devRow(dev, project, ticket) {
    const row = document.createElement("div");
    row.className = "assign-row";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "developer";
    radio.value = dev.id;
    radio.checked = ticket.assignee?.id === dev.id;
    radio.addEventListener("change", () => {
        for (const other of devList.querySelectorAll(".assign-row")) {
            other.classList.toggle("selected", other.contains(radio) && radio.checked);
        }
    });

    const label = document.createElement("label");
    label.className = "assign-name";
    label.textContent = dev.fullName;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Назначить";
    btn.addEventListener("click", () => {
        location.assign(
            `/assign-ticket.html?id=${project.id}&ticket=${ticket.id}` +
            `&userId=${dev.id}&name=${encodeURIComponent(dev.fullName)}`,
        );
    });

    row.append(radio, label, btn);
    return row;
}

async function renderConfirm(project) {
    const devLine = document.getElementById("devLine");
    const ticketLine = document.getElementById("ticketLine");
    const confirmBtn = document.getElementById("confirmBtn");
    const userId = params.get("userId");
    const devName = params.get("name") ?? "Разработчик";

    try {
        const { ticket } = await api(`/tickets/${ticketId}`);
        devLine.textContent = devName;
        ticketLine.textContent =
            `Тикет ${ticket.id.slice(0, 8).toUpperCase()} «${ticket.title}» · приоритет ${ticket.priority}`;

        document.getElementById("cancelBtn").addEventListener("click", () => {
            location.assign(`/pick-developer.html?id=${project.id}&ticket=${ticketId}`);
        });

        confirmBtn.addEventListener("click", async () => {
            confirmBtn.disabled = true;
            try {
                await api(`/tickets/${ticketId}/assign`, { method: "POST", body: { userId } });
                location.assign(`/queue.html?id=${project.id}`);
            } catch (e) {
                showError(alertEl, e instanceof ApiError ? e.message : "Не удалось назначить исполнителя");
                confirmBtn.disabled = false;
            }
        });
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить тикет");
        confirmBtn.disabled = true;
    }
}
