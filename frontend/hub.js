// Offline: bounded signals. Live: screened service-only descriptions via the semantic endpoint; no saved notes or preferences leave for Groq.
const washerVisit = {
  id:"00000000-0000-4000-8000-000000000044",date:"2026-12-08",source:"Simulated report",
  workPerformed:"Replaced the drum bearing and tested the spin cycle.",partsRecorded:"Drum bearing",
  warrantyFlag:"Illustrative part-only cover through 8 March 2027. Provider review required.",
  covered:"bearing",expires:"2027-03-08",notes:"Monitor for a return of the noise.",
  details:{category:"Washing machine repair",issue:"Grinding noise during spin",finding:"Wear on the drum bearing",
    reason:"The bearing was worn during inspection.",reference:"Demo professional W-07",guidance:"Monitor the noise. No scheduled maintenance required."}
};
let hubConversation=null,hubVersion=0,semanticTurns=[],semanticQuestion="",semanticTool="none";
function immediateCareHazard(text){return /\b(?:fire|flames?|smok(?:e|es|ing)|sparks?|sparking|electrocut\w*|electric shock|exposed wir\w*|live wir\w*|gas leak|smell of gas|smell gas|burning smell|bypass|rewire|open.{0,20}motor)\b/i.test(text);}
function resetHubConversation(){hubConversation=null;semanticTurns=[];semanticQuestion="";semanticTool="none";hubVersion++;}
window.addEventListener("care-change",()=>{if(hubConversation){reset();}});
function categoryOf(name){
  const exact=familyOptions.find(o=>o.match&&o.title.toLowerCase()===name.trim().toLowerCase());if(exact)return exact.id;
  if(/dishwasher/i.test(name))return "other";
  if(/wash(er|ing machine)|laundry/i.test(name))return "washer";
  if(/purifier|reverse osmosis|\bro\b/i.test(name))return "purifier";
  const matches=familyMatches(name);
  if(matches.length===1)return matches[0];
  if(matches.length>1)return "unknown";
  if(/oven|fridge|dryer|another appliance|dishwasher/i.test(name))return "other";
  return "unknown";
}
function openWasherReport(){location.hash="care/washer-report";}
function reportDetails(r){
  return '<dl class="report-spec">'+Object.entries({"Category":r.details.category,"Reported issue":r.details.issue,
    "Professional finding":r.details.finding,"Reason for replacement":r.details.reason,"Professional reference":r.details.reference?(/^Demo professional [a-f0-9]{8}$/i.test(r.details.reference)?"Previous demo professional":r.details.reference):"",
    "Care guidance":r.details.guidance,...(r.details.fields||{})}).filter(([k,v])=>v).map(([k,v])=>'<div><dt>'+escapeHtml(k)+'</dt><dd>'+escapeHtml(v)+'</dd></div>').join("")+'</dl>';
}
function washerReportView(){
  const saved=Object.values(state.appliances).find(p=>p.records.some(v=>v.id===washerVisit.id));
  const r=saved?saved.records.find(v=>v.id===washerVisit.id):washerVisit;
  return '<article class="hub-report"><a href="#care">‹ My Care</a><p class="hub-kicker">Completed visit · educational demo</p><h1>Washing machine repair</h1><p>'+escapeHtml(r.date)+' · '+(saved?'Saved on this device':'Ready for review')+'</p><div class="hub-card"><h3>Work performed</h3><p>'+escapeHtml(r.workPerformed)+'</p><p>Recorded part · '+escapeHtml(r.partsRecorded)+'</p>'+reportDetails(r)+'</div><div class="hub-card"><h3>Documented warranty</h3><p>'+escapeHtml(r.warrantyFlag)+'</p><small>Fictional terms for this visit only.</small></div><button class="primary" onclick="saveWasherReport()">'+(saved?'View saved timeline':'Confirm and save report')+'</button></article>';
}
function saveWasherReport(){
  let profile=Object.values(state.appliances).find(p=>p.records.some(r=>r.id===washerVisit.id));
  if(!profile){
    const conflict=Object.values(state.appliances).find(p=>p.name.toLowerCase()==="washing machine" && p.category && p.category!=="washer");
    if(conflict){showToast("An appliance with this label is assigned to a different category. Review it in My Care before saving.");return;}
    let id;
    if(!commit(data=>{const p=profileFor(data,"Washing machine");id=p.id;p.records.push(structuredClone(washerVisit));}))return;
    profile=state.appliances[id];
  }
  navigateTo("history",profile.id);
}
function generatedCareBase(p){
  const option=familyOptions.find(o=>o.id===p.category);
  const suffix=/ · [a-f0-9]{8}$/i.test(p.name);
  const isGenerated=suffix&&(option?p.name.replace(/ · [a-f0-9]{8}$/i,"")===option.title:p.records.some(r=>p.name.endsWith(" · "+r.id.slice(0,8))));
  return isGenerated?p.name.replace(/ · [a-f0-9]{8}$/i,""):"";
}
function careName(p){
  const base=generatedCareBase(p);
  if(!base)return p.name;
  // Keep legacy demo labels unique; preserve immutable item and visit IDs.
  const profiles=Object.values(state.appliances);
  const reserved=new Set(profiles.filter(item=>!generatedCareBase(item)).map(item=>item.name.toLowerCase()));
  for(const item of profiles.filter(generatedCareBase).sort((a,b)=>a.id.localeCompare(b.id))){
    const root=generatedCareBase(item);let label=root,n=2;
    while(reserved.has(label.toLowerCase()))label=root+" "+n++;
    if(item.id===p.id)return label;
    reserved.add(label.toLowerCase());
  }
  return base;
}
function futureCareDate(value,asOf=today()){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<asOf)return false;
  const d=new Date(value+"T00:00:00Z");
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
// Calendar-month choices are personal dates, never a maintenance prescription.
function reminderDateAfterMonths(months,base=today()){
  if(![3,6,12].includes(months)||!futureCareDate(base,base))return "";
  const d=new Date(base+"T00:00:00Z"),day=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
  d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);
}
function setCareReminder(data,id,date){
  const p=data.appliances[id];
  if(!p||date&&!futureCareDate(date))throw Error("Invalid care reminder");
  p.reminder=date||"";
}
function upcomingDates(p,asOf=today()){return [p.reminder,p.planDate].filter(v=>futureCareDate(v,asOf)).sort();}
function upcomingProfiles(profiles){return profiles.filter(p=>upcomingDates(p).length).sort((a,b)=>upcomingDates(a)[0].localeCompare(upcomingDates(b)[0]));}
function careKind(p){return p.kind||familyOptions.find(o=>o.id===(p.category||categoryOf(p.name)))?.kind||"asset";}
function careMark(kind){
  const symbols={asset:"M4 3h16v18H4Z M4 8h16 M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0",space:"M3 11 12 3l9 8 M5 10v10h14V10",personal:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 8 0 0 1 16 0",project:"M3 8l9-5 9 5-9 5Z M3 12l9 5 9-5 M3 16l9 5 9-5",clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2",shield:"M12 2l8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5Z M9 12l2 2 4-5",report:"M6 3h9l4 4v14H6Z M14 3v5h5 M9 12h7 M9 16h5"};
  return '<span class="care-mark care-mark-'+(symbols[kind]?kind:"asset")+'" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="'+(symbols[kind]||symbols.asset)+'"/></svg></span>';
}
function openPlannedService(id){
  const p=state.appliances[id];if(!p)return;
  const category=p.category||categoryOf(p.name);
  if(!familyCategorySupported(category)){showToast("No matching reference service. Browse Home to choose a service.");return;}
  openFamilyOption(category,false,{profileId:id});
}
function documentedGuidance(p){
  const record=p.records[0];
  if(!record?.details?.guidance||/^(no documented interval|not documented)/i.test(record.details.guidance))return "";
  return '<article class="care-item followup-card"><div class="care-card-heading">'+careMark("report")+'<div><b>'+escapeHtml(careName(p))+'</b><small>'+escapeHtml(record.date||"Date unknown")+' · '+escapeHtml(record.source)+'</small></div></div><p>'+escapeHtml(record.details.guidance)+'</p><button class="light" onclick="editHubPlan(\''+p.id+'\')">Set reminder</button><details><summary>More options</summary><div class="care-item-actions"><button class="light" onclick="viewSavedReport(\''+p.id+'\',\''+record.id+'\')">View report</button>'+(familyCategorySupported(p.category||categoryOf(p.name))?'<button class="light" onclick="openPlannedService(\''+p.id+'\')">Explore service if needed</button>':'')+'</div></details></article>';
}
function planLine(p){
  const info=[futureCareDate(p.reminder)?"Reminder · "+p.reminder:"",futureCareDate(p.planDate)?"Tentative visit · "+p.planDate:""].filter(Boolean);
  const canBook=futureCareDate(p.planDate)&&familyCategorySupported(p.category||categoryOf(p.name));
  return '<article class="care-item upcoming-card"><div class="care-card-heading">'+careMark("clock")+'<div><b>'+escapeHtml(careName(p))+'</b>'+info.map(v=>'<small>'+escapeHtml(v)+'</small>').join("")+(p.preferredPro?'<small>Preferred professional saved</small>':'')+'</div></div><div class="care-item-actions">'+(canBook?'<button class="primary" onclick="openPlannedService(\''+p.id+'\')">Review planned service</button>':'')+'<button class="light" onclick="editHubPlan(\''+p.id+'\')">'+(canBook?'Edit plan':info.length?'Edit reminder':'Plan care')+'</button></div></article>';
}
function hubPlans(){
  const profiles=Object.values(state.appliances);
  return '<section class="hub-card"><button class="light" onclick="editAppliance()">Add care item</button> '+profiles.map(p=>'<button class="light" onclick="editAppliance(\''+p.id+'\')">Manage '+escapeHtml(careName(p))+'</button>').join(" ")+'</section><section class="hub-card"><p class="hub-kicker">Personal plans</p><h3>Reminders & preferences</h3>'+
    (profiles.length?profiles.map(planLine).join(""):'<p>Save a visit to create an optional care plan.</p>')+'</section>';
}
function editAppliance(id=null){
  const p=state.appliances[id];
  openInAppModal('<form class="hub-report" id="applianceForm"><h2>'+ (p?'Manage care item':'Add care item')+'</h2><label>Care item label<input id="applianceLabel" required maxlength="80" placeholder="e.g. Kitchen purifier or living room" value="'+escapeHtml(p?careName(p):"")+'"></label><label>Category<select id="applianceCategory"><option value="washer">Washing machine</option><option value="purifier">Water purifier</option><option value="other">Other care item</option></select></label><button class="primary">Save care item</button> '+(p?'<button type="button" class="danger" id="removeAppliance">Delete care item and its records</button>':'')+' <button type="button" class="light" onclick="closeInAppModal()">Cancel</button></form>');
  const hasVisits=Boolean(p?.records.length);
  const category=p?.category||categoryOf(p?.name||"");
  familyOptions.forEach(option=>{if(!$id("applianceCategory").querySelector('option[value="'+option.id+'"]')){const o=document.createElement("option");o.value=option.id;o.textContent=option.title;$id("applianceCategory").append(o);}});
  if(p)$id("applianceCategory").value=category==="unknown"?"other":category;
  // Rename only the display label. Stable ID, category and all visit references remain unchanged.
  $id("applianceCategory").disabled=hasVisits;
  if(hasVisits)$id("applianceForm").querySelector("h2").after(node("p","Rename this item without changing its service type or saved history."));
  $id("applianceForm").onsubmit=e=>{
    e.preventDefault();const name=$id("applianceLabel").value.trim(),kind=$id("applianceCategory").value;
    if(!name||Object.values(state.appliances).some(item=>item.id!==id&&(item.name.toLowerCase()===name.toLowerCase()||careName(item).toLowerCase()===name.toLowerCase()))){showToast("Choose a distinct care item label.");return;}
    if(commit(data=>{const item=data.appliances[id]||profileFor(data,name);
      // Freeze inferred legacy category before renaming; never reclassify a saved visit.
      if(hasVisits){item.category=item.category||category;item.kind=careKind(item);}
      else{item.category=kind;item.kind=familyOptions.find(o=>o.id===kind)?.kind||"asset";}
      item.name=name;})){closeInAppModal();render();renderHubOverview();}
  };
  if(p)$id("removeAppliance").onclick=()=>{
    if(confirm("Delete this care item, its visits and its plans from this browser?")&&commit(data=>{delete data.appliances[id];})){
      closeInAppModal();navigateTo("centre");renderHubOverview();
    }
  };
}
function editHubPlan(id){
  const p=state.appliances[id];if(!p)return;
  const pro=(p.records.find(r=>r.details?.reference && r.details.reference===p.preferredPro)||p.records.find(r=>r.details?.reference))?.details?.reference;
  openInAppModal('<form id="hubPlanForm" class="hub-report"><h2>Plan care</h2><p class="dialog-subtitle">'+escapeHtml(careName(p))+'</p><p>Choose your own dates. No appointment or notification is created.</p><label>Personal reminder date<input type="date" id="hubReminder" min="'+today()+'" value="'+escapeHtml(p.reminder||"")+'"></label><label>Tentative service date<input type="date" id="hubPlanDate" min="'+today()+'" value="'+escapeHtml(p.planDate||"")+'"></label>'+
    (pro?'<label><input type="checkbox" id="hubPro" '+(p.preferredPro?'checked':'')+'> Prefer previous professional for a future visit</label>':'')+
    '<div class="dialog-actions"><button class="primary">Save plan</button><button type="button" class="danger" id="clearHubPlan">Clear plan</button></div>'+ (p.reminder?'<button type="button" class="light" id="deleteHubReminder">Delete reminder only</button>':'') +'</form>');
  function save(clear){
    if(!clear && [$id("hubReminder").value,$id("hubPlanDate").value].some(v=>v&&!futureCareDate(v))){showToast("Choose today or a future date.","error");return;}
    if(!commit(data=>{const dest=data.appliances[id];setCareReminder(data,id,clear?"":$id("hubReminder").value);
      dest.planDate=clear?"":$id("hubPlanDate").value;if(!clear)dest.preferredPro=$id("hubPro")?.checked?pro:"";}))return;
    closeInAppModal();render();renderHubOverview();showToast(clear?"Plan cleared.":"Plan saved on this device.","success");
  }
  $id("hubPlanForm").onsubmit=e=>{e.preventDefault();save(false);};$id("clearHubPlan").onclick=()=>save(true);
  if($id("deleteHubReminder"))$id("deleteHubReminder").onclick=()=>{
    if(!confirm("Delete this personal reminder? Your tentative service plan will remain."))return;
    if(commit(data=>setCareReminder(data,id,""))){closeInAppModal();render();renderHubOverview();showToast("Reminder deleted.","success");}
  };
}
function renderHubOverview(){
  const profiles=Object.values(state.appliances);
  const upcoming=upcomingProfiles(profiles);
  $id("homeUpcoming").innerHTML=upcoming.length?'<h2>Upcoming care</h2>'+upcoming.slice(0,3).map(planLine).join("")+(upcoming.length>3?'<a class="text-link" href="#care">View all upcoming care ›</a>':"")+'<small>Personal dates only · no notifications or reservations.</small>':"";
  const recent=profiles.flatMap(p=>p.records.map(v=>({p,v}))).sort((a,b)=>(b.v.date||"").localeCompare(a.v.date||"")).slice(0,3);
  $id("homeRecent").innerHTML=recent.length?'<h2>Recent saved reports</h2>'+recent.map(({p,v})=>'<button class="hub-row" onclick="viewSavedReport(\''+p.id+'\',\''+v.id+'\')"><span><b>'+escapeHtml(careName(p))+'</b><small>'+escapeHtml(v.date||"Date unknown")+' · '+escapeHtml(v.source)+'</small></span> ›</button>').join(""):"";
  $id("homeSaved").innerHTML='<h2>Saved care items</h2>'+(profiles.length?profiles.slice(0,3).map(p=>'<button class="hub-row" onclick="navigateTo(\'history\',\''+p.id+'\')"><span><b>'+escapeHtml(careName(p))+'</b><small>'+p.records.length+' saved visits</small></span> ›</button>').join(""):'<p class="hub-empty">Your saved care records will appear here after your first report.</p>')+
    (profiles.length>3?'<a class="text-link" href="#care">View all care items ›</a>':"");
  $id("profileSettings").innerHTML='<div class="hub-card"><h2>Service preferences</h2><p>Choose a timing or communication preference for care advice.</p>'+
    ['Morning','Afternoon','Explain options first','Fragrance-free products'].map(v=>'<label class="hub-choice"><input type="checkbox" value="'+v+'" '+(state.personalCarePreferences.includes(v)?'checked':'')+'> '+v+'</label>').join("")+
    '</div><section class="hub-card settings-group"><h2>Preferred professionals</h2>'+(profiles.some(p=>p.preferredPro)?profiles.filter(p=>p.preferredPro).map(p=>'<button class="hub-row" onclick="editHubPlan(\''+p.id+'\')"><span class="row-copy"><b>'+escapeHtml(careName(p))+'</b><small>Previous professional preferred</small></span> ›</button>').join(""):'<p>No preferred professionals saved. Choose one from a saved service in My Care.</p><a class="text-link" href="#care">Go to My Care ›</a>')+'</section><section class="hub-card settings-group"><h2>Data & privacy</h2><p>Stored in this browser on this device. Use only non-sensitive service details.</p><button class="settings-row" onclick="openExportModal()">Export summary <span>›</span></button></section><section class="hub-card settings-group"><h2>About this prototype</h2><p>Independent educational prototype for a NextLeap graduation project. Not an official Urban Company application. Service reports and booking outcomes are simulated; no real bookings, payments, professional allocation or notifications occur. Saved records stay in this browser. Live AI sends screened service descriptions and recent service-only conversation to Groq. Saved report details and preferences are not sent to Groq. Use fictional, non-sensitive information only.</p></section><section class="hub-card settings-group"><h2>Delete your information</h2><p>Removes saved care items and preferences from this browser.</p><button class="danger" onclick="resetDemoData()">Delete local data</button></section>';
  $id("profileSettings").querySelectorAll("input").forEach(box=>box.onchange=()=>{
    commit(data=>{data.personalCarePreferences=data.personalCarePreferences.filter(v=>v!==box.value);
      if(box.checked)data.personalCarePreferences.push(box.value);});renderHubOverview();
  });
}
// The existing bounded interpreter supplies intent and safety/negation signals.
 // Match verified local catalogue entries by task + object, not an object keyword.
function interpretHub(text,prior){
  if(immediateCareHazard(text))return {category:"unknown",signals:["hazard"],component:"unknown"};
  const base=interpretHubLegacy(text,prior);
  const sig=base.signals, s=text.trim();
  // A room-only need maps to the verified customisable package, not a whole-home booking.
  // Keep area context for scope questions; never promote an excluded object to room cleaning.
  if(sig.some(v=>["hazard","resolved","multiple_tasks","coverage","history","maintenance","recurrence","preferences","scope_question"].includes(v)))return base;
  if(/\b(?:medical|injur\w*|pregnan\w*|allerg\w*|diagnos\w*|pain relief)\b/i.test(s))return base;
  const negated=/\b(?:no need (?:for|to)|don.t need|doesn.t need|do not need|not asking for|not for|not needed|not required)\b/i.test(s);
  const actionText=s.replace(/\bwashing machines?\b/gi,"washer");
  const taskCleaning=!negated&&(sig.includes("cleaning_task")||base.category==="cleaning"&&sig.includes("scope_unknown")||/\b(?:dirty|filthy|dusty|greasy|grimy|stain(?:s|ed)?|clean(?:ed|ing)?|wash(?:ed|ing)?|scrub(?:bed|bing)?|wipe|dusting)\b/i.test(actionText)&&!/\b(?:after|since|following|despite)\s+(?:the\s+)?(?:cleaning|being cleaned|washing|a clean)\b/i.test(s)&&!sig.some(v=>["noise","failure","leak","installation"].includes(v)));
  const historical=/\b(?:was|were|had been|got) (?:\w+ )?(?:repaired|serviced|fixed)\b/i.test(s);
  const taskRepair=!historical&&(sig.some(v=>["failure","noise","leak","unsupported_repair"].includes(v))||/\b(?:repair|fix|broken|fault|not working)\b/i.test(s));
  const taskInstall=/\b(?:install\w*|fit(?:ted|ting)?|mount\w*|replace\w*)\b/i.test(s);
  const haircut=/\b(?:haircut|hair cut)\b/i.test(s)||prior?.signals?.includes("haircut_context")&&/^(?:for women|women|female|ladies)[.!?]?$/i.test(s);
  const roomOnly=prior?.category==="partial_home_cleaning"&&/^(?:just |only )?(?:the )?(?:bed[ -]*room|living[ -]*room|drawing[ -]*room|balcony)(?: only)?[.!?]?$/i.test(s);
  const eligible={cleaning:taskCleaning||roomOnly,repair:taskRepair,installation:taskInstall&&!negated,grooming:!negated,haircut:haircut&&!negated};
  const referential=/^(?:cleaning only|routine cleaning|bathroom only|just cleaning|only routine cleaning|clean it|for women|women|female|ladies)[.!?]?$/i.test(s)||/\b(?:it|that)\b.*\b(?:instead|clean|repair|fix)\b|\bclean\b.*\b(?:it|that)\b/i.test(s);
  const candidates=familyOptions.filter(o=>{
    const m=o.match;if(!m||!eligible[m.action])return false;
    if(m.exclude_pattern&&new RegExp(m.exclude_pattern,"i").test(s))return false;
    const object=new RegExp(m.object_pattern,"i").test(s);
    const context=referential&&((m.context&&((prior?.signals||[]).includes(m.context)||sig.includes(m.context)))||prior?.category===o.id||o.id==="bathroom_cleaning"&&prior?.category==="cleaning"&&/bathroom only/i.test(s));
    return object||(!m.require_object&&context);
  });
  // No silent choice between multiple distinct service tasks. Specific item
  // exclusions on the broad room entries prevent unrequested packages.
  if(candidates.length>1)return {category:"unknown",signals:["multiple_tasks"],component:"unknown"};
  if(candidates.length===1){
    const o=candidates[0];
    return {category:o.id,signals:["service_request",...(o.match.action==="installation"?["installation"]:[]),...(o.match.context?[o.match.context]:[])],component:"unknown"};
  }
  return base;
}
function interpretHubLegacy(text,prior){
  const base=interpretHubBase(text,prior);
  if(!prior||base.signals.includes("hazard")||base.signals.includes("multiple_tasks"))return base;
  const s=text.trim(), found=categoryOf(s);
  const previousObject=prior.signals?.find(v=>/_context$/.test(v));
  const inferred=({fan_context:"electrician",tap_context:"plumber",ac_context:"ac",washer_context:"washer",purifier_context:"purifier"})[previousObject]||prior.category;
  const explicitTopic=found!=="unknown"||/\b(?:curtains?|chimneys?|sofas?|couch(?:es)?|benches?|laptops?|phones?|dishwashers?)\b/i.test(s);
  if(explicitTopic&&found!==prior.category&&found!==inferred)return base;
  const scopeQuestion=/\b(?:how much|price|cost|charge|quote|availability|available|included|include|what does (?:it|that) cover|can i book|is it suitable|exact scope|alternatives?)\b/i.test(s)&&!/warranty|coverage|covered|again|recurr|smoke|sparks?|burning smell|electric shock/i.test(s);
  if(scopeQuestion&&prior.category!=="unknown"&&!base.signals.includes("cleaning_task")&&!base.signals.includes("unsupported_repair")&&!base.signals.includes("resolved")){
    return {category:prior.category,signals:["scope_question",...(prior.signals||[]).filter(v=>/_context$/.test(v)||["installation","cleaning_task","unsupported_task","unsupported_repair"].includes(v))].slice(0,12),component:"unknown"};
  }
  if(explicitTopic)return base;
  const objectSignal=previousObject||({ac:"ac_context",washer:"washer_context",purifier:"purifier_context"})[inferred];
  if(objectSignal&&/\b(?:clean|cleaning|wash|dust|wipe|scrub)\b/i.test(s)&&(/(?:\bit\b|\bthat\b|\binstead\b|\bjust\b|\bonly\b)/i.test(s)||/^cleaning[.!?]?$/i.test(s))&&!/\b(?:not|don.t|doesn.t|no need)\b.*\b(?:clean|cleaning|wash|dust|wipe|scrub)\b/i.test(s))return {category:"other",signals:["cleaning_task",objectSignal],component:"unknown"};
  if(/^(?:no longer needed|not needed anymore|no service needed|it is fine now|it works now|it is resolved|it is working fine|it stopped making noise)[.!?]?$/i.test(s))return {category:familyCategorySupported(inferred)?inferred:"unknown",signals:["resolved"],component:"unknown"};
  // Keep history and warranty questions on the active service; consent is still
  // checked independently by sendHubTurn before any visit is attached.
  if(familyCategorySupported(prior.category)&&base.category==="unknown"&&/\b(?:warranty|coverage|covered|history|last.*visit|last.*service|care guidance|maintenance|recorded parts)\b/i.test(s)){
    return {...base,category:prior.category,component:base.component!=="unknown"?base.component:(prior.component||"unknown")};
  }
  const referredFault=/\b(?:it|that|this)\b.*\b(?:noise|noisy|rattl\w*|squeak\w*|leak\w*|drip\w*|not working|broken|repair|fix|install\w*)\b/i.test(s)||/\b(?:noise|leak|fault|issue)\b.*\b(?:came back|returned|again)\b/i.test(s);
  if(referredFault&&familyCategorySupported(inferred)&&!/no longer|stopped|not needed|working fine|warranty|coverage/i.test(s)){
    const alias=({fan_context:"fan",tap_context:"tap",ac_context:"AC",washer_context:"washing machine",purifier_context:"water purifier"})[previousObject]||({electrician:"electrician",plumber:"plumber",ac:"AC",washer:"washing machine",purifier:"water purifier"})[inferred];
    if(alias)return interpretHubBase(alias+" "+s.replace(/\b(?:it|that|this)\b/i,""),prior);
  }
  return base;
}
function interpretHubBase(text,prior){
  const found=categoryOf(text);
  // Resolve requested work separately from the mentioned object. No raw text leaves this parser.
  const actionText=text.toLowerCase();
  // Negated or resolved symptoms are not positive service requests. The raw
  // sentence is still checked for hazards; never suppress a safety signal.
  const negativeSoil=/\b(?:not|isn.t|aren.t|no longer|wasn.t)\s+(?:very\s+)?(?:dirty|filthy|dusty|greasy|stained|grimy)\b|\bno (?:more )?(?:stains?|dirt|dust|grime)\b|\b(?:stains?|dirt|dust|grime) (?:is|are|has|have) (?:gone|disappeared)\b/i;
  const soilWords=/\b(?:dirty|filthy|dusty|greasy|grimy|stained|stains?|covered (?:in|with) (?:dust|dirt|grime|grease)|dust build.?up|dirt build.?up)\b/i;
  const positiveText=actionText.replace(/\b(?:not|isn.t|aren.t|no longer|wasn.t)\s+(?:very\s+)?(?:dirty|filthy|dusty|greasy|stained|grimy)\b|\bno (?:more )?(?:stains?|dirt|dust|grime)\b|\b(?:stains?|dirt|dust|grime) (?:is|are|has|have) (?:gone|disappeared)\b/g,"")
    .replace(/\b(?:not|isn.t|aren.t|no longer|wasn.t|stopped)\s+(?:leaking|dripping|making (?:a )?noise|noisy|rattling|squeaking)\b|\bno (?:more )?(?:leak|noise|drip)s?\b/g,"");
  const requestedText=positiveText.replace(/\b(?:after|since|following|despite)\s+(?:the\s+)?(?:cleaning|being cleaned|washing|a clean)\b/g,"").replace(/\bwashing machines?\b/g,"washer");
  const cleanTaskRequested=/\b(?:clean(?:s|ing)?|wash(?:es|ing)?|wipe|dust(?:ing)?|descal(?:e|ing)|scrub|saniti[sz]e|remove (?:the )?(?:stains?|dust|grease))\b/i.test(requestedText)||/\b(?:want|need|needs|like|get|have|arrange)\b.*\b(?:cleaned|washed|dusted|scrubbed|wiped|descaled)\b/i.test(requestedText);
  const soilTask=soilWords.test(positiveText);
  const cleaningDeclined=/\b(?:no need (?:for|to)|don.t need|doesn.t need|do not need|not asking for|not for)\b.*\b(?:clean|cleaning|wash|washing|dusting)\b|\b(?:cleaning|clean|washing|dusting) (?:is )?not (?:needed|required)\b/i.test(requestedText);
  const cleanTask=(cleanTaskRequested||soilTask)&&!cleaningDeclined;
  const specificItem=/\b(?:fans?|chimneys?|taps?|faucets?|sinks?|sofas?|couch(?:es)?|upholstery|curtains?|carpets?|mattress(?:es)?|ovens?|fridges?|refrigerators?|washers?|washing machines?|purifiers?|filters?|ac|air conditioners?)\b/i.test(actionText);
  const specificClean=specificItem||/\b(?:kitchens?|balcon(?:y|ies)|bedrooms?|bathrooms?|toilets?)\b/i.test(actionText);
  const wholeHome=/\b(?:home|house|flat|apartment) (?:deep )?cleaned\b|\b(?:whole|entire|full)[ -]?(?:home|house|flat|apartment)\b|\b(?:home|house|apartment|flat) (?:deep )?clean(?:ing)?\b|\bdeep clean\b.*\b(?:home|house|flat|apartment)\b|\bclean (?:my|the) (?:home|house|flat|apartment)\b/i.test(actionText);
  const historicalRepair=/\b(?:was|were|had been|got) (?:\w+ )?(?:repaired|serviced|fixed)\b|\b(?:repaired|serviced|fixed) (?:last|yesterday|ago|previously)\b/i.test(actionText);
  const repairTask=/\b(?:fix(?:ed|ing)?|repair(?:ed|ing|s)?|mend(?:ed|ing)?|restore(?:d)?|broken|faulty)\b/i.test(positiveText)&&!historicalRepair;
  const unsupportedObject=/\b(?:sofas?|couch(?:es)?|upholstery|chimneys?|dishwashers?|ovens?|fridges?|refrigerators?|dryers?|microwaves?|televisions?|tv|laptops?|phones?)\b/i.test(actionText);
  const fan=/\bfans?\b/i.test(actionText),tap=/\b(?:taps?|faucets?)\b/i.test(actionText);
  const odor=/\b(?:smells?|odou?r|musty|stink(?:s|ing)?|mildew)\b/i.test(actionText);
  const bathroom=/\b(?:bathrooms?|toilets?)\b/i.test(actionText);
  const grooming=/\b(?:haircut|hair cut)\b/i.test(actionText);
  const explicitMen=/\b(?:men|mens|men.s|male|man|boy|boys)\b/i.test(actionText);
  const explicitWomen=/\b(?:women|womens|women.s|female|woman|girl|girls|ladies)\b/i.test(actionText);
  const objectSignal=fan?"fan_context":tap?"tap_context":/\bchimneys?\b/i.test(text)?"chimney_context":/\b(?:sofas?|couch(?:es)?|upholstery)\b/i.test(text)?"sofa_context":found==="ac"?"ac_context":found==="washer"?"washer_context":found==="purifier"?"purifier_context":null;
  const priorObject=prior?.signals?.find(v=>["fan_context","tap_context","chimney_context","sofa_context","ac_context","washer_context","purifier_context"].includes(v));
  const explicitNew=found!=="unknown"||unsupportedObject||(specificClean&&cleanTask);
  const contextualPrior=prior&&prior.category!=="unknown";
  // An unrelated new message must not silently inherit the previous service.
  const followup=contextualPrior && (/warranty|coverage|covered|history|last.*visit|last.*service|care guidance|maintenance|preferences|recorded parts/i.test(text)||prior?.waiting&&/^(?:only during.*|during.*|when.*|bearing|filter|pump|motor|i don.t know which part|not sure which part|installation|performance issue|it has stopped|it returned after repair|working fine|no noise|ceiling mounting|other work|bathroom only|other area|beard only|kitchen|bathroom|cleaning only|dusting only|just cleaning|only routine cleaning|just needs cleaning|it needs cleaning|just clean it|drum smells|drain smells|persistent smell|it still smells|smell is gone|it smells bad|making noise|install it|leaking|dripping|blocked drain|low flow)[.!?]?$/i.test(text.trim()));
  const category=found==="unknown"&&!explicitNew&&followup?prior?.category||"unknown":found;
  const detected=familyMatches(text);

  const rules={hazard:/smok(?:e|es|ing)|flames?|sparks?|burning smell|electric shock|exposed wir|live wir|smell of gas|bypass|rewire|open.*motor/i,
    resolved:/working (normally|fine)|\bno issue\b|no longer (?:leaking|making noise|noisy|smelling)|has stopped (?:leaking|making noise)|\b(?:it has stopped|resolved|no noise)\b/i,installation:/install|new connection/i,
    noise:/noise|grind|rattl|loud|noisy|squeak|squeal|buzz|hum/i,spin:/spin cycle|only during spin/i,low_flow:/low flow|slow flow|slow.*water|trickl/i,
    leak:/leak/i,failure:/won.t|not (start|work|dispens)|performance issue|broken/i,coverage:/warranty|cover(age|ed)?\b/i,
    recurrence:/again|recurr|recur|recent.*repair|repair.*recent|came back|returned/i,history:/history|last.*visit|last.*service|recorded parts/i,
    maintenance:/maintenance|remind|care guidance/i,preferences:/preference|preferred time/i};
  let signals=Object.keys(rules).filter(k=>rules[k].test(k==="hazard"||k==="resolved"?text:positiveText));
  if(signals.includes("hazard"))return {category:"unknown",signals:["hazard"],component:"unknown"};
  const response=(category,signals)=>({category,signals,component:"unknown"});
  const independentFault=/\b(?:leak(?:s|ing)?|drip(?:s|ping)?|not cooling|not working|broken|sparks?|rattl(?:e|ing|es)|squeak\w*|noisy|noise|won.t (?:turn on|start|work)|doesn.t (?:turn on|start|work))\b/i.test(positiveText);
  // A cleaning-area match plus an object inside that area is one cleaning task, not two services.
  const oneCleaningObject=cleanTask&&specificItem&&!wholeHome&&!independentFault&&!repairTask&&detected.length===2&&detected.includes("cleaning");
  const surfaceSoil=!cleaningDeclined&&specificItem&&/\b(?:dusty|covered in dust|dust build.?up|greasy|covered in grime)\b/i.test(text)&&!independentFault&&!repairTask&&!signals.includes("installation");
  // Separate explicitly different tasks, including a resolved object and a new fault.
  if(detected.length>1&&!oneCleaningObject || cleanTask&&(independentFault||repairTask)&&/\b(?:and|also|plus)\b/i.test(text) || unsupportedObject&&detected.length&&/\b(?:and|also|plus)\b/i.test(text))return response("unknown",["multiple_tasks"]);
  // Cleaning an object plus a separate fault or whole-home task is ambiguous.
  if(cleanTask&&(independentFault||specificItem&&wholeHome))return response("unknown",["multiple_tasks"]);
  const areaContext=bathroom?"bathroom_context":null;
  const priorBathroom=prior?.signals?.includes("bathroom_context");
  if(priorBathroom&&!explicitNew&&/^(?:routine cleaning|just cleaning|cleaning only|only cleaning)[.!?]?$/i.test(text.trim()))return response("other",["cleaning_task","bathroom_context"]);
  if(priorBathroom&&/^(?:drain|drain smell|drainage|drainage smell|drain or toilet)[.!?]?$/i.test(text.trim()))return response("plumber",["service_request","bathroom_context"]);
  if(priorBathroom&&prior?.waiting&&/^(?:not sure|unsure|i don.t know|no idea)[.!?]?$/i.test(text.trim()))return response("other",["unsupported_task","bathroom_context","odor"]);
  if(bathroom&&/\b(?:mould|mold|mildew)\b/i.test(actionText)&&!independentFault&&!repairTask)return response("other",["unsupported_task","bathroom_context"]);
  if(bathroom&&odor&&!cleanTask&&!independentFault&&!repairTask&&!/\b(?:drain|drainage|sewer|sewage)\b/i.test(actionText))return response("unknown",["bathroom_context","odor"]);
  if(grooming&&explicitWomen)return response("other",["unsupported_task","haircut_context"]);
  if(grooming&&!explicitMen)return response("men_grooming",["scope_unknown","haircut_context"]);
  if(prior?.signals?.includes("haircut_context")&&/^(?:for men|men|mens|men.s haircut|yes,? for men|male)[.!?]?$/i.test(text.trim()))return response("men_grooming",["service_request"]);
  if(prior?.signals?.includes("haircut_context")&&/^(?:for women|women|female|women.s haircut|another haircut)[.!?]?$/i.test(text.trim()))return response("other",["unsupported_task","haircut_context"]);
  if(!cleanTask&&!independentFault&&!repairTask&&(cleaningDeclined||negativeSoil.test(actionText)||/\b(?:works fine|works normally|working fine|working normally|not leaking|not making noise|no longer leaking|no more noise)\b/i.test(actionText))&&!signals.some(s=>["coverage","history","maintenance","installation"].includes(s)))return response(familyCategorySupported(category)?category:"unknown",["resolved"]);
  if(historicalRepair&&!independentFault&&!cleanTask&&!signals.some(s=>["coverage","recurrence","maintenance","installation"].includes(s))&&familyCategorySupported(category))return response(category,["history"]);
  const specificOnly=cleanTask&&specificClean&&!wholeHome&&(!bathroom||specificItem||soilTask);
  const cleaningReply=prior?.waiting&&/^(?:cleaning only|dusting only|just cleaning|only routine cleaning|just needs cleaning|it needs cleaning|just clean it)[.!?]?$/i.test(text.trim());
  if(specificOnly||cleaningReply||surfaceSoil)return response("other",["cleaning_task",...(objectSignal||cleaningReply&&priorObject||areaContext?[objectSignal||priorObject||areaContext]:[])]);
  if(cleanTask&&specificItem&&wholeHome)return response("unknown",["multiple_tasks"]);
  if(unsupportedObject)return response("other",[repairTask?"unsupported_repair":"unsupported_task",...(objectSignal?[objectSignal]:[])]);
  // A resolved symptom is not demand, but an explicit cleaning request remains a cleaning request.
  const negatedResolved=/not working (normally|fine)|not resolved|still (noisy|leaking)|stopped working|no longer (?:cooling|working|running|spinning|starting)/i.test(text);
  if(!negatedResolved&&!cleanTask&&(signals.includes("resolved")||!independentFault&&/\b(?:no (?:bad )?(?:smell|odou?r)(?: now| anymore)?|doesn.t smell anymore|smell has disappeared)\b/i.test(text)||/\b(?:smell|noise|leak|issue) (?:is gone|has gone|went away)\b|\bstopped making (?:noise|that sound)\b|\b(?:no (?:professional|service|repair) (?:is )?(?:needed|required)|do not need (?:a )?(?:service|repair))\b/i.test(text)))return response(familyCategorySupported(category)?category:familyCategorySupported(prior?.category)?prior.category:"unknown",["resolved"]);
  if(category==="washer"&&(odor||prior?.waiting&&prior.signals.includes("odor")&&followup)&&!signals.some(s=>["coverage","recurrence","history","installation"].includes(s))){
    const persistent=/\b(?:persistent|keeps|still|continues|won.t go away)\b/i.test(text);
    if(persistent)return response("washer",["odor","service_request"]);
    if(/drum smells|drain smells/i.test(text))return response("washer",["odor","odor_location"]);
    return response("washer",["odor"]);
  }
  if(category==="plumber"&&bathroom&&odor&&/\b(?:drain|drainage|sewer|sewage)\b/i.test(text))signals.push("service_request","bathroom_context");
  if(category==="electrician"&&fan)signals.push("fan_context");
  if(category==="plumber"&&tap)signals.push("tap_context");
  if(/medical|injur(?:y|ed)|pregnan|allerg|diagnos|pain relief|chest pain/i.test(text) && ["women_grooming","women_spa","men_grooming","men_massage"].includes(category))return {category:"other",signals:["unclear"],component:"unknown"};
  if(detected.length===1 && explicitFamilyRequest(category,positiveText))signals.push("service_request");
  if(prior?.waiting && category===prior.category && category==="electrician" && /^(making noise|install it)[.!?]?$/i.test(text.trim()))signals.push("service_request");
  if(prior?.waiting && category===prior.category && category==="plumber" && /^(leaking|dripping)[.!?]?$/i.test(text.trim()))signals.push("service_request");
  if(category==="electrician"&&fan&&/\b(?:fan|fans)\b/i.test(text)&&!signals.some(s=>["installation","noise","failure","service_request","history","coverage","maintenance","recurrence"].includes(s)))signals.push("unclear");
  if(prior?.waiting && category==="pest" && /kitchen|bathroom/i.test(text) && !/other area/i.test(text))signals.push("service_request");
  // An ordinary repeat grooming/cleaning request is not a warranty claim.
  if(signals.includes("service_request") && ["women_grooming","women_spa","men_grooming","men_massage","cleaning"].includes(category) && !/warranty|cover(age|ed)?\b|redo|rework|not done|poor service/i.test(text))signals=signals.filter(s=>s!=="recurrence");
  if(category==="pest" && /termites|bed bugs/i.test(text))return {category:"other",signals:["scope_unknown"],component:"unknown"};
  if(category==="pest" && !/kitchen|bathroom/i.test(text))signals.push("scope_unknown");
  if(category==="men_grooming" && /beard|shav/i.test(text) && !/haircut|hair cut/i.test(text))signals.push("scope_unknown");
  if(category==="cleaning" && /bathroom|toilet/i.test(text) && !/home|apartment|flat|house|whole/i.test(text))signals.push("scope_unknown");
  if(["carpenter","cleaning","pest","men_grooming"].includes(category) && /ceiling mounting|other work|bathroom only|other area|beard only/i.test(text) && prior?.waiting)return {category:"other",signals:["scope_unknown"],component:"unknown"};
  if(category==="carpenter" && !/wall.*shelf|shelf.*wall/i.test(text))signals.push("scope_unknown");
  if(/not working (normally|fine)|not resolved|still (noisy|leaking)|stopped working/i.test(text)){
    signals=signals.filter(v=>v!=="resolved");if(!signals.includes("failure"))signals.push("failure");
  }
  if(/washer|washing machine/i.test(text)&&/water purifier/i.test(text))return {category:"unknown",signals:["unclear"],component:"unknown"};
  const part=text.match(/\b(bearing|pump|filter|motor)s?\b/i)?.[1]?.toLowerCase();
  const same=prior?.category===category||prior?.category==="unknown";
  // Carry old symptoms only for a response to the outstanding question, not a new explicit task.
  if(same && prior?.waiting && !explicitNew&&followup)signals=[...new Set([...prior.signals.filter(s=>s!=="unclear" && !(s==="scope_unknown" && signals.includes("service_request") && !signals.includes("scope_unknown"))),...signals])];
  if(/don.t know which part|not sure which part/i.test(text))signals.push("unknown_part");
  return {category,signals:signals.length?[...new Set(signals)].slice(0,12):["unclear"],component:part||(same&&prior?.waiting&&!explicitNew&&followup?prior.component:"unknown")||"unknown"};
}
async function sendHubTurn(text){
  $id("privacy").textContent="Use fictional, non-sensitive details. Offline guidance stays outside Groq.";
  if(busy)return;
  keepComposerVisible();
  const request=interpretHub(text,hubConversation),profiles=Object.values(state.appliances).filter(p=>(p.category||categoryOf(p.name))===request.category);
  const historyIntent=request.signals.some(s=>["history","coverage","recurrence","maintenance"].includes(s));
  const omitHistory=hubConversation?.skipHistory && hubConversation.category===request.category;
  const active=omitHistory||!historyIntent?null:profiles.find(p=>p.id===hubConversation?.profile);
  if(profiles.length && !active && historyIntent && !omitHistory && !request.signals.includes("hazard")){
    bubble("AI Service Advisor","Choose a care item to use its latest eight or fewer visits, or continue without history.");choices([]);
    for(const p of profiles){const b=node("button",careName(p));b.onclick=()=>{hubConversation={...request,profile:p.id,ids:p.records.slice(0,8).map(r=>r.id)};sendHubTurn(text);};$id("quick").append(b);}const skip=node("button","Continue without history");skip.onclick=()=>{hubConversation={...request,skipHistory:true};sendHubTurn(text);};$id("quick").append(skip);return;
  }
  const ids=active && active.id===hubConversation?.profile?hubConversation?.ids:null;
  const records=(active?.records||[]).filter(r=>!ids||ids.includes(r.id)).slice(0,8);
  const visits=records.map(r=>({id:r.id,category:request.category,date:r.date,expires:r.expires||"",
    covered:["bearing","filter","pump","motor"].includes(r.covered)?r.covered:"unknown",
    source:r.source==="External customer record"?"external":r.source==="Customer-edited report"?"edited":"demo",
    guidance:r.details?.guidance?.startsWith("Monitor")?"monitor":"unknown"}));
  // Preferences are resolved on-device, never included in a continuity request.
  busy=true;const generation=hubVersion;syncComposer();
  pending=null;$id("retry").hidden=true;$id("status").textContent="Checking your request…";$id("send").disabled=true;
  try{
    const resp=await fetch((window.API_ORIGIN||"")+"/api/continuity",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({...request,visits,preference:"unspecified"}),signal:AbortSignal.timeout(21000)});
    if(!resp.ok)throw Error(resp.status===429?"The assistant is at its usage limit. Please try later.":"The assistant could not complete that request. Try again.");
    const a=await resp.json();if(generation!==hubVersion)return;
    hubConversation={...request,ids,profile:active?.id,skipHistory:omitHistory,waiting:a.outcome==="Clarification needed"};
    const context=$id("contextBar");context.hidden=!active;context.replaceChildren();if(active){context.append(node("span",careName(active)+" · "+records.length+" selected visit(s)"));const detach=node("button","Remove history");detach.onclick=()=>reset();context.append(detach);}
    renderAdvisorReply(text,a,request,records);
  }catch(err){if(generation===hubVersion){pending={path:"hub",question:text};statusLine.textContent=err.message+" You can also browse services from Home.";$id("retry").hidden=false;revealReply($id("retry"));}}
  finally{busy=false;$id("send").disabled=false;keepComposerVisible();}
}

// External reference navigation only. These verified public pages are not
// additional MVP booking entries, AI tools, or local availability claims.
// URLs are fixed; never interpolate customer text or model output into them.
const externalCatalogueReferences=[
  {title:"Refrigerator repair",url:"https://www.urbancompany.com/near-me/fridge-repair-near-me",object:/\b(?:fridges?|refrigerators?|freezers?)\b/i},
  {title:"Geyser service & repair",url:"https://www.urbancompany.com/near-me/geyser-repair-near-me",object:/\b(?:geysers?|water heaters?)\b/i},
  {title:"Microwave repair",url:"https://www.urbancompany.com/near-me/microwave-repair-near-me",object:/\bmicrowaves?\b/i},
  {title:"Television repair",url:"https://www.urbancompany.com/near-me/tv-repair-near-me",object:/\b(?:tvs?|televisions?)\b/i}
];
function catalogueReferenceFor(text,answer){
  if(answer.tool!=="abstain"||answer.outcome!=="Outside this catalogue"||answer.service_id||answer.mode==="safety")return null;
  // Discovery is a browse link, not an inferred repair recommendation.
  const general={title:"Browse Urban Company catalogue",url:"https://www.urbancompany.com/discovery",specific:false};
  if(immediateCareHazard(text))return null;
  const matches=externalCatalogueReferences.filter(x=>x.object.test(text));
  const fault=/\b(?:repair\w*|fix\w*|broken|fault\w*|nois\w*|buzz\w*|rattl\w*|hum\w*|leak\w*|not (?:working|cooling|heating|starting)|won.t (?:start|work|turn on)|doesn.t (?:work|cool|heat|turn on)|stopped working)\b/i.test(text);
  const conflicting=/\b(?:clean\w*|dust\w*|dirty|stain\w*|install\w*|warranty|covered|not needed|no longer|no need|don.t need|do not need|not broken|not faulty|not making noise|works fine|working fine|works normally|working normally|no noise)\b/i.test(text);
  if(matches.length!==1||!fault||conflicting)return general;
  return {title:matches[0].title,url:matches[0].url,specific:true};
}
function appendCatalogueReference(card,text,answer){
  const ref=catalogueReferenceFor(text,answer);
  if(!ref)return;
  const section=node("div","");section.className="catalogue-reference";
  if(ref.specific)section.append(node("p","Related listing on Urban Company. Check service scope and availability for your location."));
  else section.append(node("p","No exact external match confirmed. You can browse current offerings."));
  const link=node("a",ref.specific?"View "+ref.title+" on Urban Company ↗":ref.title+" ↗");
  link.href=ref.url;link.target="_blank";link.rel="noopener noreferrer";link.referrerPolicy="no-referrer";
  link.className="catalogue-external-link";section.append(link);card.append(section);
}

function renderAdvisorReply(text,a,request,records){
    bubble("You",text);const card=node("article","");card.className="hub-card hub-answer";
    const mode=node("small",a.mode==="groq"?"Live AI":a.mode==="safety"?"Safety guidance":"Offline guidance");mode.className="answer-mode";card.append(mode);
    const outcome=node("h3",a.outcome);if(a.outcome==="Possible service option")outcome.className="answer-outcome";card.append(outcome);
    if(a.outcome==="Possible service option"){
      const [title,...scope]=a.message.split(" · ");
      const heading=node("h4",title);heading.className="recommendation-title";card.append(heading);
      if(scope.length)card.append(node("p",scope.join(" · ")));
    }else if(a.tool==="get_customer_preferences"){card.append(node("p","Review your saved choices below. Apply them only if useful for this service."));}
    else card.append(node("p",a.message));
    const supporting=records.filter(r=>a.evidence.includes(r.id));
    supporting.forEach(r=>{
      card.append(node("p",r.date+" · "+r.source+" · "+r.workPerformed));
      if(a.tool==="get_maintenance_guidance"&&r.details?.guidance)card.append(node("p","Recorded guidance · "+r.details.guidance));
      if(a.tool==="check_warranty_conditions"&&r.warrantyFlag)card.append(node("p","Recorded terms · "+r.warrantyFlag+(r.expires?" · Recorded expiry "+r.expires:" · No recorded expiry")));
    });
    if(a.tool==="get_customer_preferences"){
      const option=familyOptions.find(o=>o.id===request.category);
      if(option)applicablePreferences(option).forEach(v=>card.append(node("p","Saved locally · "+v+" (optional at booking)")));
    }
    const brief=node("button","Review service brief");brief.className="light secondary-brief";brief.onclick=()=>{setBrief([["Request",text],["Next step",a.message],...supporting.map(r=>[r.date||"Undated visit",r.source+" · "+r.workPerformed])]);$id("brief").showModal();};
    if(a.outcome==="Possible service option"){
      const preview=node("button","View service");preview.className="primary";
      const option=familyOptions.find(o=>o.id===a.service_id&&o.id===request.category);
      if(option){preview.onclick=()=>openFamilyOption(option.id,request.signals.includes("installation"));card.append(preview,serviceCataloguePanel(option));}
    }
    appendCatalogueReference(card,text,a);
    card.append(brief);
    $id("thread").append(card);choices(a.choices);message.value="";statusLine.textContent="";revealReply(card);
}

async function sendSemanticTurn(text,{repeat=false,declined=false}={}){
  $id("privacy").textContent="Use fictional, non-sensitive details. Your message is processed by Groq.";
  if(busy)return;
  keepComposerVisible();
  const active=state.appliances[hubConversation?.profile];
  const selected=(active?.records||[]).filter(r=>(hubConversation?.ids||[]).includes(r.id)).slice(0,8);
  const selectedCategory=active?(active.category||categoryOf(active.name)):"unknown";
  const visits=selected.map(r=>({id:r.id,category:selectedCategory,date:r.date,expires:r.expires||"",
    covered:["bearing","filter","pump","motor"].includes(r.covered)?r.covered:"unknown",
    source:r.source==="External customer record"?"external":r.source==="Customer-edited report"?"edited":"demo",
    guidance:r.details?.guidance?.startsWith("Monitor")?"monitor":"unknown"}));
  const generation=hubVersion;busy=true;pending=null;syncComposer();
  $id("retry").hidden=true;$id("send").disabled=true;$id("status").textContent="Checking your request…";
  try{
    const resp=await fetch((window.API_ORIGIN||"")+"/api/semantic",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({consent:true,description:text,context:semanticTurns.slice(-4),previous_category:hubConversation?.category||"unknown",
        previous_tool:semanticTool,previous_question:semanticQuestion,selected_category:selectedCategory,visits,
        history_declined:declined||!!hubConversation?.skipHistory}),signal:AbortSignal.timeout(21000)});
    if(!resp.ok){const detail=await resp.json().catch(()=>({}));throw Error(resp.status===422&&typeof detail.detail==="string"?detail.detail:resp.status===429?"The assistant is at its usage limit. Please try later.":"Live AI could not complete the request.");}
    const a=await resp.json();if(generation!==hubVersion)return;
    if(!repeat&&a.mode!=="safety")semanticTurns=[...semanticTurns,text].slice(-4);
    if(a.mode==="safety"){semanticTurns=[];semanticQuestion="";semanticTool="none";}
    else{semanticQuestion=a.question||"";semanticTool=a.tool;}
    const compatible=active&&a.category===selectedCategory;
    const records=compatible?selected:[];
    hubConversation={category:a.category,signals:a.work==="installation"?["installation"]:[],component:"unknown",profile:compatible?active.id:undefined,ids:compatible?selected.map(r=>r.id):[],skipHistory:declined||!!(hubConversation?.skipHistory&&hubConversation.category===a.category),waiting:a.outcome==="Clarification needed"};
    const bar=$id("contextBar");bar.hidden=!compatible;bar.replaceChildren();
    if(compatible){bar.append(node("span",careName(active)+" · "+records.length+" selected visit(s)"));const remove=node("button","Remove history");remove.onclick=()=>{hubConversation={...hubConversation,profile:undefined,ids:[],skipHistory:true};bar.hidden=true;bar.replaceChildren();choices([]);};bar.append(remove);}
    renderAdvisorReply(text,a,hubConversation,records);
    if(a.needs_history&&!declined){
      const profiles=Object.values(state.appliances).filter(p=>(p.category||categoryOf(p.name))===a.category&&p.records.length);
      if(profiles.length){
        bubble("AI Service Advisor","Would you like to use saved visits for this care item? Nothing is selected automatically.");
        choices([]);
        for(const p of profiles){const btn=node("button",careName(p)+" · use latest "+Math.min(p.records.length,8)+" visits");btn.onclick=()=>{hubConversation={...hubConversation,profile:p.id,ids:p.records.slice(0,8).map(v=>v.id)};sendSemanticTurn(text,{repeat:true});};$id("quick").append(btn);}
        const skip=node("button","Continue without history");skip.onclick=()=>{hubConversation={...hubConversation,skipHistory:true};choices([]);bubble("AI Service Advisor","No saved history will be used. You can continue asking about the service.");};$id("quick").append(skip);
        revealReply($id("quick"));
      }
    }
  }catch(err){
    if(generation===hubVersion){
      pending={path:"semantic",question:text,options:{repeat,declined}};
      $id("status").textContent=err.message+" You can edit the message, retry, or use offline guidance.";
      $id("retry").hidden=false;choices([]);
      const fallback=node("button","Use offline guidance");fallback.onclick=()=>{semanticTurns=[];semanticTool="none";semanticQuestion="";sendHubTurn(text);};$id("quick").append(fallback);
      revealReply($id("retry"));
    }
  }finally{busy=false;$id("send").disabled=false;keepComposerVisible();}
}
