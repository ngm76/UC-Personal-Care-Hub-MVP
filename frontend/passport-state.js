// Only committed records and preferences belong in browser storage.
const STORAGE_KEY = "uc-care-passport-v2";
const $id = id => document.getElementById(id);
const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
};
function newDraft() {
  return {name:"", date:today(), rawNotes:"",
    workPerformed:"", partsRecorded:"", warrantyStatus:"Not documented.", professionalNotes:"",
    generated:false, edited:false};
}
const emptyResponse = () => ({query:"",loading:false,response:null});
const state = {appliances:{},personalCarePreferences:[],draftReport:newDraft(),activeScreen:"centre",
  selectedApplianceId:null,showAiSimulator:true,editingReport:false,assistant:emptyResponse(),aiHistorySummary:{}};
let selection=new Set(), revision=0, snapshot=null, storageProblem="";
function readSaved() {
  const raw=localStorage.getItem(STORAGE_KEY);
  const data=raw===null?{appliances:{},personalCarePreferences:[]}:JSON.parse(raw);
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  if(!data.appliances || typeof data.appliances!=="object" || Array.isArray(data.appliances) ||
     !Array.isArray(data.personalCarePreferences) || !data.personalCarePreferences.every(p=>typeof p==="string"))
    throw Error("Invalid saved data");
  for(const [id,p] of Object.entries(data.appliances)){
    if(!uuid.test(id)||p.id!==id||typeof p.name!=="string"||!Array.isArray(p.records))throw Error("Invalid profile");
    for(const r of p.records){
      if(!uuid.test(r.id)||(r.date!=="" && !/^\d{4}-\d{2}-\d{2}$/.test(r.date))||
         !["Simulated report","Customer-edited report","External customer record"].includes(r.source)||
         !["workPerformed","partsRecorded","warrantyFlag","notes"].every(k=>typeof r[k]==="string"))throw Error("Invalid visit");
    }
    sortVisits(p);
  }
  Object.assign(state,{appliances:data.appliances,personalCarePreferences:data.personalCarePreferences});
  snapshot=raw;
}
function sortVisits(profile){profile.records.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));}
function invalidate(){
  window.dispatchEvent(new Event("care-change"));revision++;state.aiHistorySummary={};state.assistant=emptyResponse();
  const profile=state.appliances[state.selectedApplianceId];
  selection=new Set([...selection].filter(id=>profile?.records.some(r=>r.id===id)));
}
function loadSaved(){
  try {readSaved();storageProblem="";}catch{storageProblem="Saved data could not be read. Saving is disabled. Export any visible records or reset local data.";}
  invalidate();
}
function commit(change){
  if(storageProblem){showToast(storageProblem);return false;}
  try{
    if(localStorage.getItem(STORAGE_KEY)!==snapshot){loadSaved();render();showToast("Saved data changed in another tab. Review it and try again.");return false;}
    const data=structuredClone({appliances:state.appliances,personalCarePreferences:state.personalCarePreferences});
    change(data);
    Object.values(data.appliances).forEach(sortVisits);
    const raw=JSON.stringify(data);localStorage.setItem(STORAGE_KEY,raw);
    snapshot=raw;Object.assign(state,data);invalidate();return true;
  }catch{showToast("Could not save on this device. Your changes have not been committed.");return false;}
}
function resetDemoData(){
  if(!confirm("Delete all locally saved care records and preferences on this browser?"))return;
  try{localStorage.removeItem(STORAGE_KEY);}catch{showToast("Reset failed. Browser storage is unavailable.");return;}
  loadSaved();state.draftReport=newDraft();state.selectedApplianceId=null;closeInAppModal();navigateTo("centre");
}
function profileFor(data,name){
  let p=Object.values(data.appliances).find(p=>p.name.toLowerCase()===name.toLowerCase());
  if(!p){const id=crypto.randomUUID();p={id,name,records:[]};data.appliances[id]=p;}
  return p;
}
function navigateTo(screen,id=null){
  closeInAppModal();revision++;state.assistant=emptyResponse();
  if(id && id!==state.selectedApplianceId){selection.clear();state.aiHistorySummary={};state.selectedApplianceId=id;}
  if(["assistant","history"].includes(screen)&&!state.appliances[state.selectedApplianceId])screen="centre";
  if(screen==="assistant"){startCareChat("history");return;}
  const target=screen==="centre"?"#care":screen==="history"?"#care/history/"+state.selectedApplianceId:"#care/report";
  if(location.hash===target)route();else {location.hash=target;route();}
}
function selectedHistory(){
  const p=state.appliances[state.selectedApplianceId];
  return {profile:careName(p),records:p.records.filter(r=>selection.has(r.id)).map(r=>({
    profile:careName(p),date:r.date,source:r.source,work:r.workPerformed,parts:r.partsRecorded||"Not documented.",
    warranty:r.warrantyFlag||"Not documented.",notes:r.notes||"Not documented."}))};
}
function selectRecord(id,checked){
  if(checked && selection.size>=8){showToast("Select at most 8 visits.");render();return;}
  if(checked)selection.add(id);else selection.delete(id);
  invalidate();render();
}
async function careRequest(operation, data){
  const res=await fetch((window.API_ORIGIN||"")+"/api/care/"+operation,{method:"POST",
    headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:AbortSignal.timeout(16000)});
  if(!res.ok)throw Error(res.status===429?"Please wait a minute before trying again.":"Unable to complete this request. Review the input and try again.");
  return res.json();
}
async function runAiReportDrafter(){
  const d=state.draftReport;
  const notes=$id("rawNotesInput").value.trim();
  if(!notes){showToast("Enter fictional technician notes.");return;}
  d.rawNotes=notes;const generation=++revision;
  $id("btnDraftAi").disabled=true;
  try{
    const draft=await careRequest("report",{notes});
    if(generation!==revision)return;
    Object.assign(d,draft,{generated:true,edited:false});state.editingReport=false;render();showToast("Mock draft ready for review.");
  }catch(e){if(generation===revision)showToast(e.message);}
  finally{if($id("btnDraftAi"))$id("btnDraftAi").disabled=false;}
}
const exampleProfileName="Living room AC";
const exampleVisitId="00000000-0000-4000-8000-000000000011";
function openExampleVisit(){
  const saved=Object.values(state.appliances).find(p=>p.records.some(r=>r.id===exampleVisitId));
  if(saved){navigateTo("history",saved.id);return;}
  if(state.draftReport.rawNotes && !state.draftReport.example && !confirm("Replace the unsaved report with the fictional AC visit?"))return;
  if(!state.draftReport.example){
    state.draftReport={...newDraft(),example:true,name:exampleProfileName,date:"2026-12-11",
      rawNotes:"Filters cleaned. Capacitor replaced. Cooling restored at the end of the visit.",
      workPerformed:"Filters cleaned and capacitor replaced. Cooling restored at the end of the visit.",
      partsRecorded:"Capacitor replacement recorded.",warrantyStatus:"Warranty terms: not confirmed.",
      professionalNotes:"Monitor cooling. Keep the filter clean as advised.",generated:true};
  }
  state.editingReport=false;state.showAiSimulator=false;navigateTo("report");
}
function addExampleHistory(profile){
  for(const [id,date,source,work] of [
    ["00000000-0000-4000-8000-000000000006","2026-06-15","Simulated report","General servicing recorded."],
    ["00000000-0000-4000-8000-000000000003","2025-03-20","External customer record","Customer reported a gas refill by an external technician."]
  ]){
    if(!profile.records.some(r=>r.id===id))profile.records.push({id,date,source,workPerformed:work,
      partsRecorded:"Not documented.",warrantyFlag:"Not documented.",notes:"Fictional example visit."});
  }
}
function simulateVisit(){
  if(!state.draftReport.rawNotes){
    state.draftReport.rawNotes="Cleaned the inlet filter. Parts: no replacement recorded. Observed normal flow during the test.";
  }
  navigateTo("report");
}
function toggleAiSimulator(){state.showAiSimulator=!state.showAiSimulator;render();}
function toggleEditReport(){
  if(state.editingReport){
    const d=state.draftReport;
    const work=$id("editWork").value.trim();
    if(!work){showToast("Enter the work performed.");return;}
    Object.assign(d,{workPerformed:work,partsRecorded:$id("editParts").value.trim(),
      warrantyStatus:$id("editWarranty").value.trim()||"Not documented.",professionalNotes:$id("editNotes").value.trim(),edited:true});
  }
  state.editingReport=!state.editingReport;render();
}
function saveReportToCareCentre(){
  const d=state.draftReport;
  if(!d.generated||state.editingReport||!d.name.trim()||!$id("reportDate").checkValidity()||!d.date||!$id("confirmed").checked){
    showToast("Generate a draft, finish editing, enter a profile and date, and confirm your review.");return;
  }
  const destination=d.name.trim();
  if(d.example && destination.toLowerCase()!==exampleProfileName.toLowerCase()){
    showToast("This fictional report and its earlier visits belong to Living room AC. Restore that profile name to save, or start a separate report for another appliance.");
    return;
  }
  if(commit(data=>{
    const p=profileFor(data,d.example?exampleProfileName:destination);
    if(d.example && p.records.some(r=>r.id===exampleVisitId))return;
    if(d.example && $id("includeHistory")?.checked)addExampleHistory(p);
    p.records.push({id:d.example?exampleVisitId:crypto.randomUUID(),date:d.date,source:d.edited?"Customer-edited report":"Simulated report",
      workPerformed:d.workPerformed,partsRecorded:d.partsRecorded,warrantyFlag:d.warrantyStatus,notes:d.professionalNotes});
  })){state.draftReport=newDraft();state.showAiSimulator=true;navigateTo("centre");showToast("Report saved on this browser.");}
}
function viewWithoutSaving(){state.showAiSimulator=true;state.draftReport=newDraft();state.editingReport=false;navigateTo("centre");showToast("Draft discarded. No report saved.");}
function editRecord(profileId,id){
  const r=state.appliances[profileId].records.find(r=>r.id===id);
  const profile=state.appliances[profileId],personal=careKind(profile)==="personal";
  const category=profile.category||categoryOf(profile.name);
  const componentRelevant=["washer","purifier"].includes(category)||["bearing","filter","pump","motor"].includes(r.covered);
  const fields=[["date","Service date"],["workPerformed","Service notes"],...(!personal?[["partsRecorded","Parts or materials"],["warrantyFlag","Documented warranty"],...(componentRelevant?[["covered","Covered component (bearing, filter, pump, motor or unknown)"]]:[]),["expires","Documented expiry (optional)"]]:[]),["notes","Visit notes"]];
  openInAppModal(`<form id="recordForm" class="p-4 space-y-3"><h3 class="font-bold">Edit saved record</h3>${fields.map(([key,label])=>`<label class="block text-xs">${label}<input class="w-full border rounded-lg p-2" id="field-${key}" type="${["date","expires"].includes(key)?"date":"text"}" maxlength="1200" ${(key==="workPerformed")?"required":""} value="${escapeHtml(r[key]||"")}"></label>`).join("")}<div class="dialog-actions"><button class="primary">Save changes</button><button class="light" type="button" onclick="closeInAppModal()">Cancel</button></div></form>`);
  $id("recordForm").onsubmit=e=>{e.preventDefault();if(commit(data=>{
    const dest=data.appliances[profileId].records.find(v=>v.id===id);
    const oldWork=dest.workPerformed,oldParts=dest.partsRecorded;
    for(const [k] of fields)dest[k]=$id("field-"+k).value.trim();
    // Edited work/materials can invalidate a fictional observation or guidance.
    if(dest.details&&(oldWork!==dest.workPerformed||oldParts!==dest.partsRecorded)){
      dest.details={category:dest.details.category,reference:dest.details.reference,guidance:"Not documented after customer edit."};
      dest.covered="unknown";dest.expires="";
      dest.warrantyFlag="Coverage unconfirmed after work/materials edit; review original terms.";
    }
    if(!["bearing","filter","pump","motor"].includes(dest.covered))dest.covered="unknown";
    if(dest.expires && (!dest.date || dest.expires<dest.date))throw Error("Invalid expiry");
    if(!dest.workPerformed)throw Error("Empty work");
    if(dest.source!=="External customer record")dest.source="Customer-edited report";
  })){closeInAppModal();render();}};
}
function removeRecord(profileId,id){
  if(!confirm("Remove this visit from local history?"))return;
  if(commit(data=>{const p=data.appliances[profileId];p.records=p.records.filter(r=>r.id!==id);if(!p.records.some(r=>r.details?.reference===p.preferredPro))delete p.preferredPro;})){render();}
}
async function refreshAiHistorySummary(){
  const data=selectedHistory(), generation=++revision;
  try{const result=await careRequest("summary",data);
    if(revision===generation){state.aiHistorySummary[state.selectedApplianceId]=result.summary;render();}
  }catch(e){if(revision===generation)showToast(e.message);}
}
function draftExternal(button){
  const notes=$id("externalNotes").value.trim();
  if(!notes){showToast("Describe the previous visit first.");return;}
  // Preserve the customer's actual wording; never infer completion, dates, parts or coverage.
  // No HTTP request is made for external notes.
  $id("extWork").value=notes;
  const category=categoryOf(notes);
  if(familyCategorySupported(category) && !$id("extCategory").value && !$id("extAppliance").value.trim()){
    $id("extCategory").value=category;
  }
  $id("extReview").hidden=false;
  if(typeof updateExternalFormPresentation==="function")updateExternalFormPresentation();
  showToast("Draft copied from your description. Confirm the subject and edit any details.");
}

function submitExternalRecord(e){
  e.preventDefault();
  const name=$id("extAppliance").value.trim(), work=$id("extWork").value.trim();
  if($id("extExpires").value && (!$id("extDate").value || $id("extExpires").value<$id("extDate").value)){showToast("Set a service date on or before the recorded expiry.");return;}
  if(!name||!work){showToast("Enter a profile and work performed.");return;}
  let profileId;
  const requested=$id("extCategory")?.value||"";
  const existing=Object.values(state.appliances).find(p=>p.name.toLowerCase()===name.toLowerCase()||careName(p).toLowerCase()===name.toLowerCase());
  const existingKind=existing&&(existing.category||categoryOf(existing.name));
  if(existing && existing.records.length && requested && requested!==existingKind){showToast("This subject has a different service type. Choose a new label for the new subject.");return;}
  if(commit(data=>{
    const p=existing?data.appliances[existing.id]:profileFor(data,name);profileId=p.id;
    if(requested && (!existing || !p.records.length)){
      p.category=requested;p.kind=familyOptions.find(o=>o.id===requested)?.kind||"asset";
    }
    p.records.push({id:crypto.randomUUID(),date:$id("extDate").value,
      source:"External customer record",covered:$id("extCovered").value,expires:$id("extExpires").value,providerType:$id("extProvider").value,workPerformed:work,partsRecorded:$id("extParts").value.trim(),
      warrantyFlag:$id("extWarranty").value.trim()||"Not documented.",notes:[$id("extNotes").value.trim(),"Customer-reported provider: "+$id("extProvider").value].filter(Boolean).join(" · ")});
  })){navigateTo("history",profileId);showToast("External record saved.");}
}
window.addEventListener("storage",e=>{if(e.key===STORAGE_KEY||e.key===null){loadSaved();closeInAppModal();navigateTo("centre");}});
loadSaved();
