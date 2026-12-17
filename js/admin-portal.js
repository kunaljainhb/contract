(() => {
  "use strict";

  const Store = window.FNRCAdminStore;
  const pageKey = document.body.dataset.adminPage;
  if (!Store || !pageKey) return;

  const ICONS = {
    edit: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    eye: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    power: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" x2="12" y1="2" y2="12"/></svg>',
    plus: '<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>'
  };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function showToast(message) {
    let toast = document.getElementById("admin-toast");
    if (!toast) {
      toast = el("div", "admin-toast");
      toast.id = "admin-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
  }

  function badge(label, tone) {
    const color = tone || (/^(Active|Approved|Success|Enabled)$/i.test(label) ? "green"
      : /^(Warning|Draft|Pending|Scheduled)$/i.test(label) ? "amber"
      : /^(Suspended|Inactive|Disabled|Failed)$/i.test(label) ? "red" : "blue");
    const span = el("span", "badge " + color, label);
    return span;
  }

  function iconBtn(label, iconHtml, onClick) {
    const btn = el("button", "icon-action");
    btn.type = "button";
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.innerHTML = iconHtml;
    btn.onclick = onClick;
    return btn;
  }

  function nextCode(list, prefix, pad = 3) {
    let max = 0;
    for (const item of list) {
      const m = String(item.id || "").match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return prefix + String(max + 1).padStart(pad, "0");
  }

  function downloadCsv(filename, headers, rows) {
    const esc = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const csv = [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function openModal({ title, subtitle, fields, initial = {}, submitLabel = "Save", onSubmit }) {
    let dialog = document.getElementById("admin-modal");
    if (!dialog) {
      dialog = el("dialog", "pdf-submit-dialog admin-dialog");
      dialog.id = "admin-modal";
      document.body.append(dialog);
    }
    dialog.replaceChildren();
    const form = el("form", "admin-modal-form");
    form.method = "dialog";

    const head = el("div", "admin-modal-head");
    const titleWrap = el("div");
    titleWrap.append(el("h2", "", title));
    if (subtitle) titleWrap.append(el("p", "admin-modal-sub", subtitle));
    const closeBtn = el("button", "icon-action admin-modal-close", "✕");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close dialog");
    closeBtn.onclick = () => dialog.close();
    head.append(titleWrap, closeBtn);

    const errorBox = el("p", "admin-modal-error");
    errorBox.setAttribute("role", "alert");
    errorBox.hidden = true;
    function setError(msg) {
      errorBox.textContent = msg || "";
      errorBox.hidden = !msg;
    }

    const grid = el("div", "form-grid admin-modal-grid");
    const inputs = {};
    fields.forEach((f, idx) => {
      const wrap = el("div", "form-field" + (f.full ? " full" : ""));
      const id = "admin-modal-field-" + idx;
      const lbl = el("label", "form-label", f.label + (f.required ? " *" : ""));
      if (f.type === "multicheck") {
        const selectedSet = new Set(Array.isArray(initial[f.name]) ? initial[f.name] : []);
        const box = el("div", "admin-multicheck");
        box.id = id;
        const cbs = [];
        for (const opt of f.options || []) {
          const item = el("label", "admin-multicheck-item");
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.value = opt;
          cb.checked = selectedSet.has(opt);
          cb.onchange = () => { item.classList.toggle("is-checked", cb.checked); setError(""); };
          item.classList.toggle("is-checked", cb.checked);
          item.append(cb, el("span", "", opt));
          cbs.push(cb);
          box.append(item);
        }
        inputs[f.name] = { getValue: () => cbs.filter(c => c.checked).map(c => c.value) };
        wrap.append(lbl, box);
        grid.append(wrap);
        return;
      }
      lbl.htmlFor = id;
      let ctrl;
      if (f.type === "select") {
        ctrl = el("select", "field-control");
        for (const opt of f.options || []) {
          const val = typeof opt === "string" ? opt : opt.value;
          const text = typeof opt === "string" ? opt : opt.label;
          ctrl.add(new Option(text, val));
        }
      } else if (f.type === "textarea") {
        ctrl = el("textarea", "field-control");
        ctrl.rows = f.rows || 4;
      } else {
        ctrl = el("input", "field-control");
        ctrl.type = f.type || "text";
        if (f.inputMode) ctrl.inputMode = f.inputMode;
        if (f.maxLength) ctrl.maxLength = f.maxLength;
      }
      ctrl.id = id;
      ctrl.name = f.name;
      ctrl.required = Boolean(f.required);
      if (f.placeholder) ctrl.placeholder = f.placeholder;
      if (f.readOnly) {
        ctrl.readOnly = true;
        ctrl.classList.add("hr-readonly");
      }
      ctrl.value = initial[f.name] ?? f.defaultValue ?? "";
      ctrl.addEventListener("input", () => setError(""));
      inputs[f.name] = ctrl;
      wrap.append(lbl, ctrl);
      grid.append(wrap);
    });

    const footer = el("div", "form-actions admin-modal-actions");
    const cancel = el("button", "secondary", "Cancel");
    cancel.type = "button";
    cancel.onclick = () => dialog.close();
    const save = el("button", "primary", submitLabel);
    save.type = "submit";
    footer.append(cancel, save);

    form.noValidate = true;
    form.append(head, grid, errorBox, footer);
    form.onsubmit = event => {
      event.preventDefault();
      setError("");
      const values = {};
      for (const [k, ctrl] of Object.entries(inputs)) {
        values[k] = typeof ctrl.getValue === "function" ? ctrl.getValue() : ctrl.value.trim();
      }
      if (onSubmit(values, setError, dialog) !== false) dialog.close();
    };
    dialog.append(form);
    dialog.showModal();
  }

  function openConfirmModal({ title, message, confirmLabel = "Confirm", onConfirm }) {
    let dialog = document.getElementById("admin-confirm-dialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "admin-confirm-dialog";
      dialog.className = "admin-dialog";
      document.body.append(dialog);
    }
    dialog.replaceChildren();
    const box = el("div", "admin-modal-form");
    const head = el("div", "admin-modal-head");
    head.append(el("h2", "", title));
    const closeX = el("button", "icon-btn", "×");
    closeX.type = "button";
    closeX.setAttribute("aria-label", "Close");
    closeX.onclick = () => dialog.close();
    head.append(closeX);

    const copy = el("p", "admin-modal-sub", message);
    copy.style.margin = "0";
    copy.style.color = "var(--ink)";

    const footer = el("div", "form-actions admin-modal-actions");
    const cancel = el("button", "secondary", "Cancel");
    cancel.type = "button";
    cancel.onclick = () => dialog.close();
    const confirmBtn = el("button", "primary", confirmLabel);
    confirmBtn.type = "button";
    confirmBtn.onclick = () => {
      dialog.close();
      if (typeof onConfirm === "function") onConfirm();
    };
    footer.append(cancel, confirmBtn);
    box.append(head, copy, footer);
    dialog.append(box);
    dialog.showModal();
  }

  function renderPagination(host, total, page, pageSize, onPage) {
    if (!host) return;
    if (window.FNRCPagination?.renderBar) {
      window.FNRCPagination.renderBar(host, total, page, pageSize, onPage);
      return;
    }
    host.replaceChildren();
    const size = Math.max(1, Number(pageSize) || 10);
    const totalCount = Math.max(0, Number(total) || 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / size));
    const current = totalCount ? Math.min(Math.max(1, page), totalPages) : 1;
    const start = totalCount ? (current - 1) * size + 1 : 0;
    const end = totalCount ? Math.min(totalCount, current * size) : 0;

    const bar = el("div", "admin-pagination");
    const summary = el("span", "admin-pagination-summary");
    summary.innerHTML = "Showing <strong>" + start + "</strong> to <strong>" + end + "</strong> of <strong>" + totalCount + "</strong> entries";
    bar.append(summary);
    const btns = el("div", "admin-page-btns");

    const prev = el("button", "admin-page-btn admin-page-nav");
    prev.innerHTML = '<span aria-hidden="true">&#8249;</span> Previous';
    prev.type = "button";
    prev.disabled = totalCount === 0 || current <= 1;
    prev.onclick = () => onPage(current - 1);
    btns.append(prev);

    for (let p = 1; p <= totalPages; p++) {
      const numBtn = el("button", "admin-page-btn" + (p === current && totalCount > 0 ? " is-active" : ""), String(p));
      numBtn.type = "button";
      if (totalCount === 0) numBtn.disabled = true;
      numBtn.onclick = () => onPage(p);
      btns.append(numBtn);
    }

    const next = el("button", "admin-page-btn admin-page-nav");
    next.innerHTML = 'Next <span aria-hidden="true">&#8250;</span>';
    next.type = "button";
    next.disabled = totalCount === 0 || current >= totalPages;
    next.onclick = () => onPage(current + 1);
    btns.append(next);

    bar.append(btns);
    host.append(bar);
  }

  function paginateAdminTable(tbody, totalRowsCount, page, pageSize, onPage) {
    if (!tbody) return;
    const host = window.FNRCPagination?.ensureHost ? window.FNRCPagination.ensureHost(tbody) : (() => {
      const table = tbody.closest("table");
      const wrap = table?.closest(".table-wrap") || table;
      if (!wrap || !wrap.parentElement) return null;
      const next = wrap.nextElementSibling;
      if (next && next.classList.contains("fnrc-pagination-host")) return next;
      const d = document.createElement("div");
      d.className = "fnrc-pagination-host";
      wrap.after(d);
      return d;
    })();
    renderPagination(host, totalRowsCount, page, pageSize, onPage);
  }

  function hydrateTopbarNotifications() {
    const notifMenu = document.querySelector(".notif-menu");
    if (!notifMenu) return;
    const state = Store.load();
    const latest = state.auditLogs.slice(0, 3);
    const items = latest.map(entry => {
      const a = el("a", "notif-item");
      a.href = "settings.html?v=32#audit";
      const box = el("div");
      box.append(el("b", "", entry.module + " · " + entry.actor));
      box.append(el("p", "", entry.action));
      box.append(el("small", "", entry.timestamp + " · " + entry.record));
      a.append(box);
      return a;
    });
    const head = el("div", "notif-menu-head");
    head.append(el("b", "", "Admin Activity"), el("span", "badge", state.auditLogs.length + " events"));
    notifMenu.replaceChildren(head, ...items);
  }

  /* 1. Dashboard */
  async function renderDashboard() {
    const state = Store.load();
    const dbData = await Store.readPrototypeDb();
    Store.syncExternalUsersFromContracts(dbData.contracts);
    const liveState = Store.load();

    const periodSelect = document.getElementById("admin-dash-period");
    const donutSvg = document.getElementById("admin-donut-svg");
    const donutTotalEl = document.getElementById("admin-donut-total");
    const donutLabelEl = document.getElementById("admin-donut-label");
    const legendHost = document.getElementById("admin-donut-legend");
    const barsHost = document.getElementById("admin-type-bars");
    const attFilter = document.getElementById("admin-att-filter");
    const attList = document.getElementById("admin-att-list");

    const PRESETS = {
      all: {
        kpis: [146, 58, 88, 17, 12, 9],
        distribution: [
          { label: "Completed", count: 88, color: "#ee87b6" },
          { label: "Preparation", count: 22, color: "#65c182" },
          { label: "Legal Approval", count: 17, color: "#ea864c" },
          { label: "Counterparty Review", count: 9, color: "#f0ca59" },
          { label: "Signing", count: 10, color: "#ae8ef0" }
        ],
        byType: [
          { label: "Employ", full: "Employer Agreement", count: 45 },
          { label: "Asphalt", full: "Asphalt Contract", count: 21 },
          { label: "Constr", full: "Construction Contract", count: 32 },
          { label: "Consult", full: "Consultancy Agreement", count: 28 },
          { label: "Site", full: "Site Usage Agreement", count: 20 }
        ]
      },
      "30d": {
        kpis: [54, 21, 33, 7, 5, 4],
        distribution: [
          { label: "Completed", count: 33, color: "#ee87b6" },
          { label: "Preparation", count: 8, color: "#65c182" },
          { label: "Legal Approval", count: 7, color: "#ea864c" },
          { label: "Counterparty Review", count: 3, color: "#f0ca59" },
          { label: "Signing", count: 3, color: "#ae8ef0" }
        ],
        byType: [
          { label: "Employ", full: "Employer Agreement", count: 18 },
          { label: "Asphalt", full: "Asphalt Contract", count: 8 },
          { label: "Constr", full: "Construction Contract", count: 12 },
          { label: "Consult", full: "Consultancy Agreement", count: 10 },
          { label: "Site", full: "Site Usage Agreement", count: 6 }
        ]
      },
      month: {
        kpis: [29, 11, 18, 4, 3, 2],
        distribution: [
          { label: "Completed", count: 18, color: "#ee87b6" },
          { label: "Preparation", count: 4, color: "#65c182" },
          { label: "Legal Approval", count: 4, color: "#ea864c" },
          { label: "Counterparty Review", count: 1, color: "#f0ca59" },
          { label: "Signing", count: 2, color: "#ae8ef0" }
        ],
        byType: [
          { label: "Employ", full: "Employer Agreement", count: 11 },
          { label: "Asphalt", full: "Asphalt Contract", count: 4 },
          { label: "Constr", full: "Construction Contract", count: 6 },
          { label: "Consult", full: "Consultancy Agreement", count: 5 },
          { label: "Site", full: "Site Usage Agreement", count: 3 }
        ]
      }
    };

    function renderDonut(segments) {
      if (!donutSvg || !legendHost) return;
      const total = segments.reduce((sum, s) => sum + s.count, 0) || 1;
      const radius = 84;
      const circumference = 2 * Math.PI * radius;
      const gap = 3;
      let offset = 0;

      donutSvg.replaceChildren();
      legendHost.replaceChildren();

      const resetCenter = () => {
        if (donutTotalEl) donutTotalEl.textContent = String(total);
        if (donutLabelEl) donutLabelEl.textContent = "Total Contracts";
      };
      resetCenter();

      const slices = [];
      const legendItems = [];

      segments.forEach((seg, idx) => {
        const ratio = seg.count / total;
        const dashLen = Math.max(0, ratio * circumference - gap);
        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute("cx", "118");
        circle.setAttribute("cy", "118");
        circle.setAttribute("r", String(radius));
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", seg.color);
        circle.setAttribute("stroke-width", "36");
        circle.setAttribute("stroke-dasharray", `${dashLen} ${circumference}`);
        circle.setAttribute("stroke-dashoffset", String(-offset));
        circle.setAttribute("class", "hr-dash-donut-slice");
        circle.setAttribute("aria-label", `${seg.label}: ${seg.count}`);
        offset += ratio * circumference;

        const highlight = () => {
          slices.forEach((s, i) => s.setAttribute("opacity", i === idx ? "1" : "0.38"));
          legendItems.forEach((l, i) => l.classList.toggle("is-active", i === idx));
          if (donutTotalEl) donutTotalEl.textContent = String(seg.count);
          if (donutLabelEl) donutLabelEl.textContent = `${seg.label} (${Math.round(ratio * 100)}%)`;
        };
        const clearHighlight = () => {
          slices.forEach(s => s.setAttribute("opacity", "1"));
          legendItems.forEach(l => l.classList.remove("is-active"));
          resetCenter();
        };

        circle.addEventListener("mouseenter", highlight);
        circle.addEventListener("mouseleave", clearHighlight);
        donutSvg.append(circle);
        slices.push(circle);

        const item = document.createElement("div");
        item.className = "hr-dash-legend-item";
        const dot = document.createElement("span");
        dot.className = "hr-dash-legend-dot";
        dot.style.background = seg.color;
        const label = document.createElement("span");
        label.textContent = seg.label;
        const count = document.createElement("span");
        count.className = "hr-dash-legend-count";
        count.textContent = String(seg.count);
        item.append(dot, label, count);
        item.addEventListener("mouseenter", highlight);
        item.addEventListener("mouseleave", clearHighlight);
        legendHost.append(item);
        legendItems.push(item);
      });
    }

    function renderBars(byType) {
      if (!barsHost) return;
      const maxScale = Math.max(60, ...byType.map(b => b.count));
      barsHost.replaceChildren(...byType.map(b => {
        const col = el("div", "admin-vchart-col");
        const wrap = el("div", "admin-vchart-bar-wrap");
        const valEl = el("span", "admin-vchart-val", String(b.count));
        const bar = el("div", "admin-vchart-bar");
        bar.style.height = Math.max(8, Math.round((b.count / maxScale) * 100)) + "%";
        bar.title = b.full + ": " + b.count;
        wrap.append(valEl, bar);
        col.append(wrap, el("span", "admin-vchart-lbl", b.label));
        return col;
      }));
    }

    const inactiveUsers = liveState.users.filter(u => u.status !== "Active").length;
    const failedSyncs = (liveState.supplierIntegration?.logs || []).filter(l => /Warning|Error|Failed/i.test(l.outcome)).length;
    const attentionItems = [
      { category: "Access", issue: "Inactive internal user accounts", count: Math.max(inactiveUsers, 1), status: "Attention", href: "users.html?v=32" },
      { category: "Workflow", issue: "Contracts pending more than 7 days", count: 4, status: "Attention", href: "workflows.html?v=32" },
      { category: "Integration", issue: "Failed Supplier/Vendor synchronizations", count: Math.max(failedSyncs, 1), status: "Error", href: "integrations.html?v=32" },
      { category: "System", issue: "Pending e-Seal processing", count: 1, status: "Attention", href: "settings.html?v=32" }
    ];

    function paintAttention() {
      if (!attList) return;
      const cat = attFilter?.value || "all";
      const rows = attentionItems.filter(item => cat === "all" || item.category === cat);
      attList.replaceChildren();
      if (!rows.length) {
        const empty = el("p", "dash-expiry-empty", "No system attention items for this filter.");
        attList.append(empty);
        return;
      }
      for (const item of rows) {
        const row = document.createElement("a");
        row.className = "dash-expiry-row";
        row.href = item.href;

        const main = el("div", "dash-expiry-main");
        const titleEl = el("b", "dash-expiry-title", item.issue);
        const subEl = el("div", "dash-expiry-sub");
        subEl.append(el("span", "", item.category + " · " + item.count + (item.count === 1 ? " item" : " items")));
        main.append(titleEl, subEl);

        const pill = el("span", "dash-expiry-pill" + (item.status === "Error" ? " is-urgent" : ""), item.status);
        row.append(main, pill);
        attList.append(row);
      }
    }

    function paintDashboard() {
      const period = periodSelect?.value || "all";
      const preset = PRESETS[period] || PRESETS.all;
      preset.kpis.forEach((val, idx) => {
        const elNode = document.getElementById("admin-kpi-" + idx);
        if (elNode) elNode.textContent = String(val);
      });
      const expiryHost = document.getElementById("admin-expiry-list");
      const expiringMatches = expiryHost && window.FNRCRepoStatus?.renderExpiryCards
        ? window.FNRCRepoStatus.renderExpiryCards(expiryHost, dbData.contracts, "admin")
        : [];
      const expiryDays = window.FNRCRepoStatus?.getThresholdDays ? window.FNRCRepoStatus.getThresholdDays() : 30;
      const kpi5Lbl = document.getElementById("admin-kpi-5-lbl");
      if (kpi5Lbl) kpi5Lbl.textContent = "Expiring Contracts (" + expiryDays + " Days)";
      const kpi5El = document.getElementById("admin-kpi-5");
      if (kpi5El && window.FNRCRepoStatus?.renderExpiryCards) kpi5El.textContent = String(expiringMatches.length);
      renderDonut(preset.distribution);
      renderBars(preset.byType);
      paintAttention();
    }

    const inactiveExternal = (liveState.externalUsers || []).filter(u => u.status !== "Active").length;
    const accInternal = document.getElementById("admin-acc-internal");
    const accExternal = document.getElementById("admin-acc-external");
    const accInactive = document.getElementById("admin-acc-inactive");
    const accRoles = document.getElementById("admin-acc-roles");
    if (accInternal) accInternal.textContent = String(liveState.users.length);
    if (accExternal) accExternal.textContent = String((liveState.externalUsers || []).length);
    if (accInactive) accInactive.textContent = String(inactiveUsers + inactiveExternal);
    if (accRoles) accRoles.textContent = String((liveState.roles || []).length);

    if (periodSelect) periodSelect.onchange = paintDashboard;
    if (attFilter) attFilter.onchange = paintAttention;

    paintDashboard();
  }

  /* 2. User Management */
  function renderUsers() {
    const tbody = document.getElementById("admin-users-body");
    const search = document.getElementById("admin-user-search");
    const roleFilter = document.getElementById("admin-user-role");
    const statusFilter = document.getElementById("admin-user-status");
    const addBtn = document.getElementById("admin-add-user");

    const ASSIGNABLE_ROLES = [
      { value: "", label: "Unassigned (No Access)" },
      { value: "Legal Officer", label: "Legal Officer" },
      { value: "Head of Legal", label: "Head of Legal" },
      { value: "GM / DG", label: "GM / DG" },
      { value: "HR", label: "HR" },
      { value: "Admin", label: "Admin" }
    ];

    const paginationHost = document.getElementById("admin-users-pagination");
    let page = 1;
    const pageSize = 10;

    function paint() {
      const state = Store.load();
      if (roleFilter && roleFilter.options.length <= 1) {
        roleFilter.add(new Option("Unassigned", "__unassigned"));
        for (const r of ASSIGNABLE_ROLES.filter(x => x.value)) roleFilter.add(new Option(r.label, r.value));
      }
      const q = (search?.value || "").trim().toLowerCase();
      const rf = roleFilter?.value || "";
      const sf = statusFilter?.value || "";
      const filtered = state.users.filter(u => {
        const matchesSearch = !q || ((u.emiratesId || "") + " " + (u.name || "") + " " + (u.email || "") + " " + (u.role || "Unassigned")).toLowerCase().includes(q);
        const matchesRole = !rf || (rf === "__unassigned" ? !u.role : u.role === rf);
        const matchesStatus = !sf || u.status === sf;
        return matchesSearch && matchesRole && matchesStatus;
      });
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (page > totalPages) page = totalPages;
      const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

      tbody.replaceChildren();
      if (!filtered.length) {
        const tr = tbody.insertRow();
        const td = tr.insertCell();
        td.colSpan = 6;
        td.className = "repository-empty";
        td.textContent = "No matching user records found.";
        renderPagination(paginationHost, 0, 1, pageSize, () => {});
        return;
      }
      for (const user of pageItems) {
        const tr = tbody.insertRow();
        tr.insertCell().textContent = user.emiratesId || "—";
        tr.insertCell().textContent = user.name || "—";
        tr.insertCell().textContent = user.email || "—";
        const roleCell = tr.insertCell();
        roleCell.append(user.role ? badge(user.role, "blue") : badge("Unassigned", "amber"));
        tr.insertCell().append(badge(user.status || "Inactive"));
        const actions = el("div", "table-actions");
        const toggleLabel = (user.status === "Active" ? "Deactivate " : "Activate ") + (user.name || user.emiratesId);
        actions.append(
          iconBtn("Edit user " + (user.name || user.emiratesId), ICONS.edit, () => openUserModal(user)),
          iconBtn(toggleLabel, ICONS.power, () => {
            const s = Store.load();
            const target = s.users.find(x => x.id === user.id);
            if (!target) return;
            if (target.status !== "Active" && !target.role) {
              showToast("Assign a role before activating " + target.emiratesId + ".");
              openUserModal(target);
              return;
            }
            target.status = target.status === "Active" ? "Inactive" : "Active";
            Store.save(s);
            Store.logAudit("Admin", "User Management", target.status + " user " + target.name + " (" + target.emiratesId + ")", target.id);
            showToast(target.name + " (" + target.emiratesId + ") is now " + target.status + ".");
            paint();
          })
        );
        tr.insertCell().append(actions);
      }
      renderPagination(paginationHost, filtered.length, page, pageSize, nextPage => { page = nextPage; paint(); });
    }

    function openUserModal(existing) {
      const editing = Boolean(existing);
      const modalFields = [
        { name: "emiratesId", label: "Emirates ID", required: !editing, readOnly: editing, placeholder: "e.g. 111 or 784-1990-1000001-1" },
        { name: "name", label: "Full Name", required: !editing, readOnly: editing, placeholder: "Enter full name" },
        { name: "email", label: "Official Email ID", type: "email", required: !editing, readOnly: editing, full: !editing, placeholder: "name@fnrc.gov.ae" },
        { name: "role", label: "Assigned Role", type: "select", full: !editing, options: ASSIGNABLE_ROLES }
      ];
      if (editing) {
        modalFields.push({ name: "status", label: "Status", type: "select", options: ["Active", "Inactive"], required: true });
      }
      openModal({
        title: editing ? "Edit User" : "Add User",
        initial: existing || { emiratesId: "", name: "", email: "", role: "", status: "Active" },
        submitLabel: editing ? "Save changes" : "Add user",
        fields: modalFields,
        onSubmit(values, setError) {
          if (!editing && (!values.emiratesId || !values.name || !values.email)) {
            setError("Emirates ID, Full Name, and Official Email ID are required.");
            return false;
          }
          if (editing && !values.role && values.status === "Active") {
            setError("Assign a role before setting Status to Active.");
            return false;
          }
          const s = Store.load();
          if (editing) {
            const target = s.users.find(x => x.id === existing.id);
            target.role = values.role;
            target.status = values.status;
            Store.save(s);
            Store.logAudit("Admin", "User Management", "Updated role/status for " + target.name + " (" + target.emiratesId + " · " + (target.role || "Unassigned") + " · " + target.status + ")", existing.id);
            showToast("Updated " + target.name + ".");
          } else {
            const cleanEid = Store.normalizeEmiratesId(values.emiratesId);
            const duplicate = s.users.some(x => Store.normalizeEmiratesId(x.emiratesId) === cleanEid);
            if (duplicate) {
              setError("A user with Emirates ID " + values.emiratesId + " already exists.");
              return false;
            }
            const id = nextCode(s.users, "USR-");
            const nextStatus = values.role ? "Active" : "Inactive";
            s.users.unshift({ id, emiratesId: values.emiratesId, name: values.name, email: values.email, role: values.role, status: nextStatus, lastActive: "Never" });
            Store.save(s);
            Store.logAudit("Admin", "User Management", "Added user " + values.name + " (" + values.emiratesId + ")", id);
            showToast("Added user " + values.name + ".");
          }
          paint();
          return true;
        }
      });
    }

    if (search) search.oninput = () => { page = 1; paint(); };
    if (roleFilter) roleFilter.onchange = () => { page = 1; paint(); };
    if (statusFilter) statusFilter.onchange = () => { page = 1; paint(); };
    if (addBtn) addBtn.onclick = () => openUserModal(null);
    paint();
  }

  /* 2b. External User Management Helpers & Screens */
  function formatShareDate(ts, withTime = false) {
    if (!ts) return "—";
    const d = new Date(ts);
    if (Number.isNaN(d.valueOf())) return String(ts);
    const datePart = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(d);
    if (!withTime) return datePart;
    const timePart = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
    return datePart + " · " + timePart;
  }

  function collectExternalAssignments(user, state, dbData) {
    const cleanEid = Store.digitsOnly(user.emiratesId);
    const contracts = dbData?.contracts || [];
    const requests = dbData?.requests || [];
    const reqMap = new Map(requests.map(r => [r.id, r]));
    const rows = [];
    const seenContractIds = new Set();

    for (const c of contracts) {
      const sh = Store.digitsOnly(c.signingShare?.emiratesId) === cleanEid ? c.signingShare
        : Store.digitsOnly(c.share?.emiratesId) === cleanEid ? c.share : null;
      if (!sh) continue;
      seenContractIds.add(c.id);
      const isExpired = Boolean(sh.expiresAt && Date.now() > sh.expiresAt);
      const isCompleted = ["E-Sealed and Archived", "Executed", "Archived"].includes(c.status);
      const linkStatus = user.status === "Inactive" ? "Revoked" : isExpired ? "Expired" : "Active";
      const req = reqMap.get(c.requestId);
      const vals = req?.values || {};
      const expField = Object.entries(vals).find(([k, v]) => /^(contract end date|end date|expiry date|expiration date)$/i.test(k) && typeof v === "string")?.[1];

      rows.push({
        contractId: c.id,
        requestId: c.requestId || "—",
        contractName: c.title || sh.title || "Untitled Contract",
        contractType: c.type || req?.type || "Contract",
        contractStatus: isCompleted ? "Completed" : c.status === "Shared for Counterparty Signing" ? "Pending Signature" : c.status === "Shared with Counterparty" ? "Under Review" : (c.status || "Shared"),
        sharedDate: formatShareDate(sh.created || c.updated || c.created),
        sharedDateTime: formatShareDate(sh.created || c.updated || c.created, true),
        sharedDateTs: Number(sh.created || c.updated || c.created || 0),
        sharedBy: c.signingShare === sh ? "GM / DG" : "Head of Legal",
        externalUserName: sh.name || user.name,
        externalUserEmail: sh.email || user.email,
        linkRef: Store.maskShareLinkRef(sh.token, c.id),
        linkCreatedAt: formatShareDate(sh.created || c.updated, true),
        linkExpiryDate: sh.expiresAt ? formatShareDate(sh.expiresAt) : "No expiry",
        linkStatus,
        contractExpiryDate: c.endDate || c.expiryDate || (expField ? formatShareDate(expField) : "—"),
        isSample: false
      });
    }

    for (const sample of (state.externalShares || [])) {
      if (Store.digitsOnly(sample.emiratesId) !== cleanEid) continue;
      if (seenContractIds.has(sample.contractId)) continue;
      rows.push({
        ...sample,
        sharedDate: sample.sharedAt ? String(sample.sharedAt).split(" · ")[0] : "—",
        sharedDateTime: sample.sharedAt || "—",
        sharedDateTs: Date.parse(String(sample.sharedAt || "").split(" · ")[0]) || 0,
        linkStatus: user.status === "Inactive" && sample.linkStatus === "Active" ? "Revoked" : sample.linkStatus,
        isSample: true
      });
    }

    return rows;
  }

  function toggleExternalUserStatus(user, onUpdated) {
    const nextStatus = user.status === "Active" ? "Inactive" : "Active";
    const msg = nextStatus === "Inactive"
      ? "Deactivating " + user.name + " (" + user.emiratesId + ") will immediately block access to the External Counterparty Portal. All assigned contracts and historical records remain preserved."
      : "Activating " + user.name + " (" + user.emiratesId + ") will allow UAE PASS authentication for their explicitly assigned contracts.";
    openConfirmModal({
      title: (nextStatus === "Inactive" ? "Deactivate" : "Activate") + " External User",
      message: msg,
      confirmLabel: nextStatus === "Inactive" ? "Deactivate User" : "Activate User",
      onConfirm() {
        const s = Store.load();
        const target = s.externalUsers.find(x => x.id === user.id);
        if (!target) return;
        target.status = nextStatus;
        Store.save(s);
        Store.logAudit("Admin", "External Users", nextStatus + " external user " + target.name + " (" + target.emiratesId + ")", target.id);
        showToast(target.name + " is now " + nextStatus + ".");
        onUpdated(target);
      }
    });
  }

  async function renderExternalUsers() {
    const tbody = document.getElementById("admin-ext-body");
    const search = document.getElementById("admin-ext-search");
    const statusFilter = document.getElementById("admin-ext-status");
    const paginationHost = document.getElementById("admin-ext-pagination");
    const notice = document.getElementById("admin-ext-notice");
    if (!tbody) return;

    const perms = Store.getModulePermissions("Admin", "externalUsers");
    if (!perms.view) {
      tbody.replaceChildren();
      const td = tbody.insertRow().insertCell();
      td.colSpan = 6;
      td.className = "repository-empty";
      td.textContent = "Your role does not have View permission for External Users.";
      return;
    }

    const dbData = await Store.readPrototypeDb();
    Store.syncExternalUsersFromContracts(dbData.contracts);

    let page = 1;
    const pageSize = 10;

    function paint() {
      const state = Store.load();
      const q = (search?.value || "").trim().toLowerCase();
      const sf = statusFilter?.value || "";
      const filtered = (state.externalUsers || []).filter(u => {
        const hay = ((u.name || "") + " " + (u.emiratesId || "") + " " + (u.email || "")).toLowerCase();
        return (!q || hay.includes(q)) && (!sf || u.status === sf);
      });

      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (page > totalPages) page = totalPages;
      const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

      tbody.replaceChildren();
      if (!filtered.length) {
        const td = tbody.insertRow().insertCell();
        td.colSpan = 6;
        td.className = "repository-empty";
        td.textContent = "No external users match the selected filters.";
        renderPagination(paginationHost, 0, 1, pageSize, () => {});
        return;
      }

      for (const user of pageItems) {
        const assignments = collectExternalAssignments(user, state, dbData);
        const tr = tbody.insertRow();

        tr.insertCell().textContent = user.emiratesId || "—";
        tr.insertCell().textContent = user.name || "—";
        tr.insertCell().textContent = user.email || "—";
        tr.insertCell().textContent = String(assignments.length);
        tr.insertCell().append(badge(user.status || "Active"));

        const actions = el("div", "table-actions");
        const editLink = el("a", "icon-action");
        editLink.href = "external-user-detail.html?v=32&id=" + encodeURIComponent(user.id);
        editLink.title = perms.edit ? ("Edit " + user.name) : ("View " + user.name);
        editLink.setAttribute("aria-label", editLink.title);
        editLink.innerHTML = ICONS.edit;
        actions.append(editLink);

        if (perms.edit) {
          actions.append(
            iconBtn((user.status === "Active" ? "Deactivate " : "Activate ") + user.name, ICONS.power, () => toggleExternalUserStatus(user, paint))
          );
        }
        tr.insertCell().append(actions);
      }

      if (notice) {
        notice.textContent = !perms.edit
          ? "Read-only mode: Edit permission for External Users is disabled in Role & Rights Management."
          : "";
      }
      renderPagination(paginationHost, filtered.length, page, pageSize, nextPage => { page = nextPage; paint(); });
    }

    if (search) search.oninput = () => { page = 1; paint(); };
    if (statusFilter) statusFilter.onchange = () => { page = 1; paint(); };
    paint();
  }

  async function renderExternalUserDetail() {
    const content = document.getElementById("ext-detail-content");
    const errBox = document.getElementById("ext-detail-error");
    const headingEl = document.getElementById("ext-detail-heading");
    const basicForm = document.getElementById("ext-basic-form");
    const fieldEid = document.getElementById("ext-field-eid");
    const fieldName = document.getElementById("ext-field-name");
    const fieldEmail = document.getElementById("ext-field-email");
    const fieldStatus = document.getElementById("ext-field-status");
    const basicActions = document.getElementById("ext-basic-actions");
    const searchInput = document.getElementById("ext-contracts-search");
    const theadRow = document.getElementById("ext-contracts-head");
    const tbody = document.getElementById("ext-contracts-body");
    const paginationHost = document.getElementById("ext-contracts-pagination");
    const sharingSection = document.getElementById("ext-sharing-section");
    const sharingGrid = document.getElementById("ext-sharing-grid");
    const sharingClose = document.getElementById("ext-sharing-close");
    if (!content) return;

    const perms = Store.getModulePermissions("Admin", "externalUsers");
    if (!perms.view) {
      errBox.textContent = "Your role does not have View permission for External Users.";
      errBox.hidden = false;
      return;
    }

    const params = new URLSearchParams(location.search);
    const userId = params.get("id");
    const dbData = await Store.readPrototypeDb();
    Store.syncExternalUsersFromContracts(dbData.contracts);

    let sortKey = "sharedDateTs";
    let sortDir = "desc";
    let page = 1;
    const pageSize = 10;

    const COLUMNS = [
      { key: "contractId", label: "Contract ID" },
      { key: "requestId", label: "Request ID" },
      { key: "contractName", label: "Contract Name" },
      { key: "contractType", label: "Contract Type" },
      { key: "contractStatus", label: "Contract Status" },
      { key: "sharedDateTs", label: "Shared Date" },
      { key: "linkStatus", label: "Link Status" },
      { key: "linkExpiryDate", label: "Link Expiry Date" },
      { key: "contractExpiryDate", label: "Contract Expiry Date" }
    ];

    function showSharingDetails(row, user) {
      if (!sharingSection || !sharingGrid) return;
      const items = [
        ["Contract ID", row.contractId],
        ["Request ID", row.requestId],
        ["Contract Name", row.contractName],
        ["Shared By", row.sharedBy],
        ["Shared Date & Time", row.sharedDateTime],
        ["External User Name", row.externalUserName || user.name],
        ["External User Email", row.externalUserEmail || user.email],
        ["Generated Link Reference", row.linkRef],
        ["Link Creation Date", row.linkCreatedAt],
        ["Link Expiry Date", row.linkExpiryDate],
        ["Link Status", row.linkStatus, true],
        ["Current Contract Status", row.contractStatus]
      ];
      sharingGrid.replaceChildren(...items.map(([lbl, val, isBadge]) => {
        const card = el("div", "admin-share-item");
        card.append(el("small", "", lbl));
        if (isBadge) {
          const tone = val === "Active" ? "green" : val === "Expired" ? "amber" : "red";
          card.append(badge(val, tone));
        } else {
          card.append(el("b", "", val || "—"));
        }
        return card;
      }));
      sharingSection.hidden = false;
      sharingSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function paint() {
      const state = Store.load();
      const user = (state.externalUsers || []).find(u => u.id === userId);
      if (!user) {
        content.hidden = true;
        errBox.textContent = "External user record could not be found.";
        errBox.hidden = false;
        return;
      }

      content.hidden = false;
      errBox.hidden = true;
      if (headingEl) headingEl.textContent = "External User Details · " + user.name;
      document.title = "FNRC | " + user.name + " · External User Details";

      const assignments = collectExternalAssignments(user, state, dbData);

      if (fieldEid) fieldEid.value = user.emiratesId || "—";
      if (fieldName) fieldName.value = user.name || "—";
      if (fieldEmail) fieldEmail.value = user.email || "—";
      if (fieldStatus) {
        fieldStatus.value = user.status || "Active";
        fieldStatus.disabled = !perms.edit;
      }
      if (basicActions) basicActions.hidden = !perms.edit;
      if (basicForm) {
        basicForm.onsubmit = event => {
          event.preventDefault();
          if (!perms.edit || !fieldStatus) return;
          const nextStatus = fieldStatus.value;
          if (nextStatus === user.status) {
            showToast("No changes to save.");
            return;
          }
          const persist = () => {
            const s = Store.load();
            const target = s.externalUsers.find(x => x.id === user.id);
            if (!target) return;
            target.status = nextStatus;
            Store.save(s);
            Store.logAudit("Admin", "External Users", nextStatus + " external user " + target.name + " (" + target.emiratesId + ")", target.id);
            showToast(target.name + " status saved as " + nextStatus + ".");
            paint();
          };
          openConfirmModal({
            title: "Confirm Status Change",
            message: nextStatus === "Inactive"
              ? "Deactivating " + user.name + " (" + user.emiratesId + ") will deny access to the External Counterparty Portal while preserving all assigned contracts."
              : "Activating " + user.name + " (" + user.emiratesId + ") will allow UAE PASS authentication for their explicitly assigned contracts.",
            confirmLabel: nextStatus === "Inactive" ? "Deactivate User" : "Activate User",
            onConfirm: persist
          });
        };
      }

      if (theadRow) {
        theadRow.replaceChildren(...COLUMNS.map(col => {
          const th = document.createElement("th");
          th.scope = "col";
          const btn = el("button", "admin-sort-btn", col.label + (sortKey === col.key ? (sortDir === "asc" ? " ↑" : " ↓") : ""));
          btn.type = "button";
          btn.onclick = () => {
            if (sortKey === col.key) sortDir = sortDir === "asc" ? "desc" : "asc";
            else { sortKey = col.key; sortDir = "asc"; }
            paint();
          };
          th.append(btn);
          return th;
        }), (() => { const th = el("th", "", "Action"); th.scope = "col"; return th; })());
      }

      const q = (searchInput?.value || "").trim().toLowerCase();
      const filtered = assignments.filter(row => {
        if (!q) return true;
        return [row.contractId, row.requestId, row.contractName, row.contractType, row.contractStatus, row.linkStatus].join(" ").toLowerCase().includes(q);
      }).sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        const cmp = typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av || "").localeCompare(String(bv || ""));
        return sortDir === "asc" ? cmp : -cmp;
      });

      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (page > totalPages) page = totalPages;
      const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

      tbody.replaceChildren();
      if (!filtered.length) {
        const td = tbody.insertRow().insertCell();
        td.colSpan = 10;
        td.className = "repository-empty";
        td.textContent = "No assigned contracts match your search.";
        renderPagination(paginationHost, 0, 1, pageSize, () => {});
        return;
      }

      for (const row of pageItems) {
        const tr = tbody.insertRow();
        tr.insertCell().textContent = row.contractId;
        tr.insertCell().textContent = row.requestId;
        tr.insertCell().textContent = row.contractName;
        tr.insertCell().textContent = row.contractType;
        tr.insertCell().append(badge(row.contractStatus, row.contractStatus === "Completed" ? "green" : row.contractStatus === "Pending Signature" ? "amber" : "blue"));
        tr.insertCell().textContent = row.sharedDate;
        tr.insertCell().append(badge(row.linkStatus, row.linkStatus === "Active" ? "green" : row.linkStatus === "Expired" ? "amber" : "red"));
        tr.insertCell().textContent = row.linkExpiryDate;
        tr.insertCell().textContent = row.contractExpiryDate;
        const actions = el("div", "table-actions");
        actions.append(iconBtn("View sharing details for " + row.contractId, ICONS.eye, () => showSharingDetails(row, user)));
        tr.insertCell().append(actions);
      }

      renderPagination(paginationHost, filtered.length, page, pageSize, nextPage => { page = nextPage; paint(); });
    }

    if (searchInput) searchInput.oninput = () => { page = 1; paint(); };
    if (sharingClose) sharingClose.onclick = () => { sharingSection.hidden = true; };
    paint();
  }

  /* 3. Role & Rights Management (2 Tabs: Role + Rights Management) */
  function renderRoles() {
    const tabBtns = document.querySelectorAll("[data-role-tab]");
    const tabPanels = document.querySelectorAll("[data-role-panel]");
    const rolesBody = document.getElementById("admin-roles-body");
    const addRoleBtn = document.getElementById("admin-add-role");
    const jumpRightsBtn = document.getElementById("admin-jump-rights");
    const roleSelect = document.getElementById("admin-role-select");
    const matrixBody = document.getElementById("admin-role-matrix-body");
    const saveBtn = document.getElementById("admin-save-roles");
    const ACTIONS = [
      { key: "view", label: "View" },
      { key: "edit", label: "Edit" },
      { key: "save", label: "Save" },
      { key: "submit", label: "Submit" }
    ];
    const MODULES = Store.ROLE_MODULES || [];
    let workingRoles = Store.load().roles || [];

    function activateRoleTab(key) {
      tabBtns.forEach(btn => {
        const active = btn.dataset.roleTab === key;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      tabPanels.forEach(panel => {
        panel.hidden = panel.dataset.rolePanel !== key;
      });
      if (key === "rights") paintMatrix();
    }

    tabBtns.forEach(btn => {
      btn.onclick = () => activateRoleTab(btn.dataset.roleTab);
    });
    if (jumpRightsBtn) {
      jumpRightsBtn.onclick = () => activateRoleTab("rights");
    }

    function nextRoleId() {
      let n = 1;
      const existing = new Set(workingRoles.map(r => r.id));
      while (existing.has("ROLE-" + String(n).padStart(2, "0"))) n++;
      return "ROLE-" + String(n).padStart(2, "0");
    }

    function emptyMatrix() {
      const m = {};
      for (const mod of MODULES) m[mod.key] = { view: false, edit: false, save: false, submit: false };
      return m;
    }

    function syncRoleDropdown(preferredId) {
      if (!roleSelect) return;
      const keepId = preferredId || roleSelect.value;
      roleSelect.replaceChildren();
      for (const role of workingRoles) {
        const label = role.status === "Inactive" ? role.name + " (Inactive)" : role.name;
        roleSelect.add(new Option(label, role.id));
      }
      if (keepId && workingRoles.some(r => r.id === keepId)) {
        roleSelect.value = keepId;
      } else if (workingRoles.length) {
        roleSelect.value = workingRoles[0].id;
      }
    }

    function openRoleDialog(existing) {
      const isEdit = Boolean(existing);
      openModal({
        title: isEdit ? "Edit Role" : "Add New Role",
        subtitle: isEdit ? "Update role name or activation status." : "",
        submitLabel: isEdit ? "Save Changes" : "Save Role",
        initial: isEdit ? { name: existing.name, status: existing.status || "Active" } : { status: "Active" },
        fields: [
          { name: "name", label: "Role Name", required: true, placeholder: "e.g. Contract Reviewer", full: true },
          { name: "status", label: "Status", type: "select", options: ["Active", "Inactive"], required: true, full: true }
        ],
        onSubmit(values, setError) {
          const cleanName = String(values.name || "").trim();
          if (!cleanName) {
            setError("Please enter a role name.");
            return false;
          }
          const dup = workingRoles.find(r => r.name.toLowerCase() === cleanName.toLowerCase() && (!isEdit || r.id !== existing.id));
          if (dup) {
            setError("A role with this name already exists.");
            return false;
          }
          const status = values.status === "Inactive" ? "Inactive" : "Active";
          const s = Store.load();
          if (isEdit) {
            const oldName = existing.name;
            existing.name = cleanName;
            existing.status = status;
            if (oldName !== cleanName && Array.isArray(s.users)) {
              for (const u of s.users) {
                if (u.role === oldName) u.role = cleanName;
              }
            }
            s.roles = workingRoles;
            Store.save(s);
            Store.logAudit("Admin", "Role & Rights", "Updated role " + cleanName + " (" + status + ")", existing.id);
            showToast("Updated role " + cleanName + ".");
            syncRoleDropdown(existing.id);
          } else {
            const newRole = {
              id: nextRoleId(),
              name: cleanName,
              createdDate: Store.formatNow().split(" · ")[0],
              status,
              description: "Custom platform role configured by Admin.",
              usersCount: 0,
              modulePermissions: emptyMatrix()
            };
            workingRoles.push(newRole);
            s.roles = workingRoles;
            Store.save(s);
            Store.logAudit("Admin", "Role & Rights", "Created role " + cleanName + " (" + status + ")", newRole.id);
            showToast("Created role " + cleanName + ". Kindly apply applicable rights under Rights Management.");
            syncRoleDropdown(newRole.id);
          }
          paintRolesTable();
          paintMatrix();
        }
      });
    }

    let rolesPage = 1;
    const rolesPageSize = 10;

    function paintRolesTable() {
      if (!rolesBody) return;
      if (!workingRoles.length) {
        rolesBody.replaceChildren();
        const td = rolesBody.insertRow().insertCell();
        td.colSpan = 4;
        td.className = "repository-empty";
        td.textContent = "No roles configured.";
        paginateAdminTable(rolesBody, 0, 1, rolesPageSize, () => {});
        return;
      }
      const totalPages = Math.max(1, Math.ceil(workingRoles.length / rolesPageSize));
      if (rolesPage > totalPages) rolesPage = totalPages;
      const pageItems = workingRoles.slice((rolesPage - 1) * rolesPageSize, rolesPage * rolesPageSize);
      rolesBody.replaceChildren(...pageItems.map(role => {
        const tr = document.createElement("tr");
        const status = role.status === "Inactive" ? "Inactive" : "Active";
        tr.insertCell().textContent = role.name;
        tr.insertCell().textContent = role.createdDate || "01 Dec 2026";
        tr.insertCell().append(badge(status, status === "Active" ? "green" : "amber"));
        const actions = el("div", "table-actions");
        actions.append(iconBtn("Edit role " + role.name, ICONS.edit, () => openRoleDialog(role)));
        tr.insertCell().append(actions);
        return tr;
      }));
      paginateAdminTable(rolesBody, workingRoles.length, rolesPage, rolesPageSize, nextPage => { rolesPage = nextPage; paintRolesTable(); });
    }

    function currentRole() {
      const selectedId = roleSelect?.value;
      return workingRoles.find(r => r.id === selectedId) || workingRoles[0];
    }

    function paintMatrix() {
      const role = currentRole();
      if (!matrixBody || !role) return;
      role.modulePermissions ||= {};
      matrixBody.replaceChildren(...MODULES.map(mod => {
        const modGrants = (role.modulePermissions[mod.key] ||= { view: false, edit: false, save: false, submit: false });
        const tr = document.createElement("tr");
        tr.insertCell().textContent = mod.label;
        const rowBoxes = [];
        const rowSelectAll = document.createElement("input");
        rowSelectAll.type = "checkbox";
        rowSelectAll.setAttribute("aria-label", role.name + " - " + mod.label + " - Select All");

        for (const act of ACTIONS) {
          const td = tr.insertCell();
          td.className = "admin-perm-cell";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = Boolean(modGrants[act.key]);
          cb.setAttribute("aria-label", role.name + " - " + mod.label + " - " + act.label);
          cb.onchange = () => {
            modGrants[act.key] = cb.checked;
            rowSelectAll.checked = ACTIONS.every(a => Boolean(modGrants[a.key]));
          };
          rowBoxes.push(cb);
          td.append(cb);
        }

        rowSelectAll.checked = ACTIONS.every(a => Boolean(modGrants[a.key]));
        rowSelectAll.onchange = () => {
          const checked = rowSelectAll.checked;
          for (const a of ACTIONS) modGrants[a.key] = checked;
          for (const cb of rowBoxes) cb.checked = checked;
        };
        const selectAllTd = tr.insertCell();
        selectAllTd.className = "admin-perm-cell";
        selectAllTd.append(rowSelectAll);
        return tr;
      }));
    }

    if (addRoleBtn) addRoleBtn.onclick = () => openRoleDialog(null);
    if (roleSelect) roleSelect.onchange = paintMatrix;

    if (saveBtn) {
      saveBtn.onclick = () => {
        const role = currentRole();
        if (!role) return;
        const s = Store.load();
        s.roles = workingRoles;
        Store.save(s);
        Store.logAudit("Admin", "Role & Rights", "Updated permissions for " + role.name, role.id);
        showToast("Permissions saved for " + role.name + ".");
      };
    }

    syncRoleDropdown();
    paintRolesTable();
    paintMatrix();
  }

  /* 4. Employee Data Management (Read-only synced listing for HR requests) */
  function renderEmployees() {
    const tbody = document.getElementById("admin-employees-body");
    const search = document.getElementById("admin-emp-search");
    const statusFilter = document.getElementById("admin-emp-status");
    const syncBtn = document.getElementById("admin-sync-emp");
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
      if (page > totalPages) page = totalPages;
      const pageItems = list.slice((page - 1) * pageSize, page * pageSize);

      tbody.replaceChildren();
      if (!list.length) {
        const tr = tbody.insertRow();
        const td = tr.insertCell();
        td.colSpan = 5;
        td.className = "repository-empty";
        td.textContent = "No matching employee records.";
        paginateAdminTable(tbody, 0, 1, pageSize, () => {});
        return;
      }
      for (const emp of pageItems) {
        const tr = tbody.insertRow();
        tr.insertCell().textContent = emp.id || "—";
        tr.insertCell().textContent = emp.name || "—";
        tr.insertCell().textContent = emp.email || "—";
        tr.insertCell().textContent = emp.createdDate || "—";
        tr.insertCell().append(badge(emp.status || "Active"));
      }
      paginateAdminTable(tbody, list.length, page, pageSize, nextPage => { page = nextPage; paint(); });
    }

    if (search) search.oninput = () => { page = 1; paint(); };
    if (statusFilter) statusFilter.onchange = () => { page = 1; paint(); };
    if (syncBtn) {
      syncBtn.onclick = () => {
        const res = Store.syncEmployees();
        showToast(res.added ? ("Synced " + res.total + " employees (" + res.added + " newly added).") : ("All " + res.total + " employees are up to date."));
        paint();
      };
    }
    paint();
  }

  /* 5. Masters (1. Contract Types, 2. Notification Templates, 3. Template Management) */
  function renderTemplateCards(tbody, search, catFilter, statusFilter, page = 1) {
    if (!tbody) return;
    const pageSize = 10;
    const state = Store.load();
    const q = (search?.value || "").trim().toLowerCase();
    const cf = catFilter?.value || "";
    const sf = statusFilter?.value || "";
    const list = (state.templates || []).filter(t => {
      const tType = t.contractType || t.category || "";
      const haystack = (t.name + " " + tType + " " + (t.description || "")).toLowerCase();
      return (!q || haystack.includes(q)) &&
        (!cf || Store.canonicalContractType(tType) === Store.canonicalContractType(cf)) &&
        (!sf || (t.status || "Active") === sf);
    });
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const pageItems = list.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    tbody.replaceChildren();
    if (!list.length) {
      const td = tbody.insertRow().insertCell();
      td.colSpan = 6;
      td.className = "repository-empty";
      td.textContent = "No templates match the selected filters.";
      paginateAdminTable(tbody, 0, 1, pageSize, () => {});
      return;
    }
    for (const tpl of pageItems) {
      const tType = tpl.contractType || tpl.category || "—";
      const status = tpl.status || "Active";
      const created = tpl.createdAt || tpl.updatedAt || "16 Dec 2026";
      const updated = tpl.updatedAt || tpl.createdAt || "16 Dec 2026";
      const tr = tbody.insertRow();
      tr.insertCell().textContent = tpl.name;
      tr.insertCell().textContent = tType;
      tr.insertCell().textContent = created;
      tr.insertCell().textContent = updated;
      tr.insertCell().append(badge(status));

      const btns = el("div", "table-actions");
      const editLink = el("a", "icon-action");
      editLink.href = "create-template.html?v=32&id=" + encodeURIComponent(tpl.id);
      editLink.title = "Edit template";
      editLink.setAttribute("aria-label", "Edit " + tpl.name);
      editLink.innerHTML = ICONS.edit;
      btns.append(
        editLink,
        iconBtn((status === "Active" ? "Deactivate " : "Activate ") + tpl.name, ICONS.power, () => {
          const s = Store.load();
          const target = s.templates.find(x => x.id === tpl.id);
          target.status = (target.status || "Active") === "Active" ? "Inactive" : "Active";
          target.updatedAt = Store.formatNow().split(" · ")[0];
          Store.save(s);
          Store.logAudit("Admin", "Template Management", "Marked template " + target.name + " as " + target.status, target.id);
          showToast(target.name + " set to " + target.status + ".");
          renderTemplateCards(tbody, search, catFilter, statusFilter, currentPage);
        })
      );
      tr.insertCell().append(btns);
    }
    paginateAdminTable(tbody, list.length, currentPage, pageSize, nextPage => renderTemplateCards(tbody, search, catFilter, statusFilter, nextPage));
  }

  function renderMasters() {
    const theadRow = document.getElementById("admin-masters-head");
    const tbody = document.getElementById("admin-masters-body");
    const tableWrap = document.getElementById("admin-masters-table-wrap");
    const search = document.getElementById("admin-master-search");
    const statusFilter = document.getElementById("admin-master-status");
    const addBtn = document.getElementById("admin-add-master");
    const titleEl = document.getElementById("admin-master-title");
    const tplPanel = document.getElementById("admin-masters-templates-panel");
    const tplHost = document.getElementById("admin-templates-list");
    const tplSearch = document.getElementById("admin-tpl-search");
    const tplCat = document.getElementById("admin-tpl-category");
    const tplStatus = document.getElementById("admin-tpl-status");

    const CATS = [
      { key: "contractTypes", subKey: "contract-types", hash: "#contract-types", label: "Contract Types", prefix: "CT-", btnLabel: "+ Add Contract Type" },
      { key: "templates", subKey: "templates", hash: "#templates", label: "Template Management", prefix: "TPL-", btnLabel: "Add New Template", hasPlusIcon: true }
    ];
    const resolveKey = () => location.hash === "#templates" ? "templates" : "contractTypes";
    let activeKey = resolveKey();

    function syncSidebarSubActive(cat) {
      document.querySelectorAll("[data-master-sub]").forEach(link => {
        link.classList.toggle("active", link.dataset.masterSub === cat.subKey);
      });
      const crumb = document.getElementById("crumb");
      if (crumb) crumb.textContent = "Masters / " + cat.label;
      if (titleEl) titleEl.textContent = cat.label;
      document.title = "FNRC | " + cat.label + " (Admin)";
    }

    function paintAll() {
      const cat = CATS.find(c => c.key === activeKey);
      syncSidebarSubActive(cat);
      if (addBtn) {
        if (cat.hasPlusIcon) addBtn.innerHTML = ICONS.plus + "<span>" + cat.btnLabel + "</span>";
        else addBtn.textContent = cat.btnLabel;
      }
      const isTpl = activeKey === "templates";
      if (tableWrap) tableWrap.hidden = isTpl;
      const mastersPg = tableWrap?.nextElementSibling;
      if (mastersPg && (mastersPg.classList.contains("fnrc-pagination-host") || /-pagination$/i.test(mastersPg.id || ""))) {
        mastersPg.hidden = isTpl;
      }
      if (search && search.parentElement) search.parentElement.hidden = isTpl;
      if (tplPanel) tplPanel.hidden = !isTpl;

      if (isTpl) {
        if (tplCat) {
          const prev = tplCat.value;
          const types = (Store.load().masters.contractTypes || []).map(c => c.name);
          tplCat.replaceChildren(new Option("All contract types", ""));
          for (const typeName of types) tplCat.add(new Option(typeName, typeName));
          if (prev && types.includes(prev)) tplCat.value = prev;
        }
        renderTemplateCards(tplHost, tplSearch, tplCat, tplStatus);
        return;
      }

      const state = Store.load();
      const q = (search?.value || "").trim().toLowerCase();
      const sf = statusFilter?.value || "";
      if (theadRow) {
        theadRow.replaceChildren(...["Contract Type", "Status", "Action"].map(c => {
          const th = el("th", "", c);
          th.scope = "col";
          return th;
        }));
      }

      const items = (state.masters.contractTypes || []).filter(item =>
        (!q || (item.name || "").toLowerCase().includes(q)) &&
        (!sf || (item.status || "Active") === sf)
      );
      const pageSize = 10;
      paintAll._page = paintAll._page || 1;
      const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
      if (paintAll._page > totalPages) paintAll._page = totalPages;
      const pageItems = items.slice((paintAll._page - 1) * pageSize, paintAll._page * pageSize);

      tbody.replaceChildren();
      if (!items.length) {
        const td = tbody.insertRow().insertCell();
        td.colSpan = 3;
        td.className = "repository-empty";
        td.textContent = "No contract types match your search.";
        paginateAdminTable(tbody, 0, 1, pageSize, () => {});
        return;
      }
      for (const item of pageItems) {
        const tr = tbody.insertRow();
        tr.insertCell().textContent = item.name;
        tr.insertCell().append(badge(item.status || "Active"));
        const actions = el("div", "table-actions");
        actions.append(
          iconBtn("Edit " + item.name, ICONS.edit, () => openMasterModal(item)),
          iconBtn((item.status === "Active" ? "Deactivate " : "Activate ") + item.name, ICONS.power, () => {
            const s = Store.load();
            const target = s.masters.contractTypes.find(x => x.id === item.id);
            target.status = target.status === "Active" ? "Inactive" : "Active";
            Store.save(s);
            Store.logAudit("Admin", "Masters · Contract Types", target.status + " " + target.name, target.id);
            showToast(target.name + " is now " + target.status + ".");
            paintAll();
          })
        );
        tr.insertCell().append(actions);
      }
      paginateAdminTable(tbody, items.length, paintAll._page, pageSize, nextPage => { paintAll._page = nextPage; paintAll(); });
      const activePg = tableWrap?.nextElementSibling;
      if (activePg && activePg.classList.contains("fnrc-pagination-host")) {
        activePg.hidden = isTpl;
      }
    }

    function openMasterModal(existing) {
      if (activeKey === "templates") {
        location.href = "create-template.html?v=32";
        return;
      }
      const editing = Boolean(existing);
      const modalFields = [
        { name: "name", label: "Contract Type", required: true, full: true, placeholder: "Enter contract type" }
      ];
      if (editing) {
        modalFields.push({ name: "status", label: "Status", type: "select", full: true, options: ["Active", "Inactive"], required: true });
      }
      openModal({
        title: (editing ? "Edit " : "Add ") + "Contract Type",
        initial: existing || { name: "", status: "Active" },
        submitLabel: editing ? "Save changes" : "Add Contract Type",
        fields: modalFields,
        onSubmit(values, setError) {
          if (!values.name) {
            setError("Enter a contract type name.");
            return false;
          }
          const s = Store.load();
          const duplicate = s.masters.contractTypes.some(x => x.id !== existing?.id && x.name.trim().toLowerCase() === values.name.toLowerCase());
          if (duplicate) {
            setError("Contract type \"" + values.name + "\" already exists.");
            return false;
          }
          if (editing) {
            const target = s.masters.contractTypes.find(x => x.id === existing.id);
            target.name = values.name;
            target.status = values.status || "Active";
            Store.save(s);
            Store.logAudit("Admin", "Masters · Contract Types", "Updated " + values.name, existing.id);
            showToast("Updated " + values.name + ".");
          } else {
            const id = nextCode(s.masters.contractTypes, "CT-", 2);
            s.masters.contractTypes.push({ id, name: values.name, status: "Active" });
            Store.save(s);
            Store.logAudit("Admin", "Masters · Contract Types", "Added " + values.name, id);
            showToast("Added " + values.name + ".");
          }
          paintAll();
          return true;
        }
      });
    }

    if (search) search.oninput = paintAll;
    if (statusFilter) statusFilter.onchange = paintAll;
    if (tplSearch) tplSearch.oninput = () => renderTemplateCards(tplHost, tplSearch, tplCat, tplStatus);
    if (tplCat) tplCat.onchange = () => renderTemplateCards(tplHost, tplSearch, tplCat, tplStatus);
    if (tplStatus) tplStatus.onchange = () => renderTemplateCards(tplHost, tplSearch, tplCat, tplStatus);
    if (addBtn) addBtn.onclick = () => openMasterModal(null);
    window.addEventListener("hashchange", () => {
      activeKey = resolveKey();
      paintAll();
    });
    paintAll();
  }

  /* 6. Template Creation & Editing (sub-module of Masters) */
  function renderTemplates() {
    const host = document.getElementById("admin-templates-list");
    const search = document.getElementById("admin-tpl-search");
    const catFilter = document.getElementById("admin-tpl-category");
    const statusFilter = document.getElementById("admin-tpl-status");
    if (!host) return;
    const repaint = () => renderTemplateCards(host, search, catFilter, statusFilter);
    if (search) search.oninput = repaint;
    if (catFilter) catFilter.onchange = repaint;
    if (statusFilter) statusFilter.onchange = repaint;
    repaint();
  }

  function renderCreateTemplate() {
    const form = document.getElementById("admin-template-form");
    if (!form) return;
    const params = new URLSearchParams(location.search);
    const editId = params.get("id");
    const state = Store.load();
    const existing = editId ? state.templates.find(t => t.id === editId) : null;

    const pageTitleEl = document.getElementById("tpl-page-title");
    const errorEl = document.getElementById("tpl-error");
    const nameInput = document.getElementById("tpl-name");
    const typeSelect = document.getElementById("tpl-category");
    const copyGroup = document.getElementById("tpl-copy-group");
    const copySelect = document.getElementById("tpl-copy-from");
    const statusSelect = document.getElementById("tpl-status");
    const descInput = document.getElementById("tpl-desc");
    const editor = document.getElementById("tpl-editor");
    const preview = document.getElementById("tpl-preview");
    const editTab = document.getElementById("tpl-edit-tab");
    const previewTab = document.getElementById("tpl-preview-tab");
    const editPanel = document.getElementById("tpl-edit-panel");
    const previewPanel = document.getElementById("tpl-preview-panel");
    const varSearch = document.getElementById("tpl-var-search");
    const varGroupsHost = document.getElementById("tpl-var-groups");
    const varCountEl = document.getElementById("tpl-vars-count");
    const fileImport = document.getElementById("tpl-file-import");

    function showTplError(msg) {
      if (!errorEl) return;
      errorEl.textContent = msg || "";
      errorEl.hidden = !msg;
    }

    let clientLibPromise = null;
    function getClientTemplateLibrary() {
      if (!clientLibPromise) {
        clientLibPromise = fetch("../../assets/templates/client-contract-templates.json")
          .then(res => res.ok ? res.json() : {})
          .catch(() => ({}));
      }
      return clientLibPromise;
    }

    async function resolveTemplateHtml(tpl) {
      if (!tpl) return "";
      if (tpl.builtInTemplateId && !tpl.customEdited && typeof window.FNRCContractTemplatePlaceholderHtml === "function") {
        const lib = await getClientTemplateLibrary();
        const built = lib[tpl.builtInTemplateId];
        if (built?.paragraphs?.length) {
          return window.FNRCContractTemplatePlaceholderHtml(built, tpl.builtInTemplateId);
        }
      }
      return tpl.content || "";
    }

    // Populate Contract Type options from active Masters
    const activeTypes = (state.masters.contractTypes || [])
      .filter(c => (c.status || "Active") === "Active")
      .map(c => c.name);
    const existingType = existing ? Store.canonicalContractType(existing.contractType || existing.category) : "";
    if (existingType && !activeTypes.some(t => Store.canonicalContractType(t) === existingType)) {
      activeTypes.push(existingType);
    }
    typeSelect.replaceChildren(new Option("Select contract type", ""));
    for (const typeName of activeTypes) {
      typeSelect.add(new Option(typeName, typeName));
    }

    if (existing) {
      if (pageTitleEl) pageTitleEl.textContent = "Edit Template";
      document.title = "FNRC | Edit Contract Template (Admin)";
      if (copyGroup) copyGroup.hidden = true;
      nameInput.value = existing.name || "";
      const matchedOpt = activeTypes.find(t => Store.canonicalContractType(t) === existingType);
      typeSelect.value = matchedOpt || existingType || "";
      statusSelect.value = existing.status || "Active";
      descInput.value = existing.description || "";
      editor.innerHTML = existing.content || "<p></p>";
      if (existing.builtInTemplateId && !existing.customEdited) {
        resolveTemplateHtml(existing).then(html => {
          if (html) editor.innerHTML = html;
        });
      }
    } else {
      statusSelect.value = "Active";
      if (copyGroup && copySelect) {
        copyGroup.hidden = false;
        copySelect.replaceChildren(new Option("Start blank (or upload file)", ""));
        for (const tpl of (state.templates || [])) {
          const tType = tpl.contractType || tpl.category || "";
          copySelect.add(new Option(tpl.name + (tType ? " (" + tType + ")" : ""), tpl.id));
        }
        copySelect.addEventListener("change", async () => {
          const srcId = copySelect.value;
          showTplError("");
          if (!srcId) {
            editor.innerHTML = "";
            if (preview && !previewPanel?.hidden) preview.innerHTML = "";
            return;
          }
          const srcTpl = (Store.load().templates || []).find(t => t.id === srcId);
          if (!srcTpl) return;
          const html = await resolveTemplateHtml(srcTpl);
          editor.innerHTML = html || "<p></p>";
          const srcCanon = Store.canonicalContractType(srcTpl.contractType || srcTpl.category);
          const matched = activeTypes.find(t => Store.canonicalContractType(t) === srcCanon);
          if (matched) {
            typeSelect.value = matched;
            renderVariablesPanel();
          }
          if (preview && !previewPanel?.hidden) preview.innerHTML = cleanEditorHtml();
          showToast("Copied content from " + srcTpl.name + ".");
        });
      }
    }

    let savedRange = null;
    function captureSelection() {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      if (editor.contains(range.commonAncestorContainer)) {
        savedRange = range.cloneRange();
      }
    }
    editor.addEventListener("keyup", captureSelection);
    editor.addEventListener("mouseup", captureSelection);
    editor.addEventListener("blur", captureSelection);
    document.addEventListener("selectionchange", () => {
      if (document.activeElement === editor) captureSelection();
    });

    function insertVariableToken(varName) {
      const token = "{{" + varName + "}}";
      editor.focus();
      const sel = window.getSelection();
      let inserted = false;
      if (savedRange && editor.contains(savedRange.commonAncestorContainer)) {
        sel.removeAllRanges();
        sel.addRange(savedRange);
      }
      if (sel && sel.rangeCount) {
        const range = sel.getRangeAt(0);
        if (editor.contains(range.commonAncestorContainer)) {
          range.deleteContents();
          const textNode = document.createTextNode(token);
          range.insertNode(textNode);
          range.setStartAfter(textNode);
          range.setEndAfter(textNode);
          sel.removeAllRanges();
          sel.addRange(range);
          savedRange = range.cloneRange();
          inserted = true;
        }
      }
      if (!inserted) {
        editor.append(document.createTextNode(" " + token));
      }
      showToast("Inserted " + token);
    }

    function renderVariablesPanel() {
      const selectedType = typeSelect.value;
      const query = (varSearch?.value || "").trim().toLowerCase();
      const groups = Store.getVariablesForType(selectedType);
      varGroupsHost.replaceChildren();
      let totalShown = 0;

      for (const grp of groups) {
        const items = grp.items.filter(v => !query || v.toLowerCase().includes(query) || grp.group.toLowerCase().includes(query));
        if (!items.length) continue;
        const wrap = el("div", "tpl-var-group");
        wrap.append(el("div", "tpl-var-group-title", grp.group));
        for (const itemName of items) {
          totalShown++;
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "tpl-var-chip";
          chip.title = "Click to insert {{" + itemName + "}} at cursor";
          chip.append(el("b", "", itemName), el("code", "", "{{" + itemName + "}}"));
          chip.addEventListener("mousedown", e => e.preventDefault());
          chip.addEventListener("click", () => insertVariableToken(itemName));
          wrap.append(chip);
        }
        varGroupsHost.append(wrap);
      }
      if (!totalShown) {
        varGroupsHost.append(el("p", "repository-empty", "No matching variables."));
      }
      if (varCountEl) varCountEl.textContent = totalShown + (totalShown === 1 ? " variable" : " variables");
    }

    typeSelect.addEventListener("change", () => {
      showTplError("");
      renderVariablesPanel();
    });
    if (varSearch) varSearch.addEventListener("input", renderVariablesPanel);
    renderVariablesPanel();

    // Rich editor toolbar & Edit/Preview tabs
    if (editTab && previewTab && editPanel && previewPanel) {
      editTab.addEventListener("click", () => {
        editTab.setAttribute("aria-selected", "true");
        previewTab.setAttribute("aria-selected", "false");
        editPanel.hidden = false;
        previewPanel.hidden = true;
      });
      previewTab.addEventListener("click", () => {
        previewTab.setAttribute("aria-selected", "true");
        editTab.setAttribute("aria-selected", "false");
        editPanel.hidden = true;
        previewPanel.hidden = false;
        if (preview) preview.innerHTML = cleanEditorHtml();
      });
    }
    form.querySelectorAll(".contract-editor-toolbar [data-command]").forEach(btn => {
      btn.addEventListener("mousedown", e => e.preventDefault());
      btn.addEventListener("click", () => {
        editor.focus();
        document.execCommand(btn.dataset.command, false);
        captureSelection();
      });
    });
    const blockSel = document.getElementById("tpl-editor-block");
    const fontSel = document.getElementById("tpl-editor-font");
    const sizeSel = document.getElementById("tpl-editor-size");
    const colorInput = document.getElementById("tpl-editor-color");
    const highlightInput = document.getElementById("tpl-editor-highlight");
    const linkBtn = document.getElementById("tpl-editor-link");
    if (blockSel) blockSel.addEventListener("change", () => { editor.focus(); document.execCommand("formatBlock", false, blockSel.value); });
    if (fontSel) fontSel.addEventListener("change", () => { editor.focus(); document.execCommand("fontName", false, fontSel.value); });
    if (sizeSel) sizeSel.addEventListener("change", () => { editor.focus(); document.execCommand("fontSize", false, sizeSel.value); });
    if (colorInput) colorInput.addEventListener("input", () => { editor.focus(); document.execCommand("foreColor", false, colorInput.value); });
    if (highlightInput) highlightInput.addEventListener("input", () => { editor.focus(); document.execCommand("hiliteColor", false, highlightInput.value); });
    if (linkBtn) {
      linkBtn.addEventListener("mousedown", e => e.preventDefault());
      linkBtn.addEventListener("click", () => {
        const href = window.prompt("Enter link URL (https://... or mailto:...):", "https://");
        if (!href) return;
        editor.focus();
        document.execCommand("createLink", false, href);
      });
    }

    if (fileImport) {
      fileImport.addEventListener("change", () => {
        const file = fileImport.files && fileImport.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const raw = String(reader.result || "");
          if (/\.html?$/i.test(file.name)) {
            const doc = new DOMParser().parseFromString(raw, "text/html");
            doc.querySelectorAll("script,style,iframe,object").forEach(n => n.remove());
            editor.innerHTML = doc.body.innerHTML || "<p></p>";
          } else {
            const lines = raw.split(/\r?\n/);
            editor.replaceChildren(...lines.map(line => {
              const p = document.createElement("p");
              if (line.trim()) p.textContent = line;
              else p.append(document.createElement("br"));
              return p;
            }));
          }
          showTplError("");
          showToast("Loaded content from " + file.name + ".");
          fileImport.value = "";
        };
        reader.readAsText(file);
      });
    }

    function cleanEditorHtml() {
      const allowed = new Set(["P","DIV","H1","H2","H3","H4","B","STRONG","I","EM","U","S","STRIKE","OL","UL","LI","BR","TABLE","TBODY","TR","TD","TH","SPAN","FONT","A","HR"]);
      const source = new DOMParser().parseFromString(editor.innerHTML, "text/html").body;
      function copy(from, to) {
        for (const child of from.childNodes) {
          if (child.nodeType === 3) { to.append(document.createTextNode(child.textContent)); continue; }
          if (child.nodeType !== 1 || ["SCRIPT","STYLE","IFRAME","OBJECT"].includes(child.tagName)) continue;
          if (!allowed.has(child.tagName)) { copy(child, to); continue; }
          const safe = document.createElement(child.tagName.toLowerCase());
          if (["rtl","ltr"].includes(child.getAttribute("dir"))) safe.dir = child.getAttribute("dir");
          if (["left","center","right","justify"].includes(child.style.textAlign)) safe.style.textAlign = child.style.textAlign;
          if (child.tagName === "FONT") {
            if (/^(Arial|Georgia|Times New Roman)$/i.test(child.getAttribute("face") || "")) safe.setAttribute("face", child.getAttribute("face"));
            if (/^[1-7]$/.test(child.getAttribute("size") || "")) safe.setAttribute("size", child.getAttribute("size"));
            if (/^#[0-9a-f]{6}$/i.test(child.getAttribute("color") || "")) safe.setAttribute("color", child.getAttribute("color"));
          }
          if (child.tagName === "A" && /^(https?:|mailto:)/i.test(child.getAttribute("href") || "")) safe.href = child.href;
          for (const property of ["color", "backgroundColor", "fontFamily", "fontSize", "textDecoration", "marginLeft"]) {
            const value = child.style[property];
            if (value && !/[;{}<>]/.test(value)) safe.style[property] = value;
          }
          copy(child, safe);
          to.append(safe);
        }
      }
      const container = document.createElement("div");
      copy(source, container);
      return container.innerHTML;
    }

    form.onsubmit = event => {
      event.preventDefault();
      showTplError("");
      const s = Store.load();
      const tplName = nameInput.value.trim();
      const contractType = typeSelect.value.trim();
      const content = cleanEditorHtml().trim();
      const plainText = (editor.innerText || editor.textContent || "").trim();

      if (!tplName) {
        showTplError("Please enter a Template Name.");
        nameInput.focus();
        return;
      }
      if (!contractType) {
        showTplError("Please select a Contract Type.");
        typeSelect.focus();
        return;
      }
      if (!plainText) {
        showTplError("Please enter or upload template content before saving.");
        editor.focus();
        return;
      }

      const duplicate = (s.templates || []).find(t =>
        t.name && t.name.trim().toLowerCase() === tplName.toLowerCase() &&
        (!existing || t.id !== existing.id)
      );
      if (duplicate) {
        showTplError('A template named "' + duplicate.name + '" already exists. Please use a unique Template Name.');
        nameInput.focus();
        return;
      }

      const extracted = (content.match(/\{\{[^}]+\}\}/g) || []).filter((v, i, a) => a.indexOf(v) === i).join(", ");
      const todayDate = Store.formatNow().split(" · ")[0];
      const record = {
        name: tplName,
        contractType,
        status: statusSelect.value || "Active",
        description: descInput.value.trim(),
        content,
        placeholders: extracted || "None configured",
        customEdited: true,
        createdAt: existing ? (existing.createdAt || existing.updatedAt || todayDate) : todayDate,
        updatedAt: todayDate
      };
      if (existing) {
        const target = s.templates.find(t => t.id === existing.id);
        Object.assign(target, record);
        Store.save(s);
        Store.logAudit("Admin", "Template Management", "Updated template " + record.name, existing.id);
      } else {
        const id = nextCode(s.templates, "TPL-");
        s.templates.unshift({ id, ...record });
        Store.save(s);
        Store.logAudit("Admin", "Template Management", "Created template " + record.name, id);
      }
      location.href = "masters.html?v=32#templates";
    };
  }

  /* 7. Workflow Configuration (Listing Screen) */
  function renderWorkflows(page = 1) {
    const tbody = document.getElementById("admin-workflows-list");
    if (!tbody) return;
    const state = Store.load();
    const list = state.workflowDefs || [];
    const pageSize = 10;
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const current = Math.min(Math.max(1, page), totalPages);
    const pageItems = list.slice((current - 1) * pageSize, current * pageSize);
    tbody.replaceChildren();

    if (!list.length) {
      const td = tbody.insertRow().insertCell();
      td.colSpan = 5;
      td.className = "repository-empty";
      td.textContent = "No workflows configured.";
      paginateAdminTable(tbody, 0, 1, pageSize, () => {});
      return;
    }

    for (const wf of pageItems) {
      const activeStages = (wf.stages || []).filter(s => s.enabled !== false);
      const roles = [...new Set(activeStages.flatMap(s => Array.isArray(s.roles) ? s.roles : (s.role ? [s.role] : [])).filter(Boolean))];

      const tr = tbody.insertRow();
      tr.insertCell().textContent = wf.name;
      tr.insertCell().textContent = activeStages.length + (activeStages.length === 1 ? " stage" : " stages");
      tr.insertCell().textContent = roles.length ? roles.join(", ") : "—";
      tr.insertCell().append(badge(wf.status || "Active"));

      const actions = el("div", "table-actions");
      const editLink = el("a", "icon-action");
      editLink.href = "workflow-canvas.html?v=32&id=" + encodeURIComponent(wf.id);
      editLink.title = "Configure " + wf.name;
      editLink.setAttribute("aria-label", "Configure " + wf.name);
      editLink.innerHTML = ICONS.edit;
      actions.append(editLink);
      tr.insertCell().append(actions);
    }
    paginateAdminTable(tbody, list.length, current, pageSize, nextPage => renderWorkflows(nextPage));
  }

  /* 7b. Interactive Visual Workflow Canvas Editor */
  function renderWorkflowCanvas() {
    const flowRow = document.getElementById("wf-flow-row");
    const loopsSvg = document.getElementById("wf-loops-svg");
    const viewport = document.getElementById("wf-canvas-viewport");
    const stageHost = document.getElementById("wf-diagram-stage");
    const titleEl = document.getElementById("wf-canvas-title");
    const saveBtn = document.getElementById("wf-save-btn");
    const zoomOutBtn = document.getElementById("wf-zoom-out");
    const zoomInBtn = document.getElementById("wf-zoom-in");
    const zoomResetBtn = document.getElementById("wf-zoom-reset");
    const zoomLevelEl = document.getElementById("wf-zoom-level");
    if (!flowRow || !loopsSvg) return;

    const params = new URLSearchParams(location.search);
    const wfId = params.get("id") || "WF-REQ";
    const state = Store.load();
    const wf = (state.workflowDefs || []).find(w => w.id === wfId) || (state.workflowDefs || [])[0];
    if (!wf) return;

    if (titleEl) titleEl.textContent = wf.name;
    document.title = "FNRC | " + wf.name + " (Admin)";
    const crumb = document.getElementById("crumb");
    if (crumb) crumb.textContent = "Workflow Configuration / " + wf.name;

    const availableRoles = (state.roles || []).map(r => r.name).filter(Boolean);
    let zoom = 1;
    let openMenuCleanup = null;

    function closeMenu() {
      if (openMenuCleanup) {
        openMenuCleanup();
        openMenuCleanup = null;
      }
      flowRow.querySelectorAll(".wf-add-menu").forEach(m => m.remove());
    }

    function applyZoom() {
      if (stageHost) stageHost.style.transform = zoom === 1 ? "" : "scale(" + zoom + ")";
      if (zoomLevelEl) zoomLevelEl.textContent = Math.round(zoom * 100) + "%";
    }

    function drawReturnLoops() {
      if (!stageHost || !loopsSvg) return;
      const stageW = flowRow.scrollWidth;
      const stageH = flowRow.offsetHeight;
      const returning = (wf.stages || []).filter(s => s.returnTo != null);
      if (viewport) viewport.style.paddingBottom = Math.max(110, 68 + returning.length * 42) + "px";

      const svgNs = "http://www.w3.org/2000/svg";
      loopsSvg.replaceChildren();
      loopsSvg.setAttribute("width", String(stageW));
      loopsSvg.setAttribute("height", String(stageH + returning.length * 44 + 24));

      const defs = document.createElementNS(svgNs, "defs");
      const marker = document.createElementNS(svgNs, "marker");
      marker.setAttribute("id", "wf-ret-arrow");
      marker.setAttribute("viewBox", "0 0 10 10");
      marker.setAttribute("refX", "7");
      marker.setAttribute("refY", "5");
      marker.setAttribute("markerWidth", "6");
      marker.setAttribute("markerHeight", "6");
      marker.setAttribute("orient", "auto");
      const arrowPath = document.createElementNS(svgNs, "path");
      arrowPath.setAttribute("d", "M 0 1.5 L 8.5 5 L 0 8.5 z");
      arrowPath.setAttribute("fill", "#c9583e");
      marker.appendChild(arrowPath);
      defs.appendChild(marker);
      loopsSvg.appendChild(defs);

      returning.forEach((srcStage, lane) => {
        const srcEl = flowRow.querySelector('[data-order="' + srcStage.order + '"]');
        const dstEl = flowRow.querySelector('[data-order="' + srcStage.returnTo + '"]');
        if (!srcEl || !dstEl) return;

        const startX = Math.round(srcEl.offsetLeft + srcEl.offsetWidth * 0.55);
        const startY = Math.round(srcEl.offsetTop + srcEl.offsetHeight);
        const endSpread = returning.length > 1 ? (0.3 + lane * 0.16) : 0.5;
        const endX = Math.round(dstEl.offsetLeft + dstEl.offsetWidth * endSpread);
        const endY = Math.round(dstEl.offsetTop + dstEl.offsetHeight + 4);
        const laneY = Math.round(stageH + 34 + lane * 40);
        const r = 8;

        const d = [
          "M", startX, startY,
          "L", startX, laneY - r,
          "Q", startX, laneY, startX - r, laneY,
          "L", endX + r, laneY,
          "Q", endX, laneY, endX, laneY - r,
          "L", endX, endY
        ].join(" ");

        const pathEl = document.createElementNS(svgNs, "path");
        pathEl.setAttribute("d", d);
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", "#c9583e");
        pathEl.setAttribute("stroke-width", "1.6");
        pathEl.setAttribute("stroke-dasharray", "5 4");
        pathEl.setAttribute("marker-end", "url(#wf-ret-arrow)");
        loopsSvg.appendChild(pathEl);

        const labelText = srcStage.returnLabel || "Correction Required";
        const midX = Math.round((startX + endX) / 2);
        const pillW = Math.max(110, labelText.length * 6.5 + 18);
        const rect = document.createElementNS(svgNs, "rect");
        rect.setAttribute("x", String(midX - pillW / 2));
        rect.setAttribute("y", String(laneY - 11));
        rect.setAttribute("width", String(pillW));
        rect.setAttribute("height", "22");
        rect.setAttribute("rx", "11");
        rect.setAttribute("fill", "#fff5f3");
        rect.setAttribute("stroke", "#e8b9af");
        loopsSvg.appendChild(rect);

        const txt = document.createElementNS(svgNs, "text");
        txt.setAttribute("x", String(midX));
        txt.setAttribute("y", String(laneY + 4));
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("font-size", "11");
        txt.setAttribute("font-weight", "600");
        txt.setAttribute("font-family", "Inter, sans-serif");
        txt.setAttribute("fill", "#b4402a");
        txt.textContent = labelText;
        loopsSvg.appendChild(txt);
      });
    }

    function buildEdge(labelStr) {
      const edge = el("div", "wf-edge" + (labelStr ? " has-label" : ""));
      edge.append(el("div", "wf-edge-line"));
      if (labelStr) edge.append(el("span", "wf-edge-label", labelStr));
      return edge;
    }

    function paintDiagram() {
      closeMenu();
      flowRow.replaceChildren();
      const stages = wf.stages || [];

      stages.forEach((stage, sIdx) => {
        const node = el("div", "wf-node");
        node.dataset.order = String(stage.order);
        node.append(el("span", "wf-node-title", stage.order + ". " + stage.name));

        const rolesWrap = el("div", "wf-node-roles");
        const roleList = Array.isArray(stage.roles) && stage.roles.length ? stage.roles : ["Legal Officer"];

        roleList.forEach((roleName, rIdx) => {
          const chip = el("div", "wf-role-chip");
          const sel = document.createElement("select");
          sel.className = "wf-role-select";
          sel.setAttribute("aria-label", stage.name + " role " + (rIdx + 1));
          for (const optRole of availableRoles) {
            sel.add(new Option(optRole, optRole));
          }
          if (!availableRoles.includes(roleName)) sel.add(new Option(roleName, roleName));
          sel.value = roleName;
          sel.onchange = () => {
            const chosen = sel.value;
            if (stage.roles.includes(chosen) && stage.roles[rIdx] !== chosen) {
              stage.roles = stage.roles.filter((_, idx) => idx !== rIdx);
            } else {
              stage.roles[rIdx] = chosen;
            }
            paintDiagram();
          };
          chip.append(sel);

          if (roleList.length > 1) {
            const rem = document.createElement("button");
            rem.type = "button";
            rem.className = "wf-role-remove";
            rem.title = "Remove " + roleName;
            rem.setAttribute("aria-label", "Remove " + roleName + " from " + stage.name);
            rem.textContent = "×";
            rem.onclick = () => {
              stage.roles.splice(rIdx, 1);
              paintDiagram();
            };
            chip.append(rem);
          }
          rolesWrap.append(chip);
        });

        const addRoleBtn = document.createElement("button");
        addRoleBtn.type = "button";
        addRoleBtn.className = "wf-add-role-btn";
        addRoleBtn.textContent = "+";
        addRoleBtn.title = "Add another role with access to " + stage.name;
        addRoleBtn.setAttribute("aria-label", "Add role to " + stage.name);
        addRoleBtn.onclick = e => {
          e.stopPropagation();
          const alreadyOpen = rolesWrap.querySelector(".wf-add-menu");
          closeMenu();
          if (alreadyOpen) return;

          const remaining = availableRoles.filter(r => !stage.roles.includes(r));
          if (!remaining.length) {
            showToast("All available system roles are already assigned to this step.");
            return;
          }
          const menu = el("div", "wf-add-menu");
          for (const candidate of remaining) {
            const item = document.createElement("button");
            item.type = "button";
            item.textContent = "+ " + candidate;
            item.onclick = ev => {
              ev.stopPropagation();
              stage.roles.push(candidate);
              paintDiagram();
            };
            menu.append(item);
          }
          rolesWrap.append(menu);
          const onDocClick = () => closeMenu();
          setTimeout(() => document.addEventListener("click", onDocClick, { once: true }), 0);
          openMenuCleanup = () => document.removeEventListener("click", onDocClick);
        };

        rolesWrap.append(addRoleBtn);
        node.append(rolesWrap);
        flowRow.append(node);

        if (sIdx < stages.length - 1 || wf.terminalLabel) {
          flowRow.append(buildEdge(stage.forwardLabel));
        }
      });

      if (wf.terminalLabel) {
        const term = el("div", "wf-terminal-pill");
        term.textContent = "✓ " + wf.terminalLabel;
        flowRow.append(term);
      }

      requestAnimationFrame(drawReturnLoops);
    }

    if (zoomOutBtn) zoomOutBtn.onclick = () => { zoom = Math.max(0.75, Math.round((zoom - 0.1) * 10) / 10); applyZoom(); };
    if (zoomInBtn) zoomInBtn.onclick = () => { zoom = Math.min(1.25, Math.round((zoom + 0.1) * 10) / 10); applyZoom(); };
    if (zoomResetBtn) zoomResetBtn.onclick = () => { zoom = 1; applyZoom(); };
    window.addEventListener("resize", () => requestAnimationFrame(drawReturnLoops));

    if (saveBtn) {
      saveBtn.onclick = () => {
        const s = Store.load();
        const target = (s.workflowDefs || []).find(w => w.id === wf.id);
        if (target) target.stages = wf.stages;
        Store.save(s);
        Store.logAudit("Admin", "Workflow Configuration", "Updated role assignments for " + wf.name, wf.id);
        location.href = "workflows.html?v=32";
      };
    }

    paintDiagram();
  }

  /* 8. Notifications & Alerts */
  function renderNotifications() {
    const tbody = document.getElementById("admin-notif-body");
    const addBtn = document.getElementById("admin-add-notif");
    const saveBtn = document.getElementById("admin-save-notif");
    let state = Store.load();
    let page = 1;
    const pageSize = 10;

    function paint() {
      if (!tbody) return;
      const list = state.notifications || [];
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (page > totalPages) page = totalPages;
      const pageItems = list.slice((page - 1) * pageSize, page * pageSize);

      tbody.replaceChildren(...pageItems.map(rule => {
        const tr = document.createElement("tr");
        tr.insertCell().textContent = rule.event;
        tr.insertCell().textContent = rule.recipients;
        tr.insertCell().textContent = rule.timing;

        ["email", "inApp", "uaePass"].forEach(ch => {
          const td = tr.insertCell();
          td.className = "admin-perm-cell";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = Boolean(rule[ch]);
          cb.setAttribute("aria-label", rule.event + " via " + ch);
          cb.onchange = () => { rule[ch] = cb.checked; };
          td.append(cb);
        });

        tr.insertCell().append(badge(rule.active ? "Active" : "Disabled"));
        const actions = el("div", "table-actions");
        actions.append(
          iconBtn("Toggle " + rule.event, ICONS.power, () => {
            rule.active = !rule.active;
            Store.save(state);
            Store.logAudit("Admin", "Notifications", (rule.active ? "Enabled" : "Disabled") + " alert: " + rule.event, rule.id);
            showToast(rule.event + (rule.active ? " enabled." : " disabled."));
            paint();
          })
        );
        tr.insertCell().append(actions);
        return tr;
      }));
      paginateAdminTable(tbody, list.length, page, pageSize, nextPage => { page = nextPage; paint(); });
    }

    if (saveBtn) {
      saveBtn.onclick = () => {
        Store.save(state);
        Store.logAudit("Admin", "Notifications", "Updated notification channels and triggers", state.notifications.length + " rules");
        showToast("Notification & alert preferences saved.");
      };
    }

    if (addBtn) {
      addBtn.onclick = () => {
        openModal({
          title: "Add Alert Rule",
          submitLabel: "Add rule",
          fields: [
            { name: "event", label: "Trigger Event", required: true, placeholder: "e.g. Supporting Document Missing" },
            { name: "recipients", label: "Recipient Roles", required: true, placeholder: "e.g. Legal Officer, HR" },
            { name: "timing", label: "Dispatch Timing", type: "select", options: ["Immediate", "24h Escalation", "Daily 08:00 GST", "Weekly Summary"], required: true }
          ],
          onSubmit(values) {
            const id = nextCode(state.notifications, "ALR-", 2);
            state.notifications.push({ id, ...values, email: true, inApp: true, uaePass: false, active: true });
            Store.save(state);
            Store.logAudit("Admin", "Notifications", "Created alert rule: " + values.event, id);
            showToast("Added notification rule.");
            paint();
          }
        });
      };
    }

    paint();
  }

  /* 9. System Settings (Stacked Configuration Panels matching FNRC System Configuration) */
  function renderSettings() {
    const state = Store.load();
    const sCfg = state.settings || {};
    const supCfg = state.supplierIntegration || {};

    const sanitizeHtml = html => {
      const tpl = document.createElement("template");
      tpl.innerHTML = String(html || "");
      tpl.content.querySelectorAll("script, iframe, object, embed").forEach(n => n.remove());
      tpl.content.querySelectorAll("*").forEach(node => {
        for (const attr of [...node.attributes]) {
          if (/^on/i.test(attr.name) || (/^(href|src)$/i.test(attr.name) && /^\s*javascript:/i.test(attr.value))) {
            node.removeAttribute(attr.name);
          }
        }
      });
      return tpl.innerHTML;
    };

    const val = id => document.getElementById(id);
    const setVal = (id, value) => {
      const node = val(id);
      if (!node) return;
      if (node.type === "checkbox") node.checked = Boolean(value);
      else node.value = value ?? "";
    };

    // 1. Email Layout Configuration + Live Preview
    const headerEd = val("set-email-header");
    const footerEd = val("set-email-footer");
    const prevHeader = val("set-email-preview-header");
    const prevFooter = val("set-email-preview-footer");

    function updateEmailPreview() {
      if (prevHeader && headerEd) prevHeader.innerHTML = sanitizeHtml(headerEd.innerHTML);
      if (prevFooter && footerEd) prevFooter.innerHTML = sanitizeHtml(footerEd.innerHTML);
    }

    if (headerEd) {
      headerEd.innerHTML = sanitizeHtml(sCfg.emailHeaderHtml || Store.DEFAULT_STATE.settings.emailHeaderHtml);
      headerEd.addEventListener("input", updateEmailPreview);
    }
    if (footerEd) {
      footerEd.innerHTML = sanitizeHtml(sCfg.emailFooterHtml || Store.DEFAULT_STATE.settings.emailFooterHtml);
      footerEd.addEventListener("input", updateEmailPreview);
    }
    updateEmailPreview();

    document.querySelectorAll("[data-rte-target]").forEach(toolbar => {
      const target = val(toolbar.dataset.rteTarget);
      if (!target) return;
      toolbar.querySelectorAll("button[data-cmd]").forEach(btn => {
        btn.onmousedown = e => e.preventDefault();
        btn.onclick = () => {
          const cmd = btn.dataset.cmd;
          target.focus();
          if (cmd === "createLink") {
            const url = window.prompt("Enter link URL", "https://fnrc.gov.ae");
            if (url && /^https?:/i.test(url.trim())) {
              document.execCommand("createLink", false, url.trim());
            }
          } else {
            document.execCommand(cmd, false, null);
          }
          updateEmailPreview();
        };
      });
    });

    // 2. SMS Configuration
    setVal("set-sms-url", sCfg.smsApiUrl);
    setVal("set-sms-sender", sCfg.smsSenderId);
    setVal("set-sms-user", sCfg.smsUsername);
    setVal("set-sms-pass", sCfg.smsPassword);

    // 3. Email (SMTP) Configuration
    setVal("set-smtp-host", sCfg.smtpHost);
    setVal("set-smtp-port", sCfg.smtpPort);
    setVal("set-smtp-user", sCfg.smtpUsername);
    setVal("set-smtp-pass", sCfg.smtpPassword);

    // 4. AI Configuration
    setVal("set-ai-endpoint", sCfg.aiEndpoint);
    setVal("set-ai-key", sCfg.aiApiKey);
    setVal("set-ai-deploy", sCfg.aiDeploymentName);
    setVal("set-ai-tokens", sCfg.aiMaxTokens);
    setVal("set-ai-on", sCfg.aiFeaturesEnabled);

    // 5. UAE Pass Configuration
    setVal("set-uaepass-url", sCfg.uaePassUrl);
    setVal("set-uaepass-client", sCfg.uaePassClientId);
    setVal("set-uaepass-secret", sCfg.uaePassClientSecret);
    setVal("set-uaepass-env", sCfg.uaePassEnv);
    setVal("set-uaepass-on", sCfg.uaePassEnabled);
    setVal("set-eseal-on", sCfg.eSealEnabled);

    // 6. QR Code Verification & Archival Coverage
    setVal("set-qr-on", sCfg.qrVerificationEnabled);
    setVal("set-local-on", sCfg.localArchivalEnabled);
    setVal("set-cloud-on", sCfg.cloudArchivalEnabled);
    setVal("set-qr-url", sCfg.qrBaseUrl);
    setVal("set-qr-coverage", sCfg.qrCoverage || "Executed & E-Sealed Contracts Only");
    setVal("set-qr-hash", sCfg.qrHashAlgorithm || "SHA-256 + UAE PASS Digital Digest");
    setVal("set-qr-policy", sCfg.qrValidationPolicy || "Permanent (Matches Contract Lifecycle)");
    setVal("set-local-path", sCfg.localArchivalPath);
    setVal("set-cloud-bucket", sCfg.cloudArchivalBucket);

    // 8. Supplier/Vendor Integration Configuration
    setVal("set-sup-on", supCfg.enabled);
    setVal("set-sup-auto", supCfg.autoCreateRequest);
    setVal("set-sup-url", supCfg.endpointUrl);
    setVal("set-sup-secret", supCfg.webhookSecret || "••••••••••••••••••••");
    setVal("set-sup-auth", supCfg.authMethod);
    setVal("set-sup-freq", supCfg.syncFrequency);

    function paintSupplierSyncMeta(cfg) {
      const lastEl = val("set-sup-last-sync");
      const badgeEl = val("set-sup-badge");
      const sumEl = val("set-sup-summary");
      if (lastEl) lastEl.textContent = cfg.lastSync || "—";
      if (badgeEl) {
        badgeEl.className = "badge " + (cfg.enabled ? "green" : "amber");
        badgeEl.replaceChildren(el("span", "badge-dot"), cfg.enabled ? "Connected" : "Paused");
      }
      if (sumEl) {
        sumEl.textContent = cfg.enabled
          ? ((cfg.mappings || []).length + " active field mappings · " + (cfg.logs || []).length + " sync runs")
          : "Integration paused by Admin";
      }
    }
    paintSupplierSyncMeta(supCfg);

    // 9. ERP Employee Sync
    setVal("set-erp-emp-url", sCfg.erpEmployeeApiUrl);
    setVal("set-erp-login-url", sCfg.erpLoginApiUrl);

    // 10. Document Expiry Threshold
    setVal("set-doc-expiry-days", sCfg.docExpiryReminderDays ?? 30);

    function paintErpSyncMeta(currentState) {
      const st = currentState.settings || {};
      const empCount = (currentState.employees || []).length;
      const lastEl = val("set-erp-last-sync");
      const statusEl = val("set-erp-status");
      const countEl = val("set-erp-count");
      if (lastEl) lastEl.textContent = st.erpLastSyncTime || "—";
      if (statusEl) statusEl.replaceChildren(el("span", "badge-dot"), st.erpSyncStatus || "Completed");
      if (countEl) countEl.textContent = "Synced " + (st.erpSyncCount || empCount) + " employee records";
    }
    paintErpSyncMeta(state);

    function saveSettingsPatch(patch, auditMsg, toastMsg) {
      const s = Store.load();
      s.settings = { ...s.settings, ...patch };
      Store.save(s);
      Store.logAudit("Admin", "System Settings", auditMsg, "SYS-CONFIG");
      showToast(toastMsg);
    }

    const bindForm = (formId, onSave) => {
      const form = val(formId);
      if (form) {
        form.onsubmit = event => {
          event.preventDefault();
          onSave();
        };
      }
    };

    bindForm("cfg-email-layout-form", () => {
      saveSettingsPatch({
        emailHeaderHtml: sanitizeHtml(headerEd?.innerHTML || ""),
        emailFooterHtml: sanitizeHtml(footerEd?.innerHTML || "")
      }, "Updated global email header and footer layout", "Email layout configuration updated.");
    });

    bindForm("cfg-sms-form", () => {
      saveSettingsPatch({
        smsApiUrl: val("set-sms-url").value.trim(),
        smsSenderId: val("set-sms-sender").value.trim(),
        smsUsername: val("set-sms-user").value.trim(),
        smsPassword: val("set-sms-pass").value
      }, "Updated SMS gateway configuration", "SMS configuration updated.");
    });

    bindForm("cfg-smtp-form", () => {
      saveSettingsPatch({
        smtpHost: val("set-smtp-host").value.trim(),
        smtpPort: val("set-smtp-port").value.trim(),
        smtpUsername: val("set-smtp-user").value.trim(),
        smtpPassword: val("set-smtp-pass").value
      }, "Updated SMTP email configuration", "Email configuration updated.");
    });

    bindForm("cfg-ai-form", () => {
      saveSettingsPatch({
        aiEndpoint: val("set-ai-endpoint").value.trim(),
        aiApiKey: val("set-ai-key").value,
        aiDeploymentName: val("set-ai-deploy").value.trim(),
        aiMaxTokens: Number(val("set-ai-tokens").value) || 16384,
        aiFeaturesEnabled: val("set-ai-on").checked
      }, "Updated AI endpoint and token configuration", "AI configuration updated.");
    });

    bindForm("cfg-uaepass-form", () => {
      saveSettingsPatch({
        uaePassUrl: val("set-uaepass-url").value.trim(),
        uaePassClientId: val("set-uaepass-client").value.trim(),
        uaePassClientSecret: val("set-uaepass-secret").value,
        uaePassEnv: val("set-uaepass-env").value,
        uaePassEnabled: val("set-uaepass-on").checked,
        eSealEnabled: val("set-eseal-on").checked
      }, "Updated UAE PASS & E-Seal configuration", "UAE Pass configuration updated.");
    });

    bindForm("cfg-qr-form", () => {
      saveSettingsPatch({
        qrVerificationEnabled: val("set-qr-on").checked,
        localArchivalEnabled: val("set-local-on").checked,
        cloudArchivalEnabled: val("set-cloud-on").checked,
        qrBaseUrl: val("set-qr-url").value.trim(),
        qrCoverage: val("set-qr-coverage").value,
        qrHashAlgorithm: val("set-qr-hash").value,
        qrValidationPolicy: val("set-qr-policy").value,
        localArchivalPath: val("set-local-path").value.trim(),
        cloudArchivalBucket: val("set-cloud-bucket").value.trim()
      }, "Updated QR code verification coverage and archival settings", "QR verification & archival settings updated.");
    });

    bindForm("cfg-supplier-form", () => {
      const s = Store.load();
      s.supplierIntegration = {
        ...s.supplierIntegration,
        enabled: val("set-sup-on").checked,
        autoCreateRequest: val("set-sup-auto").checked,
        endpointUrl: val("set-sup-url").value.trim(),
        webhookSecret: val("set-sup-secret").value,
        authMethod: val("set-sup-auth").value.trim(),
        syncFrequency: val("set-sup-freq").value.trim()
      };
      Store.save(s);
      Store.logAudit("Admin", "Supplier Integration", "Updated Supplier/Vendor integration configuration", "SUP-API");
      paintSupplierSyncMeta(s.supplierIntegration);
      showToast("Supplier/Vendor integration configuration updated.");
    });

    const supSyncBtn = val("set-sup-sync-now");
    if (supSyncBtn) {
      supSyncBtn.onclick = () => {
        const s = Store.load();
        const cfg = s.supplierIntegration;
        const id = nextCode(cfg.logs || [], "SYNC-", 4);
        const now = Store.formatNow();
        cfg.lastSync = now;
        cfg.logs = cfg.logs || [];
        cfg.logs.unshift({
          id,
          timestamp: now,
          vendor: "Fujairah Quarry & Logistics Co.",
          record: "Heartbeat OK",
          outcome: "Success",
          notes: "System Settings connectivity check & intake queue verified"
        });
        Store.save(s);
        Store.logAudit("Admin", "Supplier Integration", "Executed manual supplier API sync test from System Settings", id);
        paintSupplierSyncMeta(cfg);
        showToast("Supplier/Vendor sync verified (" + id + ").");
      };
    }

    bindForm("cfg-erp-form", () => {
      saveSettingsPatch({
        erpEmployeeApiUrl: val("set-erp-emp-url").value.trim(),
        erpLoginApiUrl: val("set-erp-login-url").value.trim()
      }, "Updated ERP employee sync endpoints", "ERP Employee Sync settings updated.");
    });

    bindForm("cfg-expiry-form", () => {
      const days = Math.max(1, Math.min(365, Math.round(Number(val("set-doc-expiry-days")?.value) || 30)));
      if (val("set-doc-expiry-days")) val("set-doc-expiry-days").value = days;
      saveSettingsPatch({
        docExpiryReminderDays: days
      }, "Updated Document Expiry Threshold to " + days + " days", "Document Expiry Threshold updated (" + days + " days).");
    });

    const erpSyncBtn = val("set-erp-sync-now");
    if (erpSyncBtn) {
      erpSyncBtn.onclick = () => {
        const res = Store.syncEmployees();
        paintErpSyncMeta(Store.load());
        showToast(res.added
          ? ("Synced " + res.total + " employee records (" + res.added + " newly added).")
          : ("Synced " + res.total + " employee records."));
      };
    }

    const resetBtn = val("admin-reset-defaults");
    if (resetBtn) {
      resetBtn.onclick = () => {
        Store.resetDefaults();
        showToast("Admin configuration reset to FNRC defaults.");
        setTimeout(() => location.reload(), 600);
      };
    }
  }

  /* 10. Supplier/Vendor Integration */
  function renderIntegrations() {
    let state = Store.load();
    const cfg = state.supplierIntegration;

    const elOn = document.getElementById("sup-enabled");
    const elUrl = document.getElementById("sup-endpoint");
    const elAuth = document.getElementById("sup-auth");
    const elFreq = document.getElementById("sup-freq");
    const elAuto = document.getElementById("sup-auto-create");
    const elLast = document.getElementById("sup-last-sync");

    if (elOn) elOn.checked = cfg.enabled;
    if (elUrl) elUrl.value = cfg.endpointUrl;
    if (elAuth) elAuth.value = cfg.authMethod;
    if (elFreq) elFreq.value = cfg.syncFrequency;
    if (elAuto) elAuto.checked = cfg.autoCreateRequest;
    if (elLast) elLast.textContent = cfg.lastSync;

    let mapPage = 1;
    let logPage = 1;
    const pageSize = 10;

    function paintMappings() {
      const tbody = document.getElementById("sup-mappings-body");
      if (!tbody) return;
      const list = cfg.mappings || [];
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (mapPage > totalPages) mapPage = totalPages;
      const pageItems = list.slice((mapPage - 1) * pageSize, mapPage * pageSize);
      tbody.replaceChildren(...pageItems.map(m => {
        const tr = document.createElement("tr");
        tr.insertCell().textContent = m.sourceField;
        tr.insertCell().textContent = m.targetField;
        tr.insertCell().textContent = m.transform;
        tr.insertCell().append(badge(m.status));
        return tr;
      }));
      paginateAdminTable(tbody, list.length, mapPage, pageSize, nextPage => { mapPage = nextPage; paintMappings(); });
    }

    function paintLogs() {
      const tbody = document.getElementById("sup-logs-body");
      if (!tbody) return;
      const list = cfg.logs || [];
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (logPage > totalPages) logPage = totalPages;
      const pageItems = list.slice((logPage - 1) * pageSize, logPage * pageSize);
      tbody.replaceChildren(...pageItems.map(l => {
        const tr = document.createElement("tr");
        tr.insertCell().textContent = l.id;
        tr.insertCell().textContent = l.timestamp;
        tr.insertCell().textContent = l.vendor;
        tr.insertCell().textContent = l.record;
        tr.insertCell().append(badge(l.outcome));
        tr.insertCell().textContent = l.notes;
        return tr;
      }));
      paginateAdminTable(tbody, list.length, logPage, pageSize, nextPage => { logPage = nextPage; paintLogs(); });
    }

    const form = document.getElementById("admin-supplier-form");
    if (form) {
      form.onsubmit = event => {
        event.preventDefault();
        cfg.enabled = elOn.checked;
        cfg.endpointUrl = elUrl.value.trim();
        cfg.authMethod = elAuth.value;
        cfg.syncFrequency = elFreq.value;
        cfg.autoCreateRequest = elAuto.checked;
        Store.save(state);
        Store.logAudit("Admin", "Supplier Integration", "Updated supplier platform endpoint configuration", "SUP-API");
        showToast("Supplier integration settings saved.");
      };
    }

    const syncBtn = document.getElementById("sup-sync-now");
    if (syncBtn) {
      syncBtn.onclick = () => {
        const id = nextCode(cfg.logs, "SYNC-", 4);
        const now = Store.formatNow();
        cfg.lastSync = now;
        cfg.logs.unshift({
          id,
          timestamp: now,
          vendor: "Fujairah Quarry & Logistics Co.",
          record: "Heartbeat OK",
          outcome: "Success",
          notes: "Manual connectivity test & queue poll completed (0 pending payloads)"
        });
        if (elLast) elLast.textContent = now;
        Store.save(state);
        Store.logAudit("Admin", "Supplier Integration", "Executed manual supplier API sync test", id);
        showToast("Supplier platform sync verified (" + id + ").");
        paintLogs();
      };
    }

    const addMapBtn = document.getElementById("sup-add-mapping");
    if (addMapBtn) {
      addMapBtn.onclick = () => {
        openModal({
          title: "Add Payload Field Mapping",
          submitLabel: "Add mapping",
          fields: [
            { name: "sourceField", label: "Supplier JSON Field", required: true, placeholder: "e.g. tender.deliveryPeriodMonths" },
            { name: "targetField", label: "FNRC Contract Field", required: true, placeholder: "e.g. Proposed duration" },
            { name: "transform", label: "Transformation Rule", required: true, defaultValue: "Direct UTF-8" }
          ],
          onSubmit(values) {
            cfg.mappings.push({ ...values, status: "Active" });
            Store.save(state);
            Store.logAudit("Admin", "Supplier Integration", "Added field mapping: " + values.sourceField, "MAP");
            showToast("Added field mapping.");
            paintMappings();
          }
        });
      };
    }

    paintMappings();
    paintLogs();
  }

  /* 12. Reports & Analytics */
  async function renderReports() {
    const state = Store.load();
    const dbData = await Store.readPrototypeDb();
    const samples = window.FNRCRepositorySamples || [];
    const contracts = [...dbData.contracts];
    for (const s of samples) {
      if (!contracts.some(c => c.id === s.id)) contracts.push(s);
    }
    const requests = dbData.requests;

    const kpiHost = document.getElementById("admin-report-kpis");
    const chartHost = document.getElementById("admin-report-bars");
    const tbody = document.getElementById("admin-report-body");
    const titleEl = document.getElementById("admin-report-title");
    const exportBtn = document.getElementById("admin-report-export");
    const reportBtns = document.querySelectorAll("[data-report-kind]");

    const archivedCount = contracts.filter(c => c.status === "E-Sealed and Archived").length;
    const pendingCount = contracts.filter(c => c.status && c.status !== "E-Sealed and Archived").length + requests.filter(r => ["Submitted", "Resubmitted", "Correction Requested"].includes(r.status)).length;

    if (kpiHost) {
      const kpis = [
        { label: "Total Tracked Contracts", value: contracts.length },
        { label: "E-Sealed & Archived", value: archivedCount },
        { label: "Active Requests & Reviews", value: pendingCount },
        { label: "Audit Trail Events", value: state.auditLogs.length }
      ];
      kpiHost.replaceChildren(...kpis.map(k => {
        const box = el("div", "kpi");
        box.append(el("small", "", k.label), el("strong", "", k.value));
        return box;
      }));
    }

    let currentRows = [];
    let currentHeaders = ["Metric", "Count", "Share / Notes"];

    function buildDataset(kind) {
      if (kind === "types") {
        const counts = new Map();
        for (const c of contracts) counts.set(c.type || "Other", (counts.get(c.type || "Other") || 0) + 1);
        for (const r of requests) counts.set(r.type || "Other", (counts.get(r.type || "Other") || 0) + 1);
        const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
        return {
          title: "Contract Volume by Agreement Type",
          headers: ["Contract Type", "Records", "Share"],
          rows: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({
            label: name, value: count, note: Math.round((count / total) * 100) + "% of tracked activity"
          }))
        };
      }
      if (kind === "sla") {
        return {
          title: "Workflow Stage SLA & Throughput",
          headers: ["Workflow Stage", "Target SLA (Days)", "Governance Rule"],
          rows: state.workflows.map(w => ({
            label: w.order + ". " + w.stage,
            value: w.slaDays,
            note: w.actor + " · " + (w.returnGate ? "Return Gate Enabled" : "Forward Gate")
          }))
        };
      }
      if (kind === "governance") {
        return {
          title: "Platform Governance & Audit Summary",
          headers: ["Admin Asset", "Active Count", "Details"],
          rows: [
            { label: "Active Users", value: state.users.filter(u => u.status === "Active").length, note: state.users.length + " total provisioned accounts" },
            { label: "Employees Directory", value: state.employees.filter(e => e.status === "Active").length, note: "Ready for HR / Legal requests" },
            { label: "Approved Templates", value: state.templates.filter(t => t.status === "Approved").length, note: state.templates.length + " templates in library" },
            { label: "Active Alert Rules", value: state.notifications.filter(n => n.active).length, note: "Multi-channel dispatch rules" },
            { label: "Audit Log Entries", value: state.auditLogs.length, note: "Recorded across modules" }
          ]
        };
      }
      return {
        title: "Portfolio & Lifecycle Status Summary",
        headers: ["Category", "Count", "Notes"],
        rows: [
          { label: "E-Sealed and Archived", value: archivedCount, note: "Final signed + QR verified + mirrored" },
          { label: "In Legal / Review Pipeline", value: contracts.filter(c => c.status !== "E-Sealed and Archived").length, note: "Drafting, HOL vetting, DG or Counterparty" },
          { label: "Open Contract Requests", value: requests.filter(r => !r.draft).length, note: "Submitted from HR, Legal, or Vendor Portal" },
          { label: "Draft Requests", value: requests.filter(r => r.draft).length, note: "Saved locally awaiting submission" }
        ]
      };
    }

    function selectReport(kind) {
      reportBtns.forEach(b => b.classList.toggle("active", b.dataset.reportKind === kind));
      const data = buildDataset(kind);
      currentHeaders = data.headers;
      currentRows = data.rows.map(r => [r.label, r.value, r.note]);
      if (titleEl) titleEl.textContent = data.title;

      const maxVal = Math.max(1, ...data.rows.map(r => Number(r.value) || 0));
      if (chartHost) {
        chartHost.replaceChildren(...data.rows.map(r => {
          const item = el("div", "admin-bar-row");
          const top = el("div", "admin-bar-meta");
          top.append(el("span", "", r.label), el("strong", "", r.value));
          const track = el("div", "admin-bar-track");
          const fill = el("div", "admin-bar-fill");
          fill.style.width = Math.max(6, Math.round(((Number(r.value) || 0) / maxVal) * 100)) + "%";
          track.append(fill);
          item.append(top, track);
          return item;
        }));
      }

      if (tbody) {
        const paintReportPage = (reportPage = 1) => {
          const pageSize = 10;
          const totalPages = Math.max(1, Math.ceil(data.rows.length / pageSize));
          const current = Math.min(Math.max(1, reportPage), totalPages);
          const pageItems = data.rows.slice((current - 1) * pageSize, current * pageSize);
          tbody.replaceChildren(...pageItems.map(r => {
            const tr = document.createElement("tr");
            [r.label, r.value, r.note].forEach(v => tr.insertCell().textContent = v);
            return tr;
          }));
          paginateAdminTable(tbody, data.rows.length, current, pageSize, nextPage => paintReportPage(nextPage));
        };
        paintReportPage(1);
      }
    }

    reportBtns.forEach(btn => { btn.onclick = () => selectReport(btn.dataset.reportKind); });
    if (exportBtn) {
      exportBtn.onclick = () => {
        downloadCsv("fnrc-admin-report.csv", currentHeaders, currentRows);
        Store.logAudit("Admin", "Reports & Analytics", "Exported analytics report CSV", "RPT-CSV");
      };
    }
    selectReport("portfolio");
  }

  hydrateTopbarNotifications();

  const RUNNERS = {
    dashboard: renderDashboard,
    users: renderUsers,
    "external-users": renderExternalUsers,
    "external-user-detail": renderExternalUserDetail,
    roles: renderRoles,
    employees: renderEmployees,
    masters: renderMasters,
    templates: renderTemplates,
    "create-template": renderCreateTemplate,
    workflows: renderWorkflows,
    "workflow-canvas": renderWorkflowCanvas,
    notifications: renderNotifications,
    settings: renderSettings,
    integrations: renderIntegrations,
    reports: renderReports
  };

  if (RUNNERS[pageKey]) RUNNERS[pageKey]();
})();
