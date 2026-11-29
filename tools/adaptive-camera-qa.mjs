// Real production camera controls and coordinate input, in six layouts.
// The projection observation is read-only; every selection uses real UI.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {readCamera,visibleWorldPoint,fullRoom,exposeWorldPoint,stepIs,backSpell,spellField} from "./spell-qa-helpers.mjs";
import {worldToScreen,screenToWorld} from "../src/rendering/camera.js";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/adaptive-camera-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const cases=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}];
const q=(p,id)=>p.locator("#"+id),intent=p=>q(p,"room-stage").getAttribute("data-camera-intent");
const close=(a,b)=>Math.abs(a-b)<1e-6;
async function shot(p,c,name){await p.screenshot({path:out+"/"+c.name+"-"+name+".png",fullPage:true});}
async function open(p,c){
 await p.goto(url);await q(p,"open-campaign").click();await p.locator('.chapter-card[data-chapter="2"]').click();
 await p.locator('.library-level[data-level="5"]').click();await q(p,"library-play").click();await q(p,"room-canvas").waitFor();
 if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(100*n)+"%",c.zoom);
 await p.waitForFunction(()=>document.getElementById("room-stage").dataset.cameraIntent==="adaptive");
}
async function tapWorld(p,c,point,allowOverview=false){
 const {x,y}=await visibleWorldPoint(p,point,allowOverview);
 await exposeWorldPoint(p,x,y,Boolean(c.touch));
 if(c.touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
}
try{
 for(const c of cases){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),reducedMotion:"reduce"}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  try{
   await open(p,c);const a=await readCamera(p);
   assert.equal(await intent(p),"adaptive");
   assert.ok(a.scale>=a.fitScale);
   if(c.width<=390)assert.ok(a.zoom>=2,c.name+" meaningful local scale "+JSON.stringify(a));
   const x=worldToScreen(a,{x:5,y:4}),y=worldToScreen(a,{x:6,y:4}),z=worldToScreen(a,{x:5,y:5});
   assert.ok(close(y.x-x.x,x.y-z.y));
   assert.ok(close(screenToWorld(a,x).x,5)&&close(screenToWorld(a,x).y,4));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await shot(p,c,"adaptive-intro");
   await fullRoom(p);const full=await readCamera(p);assert.equal(full.zoom,1);
   await shot(p,c,"full-room");
   await q(p,"quick-camera").click();assert.equal(await intent(p),"adaptive");
   await q(p,"room-canvas").focus();
   // The initial raised beam is solid. Jump onto it, rather than trying
   // to walk through its side. This is real gameplay, not a camera teleport.
   await p.keyboard.down("ArrowRight");
   try{
    await p.waitForFunction(()=>Number(document.getElementById("room-stage").dataset.playerX)>=2.05,null,{timeout:5000});
    await p.keyboard.down("Space");
    try{await p.waitForFunction(()=>document.getElementById("room-stage").dataset.playerGrounded==="false",null,{timeout:5000});}
    finally{await p.keyboard.up("Space");}
    await p.waitForFunction(()=>Number(document.getElementById("room-stage").dataset.playerX)>=9,null,{timeout:10000});
   }finally{await p.keyboard.up("ArrowRight");await p.keyboard.up("Space");}
   const moved=await readCamera(p);
   if(c.width<=390)assert.ok(moved.cx>a.cx+.4,c.name+" camera follows the moving actor");
   await shot(p,c,"movement");
   // Restore the genuine safe starting position before validating previews:
   // an apprentice standing on the source beam correctly blocks its cast.
   await q(p,"return-safety").click();
   await p.waitForFunction(()=>Number(document.getElementById("room-stage").dataset.playerX)<3);
   assert.equal(await intent(p),"adaptive");
   // Explicitly locate the actual source, even if it is outside the local view.
   await q(p,"object-toggle").click();await q(p,"object-select").selectOption("garden-beam");
   await q(p,"palette-translate").click();await stepIs(p,"vector");
   await shot(p,c,"source");
   // Choose real graphical points near the middle of the source frame; the
   // existing precision snap is tested at 1, 1/2 and 1/10 units.
   for(const [snap,point,dx,dy] of [["1",{x:9,y:4},6,1],["0.5",{x:8.5,y:4.5},5.5,1.5],["0.1",{x:8.1,y:4.2},5.1,1.2]]){
    await q(p,"spell-snap").selectOption(snap);
    await q(p,"spell-pick").click();const held=await readCamera(p);
    assert.equal(await q(p,"room-stage").getAttribute("data-camera-phase"),"pick");
    await p.waitForTimeout(100);assert.deepEqual(await readCamera(p),held,c.name+" stationary point picking");
    if(snap==="0.5")await shot(p,c,"picking");
    await tapWorld(p,c,point,true);await stepIs(p,"review");
    assert.equal(Number(await spellField(p,"dx").inputValue()),dx);
    assert.equal(Number(await spellField(p,"dy").inputValue()),dy);
    assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");
    if(snap==="0.5"){
     await shot(p,c,"review");
     assert.ok(await q(p,"spell-minimize").isHidden(),"review no longer requires minimising");
     await q(p,"review-source").click();const source=await readCamera(p);
     if(await q(p,"review-image").isEnabled()){
      await q(p,"review-image").click();const image=await readCamera(p);
      assert.ok(close(source.scale,image.scale),"paired views retain identical scale");
      await shot(p,c,"review-image");
     }
     await q(p,"review-both").click();await shot(p,c,"review-both");
    }
    await backSpell(p);
    if(await intent(p)==="overview")await q(p,"quick-camera").click();
   }
   await q(p,"spell-pick").click();await p.keyboard.press("Escape");
   const before=await spellField(p,"dx").inputValue();
   await p.setViewportSize({width:c.width+20,height:c.height+20});
   assert.equal(await spellField(p,"dx").inputValue(),before,"resize preserves typed parameters");
   await p.setViewportSize({width:c.width,height:c.height});
   await q(p,"spell-palette-close").click();
   await q(p,"room-tools-toggle").click();
   await q(p,"camera-map-toggle").click();assert.ok(await q(p,"camera-map-panel").isVisible());
   await shot(p,c,"overview-map");
   await q(p,"camera-map").scrollIntoViewIfNeeded();
   const box=await q(p,"camera-map").boundingBox();assert.ok(box);
   // Click the SVG's actual logical map centre using its measured transform.
   const map=await q(p,"camera-map").evaluate(e=>{const v=e.viewBox.baseVal,t=e.createSVGPoint();t.x=v.width*.72;t.y=v.height*.5;const p=t.matrixTransform(e.getScreenCTM());return {x:p.x,y:p.y};});
   if(c.touch)await p.touchscreen.tap(map.x,map.y);else await p.mouse.click(map.x,map.y);
   assert.equal(await intent(p),"manual");
   await q(p,"camera-inspect").click();assert.equal(await intent(p),"adaptive");
   await q(p,"camera-map-toggle").click();await q(p,"room-tools-toggle").click();
   assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");
   assert.deepEqual(errors,[]);
   report.push({layout:c.name,adaptiveZoom:a.zoom,pixelsPerUnit:a.scale,overviewPixelsPerUnit:full.scale,movedCentre:moved.cx,precisePicks:3,manualMap:true});
  }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}finally{await p.close();}
 }
 assert.equal(report.length,6);
 // Observe normal-motion camera frames during the same real beam jump.
 // Reduced-motion and exact pick checks above remain separate.
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"no-preference"}),errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 try{
  await open(p,{name:"smooth-portrait"});await q(p,"room-canvas").focus();
  await p.keyboard.down("ArrowRight");
  try{
   await p.waitForFunction(()=>Number(document.getElementById("room-stage").dataset.playerX)>=2.05);
   await p.keyboard.down("Space");
   try{await p.waitForFunction(()=>document.getElementById("room-stage").dataset.playerGrounded==="false");}finally{await p.keyboard.up("Space");}
   const samples=await p.evaluate(()=>new Promise(resolve=>{
    const result=[],stage=document.getElementById("room-stage");
    function frame(){const d=stage.dataset,c=JSON.parse(d.camera);result.push({cx:c.cx,cy:c.cy,scale:c.scale,playerX:Number(d.playerX),playerY:Number(d.playerY),width:c.width,height:c.height});if(result.length<50&&Number(d.playerX)<12)requestAnimationFrame(frame);else resolve(result);}
    requestAnimationFrame(frame);
   }));
   assert.ok(samples.length>=5,"normal motion samples");
   assert.ok(samples.every(s=>Math.abs(s.scale-samples[0].scale)<1e-6),"walking/jumping never changes scale");
   assert.ok(samples.some(s=>s.cx>samples[0].cx+.15),"camera actually follows");
   assert.ok(samples.every(s=>Math.abs(s.playerX-s.cx)*s.scale<=s.width/2+1&&Math.abs(s.playerY+.8-s.cy)*s.scale<=s.height/2+1),"actor stays visible");
   const maxDelta=Math.max(...samples.slice(1).map((s,i)=>Math.hypot(s.cx-samples[i].cx,s.cy-samples[i].cy)*s.scale));
   assert.ok(maxDelta<samples[0].width*.25,"no abrupt camera jumps in normal movement: "+maxDelta);
   await shot(p,{name:"smooth-portrait"},"follow");
   report.push({layout:"smooth-portrait",normalMotion:true,samples:samples.length,maxFrameDeltaPixels:maxDelta});
  }finally{await p.keyboard.up("ArrowRight");await p.keyboard.up("Space");}
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
 console.log("ADAPTIVE CAMERA ACCEPTANCE: six responsive layouts, 18 exact graphical picks, manual map and adaptive return; normal-motion follow sampled.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
