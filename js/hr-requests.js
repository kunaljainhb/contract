(() => {
  "use strict";
  const eyeIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const pencilIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const form = document.querySelector(".hr-form-shell");
  const hr = location.pathname.includes("/hr/");
  const titleInput = document.getElementById("hr-contract-title");
  const owner = hr ? "HR" : "Legal";
  // Earlier prototypes saved all five types from the HR page.
  const author = row => row.owner || (row.type === employment ? "HR" : "Legal");
  const ownRequest = row => author(row) === owner && (!hr || row.type === employment);
  const types = ["Employment Agreement", "Asphalt Contract", "Construction Contract", "Consultancy Agreement", "Site Usage Agreement"];
  const [employment, asphalt, construction, consultancy, site] = types;
  const normalizedType = value => ({
    "Service Agreement":asphalt,
    "Supply Agreement":construction,
    "Lease Agreement":site
  })[value] || value;
  const days = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ");
  const emirates = ["Abu Dhabi","Dubai","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"];
  const departments = {
    Operations: ["Field Operations","Operations Support"],
    Finance: ["Accounts","Budget"],
    "Human Resources": ["Recruitment","Employee Services"],
    Projects: ["Planning","Project Delivery"]
  };
  const jobs = {
    "EMP-10024": ["Operations","Operations Officer"],
    "EMP-10031": ["Finance","Senior Accountant"],
    "EMP-10042": ["Human Resources",""],
    "EMP-10058": ["Projects",""]
  };
  const MAX_SUPPORTING_DOCS = 10;
  const MAX_SUPPORTING_DOC_BYTES = 10 * 1024 * 1024;
  const ALLOWED_DOC_EXTS = new Set(["pdf","doc","docx"]);
  const ALLOWED_DOC_ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const rates = {
    [asphalt]: [25,null,15,25,null,5],
    [construction]: [10,20,10,20,20,15,5],
    [consultancy]: [25,25,15,15,20]
  };
  const duration = [["Proposed duration","integer"],["Duration unit",["Days","Months","Years"]]];
  const company = ["Company legal name","Commercial license number","License issuing authority",["Telephone","tel"],"Representative name","Representative nationality","Representative designation"];
  const sections = {
    [employment]: [
      ["Appointment & contact details",["Passport number",["Secondary phone","tel",true],["Contract duration",["1 year","2 years","3 years"]],"Job title",["Department",Object.keys(departments)],["Section",[]]]],
      ["Monthly pay",[["Total monthly salary (AED)","money"],["Basic salary (AED)","money"],["Total allowances (AED)","output"]]],
      ["Working schedule",[["Working day from",days],["Working day to",days]]]
    ],
    [asphalt]: [
      ["Contractor details",[...company,"Company address","Office number",["License emirate",emirates],"Representative Emirates ID"]],
      ["Road and project details",[["Road work type",["Maintenance","Rehabilitation","Construction"]],"Road name or destination","Project area",["Road length (km)","decimal"],["Road cutting area","area"],["Backfilling area","area"],["Leveling area (m²)","decimal"],["Rainwater concrete paving area","area"],"Weigh center area"]],
      ["Duration from signing",duration]
    ],
    [construction]: [
      ["Contractor details",[...company,"Company area","Street name","PO box"]],
      ["Building and site",["Project location","Service center name",["Total building area (m²)","decimal"],["Site area (m²)","decimal"],["Building composition and office details","textarea"],"Consultant firm name",["Outdoor interlocking paving area","area"]]],
      ["Duration from building permit",duration]
    ],
    [consultancy]: [
      ["Consultant details",[...company,"Registered address",["Email address","email"]]],
      ["Project details",["Project location",["Project description","textarea"],["Project site area (m²)","decimal"],"Project name from construction contract",["Service center","text",true],["Contractor execution duration (months)","integer",true]]],
      ["Duration from building permit",duration]
    ],
    [site]: [
      ["Company and representative",["Crusher or company name",["Company emirate",emirates],"Company address or locality","Company district",["Mobile number","tel"],["Email","email"],"Representative name",["Representative designation","text",true]]],
      ["Site details",["Exploitation site name",["Site area (m²)","decimal"]]],
      ["Mining permit and term",["Mining permit number",["Permit issue and start date","date"],["End date after 10 years","output"]]],
      ["Material and fees",[["Material subject to per-ton fee",["Limestone","Other"],true],["Other material","text",true]],"The fee follows the applicable regulations. Legal confirms the material and end date."]
    ]
  };
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }
  function validateSupportingFile(file) {
    if (!(file instanceof Blob)) return "Invalid file.";
    const ext = (file.name || "").split(".").pop().toLowerCase();
    if (!ALLOWED_DOC_EXTS.has(ext)) return (file.name || "File") + ": only PDF and DOC/DOCX files are allowed.";
    if (file.size > MAX_SUPPORTING_DOC_BYTES) return (file.name || "File") + ": exceeds the 10 MB maximum file size.";
    return "";
  }
  function extractSupportingDocs(values) {
    const out = [];
    if (!values || typeof values !== "object") return out;
    const modern = values["Supporting documents"];
    if (Array.isArray(modern)) {
      for (const entry of modern) {
        if (entry && entry.file instanceof Blob) out.push({name:String(entry.name || ""),file:entry.file});
        else if (entry instanceof Blob) out.push({name:"",file:entry});
      }
    }
    for (const [key,val] of Object.entries(values)) {
      if (key === "Supporting documents") continue;
      const items = Array.isArray(val) ? val : [val];
      for (const item of items) {
        if (item instanceof Blob) out.push({name:key,file:item});
      }
    }
    return out;
  }
  function fileIcon(file) {
    const ext = (file.name || "").split(".").pop().toLowerCase();
    const spec = ext==="pdf" ? {cls:"pdf",label:"PDF",accent:"#d93025",border:"#e8b5b1",fold:"#fde6e4"} :
      ext==="docx" ? {cls:"doc",label:"DOCX",accent:"#185abd",border:"#b5cef0",fold:"#e6f0ff"} :
      ext==="doc" ? {cls:"doc",label:"DOC",accent:"#185abd",border:"#b5cef0",fold:"#e6f0ff"} :
      ["xls","xlsx"].includes(ext) ? {cls:"xls",label:"XLS",accent:"#217346",border:"#b4dfc6",fold:"#e6f5ec"} :
      ["jpg","jpeg","png"].includes(ext) ? {cls:"img",label:"IMG",accent:"#7e4d9a",border:"#d8c2e6",fold:"#f3eaf8"} :
      {cls:"file",label:"FILE",accent:"#4b5563",border:"#cfd6dc",fold:"#eef2f5"};
    const icon = el("span","file-type-icon file-type-"+spec.cls);
    icon.setAttribute("aria-hidden","true");
    const emblem = spec.cls==="pdf" ?
      '<path d="M13.5 5.5c-.6 3.5-2.6 7-4.1 8.5-.9.9-1.7.7-1.9.2-.3-.7.9-1.8 3.2-2.4 2.4-.7 5-.7 6.3-.1.9.4.8 1.3.1 1.5-.8.2-2.1-.6-3.1-2-.9-1.3-1.2-3.4-.5-5.7Z" fill="none" stroke="'+spec.accent+'" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>' :
      spec.cls==="doc" ?
      '<path d="M7.5 6.5 9 13l1.8-5.2L12.6 13l1.5-6.5" fill="none" stroke="'+spec.accent+'" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.5 7.5h4M16.5 10.5h4M16.5 13.5h3" stroke="'+spec.accent+'" stroke-width="1.3" stroke-linecap="round"/>' :
      '<path d="M8 8.5h9M8 11.5h9M8 14.5h6" stroke="'+spec.accent+'" stroke-width="1.4" stroke-linecap="round"/>';
    const fontSize = spec.label.length > 3 ? "5.7" : "6.6";
    icon.innerHTML = '<svg viewBox="0 0 28 30" width="26" height="28"><path d="M4 1.5h13.5L24.5 8.5V27a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 27V3A1.5 1.5 0 0 1 4 1.5Z" fill="#fff" stroke="'+spec.border+'" stroke-width="1.3"/><path d="M17.5 1.5v5.5a1.5 1.5 0 0 0 1.5 1.5h5.5" fill="'+spec.fold+'" stroke="'+spec.border+'" stroke-width="1.2" stroke-linejoin="round"/>'+emblem+'<rect x="4" y="17.5" width="20" height="9" rx="2.2" fill="'+spec.accent+'"/><text x="14" y="23.8" text-anchor="middle" fill="#fff" font-family="Inter,Arial,sans-serif" font-size="'+fontSize+'" font-weight="800" letter-spacing="0.2">'+spec.label+'</text></svg>';
    return icon;
  }
  // Sample records support lookup without a directory service.
  const directory = ["Example Roads LLC","Example Building LLC","Example Consulting LLC","Example Quarry LLC"];
  function choices(input, options) {
    input.replaceChildren(new Option("Select…",""), ...options.map(v => new Option(v,v)));
  }
  function build(type, hrRequest, sample) {
    const root = el("div");
    const fields = {};
    const blocks = [...sections[type]];
    if (hrRequest) {
      blocks.unshift(
        ["Contract Renewal",["Existing contract reference",["Current expiry date","date"]],"Enter the proposed renewal duration and pay below."],
        ["Contract Amendment",["Contract reference to amend",["Effective date","date"],["Amendment reason","textarea"],["Fields to amend and current values","textarea"],["Proposed values","textarea"]]]
      );
    } else {
      blocks.push(["Request registration",[
        ["Request source",["Internal Request","Supplier / Vendor Platform","HR Employment Request"].slice(0,type===employment ? 3 : 2)],
        ["Requesting department",["Operations","Procurement","Projects","Strategy","Finance","Legal","Human Resources","Mining"]],
        ["Purpose and scope","textarea"]
      ]]);
    }
    if (rates[type]) {
      const finance = [["Total value including VAT (AED)","money"]];
      if (type === asphalt) finance.push(["Payment 2 (%)","percent"],["Payment 5 (%)","percent"]);
      if (type === consultancy) finance.push("Third installment milestone","Fourth installment milestone");
      else finance.push(["Bank guarantee (AED)","output"]);
      rates[type].forEach((rate,i) => finance.push(["Payment "+(i+1)+(rate ? " · "+rate+"%" : "")+" (AED)","output"]));
      blocks.push(["Proposed value and payments",finance,type === asphalt ? "Payments 2 and 5 must add up to 30%." : "Installments are calculated from the VAT-inclusive total."]);
    }
    blocks.push(["Remarks",[["Remarks","textarea"]]]);
    let supportingCard = null;
    let supportingDocs = [];
    let supportingReadOnly = false;
    function renderSupportingSection() {
      if (!supportingCard) return;
      const body = supportingCard.querySelector(".section-body");
      body.replaceChildren(el("h2","form-section-title","Supporting documents"));
      if (supportingReadOnly) {
        const list = el("div","multi-doc-list multi-doc-readonly-list");
        if (!supportingDocs.length) {
          list.append(el("p","multi-doc-empty","No supporting documents attached."));
        } else {
          for (const entry of supportingDocs) {
            const row = el("div","multi-doc-row multi-doc-row-readonly");
            const titleCol = el("div","multi-doc-readonly-name");
            titleCol.append(el("small","multi-doc-meta-label","Document Name"),el("strong","",entry.name || "Supporting document"));
            const fileCol = el("div","document-file-name multi-doc-file");
            const filename = entry.file.name || "Attached document";
            const link = el("a","record-link",filename);
            link.download = filename;
            link.href = URL.createObjectURL(entry.file);
            fileCol.append(fileIcon(entry.file),link,el("span","multi-doc-size",formatFileSize(entry.file.size)));
            row.append(titleCol,fileCol);
            list.append(row);
          }
        }
        body.append(list);
        return;
      }
      const uploader = el("div","multi-doc-uploader");
      const pickerId = "supporting-doc-picker-"+type.replace(/\W+/g,"-").toLowerCase();
      const pickerInput = el("input","document-file-input");
      pickerInput.type = "file";
      pickerInput.id = pickerId;
      pickerInput.multiple = true;
      pickerInput.accept = ALLOWED_DOC_ACCEPT;
      pickerInput.disabled = supportingDocs.length >= MAX_SUPPORTING_DOCS;
      const zone = el("label","document-drop-zone multi-doc-drop-zone"+(supportingDocs.length >= MAX_SUPPORTING_DOCS ? " is-disabled" : ""));
      zone.htmlFor = pickerId;
      const zoneCopy = el("div","multi-doc-drop-copy");
      zoneCopy.append(el("strong","",supportingDocs.length >= MAX_SUPPORTING_DOCS ? "Maximum 10 documents uploaded" : "Choose PDF or DOC files to upload (or drag & drop)"),
        el("small","",supportingDocs.length >= MAX_SUPPORTING_DOCS ? "Delete an existing document to upload another." : "PDF, DOC, DOCX · Max 10 MB per file"));
      const countBadge = el("span","badge "+(supportingDocs.length >= MAX_SUPPORTING_DOCS ? "amber" : "blue")+" multi-doc-count",supportingDocs.length+" / "+MAX_SUPPORTING_DOCS+" documents");
      zone.append(el("span","document-upload-icon","↑"),zoneCopy,countBadge);
      const docError = el("p","multi-doc-error");
      docError.setAttribute("role","alert");
      function addFiles(fileList) {
        const errors = [];
        for (const file of Array.from(fileList || [])) {
          if (supportingDocs.length >= MAX_SUPPORTING_DOCS) {
            errors.push("Maximum of "+MAX_SUPPORTING_DOCS+" documents allowed ("+(file.name || "file")+" not added).");
            continue;
          }
          const issue = validateSupportingFile(file);
          if (issue) { errors.push(issue); continue; }
          supportingDocs.push({name:"",file});
        }
        pickerInput.value = "";
        renderSupportingRows(errors.join(" "));
      }
      pickerInput.addEventListener("change",() => addFiles(pickerInput.files));
      zone.addEventListener("dragover",event => {
        if (supportingDocs.length >= MAX_SUPPORTING_DOCS) return;
        event.preventDefault();
        zone.classList.add("is-dragover");
      });
      zone.addEventListener("dragleave",() => zone.classList.remove("is-dragover"));
      zone.addEventListener("drop",event => {
        event.preventDefault();
        zone.classList.remove("is-dragover");
        if (supportingDocs.length >= MAX_SUPPORTING_DOCS) {
          docError.textContent = "Maximum of "+MAX_SUPPORTING_DOCS+" documents allowed.";
          return;
        }
        addFiles(event.dataTransfer?.files);
      });
      uploader.append(pickerInput,zone,docError);
      const list = el("div","multi-doc-list");
      function renderSupportingRows(errorText="") {
        pickerInput.disabled = supportingDocs.length >= MAX_SUPPORTING_DOCS;
        zone.classList.toggle("is-disabled",supportingDocs.length >= MAX_SUPPORTING_DOCS);
        zoneCopy.firstChild.textContent = supportingDocs.length >= MAX_SUPPORTING_DOCS ? "Maximum 10 documents uploaded" : "Choose PDF or DOC files to upload (or drag & drop)";
        zoneCopy.lastChild.textContent = supportingDocs.length >= MAX_SUPPORTING_DOCS ? "Delete an existing document to upload another." : "PDF, DOC, DOCX · Max 10 MB per file";
        countBadge.textContent = supportingDocs.length+" / "+MAX_SUPPORTING_DOCS+" documents";
        countBadge.className = "badge "+(supportingDocs.length >= MAX_SUPPORTING_DOCS ? "amber" : "blue")+" multi-doc-count";
        docError.textContent = errorText;
        list.replaceChildren();
        if (!supportingDocs.length) {
          list.append(el("p","multi-doc-empty","No supporting documents uploaded yet."));
          return;
        }
        supportingDocs.forEach((entry,index) => {
          const row = el("div","multi-doc-row");
          const nameField = el("div","form-field multi-doc-name-field");
          const nameLabel = el("label","form-label","Document Name *");
          const nameInput = el("input","field-control multi-doc-name");
          nameInput.type = "text";
          nameInput.required = true;
          nameInput.pattern = ".*\\S.*";
          nameInput.placeholder = "Enter document name";
          nameInput.value = entry.name || "";
          nameInput.id = nameLabel.htmlFor = pickerId+"-name-"+index;
          nameInput.addEventListener("input",() => {
            entry.name = nameInput.value;
            nameInput.setCustomValidity("");
          });
          nameField.append(nameLabel,nameInput);
          const fileCol = el("div","multi-doc-file-col");
          fileCol.append(el("label","form-label","Uploaded Document"));
          const fileMeta = el("div","document-file-name multi-doc-file");
          const filename = entry.file.name || "Attached document";
          const link = el("a","record-link",filename);
          link.download = filename;
          link.href = URL.createObjectURL(entry.file);
          fileMeta.append(fileIcon(entry.file),link,el("span","multi-doc-size",formatFileSize(entry.file.size)));
          fileCol.append(fileMeta);
          const actionsCol = el("div","multi-doc-actions");
          const deleteBtn = el("button","icon-action multi-doc-delete");
          deleteBtn.type = "button";
          deleteBtn.title = "Delete document";
          deleteBtn.setAttribute("aria-label","Delete "+(entry.name || filename));
          deleteBtn.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>';
          deleteBtn.onclick = () => {
            supportingDocs.splice(index,1);
            renderSupportingRows("");
          };
          actionsCol.append(deleteBtn);
          row.append(nameField,fileCol,actionsCol);
          list.append(row);
        });
      }
      body.append(uploader,list);
      renderSupportingRows();
    }
    for (const [title,items,note] of blocks) {
      if (title === "Remarks") {
        supportingCard = el("section","section-card hr-request-section");
        supportingCard.dataset.section = "Supporting documents";
        supportingCard.append(el("div","section-body"));
        root.append(supportingCard);
        renderSupportingSection();
      }
      const card = el("section","section-card hr-request-section");
      card.dataset.section = title;
      const body = el("div","section-body");
      const grid = el("div","form-grid"+(title==="Appointment & contact details" ? " form-grid-3" : ""));
      body.append(el("h2","form-section-title",title));
      if (note) body.append(el("p","request-note",note));
      body.append(grid);
      card.append(body);
      root.append(card);
      for (const item of items) {
        const [name,kind="text",optional=false] = Array.isArray(item) ? item : [item];
        const group = el("div","form-field"+(kind==="textarea" ? " full" : ""));
        const label = el("label","form-label",name+(!optional && kind!=="output" ? " *" : ""));
        const input = el(Array.isArray(kind) ? "select" : kind==="textarea" ? "textarea" : "input","field-control");
        input.name = name;
        input.id = label.htmlFor = "request-field-"+Object.keys(fields).length;
        fields[name] = input;
        input.required = !optional && kind!=="output";
        if (name==="Remarks") {
          input.placeholder = "Enter your remarks";
          input.setAttribute("aria-label","Remarks");
          input.oninput = () => input.setCustomValidity("");
          group.append(input);
        } else {
          group.append(label,input);
        }
        grid.append(group);
        if (Array.isArray(kind)) choices(input,kind);
        else if (kind==="output") {
          input.readOnly = true;
          input.classList.add("hr-readonly");
          input.placeholder = "Calculated automatically";
        } else if (["integer","decimal","money","percent","area"].includes(kind)) {
          input.type = "number";
          input.min = kind==="integer" ? "1" : "0.01";
          input.step = kind==="integer" ? "1" : "0.01";
          if (kind==="percent") input.max = "30";
          if (kind==="area") {
            const unit = el("select","field-control");
            unit.name = name+" unit";
            unit.setAttribute("aria-label",unit.name);
            unit.required = true;
            choices(unit,["m²","m"]);
            unit.options[0].text = "Unit";
            fields[unit.name] = unit;
            const pair = el("div","quantity-pair");
            pair.append(input,unit);
            group.append(pair);
          }
        } else if (kind==="textarea") input.rows = 3;
        else {
          input.type = kind;
          if (kind==="file") input.multiple = true;
          if (kind==="text") input.pattern = ".*\\S.*";
        }
      }
    }
    if (type === consultancy) {
      const project = fields["Project name from construction contract"];
      const list = el("datalist");
      list.id = "construction-projects";
      project.after(list);
      project.setAttribute("list",list.id);
      project.placeholder = "Select a submitted project or enter its name";
      records().then(rows => {
        const projects = rows.filter(row => row.type===construction && !row.draft);
        for (const row of projects) {
          list.append(new Option(row.party,row.values["Service center name"]+" · "+row.id));
        }
        project.onchange = () => {
          const row = projects.find(r => project.value.endsWith(" · "+r.id));
          if (!row) return;
          fields["Project location"].value = row.values["Project location"];
          fields["Project site area (m²)"].value = row.values["Site area (m²)"];
          fields["Service center"].value = row.values["Service center name"];
        };
      }).catch(() => project.placeholder = "Enter the construction project name");
    }
    if (type !== employment) {
      const party = Object.values(fields)[0];
      const list = el("datalist");
      list.id = "sample-companies";
      list.append(...directory.map(v => new Option(v,v)));
      party.after(list);
      party.setAttribute("list",list.id);
      party.placeholder = "Search or enter company name";
      let previous = "";
      party.onchange = () => {
        if (previous && previous !== party.value) {
          for (const field of root.querySelectorAll("section:first-child input,section:first-child select")) {
            if (field !== party) field.value = "";
          }
        }
        previous = party.value;
        const i = directory.indexOf(party.value);
        if (i<0) return;
        const values = ["DEMO-00"+(i+1),"Fujairah","+971 50 000 000"+i,"Sample representative "+(i+1),"UAE","Director"];
        const profile = type===site ? ["Fujairah","Example Road","Fujairah",values[2],"demo@example.com",values[3],"Director"] : values;
        Object.values(fields).slice(1,profile.length+1).forEach((f,j) => f.value=profile[j]);
      };
    }
    const f = fields;
    if (type===employment) f.Department.onchange = () => choices(f.Section,departments[f.Department.value] || []);
    function calculate() {
      if (type===employment) {
        const gross = f["Total monthly salary (AED)"], basic = f["Basic salary (AED)"];
        basic.max = gross.value;
        f["Total allowances (AED)"].value = gross.value && basic.value && basic.validity.valid && gross.validity.valid ? (gross.value-basic.value).toFixed(2) : "";
      } else if (type===site) {
        const start = f["Permit issue and start date"].valueAsDate;
        if (start) {
          const month = start.getUTCMonth();
          start.setUTCFullYear(start.getUTCFullYear()+10);
          if (start.getUTCMonth()!==month) start.setUTCDate(0);
        }
        f["End date after 10 years"].value = start ? start.toISOString().split("T")[0] : "";
        const other = f["Other material"];
        other.required = f["Material subject to per-ton fee"].value==="Other";
        other.disabled = other.parentElement.hidden = !other.required;
      } else {
        const total = f["Total value including VAT (AED)"];
        const split = [...rates[type]];
        if (type===asphalt) {
          const second = f["Payment 2 (%)"], fifth = f["Payment 5 (%)"];
          split[1] = Number(second.value);
          split[4] = Number(fifth.value);
          fifth.setCustomValidity(Math.round((split[1]+split[4])*100)===3000 ? "" : "Payments 2 and 5 must total 30%.");
        }
        const valid = total.value && total.validity.valid && (type!==asphalt || [2,5].every(i => f["Payment "+i+" (%)"].validity.valid));
        const fils = Math.round(total.value*100);
        let paid = 0, cumulative = 0;
        split.forEach((rate,i) => {
          cumulative += Math.round(rate*100);
          const due = Math.round(fils*cumulative/10000);
          const amount = valid ? ((due-paid)/100).toFixed(2) : "";
          paid = due;
          f["Payment "+(i+1)+(rates[type][i] ? " · "+rate+"%" : "")+" (AED)"].value = amount;
          if (!i && type!==consultancy) f["Bank guarantee (AED)"].value = amount;
        });
      }
    }
    root.addEventListener("input",calculate);
    root.addEventListener("change",calculate);
    calculate();
    return {
      root,fields,calculate,
      getSupportingDocuments: () => supportingDocs.map(entry => ({name:entry.name.trim(),file:entry.file})),
      setSupportingDocuments: list => {
        supportingDocs = (list || []).filter(entry => entry?.file instanceof Blob)
          .slice(0,MAX_SUPPORTING_DOCS)
          .map(entry => ({name:String(entry.name || ""),file:entry.file}));
        supportingReadOnly = false;
        renderSupportingSection();
      },
      renderReadOnlySupportingDocuments: list => {
        supportingDocs = (list || []).filter(entry => entry?.file instanceof Blob)
          .map(entry => ({name:String(entry.name || ""),file:entry.file}));
        supportingReadOnly = true;
        renderSupportingSection();
      }
    };
  }

  // Both roles share one sequence. The bundled 2026 requests reserve 0001–0023.
  function assignNumbers(rows, store, item) {
    const last = new Map([[2026,23]]);
    const legacy = [];
    for (const row of rows) {
      const match = /^REQ-(\d{4})-(\d+)$/.exec(row.id);
      if (match) {
        const year = Number(match[1]);
        last.set(year,Math.max(last.get(year) || 0,Number(match[2])));
      } else if (/^(HR|Legal)-\d+$/.test(row.id)) legacy.push(row);
    }
    function nextNumber(time) {
      const year = new Date(time).getFullYear();
      const number = (last.get(year) || 0)+1;
      last.set(year,number);
      return "REQ-"+year+"-"+String(number).padStart(4,"0");
    }
    const created = row => Number(row.id.split("-")[1]);
    legacy.sort((a,b) => created(a)-created(b));
    for (const row of legacy) {
      row.legacyId = row.id;
      row.id = nextNumber(created(row));
    }
    for (const row of rows) {
      const field = "Project name from construction contract";
      const linked = legacy.find(old => typeof row.values?.[field]==="string" &&
        row.values[field].endsWith(old.legacyId));
      if (linked) row.values[field] = row.values[field].replace(linked.legacyId,linked.id);
      if (legacy.includes(row)) {
        store.add(row);
        store.delete(row.legacyId);
      } else if (linked) store.put(row);
    }
    if (item) {
      if (item.id) {
        item.legacyId = rows.find(row => row.id===item.id)?.legacyId;
        store.put(item);
      } else {
        item.id = nextNumber(item.time);
        store.add(item);
      }
    }
  }
  const statusOf = row => ({
    "Correction Required":"Correction Requested",
    "Approved":"Accepted",
    "Executed":"Accepted"
  })[row.status] || (row.status==="Submitted" && Array.isArray(row.activities) && row.activities.at(-1)?.action==="Resubmitted" ?
    "Resubmitted" : row.status) || (row.draft ? "Draft" : "Submitted");
  function historyOf(row) {
    if (Array.isArray(row.activities) && row.activities.length) return row.activities.filter(Boolean);
    return [{time:row.time, role:author(row), user:"User not recorded",
      action:row.draft ? "Draft Saved" : "Submitted", remarks:row.values?.["Drafting notes"] || ""}];
  }
  function versionsOf(row) {
    if (Array.isArray(row.versions) && row.versions.length) return row.versions.filter(Boolean);
    if (row.id==="REQ-2026-0020" && historyOf(row).some(event => event.action==="Resubmitted")) {
      const original = {
        "Contract Title":"Employment Agreement - Mariam Al Kaabi",
        "Employee name":"Mariam Al Kaabi",
        "Employee ID":"EMP-10019",
        "Department":"Human Resources",
        "Basic salary (AED)":"16000",
        "Housing and transport allowance (AED)":"6500"
      };
      const resubmitted = historyOf(row).find(event => event.action==="Resubmitted");
      return [
        {number:1,time:Date.parse("2026-11-26T00:00:00"),values:original,employee:"EMP-10019"},
        {number:2,time:resubmitted.time || row.time,values:row.values,employee:row.employee || "EMP-10019"}
      ];
    }
    return [{number:1,time:row.time,values:row.values,employee:row.employee}];
  }
  function serializeValuesForDiff(obj) {
    const out = {};
    for (const key of Object.keys(obj || {}).sort()) {
      const val = obj[key];
      if (val === undefined || val === null) continue;
      if (Array.isArray(val)) {
        out[key] = val.map(x => (x && typeof x === "object" ? (x.name || x.file?.name || "") + ":" + (x.size || x.file?.size || 0) : String(x)));
      } else if (typeof val === "object") {
        out[key] = val.name || "";
      } else {
        out[key] = String(val);
      }
    }
    return JSON.stringify(out);
  }
  function valuesChanged(previous, next) {
    if (!previous) return false;
    const prevLatest = versionsOf(previous).at(-1)?.values || previous.values || {};
    return serializeValuesForDiff(prevLatest) !== serializeValuesForDiff(next.values || {});
  }
  function transition(previous, next, action, remarks) {
    const time = Date.now();
    const prevStatus = previous ? statusOf(previous) : "Submitted";
    const status = {"Draft Saved":"Draft",Submitted:"Submitted",Resubmitted:"Resubmitted",
      "Correction Requested":"Correction Requested",Accepted:"Accepted",Rejected:"Rejected"}[action] || prevStatus;
    const activities = previous ? historyOf(previous) : [];
    const versions = previous && !previous.draft ? [...versionsOf(previous)] : previous?.versions ? [...previous.versions] : [];
    const nextEvents = [];
    if (["Submitted","Resubmitted"].includes(action)) {
      versions.push({number:versions.length+1,time,values:next.values,employee:next.employee});
      nextEvents.push({time,role:owner,user:hr ? "HR User 01" : "Legal User 01",action,remarks});
    } else if (action === "Updated by Legal") {
      const nextNum = versions.length + 1;
      versions.push({number:nextNum,time,values:next.values,employee:next.employee,updatedBy:"Legal Officer"});
      const verNote = "(Saved as Version " + nextNum + ")";
      const fullRemarks = remarks && remarks.includes("Version") ? remarks : (remarks ? remarks + " " + verNote : "Request details updated by Legal Officer " + verNote);
      nextEvents.push({time,role:owner,user:"Legal User 01",action:"Updated by Legal",remarks:fullRemarks});
    } else if (!hr && ["Accepted","Correction Requested","Rejected"].includes(action)) {
      if (valuesChanged(previous, next)) {
        const nextNum = versions.length + 1;
        versions.push({number:nextNum,time,values:next.values,employee:next.employee,updatedBy:"Legal Officer"});
        nextEvents.push({time,role:owner,user:"Legal User 01",action:"Updated by Legal",remarks:"Request details updated by Legal Officer prior to " + action + " (Saved as Version " + nextNum + ")."});
      }
      nextEvents.push({time:time + 1,role:owner,user:"Legal User 01",action,remarks});
    } else {
      nextEvents.push({time,role:owner,user:hr ? "HR User 01" : "Legal User 01",action,remarks});
    }
    return records({...next,status,time,draft:status==="Draft",activities:[...activities,...nextEvents],versions},
      previous?.draft ? null : previous);
  }
  // The original sample pages only record dates, not exact times.
  function includeSamples(rows) {
    const example = (person, overrides = {}) => ({
      "Contract Title":"Employment Agreement - "+person,
      "Employment request type":"New Employment",
      "Passport number":person==="Mariam" ? "N1234567" : person==="Aisha" ? "A12345678" : "E23456789",
      "Contract duration":"2 years",
      "Job title":person==="Mariam" ? "HR Specialist" : person==="Aisha" ? "Operations Officer" : "Senior Accountant",
      "Department":person==="Omar" ? "Finance" : person==="Aisha" ? "Operations" : "Human Resources",
      "Section":person==="Omar" ? "Accounts" : person==="Aisha" ? "Field Operations" : "Employee Services",
      "Total monthly salary (AED)":person==="Mariam" ? "22500" : person==="Aisha" ? "18000" : "25000",
      "Basic salary (AED)":person==="Mariam" ? "16000" : person==="Aisha" ? "12000" : "15000",
      "Working day from":"Monday","Working day to":"Friday",
      "Remarks":"Please prepare the employment agreement using the submitted details.",
      ...overrides
    });
    const id = "REQ-2026-0020";
    if (!rows.some(r => r.id===id)) rows.push({
      id,sample:true,owner:"HR",type:employment,party:"Mariam Al Kaabi",status:"Correction Requested",
      time:Date.parse("2026-11-27T00:00:00"),values:example("Mariam",{"Employee name":"Mariam Al Kaabi",
        "Employee ID":"EMP-10019","Housing and transport allowance (AED)":"6500"}),
      activities:[
        {date:"26 Nov 2026",user:"Amina Al Ketbi",role:"HR",action:"Submitted"},
        {date:"27 Nov 2026",user:"Legal Counsel",role:"Legal",action:"Correction Requested",
          remarks:"Please confirm the basic salary and housing allowance breakdown and attach the signed HR offer approval before contract drafting."}
      ]
    });
    for (const [id,party,date,status,employee,person] of [
      ["REQ-2026-0021","Aisha Mohammed","2026-11-28","Rejected","EMP-10024","Aisha"],
      ["REQ-2026-0016","Omar Hassan","2026-11-18","Accepted","EMP-10031","Omar"]
    ]) {
      rows.push({id,party,employee,sample:true,owner:"HR",type:employment,status,time:Date.parse(date+"T00:00:00"),
        values:example(person),activities:id==="REQ-2026-0021" ? [
          {date:"28 Nov 2026",user:"HR User 01",role:"HR",action:"Submitted",remarks:"Please prepare the employment agreement."},
          {date:"28 Nov 2026",user:"Legal User 01",role:"Legal",action:"Rejected",remarks:"The contract request was not approved for preparation."}
        ] : []});
    }
    if (hr && !rows.some(r => r.id==="REQ-2026-0022")) rows.push({
      id:"REQ-2026-0022",party:"Sara Khalid",employee:"EMP-10042",sample:true,owner:"HR",
      type:employment,status:"Draft",draft:true,time:Date.parse("2026-11-29T00:00:00"),
      values:example("Sara",{"Passport number":"","Total monthly salary (AED)":"","Basic salary (AED)":"","Remarks":""}),
      activities:[{date:"29 Nov 2026",user:"HR User 01",role:"HR",action:"Draft Saved",remarks:""}]
    });
    if (!hr && !rows.some(r => r.id==="REQ-2026-0019")) rows.push({
      id:"REQ-2026-0019",party:"Fujairah Roadworks & Civil Co.",sample:true,owner:"Legal",
      type:"Asphalt Contract",status:"Submitted",time:Date.parse("2026-11-27T09:18:00"),
      values:{
        "Contract Title":"Asphalt Contract - Al Hayl Road Rehabilitation",
        "Request source":"Supplier / Vendor Platform",
        "Requesting department":"Operations",
        "Purpose and scope":"Asphalt resurfacing and drainage channels along Al Hayl quarry access road.",
        "Company legal name":"Fujairah Roadworks & Civil Co.",
        "Commercial license number":"CN-2041982",
        "License issuing authority":"Fujairah Department of Industry & Economy",
        "Telephone":"+971 9 224 8810",
        "Representative name":"Saeed Al Dhanhani",
        "Total value including VAT (AED)":"1250000"
      },
      activities:[{date:"27 Nov 2026",user:"Supplier/Vendor Platform",role:"Supplier Portal",action:"Submitted",remarks:"Inbound vendor request received via API webhook."}]
    });
    if (!hr && !rows.some(r => r.id==="REQ-2026-0018")) rows.push({
      id:"REQ-2026-0018",party:"Emirates Civil Works LLC",sample:true,owner:"Legal",
      type:"Construction Contract",status:"Accepted",time:Date.parse("2026-11-25T14:05:00"),
      values:{
        "Contract Title":"Construction Contract - Maintenance Yard Expansion",
        "Request source":"Internal Request",
        "Requesting department":"Projects",
        "Purpose and scope":"Construction of covered equipment bay and perimeter boundary.",
        "Company legal name":"Emirates Civil Works LLC",
        "Commercial license number":"CN-1890441",
        "License issuing authority":"Fujairah Municipality",
        "Telephone":"+971 9 223 5510",
        "Representative name":"Rashid Al Mansoori",
        "Total value including VAT (AED)":"2400000"
      },
      activities:[
        {date:"25 Nov 2026",user:"Legal User 01",role:"Legal",action:"Submitted",remarks:"Internal project construction request."},
        {date:"25 Nov 2026",user:"Legal Counsel",role:"Legal",action:"Accepted",remarks:"Validated for contract preparation."}
      ]
    });
  }
  function records(item,previous) {
    return new Promise((resolve,reject) => {
      const open = indexedDB.open("fnrc-hr-prototype",2);
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains("requests")) open.result.createObjectStore("requests",{keyPath:"id"});
        if (!open.result.objectStoreNames.contains("contracts")) open.result.createObjectStore("contracts",{keyPath:"id"});
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        // Allocate and persist together so simultaneous saves cannot reuse a number.
        const tx = db.transaction("requests","readwrite");
        const store = tx.objectStore("requests");
        const action = store.getAll();
        action.onsuccess = () => {
          includeSamples(action.result);
          if (previous) {
            const current = action.result.find(row => row.id===previous.id);
            if (!current || current.time!==previous.time || statusOf(current)!==statusOf(previous)) {
              tx.abort();
              return;
            }
          }
          assignNumbers(action.result,store,item);
        };
        tx.oncomplete = () => resolve(item ? item.id : action.result);
        tx.onabort = () => reject(tx.error || new Error("The request changed while it was open. Reload the draft and try again."));
        db.close();
      };
    });
  }
  const params = new URLSearchParams(location.search);
  async function showRequests() {
    const list = (await records()).filter(r => ownRequest(r) || (!hr && !r.draft)).sort((a,b) => b.time-a.time);
    const body = document.querySelector(".data-table tbody");
    body.replaceChildren();
    const fragment = document.createDocumentFragment();
    for (const r of list) {
      const date = new Date(r.time);
      const label = date.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
      const iso = date.toLocaleDateString("sv-SE");
      const status = statusOf(r);
      const title = r.values?.["Contract Title"] || r.values?.["Request title"] ||
        (r.type===employment && r.party ? "Employment Agreement - "+r.party : r.type);
      const rawSource = r.values?.["Request source"];
      const source = rawSource==="Supplier / Vendor Platform" ? "Supplier / Vendor Portal" :
        (author(r)==="HR" || rawSource==="HR Employment Request") ? "HR Request" : "Internal Request";
      const type = (r.type || "Contract Request").replace(/ (Agreement|Contract)$/,"");
      const requester = author(r)==="HR" ? "HR" : "Legal Officer";
      const party = r.party || "-";
      const row = el("tr",r.id===params.get("saved") ? "row-highlight" : "");
      Object.assign(row.dataset,{id:r.id,title,source,type,requester,party,date:iso,status,updated:label,updatedIso:iso});
      const cell = (value,cls="cell-nowrap") => {
        const td = el("td",cls,value);
        row.append(td);
        return td;
      };
      const page = hr ? "new-request.html" : "create-request.html";
      const view = el("a","record-link",r.id);
      view.href = page+(r.draft ? "?draft=" : "?view=")+encodeURIComponent(r.id);
      cell().append(view);
      if (!hr) cell(source,"cell-nowrap");
      cell(title,"cell-title");
      cell(r.type || "Contract","cell-nowrap");
      cell(party,"cell-party");
      const badge = el("span","badge "+(status==="Accepted" ? "green" : status==="Rejected" ? "red" : ["Submitted","Resubmitted"].includes(status) ? "blue" : "amber"),status);
      badge.prepend(el("span","badge-dot"));
      cell(label,"cell-nowrap col-last-updated");
      cell(null,"cell-nowrap col-status").append(badge);
      const action = el("a","icon-action");
      action.href = view.href;
      action.title = "View request";
      action.setAttribute("aria-label","View request "+r.id);
      action.innerHTML = eyeIcon;
      const actions = cell();
      const actionGroup = el("div","table-actions");
      actionGroup.append(action);
      actions.append(actionGroup);
      fragment.append(row);
    }
    body.prepend(fragment);
    {
      const search = document.querySelector(".hr-request-filters input");
      const status = document.querySelector(".hr-request-filters select");
      const emptyRow = body.insertRow();
      emptyRow.dataset.emptyRow = "1";
      const emptyCell = emptyRow.insertCell();
      emptyCell.colSpan = hr ? 7 : 8;
      emptyCell.className = "repository-empty";
      emptyCell.textContent = "No matching requests found.";
      emptyRow.hidden = true;
      function filter(resetPage = true) {
        const q = (search?.value || "").trim().toLowerCase();
        const st = status?.value || "";
        for (const row of body.rows) {
          if (row === emptyRow) continue;
          const text = [row.textContent,row.dataset.title].join(" ").toLowerCase();
          const hidden = !text.includes(q) || Boolean(st && st!==(row.dataset.status || "").trim());
          row.dataset.filteredOut = hidden ? "1" : "0";
          row.hidden = hidden;
        }
        if (window.FNRCPagination) {
          window.FNRCPagination.apply(body, { pageSize: 10, resetPage: Boolean(resetPage) });
        } else {
          const visible = Array.from(body.rows).some(r => r !== emptyRow && !r.hidden);
          emptyRow.hidden = visible;
        }
      }
      if (search) search.oninput = () => filter(true);
      if (status) status.onchange = () => filter(true);
      filter(true);
    }
  }
  if (!form) {
    window.requestRowsReady = showRequests().catch(cause => {
      document.querySelector(".page-head").after("Browser requests could not be loaded. "+(cause?.message || cause?.name || ""));
      console.error("Request listing failed",cause);
    });
    return;
  }
  const employee = document.getElementById("employee-details");
  const picker = document.getElementById("hr-employee");
  const error = document.getElementById("request-error");
  form.prepend(error);
  form.noValidate = true;
  const cache = new Map();
  const radios = form.querySelectorAll('input[name="contractType"]');
  let active, type, previous;
  function updateAction(value = "New Employment") {
    for (const card of active.root.children) {
      const title = card.dataset.section;
      const specific = ["Contract Renewal","Contract Amendment"].includes(title);
      card.hidden = specific ? title !== value :
        value==="Contract Amendment" && ["Monthly pay","Working schedule"].includes(title);
      for (const control of card.querySelectorAll("input,textarea,select")) control.disabled = card.hidden;
    }
  }
  function switchType(saved) {
    type = hr ? employment : form.elements.contractType.value;
    const hrRequest = hr || (saved && author(saved)==="HR");
    if (!cache.has(type)) cache.set(type,build(type,hrRequest,saved?.sample ? saved : null));
    active = cache.get(type);
    document.getElementById("contract-fields").replaceChildren(active.root);
    employee.hidden = type!==employment;
    employee.querySelectorAll("input,button").forEach(input => input.disabled=employee.hidden);
    if (hrRequest) updateAction(saved?.values["Employment request type"] || "New Employment");
  }
  for (const radio of radios) radio.onchange = () => switchType();

  employee.querySelectorAll("button[data-employee-id]").forEach(button => {
    button.addEventListener("click",() => {
      const [dept,role] = jobs[picker.value] || [button.dataset.department || "Operations", button.dataset.jobTitle || ""];
      const f = active.fields;
      f.Department.value = dept;
      f.Department.onchange();
      f["Job title"].value = role;
      f["Passport number"].value = "";
      f["Secondary phone"].value = "";
    });
  });
  const viewing = params.has("view");
  function collectEditedValues(savedRow) {
    const merged = { ...(savedRow.values || {}) };
    const titleEl = hr ? titleInput : document.getElementById("legal-contract-title");
    if (titleEl && titleEl.value.trim()) merged["Contract Title"] = titleEl.value.trim();
    const employeeId = type === employment ? (picker.value || savedRow.employee || "") : "";
    if (employeeId) {
      merged["Employee ID"] = employeeId;
      employee.querySelectorAll(".is-active input").forEach(input => {
        const label = input.previousElementSibling?.textContent;
        if (label) merged[label] = input.value;
      });
    }
    for (const [name, input] of Object.entries(active.fields)) {
      if (name === "Remarks" || input.disabled) continue;
      merged[name] = input.value;
    }
    if (active.getSupportingDocuments) {
      merged["Supporting documents"] = active.getSupportingDocuments();
    }
    const party = merged["Employee name as per passport"] || merged["Company legal name"] || merged["Crusher or company name"] || merged["Employee name"] || savedRow.party;
    return { values: merged, employee: employeeId, party };
  }
  function showActivity(saved, editableByLegal = false) {
    const events = historyOf(saved);
    const versions = versionsOf(saved);
    const chosen = Math.min(Math.max(Number(params.get("version")) || versions.length,1),versions.length);
    const tabs = el("div","activity-tabs");
    const details = el("button","","Request Details");
    const log = el("button","","Activity Log ("+events.length+")");
    tabs.append(details,log);
    const versionControl = el("div","request-version-control");
    const versionLabel = el("label","form-label","Version");
    const versionSelect = el("select","field-control");
    versionSelect.id = versionLabel.htmlFor = "request-version";
    for (const version of versions) {
      versionSelect.add(new Option("Version "+version.number+(version.number===versions.length ? " (Latest)" : ""),String(version.number)));
    }
    versionSelect.value = String(chosen);
    versionSelect.onchange = () => {
      const url = new URL(location.href);
      url.searchParams.set("version",versionSelect.value);
      location.assign(url.href);
    };
    versionControl.append(versionLabel,versionSelect);
    tabs.append(versionControl);
    const panel = el("section","section-card request-activity");
    const heading = el("div","section-title");
    heading.append(el("h2","","Activity Log"),el("span","",events.length+(events.length===1 ? " activity" : " activities")));
    const wrap = el("div","table-wrap");
    const table = el("table","data-table");
    const header = table.createTHead().insertRow();
    for (const label of ["Date & Time","Performed By / Role","Action","Remarks"]) {
      const cell = el("th","",label);
      cell.scope = "col";
      header.append(cell);
    }
    const body = table.createTBody();
    for (const event of events) {
      const date = new Date(event.time);
      const row = body.insertRow();
      const day = date.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
      const clock = date.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"});
      row.insertCell().append(event.date || day,el("small","",event.date ? "Time not recorded" : clock));
      row.insertCell().append(el("b","",event.user),el("small","",event.role));
      const color = {"Correction Requested":"amber",Accepted:"green",Approved:"green",Rejected:"red","Draft Saved":"grey"}[event.action] || "blue";
      row.insertCell().append(el("span","badge "+color,event.action));
      row.insertCell().textContent = event.remarks || "—";
    }
    wrap.append(table);
    panel.append(heading,wrap);
    if (!events.length) panel.append(el("p","section-body","No activity history was recorded for this sample request."));
    form.before(tabs);
    form.after(panel);
    const review = el("section","section-card section-body request-review");
    if (editableByLegal) {
      const submittedRemarks = active.root.querySelector('[data-section="Remarks"]');
      if (submittedRemarks) submittedRemarks.hidden = true;
      const label = el("label","form-label","Remarks *");
      const remarks = el("textarea","field-control");
      label.htmlFor = remarks.id = "review-remarks";
      remarks.rows = 3;
      remarks.required = true;
      remarks.placeholder = "Enter remarks for the selected action";
      remarks.oninput = () => remarks.setCustomValidity("");
      const buttons = el("div","form-actions");
      const warning = el("p","request-note");
      warning.setAttribute("role","alert");
      if (params.get("updated") === "1") {
        warning.style.color = "#166534";
        warning.textContent = "Request changes saved successfully.";
      }
      const saveBtn = el("button","secondary","Save");
      saveBtn.id = "legal-save-request";
      saveBtn.onclick = async () => {
        warning.style.color = "";
        warning.textContent = "";
        if (!form.checkValidity()) {
          const invalid = form.querySelector(":invalid");
          invalid?.reportValidity();
          invalid?.focus();
          return;
        }
        review.inert = true;
        try {
          const edited = collectEditedValues(saved);
          const note = remarks.value.trim() || "Request details updated by Legal Officer.";
          await transition(saved, { ...saved, party: edited.party, employee: edited.employee, values: edited.values }, "Updated by Legal", note);
          location.replace("create-request.html?view=" + encodeURIComponent(saved.id) + "&updated=1");
        } catch {
          review.inert = false;
          warning.textContent = "Could not save your changes. Refresh to check the latest status.";
        }
      };
      buttons.append(saveBtn);
      for (const [name,event] of [["Correction Request","Correction Requested"],["Accept Request","Accepted"],["Reject","Rejected"]]) {
        const button = el("button",event==="Accepted" ? "primary" : "secondary",name);
        button.onclick = async () => {
          warning.style.color = "";
          if (!remarks.value.trim()) {
            remarks.setCustomValidity("Enter remarks for this decision.");
            remarks.reportValidity();
            return;
          }
          review.inert = true;
          try {
            const edited = collectEditedValues(saved);
            await transition(saved, { ...saved, party: edited.party, employee: edited.employee, values: edited.values }, event, remarks.value.trim());
            location.replace("create-request.html?view="+encodeURIComponent(saved.id));
          } catch {
            review.inert = false;
            warning.textContent = "Could not save the decision. Refresh to check the latest status.";
          }
        };
        buttons.append(button);
      }
      review.append(label,remarks,warning,buttons);
      panel.after(review);
    }
    if (!hr && statusOf(saved)==="Accepted") {
      const notice = el("section","section-card accepted-request-notice");
      const copy = el("div","");
      copy.append(el("h2","","Contract request approved"),
        el("p","","You can now proceed with contract preparation."));
      const actions = el("div","accepted-request-actions");
      const prepare = el("a","primary",saved.linkedContractId ? "View Contract" : "Prepare Contract");
      if (saved.linkedContractId) prepare.insertAdjacentHTML("afterbegin",eyeIcon);
      prepare.href = (saved.linkedContractId ? "contract-draft.html" : "prepare-contract.html")+
        "?requestId="+encodeURIComponent(saved.id);
      actions.append(prepare);
      notice.append(copy,actions);
      form.before(notice);
    }
    function select(history) {
      details.setAttribute("aria-pressed",String(!history));
      log.setAttribute("aria-pressed",String(history));
      panel.hidden = !history;
      form.hidden = review.hidden = history;
    }
    details.onclick = () => select(false);
    log.onclick = () => select(true);
    select(false);
  }
  function lockForm(saved, editableByLegal = false) {
    const heading = document.querySelector(".page-head h1");
    document.title = heading.textContent = (editableByLegal ? "Review " : "View ") + saved.type;
    const subtitle = heading.parentElement.querySelector(".subtitle") || el("div","subtitle");
    subtitle.textContent = [saved.id, saved.values["Contract Title"] || saved.values["Employment request type"]].filter(Boolean).join(" / ");
    heading.after(subtitle);
    if (!editableByLegal) form.classList.add("request-readonly");
    form.querySelectorAll("datalist").forEach(list => list.remove());
    form.querySelector(".form-actions")?.remove();
    form.querySelector(":scope > .request-note")?.remove();
    if (!editableByLegal) {
      form.querySelectorAll("input,select,textarea,button").forEach(control => control.disabled = true);
      active.renderReadOnlySupportingDocuments?.(extractSupportingDocs(saved.values));
    } else {
      form.querySelectorAll('input[name="contractType"]').forEach(radio => radio.disabled = true);
      active.calculate();
    }
    for (const field of form.querySelectorAll(".emp-prefill-panel.is-active input")) {
      field.value = saved.values[field.previousElementSibling.textContent] ?? field.value;
    }
    for (const card of active.root.children) {
      if (!Object.hasOwn(saved.values,"Requesting department") && card.dataset.section==="Request registration") card.hidden = true;
      if (!hr && author(saved)==="HR" && card.dataset.section==="Remarks") card.hidden = true;
      const note = card.querySelector(".request-note");
      if (["Supporting documents","Remarks"].includes(card.dataset.section)) note?.remove();
    }
    showActivity(saved, editableByLegal);
  }
  const correcting = !viewing && params.has("correct");
  async function restore() {
    const id = params.get(viewing ? "view" : correcting ? "correct" : "draft");
    const available = await records();
    let saved = available.find(r => r.id===id || r.legacyId===id);
    if (!saved) throw Error("Request "+id+" is not stored in this browser. Open Contract Request to check the requests available here.");
    if (!viewing && !(ownRequest(saved) && (correcting ? statusOf(saved)==="Correction Requested" : saved.draft))) {
      throw Error("This request cannot be edited in its current status.");
    }
    const values = saved.values && typeof saved.values === "object" ? saved.values : {};
    const requestedType = normalizedType(saved.type);
    const safeType = types.includes(requestedType) ? requestedType :
      (values["Employee ID"] || saved.employee ? employment : asphalt);
    saved = {...saved,type:safeType,values};
    if (viewing) {
      const versions = versionsOf(saved);
      const number = Math.min(Math.max(Number(params.get("version")) || versions.length,1),versions.length);
      const version = versions[number-1] || {};
      saved = {...saved,versions,values:version.values && typeof version.values === "object" ? version.values : saved.values,
        employee:version.employee || saved.employee};
    }
    previous = saved;
    if (viewing || saved.draft || correcting) {
      const status = statusOf(saved);
      const latest = historyOf(saved).at(-1)?.action;
      const displayed = latest==="Resubmitted" ? "Resubmitted" : status;
      const color = displayed==="Accepted" ? "green" : displayed==="Rejected" ? "red" :
        ["Submitted","Resubmitted"].includes(displayed) ? "blue" : "amber";
      const badge = el("span","badge "+color,displayed);
      badge.prepend(el("span","badge-dot"));
      document.querySelector(".page-toolbar").prepend(badge);
    }
    if (hr) titleInput.value = saved.values["Contract Title"] || (saved.party ? "Employment Agreement - "+saved.party : "");
    else {
      form.elements.contractType.value = saved.type;
      document.getElementById("legal-contract-title").value =
        saved.values["Contract Title"] || saved.values["Request title"] ||
        (saved.type===employment && saved.party ? "Employment Agreement - "+saved.party : "");
    }
    if (!viewing && saved.draft) {
      document.querySelector(".page-head h1").textContent = "Edit "+saved.type+" Draft";
      document.getElementById("save-draft").textContent = "Save as Draft";
      form.querySelector('[type="submit"]').textContent = "Submit";
    }
    switchType(saved);
    if (viewing && !hr && author(saved)==="HR") {
      const typeSection = document.getElementById("contract-type");
      const titleField = typeSection.querySelector(".legal-contract-title-field");
      typeSection.hidden = true;
      const employeeBody = employee.querySelector(".section-body");
      const heading = el("h2","form-section-title","Employment Agreement");
      employeeBody.prepend(titleField);
      employeeBody.prepend(heading);
      employee.querySelector("#hr-emp-heading").classList.remove("form-section-title");
      employee.querySelector("#hr-emp-heading").classList.add("form-label");
      titleField.classList.add("hr-contract-title-field");
    }
    if (saved.employee) employee.querySelector('button[data-employee-id="'+saved.employee+'"]')?.click();
    if (saved.sample && saved.id==="REQ-2026-0020") {
      const name = employee.querySelector("#hr-employee-search");
      name.value = "EMP-10019 — Mariam Al Kaabi";
      employee.querySelector("#hr-employee").value = "EMP-10019";
      const panel = el("div","emp-prefill-panel is-active");
      panel.innerHTML = '<div class="form-grid"><div class="form-field"><label class="form-label">Employee name as per passport</label><input class="field-control hr-readonly" readonly value="Mariam Al Kaabi"></div><div class="form-field"><label class="form-label">Employee ID</label><input class="field-control hr-readonly" readonly value="EMP-10019"></div></div>';
      employee.querySelector(".hr-employee-row").after(panel);
    }
    const editableByLegal = Boolean(viewing && !hr && versionsOf(saved).length === (Number(params.get("version")) || versionsOf(saved).length) && ["Submitted","Resubmitted"].includes(statusOf(saved)));
    if (!viewing || editableByLegal) active.setSupportingDocuments?.(extractSupportingDocs(saved.values));
    for (const [name,input] of Object.entries(active.fields)) {
      const value = saved.values[name] ?? (name==="Remarks" ? saved.values["Drafting notes"] : undefined);
      if (value===undefined) continue;
      if (viewing && input.tagName==="SELECT" && value && !Array.from(input.options).some(o => o.value===value)) {
        input.add(new Option(value,value));
      }
      input.value = value;
      if (name==="Department" && value) {
        const section = saved.values.Section;
        input.onchange?.();
        if (active.fields.Section) active.fields.Section.value = section || "";
      }
    }
    if ((viewing || correcting) && active.fields.Remarks) active.fields.Remarks.value = "";
    if (statusOf(saved)==="Correction Requested") {
      const notice = el("div","alert-banner danger correction-notice");
      const message = el("div","correction-notice-message");
      const correction = [...historyOf(saved)].reverse().find(event => ["Correction Requested","Correction Required"].includes(event.action));
      const heading = el("div","correction-notice-heading");
      const meta = el("span","correction-notice-meta");
      const recorded = correction?.time && !Number.isNaN(new Date(correction.time).getTime());
      const when = recorded ? new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(correction.time)) : correction?.date || "Date not recorded";
      meta.append(el("span","",[...new Set([correction?.user,correction?.role].filter(Boolean))].join(" · ") || "Legal"),el("time","",when));
      heading.append(el("b","","Correction Requested"),meta);
      message.append(heading,el("p","",correction?.remarks || ""));
      notice.append(message);
      form.prepend(notice);
      const latestVersion = !params.has("version") || Number(params.get("version"))===versionsOf(saved).length;
      if (viewing && ownRequest(saved) && latestVersion) {
        const edit = el("a","secondary btn-sm","Edit & Resubmit");
        edit.insertAdjacentHTML("afterbegin",pencilIcon);
        edit.href = (hr ? "new-request.html" : "create-request.html")+"?correct="+encodeURIComponent(saved.id);
        notice.append(edit);
      }
    }
    if (correcting) {
      active.fields.Remarks.value = "";
      document.querySelector("h1").textContent = "Correct request "+saved.id;
      document.getElementById("save-draft").hidden = true;
      form.querySelector('[type="submit"]').textContent = hr ? "Resubmit to Legal" : "Resubmit Request";
      form.querySelector('.form-actions a').href = (hr ? "new-request.html" : "create-request.html")+"?view="+encodeURIComponent(saved.id);
    }
    if (viewing) {
      const material = active.fields["Other material"];
      if (material) material.parentElement.hidden = !saved.values["Other material"];
      lockForm(saved, editableByLegal);
    } else active.calculate();
  }
  if (viewing || correcting || params.has("draft")) {
    form.hidden = true;
    const back = document.querySelector(".page-toolbar a");
    back.replaceChildren(el("span","back-arrow","←"),document.createTextNode(hr ? "Back to My Requests" : "Back to Requests"));
    if (viewing || params.has("draft")) document.querySelector(".page-head").prepend(document.querySelector(".page-toolbar"));
    restore().then(() => {
      form.hidden = false;
      form.querySelectorAll("textarea:disabled").forEach(area => {
        area.style.height = Math.max(90,area.scrollHeight+4)+"px";
      });
    }).catch(cause => {
      form.before(el("p","request-note","Could not open this request. "+(cause?.message || cause?.name || "Please reload the page.")));
      console.error("Request detail failed",cause);
    });
  } else switchType();
  if (viewing) {
    form.addEventListener("submit",event => event.preventDefault());
    return;
  }
  form.addEventListener("invalid",event => {
    const field = event.target;
    const label = field.labels?.[0]?.textContent.trim().replace(/\s*\*$/,"") ||
      field.getAttribute("aria-label") || field.name || "A required field";
    if (!error.textContent) {
      error.textContent = label+": "+(field.validationMessage || "Please check this value.");
      field.setAttribute("aria-invalid","true");
      const group = field.closest(".form-field,.hr-employee-row,.legal-contract-title-field");
      if (group) {
        group.querySelector(".field-error")?.remove();
        group.append(el("small","field-error",field.validationMessage || "Please check this value."));
      }
    }
  },true);
  form.addEventListener("input",() => {
    error.textContent = "";
    form.querySelectorAll(".field-error").forEach(message => message.remove());
    form.querySelectorAll('[aria-invalid="true"]').forEach(field => field.removeAttribute("aria-invalid"));
  });
  async function save(draft) {
    if (draft && correcting) return;
    const remarks = active.fields.Remarks;
    if (!draft && !remarks.value.trim()) {
      remarks.setCustomValidity("Enter remarks before submitting.");
      error.textContent = "Remarks: Enter remarks before submitting.";
      remarks.reportValidity();
      return;
    }
    const actions = form.querySelectorAll(".form-actions button");
    actions.forEach(btn => btn.disabled=true);
    try {
      const values = {};
      values["Contract Title"] = (hr ? titleInput : document.getElementById("legal-contract-title")).value.trim();
      const employeeId = type===employment ? picker.value : "";
      if (employeeId) {
        values["Employee ID"] = employeeId;
        employee.querySelectorAll(".is-active input").forEach(input => values[input.previousElementSibling.textContent] = input.value);
      }
      for (const [name,input] of Object.entries(active.fields)) {
        if (!input.disabled) values[name] = input.value;
      }
      values["Supporting documents"] = active.getSupportingDocuments ? active.getSupportingDocuments() : [];
      const party = values["Employee name as per passport"] || values["Company legal name"] || values["Crusher or company name"] || values["Employee name"];
      const event = draft ? "Draft Saved" : correcting ? "Resubmitted" : "Submitted";
      const id = await transition(previous,{id:previous?.id,sample:previous?.sample,owner,type,employee:employeeId,party,values},event,remarks.value.trim());
      location.replace((hr ? "my-requests.html" : "requests.html")+"?saved="+id);
    } catch (cause) {
      error.textContent="Could not save this request. "+(cause?.message || cause?.name || "Please try again.");
      error.scrollIntoView({behavior:"smooth",block:"center"});
      actions.forEach(btn => btn.disabled=false);
    }
  }
  document.getElementById("save-draft").onclick = () => save(true);
  function submitRequest() {
    error.textContent = "";
    if (type===employment && !picker.value) {
      const search = document.getElementById("hr-employee-search");
      search.setCustomValidity("Select an employee from the list.");
      search.reportValidity();
      error.textContent = "Select employee: Choose an employee from the list.";
      search.focus();
      return;
    }
    if (!form.checkValidity()) {
      const field = form.querySelector(":invalid");
      field?.reportValidity();
      field?.focus();
      return;
    }
    error.textContent = "Saving request…";
    save(false);
  }
  form.querySelector('[type="submit"]').addEventListener("click",event => {
    event.preventDefault();
    submitRequest();
  });
  form.addEventListener("submit",event => {
    event.preventDefault();
    submitRequest();
  });
})();

