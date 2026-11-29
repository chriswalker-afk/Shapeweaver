// Follow the production apprentice tutorial from first selection to portal.
// No teleport, injected casts, or direct simulation state changes.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {LEVELS} from "../src/levels/campaign.js";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
import {exposeWorldPoint,stepIs} from "./spell-qa-helpers.mjs";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/gatehouse-tutorial-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const canvas=p=>p.locator("#room-canvas"),guide=p=>p.locator("#tutorial-guide");
const phase=(p,s)=>p.waitForFunction(s=>document.getElementById("tutorial-guide").dataset.lessonPhase===s,s,{timeout:10000});
const state=(p,criteria)=>p.waitForFunction(({minX,maxX,minY,grounded})=>{
 const d=document.getElementById("room-stage").dataset,x=Number(d.playerX),y=Number(d.playerY);
 return (minX==null||x>=minX)&&(maxX==null||x<=maxX)&&(minY==null||y>=minY)&&(grounded==null||d.playerGrounded===String(grounded));
},criteria,{timeout:10000});
async function world(p,c,level,x,y){
 await canvas(p).scrollIntoViewIfNeeded();
 const b=await canvas(p).boundingBox();assert.ok(b);
 const point=worldToScreen(createCamera(level.room.bounds,b.width,b.height),{x,y});
 const px=b.x+point.x,py=b.y+point.y;await exposeWorldPoint(p,px,py,c.touch);
 if(c.touch)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py);
}
async function screenshot(p,c,n,step){
 if(await guide(p).isVisible()){
  const reading=await guide(p).evaluate(e=>{
   const content=e.querySelector("#tutorial-dialogue-content"),outer=e.getBoundingClientRect();
   return {overflow:content.scrollHeight-content.clientHeight,
    fits:[...content.children].filter(n=>!n.hidden).every(n=>n.getBoundingClientRect().bottom<=outer.bottom+1)};
  });
  assert.ok(reading.overflow<=2&&reading.fits,c.name+" level "+n+" "+step+" must show all lesson text");
 }
 await p.screenshot({path:out+"/"+c.name+"-level"+n+"-"+step+".png",fullPage:true});
}
async function jump(p){await p.keyboard.down("Space");try{await state(p,{grounded:false});}finally{await p.keyboard.up("Space");}}
const lessons=[
 {type:"translate",object:[7,3.25],pick:[15,3]},
 {type:"rotate",object:[14.25,5],pick:[14,8]},
 {type:"enlarge",object:[23.5,4],pick:[25,3]},
 {type:"reflect",object:[4.5,4],pick:[15,6]}
];
try{
 for(const c of [{name:"desktop",width:1366,height:768,touch:false},{name:"portrait",width:390,height:844,touch:true}]){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:c.touch,reducedMotion:"reduce"}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  try{
   await p.goto(url);await p.locator("#open-continue").click();await canvas(p).waitFor();
   for(let i=0;i<lessons.length;i++){
    const n=i+1,l=lessons[i],level=LEVELS[i];
    await phase(p,"select");assert.match(await guide(p).innerText(),/Apprentice.*1\//is);
    assert.ok(await guide(p).evaluate(e=>e.closest("#room-scene")!==null));
    assert.ok(await p.locator("#tutorial-guide-action").isVisible());
    assert.equal(await guide(p).getAttribute("data-target-kind"),"object");
    await screenshot(p,c,n,"select");
    await world(p,c,level,...l.object);await phase(p,"spell");assert.equal(await p.locator("#palette-"+l.type).getAttribute("data-tutorial-highlight"),"true");await p.locator("#palette-"+l.type).click();
    await screenshot(p,c,n,"parameters");
    if(l.type==="reflect"){await phase(p,"mirror");await p.locator("#spell-mirror-x").click();await phase(p,"line");}
    else{await phase(p,l.type==="translate"?"vector":"centre");await p.locator("#spell-pick").click();}
    await world(p,c,level,...l.pick);
    if(l.type==="rotate"){await phase(p,"angle");await p.locator("#spell-angle-90").click();await phase(p,"direction");await p.locator("#spell-direction-anticlockwise").click();}
    if(l.type==="enlarge"){await phase(p,"factor");await p.locator("#spell-factor-three").click();}
    await stepIs(p,"review");await phase(p,"apply");assert.equal(await p.locator("#object-apply").getAttribute("data-tutorial-highlight"),"true");assert.equal(await p.locator("#tutorial-moves").innerText(),"Moves: 0");await screenshot(p,c,n,"review");
    await p.locator("#object-apply").click();assert.equal(await p.locator("#tutorial-moves").innerText(),"Moves: 1");
    await canvas(p).focus();
    // Use actual keyboard movement in both layouts; portrait spell picks
    // use touchscreen taps. Wait on physical milestones, not runner timing.
    await p.keyboard.down("ArrowRight");
    try{
     if(n===1){await phase(p,"bridge-jump");await jump(p);await phase(p,"cross");}
     if(n===4){
      await phase(p,"first-jump");await jump(p);
      await phase(p,"land");await p.keyboard.up("ArrowRight");
      await state(p,{minX:23.7,maxX:27.3,minY:5.48,grounded:true});
      await phase(p,"second-jump");await screenshot(p,c,n,"barrel-landing");
      await p.keyboard.down("ArrowRight");await jump(p);
     }
     await p.locator("#results-view").waitFor({state:"visible",timeout:15000});
    }finally{await p.keyboard.up("ArrowRight");await p.keyboard.up("Space");}
    assert.equal(await p.locator("#results-stars").getAttribute("aria-label"),"3 out of 3 stars",c.name+" level "+n);
    await screenshot(p,c,n,"complete");
    report.push({layout:c.name,level:n,completed:true,stars:3,casts:1,graphical:true,touch:c.touch});
    if(n<4){await p.locator("#results-next").click();await canvas(p).waitFor();}
   }
   assert.deepEqual(errors,[]);
  }catch(e){await p.screenshot({path:out+"/"+c.name+"-failure.png",fullPage:true}).catch(()=>{});throw e;}finally{await p.close();}
 }
 assert.equal(report.length,8);console.log("GATEHOUSE TUTORIAL ACCEPTANCE: 8/8 actual guided completions with three stars.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
