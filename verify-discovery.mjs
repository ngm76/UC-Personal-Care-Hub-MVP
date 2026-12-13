import assert from "node:assert/strict";
export async function verifyDiscovery({evaluate,waitFor,capture,cdp,origin,live}){
  await cdp("Page.navigate",{url:origin+"#ask"});
  await waitFor("document.readyState==='complete' && familyOptions.length===15");
  await evaluate("("+function(){
    window.discoveryEvidence=[];
    const original=window.fetch;
    window.fetch=async (...args)=>{
      const t=performance.now(), response=await original(...args);
      if(String(args[0]).endsWith("/api/continuity")){
        const d=JSON.parse(args[1].body), a=await response.clone().json();
        // Only the server's allowlisted upstream diagnostic, never raw provider text.
        const u=a.detail?.upstream;
        const upstream=u && typeof u.status==="number"?{status:u.status,code:u.code,type:u.type,param:u.param}:undefined;
        window.discoveryEvidence.push({upstream,status:response.status,category:d.category,signals:d.signals,tool:a.tool,outcome:a.outcome,mode:a.mode,model:a.model,prompt:a.prompt_version,tokens:a.tokens,ms:Math.round(performance.now()-t),evidenceCount:a.evidence?.length});
      }return response;
    };
  }.toString()+")()");
  const direct=[
    ["plumber","kitchen tap is leaking"],["pest","Cockroaches in my kitchen"],
    ["women_spa","I'd like a women's spa massage"],["carpenter","Can someone install a wall shelf?"],
    ["waterproofing","There is damp wall seepage"],["wall_panels","I want wall panels"],
    ["ac","My air conditioner is not cooling"],["washer","Washing machine installation"],
    ["purifier","Install a new RO"],["cleaning","Deep clean my flat"],["women_grooming","Eyebrow threading"],
    ["men_grooming","Haircut for men"],["men_massage","Massage for men"],["electrician","My switchboard is not working"],["painting","Repaint my living room"]
  ];
  const resume=process.env.HUB_DISCOVERY_RESUME==="1";
  if(resume && !live)throw Error("Resume applies only to the targeted live batch.");
  const cases=(live?direct.slice(resume?3:0,6):direct).map(([category,prompt])=>({category,prompt,tool:"get_service_options",outcome:"Possible service option"}));
  const fanOnly=process.env.HUB_DISCOVERY_FAN_ONLY==="1";
  const fanCases=[
    ...["I need someone to install a fan","My fan is making noise","Could someone fit my new fan?","The fan rattles when it runs"].map(prompt=>({category:"electrician",prompt,tool:"get_service_options",outcome:"Possible service option"})),
    {category:"unknown",prompt:"My fan is sparking",tool:"none",outcome:"Safety first"}
  ];
  if(fanOnly)cases.splice(0,cases.length,...fanCases);
  else if(!live)cases.push(...fanCases);
  if(!live&&!fanOnly)cases.push(
    {category:"plumber",prompt:"Kitchen tap",tool:"clarify",outcome:"Clarification needed"},
    {category:"pest",prompt:"Pest control",tool:"clarify",outcome:"Clarification needed"},
    {category:"men_grooming",prompt:"Beard trim",tool:"clarify",outcome:"Clarification needed"},
    {category:"other",prompt:"Bed bugs",tool:"abstain",outcome:"Outside this catalogue"},
    {category:"unknown",prompt:"Smoke from my switchboard",tool:"none",outcome:"Safety first"}
  );
  let failed=0;
  for(const c of cases){
    await evaluate("document.querySelector('#reset').click()");
    const n=await evaluate("window.discoveryEvidence.length");
    await evaluate("document.querySelector('#message').value="+JSON.stringify(c.prompt)+";document.querySelector('#form').requestSubmit()");
    for(let i=0;i<240;i++){
      if(await evaluate("!busy && (window.discoveryEvidence.length>"+n+" || !document.querySelector('#retry').hidden)"))break;
      await new Promise(r=>setTimeout(r,100));
    }
    const a=await evaluate("window.discoveryEvidence["+n+"] || null");
    const expectedMode=c.tool==="none"?"safety":live?"groq":"offline";
    const pass=!!a&&a.status===200&&a.category===c.category&&a.tool===c.tool&&a.outcome===c.outcome&&a.mode===expectedMode&&a.evidenceCount===0;
    console.log("DISCOVERY EVIDENCE",JSON.stringify({case:c.category,expected:c.tool,passed:pass,...a}));
    if(!pass)failed++;
    if(pass&&c.prompt==="kitchen tap is leaking")await capture("tap-discovery-"+expectedMode,"mobile","#thread .hub-answer:last-child");
    if(pass&&c.prompt==="I need someone to install a fan")await capture("fan-discovery-"+expectedMode,"mobile","#thread .hub-answer:last-child");
    if(!a||[429,503].includes(a.status))throw Error("Provider or rate limit; stopping without retry");
  }
  assert.equal(failed,0,"Discovery scenarios failed");
  console.log("PASS "+cases.length+" "+(live?"live":"offline")+" discovery scenarios");
}
