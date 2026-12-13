import assert from "node:assert/strict";

// Synthetic task observations, not real customer behaviour or retention events.
export async function verifyCareConnections({evaluate,waitFor,capture,cdp,origin}){
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.readyState==='complete' && familyOptions.length===15");
  const click=selector=>evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
  const text=async(selector,label)=>{
    const exp="[...document.querySelectorAll("+JSON.stringify(selector)+")].find(b=>b.textContent.trim()==="+JSON.stringify(label)+")";
    await waitFor("!!("+exp+")");await evaluate("("+exp+").click()");
  };
  const go=async(hash)=>{await evaluate("location.hash="+JSON.stringify(hash));await waitFor("!document.querySelector("+JSON.stringify(hash.split("/")[0])+").hidden");};
  const modal="#familyBody button";
  const body=()=>evaluate("document.querySelector('#familyBody').innerText");
  // Fixture scope and category compatibility for every listed option.
  assert.equal(await evaluate("familyOptions.every(o=>demoVisit({option:o}).guidance && demoVisit({option:o}).finding)"),true);
  await go("#profile");await click("#profileSettings input[value='Morning']");await click("#profileSettings input[value='Fragrance-free products']");
  await go("#ask");
  await evaluate("document.querySelector('#message').value='Can someone install a wall shelf?';document.querySelector('#form').requestSubmit()");
  await waitFor("!busy && !!document.querySelector('.hub-answer')");
  assert.match(await evaluate("document.querySelector('.hub-answer').innerText"),/Possible service option/);
  await text("#thread button","View service");
  assert.equal(await evaluate("!!document.querySelector('#familyBody input[value=\"Fragrance-free products\"]')"),false);
  await click('#familyBody input[value="Morning"]');
  await text(modal,"Preview demonstration booking");
  assert.equal(await evaluate("document.querySelector('#familyBody input[value=\"Morning\"]').checked"),true);
  await text(modal,"Confirm demonstration");
  assert.match(await body(),/Applied preferences · Morning/);
  await text(modal,"Simulate completed visit");await text(modal,"Review digital report");
  assert.match(await body(),/Mounted a wall shelf/);
  assert.match(await body(),/Illustrative demo workmanship follow-up/);
  await text(modal,"Confirm and save report");
  await waitFor("state.activeScreen==='history'");
  const id=await evaluate("state.selectedApplianceId");
  await go("#care");await waitFor("state.activeScreen==='centre'");
  assert.match(await evaluate("document.querySelector('#appRoot').innerText"),/Monitor for movement/);
  await click("#appRoot button[onclick=\"editHubPlan('"+id+"')\"]");
  await evaluate("document.querySelector('#hubReminder').value='2027-02-15';document.querySelector('#hubPlanDate').value='2027-02-20'");
  await click("#hubPro");await click("#hubPlanForm .primary");
  await cdp("Page.reload",{});await waitFor("document.readyState==='complete' && familyOptions.length===15");
  assert.equal(await evaluate("state.appliances["+JSON.stringify(id)+"].planDate"),"2027-02-20");
  await text("#appRoot button","Review planned service");
  await text(modal,"Preview demonstration booking");
  assert.equal(await evaluate("document.querySelector('#familyBody select').value"),id);
  assert.equal(await evaluate("document.querySelector('#bookingPreferredPro').checked"),false);
  assert.equal(await evaluate("document.querySelector('#familyBody input[value=\"Morning\"]').checked"),false);
  await click("#bookingPreferredPro");
  await text(modal,"Confirm demonstration");
  assert.match(await body(),/Requested professional.*not allocated/);
  assert.doesNotMatch(await body(),/Applied preferences/);
  await capture("care-connections-booking","mobile");
  await text(modal,"Simulate completed visit");await text(modal,"Review digital report");
  await text(modal,"Confirm and save report");
  await waitFor("state.activeScreen==='history'");
  assert.equal(await evaluate("state.appliances["+JSON.stringify(id)+"].records.length"),2);
  await text("#appRoot button","Ask about all 2 visits");
  await text("#quick button","Warranty information");
  await waitFor("!busy && !!document.querySelector('.hub-answer')");
  const answer=await evaluate("document.querySelector('.hub-answer:last-child').innerText");
  assert.match(answer,/Coverage unknown/);assert.match(answer,/Illustrative demo workmanship/);
  assert.equal(await evaluate("!![...document.querySelectorAll('.hub-answer button')].find(b=>b.textContent==='View service')"),false);
  await go("#care");await waitFor("state.activeScreen==='centre'");
  await click("#appRoot button[onclick=\"editHubPlan('"+id+"')\"]");await click("#clearHubPlan");
  assert.equal(await evaluate("state.appliances["+JSON.stringify(id)+"].planDate"),"");
  assert.ok(await evaluate("state.appliances["+JSON.stringify(id)+"].preferredPro"));
  // Personal-care preferences appear only for a compatible service and are unchecked by default.
  await go("#home");await text("#familyServices button","Men's grooming & massage");await text(modal,"Haircut for men");
  assert.equal(await evaluate("document.querySelector('#familyBody input[value=\"Fragrance-free products\"]').checked"),false);
  await click("#inAppModalContent [aria-label='Close dialog']");
  await go("#profile");await evaluate("window.confirm=()=>true");await click("#profileSettings button[onclick='resetDemoData()']");
  console.log("PASS integrated care connections: report guidance, plan reuse, opt-in preferences, preferred professional, same-item history, documented terms, clear plan");
}
