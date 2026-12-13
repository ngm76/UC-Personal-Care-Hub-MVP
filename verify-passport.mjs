import assert from "node:assert/strict";

export async function verifyPassport({evaluate,waitFor,capture,cdp,origin,size}) {
  const run = async code => evaluate(`(() => {${code}})()`);
  const click = selector => run(`const b=document.querySelector(${JSON.stringify(selector)});const d=b.closest('details');if(d&&!d.open)d.querySelector('summary').click();b.click()`);
  const textButton = label => run(`const all=[...document.querySelectorAll("#appRoot button, #inAppModalContent button, #ask button, dialog button, nav a")].filter(b=>b.textContent.trim()===${JSON.stringify(label)});let b=all.find(b=>b.getClientRects().length);if(!b){b=all.find(b=>b.closest('details')?.getClientRects().length);if(b)b.closest('details').querySelector('summary').click();}if(!b||!b.getClientRects().length)throw Error("Missing visible button: "+${JSON.stringify(label)});b.click();`);
  const fill = (id,value) => run(`const el=document.getElementById(${JSON.stringify(id)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event("input",{bubbles:true}));`);
  const fixture = "Cleaned the blue filter. Parts: replaced inlet seal. Observed normal flow.";
  const saved = () => evaluate("JSON.parse(localStorage.getItem('uc-care-passport-v2'))");
  const pageText = () => evaluate("document.querySelector('.page:not([hidden])').innerText");
  const reload = async () => {
    await cdp("Page.navigate",{url:origin+"/?reload="+Date.now()+"#care"});
    await waitFor("document.querySelector('#appRoot')?.textContent.includes('Your home and personal care')");
  };
  async function draft(name,notes,date) {
    await textButton("Open service report");await fill("profileName",name);await fill("reportDate",date);
    await fill("rawNotesInput",notes);await click("#btnDraftAi");
    await waitFor("document.querySelector('button[onclick=\"toggleEditReport()\"]')?.disabled===false");
  }
  async function external(name,date,work){
    if(await evaluate("state.activeScreen==='centre'"))await textButton("+ Add");
    await textButton("Add external record");
    await fill("extAppliance",name);await fill("extDate",date);await fill("externalNotes",work);await textButton("Create editable draft");await waitFor("document.querySelector('#extWork').value.length>0");
    await textButton("Save record");
  }
  async function ask(){
    await textButton("Ask about this history");await textButton("Warranty information");
    await waitFor("document.querySelector('#thread')?.textContent.includes('Review service brief')");
  }
  await draft("Never saved",fixture,"2026-10-10");
  await textButton("View report without saving");assert.equal(await saved(),null);
  await reload();assert.ok(!(await pageText()).includes("Never saved"));

  await draft("Laundry washer",fixture,"2026-10-11");await textButton("Edit");
  await fill("editWork","Cleaned the blue inlet filter.");await textButton("Done editing");
  await capture("service-report",size);await click("#confirmed");await textButton("Save to My Care Centre");
  let data = await saved();
  let profile=Object.values(data.appliances)[0];
  assert.equal(profile.records.length,1);assert.equal(profile.name,"Laundry washer");assert.equal(profile.records[0].source,"Customer-edited report");
  assert.equal(profile.records[0].warrantyFlag,"Not documented.");
  assert.ok(!JSON.stringify(data).includes("rawNotes"));
  const washerId=profile.id, visitId=profile.records[0].id;
  await textButton("My Care");
  await external("Laundry washer","2026-06-02","Customer noted a hose adjustment.");
  await textButton("My Care");
  await external("Kitchen oven","","Oven-only hinge record.");
  await reload();assert.ok((await pageText()).includes("Date unknown"));await capture("care-centre",size);
  await run(`[...document.querySelectorAll('#appRoot button')].find(b=>b.textContent.includes('Laundry washer')).click()`);
  assert.deepEqual((await saved()).appliances[washerId].records.map(r=>r.date),["2026-10-11","2026-06-02"]);
  assert.ok(!(await pageText()).includes("Oven-only"));await click(".visit-selection");
  await textButton("Refresh selected");await waitFor("state.aiHistorySummary[state.selectedApplianceId]?.includes('blue inlet')");
  await capture("appliance-history",size);await ask();
  assert.ok((await pageText()).includes("blue inlet"));assert.ok(!(await pageText()).includes("hose adjustment"));
  await textButton("Review service brief");
  assert.ok((await evaluate("document.getElementById('summary').value")).includes("blue inlet"));
  assert.ok(!(await evaluate("document.getElementById('summary').value")).includes("hose adjustment"));
  await run("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.testCopy=text}})");
  await textButton("Copy brief");assert.ok((await evaluate("window.testCopy")).includes("blue inlet"));
  await click("#closeBrief");await run("history.back()");await waitFor("state.activeScreen==='history' && !document.querySelector('#care').hidden");
  await run("window.confirm=()=>true");
  await click(`button[onclick*="removeRecord"][onclick*="${visitId}"]`);
  assert.ok(!(await pageText()).includes("blue inlet"));
  await click(".visit-selection");await textButton("Refresh selected");await waitFor("state.aiHistorySummary[state.selectedApplianceId]?.includes('hose adjustment')");
  await ask();assert.ok(!(await pageText()).includes("blue inlet"));
  assert.ok((await pageText()).includes("hose adjustment"));
  await run("history.back()");await waitFor("!document.querySelector('#care').hidden");await textButton("Edit");await fill("field-workPerformed","Revised external note.");
  await textButton("Save changes");assert.ok(!(await pageText()).includes("hose adjustment"));
  await textButton("Remove");assert.ok((await pageText()).includes("No service record added"));

  await textButton("My Care");
  await run("[...document.querySelectorAll('#appRoot button')].find(b=>b.textContent.includes('Salon and grooming')).click()");
  await fill("newPrefInput","Explain options first");await textButton("Add");
  assert.deepEqual((await saved()).personalCarePreferences,["Explain options first"]);
  await capture("personal-care",size);await textButton("Ask about my preferences");await click("#quick button");await waitFor("document.querySelector('#thread').innerText.includes('Your selected preferences')");await textButton("My Care");await textButton("Export Summary");
  assert.ok((await evaluate("document.getElementById('exportPreview').textContent")).includes("Kitchen oven"));
  await run("closeInAppModal();window.originalWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('Quota')}");
  await external("Failed save","2026-10-31","Test record");
  assert.ok((await evaluate("document.getElementById('toastContainer').textContent")).includes("Could not save"));
  assert.ok(!JSON.stringify(await saved()).includes("Failed save"));await run("Storage.prototype.setItem=window.originalWrite;closeInAppModal()");
  const beforeExample = await saved();
  await textButton("Home");
  await click('nav a[href="#profile"]');await waitFor("!document.querySelector('#profile').hidden");await click('#profileSettings a[href="#evaluator"]');await waitFor("!document.querySelector('#evaluator').hidden");await click("#openExample");
  await click(".visit-fields summary");
  await fill("profileName","Kitchen oven");
  await click("#includeHistory");
  await click("#confirmed");
  await textButton("Save to My Care Centre");
  assert.deepEqual(await saved(), beforeExample, "Conflicting destination must leave every saved profile unchanged");
  assert.match(await evaluate("document.getElementById('toastContainer').innerText"), /Living room AC/);

  await fill("profileName","Living room AC");
  // Replay the click on the same button before the next user interaction.
  await run("const b=document.querySelector('button[onclick*=saveReportToCareCentre]');b.click();b.click();");
  const profiles = Object.values((await saved()).appliances);
  const ac = profiles.find(p=>p.name==="Living room AC");
  assert.deepEqual(ac.records.map(r=>r.date), ["2026-12-11","2026-06-15","2025-03-20"]);
  assert.equal(new Set(ac.records.map(r=>r.id)).size,3);
  for(const prior of Object.values(beforeExample.appliances)){
    assert.deepEqual(profiles.find(p=>p.id===prior.id),prior);
  }
  await reload();
  for(let visit=0;visit<2;visit++){
    await textButton("Home");
    await click('nav a[href="#profile"]');await waitFor("!document.querySelector('#profile').hidden");await click('#profileSettings a[href="#evaluator"]');await waitFor("!document.querySelector('#evaluator').hidden");await click("#openExample");
    await waitFor("state.activeScreen==='history'");
    assert.equal(await evaluate("document.querySelectorAll('.visit-selection').length"),3);
  }
  await textButton("Ask about all 3 visits");
  await textButton("Should I book a gas refill?");
  await waitFor("document.querySelector('.care-guidance')?.innerText.includes('assessment')");
  assert.equal((await saved()).appliances[ac.id].records.length,3);
  await textButton("My Care");
  await run("window.confirm=()=>true");
  console.log("PASS AC attribution, conflicting oven destination, repeated save, persistent three-visit timeline and history assistance");
  await textButton("Delete all local data");assert.equal(await saved(),null);
  console.log("PASS care operations B-J: report review, optional enrolment, profile creation, external records, persistence, ordered history, isolated selected context, edit/delete invalidation, brief copy, export, preferences, reset and failed storage");
}
