import test from "node:test";
import assert from "node:assert/strict";
import {placeDialogue,dialogueBox,dialogueTail,prefersSceneDock,rectOverlap} from "../src/ui/dialogue-layout.js";
const view={width:1200,height:550},size={width:440,height:170};
test("speech fits the scene, avoids player, prop, target and editor",()=>{
 const actor={x:160,y:390},avoid=[{left:145,right:175,top:370,bottom:430},{left:240,right:520,top:300,bottom:350},{left:650,right:950,top:160,bottom:420},{left:350,right:400,top:360,bottom:410}];
 const p=placeDialogue(view,actor,size,avoid);
 assert.ok(p);const b=dialogueBox(p,size);
 assert.ok(b.left>=8&&b.top>=8&&b.right<=view.width-8&&b.bottom<=view.height-8);
 assert.ok(avoid.every(q=>!rectOverlap(b,q,4)));
 assert.match(dialogueTail(p,size,actor),/160 390/);
});
test("moving apprentice retains a usable side and keeps a mathematical target clear",()=>{
 const a={x:450,y:400},obstacle={left:410,right:490,top:385,bottom:440};
 const p=placeDialogue(view,a,size,[obstacle]);assert.ok(p);
 const q=placeDialogue(view,{x:454,y:402},size,[obstacle],p);assert.equal(q.side,p.side);
 const next=placeDialogue(view,a,size,[obstacle,dialogueBox(p,size)],p);
 assert.ok(next);assert.ok(!rectOverlap(dialogueBox(next,size),dialogueBox(p,size),4));
});
test("unavailable floating space falls back, offscreen actors get no false speech tail",()=>{
 assert.equal(placeDialogue({width:390,height:210},{x:10,y:100},size),null);
 assert.equal(placeDialogue(view,{x:30,y:30},size,[{left:0,top:0,right:1200,bottom:550}]),null);
 const p=placeDialogue(view,{x:-100,y:400},size);assert.ok(p);assert.equal(p.visible,false);assert.equal(dialogueTail(p,size,{x:-100,y:400}),"");
 assert.equal(prefersSceneDock(1366,768,16),false);
 assert.equal(prefersSceneDock(844,390,16),true);
 assert.equal(prefersSceneDock(390,844,16),true);
 assert.equal(prefersSceneDock(1366,768,32),true);
});
