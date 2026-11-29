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
   await p.keyboard.down("ArrowRight");
   try{await p.waitForFunction(()=>Number(document.getElementById("room-stage").dataset.playerX)>=9,null,{timeout:10000});}finally{await p.keyboard.up("ArrowRight");}
   const moved=await readCamera(p);
   if(c.width<=390)assert.ok(moved.cx>a.cx+.4,c.name+" camera follows the moving actor");
   await shot(p,c,"movement");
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
    await tapWorld(p,c,point,true);await stepIs(p,"review");
    assert.equal(Number(await spellField(p,"dx").inputValue()),dx);
    assert.equal(Number(await spellField(p,"dy").inputValue()),dy);
    assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");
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
 assert.equal(report.length,6);console.log("ADAPTIVE CAMERA ACCEPTANCE: six responsive layouts, 18 exact graphical picks, manual map and adaptive return.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
