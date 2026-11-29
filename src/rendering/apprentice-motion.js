// Render-only animation. No movement, collision, cast or score rules live here.
const TAU=Math.PI*2;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const approach=(a,b,d)=>a<b?Math.min(a+d,b):Math.max(a-d,b);
export const STRIDE_LENGTH=1.55;
export function createApprenticeMotion(){return {phase:0,stride:0,landing:0};}
export function advanceApprenticeMotion(state,before,after,dt){
 if(after.event==="respawn"||after.event==="reset-required"||after.event==="exit")return createApprenticeMotion();
 const walking=after.grounded&&!after.climbing&&Math.abs(after.vx??0)>.02;
 const climbing=after.climbing&&Math.abs(after.y-before.y)>.0001;
 const distance=walking?Math.abs(after.x-before.x):climbing?Math.abs(after.y-before.y):0;
 const target=walking?clamp(Math.abs(after.vx)/7.2):climbing?1:0;
 return {
  phase:state.phase+distance*TAU/(climbing?1.15:STRIDE_LENGTH),
  stride:approach(state.stride,target,dt*(target>state.stride?12:9)),
  landing:!before.grounded&&after.grounded&&!after.climbing?1:Math.max(0,state.landing-dt/.16)
 };
}
/** Interpolate only the displayed pose. A respawn/undo/level switch is a snap. */
export function interpolateApprentice(before,after,previousMotion,motion,alpha=1){
 const t=clamp(Number.isFinite(alpha)?alpha:1);
 if(before===after||["respawn","reset-required","exit"].includes(after.event))return {player:after,motion};
 return {player:{...after,x:lerp(before.x,after.x,t),y:lerp(before.y,after.y,t)},
  motion:{phase:lerp(previousMotion.phase,motion.phase,t),stride:lerp(previousMotion.stride,motion.stride,t),landing:lerp(previousMotion.landing,motion.landing,t)}};
}
const smooth=t=>t*t*(3-2*t);
const cycle=t=>((t%1)+1)%1;
/** Stance travels backwards along the floor; swing lifts and returns forward.
 * Opposite feet are half a cycle apart. Registration is the original 120×168 art. */
function walkFoot(phase,hip,amount){
 const t=cycle(phase),contact=.56,span=21*amount;
 if(t<contact)return {x:hip+lerp(span,-span,t/contact),y:149,angle:0};
 const u=(t-contact)/(1-contact);
 return {x:hip+lerp(-span,span,smooth(u)),y:149-16*amount*Math.sin(Math.PI*u),angle:.22*amount*Math.sin(TAU*u)};
}
function leg(hip,foot,bob,far){
 const h={x:hip,y:124+bob},a={x:foot.x,y:foot.y};
 // A visible knee bend, forward in local facing coordinates; the sole
 // remains anchored at y=157 throughout the stance portion of the cycle.
 const bend=3+Math.max(0,149-a.y)*.42;
 return {hip:h,knee:{x:lerp(h.x,a.x,.52)+bend,y:lerp(h.y,a.y,.53)},ankle:a,angle:foot.angle??0,far};
}
export function apprenticePose(player,motion=createApprenticeMotion(),cast=null){
 const t=motion.phase/TAU,amount=clamp(motion.stride),land=clamp(motion.landing);
 const facing=cast&&Number.isFinite(cast.targetX)&&Math.abs(cast.targetX-player.x)>.03?Math.sign(cast.targetX-player.x):(player.facing===-1?-1:1);
 let mode="idle",bob=0,lean=0,scarf=0,staff=0,feet=[{x:49,y:149},{x:73,y:149}];
 if(cast){
  mode="cast";const p=clamp(cast.progress),lift=Math.sin(Math.PI*p)**.7;
  staff=.95*lift;lean=.055*lift;scarf=-.22*lift;bob=-1.8*lift;
  feet=[{x:43,y:149},{x:78,y:149}];
 }else if(player.climbing){
  mode="climb";const s=Math.sin(motion.phase);
  feet=[{x:49,y:145-11*Math.max(0,s)},{x:73,y:145-11*Math.max(0,-s)}];
  staff=-.34+.18*s;scarf=.06*s;
 }else if(player.grounded===false){
  const rise=(player.vy??0)>0;
  mode=rise?"jump-rise":"jump-fall";
  const u=clamp(Math.abs(player.vy??0)/12.2),lift=rise?8+9*u:5+5*(1-u);
  feet=rise?[{x:41-5*u,y:149-lift,angle:-.18},{x:78+5*u,y:149-lift*.7,angle:.22}]
    :[{x:47-6*u,y:149-5*(1-u),angle:.10},{x:76+4*u,y:149-7*(1-u),angle:.15}];
  lean=rise?.08:.025;staff=rise?.26:.10;scarf=rise?-.24:.17;
 }else{
  const walking=amount>.002;
  mode=land>.005?"land":walking?"walk":"idle";
  feet=[walkFoot(t,49,amount),walkFoot(t+.5,73,amount)];
  bob=-2.5*amount*Math.abs(Math.sin(motion.phase))+6*land*(1-land)*4;
  lean=.045*amount;staff=.18*amount*Math.sin(motion.phase+Math.PI);
  scarf=.13*amount*Math.sin(motion.phase-.5);
 }
 return {mode,facing,bob,lean,scarf,staff,legs:[leg(49,feet[0],bob,true),leg(73,feet[1],bob,false)]};
}
function rotatePoint(x,y,px,py,angle){
 const dx=x-px,dy=y-py,c=Math.cos(angle),s=Math.sin(angle);
 return {x:px+dx*c-dy*s,y:py+dx*s+dy*c};
}
/** Same pivot chain as the painted staff, so every spark starts at its crystal. */
export function staffTipLocal(pose){
 const p=rotatePoint(104,62,76,88,pose.staff);
 const b=rotatePoint(p.x,p.y,60,124,pose.lean);
 return {x:b.x,y:b.y+pose.bob};
}
