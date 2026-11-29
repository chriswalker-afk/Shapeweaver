import test from "node:test";
import assert from "node:assert/strict";
import {layoutInspectionLabels,routeInspectionLeader,leaderHitsBox,createSceneLabels,drawSceneLabels,queueSceneLabel,reserveSceneAnchor} from "../src/rendering/label-layout.js";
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


test("compact thin beam leaders do not pass behind vector annotation or neighbouring label",()=>{
 const r={left:0,top:0,right:320,bottom:160},reserved=[{left:0,right:24,top:0,bottom:160},{left:0,right:320,top:136,bottom:160}];
 const anchors=[{x:32,y:122,radius:4},{x:32,y:126,radius:4},{x:157,y:122,radius:4},{x:157,y:126,radius:4},{x:284,y:122,radius:4},{x:284,y:126,radius:4}];
 const labels=[{x:94,y:126,text:"Δx = 12 · Δy = 0",priority:0,role:"vector"},...["D","A","C","B","C′","B′"].map((text,i)=>({text,x:anchors[i].x,y:anchors[i].y,priority:2,role:"source"}))];
 const result=layoutInspectionLabels(labels,r,measure,{anchors,reserved});
 assert.equal(result.placed.length,labels.length);
 assert.deepEqual(result,layoutInspectionLabels(labels,r,measure,{anchors,reserved}));
 for(const p of result.placed){
  assert.equal(p.leaderBlocked,false,p.text);
  if(p.leaderPath.length)assert.deepEqual(p.leaderPath[0],{x:p.x,y:p.y});
  for(const q of result.placed.filter(q=>q!==p)){
   assert.ok(p.leaderPath.every((v,i)=>!i||!leaderHitsBox(p.leaderPath[i-1],v,q,1)),p.text+" hidden by "+q.text);
  }
 }
});
test("segment clipping identifies crossing leaders but not disjoint ones",()=>{
 const b={left:10,right:20,top:10,bottom:20};
 assert.ok(leaderHitsBox({x:0,y:15},{x:30,y:15},b));
 assert.ok(leaderHitsBox({x:15,y:0},{x:15,y:30},b));
 assert.ok(!leaderHitsBox({x:0,y:0},{x:9,y:9},b));
 assert.ok(!leaderHitsBox({x:0,y:9},{x:30,y:9},b));
});

test("a mathematical leader can approach an alternative label edge in a crowded view",()=>{
 // Nearest-edge approach at the right is blocked by a label nearly
 // adjoining the target. A route around its end to the top is clear.
 const target={x:112,y:40,left:38,right:75,top:32,bottom:50,leader:true};
 const blockers=[{left:77.1,right:103,top:1,bottom:65},{left:0,right:35.5,top:1,bottom:60}];
 const bounds={left:0,right:140,top:0,bottom:78};
 const path=routeInspectionLeader(target,bounds,blockers);
 assert.ok(path);assert.deepEqual(path[0],{x:112,y:40});
 assert.ok(path.length>=2);assert.ok(blockers.every(b=>path.every((p,i)=>!i||!leaderHitsBox(path[i-1],p,b,1))));
 assert.deepEqual(path,routeInspectionLeader(target,bounds,blockers));
});
test("crowded mathematical review never shows a disconnected reference or moves an exact anchor",()=>{
 const bounds={left:0,right:320,top:0,bottom:122},reserved=[{left:0,right:24,top:0,bottom:122},{left:0,right:320,top:100,bottom:122}];
 const anchors=Array.from({length:16},(_,i)=>({x:75+i%4*8,y:40+Math.floor(i/4)*11,radius:3}));
 const labels=[{x:82,y:50,text:"Centre (10, 6)",priority:0,role:"centre"},{x:111,y:62,text:"90° ACW",priority:0,role:"angle"},...anchors.map((a,i)=>({x:a.x,y:a.y,text:String.fromCharCode(65+i),priority:2,role:"source"}))];
 const r=layoutInspectionLabels(labels,bounds,measure,{anchors,reserved});
 assert.ok(r.placed.some(p=>p.role==="centre"));assert.ok(r.placed.some(p=>p.role==="source"));
 assert.equal(r.placed.length+r.omitted.length,labels.length);
 for(const p of r.placed){assert.equal(p.leaderBlocked,false,p.text);assert.equal(p.x,labels[p.index].x);assert.equal(p.y,labels[p.index].y);assert.ok(r.placed.filter(q=>q!==p).every(q=>p.leaderPath.every((v,i)=>!i||!leaderHitsBox(p.leaderPath[i-1],v,q,1))));}
 assert.deepEqual(r,layoutInspectionLabels(labels,bounds,measure,{anchors,reserved}));
});
