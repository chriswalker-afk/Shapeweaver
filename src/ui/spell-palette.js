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
/** A selected object keeps its fallback dock until its selection or width changes.
 * This avoids ResizeObserver oscillation when docking changes the canvas height. */
export function createPaletteLayout(palette,playfield){
 let selection=null,width=null,docked=false;
 return {update(camera,object,avoid=[]){
  if(!palette||!playfield||!camera||!object){selection=null;return;}
  // One-shot picks temporarily hide the palette; retain a previous dock for
  // this selection rather than resize the world twice when it reappears.
  if(palette.hidden)return;
  if(selection!==object.id||width!==Math.round(camera.width)){
   selection=object.id;width=Math.round(camera.width);docked=camera.width<680;
   palette.setAttribute("data-docked",String(docked));
  }
  if(docked){palette.setAttribute("data-side","dock");return;}
  const place=placeSpellPalette(camera,projectedBounds(camera,object.vertices),{width:palette.offsetWidth,height:palette.offsetHeight},10,avoid);
  if(!place){docked=true;palette.setAttribute("data-docked","true");palette.setAttribute("data-side","dock");return;}
  palette.style.left=Math.round(playfield.offsetLeft+place.x)+"px";palette.style.top=Math.round(playfield.offsetTop+place.y)+"px";palette.setAttribute("data-side",place.side);
 },reset(){selection=null;width=null;docked=false;}};
}
