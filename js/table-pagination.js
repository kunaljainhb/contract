(() => {
  "use strict";

  const DEFAULT_PAGE_SIZE = 10;

  function buildPageNumbers(totalPages, current) {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(totalPages - 1, current + 1);
    if (start > 2) pages.push("...");
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push("...");
    pages.push(totalPages);
    return pages;
  }

  function renderBar(host, total, page, pageSize, onPage) {
    if (!host) return;
    host.replaceChildren();
    const size = Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE);
    const totalCount = Math.max(0, Number(total) || 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / size));
    const current = totalCount ? Math.min(Math.max(1, Number(page) || 1), totalPages) : 1;
    const start = totalCount ? (current - 1) * size + 1 : 0;
    const end = totalCount ? Math.min(totalCount, current * size) : 0;

    const bar = document.createElement("div");
    bar.className = "admin-pagination";

    const summary = document.createElement("span");
    summary.className = "admin-pagination-summary";
    summary.innerHTML =
      "Showing <strong>" + start + "</strong> to <strong>" + end + "</strong> of <strong>" + totalCount + "</strong> entries";
    bar.append(summary);

    const btns = document.createElement("div");
    btns.className = "admin-page-btns";

    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "admin-page-btn admin-page-nav";
    prev.innerHTML = '<span aria-hidden="true">&#8249;</span> Previous';
    prev.disabled = totalCount === 0 || current <= 1;
    prev.onclick = () => onPage(current - 1);
    btns.append(prev);

    const sequence = totalCount ? buildPageNumbers(totalPages, current) : [1];
    for (const token of sequence) {
      if (token === "...") {
        const dots = document.createElement("span");
        dots.className = "admin-page-ellipsis";
        dots.textContent = "…";
        btns.append(dots);
        continue;
      }
      const numBtn = document.createElement("button");
      numBtn.type = "button";
      numBtn.className = "admin-page-btn" + (token === current && totalCount > 0 ? " is-active" : "");
      numBtn.textContent = String(token);
      if (totalCount === 0) numBtn.disabled = true;
      if (token === current && totalCount > 0) numBtn.setAttribute("aria-current", "page");
      numBtn.onclick = () => onPage(token);
      btns.append(numBtn);
    }

    const next = document.createElement("button");
    next.type = "button";
    next.className = "admin-page-btn admin-page-nav";
    next.innerHTML = 'Next <span aria-hidden="true">&#8250;</span>';
    next.disabled = totalCount === 0 || current >= totalPages;
    next.onclick = () => onPage(current + 1);
    btns.append(next);

    bar.append(btns);
    host.append(bar);
  }

  function ensureHost(tbody) {
    if (!tbody) return null;
    if (tbody._fnrcPaginationHost && tbody._fnrcPaginationHost.isConnected) {
      return tbody._fnrcPaginationHost;
    }
    const table = tbody.closest("table");
    const wrap = table?.closest(".table-wrap") || table;
    if (!wrap || !wrap.parentElement) return null;
    const sibling = wrap.nextElementSibling;
    if (sibling && (sibling.classList.contains("fnrc-pagination-host") || /-pagination$/i.test(sibling.id || ""))) {
      tbody._fnrcPaginationHost = sibling;
      return sibling;
    }
    const host = document.createElement("div");
    host.className = "fnrc-pagination-host";
    wrap.after(host);
    tbody._fnrcPaginationHost = host;
    return host;
  }

  function isEmptyPlaceholderRow(row) {
    if (row.classList.contains("repository-empty-row") ||
        row.classList.contains("external-empty-row") ||
        row.classList.contains("contract-empty-row")) {
      return true;
    }
    if (row.dataset.emptyRow === "1") return true;
    const cells = row.cells;
    return Boolean(cells && cells.length === 1 && (cells[0].colSpan > 1 || cells[0].classList.contains("repository-empty")));
  }

  function apply(tbody, options = {}) {
    if (!tbody) return;
    const pageSize = Math.max(1, Number(options.pageSize) || DEFAULT_PAGE_SIZE);
    const state = tbody._fnrcPageState || { page: 1, pageSize, lastCount: -1 };
    state.pageSize = pageSize;

    const allRows = Array.from(tbody.rows || []);
    const emptyRows = allRows.filter(isEmptyPlaceholderRow);
    const dataRows = allRows.filter(row => !isEmptyPlaceholderRow(row));
    const matching = dataRows.filter(row => row.dataset.filteredOut !== "1");
    const total = matching.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    if (options.resetPage || state.lastCount !== total) {
      state.page = 1;
    }
    state.lastCount = total;
    state.page = Math.min(Math.max(1, state.page), totalPages);
    tbody._fnrcPageState = state;

    const startIdx = (state.page - 1) * pageSize;
    const endIdx = startIdx + pageSize;

    for (const row of dataRows) row.hidden = true;
    matching.slice(startIdx, endIdx).forEach(row => { row.hidden = false; });

    for (const emptyRow of emptyRows) {
      emptyRow.hidden = total > 0;
    }

    const host = options.host || ensureHost(tbody);
    renderBar(host, total, state.page, pageSize, nextPage => {
      state.page = nextPage;
      apply(tbody, { pageSize, host, resetPage: false });
    });
  }

  window.FNRCPagination = {
    DEFAULT_PAGE_SIZE,
    renderBar,
    ensureHost,
    apply
  };
})();
