(() => {
  "use strict";

  const form = document.getElementById("reg-form");
  if (!form) return;

  const params = new URLSearchParams(location.search);
  const fromHead = params.get("from") === "head";
  const backUrl = fromHead ? "head-of-legal/repository.html" : "repository.html";
  const dashboardUrl = fromHead ? "head-of-legal/dashboard.html" : "../index.html";

  // Adapt navigation links & header persona when launched from Head of Legal
  const backIds = ["reg-back-link", "reg-cancel", "reg-repository-link", "reg-repo-crumb"];
  for (const id of backIds) {
    const el = document.getElementById(id);
    if (el) el.href = backUrl;
  }
  if (fromHead) {
    const dashEl = document.getElementById("reg-dashboard-link");
    const brandEl = document.getElementById("reg-brand-link");
    const homeCrumb = document.getElementById("reg-home-crumb");
    const reqEl = document.getElementById("reg-request-link");
    const ctrEl = document.getElementById("reg-contracts-link");
    const repEl = document.getElementById("reg-reports-link");
    if (dashEl) dashEl.href = dashboardUrl;
    if (brandEl) brandEl.href = dashboardUrl;
    if (homeCrumb) homeCrumb.href = dashboardUrl;
    if (reqEl) reqEl.remove();
    if (ctrEl) ctrEl.href = "head-of-legal/contracts.html";
    if (repEl) repEl.href = "head-of-legal/reports.html";
    const avatar = document.getElementById("reg-avatar");
    const profileName = document.getElementById("profileName");
    if (avatar) avatar.textContent = "HL";
    if (profileName) profileName.textContent = "Head of Legal";
  }

  const numberInput = document.getElementById("reg-number");
  const typeSelect = document.getElementById("reg-type");
  const partyInput = document.getElementById("reg-party");
  const deptSelect = document.getElementById("reg-department");
  const valueInput = document.getElementById("reg-value");
  const currencySelect = document.getElementById("reg-currency");
  const startInput = document.getElementById("reg-start-date");
  const endInput = document.getElementById("reg-end-date");
  const statusSelect = document.getElementById("reg-status");
  const remarksInput = document.getElementById("reg-remarks");
  const dropzone = document.getElementById("reg-dropzone");
  const fileInput = document.getElementById("reg-file");
  const docListEl = document.getElementById("reg-doc-list");
  const msgEl = document.getElementById("reg-message");
  const saveBtn = document.getElementById("reg-save");

  function syncStatusFromDates() {
    if (!startInput.value && !endInput.value) return;
    if (window.FNRCRepoStatus?.compute) {
      const info = window.FNRCRepoStatus.compute({}, { startDate: startInput.value, endDate: endInput.value });
      statusSelect.value = info.status;
    }
  }
  startInput.addEventListener("change", syncStatusFromDates);
  endInput.addEventListener("change", syncStatusFromDates);

  const DEFAULT_TYPES = [
    "Employment Agreement",
    "Asphalt Contract",
    "Construction Contract",
    "Consultancy Agreement",
    "Site Usage Agreement"
  ];
  const DEFAULT_DEPARTMENTS = [
    "Operations",
    "Procurement",
    "Projects",
    "Human Resources",
    "Finance",
    "Legal",
    "Strategy",
    "Mining"
  ];

  function populateSelectOptions() {
    const storeState = window.FNRCAdminStore?.load ? window.FNRCAdminStore.load() : null;
    const rawTypes = (storeState?.masters?.contractTypes || [])
      .filter(item => item.status === "Active")
      .map(item => String(item.name || "").trim())
      .filter(Boolean);
    const typeOptions = rawTypes.length ? [...new Set(rawTypes)] : DEFAULT_TYPES;
    for (const label of typeOptions) {
      typeSelect.add(new Option(label, label));
    }

    const rawDepts = (storeState?.masters?.departments || [])
      .filter(item => item.status === "Active")
      .map(item => String(item.name || "").trim())
      .filter(Boolean);
    const deptOptions = [...new Set([...DEFAULT_DEPARTMENTS, ...rawDepts])];
    for (const label of deptOptions) {
      deptSelect.add(new Option(label, label));
    }
  }
  populateSelectOptions();

  const uploadedDocs = [];
  const MAX_FILES = 10;
  const MAX_BYTES = 10 * 1024 * 1024;
  const ALLOWED_EXT = /\.(pdf|docx?)$/i;

  function showMsg(text, kind) {
    msgEl.textContent = text || "";
    msgEl.className = "reg-form-msg" + (kind ? " is-" + kind : "");
  }

  function clearInvalid() {
    for (const el of form.querySelectorAll("[aria-invalid]")) el.removeAttribute("aria-invalid");
  }

  function formatSize(bytes) {
    const n = Number(bytes || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " MB";
    if (n >= 1024) return Math.round(n / 1024) + " KB";
    return n + " B";
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderDocs() {
    docListEl.replaceChildren();
    uploadedDocs.forEach((entry, idx) => {
      const isPdf = /\.pdf$/i.test(entry.name) || entry.type === "application/pdf";
      const row = document.createElement("div");
      row.className = "reg-doc-item";

      const left = document.createElement("div");
      left.className = "reg-doc-left";

      const badge = document.createElement("span");
      badge.className = "reg-doc-badge " + (isPdf ? "is-pdf" : "is-doc");
      badge.textContent = isPdf ? "PDF" : "DOCX";

      const meta = document.createElement("div");
      meta.className = "reg-doc-meta";
      const title = document.createElement("strong");
      title.textContent = entry.name;
      const sub = document.createElement("small");
      sub.textContent = formatSize(entry.size) + (isPdf ? " · PDF Document" : " · Word Document");
      meta.append(title, sub);
      left.append(badge, meta);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "reg-doc-remove";
      removeBtn.title = "Remove document";
      removeBtn.setAttribute("aria-label", "Remove " + entry.name);
      removeBtn.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
      removeBtn.addEventListener("click", () => {
        uploadedDocs.splice(idx, 1);
        renderDocs();
      });

      row.append(left, removeBtn);
      docListEl.append(row);
    });
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    showMsg("");
    const errors = [];
    for (const file of incoming) {
      if (uploadedDocs.length >= MAX_FILES) {
        errors.push("Maximum " + MAX_FILES + " files allowed per contract.");
        break;
      }
      if (!ALLOWED_EXT.test(file.name)) {
        errors.push(file.name + ": Only PDF, DOC, or DOCX files are accepted.");
        continue;
      }
      if (file.size > MAX_BYTES) {
        errors.push(file.name + ": Exceeds 10 MB limit.");
        continue;
      }
      const dup = uploadedDocs.some(d => d.name === file.name && d.size === file.size);
      if (!dup) {
        uploadedDocs.push({
          name: file.name,
          size: file.size,
          type: file.type || (/\.pdf$/i.test(file.name) ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
          file
        });
      }
    }
    renderDocs();
    if (errors.length) showMsg(errors[0], "error");
    fileInput.value = "";
  }

  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", () => addFiles(fileInput.files));
  dropzone.addEventListener("dragover", event => {
    event.preventDefault();
    dropzone.classList.add("is-dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone.addEventListener("drop", event => {
    event.preventDefault();
    dropzone.classList.remove("is-dragover");
    addFiles(event.dataTransfer?.files);
  });

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("fnrc-hr-prototype", 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("requests")) db.createObjectStore("requests", { keyPath: "id" });
        if (!db.objectStoreNames.contains("contracts")) db.createObjectStore("contracts", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Database unavailable"));
    });
  }

  function buildSummaryDocumentHtml(record) {
    const formattedValue = record.value
      ? escapeHtml(Number(record.value).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + (record.currency || "AED"))
      : "Not specified";
    const filesMarkup = record.documents.map((doc, i) =>
      `<li><strong>${i + 1}. ${escapeHtml(doc.name)}</strong> (${escapeHtml(formatSize(doc.size))})</li>`
    ).join("");
    return [
      `<div style="font-family:Inter,Arial,sans-serif;color:#1b261f;line-height:1.55;">`,
      `<div style="border-bottom:2px solid #047857;padding-bottom:12px;margin-bottom:18px;">`,
      `<div style="font-size:11px;font-weight:700;letter-spacing:.08em;color:#047857;text-transform:uppercase;">Fujairah Natural Resources Corporation</div>`,
      `<h2 style="margin:4px 0 0;font-size:20px;">Registered Existing Contract Record</h2>`,
      `</div>`,
      `<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:18px;">`,
      `<tr><td style="padding:7px 8px;border:1px solid #d9e2dc;background:#f7faf8;font-weight:600;width:32%;">Contract Number</td><td style="padding:7px 8px;border:1px solid #d9e2dc;">${escapeHtml(record.id)}</td></tr>`,
      `<tr><td style="padding:7px 8px;border:1px solid #d9e2dc;background:#f7faf8;font-weight:600;">Contract Type</td><td style="padding:7px 8px;border:1px solid #d9e2dc;">${escapeHtml(record.type)}</td></tr>`,
      `<tr><td style="padding:7px 8px;border:1px solid #d9e2dc;background:#f7faf8;font-weight:600;">Contracting Party</td><td style="padding:7px 8px;border:1px solid #d9e2dc;">${escapeHtml(record.party)}</td></tr>`,
      `<tr><td style="padding:7px 8px;border:1px solid #d9e2dc;background:#f7faf8;font-weight:600;">Department</td><td style="padding:7px 8px;border:1px solid #d9e2dc;">${escapeHtml(record.department || "—")}</td></tr>`,
      `<tr><td style="padding:7px 8px;border:1px solid #d9e2dc;background:#f7faf8;font-weight:600;">Contract Value</td><td style="padding:7px 8px;border:1px solid #d9e2dc;">${formattedValue}</td></tr>`,
      `<tr><td style="padding:7px 8px;border:1px solid #d9e2dc;background:#f7faf8;font-weight:600;">Start / End Date</td><td style="padding:7px 8px;border:1px solid #d9e2dc;">${escapeHtml(record.startDate || "—")} to ${escapeHtml(record.endDate || "—")}</td></tr>`,
      `<tr><td style="padding:7px 8px;border:1px solid #d9e2dc;background:#f7faf8;font-weight:600;">Contract Status</td><td style="padding:7px 8px;border:1px solid #d9e2dc;">${escapeHtml(record.status)}</td></tr>`,
      `</table>`,
      record.remarks ? `<div style="margin-bottom:16px;"><strong>Remarks:</strong><p style="margin:6px 0 0;white-space:pre-wrap;">${escapeHtml(record.remarks)}</p></div>` : "",
      `<div><strong>Attached Signed Documents (${record.documents.length}):</strong><ul style="margin:8px 0 0;padding-left:18px;">${filesMarkup}</ul></div>`,
      `</div>`
    ].join("");
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    clearInvalid();
    showMsg("");

    const contractNumber = numberInput.value.trim();
    const contractType = typeSelect.value.trim();
    const contractingParty = partyInput.value.trim();
    const department = deptSelect.value.trim();
    const rawValue = valueInput.value.trim();
    const currency = currencySelect.value || "AED";
    const startDate = startInput.value;
    const endDate = endInput.value;
    const status = statusSelect.value.trim();
    const remarks = remarksInput.value.trim();

    if (!contractNumber) {
      numberInput.setAttribute("aria-invalid", "true");
      numberInput.focus();
      showMsg("Please enter a Contract Number.", "error");
      return;
    }
    if (!contractType) {
      typeSelect.setAttribute("aria-invalid", "true");
      typeSelect.focus();
      showMsg("Please select a Contract Type.", "error");
      return;
    }
    if (!contractingParty) {
      partyInput.setAttribute("aria-invalid", "true");
      partyInput.focus();
      showMsg("Please enter the Contracting Party.", "error");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      endInput.setAttribute("aria-invalid", "true");
      endInput.focus();
      showMsg("End Date cannot be earlier than Start Date.", "error");
      return;
    }
    if (!status) {
      statusSelect.setAttribute("aria-invalid", "true");
      statusSelect.focus();
      showMsg("Please select a Contract Status.", "error");
      return;
    }
    if (!uploadedDocs.length) {
      showMsg("Please upload at least one contract document (PDF, DOC, or DOCX).", "error");
      dropzone.focus();
      return;
    }

    const sampleDup = (window.FNRCRepositorySamples || []).some(
      item => String(item.id || "").toLowerCase() === contractNumber.toLowerCase()
    );
    if (sampleDup) {
      numberInput.setAttribute("aria-invalid", "true");
      numberInput.focus();
      showMsg("A contract with number \"" + contractNumber + "\" already exists in the repository.", "error");
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    let db;
    try {
      db = await openDb();
      const existing = await new Promise((resolve, reject) => {
        const tx = db.transaction("contracts", "readonly");
        const req = tx.objectStore("contracts").getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      const duplicate = existing.some(
        item => String(item.id || "").toLowerCase() === contractNumber.toLowerCase()
      );
      if (duplicate) {
        numberInput.setAttribute("aria-invalid", "true");
        numberInput.focus();
        showMsg("A contract with number \"" + contractNumber + "\" already exists in the system.", "error");
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Contract";
        db.close();
        return;
      }

      const now = Date.now();
      const record = {
        id: contractNumber,
        title: contractType + " — " + contractingParty,
        type: contractType,
        party: contractingParty,
        department,
        value: rawValue ? Number(rawValue) : null,
        currency,
        startDate,
        endDate,
        expiryDate: endDate,
        status,
        remarks,
        requestId: "—",
        owner: department === "Human Resources" || /employ/i.test(contractType) ? "HR" : "Legal",
        registeredExisting: true,
        registeredBy: fromHead ? "Head of Legal" : "Legal Officer",
        created: now,
        updated: now,
        documents: uploadedDocs.map(doc => ({
          name: doc.name,
          size: doc.size,
          type: doc.type,
          file: doc.file
        }))
      };
      record.finalDocument = {
        title: record.title,
        body: buildSummaryDocumentHtml(record),
        created: now
      };

      await new Promise((resolve, reject) => {
        const tx = db.transaction("contracts", "readwrite");
        tx.objectStore("contracts").put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error("Failed to store contract"));
      });
      db.close();

      if (window.FNRCAdminStore?.logAudit) {
        window.FNRCAdminStore.logAudit(
          fromHead ? "Head of Legal" : "Legal Officer",
          "Contract Repository",
          "Registered existing contract " + record.id + " (" + record.type + ")",
          record.id
        );
      }

      showMsg("Contract saved to repository. Redirecting...", "success");
      setTimeout(() => {
        location.href = backUrl;
      }, 350);
    } catch (err) {
      if (db) try { db.close(); } catch (_) {}
      saveBtn.disabled = false;
      saveBtn.textContent = "Save Contract";
      showMsg("Could not save contract: " + (err?.message || "storage error"), "error");
    }
  });
})();
