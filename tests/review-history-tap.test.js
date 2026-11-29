import test from "node:test";
import assert from "node:assert/strict";
import {mountReviewHistoryTap} from "../src/ui/review-history-tap.js";
function emitter(){const events=new Map();return {events,hidden:false,disabled:false,addEventListener(n,f){events.set(n,f);},removeEventListener(n,f){if(events.get(n)===f)events.delete(n);},fire(n,e={}){events.get(n)?.(e);}};}
function fixture(){
 const document=emitter(),view=emitter(),undo=emitter(),reset=emitter(),actions=[];
 let hit=undo;document.elementFromPoint=()=>hit;
 const mount=mountReviewHistoryTap(document,view,[[undo,()=>actions.push("undo")],[reset,()=>actions.push("reset")]]);
 function event(type,button=undo,props={}){
  const e={pointerType:"touch",isPrimary:true,pointerId:9,button:0,clientX:100,clientY:120,detail:1,...props};
  document.fire(type,e);button.fire(type,e);
 }
 return {document,view,undo,reset,actions,mount,event,hit:b=>{hit=b;}};
}
test("history touch tap works even when Chromium omits the compatibility click",()=>{
 const {event,actions,undo,reset,hit}=fixture();
 event("pointerdown");event("pointerup");assert.deepEqual(actions,["undo"]);
 event("pointerdown");event("pointerup");assert.deepEqual(actions,["undo","undo"]);
 hit(reset);event("pointerdown",reset);event("pointerup",reset);assert.deepEqual(actions,["undo","undo","reset"]);
 undo.fire("click",{pointerType:"mouse",detail:1});undo.fire("click",{detail:0});assert.deepEqual(actions,["undo","undo","reset","undo","undo"]);
});
test("compatibility click cannot double-undo or activate a newly exposed control",()=>{
 const {event,document,undo,actions}=fixture();let suppressed=0;
 event("pointerdown");event("pointerup");
 document.fire("click",{pointerType:"touch",pointerId:9,detail:1,clientX:100,clientY:120,preventDefault(){},stopImmediatePropagation(){suppressed++;}});
 undo.fire("click",{pointerType:"touch",detail:1});
 assert.equal(suppressed,1);assert.deepEqual(actions,["undo"]);
 event("pointerdown");event("pointerup");
 document.fire("click",{detail:1,clientX:100,clientY:120,preventDefault(){},stopImmediatePropagation(){suppressed++;}});
 assert.equal(suppressed,2);
 event("pointerdown");event("pointerup");
 document.fire("pointerdown",{pointerType:"mouse",pointerId:20});
 document.fire("click",{pointerType:"mouse",pointerId:20,detail:1,clientX:100,clientY:120,stopImmediatePropagation(){suppressed++;}});
 assert.equal(suppressed,2);
});
test("movement, scroll cancellation, capture loss, extra fingers, invalid hit, disabled and hidden controls do not change history",()=>{
 const {event,document,view,undo,reset,actions,mount,hit}=fixture();
 for(const kind of ["pointercancel","lostpointercapture"]){event("pointerdown");event(kind);event("pointerup");}
 event("pointerdown");event("pointermove",undo,{clientX:111});event("pointerup");
 event("pointerdown");document.fire("pointerdown",{pointerType:"touch",pointerId:10,isPrimary:false});event("pointerup");
 event("pointerdown");hit(reset);event("pointerup");hit(undo);
 event("pointerdown");undo.disabled=true;event("pointerup");undo.disabled=false;
 event("pointerdown");undo.hidden=true;event("pointerup");undo.hidden=false;
 event("pointerdown");view.fire("blur");event("pointerup");
 assert.deepEqual(actions,[]);mount.destroy();
 assert.equal(document.events.size+view.events.size+undo.events.size+reset.events.size,0);
});
