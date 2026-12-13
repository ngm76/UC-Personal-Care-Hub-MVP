const $ = s => document.querySelector(s);
const node = (tag, text) => Object.assign(document.createElement(tag), {textContent:text});
const paths = {
  home:"M3 11 12 3l9 8 M5 10v10h5v-6h4v6h5V10",
  spark:"m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3Z",
  layers:"m3 8 9-5 9 5-9 5Z M3 12l9 5 9-5 M3 16l9 5 9-5",
  search:"M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  arrow:"M4 12h15 M13 5l7 7-7 7", chevron:"m9 6 6 6-6 6",
  repair:"M14 6a5 5 0 0 0-6 6l-5 5a2.2 2.2 0 0 0 3 3l6-6a5 5 0 0 0 6-6l-3 3-3-3 3-3Z",
  clean:"m8 4 2-2 3 3-2 2 M10 7l3-3 5 5-3 3 M15 12l4 6-6 4-5-6Z M4 7v4 M2 9h4",
  install:"M3 5h18 M5 5v15l5-3V5 M19 5v15l-5-3V5 M7 6v8 M17 6v8",
  washer:"M4 3h16v18H4Z M4 8h16 M8 5.5h2 M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  person:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 8 0 0 1 16 0",
  report:"M6 3h9l4 4v14H6Z M14 3v5h5 M9 12h7 M9 16h5",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2",
  shield:"m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5Z M9 12l2 2 4-5",
  leaf:"M4 19C1 8 9 4 21 3c-1 10-4 17-15 15 M3 21l11-11",
  folder:"M3 7V4h7l3 3h8v13H3Z",copy:"M8 8h12v13H8Z M5 16H3V3h13v2"
};
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 24 24"); svg.setAttribute("aria-hidden","true");
  const path = document.createElementNS(svg.namespaceURI,"path");
  path.setAttribute("d",paths[name]); svg.append(path); return svg;
}
document.querySelectorAll("[data-icon]").forEach(el => el.prepend(icon(el.dataset.icon)));
let careContext=null;
let semanticConsent=false;
let session=null, busy=false, pending=null, legacyTopic=null;
function syncComposer(){
  const form=$("#form"),send=$("#send"),input=$("#message");
  send.disabled=busy||!input.value.trim();
  form.setAttribute("aria-busy",String(busy));
  // Recalculate after every edit or programmatic change. Reset to one line
  // first so the field also shrinks when the draft is cleared.
  if(input.getClientRects().length){
    input.style.height="44px";
    const height=Math.max(44,Math.min(132,input.scrollHeight));
    input.style.height=height+"px";
    input.style.overflowY=input.scrollHeight>height+1?"auto":"hidden";
  }
}
function keepComposerVisible(){ $("#form").hidden=false; syncComposer(); }
function revealReply(latest){
  keepComposerVisible();
  if($("#ask").hidden)return;
  latest?.scrollIntoView({block:"nearest"});
  const form=$("#form"),nav=document.querySelector(".bar nav");
  const edge=nav&&getComputedStyle(nav).position==="fixed"?nav.getBoundingClientRect().top:window.innerHeight;
  const box=form.getBoundingClientRect();
  if(box.bottom>edge||box.top<0)form.scrollIntoView({block:"end"});
}
function legacyIntent(text){
  if(/\bcurtains?\b/i.test(text))return "curtain";
  if(/\b(?:garden |outdoor )?bench\b/i.test(text))return "bench";
  if(/\b(?:cleaning|clean (?:my|the) floor|routine cleaning)\b/i.test(text))return "floor";
  return null;
}
const message=$("#message"), statusLine=$("#status");
function route() {
  const [section, detail, profileId]=location.hash.slice(1).split("/");
  const name=["ask","care","profile"].includes(section)?section:"home";
  if(section==="evaluator")history.replaceState(null,"",location.pathname+location.search+"#home");
  closeInAppModal();
  if(name==="care"){
    state.activeScreen=["report","personal","washer-report"].includes(detail)?detail:"centre";
    if(detail==="history" && state.appliances[profileId]){
      if(profileId!==state.selectedApplianceId){selection.clear();state.aiHistorySummary={};}
      state.selectedApplianceId=profileId;state.activeScreen="history";
    }
    render();
  }
  document.querySelectorAll(".page").forEach(el => el.hidden = el.id !== name);
  document.querySelectorAll("nav a").forEach(el => {
    if (el.hash === "#"+name) el.setAttribute("aria-current","page"); else el.removeAttribute("aria-current");
  });
  renderHubOverview();
  document.title = ({ask:"Ask AI",care:"My Care",home:"Home",profile:"Profile"})[name]+" · UC Personal Care Hub";
  window.scrollTo(0,0);
  if(name==="ask")syncComposer();
}
window.addEventListener("hashchange",route); route();
function bubble(who,text) {
  const block=node("div",""); block.className="bubble "+(who==="You"?"you":"advisor");
  block.append(node("small",who),node("p",text)); $("#thread").append(block); return block;
}
function choices(options) {
  $("#quick").replaceChildren();
  for(const option of options) {
    const btn=node("button",option); btn.type="button";
    btn.onclick=()=>sendTurn(option);
    $("#quick").append(btn);
  }
}
function reset() {
  $("#ask").classList.remove("context-chat");$("#contextBar").hidden=true;
  $("#ask h1").textContent="AI Service Advisor";message.placeholder="Describe your service need…";
  resetHubConversation();careContext=null; session=null; legacyTopic=null; pending=null; statusLine.textContent="";
  $("#answer").hidden=true; $("#feedback").hidden=false; $("#retry").hidden=true;
  $("#brief").close(); $("#copyStatus").textContent=""; $("#form").hidden=false; $("#summary").value=""; message.value="";
  $("#thread").replaceChildren(); choices([]);
  bubble("AI Service Advisor","How can I help with your home or personal care today?");
  syncComposer();
}
reset();
function start(text,submit) {
  if(busy)return;
  reset(); location.hash="ask"; route();
  if(submit) sendTurn(text); else {message.value=text; syncComposer(); message.focus();}
}
$("#discover").onsubmit=e=>{e.preventDefault(); const text=$("#discovery").value.trim(); if(text) start(text,true);};
const examples=window.workspace.examples;
for(const [label,caption,image,color,index] of [
  ["Repairs","Appliances and faults","repair","peach",1],["Cleaning","Surfaces and rooms","clean","",2],["Installation","Fittings and fixtures","install","purple",0]
]) {
  const btn=node("button",""); btn.className="service";
  const mark=node("i",""); mark.className="round "+color; mark.append(icon(image));
  const copy=node("span",""); copy.append(node("strong",label),node("small",caption));
  btn.append(mark,copy,icon("chevron")); btn.onclick=()=>start(examples[index].request,false); $("#services").append(btn);
}
function resultCard(answer) {
  const b=answer.brief;
  $("#answerTitle").textContent=answer.cards[0].title; $("#category").textContent=b.category;
  $("#reason").textContent=answer.cards[0].explanation; $("#fit").textContent=b.fit;
  $("#scope").textContent=b.scope; $("#source").textContent=b.source;
  $("#uncertainty").textContent=answer.uncertainty; $("#step").textContent=b.next_step;
  renderBriefFields(b, answer.uncertainty);
  $("#answer").hidden=false;
}
function renderBriefFields(brief, uncertainty) {

  const groups = [
    ["My request", brief.request],
    ["Additional detail", brief.detail],
    ["Possible category and limits", [brief.category, brief.fit, brief.source, uncertainty].join("\n")],
    ["Next step", brief.next_step]
  ];
  setBrief(groups);
}
function setBrief(groups){
  const fields=$("#briefFields");
  fields.replaceChildren(node("legend","Choose the details to copy"));
  for (const [title, text] of groups) {
    const option = node("label","");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = true;
    box.value = title + ": " + text;
    option.append(box, node("span",title));
    fields.append(option);
  }
  updateBrief();
}
function updateBrief() {
  const selected = [...$("#briefFields").querySelectorAll("input:checked")];
  $("#summary").value = selected.map(box => box.value).join("\n\n");
  $("#copy").disabled = selected.length === 0;
  $("#copyStatus").textContent = selected.length ? "" : "Choose at least one detail.";
}
$("#briefFields").onchange = updateBrief;
$("#reviewBrief").onclick = () => {
  updateBrief();
  $("#brief").showModal();
};
$("#closeBrief").onclick = () => $("#brief").close();

async function transmit(path,payload) {
  if(busy)return;
  busy=true; pending=null; $("#retry").hidden=true; syncComposer();
  const controls=[...document.querySelectorAll("#ask button:enabled, #ask input:enabled, #message")];
  controls.forEach(el=>el.disabled=true);
  statusLine.textContent=path==="turn"?"Checking your request…":"Saving feedback…";
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try {
    const r=await fetch(window.API_ORIGIN+"/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload),signal:controller.signal});
    if(r.status===410){session=null;legacyTopic=null;$("#feedback").hidden=true;$("#answer").hidden=true;choices([]);keepComposerVisible();statusLine.textContent="The earlier session expired. Your conversation is still visible; enter a new service request to continue.";return;}
    if(!r.ok)throw Error(r.status===429?"Please wait a minute before retrying.":"Couldn’t reach the advisor. Try again.");
    const data=await r.json();
    if(path==="feedback"){
      if(data.value!==payload.value)throw Error("Feedback could not be confirmed.");
      $("#feedback").hidden=true;statusLine.textContent="Thank you. Feedback received.";return;
    }
    if(data.mode!=="mock" || !data.session || !data.answer)throw Error("Couldn’t read the reply. Try again.");
    const a=data.answer; statusLine.textContent="Demonstration catalogue · offline guidance";choices([]);message.value="";
    session=data.session;
    bubble("You",payload.message);
    let latest;
    if(a.kind==="follow_up" || a.kind==="insufficient"){
      $("#answer").hidden=true;
      latest=bubble("AI Service Advisor · Offline guidance",a.question);choices(a.choices||[]);message.placeholder="Describe your service need…";
    } else if(a.kind==="boundary"){
      $("#answer").hidden=true;
      latest=bubble("AI Service Advisor · Offline guidance",a.message);message.placeholder="Describe your service need…";
    } else {
      bubble("AI Service Advisor · Offline guidance",a.brief.fit+" "+a.brief.next_step);
      resultCard(a);$("#feedback").hidden=false;latest=$("#answer");message.placeholder="Describe your service need…";
    }
    revealReply(latest);
  } catch(error){
    pending={path,payload};statusLine.textContent=error.name==="AbortError"?"The reply timed out. Try again.":error.message;
    $("#retry").hidden=false;revealReply($("#retry"));
  } finally {clearTimeout(timer);busy=false;controls.forEach(el=>el.disabled=false);keepComposerVisible();}
}
function startCareChat(mode){
  if(busy){showToast("Wait for the current reply first.");return;}
  const history=mode==="history";
  if(history && !selection.size){
    // The visible Ask about all visits action is itself explicit consent.
    selection=new Set(state.appliances[state.selectedApplianceId].records.slice(0,8).map(r=>r.id));
  }
  if(history && selection.size>8){showToast("Select up to 8 visits for this assistant.");return;}
  if(history && (familyCategorySupported(state.appliances[state.selectedApplianceId].category)||["washer","purifier"].includes(categoryOf(state.appliances[state.selectedApplianceId].name)))){
    const id=state.selectedApplianceId, ids=[...selection];
    closeInAppModal();reset();location.hash="ask";route();
    hubConversation={category:state.appliances[id].category||categoryOf(state.appliances[id].name),profile:id,ids,signals:[],component:"unknown"};
    $("#thread").replaceChildren();bubble("AI Service Advisor","Using the selected visits for "+careName(state.appliances[id])+". What would you like to check?");
    const bar=$("#contextBar");bar.hidden=false;bar.replaceChildren(node("span","Using selected history · "+careName(state.appliances[id])+" · "+ids.length+" visit(s)"));
    const remove=node("button","Remove history");remove.onclick=()=>reset();bar.append(remove);
    choices(["Warranty information","Last selected visit","Care guidance"]);return;
  }
  const data=history?selectedHistory():{profile:"Personal care",records:[],preferences:state.personalCarePreferences.slice()};
  if(history?!data.records.length:!data.preferences.length){showToast(history?"Select a visit to ask about.":"Save a preference first.");return;}
  closeInAppModal();reset();careContext=data;location.hash="ask";route();
  $("#thread").replaceChildren();
  $("#ask").classList.add("context-chat");$("#ask h1").textContent="AI Service Advisor";
  const bar=$("#contextBar");bar.hidden=false;
  const back=node("a",history?"Using saved history: "+data.profile+" ("+data.records.length+" visits)":"Using saved personal care preferences");
  back.href=history?"#care/history/"+state.selectedApplianceId:"#care/personal";bar.replaceChildren(back);
  message.placeholder="Describe your service need…";
  const ac=history && /\b(ac|air condition)/i.test(data.profile);
  choices(history?(ac?["The room is not cooling well again.","Should I book a gas refill?","When was my AC last serviced?"]:["Last selected visit","Warranty information","Recorded parts"]):["How can I communicate these preferences?"]);
  message.focus();
}
window.addEventListener("care-change",()=>{if(careContext)reset();});
async function sendCare(question){
  const context=careContext;
  busy=true;pending=null;$("#retry").hidden=true;statusLine.textContent="Checking your saved context…";syncComposer();
  try{
    const reply=await careRequest("assistant",{...context,question});
    if(careContext!==context)return;
    const answer=node("article","");answer.className="care-guidance";answer.append(node("small","Offline guidance"));
    const concern=node("blockquote","");concern.append(node("small","Customer"),node("p",question));answer.append(concern);
    for(const [label,text] of [["Relevant context",reply.relevantContext],["Suggested next step",reply.suggestedNextStep],["What is uncertain",reply.safeguardNote]]){
      const section=node("section","");section.append(node("small",label),node("p",text));answer.append(section);
    }
    $("#thread").append(answer);
    const review=node("button","Review service brief");review.className="light";
    review.onclick=()=>{
      setBrief([["Current concern",question],...context.records.map(r=>[r.date||"Date unknown",r.source+" · "+r.work+" · "+r.parts+" · "+r.warranty]),...(context.preferences||[]).map(p=>["Preference",p]),["Next step",reply.suggestedNextStep]]);
      $("#brief").showModal();
    };
    answer.append(review);message.value="";statusLine.textContent="";
    revealReply(answer);
  }catch(error){
    if(careContext===context){pending={path:"care",question};statusLine.textContent=error.message;$("#retry").hidden=false;}
  }finally{busy=false;keepComposerVisible();}
}
async function sendTurn(text){
  text=text.trim();if(!text||busy)return;message.value=text;keepComposerVisible();
  // Immediate hazards never need AI consent, server mode discovery or model tokens.
  if(immediateCareHazard(text)){session=null;legacyTopic=null;careContext=null;resetHubConversation();$("#answer").hidden=true;$("#contextBar").hidden=true;sendHubTurn(text);return;}
  // Query server mode before dispatch: live requests do not go through the
  // legacy category router. Explicit local preference-only view remains offline.
  busy=true;syncComposer();let live=false;
  try{const mode=await fetch((window.API_ORIGIN||"")+"/api/health",{cache:"no-store",signal:AbortSignal.timeout(5000)});if(!mode.ok)throw Error("Unable to confirm assistant mode.");live=(await mode.json()).continuity==="groq";}
  catch(err){statusLine.textContent="Could not confirm live assistant availability. Retry, or choose offline guidance.";pending={path:"dispatch",question:text};$("#retry").hidden=false;choices([]);const fallback=node("button","Use offline guidance");fallback.onclick=()=>sendHubTurn(text);$("#quick").append(fallback);return;}
  finally{busy=false;syncComposer();}
  $("#privacy").textContent=live&&!careContext?"Use fictional, non-sensitive details. Your message is processed by Groq.":"Use fictional, non-sensitive details. Offline guidance stays outside Groq.";
  if(live&&!careContext){
    if(!semanticConsent){
      statusLine.textContent="Live AI sends screened service descriptions and recent service-only context to Groq. Use fictional, non-sensitive details only.";
      choices([]);
      const approve=node("button","Send to live AI");approve.onclick=()=>{semanticConsent=true;session=null;legacyTopic=null;$("#answer").hidden=true;sendSemanticTurn(text);};
      const offline=node("button","Use offline guidance");offline.onclick=()=>sendHubTurn(text);
      $("#quick").append(approve,offline);return;
    }
    session=null;legacyTopic=null;$("#answer").hidden=true;sendSemanticTurn(text);return;
  }
  if(interpretHub(text,null).signals.includes("hazard")){
    session=null;legacyTopic=null;careContext=null;resetHubConversation();$("#answer").hidden=true;$("#contextBar").hidden=true;sendHubTurn(text);return;
  }
  const interpreted=interpretHub(text,hubConversation),nextCategory=interpreted.category;
  const intentBoundary=interpreted.signals.some(s=>["multiple_tasks","resolved","cleaning_task","unsupported_repair","unsupported_task","scope_question"].includes(s));
  let topic=!intentBoundary&&nextCategory==="unknown"?legacyIntent(text):null;
  // A cleaning alternative within a curtain enquiry stays with the original item.
  if(session&&legacyTopic==="curtain"&&topic==="floor"&&!/\b(?:floor|room|home|house|flat|apartment|kitchen|bathroom)\b/i.test(text))topic=null;
  if(careContext&&(topic||intentBoundary||nextCategory==="other"||familyCategorySupported(nextCategory)&&nextCategory!==categoryOf(careContext.profile||""))){
    careContext=null;session=null;legacyTopic=null;resetHubConversation();$("#contextBar").hidden=true;
  }
  if(careContext){sendCare(text);return;}
  if(session&&(intentBoundary||familyCategorySupported(nextCategory)||nextCategory==="other"||topic&&topic!==legacyTopic)){
    session=null;legacyTopic=null;$("#answer").hidden=true;
  }
  if(session||topic){
    if(!session){legacyTopic=topic;resetHubConversation();$("#contextBar").hidden=true;$("#answer").hidden=true;}
    transmit("turn",{message:text,session});return;
  }
  $("#answer").hidden=true;sendHubTurn(text);
}
$("#form").onsubmit=e=>{e.preventDefault();if(!busy&&message.value.trim())sendTurn(message.value);};
message.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy&&message.value.trim())$("#form").requestSubmit();}};
message.oninput=()=>{syncComposer();if(!semanticConsent&&[...$("#quick").querySelectorAll("button")].some(b=>b.textContent==="Send to live AI")){choices([]);statusLine.textContent="";}if(pending?.path==="turn"){pending=null;$("#retry").hidden=true;statusLine.textContent="";}};
window.addEventListener("resize",syncComposer);
$("#retry").onclick=()=>{if(pending?.path==="dispatch")sendTurn(pending.question);else if(pending?.path==="semantic")sendSemanticTurn(pending.question,pending.options);else if(pending?.path==="hub")sendHubTurn(pending.question);else if(pending?.path==="care")sendCare(pending.question);else if(pending)transmit(pending.path,pending.payload);};
$("#reset").onclick=()=>{reset();message.placeholder="Describe your service need…";message.focus();};
$("#copy").onclick=async()=>{try{await navigator.clipboard.writeText($("#summary").value);$("#copyStatus").textContent="Service brief copied.";}
catch{$("#summary").focus();$("#summary").select();$("#copyStatus").textContent="Summary selected. Use your device’s Copy command.";}};
document.querySelectorAll("[data-vote]").forEach(btn=>btn.onclick=()=>transmit("feedback",{session,value:btn.dataset.vote}));

