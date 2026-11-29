import {createCamera,frameBoundsCamera,worldToScreen,MAX_ZOOM} from "./camera.js";
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const box=(points)=>({minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minY:Math.min(...points.map(p=>p[1])),maxY:Math.max(...points.map(p=>p[1]))});
const centre=b=>({x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2});
const same=(a,b)=>a&&b&&["width","height","scale","cx","cy"].every(k=>Math.abs(a[k]-b[k])<1e-7);
export function adaptiveZoom(bounds,width,height){
 const full=createCamera(bounds,width,height);
 // CSS-pixel target, not device pixels. Wide desktop rooms may already fit
 // at a comfortable scale. A narrow viewport shows a local portion instead.
 const comfortable=Math.min(28,width/13,height/8);
 return clamp(comfortable/full.fitScale,1,MAX_ZOOM);
}
export function adaptiveMovementCamera(bounds,width,height,player,current=null,dt=0,reduced=false){
 const zoom=adaptiveZoom(bounds,width,height);
 const fresh=createCamera(bounds,width,height,"inspect",{x:player.x,y:player.y+.9},zoom);
 if(zoom===1)return fresh;
 const spanX=width/fresh.scale,spanY=height/fresh.scale;
 // A generous central band filters steps and small jumps. The direction of
 // actual motion biases the desired view towards the route ahead.
 const moving=Math.abs(player.vx??0)>.1;
 const ahead=moving?Math.sign(player.vx)*spanX*.13:0;
 const desiredX=player.x+ahead,desiredY=player.y+.9;
 if(!current||Math.abs(current.width-width)>.01||Math.abs(current.height-height)>.01||Math.abs(current.zoom-zoom)>.001)
  return createCamera(bounds,width,height,"inspect",{x:desiredX,y:desiredY},zoom);
 const dx=desiredX-current.cx,dy=desiredY-current.cy;
 const deadX=spanX*.16,deadY=spanY*.16;
 const targetX=current.cx+Math.sign(dx)*Math.max(0,Math.abs(dx)-deadX);
 const targetY=current.cy+Math.sign(dy)*Math.max(0,Math.abs(dy)-deadY);
 const blend=reduced?1:1-Math.exp(-Math.max(0,dt)*10);
 // Never let the simulation actor outrun the visible region, even after
 // respawn or a slow frame. Clamp the centre to a safe inner viewport.
 const x=clamp(current.cx+(targetX-current.cx)*blend,player.x-spanX*.42,player.x+spanX*.42);
 const y=clamp(current.cy+(targetY-current.cy)*blend,player.y+.8-spanY*.4,player.y+.8+spanY*.4);
 const next=createCamera(bounds,width,height,"inspect",{x,y},zoom);
 return Math.hypot(next.cx-current.cx,next.cy-current.cy)*next.scale<.035?current:next;
}
function vertices(o){return o?[...o.vertices,...(o.hinge?[o.hinge]:[]),...(o.fixedCentre?[o.fixedCentre]:[])]:[];}
/** Only actual geometry and committed/user-entered preview data are accepted.
 * No lesson state, authored route, or worked parameter is an input. */
export function interactionBounds(object,preview=null){
 const points=vertices(object);
 if(preview?.geometry?.vertices){points.push(...vertices(preview.geometry));for(const a of preview.attachedImages??[])points.push(...vertices(a.geometry));}
 // A user-entered rotation/enlargement centre is part of the diagram.
 if(Array.isArray(preview?.request?.centre))points.push(preview.request.centre);
 return points.length?box(points):null;
}
export function frameInteraction(camera,bounds,object,preview=null,card=null){
 const b=interactionBounds(object,preview);if(!b)return camera;
 // Avoid extreme zoom on tiny shapes, while retaining the entire visible
 // source/image union. The explicit Locate source/image controls remain.
 const next=frameBoundsCamera(camera,bounds,b);
 const zoom=Math.min(next.zoom,Math.max(1,36/camera.fitScale));
 const full=createCamera(bounds,camera.width,camera.height,"inspect",centre(b),zoom);
 if(!card||!Number.isFinite(card.width)||!Number.isFinite(card.height)||card.width<=0||card.height<=0)return full;
 // Prefer a camera composition that leaves a clear region for the existing
 // draggable card, but don't sacrifice legibility just to reserve space.
 const W=camera.width,H=camera.height,gap=16,rw=card.width+gap,rh=card.height+gap;
 const areas=[{x:0,y:0,w:W-rw,h:H},{x:rw,y:0,w:W-rw,h:H},{x:0,y:0,w:W,h:H-rh},{x:0,y:rh,w:W,h:H-rh}];
 let best=null;
 for(const a of areas){
  if(a.w<200||a.h<120)continue;
  const scale=Math.min(full.scale,(a.w-24)/Math.max(1,b.maxX-b.minX+.5),(a.h-24)/Math.max(1,b.maxY-b.minY+.5));
  if(scale<Math.max(full.scale*.78,camera.fitScale))continue;
  const m=centre(b),z=clamp(scale/camera.fitScale,1,MAX_ZOOM);
  const focus={x:m.x+(W/2-a.x-a.w/2)/scale,y:m.y-(H/2-a.y-a.h/2)/scale};
  const candidate=createCamera(bounds,W,H,"inspect",focus,z),p=worldToScreen(candidate,{x:b.minX,y:b.maxY}),q=worldToScreen(candidate,{x:b.maxX,y:b.minY});
  if(p.x<a.x+8||q.x>a.x+a.w-8||p.y<a.y+8||q.y>a.y+a.h-8)continue;
  if(!best||candidate.scale>best.scale)best=candidate;
 }
 return best??full;
}
/** A paired Source/Image view uses the same CSS pixels per world unit
 * for both shapes, even when their areas differ. Both uses the union,
 * including the entered centre. An invalid preview can still have geometry. */
export function frameSpellReview(camera,bounds,object,preview,view="both",related=[]){
 if(!object)return camera;
 if(view==="full")return createCamera(bounds,camera.width,camera.height);
 const src=box([...vertices(object),...related.flatMap(vertices)]);
 const imagePoints=[...vertices(preview?.geometry),...(preview?.attachedImages??[]).flatMap(a=>vertices(a.geometry))];
 const image=imagePoints.length?box(imagePoints):null;
 if(view==="both"){
  const all=[...vertices(object),...related.flatMap(vertices),...imagePoints];
  if(Array.isArray(preview?.request?.centre))all.push(preview.request.centre);
  const union=box(all),fit=frameBoundsCamera(camera,bounds,union);
  return createCamera(bounds,camera.width,camera.height,"inspect",centre(union),Math.min(fit.zoom,Math.max(1,36/camera.fitScale)));
 }
 const sourceFit=frameBoundsCamera(camera,bounds,src);
 const imageFit=image?frameBoundsCamera(camera,bounds,image):sourceFit;
 const zoom=Math.min(sourceFit.zoom,imageFit.zoom,Math.max(1,36/camera.fitScale));
 return createCamera(bounds,camera.width,camera.height,"inspect",centre(view==="image"&&image?image:src),zoom);
}
export function mapPoint(bounds,rect,point){
 if(!rect||rect.width<=0||rect.height<=0||![point.x,point.y].every(Number.isFinite))return null;
 return {x:bounds.minX+clamp(point.x/rect.width,0,1)*(bounds.maxX-bounds.minX),
  y:bounds.maxY-clamp(point.y/rect.height,0,1)*(bounds.maxY-bounds.minY)};
}
/** Intent and projection are separate. Adaptive can legitimately be at 1x,
 * while manual navigation may also end at 1x. Never infer intent from zoom. */
export function createAdaptiveCameraController(){
 let intent="adaptive",current=null,manual=null,interactionKey="",phase="movement",hold=false,step=0;
 function reset(){intent="adaptive";current=null;manual=null;interactionKey="";phase="movement";hold=false;step=0;}
 function setIntent(next){if(!["adaptive","overview","manual"].includes(next))return false;intent=next;manual=next==="manual"?current:null;interactionKey="";if(next==="adaptive")current=null;return true;}
 function setManual(next){intent="manual";manual=next;current=next;return next;}
 function tick(dt){if(intent==="adaptive"&&!hold)step=Math.min(.1,step+dt);}
 function needsMovement(bounds,player,reduced){
  if(intent!=="adaptive"||hold||!current)return false;
  return !same(current,adaptiveMovementCamera(bounds,current.width,current.height,player,current,step,reduced));
 }
 function prepareCast(camera,bounds,object,preview){
  if(intent==="adaptive"&&camera&&object&&preview?.ok)current=frameInteraction(camera,bounds,object,preview);
 }
 function update({bounds,width,height,player,object=null,preview=null,editing=false,picking=false,casting=false,reduced=false,forceHold=false,card=null,reviewView=null,related=[]}){
  const previous=current;
  const fit=createCamera(bounds,width,height);
  if(intent==="overview"){current=fit;phase="overview";hold=false;step=0;return current;}
  if(intent==="manual"){const v=manual??current??fit;current=createCamera(bounds,width,height,"inspect",{x:v.cx,y:v.cy},v.zoom);phase="manual";hold=false;step=0;return current;}
  const nextPhase=casting?"cast":picking?"pick":editing?"edit":"movement";
  const resized=Boolean(current&&(current.width!==width||current.height!==height));
  if(nextPhase==="movement"&&!forceHold){
   if(phase!=="movement")current=null;
   current=adaptiveMovementCamera(bounds,width,height,player,current,step,reduced);interactionKey="";
  }else{
   // Freeze projection during a pick or a physical pointer gesture. A
   // resize keeps the centre and CSS scale when possible; callers cancel
   // the pending tap if the projection changed.
   const frozen=nextPhase==="pick"||nextPhase==="cast"||forceHold;
   const seed=current??adaptiveMovementCamera(bounds,width,height,player,null,0,reduced);
   if(resized)current=createCamera(bounds,width,height,"inspect",{x:seed.cx,y:seed.cy},clamp(seed.scale/fit.fitScale,1,MAX_ZOOM));
   else current=seed;
   // Preview refreshes may create new objects every tick. Use a stable
   // geometry key, not identity; do not reframe while editing a field.
   const visiblePreview=reviewView?preview:preview?.ok?preview:null;
   const key=object?JSON.stringify([object.id,object.vertices,reviewView,related.map(o=>o.vertices),visiblePreview?.geometry?.vertices??null,visiblePreview?.request??null,visiblePreview?.attachedImages?.map(a=>a.geometry.vertices)??null]):"";
   if(!frozen&&editing&&key&&(key!==interactionKey||resized)){
    current=reviewView?frameSpellReview(current,bounds,object,visiblePreview,reviewView,related):frameInteraction(current,bounds,object,visiblePreview,card);
    interactionKey=key;
   }
   // Do not mark a new preview as framed if a pointer still holds the camera.
  }
  phase=nextPhase;hold=picking||casting||editing||forceHold;step=0;
  return same(previous,current)?previous:current;
 }
 return {reset,setIntent,setManual,tick,needsMovement,prepareCast,update,get intent(){return intent;},get phase(){return phase;},get current(){return current;},get held(){return hold;}};
}
