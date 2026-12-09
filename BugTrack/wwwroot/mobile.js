/* BugTrack мобильный слой: нижняя навигация + адаптивные правки.
 * Подключается после site.css на всех страницах. */
(function () {
  "use strict";

  var ICONS = {
    projects: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    queue: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
    archive: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg>',
    notifications: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    profile: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/></svg>'
  };

  function withProjectId(href) {
    var id = new URLSearchParams(location.search).get("id")
          || new URLSearchParams(location.search).get("projectId");
    return id ? href + "?id=" + encodeURIComponent(id) : href;
  }

  var TABS = [
    { key: "projects", label: "Проекты", href: "/projects.html", match: [/^\/projects\.html$/, /^\/new-project\.html$/, /^\/project\.html$/, /^\/participants\.html$/, /^\/repository-settings\.html$/] },
    { key: "queue", label: "Очередь", href: null, match: [/^\/queue\.html$/, /^\/ticket\.html$/, /^\/new-ticket\.html$/] },
    { key: "archive", label: "Архив", href: null, match: [/^\/archive\.html$/] },
    { key: "notifications", label: "Лента", href: "/notifications.html", match: [/^\/notifications\.html$/] },
    { key: "profile", label: "Профиль", href: "/profile.html", match: [/^\/profile\.html$/] }
  ];

  var path = location.pathname;
  var activeKey = null;
  for (var i = 0; i < TABS.length; i++) {
    if (TABS[i].match.some(function (re) { return re.test(path); })) { activeKey = TABS[i].key; break; }
  }
  if (!activeKey) return; // служебные страницы (confirm-экраны) — без таб-бара

  var queueHref = null, archiveHref = null;
  if (activeKey === "queue" || activeKey === "archive") {
    // на этих страницах ссылка ведёт на себя же (активная), соседнюю берём с тем же id
    var id = new URLSearchParams(location.search).get("id");
    queueHref = id ? "/queue.html?id=" + encodeURIComponent(id) : "/projects.html";
    archiveHref = id ? "/archive.html?id=" + encodeURIComponent(id) : "/projects.html";
  }

  var nav = document.createElement("nav");
  nav.className = "bottom-nav";
  nav.setAttribute("aria-label", "Основная навигация");
  TABS.forEach(function (t) {
    var href = t.href || (t.key === "queue" ? queueHref : archiveHref);
    var a = document.createElement("a");
    a.href = href || "/projects.html";
    a.className = "bn-item" + (t.key === activeKey ? " active" : "");
    a.innerHTML = ICONS[t.key] + '<span>' + t.label + '</span>';
    nav.appendChild(a);
  });
  document.body.appendChild(nav);

  // Service Worker: https-хостинг или локальная разработка
  var secureContext = location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname);
  if ("serviceWorker" in navigator && secureContext) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () { /* офлайн-режим необязателен */ });
    });
  }
})();
