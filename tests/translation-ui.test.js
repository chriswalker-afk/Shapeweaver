import test from "node:test";
import assert from "node:assert/strict";
import {mountRoomPreview} from "../src/ui/room-preview.js";
import {startApp} from "../src/main.js";
import {worldToScreen} from "../src/rendering/camera.js";
function node(tag="div"){
 const listeners=new Map(),attributes={};
 return {tag,listeners,attributes,children:[],dataset:{},style:{setProperty(k,v){attributes[k]=v}},value:"",hidden:false,disabled:false,
  setAttribute(k,v){attributes[k]=v},append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
  querySelectorAll(){return this.children.flatMap(c=>c.tag==="input"||c.tag==="select"?[c]:c.querySelectorAll())},
  addEventListener(k,v){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(v)},removeEventListener(k,v){const set=listeners.get(k);set?.delete(v);if(!set?.size)listeners.delete(k)},
  fire(k,event={}){for(const fn of [...(listeners.get(k)??[])])fn({preventDefault(){},...event})},focus(){this.focused=true}};
}
function fixture(reduce,withApp=false,modal=false){
 const ids="room-canvas room-stage room-status quick-camera focus-toggle motion-toggle sound-toggle object-locate object-image room-tools-toggle room-secondary-tools climb-controls coordinate-close play-status room-heading room-chapter movement-controls spell-palette spell-palette-name spell-palette-close spell-drag spell-back spell-minimize spell-current-icon spell-card-content spell-palette-options spell-palette-note spell-object-list spell-step-heading spell-step-title spell-step-count spell-step-values spell-pick-controls spell-angle-group spell-direction-group spell-action-bar spell-action-footer spell-extra spell-extra-label spell-review-dock spell-review-feedback spell-review-views spell-review-vector spell-vector-x spell-vector-y review-both review-source review-image review-full spell-reposition spell-graphical-tools spell-pick spell-pick-label spell-pick-help spell-snap spell-pick-indicator spell-details-title spell-rotation-buttons spell-mirror-buttons spell-mirror-x spell-mirror-y spell-mirror-positive spell-mirror-negative spell-linked-mirror spell-scale-buttons spell-scale-range spell-factor-half spell-factor-three-halves spell-factor-two spell-factor-three spell-angle-90 spell-angle-180 spell-angle-270 spell-direction-clockwise spell-direction-anticlockwise palette-translate palette-reflect palette-rotate palette-enlarge camera-overview camera-inspect camera-left camera-right camera-up camera-down camera-zoom-in camera-zoom-out grid-toggle axes-toggle pick-toggle coordinate-panel coordinate-snap coordinate-x coordinate-y coordinate-form coordinate-result coordinate-clear object-panel object-toggle object-select object-spell object-form object-fields object-result object-references object-permissions object-close object-clear object-apply object-preview-note object-preview spell-preview-state spell-summary tutorial-tools tutorial-guide tutorial-hint tutorial-guidance-toggle tutorial-hint-panel tutorial-hint-title tutorial-hint-text tutorial-hint-previous tutorial-hint-next tutorial-hint-close tutorial-moves reset-practice undo-cast return-safety recovery-count world app-status title-view spellbook-view title-art room-view spell-name spell-description spell-example spell-image spell-detail translation-vector open-spellbook close-spellbook spellbook-heading open-room open-continue open-home continue-detail continue-note home-progress-text home-stars-text home-progress-bar close-room results-view results-heading results-level results-stars results-message results-stats results-thresholds results-best results-history results-empty results-replay results-next results-title".split(" ");
 const els=Object.fromEntries(ids.map(id=>[id,node()])),rect={left:0,top:0,width:1000,height:500};
 // Fake DOM omits palette layout measurement; real browser tests check positions.
 els["spell-palette"].offsetWidth=350;els["spell-palette"].offsetHeight=130;
 els["room-stage"].offsetLeft=0;els["room-stage"].offsetTop=0;
 const ctx={save(){},restore(){},setTransform(){},createLinearGradient(){return{addColorStop(){}}},createRadialGradient(){return{addColorStop(){}}},
 fillRect(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},clip(){},rect(){},translate(){},rotate(){},ellipse(){},arc(){},strokeRect(){},quadraticCurveTo(){},strokeText(){},fillText(){},measureText(s){return{width:s.length*7}},setLineDash(){}};
 els["room-canvas"].getContext=()=>ctx;els["room-canvas"].getBoundingClientRect=()=>rect;els["room-stage"].getBoundingClientRect=()=>rect;
 if(modal){
  for(const id of ["room-reset-dialog","room-reset-cancel","room-reset-confirm"])els[id]=node();
  const dialog=els["room-reset-dialog"];dialog.open=false;dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 }
 const view=node();view.Image=class{};view.devicePixelRatio=1;view.matchMedia=()=>({matches:reduce});
 let time=0,id=0;const callbacks=new Map();
 view.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id};view.cancelAnimationFrame=i=>callbacks.delete(i);
 function frame(n=1){for(let i=0;i<n;i++){time+=1000/60;for(const [key,fn] of [...callbacks]){callbacks.delete(key);fn(time);}}}
 const document={...node(),getElementById:id=>els[id],createElement:tag=>node(tag),querySelector:()=>els["room-stage"],querySelectorAll:()=>[]};
 els.world.getContext=()=>ctx;els["results-view"].hidden=true;els["room-view"].hidden=true;els["spellbook-view"].hidden=true;
 const saved=new Map();view.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 const app=withApp?startApp(document,view):null;
 const controller=app?.room??mountRoomPreview(document,view);
 return {els,view,controller,frame,app,saved};
}
function previewFields(c,els){return c.inspector.showPreview(Object.fromEntries(els["object-fields"].querySelectorAll().map(e=>[e.name,e.value])));}
test("first tutorial selection, actual Apply, animation locks, reset, and separate practice",()=>{
 for(const reduce of [false,true]){
  const {els,view,controller:c,frame}=fixture(reduce),click=id=>els[id].fire("click");
  c.setLevel("level1");c.setActive(true);assert.equal(c.room.id,"gatehouse-01");assert.equal(els["tutorial-tools"].hidden,false);
  assert.match(els["tutorial-guide"].textContent,/cross the brook.*timber beam/);
  click("tutorial-hint");for(let i=0;i<3;i++)click("tutorial-hint-next");assert.match(els["tutorial-hint-text"].textContent,/3, 3/);click("tutorial-hint-close");
  click("object-toggle");const p=worldToScreen(c.getCamera(),{x:5,y:3.2});
  els["room-canvas"].fire("click",{clientX:p.x,clientY:p.y});
  assert.equal(c.inspector.getState().selected,"brook-beam");
  els["object-spell"].value="translate";els["object-spell"].fire("change");
  const fields=els["object-fields"].querySelectorAll(),dx=fields.find(x=>x.name==="dx"),dy=fields.find(x=>x.name==="dy");
  dx.value="12";dy.value="1";previewFields(c,els);assert.equal(els["object-apply"].disabled,true);
  click("object-apply");assert.equal(c.getRecords().length,0);
  dy.value="0";previewFields(c,els);assert.equal(els["object-apply"].disabled,false);
  dx.value="13";click("object-apply");assert.equal(c.getRecords().length,0);assert.equal(c.inspector.getState().preview.request.dx,13);
  dx.value="12";els["object-fields"].fire("input");assert.equal(els["object-apply"].disabled,true);
  previewFields(c,els);click("object-apply");
  assert.equal(c.getRecords().length,1);assert.equal(c.room.objects[0].vertices[0][0],15);assert.equal(els["object-panel"].hidden,true);
  assert.equal(els["object-toggle"].disabled,!reduce);
  if(!reduce){assert.equal(c.setObjectMode(true),false);assert.equal(c.setPicking(true),false);}
  frame(45);assert.equal(els["object-toggle"].disabled,false);assert.equal(c.getPlayer().x,1.5);
  assert.equal(els["tutorial-moves"].textContent,"Moves: 1");
  // Complete the entire lesson with real movement input in the deterministic
  // fixed-step fixture, with both normal and reduced motion.
  assert.match(els["tutorial-guide"].textContent,/approach the beam/);
  view.fire("keydown",{code:"ArrowRight"});frame(108);
  assert.match(els["tutorial-guide"].textContent,/tap Jump/);
  view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});
  frame(200);view.fire("keyup",{code:"ArrowRight"});
  assert.equal(c.getPlayer().completed,true);assert.equal(c.getPlayer().respawns,0);
  assert.match(els["tutorial-guide"].textContent,/using 1 translation/);
  click("reset-practice");assert.equal(c.room.objects[0].vertices[0][0],3);assert.equal(c.getRecords().length,0);assert.equal(c.getPlayer().completed,false);
  c.setActive(false);c.setLevel("room");assert.equal(c.room.id,"practice-basics");assert.equal(els["tutorial-tools"].hidden,false);assert.equal(els["tutorial-hint"].hidden,true);
  c.setActive(true);click("object-toggle");c.inspector.selectObject("practice-crate");c.inspector.selectType("translate");c.inspector.showPreview({dx:2,dy:0});
  assert.equal(els["object-apply"].hidden,false);assert.equal(els["object-apply"].disabled,false);assert.equal(c.getRecords().length,0);
  click("object-apply");frame(45);assert.equal(c.room.objects.find(o=>o.id==="practice-crate").vertices[0][0],7);assert.equal(c.getRecords().length,1);assert.equal(c.getResult(),null);assert.equal(c.getPlayer().completed,false);c.destroy();
 }
});

test("second tutorial validates angle, direction and exact centre; applies, animates and traverses",()=>{
 for(const reduce of [false,true]){
  const {els,view,controller:c,frame}=fixture(reduce),click=id=>els[id].fire("click");
  c.setLevel("level2");c.setActive(true);assert.equal(c.room.id,"gatehouse-02");
  assert.match(els["room-chapter"].textContent,/Level 2.*Rotation/);
  assert.match(els["tutorial-guide"].textContent,/gate is blocking me.*hinged gate/);
  click("tutorial-hint");for(let i=0;i<3;i++)click("tutorial-hint-next");assert.match(els["tutorial-hint-text"].textContent,/14, 8/);click("tutorial-hint-close");
  click("object-toggle");const p=worldToScreen(c.getCamera(),{x:14.25,y:5});
  els["room-canvas"].fire("click",{clientX:p.x,clientY:p.y});
  assert.equal(c.inspector.getState().selected,"stubborn-gate");assert.equal(c.inspector.selectType("translate"),false);
  els["object-spell"].value="rotate";els["object-spell"].fire("change");
  const fields=Object.fromEntries(els["object-fields"].querySelectorAll().map(x=>[x.name,x]));
  fields.angle.value="90";fields.direction.value="anticlockwise";fields.cx.value="14";fields.cy.value="7";
  previewFields(c,els);assert.equal(c.inspector.getState().preview.code,"hinge");assert.equal(els["object-apply"].disabled,true);
  fields.cy.value="8";fields.direction.value="clockwise";previewFields(c,els);
  assert.equal(c.inspector.getState().preview.code,"path-solid");assert.equal(els["object-apply"].disabled,true);
  click("object-apply");assert.equal(c.getRecords().length,0);
  fields.direction.value="anticlockwise";previewFields(c,els);assert.equal(els["object-apply"].disabled,false);
  assert.equal(els["object-apply"].textContent,"Apply");assert.equal(els["object-apply"].attributes["aria-label"],"Apply rotation");
  fields.angle.value="270";click("object-apply");assert.equal(c.getRecords().length,0);assert.equal(els["object-apply"].disabled,true);
  fields.angle.value="90";previewFields(c,els);click("object-apply");
  assert.equal(c.getRecords().length,1);assert.deepEqual(c.getRecords()[0],{objectId:"stubborn-gate",type:"rotate",angle:90,direction:"anticlockwise",centre:[14,8]});
  assert.deepEqual(c.room.objects[0].vertices[0],[19,8]);assert.equal(els["object-panel"].hidden,true);
  assert.equal(els["object-toggle"].disabled,!reduce);
  if(!reduce){assert.equal(c.setObjectMode(true),false);assert.equal(c.setPicking(true),false);}
  frame(50);assert.equal(els["object-toggle"].disabled,false);assert.equal(c.getPlayer().x,2);
  view.fire("keydown",{code:"ArrowRight"});frame(300);view.fire("keyup",{code:"ArrowRight"});
  assert.equal(c.getPlayer().completed,true);assert.equal(c.getPlayer().respawns,0);
  assert.match(els["tutorial-guide"].textContent,/using 1 rotation/);
  click("reset-practice");assert.deepEqual(c.room.objects[0].vertices[0],[14,3]);assert.equal(c.getRecords().length,0);assert.equal(c.getPlayer().completed,false);
  c.setLevel("level1");assert.equal(c.room.id,"gatehouse-01");assert.match(els["room-chapter"].textContent,/Level 1.*Translation/);
  c.setLevel("room");assert.equal(els["tutorial-tools"].hidden,false);assert.equal(els["tutorial-hint"].hidden,true);click("object-toggle");c.inspector.selectObject("practice-turn");c.inspector.selectType("rotate");
  c.inspector.showPreview({angle:90,direction:"anticlockwise",cx:12,cy:7});assert.equal(els["object-apply"].hidden,false);assert.equal(els["object-apply"].disabled,false);
  click("object-apply");frame(50);assert.equal(c.getRecords().length,1);assert.deepEqual(c.room.objects.find(o=>o.id==="practice-turn").vertices,[[12,7],[12,10],[10,10]]);assert.equal(c.getResult(),null);
  c.destroy();
 }
});

test("third tutorial requires explicit positive factor and centre, previews, applies and traverses",()=>{
 for(const reduce of [false,true]){
  const {els,view,controller:c,frame}=fixture(reduce),click=id=>els[id].fire("click");
  c.setLevel("level3");c.setActive(true);assert.equal(c.room.id,"gatehouse-03");
  assert.match(els["room-chapter"].textContent,/Level 3.*Enlargement/);
  assert.match(els["tutorial-guide"].textContent,/reach that ledge.*cheese wedge/);
  click("tutorial-hint");for(let i=0;i<3;i++)click("tutorial-hint-next");assert.match(els["tutorial-hint-text"].textContent,/3 units high/);click("tutorial-hint-close");
  click("object-toggle");const p=worldToScreen(c.getCamera(),{x:24,y:4});
  els["room-canvas"].fire("click",{clientX:p.x,clientY:p.y});
  assert.equal(c.inspector.getState().selected,"cheesy-wedge");assert.equal(c.inspector.selectType("rotate"),false);
  els["object-spell"].value="enlarge";els["object-spell"].fire("change");
  const fields=Object.fromEntries(els["object-fields"].querySelectorAll().map(x=>[x.name,x]));
  fields.factor.value="3";fields.cx.value="25";fields.cy.value="";
  previewFields(c,els);assert.equal(c.inspector.getState().preview.code,"parameters");assert.equal(els["object-apply"].disabled,true);
  fields.cy.value="3";fields.factor.value="4";previewFields(c,els);
  assert.equal(c.inspector.getState().preview.code,"scale-limit");assert.equal(els["object-apply"].disabled,true);
  fields.factor.value="3";previewFields(c,els);assert.equal(els["object-apply"].disabled,false);
  assert.equal(els["object-apply"].textContent,"Apply");assert.equal(els["object-apply"].attributes["aria-label"],"Apply enlargement");
  fields.factor.value="2";click("object-apply");assert.equal(c.getRecords().length,0);assert.equal(c.inspector.getState().preview.request.factor,2);
  fields.factor.value="3";els["object-fields"].fire("input");assert.equal(els["object-apply"].disabled,true);
  previewFields(c,els);click("object-apply");
  assert.deepEqual(c.getRecords(),[{objectId:"cheesy-wedge",type:"enlarge",factor:3,centre:[25,3]}]);
  assert.deepEqual(c.room.objects[0].vertices,[[7,3],[25,3],[25,12]]);
  assert.equal(els["object-toggle"].disabled,!reduce);
  if(!reduce){assert.equal(c.setObjectMode(true),false);assert.equal(c.setPicking(true),false);}
  frame(55);assert.equal(els["object-toggle"].disabled,false);assert.equal(c.getPlayer().x,2);
  view.fire("keydown",{code:"ArrowRight"});frame(460);view.fire("keyup",{code:"ArrowRight"});
  assert.equal(c.getPlayer().completed,true);assert.equal(c.getPlayer().respawns,0);
  assert.match(els["tutorial-guide"].textContent,/using 1 enlargement/);
  click("reset-practice");assert.deepEqual(c.room.objects[0].vertices,[[19,3],[25,3],[25,6]]);assert.equal(c.getRecords().length,0);assert.equal(c.getPlayer().completed,false);
  c.setLevel("level2");assert.match(els["room-chapter"].textContent,/Level 2.*Rotation/);
  c.setLevel("room");click("object-toggle");c.inspector.selectObject("wedge");c.inspector.selectType("enlarge");
  c.inspector.showPreview({factor:1.5,cx:4,cy:3});assert.equal(els["object-apply"].hidden,true);c.destroy();
 }
});

test("fourth tutorial validates mirror equation, commits a magical transfer and completes two jumps",()=>{
 for(const reduce of [false,true]){
  const {els,view,controller:c,frame}=fixture(reduce),click=id=>els[id].fire("click");
  c.setLevel("level4");c.setActive(true);assert.equal(c.room.id,"gatehouse-04");
  assert.match(els["room-chapter"].textContent,/Level 4.*Reflection/);
  assert.match(els["tutorial-guide"].textContent,/barrel is trapped.*glowing barrel/);
  click("tutorial-hint");for(let i=0;i<3;i++)click("tutorial-hint-next");assert.match(els["tutorial-hint-text"].textContent,/midpoint/);click("tutorial-hint-close");
  click("object-toggle");const p=worldToScreen(c.getCamera(),{x:4.5,y:4.2});
  els["room-canvas"].fire("click",{clientX:p.x,clientY:p.y});
  assert.equal(c.inspector.getState().selected,"missing-barrel");assert.equal(c.inspector.selectType("translate"),false);
  els["object-spell"].value="reflect";els["object-spell"].fire("change");
  const field=els["object-fields"].querySelectorAll().find(x=>x.name==="line");
  field.value="x=2x";previewFields(c,els);assert.equal(c.inspector.getState().preview.code,"parameters");
  assert.equal(els["object-apply"].disabled,true);
  field.value="x=6";previewFields(c,els);assert.equal(c.inspector.getState().preview.code,"solid-overlap");
  assert.equal(els["object-apply"].disabled,true);
  field.value="x = 15";previewFields(c,els);assert.equal(els["object-apply"].disabled,false);
  assert.equal(els["object-apply"].textContent,"Apply");assert.equal(els["object-apply"].attributes["aria-label"],"Apply reflection");
  field.value="x=14.5";click("object-apply");assert.equal(c.getRecords().length,0);
  assert.equal(c.inspector.getState().preview.request.line.value,14.5);
  field.value="x=15";els["object-fields"].fire("input");assert.equal(els["object-apply"].disabled,true);
  previewFields(c,els);click("object-apply");
  assert.deepEqual(c.getRecords(),[{objectId:"missing-barrel",type:"reflect",line:"x = 15"}]);
  assert.deepEqual(c.room.objects[0].vertices,[[27,5.5],[24,5.5],[24,3],[27,3]]);
  assert.deepEqual(c.room.objects[0].vertexIds,["D","C","B","A"]);
  assert.equal(els["object-toggle"].disabled,!reduce);
  if(!reduce){assert.equal(c.setObjectMode(true),false);assert.equal(c.setPicking(true),false);}
  frame(55);assert.equal(els["object-toggle"].disabled,false);assert.equal(c.getPlayer().x,10);
  // Each animation frame advances two physics ticks after the initial frame.
  // An exact odd-tick approach isn't necessary: the jump window is forgiving.
  const down=code=>view.fire("keydown",{code}),up=code=>view.fire("keyup",{code});
  down("ArrowRight");frame(88);down("Space");frame(30);up("Space");up("ArrowRight");frame(20);
  assert.equal(c.getPlayer().grounded,true);assert.ok(Math.abs(c.getPlayer().y-5.5)<.04);
  down("ArrowRight");down("Space");frame(28);up("Space");frame(72);up("ArrowRight");
  assert.equal(c.getPlayer().completed,true);assert.equal(c.getPlayer().respawns,0);
  assert.match(els["tutorial-guide"].textContent,/using 1 reflection/);
  click("reset-practice");assert.deepEqual(c.room.objects[0].vertices,[[3,3],[6,3],[6,5.5],[3,5.5]]);
  assert.equal(c.room.objects[0].vertexIds,undefined);assert.equal(c.getRecords().length,0);
  c.setLevel("level3");assert.match(els["room-chapter"].textContent,/Level 3.*Enlargement/);
  c.setLevel("room");click("object-toggle");c.inspector.selectObject("wedge");c.inspector.selectType("reflect");
  c.inspector.showPreview({line:"x=5.2"});assert.equal(els["object-apply"].hidden,true);
  c.destroy();
 }
});

function cast(f,id,type,raw){
 const {els,controller:c}=f;
 if(!c.inspector.getState().active)els["object-toggle"].fire("click");
 assert.equal(c.inspector.selectObject(id),true);
 assert.equal(c.inspector.selectType(type),true);
 for(const field of els["object-fields"].querySelectorAll())field.value=String(raw[field.name]??"");
 previewFields(c,els);
 const preview=c.inspector.getState().preview;
 if(preview.ok)els["object-apply"].fire("click");
 return preview;
}
test("undo in all four tutorials restores exact geometry and stable reference IDs; move stays charged",()=>{
 const cases=[
  ["level1","brook-beam","translate",{dx:12,dy:0}],
  ["level2","stubborn-gate","rotate",{angle:90,direction:"anticlockwise",cx:14,cy:8}],
  ["level3","cheesy-wedge","enlarge",{factor:3,cx:25,cy:3}],
  ["level4","missing-barrel","reflect",{line:"x=15"}]
 ];
 for(const [level,id,type,raw] of cases){
  const f=fixture(true),{controller:c,els}=f;
  c.setLevel(level);c.setActive(true);
  const original=c.room,spawn=c.getPlayer();
  assert.equal(els["undo-cast"].disabled,true);
  assert.equal(cast(f,id,type,raw).ok,true);assert.notEqual(c.room,original);
  assert.equal(els["undo-cast"].disabled,false);
  // A stale inspection preview must disappear on undo.
  c.setObjectMode(true);c.inspector.selectObject(id);c.inspector.selectType(type);c.inspector.showPreview(raw);
  els["undo-cast"].fire("click");
  assert.equal(c.room,original);assert.equal(c.getPlayer().x,spawn.x);assert.equal(c.getPlayer().y,spawn.y);
  assert.equal(c.inspector.getState().preview,null);assert.equal(els["object-panel"].hidden,true);
  assert.equal(c.getAttemptSummary().moves,1);assert.equal(c.getAttemptSummary().undos,1);assert.equal(c.getAttemptSummary().activeMoves,0);
  assert.equal(c.getAttemptSummary().entries[0].undone,true);assert.equal(c.getRecords().length,1);
  assert.equal(els["tutorial-moves"].textContent,"Moves: 1");assert.match(els["play-status"].textContent,/still counts/);
  assert.equal(els["undo-cast"].disabled,true);assert.equal(c.undoCast(),false);
  assert.equal(cast(f,id,type,raw).ok,true);assert.equal(c.getAttemptSummary().moves,2);
  els["reset-practice"].fire("click");
  assert.equal(c.room,original);assert.deepEqual(c.getAttemptSummary(),{moves:0,undos:0,activeMoves:0,respawns:0,entries:[]});
  c.destroy();
 }
});
test("manual return keeps transformations, invalid preview is free, multiple undos are LIFO",()=>{
 const f=fixture(true),{controller:c,els,view,frame}=f;
 c.setLevel("level1");c.setActive(true);
 const initial=c.room;
 assert.equal(cast(f,"brook-beam","translate",{dx:2,dy:0}).ok,true);
 const intermediate=c.room;
 assert.equal(cast(f,"brook-beam","translate",{dx:10,dy:0}).ok,true);
 const bridged=c.room;
 view.fire("keydown",{code:"ArrowRight"});frame(30);
 assert.ok(c.getPlayer().x>1.5);
 els["return-safety"].fire("click");
 assert.equal(c.room,bridged);assert.equal(c.getPlayer().x,1.5);assert.equal(c.getAttemptSummary().respawns,1);
 frame(20);assert.equal(c.getPlayer().x,1.5); // held key was cleared
 assert.equal(cast(f,"brook-beam","translate",{dx:100,dy:0}).ok,false);
 assert.match(els["object-result"].textContent,/No move used/);
 assert.equal(c.getAttemptSummary().moves,2);assert.equal(c.room,bridged);
 assert.equal(c.undoCast(),true);assert.equal(c.room,intermediate);
 assert.equal(c.undoCast(),true);assert.equal(c.room,initial);
 assert.deepEqual(c.getAttemptSummary().entries.map(e=>e.undone),[true,true]);
 assert.equal(c.getAttemptSummary().respawns,1);assert.equal(c.getAttemptSummary().moves,2);
 assert.equal(c.undoCast(),false);
 c.setLevel("room");assert.equal(c.getAttemptSummary().moves,0);assert.equal(els["undo-cast"].disabled,true);
 assert.equal(c.recoverPlayer(),true);assert.equal(c.getAttemptSummary().respawns,1);
 c.destroy();
});
test("recovery controls lock during animation; reset cancels animation and clears history",()=>{
 const f=fixture(false),{controller:c,els,frame}=f;
 c.setLevel("level3");c.setActive(true);
 assert.equal(cast(f,"cheesy-wedge","enlarge",{factor:3,cx:25,cy:3}).ok,true);
 assert.equal(els["undo-cast"].disabled,true);assert.equal(els["return-safety"].disabled,true);
 assert.equal(c.undoCast(),false);assert.equal(c.recoverPlayer(),false);
 els["reset-practice"].fire("click");frame(70);
 assert.equal(c.getAttemptSummary().moves,0);assert.equal(c.room.objects[0].vertices[0][0],19);
 assert.equal(els["object-toggle"].disabled,false);assert.equal(els["return-safety"].disabled,false);
 c.destroy();
});
test("after portal completion, undo and return cannot alter the finished result",()=>{
 const f=fixture(true),{controller:c,els,view,frame}=f;c.setLevel("level2");c.setActive(true);
 assert.equal(cast(f,"stubborn-gate","rotate",{angle:90,direction:"anticlockwise",cx:14,cy:8}).ok,true);
 view.fire("keydown",{code:"ArrowRight"});frame(300);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(c.getPlayer().completed,true);
 assert.equal(els["undo-cast"].disabled,true);assert.equal(els["return-safety"].disabled,true);
 assert.equal(c.undoCast(),false);assert.equal(c.recoverPlayer(),false);assert.equal(c.getAttemptSummary().moves,1);
 c.destroy();
});

test("actual completion routes to results once, replay and next level start clean attempts; best survives",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 const click=id=>els[id].fire("click");
 const raw={angle:90,direction:"anticlockwise",cx:14,cy:8};
 const openGate=()=>assert.equal(cast(f,"stubborn-gate","rotate",raw).ok,true);
 const walk=()=>{view.fire("keydown",{code:"ArrowRight"});frame(300);view.fire("keyup",{code:"ArrowRight"});};
 app.identity.show("level2");assert.equal(app.state.view,"level2");assert.equal(c.getResult(),null);
 openGate();assert.equal(c.undoCast(),true);openGate();
 assert.equal(c.getResult(),null);assert.equal(app.bestResults.get("gatehouse-02"),null);
 walk();
 assert.equal(c.getPlayer().completed,true);assert.equal(app.state.view,"results");
 assert.equal(app.state.playable,false);assert.equal(els["room-view"].hidden,true);assert.equal(els["results-view"].hidden,false);
 assert.equal(els["results-heading"].focused,true);
 const result=c.getResult();assert.equal(result,app.results.getResult());
 assert.equal(result.stars,2);assert.equal(result.moves,2);assert.equal(result.undos,1);
 assert.equal(result.entries[0].undone,true);assert.equal(result.entries[1].undone,false);
 assert.equal(els["results-stars"].attributes["aria-label"],"2 out of 3 stars");
 assert.equal(els["results-history"].children.length,2);
 assert.match(els["results-history"].children[0].children[2].textContent,/Undone/);
 assert.deepEqual(app.bestResults.get("gatehouse-02"),{moves:2,stars:2});
 frame(100);assert.equal(c.getResult(),result);
 click("results-replay");assert.equal(app.state.view,"level2");assert.equal(els["results-view"].hidden,true);
 assert.equal(c.getResult(),null);assert.equal(c.getAttemptSummary().moves,0);
 assert.equal(c.getPlayer().completed,false);assert.equal(app.results.getResult(),null);
 assert.deepEqual(app.bestResults.get("gatehouse-02"),{moves:2,stars:2});
 openGate();walk();assert.equal(c.getResult().stars,3);assert.deepEqual(app.bestResults.get("gatehouse-02"),{moves:1,stars:3});
 click("results-next");assert.equal(app.state.view,"level3");assert.equal(c.room.id,"gatehouse-03");assert.equal(c.getResult(),null);assert.equal(c.getAttemptSummary().moves,0);
 click("close-room");assert.equal(app.state.view,"title");assert.equal(app.bestResults.get("gatehouse-03"),null);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("Level 4 continues into the Enchanted Gardens",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level4");
 assert.equal(cast(f,"missing-barrel","reflect",{line:"x=15"}).ok,true);
 const down=code=>view.fire("keydown",{code}),up=code=>view.fire("keyup",{code});
 frame(2);down("ArrowRight");frame(88);down("Space");frame(30);up("Space");up("ArrowRight");frame(20);
 down("ArrowRight");down("Space");frame(28);up("Space");frame(72);up("ArrowRight");
 assert.equal(app.state.view,"results");assert.equal(c.getResult().stars,3);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level5");assert.equal(c.room.id,"gardens-05");assert.equal(c.getAttemptSummary().moves,0);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("guide follows selection, parameters, preview and cast without forcing steps",()=>{
 const f=fixture(true),{controller:c,els}=f,click=id=>els[id].fire("click");
 c.setLevel("level1");c.setActive(true);
 assert.equal(c.getTutorialState().step,"Explore");assert.equal(els["tutorial-hint-panel"].hidden,true);
 click("object-toggle");assert.equal(c.getTutorialState().step,"Select object");
 c.inspector.selectObject("brook-beam");assert.equal(c.getTutorialState().step,"Choose transformation");
 c.inspector.selectType("translate");assert.equal(c.getTutorialState().step,"Enter parameters");
 assert.match(els["tutorial-guide"].textContent,/Horizontal 12, Vertical 0/);
 c.inspector.showPreview({dx:12,dy:1});assert.equal(c.getTutorialState().step,"Revise");
 c.inspector.showPreview({dx:12,dy:0});assert.equal(c.getTutorialState().step,"Apply or revise");
 const fields=c.inspector.getState().preview;assert.ok(fields.ok);
 click("object-close");assert.equal(c.getTutorialState().step,"Explore");
 click("pick-toggle");assert.equal(c.getTutorialState().step,"Read coordinates");click("pick-toggle");
 assert.equal(cast(f,"brook-beam","translate",{dx:12,dy:0}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 assert.equal(c.undoCast(),true);assert.equal(c.getTutorialState().step,"Explore");
 assert.equal(c.getAttemptSummary().moves,1);c.destroy();
});
test("five-stage hints reveal only on request and never alter inspector fields, history or stars",()=>{
 const f=fixture(true),{controller:c,els,view,frame}=f,click=id=>els[id].fire("click");
 c.setLevel("level2");c.setActive(true);
 click("tutorial-guidance-toggle");assert.equal(els["tutorial-guide"].hidden,true);
 click("tutorial-hint");assert.equal(c.getTutorialState().hintStage,1);
 assert.match(els["tutorial-hint-title"].textContent,/1 of 5.*Obstacle/);
 assert.equal(els["tutorial-hint-previous"].disabled,true);
 const initial=c.room,player=c.getPlayer(),summary=c.getAttemptSummary();
 for(let i=0;i<3;i++)click("tutorial-hint-next");
 assert.match(els["tutorial-hint-title"].textContent,/4 of 5.*Mathematical reasoning/);
 assert.match(els["tutorial-hint-text"].textContent,/14, 8/);
 assert.doesNotMatch(els["tutorial-hint-text"].textContent,/90° anticlockwise/);
 assert.equal(els["tutorial-hint-next"].textContent,"Show worked solution");
 click("tutorial-hint-next");assert.match(els["tutorial-hint-text"].textContent,/90° anticlockwise/);
 assert.equal(els["tutorial-hint-next"].hidden,true);
 assert.equal(c.room,initial);assert.deepEqual(c.getPlayer(),player);assert.deepEqual(c.getAttemptSummary(),summary);
 assert.equal(c.inspector.getState().active,false);
 click("tutorial-hint-previous");assert.equal(c.getTutorialState().hintStage,4);
 click("tutorial-hint-close");assert.equal(els["tutorial-hint-panel"].hidden,true);assert.equal(els["tutorial-hint-text"].textContent,"");
 click("tutorial-hint");assert.equal(c.getTutorialState().hintStage,1);
 click("object-toggle");c.inspector.selectObject("stubborn-gate");c.inspector.selectType("rotate");
 const inputs=els["object-fields"].querySelectorAll();
 for(const field of inputs)field.value="";inputs.find(x=>x.name==="cx").value="14";
 for(let i=0;i<4;i++)click("tutorial-hint-next");
 assert.equal(inputs.find(x=>x.name==="cx").value,"14");assert.equal(inputs.find(x=>x.name==="cy").value,"");
 assert.equal(c.inspector.getState().preview,null);assert.equal(c.getAttemptSummary().moves,0);
 assert.equal(cast(f,"stubborn-gate","rotate",{angle:90,direction:"anticlockwise",cx:14,cy:8}).ok,true);
 assert.equal(c.getTutorialState().hintStage,0);assert.equal(els["tutorial-hint-panel"].hidden,true);
 click("tutorial-hint");assert.match(els["tutorial-hint-text"].textContent,/already in a useful position/);
 click("tutorial-hint-close");
 view.fire("keydown",{code:"ArrowRight"});frame(300);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(c.getResult().stars,3);assert.equal(c.getResult().moves,1);
 assert.equal(els["tutorial-hint"].disabled,true);assert.equal(c.setHintStage(1),false);
 c.setLevel("level3");assert.equal(c.getTutorialState().guidanceEnabled,false);assert.equal(els["tutorial-guide"].hidden,true);
 click("tutorial-guidance-toggle");assert.equal(els["tutorial-guide"].hidden,false);
 click("tutorial-hint");click("reset-practice");assert.equal(c.getTutorialState().hintStage,0);
 click("tutorial-hint");assert.equal(c.recoverPlayer(),true);assert.equal(c.getTutorialState().hintStage,0);
  c.setLevel("room");assert.equal(els["tutorial-tools"].hidden,false);assert.equal(els["tutorial-hint"].hidden,true);assert.equal(els["tutorial-guide"].hidden,true);assert.equal(c.setHintStage(1),false);c.destroy();
});

test("compact view controls collapse safely, picking can always be closed, Escape dismisses interaction",()=>{
 const f=fixture(true),{els,controller:c}=f,click=id=>els[id].fire("click");
 c.setLevel("level1");c.setActive(true);
 assert.equal(c.getToolsOpen(),false);assert.equal(els["room-secondary-tools"].hidden,true);
 assert.equal(els["climb-controls"].hidden,true);
 click("room-tools-toggle");assert.equal(els["room-secondary-tools"].hidden,false);
 click("pick-toggle");assert.equal(c.getCoordinateState().picking,true);
 click("room-tools-toggle");assert.equal(c.getCoordinateState().picking,false);assert.equal(els["coordinate-panel"].hidden,true);
 c.setPicking(true);assert.equal(c.getToolsOpen(),true);click("coordinate-close");assert.equal(c.getCoordinateState().picking,false);
 c.setLevel("room");assert.equal(els["climb-controls"].hidden,false);assert.equal(c.getToolsOpen(),false);
 c.destroy();
});

test("garden levels support separate spells, mechanism rollback and continued chapter navigation",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level5");assert.match(els["room-chapter"].textContent,/Chapter II.*Translation \+ Rotation/);
 assert.equal(cast(f,"garden-hinge","rotate",{angle:90,direction:"anticlockwise",cx:37,cy:8}).ok,true);
 assert.equal(cast(f,"garden-beam","translate",{dx:12,dy:0}).ok,true);
 assert.equal(c.getAttemptSummary().moves,2);assert.equal(c.getTutorialState().step,"Traverse");
 app.identity.show("level6");
 assert.match(els["tutorial-guide"].textContent,/amber plate controls the gate/);
 assert.equal(c.setHintStage(1),true);assert.match(els["tutorial-hint-text"].textContent,/weight holds the plate/);
 assert.equal(c.getAttemptSummary().moves,0);assert.equal(c.setHintStage(5),true);
 assert.match(els["tutorial-hint-text"].textContent,/x = 9/);
 assert.equal(c.setHintStage(0),true);
 assert.equal(cast(f,"garden-barrel","reflect",{line:"x=9"}).ok,true);assert.equal(c.room.plates[0].pressed,true);
 assert.equal(c.undoCast(),true);assert.equal(c.room.plates[0].pressed,false);assert.equal(c.room.objects.find(o=>o.id==="plate-gate").open,false);
 c.resetPlayer();
 assert.equal(cast(f,"garden-barrel","reflect",{line:"x=9"}).ok,true);
 assert.equal(cast(f,"garden-mushroom","enlarge",{factor:2,cx:30,cy:3}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 const down=code=>view.fire("keydown",{code}),up=code=>view.fire("keyup",{code});
 frame(2);down("ArrowRight");down("Space");frame(30);up("Space");frame(105);
 down("Space");frame(30);up("Space");up("ArrowRight");frame(30);
 assert.equal(c.getPlayer().grounded,true);assert.ok(Math.abs(c.getPlayer().y-5.5)<.05);
 down("ArrowRight");down("Space");frame(60);up("Space");frame(100);up("ArrowRight");
 assert.equal(app.state.view,"results");assert.equal(c.getResult().stars,3);assert.equal(c.getResult().moves,2);assert.equal(c.getResult().returns,0);
 assert.deepEqual(c.getResult().entries.map(e=>e.type),["reflect","enlarge"]);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level7");assert.equal(c.room.id,"gardens-07");assert.equal(c.getAttemptSummary().moves,0);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("ladder orientation controls climbing availability and reset/undo rebuilds the segment",()=>{
 const f=fixture(true,true),{controller:c,els,app}=f;
 app.identity.show("level7");assert.equal(els["climb-controls"].hidden,true);
 assert.match(els["tutorial-guide"].textContent,/both objects/);
 assert.equal(els["tutorial-guide"].attributes["data-scaffold"],"Strategic prompts");
 assert.equal(cast(f,"garden-ladder","rotate",{angle:90,direction:"anticlockwise",cx:24,cy:12}).ok,true);
 assert.equal(els["climb-controls"].hidden,false);
 assert.equal(c.undoCast(),true);assert.equal(els["climb-controls"].hidden,true);
 assert.equal(cast(f,"ladder-crate","translate",{dx:17,dy:0}).ok,true);
 assert.equal(cast(f,"garden-ladder","rotate",{angle:90,direction:"anticlockwise",cx:24,cy:12}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");assert.equal(els["climb-controls"].hidden,false);
 c.resetPlayer();assert.equal(els["climb-controls"].hidden,true);assert.equal(c.getAttemptSummary().moves,0);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("horizontal mirror and enlargement complete chapter II and continue into the Clockwork Gallery",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level8");assert.equal(c.room.id,"gardens-08");
 assert.equal(cast(f,"mirror-platform","reflect",{line:"y=3"}).ok,true);
 assert.equal(cast(f,"garden-wedge","enlarge",{factor:3,cx:34,cy:7}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 const down=code=>view.fire("keydown",{code}),up=code=>view.fire("keyup",{code});
 frame(2);down("ArrowRight");frame(71);down("Space");frame(45);up("Space");up("ArrowRight");frame(10);
 down("ArrowRight");down("Space");frame(45);up("Space");frame(225);up("ArrowRight");
 assert.equal(app.state.view,"results");assert.equal(c.getResult().moves,2);assert.equal(c.getResult().stars,3);
 assert.equal(c.getResult().returns,0);
 assert.deepEqual(c.getResult().entries.map(e=>e.type),["reflect","enlarge"]);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level9");assert.equal(c.room.id,"clockwork-09");assert.equal(c.getAttemptSummary().moves,0);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("mobile hinge updates on translation; early rotation is free and undo removes docking",()=>{
 const f=fixture(true,true),{controller:c,els,app}=f;
 app.identity.show("level9");assert.match(els["room-chapter"].textContent,/Chapter III.*Translation \+ Rotation/);
 const rotate={angle:90,direction:"clockwise",cx:17,cy:3};
 assert.equal(cast(f,"socket-beam","rotate",{...rotate,cx:6}).code,"not-docked");
 assert.equal(c.getAttemptSummary().moves,0);
 assert.equal(cast(f,"socket-beam","translate",{dx:11,dy:0}).ok,true);
 assert.deepEqual(c.room.objects[0].hinge,[17,3]);
 c.setObjectMode(true);c.inspector.selectObject("socket-beam");
 assert.match(els["object-permissions"].textContent,/Mobile hinge H \(17, 3\) \(docked\)/);
 assert.equal(cast(f,"socket-beam","rotate",rotate).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");assert.equal(c.getAttemptSummary().moves,2);
 assert.equal(c.undoCast(),true);assert.deepEqual(c.room.objects[0].hinge,[17,3]);
 assert.equal(c.undoCast(),true);assert.deepEqual(c.room.objects[0].hinge,[6,3]);
 assert.equal(cast(f,"socket-beam","rotate",{...rotate,cx:6}).code,"not-docked");
 assert.equal(c.getAttemptSummary().moves,2);assert.equal(c.getAttemptSummary().undos,2);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("clockwork clearance puzzle completes with two casts on one object and continues",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level10");assert.equal(c.room.id,"clockwork-10");
 const blocked=cast(f,"clearance-plank","translate",{dx:17,dy:0});
 assert.equal(blocked.ok,false);assert.equal(c.getAttemptSummary().moves,0);
 assert.equal(cast(f,"clearance-plank","rotate",{angle:90,direction:"clockwise",cx:6,cy:3}).ok,true);
 assert.equal(cast(f,"clearance-plank","translate",{dx:17,dy:0}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(172);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(300);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().stars,3);assert.equal(c.getResult().moves,2);assert.equal(c.getResult().returns,0);
 assert.deepEqual(c.getRecords().map(e=>e.objectId),["clearance-plank","clearance-plank"]);
 assert.deepEqual(c.getResult().entries.map(e=>e.type),["rotate","translate"]);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level11");assert.equal(c.room.id,"clockwork-11");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("external enlargement and reflected reference points complete level 11",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level11");
 assert.equal(cast(f,"clockwork-wedge","reflect",{line:"x=13"}).ok,true);
 assert.equal(cast(f,"clockwork-wedge","enlarge",{factor:3,cx:10,cy:3}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(500);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().moves,2);assert.equal(c.getResult().stars,3);
 els["results-next"].fire("click");assert.equal(app.state.view,"level12");assert.equal(c.room.id,"clockwork-12");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("key outline preview, geometric fit, undo/reset and Riverworks navigation",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level12");
 c.setObjectMode(true);c.inspector.selectObject("brass-key");
 assert.match(els["object-references"].textContent,/Lock outline: S1/);
 const grow={factor:2,cx:8,cy:5},turn={angle:90,direction:"clockwise",cx:13,cy:8};
 assert.equal(cast(f,"brass-key","enlarge",grow).ok,true);assert.equal(c.room.shapeSockets[0].filled,false);
 assert.equal(cast(f,"brass-key","rotate",turn).ok,true);assert.equal(c.room.shapeSockets[0].filled,true);
 assert.equal(c.undoCast(),true);assert.equal(c.room.shapeSockets[0].filled,false);
 c.resetPlayer();assert.equal(c.room.shapeSockets[0].filled,false);
 assert.equal(cast(f,"brass-key","enlarge",grow).ok,true);
 assert.equal(cast(f,"brass-key","rotate",turn).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(500);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().moves,2);assert.equal(c.getResult().stars,3);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level13");assert.equal(c.room.id,"riverworks-13");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("bridge construction allows two translations, rejects obstructed order and continues to staircase",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level13");assert.match(els["room-chapter"].textContent,/Chapter IV.*Translation/);
 assert.equal(cast(f,"west-span","translate",{dx:26,dy:0}).ok,false);
 assert.equal(c.getAttemptSummary().moves,0);
 c.setObjectMode(true);c.inspector.selectObject("east-span");
 assert.match(els["object-permissions"].textContent,/Both ends require support/);
 assert.equal(cast(f,"east-span","translate",{dx:25,dy:0}).ok,true);
 assert.equal(cast(f,"west-span","translate",{dx:26,dy:0}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(228);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(400);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().moves,2);assert.equal(c.getResult().stars,3);assert.equal(c.getResult().returns,0);
 els["results-next"].fire("click");assert.equal(app.state.view,"level14");assert.equal(c.room.id,"riverworks-14");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("staircase retains support, undo rebuilds climb geometry and three casts prepare the route",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level14");assert.equal(els["climb-controls"].hidden,true);
 assert.equal(cast(f,"upper-step","translate",{dx:26,dy:0}).ok,false);
 assert.equal(cast(f,"lower-step","translate",{dx:15,dy:0}).ok,true);
 assert.equal(cast(f,"upper-step","translate",{dx:26,dy:0}).ok,true);
 assert.equal(cast(f,"lower-step","translate",{dx:-15,dy:0}).code,"bearing-unsupported");
 assert.equal(cast(f,"service-ladder","rotate",{angle:90,direction:"anticlockwise",cx:34,cy:15}).ok,true);
 assert.equal(els["climb-controls"].hidden,false);assert.equal(c.getTutorialState().step,"Traverse");
 assert.equal(c.undoCast(),true);assert.equal(els["climb-controls"].hidden,true);
 c.resetPlayer();
 assert.equal(cast(f,"lower-step","translate",{dx:15,dy:0}).ok,true);
 assert.equal(cast(f,"upper-step","translate",{dx:26,dy:0}).ok,true);
 assert.equal(cast(f,"service-ladder","rotate",{angle:90,direction:"anticlockwise",cx:34,cy:15}).ok,true);
 assert.equal(c.getAttemptSummary().moves,3);assert.equal(els["climb-controls"].hidden,false);
 // Align movement frames to the fixed-step recording. The exact physics
 // traversal itself is tested independently by campaign-audit and workshop.
 assert.equal(c.getTutorialState().step,"Traverse");
 assert.equal(c.room.objects.find(o=>o.id==="upper-step").vertices[0][0],30);
 assert.equal(c.getResult(),null);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("both sluice plates stay held, gate opens only with both and results continue to Diagonal Dock",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level15");assert.match(els["room-chapter"].textContent,/Chapter IV.*Reflection.*Translation/);
 assert.deepEqual(c.room.plates.map(p=>p.pressed),[false,false]);
 assert.equal(cast(f,"sluice-barrel","reflect",{line:"x=10"}).ok,true);
 assert.deepEqual(c.room.plates.map(p=>p.pressed),[true,false]);assert.equal(c.room.objects.find(o=>o.id==="sluice-gate").open,false);
 assert.equal(cast(f,"sluice-crate","translate",{dx:6,dy:0}).ok,true);
 assert.deepEqual(c.room.plates.map(p=>p.pressed),[true,true]);assert.equal(c.room.objects.find(o=>o.id==="sluice-gate").open,true);
 assert.equal(c.undoCast(),true);assert.deepEqual(c.room.plates.map(p=>p.pressed),[true,false]);
 c.resetPlayer();assert.deepEqual(c.room.plates.map(p=>p.pressed),[false,false]);
 assert.equal(cast(f,"sluice-barrel","reflect",{line:"x=10"}).ok,true);
 assert.equal(cast(f,"sluice-crate","translate",{dx:6,dy:0}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(50);
 view.fire("keydown",{code:"Space"});frame(63);view.fire("keyup",{code:"Space"});frame(75);
 view.fire("keydown",{code:"Space"});frame(63);view.fire("keyup",{code:"Space"});frame(225);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().moves,2);assert.equal(c.getResult().stars,3);assert.equal(c.getResult().returns,0);
 els["results-next"].fire("click");assert.equal(app.state.view,"level16");assert.equal(c.room.id,"riverworks-16");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("diagonal reflection creates a supporting bracket, premature translation is free, and continues",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level16");
 assert.equal(cast(f,"dock-span","translate",{dx:-12,dy:0}).code,"bearing-unsupported");
 assert.equal(c.getAttemptSummary().moves,0);
 assert.equal(cast(f,"diagonal-bracket","reflect",{line:"y=x"}).ok,true);
 assert.equal(cast(f,"dock-span","translate",{dx:-12,dy:0}).ok,true);
 assert.equal(cast(f,"diagonal-bracket","reflect",{line:"y=x"}).code,"bearing-unsupported");
 assert.equal(c.inspector.getState().active,true);els["object-close"].fire("click");assert.equal(c.inspector.getState().active,false);
 assert.equal(c.getTutorialState().step,"Traverse");assert.equal(c.getAttemptSummary().moves,2);
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(63);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(50);
 view.fire("keydown",{code:"Space"});frame(63);view.fire("keyup",{code:"Space"});frame(300);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().stars,3);assert.equal(c.getResult().moves,2);assert.equal(c.getResult().returns,0);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level17");assert.equal(c.room.id,"riverworks-17");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("waterwheel rotates the entire rotor, enlargement completes the approach and results continue",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level17");
 assert.equal(cast(f,"mill-rotor","rotate",{angle:90,direction:"clockwise",cx:31,cy:11}).code,"hinge");
 assert.equal(c.getAttemptSummary().moves,0);
 assert.equal(cast(f,"mill-rotor","rotate",{angle:90,direction:"clockwise",cx:32,cy:11}).ok,true);
 assert.equal(cast(f,"mill-ramp","enlarge",{factor:3,cx:24,cy:3}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(183);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(63);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(200);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().stars,3);assert.equal(c.getResult().moves,2);assert.equal(c.getResult().returns,0);
 els["results-next"].fire("click");assert.equal(app.state.view,"level18");assert.equal(c.room.id,"riverworks-18");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("external centre is displayed, wrong centre is free, undo restores geometry, and chapter V opens",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level18");c.setObjectMode(true);c.inspector.selectObject("orbit-walkway");
 assert.match(els["object-permissions"].textContent,/Fixed external centre.*32.*11/);
 assert.match(els["object-references"].textContent,/Centre.*32.*11/);
 const rotate={angle:180,direction:"clockwise",cx:32,cy:11},translate={dx:14,dy:0};
 assert.equal(cast(f,"orbit-walkway","rotate",{...rotate,cx:31}).code,"external-centre");
 assert.equal(c.getAttemptSummary().moves,0);
 assert.equal(cast(f,"orbit-walkway","rotate",rotate).ok,true);
 assert.equal(c.undoCast(),true);assert.deepEqual(c.room.objects[0].vertices[0],[18,14]);
 c.resetPlayer();
 assert.equal(cast(f,"orbit-walkway","rotate",rotate).ok,true);
 assert.equal(cast(f,"tower-span","translate",translate).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(125);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(75);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(275);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().stars,3);assert.equal(c.getResult().moves,2);assert.equal(c.getResult().returns,0);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level19");assert.equal(c.room.id,"archives-19");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("archive chest is reused after reaching the balcony, with live hints and results navigation",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level19");
 assert.equal(cast(f,"archive-crate","translate",{dx:13,dy:0}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");assert.match(els["tutorial-guide"].textContent,/reading balcony/);
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(120);
 view.fire("keydown",{code:"Space"});frame(50);view.fire("keyup",{code:"Space"});frame(38);
 view.fire("keydown",{code:"Space"});frame(80);view.fire("keyup",{code:"Space"});view.fire("keyup",{code:"ArrowRight"});frame(10);
 assert.equal(c.getPlayer().checkpoint,"reading-refuge");assert.equal(c.getTutorialState().step,"Explore");
 c.setHintStage(5);assert.match(els["tutorial-hint-text"].textContent,/24.*0/);c.setHintStage(0);
 assert.equal(cast(f,"archive-crate","translate",{dx:24,dy:0}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 view.fire("keydown",{code:"ArrowRight"});frame(29);
 view.fire("keydown",{code:"Space"});frame(65);view.fire("keyup",{code:"Space"});frame(24);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(200);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().stars,3);assert.equal(c.getResult().moves,2);assert.equal(c.getResult().returns,0);
 els["results-next"].fire("click");assert.equal(app.state.view,"level20");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});
test("the horizontal ladder is a solid bridge, then a climbable ladder after safe reuse",()=>{
 const f=fixture(true,true),{controller:c,els,view,frame,app}=f;
 app.identity.show("level20");assert.equal(els["climb-controls"].hidden,true);
 c.setObjectMode(true);c.inspector.selectObject("archive-ladder");
 assert.match(els["object-permissions"].textContent,/Horizontal: solid bridge/);
 assert.equal(cast(f,"archive-ladder","translate",{dx:14,dy:0}).ok,true);
 assert.equal(c.getTutorialState().step,"Traverse");
 frame(2);view.fire("keydown",{code:"ArrowRight"});frame(125);
 view.fire("keydown",{code:"Space"});frame(60);view.fire("keyup",{code:"Space"});frame(58);
 view.fire("keydown",{code:"Space"});frame(50);view.fire("keyup",{code:"Space"});view.fire("keyup",{code:"ArrowRight"});frame(13);
 assert.equal(c.getPlayer().checkpoint,"catalogue-refuge");assert.equal(c.getTutorialState().step,"Explore");
 assert.equal(cast(f,"archive-ladder","translate",{dx:22,dy:0}).ok,true);
 assert.deepEqual(c.room.objects[0].hinge,[53,3]);assert.equal(els["climb-controls"].hidden,true);
 assert.equal(cast(f,"archive-ladder","rotate",{angle:90,direction:"clockwise",cx:53,cy:3}).ok,true);
 assert.equal(els["climb-controls"].hidden,false);assert.equal(c.getTutorialState().step,"Traverse");assert.equal(c.getAttemptSummary().moves,3);
 view.fire("keydown",{code:"ArrowRight"});frame(135);view.fire("keyup",{code:"ArrowRight"});
 view.fire("keydown",{code:"ArrowUp"});frame(222);view.fire("keyup",{code:"ArrowUp"});
 view.fire("keydown",{code:"ArrowRight"});view.fire("keydown",{code:"Space"});frame(126);view.fire("keyup",{code:"Space"});view.fire("keyup",{code:"ArrowRight"});
 assert.equal(app.state.view,"results");assert.equal(c.getResult().moves,3);assert.equal(c.getResult().stars,3);assert.equal(c.getResult().returns,0);
 assert.equal(els["results-next"].hidden,false);assert.equal(els["results-next"].disabled,false);
 els["results-next"].fire("click");assert.equal(app.state.view,"level21");assert.equal(c.room.id,"archives-21");
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("presentation controls locate actual geometry without casting and restore movement follow",()=>{
 const f=fixture(true),{controller:c,els}=f,click=id=>els[id].fire("click");
 c.setLevel("level36");c.setActive(true);const initial=JSON.stringify(c.room);
 click("quick-camera");assert.equal(c.getCamera().zoom,1);click("quick-camera");assert.ok(c.getCamera().zoom>1);click("quick-camera");assert.equal(c.getCamera().zoom,1);
 c.setObjectMode(true);c.inspector.selectObject("ascent-crystal");assert.equal(els["object-locate"].disabled,false);
 click("object-locate");assert.ok(c.getCamera().zoom>1);c.inspector.selectType("reflect");assert.ok(c.inspector.showPreview({line:"x=45"}).ok);click("object-image");assert.ok(c.getCamera().cx>60);
 c.setObjectMode(false);assert.ok(c.getCamera().cx<40);assert.equal(JSON.stringify(c.room),initial);assert.equal(c.getAttemptSummary().moves,0);
 click("focus-toggle");assert.equal(c.getPresentation().focus,true);click("motion-toggle");assert.equal(c.getPresentation().reduced,true);click("sound-toggle");assert.equal(c.getPresentation().sound,true);click("sound-toggle");assert.equal(c.getPresentation().sound,false);c.destroy();
});

test("home Continue restores a paused campaign attempt after practice, including undo history",()=>{
 const f=fixture(true,true),{controller:c,els,app,saved}=f,click=id=>els[id].fire("click");
 assert.match(els["continue-detail"].textContent,/Begin · Level 1/);
 click("open-continue");assert.equal(app.state.view,"level1");
 // Commit through the real form: a preview alone does not populate the inputs.
 assert.equal(cast(f,"brook-beam","translate",{dx:12,dy:0}).ok,true);
 assert.deepEqual(c.getRecords(),[{objectId:"brook-beam",type:"translate",dx:12,dy:0}]);
 assert.equal(c.room.objects[0].vertices[0][0],15);
 assert.equal(c.getAttemptSummary().moves,1);const geometry=JSON.stringify(c.room),pose=c.getPlayer();
 click("open-home");assert.equal(app.state.view,"title");assert.match(els["continue-detail"].textContent,/Resume Level 1/);
 assert.equal(JSON.parse(saved.get("shapeweaver.resume-level.v1")).route,"level1");
 click("open-room");assert.equal(app.state.view,"room");assert.equal(c.getAttemptSummary().moves,0);
 click("close-room");click("open-continue");assert.equal(app.state.view,"level1");
 assert.equal(JSON.stringify(c.room),geometry);assert.equal(c.getAttemptSummary().moves,1);assert.equal(c.getPlayer().x,pose.x);assert.equal(c.getPlayer().y,pose.y);
 assert.ok(c.undoCast());assert.equal(c.getAttemptSummary().undos,1);
 assert.equal(c.getAttemptSummary().moves,1);
 app.identity.show("title");app.identity.show("level3");app.identity.show("title");
 assert.match(els["continue-detail"].textContent,/Resume Level 3/);click("open-continue");assert.equal(c.room.id,"gatehouse-03");assert.equal(c.getAttemptSummary().moves,0);
 c.destroy();app.identity.destroy();app.results.destroy();app.viewport.destroy();
});

test("reset confirmation pauses movement, cancellation keeps the attempt and confirm restarts it",()=>{
 const f=fixture(true,false,true),{els,view,controller:c,frame}=f,click=id=>els[id].fire("click");
 c.setLevel("level1");c.setActive(true);
 assert.equal(cast(f,"brook-beam","translate",{dx:12,dy:0}).ok,true);
 const before=JSON.stringify(c.room),start=c.getPlayer();
 click("room-tools-toggle");click("reset-practice");assert.equal(els["room-reset-dialog"].open,true);
 assert.equal(els["room-reset-cancel"].focused,true);
 view.fire("keydown",{code:"ArrowRight"});frame(40);view.fire("keyup",{code:"ArrowRight"});
 assert.equal(c.getPlayer().x,start.x);assert.equal(c.getPlayer().y,start.y);
 assert.equal(c.getAttemptSummary().moves,1);
 click("room-reset-cancel");assert.equal(els["room-reset-dialog"].open,false);
 assert.equal(els["reset-practice"].focused,true);assert.equal(JSON.stringify(c.room),before);
 click("reset-practice");els["room-reset-dialog"].fire("cancel");assert.equal(els["room-reset-dialog"].open,false);assert.equal(c.getAttemptSummary().moves,1);
 click("reset-practice");click("room-reset-confirm");assert.equal(els["room-reset-dialog"].open,false);
 assert.equal(c.getRecords().length,0);assert.equal(c.room.objects[0].vertices[0][0],3);assert.equal(c.getToolsOpen(),false);
 click("room-tools-toggle");click("reset-practice");c.setActive(false);assert.equal(els["room-reset-dialog"].open,false);
 c.destroy();
});

test("world click directly selects an enchanted object, four spells reflect permissions, and movement stays independent",()=>{
 const f=fixture(true),{controller:c,els,view,frame}=f,click=id=>els[id].fire("click");
 c.setLevel("level1");c.setActive(true);c.setMode("overview");
 const target=worldToScreen(c.getCamera(),{x:6,y:3.25});
 els["room-canvas"].fire("pointermove",{clientX:target.x,clientY:target.y,pointerType:"mouse"});frame(2);
 assert.equal(els["room-stage"].attributes["data-hovered-object"],"brook-beam");
 els["room-canvas"].fire("click",{clientX:target.x,clientY:target.y});
 assert.equal(c.inspector.getState().selected,"brook-beam");assert.equal(els["spell-palette"].hidden,false);
 assert.equal(els["object-panel"].hidden,true);assert.equal(els["palette-translate"].disabled,false);
 for(const s of ["rotate","enlarge","reflect"])assert.equal(els["palette-"+s].disabled,true);
 click("palette-translate");assert.equal(c.inspector.getState().type,"translate");assert.equal(els["object-panel"].hidden,false);
 assert.equal(els["movement-controls"].hidden,false);
 for(const field of els["object-fields"].querySelectorAll())field.value=field.name==="dx"?"12":"0";
 els["object-form"].fire("submit");assert.ok(c.inspector.getState().preview.ok);
 view.fire("keydown",{code:"ArrowRight"});view.fire("keydown",{code:"Space"});frame(45);view.fire("keyup",{code:"Space"});view.fire("keyup",{code:"ArrowRight"});frame(35);
 assert.ok(c.getPlayer().x>4&&c.getPlayer().grounded&&Math.abs(c.getPlayer().y-3.5)<.05,"jump onto beam with spell editor open: "+JSON.stringify(c.getPlayer()));
 assert.equal(c.inspector.getState().selected,"brook-beam");
 assert.equal(c.inspector.getState().preview.ok,false,"apprentice on beam invalidates live preview");
 assert.equal(els["object-apply"].disabled,true);click("object-apply");assert.equal(c.getRecords().length,0);
 click("spell-palette-close");assert.equal(c.inspector.getState().active,false);assert.equal(els["spell-palette"].hidden,true);
 c.setLevel("level1");c.setActive(true);c.setMode("overview");
 const p=worldToScreen(c.getCamera(),{x:7,y:3.25});
 els["room-canvas"].fire("click",{clientX:p.x,clientY:p.y});
 const empty=worldToScreen(c.getCamera(),{x:20,y:10});
 els["room-canvas"].fire("click",{clientX:empty.x,clientY:empty.y});
 assert.equal(c.inspector.getState().selected,null);assert.equal(els["spell-palette"].hidden,true);
 c.setPicking(true);const start=c.getPlayer().x;view.fire("keydown",{code:"ArrowRight"});frame(8);view.fire("keyup",{code:"ArrowRight"});assert.ok(c.getPlayer().x>start);
 c.destroy();
});


function stagedFixture(level,point,spell){
 const f=fixture(true),{controller:c,els}=f,click=id=>els[id].fire("click");
 const world=(x,y,event="click")=>{const p=worldToScreen(c.getCamera(),{x,y});els["room-canvas"].fire(event,{clientX:p.x,clientY:p.y,pointerType:"mouse"});};
 const field=name=>els["object-fields"].querySelectorAll().find(e=>e.name===name);
 const submit=()=>els["object-form"].fire("submit"),back=()=>click("spell-back"),step=()=>c.inspector.getState().step;
 c.setLevel(level);c.setActive(true);c.setMode("overview");world(...point);click("palette-"+spell);
 return {...f,c,click,world,field,submit,back,step};
}
test("translation shows only vector entry, picks exact signed values, and never casts until review Apply",()=>{
 const {c,els,frame,click,world,field,submit,back,step}=stagedFixture("level1",[6,3.25],"translate");
 assert.equal(step(),"vector");assert.equal(els["spell-pick-label"].textContent,"Choose A′ destination");
 assert.equal(els["spell-palette-options"].hidden,true);assert.equal(els["spell-rotation-buttons"].hidden,true);
 assert.equal(els["spell-scale-buttons"].hidden,true);assert.equal(els["spell-mirror-buttons"].hidden,true);
 assert.equal(els["object-apply"].hidden,true);submit();assert.equal(step(),"vector");assert.equal(els["object-result"].dataset.state,"invalid");
 click("grid-toggle");assert.equal(c.getCoordinateState().grid,false);
 click("spell-pick");assert.equal(c.inspector.getState().parameterPicking,true);assert.equal(els["spell-palette"].hidden,false);
 assert.equal(els["object-fields"].hidden,true);assert.equal(els["spell-pick-indicator"].hidden,false);
 els["spell-snap"].value="0.5";els["spell-snap"].fire("change");
 world(8.43,4.23,"pointermove");frame(2);assert.deepEqual(c.inspector.getState().parameterTarget.raw,{dx:5.5,dy:1});
 submit();assert.equal(c.inspector.getState().parameterPicking,true);
 world(20,20);assert.equal(c.inspector.getState().parameterPicking,true);
 world(8.43,4.23);assert.equal(step(),"review");assert.equal(field("dx").value,"5.5");assert.equal(field("dy").value,"1");
 assert.deepEqual(c.inspector.getState().preview.request,{type:"translate",dx:5.5,dy:1});
 assert.equal(c.getCoordinateState().grid,false);assert.equal(c.getRecords().length,0);
 back();assert.equal(step(),"vector");assert.equal(c.inspector.getState().preview,null);assert.equal(field("dx").value,"5.5");
 click("spell-pick");assert.equal(els["spell-minimize"].hidden,true);click("spell-minimize");assert.equal(c.inspector.getState().minimized,false);assert.equal(c.inspector.getState().parameterPicking,true);
 assert.equal(c.inspector.getState().entryMode,"picking");c.inspector.setParameterPicking(false);assert.equal(step(),"vector");assert.equal(field("dx").value,"5.5");assert.equal(field("dy").value,"1");assert.equal(els["spell-minimize"].hidden,false);assert.equal(els["spell-pick"].focused,true);
 click("spell-pick");world(15,3);const picked=c.inspector.getState().preview;assert.ok(picked.ok);assert.equal(step(),"review");
 back();submit();assert.deepEqual(c.inspector.getState().preview,picked);
 back();click("spell-pick");field("dx").value="11";els["object-fields"].fire("input");assert.equal(c.inspector.getState().parameterPicking,false);assert.equal(c.inspector.getState().preview,null);assert.equal(els["object-apply"].disabled,true);
 click("spell-pick");world(15,3);click("object-apply");assert.equal(c.getRecords().length,1);assert.equal(c.room.objects[0].vertices[0][0],15);assert.equal(els["spell-palette"].hidden,true);c.destroy();
});
test("rotation proceeds centre then angle then direction, with backward revision and hinge validation",()=>{
 const {c,els,click,world,field,submit,back,step}=stagedFixture("level2",[14.25,5],"rotate");
 assert.equal(step(),"centre");assert.equal(els["spell-rotation-buttons"].hidden,true);
 click("spell-angle-90");assert.equal(field("angle").value,""); // out-of-step activation cannot advance
 click("spell-pick");world(12,7);assert.equal(step(),"angle");assert.equal(field("cx").value,"12");assert.equal(els["spell-direction-group"].hidden,true);
 click("spell-angle-90");assert.equal(step(),"direction");assert.equal(els["spell-angle-group"].hidden,true);
 click("spell-direction-anticlockwise");assert.equal(step(),"review");assert.equal(c.inspector.getState().preview.code,"hinge");assert.equal(els["object-apply"].disabled,true);
 back();back();back();assert.equal(step(),"centre");assert.equal(field("angle").value,"90");assert.equal(field("direction").value,"anticlockwise");
 click("spell-pick");world(14,8);assert.equal(step(),"angle");click("spell-angle-180");assert.equal(step(),"direction");assert.match(els["spell-step-values"].textContent,/either direction/);click("spell-direction-clockwise");
 back();back();click("spell-angle-90");click("spell-direction-anticlockwise");assert.ok(c.inspector.getState().preview.ok);
 const picked=c.inspector.getState().preview;assert.deepEqual(picked.request,{type:"rotate",angle:90,direction:"anticlockwise",centre:[14,8]});
 back();back();back();submit();click("spell-angle-90");click("spell-direction-anticlockwise");assert.deepEqual(c.inspector.getState().preview,picked);
 assert.equal(c.getRecords().length,0);click("object-apply");assert.equal(c.getRecords().length,1);assert.deepEqual(c.room.objects[0].vertices[0],[19,8]);c.destroy();
});
test("reflection supports all four equations, separate axis positioning, diagonal shortcuts and back/cancel",()=>{
 const {c,els,click,world,field,frame,submit,back,step}=stagedFixture("level4",[4.5,4],"reflect");
 assert.equal(step(),"mirror");assert.equal(els["spell-mirror-buttons"].hidden,false);assert.equal(els["spell-pick-controls"].hidden,true);
 click("spell-mirror-y");assert.equal(step(),"line");assert.equal(c.inspector.getState().parameterPicking,true);
 world(9,1);assert.equal(field("line").value,"y = 1");assert.equal(c.inspector.getState().preview.ok,false);
 back();back();assert.equal(step(),"mirror");
 click("spell-mirror-positive");assert.equal(step(),"review");assert.equal(field("line").value,"y=x");back();assert.equal(step(),"mirror");
 click("spell-mirror-negative");assert.equal(field("line").value,"y=-x");back();
 click("spell-mirror-x");world(14.8,6,"pointermove");frame(2);assert.deepEqual(c.inspector.getState().parameterTarget.raw,{line:"x = 15"});
 world(15,6);assert.ok(c.inspector.getState().preview.ok);const before=c.inspector.getState().preview;
 back();assert.equal(step(),"line");click("spell-pick");c.inspector.setParameterPicking(false);assert.equal(field("line").value,"x = 15");assert.equal(c.inspector.getState().preview,null);assert.equal(els["object-apply"].disabled,true);submit();assert.deepEqual(c.inspector.getState().preview,before);
 click("object-apply");assert.equal(c.getRecords().length,1);assert.ok(c.room.objects[0].vertices.some(p=>p[0]===27));c.destroy();
});
test("enlargement asks centre first, then range-aware exact factor, and preserves typed fractions",()=>{
 const {c,els,click,world,field,submit,back,step}=stagedFixture("level3",[23.5,4],"enlarge");
 assert.equal(step(),"centre");assert.equal(els["spell-scale-buttons"].hidden,true);click("spell-factor-three");assert.equal(field("factor").value,"");
 click("spell-pick");world(25,3);assert.equal(step(),"factor");assert.equal(els["spell-scale-buttons"].hidden,false);assert.match(els["spell-scale-range"].textContent,/0\.5–3/);
 click("spell-factor-half");assert.equal(field("factor").value,"1/2");assert.deepEqual(c.inspector.getState().preview.request,{type:"enlarge",factor:.5,centre:[25,3]});assert.match(els["spell-summary"].textContent,/Scale factor 1\/2/);
 const half=c.inspector.getState().preview;back();field("factor").value="0.5";submit();assert.deepEqual(c.inspector.getState().preview,half);
 back();field("factor").value="4";submit();assert.equal(c.inspector.getState().preview.code,"scale-limit");assert.equal(els["object-apply"].disabled,true);
 back();field("factor").value="2/3";submit();assert.match(els["spell-summary"].textContent,/Scale factor 2\/3 about \(25, 3\)/);
 back();back();assert.equal(step(),"centre");assert.equal(field("factor").value,"2/3");click("spell-pick");c.inspector.setParameterPicking(false);assert.equal(field("cx").value,"25");submit();assert.equal(step(),"factor");click("spell-factor-three");assert.ok(c.inspector.getState().preview.ok);assert.equal(c.getRecords().length,0);click("object-apply");assert.equal(c.getRecords().length,1);assert.ok(c.room.objects[0].vertices.some(p=>p[0]===25&&p[1]===12));c.destroy();
});
test("linked reflector reads the translated rail and independently validates typed mirror equations",()=>{
 const {c,els,click,world,field,submit,back,step}=stagedFixture("level31",[10,17.35],"translate");
 field("dx").value="9";field("dy").value="0";submit();assert.ok(c.inspector.getState().preview.ok);click("object-apply");
 world(8,4.5);click("palette-reflect");assert.equal(step(),"mirror");
 assert.match(els["spell-linked-mirror"].textContent,/x = 19/);for(const id of ["spell-mirror-y","spell-mirror-positive","spell-mirror-negative"])assert.equal(els[id].disabled,true);
 field("line").value="x = 18";submit();assert.equal(c.inspector.getState().preview.code,"mirror-line");back();
 click("spell-linked-mirror");assert.equal(field("line").value,"x = 19");assert.ok(c.inspector.getState().preview.ok);assert.equal(c.getRecords().length,1);click("object-apply");assert.equal(c.getRecords().length,2);c.destroy();
});
test("back and cancelled picking cannot restore a stale Apply after the apprentice moves",()=>{
 const {c,els,click,world,field,submit,back,step,view,frame}=stagedFixture("level1",[6,3.25],"translate");
 field("dx").value="12";field("dy").value="0";submit();assert.equal(els["spell-preview-state"].textContent,"Preview ready");
 back();click("spell-pick");assert.equal(c.getTutorialState().step,"Choose on grid");submit();assert.equal(c.inspector.getState().parameterPicking,true);
 view.fire("keydown",{code:"ArrowRight"});view.fire("keydown",{code:"Space"});frame(45);view.fire("keyup",{code:"Space"});view.fire("keyup",{code:"ArrowRight"});frame(35);
 assert.ok(c.getPlayer().x>4&&Math.abs(c.getPlayer().y-3.5)<.05);c.inspector.setParameterPicking(false);
 assert.equal(c.inspector.getState().preview,null);assert.equal(els["object-apply"].disabled,true);submit();assert.equal(c.inspector.getState().preview.ok,false);assert.equal(els["spell-preview-state"].textContent,"Revise parameters");assert.equal(c.getRecords().length,0);
 click("spell-palette-close");assert.equal(els["spell-palette"].hidden,true);c.destroy();
});

test("trusted canvas touch activation selects, previews and dismisses once without a compatibility click",()=>{
 const {controller:c,els}=fixture(true),canvas=els["room-canvas"];
 c.setLevel("level1");c.setActive(true);c.setMode("overview");
 const at=(x,y)=>worldToScreen(c.getCamera(),{x,y});
 const tap=(x,y,compat=false)=>{const p=at(x,y),e={pointerType:"touch",pointerId:7,isPrimary:true,button:0,clientX:p.x,clientY:p.y};
  canvas.fire("pointerdown",e);canvas.fire("pointerup",e);if(compat)canvas.fire("click",e);};
 tap(7,3.25);assert.equal(c.inspector.getState().selected,"brook-beam");
 els["palette-translate"].fire("click");els["spell-pick"].fire("click");
 tap(15,3,true);assert.equal(c.inspector.getState().step,"review");
 assert.ok(c.inspector.getState().preview.ok);assert.equal(c.getRecords().length,0);
 tap(1,10,true);assert.equal(c.inspector.getState().active,false);assert.equal(els["spell-palette"].hidden,true);
 c.destroy();
});

test("review uses the same draft, visible validation state and explicit equal-scale navigation",()=>{
 const {els,controller:c}=fixture(true),click=id=>els[id].fire("click");
 c.setLevel("level1");c.setActive(true);c.setObjectMode(true);c.inspector.selectObject("brook-beam");c.inspector.selectType("translate");
 const raw={dx:"12",dy:"0"};
 const legal=c.inspector.showPreview(raw);assert.ok(legal.ok);
 assert.equal(els["spell-palette"].dataset.review,"true");
 assert.equal(els["spell-minimize"].hidden,true);assert.equal(els["spell-action-footer"].hidden,false);
 assert.equal(els["spell-review-vector"].hidden,false);assert.equal(els["spell-vector-x"].textContent,"12");assert.equal(els["spell-vector-y"].textContent,"0");
 assert.equal(els["spell-review-feedback"].dataset.state,"clear");
 click("review-source");const source=c.getCamera();
 click("review-image");const image=c.getCamera();assert.equal(source.scale,image.scale);
 click("review-full");assert.equal(c.getCamera().zoom,1);click("review-both");
 assert.deepEqual(c.inspector.getState().preview,legal);assert.equal(c.getAttemptSummary().moves,0);
 click("object-clear");assert.equal(c.inspector.getState().step,"vector");
 assert.equal(els["spell-palette"].dataset.review,"false");assert.equal(els["spell-minimize"].hidden,false);
 assert.deepEqual(Object.fromEntries(els["object-fields"].querySelectorAll().map(i=>[i.name,i.value])),raw);
 const invalid=c.inspector.showPreview({dx:"12",dy:"1"});assert.equal(invalid.ok,false);
 assert.equal(els["object-apply"].disabled,true);assert.equal(els["spell-review-feedback"].dataset.state,"invalid");
 assert.match(els["spell-review-feedback"].textContent,/No move used/);
 click("object-apply");assert.equal(c.getAttemptSummary().moves,0);
 click("spell-palette-close");assert.equal(els["spell-palette"].dataset.review,"false");assert.equal(els["spell-palette"].hidden,true);
 c.destroy();
});
