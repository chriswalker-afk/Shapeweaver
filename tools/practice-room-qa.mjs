import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {enterSpellParameters,stepIs} from "./spell-qa-helpers.mjs";
import {practiceCases,commits,rawFor} from "./practice-room-fixtures.mjs";
import {selectableObjects} from "../src/core/object-engine.js";
import {referencePoints} from "../src/transformations/preview-math.js";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/practice-room";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});await new Promise(r=>server.listen(0,"127.0.0.1",r));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const layouts=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}];
const q=(p,id)=>p.locator("#"+id),settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const click=async(p,c,id)=>{const e=q(p,id);await e.scrollIntoViewIfNeeded();await settle(p);if(c.touch)await e.tap();else await e.click();await settle(p);};
const shot=(p,c,s,phase,fullPage=true)=>p.screenshot({path:out+"/"+c.name+"-"+s.id+"-"+phase+".png",fullPage});
const storage=p=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
async function checkLayout(p,c,review=false){
 const x=await p.evaluate(()=>{
  const r=id=>document.getElementById(id).getBoundingClientRect(),v=r("practice-station"),field=r("room-playfield"),card=r("spell-palette"),body=document.getElementById("spell-card-content");
  return {width:innerWidth,docWidth:document.documentElement.scrollWidth,field:{height:field.height,right:field.right,bottom:field.bottom},card:{top:card.top,left:card.left},select:{left:v.left,right:v.right,height:v.height,bottom:v.bottom},overflow:body.scrollHeight-body.clientHeight};
 });
 assert.ok(x.docWidth<=x.width+1&&x.field.height>=138&&x.select.left>=-1&&x.select.right<=x.width+1&&x.select.height>=44,c.name+" "+JSON.stringify(x));
 if(review)assert.ok((x.card.top>=x.field.bottom-1||x.card.left>=x.field.right-1)&&x.overflow<=2,c.name+" review "+JSON.stringify(x));
}
async function station(p,c,s){
 await q(p,"practice-station").selectOption(s.id);await settle(p);
 assert.equal(await q(p,"room-view").getAttribute("data-practice-station"),s.id);
 assert.equal(await q(p,"room-heading").innerText(),"Practice Room");assert.equal(await p.title(),"Practice Room | Shapeweaver");
 assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");assert.ok(await q(p,"tutorial-guide").isHidden());assert.ok(await q(p,"tutorial-hint").isHidden());assert.ok(await q(p,"undo-cast").isDisabled());
 await checkLayout(p,c);await shot(p,c,s,"station");
 let room=s.room;
 await click(p,c,"object-toggle");
 const opts=await q(p,"object-select").locator("option").evaluateAll(es=>es.map(e=>e.value).filter(Boolean));
 assert.deepEqual(opts,selectableObjects(room).map(o=>o.id));
 // All initial interactive objects must expose precisely their authored
 // permissions in the real selector and palette. No decorative terrain.
 for(const o of selectableObjects(room)){
  await q(p,"object-select").selectOption(o.id);await settle(p);
  const spells=await q(p,"object-spell").locator("option").evaluateAll(es=>es.map(e=>e.value).filter(Boolean));assert.deepEqual(spells,o.permissions,s.id+" "+o.id);
 }
 for(const [i,cast] of s.casts.entries()){
  if(i)await click(p,c,"object-toggle");
  await q(p,"object-select").selectOption(cast.objectId);
  await q(p,"object-spell").selectOption(cast.type);
  await enterSpellParameters(p,cast.type,rawFor(cast));await settle(p);await stepIs(p,"review");
  assert.equal(await q(p,"spell-review-feedback").getAttribute("data-category"),"valid",s.id+" "+cast.objectId+" "+await q(p,"spell-review-feedback").innerText());
  assert.ok(await q(p,"object-apply").isEnabled());assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: "+i);
  await checkLayout(p,c,true);await shot(p,c,s,"review-"+i);
  const tx=commits[cast.type](room,null,cast.objectId,rawFor(cast));assert.equal(tx.ok,true);room=tx.room;
  await click(p,c,"object-apply");assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: "+(i+1));assert.ok(await q(p,"results-view").isHidden());assert.ok(await q(p,"undo-cast").isEnabled());
  await shot(p,c,s,"cast-"+i);
 }
 // Genuine undo, then reset and verify the selected station is unchanged.
 await click(p,c,"undo-cast");assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: "+s.casts.length);
 await click(p,c,"room-tools-toggle");await click(p,c,"reset-practice");await click(p,c,"room-reset-confirm");
 assert.equal(await q(p,"practice-station").inputValue(),s.id);assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");assert.ok(await q(p,"undo-cast").isDisabled());
 report.push({layout:c.name,station:s.id,selectable:opts,casts:s.casts.length,undo:true,reset:true});
}
try{
 for(const c of layouts){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),isMobile:Boolean(c.touch),deviceScaleFactor:1,reducedMotion:"reduce"});
  const errors=[];p.on("pageerror",e=>errors.push(String(e)));let current;
  try{
   await p.goto(url);const before=await storage(p);
   await click(p,c,"open-room");if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(100*n)+"%",c.zoom);
   await q(p,"room-canvas").waitFor();assert.equal(await q(p,"practice-station").locator("option").count(),practiceCases.length);
   assert.ok(await q(p,"climb-controls").isVisible());
   // Full station catalogue on desktop; the same four-spell floor and
   // representative multi-object mechanism in every other layout.
   const cases=c.name==="desktop"?practiceCases:practiceCases.filter(s=>["basics","linked-assembly"].includes(s.id));
   for(const s of cases){current=s;await station(p,c,s);}
   await click(p,c,"close-room");assert.equal(await p.title(),"Shapeweaver");assert.deepEqual(await storage(p),before,"practice must not change campaign storage");
   await click(p,c,"open-continue");assert.ok(await q(p,"practice-station-picker").isHidden());assert.equal(await q(p,"room-heading").innerText(),"Across the Brook");assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");assert.deepEqual(errors,[]);
  }catch(e){if(current)await shot(p,c,current,"failure").catch(()=>{});throw e;}finally{await p.close();}
 }
 assert.equal(report.length,practiceCases.length+10);
 console.log("PRACTICE ROOM ACCEPTANCE: "+report.length+" station/layout journeys; "+practiceCases.length+" stations, all four spells, real casts, undo/reset and campaign isolation.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
