// Real elapsed browser frames (no installed/fake clock), including compact
// opt-in and both directions of the shared game preference.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {PRESENTATION_KEY} from "../src/core/presentation.js";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/home-motion";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});await new Promise(r=>server.listen(0,"127.0.0.1",r));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const layouts=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true,compact:true},{name:"narrow-phone",width:360,height:640,touch:true,compact:true},{name:"short-landscape",width:640,height:360,touch:true,compact:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}];
const q=(p,id)=>p.locator("#"+id),state=p=>q(p,"title-art").getAttribute("data-home-motion"),reason=p=>q(p,"title-art").getAttribute("data-home-motion-reason");
const click=async(p,c,id)=>{const el=q(p,id);await el.scrollIntoViewIfNeeded();if(c.touch)await el.tap();else await el.click();};
const wait=(p,value)=>p.waitForFunction(v=>document.getElementById("title-art").getAttribute("data-home-motion")===v,value);
const shot=(p,c,name)=>p.screenshot({path:out+"/"+c.name+"-"+name+".png",fullPage:true});
const stored=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||"null"),PRESENTATION_KEY);
const pose=p=>q(p,"showcase-moving").getAttribute("points");
const changed=async(p,old)=>p.waitForFunction(v=>document.getElementById("showcase-moving").getAttribute("points")!==v,old,{timeout:9000});
async function checkLayout(p,c,visible){
 const l=await p.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
  const svg=document.getElementById("home-showcase"),scene=document.querySelector(".home-scene-space"),menu=document.querySelector(".title-content"),header=document.getElementById("home-motion-controls");
  return {width:innerWidth,documentWidth:document.documentElement.scrollWidth,svg:rect(svg),scene:rect(scene),menu:rect(menu),pointer:getComputedStyle(svg).pointerEvents,controls:[...header.querySelectorAll("button,select")].filter(e=>e.getClientRects().length).map(e=>({id:e.id,...rect(e)})),cards:[...document.querySelectorAll(".home-card")].map(e=>({...rect(e),fits:e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1}))};
 });
 assert.ok(l.documentWidth<=l.width+1,c.name+" no horizontal overflow "+JSON.stringify(l));
 for(const b of l.controls)assert.ok(b.x>=-1&&b.right<=l.width+1&&b.h>=(c.touch?44:36)&&b.w>=44,c.name+" control "+JSON.stringify(b));
 assert.equal(l.cards.length,4);assert.ok(l.cards.every(b=>b.fits&&b.h>=44&&b.w>=44&&b.x>=-1&&b.right<=l.width+1),c.name+" cards intact");
 assert.equal(l.pointer,"none");
 if(visible){
  assert.ok(l.svg.w>=70&&l.svg.h>=53,c.name+" actual projection "+JSON.stringify(l));
  assert.ok(l.svg.x>=l.scene.x-1&&l.svg.right<=l.scene.right+1&&l.svg.y>=l.scene.y-1&&l.svg.bottom<=l.scene.bottom+1,c.name+" projection in scene");
  assert.ok(l.svg.x>=l.menu.right-1||l.svg.bottom<=l.menu.y+1,c.name+" projection not over menu");
 }else assert.equal(l.svg.w,0,c.name+" compact default hidden");
}
try{
 for(const c of layouts){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),isMobile:Boolean(c.touch),reducedMotion:"no-preference",deviceScaleFactor:1});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  try{
   await p.goto(url);if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(n*100)+"%",c.zoom);
   await wait(p,c.compact?"inactive":"running");
   assert.ok(await q(p,"home-motion-toggle").isVisible());assert.equal(await q(p,"home-motion-preference").inputValue(),"system");
   await checkLayout(p,c,!c.compact);
   if(c.compact){
    assert.equal(await reason(p),"compact");assert.equal(await q(p,"home-motion-toggle").innerText(),"Show magic");
    await shot(p,c,"compact-hidden");await click(p,c,"home-motion-toggle");await wait(p,"running");await checkLayout(p,c,true);
   }
   await changed(p,await pose(p));await shot(p,c,"playing");
   await click(p,c,"home-motion-toggle");await wait(p,"paused");const frozen=await pose(p);
   await p.waitForTimeout(350);assert.equal(await pose(p),frozen);await shot(p,c,"paused");
   await click(p,c,"open-room");await q(p,"room-view").waitFor();assert.equal(await state(p),"inactive");
   await click(p,c,"close-room");await wait(p,"paused");assert.equal(await pose(p),frozen);
   // The native control remains reachable through actual keyboard/touch.
   if(c.touch)await click(p,c,"home-motion-toggle");else{await q(p,"home-motion-toggle").focus();await p.keyboard.press("Enter");}
   await wait(p,"running");await changed(p,await pose(p));
   await p.emulateMedia({reducedMotion:"reduce"});await wait(p,"static");
   assert.equal(await reason(p),"system-reduced");assert.equal(await q(p,"home-motion-toggle").innerText(),"Play magic");
   assert.equal(await q(p,"home-showcase").getAttribute("data-showcase-progress"),"1");await checkLayout(p,c,true);await shot(p,c,"device-reduced");
   const saved=await stored(p);await click(p,c,"home-motion-toggle");await wait(p,"running");
   assert.equal(await reason(p),"home-only");assert.deepEqual(await stored(p),saved);assert.equal(await q(p,"home-motion-preference").inputValue(),"system");
   assert.equal(await p.locator("#title-art .fireflies i").first().evaluate(e=>getComputedStyle(e).animationName),"none","explicit home SVG play does not override CSS reduced motion");
   await changed(p,await pose(p));await shot(p,c,"home-only");
   await click(p,c,"home-motion-toggle");await wait(p,"static");
   await p.emulateMedia({reducedMotion:"no-preference"});
   // Changing the game setting must not overwrite its independent sound flag.
   await q(p,"home-motion-preference").selectOption("reduced");await wait(p,"static");
   assert.equal(await reason(p),"app-reduced");assert.equal((await stored(p)).reduced,true);
   await click(p,c,"open-room");await click(p,c,"room-tools-toggle");
   assert.equal(await q(p,"motion-toggle").innerText(),"Motion: reduced");assert.equal(await q(p,"motion-toggle").getAttribute("aria-pressed"),"true");
   await click(p,c,"motion-toggle");assert.equal(await q(p,"motion-toggle").innerText(),"Motion: system");
   await click(p,c,"close-room");assert.equal(await q(p,"home-motion-preference").inputValue(),"system");assert.equal((await stored(p)).reduced,false);
   // A deliberate manual pause stays paused; a single Play resumes.
   if(await state(p)!=="running")await click(p,c,"home-motion-toggle");
   await wait(p,"running");await changed(p,await pose(p));await shot(p,c,"room-preference-restored");
   if(c.compact){
    await click(p,c,"home-motion-hide");await wait(p,"inactive");await checkLayout(p,c,false);assert.equal(await reason(p),"compact");
    assert.equal(await p.evaluate(()=>document.activeElement.id),"home-motion-toggle");
    await shot(p,c,"compact-restored");
   }
   assert.deepEqual(errors,[]);report.push({layout:c.name,realPlayback:true,manualPause:true,navigation:true,deviceReduced:true,explicitHomeOnly:true,sharedPreference:true,compactReveal:Boolean(c.compact),noHorizontalOverflow:true});
  }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}finally{await p.close();}
 }
 // Real complete cycle, including all four mathematically exact endpoints.
 const c=layouts[0],p=await browser.newPage({viewport:{width:c.width,height:c.height},reducedMotion:"no-preference"});
 try{
  await p.goto(url);await wait(p,"running");
  for(const spell of ["translate","rotate","reflect","enlarge"]){
   await p.waitForFunction(id=>{const e=document.getElementById("home-showcase");return e.getAttribute("data-showcase-spell")===id&&Number(e.getAttribute("data-showcase-progress"))>.15&&Number(e.getAttribute("data-showcase-progress"))<.85;},spell,{timeout:18000});
   await shot(p,c,"cycle-"+spell);
  }
  await q(p,"home-motion-preference").selectOption("reduced");await wait(p,"static");
  await click(p,c,"home-motion-toggle");await wait(p,"running");assert.equal(await reason(p),"home-only");
  await p.reload();await wait(p,"static");assert.equal(await reason(p),"app-reduced");assert.equal(await q(p,"home-motion-preference").inputValue(),"reduced");
  report.push({layout:"actual-four-spell-cycle",realPlayback:true,allFour:true,sessionOverrideNotPersisted:true});
 }finally{await p.close();}
 assert.equal(report.length,layouts.length+1);console.log("HOME MOTION ACCEPTANCE: "+layouts.length+" real playback layouts, complete four-spell cycle, compact reveal, explicit reduced-motion opt-in, shared preference and navigation.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
