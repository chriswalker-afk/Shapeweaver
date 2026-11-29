import {exposeWorldPoint,enterSpellParameters,dragSpell} from "./spell-qa-helpers.mjs";
// Exercise pointer-driven spell selection against the built public app.
import {chromium} from "playwright";
import {fileURLToPath} from "node:url";
import {mkdir,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {LEVELS} from "../src/levels/campaign.js";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
import {projectedBounds} from "../src/ui/spell-palette.js";
import {SPELLS} from "../src/ui/identity.js";
const root=fileURLToPath(new URL("../dist/",import.meta.url));await verifyDist(root);
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",out="browser-qa/direct-object-review";
await mkdir(out,{recursive:true});
const cases=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}],report=[];
const canvas=page=>page.locator("#room-canvas"),palette=page=>page.locator("#spell-palette"),stage=page=>page.locator("#room-stage");
async function at(page,level,world){
 await canvas(page).scrollIntoViewIfNeeded();
 const b=await canvas(page).boundingBox();assert.ok(b);
 const p=worldToScreen(createCamera(level.room.bounds,b.width,b.height),world);
 return {x:b.x+p.x,y:b.y+p.y};
}
async function clickWorld(page,c,level,world,hoverId=null){
 const p=await at(page,level,world);await exposeWorldPoint(page,p.x,p.y,Boolean(c.touch));
 if(c.touch)await page.touchscreen.tap(p.x,p.y);
 else{
  await page.mouse.move(p.x,p.y);
  if(hoverId)await page.waitForFunction(id=>document.getElementById("room-stage").dataset.hoveredObject===id,hoverId);
  await page.mouse.click(p.x,p.y);
 }
}
async function assertPalette(page,c,level,id,allowed){
 await palette(page).waitFor();
 assert.equal(await stage(page).getAttribute("data-selected-object"),id);
 const object=level.room.objects.find(o=>o.id===id);
 assert.equal(await page.locator("#spell-palette-name").innerText(),object.label??id);
 assert.equal(await palette(page).locator("#spell-palette-options .spell-choice[data-spell]").count(),4);
 for(const s of SPELLS){
  const button=page.locator("#palette-"+s.id);
  assert.equal(await button.isDisabled(),!allowed.includes(s.id));
  assert.ok((await button.locator("img").getAttribute("src")).endsWith(s.icon));
  await button.locator("img").evaluate(async e=>{await e.decode();if(!e.naturalWidth)throw Error("Missing spell art");});
 }
 const docked=await palette(page).getAttribute("data-docked")==="true";
 const pb=await palette(page).boundingBox(),cb=await canvas(page).boundingBox(),sb=await stage(page).boundingBox();
 assert.ok(pb&&cb&&sb);
 assert.ok(pb.x>=-1&&pb.x+pb.width<=c.width+1,c.name+" palette horizontal bounds");
 assert.ok(pb.y>=sb.y-1&&pb.y+pb.height<=sb.y+sb.height+1,c.name+" palette in stage");
 assert.equal(docked,false,"never a below-scene dock");
 assert.ok(pb.x>=cb.x-1&&pb.x+pb.width<=cb.x+cb.width+1&&pb.y>=cb.y-1&&pb.y+pb.height<=cb.y+cb.height+1,c.name+" card fits the playfield");
 if((await palette(page).getAttribute("data-side"))!=="edge"){
  const camera=createCamera(level.room.bounds,cb.width,cb.height);
  const b=projectedBounds(camera,object.vertices);
  const p=level.room.spawn,e=level.room.exit;
  for(const [label,vertices] of [["apprentice",[[p.x-.33,p.y],[p.x+.33,p.y+1.55]]],["portal",[[e.x-e.width/2,e.y],[e.x+e.width/2,e.y+e.height]]]]){
   const v=projectedBounds(camera,vertices),q={left:cb.x+v.left,right:cb.x+v.right,top:cb.y+v.top,bottom:cb.y+v.bottom};
   assert.ok(pb.y+pb.height<=q.top+1||pb.y>=q.bottom-1||pb.x+pb.width<=q.left+1||pb.x>=q.right-1,c.name+" palette avoids "+label);
  }
  const r={left:cb.x+b.left,right:cb.x+b.right,top:cb.y+b.top,bottom:cb.y+b.bottom};
  assert.ok(pb.y+pb.height<=r.top+1||pb.y>=r.bottom-1||pb.x+pb.width<=r.left+1||pb.x>=r.right-1,c.name+" palette must not cover the selected object");
  assert.ok(pb.y>=cb.y-1&&pb.y+pb.height<=cb.y+cb.height+1,c.name+" overlay fits playfield");
 }
 assert.ok(await page.locator("#movement-controls").isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),c.name+" no horizontal overflow");
 return docked;
}
async function openLevel(page,number){
 await page.locator("#close-room").click();await page.locator("#campaign-view").waitFor();
 const level=LEVELS[number-1],tile=page.locator('.library-level[data-level="'+number+'"]');
 if(!await tile.count()){
  await page.locator("#library-back").click();
  await page.locator('.chapter-card[data-chapter="'+level.chapter+'"]').click();
 }
 await tile.click();await page.locator("#library-play").click();await canvas(page).waitFor();return level;
}
try{
 for(const c of cases){
  const page=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),reducedMotion:"reduce"}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(url);await page.locator("#open-continue").click();
   if(c.zoom)await page.evaluate(n=>document.documentElement.style.fontSize=(100*n)+"%",c.zoom);
   await canvas(page).waitFor();
   const l=LEVELS[0],moves=page.locator("#tutorial-moves"),editor=page.locator("#object-panel");
   assert.ok(await editor.isHidden());assert.ok(await palette(page).isHidden());
   await page.screenshot({path:out+"/"+c.name+"-glow.png",fullPage:true});
   await clickWorld(page,c,l,{x:7,y:3.25},"brook-beam");
   const docked=await assertPalette(page,c,l,"brook-beam",["translate"]);
   assert.equal(await editor.isHidden(),true,"direct selection first shows the palette, not a form");
   assert.equal(await moves.innerText(),"Moves: 0");
   await page.screenshot({path:out+"/"+c.name+"-palette.png",fullPage:true});
   await page.locator("#palette-translate").click();assert.ok(await editor.isVisible());
   assert.equal(await page.locator("#palette-translate").getAttribute("aria-pressed"),"true");
   assert.ok(await page.locator("#movement-controls").isVisible());
   await enterSpellParameters(page,"translate",{dx:"12",dy:"0"});
   const apply=page.locator("#object-apply");assert.ok(await apply.isEnabled());
   // The apprentice jumps onto the raised source beam; its previously safe preview
   // must now be invalidated, not committed using the stale player pose.
   await canvas(page).focus();await page.keyboard.down("ArrowRight");await page.keyboard.down("Space");
   try{
    await page.keyboard.up("Space");
    await page.waitForFunction(()=>document.getElementById("object-result").dataset.state==="invalid",null,{timeout:4000});
   }finally{await page.keyboard.up("ArrowRight");await page.keyboard.up("Space");}
   assert.ok(await apply.isDisabled());assert.equal(await moves.innerText(),"Moves: 0");
   assert.equal(await stage(page).getAttribute("data-selected-object"),"brook-beam");
   await canvas(page).focus();await page.keyboard.down("ArrowLeft");
   try{await page.waitForFunction(()=>document.getElementById("object-result").dataset.state==="clear",null,{timeout:4000});}
   finally{await page.keyboard.up("ArrowLeft");}
   assert.ok(await apply.isEnabled());await apply.click();assert.equal(await moves.innerText(),"Moves: 1");
   assert.ok(await palette(page).isHidden());assert.ok(await editor.isHidden());assert.ok(await page.locator("#movement-controls").isVisible());
   const gate=await openLevel(page,2);
   await clickWorld(page,c,gate,{x:14.25,y:5},"stubborn-gate");await assertPalette(page,c,gate,"stubborn-gate",["rotate"]);
   await page.keyboard.press("Escape");assert.ok(await palette(page).isHidden());
   await clickWorld(page,c,gate,{x:14.25,y:5},"stubborn-gate");
   if(c.touch){
    // Reproduce a captured touch drag explicitly, not only when the target
    // happens to be covered by the automatic card position.
    await page.locator("#spell-minimize").click();
    const b=await palette(page).boundingBox(),w=await canvas(page).boundingBox();
    await dragSpell(page,b.x<w.x+(w.width-b.width)/2?Math.min(65,w.width-b.width):-Math.min(65,w.width-b.width),b.y<w.y+(w.height-b.height)/2?20:-20,true);
    assert.equal(await stage(page).getAttribute("data-selected-object"),"stubborn-gate");
    assert.equal(await moves.innerText(),"Moves: 0");
   }
   await clickWorld(page,c,gate,{x:1,y:10});
    // Await the real tap; no synthetic click, retry or alternate close.
    await palette(page).waitFor({state:"hidden",timeout:2500});assert.ok(await editor.isHidden());assert.equal(await stage(page).getAttribute("data-selected-object"),"");
   // Accessible list remains an alternative, not a movement mode.
   await page.locator("#object-toggle").focus();await page.keyboard.press("Enter");assert.ok(await editor.isVisible());
   await page.locator("#object-select").selectOption("stubborn-gate");assert.ok(await page.locator("#palette-rotate").isEnabled());
   await page.locator("#palette-rotate").focus();await page.keyboard.press("Enter");assert.equal(await page.locator("#object-spell").inputValue(),"rotate");
   assert.ok(await page.locator("#movement-controls").isVisible());
   await page.locator("#spell-palette-close").click();assert.ok(await palette(page).isHidden());
   assert.deepEqual(errors,[]);
   report.push({name:c.name,width:c.width,height:c.height,zoom:c.zoom??1,docked,permissionIcons:4,directSelection:true,livePreviewSafety:true,keyboardFallback:true,touchAfterDrag:Boolean(c.touch)});
  }catch(error){await page.screenshot({path:out+"/"+c.name+"-failure.png",fullPage:true}).catch(()=>{});throw error;}
  finally{await page.close();}
 }
 assert.equal(report.length,cases.length);
 console.log("DIRECT OBJECT ACCEPTANCE: "+report.length+" layouts; palette permissions, pointer/keyboard input and live preview safety passed.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
