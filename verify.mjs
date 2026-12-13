import {verifyHub} from "./verify-hub.mjs";
import {verifyFamilies} from "./verify-families.mjs";
import {verifyLiveFamilies} from "./verify-live-families.mjs";
import {verifyDiscovery} from "./verify-discovery.mjs";
import {verifyPassport} from "./verify-passport.mjs";
import {verifyVisualJourney} from "./verify-visual.mjs";
import {verifyCareConnections} from "./verify-care-connections.mjs";
import {verifyReminders} from "./verify-reminders.mjs";
import {verifyConversation} from "./verify-conversation.mjs";
import {verifySemantic} from "./verify-semantic.mjs";
import {verifyComposer} from "./verify-composer.mjs";
// Run with the project virtual environment active. Edge is used only for UI verification.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://127.0.0.1:18765";
const liveCheck = process.env.HUB_VERIFY_LIVE === "1" && process.env.HUB_LIVE_ENABLED === "1";
const server = spawn(process.env.PYTHON || "python", ["-m", "uvicorn", "app:app", "--port", "18765"], {stdio:"inherit",env:{...process.env,HUB_LIVE_ENABLED:liveCheck?"1":"0"}});
let browser;
async function ready(url) {
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch {}
    await delay(200);
  }
  throw Error("Readiness timed out: " + url);
}
try {
  assert.deepEqual(await ready(origin + "/api/health"), {status:"ready",mode:"mock",...(liveCheck?{continuity:"groq"}:{})});
  for(const [fixture,tool,result] of [["count-example","count_words",3],["uppercase-example","uppercase","SILVER LEAF"]]){
    const response=await fetch(origin+"/api/evaluate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fixture})});
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{mode:"mock",tool,result});
  }
  console.log("PASS both synthetic tools through the mock HTTP route");
  const profile = await mkdtemp(path.join(tmpdir(), "uc-browser-"));
  browser = spawn(process.env.EDGE || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ["--headless=new","--disable-gpu","--disable-background-networking","--no-first-run","--no-proxy-server",
     "--remote-debugging-port=19385","--user-data-dir=" + profile, origin], {windowsHide:true,stdio:"ignore"});
  const tabs = await ready("http://127.0.0.1:19385/json/list");
  const tab = tabs.find(t => t.type === "page" && t.url.startsWith(origin));
  assert.ok(tab);
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, fail) => {socket.onopen = ok; socket.onerror = fail;});
  let id = 0;
  function cdp(method, params) {
    const key = ++id;
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(Error("Browser timeout")), 10000);
      function receive(event) {
        const data = JSON.parse(event.data);
        if (data.id !== key) return;
        clearTimeout(timer);
        socket.removeEventListener("message",receive);
        if (data.error || data.result?.exceptionDetails) {
          const detail=data.result?.exceptionDetails;
          fail(Error("Browser operation failed ["+method+"]: "+(detail?.exception?.description||detail?.text||data.error?.message||"Unknown error")+(method==="Runtime.evaluate"?"\nExpression: "+String(params?.expression).slice(0,500):"")));
        }
        else ok(data.result);
      }
      socket.addEventListener("message",receive);
      socket.send(JSON.stringify({id:key,method,params}));
    });
  }
  const evaluate = async (expression) => (await cdp("Runtime.evaluate", {expression, awaitPromise:true,returnByValue:true})).result.value;
  async function waitFor(expression) {
    for (let attempt=0; attempt<(liveCheck?400:100); attempt++) {
      if (await evaluate(expression)) return;
      await delay(60);
    }
    throw Error("Timed out waiting for " + expression);
  }
  const sizes={small:[360,740],mobile:[390,844],wide:[430,900],large:[440,900],desktop:[1440,960]};
  async function resize(size) {
    const [width,height]=sizes[size];
    await cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:size!=="desktop"});
  }
  async function capture(screen,size,selector) {
    await resize(size);
    if(selector)await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:"center"})`);
    else await evaluate("window.scrollTo(0,0)");
    await delay(140);
    assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
    const layout=await evaluate(`(() => {
      const nav=document.querySelector(".bar nav").getBoundingClientRect();
      return {shell:document.body.offsetWidth, nav:nav.width, bottom:nav.bottom};
    })()`);
    assert.equal(layout.shell,Math.min(440,sizes[size][0]));
    assert.equal(layout.nav,layout.shell);
    assert.equal(layout.bottom,sizes[size][1]);
    if(process.env.CARE_SCREENSHOTS) {
      await mkdir(process.env.CARE_SCREENSHOTS,{recursive:true});
      const {data}=await cdp("Page.captureScreenshot",{format:"png",fromSurface:true});
      await writeFile(path.join(process.env.CARE_SCREENSHOTS,screen+"-"+size+".png"),Buffer.from(data,"base64"));
    }
  }
  await waitFor("document.readyState==='complete' && document.querySelectorAll('#familyServices .family-tile').length===6 && !document.querySelector('#services')");
  if(process.env.HUB_VERIFY_COMPOSER==="1"){
    if(liveCheck)throw Error("Composer checks are offline only");
    await verifyComposer({evaluate,waitFor,capture,cdp,origin});
    await cdp("Browser.close",{}).catch(()=>{});socket.close();
  }else if(liveCheck || process.env.HUB_VERIFY_SEMANTIC==="1"){
    if(!liveCheck)throw Error("Semantic comparison requires configured live AI. Offline regression uses existing switches.");
    await verifySemantic({evaluate,waitFor,capture,cdp,origin});
    await cdp("Browser.close",{}).catch(()=>{});socket.close();
  }else if(process.env.HUB_VERIFY_CONVERSATION==="1"){
    await verifyConversation({evaluate,waitFor,capture,cdp,origin,live:liveCheck});
    await cdp("Browser.close",{}).catch(()=>{});socket.close();
  }else if(process.env.HUB_VERIFY_REMINDERS==="1"){
    if(liveCheck)throw Error("Reminder checks are offline only");
    await verifyReminders({evaluate,waitFor,capture,cdp,origin});
    await cdp("Browser.close",{}).catch(()=>{});socket.close();
  }else if(process.env.HUB_VERIFY_CARE_CONNECTIONS==="1"){
    if(liveCheck)throw Error("Care connection verification is offline only");
    await verifyCareConnections({evaluate,waitFor,capture,cdp,origin});
    await cdp("Browser.close",{}).catch(()=>{});socket.close();
  }else if(process.env.HUB_VERIFY_DISCOVERY==="1"){
    await verifyDiscovery({evaluate,waitFor,capture,cdp,origin,live:liveCheck});
    await cdp("Browser.close",{}).catch(()=>{});socket.close();
  }else{
  if(liveCheck && process.env.HUB_VERIFY_FAMILIES==="1"){
    await verifyLiveFamilies({evaluate,waitFor,capture,cdp,origin});
  }else await verifyHub({evaluate,waitFor,capture,cdp,origin,live:liveCheck});
  if(liveCheck){
    await cdp("Browser.close",{}).catch(()=>{});socket.close();
  }else{
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.readyState==='complete' && document.querySelectorAll('#familyServices .family-tile').length===6 && !document.querySelector('#services')");
  for(const size of Object.keys(sizes)) await capture("home",size);
  await evaluate("document.querySelector('nav a[href=\"#care\"]').click()");
  await waitFor("document.querySelector('#appRoot')?.textContent.includes('Your home and personal care')");
  for(const size of ["mobile","desktop"]){
    await resize(size);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('nav a')].map(a=>a.textContent)"),["Home","My Care","Ask AI","Profile"]);
    await verifyPassport({evaluate,waitFor,capture,cdp,origin,size});
    console.log("PASS integrated care workflow at "+size);
  }
  await cdp("Page.navigate",{url:origin});
  await waitFor("document.querySelectorAll('#familyServices .family-tile').length===6 && !document.querySelector('#services')");
  const request="I need a curtain track installed on the ceiling.";
  await evaluate(`document.querySelector("#discovery").value=${JSON.stringify(request)};document.querySelector("#discover").requestSubmit()`);
  await waitFor("document.querySelectorAll('#quick button').length>0");
  await capture("ask-ai","mobile");
  const choice=await evaluate("document.querySelector('#quick button').textContent");
  await evaluate("window.realFetch=window.fetch;window.fetch=async()=>{throw Error('Synthetic offline failure')};document.querySelector('#quick button').click()");
  await waitFor("!document.querySelector('#retry').hidden");
  assert.equal(await evaluate("document.querySelector('#message').value"),choice);
  await evaluate("window.fetch=window.realFetch;document.querySelector('#retry').click()");
  await waitFor("!document.querySelector('#answer').hidden");
  assert.equal(await evaluate("!document.querySelector('#form').hidden"),true);
  assert.ok((await evaluate("document.querySelector('#fit').textContent")).includes("scope unknown"));
  assert.ok((await evaluate("document.querySelector('#summary').value")).includes(choice));
  await capture("ask-ai","desktop");
  await resize("mobile");
  await evaluate("document.querySelector('#answer').scrollIntoView({block:'start'})");
  if(process.env.CARE_SCREENSHOTS){
    const {data}=await cdp("Page.captureScreenshot",{format:"png"});
    await writeFile(path.join(process.env.CARE_SCREENSHOTS,"recommendation-mobile.png"),Buffer.from(data,"base64"));
  }
  await evaluate("document.querySelector('#reviewBrief').click()");
  await waitFor("document.querySelector('#brief').open");
  await evaluate("document.querySelectorAll('#briefFields input')[1].click()");
  assert.ok(!(await evaluate("document.querySelector('#summary').value")).includes(choice));
  await capture("service-brief","mobile");
  await capture("service-brief","desktop");
  await evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text},configurable:true});document.querySelector('#copy').click()");
  assert.equal(await evaluate("window.copied"),await evaluate("document.querySelector('#summary').value"));
  await evaluate("document.querySelectorAll('#briefFields input:checked').forEach(box=>box.click())");
  assert.equal(await evaluate("document.querySelector('#copy').disabled"),true);
  await evaluate("document.querySelector('#closeBrief').click()");
  await evaluate("document.querySelector('[data-vote=helpful]').click()");
  await waitFor("document.querySelector('#status').textContent.includes('Feedback received')");
  await evaluate("document.querySelector('#reset').click()");
  assert.equal(await evaluate("document.querySelectorAll('#thread .you').length"),0);
  await evaluate("location.hash='home'");
  await waitFor("!document.querySelector('#home').hidden");
  // The old example tiles have been removed from Home. Exercise the same
  // three example requests through the real public Home discovery form.
  assert.equal(await evaluate("document.querySelector('#services')===null && !document.querySelector('#home').innerText.includes('More discovery examples')"),true);
  for(const [topic,exampleIndex] of [["Repairs",1],["Cleaning",2],["Installation",0]]) {
    await evaluate("document.querySelector('#discovery').value=window.workspace.examples["+exampleIndex+"].request;document.querySelector('#discover').requestSubmit()");
    await waitFor("!document.querySelector('#ask').hidden && !busy && document.querySelectorAll('#thread .you').length>0");
    if(topic==="Repairs") {
      await waitFor("document.querySelector('#quick button')?.textContent==='Only during the spin cycle'");
      await capture("washer-follow-up","mobile");
      await evaluate("document.querySelector('#quick button').click()");
      await waitFor("document.querySelector('.hub-answer:last-child')?.innerText.includes('Washing machine fault assessment')");
      await evaluate("[...document.querySelectorAll('.hub-answer:last-child button')].find(b=>b.textContent==='Review service brief').click()");
      assert.ok((await evaluate("document.querySelector('#summary').value")).includes("Only during the spin cycle"));
      await evaluate("document.querySelector('#closeBrief').click()");
      await capture("washer-guidance","desktop");
    }
    await evaluate("location.hash='home'");
    await waitFor("!document.querySelector('#home').hidden");
  }
  console.log("PASS responsive three-screen navigation, category entry, contextual chips, retry, evidence card, copy payload, feedback, reset");
  await verifyFamilies({evaluate,waitFor,capture,cdp,origin});
  await verifyVisualJourney({evaluate,waitFor,capture,cdp,origin});
  await verifyCareConnections({evaluate,waitFor,capture,cdp,origin});
  await cdp("Emulation.setDeviceMetricsOverride",{width:360,height:740,deviceScaleFactor:1,mobile:true});
  await cdp("Page.navigate",{url:origin + "/check.html"});
  for(let i=0;i<100;i++) {
    const loaded = await cdp("Runtime.evaluate",{expression:"document.readyState === 'complete' && !!document.querySelector('#run')"});
    if(loaded.result.value) break;
    await delay(100);
  }
  const page = await cdp("Runtime.evaluate", {awaitPromise:true,returnByValue:true,expression:`
    (async () => {
      if (document.readyState !== "complete") await new Promise(ok => window.addEventListener("load", ok, {once:true}));
      document.querySelector("#run").click();
      for (let i=0;i<50 && document.querySelector("#run").disabled;i++) await new Promise(ok=>setTimeout(ok,100));
      return [document.querySelector("#result").textContent, document.documentElement.scrollWidth];
    })()`});
  assert.deepEqual(page.result.value, ["Connected. Mock backend replied with pong.",360]);
  console.log("PASS mobile browser click, real HTTP mock reply, 360px layout");
  await cdp("Browser.close",{}).catch(()=>{});
  socket.close();
  async function post(body, type="application/json") {
    return (await fetch(origin+"/api/check",{method:"POST",headers:{"Content-Type":type},body})).status;
  }
  assert.equal(await post("{"),422);
  assert.equal(await post('{"fixture":"other"}'),422);
  assert.equal(await post('{"fixture":"synthetic-ping","extra":true}'),422);
  assert.equal(await post("x".repeat(257)),413);
  assert.equal(await post("text","text/plain"),415);
  for(let i=0;i<6;i++) assert.equal(await post('{"fixture":"synthetic-ping"}'),200);
  assert.equal(await post('{"fixture":"synthetic-ping"}'),429);
  console.log("PASS health, malformed JSON, invalid fixture, extra field, size, media type, request limit");
  }
  }
} finally {
  browser?.kill();
  server.kill();
}