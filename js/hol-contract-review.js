(() => {
  "use strict";
  const requestId = new URLSearchParams(location.search).get("requestId");
  const error = document.getElementById("review-error");
  const message = document.getElementById("review-message");
  const content = document.getElementById("review-content");
  const version = document.getElementById("review-version");
  const documentView = document.getElementById("review-document");
  const title = document.getElementById("review-title");
  const statusBadge = document.getElementById("review-status");
  const actions = document.getElementById("review-actions");
  function label(tag,value,className="") {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = value == null ? "" : String(value);
    return element;
  }
  function read(db,store,key) {
    return new Promise((resolve,reject) => {
      const operation = db.transaction(store).objectStore(store).get(key);
      operation.onsuccess = () => resolve(operation.result);
      operation.onerror = () => reject(operation.error);
    });
  }
  function openDatabase() {
    return new Promise((resolve,reject) => {
      const operation = indexedDB.open("fnrc-hr-prototype",2);
      operation.onsuccess = () => resolve(operation.result);
      operation.onerror = () => reject(operation.error);
    });
  }
  function snapshotsOf(contract) {
    if (Array.isArray(contract.versions) && contract.versions.length) return contract.versions;
    return [{number:contract.version || 1,title:contract.title,body:contract.body}];
  }
  function showStatus(status) {
    statusBadge.textContent = status === "Approved" ? "Head of Legal Approved" : status;
    statusBadge.className = "badge " + (status === "Pending Head of Legal Review" ? "amber" : ["Correction Required","Counterparty Correction Requested","DG Correction Required","Rejected"].includes(status) ? "red" : "green");
    actions.hidden = status !== "Pending Head of Legal Review";
    document.getElementById("review-decision-actions").hidden = status !== "Pending Head of Legal Review";
    document.getElementById("review-share-actions").hidden = !["Head of Legal Approved","Approved"].includes(status);
    document.getElementById("review-shared-actions").hidden = status !== "Shared with Counterparty";
  }
  async function start() {
    if (!requestId) { error.textContent = "Choose a contract from the Contracts listing."; return; }
    const db = await openDatabase();
    const request = await read(db,"requests",requestId);
    const contract = request?.linkedContractId ? await read(db,"contracts",request.linkedContractId) :
      await new Promise((resolve,reject) => {
        const operation = db.transaction("contracts").objectStore("contracts").getAll();
        operation.onsuccess = () => resolve(operation.result.find(item => item.requestId === requestId));
        operation.onerror = () => reject(operation.error);
      });
    if (!request || !contract || !contract.body) { error.textContent = "Contract details are unavailable. Return to Contracts to choose another item."; return; }
    content.hidden = false;
    document.getElementById("review-heading").textContent = "Contract Review";
    document.getElementById("review-subtitle").textContent = request.id + " / " + contract.id;
    document.getElementById("review-number").value = contract.id;
    showStatus(contract.status);
    document.getElementById("review-download-word").hidden = Boolean(contract.qrIssuedAt || contract.share?.state === "Counterparty Approved");
    const activity = window.FNRCContractActivity;
    activity.bindTabs("review");
    function refreshActivity() {
      const count = activity.render(document.getElementById("review-activity-list"),contract);
      document.getElementById("review-activity-tab").textContent = "Activity Log ("+count+")";
    }
    refreshActivity();
    const context = document.getElementById("review-context");
    for (const [name,value] of [["Request ID",request.id],["Contract Type",request.type]]) {
      const item = label("div","","draft-context-item");
      item.append(label("small",name),label("b",value));
      context.append(item);
    }
    const values = document.getElementById("review-request-values");
    for (const [name,value] of Object.entries(request.values || {})) {
      if (value == null || value === "" || name === "Remarks" || name === "Drafting notes") continue;
      const display = Array.isArray(value) ? value.map(item =>
        item && item.file instanceof Blob ? (item.name || "Supporting document")+(item.file.name ? " ("+item.file.name+")" : "") :
        item?.name || item
      ).filter(Boolean).join(", ") : value instanceof Blob ? value.name || "Attached file" : String(value);
      if (!display) continue;
      const item = label("div","","draft-inspector-item");
      item.append(label("small",name),label("span",display));
      values.append(item);
    }
    const snapshots = snapshotsOf(contract);
    for (const item of snapshots) version.add(new Option("Version " + item.number + (item === snapshots.at(-1) ? " (Latest)" : ""),String(item.number)));
    version.value = String(snapshots.at(-1).number);
    version.disabled = snapshots.length === 1;
    function render() {
      const selected = snapshots.find(item => String(item.number) === version.value) || snapshots.at(-1);
      title.value = selected.title || contract.title;
      documentView.innerHTML = selected.body || contract.body;
      if (selected === snapshots.at(-1)) window.FNRCContractQR.render(documentView,contract);
    }
    version.onchange = render;
    render();
    window.FNRCContractShare.init({db,contract,request,onChange:() => { showStatus(contract.status); refreshActivity(); }});
    function filename(extension) {
      return (title.value.trim() || contract.id || "Contract").replace(/[\\/:*?"<>|]/g,"-").slice(0,90)+"."+extension;
    }
    document.getElementById("review-download-word").onclick = () => {
      const safeTitle = title.value.replace(/[&<>\"]/g,char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[char]);
      const html = '<!doctype html><html><head><meta charset="utf-8"><title>'+safeTitle+'</title><style>body{font:11pt Arial,sans-serif;line-height:1.5;color:#172b20;margin:25mm}h2{text-align:center}h3{margin-top:18pt}table{width:100%;border-collapse:collapse}td{border:1px solid #aebdb2;padding:6pt}p[dir=rtl],h3[dir=rtl]{direction:rtl;text-align:right}</style></head><body>'+documentView.innerHTML+'</body></html>';
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob(["\ufeff",html],{type:"application/msword"}));
      link.download = filename("doc");
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),60000);
    };
    document.getElementById("review-download-pdf").onclick = () => {
      document.getElementById("review-document-tab").click();
      window.print();
    };
    async function decide(nextStatus) {
      const remarks = document.getElementById("review-remarks").value.trim();
      if (!remarks) {
        message.textContent = "Enter remarks before taking an action.";
        document.getElementById("review-remarks").focus();
        return;
      }
      const tx = db.transaction(["contracts","requests"],"readwrite");
      const contracts = tx.objectStore("contracts");
      const requests = tx.objectStore("requests");
      contracts.get(contract.id).onsuccess = event => {
        const latest = event.target.result;
        if (!latest || latest.status !== "Pending Head of Legal Review") { tx.abort(); return; }
        latest.status = nextStatus;
        latest.updated = Date.now();
        latest.activities = Array.isArray(latest.activities) ? latest.activities : [];
        latest.activities.push({time:latest.updated,user:"Head of Legal",role:"Head of Legal",action:nextStatus,remarks});
        contracts.put(latest);
        requests.get(request.id).onsuccess = requestEvent => {
          const current = requestEvent.target.result;
          if (!current) return;
          current.activities = Array.isArray(current.activities) ? current.activities : [];
          current.activities.push({time:latest.updated,user:"Head of Legal",role:"Head of Legal",action:nextStatus,remarks});
          requests.put(current);
        };
      };
      tx.oncomplete = () => { contract.status = nextStatus; contract.activities = [...(contract.activities || []),{time:contract.updated=Date.now(),user:"Head of Legal",role:"Head of Legal",action:nextStatus,remarks}]; showStatus(nextStatus); refreshActivity(); document.getElementById("review-remarks").value = ""; message.textContent = nextStatus === "Head of Legal Approved" ? "Contract approved. You can now share it with the counterparty." : nextStatus === "Rejected" ? "Contract rejected." : "Contract returned to Legal Officer for correction and a new version."; };
      tx.onabort = () => { message.textContent = "This contract has changed. Reload the page to see its current status."; };
    }
    document.getElementById("reject-draft").onclick = () => decide("Rejected");
    document.getElementById("correction-draft").onclick = () => decide("Correction Required");
    document.getElementById("approve-draft").onclick = () => decide("Head of Legal Approved");
  }
  start().catch(cause => { error.textContent = "Could not load contract details. " + cause.message; });
})();
