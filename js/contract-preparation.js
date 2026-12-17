(() => {
  "use strict";
  const eyeIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const pencilIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const path = location.pathname;
  const listPage = path.endsWith("/contracts.html");
  const holPage = path.includes("/head-of-legal/");
  const dgPage = path.includes("/dg/");
  const hrPage = path.includes("/hr/");
  const requestId = new URLSearchParams(location.search).get("requestId");
  const sample = {
    id:"REQ-2026-0016",owner:"HR",type:"Employment Agreement",party:"Omar Hassan",
    status:"Accepted",time:Date.parse("2026-11-18T00:00:00"),
    values:{"Contract Title":"Employment Agreement - Omar Hassan","Employee name as per passport":"Omar Hassan"},
    activities:[]
  };
  function openDatabase() {
    return new Promise((resolve,reject) => {
      const request = indexedDB.open("fnrc-hr-prototype",2);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("requests")) request.result.createObjectStore("requests",{keyPath:"id"});
        if (!request.result.objectStoreNames.contains("contracts")) request.result.createObjectStore("contracts",{keyPath:"id"});
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function readAll(db,store) {
    return new Promise((resolve,reject) => {
      const transaction = db.transaction(store,"readonly");
      const operation = transaction.objectStore(store).getAll();
      operation.onsuccess = () => resolve(operation.result);
      operation.onerror = () => reject(operation.error);
    });
  }
  function textNode(tag,value,className="") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = value;
    return node;
  }
  function titleOf(request) {
    return request.values?.["Contract Title"] || request.values?.["Request title"] ||
      (request.party ? request.type+" - "+request.party : request.type);
  }
  function accepted(request) {
    return ["Accepted","Approved"].includes(request.status);
  }
  function saveDraft(db,request,draftTitle,draftBody) {
    return new Promise((resolve,reject) => {
      const transaction = db.transaction(["requests","contracts"],"readwrite");
      const requests = transaction.objectStore("requests");
      const contracts = transaction.objectStore("contracts");
      let result;
      const currentRequest = requests.get(request.id);
      currentRequest.onsuccess = () => {
        const record = currentRequest.result || (request.id===sample.id ? {...sample} : null);
        if (!record || !accepted(record)) { transaction.abort(); return; }
        const allContracts = contracts.getAll();
        allContracts.onsuccess = () => {
          const year = new Date().getFullYear();
          const match = allContracts.result.map(item => /^CTR-(\d{4})-(\d+)$/.exec(item.id))
            .filter(parts => parts && Number(parts[1])===year).map(parts => Number(parts[2]));
          const id = record.linkedContractId || "CTR-"+year+"-"+String(Math.max(year===2026 ? 150 : 0,...match)+1).padStart(4,"0");
          const existing = allContracts.result.find(item => item.id===id);
          if (existing && existing.requestId!==record.id) { transaction.abort(); return; }
          const now = Date.now();
          result = {id,requestId:record.id,type:record.type,title:draftTitle,party:record.party || "",
            body:draftBody,status:"Draft",created:existing?.created || now,updated:now};
          contracts.put(result);
          if (!record.linkedContractId) {
            record.linkedContractId = id;
            record.activities = [...(record.activities || []),{time:now,user:"Legal User 01",role:"Legal",
              action:"Contract Preparation Started",remarks:"Contract "+id+" created from accepted request."}];
          }
          requests.put(record);
        };
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error || new Error("The accepted request or contract could not be saved."));
    });
  }
  async function showQueue(db) {
    const [stored,contracts] = await Promise.all([readAll(db,"requests"),readAll(db,"contracts")]);
    if (!stored.some(item => item.id===sample.id)) stored.push(sample);
    const items = stored.filter(accepted).filter(item => {
      if (hrPage) {
        const itemOwner = item.owner || (item.type === "Employment Agreement" ? "HR" : "Legal");
        return itemOwner === "HR" && (!item.type || item.type === "Employment Agreement");
      }
      if (!holPage && !dgPage) return true;
      const linked = contracts.find(contract => contract.requestId===item.id);
      if (dgPage) return Boolean(linked && ["Counterparty Approved","DG Correction Required","Signed by Director General","Shared for Counterparty Signing","Signed by Counterparty","E-Sealed and Archived"].includes(linked.status));
      return Boolean(linked && linked.status!=="Draft");
    }).sort((a,b) => {
      if (holPage || dgPage) {
        const pendingStatus = dgPage ? "Counterparty Approved" : "Pending Head of Legal Review";
        const aPending = contracts.find(contract => contract.requestId===a.id)?.status===pendingStatus;
        const bPending = contracts.find(contract => contract.requestId===b.id)?.status===pendingStatus;
        if (aPending!==bPending) return Number(bPending)-Number(aPending);
      }
      return (b.time || 0)-(a.time || 0);
    });
    const section = textNode("section","","section-card accepted-contract-queue");
    const filterBody = textNode("div","","section-body");
    const filters = textNode("div","","filters hr-request-filters");
    const search = document.createElement("input");
    search.setAttribute("aria-label","Search contracts");
    search.placeholder = "Search request ID, contract name, contract type or party";
    const statusFilter = document.createElement("select");
    statusFilter.setAttribute("aria-label","Filter by contract status");
    const statuses = holPage || dgPage ?
      ["All statuses",...new Set(items.map(item => contracts.find(contract => contract.requestId===item.id)?.status).filter(Boolean))] :
      hrPage ?
      ["All statuses",...new Set(items.map(item => contracts.find(contract => contract.requestId===item.id)?.status || "Ready to Prepare"))] :
      ["All statuses","Ready to Prepare",...new Set(contracts.map(contract => contract.status).filter(Boolean))];
    for (const value of statuses) {
      statusFilter.add(new Option(value,value==="All statuses" ? "" : value));
    }
    const typeFilter = document.createElement("select");
    typeFilter.setAttribute("aria-label","Filter by contract type");
    typeFilter.add(new Option("All contract types",""));
    for (const value of [...new Set(items.map(item => item.type).filter(Boolean))].sort()) {
      typeFilter.add(new Option(value,value));
    }
    filters.append(search,statusFilter,typeFilter);
    filterBody.append(filters);
    const wrap = textNode("div","","table-wrap");
    const table = textNode("table","","data-table");
    const head = table.createTHead().insertRow();
    for (const name of ["Request","Contract Name","Contract Type","Party","Contract","Status","Action"]) head.append(textNode("th",name));
    const body = table.createTBody();
    for (const item of items) {
      const linked = contracts.find(contract => contract.requestId===item.id);
      const row = body.insertRow();
      const status = linked?.status || "Ready to Prepare";
      row.dataset.search = [item.id,titleOf(item),item.type,item.party,linked?.id].join(" ").toLowerCase();
      row.dataset.status = status;
      row.dataset.type = item.type || "";
      for (const value of [item.id,titleOf(item),item.type || "Contract",item.party || "—",linked?.id || "—"]) row.insertCell().textContent = value;
      const badgeColor = status==="Pending Head of Legal Review" || status==="Counterparty Approved" ? "amber" :
        ["Correction Required","Correction Requested","Counterparty Correction Requested","DG Correction Required","Returned to Maintain Draft","Rejected"].includes(status) ? "red" :
        ["Head of Legal Approved","Signed by Director General","Signed by Counterparty","E-Sealed and Archived","Approved","Executed","Ready to Prepare"].includes(status) ? "green" : "blue";
      const badge = textNode("span",status,"badge "+badgeColor);
      badge.prepend(textNode("span","","badge-dot"));
      row.insertCell().append(badge);
      const action = textNode("a","","icon-action icon-action-primary");
      if (holPage || dgPage) {
        action.href = (dgPage ? "contract-view.html" : "review.html")+"?requestId="+encodeURIComponent(item.id);
        action.title = dgPage ? "View Contract" : "Review Contract";
        action.setAttribute("aria-label",action.title+" for "+titleOf(item));
        action.innerHTML = eyeIcon;
      } else if (hrPage) {
        action.href = linked ? "contract-view.html?requestId="+encodeURIComponent(item.id) :
          "new-request.html?view="+encodeURIComponent(item.id);
        action.title = linked ? "View Contract" : "View Request";
        action.setAttribute("aria-label",action.title+" for "+titleOf(item));
        action.innerHTML = eyeIcon;
      } else {
        const editable = ["Draft","Correction Required","Correction Requested","Counterparty Correction Requested","DG Correction Required","Returned to Maintain Draft","Amendment","Amendment Requested","Under Amendment"].includes(linked?.status);
        action.href = linked ? "contract-draft.html?requestId="+encodeURIComponent(item.id) :
          "prepare-contract.html?requestId="+encodeURIComponent(item.id);
        action.title = linked ? (editable ? "Edit Contract Draft" : "View Contract Draft") : "Edit Contract";
        action.setAttribute("aria-label",action.title+" for "+titleOf(item));
        action.innerHTML = !linked || editable ? pencilIcon : eyeIcon;
      }
      row.insertCell().append(action);
    }
    if (!items.length) {
      const row = body.insertRow();
      row.dataset.emptyRow = "1";
      const cell = row.insertCell();
      cell.colSpan = 7;
      cell.textContent = holPage || dgPage ? "No contracts are available yet." : "No accepted requests yet.";
    }
    const emptyRow = body.insertRow();
    emptyRow.dataset.emptyRow = "1";
    const emptyCell = emptyRow.insertCell();
    emptyCell.colSpan = 7;
    emptyCell.textContent = "No matching contracts found.";
    emptyRow.hidden = true;
    function filter(resetPage = true) {
      const query = search.value.trim().toLowerCase();
      let visible = 0;
      for (const row of body.rows) {
        if (row===emptyRow || row.dataset.emptyRow==="1" || !row.dataset.search) continue;
        const hidden = !(row.dataset.search.includes(query) &&
          (!statusFilter.value || row.dataset.status===statusFilter.value) &&
          (!typeFilter.value || row.dataset.type===typeFilter.value));
        row.dataset.filteredOut = hidden ? "1" : "0";
        row.hidden = hidden;
        if (!hidden) visible++;
      }
      emptyRow.hidden = !items.length || visible>0;
      if (window.FNRCPagination) {
        window.FNRCPagination.apply(body, { pageSize: 10, resetPage: Boolean(resetPage) });
      }
    }
    search.oninput = statusFilter.onchange = typeFilter.onchange = () => filter(true);
    wrap.append(table);
    filterBody.append(wrap);
    section.append(filterBody);
    document.querySelector(".page-head").after(section);
    filter(true);
  }
  const templateOptions = {
    "Employment Agreement":[["employment-standard","Employer agreement - Standard"]],
    "Asphalt Contract":[["asphalt-standard","Asphalt contract - Standard"]],
    "Construction Contract":[["construction-standard","Construction contract - Standard"]],
    "Consultancy Agreement":[["consultancy-standard","Consultancy agreement - Standard"]],
    "Site Usage Agreement":[["site-standard","Site usage agreement - Standard"]]
  };
  function resolveTemplatesForType(type) {
    if (window.FNRCAdminStore && typeof window.FNRCAdminStore.getActiveTemplatesForType === "function") {
      const storeTemplates = window.FNRCAdminStore.getActiveTemplatesForType(type);
      if (storeTemplates.length) {
        return storeTemplates.map(t => [t.builtInTemplateId || t.id, t.name]);
      }
      const allForType = (window.FNRCAdminStore.load().templates || []).filter(t =>
        window.FNRCAdminStore.canonicalContractType(t.contractType || t.category) === window.FNRCAdminStore.canonicalContractType(type)
      );
      if (allForType.length) return [];
    }
    return templateOptions[type] || [["standard",(type || "Contract")+" - Standard"]];
  }
  async function showPreparation(db) {
    const error = document.getElementById("preparation-error");
    if (!requestId) { error.textContent = "Choose an accepted request from Contracts."; return; }
    const [requests,contracts] = await Promise.all([readAll(db,"requests"),readAll(db,"contracts")]);
    const request = requests.find(item => item.id===requestId) || (requestId===sample.id ? sample : null);
    if (!request || !accepted(request)) { error.textContent = "This request is not accepted for contract preparation."; return; }
    const contract = contracts.find(item => item.requestId===requestId);
    if (contract) {
      location.replace("contract-draft.html?requestId="+encodeURIComponent(request.id));
      return;
    }
    document.getElementById("preparation-content").hidden = false;
    document.getElementById("preparation-subtitle").textContent = request.id+(contract ? " / "+contract.id : "");
    document.getElementById("back-to-request").href = "create-request.html?view="+encodeURIComponent(request.id);
    const summary = document.getElementById("preparation-summary");
    const latestReqVersion = Array.isArray(request.versions) && request.versions.length ? request.versions.at(-1) : null;
    const values = (latestReqVersion?.values && typeof latestReqVersion.values === "object" ? latestReqVersion.values : request.values) || {};
    request = { ...request, values, employee: latestReqVersion?.employee || request.employee };
    const source = values["Request source"] || (request.owner==="HR" ? "HR" : "Internal");
    const versionText = latestReqVersion?.number ? "Accepted (Version " + latestReqVersion.number + ")" : "Accepted";
    for (const [label,value] of [["Request ID",request.id],["Request Source",source],
      ["Contracting Party",request.party || values["Company legal name"] || values["Employee name as per passport"] || "—"],
      ["Request Status",versionText]]) {
      const box = textNode("div","","summary-item");
      box.append(textNode("small",label),textNode("b",value));
      summary.append(box);
    }
    document.getElementById("preparation-contract-type").value = request.type || "";
    const templates = resolveTemplatesForType(request.type);
    const templateSelect = document.getElementById("contract-template");
    templateSelect.add(new Option("Select a template",""));
    for (const [id,label] of templates) templateSelect.add(new Option(label,id));
    if (!templates.length) {
      document.getElementById("template-error").textContent = "No active templates are configured for this contract type in Admin → Masters → Template Management.";
    }
    if (contract?.templateId && templates.some(([id]) => id===contract.templateId)) templateSelect.value = contract.templateId;
    const details = document.getElementById("preparation-details");
    const documents = document.getElementById("preparation-documents");
    const groups = new Map();
    function sectionFor(name) {
      if (/^(Contract Title|Employment request type|Request source|Requesting department|Purpose and scope|Request title)$/i.test(name)) return "Request Information";
      if (request.type==="Employment Agreement") {
        if (/^(Employee|Nationality|Emirates ID|Email address|Mobile number|Passport number|Secondary phone)/i.test(name)) return "Employee and Contact";
        if (/salary|allowance|remuneration/i.test(name)) return "Salary and Allowances";
        if (/duration|job title|department|section|working day|start date|end date|probation/i.test(name)) return "Employment Terms";
      } else {
        if (/company|license|representative|telephone|office number|address|nationality|emirates id|email|mobile/i.test(name)) return "Company and Representative";
        if (/value|payment|fee|vat|guarantee|cost|amount|price|installment|retention/i.test(name)) return "Financial Terms";
        if (/project|road|site|work|material|area|length|duration|permit|location|building|scope|schedule|quantity|design/i.test(name)) return "Project and Scope";
      }
      return "Additional Details";
    }
    let count = 0;
    for (const [name,value] of Object.entries(values)) {
      if (name==="Remarks" || name==="Drafting notes" || value==null || value==="") continue;
      if (Array.isArray(value) || value instanceof Blob) {
        const entries = (Array.isArray(value) ? value : [value]).map(item =>
          item && item.file instanceof Blob ? {label:item.name || name,file:item.file} :
          item instanceof Blob ? {label:name,file:item} : null
        ).filter(Boolean);
        if (!entries.length) continue;
        for (const entry of entries) {
          const box = textNode("div","","preparation-document");
          box.append(textNode("span",entry.label,"preparation-field-label"));
          const link = textNode("a",entry.file.name || "Attached document","record-link");
          link.href = URL.createObjectURL(entry.file);
          link.download = entry.file.name || "document";
          box.append(link);
          documents.append(box);
        }
      } else {
        const groupName = sectionFor(name);
        if (!groups.has(groupName)) groups.set(groupName,[]);
        groups.get(groupName).push([name,String(value)]);
      }
      count++;
    }
    const groupOrder = request.type==="Employment Agreement" ?
      ["Request Information","Employee and Contact","Employment Terms","Salary and Allowances","Additional Details"] :
      ["Request Information","Company and Representative","Project and Scope","Financial Terms","Additional Details"];
    for (const groupName of groupOrder) {
      const fields = groups.get(groupName);
      if (!fields?.length) continue;
      const section = textNode("section","","preparation-field-group");
      section.append(textNode("h2",groupName,"preparation-group-title"));
      const grid = textNode("div","","preparation-value-grid");
      for (const [name,value] of fields) {
        const box = textNode("div","","preparation-field");
        box.append(textNode("span",name,"preparation-field-label"),textNode("span",value,"preparation-field-value"));
        grid.append(box);
      }
      section.append(grid);
      details.append(section);
    }
    if (documents.childElementCount) documents.prepend(textNode("h2","Supporting Documents","preparation-group-title"));
    if (!count) details.append(textNode("p","No request field values were saved.","request-note"));
    const tabs = [document.getElementById("template-tab"),document.getElementById("fields-tab")];
    const panels = [document.getElementById("template-panel"),document.getElementById("fields-panel")];
    function selectTab(index) {
      tabs.forEach((tab,i) => { tab.setAttribute("aria-selected",String(i===index)); tab.tabIndex = i===index ? 0 : -1; });
      panels.forEach((panel,i) => panel.hidden = i!==index);
    }
    tabs.forEach((tab,index) => tab.addEventListener("click",() => selectTab(index)));
    selectTab(0);
    document.getElementById("proceed-to-drafting").addEventListener("click",() => {
      if (!templateSelect.value) {
        document.getElementById("template-error").textContent = "Select a contract template to continue.";
        templateSelect.focus();
        return;
      }
      location.href = "contract-draft.html?requestId="+encodeURIComponent(request.id)+"&template="+encodeURIComponent(templateSelect.value);
    });
    templateSelect.addEventListener("change",() => document.getElementById("template-error").textContent = "");
  }
  openDatabase().then(db => listPage ? showQueue(db) : showPreparation(db)).catch(error => {
    const target = document.getElementById("preparation-error") || document.querySelector(".page-head");
    target.textContent = "Could not load contract preparation. "+error.message;
  });
})();
