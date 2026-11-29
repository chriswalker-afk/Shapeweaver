import test from "node:test";
import assert from "node:assert/strict";
import {createCamera,worldToScreen,screenToWorld,panCamera,MAX_ZOOM} from "../src/rendering/camera.js";
import {adaptiveZoom,adaptiveMovementCamera,interactionBounds,frameInteraction,mapPoint,createAdaptiveCameraController} from "../src/rendering/adaptive-camera.js";
import {pickCoordinate} from "../src/geometry/coordinates.js";
import {gridPlan} from "../src/rendering/coordinate-grid.js";
const bounds={minX:0,maxX:56,minY:0,maxY:11};
const actor={x:1.5,y:3,vx:0};
const object={id:"beam",vertices:[[3,3],[15,3],[15,3.5],[3,3.5]]};
const preview={ok:true,request:{type:"translate",dx:12,dy:0},geometry:{vertices:object.vertices.map(([x,y])=>[x+12,y])}};
const update=(controller,extra={})=>controller.update({bounds,width:390,height:340,player:actor,...extra});
const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<=e,a+" != "+b);
test("adaptive fills narrow scenes with uniform larger local scale; overview always remains exact",()=>{
 for(const [width,height] of [[1366,520],[1024,360],[844,150],[390,340],[320,210],[390,245]]){
  const fit=createCamera(bounds,width,height),c=adaptiveMovementCamera(bounds,width,height,actor);
  assert.ok(c.zoom>=1&&c.zoom<=MAX_ZOOM);
  assert.equal(c.scale,fit.scale*adaptiveZoom(bounds,width,height));
  if(width<=390)assert.ok(c.scale>=fit.scale*2,"portrait local scale improves by at least 2x");
  const p={x:8.5,y:4.1},q=worldToScreen(c,p),r=screenToWorld(c,q);
  close(p.x,r.x);close(p.y,r.y);
  const x=worldToScreen(c,{x:p.x+1,y:p.y}),y=worldToScreen(c,{x:p.x,y:p.y+1});
  close(x.x-q.x,q.y-y.y);close(x.x-q.x,c.scale);
  const plan=gridPlan(c,bounds);assert.ok(plan);assert.ok(plan.minorStep>=1);
 }
});
test("camera follows movement with dead zones, bounded easing and immediate reduced motion",()=>{
 const initial=adaptiveMovementCamera(bounds,390,340,actor);
 const still=adaptiveMovementCamera(bounds,390,340,{x:initial.cx,y:initial.cy-.9,vx:0},initial,1/60,false);
 assert.deepEqual(still,initial);
 const p={x:11,y:3,vx:5};
 const eased=adaptiveMovementCamera(bounds,390,340,p,initial,1/60,false);
 const reduced=adaptiveMovementCamera(bounds,390,340,p,initial,1/60,true);
 assert.ok(eased.cx>initial.cx&&reduced.cx>=eased.cx);
 let c=eased;
 for(let i=0;i<120;i++){const a={x:Math.min(53,11+i*.3),y:3,vx:5};c=adaptiveMovementCamera(bounds,390,340,a,c,1/60,false);const q=worldToScreen(c,a);assert.ok(q.x>=0&&q.x<=390&&q.y>=0&&q.y<=340);}
 assert.ok(c.right<=56+1e-7);
});
test("source, image, attached geometry and entered centres determine framing, not a lesson solution",()=>{
 assert.deepEqual(interactionBounds(object),{minX:3,maxX:15,minY:3,maxY:3.5});
 const p={...preview,request:{type:"rotate",centre:[29,8]},attachedImages:[{geometry:{vertices:[[28,4],[31,4],[31,5]]}}]};
 assert.deepEqual(interactionBounds(object,p),{minX:3,maxX:31,minY:3,maxY:8});
 for(const card of [null,{width:350,height:160}]){
  const c=frameInteraction(createCamera(bounds,1200,490),bounds,object,p,card);
  for(const [x,y] of [...object.vertices,...p.geometry.vertices,...p.attachedImages[0].geometry.vertices,p.request.centre]){
   const q=worldToScreen(c,{x,y});assert.ok(q.x>=0&&q.x<=c.width&&q.y>=0&&q.y<=c.height);
  }
 }
});
test("picking freezes projection, resize maintains CSS scale when feasible, explicit navigation overrides",()=>{
 const ctl=createAdaptiveCameraController();const movement=update(ctl);assert.equal(ctl.intent,"adaptive");
 const edit=update(ctl,{object,editing:true});
 const pick=update(ctl,{object,editing:true,picking:true,player:{x:30,y:8}});
 assert.deepEqual(pick,edit);assert.equal(ctl.phase,"pick");
 ctl.tick(.1);assert.deepEqual(update(ctl,{object,editing:true,picking:true,player:{x:40,y:9}}),pick);
 const resized=update(ctl,{object,editing:true,picking:true,width:420,height:340});
 close(resized.scale,pick.scale);
 for(const [step,x,y] of [[1,8,4],[.5,8.5,4.5],[.1,8.1,4.2]]){
  const q=worldToScreen(resized,{x,y});
  assert.deepEqual(pickCoordinate(resized,bounds,q,step),{x,y});
 }
 ctl.setManual(panCamera(resized,bounds,4,0));
 const manual=update(ctl,{width:420,height:340,player:{x:50,y:3},object,preview,editing:true});
 assert.equal(ctl.intent,"manual");assert.equal(manual.cx,ctl.current.cx);
 ctl.setIntent("overview");assert.equal(update(ctl,{object,preview,editing:true}).zoom,1);
 ctl.setIntent("adaptive");assert.deepEqual(update(ctl),movement);
});
test("automatic preview union remains stable until the cast completes and reset follows actor again",()=>{
 const ctl=createAdaptiveCameraController();update(ctl);
 update(ctl,{editing:true,object});const review=update(ctl,{editing:true,object,preview});
 assert.deepEqual(update(ctl,{editing:true,object,preview:JSON.parse(JSON.stringify(preview))}),review);
 ctl.prepareCast(review,bounds,object,preview);const cast=update(ctl,{casting:true});
 assert.deepEqual(update(ctl,{casting:true,player:{x:10,y:5}}),cast);
 const movement=update(ctl);assert.equal(ctl.phase,"movement");assert.ok(movement.cx<review.cx);
 ctl.reset();assert.equal(ctl.intent,"adaptive");
 assert.deepEqual(mapPoint({minX:-10,maxX:30,minY:-5,maxY:15},{width:200,height:100},{x:50,y:25}),{x:0,y:10});
});
