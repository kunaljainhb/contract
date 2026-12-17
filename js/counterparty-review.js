(() => {
  "use strict";
  const token = new URLSearchParams(location.search).get("token");
  const contractId = new URLSearchParams(location.search).get("contractId");
  const access = document.getElementById("counterparty-access");
  const contractPanel = document.getElementById("counterparty-contract");
  const error = document.getElementById("counterparty-error");
  const message = document.getElementById("counterparty-message");
  const remarksField = document.getElementById("counterparty-remarks");
  const authorizedId = sessionStorage.getItem("fnrc-prototype-counterparty-id");
  const digits = value => String(value || "").replace(/\D/g,"");
  const openDatabase = () => new Promise((resolve,reject) => {
    const open = indexedDB.open("fnrc-hr-prototype",2);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const all = (db,store) => new Promise((resolve,reject) => {
    const query = db.transaction(store).objectStore(store).getAll();
    query.onsuccess = () => resolve(query.result);
    query.onerror = () => reject(query.error);
  });
  async function start() {
    document.getElementById("external-detail-logout").onclick = () => {
      sessionStorage.removeItem("fnrc-prototype-counterparty-id");
      location.assign("contract-review.html");
    };
    document.getElementById("counterparty-login").onclick = () => location.assign("uae-pass-demo.html" + location.search);
    if (!authorizedId) return;
    if (window.FNRCAdminStore?.isExternalUserActive && !window.FNRCAdminStore.isExternalUserActive(authorizedId)) {
      error.textContent = "Access denied. Your External User account is Inactive. Assigned contract records remain preserved until access is restored by FNRC Admin.";
      return;
    }
    if (!token && !contractId) { location.replace("my-contracts.html"); return; }
    const db = await openDatabase();
    const contracts = await all(db,"contracts");
    let contract = token ? contracts.find(item => item.share?.token === token || item.signingShare?.token === token) :
      contracts.find(item => item.id === contractId);
    let signing = Boolean(token && contract?.signingShare?.token === token);
    let share = signing ? contract?.signingShare : contract?.signingShare && ["Signed by Counterparty","E-Sealed and Archived","Executed","Archived"].includes(contract.status) ? contract.signingShare : contract?.share;
    const assigned = contract && (digits(contract.share?.emiratesId) === digits(authorizedId) ||
      digits(contract.signingShare?.emiratesId) === digits(authorizedId));
    if (!assigned) { error.textContent = "This contract is not assigned to your Emirates ID."; return; }
    if (token) {
      if (!share || (signing ? !((contract.status === "Shared for Counterparty Signing" && share.state === "Pending Counterparty Signature") ||
          (contract.status === "E-Sealed and Archived" && share.state === "Signed by Counterparty")) :
          contract.status !== "Shared with Counterparty" || share.state !== "Pending Your Review")) {
        error.textContent = "This link is unavailable. Ask FNRC for a current link.";
        return;
      }
      if (contract.status !== "E-Sealed and Archived" && share.expiresAt && Date.now() > share.expiresAt) {
        error.textContent = "This review link has expired. Ask Head of Legal for a replacement link.";
        return;
      }
    }
    if (authorizedId) {
      error.textContent = "";
      const enteredId = digits(authorizedId);
      if (!share || digits(share.emiratesId) !== enteredId) {
        error.textContent = "No active shared contract matches this Emirates ID.";
        return;
      }
      if (token && contract.status !== "E-Sealed and Archived" && share.expiresAt && Date.now() > share.expiresAt) {
        error.textContent = "This review link has expired. Ask Head of Legal for a replacement link.";
        return;
      }
      access.hidden = true;
      document.getElementById("external-login-main").hidden = true;
      document.getElementById("external-detail-shell").hidden = false;
      contractPanel.hidden = false;
      document.getElementById("counterparty-number").textContent = contract.id;
      document.getElementById("counterparty-name").textContent = contract.title || share.title;
      document.getElementById("counterparty-type").textContent = contract.type || "Contract";
      document.getElementById("counterparty-document").innerHTML = contract.finalDocument?.body || share.body;
      window.FNRCContractQR.render(document.getElementById("counterparty-document"), contract);
      document.querySelector("#counterparty-contract .page-head h1").textContent = contract.status === "E-Sealed and Archived" ? "Final Contract" : signing ? "Contract Signing" : "Contract Review";
      document.getElementById("counterparty-download-word").hidden = Boolean(signing || contract.qrIssuedAt || contract.status === "E-Sealed and Archived");
      document.getElementById("counterparty-remarks-card").hidden = signing || !token;
      document.getElementById("counterparty-request-correction").hidden = signing || !token;
      document.getElementById("counterparty-approve").hidden = signing || !token;
      document.getElementById("counterparty-sign").hidden = !signing;
      if (!token || contract.status === "E-Sealed and Archived") document.getElementById("counterparty-review-actions").hidden = true;
    }
    function filename(extension) {
      return (share.title || contract.title || contract.id).replace(/[\\/:*?"<>|]/g,"-").slice(0,90)+"."+extension;
    }
    document.getElementById("counterparty-download-word").onclick = () => {
      const safeTitle = (share.title || contract.title || "Contract").replace(/[&<>\"]/g,char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[char]);
      const html = '<!doctype html><html><head><meta charset="utf-8"><title>'+safeTitle+'</title><style>body{font:11pt Arial,sans-serif;line-height:1.5;color:#172b20;margin:25mm}h2{text-align:center}h3{margin-top:18pt}table{width:100%;border-collapse:collapse}td{border:1px solid #aebdb2;padding:6pt}</style></head><body>'+share.body+'</body></html>';
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob(["\ufeff",html],{type:"application/msword"}));
      link.download = filename("doc");
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),60000);
    };
    document.getElementById("counterparty-download-pdf").onclick = () => window.print();
    function decide(status) {
      const remarks = status === "Signed by Counterparty" ? "Prototype signature confirmed." : remarksField.value.trim();
      if (!remarks) { message.textContent = "Enter remarks before taking an action."; remarksField.focus(); return; }
      const now = Date.now();
      const tx = db.transaction(["contracts","requests"],"readwrite");
      const store = tx.objectStore("contracts");
      store.get(contract.id).onsuccess = result => {
        const current = result.target.result;
        const currentShare = signing ? current?.signingShare : current?.share;
        if (!current || current.status !== (signing ? "Shared for Counterparty Signing" : "Shared with Counterparty") ||
            currentShare?.token !== share.token || currentShare?.state !== (signing ? "Pending Counterparty Signature" : "Pending Your Review") ||
            (currentShare.expiresAt && now > currentShare.expiresAt)) { tx.abort(); return; }
        current.status = status;
        current.updated = now;
        if (status === "Counterparty Approved" && !current.qrIssuedAt) current.qrIssuedAt = now;
        if (signing) {
          current.signingShare = {...currentShare,state:status,decidedAt:now};
          if (status === "Signed by Counterparty") current.counterpartySignature = {time:now,documentRef:current.id+"-counterparty-prototype"};
        } else {
          current.share = {...currentShare,state:status,decidedAt:now};
          current.shares = (current.shares || []).map(item => item.token === share.token ? {...current.share} : item);
        }
        const activity = {time:now,user:share.name,role:"Counterparty",action:status,remarks};
        current.activities = [...(current.activities || []),activity];
        store.put(current);
        tx.objectStore("requests").get(contract.requestId).onsuccess = requestResult => {
          const request = requestResult.target.result;
          if (request) { request.activities = [...(request.activities || []),activity]; tx.objectStore("requests").put(request); }
        };
      };
      tx.oncomplete = () => {
        if (status === "Counterparty Approved") {
          contract.qrIssuedAt = now;
          contract.share = {...contract.share,state:status};
          window.FNRCContractQR.render(document.getElementById("counterparty-document"), contract);
          document.getElementById("counterparty-download-word").hidden = true;
        }
        if (status === "Signed by Counterparty") {
          contract.counterpartySignature = {time:now,documentRef:contract.id+"-counterparty-prototype"};
          window.FNRCContractQR.render(document.getElementById("counterparty-document"), contract);
        }
        document.getElementById("counterparty-review-actions").hidden = true;
        remarksField.readOnly = true;
        message.textContent = status === "Counterparty Approved" ? "Contract terms accepted." :
          status === "Signed by Counterparty" ? "Prototype counterparty signature recorded." : "Your correction request has been sent to Legal.";
      };
      tx.onabort = () => { message.textContent = "This link is no longer active. Ask Head of Legal for the current link."; };
    }
    document.getElementById("counterparty-request-correction").onclick = () => decide("Counterparty Correction Requested");
    document.getElementById("counterparty-approve").onclick = () => decide("Counterparty Approved");
    const signDialog = document.getElementById("counterparty-sign-dialog");
    document.getElementById("counterparty-sign").onclick = () => signDialog.showModal();
    document.getElementById("counterparty-close-sign").onclick =
      document.getElementById("counterparty-cancel-sign").onclick = () => signDialog.close();
    document.getElementById("counterparty-confirm-sign").onclick = () => { signDialog.close(); decide("Signed by Counterparty"); };
  }
  start().catch(() => { error.textContent = "Could not open this review link."; });
})();
