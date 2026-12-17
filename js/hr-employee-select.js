(function () {
  "use strict";

  var picker = document.querySelector(".hr-employee-picker");
  if (!picker) return;

  var search = document.getElementById("hr-employee-search");
  var employeeId = document.getElementById("hr-employee");
  var results = document.getElementById("hr-employee-results");
  var empty = results.querySelector(".hr-employee-empty");

  (function appendSyncedEmployees() {
    try {
      var raw = localStorage.getItem("fnrc_admin_state_v1");
      if (!raw) return;
      var state = JSON.parse(raw);
      if (!Array.isArray(state.employees)) return;
      var sectionBody = picker.closest(".section-body");
      state.employees.forEach(function (emp) {
        if (!emp || !emp.id) return;
        var existingOpt = results.querySelector('[data-employee-id="' + emp.id + '"]');
        if (emp.status === "Inactive") {
          if (existingOpt) existingOpt.remove();
          return;
        }
        if (existingOpt) return;
        var opt = document.createElement("button");
        opt.type = "button";
        opt.setAttribute("role", "option");
        opt.dataset.employeeId = emp.id;
        opt.dataset.employeeName = emp.name || "";
        opt.dataset.department = emp.department || "Operations";
        opt.dataset.jobTitle = emp.jobTitle || "";
        var strong = document.createElement("strong");
        strong.textContent = emp.id;
        var span = document.createElement("span");
        span.textContent = emp.name || "";
        opt.append(strong, span);
        results.insertBefore(opt, empty);

        if (sectionBody) {
          var panel = document.createElement("div");
          panel.className = "emp-prefill-panel";
          panel.dataset.employeeId = emp.id;
          var grid = document.createElement("div");
          grid.className = "form-grid";
          [
            ["Employee name as per passport", emp.name || ""],
            ["Nationality", emp.nationality || "UAE"],
            ["Emirates ID", emp.emiratesId || ""],
            ["Email address", emp.email || ""],
            ["Mobile number", emp.mobile || ""]
          ].forEach(function (pair, idx) {
            var field = document.createElement("div");
            field.className = "form-field";
            var lbl = document.createElement("label");
            lbl.className = "form-label";
            lbl.htmlFor = emp.id + "-f-" + idx;
            lbl.textContent = pair[0];
            var input = document.createElement("input");
            input.id = lbl.htmlFor;
            input.className = "field-control hr-readonly";
            input.readOnly = true;
            input.value = pair[1];
            field.append(lbl, input);
            grid.append(field);
          });
          panel.append(grid);
          sectionBody.append(panel);
        }
      });
    } catch (e) {
      /* ignore */
    }
  })();

  var options = Array.from(results.querySelectorAll("[data-employee-id]"));
  var panels = document.querySelectorAll(".emp-prefill-panel[data-employee-id]");

  function setOpen(open) {
    results.hidden = !open;
    search.setAttribute("aria-expanded", String(open));
  }

  function filterOptions() {
    var query = employeeId.value ? "" : search.value.trim().toLowerCase();
    var visibleCount = 0;
    options.forEach(function (option) {
      var matches = (option.dataset.employeeId + " " + option.dataset.employeeName).toLowerCase().includes(query);
      option.hidden = !matches;
      if (matches) visibleCount += 1;
    });
    empty.hidden = visibleCount !== 0;
  }

  function selectEmployee(option) {
    employeeId.value = option.dataset.employeeId;
    search.value = option.dataset.employeeId + " — " + option.dataset.employeeName;
    search.setCustomValidity("");
    panels.forEach(function (panel) {
      panel.classList.toggle("is-active", panel.dataset.employeeId === employeeId.value);
    });
    search.focus();
    setOpen(false);
  }

  search.addEventListener("focus", function () {
    filterOptions();
    setOpen(true);
  });

  search.addEventListener("input", function () {
    employeeId.value = "";
    search.setCustomValidity("");
    panels.forEach(function (panel) { panel.classList.remove("is-active"); });
    filterOptions();
    setOpen(true);
  });

  search.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setOpen(false);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      var first = options.find(function (option) { return !option.hidden; });
      if (first) first.focus();
    }
  });

  options.forEach(function (option) {
    option.addEventListener("click", function () { selectEmployee(option); });
    option.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        setOpen(false);
        search.focus();
      }
    });
  });

  picker.querySelector(".hr-employee-toggle").addEventListener("click", function () {
    if (results.hidden) {
      filterOptions();
      setOpen(true);
      search.focus();
    } else {
      setOpen(false);
    }
  });

  document.addEventListener("click", function (event) {
    if (!picker.contains(event.target)) setOpen(false);
  });

  search.form.addEventListener("submit", function (event) {
    if (search.disabled || employeeId.value) return;
    event.preventDefault();
    search.setCustomValidity("Select an employee from the list.");
    search.reportValidity();
    search.focus();
  });
})();
