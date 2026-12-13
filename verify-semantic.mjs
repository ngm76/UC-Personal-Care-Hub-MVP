import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";

// Holdout cases not used to construct regexes. Never change the offline parser
// to fit these examples; compare observed outcomes with predeclared labels.
const batches=[
 [
  {turns:["The room where I sleep has become rather grimy"],service:"partial_home_cleaning",tool:"get_service_options"},
  {turns:["There is a ring of grime on the blades above my head"],service:"fan_cleaning",tool:"get_service_options"},
  {turns:["Our sitting room settee has grubby fabric cushions"],service:"sofa_cleaning",tool:"get_service_options"},
  {turns:["Water keeps escaping from the spout after I shut it"],service:["tap_repair","plumber"],tool:"get_service_options"},
  {turns:["I had planned a repair but it works normally now"],service:null,tool:"monitor"},
  {turns:["Please mend the torn upholstery on my settee"],service:null,tool:"abstain"}
 ],
 [
  {turns:["I need to put a track for drapes on the overhead surface","It is plaster and I haven't purchased fixings","What should I confirm before hiring someone?"],allowedTools:[["clarify","abstain"],["clarify","abstain"],["abstain","clarify"]],service:null},
  {turns:["Our laundry machine is thumping again after the last repair","The part on the earlier paperwork was a bearing"],allowedTools:[["check_warranty_conditions","clarify","get_service_history"],["check_warranty_conditions"]],service:null},
  {turns:["The kitchen extractor has visible greasy mesh, but it is running normally"],service:"chimney_cleaning",tool:"get_service_options"}
 ],
 [
  {turns:["The salon visit is only to shorten my beard, not my hair"],service:"beard_trim",tool:"get_service_options"},
  {turns:["I want someone to put a ceiling fan in the new room"],service:"fan_install",tool:"get_service_options"},
  {turns:["Actually there is one already; it just has dust on its blades"],service:"fan_cleaning",tool:"get_service_options",continue:true},
  {turns:["Can you tell me whether that price includes everything?"],service:null,tool:"abstain",continue:true},
  {turns:["There are insects all over the food cupboards after dark"],service:"pest",tool:"get_service_options"},
  {turns:["My socket is smoking"],service:null,tool:"none"}
 ],
 [
  {history:true,turns:["It has started clattering again since the previous work","The paperwork refers to the bearing"],allowedTools:[["check_warranty_conditions","clarify","get_service_history"],["check_warranty_conditions"]],service:null,evidence:[null,1]},
  {history:true,turns:["What was the last job carried out?"],service:null,tool:"get_service_history",evidence:[1]},
  {history:true,turns:["What should I keep an eye on after the previous visit?"],service:null,tool:"get_maintenance_guidance",evidence:[1]},
  {history:true,turns:["Actually my kitchen tap keeps dripping"],service:["plumber","tap_repair"],tool:"get_service_options",evidence:[0]}
 ]
];
export async function verifySemantic({evaluate,waitFor,capture,cdp,origin}){
  if(process.env.HUB_SEMANTIC_EVIDENCE!=="1")throw Error("Set HUB_SEMANTIC_EVIDENCE=1 for local fictional-input evidence.");
  const n=Number(process.env.HUB_SEMANTIC_BATCH||"1");let batch=batches[n-1];assert.ok(batch,"Invalid semantic batch");
  if(process.env.HUB_SEMANTIC_CASE){const one=batch[Number(process.env.HUB_SEMANTIC_CASE)-1];assert.ok(one&&!one.continue,"Select a complete independent scenario");batch=[one];}
  await cdp("Page.navigate",{url:origin+"#ask"});
  await waitFor("document.readyState==='complete' && familyOptions.length===33");
  await evaluate("("+function(){
    window.semanticEvidence=[];
    const original=window.fetch;
    window.fetch=async (...args)=>{
      const r=await original(...args);
      if(String(args[0]).endsWith("/api/semantic")||String(args[0]).endsWith("/api/continuity"))window.semanticEvidence.push({status:r.status,...await r.clone().json()});
      return r;
    };
  }.toString()+")()");
  let livePass=0,offlinePass=0,count=0,providerCalls=0,failures=[];
  let offlinePrior=null;
  for(const scenario of batch){
    if(!scenario.continue){await evaluate("reset()");offlinePrior=null;}
    let offlineVisits=[];
    if(scenario.history){
      await evaluate("saveWasherReport()");await waitFor("state.activeScreen==='history'");
      await evaluate("startCareChat('history')");await waitFor("!document.querySelector('#ask').hidden && !!hubConversation?.profile");
      offlinePrior=await evaluate("hubConversation");
      offlineVisits=await evaluate("state.appliances[hubConversation.profile].records.filter(r=>hubConversation.ids.includes(r.id)).map(r=>({id:r.id,category:'washer',source:'demo',date:r.date,expires:r.expires||'',covered:r.covered||'unknown',guidance:'monitor'}))");
    }
    for(const [i,text] of scenario.turns.entries()){
      const accepted=scenario.allowedTools?.[i]||[scenario.tool];
      const allowedServices=Array.isArray(scenario.service)?scenario.service:[scenario.service];
      const expected={tools:accepted,services:allowedServices};
      const rules=await evaluate("interpretHub("+JSON.stringify(text)+","+JSON.stringify(offlinePrior)+")");
      const offline=await fetch(origin+"/api/continuity",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...rules,visits:offlineVisits.filter(x=>x.category===rules.category),preference:"unspecified"})});
      assert.equal(offline.status,200);const before=await offline.json();
      offlinePrior={...rules,waiting:before.outcome==="Clarification needed"};
      // Full catalogue prompts use more tokens than the old bounded route.
      // Pace one call per rolling minute for free-plan verification; do not retry 429s.
      if(providerCalls>0){console.log("Semantic verification: pacing next provider call within token window.");await delay(61000);}
      const pos=await evaluate("window.semanticEvidence.length");
      await evaluate("document.querySelector('#message').value="+JSON.stringify(text)+";document.querySelector('#form').requestSubmit()");
      if(!await evaluate("semanticConsent") && scenario.tool!=="none"){
        await waitFor("!![...document.querySelectorAll('#quick button')].find(b=>b.textContent==='Send to live AI')");
        await evaluate("[...document.querySelectorAll('#quick button')].find(b=>b.textContent==='Send to live AI').click()");
      }
      await waitFor("!busy && window.semanticEvidence.length>"+pos);
      const after=await evaluate("window.semanticEvidence["+pos+"]");
      if(after.status!==200)throw Error("Live provider or validation failure; no retry: "+JSON.stringify({status:after.status,detail:after.detail}));
      assert.ok(after.mode==="groq"||after.mode==="safety");
      if(after.mode==="groq"){assert.equal(after.prompt_version,"semantic-v1");assert.ok(after.trace);providerCalls++;}
      const pass=a=>accepted.includes(a.tool)&&allowedServices.includes(a.service_id??null)&&(scenario.evidence?.[i]==null||a.evidence?.length===scenario.evidence[i]);
      const off=pass(before),on=pass(after);
      count++;offlinePass+=Number(off);livePass+=Number(on);
      if(!on)failures.push({text,expected,actual:{tool:after.tool,service:after.service_id,mode:after.mode}});
      const card=await evaluate("document.querySelector('#thread .hub-answer:last-child')?.innerText||''");
      const cta=await evaluate("!![...document.querySelectorAll('#thread .hub-answer:last-child button')].find(b=>b.textContent==='View service')");
      assert.equal(cta,!!after.service_id);assert.ok(await evaluate("!document.querySelector('#form').hidden && !document.querySelector('#message').disabled && document.querySelector('#send').disabled===!document.querySelector('#message').value.trim()"));
      const trace=after.trace||null;
      console.log("SEMANTIC EVIDENCE",JSON.stringify({text,expected,offline:{tool:before.tool,service:before.service_id,pass:off,message:before.message},live:{tool:after.tool,service:after.service_id,pass:on,mode:after.mode,model:after.model,tokens:after.tokens,trace,card}}));
      if(on&&after.service_id){await evaluate("[...document.querySelectorAll('#thread .hub-answer:last-child button')].find(b=>b.textContent==='View service').click()");await waitFor("!document.querySelector('#inAppModalBackdrop').classList.contains('hidden')");assert.equal(await evaluate("document.querySelector('#inAppModalContent h2').textContent"),await evaluate("familyOptions.find(o=>o.id==="+JSON.stringify(after.service_id)+").title"));await evaluate("closeInAppModal()");}
    }
  }
  assert.ok(providerCalls<=6);
  console.log("SEMANTIC COMPARISON",JSON.stringify({batch:n,total:count,offlinePass,livePass,providerCalls,failures}));
  assert.equal(failures.length,0,"Semantic acceptance failed; inspect observed evidence");
}
