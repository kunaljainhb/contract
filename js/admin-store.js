(() => {
  "use strict";

  const STORAGE_KEY = "fnrc_admin_state_v1";

  const ROLE_PATHS = {
    "Legal Officer": "index.html",
    "Head of Legal": "pages/head-of-legal/dashboard.html",
    "GM / DG": "pages/dg/dashboard.html?v=2",
    "HR": "pages/hr/dashboard.html",
    "Admin": "pages/admin/dashboard.html?v=32"
  };

  const ROLE_MODULES = [
    { key: "dashboard", label: "Dashboard" },
    { key: "requests", label: "Contract Requests" },
    { key: "contracts", label: "Contracts" },
    { key: "repository", label: "Contract Repository" },
    { key: "reports", label: "Reports & Analytics" },
    { key: "users", label: "Internal Users" },
    { key: "externalUsers", label: "External Users" },
    { key: "employees", label: "Employee Data" },
    { key: "roles", label: "Role & Rights Management" },
    { key: "masters", label: "Masters" },
    { key: "workflows", label: "Workflow Configuration" },
    { key: "notifications", label: "Notifications & Alerts" },
    { key: "settings", label: "System Settings" },
    { key: "integrations", label: "Supplier/Vendor Integration" }
  ];

  function buildModuleMatrix(grants) {
    const matrix = {};
    for (const mod of ROLE_MODULES) {
      const rule = grants[mod.key] || {};
      matrix[mod.key] = {
        view: Boolean(rule.view),
        edit: Boolean(rule.edit),
        save: Boolean(rule.save),
        submit: Boolean(rule.submit)
      };
    }
    return matrix;
  }

  function digitsOnly(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function formatEmiratesId(value) {
    const raw = String(value || "").trim();
    const d = digitsOnly(raw);
    if (d.length === 15) {
      return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7, 14) + "-" + d.slice(14);
    }
    return raw;
  }

  function maskShareLinkRef(token, contractId) {
    const t = String(token || "").trim();
    const tail = t.length >= 4 ? t.slice(-4) : "0000";
    return "REF-" + (contractId || "SHARE") + " · ••••" + tail;
  }

  function normalizeEmiratesId(value) {
    return String(value || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  }

  const TEMPLATE_VARIABLES = {
    "Employer agreement": [
      { group: "Request & Contract Info", items: ["Contract Title", "Request ID", "Current Date"] },
      { group: "Employee & Identity", items: ["Employee name as per passport", "Nationality", "Emirates ID", "Email address", "Mobile number", "Passport number", "Secondary phone"] },
      { group: "Appointment & Schedule", items: ["Contract duration", "Job title", "Department", "Section", "Working day from", "Working day to"] },
      { group: "Monthly Pay", items: ["Total monthly salary (AED)", "Basic salary (AED)", "Total allowances (AED)"] }
    ],
    "Asphalt contract": [
      { group: "Request & Registration", items: ["Contract Title", "Request ID", "Request source", "Requesting department", "Purpose and scope", "Current Date"] },
      { group: "Contractor Details", items: ["Company legal name", "Commercial license number", "License issuing authority", "Telephone", "Representative name", "Representative nationality", "Representative designation", "Company address", "Office number", "License emirate", "Representative Emirates ID"] },
      { group: "Road & Project Scope", items: ["Road work type", "Road name or destination", "Project area", "Road length (km)", "Road cutting area", "Backfilling area", "Leveling area (m²)", "Rainwater concrete paving area", "Weigh center area", "Proposed duration", "Duration unit"] },
      { group: "Financial & Installments", items: ["Total value including VAT (AED)", "Payment 2 (%)", "Payment 5 (%)", "Bank guarantee (AED)", "Payment 1 · 15% (AED)", "Payment 2 (AED)", "Payment 3 · 15% (AED)", "Payment 4 · 15% (AED)", "Payment 5 (AED)", "Payment 6 · 5% (AED)"] }
    ],
    "Construction contract": [
      { group: "Request & Registration", items: ["Contract Title", "Request ID", "Request source", "Requesting department", "Purpose and scope", "Current Date"] },
      { group: "Contractor Details", items: ["Company legal name", "Commercial license number", "License issuing authority", "Telephone", "Representative name", "Representative nationality", "Representative designation", "Company area", "Street name", "PO box"] },
      { group: "Building & Site", items: ["Project location", "Service center name", "Total building area (m²)", "Site area (m²)", "Building composition and office details", "Consultant firm name", "Outdoor interlocking paving area", "Proposed duration", "Duration unit"] },
      { group: "Financial & Installments", items: ["Total value including VAT (AED)", "Bank guarantee (AED)", "Payment 1 · 15% (AED)", "Payment 2 · 15% (AED)", "Payment 3 · 15% (AED)", "Payment 4 · 20% (AED)", "Payment 5 · 15% (AED)", "Payment 6 · 10% (AED)", "Payment 7 · 10% (AED)"] }
    ],
    "Consultancy agreement": [
      { group: "Request & Registration", items: ["Contract Title", "Request ID", "Request source", "Requesting department", "Purpose and scope", "Current Date"] },
      { group: "Consultant Details", items: ["Company legal name", "Commercial license number", "License issuing authority", "Telephone", "Representative name", "Representative nationality", "Representative designation", "Registered address", "Email address"] },
      { group: "Project & Milestones", items: ["Project location", "Project description", "Project site area (m²)", "Project name from construction contract", "Service center", "Contractor execution duration (months)", "Proposed duration", "Duration unit", "Third installment milestone", "Fourth installment milestone"] },
      { group: "Financial & Installments", items: ["Total value including VAT (AED)", "Payment 1 · 25% (AED)", "Payment 2 · 25% (AED)", "Payment 3 · 15% (AED)", "Payment 4 · 15% (AED)", "Payment 5 · 20% (AED)"] }
    ],
    "Site usage agreement": [
      { group: "Request & Registration", items: ["Contract Title", "Request ID", "Request source", "Requesting department", "Purpose and scope", "Current Date"] },
      { group: "Company & Representative", items: ["Crusher or company name", "Company emirate", "Company address or locality", "Company district", "Mobile number", "Email", "Representative name", "Representative designation"] },
      { group: "Site & Permit Term", items: ["Exploitation site name", "Site area (m²)", "Mining permit number", "Permit issue and start date", "End date after 10 years", "Material subject to per-ton fee", "Other material"] }
    ],
    "General": [
      { group: "Standard Contract Variables", items: ["Contract Title", "Request ID", "Current Date", "Request source", "Requesting department", "Purpose and scope", "Company legal name", "Commercial license number", "Representative name", "Proposed duration", "Duration unit", "Total value including VAT (AED)"] }
    ]
  };

  function canonicalContractType(name) {
    const clean = String(name || "").trim().toLowerCase();
    if (!clean) return "";
    if (clean === "employment agreement" || clean === "employer agreement") return "Employer agreement";
    if (clean === "asphalt contract") return "Asphalt contract";
    if (clean === "construction contract") return "Construction contract";
    if (clean === "consultancy agreement") return "Consultancy agreement";
    if (clean === "site usage agreement") return "Site usage agreement";
    return String(name || "").trim();
  }

  function getVariablesForType(typeName) {
    const key = canonicalContractType(typeName);
    return TEMPLATE_VARIABLES[key] || TEMPLATE_VARIABLES.General;
  }

  function nameFromEmail(email) {
    const local = String(email || "").split("@")[0].trim();
    if (!local) return "";
    return local.split(/[._-]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }

  const DEFAULT_STATE = {
    users: [
      { id: "USR-001", emiratesId: "784-1990-1000001-1", name: "Khalid Al Zaabi", email: "khalid.zaabi@fnrc.gov.ae", role: "Legal Officer", status: "Active", lastActive: "Today, 09:40" },
      { id: "USR-002", emiratesId: "784-1990-2000002-2", name: "Fatima Al Dhaheri", email: "fatima.dhaheri@fnrc.gov.ae", role: "Head of Legal", status: "Active", lastActive: "Today, 10:15" },
      { id: "USR-003", emiratesId: "784-1990-3000003-3", name: "Mohammed Al Sharqi", email: "mohammed.sharqi@fnrc.gov.ae", role: "GM / DG", status: "Active", lastActive: "Yesterday, 16:30" },
      { id: "USR-004", emiratesId: "784-1990-4000004-4", name: "Amina Al Ketbi", email: "amina.ketbi@fnrc.gov.ae", role: "HR", status: "Active", lastActive: "Today, 08:55" },
      { id: "USR-005", emiratesId: "784-1990-5000005-5", name: "Salem Al Naqbi", email: "salem.naqbi@fnrc.gov.ae", role: "Admin", status: "Active", lastActive: "Just now" }
    ],
    roles: [
      {
        id: "ROLE-LO",
        name: "Legal Officer",
        createdDate: "01 Dec 2026",
        status: "Active",
        description: "Validates incoming requests, prepares contract drafts from templates, and sends for review.",
        usersCount: 1,
        modulePermissions: buildModuleMatrix({
          dashboard: { view: true },
          requests: { view: true, edit: true, save: true, submit: true },
          contracts: { view: true, edit: true, save: true, submit: true },
          repository: { view: true },
          reports: { view: true }
        }),
        permissions: {
          dashboard: true, requestsCreate: true, requestsView: true, contractsPrepare: true,
          contractsDraft: true, approvalsInternal: false, approvalsExecutive: false,
          signing: false, repository: true, reports: true, adminPortal: false
        }
      },
      {
        id: "ROLE-HL",
        name: "Head of Legal",
        createdDate: "01 Dec 2026",
        status: "Active",
        description: "Performs internal legal vetting and approves drafts for counterparty review or returns for revision.",
        usersCount: 1,
        modulePermissions: buildModuleMatrix({
          dashboard: { view: true },
          contracts: { view: true, edit: true, save: true, submit: true },
          repository: { view: true },
          reports: { view: true }
        }),
        permissions: {
          dashboard: true, requestsCreate: false, requestsView: false, contractsPrepare: false,
          contractsDraft: false, approvalsInternal: true, approvalsExecutive: false,
          signing: false, repository: true, reports: true, adminPortal: false
        }
      },
      {
        id: "ROLE-DG",
        name: "GM / DG",
        createdDate: "01 Dec 2026",
        status: "Active",
        description: "Provides final executive authorisation and signs FNRC agreements via UAE PASS.",
        usersCount: 1,
        modulePermissions: buildModuleMatrix({
          dashboard: { view: true },
          contracts: { view: true, submit: true },
          repository: { view: true },
          reports: { view: true }
        }),
        permissions: {
          dashboard: true, requestsCreate: false, requestsView: false, contractsPrepare: false,
          contractsDraft: false, approvalsInternal: false, approvalsExecutive: true,
          signing: true, repository: true, reports: true, adminPortal: false
        }
      },
      {
        id: "ROLE-HR",
        name: "HR",
        createdDate: "01 Dec 2026",
        status: "Active",
        description: "Submits employment contract requests, responds to corrections, and views HR contracts.",
        usersCount: 1,
        modulePermissions: buildModuleMatrix({
          dashboard: { view: true },
          employees: { view: true, save: true },
          requests: { view: true, edit: true, save: true, submit: true },
          contracts: { view: true, edit: false, save: false, submit: false },
          repository: { view: true }
        }),
        permissions: {
          dashboard: true, requestsCreate: true, requestsView: true, contractsPrepare: false,
          contractsDraft: false, approvalsInternal: false, approvalsExecutive: false,
          signing: false, repository: false, reports: false, adminPortal: false
        }
      },
      {
        id: "ROLE-AD",
        name: "Admin",
        createdDate: "01 Dec 2026",
        status: "Active",
        description: "Full platform governance across users, roles, employees, masters, templates, workflows, and settings.",
        usersCount: 1,
        modulePermissions: buildModuleMatrix({
          dashboard: { view: true },
          users: { view: true, edit: true, save: true, submit: true },
          externalUsers: { view: true, edit: true, save: true, submit: true },
          roles: { view: true, edit: true, save: true, submit: true },
          employees: { view: true, save: true },
          masters: { view: true, edit: true, save: true, submit: true },
          workflows: { view: true, edit: true, save: true },
          notifications: { view: true, edit: true, save: true },
          settings: { view: true, edit: true, save: true },
          integrations: { view: true, edit: true, save: true },
          repository: { view: true },
          reports: { view: true }
        }),
        permissions: {
          dashboard: true, requestsCreate: false, requestsView: false, contractsPrepare: false,
          contractsDraft: false, approvalsInternal: false, approvalsExecutive: false,
          signing: false, repository: true, reports: true, adminPortal: true
        }
      },
      {
        id: "ROLE-ES",
        name: "External Signatory",
        createdDate: "01 Dec 2026",
        status: "Active",
        description: "Reviews shared contract drafts and completes counterparty digital signing via UAE PASS.",
        usersCount: 0,
        modulePermissions: buildModuleMatrix({
          contracts: { view: true, submit: true }
        }),
        permissions: {
          dashboard: false, requestsCreate: false, requestsView: false, contractsPrepare: false,
          contractsDraft: false, approvalsInternal: false, approvalsExecutive: false,
          signing: true, repository: false, reports: false, adminPortal: false
        }
      }
    ],
    employees: [
      { id: "EMP-10024", name: "Aisha Mohammed", nationality: "UAE", emiratesId: "784-1992-4418201-1", email: "aisha.m@fnrc.gov.ae", mobile: "+971 50 482 1900", department: "Operations", section: "Field Operations", jobTitle: "Operations Officer", createdDate: "01/12/2026", status: "Active" },
      { id: "EMP-10031", name: "Omar Hassan", nationality: "Egypt", emiratesId: "784-1989-7731904-2", email: "omar.h@fnrc.gov.ae", mobile: "+971 55 319 4420", department: "Finance", section: "Accounts", jobTitle: "Senior Accountant", createdDate: "01/12/2026", status: "Active" },
      { id: "EMP-10042", name: "Sara Khalid", nationality: "UAE", emiratesId: "784-1994-6120498-3", email: "sara.k@fnrc.gov.ae", mobile: "+971 52 801 7741", department: "Human Resources", section: "Employee Services", jobTitle: "HR Specialist", createdDate: "01/12/2026", status: "Active" },
      { id: "EMP-10058", name: "Tariq Al Mansoori", nationality: "UAE", emiratesId: "784-1987-9045123-4", email: "tariq.m@fnrc.gov.ae", mobile: "+971 50 912 6630", department: "Projects", section: "Project Delivery", jobTitle: "Project Coordinator", createdDate: "01/12/2026", status: "Active" }
    ],
    masters: {
      departments: [
        { id: "DEP-01", name: "Human Resources", code: "HR", meta: "Employee Services, Talent Acquisition, Payroll & Benefits", status: "Active" },
        { id: "DEP-02", name: "Finance", code: "FIN", meta: "Accounts, Budgeting, Audit & Treasury", status: "Active" },
        { id: "DEP-03", name: "Operations", code: "OPS", meta: "Field Operations, Quarry Logistics, Fleet & Maintenance", status: "Active" },
        { id: "DEP-04", name: "Procurement", code: "PRC", meta: "Tenders, Vendor Management, Purchasing", status: "Active" },
        { id: "DEP-05", name: "Projects", code: "PRJ", meta: "Civil Infrastructure, Site Engineering", status: "Active" },
        { id: "DEP-06", name: "Legal", code: "LEG", meta: "Contracts & Drafting, Regulatory Compliance", status: "Active" },
        { id: "DEP-07", name: "Mining", code: "MIN", meta: "Permits & Licensing, Environmental Compliance", status: "Active" }
      ],
      contractTypes: [
        { id: "CT-01", name: "Employer agreement", status: "Active" },
        { id: "CT-02", name: "Asphalt contract", status: "Active" },
        { id: "CT-03", name: "Construction contract", status: "Active" },
        { id: "CT-04", name: "Consultancy agreement", status: "Active" },
        { id: "CT-05", name: "Site usage agreement", status: "Active" }
      ],
      emirates: [
        { id: "EM-01", name: "Fujairah", code: "FUJ", meta: "Primary jurisdiction", status: "Active" },
        { id: "EM-02", name: "Abu Dhabi", code: "AUH", meta: "Federal / Partner jurisdiction", status: "Active" },
        { id: "EM-03", name: "Dubai", code: "DXB", meta: "Commercial partner jurisdiction", status: "Active" },
        { id: "EM-04", name: "Sharjah", code: "SHJ", meta: "Regional jurisdiction", status: "Active" },
        { id: "EM-05", name: "Ras Al Khaimah", code: "RAK", meta: "Northern Emirates jurisdiction", status: "Active" }
      ],
      durations: [
        { id: "DUR-01", name: "1 year", code: "1Y", meta: "Standard initial term", status: "Active" },
        { id: "DUR-02", name: "2 years", code: "2Y", meta: "Default employment term", status: "Active" },
        { id: "DUR-03", name: "3 years", code: "3Y", meta: "Extended service term", status: "Active" },
        { id: "DUR-04", name: "10 years", code: "10Y", meta: "Quarry & site usage license", status: "Active" }
      ]
    },
    templates: [
      {
        id: "TPL-001",
        builtInTemplateId: "employment-standard",
        name: "Employer agreement - Standard",
        contractType: "Employer agreement",
        status: "Active",
        description: "Standard FNRC employment contract mapped from HR request details.",
        content: "<h2>{{Contract Title}}</h2><p>This Employment Agreement is entered into on {{Current Date}} between <strong>Fujairah Natural Resources Corporation (FNRC)</strong> and <strong>{{Employee name as per passport}}</strong> (Nationality: {{Nationality}}, Emirates ID: {{Emirates ID}}, Passport No.: {{Passport number}}).</p><h3>Appointment &amp; Contact</h3><table><tbody><tr><td>Job Title</td><td>{{Job title}}</td></tr><tr><td>Department / Section</td><td>{{Department}} · {{Section}}</td></tr><tr><td>Contract Duration</td><td>{{Contract duration}}</td></tr><tr><td>Working Schedule</td><td>{{Working day from}} to {{Working day to}}</td></tr><tr><td>Mobile / Email</td><td>{{Mobile number}} · {{Email address}}</td></tr></tbody></table><h3>Compensation</h3><p>Total Monthly Salary: <strong>{{Total monthly salary (AED)}}</strong> (Basic Salary: {{Basic salary (AED)}}, Total Allowances: {{Total allowances (AED)}}).</p>",
        placeholders: "{{Contract Title}}, {{Employee name as per passport}}, {{Passport number}}, {{Job title}}, {{Department}}, {{Total monthly salary (AED)}}",
        createdAt: "16 Dec 2026",
        updatedAt: "16 Dec 2026"
      },
      {
        id: "TPL-002",
        builtInTemplateId: "asphalt-standard",
        name: "Asphalt contract - Standard",
        contractType: "Asphalt contract",
        status: "Active",
        description: "Standard road & asphalt works contract with area quantities and 6-installment payment schedule.",
        content: "<h2>{{Contract Title}}</h2><p>This Asphalt Works Contract is executed on {{Current Date}} with <strong>{{Company legal name}}</strong> (Commercial License: {{Commercial license number}}, Emirate: {{License emirate}}, Representative: {{Representative name}}).</p><h3>Road &amp; Project Scope</h3><p>Work Type: {{Road work type}} · Destination: {{Road name or destination}} · Project Area: {{Project area}} · Length: {{Road length (km)}} km.</p><h3>Financial Terms</h3><p>Total Contract Value (incl. VAT): <strong>{{Total value including VAT (AED)}}</strong> · Duration: {{Proposed duration}} {{Duration unit}}.</p>",
        placeholders: "{{Contract Title}}, {{Company legal name}}, {{Commercial license number}}, {{Road work type}}, {{Road length (km)}}, {{Total value including VAT (AED)}}",
        createdAt: "16 Dec 2026",
        updatedAt: "16 Dec 2026"
      },
      {
        id: "TPL-003",
        builtInTemplateId: "construction-standard",
        name: "Construction contract - Standard",
        contractType: "Construction contract",
        status: "Active",
        description: "Standard civil construction contract including building scope, bank guarantee, and installments.",
        content: "<h2>{{Contract Title}}</h2><p>This Construction Contract is executed on {{Current Date}} with <strong>{{Company legal name}}</strong> (License No.: {{Commercial license number}}, Representative: {{Representative name}}).</p><h3>Building &amp; Site</h3><p>Project Location: {{Project location}} · Service Center: {{Service center name}} · Site Area: {{Site area (m²)}} m² · Total Building Area: {{Total building area (m²)}} m².</p><h3>Contract Value &amp; Guarantee</h3><p>Total Contract Value (incl. VAT): <strong>{{Total value including VAT (AED)}}</strong> · Bank Guarantee: {{Bank guarantee (AED)}} · Duration: {{Proposed duration}} {{Duration unit}}.</p>",
        placeholders: "{{Contract Title}}, {{Company legal name}}, {{Project location}}, {{Site area (m²)}}, {{Total value including VAT (AED)}}, {{Bank guarantee (AED)}}",
        createdAt: "16 Dec 2026",
        updatedAt: "16 Dec 2026"
      },
      {
        id: "TPL-004",
        builtInTemplateId: "consultancy-standard",
        name: "Consultancy agreement - Standard",
        contractType: "Consultancy agreement",
        status: "Active",
        description: "Advisory and engineering consultancy contract with project location and milestone payments.",
        content: "<h2>{{Contract Title}}</h2><p>This Consultancy Agreement is made on {{Current Date}} with <strong>{{Company legal name}}</strong> (License No.: {{Commercial license number}}, Registered Address: {{Registered address}}, Representative: {{Representative name}}).</p><h3>Project Scope</h3><p>Project Location: {{Project location}} · Service Center: {{Service center}} · Description: {{Project description}}.</p><h3>Fees &amp; Schedule</h3><p>Total Consultancy Fee (incl. VAT): <strong>{{Total value including VAT (AED)}}</strong> · Duration: {{Proposed duration}} {{Duration unit}}.</p>",
        placeholders: "{{Contract Title}}, {{Company legal name}}, {{Project location}}, {{Project description}}, {{Total value including VAT (AED)}}",
        createdAt: "16 Dec 2026",
        updatedAt: "16 Dec 2026"
      },
      {
        id: "TPL-005",
        builtInTemplateId: "site-standard",
        name: "Site usage agreement - Standard",
        contractType: "Site usage agreement",
        status: "Active",
        description: "Quarry & site usage agreement with 10-year permit term and per-ton fee clause.",
        content: "<h2>{{Contract Title}}</h2><p>This Site Usage Agreement is entered into on {{Current Date}} with <strong>{{Crusher or company name}}</strong> ({{Company emirate}}, {{Company address or locality}}, Representative: {{Representative name}}).</p><h3>Exploitation Site &amp; Permit</h3><p>Site Name: {{Exploitation site name}} · Area: {{Site area (m²)}} m² · Mining Permit No.: {{Mining permit number}} · Term: {{Permit issue and start date}} to {{End date after 10 years}}.</p><h3>Material &amp; Fees</h3><p>Material Subject to Per-Ton Fee: {{Material subject to per-ton fee}} {{Other material}}.</p>",
        placeholders: "{{Contract Title}}, {{Crusher or company name}}, {{Exploitation site name}}, {{Mining permit number}}, {{Permit issue and start date}}, {{End date after 10 years}}",
        createdAt: "16 Dec 2026",
        updatedAt: "16 Dec 2026"
      }
    ],
    workflows: [
      { id: "WF-1", order: 1, stage: "Specific Contract Request", actor: "HR / Internal / Vendor", rule: "Mandatory validation & supporting docs before Legal drafting", slaDays: 1, returnGate: true, required: true },
      { id: "WF-2", order: 2, stage: "Initiate & Maintain Draft", actor: "Legal Officer", rule: "Template merge, placeholder mapping, Version 1 snapshot on submit", slaDays: 2, returnGate: false, required: true },
      { id: "WF-3", order: 3, stage: "Internal Legal Review & Vetting", actor: "Head of Legal", rule: "Approve to Counterparty Review OR Request Correction (increments Version)", slaDays: 2, returnGate: true, required: true },
      { id: "WF-4", order: 4, stage: "External Review & Negotiation", actor: "Counterparty", rule: "Accept terms to DG Authorisation OR propose edits back to Legal Draft", slaDays: 5, returnGate: true, required: true },
      { id: "WF-5", order: 5, stage: "Executive Authorisation & Sign", actor: "GM / Director General", rule: "UAE PASS executive digital signature OR return for amendment", slaDays: 2, returnGate: true, required: true },
      { id: "WF-6", order: 6, stage: "Counterparty Sign → E-Seal & Archive", actor: "Counterparty + IT System", rule: "UAE PASS Counterparty Sign → Final E-Seal → QR + Local & Cloud Sync", slaDays: 3, returnGate: false, required: true }
    ],
    workflowDefs: [
      {
        id: "WF-REQ",
        name: "Contract Request",
        status: "Active",
        terminalLabel: "Ready for Contract Preparation",
        stages: [
          { id: "WFR-1", order: 1, name: "Create & Submit Request", roles: ["HR", "Legal Officer"], forwardLabel: "Submitted", returnTo: null, slaDays: 1, enabled: true },
          { id: "WFR-2", order: 2, name: "Request Validation & Approval", roles: ["Legal Officer"], forwardLabel: "Accepted", returnTo: 1, returnLabel: "Correction Required", slaDays: 2, enabled: true }
        ]
      },
      {
        id: "WF-PREP",
        name: "Contract Preparation",
        status: "Active",
        terminalLabel: "Saved to Contract Repository",
        stages: [
          { id: "WFP-1", order: 1, name: "Contract Drafting", roles: ["Legal Officer"], forwardLabel: "", returnTo: null, slaDays: 2, enabled: true },
          { id: "WFP-2", order: 2, name: "Head of Legal Approval", roles: ["Head of Legal"], forwardLabel: "Approved", returnTo: 1, returnLabel: "Correction Required", slaDays: 2, enabled: true },
          { id: "WFP-3", order: 3, name: "Counterparty Review", roles: ["External Signatory"], forwardLabel: "Approved", returnTo: 1, returnLabel: "Correction Required", slaDays: 5, enabled: true },
          { id: "WFP-4", order: 4, name: "Director General Sign", roles: ["GM / DG"], forwardLabel: "Signed", returnTo: 1, returnLabel: "Correction Required", slaDays: 2, enabled: true },
          { id: "WFP-5", order: 5, name: "Counterparty Signing", roles: ["External Signatory"], forwardLabel: "Signed", returnTo: null, slaDays: 2, enabled: true },
          { id: "WFP-6", order: 6, name: "E-Seal", roles: ["Head of Legal"], forwardLabel: "", returnTo: null, slaDays: 1, enabled: true }
        ]
      }
    ],
    workflowOptions: {
      enforceVersionOnSubmitOnly: true,
      autoEscalateOverdueSla: true,
      requireAttachmentForEmployment: false,
      allowSupplierAutoIntake: true
    },
    externalUsers: [
      {
        id: "EXT-001",
        name: "Rashid Al Mansoori",
        emiratesId: "784-1985-4412093-7",
        email: "rashid.mansoori@emiratescivil.ae",
        status: "Active",
        source: "Sample",
        isSample: true,
        createdAt: "10 Dec 2026"
      },
      {
        id: "EXT-002",
        name: "Nadia Khoury",
        emiratesId: "784-1991-7823410-4",
        email: "nadia.k@albahar-consult.ae",
        status: "Active",
        source: "Sample",
        isSample: true,
        createdAt: "12 Dec 2026"
      },
      {
        id: "EXT-003",
        name: "Tariq Saeed Al Suwaidi",
        emiratesId: "784-1983-1904822-9",
        email: "tariq.suwaidi@fujairahroads.ae",
        status: "Inactive",
        source: "Sample",
        isSample: true,
        createdAt: "04 Dec 2026"
      }
    ],
    externalShares: [
      {
        id: "SHR-9001",
        externalUserId: "EXT-001",
        emiratesId: "784-1985-4412093-7",
        contractId: "CTR-2026-0142",
        requestId: "REQ-2026-0008",
        contractName: "Civil Construction Works - Al Hayl Service Center",
        contractType: "Construction Contract",
        contractStatus: "Under Review",
        sharedBy: "Fatima Al Dhaheri (Head of Legal)",
        sharedAt: "15 Dec 2026 · 11:20",
        externalUserName: "Rashid Al Mansoori",
        externalUserEmail: "rashid.mansoori@emiratescivil.ae",
        linkRef: "REF-CTR-2026-0142 · ••••48a2",
        linkCreatedAt: "15 Dec 2026 · 11:20",
        linkExpiryDate: "28 Dec 2026",
        linkStatus: "Active",
        contractExpiryDate: "14 Dec 2028",
        isSample: true
      },
      {
        id: "SHR-9002",
        externalUserId: "EXT-001",
        emiratesId: "784-1985-4412093-7",
        contractId: "CTR-2026-0118",
        requestId: "REQ-2026-0004",
        contractName: "Quarry Perimeter Paving Agreement",
        contractType: "Asphalt Contract",
        contractStatus: "Completed",
        sharedBy: "Mohammed Al Sharqi (GM / DG)",
        sharedAt: "02 Nov 2026 · 14:45",
        externalUserName: "Rashid Al Mansoori",
        externalUserEmail: "rashid.mansoori@emiratescivil.ae",
        linkRef: "REF-CTR-2026-0118 · ••••9d10",
        linkCreatedAt: "02 Nov 2026 · 14:45",
        linkExpiryDate: "16 Nov 2026",
        linkStatus: "Expired",
        contractExpiryDate: "01 Nov 2027",
        isSample: true
      },
      {
        id: "SHR-9003",
        externalUserId: "EXT-002",
        emiratesId: "784-1991-7823410-4",
        contractId: "CTR-2026-0147",
        requestId: "REQ-2026-0011",
        contractName: "Engineering Advisory Consultancy Agreement",
        contractType: "Consultancy Agreement",
        contractStatus: "Pending Signature",
        sharedBy: "Mohammed Al Sharqi (GM / DG)",
        sharedAt: "16 Dec 2026 · 09:30",
        externalUserName: "Nadia Khoury",
        externalUserEmail: "nadia.k@albahar-consult.ae",
        linkRef: "REF-CTR-2026-0147 · ••••7c31",
        linkCreatedAt: "16 Dec 2026 · 09:30",
        linkExpiryDate: "26 Dec 2026",
        linkStatus: "Active",
        contractExpiryDate: "30 Jun 2027",
        isSample: true
      },
      {
        id: "SHR-9004",
        externalUserId: "EXT-002",
        emiratesId: "784-1991-7823410-4",
        contractId: "CTR-2026-0131",
        requestId: "REQ-2026-0006",
        contractName: "Geotechnical Survey Addendum",
        contractType: "Consultancy Agreement",
        contractStatus: "Under Review",
        sharedBy: "Fatima Al Dhaheri (Head of Legal)",
        sharedAt: "25 Nov 2026 · 16:05",
        externalUserName: "Nadia Khoury",
        externalUserEmail: "nadia.k@albahar-consult.ae",
        linkRef: "REF-CTR-2026-0131 · ••••2f6b",
        linkCreatedAt: "25 Nov 2026 · 16:05",
        linkExpiryDate: "05 Dec 2026",
        linkStatus: "Expired",
        contractExpiryDate: "24 Nov 2027",
        isSample: true
      },
      {
        id: "SHR-9005",
        externalUserId: "EXT-003",
        emiratesId: "784-1983-1904822-9",
        contractId: "CTR-2026-0139",
        requestId: "REQ-2026-0019",
        contractName: "Road Rehabilitation & Asphalt Works",
        contractType: "Asphalt Contract",
        contractStatus: "Under Review",
        sharedBy: "Fatima Al Dhaheri (Head of Legal)",
        sharedAt: "06 Dec 2026 · 10:15",
        externalUserName: "Tariq Saeed Al Suwaidi",
        externalUserEmail: "tariq.suwaidi@fujairahroads.ae",
        linkRef: "REF-CTR-2026-0139 · ••••5b04",
        linkCreatedAt: "06 Dec 2026 · 10:15",
        linkExpiryDate: "20 Dec 2026",
        linkStatus: "Revoked",
        contractExpiryDate: "05 Dec 2027",
        isSample: true
      }
    ],
    notifications: [
      { id: "ALR-01", event: "Request Submitted to Legal", recipients: "Legal Officer", email: true, inApp: true, uaePass: false, timing: "Immediate", active: true },
      { id: "ALR-02", event: "Correction Requested by Legal / HOL", recipients: "HR / Request Owner", email: true, inApp: true, uaePass: false, timing: "Immediate", active: true },
      { id: "ALR-03", event: "Draft Submitted for Head of Legal Vetting", recipients: "Head of Legal", email: true, inApp: true, uaePass: false, timing: "Immediate", active: true },
      { id: "ALR-04", event: "Counterparty Review Link Issued", recipients: "External Signatory", email: true, inApp: false, uaePass: true, timing: "Immediate", active: true },
      { id: "ALR-05", event: "DG Executive Signature Pending", recipients: "GM / DG", email: true, inApp: true, uaePass: true, timing: "24h Escalation", active: true },
      { id: "ALR-06", event: "Contract Expiring Threshold (90 / 60 / 30 days)", recipients: "Legal Officer, HR, Admin", email: true, inApp: true, uaePass: false, timing: "Daily 08:00 GST", active: true }
    ],
    settings: {
      orgName: "Fujairah Natural Resources Corporation (FNRC)",
      defaultLanguage: "Bilingual (EN / AR)",
      timezone: "Asia/Dubai (UTC+04:00)",
      dateFormat: "DD MMM YYYY",
      retentionYears: 10,
      docExpiryReminderDays: 30,
      emailHeaderHtml: '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;"><img src="../../assets/images/fnrc-logo.png" alt="FNRC" style="height:36px;width:auto;"><div style="text-align:right;"><strong style="color:#1b3826;font-size:13px;">Fujairah Natural Resources Corporation</strong><br><span style="color:#2b6b45;font-size:11px;font-weight:600;">Contract Management Platform</span></div></div>',
      emailFooterHtml: '<div style="text-align:center;"><div style="margin-bottom:8px;"><span style="display:inline-block;padding:4px 10px;border:1px solid #d7e1d9;border-radius:6px;margin:0 4px;font-size:11px;font-weight:600;color:#1b3826;">Terms and Conditions</span><span style="display:inline-block;padding:4px 10px;border:1px solid #d7e1d9;border-radius:6px;margin:0 4px;font-size:11px;font-weight:600;color:#1b3826;">Privacy Policy</span></div><p style="margin:4px 0;font-size:11px;color:#5f6b63;">This is an automated system notification from the FNRC Contract Management Portal. Please do not reply directly to this email.</p><p style="margin:2px 0 0;font-size:11px;color:#7b867f;">&copy; 2026 Fujairah Natural Resources Corporation. All rights reserved.</p></div>',
      smsApiUrl: "https://sms.fnrc.gov.ae/api/v1/dispatch",
      smsSenderId: "FNRC-CLM",
      smsUsername: "fnrc_sms_gateway",
      smsPassword: "••••••••••••",
      smtpHost: "smtp.fnrc.gov.ae",
      smtpPort: "587",
      smtpUsername: "contracts-noreply@fnrc.gov.ae",
      smtpPassword: "••••••••••••",
      aiEndpoint: "https://fnrc-legal-ai.openai.azure.com/",
      aiApiKey: "••••••••••••••••••••••••••••••••••••••••••••••••",
      aiDeploymentName: "gpt-4o-legal",
      aiMaxTokens: 16384,
      aiFeaturesEnabled: true,
      aiPromptTemplate: "You are a legal contract review assistant for the Fujairah Natural Resources Corporation (FNRC). Analyze the submitted contract draft and supporting clauses for legal compliance, risk exposure, and alignment with FNRC master templates.\n\nSTRICT GROUNDING:\n• Rely ONLY on verified contract terms, statutory obligations, and FNRC approved clauses.\n• Highlight deviations in liability caps, payment milestones, governing law (UAE / Fujairah), and termination clauses.\n• Flag missing counterparty identity details or conflicting annexure dates before Legal Officer submission.",
      uaePassEnabled: true,
      uaePassUrl: "https://stg-id.uaepass.ae/idshub",
      uaePassEnv: "Staging / UAE PASS Sandbox",
      uaePassClientId: "fnrc-clm-prod-uaepass-01",
      uaePassClientSecret: "••••••••••••",
      eSealEnabled: true,
      localArchivalEnabled: true,
      localArchivalPath: "\\\\fnrc-nas01\\legal-archive\\contracts",
      cloudArchivalEnabled: true,
      cloudArchivalBucket: "uae-gov-cloud-fnrc-archive",
      qrVerificationEnabled: true,
      qrBaseUrl: "https://verify.fnrc.gov.ae/contract",
      qrCoverage: "Executed & E-Sealed Contracts Only",
      qrHashAlgorithm: "SHA-256 + UAE PASS Digital Digest",
      qrValidationPolicy: "Permanent (Matches Contract Lifecycle)",
      erpEmployeeApiUrl: "https://erp.fnrc.gov.ae/api/hr/v1/employees",
      erpLoginApiUrl: "https://erp.fnrc.gov.ae/api/auth/v1/token",
      erpLastSyncTime: "17/12/2026, 10:30:02 AM",
      erpSyncCount: 4,
      erpSyncStatus: "Completed"
    },
    supplierIntegration: {
      enabled: true,
      endpointUrl: "https://vendors.fnrc.gov.ae/api/v2/contract-intake",
      authMethod: "OAuth 2.0 Client Credentials + HMAC Signature",
      webhookSecret: "••••••••••••••••••••",
      syncFrequency: "Every 15 minutes (Webhook + Poll fallback)",
      autoCreateRequest: true,
      lastSync: "Today, 15:10 GST",
      mappings: [
        { sourceField: "vendor.tradeLicenseNo", targetField: "Commercial license number", transform: "Trim & Uppercase", status: "Active" },
        { sourceField: "vendor.legalEntityName", targetField: "Company legal name", transform: "Direct UTF-8", status: "Active" },
        { sourceField: "tender.totalAmountInclVat", targetField: "Total value including VAT (AED)", transform: "Decimal (2 dp)", status: "Active" },
        { sourceField: "tender.authorisedSignatory.emiratesId", targetField: "Representative Emirates ID", transform: "784-YYYY-NNNNNNN-C", status: "Active" },
        { sourceField: "tender.categoryCode", targetField: "Contract Type", transform: "Master Lookup Map", status: "Active" }
      ],
      logs: [
        { id: "SYNC-9042", timestamp: "27 Nov 2026 · 09:18", vendor: "Fujairah Roadworks & Civil Co.", record: "REQ-2026-0019", outcome: "Success", notes: "Created Asphalt Contract intake payload" },
        { id: "SYNC-9041", timestamp: "25 Nov 2026 · 14:05", vendor: "Emirates Civil Works LLC", record: "REQ-2026-0008", outcome: "Success", notes: "Synced BOQ and vendor license details" },
        { id: "SYNC-9040", timestamp: "21 Nov 2026 · 11:32", vendor: "Al Bahar Engineering Consultants", record: "REQ-2026-0011", outcome: "Warning", notes: "Optional milestone field defaulted to Legal review" }
      ]
    },
    auditLogs: [
      { timestamp: "28 Nov 2026 · 09:10", actor: "HR", module: "Contracts", action: "Employment contract generated and submitted by HR", record: "CTR-2026-0150" },
      { timestamp: "27 Nov 2026 · 15:00", actor: "GM / DG", module: "Signing", action: "FNRC authorised signatory completed signing; invitation issued to counterparty", record: "CTR-2026-0116" },
      { timestamp: "27 Nov 2026 · 10:42", actor: "Legal Officer", module: "Requests", action: "Opened request for validation", record: "REQ-2026-0021" },
      { timestamp: "27 Nov 2026 · 09:18", actor: "Supplier/Vendor Platform", module: "Integration", action: "Inbound contract request received via API webhook", record: "REQ-2026-0019" }
    ]
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function formatNow() {
    const now = new Date();
    const datePart = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(now);
    const timePart = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
    return datePart + " · " + timePart;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      const hasLegacyRoleNames = Array.isArray(parsed.users) && parsed.users.some(u => u.id === "USR-001" && u.name === "Legal Officer");
      const validUsers = !hasLegacyRoleNames && Array.isArray(parsed.users) && parsed.users.length &&
        parsed.users.every(u => u && typeof u.emiratesId === "string" && typeof u.name === "string" && typeof u.email === "string" && typeof u.role === "string");
      const employees = Array.isArray(parsed.employees) && parsed.employees.length
        ? parsed.employees.map(e => ({ ...e, createdDate: e.createdDate || "01/12/2026", status: e.status || (e.id === "EMP-10092" ? "Inactive" : "Active") }))
        : clone(DEFAULT_STATE.employees);
      const parsedMasters = { ...clone(DEFAULT_STATE.masters), ...(parsed.masters || {}) };
      if (Array.isArray(parsedMasters.contractTypes) && parsedMasters.contractTypes.some(c => c.id === "CT-01" && c.name === "Employment Agreement")) {
        parsedMasters.contractTypes = clone(DEFAULT_STATE.masters.contractTypes);
      }
      const hasLegacyTemplates = !Array.isArray(parsed.templates) || !parsed.templates.length ||
        parsed.templates.some(t => t.id === "TPL-001" && t.name === "Supply Agreement");
      const templates = hasLegacyTemplates ? clone(DEFAULT_STATE.templates) : parsed.templates.map(t => ({
        ...t,
        contractType: t.contractType || t.category || "Employer agreement",
        status: ["Active", "Inactive"].includes(t.status) ? t.status : "Active",
        createdAt: t.createdAt || t.updatedAt || "16 Dec 2026",
        updatedAt: t.updatedAt || t.createdAt || "16 Dec 2026"
      }));
      const defaultRoleMap = new Map(DEFAULT_STATE.roles.map(r => [r.id, r]));
      const roles = Array.isArray(parsed.roles) && parsed.roles.length
        ? parsed.roles.filter(r => r && r.id && r.name).map(r => {
          const def = defaultRoleMap.get(r.id);
          return def
            ? {
              ...def,
              ...r,
              createdDate: r.createdDate || def.createdDate || "01 Dec 2026",
              status: ["Active", "Inactive"].includes(r.status) ? r.status : "Active",
              modulePermissions: buildModuleMatrix({ ...(def.modulePermissions || {}), ...(r.modulePermissions || {}) })
            }
            : {
              ...r,
              createdDate: r.createdDate || "01 Dec 2026",
              status: ["Active", "Inactive"].includes(r.status) ? r.status : "Active",
              modulePermissions: buildModuleMatrix(r.modulePermissions || {})
            };
        })
        : clone(DEFAULT_STATE.roles);
      const validWorkflowDefs = Array.isArray(parsed.workflowDefs) &&
        parsed.workflowDefs.length === 2 &&
        parsed.workflowDefs.every(w => w && w.terminalLabel && Array.isArray(w.stages) && w.stages.every(s => Array.isArray(s.roles) && s.roles.length));
      const workflowDefs = validWorkflowDefs
        ? parsed.workflowDefs
        : clone(DEFAULT_STATE.workflowDefs);
      const externalUsers = Array.isArray(parsed.externalUsers) && parsed.externalUsers.length
        ? parsed.externalUsers.map(u => ({
          ...u,
          emiratesId: formatEmiratesId(u.emiratesId),
          status: ["Active", "Inactive"].includes(u.status) ? u.status : "Active"
        }))
        : clone(DEFAULT_STATE.externalUsers);
      const externalShares = Array.isArray(parsed.externalShares) && parsed.externalShares.length
        ? parsed.externalShares
        : clone(DEFAULT_STATE.externalShares);
      return {
        ...clone(DEFAULT_STATE),
        ...parsed,
        users: validUsers ? parsed.users : clone(DEFAULT_STATE.users),
        roles,
        employees,
        masters: parsedMasters,
        templates,
        workflowDefs,
        externalUsers,
        externalShares,
        workflowOptions: { ...clone(DEFAULT_STATE.workflowOptions), ...(parsed.workflowOptions || {}) },
        settings: { ...clone(DEFAULT_STATE.settings), ...(parsed.settings || {}) },
        supplierIntegration: { ...clone(DEFAULT_STATE.supplierIntegration), ...(parsed.supplierIntegration || {}) }
      };
    } catch {
      return clone(DEFAULT_STATE);
    }
  }

  function save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore storage errors */
    }
    return state;
  }

  function logAudit(actor, module, action, record) {
    const state = load();
    state.auditLogs.unshift({
      timestamp: formatNow(),
      actor: actor || "Admin",
      module: module || "Admin",
      action,
      record: record || "—"
    });
    if (state.auditLogs.length > 100) state.auditLogs.length = 100;
    return save(state);
  }

  function resetDefaults() {
    const fresh = clone(DEFAULT_STATE);
    return save(fresh);
  }

  function readPrototypeDb() {
    return new Promise(resolve => {
      try {
        const open = indexedDB.open("fnrc-hr-prototype", 2);
        open.onerror = () => resolve({ requests: [], contracts: [] });
        open.onsuccess = () => {
          const db = open.result;
          const out = { requests: [], contracts: [] };
          const stores = ["requests", "contracts"].filter(name => db.objectStoreNames.contains(name));
          if (!stores.length) { db.close(); resolve(out); return; }
          const tx = db.transaction(stores, "readonly");
          stores.forEach(name => {
            const req = tx.objectStore(name).getAll();
            req.onsuccess = () => { out[name] = req.result || []; };
          });
          tx.oncomplete = () => { db.close(); resolve(out); };
          tx.onerror = () => { db.close(); resolve(out); };
        };
      } catch {
        resolve({ requests: [], contracts: [] });
      }
    });
  }

  function findUserByEmiratesId(emiratesId) {
    const clean = normalizeEmiratesId(emiratesId);
    if (!clean) return null;
    return load().users.find(u => normalizeEmiratesId(u.emiratesId) === clean) || null;
  }

  function registerUnassignedLogin(emiratesId, email, name) {
    const s = load();
    const existing = s.users.find(u => normalizeEmiratesId(u.emiratesId) === normalizeEmiratesId(emiratesId));
    if (existing) return existing;
    let max = 0;
    for (const u of s.users) {
      const m = String(u.id || "").match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
    const id = "USR-" + String(max + 1).padStart(3, "0");
    const cleanEmail = String(email || "").trim() || ("user." + normalizeEmiratesId(emiratesId) + "@fnrc.gov.ae");
    const cleanName = String(name || "").trim() || nameFromEmail(cleanEmail) || ("UAE PASS User " + emiratesId);
    const entry = {
      id,
      emiratesId: String(emiratesId).trim(),
      name: cleanName,
      email: cleanEmail,
      role: "",
      status: "Inactive",
      lastActive: "Pending Role Assignment"
    };
    s.users.unshift(entry);
    save(s);
    logAudit("UAE PASS", "User Management", "Login attempt without assigned role recorded as Inactive (" + entry.emiratesId + ")", id);
    return entry;
  }

  const HR_SYNC_FEED = [
    { id: "EMP-10063", name: "Latifa Al Qubaisi", nationality: "UAE", emiratesId: "784-1991-5528190-5", email: "latifa.q@fnrc.gov.ae", mobile: "+971 50 741 2289", department: "Human Resources", section: "Recruitment", jobTitle: "HR Business Partner", status: "Active" },
    { id: "EMP-10071", name: "Reem Al Mheiri", nationality: "UAE", emiratesId: "784-1993-3194820-6", email: "reem.m@fnrc.gov.ae", mobile: "+971 55 612 9044", department: "Finance", section: "Budget", jobTitle: "Financial Analyst", status: "Active" },
    { id: "EMP-10085", name: "Mariam Al Shamsi", nationality: "UAE", emiratesId: "784-1995-8201442-7", email: "mariam.s@fnrc.gov.ae", mobile: "+971 52 309 4418", department: "Operations", section: "Operations Support", jobTitle: "Operations Coordinator", status: "Active" },
    { id: "EMP-10092", name: "Aamer Al Hosani", nationality: "UAE", emiratesId: "784-1988-6102938-8", email: "aamer.h@fnrc.gov.ae", mobile: "+971 50 884 1205", department: "Projects", section: "Planning", jobTitle: "Planning Engineer", status: "Inactive" }
  ];

  function formatSyncDate() {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, "0");
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const y = now.getFullYear();
    return d + "/" + m + "/" + y;
  }

  function syncEmployees(actor = "Admin") {
    const s = load();
    const today = formatSyncDate();
    const byId = new Map(s.employees.map(e => [e.id, e]));
    let added = 0;
    for (const incoming of HR_SYNC_FEED) {
      if (!byId.has(incoming.id)) {
        const record = { ...incoming, createdDate: today };
        s.employees.push(record);
        byId.set(incoming.id, record);
        added++;
      } else {
        byId.get(incoming.id).status = incoming.status;
      }
    }
    for (const emp of s.employees) {
      if (!emp.createdDate) emp.createdDate = today;
      if (!emp.status) emp.status = "Active";
    }
    const stamp = new Intl.DateTimeFormat("en-GB", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
    }).format(new Date()).toUpperCase();
    s.settings = {
      ...s.settings,
      erpLastSyncTime: stamp,
      erpSyncCount: s.employees.length,
      erpSyncStatus: "Completed"
    };
    save(s);
    logAudit(actor, "Employee Data Management", "Synced employee directory (" + s.employees.length + " employees)", "EMP-SYNC");
    return { total: s.employees.length, added, dateStr: today, syncTime: stamp };
  }

  function getActiveTemplatesForType(typeName) {
    const key = canonicalContractType(typeName);
    return load().templates.filter(t =>
      t.status === "Active" && canonicalContractType(t.contractType || t.category) === key
    );
  }

  function nextExternalId(list) {
    let max = 0;
    for (const item of list || []) {
      const m = String(item.id || "").match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return "EXT-" + String(max + 1).padStart(3, "0");
  }

  function findExternalUserByEmiratesId(emiratesId) {
    const clean = digitsOnly(emiratesId);
    if (!clean) return null;
    return load().externalUsers.find(u => digitsOnly(u.emiratesId) === clean) || null;
  }

  function upsertExternalUserFromShare({ emiratesId, name, email, contractId, sharedBy, silent = false }) {
    const clean = digitsOnly(emiratesId);
    if (!clean) return null;
    const s = load();
    const formattedEid = formatEmiratesId(emiratesId);
    let user = s.externalUsers.find(u => digitsOnly(u.emiratesId) === clean);
    let created = false;
    if (!user) {
      user = {
        id: nextExternalId(s.externalUsers),
        name: String(name || "").trim() || nameFromEmail(email) || "External Counterparty",
        emiratesId: formattedEid,
        email: String(email || "").trim(),
        status: "Active",
        source: "Contract Share",
        isSample: false,
        createdAt: formatNow().split(" · ")[0]
      };
      s.externalUsers.unshift(user);
      created = true;
    } else {
      if (!user.name && name) user.name = String(name).trim();
      if (!user.email && email) user.email = String(email).trim();
      user.isSample = false;
    }
    save(s);
    if (!silent) {
      const msg = created
        ? "Auto-created External User " + user.name + " (" + user.emiratesId + ") on share of " + (contractId || "contract")
        : "Linked shared contract " + (contractId || "") + " to existing External User " + user.name + " (Status: " + user.status + ")";
      logAudit(sharedBy || "Legal", "External Users", msg, user.id);
    }
    return user;
  }

  function syncExternalUsersFromContracts(contracts) {
    if (!Array.isArray(contracts) || !contracts.length) return;
    for (const c of contracts) {
      const entries = [c.share, c.signingShare].filter(s => s && digitsOnly(s.emiratesId));
      for (const sh of entries) {
        upsertExternalUserFromShare({
          emiratesId: sh.emiratesId,
          name: sh.name || c.party,
          email: sh.email || "",
          contractId: c.id,
          silent: true
        });
      }
    }
  }

  function isExternalUserActive(emiratesId) {
    const clean = digitsOnly(emiratesId);
    if (!clean) return false;
    const match = load().externalUsers.find(u => digitsOnly(u.emiratesId) === clean);
    if (!match) return true;
    return match.status === "Active";
  }

  function getModulePermissions(roleName, moduleKey) {
    const s = load();
    const role = (s.roles || []).find(r => r.name === roleName);
    const grants = role?.modulePermissions?.[moduleKey];
    if (!grants) return { view: true, edit: true, save: true, submit: true };
    return grants;
  }

  window.FNRCAdminStore = {
    DEFAULT_STATE,
    ROLE_PATHS,
    ROLE_MODULES,
    TEMPLATE_VARIABLES,
    canonicalContractType,
    getVariablesForType,
    getActiveTemplatesForType,
    digitsOnly,
    formatEmiratesId,
    maskShareLinkRef,
    normalizeEmiratesId,
    nameFromEmail,
    findUserByEmiratesId,
    findExternalUserByEmiratesId,
    upsertExternalUserFromShare,
    syncExternalUsersFromContracts,
    isExternalUserActive,
    getModulePermissions,
    registerUnassignedLogin,
    syncEmployees,
    load,
    save,
    logAudit,
    resetDefaults,
    formatNow,
    readPrototypeDb
  };
})();
