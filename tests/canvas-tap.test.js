import test from "node:test";
import assert from "node:assert/strict";
import {mountCanvasTap} from "../src/ui/canvas-tap.js";
function emitter(){const events=new Map();return {events,addEventListener(n,f){events.set(n,f)},removeEventListener(n,f){if(events.get(n)===f)events.delete(n)},fire(n,e={}){events.get(n)?.(e)}};}
function fixture(){
 const canvas=emitter(),document=emitter(),view=emitter(),hits=[];let enabled=true,hit=canvas;
 document.elementFromPoint=()=>hit;
 const tap=mountCanvasTap(canvas,document,view,e=>hits.push(e),()=>enabled);
 const touch=(name,props={})=>canvas.fire(name,{pointerType:"touch",pointerId:2,isPrimary:true,button:0,clientX:100,clientY:100,...props});
 return {canvas,document,view,hits,tap,touch,setHit:v=>hit=v,setEnabled:v=>enabled=v};
}
test("primary tap works without a synthesized click and consumes its compatibility click exactly once",()=>{
 const {touch,canvas,hits}=fixture();
 touch("pointerdown");touch("pointerup");assert.equal(hits.length,1);
 touch("click");canvas.fire("click",{sourceCapabilities:{firesTouchEvents:true}});assert.equal(hits.length,1);
 canvas.fire("click",{pointerType:"mouse"});canvas.fire("click",{detail:0});assert.equal(hits.length,3);
 touch("pointerup");assert.equal(hits.length,3);
});
test("touch movement, cancellation, capture loss, secondary fingers and releases over controls never activate",()=>{
 const {touch,document,hits,setHit}=fixture();
 touch("pointerdown");touch("pointermove",{clientX:111});touch("pointerup");assert.equal(hits.length,0);
 for(const name of ["pointercancel","lostpointercapture"]){touch("pointerdown");touch(name);touch("pointerup");}
 touch("pointerdown");document.fire("pointerdown",{pointerType:"touch",isPrimary:false,pointerId:3});touch("pointerup");
 touch("pointerdown",{isPrimary:false});touch("pointerup",{isPrimary:false});
 touch("pointerdown");touch("pointerup",{pointerId:3});setHit({});touch("pointerup");
 assert.equal(hits.length,0);
});
test("disabled room, navigation, blur and destroy cancel pending taps",()=>{
 const {touch,canvas,document,view,tap,hits,setEnabled}=fixture();
 touch("pointerdown");setEnabled(false);touch("pointerup");setEnabled(true);
 touch("pointerdown");view.fire("blur");touch("pointerup");
 touch("pointerdown");document.fire("visibilitychange");touch("pointerup");
 touch("pointerdown");tap.reset();touch("pointerup");assert.equal(hits.length,0);
 tap.destroy();assert.equal(canvas.events.size+document.events.size+view.events.size,0);
});
