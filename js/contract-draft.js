(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const requestId = params.get("requestId");
  let templateId = params.get("template");
  const error = document.getElementById("draft-error");
  const editor = document.getElementById("contract-draft-editor");
  const preview = document.getElementById("contract-draft-preview");
  const title = document.getElementById("editor-title");
  const message = document.getElementById("draft-message");
  const mergeRevision = 2;
  const templates = {
    "employment-standard":"Employer agreement - Standard",
    "asphalt-standard":"Asphalt contract - Standard",
    "construction-standard":"Construction contract - Standard",
    "consultancy-standard":"Consultancy agreement - Standard",
    "site-standard":"Site usage agreement - Standard"
  };
  const builtInTypeTemplates = {
    "Employment Agreement":"employment-standard",
    "Asphalt Contract":"asphalt-standard",
    "Construction Contract":"construction-standard",
    "Consultancy Agreement":"consultancy-standard",
    "Site Usage Agreement":"site-standard"
  };
  const CANONICAL_TO_REQUEST_TYPE = {
    "Employer agreement":"Employment Agreement",
    "Asphalt contract":"Asphalt Contract",
    "Construction contract":"Construction Contract",
    "Consultancy agreement":"Consultancy Agreement",
    "Site usage agreement":"Site Usage Agreement"
  };
  function requestTypeLabel(typeName) {
    const Store = window.FNRCAdminStore;
    const canon = Store ? Store.canonicalContractType(typeName) : String(typeName || "").trim();
    return CANONICAL_TO_REQUEST_TYPE[canon] || typeName || "";
  }
  function getAllDraftTypes() {
    const list = Object.keys(builtInTypeTemplates);
    const Store = window.FNRCAdminStore;
    if (Store) {
      for (const ct of (Store.load().masters?.contractTypes || [])) {
        if ((ct.status || "Active") !== "Active") continue;
        const label = requestTypeLabel(ct.name);
        if (label && !list.includes(label)) list.push(label);
      }
    }
    return list;
  }
  function getTemplatesCatalog(includeId) {
    const Store = window.FNRCAdminStore;
    const items = [];
    const seenIds = new Set();
    if (Store) {
      for (const t of (Store.load().templates || [])) {
        const id = t.builtInTemplateId || t.id;
        if (t.status !== "Active" && id !== includeId) continue;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        items.push({
          id,
          label: t.name || id,
          requestType: requestTypeLabel(t.contractType || t.category),
          adminRecord: t
        });
      }
    }
    for (const [id, label] of Object.entries(templates)) {
      if (!seenIds.has(id)) {
        const type = Object.keys(builtInTypeTemplates).find(k => builtInTypeTemplates[k] === id) || "";
        items.push({ id, label, requestType: type, adminRecord: null });
      }
    }
    return items;
  }
  const sample = {id:"REQ-2026-0016",owner:"HR",type:"Employment Agreement",party:"Omar Hassan",
    status:"Accepted",values:{"Contract Title":"Employment Agreement - Omar Hassan",
      "Employee name as per passport":"Omar Hassan"}};
  function node(tag,content,className="") {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = content;
    return element;
  }
  function openDatabase() {
    return new Promise((resolve,reject) => {
      const open = indexedDB.open("fnrc-hr-prototype",2);
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains("requests")) open.result.createObjectStore("requests",{keyPath:"id"});
        if (!open.result.objectStoreNames.contains("contracts")) open.result.createObjectStore("contracts",{keyPath:"id"});
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
  }
  function all(db,store) {
    return new Promise((resolve,reject) => {
      const operation = db.transaction(store).objectStore(store).getAll();
      operation.onsuccess = () => resolve(operation.result);
      operation.onerror = () => reject(operation.error);
    });
  }
  function cleanedHtml() {
    const allowed = new Set(["P","DIV","H1","H2","H3","H4","B","STRONG","I","EM","U","S","STRIKE","OL","UL","LI","BR","TABLE","TBODY","TR","TD","TH","SPAN","FONT","A","HR"]);
    const source = new DOMParser().parseFromString(editor.innerHTML,"text/html").body;
    function copy(from,to) {
      for (const child of from.childNodes) {
        if (child.nodeType===Node.TEXT_NODE) { to.append(document.createTextNode(child.textContent)); continue; }
        if (child.nodeType!==Node.ELEMENT_NODE || ["SCRIPT","STYLE","IFRAME","OBJECT"].includes(child.tagName)) continue;
        if (!allowed.has(child.tagName)) { copy(child,to); continue; }
        const safe = document.createElement(child.tagName.toLowerCase());
        if (["rtl","ltr"].includes(child.getAttribute("dir"))) safe.dir = child.getAttribute("dir");
        if (child.classList.contains("merged-contract-value") && child.tagName==="P") safe.className = "merged-contract-value";
        if (["left","center","right","justify"].includes(child.style.textAlign)) safe.style.textAlign = child.style.textAlign;
        if (child.tagName==="FONT") {
          if (/^(Arial|Georgia|Times New Roman)$/i.test(child.getAttribute("face") || "")) safe.setAttribute("face",child.getAttribute("face"));
          if (/^[1-7]$/.test(child.getAttribute("size") || "")) safe.setAttribute("size",child.getAttribute("size"));
          if (/^#[0-9a-f]{6}$/i.test(child.getAttribute("color") || "")) safe.setAttribute("color",child.getAttribute("color"));
        }
        if (child.tagName==="A" && /^(https?:|mailto:)/i.test(child.getAttribute("href") || "")) safe.href = child.href;
        for (const property of ["color","backgroundColor","fontFamily","fontSize","textDecoration","marginLeft"]) {
          const value = child.style[property];
          if (value && !/[;{}<>]/.test(value)) safe.style[property] = value;
        }
        copy(child,safe);
        to.append(safe);
      }
    }
    const safe = document.createElement("div");
    copy(source,safe);
    return safe.innerHTML;
  }
  function starter(request,template) {
    return window.FNRCContractTemplateMerge(request,template,templateId);
  }
  const editableStatuses = new Set(["Draft","Correction Required","Correction Requested","Counterparty Correction Requested","DG Correction Required","Returned to Maintain Draft","Amendment","Amendment Requested","Under Amendment"]);
  function isEditableStatus(status) {
    return !status || editableStatuses.has(status);
  }
  function versionsOf(contract) {
    if (!contract) return [];
    if (Array.isArray(contract.versions) && contract.versions.length) return contract.versions;
    if (!contract.body) return [];
    const isSubmitted = Boolean(contract.status && contract.status!=="Draft");
    return [{number:Number(contract.version) || 1,title:contract.title,body:contract.body,
      time:contract.updated || contract.created,templateId:contract.templateId,
      status:contract.status || "Draft",submitted:isSubmitted}];
  }
  function save(db,request,existing,status,appliedRevision,remarks) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction(["requests","contracts"],"readwrite");
      const requestStore = tx.objectStore("requests");
      const contractStore = tx.objectStore("contracts");
      let result;
      const lookup = requestStore.get(request.id);
      lookup.onsuccess = () => {
        const current = lookup.result || (request.id===sample.id ? {...sample} : null);
        if (!current || !["Accepted","Approved"].includes(current.status)) { tx.abort(); return; }
        const list = contractStore.getAll();
        list.onsuccess = () => {
          const stored = existing && list.result.find(item => item.id===existing.id);
          if (existing && (!stored || stored.updated!==existing.updated || stored.status!==existing.status)) { tx.abort(); return; }
          if (existing && !isEditableStatus(existing.status)) { tx.abort(); return; }
          const year = new Date().getFullYear();
          const used = list.result.map(item => /^CTR-(\d{4})-(\d+)$/.exec(item.id))
            .filter(match => match && Number(match[1])===year).map(match => Number(match[2]));
          const id = existing?.id || current.linkedContractId || "CTR-"+year+"-"+String(Math.max(year===2026 ? 150 : 0,...used)+1).padStart(4,"0");
          const now = Date.now();
          const previousVersions = versionsOf(existing);
          const body = cleanedHtml();
          const draftTitle = title.value.trim();
          const last = previousVersions.at(-1);
          const nextStatus = status==="Draft" ? (existing?.status && existing.status!=="Draft" ? existing.status : "Draft") : status;
          const submitted = status!=="Draft";
          let versions;
          let version;
          if (!last) {
            version = 1;
            versions = [{number:1,title:draftTitle,body,time:now,templateId,status:nextStatus,submitted}];
          } else if (status==="Draft" || last.submitted) {
            version = Math.max(0,...previousVersions.map(item => Number(item.number) || 0))+1;
            versions = [...previousVersions,{number:version,title:draftTitle,body,time:now,templateId,status:nextStatus,submitted}];
          } else {
            version = Number(last.number) || previousVersions.length;
            versions = [...previousVersions.slice(0,-1),{...last,title:draftTitle,body,templateId,status:nextStatus,submitted:true}];
          }
          const action = status==="Draft" ? "Draft Saved" : previousVersions.some(item => item.submitted) ? "Resubmitted" : "Submitted";
          const activities = Array.isArray(existing?.activities) ? [...existing.activities] : [];
          activities.push({time:now,user:"Legal Officer",role:"Legal",action,version,remarks:remarks || (status==="Draft" ? "Draft version saved." : "Submitted for Head of Legal review.")});
          result = {id,requestId:request.id,type:document.getElementById("draft-contract-type").value || request.type,title:draftTitle,party:request.party || "",
            templateId,body,status:nextStatus,created:existing?.created || now,updated:now,version,
            versions,activities,shares:existing?.shares || [],share:existing?.share || null,mergeRevision:appliedRevision};
          contractStore.put(result);
          current.linkedContractId = id;
          current.activities = Array.isArray(current.activities) ? current.activities : [];
          if (!existing) current.activities.push({time:now,user:"Legal User 01",role:"Legal",action:"Contract Preparation Started",remarks:"Contract "+id+" created from accepted request."});
          requestStore.put(current);
        };
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || new Error("Could not save the contract draft."));
    });
  }
  async function start() {
    if (!requestId) { error.textContent = "Choose an accepted request from Contracts."; return; }
    const db = await openDatabase();
    const [requests,contracts] = await Promise.all([all(db,"requests"),all(db,"contracts")]);
    let request = requests.find(item => item.id===requestId) || (requestId===sample.id ? sample : null);
    if (!request || !["Accepted","Approved"].includes(request.status)) { error.textContent = "This request is not available for contract drafting."; return; }
    const latestReqVersion = Array.isArray(request.versions) && request.versions.length ? request.versions.at(-1) : null;
    if (latestReqVersion?.values && typeof latestReqVersion.values === "object") {
      request = { ...request, values: latestReqVersion.values, employee: latestReqVersion.employee || request.employee };
    }
    let existing = contracts.find(item => item.requestId===requestId);
    templateId ||= existing?.templateId || ({
      "Employment Agreement":"employment-standard","Asphalt Contract":"asphalt-standard",
      "Construction Contract":"construction-standard","Consultancy Agreement":"consultancy-standard",
      "Site Usage Agreement":"site-standard"
    })[request.type];
    const allCatalog = getTemplatesCatalog(templateId);
    let matchedEntry = allCatalog.find(item => item.id === templateId);
    if (!matchedEntry && templateId === "standard") {
      matchedEntry = allCatalog.find(item => item.requestType === requestTypeLabel(request.type)) || allCatalog[0];
      if (matchedEntry) templateId = matchedEntry.id;
    }
    if (!matchedEntry) { error.textContent = "Choose a contract template before drafting."; return; }
    const templateResponse = await fetch("../assets/templates/client-contract-templates.json");
    if (!templateResponse.ok) throw new Error("Could not load the contract template.");
    const templateLibrary = await templateResponse.json();
    function buildMergedHtmlForId(id) {
      const entry = getTemplatesCatalog(id).find(item => item.id === id);
      const adminRec = entry?.adminRecord;
      if (adminRec && (!adminRec.builtInTemplateId || adminRec.customEdited)) {
        return window.FNRCContractTemplateMergeHtml(request, adminRec.content || "");
      }
      const libTpl = templateLibrary[id];
      if (!libTpl?.paragraphs?.length) {
        if (adminRec?.content) return window.FNRCContractTemplateMergeHtml(request, adminRec.content);
        throw new Error("The selected contract template is unavailable.");
      }
      return starter(request, libTpl);
    }
    const initialMergedHtml = buildMergedHtmlForId(templateId);
    let mappingApplied = !existing || existing.mergeRevision===mergeRevision;
    document.getElementById("draft-content").hidden = false;
    document.getElementById("draft-subtitle").textContent = request.id+" / "+(existing?.id || "New Contract");
    document.getElementById("editor-number").value = existing?.id || "Assigned on first save";
    const back = document.getElementById("back-to-preparation");
    back.href = existing ? "contracts.html" : "prepare-contract.html?requestId="+encodeURIComponent(request.id);
    if (existing) back.textContent = "← Back to Contracts";
    for (const [label,value] of [["Request",request.id],["Type",request.type]]) {
      const chip = node("span","","draft-context-item");
      chip.append(node("small",label),node("b",value));
      document.getElementById("draft-context").append(chip);
    }
    const inspector = document.getElementById("inspector-request-values");
    for (const [name,value] of Object.entries(request.values || {})) {
      if (value==null || value==="" || name==="Remarks" || name==="Drafting notes") continue;
      const display = Array.isArray(value) ? value.map(item =>
        item && item.file instanceof Blob ? (item.name || "Supporting document")+(item.file.name ? " ("+item.file.name+")" : "") :
        item?.name || item
      ).filter(Boolean).join(", ") :
        value instanceof Blob ? value.name || "Attached document" : String(value);
      if (!display) continue;
      const row = node("div","","draft-inspector-item");
      row.append(node("small",name),node("span",display));
      inspector.append(row);
    }
    title.value = existing?.title || request.values?.["Contract Title"] || request.type;
    editor.innerHTML = existing?.body || initialMergedHtml;
    const typeSelect = document.getElementById("draft-contract-type");
    const templateSelect = document.getElementById("draft-template-select");
    for (const type of getAllDraftTypes()) typeSelect.add(new Option(type,type));
    function typeForTemplate(id) {
      const entry = getTemplatesCatalog(id).find(item => item.id === id);
      return entry?.requestType || request.type;
    }
    function selectTemplate(id) {
      const targetType = typeForTemplate(id);
      typeSelect.value = targetType;
      const list = getTemplatesCatalog(id).filter(item => item.requestType === targetType);
      templateSelect.replaceChildren();
      for (const item of list) templateSelect.add(new Option(item.label, item.id));
      templateSelect.value = id;
    }
    selectTemplate(templateId);
    let snapshots = versionsOf(existing);
    function activeVersionNumber() {
      if (!snapshots.length) return 1;
      return Number(snapshots.at(-1).number) || 1;
    }
    let selectedVersion = activeVersionNumber();
    let latestWorking = {title:title.value,body:editor.innerHTML,templateId};
    const activity = window.FNRCContractActivity;
    activity.bindTabs("draft");
    function refreshActivity() {
      const count = activity.render(document.getElementById("draft-activity-list"),existing);
      document.getElementById("draft-activity-tab").textContent = "Activity Log ("+count+")";
    }
    function showCorrection() {
      const banner = document.getElementById("draft-correction");
      const correction = activity.latestCorrection(existing);
      banner.hidden = !correction || !["Correction Required","Counterparty Correction Requested","DG Correction Required"].includes(existing?.status);
      if (!banner.hidden) {
        banner.querySelector("strong").textContent = existing.status;
        document.getElementById("draft-correction-remarks").textContent = correction.remarks || "Changes requested by Head of Legal.";
        document.getElementById("draft-correction-by").textContent = correction.role || correction.user || "Head of Legal";
        document.getElementById("draft-correction-time").textContent = activity.format(correction.time);
      }
    }
    refreshActivity(); showCorrection();
    function replaceTemplate(id) {
      if (!isEditableStatus(existing?.status) || !isActiveSelection()) { selectTemplate(templateId); return; }
      if (!confirm("Changing the template will replace the current document text. Continue?")) { selectTemplate(templateId); return; }
      templateId = id;
      editor.innerHTML = buildMergedHtmlForId(id);
      mappingApplied = true;
      document.getElementById("draft-upgrade-note").hidden = true;
      message.textContent = "Template changed. Review the populated document, then save a new version.";
    }
    typeSelect.onchange = () => {
      const list = getTemplatesCatalog(templateId).filter(item => item.requestType === typeSelect.value);
      const id = list[0]?.id || builtInTypeTemplates[typeSelect.value];
      if (!id) return;
      selectTemplate(id);
      if (id!==templateId) replaceTemplate(id);
    };
    templateSelect.onchange = () => replaceTemplate(templateSelect.value);
    if (isEditableStatus(existing?.status) && !mappingApplied) {
      const note = document.getElementById("draft-upgrade-note");
      note.hidden = false;
      document.getElementById("apply-template-mapping").onclick = () => {
        editor.innerHTML = buildMergedHtmlForId(templateId);
        mappingApplied = true;
        note.hidden = true;
        message.textContent = "Values placed in the current template. Save Draft or Submit for Approval to keep your changes.";
      };
    }
    title.addEventListener("input",() => {
      const heading = editor.querySelector("h2");
      if (heading) heading.textContent = title.value;
    });
    let previewing = false;
    function setPreview(value) {
      previewing = value;
      if (value) {
        preview.innerHTML = cleanedHtml();
        window.FNRCContractQR.render(preview,existing);
      }
      document.getElementById("edit-panel").hidden = value;
      document.getElementById("preview-panel").hidden = !value;
    }
    const versionSelect = document.getElementById("draft-version");
    function isActiveSelection() {
      return selectedVersion===activeVersionNumber();
    }
    function refreshVersions() {
      versionSelect.replaceChildren();
      const activeNumber = activeVersionNumber();
      const displayNumbers = snapshots.map(item => Number(item.number));
      if (!displayNumbers.includes(activeNumber)) displayNumbers.push(activeNumber);
      for (const num of displayNumbers) {
        const label = "Version "+num+(displayNumbers.length>1 && num===activeNumber ? " (Latest)" : "");
        versionSelect.add(new Option(label,String(num)));
      }
      versionSelect.disabled = displayNumbers.length<=1;
      versionSelect.value = String(selectedVersion);
    }
    function syncEditable() {
      const editable = isEditableStatus(existing?.status) && isActiveSelection();
      document.getElementById("download-contract-word").hidden = Boolean(existing?.qrIssuedAt || existing?.share?.state === "Counterparty Approved");
      document.getElementById("apply-contract-seal").hidden = existing?.status !== "Signed by Counterparty" || !isActiveSelection();
      editor.contentEditable = String(editable);
      title.readOnly = !editable;
      typeSelect.disabled = !editable;
      templateSelect.disabled = !editable;
      document.getElementById("draft-remarks").disabled = !editable;
      document.getElementById("save-contract-draft").disabled = !editable;
      document.getElementById("submit-contract-draft").disabled = !editable;
      document.querySelectorAll(".contract-editor-toolbar button,.contract-editor-toolbar select,.contract-editor-toolbar input")
        .forEach(control => control.disabled = !editable);
      const note = document.getElementById("draft-upgrade-note");
      if (isEditableStatus(existing?.status) && !mappingApplied) note.hidden = !editable;
    }
    versionSelect.onchange = () => {
      if (selectedVersion===activeVersionNumber()) {
        latestWorking = {title:title.value,body:editor.innerHTML,templateId};
      }
      selectedVersion = Number(versionSelect.value);
      const snapshot = snapshots.find(item => Number(item.number)===selectedVersion);
      const selected = selectedVersion===activeVersionNumber() ? latestWorking : snapshot;
      title.value = selected?.title || "";
      editor.innerHTML = selected?.body || "";
      if (selected?.templateId && getTemplatesCatalog(selected.templateId).some(item => item.id === selected.templateId)) {
        templateId = selected.templateId;
        selectTemplate(templateId);
      }
      if (previewing) preview.innerHTML = cleanedHtml();
      syncEditable();
      message.textContent = isActiveSelection() ? "" : "Viewing Version "+selectedVersion+". Select Version "+activeVersionNumber()+" to edit.";
    };
    refreshVersions();
    syncEditable();
    document.querySelectorAll("[data-command]").forEach(button => button.onclick = () => {
      editor.focus();
      document.execCommand(button.dataset.command,false);
    });
    document.getElementById("editor-block").onchange = event => {
      editor.focus();
      document.execCommand("formatBlock",false,event.target.value);
    };
    document.getElementById("editor-font").onchange = event => {
      editor.focus();
      document.execCommand("fontName",false,event.target.value);
    };
    document.getElementById("editor-size").onchange = event => {
      editor.focus();
      document.execCommand("fontSize",false,event.target.value);
    };
    document.getElementById("editor-color").oninput = event => {
      editor.focus();
      document.execCommand("foreColor",false,event.target.value);
    };
    document.getElementById("editor-highlight").oninput = event => {
      editor.focus();
      document.execCommand("hiliteColor",false,event.target.value);
    };
    document.getElementById("editor-link").onclick = () => {
      const url = prompt("Enter a link URL");
      if (!url || !/^https?:\/\//i.test(url)) return;
      editor.focus();
      document.execCommand("createLink",false,url);
    };
    editor.addEventListener("paste",event => {
      event.preventDefault();
      document.execCommand("insertText",false,event.clipboardData.getData("text/plain"));
    });
    function documentHtml() {
      const safeTitle = title.value.trim().replace(/[&<>\"]/g,char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[char]);
      return '<!doctype html><html><head><meta charset="utf-8"><title>'+safeTitle+'</title><style>body{font:11pt Arial,sans-serif;line-height:1.5;color:#172b20;margin:25mm}h2{text-align:center}h3{margin-top:18pt}table{width:100%;border-collapse:collapse}td{border:1px solid #aebdb2;padding:6pt}p[dir=rtl],h3[dir=rtl]{direction:rtl;text-align:right}</style></head><body>'+cleanedHtml()+'</body></html>';
    }
    function filename(extension) {
      return (title.value.trim() || "Contract Draft").replace(/[\\/:*?"<>|]/g,"-").slice(0,90)+"."+extension;
    }
    document.getElementById("download-contract-word").onclick = () => {
      const blob = new Blob(["\ufeff",documentHtml()],{type:"application/msword"});
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename("doc");
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),60000);
    };
    document.getElementById("download-contract-pdf").onclick = () => {
      if (!previewing) setPreview(true);
      message.textContent = "Choose Save as PDF in the print dialog.";
      window.print();
    };
    window.addEventListener("afterprint", () => { if (previewing) setPreview(false); });
    function lockSubmitted() {
      syncEditable();
    }
    function updateStatusBadge(status) {
      const badge = document.getElementById("draft-status");
      const color = status==="Pending Head of Legal Review" ? "amber" :
        ["Correction Required","Correction Requested","Counterparty Correction Requested","DG Correction Required","Returned to Maintain Draft","Amendment","Amendment Requested","Under Amendment"].includes(status) ? "red" :
        ["Head of Legal Approved","Counterparty Approved","Approved","Executed"].includes(status) ? "green" : "blue";
      badge.className = "badge "+color;
      badge.textContent = status;
    }
    async function act(status) {
      if (!isActiveSelection()) {
        message.textContent = "Select Version "+activeVersionNumber()+" before saving or submitting.";
        return;
      }
      if (!title.value.trim()) { message.textContent = "Enter a contract title."; title.focus(); return; }
      if (!editor.textContent.trim()) { message.textContent = "Enter contract draft text."; setPreview(false); editor.focus(); return; }
      const buttons = document.querySelectorAll("#save-contract-draft,#submit-contract-draft");
      buttons.forEach(button => button.disabled = true);
      try {
        const remarks = document.getElementById("draft-remarks").value.trim();
        existing = await save(db,request,existing,status,mappingApplied ? mergeRevision : existing?.mergeRevision || 0,remarks);
        snapshots = versionsOf(existing);
        selectedVersion = activeVersionNumber();
        latestWorking = {title:title.value,body:editor.innerHTML,templateId};
        refreshVersions();
        refreshActivity(); showCorrection();
        document.getElementById("draft-remarks").value = "";
        updateStatusBadge(existing.status);
        document.getElementById("draft-subtitle").textContent = request.id+" / "+existing.id;
        document.getElementById("editor-number").value = existing.id;
        message.textContent = status==="Draft" ? "Draft saved as "+existing.id+" (Version "+existing.version+")." : "Draft submitted for Head of Legal approval (Version "+existing.version+").";
        if (!isEditableStatus(existing.status)) lockSubmitted();
      } catch (cause) { message.textContent = cause.message || "Could not save the contract."; }
      finally { syncEditable(); }
    }
    document.getElementById("save-contract-draft").onclick = () => act("Draft");
    document.getElementById("submit-contract-draft").onclick = () => act("Pending Head of Legal Review");
    document.getElementById("apply-contract-seal").onclick = () => {
      if (existing?.status !== "Signed by Counterparty") return;
      if (!confirm("Apply the FNRC prototype e-SEAL and archive this contract?")) return;
      const now = Date.now();
      const tx = db.transaction(["contracts","requests"],"readwrite");
      const activity = {time:now,user:"Legal Officer",role:"Legal",action:"e-SEAL Applied",remarks:"FNRC prototype e-SEAL applied and contract archived."};
      tx.objectStore("contracts").get(existing.id).onsuccess = result => {
        const current = result.target.result;
        if (!current || current.status !== "Signed by Counterparty") { tx.abort(); return; }
        current.status = "E-Sealed and Archived";
        current.updated = now;
        current.seal = {time:now,documentRef:current.id+"-final-prototype"};
        current.finalDocument = {body:current.body,title:current.title,metadata:window.FNRCContractQR.metadata(current),created:now};
        current.activities = [...(current.activities || []),activity];
        tx.objectStore("contracts").put(current);
        tx.objectStore("requests").get(request.id).onsuccess = requestResult => {
          const saved = requestResult.target.result;
          if (saved) { saved.activities = [...(saved.activities || []),activity]; tx.objectStore("requests").put(saved); }
        };
      };
      tx.oncomplete = () => {
        existing = {...existing,status:"E-Sealed and Archived",updated:now,seal:{time:now,documentRef:existing.id+"-final-prototype"}};
        updateStatusBadge(existing.status); syncEditable(); refreshActivity();
        if (previewing) window.FNRCContractQR.render(preview,existing);
        message.textContent = "Prototype e-SEAL applied. The final contract is available in Contract Repository.";
      };
      tx.onabort = () => { message.textContent = "This contract has changed. Reload to see its current status."; };
    };
    if (existing?.status) updateStatusBadge(existing.status);
    if (existing && !isEditableStatus(existing.status)) {
      lockSubmitted();
      message.textContent = "This draft has been submitted for Head of Legal review.";
    }
  }
  start().catch(cause => { error.textContent = "Could not open contract draft. "+cause.message; });
})();
