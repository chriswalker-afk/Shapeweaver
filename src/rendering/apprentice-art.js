import {worldToScreen} from "./camera.js";
import {apprenticePose,staffTipLocal} from "./apprentice-motion.js";
import {DEFAULT_LOADOUT,COSMETIC_ASSETS} from "../core/cosmetic-catalog.js";
export const APPRENTICE_LAYERS=Object.freeze({
 apprenticeBody:"characters/apprentice-body.svg",
 apprenticeScarf:"characters/apprentice-scarf.svg",
 apprenticeStaff:"characters/apprentice-staff.svg"
});
export const WARDROBE_ART=Object.freeze({apprentice:"characters/apprentice.svg",...APPRENTICE_LAYERS,...COSMETIC_ASSETS});
export function costumeLayers(art,loadout=DEFAULT_LOADOUT){
 const robe=loadout.robe??DEFAULT_LOADOUT.robe,scarf=loadout.scarf??DEFAULT_LOADOUT.scarf,staff=loadout.staff??DEFAULT_LOADOUT.staff;
 const customRobe=robe!==DEFAULT_LOADOUT.robe&&art[robe]&&art[robe+"-arm"];
 const customScarf=scarf!==DEFAULT_LOADOUT.scarf&&art[scarf]&&art[scarf+"-neck"];
 const customStaff=staff!==DEFAULT_LOADOUT.staff&&art[staff]&&art["apprentice-arm"];
 const split=Boolean((customRobe||customStaff)&&art["apprentice-shaft"]);
 return {
  body:(customRobe&&split&&art[robe])||art.apprenticeBody,
  scarf:customScarf?art[scarf]:art.apprenticeScarf,
  neck:customScarf?art[scarf+"-neck"]:null,
  arm:split?art[customRobe?robe+"-arm":"apprentice-arm"]:null,
  staff:split?(customStaff?art[staff]:art["apprentice-shaft"]):art.apprenticeStaff,
  custom:Boolean(split||customScarf),split
 };
}
function pivot(ctx,x,y,angle){ctx.translate(x,y);ctx.rotate(angle);ctx.translate(-x,-y);}
function drawLeg(ctx,leg){
 const {hip,knee,ankle,far}=leg;
 const path=()=>{ctx.beginPath();ctx.moveTo(hip.x,hip.y);ctx.lineTo(knee.x,knee.y);ctx.lineTo(ankle.x,ankle.y);};
 ctx.save();ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#34283d";ctx.lineWidth=15;path();ctx.stroke();
 ctx.strokeStyle=far?"#443341":"#62505a";ctx.lineWidth=11;path();ctx.stroke();
 ctx.translate(ankle.x,ankle.y);ctx.rotate(leg.angle);
 ctx.beginPath();ctx.moveTo(-7,-4);ctx.lineTo(6,-4);ctx.lineTo(15,4);ctx.quadraticCurveTo(16,8,10,8);ctx.lineTo(-9,8);ctx.quadraticCurveTo(-12,6,-9,1);ctx.closePath();
 ctx.fillStyle=far?"#60434a":"#89614f";ctx.strokeStyle="#34283d";ctx.lineWidth=2;ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(-7,5);ctx.lineTo(12,5);ctx.strokeStyle="#ba9270";ctx.lineWidth=1;ctx.stroke();ctx.restore();
}
/** Art is registered to the original sole at (60,157). No sprite resizing
 * changes the physical body. The static original is the asset-loading and
 * reduced-motion fallback, with the same foot anchor. */
export function drawApprentice(ctx,camera,player,art,reducedMotion,{motion,cast,loadout=DEFAULT_LOADOUT}={}){
 const p=worldToScreen(camera,player),h=camera.scale*1.72,w=h*120/168,k=h/168;
 const layers=costumeLayers(art,loadout);
 // Reduced motion retains equipped cosmetics in a planted neutral pose.
 const pose=reducedMotion?apprenticePose({...player,grounded:true,climbing:false},undefined,null):apprenticePose(player,motion,cast);
 const rig=(!reducedMotion||layers.custom)&&layers.body&&layers.scarf&&layers.staff&&(!layers.split||layers.arm)&&typeof ctx.scale==="function";
 ctx.save();
 if(!rig){
  ctx.translate(p.x,p.y);
  if(typeof ctx.scale==="function")ctx.scale(pose.facing,1);
  if(art.apprentice)ctx.drawImage(art.apprentice,-w*.5,-h*157/168,w,h);
  else{ctx.fillStyle="#9670b3";ctx.fillRect(-w*.3,-h*.55,w*.6,h*.55);ctx.beginPath();ctx.arc(0,-h*.72,w*.3,0,Math.PI*2);ctx.fill();}
  ctx.restore();
  return {mode:reducedMotion?"static":pose.mode,tip:{x:p.x+pose.facing*44*k,y:p.y-95*k}};
 }
 ctx.translate(p.x,p.y);ctx.scale(k*pose.facing,k);ctx.translate(-60,-157);
 ctx.save();ctx.globalAlpha=.32;ctx.fillStyle="#201a28";ctx.beginPath();ctx.ellipse(60,158,36,5,0,0,Math.PI*2);ctx.fill();ctx.restore();
 for(const limb of pose.legs)drawLeg(ctx,limb);
 ctx.save();ctx.translate(0,pose.bob);pivot(ctx,60,124,pose.lean);
 ctx.save();pivot(ctx,40,73,pose.scarf);ctx.drawImage(layers.scarf,0,0,120,168);ctx.restore();
 ctx.drawImage(layers.body,0,0,120,168);
 if(layers.neck)ctx.drawImage(layers.neck,0,0,120,168);
 ctx.save();pivot(ctx,76,88,pose.staff);if(layers.arm)ctx.drawImage(layers.arm,0,0,120,168);ctx.drawImage(layers.staff,0,0,120,168);ctx.restore();
 ctx.restore();ctx.restore();
 const tip=staffTipLocal(pose);
 return {mode:reducedMotion?"static":pose.mode,tip:{x:p.x+pose.facing*(tip.x-60)*k,y:p.y+(tip.y-157)*k}};
}
