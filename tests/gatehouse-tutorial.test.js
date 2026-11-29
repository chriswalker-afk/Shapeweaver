import test from "node:test";
import assert from "node:assert/strict";
import {ACROSS_THE_BROOK} from "../src/levels/across-the-brook.js";
import {STUBBORN_GATE} from "../src/levels/stubborn-gate.js";
import {LITTLE_CHEESY} from "../src/levels/little-cheesy.js";
import {MISSING_BARREL} from "../src/levels/missing-barrel.js";
import {GATEHOUSE_PREVIEW} from "../src/levels/gatehouse-preview.js";
import {gatehouseDialogue,gatehouseTravel} from "../src/levels/gatehouse-tutorial.js";
import {contextualGuide,tutorialSituation} from "../src/levels/tutorial-guidance.js";
import {previewTranslation,commitTranslation} from "../src/transformations/translation.js";
import {previewRotation} from "../src/transformations/rotation.js";
import {previewEnlargement} from "../src/transformations/enlargement.js";
import {previewReflection,commitReflection} from "../src/transformations/reflection.js";
import {createPlayer} from "../src/physics/platformer.js";
import {createPhysicsWorld} from "../src/physics/collision.js";

const cases=[
 [ACROSS_THE_BROOK,"translate","brook-beam",previewTranslation,[["vector",/15, 3.*Horizontal 12, Vertical 0/]]],
 [STUBBORN_GATE,"rotate","stubborn-gate",previewRotation,[["centre",/14, 8/],["angle",/90°/],["direction",/Anticlockwise/]]],
 [LITTLE_CHEESY,"enlarge","cheesy-wedge",previewEnlargement,[["centre",/25, 3/],["factor",/9 ÷ 3 = 3/]]],
 [MISSING_BARREL,"reflect","missing-barrel",previewReflection,[["mirror",/x = a.*x = 15/],["line",/x = 15/]]]
];
const player=room=>createPlayer(createPhysicsWorld(room));
function dialogue(room,p,inspection,extra={}){
 const situation=tutorialSituation(room,p),context=contextualGuide(room,p,inspection,{...extra,situation});
 return gatehouseDialogue(room,p,inspection,context,situation);
}
test("all four worked tutorials follow actual editor steps, with correct exact parameters and no mutation",()=>{
 for(const [room,type,selected,preview,steps] of cases){
  const p=player(room),snapshot=JSON.stringify(room),pose=JSON.stringify(p),s=tutorialSituation(room,p);
  const total=steps.length+4,active={active:true,selected};
  assert.equal(dialogue(room,p,null).number,1);
  assert.equal(dialogue(room,p,active).number,2);
  for(const [i,[step,expected]] of steps.entries()){
   const d=dialogue(room,p,{...active,type,step});
   assert.equal(d.number,i+3);assert.equal(d.total,total);assert.match(d.text,expected);
  }
  const result=preview(room,p,selected,s.raw);assert.ok(result.ok,result.message);
  const review=dialogue(room,p,{...active,type,step:"review",preview:result});
  assert.equal(review.number,total-1);assert.equal(review.phase,"apply");assert.match(review.text,/Click Apply/);
  assert.equal(dialogue(room,p,{...active,type,step:"review",preview:{ok:false}}).phase,"revise");
  assert.equal(dialogue(room,p,{...active,type,step:steps[0][0],minimized:true}).phase,"expand");
  assert.equal(dialogue(room,p,null,{casting:true}).phase,"cast");
  assert.equal(dialogue(room,p,null,{picking:true}).phase,"coordinates");
  assert.equal(JSON.stringify(room),snapshot);assert.equal(JSON.stringify(p),pose);
 }
 assert.equal(dialogue(GATEHOUSE_PREVIEW,player(GATEHOUSE_PREVIEW),null),null);
});
test("translation tutorial recomputes live values after a wrong cast and accepts a different usable preview",()=>{
 const room=ACROSS_THE_BROOK,p=player(room),id="brook-beam",inspection={active:true,selected:id,type:"translate",step:"review"};
 const wrong=previewTranslation(room,p,id,{dx:2,dy:0});assert.ok(wrong.ok);
 assert.equal(dialogue(room,p,{...inspection,preview:wrong}).phase,"revise");
 const usable=previewTranslation(room,p,id,{dx:11.5,dy:0});assert.ok(usable.ok);
 assert.equal(dialogue(room,p,{...inspection,preview:usable}).phase,"apply");
 const tx=commitTranslation(room,p,id,{dx:2,dy:0});assert.ok(tx.ok);
 assert.match(dialogue(tx.room,p,{...inspection,step:"vector"}).text,/Horizontal 10, Vertical 0/);
 const armed=dialogue(tx.room,p,{...inspection,step:"vector",parameterPicking:true});
 assert.match(armed.text,/Tap \(15, 3\)/);
 const final=commitTranslation(tx.room,p,id,{dx:10,dy:0});assert.ok(final.ok);
 assert.equal(dialogue(final.room,p,null).number,5);
 assert.match(dialogue(final.room,p,null).text,/approach the beam/);
 assert.match(dialogue(final.room,{...p,x:28},null).text,/portal/);
});
test("barrel lesson advances on real movement milestones and supports recovery",()=>{
 const p=player(MISSING_BARREL),tx=commitReflection(MISSING_BARREL,p,"missing-barrel",{line:"x=15"});
 assert.ok(tx.ok);
 assert.equal(gatehouseTravel(tx.room,p).key,"approach-barrel");
 assert.equal(gatehouseTravel(tx.room,{...p,x:22}).key,"first-jump");
 assert.equal(gatehouseTravel(tx.room,{...p,x:25,y:5.8,grounded:false}).key,"land");
 assert.equal(gatehouseTravel(tx.room,{...p,x:25,y:5.5}).key,"second-jump");
 assert.equal(gatehouseTravel(tx.room,{...p,x:29,y:8}).key,"portal");
 assert.equal(dialogue(tx.room,{...p,blockedRespawn:true},null,{canUndo:true}).phase,"recover");
 assert.equal(dialogue(tx.room,{...p,completed:true},null).phase,"complete");
});
