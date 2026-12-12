// Source-labelled catalogue, local demo booking state and opt-in report saving.
const familyPatterns={
  ac:/\bac\b|air.?condition|not cooling/i,
  cleaning:/deep clean|home clean|apartment clean|bathroom clean|clean (my|the) (home|house|bathroom|flat)|bathroom only/i,
  pest:/pest|cockroach|roaches|termites|bed bugs/i,
  women_grooming:/threading|women.s salon|eyebrow/i,
  women_spa:/women.s spa|massage for women|women.s massage|stress relief swedish/i,
  men_grooming:/haircut|hair cut|men.s salon|beard trim/i,
  men_massage:/massage for men|men.s massage|male massage|sublime swedish/i,
  electrician:/electrician|switchboard|electrical|ceiling fan|\b(?:light switch|socket|power outlet)\b/i,
  plumber:/\bplumb\w*|\btaps?\b|\bfaucets?\b|\bdrains?\b|\btoilet\b.*(?:flush|leak|clog|block)|(?:leak|clog|block)\w*.*\b(?:pipes?|sink|toilet)\b/i,
  carpenter:/carpenter|wall shelf|shelf installation/i,
  painting:/paint(ing)?|repaint/i,
  waterproofing:/waterproof|wall seepage|damp wall/i,
  wall_panels:/wall panels?|statement wall/i
};
function familyMatches(text){
  const matches=Object.entries(familyPatterns).filter(([id,p])=>p.test(text)).map(([id])=>id);
  if(/wash(er|ing machine)|laundry/i.test(text))matches.push("washer");
  if(/purifier|reverse osmosis|\bro\b/i.test(text))matches.push("purifier");
  return matches;
}
function familyCategorySupported(id){return ["washer","purifier",...Object.keys(familyPatterns)].includes(id);}
function explicitFamilyRequest(category,text){
  const tests={
    ac:/\brepair\b|not cooling|stopped cooling|not working|fault/i,
    cleaning:/deep clean|home clean|apartment clean|clean (my|the) (home|house|flat)/i,
    pest:/pest control|cockroach|roaches|pest|bed bugs/i,
    women_grooming:/threading|eyebrow/i,
    women_spa:/massage|relaxation/i,
    men_grooming:/haircut|hair cut/i,
    men_massage:/massage/i,
    electrician:/consultation|repair|fix|switchboard|ceiling fan|not working|won.t work|broken|dead socket/i,
    plumber:/consultation|repair|fix|leak|drip|block|clog|overflow|won.t flush/i,
    carpenter:/wall.*shelf|shelf.*wall/i,
    painting:/paint|repaint/i, waterproofing:/waterproof|wall seepage|damp wall/i,wall_panels:/wall panels?|statement wall/i
  };
  return !!tests[category]?.test(text) && !/not sure|unsure|which service|medical|injury|pregnan|allergy|diagnos|pain relief/i.test(text);
}
let familyOptions=[], familyBooking=null;
async function loadFamilyOptions(){
  const response=await fetch("./family-catalogue.json");
  if(!response.ok)throw Error("Catalogue is unavailable.");
  familyOptions=await response.json();return familyOptions;
}
function familyModal(title,body,stage=""){
  openInAppModal('<article class="hub-report"><p class="hub-kicker">Demo service · no real booking</p><h2>'+escapeHtml(title)+'</h2>'+ (stage?'<p class="journey-step">'+escapeHtml(stage)+'</p>':'') +'<div id="familyBody"></div><button type="button" class="light" onclick="closeInAppModal()">Close</button></article>');
  $id("familyBody").append(body);
}
function familyButton(label,fn){
  const btn=document.createElement("button");btn.type="button";btn.className=/^(Back|Cancel|Leave|Close)/.test(label)?"light":"primary";btn.textContent=label;btn.onclick=fn;return btn;
}
function familyParagraph(text){const p=document.createElement("p");p.textContent=text;return p;}
function familyGroup(name){
  const body=document.createElement("div");
  familyOptions.filter(x=>x.family===name).forEach(option=>{const button=familyButton(option.title,()=>openFamilyOption(option.id));button.className="hub-row";body.append(button);});
  familyModal(name,body);
}
async function openFamilyOption(id,installation=false){
  try{if(!familyOptions.length)await loadFamilyOptions();}catch{showToast("Catalogue unavailable. Try again.");return;}
  const option=familyOptions.find(x=>x.id===id);if(!option){showToast("No matching reference option.");return;}
  const body=document.createElement("div"),source=document.createElement("a");
  source.href=option.url;source.target="_blank";source.rel="noopener noreferrer";source.textContent="UC listing reference · "+option.city+" · checked "+option.checked;
  body.append(familyParagraph(option.scope),familyParagraph(option.scope_basis),source,
    familyParagraph("No actual booking, payment or professional allocation will occur."),
    familyButton("Preview demonstration booking",()=>familyPreview(option,installation)),
    familyButton("Back to service family",()=>familyGroup(option.family)));
  familyModal(option.title,body,"1 of 4 · Service details");
}
function familyPreview(option,installation){
  const body=document.createElement("div");
  body.append(familyParagraph("Preview only · "+option.title+(installation?" · Installation enquiry":"")),
    familyParagraph("Confirm only to create a fictional local demonstration reference."),
    familyButton("Confirm demonstration",()=>{
      familyBooking={id:crypto.randomUUID(),option,installation,stage:"confirmed"};
      familyConfirmed();
    }),familyButton("Cancel preview",()=>openFamilyOption(option.id,installation)));
  familyModal("Demonstration booking",body,"2 of 4 · Review booking");
}
function familyConfirmed(){
  const booking=familyBooking;if(!booking)return;
  const body=document.createElement("div");
  body.append(familyParagraph("Demo reference · "+booking.id.slice(0,8)),
    familyParagraph("No service has been reserved."),
    familyButton("Simulate completed visit",()=>{
      if(booking.stage==="confirmed"){booking.stage="completed";booking.date=today();}
      familyCompletion(booking);
    }));
  familyModal("Demonstration confirmed",body,"3 of 4 · Demo confirmed");
}
function familyCompletion(booking){
  const body=document.createElement("div");
  body.append(familyParagraph("Simulated in-app notice · Your fictional service report is ready."),
    familyButton("Review digital report",()=>familyReport(booking)));
  familyModal("Visit completed · demo",body,"4 of 4 · Simulated completion");
}
function familyReportFields(option,installation){
  const unknown="Not documented in this demonstration.";
  const common={"Service performed":option.title};
  if(installation)return {...common,"Visit stage":"Installation scope enquiry only","Completed installation":"Not confirmed","Materials":unknown};
  if(option.kind==="personal")return {...common,"Service preference":unknown,"After-care instructions":unknown};
  if(option.id==="cleaning")return {...common,"Areas cleaned":"Agreed rooms (fictional); exact areas unknown","Surfaces and exclusions":unknown};
  if(option.id==="pest")return {...common,"Treatment area":"Kitchen and bathroom (fictional)","Provider precautions":unknown,"Follow-up window":unknown};
  if(option.kind==="project")return {...common,"Project stage":"Consultation only","Materials applied":"No application recorded","Provider terms":unknown};
  if(option.kind==="space")return {...common,"Fixture or area":unknown,"Work scope":option.scope,"Materials":unknown};
  return {...common,"Asset and model":unknown,"Reported issue":unknown,"Parts and replacement reason":unknown};
}
function familyReport(booking){
  if(booking.stage!=="completed")return;
  const option=booking.option,body=document.createElement("div");
  const saved=Object.values(state.appliances).find(p=>p.records.some(r=>r.id===booking.id));
  const work=booking.installation?"Installation enquiry assessed in the demonstration; completed installation not documented.":option.work;
  const fields=familyReportFields(option,booking.installation);
  const details=document.createElement("dl");details.className="report-spec";
  Object.entries(fields).forEach(([key,value])=>{const item=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=key;dd.textContent=value;item.append(dt,dd);details.append(item);});
  const summary=document.createElement("section");summary.className="report-panel";
  summary.append(familyParagraph("Simulated visit · "+booking.date),familyParagraph("Work recorded"),familyParagraph(work));body.append(summary);
  const panel=document.createElement("section");panel.className="report-panel";panel.append(familyParagraph("Service details"),details);body.append(panel);
  const next=document.createElement("section");next.className="report-panel";
  next.append(familyParagraph("Next steps"),familyParagraph("No documented maintenance interval. Choose a personal reminder only if useful."));
  if(option.kind!=="personal")next.append(familyParagraph("Warranty and materials not documented."));
  next.append(familyParagraph("No actual UC transaction or retention event."));body.append(next);
  if(saved){body.append(familyButton("View saved history",()=>navigateTo("history",saved.id)));}
  else {
    const label=document.createElement("label"),select=document.createElement("select");
    label.textContent="Save to a care item (optional) ";
    const newOption=document.createElement("option");newOption.value="";newOption.textContent="Create a new care item";select.append(newOption);
    Object.values(state.appliances).filter(p=>p.category===option.id).forEach(p=>{
      const o=document.createElement("option");o.value=p.id;o.textContent=p.name;select.append(o);
    });
    label.append(select);body.append(label,familyParagraph("Saved information is visible to anyone using this browser profile."));
    body.append(familyButton("Confirm and save report",()=>{
      let profileId;
      if(commit(data=>{
        const existing=Object.values(data.appliances).find(p=>p.records.some(r=>r.id===booking.id));
        if(existing){profileId=existing.id;return;}
        let p=data.appliances[select.value];
        if(select.value && (!p||p.category!==option.id))throw Error("Invalid subject");
        if(!p){const id=crypto.randomUUID();p={id,name:option.title+" · "+booking.id.slice(0,8),category:option.id,kind:option.kind,records:[]};data.appliances[id]=p;}
        profileId=p.id;p.records.push({id:booking.id,date:booking.date,source:"Simulated report",workPerformed:work,partsRecorded:"Not documented.",warrantyFlag:"Not documented.",notes:"Fictional visit. No scheduled interval documented.",details:{category:option.title,reference:"Demo professional "+booking.id.slice(0,8),guidance:"No documented interval.",fields},catalogueId:option.id});
      })){showToast("Demo report saved.");navigateTo("history",profileId);}
    }),familyButton("Leave without saving",()=>closeInAppModal()));
  }
  familyModal(option.title+" · digital report",body,"Report ready · optional save");
}
document.addEventListener("DOMContentLoaded",async()=>{
  const root=$id("familyServices");if(!root)return;
  root.textContent="Loading service catalogue…";
  try{
    await loadFamilyOptions();root.replaceChildren();
    const visual=["repair","clean","person","person","install","layers"];
    [...new Set(familyOptions.map(x=>x.family))].forEach((name,i)=>{
      const btn=familyButton(name,()=>familyGroup(name));btn.className="family-tile";
      const mark=node("i","");mark.className="round purple";mark.append(icon(visual[i]));
      btn.replaceChildren(mark,node("strong",name));root.append(btn);
    });
  }catch{root.textContent="Service catalogue unavailable. Reload the page to retry.";}
});
