import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {enterSpellParameters,spellField,stepIs,readCamera} from "./spell-qa-helpers.mjs";
import {leaderHitsBox} from "../src/rendering/label-layout.js";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/editable-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const layouts=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}];
const cases=[
 {type:"translate",n:1,chapter:1,id:"brook-beam",raw:{dx:"12.00",dy:"1.0"},group:"vector",field:"dy",value:"0.00",delta:[0,1],afterDrag:{dx:"12.00",dy:"1"},cast:true},
 {type:"rotate",n:12,chapter:3,id:"brass-key",raw:{cx:"10.00",cy:"2.0",angle:"90",direction:"anticlockwise"},group:"centre",field:"cy",value:"6.00",delta:[0,-4],afterDrag:{cx:"10.00",cy:"2",angle:"90",direction:"anticlockwise"}},
 {type:"enlarge",n:3,chapter:1,id:"cheesy-wedge",raw:{cx:"24.00",cy:"3.0",factor:"3"},group:"centre",field:"cx",value:"25.00",delta:[-1,0],afterDrag:{cx:"24",cy:"3.0",factor:"6/2"}},
 {type:"reflect",n:4,chapter:1,id:"missing-barrel",raw:{line:"x = 6.00"},group:"line",field:"line",value:"x = 15.00",delta:[-9,0],afterDrag:{line:"x = 6"}}
];
const q=(p,id)=>p.locator("#"+id),raw=p=>q(p,"object-fields").evaluate(e=>Object.fromEntries([...e.querySelectorAll("input,select")].map(x=>[x.name,x.value]))),moves=p=>q(p,"tutorial-moves").innerText();
const count=async p=>Number(await q(p,"spell-palette").getAttribute("data-preview-edits"));
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const click=async(p,c,id)=>{const b=q(p,id);if(c.touch)await b.tap();else await b.click();};
const shot=(p,c,label,fullPage=true)=>p.screenshot({path:out+"/"+c.name+"-"+label+".png",fullPage});
const focusIs=(p,id)=>p.evaluate(id=>document.activeElement?.id===id,id);
async function open(p,c,l){
 await p.goto(url);await q(p,"open-campaign").click();await p.locator('.chapter-card[data-chapter="'+l.chapter+'"]').click();
 await p.locator('.library-level[data-level="'+l.n+'"]').click();await q(p,"library-play").click();
 if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(100*n)+"%",c.zoom);
 await q(p,"room-canvas").waitFor();await click(p,c,"object-toggle");await q(p,"object-select").selectOption(l.id);await click(p,c,"palette-"+l.type);
 await enterSpellParameters(p,l.type,l.raw);await click(p,c,"review-full");await settle(p);
}
async function begin(p,c,group,fields){
 const id="review-edit-"+group;await click(p,c,id);await settle(p);
 assert.equal(await q(p,"spell-palette").getAttribute("data-review-editor"),group);
 const visible=await q(p,"object-fields").locator("input:visible,select:visible").evaluateAll(els=>els.map(e=>e.name));
 assert.deepEqual(visible,fields,"only targeted original fields visible");
 assert.equal(await spellField(p,fields[0]).evaluate(e=>document.activeElement===e),true,"focus enters targeted field");
 assert.ok(await q(p,"object-apply").isDisabled());assert.ok(await q(p,"spell-preview-handle").isHidden());
 await checkLayout(p,c,true);
}
async function finish(p,c,group,cancel=false,escape=false,enter=false){
 if(escape)await p.keyboard.press("Escape");else if(enter)await p.keyboard.press("Enter");else await click(p,c,cancel?"review-cancel":"review-done");
 await settle(p);await stepIs(p,"review");
 assert.equal(await q(p,"spell-palette").getAttribute("data-review-editor"),"");
 assert.ok(await focusIs(p,"review-edit-"+group),"focus restored to originating chip");
 assert.ok(await q(p,"object-fields").isHidden());
}
async function checkLayout(p,c,editing=false){
 const m=await p.evaluate(()=>{
  const q=id=>document.getElementById(id),rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
  const card=q("spell-palette"),field=q("room-playfield"),body=q("spell-card-content"),controls=[...card.querySelectorAll("#review-parameters button,#review-edit-history button,#review-editor-heading select,#object-fields input,#object-fields select,#review-cancel,#review-done")].filter(e=>e.getClientRects().length).map(e=>({id:e.id||e.name,...rect(e)}));
  return {card:rect(card),field:rect(field),parent:card.parentElement.id,overflow:body.scrollHeight-body.clientHeight,width:innerWidth,docWidth:document.documentElement.scrollWidth,composition:q("room-view").dataset.composition,controls,scene:JSON.parse(q("room-stage").dataset.sceneLabels||"null")};
 });
 assert.equal(m.parent,"spell-review-dock");assert.ok(m.card.top>=m.field.bottom-1||m.card.left>=m.field.right-1,"unobstructed canvas");
 assert.ok(m.field.height>=189&&m.docWidth<=m.width+1&&m.overflow<=2,c.name+" readable shelf "+JSON.stringify(m));
 for(const b of m.controls)assert.ok(b.width>=44&&b.height>=44&&b.left>=m.card.left-1&&b.right<=m.card.right+1,c.name+" accessible target "+JSON.stringify(b));
 const scene=m.scene,overlap=(a,b)=>a.left<b.right-.01&&a.right>b.left+.01&&a.top<b.bottom-.01&&a.bottom>b.top+.01;
 assert.ok(scene,"rendered mathematical labels");
 for(const [i,p] of scene.placed.entries()){
  assert.ok(scene.placed.slice(0,i).every(r=>!overlap(p,r)));assert.ok(scene.reserved.every(r=>!overlap(p,r)));
  assert.ok(scene.anchors.every(a=>!overlap(p,{left:a.x-a.radius,right:a.x+a.radius,top:a.y-a.radius,bottom:a.y+a.radius})));
  if(p.role!=="world")assert.ok(!p.leaderBlocked,c.name+" unblocked mathematical leader "+p.text+" "+JSON.stringify(scene));
  for(const other of scene.placed.filter(q=>q!==p))assert.ok(p.leaderPath.every((v,i)=>!i||!leaderHitsBox(p.leaderPath[i-1],v,other,1)));
 }
 if(editing)assert.ok(await q(p,"review-cancel").isVisible());
 return {canvasHeight:m.field.height,shelfHeight:m.card.height,labelOverlap:0,leaderOverlap:0};
}
async function drag(p,c,delta,cancel=false){
 const h=q(p,"spell-preview-handle");await h.scrollIntoViewIfNeeded();await settle(p);
 assert.ok(await h.isVisible());assert.equal(await h.getAttribute("data-locked"),"false");
 const b=await h.boundingBox(),camera=await readCamera(p),a={x:b.x+b.width/2,y:b.y+b.height/2},end={x:a.x+delta[0]*camera.scale,y:a.y-delta[1]*camera.scale};
 const startCount=await count(p);
 let cdp;
 try{
  if(c.touch){cdp=await p.context().newCDPSession(p);await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...a,id:1}]});}
  else{await p.mouse.move(a.x,a.y);await p.mouse.down();}
  await p.waitForFunction(()=>document.getElementById("room-playfield").dataset.handleDragging==="true");
  if(c.touch){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...end,id:1}]});}
  else await p.mouse.move(end.x,end.y,{steps:5});
  await settle(p);assert.equal(await count(p),startCount,"no history entries during live drag");
  assert.ok(await q(p,"object-apply").isDisabled());
  assert.equal(await q(p,"room-playfield").getAttribute("data-handle-dragging"),"true","captured gesture: "+await h.getAttribute("data-drag-outcome"));
  if(c.touch)await cdp.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});
  else{if(cancel)await p.keyboard.press("Escape");await p.mouse.up();}
 }finally{if(cdp)await cdp.detach();}
 await settle(p);assert.equal(await count(p),startCount+(cancel?0:1));
}
async function undo(p,c,expected,n){
 // A completed pointer gesture may have changed the review's height. Expose
 // the actual target in the viewport and wait for the real hit-test tree.
 const b=q(p,"review-undo-edit");await b.scrollIntoViewIfNeeded();await settle(p);
 const hit=await b.evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("#review-undo-edit")===e;});
 assert.ok(hit,c.name+" Undo edit hit target is exposed");
 // Observe the trusted touch event path, including cases where no native
 // compatibility click follows the captured handle gesture.
 await p.evaluate(()=>{
  const events=[];const watch=e=>{const b=document.getElementById("review-undo-edit"),r=b.getBoundingClientRect();events.push({type:e.type,pointerType:e.pointerType,primary:e.isPrimary,trusted:e.isTrusted,target:e.target?.id||e.target?.tagName,history:document.getElementById("spell-palette").dataset.previewEdits,scrollY,rect:[r.x,r.y,r.width,r.height],disabled:b.disabled});};
  const names=["pointerdown","pointerup","pointercancel","lostpointercapture","touchstart","touchend","click"];
  for(const name of names)document.addEventListener(name,watch,true);
  window.__reviewTapTrace={events,stop:()=>names.forEach(name=>document.removeEventListener(name,watch,true))};
 });
 let trace;
 try{
  await click(p,c,"review-undo-edit");
  await p.waitForFunction(n=>Number(document.getElementById("spell-palette").dataset.previewEdits)===n,n,{timeout:5000});
 }catch(error){
  console.log("UNDO TOUCH TRACE: "+JSON.stringify(await p.evaluate(()=>window.__reviewTapTrace.events)));
  throw error;
 }finally{trace=await p.evaluate(()=>{const t=window.__reviewTapTrace;t.stop();delete window.__reviewTapTrace;return t.events;});}
 if(c.touch)assert.ok(trace.some(e=>e.type==="pointerup"&&e.pointerType==="touch"&&e.trusted&&e.target==="review-undo-edit"),"real trusted touch release on Undo edit: "+JSON.stringify(trace));
 await settle(p);assert.deepEqual(await raw(p),expected);assert.equal(await count(p),n);assert.equal(await moves(p),"Moves: 0");
}
async function editField(p,c,group,fields,name,value){await begin(p,c,group,fields);const el=spellField(p,name);if(await el.evaluate(e=>e.tagName==="SELECT"))await el.selectOption(value);else await el.fill(value);assert.ok(await q(p,"review-done").isEnabled());await finish(p,c,group);}
async function locks(p,c){
 const gate={type:"rotate",n:2,chapter:1,id:"stubborn-gate",raw:{cx:"14.00",cy:"8",angle:"90",direction:"anticlockwise"}};
 await open(p,c,gate);assert.equal(await q(p,"review-edit-centre").getAttribute("aria-disabled"),"true");assert.ok(await q(p,"review-edit-angle").isEnabled());await shot(p,c,"fixed-centre");
 await open(p,c,{...gate,raw:{...gate.raw,cx:"13"}});await begin(p,c,"centre",["cx","cy"]);
 assert.ok(await q(p,"review-done").isDisabled());await spellField(p,"cx").fill("14.0");assert.ok(await q(p,"review-done").isEnabled());await finish(p,c,"centre");
 assert.equal(await q(p,"review-edit-centre").getAttribute("aria-disabled"),"true");assert.deepEqual(await raw(p),{...gate.raw,cx:"14.0"});assert.equal(await moves(p),"Moves: 0");
 const linked={type:"reflect",n:31,chapter:7,id:"star-deck",raw:{line:"x = 10"}};
 await open(p,c,linked);assert.equal(await q(p,"review-edit-line").getAttribute("aria-disabled"),"true");await shot(p,c,"linked-mirror");
 await open(p,c,{...linked,raw:{line:"x = 9"}});await begin(p,c,"line",["line"]);
 assert.ok(await q(p,"review-orientation").isDisabled());assert.ok(await q(p,"review-done").isDisabled());await spellField(p,"line").fill("x = 10.00");await finish(p,c,"line");assert.equal(await q(p,"review-edit-line").getAttribute("aria-disabled"),"true");
 const slider={type:"translate",n:31,chapter:7,id:"star-mirror",raw:{dx:"9",dy:"0.00"}};
 await open(p,c,slider);await begin(p,c,"vector",["dx","dy"]);assert.equal(await spellField(p,"dy").getAttribute("readonly"),"");await spellField(p,"dx").fill("8.5");await finish(p,c,"vector");assert.deepEqual(await raw(p),{dx:"8.5",dy:"0.00"});assert.equal(await moves(p),"Moves: 0");
}
try{
 for(const c of layouts){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),isMobile:Boolean(c.touch),deviceScaleFactor:1,reducedMotion:"reduce"});
  const errors=[];p.on("pageerror",e=>errors.push(String(e)));
  try{
   for(const l of cases){
    console.log("EDITABLE REVIEW: "+c.name+" "+l.type);
    await open(p,c,l);assert.deepEqual(await raw(p),l.raw);assert.equal(await count(p),0);
    const source=await q(p,"object-references").textContent();
    const fields=l.group==="vector"?["dx","dy"]:l.group==="centre"?["cx","cy"]:["line"];
    assert.equal(await q(p,"spell-preview-state").getAttribute("data-state"),"invalid");await shot(p,c,l.type+"-initial");
    await begin(p,c,l.group,fields);await spellField(p,l.field).fill("");await settle(p);
    assert.ok(await q(p,"review-done").isDisabled());assert.ok(await q(p,"object-apply").isDisabled());
    assert.equal(await q(p,"spell-preview-state").getAttribute("data-state"),"invalid");
    assert.ok(await q(p,"review-image").isDisabled(),"incomplete input clears stale image");
    await shot(p,c,l.type+"-incomplete");await finish(p,c,l.group,true,true);
    assert.deepEqual(await raw(p),l.raw);assert.equal(await count(p),0);
    await begin(p,c,l.group,fields);await spellField(p,l.field).fill(l.value);await settle(p);
    assert.equal(await q(p,"spell-preview-state").getAttribute("data-state"),"clear");assert.ok(await q(p,"review-done").isEnabled());
    await checkLayout(p,c,true);
    if(c.zoom){
     // Full-page Chromium captures can omit rasterized tiles below the
     // current visual viewport immediately after a focused field shrinks
     // the shelf. Capture the actual scrolled viewport as independent
     // evidence; never infer visible pixels from a bounding box alone.
     const before=await p.evaluate(()=>{const y=scrollY;document.getElementById("spell-palette").scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});return y;});
     await settle(p);
     const visible=await p.evaluate(()=>{
      const card=document.getElementById("spell-palette"),controls=[...card.querySelectorAll("#object-fields input,#object-fields select,#review-orientation,#review-done,#review-cancel,#spell-review-feedback")].filter(e=>e.getClientRects().length);
      return controls.map(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id:e.id||e.name,rect:[r.x,r.y,r.width,r.height],inside:r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1,hit:hit===e||e.contains(hit)};});
     });
     assert.ok(visible.some(e=>e.id==="review-done")&&visible.some(e=>e.id==="review-cancel")&&visible.every(e=>e.inside&&e.hit),"enlarged live editor controls exposed: "+JSON.stringify(visible));
     await shot(p,c,l.type+"-live-editor-viewport",false);
     await shot(p,c,l.type+"-live-edit");
     await p.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),before);await settle(p);
    }else await shot(p,c,l.type+"-live-edit");
    await finish(p,c,l.group,false,false,l.type==="translate");let corrected={...l.raw,[l.field]:l.value};
    assert.deepEqual(await raw(p),corrected);assert.equal(await count(p),1);
    if(l.type==="rotate"){
     await editField(p,c,"angle",["angle"],"angle","180");assert.equal((await raw(p)).angle,"180");await undo(p,c,corrected,1);
     await editField(p,c,"direction",["direction"],"direction","clockwise");assert.equal((await raw(p)).direction,"clockwise");await undo(p,c,corrected,1);
    }
    if(l.type==="enlarge"){
     await editField(p,c,"factor",["factor"],"factor","4");assert.equal(await q(p,"spell-preview-state").getAttribute("data-state"),"invalid");await undo(p,c,corrected,1);
     await editField(p,c,"factor",["factor"],"factor","6/2");corrected={...corrected,factor:"6/2"};assert.deepEqual(await raw(p),corrected);assert.equal(await count(p),2);
    }
    if(l.type==="reflect"){
     await begin(p,c,"line",["line"]);await q(p,"review-orientation").selectOption("y");assert.equal((await raw(p)).line,"y = ");assert.ok(await q(p,"review-done").isDisabled());
     await spellField(p,"line").fill("y = 5.0");await finish(p,c,"line");assert.equal(await q(p,"spell-preview-handle").getAttribute("data-axis"),"y");await shot(p,c,"reflect-horizontal");await undo(p,c,corrected,1);
     await begin(p,c,"line",["line"]);await q(p,"review-orientation").selectOption("y=x");await finish(p,c,"line");assert.ok(await q(p,"spell-preview-handle").isHidden());await undo(p,c,corrected,1);
    }
    const beforeDragCount=await count(p);
    await click(p,c,"review-full");await drag(p,c,l.delta);assert.deepEqual(await raw(p),l.afterDrag);
    assert.equal(await count(p),beforeDragCount+1);await undo(p,c,corrected,beforeDragCount);
    await drag(p,c,l.delta,true);assert.deepEqual(await raw(p),corrected);assert.equal(await count(p),beforeDragCount);
    const layout=await checkLayout(p,c);await shot(p,c,l.type+"-history");
    await click(p,c,"review-reset-edit");await settle(p);assert.deepEqual(await raw(p),l.raw);assert.equal(await count(p),0);
    assert.equal(await q(p,"object-references").textContent(),source);assert.equal(await moves(p),"Moves: 0");assert.equal(await q(p,"spell-preview-state").getAttribute("data-state"),"invalid");
    if(l.cast){await editField(p,c,l.group,fields,l.field,l.value);await click(p,c,"object-apply");assert.equal(await moves(p),"Moves: 1");assert.ok(await q(p,"spell-review-dock").isHidden());assert.equal(await count(p),0);}
    report.push({layout:c.name,spell:l.type,exactRaw:true,typedCancel:true,liveValidation:true,dragUndo:true,reset:true,sourceUnchanged:true,movesBeforeCast:0,cast:Boolean(l.cast),...layout});
   }
   await locks(p,c);assert.deepEqual(errors,[]);
  }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}
  finally{await p.close();}
 }
 assert.equal(report.length,24);console.log("EDITABLE REVIEW ACCEPTANCE: 24/24 spell/layout journeys, all targeted editors, exact raw values, live validation, shared typed/drag history, locks, focus and zero preview moves.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
