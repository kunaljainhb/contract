(() => {
  "use strict";
  const STORAGE_KEY = "fnrc_sidebar_collapsed";
  const ICON_COLLAPSE = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/></svg>';
  const ICON_EXPAND = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m13 17 5-5-5-5"/><path d="m6 17 5-5-5-5"/></svg>';

  function initSidebar(sidebar) {
    const app = sidebar.closest(".app") || document.querySelector(".app");
    if (!app) return;

    sidebar.querySelectorAll(".sidebar-bottom").forEach(el => el.remove());

    sidebar.querySelectorAll(".nav-item, .nav-subitem").forEach(item => {
      if (!item.getAttribute("title")) {
        const text = (item.textContent || "").replace(/\s+/g, " ").trim();
        if (text) item.setAttribute("title", text);
      }
    });

    let footer = sidebar.querySelector(".sidebar-collapse-footer");
    if (!footer) {
      footer = document.createElement("div");
      footer.className = "sidebar-collapse-footer";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sidebar-collapse-btn";
      btn.id = "sidebar-collapse-toggle";
      footer.append(btn);
      sidebar.append(footer);
    }

    const toggleBtn = footer.querySelector(".sidebar-collapse-btn");

    function applyState(collapsed, persist) {
      app.classList.toggle("is-sidebar-collapsed", collapsed);
      const brandImg = sidebar.querySelector(".brand img");
      if (brandImg) {
        if (!brandImg.dataset.fullSrc) {
          brandImg.dataset.fullSrc = brandImg.getAttribute("src") || "";
        }
        const fullSrc = brandImg.dataset.fullSrc;
        brandImg.src = collapsed ? fullSrc.replace("fnrc-logo.png", "fnrc-logo-mark.png") : fullSrc;
      }
      toggleBtn.setAttribute("aria-expanded", String(!collapsed));
      toggleBtn.title = collapsed ? "Expand sidebar" : "Collapse menu";
      toggleBtn.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse menu");
      toggleBtn.innerHTML =
        '<span class="nav-icon">' + (collapsed ? ICON_EXPAND : ICON_COLLAPSE) + '</span>' +
        '<span class="sidebar-collapse-label">Collapse menu</span>';
      if (persist) {
        try { localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0"); } catch {}
      }
      window.dispatchEvent(new Event("resize"));
    }

    let initialCollapsed = false;
    try { initialCollapsed = localStorage.getItem(STORAGE_KEY) === "1"; } catch {}
    applyState(initialCollapsed, false);

    toggleBtn.addEventListener("click", () => {
      const next = !app.classList.contains("is-sidebar-collapsed");
      applyState(next, true);
    });

    sidebar.querySelectorAll(".nav-accordion-toggle").forEach(toggle => {
      toggle.addEventListener("click", event => {
        if (!app.classList.contains("is-sidebar-collapsed")) return;
        event.preventDefault();
        applyState(false, true);
        const details = toggle.closest(".nav-accordion");
        if (details) details.open = true;
      });
    });
  }

  document.querySelectorAll(".sidebar").forEach(initSidebar);
})();
