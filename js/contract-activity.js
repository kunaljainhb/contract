(() => {
  "use strict";
  const format = time => time ? new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(time)) : "—";
  function entries(contract) {
    const saved = Array.isArray(contract?.activities) ? contract.activities : [];
    const snapshots = Array.isArray(contract?.versions) && contract.versions.length ? contract.versions :
      contract ? [{number:contract.version || 1,time:saved.length ? contract.created : contract.updated || contract.created,
        submitted:contract.status !== "Draft"}] : [];
    const inferred = snapshots.flatMap((item,index) => {
      const submitted = item.submitted === true || (item.submitted == null && index === snapshots.length-1 && contract.status !== "Draft");
      const matching = saved.some(event => Number(event.version) === Number(item.number) &&
        (submitted ? ["Submitted","Resubmitted"].includes(event.action) : event.action === "Draft Saved"));
      if (matching) return [];
      const priorSubmission = snapshots.slice(0,index).some(previous => previous.submitted === true) ||
        saved.some(event => ["Submitted","Resubmitted"].includes(event.action) && Number(event.version) < Number(item.number));
      return [{time:item.time || contract.created || contract.updated,user:"Legal Officer",role:"Legal",
        action:submitted ? priorSubmission ? "Resubmitted" : "Submitted" : "Draft Saved",version:item.number,
        remarks:submitted ? "Submitted for Head of Legal review." : "Draft version saved."}];
    });
    return [...saved,...inferred].sort((a,b) => (b.time || 0)-(a.time || 0));
  }
  function render(container,contract) {
    container.replaceChildren();
    const items = entries(contract);
    const table = document.createElement("table");
    table.className = "data-table contract-activity-table";
    const head = table.createTHead().insertRow();
    for (const name of ["Date & Time","Performed By / Role","Action","Remarks"]) {
      const cell = document.createElement("th"); cell.scope = "col"; cell.textContent = name; head.append(cell);
    }
    const body = table.createTBody();
    for (const item of items) {
      const row = body.insertRow();
      row.insertCell().textContent = format(item.time);
      const actor = row.insertCell(); actor.append(document.createTextNode(item.user || item.role || "Legal Officer"));
      if (item.role && item.role !== item.user) { const small = document.createElement("small"); small.textContent = item.role; actor.append(document.createElement("br"),small); }
      const action = row.insertCell();
      const badge = document.createElement("span");
      badge.className = "badge " + (/Correction|Reject|Return/i.test(item.action) ? "red" : /Approve|Resubmit/i.test(item.action) ? "green" : "blue");
      badge.textContent = item.action;
      action.append(badge);
      row.insertCell().textContent = item.remarks || "—";
    }
    if (!items.length) { const cell = body.insertRow().insertCell(); cell.colSpan = 4; cell.textContent = "No contract activity yet."; }
    const wrap = document.createElement("div"); wrap.className = "table-wrap"; wrap.append(table); container.append(wrap);
    return items.length;
  }
  function latestCorrection(contract) {
    return entries(contract).find(item => ["Correction Required","Correction Requested","Counterparty Correction Requested","DG Correction Required","Returned to Maintain Draft"].includes(item.action)) || null;
  }
  function bindTabs(prefix) {
    const documentTab = document.getElementById(prefix+"-document-tab");
    const activityTab = document.getElementById(prefix+"-activity-tab");
    const documentPanel = document.getElementById(prefix+"-document-panel");
    const activityPanel = document.getElementById(prefix+"-activity-panel");
    function select(activity) {
      documentTab.setAttribute("aria-selected",String(!activity));
      activityTab.setAttribute("aria-selected",String(activity));
      documentPanel.hidden = activity;
      activityPanel.hidden = !activity;
    }
    documentTab.onclick = () => select(false);
    activityTab.onclick = () => select(true);
  }
  window.FNRCContractActivity = {render,latestCorrection,format,bindTabs};
})();
