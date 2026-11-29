import test from "node:test";
import assert from "node:assert/strict";
import {TWO_SMALL_PROBLEMS,SECRET_GARDEN,GARDEN_BRIDGE,GARDEN_SECRET} from "../src/levels/enchanted-gardens.js";
import {MIND_THE_GAP,ABOVE_AND_BELOW,LADDER_SOLUTION,ABOVE_SOLUTION} from "../src/levels/garden-finale.js";
import {LEVELS} from "../src/levels/campaign.js";
import {gardenPolicy} from "../src/levels/scaffold-policy.js";
import {gardenDialogue,gardenProgress,gardenTravel} from "../src/levels/garden-dialogue.js";
import {tutorialSituation,contextualGuide,tutorialHint} from "../src/levels/tutorial-guidance.js";
import {createPhysicsWorld} from "../src/physics/collision.js";
import {createPlayer,stepPlayer} from "../src/physics/platformer.js";
import {commitTranslation} from "../src/transformations/translation.js";
import {commitRotation} from "../src/transformations/rotation.js";
import {commitReflection} from "../src/transformations/reflection.js";
import {commitEnlargement} from "../src/transformations/enlargement.js";
import {createAttemptHistory,recordCast,undoLastCast} from "../src/core/attempt-history.js";
import {completedResult} from "../src/core/level-results.js";
const CASES=[
 [TWO_SMALL_PROBLEMS,GARDEN_BRIDGE,[[215,1,0,0],[120,1,1,0],[650,1,0,0]]],
 [SECRET_GARDEN,GARDEN_SECRET,[[60,1,1,0],[210,1,0,0],[60,1,1,0],[60,0,0,0],[120,1,1,0],[200,1,0,0]]],
 [MIND_THE_GAP,LADDER_SOLUTION,[[295,1,0,0],[60,1,1,0],[60,0,0,0],[40,1,0,0],[1,0,1,0],[300,0,0,1],[1,1,1,0],[300,1,0,0]]],
 [ABOVE_AND_BELOW,ABOVE_SOLUTION,[[142,1,0,0],[90,1,1,0],[20,0,0,0],[90,1,1,0],[450,1,0,0]]]
];
const commits={translate:commitTranslation,rotate:commitRotation,reflect:commitReflection,enlarge:commitEnlargement};
const say=(room,p,inspection=null,hint=null,options={})=>gardenDialogue(room,p,inspection,contextualGuide(room,p,inspection,options),hint);
function cast(room,p,s){const tx=commits[s.type](room,p,s.objectId,s);assert.ok(tx.ok,tx.message);return tx;}
function noAnswer(d,number){
 assert.ok(d);assert.ok(!d.target||d.target.kind==="object");
 assert.doesNotMatch(d.text,/\(\s*-?\d+(\.\d+)?\s*,\s*-?\d+|(?:x|y)\s*=\s*-?\d|(?:90|180|270)°|scale factor\s+\d|Horizontal\s*:\s*\d/i);
 if(number>=7){assert.equal(d.target,null);assert.equal(d.control,null);}
 if(number>=6)assert.equal(d.control,null);
}
test("support fades explicitly and only the Gardens use the new presentation",()=>{
 const policies=CASES.map(([room])=>gardenPolicy(room));
 assert.deepEqual(policies.map(p=>p.name),["Guided application","Prompted reasoning","Strategic prompts","Independent application"]);
 assert.deepEqual(policies.map(p=>[p.objects,p.spell,p.method,p.exact]),[[true,true,true,false],[true,false,true,false],[false,false,false,false],[false,false,false,false]]);
 for(const l of LEVELS.filter(l=>l.chapter!==2))assert.equal(gardenPolicy(l.room),null);
 for(const [room,solution] of CASES){
  const p=createPlayer(createPhysicsWorld(room)),before=JSON.stringify(room);
  noAnswer(say(room,p),room.number);
  for(const s of solution){
   const selected={active:true,selected:s.objectId};
   noAnswer(say(room,p,selected),room.number);
   for(const step of ["vector","centre","angle","direction","mirror","line","factor"]){
    noAnswer(say(room,p,{...selected,type:s.type,step}),room.number);
    noAnswer(say(room,p,{...selected,type:s.type,step,parameterPicking:true}),room.number);
   }
   const review=say(room,p,{...selected,type:s.type,preview:{ok:true}});
   noAnswer(review,room.number);assert.match(review.action,/Does this help/);assert.equal(review.control,null);
   const invalid=say(room,p,{...selected,type:s.type,preview:{ok:false,message:"The image is blocked."}});
   assert.match(invalid.action,/Read the preview feedback below/);
    assert.doesNotMatch(invalid.action,/image is blocked/,"the shelf owns the exact validator reason, not a duplicated dialogue");
  }
  assert.equal(JSON.stringify(room),before);
 }
 assert.equal(say(TWO_SMALL_PROBLEMS,createPlayer(createPhysicsWorld(TWO_SMALL_PROBLEMS)),{active:true,selected:"garden-beam"}).control,"palette-translate");
});
test("explicit hints remain progressive, validated and live after either cast order or undo",()=>{
 for(const [room,solution] of CASES)for(const order of [solution,[...solution].reverse()]){
  let r=room,p=createPlayer(createPhysicsWorld(r)),h=createAttemptHistory();
  for(const s of order){
   const before=JSON.stringify(r),g=tutorialSituation(r,p);
   const stages=Array.from({length:5},(_,i)=>tutorialHint(r,p,i+1,g));
   assert.deepEqual(stages.map(v=>v.label),["Obstacle","Useful object","Transformation","Mathematical reasoning","Worked solution"]);
   assert.match(stages[4].text,/Enter these parameters yourself/);
   assert.equal(say(r,p,null,stages[0]).phase,"garden-hint");
   assert.equal(say(r,p,null,stages[0]).target,null);
   assert.equal(JSON.stringify(r),before);
   const tx=cast(r,p,s);h=recordCast(h,createPhysicsWorld(r),p,null,tx.record);r=tx.room;
   assert.equal(gardenProgress(r).ready,tutorialSituation(r,p).ready);
   noAnswer(say(r,p),room.number);
  }
  assert.equal(gardenProgress(r).ready,true);
  const u=undoLastCast(h,p);assert.ok(u.ok);assert.equal(gardenProgress(u.room).ready,false);noAnswer(say(u.room,u.player),room.number);
 }
});
test("all eight Garden cast-order routes complete and teach physical movement milestones",()=>{
 for(const [room,solution,route] of CASES)for(const order of [solution,[...solution].reverse()]){
  let w=createPhysicsWorld(room),p=createPlayer(w),h=createAttemptHistory();
  for(const s of order){const tx=cast(w.room,p,s);h=recordCast(h,w,p,null,tx.record);w=tx.physics;}
  const phases=new Set();
  for(const [ticks,move,jump,climb] of route){
   for(let i=0;i<ticks&&!p.completed;i++){
    phases.add(gardenTravel(w.room,p).phase);
    p=stepPlayer(w,p,{move,jump:Boolean(jump&&i===0),climb});
   }
  }
  assert.equal(p.completed,true,room.id);assert.equal(p.respawns,0);
  assert.equal(completedResult(w.room,p,h).stars,3);
  const required={5:["brook-approach","brook-jump","brook-cross","portal"],6:["barrel-jump","mushroom-jump","mushroom-spring","mushroom-flight","portal"],7:["crate-jump","crate-top","ladder-climb","ladder-exit"],8:["platform-jump","platform-second-jump","platform-flight","ramp"]}[room.number];
  for(const phase of required)assert.ok(phases.has("garden-travel-"+phase),room.id+" missing "+phase+"; "+[...phases].join(", "));
 }
});
