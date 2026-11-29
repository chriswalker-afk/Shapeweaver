import test from "node:test";
import assert from "node:assert/strict";
import {previewHandle,handleWorldPoint,projectPreviewHandle,handlePatch,nudgeHandle,dragHandlePoint} from "../src/geometry/preview-handles.js";
import {parsePreviewRequest,transformPoint} from "../src/transformations/preview-math.js";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
const bounds={minX:0,maxX:40,minY:0,maxY:20};
const o={id:"sample",vertices:[[2.25,3],[6,3],[4,6]],permissions:["translate","rotate","enlarge","reflect"]};
const request=(type,raw)=>parsePreviewRequest(type,raw);
test("translation destination, not the displacement, snaps and updates the entire vector",()=>{
 const h=previewHandle(o,request("translate",{dx:"4.25",dy:"1.5"}));
 assert.deepEqual(h.point,{x:6.5,y:4.5});
 const patch=handlePatch(h,{x:7.14,y:5.39},bounds,.5);
 assert.deepEqual(patch,{dx:4.75,dy:2.5});
 assert.deepEqual(transformPoint(o.vertices[0],request("translate",patch)),[7,5.5]);
});
test("centre adjustments preserve exact angle, direction and scale fraction",()=>{
 const cases=[["rotate",{cx:"5.25",cy:"6.75",angle:"270",direction:"clockwise"}],["enlarge",{cx:"5.25",cy:"6.75",factor:"3/2"}]];
 for(const [type,raw] of cases){
  const h=previewHandle(o,request(type,raw));
  const patch=nudgeHandle(h,"ArrowUp",.5,bounds);
  assert.deepEqual(patch,{cx:5.25,cy:7.25});
  const updated=request(type,{...raw,...patch});
  assert.deepEqual(updated.centre,[5.25,7.25]);
  if(type==="rotate"){assert.equal(updated.angle,270);assert.equal(updated.direction,"clockwise");}else assert.equal(updated.factor,1.5);
 }
});
test("mirror line handles move only perpendicular to their chosen axis",()=>{
 const h=previewHandle(o,request("reflect",{line:"x = 11.5"}));
 assert.deepEqual(nudgeHandle(h,"ArrowRight",.5,bounds),{line:"x = 12"});
 assert.equal(nudgeHandle(h,"ArrowUp",1,bounds),null);
 const v=previewHandle(o,request("reflect",{line:"y = 7"}));
 assert.deepEqual(handlePatch(v,{x:18.8,y:5.12},bounds,.1),{line:"y = 5.1"});
 assert.equal(nudgeHandle(v,"ArrowLeft",1,bounds),null);
});
test("fixed hinges, external centres, linked and diagonal mirrors cannot be dragged",()=>{
 const r=request("rotate",{cx:5,cy:6,angle:90,direction:"clockwise"});
 for(const obj of [{...o,support:"hinged",hinge:[2.25,3]},{...o,fixedCentre:[10,12]},{...o,pivotOnly:true,hinge:[4,6]}]){
  const h=previewHandle(obj,r);assert.equal(h.locked,true);assert.equal(handlePatch(h,{x:5,y:5},bounds,1),null);
 }
 const linked=previewHandle(o,request("reflect",{line:"x = 7"}),{linkedMirror:12});
 assert.equal(linked.value,12);assert.equal(linked.locked,true);assert.equal(nudgeHandle(linked,"ArrowRight",1,bounds),null);
 assert.equal(previewHandle(o,request("reflect",{line:"y = -x"})).locked,true);
 const rail=previewHandle({...o,kind:"mirror-rail"},request("translate",{dx:4,dy:0}));
 assert.deepEqual(handlePatch(rail,{x:8,y:8},bounds,1),{dx:5.75,dy:0});
});
test("camera projection and ruler-safe hit target preserve the exact anchor",()=>{
 const camera=createCamera(bounds,400,200);
 const h=previewHandle(o,request("enlarge",{cx:0,cy:0,factor:2}));
 const rect={left:0,top:0,right:400,bottom:200};
 const p=projectPreviewHandle(h,camera,bounds,rect,[{left:0,right:20,top:0,bottom:200},{left:0,right:400,top:180,bottom:200}]);
 assert.deepEqual(p.anchor,worldToScreen(camera,{x:0,y:0}));
 assert.deepEqual(p.position,{x:42,y:158});
 const d=dragHandlePoint(camera,bounds,p.anchor,{x:40,y:-30});
 assert.deepEqual(d.world,{x:4,y:3});
 assert.deepEqual(handlePatch(h,d.world,d.bounds,1),{cx:4,cy:3});
 assert.equal(handlePatch(h,{x:-1,y:1},bounds,1),null);
});
