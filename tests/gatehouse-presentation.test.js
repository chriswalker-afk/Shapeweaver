import test from "node:test";
import assert from "node:assert/strict";
import {LEVELS} from "../src/levels/campaign.js";
import {tutorialSituation} from "../src/levels/tutorial-guidance.js";
import {gatehousePresentation} from "../src/levels/gatehouse-presentation.js";
const room=n=>LEVELS[n-1].room;
function say(n,phase,inspection={}){
 const r=room(n),s=tutorialSituation(r);
 return gatehousePresentation(r,r.spawn,inspection,{phase,text:"Hold Right."},s);
}
test("all four introductory scenes supply an actual prop and spell cue",()=>{
 for(const [n,id,type] of [[1,"brook-beam","translate"],[2,"stubborn-gate","rotate"],[3,"cheesy-wedge","enlarge"],[4,"missing-barrel","reflect"]]){
  const r=room(n),snapshot=JSON.stringify(r);
  const first=say(n,"select");assert.deepEqual(first.target,{kind:"object",id});assert.ok(first.story.length>20&&first.action.length>8);
  assert.equal(say(n,"spell").control,"palette-"+type);
  assert.equal(say(n,"apply").control,"object-apply");
  assert.equal(say(n,"revise",{preview:{ok:false}}).control,"object-clear");
  const edit=say(n,"revise",{preview:{ok:false},canAdjustPreview:true});assert.match(edit.action,/Drag the handle or choose Revise/);assert.equal(edit.detail,say(n,"revise",{preview:{ok:false}}).detail);
  const typed=say(n,"revise",{preview:{ok:false},canAdjustPreview:true,canEditReview:true});assert.match(typed.action,/Edit a value or drag the handle/);assert.equal(typed.detail,edit.detail);
  assert.equal(JSON.stringify(r),snapshot);
 }
});
test("worked mathematical cues describe exact destinations and do not mutate them",()=>{
 const t=say(1,"vector");assert.deepEqual(t.target.point,[15,3]);assert.match(t.detail,/Horizontal 12, Vertical 0/);
 assert.equal(t.control,"spell-pick");assert.equal(say(1,"vector",{parameterPicking:true}).control,null);
 assert.deepEqual(say(2,"centre").target.point,[14,8]);assert.equal(say(2,"angle").control,"spell-angle-90");assert.equal(say(2,"direction").control,"spell-direction-anticlockwise");
 assert.deepEqual(say(3,"centre").target.point,[25,3]);assert.equal(say(3,"factor").control,"spell-factor-three");assert.match(say(3,"factor").detail,/9 ÷ 3 = 3/);
 assert.equal(say(4,"mirror").control,"spell-mirror-x");
 assert.deepEqual(say(4,"line",{parameterPicking:true,mirrorAxis:"x"}).target,{kind:"mirror",value:15,label:"x = 15"});
 const wrong=say(4,"line",{parameterPicking:true,mirrorAxis:"y"});assert.equal(wrong.target,null);assert.equal(wrong.control,"spell-pick");assert.match(wrong.action,/Cancel pick/);
 const restored=say(4,"line",{parameterPicking:false,mirrorAxis:"y"});assert.equal(restored.target,null);assert.equal(restored.control,"spell-back");assert.match(restored.action,/back arrow/);
});
test("no lesson presentation is created outside the Gatehouse",()=>{
 const r=room(5);assert.equal(gatehousePresentation(r,r.spawn,{},null,tutorialSituation(r)),null);
});
