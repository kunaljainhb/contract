(() => {
  "use strict";
  const organization = "Fujairah Natural Resources Corporation";
  const format = time => time ? new Intl.DateTimeFormat("en-GB", {dateStyle:"medium",timeStyle:"short"}).format(new Date(time)) : "Not available";
  function metadata(contract) {
    return {
      organization,
      contractId:contract.id,
      contractName:contract.title || "",
      contractor:contract.party || contract.share?.name || "",
      directorGeneralSigned:contract.dgSignature ? "Yes, " + format(contract.dgSignature.time) : "Not available",
      counterpartySigned:contract.counterpartySignature ? "Yes, " + format(contract.counterpartySignature.time) : "Not available"
    };
  }
  function render(container, contract) {
    container.querySelector(".contract-qr-panel")?.remove();
    if (!contract || !(contract.qrIssuedAt || contract.share?.state === "Counterparty Approved" || contract.dgSignature)) return;
    const data = metadata(contract);
    const panel = document.createElement("section"); panel.className = "contract-qr-panel";
    const title = document.createElement("h3"); title.textContent = "Contract metadata";
    const layout = document.createElement("div"); layout.className = "contract-qr-layout";
    const qr = document.createElement("div"); qr.className = "contract-qr-code";
    const details = document.createElement("dl"); details.className = "contract-qr-details";
    for (const [label,value] of [["Organization",data.organization],["Contract ID",data.contractId],
      ["Contract Name",data.contractName],["Contractor",data.contractor],
      ["Director General signed",data.directorGeneralSigned],["Counterparty signed",data.counterpartySigned]]) {
      const row = document.createElement("div");
      const term = document.createElement("dt"); term.textContent = label;
      const description = document.createElement("dd"); description.textContent = value;
      row.append(term,description); details.append(row);
    }
    layout.append(qr,details); panel.append(title,layout); container.append(panel);
    if (contract.seal?.time) {
      const seal = document.createElement("p"); seal.className = "contract-qr-seal";
      seal.textContent = "FNRC e-SEAL applied on " + format(contract.seal.time);
      panel.append(seal);
    }
    const payload = [
      "Org: " + data.organization,
      "ID: " + data.contractId,
      "Name: " + data.contractName,
      "Contractor: " + data.contractor,
      "DG signed: " + data.directorGeneralSigned,
      "Counterparty signed: " + data.counterpartySigned
    ].join("\n").replace(/[‐‑‒–—]/g,"-").replace(/[‘’]/g,"'").replace(/[“”]/g,'"');
    qr.dataset.metadata = JSON.stringify(data);
    if (typeof QRCode === "function") {
      try { new QRCode(qr,{text:payload,width:150,height:150,colorDark:"#122e20",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.L}); }
      catch { qr.replaceChildren(); qr.textContent = "QR unavailable"; }
    }
  }
  window.FNRCContractQR = {metadata,render,format};
})();
