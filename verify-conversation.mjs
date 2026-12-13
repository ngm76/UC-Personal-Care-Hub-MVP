import assert from "node:assert/strict";

export async function verifyConversation({evaluate,waitFor,capture,cdp,origin,live}){
  await cdp("Page.navigate",{url:origin+"#ask"});
  await waitFor("document.readyState==='complete' && familyOptions.length===33");
  await evaluate("("+function(){
    window.chatEvidence=[];
    const old=window.fetch;
    window.fetch=async (...args)=>{
      const path=String(args[0]).split("/").at(-1);
      const response=await old(...args);
      if(path==="turn"||path==="continuity"||path==="assistant"){
        const d=JSON.parse(args[1].body),a=await response.clone().json();
        window.chatEvidence.push({path,status:response.status,category:d.category,signals:d.signals,component:d.component,mode:a.mode||"offline",session:a.session,kind:a.answer?.kind,outcome:a.outcome,tool:a.tool,message:a.message,brief:a.answer?.brief,evidence:a.evidence,tokens:a.tokens});
      }return response;
    };
  }.toString()+")()");
  const click=selector=>evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
  const reset=()=>click("#reset");
  const composer=async()=>{
    const result=await evaluate("(()=>{const f=document.querySelector('#form'),m=document.querySelector('#message'),send=document.querySelector('#send'),nav=document.querySelector('.bar nav').getBoundingClientRect(),r=send.getBoundingClientRect(),mr=m.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {visible:!f.hidden&&getComputedStyle(f).display!=='none',enabled:!m.disabled&&send.disabled===!m.value.trim(),reachable:r.top>=0&&r.bottom<=nav.top+1&&mr.top>=0&&mr.bottom<=nav.top+1&&!!hit&&(hit===send||send.contains(hit)),form:r.bottom,nav:nav.top};})()");
    assert.ok(result.visible&&result.enabled&&result.reachable,"Composer not usable: "+JSON.stringify(result));
  };
  const ask=async(prompt,expected)=>{
    const n=await evaluate("window.chatEvidence.length");
    await evaluate("document.querySelector('#message').value="+JSON.stringify(prompt)+";document.querySelector('#form').requestSubmit()");
    if(expected.selectHistory){
      await waitFor("!![...document.querySelectorAll('#quick button')].find(b=>b.textContent==='Washing machine')");
      await evaluate("[...document.querySelectorAll('#quick button')].find(b=>b.textContent==='Washing machine').click()");
    }
    await waitFor("!busy && (window.chatEvidence.length>"+n+" || !document.querySelector('#retry').hidden)");
    const a=await evaluate("window.chatEvidence["+n+"] || null");
    assert.ok(a,"No response for "+prompt);assert.equal(a.status,200,JSON.stringify(a));
    for(const [key,value] of Object.entries(expected))if(key!=="selectHistory"&&key!=="fragment")assert.deepEqual(a[key],value,prompt+" "+key);
    if(expected.fragment)assert.match(JSON.stringify(a),new RegExp(expected.fragment,"i"));
    await composer();
    console.log("CONVERSATION EVIDENCE",JSON.stringify({prompt,expected,observed:a,composer:"reachable"}));
    return a;
  };
  const mode=live?"groq":"offline";
  const hub=(category,tool,outcome,extra={})=>({path:"continuity",category,tool,outcome,mode,...extra});
  // The legacy path remains deliberately offline even if Groq is configured.
  const curtain=await ask("I need a curtain track installed on the ceiling.",{path:"turn",kind:"follow_up",mode:"mock"});
  const first=await ask("Plaster ceiling; no hardware yet.",{path:"turn",kind:"recommendation",mode:"mock",fragment:"scope unknown"});
  assert.equal(first.session,curtain.session);
  for(const width of ["small","mobile","large"]){
    await capture("conversation-curtain",width,"#form");await composer();
  }
  const later=await ask("Can the installer supply hardware?",{path:"turn",kind:"recommendation",mode:"mock",fragment:"hardware supply"});
  assert.equal(later.session,curtain.session);assert.equal(later.brief.detail,first.brief.detail);
  const changed=await ask("Actually I want wall mounting instead.",{path:"turn",kind:"recommendation",mode:"mock",fragment:"wall mounting instead"});
  assert.equal(changed.brief.request,first.brief.request);
  const quote=await ask("How much will it cost?",{path:"turn",kind:"recommendation",mode:"mock",fragment:"written quote"});
  assert.equal(quote.brief.detail,changed.brief.detail);
  await ask("Can I just clean it instead?",{path:"turn",kind:"recommendation",mode:"mock",fragment:"not a match"});
  // Intent switch must not reuse the curtain session.
  await ask("My fan is making noise",hub("electrician","get_service_options","Possible service option"));
  await ask("Can I just clean it instead?",hub("fan_cleaning","get_service_options","Possible service option",{fragment:"Ceiling fan cleaning"}));
  await ask("Actually it is making noise",hub("electrician","get_service_options","Possible service option"));
  await ask("How much will it cost?",hub("electrician","abstain","Scope needs confirmation"));
  await ask("Install a new water purifier",hub("purifier","get_service_options","Possible service option"));
  await ask("Is installation included?",hub("purifier","abstain","Scope needs confirmation"));
  // Six live calls maximum; separate offline suite covers all remaining scenarios.
  if(live){console.log("PASS conversation live batch: six Groq turns plus six offline legacy turns");return;}
  await ask("What about warranty?",hub("purifier","check_warranty_conditions","Coverage unknown"));
  await ask("It works now",hub("purifier","monitor","No immediate service"));
  await reset();
  await ask("My washing machine is making noise",hub("washer","clarify","Clarification needed"));
  await ask("Only during the spin cycle",hub("washer","get_service_options","Possible service option"));
  await ask("The noise came back",hub("washer","check_warranty_conditions","Coverage unknown"));
  await ask("Fan",hub("electrician","clarify","Clarification needed"));
  await ask("Cleaning only",hub("fan_cleaning","get_service_options","Possible service option",{fragment:"Ceiling fan cleaning"}));
  await ask("How much will it cost?",hub("fan_cleaning","abstain","Scope needs confirmation"));
  await ask("My fan is sparking",hub("unknown","none","Safety first",{mode:"safety"}));
  // History consent and warranty follow-up using actual saved fictional report.
  await evaluate("document.querySelector('nav a[href=\"#home\"]').click()");
  await waitFor("!document.querySelector('#home').hidden");
  await click("#washerReport");await waitFor("state.activeScreen==='washer-report'");
  await click("button[onclick='saveWasherReport()']");await waitFor("state.activeScreen==='history'");
  await evaluate("document.querySelector('nav a[href=\"#ask\"]').click()");
  await waitFor("!document.querySelector('#ask').hidden");await reset();
  await ask("My washing machine is making noise again after a recent repair.",hub("washer","check_warranty_conditions","Clarification needed",{selectHistory:true}));
  const warranty=await ask("Bearing",hub("washer","check_warranty_conditions","Possible coverage"));
  assert.equal(warranty.component,"bearing");assert.equal(warranty.evidence.length,1);
  await ask("What does that include?",hub("washer","abstain","Scope needs confirmation"));
  assert.equal(await evaluate("document.querySelector('#contextBar').hidden"),true);
  await reset();
  // Failure and expiry must leave a usable composer and retain the visible chat.
  await ask("I need a curtain track installed on the ceiling.",{path:"turn",kind:"follow_up",mode:"mock"});
  await evaluate("window.originalChatFetch=window.fetch;window.fetch=async()=>{throw Error('Synthetic connection failure')};document.querySelector('#message').value='Plaster ceiling; no hardware yet.';document.querySelector('#form').requestSubmit()");
  await waitFor("!busy&&!document.querySelector('#retry').hidden");await composer();
  await evaluate("window.fetch=window.originalChatFetch;document.querySelector('#retry').click()");
  await waitFor("!busy&&!document.querySelector('#answer').hidden");await composer();
  await evaluate("window.originalChatFetch=window.fetch;window.fetch=async()=>new Response('{}',{status:410});document.querySelector('#message').value='Can you supply the brackets?';document.querySelector('#form').requestSubmit()");
  await waitFor("!busy&&document.querySelector('#status').textContent.includes('expired')");await composer();
  await evaluate("window.fetch=window.originalChatFetch");
  await ask("My bathroom tap is leaking",hub("plumber","get_service_options","Possible service option"));
  for(const width of ["small","mobile","large"]) {await capture("conversation-final",width,"#form");await composer();}
  console.log("PASS continuous conversation, recommendation follow-ups, scope changes, explicit warranty context, error and expiry recovery, mobile composer reachability");
}
