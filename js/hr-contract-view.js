(() => {
  "use strict";
  const requestId = new URLSearchParams(location.search).get("requestId");
  const byId = id => document.getElementById(id);
  const error = byId("hr-contract-error");

  const openDatabase = () => new Promise((resolve, reject) => {
    const request = indexedDB.open("fnrc-hr-prototype", 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("requests")) request.result.createObjectStore("requests", { keyPath: "id" });
      if (!request.result.objectStoreNames.contains("contracts")) request.result.createObjectStore("contracts", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  const readAll = (db, store) => new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  async function start() {
    if (!requestId) {
      error.textContent = "Choose a contract from Contracts.";
      return;
    }
    const db = await openDatabase();
    const [contracts, requests] = await Promise.all([readAll(db, "contracts"), readAll(db, "requests")]);
    const contract = contracts.find(item => item.requestId === requestId);
    if (!contract) {
      error.textContent = "This contract draft has not been created yet.";
      return;
    }
    const request = requests.find(item => item.id === requestId);

    byId("hr-contract-content").hidden = false;
    byId("hr-contract-title").textContent = contract.title || "Contract Details";
    byId("hr-contract-id").textContent = requestId + " / " + contract.id;

    const status = contract.status || "Draft";
    const badge = byId("hr-status-badge");
    badge.textContent = status;
    badge.className = "badge " + (
      status === "Pending Head of Legal Review" || status === "Counterparty Approved" ? "amber" :
      /Correction|Rejected|Returned/i.test(status) ? "red" :
      /Signed|Approved|Archived/i.test(status) ? "green" : "blue"
    );

    const context = byId("hr-contract-context");
    for (const [name, value] of [["Request ID", requestId], ["Contract Type", contract.type || request?.type || "Employment Agreement"]]) {
      const item = document.createElement("div");
      item.className = "draft-context-item";
      const label = document.createElement("small");
      label.textContent = name;
      const detail = document.createElement("b");
      detail.textContent = value;
      item.append(label, detail);
      context.append(item);
    }

    const values = byId("hr-request-values");
    for (const [name, value] of Object.entries(request?.values || {})) {
      if (value == null || value === "" || ["Remarks", "Drafting notes"].includes(name)) continue;
      const item = document.createElement("div");
      item.className = "draft-inspector-item";
      const label = document.createElement("small");
      label.textContent = name;
      const detailText = Array.isArray(value)
        ? value.map(entry =>
          entry && entry.file instanceof Blob
            ? (entry.name || "Supporting document") + (entry.file.name ? " (" + entry.file.name + ")" : "")
            : (entry?.name || entry)
        ).filter(Boolean).join(", ")
        : (value instanceof Blob ? (value.name || "Attached file") : String(value));
      if (!detailText) continue;
      const detail = document.createElement("span");
      detail.textContent = detailText;
      item.append(label, detail);
      values.append(item);
    }

    const snapshots = Array.isArray(contract.versions) && contract.versions.length
      ? contract.versions
      : [{ number: contract.version || 1, title: contract.title, body: contract.body }];
    const version = byId("hr-version");
    for (const item of snapshots) {
      version.add(new Option("Version " + item.number + (item === snapshots.at(-1) ? " (Latest)" : ""), String(item.number)));
    }
    version.value = String(snapshots.at(-1).number);
    version.disabled = snapshots.length === 1;

    function renderVersion() {
      const selected = snapshots.find(item => String(item.number) === version.value) || snapshots.at(-1);
      byId("hr-contract-number").value = contract.id;
      byId("hr-contract-name").value = selected.title || contract.title || "";
      const docEl = byId("hr-contract-document");
      docEl.innerHTML = selected.body || contract.body || "<p>No contract document is available.</p>";
      docEl.querySelectorAll("[contenteditable]").forEach(node => node.removeAttribute("contenteditable"));
      const latestSelected = version.value === String(snapshots.at(-1).number);
      if (latestSelected && window.FNRCContractQR) window.FNRCContractQR.render(docEl, contract);
      else docEl.querySelector(".contract-qr-panel")?.remove();
      const wordBtn = byId("hr-download-word");
      if (wordBtn) wordBtn.hidden = true;
    }

    version.onchange = renderVersion;
    if (window.FNRCContractActivity) {
      window.FNRCContractActivity.bindTabs("hr");
      const count = window.FNRCContractActivity.render(byId("hr-activity-list"), contract);
      byId("hr-activity-tab").textContent = "Activity Log (" + count + ")";
    }
    renderVersion();

    byId("hr-download-pdf").onclick = () => {
      window.print();
    };
  }

  start().catch(cause => {
    error.textContent = "Could not load contract details. " + (cause?.message || "");
  });
})();
