import {worldToScreen} from "./camera.js";
import {issuePoints} from "../transformations/issue-evidence.js";
const colour=role=>role==="constraint"?"#ffe3a0":role==="image"?"#f6c8c1":"#ffb1a8";
/** Outline actual validator witnesses. Dashed obstruction outlines identify
 * the rejected obstacle, not a fabricated exact intersection. No labels,
 * extra draggable anchors, or physics geometry are added. */
export function drawIssueEvidence(ctx,camera,bounds,issue){
 if(!issue?.parts?.length)return [];
 const screen=p=>worldToScreen(camera,{x:p[0],y:p[1]});
 const a=screen([bounds.minX,bounds.maxY]),b=screen([bounds.maxX,bounds.minY]);
 ctx.save();ctx.beginPath();ctx.rect(Math.max(0,a.x),Math.max(0,a.y),Math.max(0,Math.min(camera.width,b.x)-Math.max(0,a.x)),Math.max(0,Math.min(camera.height,b.y)-Math.max(0,a.y)));ctx.clip();
 const drawn=[];
 for(const part of issue.parts){
  const ps=part.points.map(screen);
  if(!ps.length)continue;
  ctx.strokeStyle="#211c31";ctx.lineWidth=5;ctx.lineJoin="round";ctx.setLineDash?.([]);
  ctx.beginPath();
  if(part.kind==="point"){
   ctx.arc(ps[0].x,ps[0].y,8,0,Math.PI*2);
  }else{
   ps.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
   if(part.kind==="polygon")ctx.closePath();
  }
  ctx.stroke();ctx.strokeStyle=colour(part.role);ctx.lineWidth=2.5;ctx.setLineDash?.(part.role==="constraint"?[6,4]:[4,3]);ctx.stroke();
  if(part.kind==="polygon"&&part.role==="obstruction"){ctx.fillStyle="rgba(255,110,104,.13)";ctx.fill();}
  drawn.push({role:part.role,kind:part.kind,points:part.points.map(p=>[...p])});
 }
 ctx.restore();return drawn;
}
/** Focus only the actual witness. For huge bounds/lines the full-room
 * camera remains appropriate; no hidden target or solution is consulted. */
export function issueFocusBounds(issue,bounds){
 const points=issuePoints(issue).map(([x,y])=>[Math.max(bounds.minX,Math.min(bounds.maxX,x)),Math.max(bounds.minY,Math.min(bounds.maxY,y))]);
 return points.length?{minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minY:Math.min(...points.map(p=>p[1])),maxY:Math.max(...points.map(p=>p[1]))}:null;
}
