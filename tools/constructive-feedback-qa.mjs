import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {enterSpellParameters,spellField,stepIs} from "./spell-qa-helpers.mjs";
import {leaderHitsBox} from "../src/rendering/label-layout.js";
import {previewTranslation} from "../src/transformations/translation.js";
import {previewRotation} from "../src/transformations/rotation.js";
import {previewEnlargement} from "../src/transformations/enlargement.js";
import {previewReflection} from "../src/transformations/reflection.js";
import {ACROSS_THE_BROOK} from "../src/levels/across-the-brook.js";
import {STUBBORN_GATE} from "../src/levels/stubborn-gate.js";
import {LITTLE_CHEESY} from "../src/levels/little-cheesy.js";
import {MISSING_BARREL} from "../src/levels/missing-barrel.js";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/constructive-feedback";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const layouts=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}];
const cases=[
 {name:"translation-support",type:"translate",n:1,id:"brook-beam",room:ACROSS_THE_BROOK,preview:previewTranslation,raw:{dx:"12.00",dy:"1.0"},category:"destination",code:"unsupported",group:"vector",field:"dy",correct:"0.00"},
 {name:"rotation-path",type:"rotate",n:2,id:"stubborn-gate",room:STUBBORN_GATE,preview:previewRotation,raw:{cx:"14.00",cy:"8",angle:"90",direction:"clockwise"},category:"path",code:"path-solid",group:"direction",field:"direction",correct:"anticlockwise"},
 {name:"enlargement-overlap",type:"enlarge",n:3,id:"cheesy-wedge",room:LITTLE_CHEESY,preview:previewEnlargement,raw:{cx:"24.00",cy:"3.0",factor:"3"},category:"destination",code:"solid-overlap",group:"centre",field:"cx",correct:"25.00"},
 {name:"reflection-overlap",type:"reflect",n:4,id:"missing-barrel",room:MISSING_BARREL,preview:previewReflection,raw:{line:"x = 6.00"},category:"destination",code:"solid-overlap",group:"line",field:"line",correct:"x = 15.00"},
 {name:"fixed-centre",type:"rotate",n:2,id:"stubborn-gate",room:STUBBORN_GATE,preview:previewRotation,raw:{cx:"13.00",cy:"8",angle:"90",direction:"anticlockwise"},category:"mechanism",code:"hinge",group:"centre",field:"cx",correct:"14.00"}
];
const q=(p,id)=>p.locator("#"+id),raw=p=>q(p,"object-fields").evaluate(e=>Object.fromEntries([...e.querySelectorAll("input,select")].map(x=>[x.name,x.value]))),moves=p=>q(p,"tutorial-moves").innerText();
const count=async p=>Number(await q(p,"spell-palette").getAttribute("data-preview-edits"));
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const click=async(p,c,id)=>{const b=q(p,id);await b.scrollIntoViewIfNeeded();await settle(p);if(c.touch)await b.tap();else await b.click();await settle(p);};
const shot=(p,c,l,label,fullPage=true)=>p.screenshot({path:out+"/"+c.name+"-"+l.name+"-"+label+".png",fullPage});
const category=p=>q(p,"spell-review-feedback").getAttribute("data-category");
const evidence=async p=>JSON.parse(await q(p,"room-stage").getAttribute("data-issue-evidence"));
async function open(p,c,l){
 await p.goto(url);await q(p,"open-campaign").click();await p.locator('.chapter-card[data-chapter="1"]').click();
 await p.locator('.library-level[data-level="'+l.n+'"]').click();await q(p,"library-play").click();
 if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(100*n)+"%",c.zoom);
 await q(p,"room-canvas").waitFor();await click(p,c,"object-toggle");await q(p,"object-select").selectOption(l.id);await click(p,c,"palette-"+l.type);
 await enterSpellParameters(p,l.type,l.raw);await settle(p);
}
async function layout(p,c){
 const m=await p.evaluate(()=>{
  const q=id=>document.getElementById(id),rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
  const card=q("spell-palette"),field=q("room-playfield"),body=q("spell-card-content"),controls=[...card.querySelectorAll("#review-issue-panel button,#review-parameters button,#review-done,#review-cancel")].filter(e=>e.getClientRects().length).map(e=>({id:e.id,...rect(e)}));
  return {card:rect(card),field:rect(field),parent:card.parentElement.id,overflow:body.scrollHeight-body.clientHeight,width:innerWidth,docWidth:document.documentElement.scrollWidth,controls,scene:JSON.parse(q("room-stage").dataset.sceneLabels||"null")};
 });
 assert.equal(m.parent,"spell-review-dock");assert.ok(m.card.top>=m.field.bottom-1||m.card.left>=m.field.right-1,"no covered scene");
 assert.ok(m.field.height>=189&&m.docWidth<=m.width+1&&m.overflow<=2,c.name+" readable review "+JSON.stringify({field:m.field,card:m.card,width:m.width,docWidth:m.docWidth,overflow:m.overflow}));
 for(const b of m.controls)assert.ok(b.width>=44&&b.height>=44&&b.left>=m.card.left-1&&b.right<=m.card.right+1,c.name+" reachable "+JSON.stringify(b));
 const scene=m.scene,overlap=(a,b)=>a.left<b.right-.01&&a.right>b.left+.01&&a.top<b.bottom-.01&&a.bottom>b.top+.01;
 assert.ok(scene);
 for(const [i,p] of scene.placed.entries()){
  assert.ok(scene.placed.slice(0,i).every(r=>!overlap(p,r)));assert.ok(scene.reserved.every(r=>!overlap(p,r)));
  assert.ok(scene.anchors.every(a=>!overlap(p,{left:a.x-a.radius,right:a.x+a.radius,top:a.y-a.radius,bottom:a.y+a.radius})));
  if(p.role!=="world")assert.ok(!p.leaderBlocked,c.name+" blocked mathematical leader "+p.text);
  for(const other of scene.placed.filter(q=>q!==p))assert.ok(p.leaderPath.every((v,i)=>!i||!leaderHitsBox(p.leaderPath[i-1],v,other,1)));
 }
}
async function details(p,c,open=true){
 const d=q(p,"spell-extra");if(await d.evaluate(e=>e.open)!==open)await click(p,c,"spell-extra-label");
 assert.equal(await d.evaluate(e=>e.open),open);
}
try{
 for(const c of layouts){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),isMobile:Boolean(c.touch),deviceScaleFactor:1,reducedMotion:"reduce"});
  const errors=[];p.on("pageerror",e=>errors.push(String(e)));let current;
  try{
   for(const l of cases){
    current=l;console.log("CONSTRUCTIVE FEEDBACK: "+c.name+" "+l.name);
    const expected=l.preview(l.room,null,l.id,l.raw);assert.equal(expected.code,l.code);assert.ok(expected.issue.parts.length);
    await open(p,c,l);const original=await raw(p),source=await q(p,"object-references").textContent();
    assert.deepEqual(original,l.raw);assert.equal(await category(p),l.category);assert.ok(await q(p,"object-apply").isDisabled());assert.match(await q(p,"spell-review-feedback").innerText(),/No move used/);assert.deepEqual(await evidence(p),[]);
    await layout(p,c);await shot(p,c,l,"rejected");
    await details(p,c);assert.ok(await q(p,"review-issue-explanation").isVisible());assert.ok(await q(p,"review-issue-question").isVisible());
    await layout(p,c);await q(p,"review-inspect-issue").scrollIntoViewIfNeeded();await settle(p);await shot(p,c,l,"explanation-viewport",false);
    // On desktop exercise keyboard activation as well as a real touch on
    // phones. No synthetic DOM clicks or direct game-state injection.
    if(!c.touch){await q(p,"review-inspect-issue").focus();await p.keyboard.press("Enter");await settle(p);}else await click(p,c,"review-inspect-issue");
    assert.equal(await q(p,"review-inspect-issue").getAttribute("aria-pressed"),"true");
    assert.deepEqual(await evidence(p),expected.issue.parts,"rendered only the actual validator witness");
    await layout(p,c);await q(p,"room-canvas").scrollIntoViewIfNeeded();await settle(p);await shot(p,c,l,"inspection-viewport",false);await shot(p,c,l,"inspection");
    assert.deepEqual(await raw(p),original);assert.equal(await count(p),0);assert.equal(await moves(p),"Moves: 0");
    await click(p,c,"review-inspect-issue");assert.equal(await q(p,"review-inspect-issue").getAttribute("aria-pressed"),"false");assert.deepEqual(await evidence(p),[]);
    // Directly open the relevant editor for single/known constraint
    // failures, or focus the parameter choices for general geometric ones.
    await click(p,c,"review-edit-issue");
    let group=await q(p,"spell-palette").getAttribute("data-review-editor");
    if(!group){assert.equal(await q(p,"spell-extra").evaluate(e=>e.open),false);await click(p,c,"review-edit-"+l.group);group=await q(p,"spell-palette").getAttribute("data-review-editor");}
    assert.equal(group,l.group);assert.deepEqual(await raw(p),original);
    const input=spellField(p,l.field),isSelect=await input.evaluate(e=>e.tagName==="SELECT");
    if(!isSelect){
     await input.fill("");await settle(p);assert.equal(await category(p),"parameters");assert.ok(await q(p,"review-done").isDisabled());assert.ok(await q(p,"object-apply").isDisabled());
     assert.deepEqual(await evidence(p),[]);await layout(p,c);await input.scrollIntoViewIfNeeded();await settle(p);await shot(p,c,l,"incomplete-viewport",false);
    }
    if(isSelect)await input.selectOption(l.correct);else await input.fill(l.correct);
    await settle(p);assert.equal(await category(p),"valid");assert.ok(await q(p,"review-done").isEnabled());
    await click(p,c,"review-done");await stepIs(p,"review");
    const corrected={...original,[l.field]:l.correct};assert.deepEqual(await raw(p),corrected);assert.equal(await count(p),1);
    assert.equal(await category(p),"valid");assert.match(await q(p,"spell-review-feedback").innerText(),/Decide whether it helps your route/);
    assert.deepEqual(await evidence(p),[]);assert.equal(await moves(p),"Moves: 0");
    assert.equal(await q(p,"object-references").textContent(),source);await layout(p,c);await shot(p,c,l,"valid");
    await click(p,c,"review-undo-edit");assert.deepEqual(await raw(p),original);assert.equal(await count(p),0);assert.equal(await category(p),l.category);assert.equal(await moves(p),"Moves: 0");assert.deepEqual(await evidence(p),[]);
    report.push({layout:c.name,case:l.name,category:l.category,code:l.code,exactWitness:true,liveValidation:true,keyboardOrTouch:true,zeroMoves:true,undo:true,sourceUnchanged:true});
   }
   assert.deepEqual(errors,[]);
  }catch(e){if(current)await shot(p,c,current,"failure").catch(()=>{});throw e;}finally{await p.close();}
 }
 assert.equal(report.length,30);console.log("CONSTRUCTIVE FEEDBACK ACCEPTANCE: 30/30 six-layout journeys; exact validator evidence, targeted edit, live missing/valid states, independent undo, accessible keyboard/touch and zero preview moves.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
