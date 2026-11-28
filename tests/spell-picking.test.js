import test from "node:test";
import assert from "node:assert/strict";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
import {clientToScreen} from "../src/geometry/coordinates.js";
import {translationReference,requiredRotationCentre,graphicalSpellTarget,scalePresetAllowed} from "../src/geometry/spell-picking.js";
import {parsePreviewRequest,previewGeometry} from "../src/transformations/preview-math.js";
const bounds={minX:-10,maxX:40,minY:-6,maxY:18},object={id:"test",permissions:["translate","rotate"],support:"enchanted",vertices:[[3.25,2.1],[5.25,2.1],[5.25,3.1],[3.25,3.1]],vertexIds:["P","Q","R","S"]};
test("translation selects the labelled source vertex and snaps the image, not the vector, through zoomed and resized CSS cameras",()=>{
 assert.deepEqual(translationReference(object),{id:"P",point:[3.25,2.1]});
 for(const camera of [createCamera(bounds,1366,520),createCamera(bounds,320,240),createCamera(bounds,844,138,"inspect",{x:6,y:4},2),createCamera(bounds,900,400,"inspect",{x:6,y:4},3)]){
  const target={x:4.63,y:3.74},s=worldToScreen(camera,target);
  // Simulate device pixels and CSS bounds with a nonzero origin; no backing-pixel assumptions.
  const rect={left:37,top:29,width:camera.width*.8,height:camera.height*.8};
  const picked=graphicalSpellTarget(camera,bounds,object,"translate",clientToScreen(rect,rect.left+s.x*.8,rect.top+s.y*.8,camera),.1);
  assert.deepEqual(picked.point,{x:4.6,y:3.7});assert.deepEqual(picked.raw,{dx:1.35,dy:1.6});
  assert.deepEqual(previewGeometry(object,parsePreviewRequest("translate",picked.raw)).points[0].point,[4.6,3.7]);
  const negative=graphicalSpellTarget(camera,bounds,object,"translate",worldToScreen(camera,{x:2.26,y:1.26}),.5);
  assert.deepEqual(negative.raw,{dx:-.75,dy:-.6});
 }
});
test("marked fractional centres are exact only when clicked near their visible marker; arbitrary centres use the grid",()=>{
 const hinged={...object,permissions:["rotate"],support:"hinged",hinge:[3.25,2.1]};
 const external={...object,permissions:["rotate"],fixedCentre:[6.35,4.25]};
 assert.deepEqual(requiredRotationCentre(hinged),[3.25,2.1]);assert.deepEqual(requiredRotationCentre(external),[6.35,4.25]);
 assert.equal(requiredRotationCentre(object),null);
 for(const camera of [createCamera(bounds,320,240),createCamera(bounds,900,420,"inspect",{x:5,y:3},3)]){
  for(const obj of [hinged,external]){
   const [cx,cy]=requiredRotationCentre(obj),p=worldToScreen(camera,{x:cx,y:cy});
   const near=graphicalSpellTarget(camera,bounds,obj,"rotate",{x:p.x+Math.min(1,.1*camera.scale),y:p.y},1);
   assert.deepEqual(near.raw,{cx,cy});assert.equal(near.marked,true);
   const far=graphicalSpellTarget(camera,bounds,obj,"rotate",worldToScreen(camera,{x:8.1,y:5.1}),.5);
   assert.deepEqual(far.raw,{cx:8,cy:5});assert.equal(far.marked,false);
  }
  const free=graphicalSpellTarget(camera,bounds,object,"rotate",worldToScreen(camera,{x:4.47,y:3.04}),.5);
  assert.deepEqual(free.raw,{cx:4.5,cy:3});assert.equal(free.marked,false);
 }
});
test("out-of-room and out-of-view clicks, unsupported spells and invalid snap steps do not produce parameters",()=>{
 const camera=createCamera(bounds,1000,600);
 for(const p of [{x:-1,y:20},{x:camera.width+1,y:20},{x:500,y:0},{x:NaN,y:2}]){
  assert.equal(graphicalSpellTarget(camera,bounds,object,"translate",p,.5),null);
 }
 const p=worldToScreen(camera,{x:3,y:3});
 assert.equal(graphicalSpellTarget(camera,bounds,object,"reflect",p,1),null);
 assert.equal(graphicalSpellTarget(camera,bounds,{...object,permissions:["rotate"]},"translate",p,1),null);
 assert.equal(graphicalSpellTarget(camera,bounds,object,"translate",p,.25),null);
});

test("mirror picking derives exact axis equations in the current zoom and uses the linked rail only within its hit radius",()=>{
 const reflector={...object,permissions:["reflect"]};
 for(const camera of [createCamera(bounds,320,240),createCamera(bounds,1000,600),createCamera(bounds,900,420,"inspect",{x:6,y:3},2)]){
  const p=worldToScreen(camera,{x:4.63,y:3.74});
  assert.deepEqual(graphicalSpellTarget(camera,bounds,reflector,"reflect",p,.1,{mirrorAxis:"x"}).raw,{line:"x = 4.6"});
  assert.deepEqual(graphicalSpellTarget(camera,bounds,reflector,"reflect",p,.5,{mirrorAxis:"y"}).raw,{line:"y = 3.5"});
  const linked=graphicalSpellTarget(camera,bounds,reflector,"reflect",worldToScreen(camera,{x:6.3,y:3}),1,{mirrorAxis:"x",linkedMirror:6.35});
  assert.equal(linked.marked,true);assert.deepEqual(linked.raw,{line:"x = 6.35"});
  const far=graphicalSpellTarget(camera,bounds,reflector,"reflect",worldToScreen(camera,{x:8.1,y:3}),.5,{mirrorAxis:"x",linkedMirror:6.35});
  assert.equal(far.marked,false);assert.deepEqual(far.raw,{line:"x = 8"});
  assert.equal(graphicalSpellTarget(camera,bounds,reflector,"reflect",p,1,{mirrorAxis:"y=x"}),null);
  for(const equation of ["y=x","y=-x"]){
   const image=previewGeometry(reflector,parsePreviewRequest("reflect",{line:equation}));
   const [x,y]=reflector.vertices[0];assert.deepEqual(image.points[0].point,equation==="y=x"?[y,x]:[-y,-x]);
  }
 }
});
test("enlargement centre picking and exact fractional presets preserve similarity and enforce object-specific ranges",()=>{
 const wedge={...object,permissions:["enlarge"],scaleRange:[.5,2]};
 for(const camera of [createCamera(bounds,320,240),createCamera(bounds,900,420,"inspect",{x:6,y:3},2)]){
  const p=worldToScreen(camera,{x:4.48,y:2.04}),target=graphicalSpellTarget(camera,bounds,wedge,"enlarge",p,.5);
  assert.deepEqual(target.raw,{cx:4.5,cy:2});
  const request=parsePreviewRequest("enlarge",{...target.raw,factor:"1/2"}),image=previewGeometry(wedge,request);
  assert.equal(request.factor,.5);assert.deepEqual(image.points[0].point,[3.875,2.05]);
  assert.equal(Math.hypot(image.vertices[1][0]-image.vertices[0][0],image.vertices[1][1]-image.vertices[0][1]),1);
 }
 for(const value of ["1/2","3/2","2","0.75"])assert.equal(scalePresetAllowed(wedge,value),true);
 for(const value of ["3","1/4","-1","0","1/0","nonsense"])assert.equal(scalePresetAllowed(wedge,value),false);
 assert.equal(scalePresetAllowed(object,"2"),false);assert.equal(scalePresetAllowed(null,"2"),false);
});
