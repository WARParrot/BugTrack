
import { api, ApiError, initProjectPage, showError } from "/app.js";
import { loadTickets, renderQueueSidebar } from "/queue-sidebar.js";

const alertEl = document.getElementById("alert");

initProjectPage().then(async (ctx) => {
    if (!ctx) return;
    const { me, project, role } = ctx;
    const ticketId = new URLSearchParams(location.search).get("ticket");

    if (role !== "PROJECT_MANAGER" && role !== "TESTER") {
        showError(alertEl, "Выбрать релиз может менеджер или тестировщик");
        return;
    }

    document.getElementById("backLink").href = `/ticket.html?id=${ticketId}`;

    try {
        renderQueueSidebar(document.getElementById("sidebar"), await loadTickets(project.id), project.id, me, ticketId);
    } catch {
    }

    try {
        const [{ ticket }, { releases }] = await Promise.all([
            api(`/tickets/${ticketId}`),
            api("/releases"),
        ]);

        document.getElementById("pageHint").textContent =
            `Тикет ${ticket.id.slice(0, 8).toUpperCase()} «${ticket.title}»` +
            (ticket.release ? ` · текущий релиз ${ticket.release.version}` : " · релиз не выбран");

        const list = document.getElementById("releaseList");
        const rows = [];

        if (ticket.release) {
            rows.push(releaseRow(
                { id: null, version: ticket.release.version, releasedAt: null },
                ticket,
                "Без релиза",
            ));
        }
        for (const r of releases) {
            if (ticket.release?.id === r.id) continue;
            rows.push(releaseRow(r, ticket, null));
        }

        if (rows.length === 0) {
            document.getElementById("pageHint").textContent +=
                " · доступных релизов пока нет";
        }

        list.replaceChildren(...rows);
        list.hidden = false;

        const me = await api("/auth/me");
        if (me.user.isAdmin) {
            bindNewReleaseForm();
            document.getElementById("newReleaseCard").hidden = false;
        }
    } catch (e) {
        showError(alertEl, e instanceof ApiError ? e.message : "Не удалось загрузить релизы");
    }
});

function bindNewReleaseForm() {
    const form = document.getElementById("newReleaseForm");
    form.querySelector("input[name=releasedAt]").value = new Date().toISOString().slice(0, 10);

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const alertEl2 = form.querySelector(".alert");
        const button = form.querySelector("button[type=submit]");
        alertEl2.hidden = true;
        button.disabled = true;
        try {
            const data = Object.fromEntries(new FormData(form));
            await api("/releases", {
                method: "POST",
                body: { version: data.version.trim(), releasedAt: data.releasedAt },
            });
            location.reload();
        } catch (e) {
            showError(alertEl2, e instanceof ApiError ? e.message : "Не удалось зарегистрировать релиз");
            button.disabled = false;
        }
    });
}

function releaseRow(release, ticket, customLabel) {
    const row = document.createElement("div");
    row.className = "assign-row";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "release";
    radio.value = release.version ?? "";
    radio.checked = customLabel === null;

    const label = document.createElement("label");
    label.className = "assign-name";
    if (customLabel) {
        label.textContent = customLabel;
        radio.checked = false;
    } else {
        const when = release.releasedAt ? new Date(release.releasedAt).toLocaleDateString("ru-RU") : null;
        label.textContent = `Релиз ${release.version}${when ? ` · ${when}` : ""}`;
    }
    radio.addEventListener("change", () => {
        for (const other of document.querySelectorAll("#releaseList .assign-row")) {
            other.classList.toggle("selected", other.contains(radio) && radio.checked);
        }
    });

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Закрепить";
    btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
            if (release.version) {
                await api(`/tickets/${ticket.id}/release`, {
                    method: "PUT",
                    body: { version: release.version },
                });
            }
            location.assign(`/ticket.html?id=${ticket.id}`);
        } catch (e) {
            showError(alertEl, e instanceof ApiError ? e.message : "Не удалось закрепить релиз");
            btn.disabled = false;
        }
    });

    row.append(radio, label, btn);
    return row;
}
