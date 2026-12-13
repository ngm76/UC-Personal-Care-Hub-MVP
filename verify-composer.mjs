import assert from "node:assert/strict";

// Targeted UI-only verification. All requests are offline; no provider calls.
export async function verifyComposer({evaluate,waitFor,capture,cdp,origin}){
  await cdp("Page.navigate",{url:origin+"#ask"});
  await waitFor("document.readyState==='complete' && !document.querySelector('#ask').hidden");
  const input=async value=>evaluate("(()=>{const m=document.querySelector('#message');m.value="+JSON.stringify(value)+";m.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const submit=()=>evaluate("document.querySelector('#form').requestSubmit()");
  const inspect=()=>evaluate("("+function(){
    const form=document.querySelector("#form"),m=document.querySelector("#message"),send=document.querySelector("#send");
    const f=form.getBoundingClientRect(),a=m.getBoundingClientRect(),b=send.getBoundingClientRect(),nav=document.querySelector(".bar nav").getBoundingClientRect(),style=getComputedStyle(m);
    const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
    return {heading:document.querySelector("#ask h1").textContent,placeholder:m.placeholder,disabled:send.disabled,busy:form.getAttribute("aria-busy"),visible:!form.hidden&&f.top>=0&&f.bottom<=nav.top+1,aligned:Math.abs(a.bottom-b.bottom)<2&&a.right<=b.left+1,touch:b.width>=43.5&&b.height>=43.5,innerBorder:style.borderTopWidth,innerOutline:style.outlineStyle,resize:style.resize,height:a.height,reachable:!!hit&&(hit===send||send.contains(hit))};
  }.toString()+")()");
  const check=async(width,state)=>{
    await capture("composer-"+state,width,"#form");
    const x=await inspect();
    assert.equal(x.heading,"AI Service Advisor");
    assert.equal(x.placeholder,"Describe your service need…");
    assert.equal(x.innerBorder,"0px");assert.equal(x.innerOutline,"none");assert.equal(x.resize,"none");
    assert.ok(x.visible&&x.aligned&&x.touch&&x.reachable,JSON.stringify({width,state,x}));
    return x;
  };
  for(const width of ["small","mobile","wide"]){
    await input("");let x=await check(width,"empty");assert.ok(x.disabled);assert.equal(x.busy,"false");
    await input("   ");assert.ok((await inspect()).disabled);
    await input("My kitchen tap is leaking");await evaluate("document.querySelector('#message').focus()");
    x=await check(width,"focused");assert.equal(x.disabled,false);
    assert.ok(await evaluate("getComputedStyle(document.querySelector('#form')).outlineWidth==='1px'"));
    await input("I need help with my kitchen tap.\nWater is dripping even after I shut it.\nPlease help me understand the next step.");
    const grown=await check(width,"multiline");assert.ok(grown.height>x.height&&grown.height<=132.5);
    await input("");x=await check(width,"cleared");assert.ok(x.disabled);assert.ok(x.height<=44.5);
  }
  // Keep a real draft while a controlled network failure is in progress.
  await input("My kitchen tap is leaking");
  await evaluate("window.composerRealFetch=window.fetch;window.fetch=(...args)=>String(args[0]).endsWith('/api/continuity')?new Promise((resolve,reject)=>{window.failComposerRequest=()=>reject(Error('Synthetic connection failure'))}):window.composerRealFetch(...args)");
  await submit();await waitFor("busy && !!window.failComposerRequest");
  const processing=await check("mobile","processing");assert.ok(processing.disabled);assert.equal(processing.busy,"true");
  await evaluate("window.failComposerRequest()");await waitFor("!busy&&!document.querySelector('#retry').hidden");
  const error=await check("mobile","error");assert.equal(error.disabled,false);assert.equal(error.busy,"false");
  await evaluate("window.fetch=window.composerRealFetch;document.querySelector('#retry').click()");
  await waitFor("!busy&&!!document.querySelector('.hub-answer')");
  for(const width of ["small","mobile","wide"]){
    await check(width,"recommendation");
    assert.ok((await inspect()).disabled,"Cleared composer must not send");
    await input("How much will it cost?");assert.equal((await inspect()).disabled,false);
    await input("");
  }
  console.log("PASS composer at 360, 390 and 430px: empty, focus, multiline, processing, error, retry and recommendation");
}
