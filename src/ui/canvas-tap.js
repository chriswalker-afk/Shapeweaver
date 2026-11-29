/**
 * A canvas tap is a primary touch down/up within 10 CSS pixels, not a
 * browser-generated click. Chromium can suppress the next compatibility
 * click after a captured card drag. Mouse and keyboard clicks remain native.
 * No preventDefault on touch: browser scrolling/pinch can cancel the gesture.
 */
export function mountCanvasTap(canvas,document,view,activate,enabled=()=>true){
 const listeners=[],on=(el,name,fn,capture=false)=>{if(el?.addEventListener){el.addEventListener(name,fn,capture);listeners.push([el,name,fn,capture]);}};
 let pending=null,consumed=null;
 function reset(){pending=null;consumed=null;}
 const touchOrigin=e=>e.pointerType==="touch"||Boolean(e.sourceCapabilities?.firesTouchEvents);
 // The card may appear underneath the release before Chromium dispatches
 // its compatibility click. Suppress that click in capture phase, wherever
 // it is retargeted. A new genuine pointerdown starts a fresh interaction.
 on(document,"pointerdown",e=>{
  if(e.pointerType!=="mouse"||!touchOrigin(e))consumed=null;
  if(e.pointerType==="touch"&&e.isPrimary===false)pending=null;
 },true);
 on(document,"click",e=>{
  if(!consumed)return;
  const samePoint=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Math.hypot(e.clientX-consumed.x,e.clientY-consumed.y)<=10;
  // Some older compatibility MouseEvents have no pointerType or source
  // capabilities. A matching click without a new pointerdown is still
  // the completed touch's click, not a new physical mouse interaction.
  if(!touchOrigin(e)&&!(e.detail>0&&samePoint))return;
  if(!samePoint&&e.pointerId!==consumed.id)return;
  consumed=null;e.preventDefault?.();e.stopImmediatePropagation?.();
 },true);
 function matches(e){return pending&&e.pointerId===pending.id;}
 function travelled(e){return Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>10;}
 on(canvas,"pointerdown",e=>{
  if(e.pointerType!=="touch")return;
  if(e.isPrimary===false||pending){reset();return;}
  if(!enabled()||(e.button!==undefined&&e.button!==0))return;
  pending={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 // The document capture listener also rejects multi-touch when the
 // second finger starts off the canvas.
 on(canvas,"pointermove",e=>{if(matches(e)&&travelled(e))reset();});
 for(const name of ["pointercancel","lostpointercapture"])on(canvas,name,e=>{if(matches(e))reset();});
 on(canvas,"pointerup",e=>{
  if(e.pointerType!=="touch"||!matches(e))return;
  const valid=!travelled(e)&&enabled();pending=null;
  if(!valid)return;
  // Implicit touch capture can deliver an up over a card/control or outside
  // the canvas. Do not convert that release into a world action.
  const hit=document.elementFromPoint?.(e.clientX,e.clientY);
  if(typeof document.elementFromPoint==="function"&&hit!==canvas)return;
  consumed={id:e.pointerId,x:e.clientX,y:e.clientY};
  activate(e);
 });
 on(canvas,"click",e=>{
  if(touchOrigin(e))return;
  if(enabled())activate(e);
 });
 on(view,"blur",reset);on(document,"visibilitychange",reset);
 return {reset,destroy(){reset();for(const [el,name,fn,capture] of listeners)el.removeEventListener?.(name,fn,capture);}};
}
