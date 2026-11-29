import test from "node:test";
import assert from "node:assert/strict";
import {compositionMode,compositionFor,activityFor,scrollDelta,revealRegion,spellEntryMode} from "../src/ui/compact-composition.js";
import {PR57_BASELINE} from "../tools/compact-baseline.mjs";
test("six reference layouts select usable composition without squeezing enlarged text",()=>{
 assert.deepEqual([[1366,768,16],[1024,600,16],[844,390,16],[390,844,16],[320,568,16],[390,844,32]].map(x=>compositionMode(...x)),["roomy","short","short","compact","compact","compact"]);
 assert.equal(compositionMode(844,390,32),"compact");
 assert.equal(compositionMode(699,390,16),"compact");
 assert.equal(compositionFor({documentElement:{}},{innerWidth:844,innerHeight:390,getComputedStyle:()=>({fontSize:"32px"})}),"compact");
 assert.equal(Object.keys(PR57_BASELINE).length,6);
});
test("activity describes presentation only, with casting and review taking priority",()=>{
 assert.equal(activityFor(),"moving");
 assert.equal(activityFor({editing:true}),"editing");
 assert.equal(activityFor({editing:true,picking:true}),"picking");
 assert.equal(activityFor({reviewing:true,editing:true,picking:true}),"review");
 assert.equal(activityFor({casting:true,reviewing:true}),"casting");
});
test("reveal computes minimum displacement, keeps a fitting region together and starts oversized regions at top",()=>{
 assert.equal(scrollDelta(10,100,390),0);
 assert.equal(scrollDelta(-24,200,390),-30);
 assert.equal(scrollDelta(100,425,390),41);
 assert.equal(scrollDelta(20,600,390),14);
 assert.equal(scrollDelta(NaN,100,390),0);
 const calls=[],view={innerHeight:390,scrollBy:x=>calls.push(x)},el=(top,bottom,visible=true)=>({getClientRects:()=>visible?[{}]:[],getBoundingClientRect:()=>({top,bottom})});
 assert.equal(revealRegion(view,el(60,350),el(315,405),el(0,900,false)),true);
 assert.deepEqual(calls,[{top:21,left:0,behavior:"instant"}]);
 assert.equal(revealRegion(view,el(10,100),el(110,200)),false);
 assert.equal(revealRegion(view,el(0,900,false)),false);
});


test("selection, compact entry, temporary picking and review use one deterministic presentation policy",()=>{
 for(const composition of ["roomy","short","compact"]){
  assert.equal(spellEntryMode(composition),"floating");
  assert.equal(spellEntryMode(composition,{active:true,step:"choose"}),"floating");
  for(const [type,step] of [["translate","vector"],["rotate","centre"],["rotate","angle"],["enlarge","factor"],["reflect","mirror"],["reflect","line"]]){
   const state={active:true,type,step};
   assert.equal(spellEntryMode(composition,state),composition==="roomy"?"floating":"shelf");
   assert.equal(spellEntryMode(composition,{...state,parameterPicking:true}),"picking");
   assert.equal(spellEntryMode(composition,{...state,step:"review"}),"review");
   assert.equal(spellEntryMode(composition,{...state,active:false}),"floating");
  }
 }
});
