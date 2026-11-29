// Production UI: check the fading policy and requested hints across six
// layouts, then complete four real puzzles in each of two cast orders.
// No injected casts, teleports, or direct physics state changes.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createStaticServer} from "./serve.mjs";
import {verifyDist} from "./verify-dist.mjs";
import {enterSpellParameters} from "./spell-qa-helpers.mjs";
import {GARDEN_BRIDGE,GARDEN_SECRET} from "../src/levels/enchanted-gardens.js";
import {LADDER_SOLUTION,ABOVE_SOLUTION} from "../src/levels/garden-finale.js";
const root=fileURLToPath(new URL("../dist/",import.meta.url)),out="browser-qa/garden-dialogue-review";
await verifyDist(root);await mkdir(out,{recursive:true});
const server=createStaticServer({root,basePath:"/Shapeweaver/"});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true}),url="http://127.0.0.1:"+server.address().port+"/Shapeweaver/";
const cases=[
 {name:"desktop",width:1366,height:768,complete:true},
 {name:"small-desktop",width:1024,height:600},
 {name:"landscape",width:844,height:390,touch:true},
 {name:"portrait",width:390,height:844,touch:true,complete:true,reverse:true},
 {name:"compact",width:320,height:568,touch:true},
 {name:"text-zoom",width:390,height:844,touch:true,zoom:2}
];
const policies=["Guided application","Prompted reasoning","Strategic prompts","Independent application"];
const solutions=[GARDEN_BRIDGE,GARDEN_SECRET,LADDER_SOLUTION,ABOVE_SOLUTION],report=[],reviews=[];
const q=(p,id)=>p.locator("#"+id),guide=p=>q(p,"tutorial-guide");
const act=async(p,c,id)=>{const b=q(p,id);if(c.touch)await b.tap();else await b.click();};
async function open(p,c,n){
 await p.goto(url);await q(p,"open-campaign").click();
 await p.locator('.chapter-card[data-chapter="2"]').click();
 await p.locator('.library-level[data-level="'+n+'"]').click();await q(p,"library-play").click();
 if(c.zoom)await p.evaluate(n=>document.documentElement.style.fontSize=(n*100)+"%",c.zoom);
 await q(p,"room-canvas").waitFor();
 await p.waitForFunction(()=>document.getElementById("tutorial-guide").dataset.lessonPhase==="garden-explore");
}
async function readable(p,c){
 await guide(p).waitFor({state:"visible"});
 const info=await guide(p).evaluate(e=>{
  const field=document.getElementById("room-playfield"),body=document.getElementById("tutorial-dialogue-content"),b=e.getBoundingClientRect();
  const r=field.getBoundingClientRect();
  const visible=[...body.children].filter(n=>!n.hidden);
  return {mode:e.dataset.placement,font:parseFloat(getComputedStyle(e).fontSize),
   overflow:body.scrollHeight-body.clientHeight,
   fits:visible.every(n=>{const v=n.getBoundingClientRect();return v.top>=b.top-1&&v.bottom<=b.bottom+1&&v.right<=b.right+1;}),
   horizontal:document.documentElement.scrollWidth<=innerWidth+1,
   height:r.height,scene:!!e.closest("#room-scene"),hint:e.dataset.hint,
   panelInside:e.contains(document.getElementById("tutorial-hint-panel"))};
 });
 assert.ok(info.font>=16&&info.overflow<=2&&info.fits&&info.horizontal&&info.height>=138&&info.scene,c.name+" readable speech "+JSON.stringify(info));
 if(info.hint==="true")assert.ok(info.panelInside,c.name+" hint is part of apprentice dialogue");
 return info.mode;
}
async function shot(p,c,n,label){
 if(await guide(p).isVisible())await readable(p,c);
 await p.screenshot({path:out+"/"+c.name+"-level"+n+"-"+label+".png",fullPage:true});
}
async function automatic(p,n){
 const g=guide(p);
 assert.equal(await g.getAttribute("data-scaffold"),policies[n-5]);
 assert.equal(await g.getAttribute("data-hint"),"false");
 assert.ok(!await g.getAttribute("data-target-point"),"no exact target");
 const text=await g.innerText();
 assert.doesNotMatch(text,/\(\s*-?\d+(\.\d+)?\s*,\s*-?\d+|(?:x|y)\s*=\s*-?\d|(?:90|180|270)°|scale factor\s+\d|Horizontal\s*:\s*\d/i);
 if(n>=7){assert.equal(await g.getAttribute("data-target-kind"),"");assert.equal(await p.locator("[data-tutorial-highlight=true]").count(),0);}
 if(n===6)assert.equal(await p.locator("[data-tutorial-highlight=true]").count(),0);
}
async function hintLadder(p,c,n){
 assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");
 await act(p,c,"tutorial-dismiss");assert.ok(await guide(p).isHidden());
 // Explicit help remains available even with the automatic guide off.
 await act(p,c,"tutorial-hint");assert.equal(await guide(p).getAttribute("data-lesson-phase"),"garden-hint");
 assert.equal(await guide(p).getAttribute("data-hint"),"true");
 const labels=["Obstacle","Useful object","Transformation","Mathematical reasoning","Worked solution"];
 for(let i=0;i<5;i++){
  assert.match(await q(p,"tutorial-hint-title").innerText(),new RegExp((i+1)+" of 5.*"+labels[i]));
  assert.equal(await q(p,"tutorial-hint-previous").isDisabled(),i===0);
  await readable(p,c);
  if(n===8&&(i===0||i===3||i===4))await shot(p,c,n,"hint-"+(i+1));
  if(i<4){if(i===3)assert.equal(await q(p,"tutorial-hint-next").innerText(),"Show worked solution");await act(p,c,"tutorial-hint-next");}
 }
 assert.ok(await q(p,"tutorial-hint-next").isHidden());
 assert.match(await q(p,"tutorial-hint-text").innerText(),/Enter these parameters yourself/);
 if(n===8)assert.match(await q(p,"tutorial-hint-text").innerText(),/y = 3/);
 await act(p,c,"tutorial-hint-previous");assert.match(await q(p,"tutorial-hint-title").innerText(),/4 of 5/);
 await act(p,c,"tutorial-hint-close");assert.ok(await guide(p).isHidden());
 assert.ok(await q(p,"tutorial-hint-panel").isHidden());
 await act(p,c,"tutorial-show");await automatic(p,n);
 assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: 0");
}
async function cast(p,c,n,s,number){
 await act(p,c,"object-toggle");await q(p,"object-select").selectOption(s.objectId);
 await automatic(p,n);
 if(n===5&&s.objectId==="garden-beam")assert.equal(await q(p,"palette-translate").getAttribute("data-tutorial-highlight"),"true");
 await act(p,c,"palette-"+s.type);
 await automatic(p,n);
 await shot(p,c,n,"parameters-"+number);
 await enterSpellParameters(p,s.type,s);
 assert.ok(await q(p,"object-apply").isEnabled(),s.objectId+" legal preview");
 assert.equal(await guide(p).getAttribute("data-lesson-phase"),"garden-review");
 assert.match(await guide(p).innerText(),/Does this help/);
 assert.equal(await q(p,"object-apply").getAttribute("data-tutorial-highlight"),null);
 await automatic(p,n);
 await shot(p,c,n,"preview-"+number);
 await act(p,c,"object-apply");
 assert.equal(await q(p,"tutorial-moves").innerText(),"Moves: "+number);
 assert.equal(await guide(p).getAttribute("data-hint"),"false");
}
const state=(p,criteria)=>p.waitForFunction(({minX,maxX,minY,maxY,grounded,climbing})=>{
 const d=document.getElementById("room-stage").dataset,x=Number(d.playerX),y=Number(d.playerY);
 return (minX==null||x>=minX)&&(maxX==null||x<=maxX)&&(minY==null||y>=minY)&&(maxY==null||y<=maxY)&&
  (grounded==null||d.playerGrounded===String(grounded))&&(climbing==null||d.playerClimbing===String(climbing));
},criteria,{timeout:12000});
const phase=(p,key)=>p.waitForFunction(key=>document.getElementById("tutorial-guide").dataset.lessonPhase==="garden-travel-"+key,key,{timeout:12000});
async function jump(p){await p.keyboard.down("Space");try{await state(p,{grounded:false});}finally{await p.keyboard.up("Space");}}
async function complete(p,c,n){
 await q(p,"room-canvas").focus();const right=()=>p.keyboard.down("ArrowRight"),stop=()=>p.keyboard.up("ArrowRight");
 try{
  await right();
  if(n===5){
   await phase(p,"brook-jump");await jump(p);
  }else if(n===6){
   await phase(p,"barrel-jump");await jump(p);
   await state(p,{minX:25.7,grounded:true});await jump(p);
   await state(p,{minX:28.9});await stop();
   await state(p,{minX:27.7,maxX:32.3,minY:5.48,grounded:true});await phase(p,"mushroom-spring");
   await shot(p,c,n,"spring-cap");await right();await jump(p);
  }else if(n===7){
   await state(p,{minX:18.8,grounded:true});await jump(p);
   await state(p,{minX:22.35});await stop();
   await state(p,{minX:21,maxX:24,minY:5.48,grounded:true});
   await right();await state(p,{minX:23.35,grounded:true});await stop();
   await phase(p,"ladder-catch");
   await p.keyboard.down("ArrowUp");await jump(p);
   await state(p,{climbing:true,minY:11.95});await phase(p,"ladder-exit");
   await shot(p,c,n,"ladder-top");await p.keyboard.up("ArrowUp");await right();
   // At the top the ladder may already report support; actual jump press
   // must be sampled once by the fixed-step loop.
   await p.keyboard.down("Space");await state(p,{minX:24.2,minY:11.95});await p.keyboard.up("Space");
  }else{
   await state(p,{minX:10.1,grounded:true});await jump(p);
   await state(p,{minX:15.25});await stop();
   await state(p,{minX:12,maxX:19.5,minY:4.98,grounded:true});await phase(p,"platform-second-jump");
   await shot(p,c,n,"platform-landing");await right();await jump(p);
  }
  await q(p,"results-view").waitFor({state:"visible",timeout:20000});
 }finally{await stop();await p.keyboard.up("Space");await p.keyboard.up("ArrowUp");}
 assert.equal(await q(p,"results-stars").getAttribute("aria-label"),"3 out of 3 stars");
 const stats=await q(p,"results-stats").evaluate(e=>Object.fromEntries([...e.children].map(n=>[n.querySelector("dt").textContent,n.querySelector("dd").textContent])));
 assert.equal(stats["Moves used"],"2");assert.equal(stats.Returns,"0");assert.equal(stats.Undos,"0");
 if(n===8)assert.ok(await q(p,"results-garden-milestone").isVisible());
 else assert.ok(await q(p,"results-garden-milestone").isHidden());
 await shot(p,c,n,"complete");
 report.push({layout:c.name,level:n,order:c.reverse?"reverse":"intended",completed:true,stars:3,moves:2,returns:0});
}
try{
 for(const c of cases){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},hasTouch:Boolean(c.touch),reducedMotion:"reduce"}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  try{
   for(let n=5;n<=8;n++){
    await open(p,c,n);await automatic(p,n);const mode=await readable(p,c);
    await shot(p,c,n,"intro");
    if(n===8||c.complete)await hintLadder(p,c,n);
    if(c.complete){
     const order=c.reverse?[...solutions[n-5]].reverse():solutions[n-5];
     for(const [i,s] of order.entries())await cast(p,c,n,s,i+1);
     await shot(p,c,n,"ready");await complete(p,c,n);
    }
    reviews.push({layout:c.name,level:n,mode});
   }
   assert.deepEqual(errors,[],c.name+" runtime errors");
  }catch(e){await p.screenshot({path:out+"/"+c.name+"-failure.png",fullPage:true}).catch(()=>{});throw e;}
  finally{await p.close();}
 }
 assert.equal(report.length,8);assert.equal(reviews.length,24);
 console.log("GARDEN DIALOGUE ACCEPTANCE: 24 level/layout reviews; 8/8 real two-cast completions with three stars, both cast orders.");
}finally{
 await writeFile(out+"/report.json",JSON.stringify({reviews,completions:report},null,2));
 await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
