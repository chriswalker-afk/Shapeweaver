import {worldToScreen} from "./camera.js";
import {polygonBounds} from "../geometry/world.js";
export const SPELL_COLOURS=Object.freeze({translate:"#8ce0e9",rotate:"#f6cc81",enlarge:"#a4e6aa",reflect:"#d3b1f9"});
/** Smooth visual easing only. Collision geometry and move timing remain exact. */
export function castProgress(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
export function drawCastAura(ctx,camera,object,type,progress){
  if(!object)return;
  const b=polygonBounds(object.vertices),p=worldToScreen(camera,{x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2});
  const r=Math.max(8,Math.min(42,Math.max(b.maxX-b.minX,b.maxY-b.minY)*camera.scale*.36)),alpha=Math.sin(Math.PI*Math.max(0,Math.min(1,progress)));
  ctx.save();ctx.globalAlpha=alpha*.8;ctx.strokeStyle=SPELL_COLOURS[type]??"#f5d69a";ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(p.x,p.y,r*(.7+.65*progress),0,Math.PI*2);ctx.stroke();
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4+progress*.5,rad=r*(.8+.35*progress);
    const x=p.x+Math.cos(angle)*rad,y=p.y+Math.sin(angle)*rad,size=2+2*alpha;
    ctx.beginPath();ctx.moveTo(x-size,y);ctx.lineTo(x+size,y);ctx.moveTo(x,y-size);ctx.lineTo(x,y+size);ctx.stroke();
  }
  ctx.restore();
}

/** Deterministic, bounded magic stream from the staff crystal to the moving
 * object. The curve is cosmetic, never the mathematical transformation path. */
export function staffMagicGeometry(tip,target,progress){
 const t=Math.max(0,Math.min(1,progress)),dx=target.x-tip.x,dy=target.y-tip.y;
 const distance=Math.hypot(dx,dy),arch=Math.min(42,distance*.19);
 const control={x:(tip.x+target.x)/2,y:Math.min(tip.y,target.y)-arch};
 const at=u=>{const v=1-u;return {x:v*v*tip.x+2*v*u*control.x+u*u*target.x,y:v*v*tip.y+2*v*u*control.y+u*u*target.y};};
 const energy=Math.sin(Math.PI*t),head=Math.min(1,t*2.5);
 const particles=Array.from({length:14},(_,i)=>{
  const u=head-i*.065;if(u<0||u>1)return null;
  const p=at(u),drift=Math.sin(i*2.37+t*9)*Math.min(4,distance*.025)*Math.sin(Math.PI*u);
  return {x:p.x,y:p.y+drift,size:1.15+1.8*(1-i/14)*energy,alpha:energy*(1-i/18)};
 }).filter(Boolean);
 return {control,energy,head:at(head),particles};
}
export function drawStaffMagic(ctx,camera,tip,target,type,progress,effect="classic-magic"){
 const end=worldToScreen(camera,target),g=staffMagicGeometry(tip,end,progress);
 if(g.energy<=.0001)return;
 const colour=SPELL_COLOURS[type]??"#f5d69a",r=3+3*g.energy;
 ctx.save();ctx.fillStyle=colour;ctx.strokeStyle=colour;ctx.lineCap="round";
 ctx.globalAlpha=g.energy*.22;ctx.lineWidth=1.5;
 ctx.beginPath();ctx.moveTo(tip.x,tip.y);ctx.quadraticCurveTo(g.control.x,g.control.y,end.x,end.y);ctx.stroke();
 ctx.globalAlpha=g.energy*.5;ctx.beginPath();ctx.arc(tip.x,tip.y,r*1.8,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=g.energy*.9;ctx.fillStyle="#fff4d8";ctx.beginPath();ctx.arc(tip.x,tip.y,r*.65,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=colour;
 for(const p of g.particles){ctx.globalAlpha=p.alpha;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}
 ctx.globalAlpha=g.energy*.85;ctx.fillStyle="#fff4d8";ctx.beginPath();ctx.arc(g.head.x,g.head.y,2+g.energy*1.5,0,Math.PI*2);ctx.fill();
 // Supplement the original colour-coded stream; never recolour the
 // mathematical image, axes, preview, spell type or collision geometry.
 if(effect==="firefly-magic"||effect==="starlight-magic"){
  const stars=effect==="starlight-magic";
  ctx.fillStyle=stars?"#dfc6ff":"#ffe0a0";
  for(const [i,p] of g.particles.entries()){
   const x=p.x+Math.cos(i*2.4+progress*7)*5,y=p.y+Math.sin(i*2.4+progress*7)*6,s=2.4+p.size*.7;
   ctx.globalAlpha=p.alpha*.84;ctx.beginPath();
   if(stars){for(let k=0;k<8;k++){const a=k*Math.PI/4-Math.PI/2,r=k%2?s*.32:s;const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;if(k===0)ctx.moveTo(u,v);else ctx.lineTo(u,v);}ctx.closePath();}
   else ctx.arc(x,y,s*.65,0,Math.PI*2);
   ctx.fill();
  }
 }
 // Distinct bounded cosmetic decorations, in addition to the exact same
 // spell-coloured base stream. No geometry, timing or semantic recolouring.
 if(effect==="ember-magic"){
  ctx.fillStyle="#ffc078";ctx.strokeStyle="#ffdfad";ctx.lineWidth=.8;
  for(const [i,p] of g.particles.entries()){
   const x=p.x+Math.cos(i*2.37+progress*7)*5,y=p.y-3-Math.sin(i+progress*5)**2*8,s=2+p.size;
   ctx.globalAlpha=p.alpha*.8;ctx.beginPath();ctx.moveTo(x,y-s*1.7);ctx.quadraticCurveTo(x+s*1.6,y+s,x,y+s);ctx.quadraticCurveTo(x-s*1.2,y+s,x,y-s*1.7);ctx.closePath();ctx.fill();ctx.stroke();
  }
 }
 if(effect==="aurora-magic"){
  for(const [j,color] of ["#aef3cf","#c4b0ff"].entries()){
   ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.globalAlpha=g.energy*.56;ctx.beginPath();
   // Follow the currently visible stream, not the puzzle's future image.
   for(const [i,p] of g.particles.entries()){
    const y=p.y+Math.sin(i*.77+progress*6+j*Math.PI)*5,x=p.x;
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }
   ctx.stroke();
  }
 }
 ctx.restore();
}
