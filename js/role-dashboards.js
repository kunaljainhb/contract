(() => {
  "use strict";

  const role = document.body.dataset.dashboardRole;
  const periodSelect = document.getElementById("dash-period");
  const donutSvg = document.getElementById("dash-donut-svg");
  const donutTotalEl = document.getElementById("dash-donut-total");
  const donutLabelEl = document.getElementById("dash-donut-label");
  const legendHost = document.getElementById("dash-donut-legend");
  const workBody = document.getElementById("dash-work-body");
  const workList = document.getElementById("dash-work-list");

  if (!role || !donutSvg || (!workBody && !workList)) return;

  const PRESETS = {
    legal: {
      all: {
        kpis: [42, 8, 6, 4, 9, 15],
        extCount: 5,
        distribution: [
          { label: "Completed", count: 15, color: "#ee87b6" },
          { label: "Drafting", count: 6, color: "#65c182" },
          { label: "Legal Approval", count: 9, color: "#ea864c" },
          { label: "Counterparty Review", count: 5, color: "#f0ca59" },
          { label: "Signing", count: 7, color: "#ae8ef0" }
        ]
      },
      "30d": {
        kpis: [18, 4, 3, 2, 4, 6],
        extCount: 3,
        distribution: [
          { label: "Completed", count: 6, color: "#ee87b6" },
          { label: "Drafting", count: 3, color: "#65c182" },
          { label: "Legal Approval", count: 4, color: "#ea864c" },
          { label: "Counterparty Review", count: 3, color: "#f0ca59" },
          { label: "Signing", count: 2, color: "#ae8ef0" }
        ]
      },
      month: {
        kpis: [11, 3, 2, 1, 3, 4],
        extCount: 2,
        distribution: [
          { label: "Completed", count: 4, color: "#ee87b6" },
          { label: "Drafting", count: 2, color: "#65c182" },
          { label: "Legal Approval", count: 3, color: "#ea864c" },
          { label: "Counterparty Review", count: 2, color: "#f0ca59" },
          { label: "Signing", count: 2, color: "#ae8ef0" }
        ]
      },
      extList: [
        { id: "CTR-2026-0145", name: "Construction Agreement", age: "5 days", href: "pages/contracts.html" },
        { id: "CTR-2026-0147", name: "Consultancy Agreement", age: "3 days", href: "pages/contracts.html" },
        { id: "CTR-2026-0152", name: "Site Usage Agreement", age: "1 day", href: "pages/contracts.html" }
      ],
      work: [
        { cols: ["REQ-2026-0021", "Employment Request", "New Request"], action: "Review", href: "pages/requests.html" },
        { cols: ["CTR-2026-0146", "Construction Contract", "Draft In Progress"], action: "Continue Draft", href: "pages/contracts.html" },
        { cols: ["CTR-2026-0148", "Consultancy Contract", "Correction Required"], action: "Revise", href: "pages/contracts.html" },
        { cols: ["CTR-2026-0151", "Site Usage Agreement", "Returned by Counterparty"], action: "Review Remarks", href: "pages/contracts.html" }
      ]
    },
    hol: {
      all: {
        kpis: [42, 9, 18, 4, 6, 15],
        aging: [5, 3, 1],
        distribution: [
          { label: "Completed", count: 15, color: "#ee87b6" },
          { label: "Preparation", count: 6, color: "#65c182" },
          { label: "Legal Approval", count: 9, color: "#ea864c" },
          { label: "Counterparty Review", count: 6, color: "#f0ca59" },
          { label: "Signing", count: 6, color: "#ae8ef0" }
        ]
      },
      "30d": {
        kpis: [19, 4, 8, 2, 3, 6],
        aging: [2, 1, 1],
        distribution: [
          { label: "Completed", count: 6, color: "#ee87b6" },
          { label: "Preparation", count: 3, color: "#65c182" },
          { label: "Legal Approval", count: 4, color: "#ea864c" },
          { label: "Counterparty Review", count: 3, color: "#f0ca59" },
          { label: "Signing", count: 3, color: "#ae8ef0" }
        ]
      },
      month: {
        kpis: [12, 3, 5, 1, 2, 4],
        aging: [2, 1, 0],
        distribution: [
          { label: "Completed", count: 4, color: "#ee87b6" },
          { label: "Preparation", count: 2, color: "#65c182" },
          { label: "Legal Approval", count: 3, color: "#ea864c" },
          { label: "Counterparty Review", count: 1, color: "#f0ca59" },
          { label: "Signing", count: 2, color: "#ae8ef0" }
        ]
      },
      work: [
        { cols: ["CTR-2026-0146", "Construction", "Legal Officer A", "12 Dec"], action: "Review", href: "contracts.html" },
        { cols: ["CTR-2026-0149", "Consultancy", "Legal Officer B", "14 Dec"], action: "Review", href: "contracts.html" },
        { cols: ["CTR-2026-0150", "Employment", "Legal Officer A", "16 Dec"], action: "Review", href: "contracts.html" }
      ]
    },
    dg: {
      all: {
        kpis: [28, 6, 18, 4, 3, 15],
        distribution: [
          { label: "Signed by Me", count: 15, color: "#ae8ef0" },
          { label: "Awaiting My Signature", count: 6, color: "#43b97b" },
          { label: "Returned for Correction", count: 4, color: "#ea864c" },
          { label: "Awaiting Counterparty", count: 3, color: "#f0ca59" }
        ]
      },
      "30d": {
        kpis: [14, 3, 8, 2, 2, 6],
        distribution: [
          { label: "Signed by Me", count: 7, color: "#ae8ef0" },
          { label: "Awaiting My Signature", count: 3, color: "#43b97b" },
          { label: "Returned for Correction", count: 2, color: "#ea864c" },
          { label: "Awaiting Counterparty", count: 2, color: "#f0ca59" }
        ]
      },
      month: {
        kpis: [9, 2, 5, 1, 1, 4],
        distribution: [
          { label: "Signed by Me", count: 5, color: "#ae8ef0" },
          { label: "Awaiting My Signature", count: 2, color: "#43b97b" },
          { label: "Returned for Correction", count: 1, color: "#ea864c" },
          { label: "Awaiting Counterparty", count: 1, color: "#f0ca59" }
        ]
      },
      signedList: [
        { id: "CTR-2026-0159", name: "Construction Agreement", status: "Counterparty Signed", href: "contracts.html" },
        { id: "CTR-2026-0158", name: "Consultancy Agreement", status: "Awaiting Counterparty", href: "contracts.html" },
        { id: "CTR-2026-0154", name: "Site Usage Agreement", status: "Fully Executed", href: "repository.html" }
      ],
      work: [
        { cols: ["CTR-2026-0161", "Construction", "16 Dec", "Pending Signature"], action: "Review & Sign", href: "contracts.html" },
        { cols: ["CTR-2026-0162", "Consultancy", "15 Dec", "Pending Signature"], action: "Review & Sign", href: "contracts.html" },
        { cols: ["CTR-2026-0163", "Site Usage", "14 Dec", "Pending Signature"], action: "Review & Sign", href: "contracts.html" }
      ]
    }
  };

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("fnrc-hr-prototype", 2);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("requests")) req.result.createObjectStore("requests", { keyPath: "id" });
        if (!req.result.objectStoreNames.contains("contracts")) req.result.createObjectStore("contracts", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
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
      donutLabelEl.textContent = "Total Contracts";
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

  let liveRows = [];
  let liveExtRows = [];

  function render() {
    const cfg = PRESETS[role];
    const period = periodSelect?.value || "all";
    const preset = cfg[period] || cfg.all;

    preset.kpis.forEach((val, idx) => {
      const el = document.getElementById("dash-kpi-" + idx);
      if (el) el.textContent = String(val);
    });

    renderDonut(preset.distribution);

    if (role === "legal") {
      const extCountEl = document.getElementById("dash-ext-count");
      const extHost = document.getElementById("dash-ext-list");
      if (extCountEl) extCountEl.textContent = String(preset.extCount + liveExtRows.length);
      if (extHost) {
        const items = [...liveExtRows, ...cfg.extList].slice(0, 4);
        extHost.replaceChildren(...items.map(item => {
          const a = document.createElement("a");
          a.className = "dash-ext-row";
          a.href = item.href;
          const left = document.createElement("div");
          const b = document.createElement("b");
          b.textContent = item.id;
          const sm = document.createElement("small");
          sm.textContent = item.name;
          left.append(b, sm);
          const age = document.createElement("span");
          age.className = "dash-ext-age";
          age.textContent = item.age;
          a.append(left, age);
          return a;
        }));
      }
    }

    if (role === "hol" && preset.aging) {
      const totalWait = Math.max(1, preset.aging.reduce((a, b) => a + b, 0));
      preset.aging.forEach((count, i) => {
        const valEl = document.getElementById("dash-age-val-" + i);
        const barEl = document.getElementById("dash-age-bar-" + i);
        if (valEl) valEl.textContent = String(count);
        if (barEl) barEl.style.width = (count === 0 ? 0 : Math.max(10, Math.round((count / totalWait) * 100))) + "%";
      });
      const noteEl = document.getElementById("dash-aging-note");
      if (noteEl) {
        noteEl.textContent = preset.aging[2] > 0
          ? (preset.aging[2] === 1 ? "One contract has been pending longer than five days." : preset.aging[2] + " contracts have been pending longer than five days.")
          : "All pending contracts are within the 5-day review SLA.";
      }
    }

    if (role === "dg") {
      const signedHost = document.getElementById("dash-signed-list");
      if (signedHost) {
        signedHost.replaceChildren(...cfg.signedList.map(item => {
          const a = document.createElement("a");
          a.className = "dash-signed-card";
          a.href = item.href;
          const left = document.createElement("div");
          const b = document.createElement("b");
          b.textContent = item.id;
          const span = document.createElement("span");
          span.textContent = item.name;
          const sm = document.createElement("small");
          sm.textContent = item.status;
          left.append(b, span, sm);
          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          svg.setAttribute("viewBox", "0 0 24 24");
          svg.setAttribute("fill", "none");
          svg.setAttribute("stroke", "currentColor");
          svg.setAttribute("stroke-width", "1.8");
          svg.setAttribute("aria-hidden", "true");
          const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
          p.setAttribute("d", "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z");
          const p2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
          p2.setAttribute("d", "M14 2v4a2 2 0 0 0 2 2h4");
          svg.append(p, p2);
          a.append(left, svg);
          return a;
        }));
      }
    }

    const rows = [...liveRows, ...cfg.work].slice(0, 6);
    if (workList) {
      workList.replaceChildren();
      if (!rows.length) {
        const empty = document.createElement("p");
        empty.className = "dash-expiry-empty";
        empty.textContent = "No pending items right now.";
        workList.append(empty);
      } else {
        for (const row of rows) {
          const itemLink = document.createElement("a");
          itemLink.className = "dash-expiry-row";
          itemLink.href = row.href || "#";

          const main = document.createElement("div");
          main.className = "dash-expiry-main";
          const titleEl = document.createElement("b");
          titleEl.className = "dash-expiry-title";
          const subEl = document.createElement("div");
          subEl.className = "dash-expiry-sub";
          const pill = document.createElement("span");

          if (role === "hol") {
            titleEl.textContent = row.cols[0] + " — " + row.cols[1];
            const subSpan = document.createElement("span");
            subSpan.textContent = "Submitted By: " + row.cols[2];
            subEl.append(subSpan);
            pill.className = "dash-expiry-pill is-neutral";
            pill.textContent = row.cols[3] || "Today";
          } else if (role === "dg") {
            titleEl.textContent = row.cols[0] + " — " + row.cols[1];
            const subSpan = document.createElement("span");
            subSpan.textContent = "Received: " + row.cols[2];
            subEl.append(subSpan);
            pill.className = "dash-expiry-pill";
            pill.textContent = row.cols[3] || "Pending Signature";
          } else {
            titleEl.textContent = row.cols[0] + " — " + row.cols[1];
            const subSpan = document.createElement("span");
            subSpan.textContent = /^REQ-/i.test(String(row.cols[0])) ? "Contract Request" : "Contract Draft";
            subEl.append(subSpan);
            const st = String(row.cols[2] || "");
            const tone = /Correction|Reject|Return/i.test(st) ? " is-urgent" : /New Request|Submitted|Resubmitted/i.test(st) ? " is-blue" : "";
            pill.className = "dash-expiry-pill" + tone;
            pill.textContent = st || "Pending";
          }

          main.append(titleEl, subEl);
          itemLink.append(main, pill);
          workList.append(itemLink);
        }
      }
    } else if (workBody) {
      workBody.replaceChildren();
      for (const row of rows) {
        const tr = workBody.insertRow();
        row.cols.forEach((txt, i) => {
          const td = tr.insertCell();
          if (i === 0) {
            const strong = document.createElement("strong");
            strong.textContent = txt;
            td.append(strong);
          } else {
            td.textContent = txt;
          }
        });
        const actTd = tr.insertCell();
        const link = document.createElement("a");
        link.className = "dash-action-link";
        link.href = row.href;
        link.textContent = row.action;
        actTd.append(link);
      }
    }

    const expiryHost = document.getElementById("dash-expiry-list");
    if (expiryHost && window.FNRCRepoStatus?.renderExpiryCards) {
      window.FNRCRepoStatus.renderExpiryCards(expiryHost, liveContracts, role);
    }
  }

  let liveContracts = [];
  if (periodSelect) periodSelect.onchange = render;
  render();

  openDatabase().then(async db => {
    const [reqs, ctrs] = await Promise.all([readAll(db, "requests"), readAll(db, "contracts")]);
    db.close();
    liveContracts = ctrs || [];

    if (role === "legal") {
      liveExtRows = ctrs
        .filter(c => /Shared with Counterparty|Shared for Counterparty Signing/i.test(c.status || ""))
        .map(c => ({
          id: c.id,
          name: c.type || c.title || "Contract",
          age: "Today",
          href: "pages/contract-draft.html?requestId=" + encodeURIComponent(c.requestId || "")
        }));
      liveRows = ctrs
        .filter(c => ["Draft", "Correction Required", "Counterparty Correction Requested", "DG Correction Required", "Returned to Maintain Draft"].includes(c.status))
        .slice(0, 2)
        .map(c => ({
          cols: [c.id, c.type || c.title || "Contract", c.status],
          action: c.status === "Draft" ? "Continue Draft" : "Revise",
          href: "pages/contract-draft.html?requestId=" + encodeURIComponent(c.requestId || "")
        }));
      const pendingReq = reqs.find(r => ["Submitted", "Resubmitted"].includes(r.status));
      if (pendingReq) {
        liveRows.unshift({
          cols: [pendingReq.id, pendingReq.type || "Contract Request", pendingReq.status],
          action: "Review",
          href: "pages/create-request.html?view=" + encodeURIComponent(pendingReq.id)
        });
      }
    } else if (role === "hol") {
      const fmtShort = ts => ts ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(ts)) : "Today";
      liveRows = ctrs
        .filter(c => c.status === "Pending Head of Legal Review")
        .slice(0, 3)
        .map(c => ({
          cols: [c.id, (c.type || "Contract").replace(/ (Agreement|Contract)$/, ""), c.createdBy || "Legal Officer", fmtShort(c.created || c.updated)],
          action: "Review",
          href: "review.html?requestId=" + encodeURIComponent(c.requestId || "")
        }));
    } else if (role === "dg") {
      liveRows = ctrs
        .filter(c => c.status === "Counterparty Approved")
        .slice(0, 3)
        .map(c => ({
          cols: [c.id, (c.type || "Contract").replace(/ (Agreement|Contract)$/, ""), "Today", "Pending Signature"],
          action: "Review & Sign",
          href: "contract-view.html?requestId=" + encodeURIComponent(c.requestId || "")
        }));
    }
    render();
  }).catch(() => {
    /* keep baseline metrics if IndexedDB unavailable */
  });
})();
