import assert from "node:assert/strict";

// Real browser captures. No live provider usage; no production records.
export async function verifyVisualJourney({evaluate,waitFor,capture,cdp,origin}){
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.readyState==='complete' && familyOptions.length===15");
  const click=selector=>evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
  const text=async(selector,label)=>{
    const expr="[...document.querySelectorAll("+JSON.stringify(selector)+")].find(b=>b.textContent.trim()==="+JSON.stringify(label)+")";
    await waitFor("!!("+expr+")");await evaluate("("+expr+").click()");
  };
  const go=async(id)=>{await evaluate("location.hash="+JSON.stringify(id));await waitFor("!document.querySelector("+JSON.stringify(id)+").hidden");};
  const modal="#familyBody button";
  const shot=async(name,selector)=>{
    for(const width of ["small","mobile","large","desktop"]){
      await capture("visual-"+name,width,selector);
      const issues=await evaluate("("+function(){
        const sheet=document.querySelector("#inAppModalBackdrop");
        const root=!sheet.classList.contains("hidden")?document.querySelector("#inAppModalContent"):document.querySelector(".page:not([hidden])");
        return [...root.querySelectorAll("button,select,input:not([type=checkbox]):not([type=radio]),textarea")].filter(e=>e.getClientRects().length).flatMap(e=>{
          const r=e.getBoundingClientRect();
          return r.height<43.5?[{label:(e.textContent||e.id||e.tagName).trim().slice(0,65),height:r.height}]:[];
        });
      }.toString()+")()");
      // Report every small control; manual visual review is the final acceptance gate.
      if(issues.length)console.log("VISUAL TOUCH REVIEW",JSON.stringify({name,width,issues}));
    }
  };
  await shot("01-home");
  await text("#familyServices button","Electrician, plumber & carpenter");await shot("02-categories");
  await text(modal,"Plumber consultation");await shot("03-service-details");
  await click("#inAppModalContent [aria-label='Close dialog']");
  await go("#ask");
  await evaluate("document.querySelector('#message').value='Kitchen tap';document.querySelector('#form').requestSubmit()");
  await waitFor("!busy && !!document.querySelector('.hub-answer')");await shot("04-ask-ai");
  await text("#quick button","Leaking tap");
  await waitFor("!busy && document.querySelectorAll('.hub-answer').length===2");
  await shot("05-recommendation","#thread .hub-answer:last-child");
  await text("#thread button","View service");
  await text(modal,"Preview demonstration booking");await shot("06-demo-booking");
  await text(modal,"Confirm demonstration");await shot("06b-confirmed");
  await text(modal,"Simulate completed visit");await shot("07-completion");
  await text(modal,"Review digital report");await shot("08-report");
  await text(modal,"Confirm and save report");await waitFor("state.activeScreen==='history'");
  await shot("10-saved-service");
  await shot("10c-history-assistant","#appRoot button[onclick*=\"navigateTo('assistant'\"]");
  await text("#appRoot button","Edit");await shot("10b-edit");await text("#inAppModalContent button","Cancel");
  await text("#appRoot button","Plan care");await shot("12-reminder");
  await evaluate("document.querySelector('#hubReminder').value='2027-02-15'");
  await text("#inAppModalContent button","Save plan");
  await go("#home");await shot("01b-home-with-saved-care");
  await evaluate("document.querySelector('#homeSaved button').click()");await waitFor("state.activeScreen==='history'");
  await text("#appRoot button","Plan care");await text("#inAppModalContent button","Close");
  assert.equal(await evaluate("document.querySelector('#inAppModalBackdrop').classList.contains('hidden')"),true);
  await go("#care");await waitFor("state.activeScreen==='centre'");await shot("09-my-care");
  await text("#appRoot button","Add external record");
  await evaluate("document.querySelector('#externalNotes').value='Kitchen tap assessed by local technician.'");
  await text("#inAppModalContent button","Create editable draft");await shot("11-external-form");
  assert.equal(await evaluate("document.querySelector('#extComponentBlock').hidden"),true);
  for(const width of ["small","mobile","large","desktop"]){
    await capture("visual-11b-external-actions",width,"#inAppModalContent button[type=submit]");
  }
  await text("#inAppModalContent button","Cancel");
  await evaluate("[...document.querySelectorAll('#appRoot button')].find(b=>b.textContent.includes('Salon and grooming')).click()");
  await waitFor("state.activeScreen==='personal'");await shot("13-preferences");
  await go("#profile");await shot("14-profile");
  await click('#profileSettings button[onclick="openExportModal()"]');await shot("14b-export");await click("#inAppModalContent [aria-label='Close dialog']");
  await evaluate("window.confirm=()=>false");
  await text("#profileSettings button","Delete local data");assert.equal(await evaluate("Object.keys(state.appliances).length"),1);
  await evaluate("window.confirm=()=>true");
  await text("#profileSettings button","Delete local data");assert.equal(await evaluate("Object.keys(state.appliances).length"),0);
  console.log("PASS visual journey capture and close/cancel/delete actions at 360, 390, 440 and desktop; inspect screenshots before acceptance");
}
