(() => {
  "use strict";

  const MS_PER_DAY = 86400000;
  const VALID_STATUSES = ["Upcoming", "Active", "Expiring Soon", "Expired"];

  function parseDay(value) {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value).trim());
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const parsed = new Date(value);
    return Number.isNaN(parsed.valueOf())
      ? null
      : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }

  function formatIsoDay(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function offsetDay(daysFromToday) {
    const now = new Date();
    return formatIsoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday));
  }

  function getThresholdDays() {
    try {
      const direct = window.FNRCAdminStore?.load ? window.FNRCAdminStore.load() : null;
      const raw = direct?.settings?.docExpiryReminderDays ?? (() => {
        const stored = localStorage.getItem("fnrc_admin_state_v1");
        return stored ? JSON.parse(stored)?.settings?.docExpiryReminderDays : null;
      })();
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 1) return Math.round(num);
    } catch (_) {}
    return 30;
  }

  function badgeTone(status) {
    if (status === "Upcoming") return "blue";
    if (status === "Expiring Soon") return "amber";
    if (status === "Expired") return "red";
    return "green";
  }

  function compute(contract, overrides) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startRaw = overrides?.startDate !== undefined ? overrides.startDate : contract?.startDate;
    const endRaw = overrides?.endDate !== undefined ? overrides.endDate : (contract?.endDate || contract?.expiryDate);
    const start = parseDay(startRaw);
    const end = parseDay(endRaw);
    const threshold = getThresholdDays();
    const daysLeft = end ? Math.round((end.getTime() - today.getTime()) / MS_PER_DAY) : null;

    let status = "Active";
    let subtext = "";

    if (end && daysLeft < 0) {
      status = "Expired";
    } else if (start && start.getTime() > today.getTime()) {
      status = "Upcoming";
    } else if (end && daysLeft >= 0 && daysLeft <= threshold) {
      status = "Expiring Soon";
      subtext = daysLeft === 0 ? "Expires today" : daysLeft === 1 ? "in 1 day" : "in " + daysLeft + " days";
    } else if (!start && !end && VALID_STATUSES.includes(contract?.status)) {
      status = contract.status;
    }

    return {
      status,
      tone: badgeTone(status),
      daysLeft,
      subtext,
      thresholdDays: threshold
    };
  }

  function renderExpiryCards(hostEl, dbContracts, role) {
    if (!hostEl) return [];
    const seen = new Set();
    const pool = [];
    for (const item of (dbContracts || [])) {
      if (!item || seen.has(item.id)) continue;
      if (item.status === "E-Sealed and Archived" || item.registeredExisting === true || VALID_STATUSES.includes(item.status)) {
        seen.add(item.id);
        pool.push(item);
      }
    }
    for (const s of (window.FNRCRepositorySamples || [])) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        pool.push(s);
      }
    }
    const expiring = pool
      .map(item => ({ item, info: compute(item) }))
      .filter(entry => entry.info.status === "Expiring Soon")
      .sort((a, b) => (a.info.daysLeft ?? 999) - (b.info.daysLeft ?? 999));

    hostEl.replaceChildren();
    if (!expiring.length) {
      const empty = document.createElement("p");
      empty.className = "dash-expiry-empty";
      empty.textContent = "No contracts expiring within the configured threshold.";
      hostEl.append(empty);
      return expiring;
    }

    const formatSlashDate = value => {
      const parsed = parseDay(value);
      if (!parsed) return String(value || "—");
      return String(parsed.getDate()).padStart(2, "0") + "/" + String(parsed.getMonth() + 1).padStart(2, "0") + "/" + parsed.getFullYear();
    };

    const prefix = role === "legal" ? "pages/" : "../";
    const fromRole = role === "hol" ? "head" : (role || "legal");
    for (const { item, info } of expiring.slice(0, 6)) {
      const row = document.createElement("a");
      row.className = "dash-expiry-row";
      row.href = prefix + "archive-document.html?contractId=" + encodeURIComponent(item.id) + "&from=" + encodeURIComponent(fromRole);

      const main = document.createElement("div");
      main.className = "dash-expiry-main";
      const titleEl = document.createElement("b");
      titleEl.className = "dash-expiry-title";
      titleEl.textContent = item.id + " — " + (item.title || item.type || "Contract");

      const subEl = document.createElement("div");
      subEl.className = "dash-expiry-sub";
      const dateSpan = document.createElement("span");
      dateSpan.textContent = "Expiry Date: " + formatSlashDate(item.endDate || item.expiryDate);
      const partySpan = document.createElement("span");
      partySpan.className = "dash-expiry-party";
      partySpan.textContent = "· Contracting Party: " + (item.party || item.share?.name || "Not specified");
      subEl.append(dateSpan, partySpan);
      main.append(titleEl, subEl);

      const pill = document.createElement("span");
      pill.className = "dash-expiry-pill" + ((info.daysLeft ?? 30) <= 7 ? " is-urgent" : "");
      pill.textContent = info.daysLeft === 0
        ? "Expires today"
        : info.daysLeft === 1
          ? "1 day left"
          : info.daysLeft + " days left";

      row.append(main, pill);
      hostEl.append(row);
    }
    return expiring;
  }

  window.FNRCRepoStatus = {
    STATUSES: VALID_STATUSES,
    getThresholdDays,
    badgeTone,
    compute,
    renderExpiryCards
  };

  const records = [
    {
      id: "CTR-2026-0142",
      title: "Employment Agreement",
      type: "Employment Agreement",
      party: "Employee A",
      department: "Human Resources",
      value: 288000,
      currency: "AED",
      requestId: "REQ-2026-0014",
      startDate: "2026-01-01",
      endDate: "2027-12-31",
      sealedAt: "2026-11-12T10:30:00+04:00",
      owner: "HR",
      registeredBy: "Legal Officer",
      remarks: "Standard 2-year full-time FNRC employment agreement executed following UAE PASS and Director General signature.",
      documents: [
        { name: "CTR-2026-0142_Employment_Agreement_Signed.pdf", size: 418240, type: "application/pdf", sample: true }
      ]
    },
    {
      id: "CTR-2026-0148",
      title: "Heavy Equipment Maintenance Agreement",
      type: "Consultancy Agreement",
      party: "Al Futtaim Engineering LLC",
      department: "Operations",
      value: 480000,
      currency: "AED",
      requestId: "REQ-2026-0012",
      startDate: offsetDay(-360),
      endDate: offsetDay(5),
      sealedAt: "2026-01-12T10:00:00+04:00",
      owner: "Legal",
      registeredBy: "Legal Officer",
      remarks: "Preventive maintenance and hydraulic fleet support service contract for Fujairah quarry equipment.",
      documents: [
        { name: "CTR-2026-0148_Maintenance_Agreement_Signed.pdf", size: 612480, type: "application/pdf", sample: true }
      ]
    },
    {
      id: "CTR-2026-0129",
      title: "Construction Contract — Quarry Access Road",
      type: "Construction Contract",
      party: "Emirates Civil Works",
      department: "Projects",
      value: 4850000,
      currency: "AED",
      requestId: "REQ-2026-0008",
      startDate: offsetDay(-351),
      endDate: offsetDay(14),
      sealedAt: "2026-10-08T14:20:00+04:00",
      owner: "Legal",
      registeredBy: "Legal Officer",
      remarks: "Quarry access road paving, drainage culverts, and heavy-haul reinforcement works at Fujairah site.",
      documents: [
        { name: "CTR-2026-0129_Quarry_Access_Road_Signed.pdf", size: 1843200, type: "application/pdf", sample: true }
      ]
    },
    {
      id: "CTR-2026-0121",
      title: "Quarry Site Usage License",
      type: "Site Usage Agreement",
      party: "Fujairah Aggregate & Crushers LLC",
      department: "Mining",
      value: 1950000,
      currency: "AED",
      requestId: "REQ-2026-0005",
      startDate: "2026-07-01",
      endDate: "2029-06-30",
      sealedAt: "2026-06-28T11:00:00+04:00",
      owner: "Legal",
      registeredBy: "Head of Legal",
      remarks: "Three-year quarry site usage and aggregate crushing concession license including environmental compliance annexures.",
      documents: [
        { name: "CTR-2026-0121_Site_Usage_License_Executed.pdf", size: 962560, type: "application/pdf", sample: true }
      ]
    },
    {
      id: "CTR-2026-0155",
      title: "Consultancy Agreement — Environmental Impact Study",
      type: "Consultancy Agreement",
      party: "Gulf GeoConsultants LLC",
      department: "Strategy",
      value: 640000,
      currency: "AED",
      requestId: "REQ-2026-0021",
      startDate: offsetDay(20),
      endDate: offsetDay(385),
      sealedAt: "2026-12-10T09:15:00+04:00",
      owner: "Legal",
      registeredBy: "Head of Legal",
      remarks: "Pre-commencement environmental baseline assessment scheduled to begin next month.",
      documents: [
        { name: "CTR-2026-0155_Environmental_Consultancy_Signed.pdf", size: 734200, type: "application/pdf", sample: true }
      ]
    },
    {
      id: "CTR-2025-0098",
      title: "Asphalt Contract — Coastal Haulage Phase I",
      type: "Asphalt Contract",
      party: "Al Sahel Roads Contracting",
      department: "Operations",
      value: 3120000,
      currency: "AED",
      requestId: "REQ-2025-0104",
      startDate: "2024-06-01",
      endDate: offsetDay(-25),
      sealedAt: "2024-05-24T13:10:00+04:00",
      owner: "Legal",
      registeredBy: "Legal Officer",
      remarks: "Phase I coastal haulage asphalt supply agreement; term completed and awaiting renewal evaluation.",
      documents: [
        { name: "CTR-2025-0098_Asphalt_Supply_Executed.pdf", size: 1290400, type: "application/pdf", sample: true }
      ]
    }
  ];

  const escape = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  const formatAmount = (val, cur) => val ? Number(val).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + (cur || "AED") : "Not specified";

  window.FNRCRepositorySamples = records.map(item => {
    const sealedAt = Date.parse(item.sealedAt);
    const body =
      "<h2>" + escape(item.title) + "</h2>" +
      "<p><strong>Sample archived contract for prototype review.</strong> This is an illustrative document, not an executed contract file.</p>" +
      "<table><tbody>" +
      "<tr><td>Contract ID</td><td>" + escape(item.id) + "</td></tr>" +
      "<tr><td>Contract Type</td><td>" + escape(item.type) + "</td></tr>" +
      "<tr><td>Contracting Party</td><td>" + escape(item.party) + "</td></tr>" +
      "<tr><td>Department</td><td>" + escape(item.department) + "</td></tr>" +
      "<tr><td>Contract Value</td><td>" + escape(formatAmount(item.value, item.currency)) + "</td></tr>" +
      "<tr><td>Request ID</td><td>" + escape(item.requestId) + "</td></tr>" +
      "<tr><td>Contract Start Date</td><td>" + escape(item.startDate) + "</td></tr>" +
      "<tr><td>Contract End Date</td><td>" + escape(item.endDate) + "</td></tr>" +
      "<tr><td>Remarks</td><td>" + escape(item.remarks) + "</td></tr>" +
      "</tbody></table>";
    return {
      ...item,
      sample: true,
      status: "E-Sealed and Archived",
      seal: { time: sealedAt, documentRef: item.id + "-sample" },
      qrIssuedAt: sealedAt - 172800000,
      dgSignature: { time: sealedAt - 86400000 },
      counterpartySignature: { time: sealedAt - 3600000 },
      finalDocument: { body, title: item.title, created: sealedAt },
      updated: sealedAt
    };
  });
})();
