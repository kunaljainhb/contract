(() => {
  "use strict";
  const token = new URLSearchParams(location.search).get("token");
  const error = document.getElementById("counterparty-error");
  const Store = window.FNRCAdminStore;
  const digits = value => String(value || "").replace(/\D/g, "");
  const demoId = "784202600000001";

  async function addDemoContracts(db) {
    const now = Date.now();
    const pendingBody = "<h2>Demo Service Agreement</h2><p>This sample contract is assigned to the demo counterparty to review the external signing flow.</p><h3>Scope of Services</h3><p>The parties agree to the sample terms displayed in this prototype.</p>";
    const signedBody = "<h2>Demo Executed Agreement</h2><p>This sample final contract demonstrates an archived agreement available to the counterparty.</p>";
    const records = [
      {id:"CTR-2026-9001",requestId:"REQ-2026-9001",status:"Shared for Counterparty Signing",title:"Demo Service Agreement",type:"Service Agreement",party:"Demo Counterparty",body:pendingBody,created:now-86400000,updated:now,qrIssuedAt:now-86400000,dgSignature:{time:now-7200000,documentRef:"CTR-2026-9001-DG-prototype"},share:{name:"Demo Counterparty",emiratesId:demoId,state:"Counterparty Approved",body:pendingBody},signingShare:{token:crypto.randomUUID(),name:"Demo Counterparty",emiratesId:demoId,mobile:"+971 50 000 0001",email:"demo@example.com",state:"Pending Counterparty Signature",body:pendingBody,created:now},activities:[]},
      {id:"CTR-2026-9002",requestId:"REQ-2026-9002",status:"E-Sealed and Archived",title:"Demo Executed Agreement",type:"Consultancy Agreement",party:"Demo Counterparty",body:signedBody,created:now-2592000000,updated:now-172800000,qrIssuedAt:now-2592000000,dgSignature:{time:now-2505600000,documentRef:"CTR-2026-9002-DG-prototype"},counterpartySignature:{time:now-2419200000,documentRef:"CTR-2026-9002-counterparty-prototype"},seal:{time:now-2332800000,documentRef:"CTR-2026-9002-final-prototype"},share:{name:"Demo Counterparty",emiratesId:demoId,state:"Counterparty Approved",body:signedBody},signingShare:{token:crypto.randomUUID(),name:"Demo Counterparty",emiratesId:demoId,state:"Signed by Counterparty",body:signedBody,created:now-2419200000},finalDocument:{body:signedBody,title:"Demo Executed Agreement",created:now-2332800000},activities:[]}
    ];
    await new Promise((resolve,reject) => {
      const tx = db.transaction(["contracts","requests"],"readwrite");
      for (const record of records) {
        tx.objectStore("contracts").put(record);
        tx.objectStore("requests").put({id:record.requestId,status:"Accepted",type:record.type,party:record.party,
          linkedContractId:record.id,values:{"Contract Title":record.title},time:record.created,activities:[]});
      }
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    return records;
  }

  document.getElementById("counterparty-prototype-login").addEventListener("submit", async event => {
    event.preventDefault();
    error.textContent = "";
    const rawId = document.getElementById("counterparty-id").value.trim();
    const enteredDigits = digits(rawId);
    const enteredEmail = (document.getElementById("counterparty-email")?.value || "").trim();
    if (!rawId) { error.textContent = "Enter an Emirates ID."; return; }

    if (!token && Store) {
      const user = Store.findUserByEmiratesId(rawId);
      if (user) {
        if (user.status !== "Active" || !user.role) {
          error.textContent = "Access denied (Status: " + (user.status || "Inactive") + "). Ask Super Admin in User Management to assign a role and activate access for Emirates ID " + user.emiratesId + ".";
          return;
        }
        const route = Store.ROLE_PATHS[user.role];
        if (route) {
          Store.logAudit("UAE PASS", "User Login", "Logged in via Emirates ID " + user.emiratesId + " (" + user.role + ")", user.id);
          location.assign("../../" + route);
          return;
        }
      }
    }

    if (Store && enteredDigits && Store.isExternalUserActive && !Store.isExternalUserActive(rawId)) {
      error.textContent = "Access denied. This External User account is Inactive. Contact FNRC Admin in External Users to restore access.";
      return;
    }

    try {
      const db = await new Promise((resolve,reject) => {
        const open = indexedDB.open("fnrc-hr-prototype",2);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      let contracts = await new Promise((resolve,reject) => {
        const query = db.transaction("contracts").objectStore("contracts").getAll();
        query.onsuccess = () => resolve(query.result);
        query.onerror = () => reject(query.error);
      });
      let assigned = enteredDigits ? contracts.filter(item => digits(item.share?.emiratesId) === enteredDigits ||
        digits(item.signingShare?.emiratesId) === enteredDigits) : [];
      if (!assigned.length && enteredDigits === demoId) assigned = await addDemoContracts(db);
      db.close();
      if (assigned.length) {
        sessionStorage.setItem("fnrc-prototype-counterparty-id", enteredDigits);
        const targeted = token && assigned.some(item => item.share?.token === token || item.signingShare?.token === token);
        location.assign("my-contracts.html" + (targeted ? "?target=" + encodeURIComponent(token) : ""));
        return;
      }
    } catch {
      /* Continue to unassigned handling */
    }

    if (!token && Store) {
      const entry = Store.registerUnassignedLogin(rawId, enteredEmail);
      error.textContent = "Access denied. No role is assigned to Emirates ID " + entry.emiratesId + ". Added to Admin → User Management (" + entry.name + " · " + entry.email + ") with Status: Inactive until a role is assigned.";
      return;
    }

    error.textContent = "Access denied. No contracts or authorized role are assigned to this Emirates ID.";
  });
})();
