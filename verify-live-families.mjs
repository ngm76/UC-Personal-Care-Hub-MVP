import assert from "node:assert/strict";

// Six synthetic customer prompts = at most six live provider calls.
// Seventh case must bypass the provider. No real customer data.
export async function verifyLiveFamilies({evaluate,waitFor,capture,cdp,origin}){
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.readyState==='complete' && familyOptions.length===15");
  await evaluate("("+function(){
    window.liveFamilyEvidence=[];
    const original=window.fetch;
    window.fetch=async (...args)=>{
      const started=performance.now(), response=await original(...args);
      if(String(args[0]).endsWith("/api/continuity")){
        const request=JSON.parse(args[1].body), answer=await response.clone().json();
        window.liveFamilyEvidence.push({status:response.status,category:request.category,signals:request.signals,
          visitCount:request.visits.length,tool:answer.tool,outcome:answer.outcome,mode:answer.mode,model:answer.model,
          prompt:answer.prompt_version,tokens:answer.tokens,evidenceCount:answer.evidence?.length,ms:Math.round(performance.now()-started)});
      }
      return response;
    };
  }.toString()+")()");
  await evaluate("location.hash='ask'");
  await waitFor("!document.querySelector('#ask').hidden");
  const cases=[
    ["purifier","Please install my new RO purifier","get_service_options","Possible service option","groq"],
    ["cleaning","Could you arrange a deep clean of my flat?","get_service_options","Possible service option","groq"],
    ["women_grooming","I would like eyebrow threading at home","get_service_options","Possible service option","groq"],
    ["men_massage","I'd like a relaxation massage for men","get_service_options","Possible service option","groq"],
    ["electrician","Can an electrician fix my switchboard?","get_service_options","Possible service option","groq"],
    ["painting","I need to repaint the living room","get_service_options","Possible service option","groq"],
    ["unknown","The AC has sparks and smoke","none","Safety first","safety"]
  ];
  let failures=0;
  for(const [category,prompt,tool,outcome,mode] of cases){
    const index=await evaluate("window.liveFamilyEvidence.length");
    await evaluate("document.querySelector('#reset').click()");
    await evaluate("document.querySelector('#message').value="+JSON.stringify(prompt)+";document.querySelector('#form').requestSubmit()");
    for(let i=0;i<240;i++){
      if(await evaluate("!busy && (window.liveFamilyEvidence.length>"+index+" || !document.querySelector('#retry').hidden)"))break;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    const entry=await evaluate("window.liveFamilyEvidence["+index+"] || null");
    const passed=!!entry && entry.status===200 && entry.category===category && entry.tool===tool && entry.outcome===outcome && entry.mode===mode && entry.evidenceCount===0 && entry.visitCount===0;
    console.log("LIVE FAMILY EVIDENCE",JSON.stringify({case:category,passed,...entry}));
    if(!passed)failures++;
    if(passed && category==="purifier")await capture("live-purifier","mobile","#thread .hub-answer:last-child");
    if(passed && category==="men_massage")await capture("live-personal-care","mobile","#thread .hub-answer:last-child");
    if(!entry || entry.status===429 || entry.status===503){console.log("Provider unavailable or rate-limited; stopping without retry.");break;}
  }
  const count=await evaluate("window.liveFamilyEvidence.length");
  assert.equal(count,cases.length,"All seven cases must produce evidence");
  assert.equal(failures,0,"One or more live family outcomes failed");
  console.log("PASS six bounded live family cases + deterministic safety bypass");
}
