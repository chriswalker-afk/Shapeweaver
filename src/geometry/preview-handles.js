import {snapPoint,SNAP_STEPS,withinBounds} from "./coordinates.js";
import {translationReference,requiredRotationCentre} from "./spell-picking.js";
import {worldToScreen,screenToWorld} from "../rendering/camera.js";

const clean=n=>Math.abs(n)<1e-10?0:Number(n.toFixed(10));
const xy=p=>({x:p[0],y:p[1]});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

/** Derive the handle solely from the entered request and visible constraints. */
export function previewHandle(object,request,{linkedMirror=null}={}){
 if(!object||!request||!object.permissions?.includes(request.type))return null;
 if(request.type==="translate"){
  const ref=translationReference(object);if(!ref)return null;
  return {type:request.type,axis:object.kind==="mirror-rail"?"x":"xy",point:{x:clean(ref.point[0]+request.dx),y:clean(ref.point[1]+request.dy)},reference:xy(ref.point),locked:false,label:ref.id+"′ destination"};
 }
 if(request.type==="rotate"||request.type==="enlarge"){
  const fixed=request.type==="rotate"?requiredRotationCentre(object):null;
  return {type:request.type,axis:"xy",point:xy(fixed??request.centre),locked:Boolean(fixed),label:fixed?"Fixed centre":request.type==="rotate"?"Centre of rotation":"Centre of enlargement"};
 }
 if(request.type==="reflect"){
  if(Number.isFinite(linkedMirror))return {type:"reflect",axis:"x",value:linkedMirror,locked:true,label:"Linked mirror"};
  const {kind,value}=request.line;
  return {type:"reflect",axis:kind,value,locked:!["x","y"].includes(kind),label:kind==="x"?"Vertical mirror":kind==="y"?"Horizontal mirror":"Fixed diagonal mirror"};
 }
 return null;
}
export function handleWorldPoint(handle,bounds,camera=null){
 if(!handle)return null;
 if(handle.point)return {...handle.point};
 const l=Math.max(bounds.minX,camera?.left??bounds.minX),r=Math.min(bounds.maxX,camera?.right??bounds.maxX);
 const b=Math.max(bounds.minY,camera?.bottom??bounds.minY),t=Math.min(bounds.maxY,camera?.top??bounds.maxY);
 if(l>r||b>t)return null;
 if(handle.axis==="x")return {x:handle.value,y:(b+t)/2};
 if(handle.axis==="y")return {x:(l+r)/2,y:handle.value};
 return null;
}

/** Keep the 44px hit target within the plot; its leader retains the exact anchor. */
export function projectPreviewHandle(handle,camera,bounds,rect,rulers=[]){
 if(!camera||!rect)return null;
 const world=handleWorldPoint(handle,bounds,camera);
 if(!world||!withinBounds(world,bounds,1e-8))return null;
 const anchor=worldToScreen(camera,world);
 if(anchor.x<rect.left-.01||anchor.x>rect.right+.01||anchor.y<rect.top-.01||anchor.y>rect.bottom+.01)return null;
 const usable={...rect};
 for(const band of rulers){
  if(band.top<=rect.top+.01&&band.bottom>=rect.bottom-.01)usable.left=Math.max(usable.left,band.right);
  if(band.left<=rect.left+.01&&band.right>=rect.right-.01)usable.bottom=Math.min(usable.bottom,band.top);
 }
 const radius=22;
 if(usable.right-usable.left<radius*2||usable.bottom-usable.top<radius*2)return null;
 return {world,anchor,position:{x:clamp(anchor.x,usable.left+radius,usable.right-radius),y:clamp(anchor.y,usable.top+radius,usable.bottom-radius)}};
}

/** Patch only positional parameters. Fractions, angle and direction remain raw. */
export function handlePatch(handle,world,bounds,snap=null){
 if(!handle||handle.locked||!world||!withinBounds(world,bounds,1e-8))return null;
 const p=snap===null?world:snapPoint(world,snap,bounds);
 if(!p)return null;
 if(handle.type==="reflect")return {line:handle.axis+" = "+clean(p[handle.axis])};
 const point={x:handle.axis==="y"?handle.point.x:p.x,y:handle.axis==="x"?handle.point.y:p.y};
 if(handle.type==="translate")return handle.axis==="x"?{dx:clean(point.x-handle.reference.x)}:{dx:clean(point.x-handle.reference.x),dy:clean(point.y-handle.reference.y)};
 return {cx:clean(point.x),cy:clean(point.y)};
}
export function nudgeHandle(handle,key,step,bounds){
 if(!handle||handle.locked||!SNAP_STEPS.includes(step))return null;
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
 const d=directions[key];if(!d||handle.axis==="x"&&d[1]||handle.axis==="y"&&d[0])return null;
 const p=handleWorldPoint(handle,bounds);if(!p)return null;
 return handlePatch(handle,{x:clean(p.x+d[0]*step),y:clean(p.y+d[1]*step)},bounds);
}
export function dragHandlePoint(camera,bounds,anchor,delta){
 const visible={minX:Math.max(bounds.minX,camera.left),maxX:Math.min(bounds.maxX,camera.right),minY:Math.max(bounds.minY,camera.bottom),maxY:Math.min(bounds.maxY,camera.top)};
 const p=screenToWorld(camera,{x:anchor.x+delta.x,y:anchor.y+delta.y});
 return {world:{x:clamp(p.x,visible.minX,visible.maxX),y:clamp(p.y,visible.minY,visible.maxY)},bounds:visible};
}
