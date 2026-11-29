// Production browser acceptance: real menu actions, persisted loadout, actual
// animated rendering, six layouts and an earned (not seeded) first reward.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {LEVELS} from "../src/levels/campaign.js";
import {BEST_RESULTS_KEY} from "../src/core/best-results.js";
import {WARDROBE_KEY} from "../src/core/wardrobe.js";
import {DEFAULT_LOADOUT,REWARDS,CATEGORIES,COSMETICS,cosmeticCollection} from "../src/core/cosmetic-catalog.js";
import {enterSpellParameters} from "./spell-qa-helpers.mjs";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/wardrobe-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/";
const cases=[{name:"desktop",width:1366,height:768,stars:108},{name:"small-desktop",width:1024,height:600,stars:36},{name:"landscape",width:844,height:390,touch:true,stars:108},{name:"portrait",width:390,height:844,touch:true,stars:108},{name:"compact",width:320,height:568,touch:true,stars:6},{name:"text-zoom",width:390,height:844,touch:true,zoom:2,stars:108,reduced:true}];
const q=(p,id)=>p.locator("#"+id),rootView=p=>q(p,"wardrobe-view"),report=[];
const click=async(p,c,id)=>{const l=q(p,id);if(c.touch)await l.tap();else await l.click();};
const item=(p,id)=>p.locator('[data-item="'+id+'"]'),tab=(p,id)=>q(p,"wardrobe-tabs").locator('[data-category="'+id+'"]');
const shot=(p,c,name)=>p.screenshot({path:out+"/"+c.name+"-"+name+".png",fullPage:true});
const loadout=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)??"null")?.equipped??null,WARDROBE_KEY);
function seed(n){const levels={};for(const l of LEVELS){if(n<=0)break;const stars=Math.min(n,3);levels[l.id]={moves:l.room.tutorial.efficientMoves,stars};n-=stars;}return {version:1,levels};}
async function open(p,c){await click(p,c,"open-wardrobe");await rootView(p).waitFor({state:"visible"});await p.waitForFunction(()=>document.getElementById("wardrobe-view").dataset.previewReady==="true");}
async function layout(p,c){
 const m=await rootView(p).evaluate(e=>({width:innerWidth,doc:document.documentElement.scrollWidth,view:e.scrollWidth,available:e.clientWidth,captionOutside:e.querySelector(".wardrobe-stage-caption").getBoundingClientRect().top>=e.querySelector("#wardrobe-stage").getBoundingClientRect().bottom-1,buttons:[...e.querySelectorAll("button")].filter(b=>b.getClientRects().length).map(b=>{const r=b.getBoundingClientRect();return {w:r.width,h:r.height,id:b.id||b.dataset.item||b.dataset.category};})}));
 assert.ok(m.doc<=m.width+1&&m.view<=m.available+1,c.name+" wardrobe horizontal layout "+JSON.stringify(m));
 assert.ok(m.buttons.every(b=>b.w>=44&&b.h>=44),c.name+" usable buttons "+JSON.stringify(m));
 assert.ok(m.captionOutside,c.name+" preview caption stays outside the artwork");
}
try{
 for(const c of cases){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),reducedMotion:c.reduced?"reduce":"no-preference"}),errors=[],failed=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error("WARDROBE BROWSER ERROR",c.name,e.stack??e.message);});p.on("response",r=>{if(r.status()>=400)failed.push(r.url());});
  try{
   // Seed existing official bests only once, so reload tests cannot pass by
   // accidentally overwriting the selected cosmetic loadout.
   await p.goto(url);await p.evaluate(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key:BEST_RESULTS_KEY,data:seed(c.stars)});await p.reload();
   if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=n*100+"%",c.zoom);
   assert.equal(await q(p,"title-view").locator(".home-card").count(),4);
   assert.equal(await q(p,"home-stars-text").innerText(),c.stars+" / 108 stars");
   await open(p,c);await layout(p,c);
   if(c.width<=650){
    assert.equal(await rootView(p).getAttribute("data-pane"),"browse");assert.ok(await q(p,"wardrobe-display").isHidden());
    await shot(p,c,"browse");const frame=await rootView(p).getAttribute("data-preview-frame");await p.waitForTimeout(120);assert.equal(await rootView(p).getAttribute("data-preview-frame"),frame,"hidden preview does not animate");
    await click(p,c,"wardrobe-try-on");assert.ok(await q(p,"wardrobe-collection").isHidden());assert.ok(await q(p,"wardrobe-display").isVisible());
   }
   assert.equal(await q(p,"wardrobe-count").innerText(),REWARDS.filter(r=>r.stars<=c.stars).length+" / "+REWARDS.length+" rewards");
   if(!c.reduced){
    const t=Number(await rootView(p).getAttribute("data-preview-frame")),pixels=await q(p,"wardrobe-canvas").evaluate(e=>e.toDataURL());
    await p.waitForFunction(({t,pixels})=>Number(document.getElementById("wardrobe-view").dataset.previewFrame)>t+90&&document.getElementById("wardrobe-canvas").toDataURL()!==pixels,{t,pixels});
    await click(p,c,"wardrobe-pause");const paused=await rootView(p).getAttribute("data-preview-frame"),still=await q(p,"wardrobe-canvas").evaluate(e=>e.toDataURL());await p.waitForTimeout(120);assert.equal(await rootView(p).getAttribute("data-preview-frame"),paused);assert.equal(await q(p,"wardrobe-canvas").evaluate(e=>e.toDataURL()),still);
    await click(p,c,"wardrobe-pause");
   }else assert.equal(await q(p,"wardrobe-pause").isDisabled(),true);
   await shot(p,c,"initial");
   if(c.width<=650)await click(p,c,"wardrobe-browse");
   const expected={...DEFAULT_LOADOUT};
   for(const cat of CATEGORIES){
    await tab(p,cat.id).click();
    const rewards=REWARDS.filter(r=>r.category===cat.id);
    const counts=cosmeticCollection(cat.id,c.stars,expected);
    assert.match(await tab(p,cat.id).getAttribute("aria-label"),new RegExp(counts.unlocked+" of "+counts.total+" unlocked"));
    const filter=id=>q(p,"wardrobe-filters").locator('[data-filter="'+id+'"]');
    await filter("unlocked").click();assert.equal(await q(p,"wardrobe-items").locator(".wardrobe-item").count(),counts.unlocked);
    assert.equal(await q(p,"wardrobe-items").locator('[data-unlocked="false"]').count(),0);
    await filter("equipped").click();assert.equal(await q(p,"wardrobe-items").locator(".wardrobe-item").count(),1);assert.equal(await item(p,expected[cat.id]).getAttribute("data-equipped"),"true");
    await filter("all").click();assert.equal(await q(p,"wardrobe-items").locator(".wardrobe-item").count(),counts.total);
    for(const reward of rewards){
     await (c.touch?item(p,reward.id).tap():item(p,reward.id).click());
     if(c.width<=650){assert.equal(await p.evaluate(()=>document.activeElement.id),"wardrobe-preview-heading");assert.equal(await rootView(p).getAttribute("data-pane"),"try-on");assert.ok(await q(p,"wardrobe-collection").isHidden());}
     assert.equal(JSON.parse(await rootView(p).getAttribute("data-preview-loadout"))[cat.id],reward.id);
     assert.equal(await item(p,reward.id).getAttribute("data-unlocked"),String(reward.stars<=c.stars));
     assert.equal(await q(p,"wardrobe-equip").isEnabled(),reward.stars<=c.stars);
     if(reward.stars<=c.stars){await click(p,c,"wardrobe-equip");expected[cat.id]=reward.id;assert.deepEqual(await loadout(p),expected);}
     else{assert.equal(await q(p,"wardrobe-preview-status").innerText(),"Locked item preview");assert.deepEqual(await loadout(p),Object.values(expected).every((v,i)=>v===Object.values(DEFAULT_LOADOUT)[i])?null:expected);}
     if(cat.id==="effect"){
      await click(p,c,"wardrobe-cast");
      const spellPixels=[];
      for(const type of ["translate","rotate","reflect","enlarge"]){
       const spell=q(p,"wardrobe-cast-types").locator('[data-spell="'+type+'"]');await spell.click();
       assert.equal(await rootView(p).getAttribute("data-preview-spell"),type);assert.equal(await spell.getAttribute("aria-pressed"),"true");
       if(!c.reduced)await p.waitForFunction(()=>Number(document.getElementById("wardrobe-view").dataset.previewFrame)>=450);
       spellPixels.push(await q(p,"wardrobe-canvas").evaluate(e=>e.toDataURL()));
       if(c.name==="desktop"||c.reduced)await shot(p,c,reward.id+"-"+type);
      }
      assert.equal(new Set(spellPixels).size,4,"all four rendered spell previews differ");
     }
     await layout(p,c);await shot(p,c,reward.id);
     await click(p,c,"wardrobe-return");assert.equal(await p.evaluate(()=>document.activeElement.dataset.item),reward.id);
     if(c.width<=650){assert.equal(await rootView(p).getAttribute("data-pane"),"browse");assert.ok(await q(p,"wardrobe-display").isHidden());assert.ok(await item(p,reward.id).isVisible());}
    }
    if(c.width<=650)await click(p,c,"wardrobe-try-on");
    await click(p,c,"wardrobe-show-equipped");
    if(c.width<=650)await click(p,c,"wardrobe-browse");
   }
   assert.deepEqual(await loadout(p),expected);
   await click(p,c,"close-wardrobe");assert.ok(await rootView(p).isHidden());
   await p.reload();if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=n*100+"%",c.zoom);
   await open(p,c);assert.deepEqual(JSON.parse(await rootView(p).getAttribute("data-preview-loadout")),expected);
   await click(p,c,"close-wardrobe");await click(p,c,"open-room");await q(p,"room-canvas").waitFor({state:"visible"});
   await p.waitForFunction(expected=>JSON.stringify(JSON.parse(document.getElementById("room-stage").dataset.cosmetics))===JSON.stringify(expected),expected);
   assert.ok(await q(p,"tutorial-moves").isHidden()||/Moves: 0/.test(await q(p,"tutorial-moves").innerText()));
   await shot(p,c,"equipped-gameplay");
   assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
   report.push({layout:c.name,stars:c.stars,unlocked:REWARDS.filter(r=>r.stars<=c.stars).length,loadout:expected,persisted:true,allPreviews:true,reduced:Boolean(c.reduced),separatePanes:c.width<=650});
  }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}finally{await p.close();}
 }
 // Capture every cosmetic in the actual gameplay renderer, with the same
 // outfits in ordinary and reduced-motion settings. Seed only official
 // bests; all equip actions still use the public wardrobe.
 const gallery=[];
 for(const reduced of [false,true]){
  const c={name:reduced?"gameplay-static":"gameplay-motion",width:1366,height:768},p=await browser.newPage({viewport:{width:c.width,height:c.height},reducedMotion:reduced?"reduce":"no-preference"}),errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error("COSTUME GALLERY ERROR",e.stack??e.message);});
  try{
   await p.goto(url);await p.evaluate(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key:BEST_RESULTS_KEY,data:seed(108)});await p.reload();
   const groups=CATEGORIES.map(cat=>COSMETICS.filter(item=>item.category===cat.id));
   const count=Math.max(...groups.map(g=>g.length));
   const seen=new Set();
   for(let n=0;n<count;n++){
    await open(p,c);const expected={};
    for(const [i,cat] of CATEGORIES.entries()){
     const choice=groups[i][n%groups[i].length];expected[cat.id]=choice.id;seen.add(choice.id);
     await tab(p,cat.id).click();await item(p,choice.id).click();
     if(await q(p,"wardrobe-equip").isEnabled())await click(p,c,"wardrobe-equip");
    }
    await click(p,c,"close-wardrobe");await click(p,c,"open-room");await q(p,"room-canvas").waitFor({state:"visible"});
    await p.waitForFunction(expected=>JSON.stringify(JSON.parse(document.getElementById("room-stage").dataset.cosmetics))===JSON.stringify(expected),expected);
    await p.waitForFunction(()=>["static","idle"].includes(document.getElementById("room-stage").dataset.characterMode??document.getElementById("room-stage").dataset.characterArt)||document.getElementById("room-canvas").width>0);
    // The wardrobe preloads every layer, so the actual game has the
    // registered assets cached. Let the canvas paint after entering.
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await shot(p,c,"outfit-"+(n+1));
    await click(p,c,"close-room");await q(p,"title-view").waitFor({state:"visible"});
    gallery.push({motion:reduced?"reduced":"normal",outfit:n+1,loadout:expected});
   }
   assert.equal(seen.size,COSMETICS.length);assert.deepEqual(errors,[]);
  }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}finally{await p.close();}
 }
 await writeFile(out+"/gameplay-gallery.json",JSON.stringify(gallery,null,2));
 // Fresh player: locked try-on does not unlock or change the stored outfit.
 const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:"reduce"}),c={name:"earned-unlock"},errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error("WARDROBE UNLOCK ERROR",e.stack??e.message);});
 try{
  await p.goto(url);await open(p,c);await tab(p,"scarf").click();await item(p,"crimson-scarf").click();
  assert.ok(await q(p,"wardrobe-equip").isDisabled());assert.equal(await loadout(p),null);
  await click(p,c,"close-wardrobe");await click(p,c,"open-continue");await q(p,"room-canvas").waitFor();
  await click(p,c,"object-toggle");await q(p,"object-select").selectOption("brook-beam");await click(p,c,"palette-translate");
  await enterSpellParameters(p,"translate",{dx:"12",dy:"0"});assert.ok(await q(p,"object-apply").isEnabled());await click(p,c,"object-apply");
  await q(p,"room-canvas").focus();await p.keyboard.down("ArrowRight");
  try{
   await p.waitForFunction(()=>document.getElementById("tutorial-guide").dataset.lessonPhase==="bridge-jump",null,{timeout:10000});
   await p.keyboard.down("Space");
   try{await p.waitForFunction(()=>document.getElementById("room-stage").dataset.playerGrounded==="false",null,{timeout:5000});}
   finally{await p.keyboard.up("Space");}
   await q(p,"results-view").waitFor({state:"visible",timeout:15000});
  }finally{await p.keyboard.up("ArrowRight");await p.keyboard.up("Space");}
  assert.equal(await q(p,"results-stars").getAttribute("aria-label"),"3 out of 3 stars");await shot(p,c,"results");
  await click(p,c,"results-title");await q(p,"campaign-view").waitFor({state:"visible"});await click(p,c,"close-campaign");await open(p,c);await tab(p,"scarf").click();await item(p,"crimson-scarf").click();
  assert.equal(await q(p,"wardrobe-stars").innerText(),"★ 3 / 108 stars");assert.ok(await q(p,"wardrobe-equip").isEnabled());
  await click(p,c,"wardrobe-equip");assert.equal((await loadout(p)).scarf,"crimson-scarf");await shot(p,c,"unlocked");
  assert.deepEqual(errors,[]);
  report.push({layout:"earned-unlock",realPortalCompletion:true,stars:3,scarf:"crimson-scarf"});
 }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}finally{await p.close();}
 assert.equal(report.length,7);console.log("WARDROBE ACCEPTANCE: six layouts, all "+REWARDS.length+" rewards previewed per layout, category filters, mobile return, four spell colours, persisted cosmetics, "+gallery.length+" actual gameplay outfits covering all "+COSMETICS.length+" items, and one real earned unlock.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
