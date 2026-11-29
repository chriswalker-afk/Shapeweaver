import test from "node:test";
import assert from "node:assert/strict";
import {mountObjectInspector} from "../src/ui/object-inspector.js";
import {GATEHOUSE_PREVIEW} from "../src/levels/gatehouse-preview.js";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
import {ACROSS_THE_BROOK} from "../src/levels/across-the-brook.js";
import {previewTranslation,commitTranslation} from "../src/transformations/translation.js";
import {drawEnchantedObjects,drawObjectOverlay} from "../src/rendering/object-overlay.js";
function element(tag="div"){
  const listeners=new Map(),attributes={};
  return {tag,listeners,attributes,children:[],dataset:{},value:"",hidden:false,disabled:false,
    setAttribute(k,v){attributes[k]=v},append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
    querySelectorAll(){return this.children.flatMap(c=>c.tag==="input"||c.tag==="select"?[c]:c.querySelectorAll())},
    addEventListener(k,v){listeners.set(k,v)},removeEventListener(k,v){if(listeners.get(k)===v)listeners.delete(k)},
    fire(k,e={}){listeners.get(k)?.({preventDefault(){},...e})}};
}
test("inspector supports pointer/list selection, typed preview, stale-preview removal and closing",()=>{
  const ids=["object-panel","object-toggle","object-select","object-spell","object-form","object-fields","object-result","object-references","object-permissions","object-close","object-clear"];
  const els=Object.fromEntries(ids.map(id=>[id,element()]));let changes=0,ui;
  const doc={getElementById:id=>els[id],createElement:tag=>element(tag)};
  ui=mountObjectInspector(doc,GATEHOUSE_PREVIEW,()=>({x:2.5,y:3}),()=>changes++,v=>ui.setActive(v));
  assert.equal(els["object-panel"].hidden,true);
  els["object-toggle"].fire("click");assert.equal(els["object-panel"].hidden,false);
  const camera=createCamera(GATEHOUSE_PREVIEW.bounds,1000,500);
  assert.equal(ui.pick(camera,worldToScreen(camera,{x:4,y:6.8})),true);
  assert.equal(ui.getState().selected,"beam");assert.match(els["object-permissions"].textContent,/Translation/);
  assert.equal(ui.selectType("rotate"),false);
  els["object-spell"].value="translate";els["object-spell"].fire("change");
  const inputs=els["object-fields"].querySelectorAll();inputs.find(i=>i.name==="dx").value="14";inputs.find(i=>i.name==="dy").value="−3.65";
  els["object-form"].fire("submit");assert.equal(ui.getState().preview.ok,true);
  assert.equal(els["object-result"].dataset.state,"clear");
  inputs.find(i=>i.name==="dx").value="13";els["object-fields"].fire("input");assert.equal(ui.getState().preview,null);
  els["object-select"].value="gate";els["object-select"].fire("change");
  assert.equal(ui.getState().selected,"gate");assert.match(els["object-references"].textContent,/H \(31.2, 6\)/);
  els["object-close"].fire("click");assert.equal(ui.getState().active,false);assert.equal(ui.getState().selected,null);assert.equal(els["object-panel"].hidden,true);
  assert.ok(changes>=4);ui.destroy();assert.ok(Object.values(els).every(el=>el.listeners.size===0));
});
test("ghost overlay balances canvas state and draws source and image reference labels",()=>{
  const room=GATEHOUSE_PREVIEW,camera=createCamera(room.bounds,1000,500);
  let depth=0;const labels=[];
  const ctx={save(){depth++},restore(){depth--;assert.ok(depth>=0)},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},closePath(){},stroke(){},fill(){},fillRect(){},arc(){},measureText(t){return {width:t.length*7}},strokeText(){},fillText(t){labels.push(t)},setLineDash(){}};
  const source=room.objects[0],geometry={vertices:source.vertices.map(([x,y])=>[x+14,y-3.65]),points:source.vertices.map(([x,y],i)=>({id:String.fromCharCode(65+i),point:[x+14,y-3.65]}))};
  drawObjectOverlay(ctx,camera,room.bounds,[source],source.id,{ok:true,objectId:source.id,request:{type:"translate",dx:14,dy:-3.65},geometry});
  assert.equal(depth,0);assert.ok(labels.includes("A"));assert.ok(labels.includes("A′"));
});

test("selected shape socket labels appear with source labels, without changing reference coordinates",()=>{
 const room=GATEHOUSE_PREVIEW,camera=createCamera(room.bounds,1000,500);
 let depth=0;const labels=[];
 const ctx={save(){depth++},restore(){depth--;assert.ok(depth>=0)},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},closePath(){},stroke(){},fill(){},fillRect(){},arc(){},measureText(t){return {width:t.length*7}},strokeText(){},fillText(t){labels.push(t)},setLineDash(){}};
 const source=room.objects[0],slot={objectId:source.id,vertices:[[10,3],[12,3],[12,4],[10,4]]};
 const snapshot=JSON.stringify(slot);
 drawObjectOverlay(ctx,camera,room.bounds,[source],source.id,null,{shapeSockets:[slot]});
 assert.equal(depth,0);for(const name of ["A","S1","S2","S3","S4"])assert.ok(labels.includes(name),name);
 assert.equal(JSON.stringify(slot),snapshot);
 labels.length=0;drawObjectOverlay(ctx,camera,room.bounds,[source],null,null,{shapeSockets:[slot]});
 assert.equal(labels.some(l=>l==="S1"),false);
});

test("cast always revalidates the latest player position even before the periodic preview refresh",()=>{
 const ids="object-panel object-toggle object-select object-spell object-form object-fields object-result object-references object-permissions object-close object-clear object-apply object-preview-note spell-palette spell-palette-name spell-palette-close palette-translate palette-reflect palette-rotate palette-enlarge".split(" ");
 const els=Object.fromEntries(ids.map(id=>[id,element()]));let player={x:1.5,y:3},commits=0,ui;
 ui=mountObjectInspector({getElementById:id=>els[id],createElement:tag=>element(tag)},ACROSS_THE_BROOK,()=>player,()=>{},v=>ui.setActive(v),{
  canApply:()=>true,preview:(_,id,raw)=>previewTranslation(ACROSS_THE_BROOK,player,id,raw),
  apply:(_,id,raw)=>{const tx=commitTranslation(ACROSS_THE_BROOK,player,id,raw);if(tx.ok)commits++;return tx;}
 });
 ui.setActive(true,{list:false});ui.selectObject("brook-beam",{direct:true});
 assert.equal(els["spell-palette"].hidden,false);assert.equal(els["object-panel"].hidden,true);
 els["palette-translate"].fire("click",{detail:1});assert.equal(ui.getState().type,"translate");
 for(const field of els["object-fields"].querySelectorAll())field.value=field.name==="dx"?"12":"0";
 els["object-form"].fire("submit");assert.ok(ui.getState().preview.ok);assert.equal(els["object-apply"].disabled,false);
 player={x:6,y:3.5}; // standing on the source beam
 els["object-apply"].fire("click");assert.equal(commits,0);assert.equal(ui.getState().preview.code,"player-supported");assert.equal(els["object-apply"].disabled,true);
 player={x:1.5,y:3};assert.equal(ui.refreshPreview(),true);assert.ok(ui.getState().preview.ok);assert.equal(els["object-apply"].disabled,false);
 assert.equal(ui.refreshPreview(),false);
 ui.setActive(false);assert.equal(els["spell-palette"].hidden,true);assert.equal(ui.refreshPreview(),false);ui.destroy();
});
test("glow renderer preserves canvas state and only names the supplied hovered object",()=>{
 const camera=createCamera(ACROSS_THE_BROOK.bounds,1000,500),object=ACROSS_THE_BROOK.objects[0],labels=[],strokes=[];
 let depth=0;const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},closePath(){},stroke(){strokes.push(this.strokeStyle)},measureText(t){return {width:t.length*7}},strokeText(){},fillText(t){labels.push(t)}};
 drawEnchantedObjects(ctx,camera,ACROSS_THE_BROOK.bounds,[object],null,null);assert.equal(depth,0);assert.equal(strokes.length,3);assert.equal(labels.length,0);
 drawEnchantedObjects(ctx,camera,ACROSS_THE_BROOK.bounds,[object],null,object.id);assert.deepEqual(labels,[object.label]);assert.equal(depth,0);
 const count=strokes.length;drawEnchantedObjects(ctx,camera,ACROSS_THE_BROOK.bounds,[],null,null);assert.equal(strokes.length,count);
});

test("preview handle draft transactions revalidate without changing source or step, and cancel exact raw",()=>{
 const ids=["object-panel","object-toggle","object-select","object-spell","object-form","object-fields","object-result","object-references","object-permissions","object-clear","object-apply"];
 const els=Object.fromEntries(ids.map(id=>[id,element()]));const doc={getElementById:id=>els[id],createElement:tag=>element(tag)};
 let ui,applied=0;
 ui=mountObjectInspector(doc,ACROSS_THE_BROOK,()=>({x:2.5,y:3}),()=>{},v=>ui.setActive(v),{canApply:()=>true,preview:(type,id,raw)=>previewTranslation(ACROSS_THE_BROOK,{x:2.5,y:3},id,raw),apply:()=>{applied++;return {ok:true};}});
 ui.setActive(true);ui.selectObject("brook-beam");ui.selectType("translate");
 ui.showPreview({dx:"12.0",dy:"1.00"});
 const before=JSON.stringify(ui.getState().objects);
 const values=()=>Object.fromEntries(els["object-fields"].querySelectorAll().map(e=>[e.name,e.value]));
 assert.equal(ui.beginPreviewEdit(),true);assert.equal(els["object-apply"].disabled,true);
 assert.equal(ui.movePreviewHandle({x:15,y:3}),true);assert.equal(ui.getState().step,"review");assert.equal(ui.getState().preview.ok,true);
 els["object-apply"].fire("click");assert.equal(applied,0);assert.equal(JSON.stringify(ui.getState().objects),before);
 assert.equal(ui.finishPreviewEdit(true),true);assert.deepEqual(values(),{dx:"12.0",dy:"1.00"});
 assert.equal(ui.beginPreviewEdit(),true);assert.equal(ui.movePreviewHandle({x:15,y:3}),true);
 assert.equal(ui.finishPreviewEdit(false),true);assert.deepEqual(values(),{dx:"12.0",dy:"0"});
 assert.equal(ui.getState().preview.ok,true);assert.equal(JSON.stringify(ui.getState().objects),before);assert.equal(applied,0);
 ui.destroy();
});

test("typed and graphical edits share exact draft history, cancel incomplete values and reset independently of casts",()=>{
 const ids="object-panel object-toggle object-select object-spell object-form object-fields object-result object-references object-permissions object-clear object-apply spell-palette review-edit-vector review-done review-cancel review-undo-edit review-reset-edit review-edit-history review-parameters".split(" ");
 const els=Object.fromEntries(ids.map(id=>[id,element()])),doc={getElementById:id=>els[id],createElement:tag=>element(tag)};
 let ui,applied=0;
 ui=mountObjectInspector(doc,ACROSS_THE_BROOK,()=>({x:2.5,y:3}),()=>{},v=>ui.setActive(v),{canApply:()=>true,preview:(_,id,raw)=>previewTranslation(ACROSS_THE_BROOK,{x:2.5,y:3},id,raw),apply:()=>{applied++;return {ok:true};}});
 ui.setActive(true);ui.selectObject("brook-beam");ui.selectType("translate");ui.showPreview({dx:"12.00",dy:"1.0"});
 const values=()=>Object.fromEntries(els["object-fields"].querySelectorAll().map(e=>[e.name,e.value]));
 const put=(name,value)=>{els["object-fields"].querySelectorAll().find(e=>e.name===name).value=value;els["object-fields"].fire("input");};
 const source=JSON.stringify(ui.getState().objects);
 assert.equal(ui.beginTypedEdit("vector"),true);put("dy","−");
 assert.equal(ui.getState().preview.ok,false);assert.equal(ui.getState().preview.geometry,undefined);assert.equal(els["object-apply"].disabled,true);
 assert.equal(ui.finishTypedEdit(false),false);assert.equal(ui.beginPreviewEdit(),false);
 assert.equal(ui.finishTypedEdit(true),true);assert.deepEqual(values(),{dx:"12.00",dy:"1.0"});assert.equal(ui.getState().previewEdits,0);
 assert.equal(ui.beginTypedEdit("vector"),true);put("dy","0.00");assert.equal(ui.getState().preview.ok,true);
 els["object-apply"].fire("click");assert.equal(applied,0);
 assert.equal(ui.finishTypedEdit(false),true);assert.equal(ui.getState().previewEdits,1);
 // A native change notification from the just-hidden focused field cannot
 // send the player back to the entry step after a successful Done/Enter.
 els["object-fields"].fire("change");assert.equal(ui.getState().step,"review");assert.equal(ui.getState().previewEdits,1);
 assert.equal(ui.beginPreviewEdit(),true);ui.movePreviewHandle({x:15,y:4});ui.movePreviewHandle({x:15,y:5});
 assert.equal(ui.getState().previewEdits,1);assert.equal(ui.finishPreviewEdit(false),true);assert.equal(ui.getState().previewEdits,2);
 assert.equal(ui.undoPreviewEdit(),true);assert.deepEqual(values(),{dx:"12.00",dy:"0.00"});assert.equal(ui.getState().preview.ok,true);
 assert.equal(ui.beginPreviewEdit(),true);ui.movePreviewHandle({x:15,y:4});ui.finishPreviewEdit(true);
 assert.equal(ui.getState().previewEdits,1);assert.deepEqual(values(),{dx:"12.00",dy:"0.00"});
 assert.equal(ui.resetPreviewEdits(),true);assert.deepEqual(values(),{dx:"12.00",dy:"1.0"});assert.equal(ui.getState().previewEdits,0);
 assert.equal(JSON.stringify(ui.getState().objects),source);assert.equal(applied,0);
 ui.beginTypedEdit("vector");put("dy","0.00");ui.finishTypedEdit(false);ui.clearPreview();ui.showPreview({dx:"12.00",dy:"0"});
 assert.equal(ui.getState().previewEdits,2);ui.setActive(false);assert.equal(ui.getState().previewEdits,0);ui.destroy();
});
