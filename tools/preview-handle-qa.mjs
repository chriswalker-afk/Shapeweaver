// Trusted browser pointer/touch journeys, independent of the worked tutorial
// paths. Every edit uses the real preview engine and the rendered projection.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {enterSpellParameters,stepIs,readCamera} from "./spell-qa-helpers.mjs";

const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/preview-handles";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const layouts=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}];
const cases=[
 {id:"translation",n:1,chapter:1,object:"brook-beam",type:"translate",raw:{dx:"12",dy:"1"},delta:[0,-1],expected:{dx:"12",dy:"0"},key:"ArrowUp",nudge:{dx:"12",dy:"0.5"},invalidToValid:true,cast:true},
 {id:"rotation",n:12,chapter:3,object:"brass-key",type:"rotate",raw:{cx:"10",cy:"2",angle:"90",direction:"anticlockwise"},delta:[0,4],expected:{cx:"10",cy:"6",angle:"90",direction:"anticlockwise"},key:"ArrowRight",nudge:{cx:"10.5",cy:"6",angle:"90",direction:"anticlockwise"},invalidToValid:true},
 {id:"enlargement",n:3,chapter:1,object:"cheesy-wedge",type:"enlarge",raw:{cx:"24",cy:"3",factor:"3"},delta:[1,0],expected:{cx:"25",cy:"3",factor:"3"},key:"ArrowLeft",nudge:{cx:"24.5",cy:"3",factor:"3"},invalidToValid:true},
 {id:"vertical-mirror",n:4,chapter:1,object:"missing-barrel",type:"reflect",raw:{line:"x = 6"},delta:[9,0],expected:{line:"x = 15"},key:"ArrowLeft",nudge:{line:"x = 14.5"},invalidToValid:true},
 {id:"horizontal-mirror",n:4,chapter:1,object:"missing-barrel",type:"reflect",raw:{line:"y = 4"},delta:[0,1],expected:{line:"y = 5"},key:"ArrowDown",nudge:{line:"y = 4.5"}}
];
const q=(p,id)=>p.locator("#"+id);
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const raw=p=>p.locator("#object-fields input, #object-fields select").evaluateAll(els=>Object.fromEntries(els.map(e=>[e.name,e.value])));
const moves=p=>q(p,"tutorial-moves").innerText();
const shot=(p,c,label,fullPage=true)=>p.screenshot({path:out+"/"+c.name+"-"+label+".png",fullPage});
async function open(p,c,l){
 await p.goto(url);await q(p,"open-campaign").click();await p.locator('.chapter-card[data-chapter="'+l.chapter+'"]').click();
 await p.locator('.library-level[data-level="'+l.n+'"]').click();await q(p,"library-play").click();
 if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(100*n)+"%",c.zoom);
 await q(p,"room-canvas").waitFor();await q(p,"object-toggle").click();await q(p,"object-select").selectOption(l.object);await q(p,"palette-"+l.type).click();
 await enterSpellParameters(p,l.type,l.raw);
 await q(p,"review-full").click();await settle(p);
}
async function startDrag(p,c,delta){
 const handle=q(p,"spell-preview-handle");await handle.scrollIntoViewIfNeeded();await settle(p);
 assert.ok(await handle.isVisible());assert.equal(await handle.getAttribute("data-locked"),"false");
 const b=await handle.boundingBox(),camera=await readCamera(p);assert.ok(b&&b.width>=44&&b.height>=44);
 const a={x:b.x+b.width/2,y:b.y+b.height/2},end={x:a.x+delta[0]*camera.scale,y:a.y-delta[1]*camera.scale};
 const hit=await p.evaluate(({x,y})=>Boolean(document.elementFromPoint(x,y)?.closest("#spell-preview-handle")),a);assert.ok(hit,"handle hit target visible");
 let cdp=null;
 if(c.touch){cdp=await p.context().newCDPSession(p);await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...a,id:1}]});}
 else{await p.mouse.move(a.x,a.y);await p.mouse.down();}
 await p.waitForFunction(()=>document.getElementById("room-playfield").dataset.handleDragging==="true");
 assert.ok(await q(p,"object-apply").isDisabled(),"no commit during drag");
 if(c.touch){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...end,id:1}]});}
 else await p.mouse.move(end.x,end.y,{steps:5});
 await settle(p);
 assert.equal(await q(p,"room-playfield").getAttribute("data-handle-dragging"),"true",c.name+" gesture remains captured through feedback changes: "+await handle.getAttribute("data-drag-outcome")+" "+await handle.getAttribute("data-drag-end"));
 const after=await readCamera(p);for(const key of ["cx","cy","scale","width","height"])assert.ok(Math.abs(after[key]-camera[key])<1e-7,"projection held: "+key);
 return async(cancel=false)=>{
  if(cdp){try{await cdp.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});}finally{await cdp.detach();}}
  else{if(cancel)await p.keyboard.press("Escape");await p.mouse.up();}
  await settle(p);assert.equal(await q(p,"room-playfield").getAttribute("data-handle-dragging"),null);
 };
}
async function snap(p,value){
 const d=q(p,"spell-extra");await d.locator("summary").click();await q(p,"review-handle-snap").selectOption(value);await d.locator("summary").click();await settle(p);
}
async function locked(p,c,l){
 await open(p,c,l);const h=q(p,"spell-preview-handle"),before=await raw(p);
 assert.ok(await h.isVisible(),"visible mechanism lock");assert.equal(await h.getAttribute("data-locked"),"true");assert.equal(await h.getAttribute("aria-disabled"),"true");
 await h.focus();await p.keyboard.press("ArrowRight");await settle(p);assert.deepEqual(await raw(p),before);assert.equal(await moves(p),"Moves: 0");
 await shot(p,c,l.id+"-locked");
}
try{
 for(const c of layouts){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),isMobile:Boolean(c.touch),deviceScaleFactor:1});
  const errors=[];p.on("pageerror",e=>errors.push(String(e)));
  try{
   for(const l of cases){
    console.log("HANDLE JOURNEY: "+c.name+" "+l.id);
    await open(p,c,l);assert.deepEqual(await raw(p),l.raw);
    const original=await q(p,"object-references").textContent();assert.equal(await moves(p),"Moves: 0");
    if(l.invalidToValid)assert.equal(await q(p,"spell-preview-state").getAttribute("data-state"),"invalid",l.id+" initial invalid");
    await shot(p,c,l.id+"-before");
    const finish=await startDrag(p,c,l.delta);
    assert.deepEqual(await raw(p),l.expected,c.name+" "+l.id+" live exact parameters");
    await shot(p,c,l.id+"-dragging",false);
    await finish();await stepIs(p,"review");
    assert.deepEqual(await raw(p),l.expected);assert.equal(await q(p,"object-references").textContent(),original);assert.equal(await moves(p),"Moves: 0");
    if(l.invalidToValid)assert.equal(await q(p,"spell-preview-state").getAttribute("data-state"),"clear",l.id+" corrected preview");
    await shot(p,c,l.id+"-corrected");
    const reverse=await startDrag(p,c,[-l.delta[0],-l.delta[1]]);assert.deepEqual(await raw(p),l.raw);
    await reverse(true);assert.deepEqual(await raw(p),l.expected,c.name+" exact cancelled draft");
    assert.equal(await moves(p),"Moves: 0");await shot(p,c,l.id+"-cancelled");
    await snap(p,"0.5");const h=q(p,"spell-preview-handle");await h.focus();const playerX=await q(p,"room-stage").getAttribute("data-player-x");
    await p.keyboard.press(l.key);await settle(p);assert.deepEqual(await raw(p),l.nudge);
    assert.equal(await q(p,"room-stage").getAttribute("data-player-x"),playerX,"arrow does not move apprentice");
    const inverse={ArrowUp:"ArrowDown",ArrowDown:"ArrowUp",ArrowLeft:"ArrowRight",ArrowRight:"ArrowLeft"}[l.key];
    await p.keyboard.press(inverse);await settle(p);assert.deepEqual(await raw(p),l.expected);
    assert.equal(await moves(p),"Moves: 0");assert.equal(await q(p,"spell-palette").getAttribute("data-step"),"review");
    if(l.cast){await q(p,"object-apply").click();assert.equal(await moves(p),"Moves: 1");assert.ok(await h.isHidden());}
    report.push({layout:c.name,spell:l.id,live:true,cancel:true,keyboard:true,touch:Boolean(c.touch),sourceUnchanged:true,movesBeforeCast:0,cast:Boolean(l.cast)});
   }
   await locked(p,c,{id:"fixed-hinge",n:2,chapter:1,object:"stubborn-gate",type:"rotate",raw:{cx:"14",cy:"8",angle:"90",direction:"anticlockwise"}});
   await locked(p,c,{id:"linked-mirror",n:31,chapter:7,object:"star-deck",type:"reflect",raw:{line:"x = 10"}});
   await open(p,c,{n:4,chapter:1,object:"missing-barrel",type:"reflect",raw:{line:"y=x"}});
   assert.ok(await q(p,"spell-preview-handle").isHidden(),"fixed diagonal has no draggable axis");
   assert.deepEqual(errors,[]);
  }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}
  finally{await p.close();}
 }
 assert.equal(report.length,30);console.log("PREVIEW HANDLE ACCEPTANCE: 30/30 real spell/layout journeys; exact live edits, cancellation, snap, keyboard, touch, fixed mechanisms and zero preview moves.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
