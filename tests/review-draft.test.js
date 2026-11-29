import test from "node:test";
import assert from "node:assert/strict";
import {createPreviewHistory,sameRaw,reviewGroups,canConfirmReview,mirrorOrientation,orientationEquation,mergeHandlePatch} from "../src/ui/review-draft.js";
test("history records completed exact raw transactions and ignores no-ops",()=>{
 const first={dx:"12.00",dy:"−1.0"},history=createPreviewHistory(first);
 first.dx="tampered";assert.deepEqual(history.snapshot(),{dx:"12.00",dy:"−1.0"});
 assert.equal(history.record({dx:"12.00",dy:"−1.0"}),false);
 const second={dx:"12.00",dy:"0.0"};assert.equal(history.record(second),true);
 second.dx="tampered";assert.equal(history.count,1);
 history.record({dx:"12.00",dy:"1"});
 assert.deepEqual(history.undo(),{dx:"12.00",dy:"0.0"});
 const reset=history.reset();assert.deepEqual(reset,{dx:"12.00",dy:"−1.0"});reset.dx="bad";
 assert.equal(history.count,0);assert.equal(history.undo(),null);assert.deepEqual(history.snapshot(),{dx:"12.00",dy:"−1.0"});
});
test("targeted review locks valid fixed parameters but permits correction of rejected constrained drafts",()=>{
 const hinge={support:"hinged",hinge:[14,8]},raw={cx:"14.00",cy:"8",angle:"90",direction:"clockwise"};
 const group=r=>reviewGroups("rotate",hinge,r).find(g=>g.id==="centre");
 assert.equal(group(raw).locked,true);assert.equal(group({...raw,cx:"13"}).locked,false);
 assert.equal(canConfirmReview("rotate",{...raw,cx:"13"},group({...raw,cx:"13"})),false);
 assert.equal(canConfirmReview("rotate",raw,group(raw)),true);
 const linked=r=>reviewGroups("reflect",{},r,{linkedMirror:10})[0];
 assert.equal(linked({line:"x = 10.0"}).locked,true);
 assert.equal(canConfirmReview("reflect",{line:"y = 10"},linked({line:"y = 10"})),false);
 const slider=r=>reviewGroups("translate",{kind:"mirror-rail"},r)[0];
 assert.deepEqual(slider({dx:"5",dy:"0.00"}).lockedFields,["dy"]);
 assert.equal(canConfirmReview("translate",{dx:"5",dy:"1"},slider({dx:"5",dy:"1"})),false);
});
test("orientation selector edits the one equation and never supplies an axis intercept",()=>{
 assert.equal(mirrorOrientation(" y = −x "),"y=-x");
 assert.equal(orientationEquation("x = 6.00","x"),"x = 6.00");
 assert.equal(orientationEquation("x = 6.00","y"),"y = ");
 assert.equal(orientationEquation("y = ","y=-x"),"y=-x");
 assert.equal(mirrorOrientation("y = "),"y");
 const group=reviewGroups("reflect",{}, {line:"y = "})[0];
 assert.equal(canConfirmReview("reflect",{line:"y = "},group),false);
});
test("factor fractions and untouched coordinate spelling survive graphical patches",()=>{
 const raw={factor:" 3 / 2 ",cx:"25.00",cy:"3.0"};
 assert.deepEqual(mergeHandlePatch(raw,{cx:25,cy:4}),{factor:" 3 / 2 ",cx:"25.00",cy:"4"});
 assert.deepEqual(mergeHandlePatch({line:"x=15.00"},{line:"x = 15"}),{line:"x=15.00"});
 assert.equal(sameRaw({dx:"1.0"},{dx:"1"}),false);
 assert.equal(canConfirmReview("enlarge",raw,reviewGroups("enlarge",{},raw)[0]),true);
});
