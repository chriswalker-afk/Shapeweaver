import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {LEVELS,campaignProgress} from "../src/levels/campaign.js";
import {BEST_RESULTS_KEY,createBestResults} from "../src/core/best-results.js";
import {createWardrobe,WARDROBE_KEY} from "../src/core/wardrobe.js";
import {COSMETICS,REWARDS,DEFAULT_LOADOUT,CATEGORIES,COSMETIC_ASSETS,eligibleLoadout,cosmeticCollection} from "../src/core/cosmetic-catalog.js";
import {costumeLayers,drawApprentice,WARDROBE_ART} from "../src/rendering/apprentice-art.js";
import {drawStaffMagic,SPELL_COLOURS} from "../src/rendering/cast-effects.js";

function storage(seed={}){
 const data=new Map(Object.entries(seed));
 const view={localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}};
 return {view,data};
}
const score=(level,stars=3,moves=level.room.tutorial.efficientMoves)=>({levelId:level.id,stars,moves});
function earn(best,stars){
 for(const level of LEVELS){
  if(stars<=0)break;const n=Math.min(3,stars);best.record(score(level,n));stars-=n;
 }
}
test("all twenty milestones use official bests, exact boundaries and retroactive progress",()=>{
 assert.deepEqual(REWARDS.map(r=>r.stars),[3,6,9,12,18,24,30,36,42,48,54,60,66,72,78,84,90,96,102,108]);
 assert.equal(COSMETICS.length,24);assert.equal(new Set(COSMETICS.map(c=>c.id)).size,24);
 for(const reward of REWARDS){
  for(const n of [reward.stars-1,reward.stars]){
   const {view}=storage(),best=createBestResults(view);earn(best,n);
   const wardrobe=createWardrobe(view,best);
   assert.equal(wardrobe.stars,n);assert.equal(wardrobe.canEquip(reward.id),n===reward.stars);
   assert.equal(wardrobe.equip(reward.id),n===reward.stars);
   assert.equal(wardrobe.unlocked.length,REWARDS.filter(r=>r.stars<=n).length);
  }
 }
 const {view}=storage(),best=createBestResults(view);earn(best,108);const w=createWardrobe(view,best);
 assert.equal(w.next,null);assert.equal(w.unlocked.length,20);assert.equal(w.stars,108);
});
test("only improvements award stars; repeated, worse and unknown scores cannot farm rewards",()=>{
 const {view,data}=storage(),best=createBestResults(view),w=createWardrobe(view,best);
 best.record(score(LEVELS[0],1,5));assert.equal(w.stars,1);
 best.record(score(LEVELS[0],1,5));assert.equal(w.stars,1);
 best.record(score(LEVELS[0],2,2));assert.equal(w.stars,2);
 best.record(score(LEVELS[0],3,1));assert.equal(w.stars,3);
 best.record(score(LEVELS[0],1,7));assert.equal(w.stars,3);
 best.record({levelId:"practice",stars:3,moves:0});assert.equal(w.stars,3);
 assert.equal(w.equip("crimson-scarf"),true);
 const before=data.get(BEST_RESULTS_KEY);w.reset();assert.equal(data.get(BEST_RESULTS_KEY),before);
 assert.equal(w.stars,3);assert.deepEqual(w.loadout,DEFAULT_LOADOUT);
});
test("loadout persists one item per category, rejects forged and locked IDs, handles invalid storage",()=>{
 const {view,data}=storage(),best=createBestResults(view);earn(best,108);
 const w=createWardrobe(view,best);
 for(const id of ["master-shapeweaver","frostweave-scarf","moonstone-staff","starlight-magic"])assert.ok(w.equip(id));
 assert.deepEqual(createWardrobe(view,createBestResults(view)).loadout,w.loadout);
 assert.equal(w.equip("missing"),false);assert.equal(w.equip("crimson-scarf"),true);
 assert.equal(w.loadout.robe,"master-shapeweaver");
 data.set(WARDROBE_KEY,JSON.stringify({version:1,equipped:{robe:"moonstone-staff",scarf:"bad",staff:"moonstone-staff",effect:"starlight-magic"}}));
 const restored=createWardrobe(view,best);assert.equal(restored.loadout.robe,DEFAULT_LOADOUT.robe);assert.equal(restored.loadout.scarf,DEFAULT_LOADOUT.scarf);assert.equal(restored.loadout.staff,"moonstone-staff");
 assert.deepEqual(eligibleLoadout(restored.loadout,0),DEFAULT_LOADOUT);
 data.set(WARDROBE_KEY,"bad json");assert.deepEqual(createWardrobe(view,best).loadout,DEFAULT_LOADOUT);
 const blocked={get localStorage(){throw Error("blocked");}},local=createBestResults(blocked);earn(local,6);const session=createWardrobe(blocked,local);
 assert.equal(session.equip("crystal-staff"),true);assert.equal(session.persisted,false);assert.equal(session.loadout.staff,"crystal-staff");
});
test("every registered layer is distinct original manifest artwork; no scripts or external refs",async()=>{
 const manifest=JSON.parse(await readFile(new URL("../assets/manifest.json",import.meta.url),"utf8"));
 const paths=Object.values(COSMETIC_ASSETS);assert.equal(paths.length,32);
 const texts=[];
 for(const path of paths){
  const s=await readFile(new URL("../assets/"+path,import.meta.url),"utf8");texts.push(s);
  assert.match(s,/^<svg .*viewBox="0 0 120 168"/);assert.match(s,/<title>.+<\/title>/);
  assert.doesNotMatch(s,/<(?:script|image|foreignObject|animate)\b|\bon\w+=|href=["']https?:/i);
  assert.ok(/PR5[57]/.test(manifest.assets.find(a=>a.path===path)?.provenance??""));
 }
 assert.equal(new Set(texts).size,paths.length);
 for(const item of COSMETICS.filter(c=>c.art))assert.ok(manifest.assets.some(a=>a.path===item.art));
 assert.ok(texts.reduce((n,s)=>n+Buffer.byteLength(s),0)<60*1024);
});
function recorder(){
 const calls=[];const methods=["save","restore","translate","scale","rotate","beginPath","moveTo","lineTo","quadraticCurveTo","arc","ellipse","stroke","fill","closePath","fillRect","drawImage"];
 return {calls,ctx:Object.fromEntries(methods.map(m=>[m,(...args)=>calls.push([m,...args])]))};
}
test("equipped layers are rendered at the same foot anchor in both motion modes and default art remains unchanged",()=>{
 const art=Object.fromEntries(Object.keys(WARDROBE_ART).map(k=>[k,k]));
 const loadout={robe:"master-shapeweaver",scarf:"frostweave-scarf",staff:"moonstone-staff",effect:"starlight-magic"};
 const layers=costumeLayers(art,loadout);
 assert.equal(layers.body,"master-shapeweaver");assert.equal(layers.arm,"master-shapeweaver-arm");assert.equal(layers.neck,"frostweave-scarf-neck");assert.equal(layers.staff,"moonstone-staff");
 const camera={width:390,height:300,cx:4,cy:5,scale:30},p={x:4,y:3,grounded:true,facing:1};
 for(const reduced of [false,true]){
  const {ctx,calls}=recorder(),a=drawApprentice(ctx,camera,p,art,reduced,{loadout});
  const ids=calls.filter(c=>c[0]==="drawImage").map(c=>c[1]);
  assert.deepEqual(ids,["frostweave-scarf","master-shapeweaver","frostweave-scarf-neck","master-shapeweaver-arm","moonstone-staff"]);
  assert.deepEqual(calls.find(c=>c[0]==="translate"),["translate",195,210]);
  assert.equal(a.mode,reduced?"static":"idle");
 }
 const {ctx,calls}=recorder();drawApprentice(ctx,camera,p,art,false);
 assert.deepEqual(calls.filter(c=>c[0]==="drawImage").map(c=>c[1]),["apprenticeScarf","apprenticeBody","apprenticeStaff"]);
 const fallback=costumeLayers({apprenticeBody:"body",apprenticeScarf:"scarf",apprenticeStaff:"staff"},loadout);
 assert.equal(fallback.body,"body");assert.equal(fallback.staff,"staff");
});
test("magic variants add decoration after the same classic spell stream",()=>{
 const camera={width:390,height:300,cx:4,cy:5,scale:30},tip={x:100,y:80},target={x:8,y:4};
 for(const type of Object.keys(SPELL_COLOURS)){
  const a=recorder();drawStaffMagic(a.ctx,camera,tip,target,type,.6);
  for(const effect of ["firefly-magic","starlight-magic","ember-magic","aurora-magic"]){
   const b=recorder();drawStaffMagic(b.ctx,camera,tip,target,type,.6,effect);
   assert.deepEqual(b.calls.slice(0,a.calls.length-1),a.calls.slice(0,-1));assert.ok(b.calls.length>a.calls.length);
  }
 }
});

test("PR55 milestones and old saved equipment survive expansion without any migration",()=>{
 const old={"crimson-scarf":3,"crystal-staff":6,"gatehouse-robes":12,"vine-staff":24,"firefly-magic":36,"clockwork-robes":48,"frostweave-scarf":60,"moonstone-staff":72,"starlight-magic":90,"master-shapeweaver":108};
 for(const [id,stars] of Object.entries(old))assert.equal(REWARDS.find(r=>r.id===id).stars,stars);
 const saved={robe:"clockwork-robes",scarf:"frostweave-scarf",staff:"moonstone-staff",effect:"firefly-magic"};
 const {view,data}=storage({[WARDROBE_KEY]:JSON.stringify({version:1,equipped:saved})}),best=createBestResults(view);earn(best,72);
 const raw=data.get(WARDROBE_KEY),w=createWardrobe(view,best);assert.deepEqual(w.loadout,saved);assert.equal(data.get(WARDROBE_KEY),raw);
 assert.ok(w.canEquip("riverkeeper-cloak"));assert.ok(w.canEquip("clockwork-staff"));assert.ok(!w.canEquip("aurora-magic"));
});
test("all, unlocked and equipped category counts include the starter and never change a loadout",()=>{
 const loadout={...DEFAULT_LOADOUT,scarf:"woodland-scarf"};
 for(const c of CATEGORIES){
  const items=COSMETICS.filter(i=>i.category===c.id),before=JSON.stringify(loadout);
  const all=cosmeticCollection(c.id,9,loadout),unlocked=cosmeticCollection(c.id,9,loadout,"unlocked"),equipped=cosmeticCollection(c.id,9,loadout,"equipped");
  assert.deepEqual(all.items,items);assert.equal(all.total,items.length);assert.equal(all.unlocked,items.filter(i=>i.stars<=9).length);
  assert.deepEqual(unlocked.items,items.filter(i=>i.stars<=9));assert.deepEqual(equipped.items.map(i=>i.id),[loadout[c.id]]);assert.equal(JSON.stringify(loadout),before);
 }
 assert.deepEqual(CATEGORIES.map(c=>cosmeticCollection(c.id,108,loadout).total),[6,6,7,5]);
});
test("each new wearable uses the registered full-scale layer in gameplay with or without motion",()=>{
 const art=Object.fromEntries(Object.keys(WARDROBE_ART).map(k=>[k,k])),camera={width:390,height:300,cx:4,cy:5,scale:30},p={x:4,y:3,grounded:true,facing:1};
 for(const item of REWARDS.filter(r=>r.category!=="effect")){
  const loadout={...DEFAULT_LOADOUT,[item.category]:item.id};
  for(const reduced of [false,true]){
   const {ctx,calls}=recorder();const result=drawApprentice(ctx,camera,p,art,reduced,{loadout});
   const ids=calls.filter(c=>c[0]==="drawImage").map(c=>c[1]);assert.ok(ids.includes(item.id),item.id+" actual rendered asset");
   if(item.category==="robe")assert.ok(ids.includes(item.id+"-arm"));
   if(item.category==="scarf")assert.ok(ids.includes(item.id+"-neck"));
   assert.deepEqual(calls.find(c=>c[0]==="translate"),["translate",195,210]);assert.ok(Number.isFinite(result.tip.x)&&Number.isFinite(result.tip.y));
  }
 }
});
