(() => {
  "use strict";
  const body = document.getElementById("repository-contract-body");
  if (!body) return;
  const search = document.getElementById("repository-search");
  const typeFilter = document.getElementById("repository-type");
  const statusFilter = document.getElementById("repository-status");
  const message = document.getElementById("repository-message");
  const role = location.pathname.includes("/dg/") ? "dg" : location.pathname.includes("/head-of-legal/") ? "head" : location.pathname.includes("/admin/") ? "admin" : location.pathname.includes("/hr/") ? "hr" : "legal";
  const date = value => {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.valueOf()) ? String(value) : new Intl.DateTimeFormat("en-GB", {day:"2-digit", month:"short", year:"numeric"}).format(parsed);
  };
  const icon = kind => kind === "view" ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>' : '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>';
  const documentUrl = item => (role === "legal" ? "" : "../") + "archive-document.html?contractId=" + encodeURIComponent(item.id) + "&from=" + encodeURIComponent(role);
  const viewUrl = item => documentUrl(item);
  const downloadUrl = item => documentUrl(item) + "&print=1";
  function addAction(container, label, href, graphic) {
    const link = document.createElement("a");
    link.className = "icon-action";
    link.href = href;
    link.title = label;
    link.setAttribute("aria-label", label);
    link.innerHTML = icon(graphic);
    if (graphic === "download") link.target = "_blank";
    container.append(link);
  }
  function resolveStatus(item) {
    if (window.FNRCRepoStatus?.compute) return window.FNRCRepoStatus.compute(item);
    return { status: "Active", tone: "green", subtext: "" };
  }
  function render(items) {
    body.replaceChildren();
    for (const item of items) {
      const row = body.insertRow();
      const statusInfo = resolveStatus(item);
      const values = [item.id, item.title || "Contract", item.type || "Contract", item.party || item.share?.name || "—", item.requestId || "—", date(item.startDate), date(item.endDate || item.expiryDate)];
      values.forEach(value => row.insertCell().textContent = value);
      const statusCell = row.insertCell();
      const statusWrap = document.createElement("div");
      statusWrap.className = "repo-status-cell";
      const badge = document.createElement("span");
      badge.className = "badge " + statusInfo.tone;
      const dot = document.createElement("span");
      dot.className = "badge-dot";
      badge.append(dot, statusInfo.status);
      statusWrap.append(badge);
      if (statusInfo.subtext) {
        const sub = document.createElement("small");
        sub.className = "repo-expiry-sub";
        sub.textContent = statusInfo.subtext;
        statusWrap.append(sub);
      }
      statusCell.append(statusWrap);
      const actions = document.createElement("div");
      actions.className = "table-actions";
      addAction(actions, "View contract", viewUrl(item), "view");
      addAction(actions, "Download contract PDF", downloadUrl(item), "download");
      row.insertCell().append(actions);
      row.dataset.search = [...values, statusInfo.status, statusInfo.subtext].join(" ").toLowerCase();
      row.dataset.type = item.type || "Contract";
      row.dataset.status = statusInfo.status;
    }
    const empty = body.insertRow();
    empty.className = "repository-empty-row";
    const cell = empty.insertCell();
    cell.colSpan = 9;
    cell.className = "repository-empty";
    cell.textContent = items.length ? "No matching contracts found." : "No archived contracts yet.";
    function applyFilters(resetPage = true) {
      const query = search.value.trim().toLowerCase();
      let visible = 0;
      for (const row of body.rows) {
        if (row === empty) continue;
        const hidden = !(row.dataset.search.includes(query) && (!typeFilter.value || row.dataset.type === typeFilter.value) && (!statusFilter.value || row.dataset.status === statusFilter.value));
        row.dataset.filteredOut = hidden ? "1" : "0";
        row.hidden = hidden;
        if (!hidden) visible++;
      }
      empty.hidden = visible > 0;
      if (window.FNRCPagination) {
        window.FNRCPagination.apply(body, { pageSize: 10, resetPage: Boolean(resetPage) });
      }
    }
    search.oninput = typeFilter.onchange = statusFilter.onchange = () => applyFilters(true);
    applyFilters(true);
  }
  const open = indexedDB.open("fnrc-hr-prototype", 2);
  const scopeItems = list => role === "hr"
    ? list.filter(item => item.owner === "HR" || item.type === "Employment Agreement")
    : list;
  open.onsuccess = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains("contracts")) {
      db.close();
      const fallback = scopeItems(window.FNRCRepositorySamples || []);
      for (const type of [...new Set(fallback.map(item => item.type || "Contract"))].sort()) typeFilter.add(new Option(type, type));
      for (const status of (window.FNRCRepoStatus?.STATUSES || ["Upcoming", "Active", "Expiring Soon", "Expired"])) statusFilter.add(new Option(status, status));
      render(fallback);
      return;
    }
    const query = db.transaction("contracts").objectStore("contracts").getAll();
    query.onsuccess = () => {
      const archived = query.result.filter(item => item.status === "E-Sealed and Archived" || item.registeredExisting === true || (window.FNRCRepoStatus?.STATUSES || []).includes(item.status));
      const existingIds = new Set(query.result.map(item => item.id));
      archived.push(...(window.FNRCRepositorySamples || []).filter(item => !existingIds.has(item.id)));
      const items = scopeItems(archived);
      items.sort((a,b) => (b.seal?.time || b.updated || 0) - (a.seal?.time || a.updated || 0));
      for (const type of [...new Set(items.map(item => item.type || "Contract"))].sort()) typeFilter.add(new Option(type, type));
      for (const status of (window.FNRCRepoStatus?.STATUSES || ["Upcoming", "Active", "Expiring Soon", "Expired"])) statusFilter.add(new Option(status, status));
      render(items);
      db.close();
    };
    query.onerror = () => { message.textContent = "Could not load archived contracts."; db.close(); };
  };
  open.onerror = () => { message.textContent = "Could not load saved contracts. Showing sample entries."; render(scopeItems(window.FNRCRepositorySamples || [])); };
})();
