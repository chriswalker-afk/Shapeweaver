import test from "node:test";
import assert from "node:assert/strict";
import {PRACTICE_STATIONS,DEFAULT_PRACTICE,availableRoomSpells,practiceFeatures} from "../src/levels/practice-room.js";
import {LEVELS} from "../src/levels/campaign.js";
import {validateRoom} from "../src/levels/gatehouse-preview.js";
import {createPhysicsWorld} from "../src/physics/collision.js";
import {createPlayer,stepPlayer} from "../src/physics/platformer.js";
import {tutorialSituation} from "../src/levels/tutorial-guidance.js";
import {createAttemptHistory} from "../src/core/attempt-history.js";
import {completedResult} from "../src/core/level-results.js";
import {selectableObjects} from "../src/core/object-engine.js";
import {practiceCases,commits,rawFor} from "../tools/practice-room-fixtures.mjs";
test("Practice Room has its own identity, all four spells, and full campaign mechanic coverage",()=>{
 const campaign=JSON.stringify(LEVELS),features=new Set(PRACTICE_STATIONS.flatMap(s=>practiceFeatures(s.room)));
 for(const l of LEVELS)for(const f of practiceFeatures(l.room))assert.ok(features.has(f),"Missing "+f);
 assert.equal(new Set(PRACTICE_STATIONS.map(s=>s.room.id)).size,PRACTICE_STATIONS.length);
 assert.deepEqual(availableRoomSpells(DEFAULT_PRACTICE.room),["translate","rotate","enlarge","reflect"]);
 for(const s of PRACTICE_STATIONS){assert.equal(s.room.title,"Practice Room");assert.equal(s.room.tutorial,undefined);assert.equal(s.room.number,undefined);assert.equal(tutorialSituation(s.room),null);assert.equal(validateRoom(s.room),s.room);assert.ok(selectableObjects(s.room).length>0);assert.equal(completedResult(s.room,{completed:true},createAttemptHistory()),null);}
 assert.equal(JSON.stringify(LEVELS),campaign);
});
test("every station's actual objects can be transformed through genuine full-path commits",()=>{
 for(const s of practiceCases){
  let room=s.room;const before=JSON.stringify(room),seen=new Set();
  for(const cast of s.casts){
   const tx=commits[cast.type](room,null,cast.objectId,rawFor(cast));
   assert.equal(tx.ok,true,s.id+" "+cast.objectId+" "+JSON.stringify(tx));
   assert.equal(tx.room.practice.station,s.id);assert.equal(tx.room.tutorial,undefined);
   assert.notDeepEqual(tx.room.objects,room.objects);room=tx.room;seen.add(cast.objectId);
  }
  for(const o of selectableObjects(s.room))assert.ok(seen.has(o.id),s.id+" lacks a committed exercise for "+o.id);
  assert.equal(JSON.stringify(s.room),before);
 }
});
test("walking into a practice portal does not freeze movement or award a result",()=>{
 const room=DEFAULT_PRACTICE.room,world=createPhysicsWorld(room),p=createPlayer(world);
 const at={...p,x:room.exit.x,y:room.exit.y,grounded:true};
 const next=stepPlayer(world,at,{});assert.equal(next.completed,false);assert.notEqual(next.event,"exit");
});
