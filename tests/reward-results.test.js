import test from "node:test";
import assert from "node:assert/strict";
import {LEVELS,campaignProgress} from "../src/levels/campaign.js";
import {createBestResults,BEST_RESULTS_KEY} from "../src/core/best-results.js";
import {createWardrobe,WARDROBE_KEY} from "../src/core/wardrobe.js";
import {DEFAULT_LOADOUT,REWARDS} from "../src/core/cosmetic-catalog.js";
import {recordCampaignCompletion,rewardProgress} from "../src/core/reward-results.js";
import {mountResults} from "../src/ui/results.js";
const score=(i,stars,moves)=>({levelId:LEVELS[i].id,stars,moves:moves??LEVELS[i].room.tutorial.efficientMoves});
function storage(seed={}){
 const data=new Map(Object.entries(seed));return {data,view:{localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}}};
}
function earn(best,n,skip=0){
 for(let i=skip;i<LEVELS.length&&n>0;i++){const stars=Math.min(n,3);best.record(score(i,stars));n-=stars;}
 assert.equal(n,0);
}
test("all thresholds, including the final collection, are crossed only by new official best stars",()=>{
 for(let before=0;before<=108;before++)for(let gain=0;gain<=Math.min(3,108-before);gain++){
  const r=rewardProgress(before,before+gain);
  assert.equal(r.earned,gain);assert.deepEqual(r.newlyUnlocked,REWARDS.filter(x=>x.stars>before&&x.stars<=before+gain));assert.equal(r.unlocked,REWARDS.filter(x=>x.stars<=before+gain).length);assert.equal(r.next,REWARDS.find(x=>x.stars>before+gain)??null);
 }
 const {view}=storage(),best=createBestResults(view);
 earn(best,105,1);const r=recordCampaignCompletion(best,score(0,3,1));
 assert.equal(r.progress.stars,108);assert.equal(r.progress.completed,36);assert.equal(r.rewards.newlyUnlocked[0].id,"master-shapeweaver");assert.equal(r.rewards.next,null);
});
test("new, improved, equal and worse completions award only the difference; reload does not replay rewards",()=>{
 const {view,data}=storage(),best=createBestResults(view);
 let r=recordCampaignCompletion(best,score(0,1,5));assert.equal(r.rewards.earned,1);assert.equal(r.rewards.newlyUnlocked.length,0);
 r=recordCampaignCompletion(best,score(0,3,1));assert.equal(r.rewards.earned,2);assert.equal(r.rewards.newlyUnlocked[0].id,"crimson-scarf");
 for(const s of [score(0,3,1),score(0,2,2),score(0,1,8)]){
  r=recordCampaignCompletion(best,s);assert.equal(r.rewards.earned,0);assert.deepEqual(r.rewards.newlyUnlocked,[]);assert.equal(r.progress.stars,3);
 }
 const prior=data.get(BEST_RESULTS_KEY);assert.equal(recordCampaignCompletion(best,{levelId:"practice",stars:3,moves:0}),null);
 assert.equal(recordCampaignCompletion(best,score(0,4,0)),null);assert.equal(data.get(BEST_RESULTS_KEY),prior);
 const restored=createBestResults(view);r=recordCampaignCompletion(restored,score(0,3,1));assert.equal(r.rewards.earned,0);assert.deepEqual(r.rewards.newlyUnlocked,[]);
 r=recordCampaignCompletion(restored,score(1,3));assert.equal(r.rewards.newlyUnlocked[0].id,"crystal-staff");assert.equal(r.rewards.unlocked,2);
 assert.equal(createWardrobe(view,restored).canEquip("crimson-scarf"),true);
});
test("one-star and two-star improvements reach milestones without granting attempt stars twice",()=>{
 const {view}=storage(),best=createBestResults(view);earn(best,9,1);best.record(score(0,2,3));
 const r=recordCampaignCompletion(best,score(0,3,1));assert.equal(r.rewards.before,11);assert.equal(r.rewards.after,12);assert.equal(r.rewards.earned,1);assert.equal(r.rewards.newlyUnlocked[0].id,"gatehouse-robes");
 const {view:other}=storage(),b=createBestResults(other);b.record(score(0,1,8));b.record(score(1,1,8));
 const s=recordCampaignCompletion(b,score(0,3,1));assert.equal(s.rewards.before,2);assert.equal(s.rewards.after,4);assert.equal(s.rewards.earned,2);assert.equal(s.rewards.newlyUnlocked[0].id,"crimson-scarf");
});
function node(tag="div"){
 const attributes={},listeners=new Map();return {tag,attributes,listeners,children:[],textContent:"",hidden:false,disabled:false,
 setAttribute(k,v){attributes[k]=v;},append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},
 addEventListener(k,v){listeners.set(k,v);},removeEventListener(k,v){if(listeners.get(k)===v)listeners.delete(k);},click(){listeners.get("click")?.();},focus(){this.focused=true;}};
}
function fixture(view,best){
 const ids="results-view results-heading results-level results-stars results-message results-stats results-thresholds results-best results-history results-empty results-campaign-progress results-replay results-next results-title results-rewards results-new-rewards results-reward-announcement results-reward-count results-star-gain results-reward-next results-reward-total results-reward-progress results-reward-remaining".split(" ");
 const els=Object.fromEntries(ids.map(id=>[id,node()])),routes=[],wardrobe=createWardrobe(view,best);
 const ui=mountResults({getElementById:id=>els[id],createElement:node},r=>routes.push(r),{wardrobe});
 return {els,routes,ui,wardrobe};
}
const result={...score(0,3,1),number:1,title:"Across the Brook",undos:0,returns:0,thresholds:{threeStar:1,twoStar:3},entries:[
 {number:1,objectLabel:"Timber beam",type:"translate",name:"Translation",text:"Column vector (12, 0)",vector:["12","0"],undone:false}]};
function show(f,best,r=result){
 const completion=recordCampaignCompletion(best,r);
 f.ui.show(r,completion.best,"level1","level2",completion.progress,completion.rewards);
 return completion;
}
function actions(f){
 const card=f.els["results-new-rewards"].children[0],copy=card.children[1],choices=copy.children[4],status=copy.children[5];
 return {card,choices,equip:choices.children[0],keep:choices.children[1],status};
}
test("equip now uses wardrobe, saves only equipment, leaves history, result and navigation intact",()=>{
 const {view,data}=storage(),best=createBestResults(view),f=fixture(view,best);show(f,best);
 const a=actions(f),prior=data.get(BEST_RESULTS_KEY),history=f.els["results-history"].children;
 assert.equal(f.els["results-star-gain"].textContent,"+3 new stars added to your campaign total.");
 assert.equal(a.card.attributes["data-reward"],"crimson-scarf");assert.match(a.card.children[0].children[0].src,/crimson-scarf.svg$/);
 assert.equal(f.els["results-reward-progress"].value,3);assert.equal(f.els["results-reward-progress"].max,6);
 a.equip.click();assert.equal(a.card.attributes["data-choice"],"equipped");assert.equal(a.choices.hidden,true);assert.equal(a.status.focused,true);
 assert.match(a.status.textContent,/Crimson Scarf equipped.*Saved on this browser/);
 assert.equal(data.get(BEST_RESULTS_KEY),prior);assert.equal(f.els["results-history"].children,history);assert.equal(f.ui.getResult(),result);
 assert.equal(JSON.parse(data.get(WARDROBE_KEY)).equipped.scarf,"crimson-scarf");
 a.keep.click();assert.equal(a.card.attributes["data-choice"],"equipped");
 f.els["results-next"].click();assert.deepEqual(f.routes,["level2"]);f.ui.clear();assert.equal(f.els["results-rewards"].hidden,true);
 assert.equal(f.els["results-new-rewards"].children.length,0);
});
test("keep current changes no storage; no repeat reveal; old detached controls cannot equip",()=>{
 const {view,data}=storage(),best=createBestResults(view),f=fixture(view,best);show(f,best);
 const a=actions(f);a.keep.click();assert.equal(a.card.attributes["data-choice"],"kept");assert.equal(data.has(WARDROBE_KEY),false);assert.equal(f.wardrobe.canEquip("crimson-scarf"),true);
 assert.deepEqual(f.wardrobe.loadout,DEFAULT_LOADOUT);a.equip.click();assert.deepEqual(f.wardrobe.loadout,DEFAULT_LOADOUT);
 show(f,best);assert.equal(f.els["results-new-rewards"].children.length,0);assert.match(f.els["results-star-gain"].textContent,/No additional campaign stars/);
 f.ui.show(result,null,"level1","level2",campaignProgress(best));assert.equal(f.els["results-new-rewards"].children.length,0);
 const next={...result,...score(1,3),number:2,title:"The Stubborn Gate"};
 show(f,best,next);const old=actions(f);f.ui.clear();old.equip.click();assert.equal(data.has(WARDROBE_KEY),false);
});
test("blocked storage still supports equip this session; final collection and no campaign are rendered accurately",()=>{
 const blocked={get localStorage(){throw Error("blocked");}},best=createBestResults(blocked),f=fixture(blocked,best);
 earn(best,105,1);show(f,best);
 assert.equal(f.els["results-reward-next"].textContent,"Collection complete!");assert.equal(f.els["results-reward-progress"].max,108);assert.equal(f.els["results-reward-progress"].value,108);
 const a=actions(f);a.equip.click();assert.equal(f.wardrobe.loadout.robe,"master-shapeweaver");assert.match(a.status.textContent,/Available for this session/);
 assert.equal(f.els["results-next"].hidden,true);
 f.ui.show(result,null,"level1","level2");assert.equal(f.els["results-rewards"].hidden,true);assert.equal(f.els["results-new-rewards"].children.length,0);
});

test("expanded milestones reveal the original new art and dynamic totals, including existing-player progress",()=>{
 const {view,data}=storage(),best=createBestResults(view),f=fixture(view,best);earn(best,6,1);
 f.ui.show(result,null,"level1","level2",campaignProgress(best));
 assert.equal(f.els["results-new-rewards"].children.length,0);
 assert.equal(f.els["results-reward-count"].textContent,"2 / 20 rewards unlocked");
 assert.equal(f.els["results-reward-next"].textContent,"Next unlock: Woodland Scarf");
 show(f,best);const a=actions(f);assert.equal(a.card.attributes["data-reward"],"woodland-scarf");assert.match(a.card.children[0].children[0].src,/woodland-scarf.svg$/);
 assert.equal(f.els["results-reward-count"].textContent,"3 / 20 rewards unlocked");
 a.equip.click();assert.equal(JSON.parse(data.get(WARDROBE_KEY)).equipped.scarf,"woodland-scarf");
});
