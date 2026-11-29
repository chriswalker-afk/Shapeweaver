import {projectPreviewHandle,dragHandlePoint} from "../geometry/preview-handles.js";
import {reserveSceneAnchor} from "../rendering/label-layout.js";
const keys=new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"]);
const equalProjection=(a,b)=>a&&b&&["width","height","cx","cy","scale"].every(k=>Math.abs(a[k]-b[k])<1e-7);
const equalRect=(a,b)=>a&&b&&["left","top","width","height"].every(k=>Math.abs(a[k]-b[k])<.5);

/** One DOM hit target, separate from canvas tap selection. A physical
 * gesture owns a frozen projection and an inspector draft transaction. */
export function mountPreviewHandle(button,canvas,playfield,document,view,actions){
 let drag=null,rendered=null;
 const listeners=[],on=(el,type,fn,capture=false)=>{if(el?.addEventListener){el.addEventListener(type,fn,capture);listeners.push([el,type,fn,capture]);}};
 function finish(cancel=false){
  if(!drag)return false;
  const old=drag;drag=null;
  playfield?.removeAttribute?.("data-handle-dragging");playfield?.style?.removeProperty("--handle-held-height");
  button?.removeAttribute?.("data-dragging");
  try{if(button?.hasPointerCapture?.(old.id))button.releasePointerCapture(old.id);}catch{}
  actions.finish(cancel);return true;
 }
 const cancel=()=>finish(true);
 function stillValid(){
  return drag&&actions.canEdit()&&equalProjection(drag.camera,actions.camera())&&equalRect(drag.rect,canvas.getBoundingClientRect());
 }
 function render(ctx,handle,camera,bounds,rect,rulers,sceneLabels){
  if(!button)return;
  const projection=actions.canEdit()?projectPreviewHandle(handle,camera,bounds,rect,rulers):null;
  rendered=projection?{handle,...projection}:null;
  if(drag&&(!projection||!stillValid())){
   const current=drag;view.requestAnimationFrame?.(()=>{if(drag===current)cancel();});
   return;
  }
  button.hidden=!projection;
  if(!projection)return;
  const {anchor,position,world}=projection;
  button.style.left=position.x+"px";button.style.top=position.y+"px";
  button.dataset.axis=handle.axis;button.dataset.locked=String(handle.locked);button.dataset.handleType=handle.type;
  button.dataset.worldX=String(world.x);button.dataset.worldY=String(world.y);
  button.dataset.anchorX=String(anchor.x);button.dataset.anchorY=String(anchor.y);
  const glyph=button.querySelector?.("span");
  if(glyph)glyph.textContent=handle.locked?"🔒":handle.axis==="x"?"↔":handle.axis==="y"?"↕":"✥";
  const location=handle.type==="reflect"?handle.axis+" = "+handle.value:"("+world.x+", "+world.y+")";
  const name=handle.label+" "+location+(handle.locked?". Fixed by this mechanism.":". Drag or use arrow keys to adjust; Escape cancels a drag.");
  button.setAttribute("aria-label",name);button.setAttribute("aria-disabled",String(handle.locked));button.title=name;
  if(sceneLabels){reserveSceneAnchor(sceneLabels,position,15);reserveSceneAnchor(sceneLabels,anchor,5);const length=Math.hypot(position.x-anchor.x,position.y-anchor.y);for(let t=5;t<length-10;t+=6)reserveSceneAnchor(sceneLabels,{x:anchor.x+(position.x-anchor.x)*t/length,y:anchor.y+(position.y-anchor.y)*t/length},3); }
  if(Math.hypot(position.x-anchor.x,position.y-anchor.y)>1){
   ctx.save();ctx.strokeStyle="#ffe6b4";ctx.lineWidth=1.5;ctx.setLineDash?.([3,3]);ctx.beginPath();ctx.moveTo(anchor.x,anchor.y);ctx.lineTo(position.x,position.y);ctx.stroke();ctx.setLineDash?.([]);ctx.restore();
  }
 }
 on(button,"pointerdown",e=>{
  if(e.button!==undefined&&e.button!==0||e.isPrimary===false||!rendered||rendered.handle.locked||drag||!actions.canEdit())return;
  const camera=actions.camera(),rect=canvas.getBoundingClientRect();if(!camera||!rect.width||!rect.height)return;
  e.preventDefault();e.stopPropagation?.();
  drag={id:e.pointerId,camera,rect,anchor:{...rendered.anchor},start:{x:e.clientX,y:e.clientY},moved:false};
  if(!actions.begin()){drag=null;return;}
  playfield?.style?.setProperty("--handle-held-height",rect.height+"px");playfield?.setAttribute?.("data-handle-dragging","true");
  button.dataset.dragging="true";button.focus?.({preventScroll:true});
  try{button.setPointerCapture?.(e.pointerId);}catch{cancel();return;}
  actions.redraw();
 });
 function move(e){
  if(!drag||e.pointerId!==drag.id)return;
  e.preventDefault?.();e.stopPropagation?.();
  if(!stillValid()){cancel();return;}
  const delta={x:(e.clientX-drag.start.x)*drag.camera.width/drag.rect.width,y:(e.clientY-drag.start.y)*drag.camera.height/drag.rect.height};
  if(!drag.moved&&Math.hypot(delta.x,delta.y)<3)return;
  drag.moved=true;
  const target=dragHandlePoint(drag.camera,actions.bounds(),drag.anchor,delta);
  actions.move(target.world,target.bounds);
 }
 on(button,"pointermove",move);
 on(button,"pointerup",e=>{if(drag&&e.pointerId===drag.id){move(e);if(drag)finish(false);}});
 on(button,"pointercancel",e=>{if(drag&&e.pointerId===drag.id)cancel();});
 on(button,"lostpointercapture",e=>{if(drag&&e.pointerId===drag.id)cancel();});
 on(button,"click",e=>{e.preventDefault?.();e.stopPropagation?.();});
 on(button,"keydown",e=>{
  if(!keys.has(e.key))return;
  e.preventDefault();e.stopPropagation?.();
  if(!drag&&actions.canEdit()&&!rendered?.handle.locked)actions.nudge(e.key);
 });
 on(document,"pointerdown",e=>{if(drag&&e.pointerId!==drag.id)cancel();},true);
 on(document,"scroll",()=>{if(drag&&!stillValid())cancel();},true);
 on(view,"resize",cancel);on(view,"blur",cancel);
 on(document,"visibilitychange",()=>{if(document.hidden)cancel();});
 return {render,cancel,get dragging(){return Boolean(drag);},focus(){if(!button||button.hidden)return false;button.scrollIntoView?.({block:"nearest",inline:"nearest"});button.focus?.({preventScroll:true});return true;},destroy(){cancel();for(const [el,t,fn,c] of listeners)el.removeEventListener?.(t,fn,c);}};
}
