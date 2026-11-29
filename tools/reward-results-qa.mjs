// Real completed puzzles at each viewport, with only existing personal bests
// seeded for later milestones. No synthetic result or injected player state.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {LEVELS} from "../src/levels/campaign.js";
import {BEST_RESULTS_KEY} from "../src/core/best-results.js";
import {WARDROBE_KEY} from "../src/core/wardrobe.js";
import {PRESENTATION_KEY} from "../src/core/presentation.js";
import {DEFAULT_LOADOUT,REWARDS} from "../src/core/cosmetic-catalog.js";
import {enterSpellParameters} from "./spell-qa-helpers.mjs";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/reward-results-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/",report=[];
const cases=[
 {name:"desktop",width:1366,height:768,before:0,prior:0,item:"crimson-scarf",choice:"equip",reduced:false},
 {name:"small-desktop",width:1024,height:600,before:3,prior:0,item:"crystal-staff",choice:"keep",reduced:true},
 {name:"landscape",width:844,height:390,touch:true,before:2,prior:1,item:"crimson-scarf",choice:"equip",reduced:true},
 {name:"portrait",width:390,height:844,touch:true,before:5,prior:0,item:"crystal-staff",choice:"keep",reduced:true},
 {name:"compact",width:320,height:568,touch:true,before:11,prior:2,item:"gatehouse-robes",choice:"equip",reduced:true},
 {name:"text-zoom",width:390,height:844,touch:true,zoom:2,before:107,prior:2,item:"master-shapeweaver",choice:"equip",localReduced:true,reduced:false},
 {name:"expanded-reward",width:390,height:844,touch:true,before:6,prior:0,item:"woodland-scarf",choice:"equip",reduced:true}
];
const q=(p,id)=>p.locator("#"+id),click=async(p,c,id)=>{const l=q(p,id);if(c.touch)await l.tap();else await l.click();};
const section=p=>q(p,"results-rewards"),card=p=>q(p,"results-new-rewards").locator(".reward-reveal");
const saved=p=>p.evaluate(({best,wardrobe})=>({best:localStorage.getItem(best),wardrobe:localStorage.getItem(wardrobe)}),{best:BEST_RESULTS_KEY,wardrobe:WARDROBE_KEY});
const outfit=s=>JSON.parse(s.wardrobe??"null")?.equipped??DEFAULT_LOADOUT;
const shot=(p,c,label)=>p.screenshot({path:out+"/"+c.name+"-"+label+".png",fullPage:true,animations:"disabled"});
const phase=(p,s)=>p.waitForFunction(s=>document.getElementById("tutorial-guide").dataset.lessonPhase===s,s,{timeout:10000});
function seed(c){
 const levels={};
 if(c.prior)levels[LEVELS[0].id]={stars:c.prior,moves:c.prior===1?5:2};
 let n=c.before-c.prior;
 for(const l of LEVELS.slice(1)){if(n<=0)break;const stars=Math.min(n,3);levels[l.id]={stars,moves:l.room.tutorial.efficientMoves+(3-stars)*3};n-=stars;}
 assert.equal(n,0);return {version:1,levels};
}
async function enterLevel(p,c){
 await click(p,c,"open-campaign");await p.locator('.chapter-card[data-chapter="1"]').click();
 await p.locator('.library-level[data-level="1"]').click();await click(p,c,"library-play");await q(p,"room-canvas").waitFor();
}
async function cast(p,c){
 await click(p,c,"object-toggle");await q(p,"object-select").selectOption("brook-beam");await click(p,c,"palette-translate");
 await enterSpellParameters(p,"translate",{dx:"12",dy:"0"});
 assert.ok(await q(p,"object-apply").isEnabled());await click(p,c,"object-apply");
 // In full motion, movement is deliberately disabled during casting. Wait
 // for the actual rendered animation to settle before pressing movement.
 await p.waitForFunction(()=>document.getElementById("room-stage").dataset.castingSpell==="");
 assert.ok(await q(p,"undo-cast").isEnabled());
}
async function finish(p,c,{extra=false}={}){
 await cast(p,c);
 if(extra){await q(p,"undo-cast").waitFor({state:"visible"});await click(p,c,"undo-cast");await cast(p,c);}
 await q(p,"room-canvas").focus();await p.keyboard.down("ArrowRight");
 try{
  await phase(p,"bridge-jump");await p.keyboard.down("Space");
  try{await p.waitForFunction(()=>document.getElementById("room-stage").dataset.playerGrounded==="false",null,{timeout:5000});}
  finally{await p.keyboard.up("Space");}
  await phase(p,"cross");await q(p,"results-view").waitFor({state:"visible",timeout:15000});
 }finally{await p.keyboard.up("ArrowRight");await p.keyboard.up("Space");}
 assert.equal(await q(p,"results-stars").getAttribute("aria-label"),(extra?2:3)+" out of 3 stars");
 const disclosure=q(p,"results-solution-details"),summary=disclosure.locator("summary"),compact=await q(p,"results-view").getAttribute("data-composition")!=="roomy";
 assert.equal(await disclosure.evaluate(e=>e.open),!compact);
 if(compact){assert.ok(await q(p,"results-history").isHidden());await summary.click();assert.ok(await q(p,"results-history").isVisible());}
 assert.match(await q(p,"results-history").innerText(),/Timber beam.*Translation/is);
 assert.equal(await q(p,"results-history").locator("li").count(),extra?2:1);
 if(compact){await layout(p,c);await shot(p,c,"expanded-history");await summary.click();assert.ok(await q(p,"results-history").isHidden());}
}
async function layout(p,c){
 // Keep the full-motion animation check, then measure the settled CSS
 // hit targets rather than a transient transformed bounding rectangle.
 await p.evaluate(async()=>{const root=document.getElementById("results-view");await Promise.all(root.getAnimations({subtree:true}).filter(a=>a.animationName==="reward-arrive").map(a=>a.finished.catch(()=>{})));});
 const m=await p.evaluate(()=>{
  const root=document.getElementById("results-view"),reward=document.getElementById("results-rewards"),history=document.getElementById("results-history"),nav=root.querySelector(".results-actions"),solution=root.querySelector(".results-solution"),rr=e=>e.getBoundingClientRect();
  return {width:innerWidth,docWidth:document.documentElement.scrollWidth,rootWidth:root.clientWidth,rootScroll:root.scrollWidth,historyWidth:history.clientWidth,historyScroll:history.scrollWidth,
   historyVisible:history.getClientRects().length>0,historyBottom:rr(history).bottom,rewardTop:rr(reward).top,rewardBottom:rr(reward).bottom,navTop:rr(nav).top,navBottom:rr(nav).bottom,solutionTop:rr(solution).top,solutionBottom:rr(solution).bottom,compact:root.dataset.composition!=="roomy",pageHeight:document.documentElement.scrollHeight,
   buttons:[...root.querySelectorAll("button")].filter(e=>e.getClientRects().length).map(e=>({name:e.textContent,w:rr(e).width,h:rr(e).height}))};
 });
 assert.ok(m.docWidth<=m.width+1&&m.rootScroll<=m.rootWidth+1&&m.historyScroll<=m.historyWidth+1,c.name+" no horizontal clipping "+JSON.stringify(m));
 // A closed native details hides its list (zero rect), so compare the visible\n // solution section instead. Relative rects are valid even after scrolling.\n assert.ok(m.rewardTop>=m.solutionBottom-1&&(!m.historyVisible||m.rewardTop>=m.historyBottom-1)&&(m.compact?m.navBottom<=m.solutionTop+1:m.navTop>=m.rewardBottom-1),c.name+" reward does not obscure history or actions "+JSON.stringify(m));
 for(const b of m.buttons)assert.ok(b.w>=44&&b.h>=44,c.name+" usable "+JSON.stringify(b));
 return m;
}
try{
 for(const c of cases){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),reducedMotion:c.reduced?"reduce":"no-preference"}),errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error("REWARD RESULTS ERROR",c.name,e.stack??e.message);});
  try{
   await p.goto(url);
   if(c.before||c.localReduced){
    await p.evaluate(({key,data,wardrobeKey,preferencesKey,localReduced,stars})=>{
     localStorage.setItem(key,JSON.stringify(data));
     if(stars>=3)localStorage.setItem(wardrobeKey,JSON.stringify({version:1,equipped:{robe:"apprentice-robe",scarf:"crimson-scarf",staff:"apprentice-staff",effect:"classic-magic"}}));
     if(localReduced)localStorage.setItem(preferencesKey,JSON.stringify({version:1,reduced:true,sound:false}));
    },{key:BEST_RESULTS_KEY,data:seed(c),wardrobeKey:WARDROBE_KEY,preferencesKey:PRESENTATION_KEY,localReduced:Boolean(c.localReduced),stars:c.before});
    await p.reload();
   }
   if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=n*100+"%",c.zoom);
   assert.equal(await q(p,"home-stars-text").innerText(),c.before+" / 108 stars");
   const initial=await saved(p);
   await enterLevel(p,c);await finish(p,c);
   const gain=3-c.prior,after=c.before+gain,item=REWARDS.find(x=>x.id===c.item),next=REWARDS.find(x=>x.stars>after);
   assert.equal(await section(p).getAttribute("data-earned"),String(gain));assert.equal(await section(p).getAttribute("data-new-rewards"),"1");
   assert.equal(await q(p,"results-reward-count").innerText(),REWARDS.filter(r=>r.stars<=after).length+" / "+REWARDS.length+" rewards unlocked");
   assert.equal(await card(p).getAttribute("data-reward"),item.id);assert.equal(await card(p).getAttribute("data-choice"),"pending");
   assert.match(await q(p,"results-star-gain").innerText(),new RegExp("\\+"+gain+" new star"));
   assert.equal(await q(p,"results-reward-next").innerText(),next?"Next unlock: "+next.name:"Collection complete!");
   assert.equal(await q(p,"results-reward-total").innerText(),after+" / "+(next?.stars??108)+" ★");
   assert.deepEqual(await q(p,"results-reward-progress").evaluate(e=>({value:e.value,max:e.max})),{value:after,max:next?.stars??108});
   await p.waitForFunction(()=>[...document.querySelectorAll(".reward-picture img")].every(i=>i.complete&&i.naturalWidth>0));
   const anim=await card(p).evaluate(e=>getComputedStyle(e).animationName);
   assert.equal(anim,c.reduced||c.localReduced?"none":"reward-arrive");
   const measured=await layout(p,c);await shot(p,c,"new-unlock");
   const record=await saved(p),history=await q(p,"results-history").innerText();
   assert.equal(JSON.parse(record.best).levels[LEVELS[0].id].stars,3);
   assert.equal(record.wardrobe,initial.wardrobe,"completion does not equip automatically");
   const button=card(p).locator('[data-reward-action="'+c.choice+'"]');if(c.touch)await button.tap();else await button.click();
   const changed=await saved(p),expected={...outfit(initial)};
   if(c.choice==="equip")expected[item.category]=item.id;
   assert.deepEqual(outfit(changed),expected);assert.equal(changed.best,record.best);
   if(c.choice==="keep")assert.equal(changed.wardrobe,initial.wardrobe);
   assert.equal(await card(p).getAttribute("data-choice"),c.choice==="equip"?"equipped":"kept");
   assert.equal(await q(p,"results-history").innerText(),history);assert.equal(await q(p,"results-view").isVisible(),true);
   await shot(p,c,"choice");assert.equal(await q(p,"results-next").isHidden(),after===108);
   if(c.name==="desktop"){
    // Real replays: same efficient score and a two-star solution containing
    // an undo. Both must preserve the original best and suppress reveals.
    for(const extra of [false,true]){
     await click(p,c,"results-replay");await finish(p,c,{extra});
     assert.equal(await section(p).getAttribute("data-earned"),"0");assert.equal(await card(p).count(),0);
     assert.match(await q(p,"results-star-gain").innerText(),/No additional campaign stars/);
     assert.equal((await saved(p)).best,record.best);assert.deepEqual(outfit(await saved(p)),expected);
     await shot(p,c,extra?"lower-score":"repeat");
    }
   }
   await click(p,c,"results-title");await click(p,c,"close-campaign");await p.reload();
   if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=n*100+"%",c.zoom);
   assert.equal(await q(p,"home-stars-text").innerText(),after+" / 108 stars");
   assert.deepEqual(outfit(await saved(p)),expected);
   await click(p,c,"open-wardrobe");await p.waitForFunction(()=>document.getElementById("wardrobe-view").dataset.previewReady==="true");
   assert.equal(await q(p,"wardrobe-count").innerText(),REWARDS.filter(x=>x.stars<=after).length+" / "+REWARDS.length+" rewards");
   await p.locator('#wardrobe-tabs [data-category="'+item.category+'"]').click();
   const tile=p.locator('[data-item="'+item.id+'"]');assert.equal(await tile.getAttribute("data-unlocked"),"true");assert.equal(await tile.getAttribute("data-equipped"),String(c.choice==="equip"));
   await click(p,c,"close-wardrobe");await click(p,c,"open-room");
   await p.waitForFunction(expected=>JSON.stringify(JSON.parse(document.getElementById("room-stage").dataset.cosmetics))===JSON.stringify(expected),expected);
   assert.deepEqual(errors,[]);
   report.push({layout:c.name,before:c.before,after,gain,item:item.id,choice:c.choice,realCompletion:true,persisted:true,historyPreserved:true,compact:measured.compact,pageHeight:measured.pageHeight,reducedMotion:anim==="none",repeatAndLower:c.name==="desktop"});
  }catch(e){await shot(p,c,"failure").catch(()=>{});throw e;}finally{await p.close();}
 }
 assert.equal(report.length,7);
 console.log("REWARD RESULTS ACCEPTANCE: 7/7 actual milestone completions, including a new PR57 reward, first/improved/final unlocks, real repeat and lower-score replays, persisted equip/keep, six readable layouts.");
}finally{await writeFile(out+"/report.json",JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
