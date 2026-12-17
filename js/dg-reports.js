(() => {
  "use strict";
  const request = indexedDB.open("fnrc-hr-prototype", 2);
  request.onerror = () => { document.getElementById("dg-report-error").textContent = "Could not load contract totals."; };
  request.onsuccess = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains("contracts")) {
      document.getElementById("dg-report-error").textContent = "Contract records are unavailable.";
      return;
    }
    const query = db.transaction("contracts").objectStore("contracts").getAll();
    query.onerror = () => { document.getElementById("dg-report-error").textContent = "Could not load contract totals."; };
    query.onsuccess = () => {
      const contracts = query.result;
      const count = status => contracts.filter(item => item.status === status).length;
      document.getElementById("dg-report-awaiting").textContent = count("Counterparty Approved");
      document.getElementById("dg-report-signed-dg").textContent = count("Signed by Director General");
      document.getElementById("dg-report-shared").textContent = count("Shared for Counterparty Signing");
      document.getElementById("dg-report-signed-counterparty").textContent = count("Signed by Counterparty");
      db.close();
    };
  };
})();
