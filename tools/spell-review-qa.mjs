// Six actual browser layouts, all four spell types and both validation states.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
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
   width:innerWidth,docWidth:document.documentElement.scrollWidth,bodyOverflow:body.scrollHeight-body.clientHeight,details:q("spell-extra").open,
   buttons:["object-clear","object-apply","review-both","review-source","review-image","review-full"].map(id=>({id,...rect(q(id))})),
   state:q("spell-preview-state").dataset.state,summary:q("spell-summary").textContent,
   feedback:q("spell-review-feedback").textContent,duplicateIds:["object-apply","object-clear","object-form"].some(id=>document.querySelectorAll("#"+id).length!==1)};
 });
 assert.equal(m.parent,"spell-review-dock");assert.ok(m.card.y>=m.field.bottom-1&&m.card.y>=m.dock.y-1,"no canvas overlap "+JSON.stringify(m));
 assert.ok(m.field.height>=190-1&&m.docWidth<=m.width+1,c.name+" readable measured playfield "+JSON.stringify(m));
 assert.ok(m.bodyOverflow<=2&&!m.details&&!m.duplicateIds,c.name+" one unscrolled review and collapsed details");
 if(m.guide){assert.equal(m.guidePlacement,"dock");assert.ok(m.guide.bottom<=m.field.y+1);}
 for(const b of m.buttons)assert.ok(b.width>=44&&b.height>=44&&b.y>=m.card.y-1&&b.bottom<=m.card.bottom+1,c.name+" reachable "+b.id+" "+JSON.stringify(m));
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
    assert.equal(await q(p,"spell-palette").evaluate(e=>e.parentElement.id),"room-playfield");
    assert.deepEqual(await draft(p),l.bad);
    // Start another clean draft with the recorded valid parameters, not an
    // injected preview. Every transform follows the actual UI steps.
    await act(p,c,"spell-palette-close");await act(p,c,"object-toggle");await q(p,"object-select").selectOption(l.id);
    await act(p,c,"palette-"+l.type);await enterSpellParameters(p,l.type,l.valid);
    const m=await check(p,c,l,true);assert.match(m.summary,l.summary);
    if(l.type==="translate"){assert.equal(await q(p,"spell-vector-x").innerText(),"12");assert.equal(await q(p,"spell-vector-y").innerText(),"0");}
    const before=await draft(p),feedback=await q(p,"spell-review-feedback").innerText();
    await act(p,c,"review-both");await settle(p);const both=await readCamera(p);await shot(p,c,l,"both");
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
    assert.equal(await q(p,"spell-palette").evaluate(e=>e.parentElement.id),"room-playfield");
    assert.ok(await q(p,"spell-drag").isVisible());
    if(l.type==="rotate")await act(p,c,"spell-direction-anticlockwise");
    else await act(p,c,"object-preview");
    await stepIs(p,"review");await check(p,c,l,true);
    await act(p,c,"object-apply");assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 1");assert.ok(await q(p,"spell-review-dock").isHidden());assert.equal(await q(p,"spell-palette").evaluate(e=>e.parentElement.id),"room-playfield");
    report.push({layout:c.name,spell:l.type,valid:true,invalid:true,sourceScale:source.scale,imageScale:image.scale,bothScale:both.scale,canvasHeight:m.field.height,shelfHeight:m.card.height,reviewOverlap:0,moves:1});
   }
   assert.deepEqual(errors,[]);
  }catch(e){await p.screenshot({path:out+"/"+c.name+"-failure.png",fullPage:true}).catch(()=>{});throw e;}
  finally{await p.close();}
 }
 assert.equal(report.length,24);
 console.log("SPELL REVIEW ACCEPTANCE: 24 spell/layout combinations, 24 valid and 24 invalid previews, equal-scale comparison, free revisions and one cast each.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
