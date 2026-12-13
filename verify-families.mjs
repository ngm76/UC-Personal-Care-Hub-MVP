import assert from "node:assert/strict";

// Synthetic fixtures. No real booking, provider contact or production outcome.
export async function verifyFamilies({evaluate,waitFor,capture,cdp,origin}){
  const clickText=async(selector,label)=>{
    const expr='[...document.querySelectorAll('+JSON.stringify(selector)+')].find(b=>b.textContent.trim()==='+JSON.stringify(label)+')';
    await waitFor('!!('+expr+')');
    await evaluate('('+expr+').click()');
  };
  const go=async(hash)=>{
    await evaluate('location.hash='+JSON.stringify(hash));
    await waitFor('!document.querySelector('+JSON.stringify(hash)+').hidden');
  };
  const modal="#familyBody button";
  const visits=()=>evaluate('Object.values(state.appliances).flatMap(p=>p.records).length');
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.readyState==='complete' && familyOptions.length===33 && document.querySelectorAll('#familyServices button').length===6");
  await go("#home");
  await capture("families-home","mobile");
  const cases=[
    ["ac","AC & appliance repair","AC repair","My air conditioner is not cooling"],
    ["cleaning","Cleaning & pest control","Furnished apartment - Home deep cleaning","I need a deep clean for my apartment"],
    ["women_grooming","Women's salon & spa","Threading","I need eyebrow threading"],
    ["men_grooming","Men's grooming & massage","Haircut for men","I need a hair cut for men"],
    ["plumber","Electrician, plumber & carpenter","Plumber consultation","kitchen tap is leaking"],
    ["painting","Painting & home improvement","Home Painting Consultation","I want to repaint my house"]
  ];
  const count=await visits();
  for(const [id,family,title,request] of cases){
    await go("#home");
    await clickText("#familyServices button",family);
    await clickText(modal,title);
    await clickText(modal,"Preview demonstration booking");
    if(id==="ac"){
      await clickText(modal,"Back to service details");
      assert.equal(await visits(),count);
      await clickText(modal,"Preview demonstration booking");
    }
    await clickText(modal,"Confirm demonstration");
    await clickText(modal,"Simulate completed visit");
    await clickText(modal,"Review digital report");
    assert.match(await evaluate("document.querySelector('#familyBody').innerText"),/Simulated visit/);
    if(id==="women_grooming")await capture("family-personal-report","mobile");
    if(id==="ac"){
      await clickText(modal,"Leave without saving");
      assert.equal(await visits(),count);
      // Reopen the same completed demo; no new visit.
      await evaluate("familyReport(familyBooking)");
    }
    await clickText(modal,"Confirm and save report");
    await waitFor("state.activeScreen==='history'");
    assert.equal(await evaluate("state.appliances[state.selectedApplianceId].category"),id);
    assert.equal(await evaluate("state.appliances[state.selectedApplianceId].records.length"),1);
    const savedCount=await visits();
    await evaluate("familyReport(familyBooking)");
    await clickText(modal,"View saved history");
    assert.equal(await visits(),savedCount);
    await go("#ask");
    await evaluate("document.querySelector('#reset').click()");
    await evaluate('document.querySelector("#message").value='+JSON.stringify(request)+';document.querySelector("#form").requestSubmit()');
    await waitFor("!busy && !!document.querySelector('#thread .hub-answer')");
    assert.equal(await evaluate("hubConversation.category"),id);
    assert.match(await evaluate("document.querySelector('#thread .hub-answer:last-child').innerText"),/Possible service option/);
    assert.equal(await evaluate("!!hubConversation.profile"),false);
    if(id==="plumber"){
      // Follow the actual recommendation CTA all the way to a second visit, and retrieve that saved subject.
      await clickText("#thread button","View service");
      await clickText(modal,"Preview demonstration booking");
      await clickText(modal,"Confirm demonstration");
      await clickText(modal,"Simulate completed visit");
      await clickText(modal,"Review digital report");
      await capture("tap-journey-report","mobile");
      // Save as a separate subject to test explicit selection on future history requests.
      await clickText(modal,"Confirm and save report");
      await waitFor("state.activeScreen==='history'");
      await clickText("#appRoot button","Ask about all 1 visits");
      await clickText("#quick button","Last selected visit");
      await waitFor("!busy && !!document.querySelector('#thread .hub-answer')");
      assert.match(await evaluate("document.querySelector('#thread .hub-answer:last-child').innerText"),/Service history/);
      assert.equal(await evaluate("hubConversation.ids.length"),1);
      assert.equal(await evaluate("hubConversation.profile===state.selectedApplianceId"),true);
      await capture("tap-journey-history","mobile","#thread .hub-answer:last-child");
      await evaluate("document.querySelector('#reset').click()");
      await evaluate('document.querySelector("#message").value="Plumber service history";document.querySelector("#form").requestSubmit()');
      await clickText("#quick button","Continue without history");
      await waitFor("!busy && !!document.querySelector('#thread .hub-answer')");
      assert.equal(await evaluate("!!hubConversation.profile"),false);
      assert.match(await evaluate("document.querySelector('#thread .hub-answer:last-child').innerText"),/no saved visit/i);
    }
    console.log("PASS family lifecycle + natural language "+id);
  }
  assert.equal(await visits(),count+7);
  await go("#ask");
  await evaluate("document.querySelector('#reset').click()");
  await evaluate('document.querySelector("#message").value="Carpenter installation";document.querySelector("#form").requestSubmit()');
  await waitFor("!busy && !!document.querySelector('#thread .hub-answer')");
  assert.match(await evaluate("document.querySelector('#thread .hub-answer:last-child').innerText"),/Clarification needed/);
  await clickText("#quick button","Ceiling mounting");
  await waitFor("!busy && document.querySelectorAll('#thread .hub-answer').length===2");
  assert.match(await evaluate("document.querySelector('#thread .hub-answer:last-child').innerText"),/Outside this catalogue/);
  // Same-category return without forced warranty and cross-category switch without reset.
  await evaluate("document.querySelector('#reset').click()");
  const ask=async(text,expected,n)=>{
    await evaluate("document.querySelector('#message').value="+JSON.stringify(text)+";document.querySelector('#form').requestSubmit()");
    await waitFor("!busy && document.querySelectorAll('#thread .hub-answer').length==="+n);
    assert.match(await evaluate("document.querySelector('#thread .hub-answer:last-child').innerText"),new RegExp(expected));
  };
  await ask("I would like a haircut for men again","Possible service option",1);
  await ask("I want to repaint my bedroom","Possible service option",2);
  assert.equal(await evaluate("hubConversation.category"),"painting");
  assert.equal(await evaluate("!!hubConversation.profile"),false);
  await ask("Clean my bathroom","Possible service option",3);
  assert.equal(await evaluate("hubConversation.category"),"bathroom_cleaning");
  await clickText("#thread .hub-answer:last-child button","View service");
  assert.match(await evaluate("document.querySelector('#inAppModalContent').innerText"),/Intense bathroom cleaning/);
  await clickText("#familyBody button","Preview demonstration booking");
  await clickText("#familyBody button","Confirm demonstration");
  await clickText("#familyBody button","Simulate completed visit");
  await clickText("#familyBody button","Review digital report");
  await clickText("#familyBody button","Leave without saving");
  await cdp("Page.reload",{});
  await waitFor("document.readyState==='complete' && familyOptions.length===33");
  assert.equal(await visits(),count+7);
  await go("#care");
  await capture("families-saved","desktop");
  // Safety takes precedence over multiple competing intents.
  await go("#ask");
  await evaluate("document.querySelector('#reset').click()");
  await evaluate('document.querySelector("#message").value="My AC is sparking and I need a plumber";document.querySelector("#form").requestSubmit()');
  await waitFor("!busy && !!document.querySelector('#thread .hub-answer')");
  assert.match(await evaluate("document.querySelector('#thread .hub-answer:last-child').innerText"),/Safety first/);
  assert.equal(await evaluate("!![...document.querySelectorAll('#thread button')].find(b=>b.textContent==='View service')"),false);
  await go("#profile");
  await evaluate("window.confirm=()=>true;resetDemoData()");
  await waitFor("Object.keys(state.appliances).length===0");
  console.log("PASS six families, optional save, duplicate save prevention, reload, no unrelated context, hazard priority and reset");
}
