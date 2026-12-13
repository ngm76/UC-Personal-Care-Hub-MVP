import assert from "node:assert/strict";

export async function verifyHub({evaluate,waitFor,capture,cdp,origin,live=false}){
  const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const go=async(page)=>{await click(`nav a[href="#${page}"]`);await waitFor(`!document.querySelector("#${page}").hidden`);};
  const fill=(id,value)=>evaluate(`document.getElementById(${JSON.stringify(id)}).value=${JSON.stringify(value)}`);
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.readyState==='complete' && typeof sendHubTurn==='function'");
  await click("#washerReport");await waitFor("state.activeScreen==='washer-report'");
  assert.match(await evaluate("document.querySelector('#appRoot').innerText"),/Drum bearing|drum bearing/);
  await capture("hub-report","mobile");
  await click("button[onclick='saveWasherReport()']");await waitFor("state.activeScreen==='history'");
  const id=await evaluate("state.selectedApplianceId");
  await click("summary[aria-label='More care actions']");await click("button[onclick*='openAddExternalModal']");
  await fill("extAppliance","Washing machine");await fill("extDate","2026-11-02");
  await fill("extWork","Customer recorded a hose adjustment.");await fill("extProvider","Manufacturer");
  await click("#inAppModalContent button[type='submit']");
  await waitFor("state.appliances[state.selectedApplianceId].records.length===2");
  await go("care");await click(`#appRoot button[onclick="navigateTo('history','${id}')"]`);await waitFor("state.activeScreen==='history'");await click(`button[onclick="editHubPlan('${id}')"]`);
  await fill("hubReminder","2027-02-15");await fill("hubPlanDate","2027-02-20");
  assert.equal(await evaluate("!!document.querySelector('#hubPro')"),true,"A source-labelled demo professional must remain selectable alongside an external record");
  await click("#hubPro");
  await click("#hubPlanForm .primary");await go("home");await waitFor("document.querySelector('#homeUpcoming').innerText.includes('2027-02-15')");
  await capture("hub-home-saved","mobile");
  await go("profile");await click("#profileSettings input[value='Morning']");await capture("hub-profile","mobile");
  await cdp("Page.reload",{});await waitFor("document.readyState==='complete' && document.querySelector('#profileSettings input')?.checked");
  // Capture timing and allowlisted response metadata; never log request text.
  await evaluate(`window.hubEvidence=[];const oldFetch=window.fetch;window.fetch=async(...args)=>{
    const t=performance.now();const r=await oldFetch(...args);
    if(String(args[0]).endsWith("/api/continuity")){const b=await r.clone().json();window.hubEvidence.push({
      status:r.status,tool:b.tool,outcome:b.outcome,mode:b.mode,model:b.model,prompt:b.prompt_version,
      evidence:b.evidence,tokens:b.tokens,ms:Math.round(performance.now()-t)});}return r;}`);
  await go("ask");
  async function ask(text,expected,tool){
    const index=await evaluate("window.hubEvidence.length");
    await fill("message",text);await evaluate("document.querySelector('#form').requestSubmit()");
    if(/recent repair|service history/.test(text)){
      await waitFor("!![...document.querySelectorAll('#quick button')].find(b=>b.textContent==='Washing machine')");
      await evaluate("[...document.querySelectorAll('#quick button')].find(b=>b.textContent==='Washing machine').click()");
    }
    await waitFor(`window.hubEvidence.length>${index} && !busy`);
    const entry=await evaluate(`window.hubEvidence[${index}]`);
    assert.equal(entry.status,200,JSON.stringify(entry));assert.equal(entry.outcome,expected);
    assert.equal(entry.tool,tool);assert.equal(entry.mode,live?"groq":"offline");
    console.log("CARE EVIDENCE",JSON.stringify(entry));return entry;
  }
  await ask("My washing machine is making noise again after a recent repair.","Clarification needed","check_warranty_conditions");
  const coverage=await ask("Bearing","Possible coverage","check_warranty_conditions");
  assert.deepEqual(coverage.evidence,["00000000-0000-4000-8000-000000000044"]);
  await capture("hub-warranty","mobile","#thread .hub-answer:last-child");
  await click("#reset");
  const newNeed=await ask("Install a new water purifier","Possible service option","get_service_options");
  assert.deepEqual(newNeed.evidence,[]);
  await capture("hub-new-service","desktop");
  await click("#reset");
  const history=await ask("Washing machine service history","Service history","get_service_history");
  assert.equal(history.evidence.length,2);
  assert.match(await evaluate("document.querySelector('#thread').innerText"),/hose adjustment/);
  if(live){
    await click("#reset");
    const ambiguous=await ask("My washing machine is noisy","Clarification needed","clarify");
    assert.deepEqual(ambiguous.evidence,[]);
    const clarified=await ask("Only during the spin cycle","Possible service option","get_service_options");
    assert.deepEqual(clarified.evidence,[]);
  }
  await go("care");await capture("hub-centre","mobile");
  await click(`button[onclick="editHubPlan('${id}')"]`);await click("#clearHubPlan");
  await go("home");assert.doesNotMatch(await evaluate("document.querySelector('#homeUpcoming').innerText"),/2027-02-15/);
  await go("profile");await evaluate("window.confirm=()=>true");
  await click("#profileSettings button[onclick='resetDemoData()']");
  assert.equal(await evaluate("localStorage.getItem('uc-care-passport-v2')"),null);
  console.log("PASS P04 report, external visit, plans, professional, preferences, persistence, warranty, new service, scope isolation and reset");
}
