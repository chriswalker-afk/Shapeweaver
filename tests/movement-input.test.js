import test from "node:test";
import assert from "node:assert/strict";
import {mountMovementInput,restorePointerGameplayFocus} from "../src/ui/movement-input.js";
import {createFixedLoop} from "../src/core/fixed-loop.js";
function node(dataset={}){
 const listeners=new Map();
 return {dataset,listeners,addEventListener(k,v){listeners.set(k,v)},removeEventListener(k,v){if(listeners.get(k)===v)listeners.delete(k)},
 fire(k,event={}){listeners.get(k)?.({preventDefault(){},...event})}};
}
test("keyboard and simultaneous touch inputs stay independent and clear correctly",()=>{
 const view=node(),doc=node(),left=node({move:"left"}),right=node({move:"right"}),jump=node({move:"jump"});
 doc.querySelectorAll=()=>[left,right,jump];let enabled=true;
 const input=mountMovementInput(doc,view,()=>enabled);
 view.fire("keydown",{code:"ArrowRight"});assert.equal(input.sample().move,1);
 right.fire("pointerdown",{pointerId:1,button:0});
 jump.fire("pointerdown",{pointerId:2,button:0});
 assert.deepEqual(input.sample(),{move:1,climb:0,jump:true});
 assert.equal(input.sample().jump,false);
 view.fire("keyup",{code:"ArrowRight"});assert.equal(input.sample().move,1);
 right.fire("pointercancel",{pointerId:1});assert.equal(input.sample().move,0);
 jump.fire("pointerup",{pointerId:2});assert.equal(input.pressed("jump"),false);
 view.fire("keydown",{code:"Space",repeat:true});assert.equal(input.sample().jump,false);
 view.fire("keydown",{code:"KeyA",target:{closest:s=>s.includes("input")}});assert.equal(input.sample().move,0);
 left.fire("pointerdown",{pointerId:3,button:0});assert.equal(input.sample().move,-1);
 view.fire("blur");assert.equal(input.sample().move,0);
 view.fire("keydown",{code:"KeyD"});assert.equal(input.sample().move,1);
 doc.fire("focusin",{target:{closest:()=>true}});assert.equal(input.sample().move,0);
 right.fire("pointerdown",{pointerId:4,button:0});view.fire("keydown",{code:"KeyD"});
 doc.fire("focusin",{target:{closest:()=>true}});assert.equal(input.sample().move,1,"typing does not release independent touch input");
 right.fire("pointerup",{pointerId:4});assert.equal(input.sample().move,0);
 enabled=false;view.fire("keydown",{code:"KeyD"});assert.equal(input.sample().move,0);
 input.destroy();assert.ok([view,doc,left,right,jump].every(n=>n.listeners.size===0));
});
test("fixed loop accumulates render-independent updates, caps catch-up and cancels",()=>{
 let id=0,updates=0,draws=0;const callbacks=new Map();
 const view={requestAnimationFrame(fn){callbacks.set(++id,fn);return id},cancelAnimationFrame(i){callbacks.delete(i)}};
 const loop=createFixedLoop(view,()=>updates++,()=>draws++);
 function frame(t){const [key,fn]=callbacks.entries().next().value;callbacks.delete(key);fn(t);}
 loop.start();frame(0);frame(1000/60);assert.equal(updates,2);assert.equal(draws,2);
 frame(1000);assert.equal(updates,14);
 loop.stop();assert.equal(callbacks.size,0);assert.equal(loop.running,false);
 loop.start();frame(5000);assert.equal(updates,14);loop.stop();
});

test("pointer HUD buttons give Space back to gameplay without stealing keyboard or editor focus",()=>{
 let focused=0,excluded=false;
 const canvas={focus(options){assert.deepEqual(options,{preventScroll:true});focused++;doc.activeElement=canvas;}};
 const button={closest(){return excluded?button:null}},target={closest:s=>s==="button"?button:null},root={contains:e=>e===button};
 const doc={activeElement:button};
 const pointer={detail:1,target},keyboard={detail:0,target};
 assert.equal(restorePointerGameplayFocus(pointer,doc,canvas,root,true),true);
 assert.equal(focused,1);
 doc.activeElement=button;assert.equal(restorePointerGameplayFocus(keyboard,doc,canvas,root,true),false);
 doc.activeElement={};assert.equal(restorePointerGameplayFocus(pointer,doc,canvas,root,true),false);
 doc.activeElement=button;excluded=true;assert.equal(restorePointerGameplayFocus(pointer,doc,canvas,root,true),false);
 excluded=false;assert.equal(restorePointerGameplayFocus(pointer,doc,canvas,root,false),false);
 const view=node(),d=node();d.querySelectorAll=()=>[];
 const input=mountMovementInput(d,view,()=>true);
 restorePointerGameplayFocus(pointer,doc,canvas,root,true);
 let prevented=0;view.fire("keydown",{code:"Space",target:canvas,preventDefault(){prevented++;}});
 assert.equal(input.sample().jump,true);assert.equal(prevented,1);
 view.fire("keyup",{code:"Space"});
 view.fire("keydown",{code:"Space",target:{closest:s=>s.includes("button")}});
 assert.equal(input.sample().jump,false);
 view.fire("keydown",{code:"Space",target:{closest:s=>s.includes("input")}});
 assert.equal(input.sample().jump,false);input.destroy();
});
test("fixed loop passes bounded interpolation fraction without changing physics update counts",()=>{
 let cb,updates=0;const fractions=[];
 const view={requestAnimationFrame(fn){cb=fn;return 1},cancelAnimationFrame(){}};
 const loop=createFixedLoop(view,()=>updates++,alpha=>fractions.push(alpha));
 loop.start();cb(0);cb(1000/240);assert.equal(updates,0);assert.ok(Math.abs(fractions.at(-1)-.5)<1e-7);
 cb(1000/120);assert.equal(updates,1);assert.ok(fractions.at(-1)<1e-7);
 cb(10000);assert.equal(updates,13);assert.ok(fractions.every(x=>x>=0&&x<=1));loop.stop();
});
