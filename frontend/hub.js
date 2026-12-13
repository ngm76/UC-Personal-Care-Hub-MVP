// Only enumerated service signals leave this care conversation; free text stays on-device.
const washerVisit = {
  id:"00000000-0000-4000-8000-000000000044",date:"2026-12-08",source:"Simulated report",
  workPerformed:"Replaced the drum bearing and tested the spin cycle.",partsRecorded:"Drum bearing",
  warrantyFlag:"Illustrative part-only cover through 8 March 2027. Provider review required.",
  covered:"bearing",expires:"2027-03-08",notes:"Monitor for a return of the noise.",
  details:{category:"Washing machine repair",issue:"Grinding noise during spin",finding:"Wear on the drum bearing",
    reason:"The bearing was worn during inspection.",reference:"Demo professional W-07",guidance:"Monitor the noise. No scheduled maintenance required."}
};
let hubConversation=null,hubVersion=0;
function resetHubConversation(){hubConversation=null;hubVersion++;}
window.addEventListener("care-change",()=>{if(hubConversation){reset();}});
function categoryOf(name){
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
    "Professional finding":r.details.finding,"Reason for replacement":r.details.reason,"Professional reference":r.details.reference,
    "Care guidance":r.details.guidance,...(r.details.fields||{})}).filter(([k,v])=>v).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+escapeHtml(v)+'</dd></div>').join("")+'</dl>';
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
  const record=p.records.find(r=>r.details?.guidance&&!/^(no documented interval|not documented)/i.test(r.details.guidance));
  if(!record)return "";
  return '<article class="care-item"><b>'+escapeHtml(p.name)+'</b><p class="small">'+escapeHtml(record.date||"Date unknown")+' · '+escapeHtml(record.source)+'</p><p>'+escapeHtml(record.details.guidance)+'</p><div class="care-item-actions"><button class="light" onclick="editHubPlan(\''+p.id+'\')">Set reminder</button><button class="light" onclick="navigateTo(\'history\',\''+p.id+'\')">View report</button></div>'+(familyCategorySupported(p.category||categoryOf(p.name))?'<button class="light" onclick="openPlannedService(\''+p.id+'\')">Explore service if needed</button>':'')+'</article>';
}
function planLine(p){
  const info=[p.reminder?"Reminder · "+p.reminder:"",p.planDate?"Tentative visit · "+p.planDate:"",
    p.preferredPro?"Preferred · "+p.preferredPro:""].filter(Boolean).join(" / ");
  return '<button class="hub-row" onclick="editHubPlan(\''+p.id+'\')">'+careMark("clock")+'<span class="row-copy"><b>'+escapeHtml(p.name)+'</b><small>'+escapeHtml(info||"Set a reminder or tentative visit")+'</small></span> ›</button>'+(p.planDate&&familyCategorySupported(p.category||categoryOf(p.name))?'<button class="light" onclick="openPlannedService(\''+p.id+'\')">Review planned service</button>':'');
}
function hubPlans(){
  const profiles=Object.values(state.appliances);
  return '<section class="hub-card"><button class="light" onclick="editAppliance()">Add care item</button> '+profiles.map(p=>'<button class="light" onclick="editAppliance(\''+p.id+'\')">Manage '+escapeHtml(p.name)+'</button>').join(" ")+'</section><section class="hub-card"><p class="hub-kicker">Personal plans</p><h3>Reminders & preferences</h3>'+
    (profiles.length?profiles.map(planLine).join(""):'<p>Save a visit to create an optional care plan.</p>')+'</section>';
}
function editAppliance(id=null){
  const p=state.appliances[id];
  openInAppModal('<form class="hub-report" id="applianceForm"><h2>'+ (p?'Manage care item':'Add care item')+'</h2><label>Care item label<input id="applianceLabel" required maxlength="80" placeholder="e.g. Kitchen purifier or living room" value="'+escapeHtml(p?.name||"")+'"></label><label>Category<select id="applianceCategory"><option value="washer">Washing machine</option><option value="purifier">Water purifier</option><option value="other">Other care item</option></select></label><button class="primary">Save care item</button> '+(p?'<button type="button" class="danger" id="removeAppliance">Delete care item and its records</button>':'')+' <button type="button" class="light" onclick="closeInAppModal()">Cancel</button></form>');
  const hasVisits=Boolean(p?.records.length);
  const category=p?.category||categoryOf(p?.name||"");
  familyOptions.forEach(option=>{if(!$id("applianceCategory").querySelector('option[value="'+option.id+'"]')){const o=document.createElement("option");o.value=option.id;o.textContent=option.title;$id("applianceCategory").append(o);}});
  if(p)$id("applianceCategory").value=category==="unknown"?"other":category;
  // A profile carrying visits cannot be renamed or reclassified as another appliance.
  $id("applianceLabel").readOnly=hasVisits;$id("applianceCategory").disabled=hasVisits;
  if(hasVisits)$id("applianceForm").querySelector("h2").after(node("p","Saved visits keep their original care item identity."));
  $id("applianceForm").onsubmit=e=>{
    e.preventDefault();const name=$id("applianceLabel").value.trim(),kind=$id("applianceCategory").value;
    if(!name||Object.values(state.appliances).some(item=>item.id!==id&&item.name.toLowerCase()===name.toLowerCase())){showToast("Choose a distinct care item label.");return;}
    if(!hasVisits && commit(data=>{const item=data.appliances[id]||profileFor(data,name);item.name=name;item.category=kind;item.kind=familyOptions.find(o=>o.id===kind)?.kind||"asset";})){render();renderHubOverview();}
    closeInAppModal();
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
  openInAppModal('<form id="hubPlanForm" class="hub-report"><h2>Plan care</h2><p class="dialog-subtitle">'+escapeHtml(p.name)+'</p><p>Choose dates for yourself. These plans do not reserve a visit or send a notification. No automatic service interval is assumed.</p><label>Reminder date<input type="date" id="hubReminder" value="'+escapeHtml(p.reminder||"")+'"></label><label>Tentative service date<input type="date" id="hubPlanDate" value="'+escapeHtml(p.planDate||"")+'"></label>'+
    (pro?'<label><input type="checkbox" id="hubPro" '+(p.preferredPro?'checked':'')+'> Prefer '+escapeHtml(pro)+' for a future visit</label>':'')+
    '<div class="dialog-actions"><button class="primary">Save plan</button><button type="button" class="light" onclick="closeInAppModal()">Close</button><button type="button" class="danger" id="clearHubPlan">Clear plan</button></div></form>');
  function save(clear){
    if(!commit(data=>{const dest=data.appliances[id];dest.reminder=clear?"":$id("hubReminder").value;
      dest.planDate=clear?"":$id("hubPlanDate").value;if(!clear)dest.preferredPro=$id("hubPro")?.checked?pro:"";}))return;
    closeInAppModal();render();renderHubOverview();showToast(clear?"Plan cleared.":"Plan saved on this device.","success");
  }
  $id("hubPlanForm").onsubmit=e=>{e.preventDefault();save(false);};$id("clearHubPlan").onclick=()=>save(true);
}
function renderHubOverview(){
  const profiles=Object.values(state.appliances);
  const upcoming=profiles.filter(p=>p.reminder||p.planDate).sort((a,b)=>([a.reminder,a.planDate].filter(Boolean).sort()[0]||"").localeCompare([b.reminder,b.planDate].filter(Boolean).sort()[0]||""));
  $id("homeUpcoming").innerHTML=upcoming.length?'<h2>Upcoming care</h2>'+upcoming.slice(0,3).map(planLine).join("")+(upcoming.length>3?'<a class="text-link" href="#care">View all upcoming care ›</a>':"")+'<small>Personal dates only · no notifications or reservations.</small>':"";
  const recent=profiles.flatMap(p=>p.records.map(v=>({p,v}))).sort((a,b)=>b.v.date.localeCompare(a.v.date)).slice(0,3);
  $id("homeRecent").innerHTML=recent.length?'<h2>Recent saved reports</h2>'+recent.map(({p,v})=>'<button class="hub-row" onclick="navigateTo(\'history\',\''+p.id+'\')"><span><b>'+escapeHtml(p.name)+'</b><small>'+escapeHtml(v.date||"Date unknown")+' · '+escapeHtml(v.source)+'</small></span> ›</button>').join(""):"";
  $id("homeSaved").innerHTML='<h2>Saved care items</h2>'+(profiles.length?profiles.slice(0,3).map(p=>'<button class="hub-row" onclick="navigateTo(\'history\',\''+p.id+'\')"><span><b>'+escapeHtml(p.name)+'</b><small>'+p.records.length+' saved visits</small></span> ›</button>').join(""):'<p class="hub-empty">Your saved care records will appear here after your first report.</p>')+
    (profiles.length>3?'<a class="text-link" href="#care">View all care items ›</a>':"");
  $id("profileSettings").innerHTML='<div class="hub-card"><h2>Service preferences</h2><p>Choose a timing or communication preference for care advice.</p>'+
    ['Morning','Afternoon','Explain options first','Fragrance-free products'].map(v=>'<label class="hub-choice"><input type="checkbox" value="'+v+'" '+(state.personalCarePreferences.includes(v)?'checked':'')+'> '+v+'</label>').join("")+
    '</div><section class="hub-card settings-group"><h2>Preferred professionals</h2>'+(profiles.some(p=>p.preferredPro)?profiles.filter(p=>p.preferredPro).map(planLine).join(""):'<p>No preferred professionals saved. Choose one from a saved service in My Care.</p><a class="text-link" href="#care">Go to My Care ›</a>')+'</section><section class="hub-card settings-group"><h2>Data & privacy</h2><p>Stored in this browser on this device. Use only non-sensitive service details.</p><button class="settings-row" onclick="openExportModal()">Export summary <span>›</span></button></section><section class="hub-card settings-group"><h2>About this prototype</h2><p>Independent educational demo. No actual bookings, payments or notifications.</p><a class="text-link" href="#evaluator">Project information ›</a></section><section class="hub-card settings-group"><h2>Delete your information</h2><p>Removes saved care items and preferences from this browser.</p><button class="danger" onclick="resetDemoData()">Delete local data</button></section>';
  $id("profileSettings").querySelectorAll("input").forEach(box=>box.onchange=()=>{
    commit(data=>{data.personalCarePreferences=data.personalCarePreferences.filter(v=>v!==box.value);
      if(box.checked)data.personalCarePreferences.push(box.value);});renderHubOverview();
  });
}
function interpretHub(text,prior){
  const found=categoryOf(text);
  // An unrelated new message must not silently inherit the previous service.
  const followup=prior?.waiting || /warranty|coverage|covered|history|last.*visit|last.*service|care guidance|maintenance|preferences|recorded parts/i.test(text);
  const category=found==="unknown"&&(followup||/ceiling mounting|other work|bathroom only/i.test(text)&&prior?.waiting)?prior?.category||"unknown":found;
  const detected=familyMatches(text);

  const rules={hazard:/smoke|sparks?|burning smell|electric shock|exposed wir|live wir|smell of gas|bypass|rewire|open.*motor/i,
    resolved:/working (normally|fine)|no (longer|issue)|has stopped|resolved|no noise/i,installation:/install|new connection/i,
    noise:/noise|grind|rattl|loud|noisy/i,spin:/spin cycle|only during spin/i,low_flow:/low flow|slow flow|slow.*water|trickl/i,
    leak:/leak/i,failure:/won.t|not (start|work|dispens)|performance issue|broken/i,coverage:/warranty|cover(age|ed)?\b/i,
    recurrence:/again|recurr|recur|recent.*repair|repair.*recent|came back|returned/i,history:/history|last.*visit|last.*service|recorded parts/i,
    maintenance:/maintenance|remind|care guidance/i,preferences:/preference|preferred time/i};
  let signals=Object.keys(rules).filter(k=>rules[k].test(text));
  if(signals.includes("hazard"))return {category:"unknown",signals:["hazard"],component:"unknown"};
  if(detected.length>1)return {category:"unknown",signals:["unclear"],component:"unknown"};
  if(/medical|injur(?:y|ed)|pregnan|allerg|diagnos|pain relief|chest pain/i.test(text) && ["women_grooming","women_spa","men_grooming","men_massage"].includes(category))return {category:"other",signals:["unclear"],component:"unknown"};
  if(detected.length===1 && explicitFamilyRequest(category,text))signals.push("service_request");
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
  if(same && prior?.waiting)signals=[...new Set([...prior.signals.filter(s=>s!=="unclear" && !(s==="scope_unknown" && signals.includes("service_request") && !signals.includes("scope_unknown"))),...signals])];
  if(/don.t know which part|not sure which part/i.test(text))signals.push("unknown_part");
  return {category,signals:signals.length?signals:["unclear"],component:part||(same&&prior?.waiting?prior.component:"unknown")||"unknown"};
}
async function sendHubTurn(text){
  if(busy)return;
  const request=interpretHub(text,hubConversation),profiles=Object.values(state.appliances).filter(p=>(p.category||categoryOf(p.name))===request.category);
  const historyIntent=request.signals.some(s=>["history","coverage","recurrence","maintenance"].includes(s));
  const omitHistory=hubConversation?.skipHistory && hubConversation.category===request.category;
  const active=omitHistory||!historyIntent?null:profiles.find(p=>p.id===hubConversation?.profile);
  if(profiles.length && !active && historyIntent && !omitHistory && !request.signals.includes("hazard")){
    bubble("Care assistant","Choose the saved care subject to use, or continue without history.");choices([]);
    for(const p of profiles){const b=node("button",p.name);b.onclick=()=>{hubConversation={...request,profile:p.id};sendHubTurn(text);};$id("quick").append(b);}const skip=node("button","Continue without history");skip.onclick=()=>{hubConversation={...request,skipHistory:true};sendHubTurn(text);};$id("quick").append(skip);return;
  }
  const ids=active && active.id===hubConversation?.profile?hubConversation?.ids:null;
  const records=(active?.records||[]).filter(r=>!ids||ids.includes(r.id)).slice(0,8);
  const visits=records.map(r=>({id:r.id,category:request.category,date:r.date,expires:r.expires||"",
    covered:["bearing","filter","pump","motor"].includes(r.covered)?r.covered:"unknown",
    source:r.source==="External customer record"?"external":r.source==="Customer-edited report"?"edited":"demo",
    guidance:r.details?.guidance?.startsWith("Monitor")?"monitor":"unknown"}));
  const pref=request.signals.includes("preferences")?state.personalCarePreferences.find(v=>["Morning","Afternoon","Explain options first"].includes(v)||(["women_grooming","women_spa","men_grooming","men_massage"].includes(request.category)&&v==="Fragrance-free products")):undefined;
  busy=true;const generation=hubVersion;
  pending=null;$id("retry").hidden=true;$id("status").textContent="Checking your care context…";$id("send").disabled=true;
  try{
    const resp=await fetch((window.API_ORIGIN||"")+"/api/continuity",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({...request,visits,preference:({"Morning":"morning","Afternoon":"afternoon","Explain options first":"explain options","Fragrance-free products":"fragrance-free"})[pref]||"unspecified"}),signal:AbortSignal.timeout(21000)});
    if(!resp.ok)throw Error(resp.status===429?"The assistant is at its usage limit. Please try later.":"The assistant could not complete that request. Try again.");
    const a=await resp.json();if(generation!==hubVersion)return;
    hubConversation={...request,ids,profile:active?.id,skipHistory:omitHistory,waiting:a.choices.length>0};
    const context=$id("contextBar");context.hidden=!active;context.replaceChildren();if(active){context.append(node("span","Using history · "+active.name+" · "+records.length+" selected visit(s)"));const detach=node("button","Remove history");detach.onclick=()=>reset();context.append(detach);}
    bubble("You",text);const card=node("article","");card.className="hub-card hub-answer";
    card.append(node("small",a.mode==="groq"?"Live AI · Care assistant":a.mode==="safety"?"Safety guidance":"Offline demonstration"),node("h3",a.outcome));
    if(a.outcome==="Possible service option"){
      const [title,...scope]=a.message.split(" · ");
      const heading=node("h4",title);heading.className="recommendation-title";card.append(heading);
      if(scope.length)card.append(node("p",scope.join(" · ")));
    }else card.append(node("p",a.message));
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
    const brief=node("button","Review service brief");brief.className="light";brief.onclick=()=>{setBrief([["Request",text],["Next step",a.message],...supporting.map(r=>[r.date||"Undated visit",r.source+" · "+r.workPerformed])]);$id("brief").showModal();};
    if(a.outcome==="Possible service option"){
      const preview=node("button","View service");preview.className="primary";
      preview.onclick=()=>openFamilyOption(request.category,request.signals.includes("installation"));card.append(preview);
    }
    card.append(brief);
    $id("thread").append(card);choices(a.choices);message.value="";statusLine.textContent="";card.scrollIntoView({block:"nearest"});
  }catch(err){if(generation===hubVersion){pending={path:"hub",question:text};statusLine.textContent=err.message+" You can also browse services from Home.";$id("retry").hidden=false;}}
  finally{busy=false;$id("send").disabled=false;}
}
