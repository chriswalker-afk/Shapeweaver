import test from "node:test";
import assert from "node:assert/strict";
import {rectangle} from "../src/geometry/world.js";
import {polygonsOverlap} from "../src/geometry/polygons.js";
import {translationSweepOverlaps} from "../src/geometry/translation-sweep.js";
import {rotationSweepOverlaps,rotationSweepBoundaryFailure,rotationSweepWithinBounds,rotatedVertices} from "../src/geometry/rotation-sweep.js";
import {enlargementSweepOverlaps} from "../src/geometry/enlargement-sweep.js";
import {previewObject} from "../src/core/object-engine.js";
import {previewTranslation,commitTranslation} from "../src/transformations/translation.js";
import {previewRotation} from "../src/transformations/rotation.js";
import {previewEnlargement} from "../src/transformations/enlargement.js";
import {previewReflection} from "../src/transformations/reflection.js";
import {parsePreviewRequest,previewParameterIssues} from "../src/transformations/preview-math.js";
import {constructiveFeedback} from "../src/ui/transformation-feedback.js";
import {drawIssueEvidence,issueFocusBounds} from "../src/rendering/issue-overlay.js";
import {createCamera} from "../src/rendering/camera.js";
import {ACROSS_THE_BROOK} from "../src/levels/across-the-brook.js";
import {STUBBORN_GATE} from "../src/levels/stubborn-gate.js";
import {LITTLE_CHEESY} from "../src/levels/little-cheesy.js";
import {MISSING_BARREL} from "../src/levels/missing-barrel.js";
const bounds={minX:-20,maxX:20,minY:-20,maxY:20};
const isolated=(vertices,extra={},props={})=>({bounds,terrain:[],hazards:[],objects:[{id:"piece",vertices,permissions:["translate","rotate","enlarge","reflect"],support:"enchanted",scaleRange:[.25,4],...props}],...extra});
const part=(result,role)=>result.issue.parts.find(p=>p.role===role);
test("parameter diagnostics share the exact parser grammar and identify the failing editor without suggesting a value",()=>{
 const cases=[["translate",{dx:"12.00",dy:"−"},"dy","vector",false],["rotate",{angle:90,direction:"",cx:0,cy:0},"direction","direction",true],["rotate",{angle:45,direction:"clockwise",cx:0,cy:0},"angle","angle",false],["enlarge",{factor:"1/0",cx:0,cy:0},"factor","factor",false],["reflect",{line:"y = "},"line","line",false]];
 const room=isolated(rectangle(2,1,1,1));
 for(const [type,raw,field,group,missing] of cases){
  assert.equal(parsePreviewRequest(type,raw),null);
  const preview=previewObject(room,null,"piece",type,raw),info=constructiveFeedback(preview,type);
  assert.equal(preview.code,"parameters");assert.equal(preview.geometry,undefined);
  assert.deepEqual(preview.issue.fields,previewParameterIssues(type,raw));
  assert.equal(preview.issue.fields[0].field,field);assert.equal(preview.issue.fields[0].missing,missing);
  assert.equal(info.category,"parameters");assert.equal(info.group,group);assert.equal(info.inspect,false);assert.match(info.reason,/No move used/);
 }
 for(const [type,raw] of [["translate",{dx:"−0.00",dy:".5"}],["rotate",{angle:"90",direction:"clockwise",cx:"0.00",cy:1}],["enlarge",{factor:" 3 / 2 ",cx:0,cy:1}],["reflect",{line:"y = −x"}]]){
  assert.ok(parsePreviewRequest(type,raw));assert.deepEqual(previewParameterIssues(type,raw),[]);
 }
});
test("destination evidence copies the actual rejected obstruction and image, not an invented intersection",()=>{
 const obstacle={id:"wall",label:"Wall",vertices:rectangle(4,1,1,1)},room=isolated(rectangle(2,1,1,1),{terrain:[obstacle]});
 const before=JSON.stringify(room),p=previewTranslation(room,null,"piece",{dx:2,dy:0});
 assert.equal(p.code,"solid-overlap");assert.equal(p.issue.obstacleId,"wall");assert.equal(p.issue.objectId,"piece");
 assert.deepEqual(part(p,"obstruction").points,obstacle.vertices);
 assert.deepEqual(part(p,"image").points,p.geometry.vertices);assert.ok(polygonsOverlap(p.geometry.vertices,obstacle.vertices));
 assert.notEqual(part(p,"obstruction").points,obstacle.vertices);assert.notEqual(part(p,"obstruction").points[0],obstacle.vertices[0]);
 assert.ok(Object.isFrozen(p.issue));assert.equal(Object.isFrozen(obstacle.vertices),false);
 assert.equal(JSON.stringify(room),before);assert.deepEqual(commitTranslation(room,null,"piece",{dx:2,dy:0}),p);
 const info=constructiveFeedback(p,"translate");assert.equal(info.category,"destination");assert.equal(info.inspect,true);assert.equal(info.group,null);
});
test("all continuous spells identify the actual path obstacle, with reflection remaining destination-only",()=>{
 const move=rectangle(1,3,1,1),wall={id:"thin-wall",vertices:rectangle(5,1,.01,6)},translation=isolated(move,{terrain:[wall]});
 const t=previewTranslation(translation,null,"piece",{dx:9,dy:0});
 assert.equal(t.code,"path-solid");assert.ok(translationSweepOverlaps(move,wall.vertices,9,0));assert.equal(t.issue.kind,"path");assert.equal(t.issue.objectId,"piece");
 assert.deepEqual(part(t,"obstruction").points,wall.vertices);assert.equal(polygonsOverlap(t.geometry.vertices,wall.vertices),false);
 const a=rectangle(4,0,.5,.2),[x,y]=rotatedVertices([[4.25,.1]],[0,0],.413)[0],b={id:"arc-wall",vertices:rectangle(x-.0005,y-.0005,.001,.001)};
 const r=previewRotation(isolated(a,{terrain:[b]}),null,"piece",{cx:0,cy:0,angle:90,direction:"anticlockwise"});
 assert.equal(r.code,"path-solid");assert.ok(rotationSweepOverlaps(a,b.vertices,[0,0],Math.PI/2));assert.deepEqual(part(r,"obstruction").points,b.vertices);
 const c=rectangle(2,1,1,.5),d={id:"resize-wall",vertices:rectangle(4.5,2.2,.001,.001)};
 const e=previewEnlargement(isolated(c,{terrain:[d]}),null,"piece",{factor:3,cx:0,cy:0});
 assert.equal(e.code,"path-solid");assert.ok(enlargementSweepOverlaps(c,d.vertices,[0,0],3));assert.deepEqual(part(e,"obstruction").points,d.vertices);
 for(const [p,type] of [[t,"translate"],[r,"rotate"],[e,"enlarge"]]){assert.equal(constructiveFeedback(p,type).category,"path");assert.equal(p.issue.parts.length,1);}
 const ref=previewReflection(isolated(c,{terrain:[{id:"barrier",vertices:rectangle(0,-1,1,4)}]}),null,"piece",{line:"x=0"});
 assert.equal(ref.ok,true);assert.equal(ref.issue,undefined);assert.equal(constructiveFeedback(ref,"reflect").category,"valid");
 const bad=previewReflection(isolated(c,{hazards:[{id:"water",vertices:rectangle(-3,1,1,.5)}]}),null,"piece",{line:"x=0"});
 assert.equal(bad.code,"hazard-overlap");assert.equal(bad.issue.kind,"destination");assert.equal(bad.issue.obstacleId,"water");
});
test("actual boundary extrema, failed support probes and mechanism constraints remain exact",()=>{
 const room=isolated(rectangle(6,3,1,1),{bounds:{minX:0,maxX:7,minY:0,maxY:7}}),raw={cx:4,cy:4,angle:90,direction:"anticlockwise"};
 const r=previewRotation(room,null,"piece",raw);assert.equal(r.code,"path-bounds");
 const outside=rotationSweepBoundaryFailure(room.objects[0].vertices,[4,4],Math.PI/2,room.bounds);
 assert.deepEqual(part(r,"outside").points,[outside]);assert.equal(rotationSweepWithinBounds(room.objects[0].vertices,[4,4],Math.PI/2,room.bounds),false);
 assert.ok(r.issue.parts.some(p=>p.role==="boundary"));
 const dest=previewTranslation(room,null,"piece",{dx:2,dy:0});assert.equal(dest.code,"bounds");assert.ok(dest.issue.parts.filter(p=>p.role==="outside").every(p=>dest.geometry.vertices.some(v=>JSON.stringify(v)===JSON.stringify(p.points[0]))));
 const unsupported=previewTranslation(ACROSS_THE_BROOK,null,"brook-beam",{dx:12,dy:1});assert.equal(unsupported.code,"unsupported");
 assert.deepEqual(part(unsupported,"support-probe").points,unsupported.geometry.vertices.map(([x,y])=>[x,y-.002]));
 const fixed=previewRotation(STUBBORN_GATE,null,"stubborn-gate",{cx:13,cy:8,angle:90,direction:"anticlockwise"});
 assert.equal(fixed.code,"hinge");assert.deepEqual(part(fixed,"constraint").points,[[14,8]]);
 assert.deepEqual(issueFocusBounds(fixed.issue,STUBBORN_GATE.bounds),{minX:14,maxX:14,minY:8,maxY:8});
 assert.equal(constructiveFeedback(fixed,"rotate").group,"centre");
 const scale=previewEnlargement(LITTLE_CHEESY,null,"cheesy-wedge",{cx:25,cy:3,factor:4});assert.equal(scale.code,"scale-limit");assert.equal(constructiveFeedback(scale,"enlarge").group,"factor");
 assert.deepEqual(scale.issue.range,LITTLE_CHEESY.objects.find(o=>o.id==="cheesy-wedge").scaleRange);
});
test("every known rejection category is constructive, and legal non-solving moves are never called wrong",()=>{
 const categories={parameters:["parameters","geometry"],identity:["identity"],destination:["bounds","unsupported","solid-overlap","hazard-overlap","player-overlap"],path:["path-bounds","path-solid","path-hazard","path-player"],mechanism:["hinge","external-centre","not-docked","mirror-line","mirror-rail-axis","scale-limit","bearing-unsupported","gate-obstructed","socket-locked","permission"],safety:["player-supported","player-unsafe","attempt-ended"],selection:["not-selectable","unavailable"]};
 for(const [category,codes] of Object.entries(categories))for(const code of codes){const info=constructiveFeedback({ok:false,code,message:"Actual validator reason."},"translate");assert.equal(info.category,category);assert.match(info.reason,/Actual validator reason.*No move used/);assert.ok(info.explanation);assert.equal(info.inspect,false);}
 const room=isolated(rectangle(2,1,1,1),{solution:{dx:900,dy:900},hint:{answer:"secret"}});
 const p=previewTranslation(room,null,"piece",{dx:1,dy:1}),info=constructiveFeedback(p,"translate");
 assert.equal(p.ok,true);assert.equal(p.issue,undefined);assert.match(info.reason,/valid/);assert.doesNotMatch(JSON.stringify(info),/900|secret|wrong|correct answer/);
 assert.deepEqual(info,constructiveFeedback(previewTranslation({...room,solution:{dx:999}},null,"piece",{dx:1,dy:1}),"translate"));
 assert.match(constructiveFeedback(previewObject(room,null,"piece","translate",{dx:1,dy:1}),"translate").reason,/Path not checked/);
});
test("overlay returns only copied validator geometry and focuses finite in-room evidence",()=>{
 const p=previewReflection(MISSING_BARREL,null,"missing-barrel",{line:"x=6"});assert.equal(p.code,"solid-overlap");
 const snapshot=JSON.stringify(p),calls=[];let depth=0;
 const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},closePath(){},arc(){},stroke(){calls.push("stroke")},fill(){},setLineDash(){}};
 const camera=createCamera(MISSING_BARREL.bounds,320,190);
 const result=drawIssueEvidence(ctx,camera,MISSING_BARREL.bounds,p.issue);
 assert.deepEqual(result,p.issue.parts);assert.notEqual(result[0].points,p.issue.parts[0].points);assert.ok(calls.length>0);assert.equal(depth,0);assert.equal(JSON.stringify(p),snapshot);
 assert.deepEqual(drawIssueEvidence(ctx,camera,MISSING_BARREL.bounds,undefined),[]);assert.equal(issueFocusBounds(null,bounds),null);
});
