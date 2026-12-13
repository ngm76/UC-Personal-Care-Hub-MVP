// Source-labelled catalogue, local demo booking state and opt-in report saving.
const familyPatterns={
  ac:/\bac\b|air.?condition|not cooling/i,
  cleaning:/deep clean|home clean|apartment clean|bathroom clean|clean (my|the) (home|house|bathroom|flat)|bathroom only/i,
  pest:/pest|cockroach|roaches|termites|bed bugs/i,
  women_grooming:/threading|women.s salon|eyebrow/i,
  women_spa:/women.s spa|massage for women|women.s massage|stress relief swedish/i,
  men_grooming:/haircut|hair cut|men.s salon|beard trim/i,
  men_massage:/massage for men|men.s massage|male massage|sublime swedish/i,
  electrician:/electrician|switchboard|electrical|\b(?:fans?|light switch|socket|power outlet)\b/i,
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
function familyCategorySupported(id){return ["washer","purifier",...Object.keys(familyPatterns)].includes(id)||familyOptions.some(o=>o.id===id);}
function explicitFamilyRequest(category,text){
  const tests={
    ac:/\brepair\b|not cooling|isn.t cooling|stopped cooling|no longer cooling|no cooling|blowing warm air|not working|fault|noise|noisy/i,
    cleaning:/deep clean|home clean|apartment clean|clean (my|the) (home|house|flat)/i,
    pest:/pest control|cockroach|roaches|pest|bed bugs/i,
    women_grooming:/threading|eyebrow/i,
    women_spa:/massage|relaxation/i,
    men_grooming:/haircut|hair cut/i,
    men_massage:/massage/i,
    electrician:/consultation|repair|fix|switchboard|not working|won.t (?:work|turn on|start)|doesn.t (?:work|turn on|start)|broken|dead socket|\b(?:install|fit|mount|replace)\w*\b.*\bfan\b|\bfan\b.*(?:noise|noisy|rattl|squeak|squeal|buzz|hum|wobbl|install|fit|replace)/i,
    plumber:/consultation|repair|fix|leak|drip|block|clog|overflow|won.t flush|not working|broken|replac(?:e|ing|ement)/i,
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
  const stageNumber=Number(stage[0])|| (stage?4:0);
  openInAppModal('<article class="hub-report family-sheet"><h2>'+escapeHtml(title)+'</h2>'+ (stage?'<div class="journey-progress" aria-label="Progress '+stageNumber+' of 4">'+[1,2,3,4].map(n=>'<span class="'+(n<=stageNumber?'done':'')+'"></span>').join("")+'</div><p class="journey-step">'+escapeHtml(stage)+'</p>':'') +'<div id="familyBody"></div></article>');
  $id("familyBody").append(body);
}
function familyButton(label,fn){
  const btn=document.createElement("button");btn.type="button";btn.className=/^(Back|Cancel|Leave|Close)/.test(label)?"light":"primary";btn.textContent=label;btn.onclick=fn;return btn;
}
function familyParagraph(text){const p=document.createElement("p");p.textContent=text;return p;}
// Public catalogue navigation uses the verified snapshot URL only, never model text.
function serviceCatalogueLink(option){
  if(!option||!option.url)return null;
  let url;try{url=new URL(option.url);}catch{return null;}
  if(url.protocol!=="https:"||url.hostname!=="www.urbancompany.com"||url.username||url.password||url.port)return null;
  const a=document.createElement("a");a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";
  a.className="service-catalogue-link";a.textContent="View on Urban Company ↗";a.setAttribute("aria-label","View "+option.title+" on Urban Company (opens in a new tab)");
  return a;
}
function serviceCataloguePanel(option){
  const panel=document.createElement("div");panel.className="service-catalogue-panel";
  const link=serviceCatalogueLink(option);
  if(link)panel.append(link,familyParagraph("Official service page · "+option.city+" reference. Confirm local availability and scope."));
  return panel;
}
function familyGroup(name){
  const body=document.createElement("div");
  familyOptions.filter(x=>x.family===name).forEach(option=>{const button=familyButton(option.title,()=>openFamilyOption(option.id));button.className="hub-row";body.append(button);});
  familyModal(name,body);
}
function compatibleProfiles(id){return Object.values(state.appliances).filter(p=>(p.category||categoryOf(p.name))===id);}
function applicablePreferences(option){
  const personal=option.kind==="personal";
  return ["Morning","Afternoon","Explain options first",...(personal?["Fragrance-free products"]:[])].filter(v=>state.personalCarePreferences.includes(v));
}
function preferenceChoices(option,body,selected=[]){
  const choices=applicablePreferences(option),boxes=[];
  if(!choices.length)return boxes;
  const section=document.createElement("section");section.className="report-panel";
  section.append(familyParagraph("Use saved preferences for this visit?"),familyParagraph("Optional · stays on this device. Not a provider commitment."));
  choices.forEach(value=>{const label=document.createElement("label"),box=document.createElement("input");box.type="checkbox";box.checked=selected.includes(value);box.value=value;label.append(box,document.createTextNode(value));section.append(label);boxes.push(box);});
  body.append(section);return boxes;
}
// Reusable draft controls for the existing care-item reminder date. No new storage.
function careReminderControls(body,initial={},getProfile=()=>null){
  const panel=document.createElement("section");panel.className="report-panel care-reminder-panel";
  const toggle=document.createElement("input");toggle.type="checkbox";toggle.className="care-reminder-toggle";toggle.checked=initial.enabled===true;
  const title=document.createElement("label");title.className="care-reminder-heading";title.append(toggle,document.createTextNode(" Set a care reminder"));
  const fields=document.createElement("div");fields.className="care-reminder-fields";
  const note=familyParagraph("Choose your own date to check whether care is needed. These intervals are not medical or technical recommendations. No recurring booking or push notification.");
  const intervalLabel=document.createElement("label"),interval=document.createElement("select");interval.className="care-reminder-interval";intervalLabel.textContent="Remind me in";
  for(const [value,label] of [["","Choose an interval"],["3","3 months"],["6","6 months"],["12","12 months"],["custom","Custom date"]]){
    const o=document.createElement("option");o.value=value;o.textContent=label;interval.append(o);
  }
  const dateLabel=document.createElement("label"),date=document.createElement("input");date.type="date";date.className="care-reminder-date";date.min=today();dateLabel.textContent="Reminder date";dateLabel.append(date);intervalLabel.append(interval);
  const destination=familyParagraph("");destination.className="care-reminder-destination";
  interval.value=initial.interval||"";date.value=initial.date||"";
  function sync(){
    fields.hidden=!toggle.checked;interval.disabled=!toggle.checked;date.disabled=!toggle.checked||interval.value!=="custom";
    dateLabel.hidden=!interval.value;
    const p=getProfile();
    destination.textContent=p?"Linked to "+careName(p)+(p.reminder?" · replaces existing reminder on "+p.reminder+" only if you confirm.":"."):"Choose a care item at booking review, or save this report to a care item to keep the reminder.";
  }
  interval.onchange=()=>{date.value=interval.value==="custom"?"":reminderDateAfterMonths(Number(interval.value));sync();};
  toggle.onchange=sync;fields.append(note,intervalLabel,dateLabel,destination);panel.append(title,fields);body.append(panel);sync();
  return {sync,draft:()=>({enabled:toggle.checked,interval:interval.value,date:date.value}),read(){
    if(!toggle.checked)return {enabled:false};
    if(!interval.value||!futureCareDate(date.value)){showToast("Choose a reminder interval or a valid date today or later.","error");return null;}
    return {enabled:true,interval:interval.value,date:date.value};
  }};
}
async function openFamilyOption(id,installation=false,context={}){
  const fromPlan=context.profileId&&state.appliances[context.profileId];
  if(context.profileId&&(!fromPlan||(fromPlan.category||categoryOf(fromPlan.name))!==id)){showToast("This care item no longer matches the service.");return;}
  try{if(!familyOptions.length)await loadFamilyOptions();}catch{showToast("Catalogue unavailable. Try again.");return;}
  const option=familyOptions.find(x=>x.id===id);if(!option){showToast("No matching reference option.");return;}
  const body=document.createElement("div");
  const reference=document.createElement("details"),referenceTitle=document.createElement("summary");referenceTitle.textContent="Service reference and limits";reference.append(referenceTitle,familyParagraph(option.scope_basis),...option.supported_tasks.map(v=>familyParagraph("Supported scope · "+v)),...option.exclusions.map(v=>familyParagraph("Limits · "+v)),familyParagraph("Official reference checked "+option.checked));
  body.append(familyParagraph(option.scope),serviceCataloguePanel(option),reference);
  const prefs=preferenceChoices(option,body,context.preferences||[]);
  const reminder=careReminderControls(body,context.reminder,()=>fromPlan);
  if(fromPlan)body.append(familyParagraph("Care item: "+careName(fromPlan)+(futureCareDate(fromPlan.planDate)?" · tentative date "+fromPlan.planDate:"")));
  body.append(familyButton("Preview demonstration booking",()=>{const draft=reminder.read();if(draft)familyPreview(option,installation,{...context,reminder:draft,preferences:prefs.filter(b=>b.checked).map(b=>b.value)});}),
    familyButton("Back to service family",()=>familyGroup(option.family)));
  familyModal(option.title,body,"1 of 4 · Service details");
}
function familyPreview(option,installation,context={}){
  const body=document.createElement("div"),label=document.createElement("label"),select=document.createElement("select");
  body.append(familyParagraph(option.title+(installation&&["washer","purifier"].includes(option.id)?" · Installation enquiry":"")),
    familyParagraph("Demo only · no real appointment or payment."),serviceCataloguePanel(option));
  label.textContent="Care item (optional)";const none=document.createElement("option");none.value="";none.textContent="No saved care item";select.append(none);
  compatibleProfiles(option.id).forEach(p=>{const o=document.createElement("option");o.value=p.id;o.textContent=careName(p);select.append(o);});
  select.value=context.profileId||"";label.append(select);body.append(label);
  const proPanel=document.createElement("div");body.append(proPanel);
  let proBox=null;
  function updateProfessional(){
    proPanel.replaceChildren();proBox=null;
    const p=state.appliances[select.value];
    if(futureCareDate(p?.planDate))proPanel.append(familyParagraph("Tentative date: "+p.planDate+" (not reserved)"));
    if(p?.preferredPro && p.records.some(r=>r.details?.reference===p.preferredPro)){
      const label=document.createElement("label");proBox=document.createElement("input");proBox.type="checkbox";proBox.id="bookingPreferredPro";
      proBox.checked=context.profileId===p.id&&context.preferredPro===p.preferredPro;
      label.append(proBox,document.createTextNode(" Request previous professional (optional)"));
      proPanel.append(label,familyParagraph("No professional has been allocated; availability is unknown."));
    }
  }
  select.onchange=updateProfessional;updateProfessional();
  const edit=document.createElement("details"),editTitle=document.createElement("summary");editTitle.textContent="Edit preferences";edit.append(editTitle);
  const selectedPrefs=(context.preferences||[]).filter(v=>applicablePreferences(option).includes(v));
  const summary=familyParagraph(selectedPrefs.length?"Preferences: "+selectedPrefs.join(", "):"No preferences selected");
  body.append(summary);
  const prefs=preferenceChoices(option,edit,selectedPrefs);
  if(prefs.length){body.append(edit);prefs.forEach(box=>box.addEventListener("change",()=>{const values=prefs.filter(b=>b.checked).map(b=>b.value);summary.textContent=values.length?"Preferences: "+values.join(", "):"No preferences selected";}));}
  const reminder=careReminderControls(body,context.reminder,()=>state.appliances[select.value]);
  select.addEventListener("change",reminder.sync);
  body.append(familyButton("Confirm demonstration",()=>{
      const p=compatibleProfiles(option.id).find(p=>p.id===select.value);
      const draft=reminder.read();if(!draft)return;
      const requested=proBox?.checked&&p?.records.some(r=>r.details?.reference===p.preferredPro)?p.preferredPro:"";
      // Commit only on explicit confirmation with an existing compatible care item.
      if(draft.enabled&&p&&!commit(data=>setCareReminder(data,p.id,draft.date)))return;
      if(draft.enabled&&p){render();renderHubOverview();}
      familyBooking={id:crypto.randomUUID(),option,installation,stage:"confirmed",profileId:p?.id||"",preferences:prefs.filter(b=>b.checked&&applicablePreferences(option).includes(b.value)).map(b=>b.value),preferredPro:requested,planDate:futureCareDate(p?.planDate)?p.planDate:"",reminder:draft,reminderSaved:!!(draft.enabled&&p)};
      familyConfirmed();
    }),familyButton("Back to service details",()=>{const draft=reminder.draft();openFamilyOption(option.id,installation,{profileId:select.value,preferences:prefs.filter(b=>b.checked).map(b=>b.value),preferredPro:proBox?.checked?state.appliances[select.value]?.preferredPro:"",reminder:draft});}));
  familyModal("Demonstration booking",body,"2 of 4 · Review booking");
}
function familyConfirmed(){
  const booking=familyBooking;if(!booking)return;
  const body=document.createElement("div");
  body.append(familyParagraph(booking.option.title),
    familyParagraph("No service has been reserved."),
    ...(booking.reminder?.enabled?[familyParagraph("Personal reminder · "+booking.reminder.date+(booking.reminderSaved?" (saved on this device; no notification)":" (not saved yet; save report to a care item)"))]:[]),
    ...(booking.planDate?[familyParagraph("Tentative date · "+booking.planDate+" (not reserved)")]:[]),
    ...(booking.preferredPro?[familyParagraph("Requested professional · previous professional (not allocated)")]:[]),
    ...(booking.preferences?.length?[familyParagraph("Applied preferences · "+booking.preferences.join(", ")+" (local demo only)")]:[]),
    familyButton("Simulate completed visit",()=>{
      if(booking.stage==="confirmed"){booking.stage="completed";booking.date=today();}
      familyCompletion(booking);
    }));
  familyModal("Demonstration confirmed",body,"3 of 4 · Demo confirmed");
}
function familyCompletion(booking){
  const body=document.createElement("div");
  body.append(familyParagraph("Your simulated service report is ready."),
    familyButton("Review digital report",()=>familyReport(booking)));
  familyModal("Visit completed · demo",body,"4 of 4 · Simulated completion");
}
// Fictional visit fixtures, not Urban Company warranty or catalogue claims.
const demoVisitFixtures={
  "ac": [
    "Cooling assessment; observed weak cooling during the fictional visit.",
    "Temperature difference was not recorded.",
    "No replacement recorded.",
    "Monitor whether weak cooling returns; request an assessment if it does."
  ],
  "washer": [
    "Observed the spin cycle during an assessment; no replacement performed.",
    "No unusual noise during the fictional check.",
    "No replacement recorded.",
    "Monitor for a return of unusual spin noise; no scheduled service required."
  ],
  "purifier": [
    "Assessed the purifier and observed outlet flow.",
    "Flow was observed; measured rate and model are unknown.",
    "No filter replacement recorded.",
    "Monitor for a change in outlet flow; check the original provider's instructions if flow declines."
  ],
  "cleaning": [
    "Cleaned agreed living-room and kitchen surfaces in this fictional visit.",
    "A marked area was noted; stain removal not confirmed.",
    "Cleaning supplies used; product names unknown.",
    "Review the marked area after normal use; arrange further cleaning only if genuinely needed."
  ],
  "pest": [
    "Treated the agreed kitchen and bathroom areas in this fictional visit.",
    "Treatment product and re-entry interval not recorded.",
    "Product unknown.",
    "Consult the original provider's product-specific precautions; do not infer a re-entry interval."
  ],
  "women_grooming": [
    "Eyebrow threading completed in the fictional visit.",
    "Requested eyebrow shape reviewed.",
    "Thread used; brand unknown.",
    "Keep the recorded shape preference for a later visit only if desired."
  ],
  "women_spa": [
    "Relaxation massage completed in the fictional visit.",
    "Comfort preference was discussed; no medical assessment.",
    "Product details not recorded.",
    "Review the recorded comfort preferences before a future optional session."
  ],
  "men_grooming": [
    "Haircut completed in the fictional visit.",
    "Short sides and longer top recorded as an illustrative finish.",
    "Product details unknown.",
    "Use the recorded finish as a reference if another haircut is wanted."
  ],
  "men_massage": [
    "Relaxation massage completed in the fictional visit.",
    "Pressure preference discussed; no medical outcome.",
    "Product details unknown.",
    "Review the recorded comfort preferences before a future optional session."
  ],
  "electrician": [
    "Visually assessed the electrical fixture in this fictional consultation; no repair performed.",
    "Reported issue reviewed; fixture details and cause unconfirmed.",
    "No parts fitted.",
    "If further work is needed, consult a qualified electrician; do not attempt electrical repair."
  ],
  "plumber": [
    "Inspected the kitchen tap during the fictional consultation; no repair performed.",
    "Drip observed at outlet; cause not confirmed.",
    "No parts fitted.",
    "Monitor whether the drip continues; contact the original provider for scope confirmation if needed."
  ],
  "carpenter": [
    "Mounted a wall shelf in this fictional installation.",
    "Shelf alignment checked; load rating not recorded.",
    "Mounting screws; specification unknown.",
    "Monitor for movement; stop using the shelf if loose and seek professional review."
  ],
  "painting": [
    "Reviewed the room walls during a fictional painting consultation.",
    "Surface marks noted; final scope and quote not recorded.",
    "No paint applied.",
    "Review proposed preparation and materials before deciding whether to proceed."
  ],
  "waterproofing": [
    "Inspected visible damp marks during a fictional consultation.",
    "Source of moisture unconfirmed.",
    "No treatment applied.",
    "Monitor whether damp marks spread; seek assessment if they persist."
  ],
  "wall_panels": [
    "Reviewed the proposed wall panel area in a fictional consultation.",
    "Measurements and final installation scope not confirmed.",
    "No panels installed.",
    "Confirm measurements and scope before deciding on installation."
  ]
};
function demoVisit(booking){
  const option=booking.option,fixture=demoVisitFixtures[option.id]||["Fictional visit for "+option.title+"; actual service work is not documented.","Illustrative selected scope only; condition and outcome not recorded.","Not documented.","Review the service record if a genuine need arises; no interval or repeat visit is implied."],personal=option.kind==="personal";
  const scopeOnly=booking.installation&&["washer","purifier"].includes(option.id);
  const [work,finding,materials,guidance]=scopeOnly?["Installation scope assessed; installation not completed.","Model and site requirements not confirmed.","No parts fitted.","Confirm installation scope with the provider if still needed."]:fixture;
  const warranty=option.id==="carpenter"&&!scopeOnly?"Illustrative demo workmanship follow-up: shelf mounting only; original provider review required. No expiry documented. Not UC terms.":"Not documented.";
  return {work,finding,materials,guidance,warranty,fields:{"Service performed":option.title,"Professional observation":finding,...(!personal?{"Parts or materials":materials}:{}),...(booking.preferences?.length?{"Customer-selected preferences":booking.preferences.join(", ")}:{})}};
}
function familyReport(booking){
  if(booking.stage!=="completed")return;
  const option=booking.option,body=document.createElement("div");
  const saved=Object.values(state.appliances).find(p=>p.records.some(r=>r.id===booking.id));
  const visit=demoVisit(booking),work=visit.work,fields=visit.fields;
  const details=document.createElement("dl");details.className="report-spec";
  Object.entries(fields).forEach(([key,value])=>{const item=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=key;dd.textContent=value;item.append(dt,dd);details.append(item);});
  const summary=document.createElement("section");summary.className="report-panel";
  summary.append(familyParagraph("Simulated visit · "+booking.date),familyParagraph("Work recorded"),familyParagraph(work));body.append(summary);
  const panel=document.createElement("details");panel.className="report-panel";const more=document.createElement("summary");more.textContent="Additional service details";panel.append(more,details);
  const observation=visit.finding;summary.append(familyParagraph("Observation"),familyParagraph(observation));
  if(option.kind!=="personal"&&!/unknown|not documented/i.test(visit.materials))summary.append(familyParagraph("Materials"),familyParagraph(visit.materials));
  const next=document.createElement("section");next.className="report-panel";
  if(visit.warranty!=="Not documented.")next.append(familyParagraph("Recorded warranty terms · "+visit.warranty));
  next.append(familyParagraph("Follow-up guidance"),familyParagraph(visit.guidance));
  if(visit.warranty==="Not documented."&&option.kind!=="personal")panel.append(familyParagraph("Warranty terms were not documented."));
  panel.append(familyParagraph("No scheduled maintenance interval documented."));body.append(next,panel);
  if(saved){body.append(familyButton("View saved history",()=>navigateTo("history",saved.id)));body.append(familyButton("Set or edit care reminder",()=>{navigateTo("history",saved.id);editHubPlan(saved.id);}));}
  else {
    const label=document.createElement("label"),select=document.createElement("select");
    label.textContent="Save to a care item (optional) ";
    const newOption=document.createElement("option");newOption.value="";newOption.textContent="Create a new care item";select.append(newOption);
    compatibleProfiles(option.id).forEach(p=>{
      const o=document.createElement("option");o.value=p.id;o.textContent=careName(p);select.append(o);
    });
    if(compatibleProfiles(option.id).some(p=>p.id===booking.profileId))select.value=booking.profileId;
    label.append(select);body.append(label);
    const nameLabel=document.createElement("label"),nameInput=document.createElement("input");nameLabel.textContent="Care item name";nameInput.maxLength=80;
    const names={ac:"Air conditioner",washer:"Washing machine",purifier:"Water purifier",cleaning:"Home cleaning",pest:"Kitchen and bathroom pest care",women_grooming:"Salon care",women_spa:"Spa care",men_grooming:"Grooming",men_massage:"Massage",electrician:"Electrical fixtures",plumber:"Plumbing",carpenter:"Wall shelf",painting:"Painting project",waterproofing:"Waterproofing project",wall_panels:"Wall panel project"};
    const base=names[option.id]||option.title;let name=base,n=2;
    while(Object.values(state.appliances).some(p=>p.name.toLowerCase()===name.toLowerCase()||careName(p).toLowerCase()===name.toLowerCase()))name=base+" "+n++;
    nameInput.value=name;nameLabel.append(nameInput);body.append(nameLabel);
    const updateName=()=>{nameLabel.hidden=!!select.value;};select.addEventListener("change",updateName);updateName();
    const reminder=careReminderControls(body,booking.reminderSaved?{}:booking.reminder,()=>state.appliances[select.value]);
    select.addEventListener("change",reminder.sync);
    body.append(familyParagraph("Saved on this browser only."));
    body.append(familyButton("Confirm and save report",()=>{
      let profileId;
      const draft=reminder.read();if(!draft)return;
      const newName=nameInput.value.trim();
      if(!select.value&&(!newName||Object.values(state.appliances).some(p=>p.name.toLowerCase()===newName.toLowerCase()||careName(p).toLowerCase()===newName.toLowerCase()))){showToast("Choose a distinct care item name.","error");return;}
      if(commit(data=>{
        const existing=Object.values(data.appliances).find(p=>p.records.some(r=>r.id===booking.id));
        if(existing){profileId=existing.id;return;}
        let p=data.appliances[select.value];
        if(select.value && (!p||(p.category||categoryOf(p.name))!==option.id))throw Error("Invalid subject");
        if(!p){const id=crypto.randomUUID();p={id,name:newName,category:option.id,kind:option.kind,records:[]};data.appliances[id]=p;}
        if(draft.enabled)setCareReminder(data,p.id,draft.date);
        profileId=p.id;p.records.push({id:booking.id,date:booking.date,source:"Simulated report",workPerformed:work,partsRecorded:visit.materials,warrantyFlag:visit.warranty,notes:"Fictional visit. No scheduled interval documented.",details:{category:option.title,reference:"Demo professional "+booking.id.slice(0,8),guidance:visit.guidance,fields},catalogueId:option.id});
      })){showToast(draft.enabled?"Demo report and personal reminder saved.":"Demo report saved.");renderHubOverview();navigateTo("history",profileId);}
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
    // Refresh legacy display labels once the source catalogue has loaded.
    renderHubOverview();
    if(!$id("care").hidden && ["centre","history"].includes(state.activeScreen))render();
  }catch{root.textContent="Service catalogue unavailable. Reload the page to retry.";}
});
