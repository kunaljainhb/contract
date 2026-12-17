(() => {
  "use strict";

  const periodSelect = document.getElementById("hr-dash-period");
  const activitySelect = document.getElementById("hr-activity-filter");
  const activityBody = document.getElementById("hr-activity-body");
  const donutSvg = document.getElementById("hr-donut-svg");
  const donutTotalEl = document.getElementById("hr-donut-total");
  const donutLabelEl = document.getElementById("hr-donut-label");
  const legendHost = document.getElementById("hr-donut-legend");
  const attentionEl = document.getElementById("hr-attention-count");

  if (!donutSvg || !activityBody) return;

  const SERIES = {
    all: {
      kpis: { total: 48, returned: 4, awaiting: 9, progress: 13, signatures: 5, completed: 12 },
      attention: "4 requests need your attention",
      distribution: [
        { key: "completed", label: "Completed", count: 12, color: "#43b97b" },
        { key: "drafts", label: "Draft Requests", count: 8, color: "#74cc92" },
        { key: "approval", label: "Approval & Review", count: 6, color: "#ee87b6" },
        { key: "prep", label: "Contract Preparation", count: 9, color: "#ae8ef0" },
        { key: "returned", label: "Returned for Correction", count: 4, color: "#4b96f3" },
        { key: "awaiting", label: "Awaiting Legal Review", count: 9, color: "#f0ca59" }
      ]
    },
    "30d": {
      kpis: { total: 18, returned: 2, awaiting: 4, progress: 6, signatures: 3, completed: 5 },
      attention: "2 requests need your attention",
      distribution: [
        { key: "completed", label: "Completed", count: 5, color: "#43b97b" },
        { key: "drafts", label: "Draft Requests", count: 3, color: "#74cc92" },
        { key: "approval", label: "Approval & Review", count: 2, color: "#ee87b6" },
        { key: "prep", label: "Contract Preparation", count: 4, color: "#ae8ef0" },
        { key: "returned", label: "Returned for Correction", count: 2, color: "#4b96f3" },
        { key: "awaiting", label: "Awaiting Legal Review", count: 4, color: "#f0ca59" }
      ]
    },
    month: {
      kpis: { total: 11, returned: 1, awaiting: 3, progress: 4, signatures: 2, completed: 3 },
      attention: "1 request needs your attention",
      distribution: [
        { key: "completed", label: "Completed", count: 3, color: "#43b97b" },
        { key: "drafts", label: "Draft Requests", count: 2, color: "#74cc92" },
        { key: "approval", label: "Approval & Review", count: 1, color: "#ee87b6" },
        { key: "prep", label: "Contract Preparation", count: 2, color: "#ae8ef0" },
        { key: "returned", label: "Returned for Correction", count: 1, color: "#4b96f3" },
        { key: "awaiting", label: "Awaiting Legal Review", count: 3, color: "#f0ca59" }
      ]
    }
  };

  const SAMPLE_ACTIVITY = [
    { ref: "REQ-2026-0020", employee: "Mariam Al Kaabi", status: "Returned for Correction", category: "returned", updated: "16 Dec 2026", timestamp: Date.parse("2026-12-16"), href: "request-detail.html", tone: "red" },
    { ref: "CTR-2026-0150", employee: "Aisha Mohammed", status: "Pending DG Signature", category: "signature", updated: "15 Dec 2026", timestamp: Date.parse("2026-12-15"), href: "contracts.html", tone: "amber" },
    { ref: "REQ-2026-0021", employee: "Omar Hassan", status: "Under Legal Review", category: "review", updated: "14 Dec 2026", timestamp: Date.parse("2026-12-14"), href: "my-requests.html", tone: "blue" },
    { ref: "CTR-2026-0142", employee: "Sara Khalid", status: "Completed", category: "completed", updated: "12 Dec 2026", timestamp: Date.parse("2026-12-12"), href: "../archive-document.html?contractId=CTR-2026-0142&from=hr", tone: "green" }
  ];

  let liveActivity = [];
  let activeDelta = { total: 0, returned: 0, awaiting: 0, progress: 0, signatures: 0, completed: 0 };

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("fnrc-hr-prototype", 2);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("requests")) request.result.createObjectStore("requests", { keyPath: "id" });
        if (!request.result.objectStoreNames.contains("contracts")) request.result.createObjectStore("contracts", { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function readAll(db, store) {
    return new Promise((resolve, reject) => {
      if (!db.objectStoreNames.contains(store)) { resolve([]); return; }
      const op = db.transaction(store).objectStore(store).getAll();
      op.onsuccess = () => resolve(op.result || []);
      op.onerror = () => reject(op.error);
    });
  }

  function formatDate(ts) {
    if (!ts) return "—";
    const d = new Date(ts);
    return Number.isNaN(d.valueOf()) ? "—" : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(d);
  }

  function badgeEl(status, tone) {
    const span = document.createElement("span");
    span.className = "badge " + (tone || "blue");
    const dot = document.createElement("span");
    dot.className = "badge-dot";
    span.append(dot, document.createTextNode(status));
    return span;
  }

  function renderDonut(segments) {
    const total = segments.reduce((sum, s) => sum + s.count, 0) || 1;
    const radius = 84;
    const circumference = 2 * Math.PI * radius;
    const gap = 3;
    let offset = 0;

    donutSvg.replaceChildren();
    legendHost.replaceChildren();

    const resetCenter = () => {
      donutTotalEl.textContent = String(total);
      donutLabelEl.textContent = "Total Items";
    };
    resetCenter();

    const slices = [];
    const legendItems = [];

    segments.forEach((seg, idx) => {
      const ratio = seg.count / total;
      const dashLen = Math.max(0, ratio * circumference - gap);
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", "118");
      circle.setAttribute("cy", "118");
      circle.setAttribute("r", String(radius));
      circle.setAttribute("fill", "none");
      circle.setAttribute("stroke", seg.color);
      circle.setAttribute("stroke-width", "36");
      circle.setAttribute("stroke-dasharray", `${dashLen} ${circumference}`);
      circle.setAttribute("stroke-dashoffset", String(-offset));
      circle.setAttribute("class", "hr-dash-donut-slice");
      circle.setAttribute("aria-label", `${seg.label}: ${seg.count}`);
      offset += ratio * circumference;

      const highlight = () => {
        slices.forEach((s, i) => s.setAttribute("opacity", i === idx ? "1" : "0.38"));
        legendItems.forEach((l, i) => l.classList.toggle("is-active", i === idx));
        donutTotalEl.textContent = String(seg.count);
        donutLabelEl.textContent = `${seg.label} (${Math.round(ratio * 100)}%)`;
      };
      const clearHighlight = () => {
        slices.forEach(s => s.setAttribute("opacity", "1"));
        legendItems.forEach(l => l.classList.remove("is-active"));
        resetCenter();
      };

      circle.addEventListener("mouseenter", highlight);
      circle.addEventListener("mouseleave", clearHighlight);
      donutSvg.append(circle);
      slices.push(circle);

      const item = document.createElement("div");
      item.className = "hr-dash-legend-item";
      const dot = document.createElement("span");
      dot.className = "hr-dash-legend-dot";
      dot.style.background = seg.color;
      const label = document.createElement("span");
      label.textContent = seg.label;
      const count = document.createElement("span");
      count.className = "hr-dash-legend-count";
      count.textContent = String(seg.count);
      item.append(dot, label, count);
      item.addEventListener("mouseenter", highlight);
      item.addEventListener("mouseleave", clearHighlight);
      legendHost.append(item);
      legendItems.push(item);
    });
  }

  function renderDashboard() {
    const period = periodSelect?.value || "all";
    const preset = SERIES[period] || SERIES.all;

    const kpis = {
      total: preset.kpis.total + activeDelta.total,
      returned: preset.kpis.returned + activeDelta.returned,
      awaiting: preset.kpis.awaiting + activeDelta.awaiting,
      progress: preset.kpis.progress + activeDelta.progress,
      signatures: preset.kpis.signatures + activeDelta.signatures,
      completed: preset.kpis.completed + activeDelta.completed
    };

    document.getElementById("kpi-total-requests").textContent = String(kpis.total);
    document.getElementById("kpi-returned").textContent = String(kpis.returned);
    document.getElementById("kpi-awaiting").textContent = String(kpis.awaiting);
    document.getElementById("kpi-progress").textContent = String(kpis.progress);
    document.getElementById("kpi-signatures").textContent = String(kpis.signatures);
    document.getElementById("kpi-completed").textContent = String(kpis.completed);

    if (attentionEl) {
      const attn = kpis.returned;
      attentionEl.textContent = attn === 1 ? "1 request needs your attention" : attn + " requests need your attention";
    }

    const segments = preset.distribution.map(s => ({ ...s }));
    if (activeDelta.completed) segments[0].count += activeDelta.completed;
    if (activeDelta.returned) segments[4].count += activeDelta.returned;
    if (activeDelta.awaiting) segments[5].count += activeDelta.awaiting;
    renderDonut(segments);

    renderActivity();
  }

  function renderActivity() {
    const filter = activitySelect?.value || "all";
    const combined = [...liveActivity, ...SAMPLE_ACTIVITY];
    const seen = new Set();
    const deduped = combined.filter(row => {
      if (seen.has(row.ref)) return false;
      seen.add(row.ref);
      return true;
    }).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    const visible = deduped.filter(row => filter === "all" || row.category === filter).slice(0, 6);
    activityBody.replaceChildren();

    if (!visible.length) {
      const td = activityBody.insertRow().insertCell();
      td.colSpan = 4;
      td.className = "repository-empty";
      td.textContent = "No activity matches this filter.";
      return;
    }

    for (const item of visible) {
      const tr = activityBody.insertRow();
      const refCell = tr.insertCell();
      const link = document.createElement("a");
      link.className = "record-link";
      link.href = item.href;
      link.textContent = item.ref;
      refCell.append(link);
      tr.insertCell().textContent = item.employee;
      tr.insertCell().append(badgeEl(item.status, item.tone));
      tr.insertCell().textContent = item.updated;
    }
  }

  if (periodSelect) periodSelect.onchange = renderDashboard;
  if (activitySelect) activitySelect.onchange = renderActivity;

  renderDashboard();

  openDatabase().then(async db => {
    const [reqs, ctrs] = await Promise.all([readAll(db, "requests"), readAll(db, "contracts")]);
    db.close();
    const hrReqs = reqs.filter(r => (r.owner || (r.type === "Employment Agreement" ? "HR" : "Legal")) === "HR" && (!r.type || r.type === "Employment Agreement"));
    const hrReqIds = new Set(hrReqs.map(r => r.id));
    const hrCtrs = ctrs.filter(c => hrReqIds.has(c.requestId) || c.type === "Employment Agreement");

    const sampleIds = new Set(SAMPLE_ACTIVITY.map(s => s.ref));
    liveActivity = [];
    let extraTotal = 0, extraReturned = 0, extraAwaiting = 0, extraProgress = 0, extraSign = 0, extraDone = 0;

    for (const r of hrReqs) {
      if (sampleIds.has(r.id)) continue;
      extraTotal++;
      const status = r.status || (r.draft ? "Draft" : "Submitted");
      if (/Correction/i.test(status)) extraReturned++;
      else if (/Submitted|Resubmitted/i.test(status)) extraAwaiting++;
      const cat = /Correction/i.test(status) ? "returned" : "review";
      const tone = /Correction/i.test(status) ? "red" : status === "Accepted" ? "green" : "blue";
      liveActivity.push({
        ref: r.id,
        employee: r.party || r.values?.["Employee name as per passport"] || "Employee",
        status: status === "Submitted" ? "Under Legal Review" : status,
        category: cat,
        updated: formatDate(r.time),
        timestamp: r.time || 0,
        href: r.draft ? ("new-request.html?draft=" + encodeURIComponent(r.id)) : ("new-request.html?view=" + encodeURIComponent(r.id)),
        tone
      });
    }

    for (const c of hrCtrs) {
      if (sampleIds.has(c.id)) continue;
      const st = c.status || "Draft";
      if (st === "E-Sealed and Archived") extraDone++;
      else if (/Sign|Counterparty Approved/i.test(st)) extraSign++;
      else extraProgress++;
      const cat = st === "E-Sealed and Archived" ? "completed" : /Sign|Counterparty Approved/i.test(st) ? "signature" : "review";
      const tone = st === "E-Sealed and Archived" ? "green" : /Correction/i.test(st) ? "red" : "amber";
      liveActivity.push({
        ref: c.id,
        employee: c.party || "Employee",
        status: st === "E-Sealed and Archived" ? "Completed" : st,
        category: cat,
        updated: formatDate(c.updated || c.created),
        timestamp: c.updated || c.created || 0,
        href: st === "E-Sealed and Archived" ? ("../archive-document.html?contractId=" + encodeURIComponent(c.id) + "&from=hr") : ("contract-view.html?requestId=" + encodeURIComponent(c.requestId)),
        tone
      });
    }

    activeDelta = { total: extraTotal, returned: extraReturned, awaiting: extraAwaiting, progress: extraProgress, signatures: extraSign, completed: extraDone };
    renderDashboard();
  }).catch(() => {
    /* keep baseline dashboard state if IndexedDB unavailable */
  });
})();
