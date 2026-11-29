import {worldToScreen} from "../rendering/camera.js";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

/** Pick a non-overlapping position in CSS pixels, or return null for the dock.
 * The entire card must fit; no magic coordinates or canvas backing pixels. */
export function placeSpellPalette(viewport,object,card,gap=10,avoid=[]){
 const {width,height}=viewport,{width:w,height:h}=card;
 if(![width,height,w,h,object.left,object.right,object.top,object.bottom].every(Number.isFinite)||w<=0||h<=0||width<w+2*gap||height<h+2*gap)return null;
 if(object.right<0||object.left>width||object.bottom<0||object.top>height)return null;
 const x=clamp((object.left+object.right-w)/2,gap,width-w-gap);
 const y=clamp((object.top+object.bottom-h)/2,gap,height-h-gap);
 const options=[{x,y:object.top-h-gap,side:"above"},{x,y:object.bottom+gap,side:"below"},{x:object.right+gap,y,side:"right"},{x:object.left-w-gap,y,side:"left"}];
 const reserved=avoid.filter(r=>[r.left,r.right,r.top,r.bottom].every(Number.isFinite));
 return options.find(p=>p.x>=gap&&p.y>=gap&&p.x+w<=width-gap&&p.y+h<=height-gap&&
  reserved.every(r=>p.x+w+gap<=r.left||p.x>=r.right+gap||p.y+h+gap<=r.top||p.y>=r.bottom+gap))??null;
}
export function projectedBounds(camera,vertices){
 const points=vertices.map(([x,y])=>worldToScreen(camera,{x,y}));
 return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
}
/** Clamp a card in CSS pixels in its canvas-only parent. */
export function clampSpellCard(view,card,p,gap=6){
 const xmax=Math.max(0,view.width-card.width),ymax=Math.max(0,view.height-card.height),xmin=Math.min(gap,xmax/2),ymin=Math.min(gap,ymax/2);
 return {x:clamp(p.x,xmin,xmax-xmin),y:clamp(p.y,ymin,ymax-ymin)};
}
function overlap(p,c,r){return Math.max(0,Math.min(p.x+c.width,r.right)-Math.max(p.x,r.left))*Math.max(0,Math.min(p.y+c.height,r.bottom)-Math.max(p.y,r.top));}
export function edgeSpellCard(view,card,avoid=[]){
 return [{x:6,y:6},{x:view.width-card.width-6,y:6},{x:6,y:view.height-card.height-6},{x:view.width-card.width-6,y:view.height-card.height-6}].map(p=>clampSpellCard(view,card,p)).sort((a,b)=>avoid.reduce((n,r)=>n+overlap(a,card,r)-overlap(b,card,r),0))[0];
}
/** Position only the floating card. A detached shelf must not overwrite the saved manual position. */
export function createPaletteLayout(palette,playfield,{grip=null,resetButton=null,onPositionChange=()=>{}}={}){
 let selection=null,position=null,manual=false,drag=null,last=null,signature="",side="auto",written="";
 const listeners=[],on=(el,event,fn)=>{if(el?.addEventListener){el.addEventListener(event,fn);listeners.push([el,event,fn]);}};
 const size=()=>({width:palette.offsetWidth,height:palette.offsetHeight});
 function write(p,nextSide){
  position=clampSpellCard(last.camera,size(),p);side=nextSide;
  if(palette.style){palette.style.left=Math.round(position.x)+"px";palette.style.top=Math.round(position.y)+"px";}
  palette.setAttribute("data-docked","false");palette.setAttribute("data-side",side);palette.setAttribute("data-manual-position",String(manual));
  const key=[Math.round(position.x),Math.round(position.y),palette.offsetWidth,palette.offsetHeight].join("|");
  if(key!==written){written=key;onPositionChange();}
 }
 function update(camera,object,avoid=[],key=object?.id??"list"){
  if(!palette||!playfield||!camera||palette.hidden||(palette.dataset?.review==="true"||palette.dataset?.entry==="shelf"||palette.dataset?.entry==="picking"))return;
  if(selection!==key){selection=key;position=null;manual=false;signature="";drag=null;palette.setAttribute("data-dragging","false");}
  last={camera,object,avoid,key};const card=size();if(!card.width||!card.height)return;
  const box=object?projectedBounds(camera,object.vertices):null,sig=[camera.width,camera.height,camera.cx,camera.cy,camera.scale,card.width,card.height,palette.dataset?.step,palette.dataset?.picking].join("|");
  if(manual&&position){write(position,"manual");return;}
  if(position&&sig===signature){write(position,side);return;}
  const near=box&&placeSpellPalette(camera,box,card,8,avoid);
  signature=sig;write(near??edgeSpellCard(camera,card,box?[box,...avoid]:avoid),near?.side??"edge");
 }
 function resetPosition(){manual=false;position=null;signature="";if(last)update(last.camera,last.object,last.avoid,last.key);}
 function finish(e){if(drag&&e.pointerId===drag.id){
  const id=drag.id;drag=null;palette?.setAttribute("data-dragging","false");
  if(grip?.hasPointerCapture?.(id))grip.releasePointerCapture(id);
 }}
 on(grip,"pointerdown",e=>{
  if(!last||!position||palette.hidden||(palette.dataset?.review==="true"||palette.dataset?.entry==="shelf"||palette.dataset?.entry==="picking")||(e.button!==undefined&&e.button!==0)||drag)return;
  e.preventDefault?.();e.stopPropagation?.();grip.focus?.({preventScroll:true});manual=true;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...position}};palette.setAttribute("data-dragging","true");grip.setPointerCapture?.(e.pointerId);
 });
 on(grip,"pointermove",e=>{
  if(!drag||e.pointerId!==drag.id||!last)return;
  e.preventDefault?.();e.stopPropagation?.();write({x:drag.start.x+e.clientX-drag.x,y:drag.start.y+e.clientY-drag.y},"manual");
 });
 for(const event of ["pointerup","pointercancel","lostpointercapture"])on(grip,event,finish);
 on(grip,"keydown",e=>{
  if(!last||!position||palette.hidden||(palette.dataset?.review==="true"||palette.dataset?.entry==="shelf"||palette.dataset?.entry==="picking"))return;
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code];
  if(!delta&&e.code!=="Home")return;
  e.preventDefault?.();e.stopPropagation?.();if(e.code==="Home"){resetPosition();return;}
  manual=true;const step=e.shiftKey?32:8;write({x:position.x+step*delta[0],y:position.y+step*delta[1]},"manual");
 });
 on(grip,"dblclick",resetPosition);on(resetButton,"click",resetPosition);
 return {update,resetPosition,reset(){selection=null;position=null;manual=false;drag=null;last=null;signature="";palette?.setAttribute("data-dragging","false");},destroy(){for(const [el,event,fn] of listeners)el.removeEventListener?.(event,fn);}};
}
