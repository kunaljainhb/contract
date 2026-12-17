(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const digits = value => String(value || "").replace(/\D/g,"");
  const expired = share => Boolean(share?.expiresAt && Date.now() > share.expiresAt);
  function init({db,contract,request,onChange}) {
    const dialog = byId("share-dialog");
    const form = byId("share-form");
    const error = byId("share-error");
    const resultMessage = byId("share-result-message");
    const expiry = byId("share-expiring");
    const expiryDate = byId("share-expiry");
    const fields = ["share-name","share-emirates","share-mobile","share-email"].map(byId);
    const linkFor = share => new URL("../external/contract-review.html?token="+encodeURIComponent(share.token),location.href).href;
    const latestVersion = () => Number(contract.version || contract.versions?.at(-1)?.number || 1);
    function close() { dialog.close(); }
    function open() { if (!dialog.open) dialog.showModal(); }
    function summary() {
      byId("share-contract-id").textContent = contract.id;
      byId("share-contract-type").textContent = contract.type || request.type;
      byId("share-contract-name").textContent = contract.title;
    }
    function showForm(replacement=false) {
      if (!replacement && !["Head of Legal Approved","Approved"].includes(contract.status)) return;
      summary();
      error.textContent = "";
      resultMessage.textContent = "";
      byId("share-title").textContent = replacement ? "Generate Replacement Link" : "Share with Counterparty";
      byId("share-generated").hidden = true;
      byId("generate-share").hidden = false;
      byId("done-share").hidden = true;
      byId("cancel-share").hidden = false;
      for (const field of fields) { field.readOnly = false; field.value = ""; }
      if (contract.share) {
        byId("share-name").value = contract.share.name || "";
        byId("share-emirates").value = contract.share.emiratesId || "";
        byId("share-mobile").value = contract.share.mobile || "";
        byId("share-email").value = contract.share.email || "";
      }
      expiry.checked = false;
      expiry.disabled = false;
      expiryDate.value = "";
      expiryDate.disabled = false;
      byId("share-expiry-field").hidden = true;
      open();
    }
    function showResult() {
      const share = contract.share;
      if (!share) return;
      summary();
      error.textContent = "";
      byId("share-title").textContent = expired(share) ? "Review Link Expired" : "Share with Counterparty";
      byId("share-name").value = share.name || "";
      byId("share-emirates").value = share.emiratesId || "";
      byId("share-mobile").value = share.mobile || "";
      byId("share-email").value = share.email || "";
      for (const field of fields) field.readOnly = true;
      expiry.checked = Boolean(share.expiresAt);
      expiry.disabled = true;
      byId("share-expiry-field").hidden = !share.expiresAt;
      expiryDate.value = share.expiresAt ? new Date(share.expiresAt).toLocaleDateString("en-CA") : "";
      expiryDate.disabled = true;
      byId("share-link").value = linkFor(share);
      byId("share-expiry-summary").textContent = share.expiresAt ?
        "Link expires on "+new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short"}).format(new Date(share.expiresAt))+"." : "";
      byId("share-generated").hidden = false;
      byId("replace-share").hidden = !expired(share);
      byId("generate-share").hidden = true;
      byId("cancel-share").hidden = true;
      byId("done-share").hidden = false;
      resultMessage.textContent = expired(share) ? "Generate a replacement link to continue sharing." : "";
      open();
    }
    byId("share-counterparty").onclick = () => showForm();
    byId("view-share-link").onclick = showResult;
    byId("close-share").onclick = byId("cancel-share").onclick = byId("done-share").onclick = close;
    byId("replace-share").onclick = () => showForm(true);
    expiry.onchange = () => { byId("share-expiry-field").hidden = !expiry.checked; expiryDate.required = expiry.checked; };
    byId("copy-share-link").onclick = async () => {
      const input = byId("share-link");
      try { await navigator.clipboard.writeText(input.value); resultMessage.textContent = "Link copied."; }
      catch { input.select(); resultMessage.textContent = "Select and copy the link above."; }
    };
    form.onsubmit = event => {
      event.preventDefault();
      error.textContent = "";
      const name = byId("share-name").value.trim();
      const emiratesId = digits(byId("share-emirates").value);
      const mobile = byId("share-mobile").value.trim();
      const email = byId("share-email").value.trim();
      if (!name) { error.textContent = "Enter the counterparty name."; byId("share-name").focus(); return; }
      if (!/^\d{15}$/.test(emiratesId)) { error.textContent = "Enter the complete 15-digit Emirates ID."; byId("share-emirates").focus(); return; }
      if (!/^[+\d\s()-]+$/.test(mobile) || digits(mobile).length < 7 || digits(mobile).length > 15) {
        error.textContent = "Enter a valid mobile number."; byId("share-mobile").focus(); return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { error.textContent = "Enter a valid email address."; byId("share-email").focus(); return; }
      let expiresAt = null;
      if (expiry.checked) {
        if (!expiryDate.value) { error.textContent = "Select a link expiration date."; expiryDate.focus(); return; }
        expiresAt = new Date(expiryDate.value+"T23:59:59").getTime();
        if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) { error.textContent = "Choose a future expiration date."; expiryDate.focus(); return; }
      }
      const tokenBytes = new Uint8Array(24);
      crypto.getRandomValues(tokenBytes);
      const token = Array.from(tokenBytes,byte => byte.toString(16).padStart(2,"0")).join("");
      const now = Date.now();
      const share = {token,name,emiratesId,mobile,email,expiresAt,created:now,version:latestVersion(),
        title:contract.title,body:contract.body,state:"Pending Your Review"};
      let replacingShare = false;
      const transaction = db.transaction(["contracts","requests"],"readwrite");
      const contracts = transaction.objectStore("contracts");
      contracts.get(contract.id).onsuccess = result => {
        const current = result.target.result;
        replacingShare = current?.status === "Shared with Counterparty" && expired(current.share);
        if (!current || !(["Head of Legal Approved","Approved"].includes(current.status) || replacingShare)) { transaction.abort(); return; }
        current.share = share;
        current.shares = [...(current.shares || []),share];
        current.status = "Shared with Counterparty";
        current.updated = now;
        const activity = {time:now,user:"Head of Legal",role:"Head of Legal",action:replacingShare ? "Review Link Replaced" : "Shared with Counterparty",
          remarks:"V"+share.version+" review link generated for "+name+". Prototype notification not sent."};
        current.activities = [...(current.activities || []),activity];
        contracts.put(current);
        transaction.objectStore("requests").get(request.id).onsuccess = requestResult => {
          const savedRequest = requestResult.target.result;
          if (savedRequest) { savedRequest.activities = [...(savedRequest.activities || []),activity]; transaction.objectStore("requests").put(savedRequest); }
        };
      };
      transaction.oncomplete = () => {
        Object.assign(contract,{share,shares:[...(contract.shares || []),share],status:"Shared with Counterparty",updated:now});
        contract.activities = [...(contract.activities || []),{time:now,user:"Head of Legal",role:"Head of Legal",action:replacingShare ? "Review Link Replaced" : "Shared with Counterparty",remarks:"V"+share.version+" review link generated for "+name+". Prototype notification not sent."}];
        if (window.FNRCAdminStore?.upsertExternalUserFromShare) {
          window.FNRCAdminStore.upsertExternalUserFromShare({
            emiratesId,
            name,
            email,
            contractId: contract.id,
            sharedBy: "Head of Legal"
          });
        }
        onChange();
        showResult();
      };
      transaction.onabort = () => { error.textContent = "This contract is no longer ready to share. Reload to see its current status."; };
    };
  }
  window.FNRCContractShare = {init};
})();
