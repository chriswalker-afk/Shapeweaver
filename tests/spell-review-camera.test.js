import test from "node:test";
import assert from "node:assert/strict";
import {createCamera,worldToScreen} from "../src/rendering/camera.js";
import {frameSpellReview,createAdaptiveCameraController} from "../src/rendering/adaptive-camera.js";
const bounds={minX:0,maxX:70,minY:0,maxY:20};
const source={id:"shape",vertices:[[3,3],[7,3],[7,5],[3,5]]};
const preview={ok:true,request:{type:"enlarge",factor:3,centre:[24,4]},geometry:{vertices:[[45,2],[57,2],[57,8],[45,8]]}};
function visible(camera,points){
 for(const [x,y] of points){const p=worldToScreen(camera,{x,y});assert.ok(p.x>=-1e-7&&p.x<=camera.width+1e-7&&p.y>=-1e-7&&p.y<=camera.height+1e-7,JSON.stringify({p,camera}));}
}
test("source and image use equal mathematical scale for enlargement across six viewports",()=>{
 for(const [w,h] of [[1366,500],[1024,350],[844,190],[390,280],[320,190],[390,300]]){
  const seed=createCamera(bounds,w,h);
  const s=frameSpellReview(seed,bounds,source,preview,"source"),i=frameSpellReview(seed,bounds,source,preview,"image"),b=frameSpellReview(seed,bounds,source,preview,"both");
  assert.equal(s.scale,i.scale);assert.ok(s.scale>=b.scale);
  visible(s,source.vertices);visible(i,preview.geometry.vertices);visible(b,[...source.vertices,...preview.geometry.vertices,preview.request.centre]);
  assert.equal(frameSpellReview(seed,bounds,source,preview,"full").zoom,1);
 }
});
test("review frames actual invalid geometry, attached images and original related pieces without editing them",()=>{
 const original={id:"attached",vertices:[[9,6],[12,6],[12,8]]};
 const p={...preview,ok:false,attachedImages:[{id:"attached",geometry:{vertices:[[58,10],[64,10],[64,13]]}}]};
 const saved=JSON.stringify([source,p,original]);
 const seed=createCamera(bounds,390,250);
 const b=frameSpellReview(seed,bounds,source,p,"both",[original]);
 visible(b,[...source.vertices,...original.vertices,...p.geometry.vertices,...p.attachedImages[0].geometry.vertices]);
 const s=frameSpellReview(seed,bounds,source,p,"source",[original]),i=frameSpellReview(seed,bounds,source,p,"image",[original]);
 assert.equal(s.scale,i.scale);visible(i,p.attachedImages[0].geometry.vertices);
 assert.equal(JSON.stringify([source,p,original]),saved);
 const missing=frameSpellReview(seed,bounds,source,{ok:false},"image");visible(missing,source.vertices);
});
test("adaptive review navigation is stable, then casting and movement resume normally",()=>{
 const ctl=createAdaptiveCameraController(),opts={bounds,width:390,height:280,player:{x:2,y:3,vx:0}};
 ctl.update(opts);const s=ctl.update({...opts,editing:true,object:source,preview,reviewView:"source"});
 const i=ctl.update({...opts,editing:true,object:source,preview,reviewView:"image"});
 assert.equal(s.scale,i.scale);assert.ok(i.cx>s.cx);
 assert.deepEqual(ctl.update({...opts,editing:true,object:source,preview:{...preview},reviewView:"image"}),i);
 const invalid=ctl.update({...opts,editing:true,object:source,preview:{...preview,ok:false},reviewView:"both"});
 visible(invalid,[...source.vertices,...preview.geometry.vertices]);
 ctl.prepareCast(invalid,bounds,source,preview);ctl.update({...opts,casting:true});
 assert.equal(ctl.phase,"cast");ctl.update(opts);assert.equal(ctl.phase,"movement");
});
