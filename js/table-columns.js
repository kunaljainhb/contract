/* Universal Table Column Manager: fixed columns, show/hide checkboxes, drag-and-drop column reordering, and localStorage sequence persistence */
(function () {
  "use strict";

  var STORAGE_PREFIX = "fnrc:table-cols:v1:";
  var openController = null;

  var ICON_COLUMNS =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/></svg>';

  var ICON_GRIP =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/>' +
    '<circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/></svg>';

  var ICON_LOCK =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect width="14" height="10" x="5" y="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  var ICON_UP =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>';

  var ICON_DOWN =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

  function slugify(text) {
    var base = String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return base || "col";
  }

  function getNormalizedPath() {
    var path = (window.location && window.location.pathname) || "/";
    var pagesMatch = path.match(/\/pages\/.+$/i);
    if (pagesMatch) return pagesMatch[0].toLowerCase();
    var indexMatch = path.match(/\/index\.html$/i);
    if (indexMatch) return "/index.html";
    return path.toLowerCase();
  }

  function getStorageKey(table, tableIndex) {
    var tableId = table.getAttribute("data-table-key") || table.id || "table-" + tableIndex;
    return STORAGE_PREFIX + getNormalizedPath() + ":" + tableId;
  }

  function readStorage(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* Ignore storage quota or private mode restrictions */
    }
  }

  function removeStorage(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (err) {
      /* Ignore */
    }
  }

  function detectFixedPosition(th, index, headerTexts) {
    var attr = th.getAttribute("data-col-fixed");
    if (attr !== null) {
      if (attr === "false") return null;
      if (attr === "end") return "end";
      return "start";
    }

    if (index === 0) return "start";

    if (
      index === 1 &&
      /\bid\b/i.test(headerTexts[0]) &&
      /\btitle\b/i.test(headerTexts[1])
    ) {
      return "start";
    }

    if (index === headerTexts.length - 1 && /^actions?$/i.test(headerTexts[index])) {
      return "end";
    }

    return null;
  }

  function createTriggerButton() {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "secondary btn-sm col-mgr-trigger";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.title = "Show, hide, or reorder table columns";
    btn.innerHTML =
      ICON_COLUMNS +
      '<span>Columns</span><span class="col-mgr-pill" hidden></span>';
    return btn;
  }

  function mountTriggerButton(table, triggerBtn) {
    var sectionCard = table.closest(".section-card");
    var sectionTitle = sectionCard ? sectionCard.querySelector(":scope > .section-title") : null;

    if (sectionTitle) {
      var filterActions = sectionTitle.querySelector(".filter-toolbar-actions");
      if (filterActions) {
        filterActions.insertBefore(triggerBtn, filterActions.firstChild);
        return;
      }

      var existingActions = sectionTitle.querySelector(":scope > .section-title-actions");
      if (!existingActions) {
        var children = Array.prototype.slice.call(sectionTitle.children);
        var trailingNodes = children.slice(1);
        existingActions = document.createElement("div");
        existingActions.className = "section-title-actions";
        existingActions.appendChild(triggerBtn);
        trailingNodes.forEach(function (node) {
          existingActions.appendChild(node);
        });
        sectionTitle.appendChild(existingActions);
      } else {
        existingActions.insertBefore(triggerBtn, existingActions.firstChild);
      }
      return;
    }

    var wrap = table.closest(".table-wrap") || table;
    var toolbar = document.createElement("div");
    toolbar.className = "table-col-toolbar";
    toolbar.appendChild(triggerBtn);
    wrap.parentNode.insertBefore(toolbar, wrap);
  }

  function enhanceTable(table, tableIndex) {
    if (table.dataset.colMgrInit === "true") return;
    var thead = table.tHead;
    if (!thead || !thead.rows.length) return;

    var headerRow = thead.rows[0];
    var ths = Array.prototype.slice.call(headerRow.children).filter(function (el) {
      return el.tagName === "TH";
    });
    if (ths.length < 2) return;

    table.dataset.colMgrInit = "true";

    function extractCleanLabel(th) {
      var clone = th.cloneNode(true);
      Array.prototype.forEach.call(
        clone.querySelectorAll(".sort-indicator, .th-col-grip, .sr-only"),
        function (el) { el.remove(); }
      );
      return clone.textContent.replace(/\s+/g, " ").trim();
    }

    var headerTexts = ths.map(extractCleanLabel);

    var usedKeys = {};
    var columns = ths.map(function (th, idx) {
      var baseKey = th.getAttribute("data-col-key") || slugify(headerTexts[idx]);
      var key = baseKey;
      var suffix = 2;
      while (usedKeys[key]) {
        key = baseKey + "-" + suffix++;
      }
      usedKeys[key] = true;

      var fixed = detectFixedPosition(th, idx, headerTexts);
      var defaultHidden = !fixed && th.getAttribute("data-col-default-hidden") === "true";

      th.dataset.colKey = key;
      if (fixed) {
        th.classList.add("col-fixed");
        th.dataset.colFixedPos = fixed;
      } else {
        th.classList.add("col-draggable");
        th.draggable = true;
        if (!th.title) th.title = "Drag to reorder column";
        var inner = document.createElement("span");
        inner.className = "th-col-inner";
        var grip = document.createElement("span");
        grip.className = "th-col-grip";
        grip.setAttribute("aria-hidden", "true");
        grip.innerHTML = ICON_GRIP;
        var labelSpan = document.createElement("span");
        labelSpan.className = "th-col-text";
        while (th.firstChild) {
          labelSpan.appendChild(th.firstChild);
        }
        inner.appendChild(grip);
        inner.appendChild(labelSpan);
        th.appendChild(inner);
      }

      return {
        key: key,
        label: headerTexts[idx],
        fixed: fixed,
        defaultHidden: defaultHidden,
        th: th
      };
    });

    var colByKey = {};
    var startFixedKeys = [];
    var defaultMovableKeys = [];
    var endFixedKeys = [];
    var defaultHiddenKeys = [];

    columns.forEach(function (col) {
      colByKey[col.key] = col;
      if (col.fixed === "start") startFixedKeys.push(col.key);
      else if (col.fixed === "end") endFixedKeys.push(col.key);
      else defaultMovableKeys.push(col.key);

      if (col.defaultHidden) defaultHiddenKeys.push(col.key);
    });

    function tagDataRow(row) {
      if (row.dataset.colTagged === "true") return;
      var cells = Array.prototype.slice.call(row.children);
      if (cells.length === columns.length) {
        cells.forEach(function (cell, idx) {
          cell.dataset.colKey = columns[idx].key;
        });
        row.dataset.colTagged = "true";
      }
    }

    function getAllBodyRows() {
      var rows = [];
      Array.prototype.forEach.call(table.tBodies, function (tbody) {
        Array.prototype.forEach.call(tbody.rows, function (row) {
          rows.push(row);
        });
      });
      if (table.tFoot) {
        Array.prototype.forEach.call(table.tFoot.rows, function (row) {
          rows.push(row);
        });
      }
      return rows;
    }

    getAllBodyRows().forEach(tagDataRow);

    var storageKey = getStorageKey(table, tableIndex);
    var state = loadState();

    function loadState() {
      var saved = readStorage(storageKey);
      var movableOrder = defaultMovableKeys.slice();
      var hiddenSet = new Set(defaultHiddenKeys);

      if (saved && Array.isArray(saved.order)) {
        var validSaved = saved.order.filter(function (k) {
          return defaultMovableKeys.indexOf(k) !== -1;
        });
        var seen = new Set(validSaved);
        defaultMovableKeys.forEach(function (k) {
          if (!seen.has(k)) validSaved.push(k);
        });
        movableOrder = validSaved;
      }

      if (saved && Array.isArray(saved.hidden)) {
        hiddenSet = new Set(
          saved.hidden.filter(function (k) {
            return colByKey[k] && !colByKey[k].fixed;
          })
        );
      }

      return {
        movableOrder: movableOrder,
        hiddenSet: hiddenSet
      };
    }

    function isDefaultState() {
      if (state.movableOrder.length !== defaultMovableKeys.length) return false;
      for (var i = 0; i < defaultMovableKeys.length; i++) {
        if (state.movableOrder[i] !== defaultMovableKeys[i]) return false;
      }
      if (state.hiddenSet.size !== defaultHiddenKeys.length) return false;
      for (var j = 0; j < defaultHiddenKeys.length; j++) {
        if (!state.hiddenSet.has(defaultHiddenKeys[j])) return false;
      }
      return true;
    }

    function saveState() {
      if (isDefaultState()) {
        removeStorage(storageKey);
      } else {
        writeStorage(storageKey, {
          order: state.movableOrder.slice(),
          hidden: Array.from(state.hiddenSet)
        });
      }
    }

    function getFullOrder() {
      return startFixedKeys.concat(state.movableOrder, endFixedKeys);
    }

    var triggerBtn = createTriggerButton();
    var pillEl = triggerBtn.querySelector(".col-mgr-pill");
    mountTriggerButton(table, triggerBtn);

    function applyState() {
      var fullOrder = getFullOrder();
      var visibleCount = 0;
      fullOrder.forEach(function (key) {
        if (!state.hiddenSet.has(key)) visibleCount++;
      });

      /* Reorder and toggle header cells */
      var firstVisibleTh = null;
      var lastVisibleTh = null;
      fullOrder.forEach(function (key) {
        var th = colByKey[key].th;
        var isHidden = !colByKey[key].fixed && state.hiddenSet.has(key);
        th.hidden = isHidden;
        th.classList.remove("col-first-visible", "col-last-visible");
        headerRow.appendChild(th);
        if (!isHidden) {
          if (!firstVisibleTh) firstVisibleTh = th;
          lastVisibleTh = th;
        }
      });
      if (firstVisibleTh) firstVisibleTh.classList.add("col-first-visible");
      if (lastVisibleTh) lastVisibleTh.classList.add("col-last-visible");

      /* Reorder and toggle body/footer cells, and adjust single-cell colspan rows */
      getAllBodyRows().forEach(function (row) {
        tagDataRow(row);
        var cells = Array.prototype.slice.call(row.children);
        if (cells.length === 1 && cells[0].hasAttribute("colspan")) {
          cells[0].colSpan = Math.max(1, visibleCount);
          return;
        }
        if (cells.length !== columns.length) return;

        var cellMap = {};
        cells.forEach(function (cell) {
          if (cell.dataset.colKey) cellMap[cell.dataset.colKey] = cell;
        });

        fullOrder.forEach(function (key) {
          var cell = cellMap[key];
          if (!cell) return;
          cell.hidden = !colByKey[key].fixed && state.hiddenSet.has(key);
          row.appendChild(cell);
        });
      });

      /* Update trigger pill */
      var hiddenCount = state.hiddenSet.size;
      if (hiddenCount > 0) {
        pillEl.textContent = visibleCount + "/" + columns.length;
        pillEl.hidden = false;
      } else {
        pillEl.hidden = true;
      }
    }

    function moveMovableColumn(sourceKey, targetKey, placeAfter) {
      if (!sourceKey || !targetKey || sourceKey === targetKey) return;
      var list = state.movableOrder.slice();
      var fromIdx = list.indexOf(sourceKey);
      if (fromIdx === -1) return;
      list.splice(fromIdx, 1);
      var toIdx = list.indexOf(targetKey);
      if (toIdx === -1) return;
      if (placeAfter) toIdx += 1;
      list.splice(toIdx, 0, sourceKey);
      state.movableOrder = list;
      saveState();
      applyState();
      if (openController && openController.table === table) {
        openController.renderList();
      }
    }

    function stepMovableColumn(key, delta) {
      var list = state.movableOrder.slice();
      var idx = list.indexOf(key);
      var nextIdx = idx + delta;
      if (idx === -1 || nextIdx < 0 || nextIdx >= list.length) return;
      list.splice(idx, 1);
      list.splice(nextIdx, 0, key);
      state.movableOrder = list;
      saveState();
      applyState();
      if (openController && openController.table === table) {
        openController.renderList();
      }
    }

    /* Direct header drag-and-drop */
    var dragSourceKey = null;

    function clearHeaderDragClasses() {
      ths.forEach(function (th) {
        th.classList.remove("is-dragging", "drop-before", "drop-after");
      });
    }

    headerRow.addEventListener("dragstart", function (e) {
      var th = e.target.closest("th.col-draggable");
      if (!th || th.closest("tr") !== headerRow) return;
      dragSourceKey = th.dataset.colKey;
      th.classList.add("is-dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", dragSourceKey);
      }
    });

    headerRow.addEventListener("dragover", function (e) {
      if (!dragSourceKey) return;
      var targetTh = e.target.closest("th.col-draggable");
      if (!targetTh || targetTh.closest("tr") !== headerRow) return;
      var targetKey = targetTh.dataset.colKey;
      if (targetKey === dragSourceKey) return;

      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

      ths.forEach(function (th) {
        if (th !== targetTh) th.classList.remove("drop-before", "drop-after");
      });

      var rect = targetTh.getBoundingClientRect();
      var isRtl = window.getComputedStyle(table).direction === "rtl";
      var isRightHalf = e.clientX > rect.left + rect.width / 2;
      var placeAfter = isRtl ? !isRightHalf : isRightHalf;

      targetTh.classList.toggle("drop-before", !placeAfter);
      targetTh.classList.toggle("drop-after", placeAfter);
    });

    headerRow.addEventListener("dragleave", function (e) {
      var th = e.target.closest("th.col-draggable");
      if (!th) return;
      if (!th.contains(e.relatedTarget)) {
        th.classList.remove("drop-before", "drop-after");
      }
    });

    headerRow.addEventListener("drop", function (e) {
      if (!dragSourceKey) return;
      var targetTh = e.target.closest("th.col-draggable");
      if (!targetTh || targetTh.closest("tr") !== headerRow) {
        clearHeaderDragClasses();
        dragSourceKey = null;
        return;
      }
      e.preventDefault();
      var targetKey = targetTh.dataset.colKey;
      var placeAfter = targetTh.classList.contains("drop-after");
      var src = dragSourceKey;
      clearHeaderDragClasses();
      dragSourceKey = null;
      moveMovableColumn(src, targetKey, placeAfter);
    });

    headerRow.addEventListener("dragend", function () {
      clearHeaderDragClasses();
      dragSourceKey = null;
    });

    /* Popover UI */
    var popover = null;

    function buildPopover() {
      var el = document.createElement("div");
      el.className = "col-mgr-popover";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Customize table columns");
      el.innerHTML =
        '<div class="col-mgr-head">' +
        "<strong>Customize columns</strong>" +
        '<button type="button" class="col-mgr-reset">Reset</button>' +
        "</div>" +
        '<p class="col-mgr-hint">Check to show or hide. Drag to reorder.</p>' +
        '<ul class="col-mgr-list"></ul>';

      var resetBtn = el.querySelector(".col-mgr-reset");
      resetBtn.addEventListener("click", function () {
        state.movableOrder = defaultMovableKeys.slice();
        state.hiddenSet = new Set(defaultHiddenKeys);
        removeStorage(storageKey);
        applyState();
        renderPopoverList();
      });

      document.body.appendChild(el);
      return el;
    }

    var listDragKey = null;

    function renderPopoverList() {
      if (!popover) return;
      var resetBtn = popover.querySelector(".col-mgr-reset");
      resetBtn.disabled = isDefaultState();

      var listEl = popover.querySelector(".col-mgr-list");
      listEl.innerHTML = "";

      var fullOrder = getFullOrder();
      fullOrder.forEach(function (key) {
        var col = colByKey[key];
        var li = document.createElement("li");
        li.className = "col-mgr-item " + (col.fixed ? "is-fixed" : "is-movable");
        li.dataset.colKey = key;

        if (col.fixed) {
          li.innerHTML =
            '<span class="col-mgr-grip" title="Fixed column" aria-hidden="true">' +
            ICON_LOCK +
            "</span>" +
            '<label class="col-mgr-check">' +
            '<input type="checkbox" checked disabled aria-label="' +
            col.label.replace(/"/g, "&quot;") +
            ' (fixed column)">' +
            '<span class="col-mgr-label"></span>' +
            "</label>" +
            '<span class="col-mgr-fixed-badge">Fixed</span>';
          li.querySelector(".col-mgr-label").textContent = col.label;
        } else {
          li.draggable = true;
          var movableIdx = state.movableOrder.indexOf(key);
          var isChecked = !state.hiddenSet.has(key);

          li.innerHTML =
            '<span class="col-mgr-grip" title="Drag to reorder" aria-hidden="true">' +
            ICON_GRIP +
            "</span>" +
            '<label class="col-mgr-check">' +
            '<input type="checkbox">' +
            '<span class="col-mgr-label"></span>' +
            "</label>" +
            '<span class="col-mgr-move-btns">' +
            '<button type="button" class="col-mgr-move-btn col-move-up" title="Move up" aria-label="Move column up">' +
            ICON_UP +
            "</button>" +
            '<button type="button" class="col-mgr-move-btn col-move-down" title="Move down" aria-label="Move column down">' +
            ICON_DOWN +
            "</button>" +
            "</span>";

          li.querySelector(".col-mgr-label").textContent = col.label;
          var checkbox = li.querySelector('input[type="checkbox"]');
          checkbox.checked = isChecked;
          checkbox.addEventListener("change", function () {
            if (checkbox.checked) {
              state.hiddenSet.delete(key);
            } else {
              state.hiddenSet.add(key);
            }
            saveState();
            applyState();
            resetBtn.disabled = isDefaultState();
          });

          var upBtn = li.querySelector(".col-move-up");
          var downBtn = li.querySelector(".col-move-down");
          upBtn.disabled = movableIdx <= 0;
          downBtn.disabled = movableIdx >= state.movableOrder.length - 1;

          upBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            stepMovableColumn(key, -1);
          });
          downBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            stepMovableColumn(key, 1);
          });

          li.addEventListener("dragstart", function (e) {
            if (e.target.closest("button, input")) {
              /* Allow drag unless user clicked directly on checkbox or arrow button */
              if (e.target.tagName === "INPUT" || e.target.closest("button")) {
                e.preventDefault();
                return;
              }
            }
            listDragKey = key;
            li.classList.add("is-dragging");
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", key);
            }
          });

          li.addEventListener("dragover", function (e) {
            if (!listDragKey || listDragKey === key) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            Array.prototype.forEach.call(listEl.children, function (item) {
              if (item !== li) item.classList.remove("drop-before", "drop-after");
            });
            var rect = li.getBoundingClientRect();
            var placeAfter = e.clientY > rect.top + rect.height / 2;
            li.classList.toggle("drop-before", !placeAfter);
            li.classList.toggle("drop-after", placeAfter);
          });

          li.addEventListener("dragleave", function (e) {
            if (!li.contains(e.relatedTarget)) {
              li.classList.remove("drop-before", "drop-after");
            }
          });

          li.addEventListener("drop", function (e) {
            if (!listDragKey || listDragKey === key) return;
            e.preventDefault();
            var placeAfter = li.classList.contains("drop-after");
            var src = listDragKey;
            listDragKey = null;
            moveMovableColumn(src, key, placeAfter);
          });

          li.addEventListener("dragend", function () {
            listDragKey = null;
            Array.prototype.forEach.call(listEl.children, function (item) {
              item.classList.remove("is-dragging", "drop-before", "drop-after");
            });
          });
        }

        listEl.appendChild(li);
      });
    }

    function positionPopover() {
      if (!popover || popover.hidden) return;
      var rect = triggerBtn.getBoundingClientRect();
      var listEl = popover.querySelector(".col-mgr-list");
      var spaceBelow = window.innerHeight - rect.bottom - 18;
      var spaceAbove = rect.top - 18;
      var openAbove = spaceBelow < 220 && spaceAbove > spaceBelow;
      var availableSpace = Math.max(160, openAbove ? spaceAbove : spaceBelow);
      if (listEl) {
        listEl.style.maxHeight = Math.min(310, availableSpace - 82) + "px";
      }

      var popWidth = popover.offsetWidth || 290;
      var popHeight = popover.offsetHeight || 260;
      var isRtl = window.getComputedStyle(document.documentElement).direction === "rtl";

      var left = isRtl ? rect.left : rect.right - popWidth;
      left = Math.max(12, Math.min(left, window.innerWidth - popWidth - 12));

      var top = openAbove ? rect.top - popHeight - 6 : rect.bottom + 6;
      top = Math.max(12, Math.min(top, window.innerHeight - popHeight - 12));

      popover.style.left = left + "px";
      popover.style.top = top + "px";
    }

    function closePopover() {
      if (!popover) return;
      popover.hidden = true;
      triggerBtn.setAttribute("aria-expanded", "false");
      if (openController && openController.table === table) {
        openController = null;
      }
    }

    function openPopover() {
      if (openController && openController.table !== table) {
        openController.close();
      }
      if (!popover) popover = buildPopover();
      renderPopoverList();
      popover.hidden = false;
      triggerBtn.setAttribute("aria-expanded", "true");
      openController = {
        table: table,
        popover: popover,
        trigger: triggerBtn,
        close: closePopover,
        renderList: renderPopoverList,
        reposition: positionPopover
      };
      positionPopover();
    }

    triggerBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (popover && !popover.hidden) {
        closePopover();
      } else {
        openPopover();
      }
    });

    /* Apply persisted/default state on initial load */
    applyState();
  }

  function initAll() {
    var tables = document.querySelectorAll("table.data-table");
    Array.prototype.forEach.call(tables, function (table, idx) {
      enhanceTable(table, idx);
    });
  }

  document.addEventListener("click", function (e) {
    if (!openController) return;
    if (
      openController.popover.contains(e.target) ||
      openController.trigger.contains(e.target)
    ) {
      return;
    }
    openController.close();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && openController) {
      var trigger = openController.trigger;
      openController.close();
      trigger.focus();
    }
  });

  window.addEventListener("resize", function () {
    if (openController) openController.reposition();
  });

  window.addEventListener(
    "scroll",
    function (e) {
      if (!openController) return;
      if (e.target && openController.popover.contains(e.target)) return;
      openController.reposition();
    },
    true
  );

  if (window.requestRowsReady) {
    window.requestRowsReady.then(initAll);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  window.FNRCTableColumns = {
    refresh: initAll
  };
})();
