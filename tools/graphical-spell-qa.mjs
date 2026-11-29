import {exposeWorldPoint,enterSpellParameters,backSpell,stepIs,dragSpell,showSpellDetails,closeSpellDetails} from "./spell-qa-helpers.mjs";
// Actual pointer/touch input through the production viewport and spell form.
import {chromium} from "playwright";
import {fileURLToPath} from "node:url";
import {mkdir,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {LEVELS} from "../src/levels/campaign.js";
import {visibleWorldPoint,fullRoom} from "./spell-qa-helpers.mjs";
const root=fileURLToPath(new URL("../dist/",import.meta.url));await verifyDist(root);
const server=createStaticServer({root,basePath:"/Shapeweaver/"});await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",out="browser-qa/graphical-spell-review";await mkdir(out,{recursive:true});
const cases=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}],report=[];
const compactEntry=c=>c.name!=="desktop";
const captured=new Set();
const field=(page,name)=>page.locator('#object-fields [name="'+name+'"]'),canvas=page=>page.locator("#room-canvas"),pick=page=>page.locator("#spell-pick"),apply=page=>page.locator("#object-apply"),moves=page=>page.locator("#tutorial-moves");
async function worldClick(page,c,level,point,mode="overview"){
 await canvas(page).scrollIntoViewIfNeeded();
 const {x,y}=await visibleWorldPoint(page,point,mode!=="inspect");
 await exposeWorldPoint(page,x,y,Boolean(c.touch));
 if(c.touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
}
async function arm(page,c){
 await pick(page).click();assert.equal(await pick(page).getAttribute("aria-pressed"),"true");
 assert.ok(await page.locator("#spell-palette").isVisible(),"same card remains mounted while picking");
 assert.ok(await page.locator("#spell-pick-indicator").isVisible());
 assert.ok(await page.locator("#movement-controls").isVisible());
 assert.equal(await page.locator("#room-stage").getAttribute("data-parameter-picking"),"true");
 assert.equal(await apply(page).isDisabled(),true);
 assert.equal(await page.locator("#object-preview").isDisabled(),true);
 assert.equal(await page.locator("#tutorial-guide").getAttribute("data-step"),"Choose on grid");
 assert.equal(await page.locator("#spell-preview-state").textContent(),"Choose on the grid");
 await pickingGeometry(page,c);
}
async function pickingGeometry(page,c){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const m=await page.evaluate(()=>{
  const q=id=>document.getElementById(id),r=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height};};
  const card=q("spell-palette"),body=q("spell-card-content"),canvas=q("room-canvas"),guide=q("tutorial-guide");
  const buttons=["spell-pick","spell-snap","spell-pick-view"].map(id=>({id,...r(q(id))}));
  return {entry:card.dataset.entry,parent:card.parentElement.id,card:r(card),canvas:r(canvas),guide:guide.hidden?null:r(guide),guidePlacement:guide.dataset.placement,bodyOverflow:body.scrollHeight-body.clientHeight,documentWidth:document.documentElement.scrollWidth,width:innerWidth,buttons,ids:["object-form","spell-pick","spell-snap","spell-palette"].every(id=>document.querySelectorAll("#"+id).length===1),focus:document.activeElement?.id};
 });
 assert.equal(m.entry,"picking");assert.equal(m.parent,"spell-entry-dock");
 assert.ok(m.card.top>=m.canvas.bottom-1||m.card.left>=m.canvas.right-1,c.name+" unobstructed mathematical canvas "+JSON.stringify(m));
 assert.ok(m.ids&&m.bodyOverflow<=2&&m.documentWidth<=m.width+1,c.name+" unclipped single card "+JSON.stringify(m));
 assert.ok(m.canvas.height>=190-1,c.name+" usable picking canvas "+JSON.stringify(m));
 if(m.guide){assert.equal(m.guidePlacement,"dock");assert.ok(m.guide.bottom<=m.canvas.top+1);}
 for(const b of m.buttons)assert.ok(b.width>=44&&b.height>=44&&b.left>=m.card.left-1&&b.right<=m.card.right+1&&b.bottom<=m.card.bottom+1,c.name+" accessible "+b.id+" "+JSON.stringify(m));
 assert.ok(await page.locator("#object-fields").isHidden());assert.ok(await page.locator("#spell-drag").isHidden());assert.ok(await page.locator("#spell-minimize").isHidden());
 const type=await page.locator("#spell-palette").getAttribute("data-spell"),key=c.name+"-"+type;
 if(!captured.has(key)){
  captured.add(key);await page.screenshot({path:out+"/"+key+"-picking.png",fullPage:true});
  // The separate view toggle is keyboard reachable and changes only the
  // camera, not draft values or move count.
  const full=page.locator("#spell-pick-view"),before=await page.locator("#room-stage").getAttribute("data-camera-intent");
  await full.focus();await page.keyboard.press("Enter");
  assert.notEqual(await page.locator("#room-stage").getAttribute("data-camera-intent"),before);
  await page.keyboard.press("Enter");assert.equal(await page.locator("#room-stage").getAttribute("data-camera-intent"),before);
  assert.equal(await moves(page).innerText(),"Moves: 0");
 }
 return m;
}
// Verify the real focused control and viewport after a cancellation, rather
// than relying only on a full-page capture that conceals scroll position.
async function restoredCapture(page,c,tag,values){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await checkValues(page,values);
 assert.equal(await pick(page).getAttribute("aria-pressed"),"false");
 assert.equal(await pick(page).evaluate(e=>document.activeElement===e),true,c.name+" "+tag+" focus");
 assert.equal(await moves(page).innerText(),"Moves: 0");
 const info=await page.evaluate(()=>{
  const el=document.activeElement,b=el.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
  return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,viewportHeight:innerHeight,viewportWidth:innerWidth,hit:el.contains(hit),scrollY};
 });
 assert.ok(info.top>=-1&&info.bottom<=info.viewportHeight+1&&info.left>=-1&&info.right<=info.viewportWidth+1&&info.hit,c.name+" "+tag+" restored pick control is visible without extra scrolling "+JSON.stringify(info));
 await page.screenshot({path:out+"/"+c.name+"-"+tag+"-restored-viewport.png"});
 await page.screenshot({path:out+"/"+c.name+"-"+tag+"-restored.png",fullPage:true});
}
async function assertActionVisible(page){
 // The whole page may scroll on short screens; the shelf itself must never
 // clip or require a nested scroll to reach either action.
 await page.locator("#object-apply").scrollIntoViewIfNeeded();
 const info=await page.evaluate(()=>{
  const card=document.getElementById("spell-palette"),c=card.getBoundingClientRect();
  const buttons=["object-clear","object-apply"].map(id=>{
   const button=document.getElementById(id),b=button.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
   return {id,width:b.width,height:b.height,top:b.top,bottom:b.bottom,visible:!button.hidden&&b.top>=c.top-1&&b.bottom<=c.bottom+1&&b.left>=c.left-1&&b.right<=c.right+1&&button.contains(hit)};
  });
  const field=document.getElementById("room-playfield").getBoundingClientRect();
  return {buttons,bodyHeight:document.getElementById("spell-card-content").clientHeight,rootFont:parseFloat(getComputedStyle(document.documentElement).fontSize),card:{x:c.x,y:c.y,width:c.width,height:c.height},outside:card.parentElement.id==="spell-review-dock"&&(c.top>=field.bottom-1||c.left>=field.right-1)};
 });
 assert.ok(info.outside,"review controls are outside the canvas "+JSON.stringify(info));
 for(const b of info.buttons)assert.ok(b.visible&&b.height>=44&&b.width>=44,b.id+" is visible without scrolling the review body "+JSON.stringify(info));
 assert.ok(Math.abs(info.buttons[0].top-info.buttons[1].top)<=1,"Both review actions stay on one row "+JSON.stringify(info));
 if(info.rootFont>=30)assert.ok(info.bodyHeight>=44,"Enlarged-text review retains readable body "+JSON.stringify(info));
}
async function detailedResult(page){
 await showSpellDetails(page);
 const output=page.locator("#object-result");assert.ok(await output.isVisible());
 const value=await output.innerText();assert.ok(value.trim().length>0,"nonempty visible detailed result");
 await closeSpellDetails(page);return value;
}
async function checkValues(page,values){
 for(const [name,value] of Object.entries(values)){const actual=await field(page,name).inputValue();assert.equal(typeof value==="number"?Number(actual):actual,value,name+" exact value");}
}
async function geometry(page,c){
 const info=await page.evaluate(()=>{
  const canvas=document.getElementById("room-canvas").getBoundingClientRect(),panel=document.getElementById("object-panel");
  const card=document.getElementById("spell-palette"),b=card.getBoundingClientRect();
  return {entry:card.dataset.entry,parent:card.parentElement.id,cardInScene:card.parentElement.id==="room-playfield"&&panel.closest("#spell-palette")===card&&b.left>=canvas.left-1&&b.right<=canvas.right+1&&b.top>=canvas.top-1&&b.bottom<=canvas.bottom+1,shelf:card.parentElement.id==="spell-entry-dock"&&(b.top>=canvas.bottom-1||b.left>=canvas.right-1),bodyOverflow:document.getElementById("spell-card-content").scrollHeight-document.getElementById("spell-card-content").clientHeight,width:innerWidth,documentWidth:document.documentElement.scrollWidth,canvasHeight:canvas.height,panelWidth:panel.clientWidth,panelScrollWidth:panel.scrollWidth,buttons:[...document.querySelectorAll("#spell-graphical-tools button")].filter(e=>e.getClientRects().length).map(e=>({id:e.id,height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width}))};
 });
 assert.ok(info.documentWidth<=info.width+1,c.name+" document overflow "+JSON.stringify(info));
 assert.ok(info.panelScrollWidth<=info.panelWidth+1,c.name+" spell panel overflow "+JSON.stringify(info));
 assert.ok(info.canvasHeight>=138,c.name+" playable area");
 if(compactEntry(c))assert.ok(info.shelf&&info.entry==="shelf"&&info.bodyOverflow<=2,c.name+" separate unscrolled entry shelf "+JSON.stringify(info));
 else assert.ok(info.cardInScene&&info.entry==="floating",c.name+" draggable desktop editor "+JSON.stringify(info));
 for(const b of info.buttons)assert.ok(b.height>=44&&b.width>=44,c.name+" spell button size "+JSON.stringify(b));
}
async function lessonText(page){
 const exp=page.locator("#tutorial-expand");
 if(await exp.isVisible()&&await exp.getAttribute("aria-expanded")==="false"){
  await exp.click();const text=await page.locator("#tutorial-guide").innerText();await exp.click();return text;
 }
 return page.locator("#tutorial-guide").innerText();
}
async function assertSpeech(page,c){
 const info=await page.evaluate(()=>{
  const q=id=>document.getElementById(id),r=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height};};
  const guide=q("tutorial-guide"),field=q("room-playfield"),card=q("spell-palette"),dismiss=q("tutorial-dismiss"),content=q("tutorial-dialogue-content");
  const copy=[...content.children].filter(e=>!e.hidden).map(r);
  return {guide:r(guide),field:r(field),card:card.hidden?null:r(card),dismiss:r(dismiss),mode:guide.dataset.placement,
   anchor:guide.dataset.anchorVisible,font:parseFloat(getComputedStyle(guide).fontSize),pointer:getComputedStyle(guide).pointerEvents,
   tail:getComputedStyle(q("tutorial-speech-tail")).display==="none",worldWidth:innerWidth,documentWidth:document.documentElement.scrollWidth,
   body:r(content),copy,overflow:content.scrollHeight-content.clientHeight};
 });
 assert.ok(info.font>=16,c.name+" readable dialogue "+JSON.stringify(info));
 assert.ok(info.dismiss.width>=44&&info.dismiss.height>=44,c.name+" accessible dismiss");
 assert.ok(info.overflow<=2,c.name+" every tutorial line is readable without internal scrolling "+JSON.stringify(info));
 for(const copy of info.copy)assert.ok(copy.top>=info.guide.top-1&&copy.bottom<=info.guide.bottom+1,c.name+" dialogue copy must not be clipped "+JSON.stringify(info));
 assert.ok(info.documentWidth<=info.worldWidth+1,c.name+" no horizontal overflow");
 assert.ok(info.guide.left>=-1&&info.guide.right<=info.worldWidth+1,c.name+" dialogue stays in view");
 assert.ok(info.field.height>=138,c.name+" playfield remains usable");
 if(info.mode==="float"){
  assert.equal(info.pointer,"none",c.name+" speech passes through world input");
  assert.ok(info.guide.top>=info.field.top-1&&info.guide.bottom<=info.field.bottom+1);
  if(info.card){const a=info.guide,b=info.card;assert.ok(a.right<=b.left+1||a.left>=b.right-1||a.bottom<=b.top+1||a.top>=b.bottom-1,c.name+" non-overlapping speech/editor");}
  if(info.anchor==="true")assert.equal(info.tail,false,c.name+" visible speaker tail");
 }else{
  assert.equal(info.mode,"dock");assert.ok(info.guide.bottom<=info.field.top+1,c.name+" compact dialogue is outside maths");
 }
}
async function openLevel(page,number){
 await page.locator("#close-room").click();await page.locator("#campaign-view").waitFor();
 const level=LEVELS[number-1],tile=page.locator('.library-level[data-level="'+number+'"]');
 if(!await tile.count()){await page.locator("#library-back").click();await page.locator('.chapter-card[data-chapter="'+level.chapter+'"]').click();}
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
   const guide=page.locator("#tutorial-guide");
   assert.match(await lessonText(page),/Click or tap the glowing timber beam/);
   assert.equal(await guide.evaluate(el=>el.closest("#room-scene")!==null),true);
   assert.equal(await guide.getAttribute("data-step"),"Explore");
   assert.equal(await guide.getAttribute("data-dialogue"),"apprentice");
   assert.match(await lessonText(page),/Apprentice.*1\/5/is);
   assert.ok(await page.locator("#tutorial-guide-portrait").isVisible());
   await assertSpeech(page,c);
   assert.equal(await guide.getAttribute("data-target-kind"),"object");
   await page.locator("#tutorial-dismiss").click();
   assert.ok(await guide.isHidden());assert.equal(await page.locator("#tutorial-show").innerText(),"Show tutorial");
   await page.locator("#tutorial-show").click();assert.ok(await guide.isVisible());assert.ok(await page.locator("#tutorial-show").isHidden());
   assert.equal(await moves(page).innerText(),"Moves: 0");await assertSpeech(page,c);
   await page.screenshot({path:out+"/"+c.name+"-speech.png",fullPage:true});
   await fullRoom(page);
   if(c.name==="desktop"){
    await page.locator("#tutorial-hint").click();assert.match(await page.locator("#tutorial-hint-title").innerText(),/Hint 1 of 5/);
    for(let i=0;i<3;i++)await page.locator("#tutorial-hint-next").click();
    assert.match(await page.locator("#tutorial-hint-title").innerText(),/Mathematical reasoning/);
    assert.equal(await page.locator("#tutorial-hint-next").innerText(),"Show worked solution");
    await page.locator("#tutorial-hint-close").click();assert.equal(await moves(page).innerText(),"Moves: 0");
   }
   const brook=LEVELS[0],initial=await canvas(page).boundingBox(),card=page.locator("#spell-palette");
   await worldClick(page,c,brook,{x:7,y:3.25});
   assert.equal(await guide.getAttribute("data-step"),"Choose transformation");
   assert.equal(await page.locator("#palette-translate").getAttribute("data-tutorial-highlight"),"true");await assertSpeech(page,c);
   await page.screenshot({path:out+"/"+c.name+"-icons.png",fullPage:true});
   await page.locator("#palette-translate").click();await stepIs(page,"vector");assert.equal(await guide.getAttribute("data-step"),"Enter parameters");
   assert.match(await lessonText(page),/15, 3.*Horizontal 12, Vertical 0/s);
   assert.equal(await guide.getAttribute("data-target-kind"),"point");
   assert.equal(await guide.getAttribute("data-target-point"),"15,3");
   assert.equal(await page.locator("#spell-pick").getAttribute("data-tutorial-highlight"),"true");await assertSpeech(page,c);
   assert.match(await pick(page).innerText(),/Choose A′ destination/);await geometry(page,c);
   assert.ok(await page.locator("#spell-scale-buttons").isHidden());assert.ok(await page.locator("#spell-rotation-buttons").isHidden());
   const afterOpen=await canvas(page).boundingBox();
   assert.ok((compactEntry(c)||Math.abs(initial.width-afterOpen.width)<=1)&&afterOpen.height>=138,c.name+" editor keeps a playable canvas");
   if(Math.abs(initial.height-afterOpen.height)>1)assert.equal(await guide.getAttribute("data-placement"),"dock");
   if(!compactEntry(c)){
   await page.locator("#spell-minimize").click();
   const beforeDrag=await card.boundingBox(),fieldBox=await canvas(page).boundingBox();
   const dx=beforeDrag.x<fieldBox.x+(fieldBox.width-beforeDrag.width)/2?Math.min(75,fieldBox.width-beforeDrag.width):-Math.min(75,fieldBox.width-beforeDrag.width);
   const dy=beforeDrag.y<fieldBox.y+(fieldBox.height-beforeDrag.height)/2?26:-26;
   await dragSpell(page,dx,dy,Boolean(c.touch));
   const dragged=await card.boundingBox();assert.ok(dragged&&Math.abs(dragged.x-beforeDrag.x)+Math.abs(dragged.y-beforeDrag.y)>1,c.name+" actual drag moves card");
   assert.equal(await moves(page).innerText(),"Moves: 0");assert.equal(await page.locator("#room-stage").getAttribute("data-selected-object"),"brook-beam");
   await page.locator("#spell-minimize").click();assert.equal(await card.getAttribute("data-manual-position"),"true");await geometry(page,c);
   }else{assert.ok(await page.locator("#spell-drag").isHidden());assert.ok(await page.locator("#spell-minimize").isHidden());}
   const grid=page.locator("#grid-toggle"),gridBefore=await grid.getAttribute("aria-pressed");if(gridBefore==="true")await grid.click();
   const expectedGrid=await grid.getAttribute("aria-pressed");
   await page.locator("#spell-snap").selectOption("0.5");await arm(page,c);await worldClick(page,c,brook,{x:8.5,y:4.5});await stepIs(page,"review");
   await checkValues(page,{dx:5.5,dy:1.5});assert.equal(await moves(page).innerText(),"Moves: 0");assert.equal(await grid.getAttribute("aria-pressed"),expectedGrid,"temporary grid does not change preference");
   await backSpell(page);await arm(page,c);await page.keyboard.press("Escape");assert.equal(await pick(page).getAttribute("aria-pressed"),"false");assert.ok(await card.isVisible());assert.equal(await pick(page).evaluate(e=>document.activeElement===e),true);await checkValues(page,{dx:5.5,dy:1.5});assert.ok(await apply(page).isDisabled());await restoredCapture(page,c,"translate-cancel",{dx:5.5,dy:1.5});
   if(c.name==="desktop"){
    await arm(page,c);await fullRoom(page);await page.locator("#quick-camera").click();assert.equal(await page.locator("#quick-camera").getAttribute("aria-pressed"),"true");
    await worldClick(page,c,brook,{x:5.5,y:4.5},"inspect");await checkValues(page,{dx:2.5,dy:1.5});await page.locator("#quick-camera").click();assert.equal(await page.locator("#quick-camera").getAttribute("aria-pressed"),"false");await backSpell(page);
   }
   await arm(page,c);await worldClick(page,c,brook,{x:15,y:3});await checkValues(page,{dx:12,dy:0});await stepIs(page,"review");assert.ok(await apply(page).isEnabled());assert.equal(await moves(page).innerText(),"Moves: 0");
   assert.equal(await guide.getAttribute("data-step"),"Apply or revise");assert.equal(await page.locator("#object-apply").getAttribute("data-tutorial-highlight"),"true");await assertSpeech(page,c);assert.equal(await page.locator("#spell-preview-state").innerText(),"Preview ready");assert.match(await page.locator("#spell-summary").innerText(),/12 horizontal, 0 vertical/);
   assert.notEqual(await apply(page).evaluate(e=>getComputedStyle(e).backgroundColor),await page.locator("#object-clear").evaluate(e=>getComputedStyle(e).backgroundColor));
   await assertActionVisible(page);
   const graphical=await detailedResult(page);await backSpell(page);await page.locator("#object-preview").click();assert.equal(await detailedResult(page),graphical);
   await page.screenshot({path:out+"/"+c.name+"-translation.png",fullPage:true});
   await backSpell(page);await arm(page,c);await page.keyboard.press("Escape");await field(page,"dx").fill("11");assert.ok(await apply(page).isDisabled());
   await arm(page,c);await worldClick(page,c,brook,{x:15,y:3});await apply(page).click();assert.equal(await moves(page).innerText(),"Moves: 1");assert.ok(await page.locator("#spell-pick-indicator").isHidden());
   const gate=await openLevel(page,2);await worldClick(page,c,gate,{x:14.25,y:5});await page.locator("#palette-rotate").click();await stepIs(page,"centre");await geometry(page,c);assert.ok(await page.locator("#spell-rotation-buttons").isHidden());
   assert.match(await lessonText(page),/Choose centre.*14, 8/s);
   await page.screenshot({path:out+"/"+c.name+"-centre.png",fullPage:true});
   await field(page,"cx").fill("12.5");await field(page,"cy").fill("7");await arm(page,c);await pick(page).click();assert.equal(await pick(page).getAttribute("aria-pressed"),"false");assert.equal(await pick(page).evaluate(e=>document.activeElement===e),true);await checkValues(page,{cx:12.5,cy:7});await geometry(page,c);await restoredCapture(page,c,"rotate-cancel",{cx:12.5,cy:7});
   await arm(page,c);await worldClick(page,c,gate,{x:12,y:7});await checkValues(page,{cx:12,cy:7});await stepIs(page,"angle");
   assert.ok(await page.locator("#spell-direction-group").isHidden());await page.locator("#spell-angle-90").click();await stepIs(page,"direction");assert.ok(await page.locator("#spell-angle-group").isHidden());
   await page.locator("#spell-direction-anticlockwise").click();assert.ok(await apply(page).isDisabled());assert.match(await page.locator("#spell-review-feedback").innerText(),/hinge/i);
   await backSpell(page,3);await stepIs(page,"centre");await arm(page,c);await worldClick(page,c,gate,{x:14,y:8});await checkValues(page,{cx:14,cy:8});await stepIs(page,"angle");assert.match(await lessonText(page),/Click 90°/);await page.screenshot({path:out+"/"+c.name+"-angle.png",fullPage:true});
   await page.locator("#spell-angle-90").click();await stepIs(page,"direction");assert.match(await lessonText(page),/Click Anticlockwise/);await page.screenshot({path:out+"/"+c.name+"-direction.png",fullPage:true});await page.locator("#spell-direction-anticlockwise").click();
   assert.equal(await field(page,"angle").inputValue(),"90");assert.equal(await field(page,"direction").inputValue(),"anticlockwise");assert.ok(await apply(page).isEnabled());assert.equal(await moves(page).innerText(),"Moves: 0");
   const rotation=await detailedResult(page);await backSpell(page,3);await enterSpellParameters(page,"rotate",{angle:"90",direction:"anticlockwise",cx:"14",cy:"8"});assert.equal(await detailedResult(page),rotation);
   await assertActionVisible(page);await page.screenshot({path:out+"/"+c.name+"-rotation.png",fullPage:true});await apply(page).click();assert.equal(await moves(page).innerText(),"Moves: 1");assert.ok(await card.isHidden());
   let cheese;
   if(c.name==="desktop"){
    await canvas(page).focus();await page.keyboard.down("ArrowRight");try{await page.locator("#results-view").waitFor({state:"visible",timeout:15000});}finally{await page.keyboard.up("ArrowRight");}
    assert.equal(await page.locator("#results-stars").getAttribute("aria-label"),"3 out of 3 stars");if(!await page.locator("#results-solution-details").evaluate(e=>e.open))await page.locator("#results-solution-details summary").click();assert.match(await page.locator("#results-history").innerText(),/90° anticlockwise/);
    await page.screenshot({path:out+"/desktop-graphical-results.png",fullPage:true});await page.locator("#results-next").click();await canvas(page).waitFor();cheese=LEVELS[2];assert.equal(await page.locator("#room-heading").innerText(),cheese.title);assert.equal(await moves(page).innerText(),"Moves: 0");
   }else cheese=await openLevel(page,3);
   await worldClick(page,c,cheese,{x:23.5,y:4});await page.locator("#palette-enlarge").click();await stepIs(page,"centre");assert.ok(await page.locator("#spell-scale-buttons").isHidden());assert.match(await lessonText(page),/25, 3/);
   await arm(page,c);await worldClick(page,c,cheese,{x:25,y:3});await stepIs(page,"factor");await checkValues(page,{cx:25,cy:3});assert.ok(await page.locator("#spell-scale-buttons").isVisible());await geometry(page,c);
   assert.match(await lessonText(page),/9 ÷ 3 = 3/);
   await page.screenshot({path:out+"/"+c.name+"-factor.png",fullPage:true});await page.locator("#spell-factor-half").click();assert.equal(await field(page,"factor").inputValue(),"1/2");assert.match(await page.locator("#spell-summary").innerText(),/Scale factor 1\/2 about \(25, 3\)/);assert.equal(await moves(page).innerText(),"Moves: 0");
   const half=await detailedResult(page);await backSpell(page);await field(page,"factor").fill("0.5");await page.locator("#object-preview").click();assert.equal(await detailedResult(page),half);
   await backSpell(page);await field(page,"factor").fill("4");await page.locator("#object-preview").click();assert.ok(await apply(page).isDisabled());assert.equal(await page.locator("#spell-preview-state").innerText(),"Revise parameters");assert.equal(await guide.getAttribute("data-step"),"Revise");
   await backSpell(page);await page.locator("#spell-factor-three").click();assert.ok(await apply(page).isEnabled());await backSpell(page,2);await arm(page,c);await page.keyboard.press("Escape");await page.locator("#object-preview").click();await page.locator("#spell-factor-three").click();assert.ok(await apply(page).isEnabled());
   await assertActionVisible(page);await page.screenshot({path:out+"/"+c.name+"-enlargement.png",fullPage:true});await apply(page).click();assert.equal(await moves(page).innerText(),"Moves: 1");
   const barrel=await openLevel(page,4);await worldClick(page,c,barrel,{x:4.5,y:4});await page.locator("#palette-reflect").click();await stepIs(page,"mirror");assert.match(await lessonText(page),/vertical mirror.*x = 15/s);await geometry(page,c);await page.screenshot({path:out+"/"+c.name+"-mirror.png",fullPage:true});
   await page.locator("#spell-mirror-y").click();await stepIs(page,"line");assert.equal(await pick(page).getAttribute("aria-pressed"),"true");await pickingGeometry(page,c);
   assert.match(await guide.locator("#tutorial-guide-action").innerText(),/Cancel pick/);assert.equal(await pick(page).getAttribute("data-tutorial-highlight"),"true");assert.ok(await page.locator("#spell-back").isHidden());
   await pick(page).click();assert.equal(await field(page,"line").getAttribute("placeholder"),"e.g. y = 5");await restoredCapture(page,c,"wrong-mirror-cancel",{line:""});assert.match(await guide.locator("#tutorial-guide-action").innerText(),/back arrow/);assert.equal(await page.locator("#spell-back").getAttribute("data-tutorial-highlight"),"true");
   await backSpell(page);await stepIs(page,"mirror");await page.locator("#spell-mirror-y").click();await pickingGeometry(page,c);await worldClick(page,c,barrel,{x:9,y:1});assert.equal(await field(page,"line").inputValue(),"y = 1");assert.ok(await apply(page).isDisabled());await backSpell(page,2);
   for(const [id,value] of [["positive","y=x"],["negative","y=-x"]]){await page.locator("#spell-mirror-"+id).click();await stepIs(page,"review");assert.equal(await field(page,"line").inputValue(),value);assert.equal(await moves(page).innerText(),"Moves: 0");await backSpell(page);}
   await page.locator("#spell-mirror-x").click();await stepIs(page,"line");await pickingGeometry(page,c);assert.match(await lessonText(page),/Tap anywhere on x = 15/);await page.screenshot({path:out+"/"+c.name+"-vertical-mirror-picking.png",fullPage:true});assert.ok(await card.isVisible());await worldClick(page,c,barrel,{x:15,y:6});assert.equal(await field(page,"line").inputValue(),"x = 15");assert.ok(await apply(page).isEnabled());
   await backSpell(page);await arm(page,c);await page.keyboard.press("Escape");assert.equal(await field(page,"line").inputValue(),"x = 15");assert.ok(await apply(page).isDisabled());assert.equal(await field(page,"line").getAttribute("placeholder"),"e.g. x = 5");await restoredCapture(page,c,"mirror-cancel",{line:"x = 15"});await page.locator("#object-preview").click();assert.ok(await apply(page).isEnabled());assert.match(await page.locator("#spell-summary").innerText(),/Mirror line: x = 15/);
   const reflection=await detailedResult(page);await backSpell(page);await page.locator("#object-preview").click();assert.equal(await detailedResult(page),reflection);
   await assertActionVisible(page);await page.screenshot({path:out+"/"+c.name+"-reflection.png",fullPage:true});await apply(page).click();assert.equal(await moves(page).innerText(),"Moves: 1");
   if(c.name==="desktop"||c.name==="portrait"){
    const linked=await openLevel(page,31);assert.equal(await guide.getAttribute("data-dialogue"),"context");assert.ok(await page.locator("#tutorial-guide-portrait").isHidden());assert.ok(await page.locator("#tutorial-show").isHidden());assert.equal(await guide.getAttribute("data-placement"),"rail");assert.equal(await page.locator("[data-tutorial-highlight=true]").count(),0);await worldClick(page,c,linked,{x:10,y:17.35});await page.locator("#palette-translate").click();await enterSpellParameters(page,"translate",{dx:"9",dy:"0"});assert.ok(await apply(page).isEnabled());await apply(page).click();
    await worldClick(page,c,linked,{x:8,y:4.5});await page.locator("#palette-reflect").click();for(const id of ["y","positive","negative"])assert.ok(await page.locator("#spell-mirror-"+id).isDisabled());
    const shortcut=page.locator("#spell-linked-mirror");assert.match(await shortcut.innerText(),/x = 19/);await field(page,"line").fill("x = 18");await page.locator("#object-preview").click();assert.ok(await apply(page).isDisabled());await backSpell(page);
    await shortcut.click();assert.equal(await field(page,"line").inputValue(),"x = 19");assert.ok(await apply(page).isEnabled());await page.screenshot({path:out+"/"+c.name+"-linked-mirror.png",fullPage:true});await apply(page).click();assert.equal(await moves(page).innerText(),"Moves: 2");
   }
   assert.deepEqual(errors,[]);
   report.push({name:c.name,width:c.width,height:c.height,zoom:c.zoom??1,translation:true,rotation:true,reflection:true,enlargement:true,typedEquivalence:true,snap:true,cancel:true,invalidHinge:true,scaleLimit:true,mirrorTypes:4,tutorialRail:true,requestSummary:true,distinctActions:true,singleCard:true,progressive:true,drag:!compactEntry(c),compactShelf:compactEntry(c),pickingShelf:true,graphicalCompletion:c.name==="desktop",linkedMirror:c.name==="desktop"||c.name==="portrait",closeUp:c.name==="desktop"});
  }catch(error){await page.screenshot({path:out+"/"+c.name+"-failure.png",fullPage:true}).catch(()=>{});throw error;}
  finally{await page.close();}
 }
 assert.equal(report.length,cases.length);assert.equal(captured.size,24);
 console.log("GRAPHICAL SPELL ACCEPTANCE: "+report.length+" layouts; all four spells, exact coordinates, mirror equations, scale limits, linked mirrors, cancellation and numeric equivalence passed.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
