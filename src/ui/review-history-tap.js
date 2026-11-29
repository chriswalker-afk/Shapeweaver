/**
 * Chromium can omit a compatibility click after a captured touch drag.
 * As with canvas taps, activate on a completed, stationary primary touch.
 * Keep native mouse/keyboard button activation. Suppress the touch's
 * compatibility click even if the history update reveals another control.
 * No pointerdown cancellation or forced capture: page scroll/pinch still win.
 */
export function mountReviewHistoryTap(document,view,entries){
 const controls=entries.filter(([button])=>button),listeners=[];
 let pending=null,consumed=null;
 const on=(el,name,fn,capture=false)=>{if(el?.addEventListener){el.addEventListener(name,fn,capture);listeners.push([el,name,fn,capture]);}};
 const touchOrigin=e=>e.pointerType==="touch"||Boolean(e.sourceCapabilities?.firesTouchEvents);
 const available=button=>!button.disabled&&!button.hidden;
 const near=(e,p)=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=10;
 const reset=()=>{pending=null;consumed=null;};
 on(document,"pointerdown",e=>{
  if(e.pointerType!=="mouse"||!touchOrigin(e))consumed=null;
  // A second touch or a different input cancels the pending tap.
  if(pending&&e.pointerId!==pending.id)pending=null;
 },true);
 on(document,"pointermove",e=>{if(pending&&e.pointerId===pending.id&&!near(e,pending))pending=null;},true);
 for(const name of ["pointercancel","lostpointercapture"])on(document,name,e=>{if(pending?.id===e.pointerId)pending=null;},true);
 on(document,"click",e=>{
  if(!consumed||e.detail===0)return;
  if(!touchOrigin(e)&&!(e.detail>0&&near(e,consumed)))return;
  if(e.pointerId!==consumed.id&&!near(e,consumed))return;
  consumed=null;e.preventDefault?.();e.stopImmediatePropagation?.();
 },true);
 for(const [button,activate] of controls){
  on(button,"pointerdown",e=>{
   if(e.pointerType!=="touch"||e.isPrimary===false||(e.button!==undefined&&e.button!==0)||!available(button))return;
   pending={button,id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  on(button,"pointerup",e=>{
   if(e.pointerType!=="touch"||!pending||pending.button!==button||pending.id!==e.pointerId)return;
   const valid=near(e,pending)&&available(button)&&e.isPrimary!==false;pending=null;
   if(!valid)return;
   const hit=document.elementFromPoint?.(e.clientX,e.clientY);
   if(typeof document.elementFromPoint==="function"&&hit!==button&&!button.contains?.(hit))return;
   consumed={id:e.pointerId,x:e.clientX,y:e.clientY};
   button.focus?.({preventScroll:true});activate();
  });
  on(button,"click",e=>{if((e.detail===0||!touchOrigin(e))&&available(button))activate();});
 }
 on(view,"blur",reset);on(document,"visibilitychange",reset);
 return {reset,destroy(){reset();for(const [el,name,fn,capture] of listeners)el.removeEventListener?.(name,fn,capture);}};
}
