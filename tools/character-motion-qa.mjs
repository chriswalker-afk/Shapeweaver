// Use the public build and actual input. Motion cases deliberately disable
// reduced motion, unlike deterministic campaign traversal.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {LEVELS} from "../src/levels/campaign.js";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
import {exposeWorldPoint,enterSpellParameters} from "./spell-qa-helpers.mjs";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/character-motion-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",reports=[];
const stage=page=>page.locator("#room-stage"),canvas=page=>page.locator("#room-canvas");
const pose=(page,name)=>page.waitForFunction(n=>document.getElementById("room-stage").dataset.characterPose===n,name,{timeout:5000});
const capture=(page,name)=>page.screenshot({path:out+"/"+name+".png",fullPage:true});
async function openLevel(page,number){
 await page.locator("#close-room").click();await page.locator("#campaign-view").waitFor();
 const level=LEVELS[number-1],tile=page.locator('.library-level[data-level="'+number+'"]');
 if(!await tile.count()){
  await page.locator("#library-back").click();
  await page.locator('.chapter-card[data-chapter="'+level.chapter+'"]').click();
 }
 await tile.click();await page.locator("#library-play").click();await canvas(page).waitFor();
}
async function worldClick(page,level,point){
 const b=await canvas(page).boundingBox(),p=worldToScreen(createCamera(level.room.bounds,b.width,b.height),point);
 const x=b.x+p.x,y=b.y+p.y;await exposeWorldPoint(page,x,y);await page.mouse.click(x,y);
}
async function reset(page){
 const settings=page.locator("#room-tools-toggle");
 if(await settings.getAttribute("aria-expanded")==="false")await settings.click();
 await page.locator("#reset-practice").click();await page.locator("#room-reset-confirm").click();
 await canvas(page).waitFor();await pose(page,"idle");
}
const spells=[
 {id:"translate",point:{x:7,y:3.25},fields:{dx:"12",dy:"0"}},
 {id:"rotate",point:{x:14.25,y:5},fields:{cx:"14",cy:"8",angle:"90",direction:"anticlockwise"}},
 {id:"enlarge",point:{x:23.5,y:4},fields:{cx:"25",cy:"3",factor:"3"}},
 {id:"reflect",point:{x:4.5,y:4},fields:{line:"x = 15"}}
];
try{
 for(const c of [{name:"desktop",width:1366,height:768},{name:"landscape",width:844,height:390}]){
  const page=await browser.newPage({viewport:{width:c.width,height:c.height},reducedMotion:"no-preference"}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(url);await page.locator("#open-continue").click();await canvas(page).waitFor();
   await page.waitForFunction(()=>document.getElementById("room-stage").dataset.characterArt==="articulated");
   await page.locator("#quick-camera").click();await pose(page,"idle");await capture(page,c.name+"-idle");
   const grid=page.locator("#grid-toggle");await grid.click();
   assert.equal(await page.evaluate(()=>document.activeElement.id),"room-canvas");
   const before=await grid.getAttribute("aria-pressed");
   await page.keyboard.down("ArrowRight");
   try{await pose(page,"walk");await capture(page,c.name+"-walk");}finally{await page.keyboard.up("ArrowRight");}
   await pose(page,"idle");
   await page.keyboard.down("Space");
   try{await pose(page,"jump-rise");await capture(page,c.name+"-jump-rise");}finally{await page.keyboard.up("Space");}
   await pose(page,"jump-fall");await capture(page,c.name+"-jump-fall");
   await pose(page,"land");await pose(page,"idle");assert.equal(await grid.getAttribute("aria-pressed"),before);
   // Tab/keyboard activation still uses native button semantics.
   await grid.focus();await page.keyboard.press("Space");assert.notEqual(await grid.getAttribute("aria-pressed"),before);await pose(page,"idle");
   await reset(page);
   const count=c.name==="desktop"?4:1;
   for(let i=0;i<count;i++){
    if(i)await openLevel(page,i+1);
    if(await page.locator("#quick-camera").getAttribute("aria-pressed")==="true")await page.locator("#quick-camera").click();
    const s=spells[i];await worldClick(page,LEVELS[i],s.point);
    await page.locator("#palette-"+s.id).click();await enterSpellParameters(page,s.id,s.fields);
    assert.equal(await stage(page).getAttribute("data-casting-spell"),"","preview must not emit casting effects");
    const apply=page.locator("#object-apply");assert.ok(await apply.isEnabled());
    await apply.click();await pose(page,"cast");assert.equal(await stage(page).getAttribute("data-casting-spell"),s.id);
    // Capture a mid-cast frame while the staff is raised, not a post-cast still.
    await page.waitForTimeout(150);await capture(page,c.name+"-cast-"+s.id);
    await page.waitForFunction(()=>document.getElementById("room-stage").dataset.castingSpell==="");
    assert.equal(await page.locator("#tutorial-moves").innerText(),"Moves: 1");
   }
   assert.deepEqual(errors,[]);reports.push({layout:c.name,articulated:true,walk:true,rise:true,fall:true,landing:true,spaceAfterGrid:true,keyboardGrid:true,casts:count});
  }catch(e){await capture(page,c.name+"-failure").catch(()=>{});throw e;}finally{await page.close();}
 }
 const reduced=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:"reduce"});
 try{
  await reduced.goto(url);await reduced.locator("#open-continue").click();await canvas(reduced).waitFor();
  await pose(reduced,"static");assert.equal(await stage(reduced).getAttribute("data-character-art"),"static");
  await worldClick(reduced,LEVELS[0],spells[0].point);await reduced.locator("#palette-translate").click();
  await enterSpellParameters(reduced,"translate",spells[0].fields);await reduced.locator("#object-apply").click();
  assert.equal(await stage(reduced).getAttribute("data-casting-spell"),"");assert.equal(await reduced.locator("#tutorial-moves").innerText(),"Moves: 1");
  await capture(reduced,"reduced-motion");reports.push({layout:"reduced-motion",static:true,instantCast:true});
 }finally{await reduced.close();}
 assert.equal(reports.length,3);
 console.log("CHARACTER MOTION ACCEPTANCE: articulated walking, jump phases, HUD Space focus, four casting effects and reduced motion passed.");
}finally{await writeFile(out+"/report.json",JSON.stringify(reports,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
