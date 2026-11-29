// Six actual browser layouts, all four spell types and both validation states.
import {chromium} from "playwright";
import {leaderHitsBox} from "../src/rendering/label-layout.js";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {PR57_BASELINE} from "./compact-baseline.mjs";
import {PR58_BASELINE} from "./readability-baseline.mjs";
import {enterSpellParameters,spellField,stepIs,readCamera} from "./spell-qa-helpers.mjs";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/spell-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const cases=[{name:"desktop",width:1366,height:768},{name:"small-desktop",width:1024,height:600},{name:"landscape",width:844,height:390,touch:true},{name:"portrait",width:390,height:844,touch:true},{name:"compact",width:320,height:568,touch:true},{name:"text-zoom",width:390,height:844,touch:true,zoom:2}];
const lessons=[
 {n:1,id:"brook-beam",type:"translate",valid:{dx:"12",dy:"0"},bad:{dx:"12",dy:"1"},last:"vector",summary:/12 horizontal, 0 vertical/},
 {n:2,id:"stubborn-gate",type:"rotate",valid:{cx:"14",cy:"8",angle:"90",direction:"anticlockwise"},bad:{cx:"13",cy:"8",angle:"90",direction:"anticlockwise"},last:"direction",summary:/90° anticlockwise about \(14, 8\)/},
 {n:3,id:"cheesy-wedge",type:"enlarge",valid:{cx:"25",cy:"3",factor:"3"},bad:{cx:"25",cy:"3",factor:"4"},last:"factor",summary:/Scale factor 3 about \(25, 3\)/},
 {n:4,id:"missing-barrel",type:"reflect",valid:{line:"x = 15"},bad:{line:"x = 6"},last:"mirror",summary:/Mirror line: x = 15/}
];
const q=(p,id)=>p.locator("#"+id);
const act=async(p,c,id)=>{const b=q(p,id);if(c.touch)await b.tap();else await b.click();};
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const shot=(p,c,l,label)=>p.screenshot({path:out+"/"+c.name+"-"+l.type+"-"+label+".png",fullPage:true});
async function open(p,c,l){
 await p.goto(url);await q(p,"open-campaign").click();await p.locator('.chapter-card[data-chapter="1"]').click();
 await p.locator('.library-level[data-level="'+l.n+'"]').click();await q(p,"library-play").click();
 if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(100*n)+"%",c.zoom);
 await q(p,"room-canvas").waitFor();await act(p,c,"object-toggle");await q(p,"object-select").selectOption(l.id);
 assert.equal(await q(p,"spell-palette").evaluate(e=>e.parentElement.id),"room-playfield");
 assert.equal(await q(p,"spell-palette-options").locator(".spell-choice").count(),4);
 await act(p,c,"palette-"+l.type);
}
async function check(p,c,l,valid){
 await settle(p);
 const m=await p.evaluate(()=>{
  const q=id=>document.getElementById(id),rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
  const card=q("spell-palette"),field=q("room-playfield"),dock=q("spell-review-dock"),body=q("spell-card-content"),guide=q("tutorial-guide");
  return {card:rect(card),field:rect(field),dock:rect(dock),parent:card.parentElement.id,guide:guide.hidden?null:rect(guide),guidePlacement:guide.dataset.placement,
   width:innerWidth,height:innerHeight,pageHeight:document.documentElement.scrollHeight,scrollY,composition:q("room-view").dataset.composition,activity:q("room-view").dataset.activity,docWidth:document.documentElement.scrollWidth,bodyOverflow:body.scrollHeight-body.clientHeight,details:q("spell-extra").open,
   buttons:["object-clear","object-apply","review-both","review-source","review-image","review-full"].map(id=>({id,...rect(q(id))})),
   cameraWords:["review-both","review-source","review-image","review-full"].flatMap(id=>{
    const b=q(id),node=b.firstChild;
    return [...node.textContent.matchAll(/\S+/g)].map(word=>{
      const range=document.createRange();range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
      const rects=[...range.getClientRects()].filter(r=>r.width>0);
      return {word:word[0],lines:rects.length,contained:rects.every(r=>r.left>=b.getBoundingClientRect().left-1&&r.right<=b.getBoundingClientRect().right+1)};
    });
   }),
   mathInspection:q("room-stage").dataset.mathInspection,scene:JSON.parse(q("room-stage").dataset.sceneLabels||"null"),
   state:q("spell-preview-state").dataset.state,summary:q("spell-summary").textContent,
   feedback:q("spell-review-feedback").textContent,duplicateIds:["object-apply","object-clear","object-form"].some(id=>document.querySelectorAll("#"+id).length!==1)};
 });
 assert.equal(m.parent,"spell-review-dock");assert.equal(m.activity,"review");
 const side=m.card.x>=m.field.right-1,below=m.card.y>=m.field.bottom-1;
 assert.ok((side||below)&&m.card.y>=m.dock.y-1,"no canvas overlap "+JSON.stringify(m));
 assert.equal(side,m.composition==="short","short-wide review has its own lateral track");
 assert.ok(m.field.height>=190-1&&m.docWidth<=m.width+1,c.name+" readable measured playfield "+JSON.stringify(m));
 assert.ok(m.bodyOverflow<=2&&!m.details&&!m.duplicateIds,c.name+" one unscrolled review and collapsed details");
 if(m.guide){assert.equal(m.guidePlacement,"dock");assert.ok(m.guide.bottom<=m.field.y+1);}
 const apply=m.buttons.find(b=>b.id==="object-apply"),revise=m.buttons.find(b=>b.id==="object-clear");
 m.unionHeight=Math.max(m.field.bottom,apply.bottom,revise.bottom)-Math.min(m.field.y,apply.y,revise.y);
 m.simultaneous=m.field.y>=-1&&m.field.bottom<=m.height+1&&apply.y>=-1&&apply.bottom<=m.height+1&&revise.y>=-1&&revise.bottom<=m.height+1;
 // An oversized union is permitted to scroll naturally, never overlap.
 if(m.composition==="short")assert.ok(m.unionHeight<=m.height+1,c.name+" canvas and primary actions can share a viewport "+JSON.stringify(m));
 for(const b of m.buttons)assert.ok(b.width>=44&&b.height>=44&&b.y>=m.card.y-1&&b.bottom<=m.card.bottom+1,c.name+" reachable "+b.id+" "+JSON.stringify(m));
 assert.ok(m.cameraWords.every(w=>w.lines===1&&w.contained),c.name+" camera navigation words remain intact "+JSON.stringify(m.cameraWords));
 if(c.zoom)assert.ok(new Set(m.buttons.filter(b=>b.id.startsWith("review-")).map(b=>Math.round(b.y))).size>=2,c.name+" reflow enlarged camera labels");
 assert.equal(m.mathInspection,"true");assert.ok(m.scene,c.name+" actual rendered label evidence");
 const scene=m.scene,overlap=(a,b)=>a.left<b.right-.01&&a.right>b.left+.01&&a.top<b.bottom-.01&&a.bottom>b.top+.01;
 assert.equal(scene.placed.length+scene.omitted.length,scene.requested);
 assert.ok(scene.placed.some(p=>p.role==="source"||p.role==="image"),c.name+" visible reference labels");
 const guideRoles={translate:["vector","vector-x","vector-y"],rotate:["angle","centre"],enlarge:["factor","centre"],reflect:["mirror"]}[l.type];
 const hasImage=await q(p,"review-image").isEnabled();
 const actualGuides=[...scene.placed,...scene.omitted].filter(p=>guideRoles.includes(p.role));
 if(hasImage){
  // Mirror equations are queued only if the actual mirror is in view.
  if(l.type!=="reflect"||valid)assert.ok(actualGuides.length,c.name+" "+l.type+" actual draft guide "+JSON.stringify(scene));
 }else{
  assert.equal(valid,false);assert.equal(actualGuides.length,0,c.name+" rejected draft has no invented guide");
  assert.ok(![...scene.placed,...scene.omitted].some(p=>p.role==="image"),"no fabricated image");
 }
 for(const [i,p] of scene.placed.entries()){
  assert.ok(p.left>=scene.rect.left-.01&&p.right<=scene.rect.right+.01&&p.top>=scene.rect.top-.01&&p.bottom<=scene.rect.bottom+.01,c.name+" label inside canvas");
  assert.ok(scene.reserved.every(r=>!overlap(p,r)),c.name+" ruler clearance");
  assert.ok(scene.placed.slice(0,i).every(r=>!overlap(p,r)),c.name+" no label overlap");
  if(p.role!=="world")assert.ok(!p.leaderBlocked,c.name+" "+l.type+" visible leader "+p.text+" "+JSON.stringify(scene));
  if(p.leaderPath.length)assert.deepEqual(p.leaderPath[0],{x:p.x,y:p.y});
  for(const other of scene.placed.filter(q=>q!==p)){
   assert.ok(p.leaderPath.every((v,i)=>!i||!leaderHitsBox(p.leaderPath[i-1],v,other,1)),c.name+" leader "+p.text+" hidden by "+other.text);
  }
  assert.ok(scene.anchors.every(a=>!overlap(p,{left:a.x-a.radius,right:a.x+a.radius,top:a.y-a.radius,bottom:a.y+a.radius})),c.name+" no exact marker covered");
 }
 assert.equal(m.state,valid?"clear":"invalid");assert.ok(m.feedback.length>0);
 assert.equal(await q(p,"object-apply").isEnabled(),valid);
 assert.ok(await q(p,"spell-minimize").isHidden());assert.ok(await q(p,"spell-drag").isHidden());
 assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");
 return m;
}
async function draft(p){return q(p,"object-fields").evaluate(e=>Object.fromEntries([...e.querySelectorAll("input,select")].map(x=>[x.name,x.value])));}
try{
 for(const c of cases){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),reducedMotion:"reduce"}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  try{
   for(const l of lessons){
    await open(p,c,l);await enterSpellParameters(p,l.type,l.bad);
    const invalid=await check(p,c,l,false);assert.match(invalid.feedback,/No move used/);
    await shot(p,c,l,"invalid");
    await act(p,c,"object-clear");await stepIs(p,l.last);
    assert.equal(await q(p,"spell-palette").evaluate(e=>e.parentElement.id),c.name==="desktop"?"room-playfield":"spell-entry-dock");
    assert.deepEqual(await draft(p),l.bad);
    // Start another clean draft with the recorded valid parameters, not an
    // injected preview. Every transform follows the actual UI steps.
    await act(p,c,"spell-palette-close");await act(p,c,"object-toggle");await q(p,"object-select").selectOption(l.id);
    await act(p,c,"palette-"+l.type);await enterSpellParameters(p,l.type,l.valid);
    const m=await check(p,c,l,true);assert.match(m.summary,l.summary);
    if(l.type==="translate"){assert.equal(await q(p,"spell-vector-x").innerText(),"12");assert.equal(await q(p,"spell-vector-y").innerText(),"0");}
    const before=await draft(p),feedback=await q(p,"spell-review-feedback").innerText();
    await act(p,c,"review-both");await settle(p);const both=await readCamera(p);await shot(p,c,l,"both");
    const baseline=PR57_BASELINE[c.name];
    const pr58=PR58_BASELINE[c.name];
    if(l.type==="translate"&&c.name!=="desktop")assert.ok(m.pageHeight<baseline.page,c.name+" translation page height "+m.pageHeight+" must improve on PR57 "+baseline.page);
    if(l.type==="translate")assert.ok(m.pageHeight<=pr58.page+4,c.name+" PR58 compact layout preserved "+m.pageHeight+" vs "+pr58.page);
    if(l.type==="translate"&&m.composition!=="roomy"&&await q(p,"tutorial-expand").isVisible()){
      const exp=q(p,"tutorial-expand"),story=q(p,"tutorial-guide-text"),action=q(p,"tutorial-guide-action");
      assert.equal(await exp.getAttribute("aria-expanded"),"false");assert.ok(await action.isVisible());assert.ok(await story.isHidden());
      await act(p,c,"tutorial-expand");assert.equal(await exp.getAttribute("aria-expanded"),"true");assert.ok(await story.isVisible());
      await shot(p,c,l,"explanation");await act(p,c,"tutorial-expand");assert.ok(await story.isHidden());
      assert.deepEqual(await draft(p),before);assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");
    }
    await act(p,c,"review-source");await settle(p);const source=await readCamera(p);
    assert.equal(await q(p,"review-source").getAttribute("aria-pressed"),"true");
    await act(p,c,"review-image");await settle(p);const image=await readCamera(p);
    assert.equal(await q(p,"review-image").getAttribute("aria-pressed"),"true");
    assert.ok(Math.abs(source.scale-image.scale)<1e-6,c.name+" equal-scale comparison");
    assert.ok(source.scale>=both.scale-1e-6,"close-up scale is at least Both scale");
    if(l.type==="enlarge"){await shot(p,c,l,"image");await act(p,c,"review-source");await shot(p,c,l,"source");}
    await act(p,c,"review-full");await settle(p);assert.equal((await readCamera(p)).zoom,1);
    await act(p,c,"review-both");await settle(p);
    const details=q(p,"spell-extra"),summary=details.locator("summary");
    await summary.click();assert.equal(await details.evaluate(e=>e.open),true);assert.ok(await q(p,"object-result").isVisible());assert.match(await q(p,"object-result").innerText(),/Image:/);
    if(l.type==="translate")await shot(p,c,l,"details");
    await summary.click();assert.equal(await details.evaluate(e=>e.open),false);
    assert.deepEqual(await draft(p),before);assert.equal(await q(p,"spell-review-feedback").innerText(),feedback);
    await act(p,c,"object-clear");await stepIs(p,l.last);assert.deepEqual(await draft(p),before);
    assert.equal(await q(p,"spell-palette").evaluate(e=>e.parentElement.id),c.name==="desktop"?"room-playfield":"spell-entry-dock");
    assert.equal(await q(p,"spell-drag").isVisible(),c.name==="desktop");
    if(l.type==="rotate")await act(p,c,"spell-direction-anticlockwise");
    else await act(p,c,"object-preview");
    await stepIs(p,"review");const returned=await check(p,c,l,true);
    if(returned.composition==="short")assert.ok(returned.simultaneous,c.name+" review re-entry automatically reveals canvas and primary actions");
    await act(p,c,"object-apply");assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 1");assert.ok(await q(p,"spell-review-dock").isHidden());
    await p.waitForFunction(()=>document.getElementById("room-stage").dataset.mathInspection==="false");assert.equal(await q(p,"spell-palette").evaluate(e=>e.parentElement.id),"room-playfield");
    report.push({layout:c.name,spell:l.type,valid:true,invalid:true,sourceScale:source.scale,imageScale:image.scale,bothScale:both.scale,canvasHeight:m.field.height,canvasWidth:m.field.width,shelfHeight:m.card.height,pageHeight:m.pageHeight,invalidPageHeight:invalid.pageHeight,composition:m.composition,unionHeight:m.unionHeight,simultaneous:returned.simultaneous,pr57TranslationPage:l.type==="translate"?baseline.page:null,pr58TranslationPage:l.type==="translate"?pr58.page:null,reviewOverlap:0,validLabels:{placed:m.scene.placed.length,omitted:m.scene.omitted,anchors:m.scene.anchors.length},invalidLabels:{placed:invalid.scene.placed.length,omitted:invalid.scene.omitted,anchors:invalid.scene.anchors.length},labelOverlap:0,leaderOverlap:0,blockedMathLeaders:0,moves:1});
   }
   assert.deepEqual(errors,[]);
  }catch(e){await p.screenshot({path:out+"/"+c.name+"-failure.png",fullPage:true}).catch(()=>{});throw e;}
  finally{await p.close();}
 }
 assert.equal(report.length,24);
 console.log("SPELL REVIEW ACCEPTANCE: 24 spell/layout combinations, 24 valid and 24 invalid previews, equal-scale comparison, shared label collision checks, free revisions and one cast each.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
