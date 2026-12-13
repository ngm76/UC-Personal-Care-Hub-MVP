import assert from "node:assert/strict";

// Real browser captures. No live provider usage; no production records.
export async function verifyVisualJourney({evaluate,waitFor,capture,cdp,origin}){
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.readyState==='complete' && familyOptions.length===33");
  const click=selector=>evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
  const pointerClick=async expression=>{
    const point=await evaluate("(()=>{const el="+expression+";if(!el)throw Error('Missing pointer target');el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);return {x,y,reachable:!!hit&&(hit===el||el.contains(hit)),hit:hit?.id||hit?.className||hit?.tagName};})()");
    assert.ok(point.reachable,"Pointer target is covered: "+JSON.stringify(point));
    await cdp("Input.dispatchMouseEvent",{type:"mousePressed",x:point.x,y:point.y,button:"left",clickCount:1});
    await cdp("Input.dispatchMouseEvent",{type:"mouseReleased",x:point.x,y:point.y,button:"left",clickCount:1});
  };
  const sheetClosed=()=>evaluate("document.querySelector('#inAppModalBackdrop').classList.contains('hidden') && getComputedStyle(document.querySelector('#inAppModalBackdrop')).display==='none'");
  assert.ok(await sheetClosed(),"Closed backdrop must not render on initial page load");
  const text=async(selector,label)=>{
    const expr="[...document.querySelectorAll("+JSON.stringify(selector)+")].find(b=>b.textContent.trim()==="+JSON.stringify(label)+")";
    await waitFor("!!("+expr+")");await evaluate("("+expr+").click()");
  };
  const go=async(id)=>{await evaluate("location.hash="+JSON.stringify(id));await waitFor("!document.querySelector("+JSON.stringify(id)+").hidden");};
  const modal="#familyBody button";
  const shot=async(name,selector)=>{
    for(const width of ["small","mobile","large","desktop"]){
      await capture("visual-"+name,width,selector);
      assert.equal(await evaluate("document.querySelector('.academic').textContent"),"Concept Preview");
      assert.equal(await evaluate("!!document.querySelector('footer a[href=\"#evaluator\"]')"),false);
      assert.equal(await evaluate("!!document.querySelector(\'#evaluator\')"),false);
      assert.equal(await evaluate("!!document.querySelector(\'#profileSettings a[href=\"#evaluator\"]\')"),false);
      if(name==="04-ask-ai"||name==="05-recommendation"){
        assert.ok(await evaluate("(()=>{const t=document.querySelector('#message'),s=document.querySelector('#send'),a=t.getBoundingClientRect(),b=s.getBoundingClientRect();return getComputedStyle(t).resize==='none'&&Math.abs(a.bottom-b.bottom)<2&&b.width>=43.5&&a.right<=b.left;})()"),"Composer alignment "+width);
      }
      const visibility=await evaluate("(()=>{const el=document.querySelector('#inAppModalBackdrop');return {closed:el.classList.contains('hidden'),display:getComputedStyle(el).display,boxes:el.getClientRects().length};})()");
      assert.equal(visibility.display==="none",visibility.closed,"Backdrop display must match dialog state: "+name+" "+width);
      if(visibility.closed)assert.equal(visibility.boxes,0,"Closed backdrop must have no layout boxes");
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
  await pointerClick("[...document.querySelectorAll('#familyServices button')].find(b=>b.textContent.trim()==='Electrician, plumber & carpenter')");
  await waitFor("!document.querySelector('#inAppModalBackdrop').classList.contains('hidden')");
  await shot("02-categories");
  await text(modal,"Plumber consultation");await shot("03-service-details");
  await pointerClick("document.querySelector('#inAppModalContent [aria-label=\"Close dialog\"]')"); 
  assert.ok(await sheetClosed(),"Close must remove the backdrop from pointer hit testing");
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
  await text("#appRoot button","View report");await shot("10d-report-detail");await click("#inAppModalContent [aria-label='Close dialog']");
  await click("summary[aria-label='More record actions']");await shot("10e-record-menu");
  await shot("10c-history-assistant","#appRoot button[onclick*=\"navigateTo('assistant'\"]");
  await text("#appRoot button","Edit");await shot("10b-edit");await text("#inAppModalContent button","Cancel");
  await text("#appRoot button","Set a care reminder / plan");await shot("12-reminder");
  await evaluate("document.querySelector('#hubReminder').value='2027-02-15'");
  await text("#inAppModalContent button","Save plan");
  await go("#home");await shot("01b-home-with-saved-care");
  await evaluate("document.querySelector('#homeSaved button').click()");await waitFor("state.activeScreen==='history'");
  await text("#appRoot button","Edit reminder / plan");await click("#inAppModalContent [aria-label='Close dialog']");
  assert.ok(await sheetClosed(),"Closing plan must remove the rendered backdrop");
  await go("#care");await waitFor("state.activeScreen==='centre'");await shot("09-my-care");
  await text("#appRoot button","+ Add");await shot("09b-add-menu");await text("#inAppModalContent button","Add external record");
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
