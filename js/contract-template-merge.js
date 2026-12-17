(() => {
  "use strict";
  function render(request, template, templateId, options) {
    const asPlaceholders = Boolean(options && options.asPlaceholders);
    const values = (request && request.values) || {};
    const party = asPlaceholders ? "" : (request?.party || values["Company legal name"] || values["Crusher or company name"] || values["Employee name as per passport"] || "");
    const covered = new Set(["Contract Title"]);
    const root = document.createElement("div");
    const heading = document.createElement("h2");
    heading.textContent = asPlaceholders ? "{{Contract Title}}" : (values["Contract Title"] || request?.type || "Contract Draft");
    root.append(heading);
    function fieldVal(field) {
      return asPlaceholders ? "{{" + field + "}}" : values[field];
    }
    function put(text, pattern, replacement, field) {
      if (replacement == null || replacement === "") return text;
      if (!pattern.test(text)) return text;
      if (field) covered.add(field);
      return text.replace(pattern,String(replacement));
    }
    function money(field) {
      if (asPlaceholders) return "{{" + field + "}}";
      const value = values[field];
      return value == null || value === "" ? "" : "AED "+Number(value).toLocaleString("en-US",{maximumFractionDigits:2});
    }
    function payment(number) {
      if (asPlaceholders) return ["Payment "+number+" (AED)", "{{Payment "+number+" (AED)}}"];
      const key = Object.keys(values).find(name => name.startsWith("Payment "+number) && name.endsWith("(AED)"));
      return key ? [key,money(key)] : [null,""];
    }
    function merge(text,index) {
      if (templateId === "employment-standard") {
        if (index===14) {
          text=put(text,/\(Employee.s name as it appears in their passport\)/,asPlaceholders ? "{{Employee name as per passport}}" : (values["Employee name as per passport"] || party),"Employee name as per passport");
          text=put(text,/of \(…+\) national/,fieldVal("Nationality") ? "of "+fieldVal("Nationality")+" nationality" : "","Nationality");
          text=put(text,/passport number …+/,fieldVal("Passport number") ? "passport number "+fieldVal("Passport number") : "","Passport number");
          text=put(text,/ID number \.{5,}/,fieldVal("Emirates ID") ? "ID number "+fieldVal("Emirates ID") : "","Emirates ID");
          text=put(text,/phone number \.{5,}/,fieldVal("Mobile number") ? "phone number "+fieldVal("Mobile number") : "","Mobile number");
          text=put(text,/phone number: \.{5,}/,fieldVal("Secondary phone") ? "phone number: "+fieldVal("Secondary phone") : "","Secondary phone");
          text=put(text,/email address \.{5,}/,fieldVal("Email address") ? "email address "+fieldVal("Email address") : "","Email address");
        }
        if (index===47) {
          text=put(text,/shall be \.{5,}/,fieldVal("Job title") ? "shall be "+fieldVal("Job title") : "","Job title");
          text=put(text,/within the \.{5,} section/,fieldVal("Section") ? "within the "+fieldVal("Section")+" section" : "","Section");
          text=put(text,/under the \.{5,} department/,fieldVal("Department") ? "under the "+fieldVal("Department")+" department" : "","Department");
        }
        if (index===50) text=put(text,/=\s*\.{5,}/,money("Total monthly salary (AED)") ? "= "+money("Total monthly salary (AED)") : "","Total monthly salary (AED)");
        if (index===55) text=put(text,/Total Monthly Salary = \.{5,}/,money("Total monthly salary (AED)") ? "Total Monthly Salary = "+money("Total monthly salary (AED)") : "","Total monthly salary (AED)");
        if (index===56) text=put(text,/Basic Salary:/,money("Basic salary (AED)") ? "Basic Salary: "+money("Basic salary (AED)")+". " : "","Basic salary (AED)");
        if (index===57) text=put(text,/An amount of \.{5,}/,money("Total allowances (AED)") ? "An amount of "+money("Total allowances (AED)") : "","Total allowances (AED)");
        if (index===76 && (asPlaceholders || (values["Working day from"] && values["Working day to"]))) {
          text=put(text,/from \[…+\] to \[…+\]/,"from "+fieldVal("Working day from")+" to "+fieldVal("Working day to"));
          covered.add("Working day from"); covered.add("Working day to");
        }
      }
      if (templateId==="asphalt-standard") {
        if (index===12) {
          text=put(text,/M\/s: \*\*\*/,asPlaceholders ? "M/s: {{Company legal name}}" : (party ? "M/s: "+party : ""),"Company legal name");
          text=put(text,/Address: \*\*\*/,fieldVal("Company address") ? "Address: "+fieldVal("Company address") : "","Company address");
          text=put(text,/Office No\. \*\*\*/,fieldVal("Office number") ? "Office No. "+fieldVal("Office number") : "","Office number");
          text=put(text,/Commercial License No\. \*\*\*/,fieldVal("Commercial license number") ? "Commercial License No. "+fieldVal("Commercial license number") : "","Commercial license number");
          text=put(text,/phone number: 05\* \*\*/,fieldVal("Telephone") ? "phone number: "+fieldVal("Telephone") : "","Telephone");
          text=put(text,/Mr\. \*\*\*/,fieldVal("Representative name") ? "Mr. "+fieldVal("Representative name") : "","Representative name");
        }
        if (index===30) {
          text=put(text,/road leading to the\*\*\*/,fieldVal("Road name or destination") ? "road leading to "+fieldVal("Road name or destination") : "","Road name or destination");
          text=put(text,/in the \*\*\* area/,fieldVal("Project area") ? "in the "+fieldVal("Project area")+" area" : "","Project area");
          text=put(text,/length of \*\* km/,fieldVal("Road length (km)") ? "length of "+fieldVal("Road length (km)")+" km" : "","Road length (km)");
        }
        const quantities={32:"Road cutting area",34:"Backfilling area",36:"Leveling area (m²)",38:"Rainwater concrete paving area"};
        if (quantities[index]) text=put(text,/\*{2,4}(?=\s*(?:square\s+)?meters?)/,fieldVal(quantities[index]),quantities[index]);
        if (index===72) text=put(text,/\(\*\*\*\)/,money("Total value including VAT (AED)") ? "("+money("Total value including VAT (AED)")+")" : "","Total value including VAT (AED)");
        const installments={74:1,76:2,78:3,80:4,82:5,84:6};
        if (installments[index]) {
          const [field,amount]=payment(installments[index]);
          text=put(text,/\([^)]*\)/,amount ? "("+amount+")" : "",field);
        }
      }
      if (templateId==="construction-standard") {
        if (index===11) {
          text=put(text,/\[Name of Entity\/Company\]/,asPlaceholders ? "{{Company legal name}}" : party,"Company legal name");
          text=put(text,/Commercial License No\. \[Number\]/,fieldVal("Commercial license number") ? "Commercial License No. "+fieldVal("Commercial license number") : "","Commercial license number");
          text=put(text,/\[Issuing Authority\]/,fieldVal("License issuing authority"),"License issuing authority");
          text=put(text,/\[Area\]/,fieldVal("Company area"),"Company area");
          text=put(text,/\[Street Name\]/,fieldVal("Street name"),"Street name");
          text=put(text,/P\.O\. Box \[Number\]/,fieldVal("PO box") ? "P.O. Box "+fieldVal("PO box") : "","PO box");
          text=put(text,/Telephone: \[Number\]/,fieldVal("Telephone") ? "Telephone: "+fieldVal("Telephone") : "","Telephone");
          text=put(text,/\[Name\]/,fieldVal("Representative name"),"Representative name");
          text=put(text,/\[Nationality\]/,fieldVal("Representative nationality"),"Representative nationality");
          text=put(text,/\[Job Title\/Position\]/,fieldVal("Representative designation"),"Representative designation");
        }
        if (index===69) text=put(text,/at the >> Service Center/,fieldVal("Service center name") ? "at the "+fieldVal("Service center name")+" Service Center" : "","Service center name");
        if (index===124) text=put(text,/\(\.\. Dirhams\)/,money("Total value including VAT (AED)") ? "("+money("Total value including VAT (AED)")+")" : "","Total value including VAT (AED)");
        if (index>=135 && index<=142) {
          const names={135:1,136:2,137:3,138:4,139:5,140:6,142:7};
          if (names[index]) { const [field,amount]=payment(names[index]); text=put(text,/\([^)]*Dirhams\)/,amount ? "("+amount+")" : "",field); }
        }
      }
      if (templateId==="consultancy-standard") {
        if (index===12) {
          for (const [placeholder,field,value] of [
            [/\[Company Name\]/,"Company legal name",asPlaceholders ? "{{Company legal name}}" : party],
            [/\[License Number\]/,"Commercial license number",fieldVal("Commercial license number")],
            [/\[Issuing Authority\]/,"License issuing authority",fieldVal("License issuing authority")],
            [/\[Address\]/,"Registered address",fieldVal("Registered address")],
            [/\[Email Address\]/,"Email address",fieldVal("Email address")]
          ]) text=put(text,placeholder,value,field);
          text=put(text,/telephone number 05\[Number\]/,fieldVal("Telephone") ? "telephone number "+fieldVal("Telephone") : "","Telephone");
          text=put(text,/\[Name\]/,fieldVal("Representative name"),"Representative name");
          text=put(text,/\[Nationality\]/,fieldVal("Representative nationality"),"Representative nationality");
          text=put(text,/\[Position\/Title\]/,fieldVal("Representative designation"),"Representative designation");
        }
        if (index===18) text=put(text,/\[Location\]/,fieldVal("Project location"),"Project location");
        if (index===111) text=put(text,/\[Contract Value\]/,money("Total value including VAT (AED)"),"Total value including VAT (AED)");
        if (index>=120 && index<=124) {
          const [field,amount]=payment(index-119);
          text=put(text,/\(installment value\)/,amount ? "("+amount+")" : "",field);
        }
      }
      if (templateId==="site-standard" && index===12) {
        text=put(text,/M\/s ,,,,:,/,asPlaceholders ? "M/s {{Crusher or company name}}," : (party ? "M/s "+party+"," : ""),"Crusher or company name");
        const address=asPlaceholders ? "{{Company emirate}}, {{Company address or locality}}, {{Company district}}" : [values["Company emirate"],values["Company address or locality"],values["Company district"]].filter(Boolean).join(", ");
        text=put(text,/Address; Emirate of ,,,, Address: Emirate of \.\. – ,,, District \(\.\.\.\)/,address ? "Address: "+address : "");
        if (address) for (const field of ["Company emirate","Company address or locality","Company district"]) if (asPlaceholders || values[field]) covered.add(field);
        text=put(text,/Mobile number: \.{4}/,fieldVal("Mobile number") ? "Mobile number: "+fieldVal("Mobile number") : "","Mobile number");
        text=put(text,/Email the company/,fieldVal("Email") ? "Email: "+fieldVal("Email")+"; the company" : "","Email");
        text=put(text,/Mr \.{4} ,,,,/,fieldVal("Representative name") ? "Mr "+fieldVal("Representative name")+"." : "","Representative name");
      }
      return text;
    }
    const anchors={
      "employment-standard":{party:14,project:47,duration:36,finance:57,work:76},
      "asphalt-standard":{party:12,project:38,duration:66,finance:84},
      "construction-standard":{party:11,project:77,duration:156,finance:142},
      "consultancy-standard":{party:12,project:60,duration:130,finance:124},
      "site-standard":{party:12,project:20,duration:47,finance:107}
    }[templateId];
    function groupFor(name) {
      if (request?.type==="Employment Agreement") {
        if (/salary|allowance/i.test(name)) return "finance";
        if (/working day/i.test(name)) return "work";
        if (/duration|expiry|start date|end date/i.test(name)) return "duration";
        if (/employee|passport|nationality|emirates id|email|phone|mobile/i.test(name)) return "party";
        return "project";
      }
      if (/value|payment|fee|vat|guarantee|cost|price|installment/i.test(name)) return "finance";
      if (/duration|permit issue|end date|expiry/i.test(name)) return "duration";
      if (/company|license|representative|telephone|office|address|nationality|emirates id|email|mobile|crusher/i.test(name)) return "party";
      return "project";
    }
    const grouped={party:[],project:[],duration:[],finance:[],work:[]};
    if (!asPlaceholders) {
      for (const [name,value] of Object.entries(values)) {
        if (value==null || value==="" || Array.isArray(value) || (typeof Blob!=="undefined" && value instanceof Blob) ||
          ["Contract Title","Remarks","Drafting notes","Request source","Requesting department"].includes(name)) continue;
        grouped[groupFor(name)].push([name,String(value)]);
      }
    }
    template.paragraphs.forEach((paragraph,zeroIndex) => {
      const index=zeroIndex+1;
      const element=document.createElement(paragraph.heading ? "h3" : "p");
      element.dir=paragraph.dir;
      element.textContent=merge(paragraph.text,index);
      root.append(element);
      if (asPlaceholders || !anchors) return;
      for (const [group,anchor] of Object.entries(anchors)) {
        if (anchor!==index) continue;
        for (const [name,value] of grouped[group]) {
          if (covered.has(name)) continue;
          const line=document.createElement("p");
          line.className="merged-contract-value";
          const label=document.createElement("strong");
          label.textContent=name+": ";
          line.append(label,document.createTextNode(value));
          root.append(line);
          covered.add(name);
        }
      }
    });
    return root.innerHTML;
  }
  function mergeCustomHtml(request, html) {
    const values = request?.values || {};
    const party = request?.party || values["Company legal name"] || values["Crusher or company name"] || values["Employee name as per passport"] || "";
    const nowFormatted = new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(new Date());
    const lookup = new Map();
    const putKey = (k, v) => {
      if (v == null || v === "" || Array.isArray(v) || v instanceof Blob) return;
      const formatted = /\(AED\)\s*$/i.test(k) && !Number.isNaN(Number(v)) ? "AED "+Number(v).toLocaleString("en-US",{maximumFractionDigits:2}) : String(v);
      lookup.set(k.toLowerCase(), formatted);
    };
    putKey("Contract Title", values["Contract Title"] || values["Request title"] || (party ? request.type+" - "+party : request.type));
    putKey("Request ID", request?.id);
    putKey("Current Date", nowFormatted);
    if (party) {
      putKey("Employee name as per passport", party);
      putKey("Company legal name", party);
      putKey("Crusher or company name", party);
    }
    for (const [k, v] of Object.entries(values)) {
      putKey(k, v);
      if (/^Payment\s+\d+/i.test(k) && /\(AED\)$/i.test(k)) {
        const num = k.match(/^Payment\s+(\d+)/i)?.[1];
        if (num) putKey("Payment "+num+" (AED)", v);
      }
    }
    const doc = new DOMParser().parseFromString(String(html || ""), "text/html").body;
    const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const textNode of nodes) {
      textNode.textContent = textNode.textContent.replace(/\{\{([^}]+)\}\}/g, (_, token) => {
        const key = token.trim().toLowerCase();
        return lookup.has(key) ? lookup.get(key) : "—";
      });
    }
    return doc.innerHTML;
  }
  window.FNRCContractTemplateMerge=render;
  window.FNRCContractTemplateMergeHtml=mergeCustomHtml;
  window.FNRCContractTemplatePlaceholderHtml=(template, templateId) => render(null, template, templateId, { asPlaceholders: true });
})();
