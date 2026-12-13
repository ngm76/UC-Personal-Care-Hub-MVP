import assert from "node:assert/strict";
export async function verifyDiscovery({evaluate,waitFor,capture,cdp,origin,live}){
  await cdp("Page.navigate",{url:origin+"#ask"});
  await waitFor("document.readyState==='complete' && familyOptions.length===33");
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
        window.discoveryEvidence.push({upstream,status:response.status,category:d.category,signals:d.signals,tool:a.tool,outcome:a.outcome,mode:a.mode,model:a.model,prompt:a.prompt_version,tokens:a.tokens,ms:Math.round(performance.now()-t),evidenceCount:a.evidence?.length,serviceId:a.service_id,message:a.message});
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
    {category:"beard_trim",prompt:"Beard trim",tool:"get_service_options",outcome:"Possible service option"},
    {category:"other",prompt:"Bed bugs",tool:"abstain",outcome:"Outside this catalogue"},
    {category:"other",prompt:"fridge is making some noise",tool:"abstain",outcome:"Outside this catalogue",external:"https://www.urbancompany.com/near-me/fridge-repair-near-me"},
    {category:"unknown",prompt:"Smoke from my switchboard",tool:"none",outcome:"Safety first"}
  );
  if(process.env.HUB_DISCOVERY_INTENT_ONLY==="1"){
    const option=(category,prompt,extra={})=>({category,prompt,tool:"get_service_options",outcome:"Possible service option",...extra});
    const reject=(prompt,extra={})=>({category:"other",prompt,tool:"abstain",outcome:"Outside this catalogue",message:"verified",...extra});
    const clarify=(category,prompt,extra={})=>({category,prompt,tool:"clarify",outcome:"Clarification needed",...extra});
    const monitor=(category,prompt,extra={})=>({category,prompt,tool:"monitor",outcome:"No immediate service",...extra});
    const groups=[
      [option("fan_cleaning","fan needs cleaning",{message:"Ceiling fan cleaning"}),option("electrician","fan is making noise",{message:"Electrician consultation"}),option("fan_install","Install a new ceiling fan",{message:"Ceiling fan installation"}),option("ac_service","AC needs cleaning",{message:"Foam-jet AC service"}),option("chimney_cleaning","Clean my kitchen chimney",{message:"Regular chimney cleaning"}),option("plumber","My bathroom tap is leaking")],
      [reject("Clean stains around my bathroom tap"),clarify("washer","My washing machine smells bad",{message:"drum or drainage"}),clarify("washer","Drum smells",{continue:true,message:"Does the smell persist"}),monitor("washer","Smell is gone",{continue:true}),reject("I need to fix my sofa",{message:"repaired"}),option("cleaning","Deep clean my flat")],
      [clarify("electrician","Fan",{message:"just clean"}),option("fan_cleaning","Cleaning only",{continue:true,message:"Ceiling fan cleaning"}),clarify("plumber","Kitchen tap",{message:"cleaned"}),option("plumber","Leaking",{continue:true}),option("women_grooming","Eyebrow threading"),option("men_grooming","Haircut for men")],
      [option("painting","Repaint my living room"),option("pest","Cockroaches in my kitchen"),option("ac","My AC is not cooling after cleaning"),clarify("unknown","Clean my fan and fix my leaking tap",{message:"one task"}),monitor("electrician","Fan is working fine"),{category:"unknown",prompt:"My fan is sparking",tool:"none",outcome:"Safety first"}],
      [clarify("washer","My washing machine is noisy"),option("washer","Only during the spin cycle",{continue:true}),reject("I want a sofa repaired",{continue:true,message:"repaired"}),clarify("electrician","Fan"),option("electrician","Making noise",{continue:true}),option("purifier","Install a new water purifier",{continue:true})],
      [clarify("pest","Pest control"),option("pest","Kitchen",{continue:true}),clarify("carpenter","Carpenter installation"),reject("Ceiling mounting",{continue:true}),option("bathroom_cleaning","Clean my bathroom",{message:"Intense bathroom cleaning"}),option("bathroom_cleaning","Bathroom only",{continue:true,message:"Intense bathroom cleaning"})],
      [option("fan_cleaning","My fan works fine but needs cleaning",{message:"Ceiling fan cleaning"}),clarify("unknown","My fan is working fine and my tap is leaking",{message:"one task"}),option("sofa_cleaning","Can you wash my sofa?",{message:"Sofa cleaning (fabric or leather)"}),option("kitchen_cleaning","Clean just the kitchen",{message:"Complete kitchen cleaning"}),clarify("washer","My washer has a bad smell"),option("washer","Persistent smell",{continue:true})],
      [option("ac","My AC is no longer cooling"),clarify("unknown","Clean my fan and whole home including kitchen",{message:"one task"})],
      [option("fan_cleaning","Could you get my ceiling fan cleaned?",{message:"Ceiling fan cleaning"}),option("fan_cleaning","The fan is dusty",{message:"Ceiling fan cleaning"}),reject("Clean my bathroom tap",{message:"clean the tap"}),monitor("washer","My washing machine has no smell now"),option("electrician","The fan is squeaking"),option("plumber","The tap needs replacing")],
      [reject("Can you clean my AC filters?"),option("washer_service","My washing machine needs to be cleaned",{message:"Washing machine jet service"}),option("plumber","I need to repair my leaking tap"),option("electrician","The fan doesn't need cleaning, it needs repair"),reject("I want my sofa fixed",{message:"repaired"}),option("kitchen_cleaning","I need my kitchen cleaned",{message:"Complete kitchen cleaning"})],
      [option("fan_cleaning","Fan is dirty",{message:"Ceiling fan cleaning"}),option("fan_cleaning","My ceiling fan needs cleaning",{message:"Ceiling fan cleaning"}),option("electrician","My fan is not working"),option("sofa_cleaning","My sofa has stains",{message:"Sofa cleaning (fabric or leather)"}),clarify("unknown","My bathroom smells bad",{message:"drain or toilet"}),option("bathroom_cleaning","Routine cleaning",{continue:true,message:"Intense bathroom cleaning"})],
      [{category:"washer",prompt:"My washing machine is making noise again",tool:"check_warranty_conditions",outcome:"Coverage unknown"},{category:"purifier",prompt:"My water purifier was repaired last month",tool:"get_service_history",outcome:"Service history"},clarify("men_grooming","I need a haircut at home",{message:"haircut for men or haircut for women"}),option("men_grooming","For men",{continue:true}),option("plumber","My kitchen tap is leaking"),monitor("electrician","The fan isn't dirty anymore")],
      [reject("My tap is dirty but it is not leaking",{message:"clean the tap"}),clarify("unknown","The fan is dirty and making noise"),reject("My bathroom has mould"),option("ac_service","My AC is filthy",{message:"Foam-jet AC service"}),monitor("washer","My washing machine was repaired yesterday but works fine"),clarify("unknown","My fan is dirty and I want my flat deep cleaned")],
      [monitor("unknown","The sofa has no stains now"),option("mattress_cleaning","There are stains on my mattress",{message:"Mattress cleaning"}),option("electrician","My fan won't turn on"),clarify("unknown","My bathroom smells bad"),option("plumber","Drain smell",{continue:true}),option("women_haircut","I need a haircut for women",{message:"Haircut for women"})],
      [{category:"unknown",prompt:"My AC is dirty but sparks are coming out",tool:"none",outcome:"Safety first"},monitor("electrician","The fan is dirty but I don't need cleaning"),clarify("unknown","My bathroom smells bad"),reject("Not sure",{continue:true,message:"odour source is still uncertain"}),option("electrician","The fan doesn't need cleaning, it needs repair")],
      [option("bathroom_cleaning","Bathroom is dirty",{message:"Intense bathroom cleaning"}),option("fan_cleaning","Clean my ceiling fan"),option("exhaust_cleaning","Clean my kitchen exhaust fan"),option("sofa_cleaning","My leather couch is dirty"),option("kitchen_cleaning","My kitchen is greasy"),option("chimney_cleaning","My chimney needs cleaning")],
      [option("chimney_repair","My kitchen chimney is broken"),option("fan_repair","My regular ceiling fan is not working"),option("tap_repair","I need tap repair"),option("curtain_rod","Install a curtain rod on the wall"),option("beard_trim","I want beard trimming"),option("waxing","I want waxing for arms, legs and underarms")],
      [clarify("men_grooming","I need a haircut at home"),option("women_haircut","For women",{continue:true}),reject("Clean the wall fan"),reject("Fix my sofa"),reject("Clean my AC filters"),option("washer_service","Clean my washing machine")],
      [option("partial_home_cleaning","Bedroom is dirty",{message:"Partial home cleaning"}),option("partial_home_cleaning","Clean the bedroom only",{continue:true,message:"minimum package"}),option("partial_home_cleaning","My living room is dusty"),option("partial_home_cleaning","Clean my balcony"),option("fan_cleaning","Clean the fan in my bedroom"),option("cleaning","Deep clean my entire apartment")]
    ];
    const batch=Number(process.env.HUB_DISCOVERY_INTENT_BATCH||"1");
    if(!Number.isInteger(batch)||batch<1||batch>groups.length)throw Error("Invalid intent batch");
    cases.splice(0,cases.length,...(live?groups[batch-1]:groups.flat()));
  }
  let failed=0, submitted=0;
  for(const c of cases){
    // The real HTTP route admits at most 50 requests per rolling minute,
    // including offline calls. Leave headroom and preserve conversation state.
    // Never bypass the server limit or retry a rejected provider request.
    if(!live && submitted>0 && submitted%45===0){
      console.log("Offline regression: "+submitted+" requests submitted; waiting for the application request window to expire (61 seconds).");
      await new Promise(resolve=>setTimeout(resolve,61000));
    }
    submitted++;
    if(!c.continue)await evaluate("document.querySelector('#reset').click()");
    const n=await evaluate("window.discoveryEvidence.length");
    await evaluate("document.querySelector('#message').value="+JSON.stringify(c.prompt)+";document.querySelector('#form').requestSubmit()");
    for(let i=0;i<240;i++){
      if(await evaluate("!busy && (window.discoveryEvidence.length>"+n+" || !document.querySelector('#retry').hidden)"))break;
      await new Promise(r=>setTimeout(r,100));
    }
    const a=await evaluate("window.discoveryEvidence["+n+"] || null");
    if(a?.status===200 && a.prompt!=="continuity-v6"){
      throw Error("Unexpected application prompt version: "+a.prompt+". Pull the latest development branch and ensure no stale verification server is running.");
    }
    const expectedMode=c.tool==="none"?"safety":live?"groq":"offline";
    const card=await evaluate("document.querySelector('#thread .hub-answer:last-child')?.innerText || ''");
    const hasCTA=await evaluate("[...document.querySelectorAll('#thread .hub-answer:last-child button')].some(b=>b.textContent==='View service')");
    const pass=!!a&&a.status===200&&a.category===c.category&&a.tool===c.tool&&a.outcome===c.outcome&&a.mode===expectedMode&&a.evidenceCount===0&&(!c.message||a.message?.includes(c.message))&&hasCTA===(c.tool==="get_service_options")&&a.serviceId===(c.tool==="get_service_options"?c.category:null)&&card.includes(c.outcome);
    console.log("DISCOVERY EVIDENCE",JSON.stringify({case:c.prompt,expected:{category:c.category,tool:c.tool,outcome:c.outcome},passed:pass,hasCTA,...a}));
    if(!pass)failed++;
    if(pass){
      const external=await evaluate("(()=>{const a=document.querySelector('#thread .hub-answer:last-child .catalogue-external-link');return a?{href:a.href,target:a.target,rel:a.rel}:null;})()");
      if(c.outcome==="Outside this catalogue"){
        assert.ok(external&&external.href.startsWith("https://www.urbancompany.com/")&&external.target==="_blank"&&external.rel.includes("noreferrer"),"Missing safe external reference");
        if(c.external)assert.equal(external.href,c.external);
        if(c.prompt==="Bed bugs")assert.equal(external.href,"https://www.urbancompany.com/discovery");
      }else assert.equal(external,null,"Unrequested external reference");
      const matchedLink=await evaluate("(()=>{const a=document.querySelector('#thread .hub-answer:last-child .service-catalogue-link');return a?{href:a.href,target:a.target,rel:a.rel}:null;})()");
      if(c.tool==="get_service_options"){
        assert.ok(matchedLink&&matchedLink.target==="_blank"&&matchedLink.rel.includes("noreferrer"));
        assert.equal(matchedLink.href,await evaluate("familyOptions.find(o=>o.id==="+JSON.stringify(c.category)+").url"));
      }else assert.equal(matchedLink,null,"No supported-service link without a validated selection");
    }
    // For new sourced options, verify the actual latest card opens exactly its
    // server-approved listing and demonstration preview. No real booking,
    // provider call or persistent record is created by these checks.
    if(pass && c.tool==="get_service_options" && await evaluate("familyOptions.some(o=>o.id==="+JSON.stringify(c.category)+"&&(!!o.match||o.id==='washer'))")){
      const title=await evaluate("familyOptions.find(o=>o.id==="+JSON.stringify(c.category)+").title");
      await evaluate("[...document.querySelectorAll('#thread .hub-answer:last-child button')].find(b=>b.textContent==='View service').click()");
      await waitFor("!document.querySelector('#inAppModalBackdrop').classList.contains('hidden') && !!document.querySelector('#familyBody')");
      assert.equal(await evaluate("document.querySelector('#inAppModalContent h2').textContent"),title);
      assert.equal(await evaluate("document.querySelector('#familyBody a').href"),await evaluate("familyOptions.find(o=>o.id==="+JSON.stringify(c.category)+").url"));
      await evaluate("[...document.querySelectorAll('#familyBody button')].find(b=>b.textContent==='Preview demonstration booking').click()");
      assert.ok(await evaluate("document.querySelector('#familyBody').innerText.includes("+JSON.stringify(title)+")"));
      assert.ok(await evaluate("document.querySelector('#familyBody').innerText.includes('Demo only')"));
      assert.equal(await evaluate("document.querySelector('#familyBody .service-catalogue-link').href"),await evaluate("familyOptions.find(o=>o.id==="+JSON.stringify(c.category)+").url"));
      if(c.prompt==="Bathroom is dirty")await capture("catalogue-bathroom-preview-"+expectedMode,"mobile");
      await evaluate("document.querySelector('#inAppModalContent [aria-label=\"Close dialog\"]').click()");
      await waitFor("getComputedStyle(document.querySelector('#inAppModalBackdrop')).display==='none'");
      console.log("PASS grounded listing and booking preview: "+c.category);
    }
    if(pass&&c.prompt==="kitchen tap is leaking")await capture("tap-discovery-"+expectedMode,"mobile","#thread .hub-answer:last-child");
    if(pass&&c.prompt==="I need someone to install a fan")await capture("fan-discovery-"+expectedMode,"mobile","#thread .hub-answer:last-child");
    if(!a||[429,503].includes(a.status))throw Error("Provider or rate limit; stopping without retry");
  }
  assert.equal(failed,0,"Discovery scenarios failed");
  console.log("PASS "+cases.length+" "+(live?"live":"offline")+" discovery scenarios");
}
