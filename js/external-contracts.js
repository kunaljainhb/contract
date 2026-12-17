(() => {
  "use strict";
  const id = sessionStorage.getItem("fnrc-prototype-counterparty-id");
  if (!id) { location.replace("contract-review.html"); return; }
  if (window.FNRCAdminStore?.isExternalUserActive && !window.FNRCAdminStore.isExternalUserActive(id)) {
    document.getElementById("external-list-message").textContent = "Access denied. This External User account is currently Inactive. Your assigned contracts remain preserved until access is restored by Admin.";
    return;
  }
  const digits = value => String(value || "").replace(/\D/g, "");
  const target = new URLSearchParams(location.search).get("target");
  const search = document.getElementById("external-contract-search");
  const filter = document.getElementById("external-status-filter");
  const body = document.getElementById("external-contract-body");
  const eyeIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  document.getElementById("external-logout").onclick = () => {
    sessionStorage.removeItem("fnrc-prototype-counterparty-id");
    location.assign("contract-review.html");
  };
  async function start() {
    const db = await new Promise((resolve,reject) => {
      const open = indexedDB.open("fnrc-hr-prototype",2);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const contracts = await new Promise((resolve,reject) => {
      const query = db.transaction("contracts").objectStore("contracts").getAll();
      query.onsuccess = () => resolve(query.result);
      query.onerror = () => reject(query.error);
    });
    db.close();
    const items = contracts.filter(item => digits(item.share?.emiratesId) === digits(id) ||
      digits(item.signingShare?.emiratesId) === digits(id)).sort((a,b) => (b.updated || b.created || 0) - (a.updated || a.created || 0));
    if (!items.length) {
      sessionStorage.removeItem("fnrc-prototype-counterparty-id");
      location.replace("uae-pass-demo.html");
      return;
    }
    const completed = item => ["E-Sealed and Archived","Executed","Archived"].includes(item.status);
    const review = item => item.status === "Shared with Counterparty" && item.share?.state === "Pending Your Review" &&
      (!item.share.expiresAt || item.share.expiresAt > Date.now());
    const sign = item => item.status === "Shared for Counterparty Signing" && item.signingShare?.state === "Pending Counterparty Signature" &&
      (!item.signingShare.expiresAt || item.signingShare.expiresAt > Date.now());
    const statuses = new Set();
    for (const item of items) {
      const row = body.insertRow();
      const relatedToken = sign(item) ? item.signingShare.token : review(item) ? item.share.token : null;
      const isTarget = target && (item.share?.token === target || item.signingShare?.token === target);
      if (isTarget) row.className = "external-target-row";
      const date = item.created ? new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(new Date(item.created)) : "—";
      const required = completed(item) ? "None" : review(item) ? "Review contract" : sign(item) ? "Sign contract" : "No action now";
      const status = completed(item) ? "Executed & Archived" : review(item) ? "Pending Counterparty Review" : sign(item) ? "Pending Counterparty Signature" : item.status;
      statuses.add(status);
      for (const value of [item.id,item.title || "Contract",item.type || "Contract",item.party || item.share?.name || item.signingShare?.name || "—",date,status,required]) row.insertCell().textContent = value;
      const link = document.createElement("a");
      link.className = "icon-action";
      link.title = "View contract";
      link.setAttribute("aria-label","View contract "+item.id);
      link.innerHTML = eyeIcon;
      link.href = relatedToken ? "contract-review.html?token=" + encodeURIComponent(relatedToken) :
        "contract-review.html?contractId=" + encodeURIComponent(item.id);
      const actionGroup = document.createElement("div");
      actionGroup.className = "table-actions";
      actionGroup.append(link);
      row.insertCell().append(actionGroup);
      row.dataset.search = [item.id,item.title,item.type,item.party,status,required].join(" ").toLowerCase();
      row.dataset.status = status;
    }
    for (const status of [...statuses].sort()) filter.add(new Option(status,status));
    const empty = body.insertRow();
    empty.className = "external-empty-row";
    const cell = empty.insertCell(); cell.colSpan = 8; cell.textContent = "No matching contracts found.";
    function applyFilter(resetPage = true) {
      const query = search.value.trim().toLowerCase();
      let visible = 0;
      for (const row of body.rows) {
        if (row === empty) continue;
        const hidden = !(row.dataset.search.includes(query) && (!filter.value || row.dataset.status === filter.value));
        row.dataset.filteredOut = hidden ? "1" : "0";
        row.hidden = hidden;
        if (!hidden) visible++;
      }
      empty.hidden = visible > 0;
      if (window.FNRCPagination) {
        window.FNRCPagination.apply(body, { pageSize: 10, resetPage: Boolean(resetPage) });
      }
    }
    search.oninput = filter.onchange = () => applyFilter(true);
    applyFilter(true);
    if (target) {
      const assignedTarget = items.some(item => item.share?.token === target || item.signingShare?.token === target);
      document.getElementById("external-list-message").textContent = assignedTarget ? "The contract from your invitation is highlighted below." : "This invitation is unavailable. Your contracts are shown below.";
    }
  }
  start().catch(() => { document.getElementById("external-list-message").textContent = "Could not load your contracts."; });
})();
