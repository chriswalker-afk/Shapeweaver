/**
 * A canvas tap is a primary touch down/up within 10 CSS pixels, not a
 * browser-generated click. Chromium can suppress the next compatibility
 * click after a captured card drag. Mouse and keyboard clicks remain native.
 * No preventDefault on touch: browser scrolling/pinch can cancel the gesture.
 */
export function mountCanvasTap(canvas,document,view,activate,enabled=()=>true){
 const listeners=[],on=(el,name,fn)=>{if(el?.addEventListener){el.addEventListener(name,fn);listeners.push([el,name,fn]);}};
 let pending=null;
 function reset(){pending=null;}
 function matches(e){return pending&&e.pointerId===pending.id;}
 function travelled(e){return Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>10;}
 on(canvas,"pointerdown",e=>{
  if(e.pointerType!=="touch")return;
  if(e.isPrimary===false||pending){reset();return;}
  if(!enabled()||(e.button!==undefined&&e.button!==0))return;
  pending={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 // Reject multi-touch even if its second finger starts off the canvas.
 on(document,"pointerdown",e=>{if(e.pointerType==="touch"&&e.isPrimary===false)reset();});
 on(canvas,"pointermove",e=>{if(matches(e)&&travelled(e))reset();});
 for(const name of ["pointercancel","lostpointercapture"])on(canvas,name,e=>{if(matches(e))reset();});
 on(canvas,"pointerup",e=>{
  if(e.pointerType!=="touch"||!matches(e))return;
  const valid=!travelled(e)&&enabled();reset();
  if(!valid)return;
  // Implicit touch capture can deliver an up over a card/control or outside
  // the canvas. Do not convert that release into a world action.
  const hit=document.elementFromPoint?.(e.clientX,e.clientY);
  if(typeof document.elementFromPoint==="function"&&hit!==canvas)return;
  activate(e);
 });
 on(canvas,"click",e=>{
  if(e.pointerType==="touch"||e.sourceCapabilities?.firesTouchEvents)return;
  if(enabled())activate(e);
 });
 on(view,"blur",reset);on(document,"visibilitychange",reset);
 return {reset,destroy(){reset();for(const [el,name,fn] of listeners)el.removeEventListener?.(name,fn);}};
}
