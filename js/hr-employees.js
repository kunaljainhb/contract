(() => {
  "use strict";

  const Store = window.FNRCAdminStore;
  const tbody = document.getElementById("hr-employees-body");
  if (!Store || !tbody) return;

  const search = document.getElementById("hr-emp-search");
  const statusFilter = document.getElementById("hr-emp-status");
  const syncBtn = document.getElementById("hr-sync-emp");

  function showToast(message) {
    let toast = document.getElementById("admin-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "admin-toast";
      toast.className = "admin-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
  }

  function statusBadge(label) {
    const color = /^(Inactive|Disabled)$/i.test(label) ? "red" : "green";
    const span = document.createElement("span");
    span.className = "badge " + color;
    span.textContent = label;
    return span;
  }

  let page = 1;
  const pageSize = 10;

  function paint() {
    const state = Store.load();
    const q = (search?.value || "").trim().toLowerCase();
    const sf = statusFilter?.value || "";
    const list = state.employees.filter(emp =>
      (!q || ((emp.id || "") + " " + (emp.name || "") + " " + (emp.email || "") + " " + (emp.createdDate || "")).toLowerCase().includes(q)) &&
      (!sf || (emp.status || "Active") === sf)
    );
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    page = Math.min(Math.max(1, page), totalPages);
    const pageItems = list.slice((page - 1) * pageSize, page * pageSize);

    tbody.replaceChildren();
    if (!pageItems.length) {
      const tr = tbody.insertRow();
      const td = tr.insertCell();
      td.colSpan = 5;
      td.className = "repository-empty";
      td.textContent = "No matching employee records.";
    } else {
      for (const emp of pageItems) {
        const tr = tbody.insertRow();
        tr.insertCell().textContent = emp.id || "—";
        tr.insertCell().textContent = emp.name || "—";
        tr.insertCell().textContent = emp.email || "—";
        tr.insertCell().textContent = emp.createdDate || "—";
        tr.insertCell().append(statusBadge(emp.status || "Active"));
      }
    }
    if (window.FNRCPagination) {
      const host = window.FNRCPagination.ensureHost(tbody);
      window.FNRCPagination.renderBar(host, list.length, page, pageSize, nextPage => {
        page = nextPage;
        paint();
      });
    }
  }

  if (search) search.oninput = () => { page = 1; paint(); };
  if (statusFilter) statusFilter.onchange = () => { page = 1; paint(); };
  if (syncBtn) {
    syncBtn.onclick = () => {
      const res = Store.syncEmployees("HR");
      showToast(res.added ? ("Synced " + res.total + " employees (" + res.added + " newly added).") : ("All " + res.total + " employees are up to date."));
      paint();
    };
  }

  paint();
})();
