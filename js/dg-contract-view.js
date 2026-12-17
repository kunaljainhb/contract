(() => {
  "use strict";
  const requestId = new URLSearchParams(location.search).get("requestId");
  const byId = id => document.getElementById(id);
  const error = byId("dg-contract-error");
  const digits = value => String(value || "").replace(/\D/g, "");
  const openDatabase = () => new Promise((resolve, reject) => {
    const request = indexedDB.open("fnrc-hr-prototype", 2);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const readAll = (db, store) => new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  function update(db, contract, allowed, nextStatus, action, remarks, extra = {}) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["contracts", "requests"], "readwrite");
      const contracts = tx.objectStore("contracts");
      const requests = tx.objectStore("requests");
      let saved;
      contracts.get(contract.id).onsuccess = event => {
        const current = event.target.result;
        if (!current || !allowed.includes(current.status)) { tx.abort(); return; }
        const now = Date.now();
        const activity = {time: now, user: "Director General", role: "GM / DG", action, remarks};
        saved = {...current, ...extra, status: nextStatus, updated: now,
          activities: [...(current.activities || []), activity]};
        contracts.put(saved);
        requests.get(requestId).onsuccess = result => {
          const request = result.target.result;
          if (request) { request.activities = [...(request.activities || []), activity]; requests.put(request); }
        };
      };
      tx.oncomplete = () => resolve(saved);
      tx.onabort = () => reject(new Error("The contract has changed. Reload to see its current status."));
      tx.onerror = () => reject(tx.error);
    });
  }
  async function start() {
    if (!requestId) { error.textContent = "Choose a contract from the listing."; return; }
    const db = await openDatabase();
    const contracts = await readAll(db, "contracts");
    let contract = contracts.find(item => item.requestId === requestId && item.status !== "Draft");
    if (!contract) { error.textContent = "This contract is unavailable."; return; }
    const requests = await readAll(db, "requests");
    const request = requests.find(item => item.id === requestId);
    byId("dg-contract-content").hidden = false;
    byId("dg-contract-title").textContent = "Contract Review & Signing";
    byId("dg-contract-id").textContent = requestId + " / " + contract.id;
    const context = byId("dg-contract-context");
    for (const [name, value] of [["Request ID", requestId], ["Contract Type", contract.type || request?.type || "Contract"]]) {
      const item = document.createElement("div"); item.className = "draft-context-item";
      const label = document.createElement("small"); label.textContent = name;
      const detail = document.createElement("b"); detail.textContent = value;
      item.append(label, detail); context.append(item);
    }
    const values = byId("dg-request-values");
    for (const [name, value] of Object.entries(request?.values || {})) {
      if (value == null || value === "" || ["Remarks", "Drafting notes"].includes(name)) continue;
      const item = document.createElement("div"); item.className = "draft-inspector-item";
      const label = document.createElement("small"); label.textContent = name;
      const detailText = Array.isArray(value) ? value.map(entry =>
        entry && entry.file instanceof Blob ? (entry.name || "Supporting document") + (entry.file.name ? " (" + entry.file.name + ")" : "") :
        entry?.name || entry
      ).filter(Boolean).join(", ") :
        value instanceof Blob ? value.name || "Attached file" : String(value);
      if (!detailText) continue;
      const detail = document.createElement("span");
      detail.textContent = detailText;
      item.append(label, detail); values.append(item);
    }
    const snapshots = Array.isArray(contract.versions) && contract.versions.length ? contract.versions :
      [{number: contract.version || 1, title: contract.title, body: contract.body}];
    const version = byId("dg-version");
    for (const item of snapshots) version.add(new Option("Version " + item.number +
      (item === snapshots.at(-1) ? " (Latest)" : ""), String(item.number)));
    version.value = String(snapshots.at(-1).number);
    version.disabled = snapshots.length === 1;
    function renderVersion() {
      const selected = snapshots.find(item => String(item.number) === version.value) || snapshots.at(-1);
      byId("dg-contract-number").value = contract.id;
      byId("dg-contract-name").value = selected.title || contract.title || "";
      byId("dg-contract-document").innerHTML = selected.body || contract.body || "<p>No contract document is available.</p>";
      byId("dg-contract-document").querySelectorAll("[contenteditable]").forEach(node => node.removeAttribute("contenteditable"));
      render();
    }
    version.onchange = renderVersion;
    window.FNRCContractActivity.bindTabs("dg");
    function refreshActivity() {
      const count = window.FNRCContractActivity.render(byId("dg-activity-list"), contract);
      byId("dg-activity-tab").textContent = "Activity Log (" + count + ")";
    }
    refreshActivity();
    byId("dg-share-id").textContent = contract.id;
    byId("dg-share-type").textContent = contract.type || "Contract";
    byId("dg-share-name").textContent = contract.title || "Contract";
    const actionMessage = byId("dg-action-message");
    function render() {
      const latestSelected = version.value === String(snapshots.at(-1).number);
      if (latestSelected) window.FNRCContractQR.render(byId("dg-contract-document"), contract);
      else byId("dg-contract-document").querySelector(".contract-qr-panel")?.remove();
      byId("dg-status-badge").textContent = contract.status;
      byId("dg-status-badge").className = "badge " + (/Correction/i.test(contract.status) ? "red" : /Signed|Approved|Archived/i.test(contract.status) ? "green" : "blue");
      byId("dg-decision-form").hidden = contract.status !== "Counterparty Approved" || !latestSelected;
      byId("dg-request-correction").hidden = contract.status !== "Counterparty Approved" || !latestSelected;
      byId("dg-sign").hidden = contract.status !== "Counterparty Approved" || !latestSelected;
      byId("dg-share-signing").hidden = contract.status !== "Signed by Director General" || !latestSelected;
      byId("dg-view-signing-link").hidden = contract.status !== "Shared for Counterparty Signing" || !latestSelected;
      byId("dg-download-word").hidden = Boolean(contract.qrIssuedAt || contract.share?.state === "Counterparty Approved");
    }
    renderVersion();
    function filename(extension) { return (byId("dg-contract-name").value || contract.id).replace(/[\\/:*?"<>|]/g, "-").slice(0, 90) + "." + extension; }
    byId("dg-download-word").onclick = () => {
      const html = '<!doctype html><html><head><meta charset="utf-8"><style>body{font:11pt Arial,sans-serif;line-height:1.5;margin:25mm}</style></head><body>' + byId("dg-contract-document").innerHTML + '</body></html>';
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob(["\ufeff", html], {type: "application/msword"}));
      link.download = filename("doc"); link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    };
    byId("dg-download-pdf").onclick = () => window.print();
    byId("dg-request-correction").onclick = async () => {
      const remarks = byId("dg-remarks").value.trim();
      if (!remarks) { actionMessage.textContent = "Enter remarks for the correction request."; byId("dg-remarks").focus(); return; }
      try {
        contract = await update(db, contract, ["Counterparty Approved"], "DG Correction Required", "DG Correction Required", remarks);
        byId("dg-remarks").value = ""; actionMessage.textContent = "Returned to Legal Officer for revision."; render(); refreshActivity();
      } catch (cause) { actionMessage.textContent = cause.message; }
    };
    const signDialog = byId("dg-sign-dialog");
    byId("dg-sign").onclick = () => signDialog.showModal();
    byId("dg-close-sign").onclick = byId("dg-cancel-sign").onclick = () => signDialog.close();
    byId("dg-confirm-sign").onclick = async () => {
      try {
        const signedAt = Date.now();
        contract = await update(db, contract, ["Counterparty Approved"], "Signed by Director General", "Signed by Director General",
          "Prototype signing confirmation recorded.", {dgSignature: {time: signedAt, documentRef: contract.id + "-DG-prototype"}});
        signDialog.close(); actionMessage.textContent = "DG prototype signature recorded. Share the contract for counterparty signing."; render(); refreshActivity();
      } catch (cause) { actionMessage.textContent = cause.message; signDialog.close(); }
    };
    const shareDialog = byId("dg-share-dialog");
    function showShare(result = false) {
      const previous = contract.signingShare || contract.share || {};
      byId("dg-share-recipient").value = previous.name || "";
      byId("dg-share-emirates").value = previous.emiratesId || "";
      byId("dg-share-mobile").value = previous.mobile || "";
      byId("dg-share-email").value = previous.email || "";
      byId("dg-share-error").textContent = "";
      byId("dg-share-generated").hidden = !result;
      byId("dg-generate-share").hidden = result;
      byId("dg-cancel-share").hidden = result;
      byId("dg-done-share").hidden = !result;
      if (result && contract.signingShare) byId("dg-share-link").value = new URL("../external/contract-review.html?token=" + encodeURIComponent(contract.signingShare.token), location.href).href;
      if (!shareDialog.open) shareDialog.showModal();
    }
    byId("dg-share-signing").onclick = () => showShare(false);
    byId("dg-view-signing-link").onclick = () => showShare(true);
    byId("dg-close-share").onclick = byId("dg-cancel-share").onclick = byId("dg-done-share").onclick = () => shareDialog.close();
    byId("dg-share-expiring").onchange = event => { byId("dg-share-expiry-field").hidden = !event.target.checked; };
    byId("dg-copy-link").onclick = async () => {
      try { await navigator.clipboard.writeText(byId("dg-share-link").value); byId("dg-copy-message").textContent = "Link copied."; }
      catch { byId("dg-share-link").select(); byId("dg-copy-message").textContent = "Select and copy the link."; }
    };
    byId("dg-share-form").onsubmit = async event => {
      event.preventDefault();
      const name = byId("dg-share-recipient").value.trim();
      const emiratesId = digits(byId("dg-share-emirates").value);
      const mobile = byId("dg-share-mobile").value.trim();
      const email = byId("dg-share-email").value.trim();
      const shareError = byId("dg-share-error");
      if (!name || !/^\d{15}$/.test(emiratesId) || digits(mobile).length < 7 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        shareError.textContent = "Enter a name, complete 15-digit Emirates ID, valid mobile number and email address."; return;
      }
      let expiresAt = null;
      if (byId("dg-share-expiring").checked) {
        const date = byId("dg-share-expiry").value;
        expiresAt = date ? new Date(date + "T23:59:59").getTime() : NaN;
        if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) { shareError.textContent = "Choose a future expiration date."; return; }
      }
      const bytes = new Uint8Array(24); crypto.getRandomValues(bytes);
      const token = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
      const share = {token, name, emiratesId, mobile, email, expiresAt, created: Date.now(), title: contract.title,
        body: contract.body, state: "Pending Counterparty Signature", kind: "signature"};
      try {
        contract = await update(db, contract, ["Signed by Director General"], "Shared for Counterparty Signing", "Shared for Counterparty Signing",
          "Prototype signing link generated for " + name + ".", {signingShare: share});
        if (window.FNRCAdminStore?.upsertExternalUserFromShare) {
          window.FNRCAdminStore.upsertExternalUserFromShare({
            emiratesId,
            name,
            email,
            contractId: contract.id,
            sharedBy: "GM / DG"
          });
        }
        render(); refreshActivity(); showShare(true);
      } catch (cause) { shareError.textContent = cause.message; }
    };
  }
  start().catch(cause => { error.textContent = "Could not load contract details. " + cause.message; });
})();
