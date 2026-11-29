import test from "node:test";
import assert from "node:assert/strict";
import {layoutInspectionLabels,createSceneLabels,drawSceneLabels,queueSceneLabel,reserveSceneAnchor} from "../src/rendering/label-layout.js";
import {gridPlan,rulerLayout} from "../src/rendering/coordinate-grid.js";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
import {drawObjectOverlay} from "../src/rendering/object-overlay.js";
import {previewGeometry,parsePreviewRequest} from "../src/transformations/preview-math.js";
const rect={left:0,top:0,right:320,bottom:190},measure=(s,size=12)=>s.length*size*.57;
const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
test("priority placement is deterministic, avoids rulers, anchors and other labels without moving exact coordinates",()=>{
 const anchors=[{x:35,y:40,radius:6},{x:38,y:40,radius:4},{x:160,y:100,radius:5}];
 const labels=[{x:35,y:40,text:"A",priority:2},{x:38,y:40,text:"A′",priority:2},{x:160,y:100,text:"Centre (4, 3)",priority:0},{x:160,y:100,text:"Scale factor 3",priority:0},{x:160,y:100,text:"Scenery",priority:7}];
 const reserved=[{left:0,right:26,top:0,bottom:190},{left:0,right:320,top:166,bottom:190}];
 const result=layoutInspectionLabels(labels,rect,measure,{anchors,reserved});
 assert.deepEqual(result,layoutInspectionLabels(labels,rect,measure,{anchors,reserved}));
 assert.equal(result.placed.length,labels.length);
 for(const [i,p] of result.placed.entries()){
  assert.equal(p.x,labels[p.index].x);assert.equal(p.y,labels[p.index].y);
  assert.ok(p.left>=0&&p.right<=320&&p.top>=0&&p.bottom<=190);
  assert.ok(reserved.every(r=>!overlap(p,r)));
  assert.ok(anchors.every(a=>!overlap(p,{left:a.x-a.radius,right:a.x+a.radius,top:a.y-a.radius,bottom:a.y+a.radius})));
  assert.ok(result.placed.slice(0,i).every(q=>!overlap(p,q)));
 }
});
test("crowded and offscreen labels never overlap or displace markers",()=>{
 const tiny={left:0,right:76,top:0,bottom:38},labels=[{x:35,y:15,text:"A",priority:0},...Array.from({length:18},(_,i)=>({x:35,y:15,text:"V"+i,priority:5})),{x:99,y:15,text:"offscreen",priority:0}];
 const r=layoutInspectionLabels(labels,tiny,measure);
 assert.ok(r.placed.some(p=>p.text==="A"));assert.ok(r.omitted.length>0);assert.equal(r.placed.length+r.omitted.length,labels.length);
 assert.ok(r.omitted.some(p=>p.text==="offscreen"&&p.reason==="outside"));
 assert.ok(r.placed.every((p,i)=>r.placed.slice(0,i).every(q=>!overlap(p,q))));
});
test("adaptive grid preserves zero-aligned integer ticks and separates major from minor density",()=>{
 const b={minX:-120,maxX:120,minY:-30,maxY:30};
 for(const [w,h] of [[1366,264],[1024,190],[844,190],[390,245],[320,190],[390,288]]){
  const c=createCamera(b,w,h),p=gridPlan(c,b),r=rulerLayout(p);
  assert.ok(p.majorStep>=p.minorStep&&p.minorStep>=1);
  assert.ok(p.minorX.every(n=>n%p.minorStep===0));
  assert.ok(p.majorX.every(n=>n%p.minorStep===0));
  assert.ok(p.minorStep*c.scale>=Math.min(12,c.scale)||p.minorStep===1);
  if(r)assert.ok(r.left>=24&&r.bottom===24);
 }
});
function context(){
 return {save(){},restore(){},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},closePath(){},arc(){},stroke(){},fill(){},fillRect(){},fillText(){},strokeText(){},setLineDash(){},measureText(t){return {width:measure(t)}}};
}
test("rendering all four guides uses actual draft geometry and retains every exact reference marker",()=>{
 const bounds={minX:-12,maxX:20,minY:-10,maxY:14},camera=createCamera(bounds,620,360);
 const object={id:"test",vertices:[[0,0],[3,0],[2,2]],hinge:[0,0]};
 const cases=[["translate",{dx:"-4",dy:"0"},["vector"]],["translate",{dx:"-4",dy:"3"},["vector-x","vector-y"]],["rotate",{cx:"0",cy:"0",angle:"270",direction:"clockwise"},["centre","angle"]],["enlarge",{cx:"-2",cy:"1",factor:"1/2"},["centre","factor"]],["reflect",{line:"y=-x"},["mirror"]]];
 for(const [type,raw,roles] of cases){
  const request=parsePreviewRequest(type,raw),geometry=previewGeometry(object,request),preview={ok:true,request,geometry,objectId:object.id},snapshot=JSON.stringify({object,preview});
  const sceneLabels=createSceneLabels(),ctx=context(),plan=gridPlan(camera,bounds);
  drawObjectOverlay(ctx,camera,bounds,[object],object.id,preview,{gridPlan:plan,axes:true,sceneLabels});
  for(const role of roles)assert.ok(sceneLabels.labels.some(l=>l.role===role),type+" "+role);
  for(const v of geometry.points){const p=worldToScreen(camera,{x:v.point[0],y:v.point[1]});assert.ok(sceneLabels.anchors.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<1e-8));}
  const r=drawSceneLabels(ctx,sceneLabels,plan.rect,rulerLayout(plan)?.boxes??[]);
  assert.ok(r.placed.length>0);assert.equal(JSON.stringify({object,preview}),snapshot);
 }
});
