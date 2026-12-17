(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const contractId = params.get("contractId");
  const role = ["legal","head","dg","admin","hr"].includes(params.get("from")) ? params.get("from") : "legal";
  const base = role === "head" ? "head-of-legal/" : role === "dg" ? "dg/" : role === "admin" ? "admin/" : role === "hr" ? "hr/" : "";
  const repository = base + "repository.html" + (role === "admin" ? "?v=32" : "");
  const dashboard = role === "legal" ? "../index.html" : base + "dashboard.html" + (role === "dg" ? "?v=2" : role === "admin" ? "?v=32" : "");
  document.getElementById("archive-brand-link").href = dashboard;
  document.getElementById("archive-dashboard-link").href = dashboard;
  const requestLink = document.getElementById("archive-request-link");
  if (role === "legal") {
    requestLink.href = "requests.html";
  } else if (role === "hr") {
    const empLink = document.createElement("a");
    empLink.className = "nav-item";
    empLink.href = "hr/employees.html";
    empLink.innerHTML = '<span class="nav-icon"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span><span>Employee Data</span>';
    requestLink.before(empLink);
    requestLink.href = "hr/my-requests.html";
    const reqSpan = requestLink.querySelector("span:last-child");
    if (reqSpan) reqSpan.textContent = "My Requests";
  } else {
    requestLink.remove();
  }
  const repoLink = document.getElementById("archive-repository-link");
  repoLink.href = repository;
  if (role === "hr") {
    const repoSpan = repoLink.querySelector("span:last-child");
    if (repoSpan) repoSpan.textContent = "Contract Repository";
  }
  const crumbLink = document.getElementById("archive-breadcrumb-link");
  crumbLink.href = repository;
  if (role === "hr") crumbLink.textContent = "Contract Repository";
  const backLink = document.getElementById("archive-back");
  backLink.href = repository;
  if (role === "hr") backLink.textContent = "← Back to Contract Repository";
  const contractsLink = document.getElementById("archive-contracts-link");
  if (role === "admin") contractsLink.remove();
  else contractsLink.href = base + "contracts.html";
  const reportsLink = document.getElementById("archive-reports-link");
  if (role === "hr") reportsLink.remove();
  else reportsLink.href = base + "reports.html";
  const archiveRoleEl = document.getElementById("archive-role");
  if (archiveRoleEl) archiveRoleEl.textContent = "Role: " + (role === "head" ? "Head of Legal" : role === "dg" ? "Director General" : role === "admin" ? "Admin" : role === "hr" ? "HR" : "Legal Officer");
  const error = document.getElementById("archive-error");
  const date = value => {
    if (!value) return "Not provided";
    const parsed = new Date(value);
    return Number.isNaN(parsed.valueOf()) ? String(value) : new Intl.DateTimeFormat("en-GB", {day:"2-digit", month:"short", year:"numeric"}).format(parsed);
  };
  if (!contractId) { error.textContent = "No contract was selected."; return; }
  const open = indexedDB.open("fnrc-hr-prototype", 2);
  open.onsuccess = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains("contracts")) { error.textContent = "Contract unavailable."; db.close(); return; }
    const request = db.transaction("contracts").objectStore("contracts").get(contractId);
    request.onsuccess = () => {
      const contract = request.result || (window.FNRCRepositorySamples || []).find(item => item.id === contractId);
      if (!contract || (contract.status !== "E-Sealed and Archived" && !contract.registeredExisting && !(window.FNRCRepoStatus?.STATUSES || []).includes(contract.status))) { error.textContent = "Archived contract unavailable."; return; }
      const render = sourceRequest => {
      const values = sourceRequest?.values || {};
      const requestDate = pattern => Object.entries(values).find(([name,value]) => pattern.test(name) && typeof value === "string")?.[1];
      const startVal = contract.startDate || requestDate(/^(contract start date|start date|commencement date|effective date)$/i);
      const endVal = contract.endDate || contract.expiryDate || requestDate(/^(contract end date|end date|expiry date|expiration date)$/i);
      const statusInfo = window.FNRCRepoStatus?.compute
        ? window.FNRCRepoStatus.compute(contract, { startDate: startVal, endDate: endVal })
        : { status: contract.status || "Active", tone: "green", subtext: "" };
      document.title = contract.id + " | FNRC Contract";
      document.getElementById("archive-title").textContent = contract.title || "Archived Contract";
      document.getElementById("archive-id").textContent = contract.id;
      document.getElementById("archive-name").textContent = contract.title || "Not provided";
      document.getElementById("archive-type").textContent = contract.type || "Contract";
      document.getElementById("archive-party").textContent = contract.party || contract.share?.name || "Not provided";
      document.getElementById("archive-request").textContent = contract.requestId || "Not provided";
      document.getElementById("archive-start").textContent = date(startVal);
      document.getElementById("archive-end").textContent = date(endVal);
      const statusEl = document.getElementById("archive-status");
      statusEl.textContent = statusInfo.status;
      statusEl.className = "badge archive-overview-status " + statusInfo.tone;
      let statusSubEl = document.getElementById("archive-status-sub");
      if (!statusSubEl && statusEl.parentElement) {
        statusSubEl = document.createElement("small");
        statusSubEl.id = "archive-status-sub";
        statusSubEl.className = "repo-expiry-sub";
        const wrap = document.createElement("div");
        wrap.className = "repo-status-cell repo-status-right";
        statusEl.replaceWith(wrap);
        wrap.append(statusEl, statusSubEl);
      }
      if (statusSubEl) {
        statusSubEl.textContent = statusInfo.subtext || "";
        statusSubEl.hidden = !statusInfo.subtext;
      }
      const pickRequestField = pattern => Object.entries(values).find(([name, value]) => pattern.test(name) && value != null && value !== "" && typeof value !== "object")?.[1];
      const department = contract.department || pickRequestField(/^(requesting department|department|division)$/i) || (contract.owner === "HR" ? "Human Resources" : "Legal");
      const rawValue = contract.value != null && contract.value !== "" ? contract.value : pickRequestField(/value|amount|salary|compensation|fee|budget|price|cost/i);
      const currency = contract.currency || pickRequestField(/currency/i) || "AED";
      const formattedValue = rawValue != null && rawValue !== "" && !Number.isNaN(Number(String(rawValue).replace(/,/g, "")))
        ? Number(String(rawValue).replace(/,/g, "")).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + currency
        : (rawValue ? String(rawValue) : "Not specified");
      const archivedDate = contract.seal?.time || contract.created || contract.updated;
      const remarks = contract.remarks || pickRequestField(/^(remarks|drafting notes|notes|purpose and scope|description)$/i) || "No remarks recorded";
      const grid = document.getElementById("archive-overview-grid");
      if (grid) {
        const extraFields = [
          ["Department", department || "Not provided"],
          ["Contract Value", formattedValue],
          ["Record Source", contract.registeredExisting ? "Registered Existing Contract" : "Workflow Executed Contract"],
          ["Archived / Saved Date", archivedDate ? date(archivedDate) : "Not provided"],
          ["Remarks", remarks]
        ];
        if (contract.registeredBy) extraFields.splice(3, 0, ["Registered By", contract.registeredBy]);
        for (const [label, val] of extraFields) {
          const cell = document.createElement("div");
          const sm = document.createElement("small");
          sm.textContent = label;
          const b = document.createElement("b");
          b.textContent = val;
          cell.append(sm, b);
          grid.append(cell);
        }
      }
      const docsCard = document.getElementById("archive-attachments-card");
      const docsList = document.getElementById("archive-attachments");
      if (docsCard && docsList && Array.isArray(contract.documents) && contract.documents.length) {
        docsList.replaceChildren();
        contract.documents.forEach(doc => {
          const isPdf = /\.pdf$/i.test(doc.name || "") || doc.type === "application/pdf";
          const row = document.createElement("div");
          row.className = "archive-doc-row";
          const left = document.createElement("div");
          left.className = "reg-doc-left";
          const badge = document.createElement("span");
          badge.className = "reg-doc-badge " + (isPdf ? "is-pdf" : "is-doc");
          badge.textContent = isPdf ? "PDF" : "DOCX";
          const meta = document.createElement("div");
          meta.className = "reg-doc-meta";
          const strong = document.createElement("strong");
          strong.textContent = doc.name || "Contract Document";
          const sm = document.createElement("small");
          const sizeBytes = Number(doc.size || doc.file?.size || 0);
          sm.textContent = sizeBytes >= 1024 * 1024 ? (sizeBytes / (1024 * 1024)).toFixed(2) + " MB" : sizeBytes >= 1024 ? Math.round(sizeBytes / 1024) + " KB" : sizeBytes + " B";
          meta.append(strong, sm);
          left.append(badge, meta);
          row.append(left);
          if (doc.file instanceof Blob) {
            const url = URL.createObjectURL(doc.file);
            const btn = document.createElement("a");
            btn.className = "secondary";
            btn.href = url;
            btn.download = doc.name || "contract-document";
            btn.textContent = "Download";
            row.append(btn);
          } else {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "secondary";
            btn.textContent = "Download PDF";
            btn.onclick = () => window.print();
            row.append(btn);
          }
          docsList.append(row);
        });
        docsCard.hidden = false;
      }
      const documentArea = document.getElementById("archive-document");
      documentArea.innerHTML = contract.finalDocument?.body || contract.body || "";
      document.getElementById("archive-content").hidden = false;
      window.FNRCContractQR.render(documentArea, contract);
      document.getElementById("archive-download").onclick = () => window.print();
      if (params.get("print") === "1") setTimeout(() => window.print(), 450);
      };
      if (contract.requestId && db.objectStoreNames.contains("requests")) {
        const source = db.transaction("requests").objectStore("requests").get(contract.requestId);
        source.onsuccess = () => { db.close(); render(source.result); };
        source.onerror = () => { db.close(); render(null); };
      } else { db.close(); render(null); }
    };
    request.onerror = () => { error.textContent = "Could not load the contract."; db.close(); };
  };
  open.onerror = () => { error.textContent = "Could not load the contract."; };
})();
