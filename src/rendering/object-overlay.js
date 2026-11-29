import {worldToScreen} from "./camera.js";
import {referencePoints,parseMirrorLine} from "../transformations/preview-math.js";
import {translationReference,requiredRotationCentre} from "../geometry/spell-picking.js";
import {signedRadians} from "../geometry/rotation-sweep.js";
import {createSceneLabels,queueSceneLabel,reserveSceneAnchor,drawSceneLabels,layoutInspectionLabels} from "./label-layout.js";
import {rulerLayout} from "./coordinate-grid.js";
const COLOURS={translate:"#72d2e3",rotate:"#f2c477",enlarge:"#9cdaa4",reflect:"#c5a2f2"};
function screen(camera,[x,y]){return worldToScreen(camera,{x,y});}
function path(ctx,camera,vertices){
  ctx.beginPath();vertices.forEach((v,i)=>{const p=screen(camera,v);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});ctx.closePath();
}
function label(ctx,t,x,y,c){
  ctx.font="600 11px system-ui, sans-serif";ctx.textAlign="left";ctx.textBaseline="middle";ctx.lineJoin="round";
  ctx.lineWidth=3;ctx.strokeStyle="#211c31";ctx.strokeText(t,x,y);ctx.fillStyle=c;ctx.fillText(t,x,y);
}
function dot(ctx,p,c,r=3){
  ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle="#211c31";ctx.lineWidth=1.3;ctx.stroke();
}
/** Keep reference labels inside the visible room, with deterministic leader lines
 * when the preferred position collides with another label. All dots stay exact. */
export function placeReferenceLabels(points,rect,measure,occupied=[]){
  const {placed}=layoutInspectionLabels(points,rect,measure,{reserved:occupied});
  for(const p of placed)occupied.push({left:p.left,right:p.right,top:p.top,bottom:p.bottom});
  return placed.map(p=>({...p,labelX:p.left+5,labelY:p.cy}));
}
function markReferences(ctx,camera,refs,c,prime="",queue,role="reference"){
  const groups=[];
  for(const r of refs){
    const p=screen(camera,r.point),group=groups.find(g=>Math.hypot(g.p.x-p.x,g.p.y-p.y)<.1);
    if(group)group.ids.push(r.id+prime);else groups.push({p,ids:[r.id+prime]});
  }
  for(const g of groups){
    const hinge=g.ids.some(id=>id==="H"+prime||id==="Hinge"+prime),radius=hinge?5:3.5;
    queue.markers??=[];queue.markers.push({p:g.p,c,radius,role});reserveSceneAnchor(queue,g.p,radius+1);
    queueSceneLabel(queue,g.ids.join("/"),g.p.x,g.p.y,c,{priority:role==="target"?4:2,role});
  }
}
function roomRect(camera,bounds){
 const a=screen(camera,[bounds.minX,bounds.maxY]),b=screen(camera,[bounds.maxX,bounds.minY]);
 return {left:Math.max(0,a.x),top:Math.max(0,a.y),right:Math.min(camera.width,b.x),bottom:Math.min(camera.height,b.y)};
}
function annotation(queue,text,p,colour,role="guide",priority=0){
 queueSceneLabel(queue,text,p.x,p.y,colour,{role,priority});
}
function arrowHead(ctx,a,b,c){
 const d=Math.hypot(b.x-a.x,b.y-a.y);if(d<10)return;
 const ux=(b.x-a.x)/d,uy=(b.y-a.y)/d,k=Math.min(9,d*.25);
 ctx.save();ctx.setLineDash?.([]);ctx.strokeStyle=c;ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(b.x-ux*k-uy*k*.48,b.y-uy*k+ux*k*.48);ctx.lineTo(b.x,b.y);ctx.lineTo(b.x-ux*k+uy*k*.48,b.y-uy*k-ux*k*.48);ctx.stroke();ctx.restore();
}
function guideLine(ctx,a,b,c,width=1.5,dash=[4,4]){
 ctx.save();ctx.setLineDash?.(dash);ctx.strokeStyle="#211c31aa";ctx.lineWidth=width+2;line(ctx,a,b);
 ctx.strokeStyle=c;ctx.lineWidth=width;line(ctx,a,b);ctx.restore();
}
function line(ctx,a,b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
function mirrorSegment(line,b){
  if(line.kind==="x")return line.value>=b.minX&&line.value<=b.maxX?[[line.value,b.minY],[line.value,b.maxY]]:null;
  if(line.kind==="y")return line.value>=b.minY&&line.value<=b.maxY?[[b.minX,line.value],[b.maxX,line.value]]:null;
  if(line.kind==="y=x"){const lo=Math.max(b.minX,b.minY),hi=Math.min(b.maxX,b.maxY);return lo<=hi?[[lo,lo],[hi,hi]]:null;}
  const lo=Math.max(b.minX,-b.maxY),hi=Math.min(b.maxX,-b.minY);return lo<=hi?[[lo,-lo],[hi,-hi]]:null;
}
/** Subtle persistent outline; the caller supplies only engine-selectable objects.
 * Layered strokes avoid costly animated blur and remain useful in reduced motion. */
export function drawEnchantedObjects(ctx,camera,bounds,objects,selected,hovered,sceneLabels=null){
  ctx.save();
  const a=screen(camera,[bounds.minX,bounds.maxY]),b=screen(camera,[bounds.maxX,bounds.minY]);
  ctx.beginPath();ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.clip();
  ctx.lineJoin="round";
  for(const o of objects){
    const strong=o.id===hovered||o.id===selected;
    path(ctx,camera,o.vertices);
    for(const [width,colour] of [[7,strong?"#ffe0a244":"#ffe0a21b"],[4,strong?"#ffe0a288":"#ffe0a23b"],[1.2,strong?"#ffe9ba":"#f9dea39e"]]){
      ctx.lineWidth=width;ctx.strokeStyle=colour;ctx.stroke();
    }
    if(o.id===hovered&&o.id!==selected){
      const pts=o.vertices.map(v=>screen(camera,v)),left=Math.min(...pts.map(p=>p.x)),right=Math.max(...pts.map(p=>p.x)),top=Math.min(...pts.map(p=>p.y));
      ctx.font="600 11px system-ui, sans-serif";const t=o.label??o.id,w=ctx.measureText(t).width;
      if(sceneLabels)queueSceneLabel(sceneLabels,t,(left+right)/2,top,"#ffe9bb",{priority:5,role:"hover"});
      else label(ctx,t,Math.max(6,Math.min(camera.width-w-6,(left+right-w)/2)),Math.max(12,top-12),"#ffe9bb");
    }
  }
  ctx.restore();
}
/** Show a source marker and a live snapped cursor, without applying anything. */
export function drawSpellPickGuide(ctx,camera,bounds,object,type,target,sceneLabels=null){
  if(!["translate","rotate","reflect","enlarge"].includes(type))return;
  const c=COLOURS[type],a=screen(camera,[bounds.minX,bounds.maxY]),b=screen(camera,[bounds.maxX,bounds.minY]);
  ctx.save();ctx.beginPath();ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.clip();
  const ref=type==="translate"?translationReference(object):null,centre=type==="rotate"?requiredRotationCentre(object):null;
  const source=ref?screen(camera,ref.point):centre?screen(camera,centre):null;
  if(source){ctx.strokeStyle=c;ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(source.x,source.y,7,0,Math.PI*2);ctx.stroke();if(sceneLabels)reserveSceneAnchor(sceneLabels,source,8);}
  if(target){
    const p=worldToScreen(camera,target.point);
    if(type==="reflect"){
      const mirror=parseMirrorLine(target.raw.line),segment=mirror&&mirrorSegment(mirror,bounds);
      if(segment){ctx.strokeStyle=c;ctx.lineWidth=2.4;ctx.setLineDash?.([6,4]);line(ctx,screen(camera,segment[0]),screen(camera,segment[1]));ctx.setLineDash?.([]);}
    }
    if(ref&&source){ctx.strokeStyle=c;ctx.lineWidth=1.6;ctx.setLineDash?.([4,4]);line(ctx,source,p);ctx.setLineDash?.([]);}
    ctx.strokeStyle="#211c31";ctx.lineWidth=4;line(ctx,{x:p.x-8,y:p.y},{x:p.x+8,y:p.y});line(ctx,{x:p.x,y:p.y-8},{x:p.x,y:p.y+8});
    ctx.strokeStyle=c;ctx.lineWidth=2;line(ctx,{x:p.x-8,y:p.y},{x:p.x+8,y:p.y});line(ctx,{x:p.x,y:p.y-8},{x:p.x,y:p.y+8});
    const text=type==="reflect"?target.raw.line+(target.marked?" · linked mirror":""):(ref?ref.id+"′ ":target.marked?"Marked centre ":"Centre ")+"("+target.point.x+", "+target.point.y+")";
    ctx.font="600 11px system-ui, sans-serif";const w=ctx.measureText(text).width;
    if(sceneLabels){reserveSceneAnchor(sceneLabels,p,8);annotation(sceneLabels,text,p,c,"pick");}
    else label(ctx,text,Math.max(6,Math.min(camera.width-w-6,p.x+10)),Math.max(12,Math.min(camera.height-12,p.y-14)),c);
  }
  ctx.restore();
}
/** Draw above grid. Original geometry, reference vertices, ghost and mathematical construction guides. */
export function drawObjectOverlay(ctx,camera,bounds,objects,selected,preview,{shapeSockets=[],deliveries=[],gridPlan=null,axes=false,sceneLabels=null}={}){
  ctx.save();
  const a=screen(camera,[bounds.minX,bounds.maxY]),b=screen(camera,[bounds.maxX,bounds.minY]);
  ctx.beginPath();ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.clip();
  const rect=roomRect(camera,bounds),queue=sceneLabels??createSceneLabels();
  const reserved=axes?rulerLayout(gridPlan)?.boxes??[]:[];
  for(const slot of shapeSockets.filter(s=>s.objectId===selected)){
    markReferences(ctx,camera,slot.vertices.map((point,i)=>({id:"S"+(i+1),point})),slot.filled?"#c7e9a4":"#e9bd7b","",queue,"target");
  }
  for(const target of deliveries.filter(t=>t.objectId===selected))markReferences(ctx,camera,target.vertices.map((point,i)=>({id:"T"+(i+1),point})),target.filled?"#c7e9a4":"#c6d8ff","",queue,"target");
  for(const o of objects){
    const active=o.id===selected;
    path(ctx,camera,o.vertices);ctx.strokeStyle="#211c31";ctx.lineWidth=active?4:3;ctx.stroke();
    ctx.strokeStyle=active?"#ffe1a5":"#e9d6b2aa";ctx.lineWidth=active?2.6:1;ctx.stroke();
    if(!active)continue;
    const refs=referencePoints(o);
    markReferences(ctx,camera,refs,"#ffe1a5","",queue,"source");
    if(!preview?.geometry||preview.objectId!==o.id)continue;
    const {request,geometry}=preview,c=preview.ok?COLOURS[request.type]:"#ff9b94";
    ctx.save();ctx.setLineDash?.([5,4]);ctx.lineWidth=1.5;ctx.strokeStyle=c;
    if(request.type==="translate"){
      const from=screen(camera,refs[0].point),to=screen(camera,geometry.points[0].point),corner={x:to.x,y:from.y};
      guideLine(ctx,from,to,c,2,[6,4]);arrowHead(ctx,from,to,c);
      // A signed vector is still a vector when one component is zero.
      if(request.dx!==0&&request.dy!==0&&Math.abs(from.x-to.x)>25&&Math.abs(from.y-to.y)>25){
        guideLine(ctx,from,corner,c,1.3,[2,4]);guideLine(ctx,corner,to,c,1.3,[2,4]);
        annotation(queue,"Δx = "+request.dx,{x:(from.x+corner.x)/2,y:from.y},c,"vector-x");
        annotation(queue,"Δy = "+request.dy,{x:corner.x,y:(corner.y+to.y)/2},c,"vector-y");
      }else annotation(queue,"Δx = "+request.dx+" · Δy = "+request.dy,{x:(from.x+to.x)/2,y:(from.y+to.y)/2},c,"vector");
    }
    if(request.type==="reflect"){
      const seg=mirrorSegment(request.line,gridPlan?.visible??bounds);
      if(seg){
        const a=screen(camera,seg[0]),b=screen(camera,seg[1]);
        guideLine(ctx,a,b,c,2.5,[8,4]);
        annotation(queue,request.line.equation,{x:(a.x+b.x)/2,y:(a.y+b.y)/2},c,"mirror");
      }
      for(let i=0;i<o.vertices.length;i++){
        const a=screen(camera,refs[i].point),b=screen(camera,geometry.points[i].point);
        guideLine(ctx,a,b,c,1,[3,4]);
        if(Math.hypot(a.x-b.x,a.y-b.y)>5){const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};dot(ctx,mid,c,2);reserveSceneAnchor(queue,mid,3);}
        // One unobtrusive right-angle marker makes the perpendicular
        // correspondence explicit without crowding every vertex.
        const distance=Math.hypot(b.x-a.x,b.y-a.y);
        if(i===0&&distance>=30){
          const m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},ux=(b.x-a.x)/distance,uy=(b.y-a.y)/distance,t=5;
          const q={x:m.x-ux*t,y:m.y-uy*t},r={x:q.x-uy*t,y:q.y+ux*t},s={x:m.x-uy*t,y:m.y+ux*t};
          ctx.setLineDash?.([]);line(ctx,q,r);line(ctx,r,s);ctx.setLineDash?.([5,4]);
        }
      }
    }
    if(request.centre){
      const p=screen(camera,request.centre);
      // Use the furthest vertex for a readable ray; the hinge may itself be vertex A.
      let index=0,max=0;
      refs.forEach((r,i)=>{const d=Math.hypot(r.point[0]-request.centre[0],r.point[1]-request.centre[1]);if(d>max){max=d;index=i;}});
      const from=screen(camera,refs[index].point),to=screen(camera,geometry.points[index].point);
      ctx.strokeStyle=c;
      if(request.type==="enlarge"){
        // All original vertices and their images lie on rays through the centre.
        for(let i=0;i<o.vertices.length;i++){
          const a=screen(camera,refs[i].point),b=screen(camera,geometry.points[i].point);
          guideLine(ctx,p,request.factor>=1?b:a,c,1.2,[4,4]);
        }
        annotation(queue,"Scale factor "+request.factor,{x:(p.x+to.x)/2,y:(p.y+to.y)/2},c,"factor");
      }
      if(request.type==="rotate"&&max>0){
        guideLine(ctx,p,from,c,1.4,[4,4]);guideLine(ctx,p,to,c,1.4,[4,4]);
        const radius=Math.min(max*camera.scale*.62,120),start=Math.atan2(from.y-p.y,from.x-p.x),delta=-signedRadians(request),end=start+delta;
        ctx.setLineDash?.([]);ctx.beginPath();ctx.arc(p.x,p.y,radius,start,end,delta<0);ctx.strokeStyle="#211c31";ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle=c;ctx.lineWidth=2.2;ctx.stroke();
        const tip={x:p.x+radius*Math.cos(end),y:p.y+radius*Math.sin(end)},tangent=end+Math.sign(delta)*Math.PI/2;
        ctx.setLineDash?.([]);ctx.beginPath();ctx.moveTo(tip.x-8*Math.cos(tangent-.5),tip.y-8*Math.sin(tangent-.5));ctx.lineTo(tip.x,tip.y);ctx.lineTo(tip.x-8*Math.cos(tangent+.5),tip.y-8*Math.sin(tangent+.5));ctx.stroke();
        const middle=start+delta/2;annotation(queue,request.angle+"° "+(request.direction==="clockwise"?"CW":"ACW"),{x:p.x+radius*Math.cos(middle),y:p.y+radius*Math.sin(middle)},c,"angle");
        ctx.setLineDash?.([5,4]);
      }
      ctx.save();ctx.setLineDash?.([]);ctx.strokeStyle="#211c31";ctx.lineWidth=4;ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke();ctx.restore();dot(ctx,p,c,3);
      reserveSceneAnchor(queue,p,8);annotation(queue,"Centre ("+request.centre.join(", ")+")",p,c,"centre");
    }
    drawImageOutline(ctx,camera,geometry.vertices,c,preview.ok);ctx.restore();
    markReferences(ctx,camera,geometry.points,c,"′",queue,"image");
    for(const part of preview.attachedImages??[]){
      ctx.save();drawImageOutline(ctx,camera,part.geometry.vertices,c,preview.ok);ctx.restore();
      markReferences(ctx,camera,part.geometry.points.map(r=>({...r,id:"Beam "+r.id})),c,"′",queue,"attached-image");
    }
  }
  // Exact source markers sit above the construction, not underneath it.
  // A prime-marked image uses a diamond as well as a dashed outline.
  for(const marker of queue.markers??[]){
    const {p,c,radius,role}=marker;
    if(role==="image"||role==="attached-image"){
      ctx.save();ctx.beginPath();ctx.moveTo(p.x,p.y-radius);ctx.lineTo(p.x+radius,p.y);ctx.lineTo(p.x,p.y+radius);ctx.lineTo(p.x-radius,p.y);ctx.closePath();ctx.fillStyle=c;ctx.fill();ctx.strokeStyle="#211c31";ctx.lineWidth=1.3;ctx.stroke();ctx.restore();
    }else dot(ctx,p,c,radius);
  }
  ctx.restore();
  if(!sceneLabels)return drawSceneLabels(ctx,queue,rect,reserved);
}

function drawImageOutline(ctx,camera,vertices,colour,valid){
  path(ctx,camera,vertices);ctx.fillStyle=valid?colour+"32":"rgba(255,110,104,.22)";ctx.fill();
  ctx.setLineDash?.([6,4]);ctx.strokeStyle="#211c31";ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle=colour;ctx.lineWidth=2.6;ctx.stroke();
}

/** The cast is magical: a brief mirror shimmer, not a swept solid. */
export function drawReflectionFlash(ctx,camera,bounds,mirror,progress){
  const seg=mirrorSegment(mirror,bounds);if(!seg)return;
  const a=screen(camera,seg[0]),b=screen(camera,seg[1]),alpha=Math.sin(Math.PI*Math.max(0,Math.min(1,progress)));
  ctx.save();const tl=screen(camera,[bounds.minX,bounds.maxY]),br=screen(camera,[bounds.maxX,bounds.minY]);
  ctx.beginPath();ctx.rect(tl.x,tl.y,br.x-tl.x,br.y-tl.y);ctx.clip();
  ctx.globalAlpha=alpha;ctx.strokeStyle="#c5a2f2";ctx.lineWidth=10;line(ctx,a,b);
  ctx.strokeStyle="#f6e7ff";ctx.lineWidth=2;line(ctx,a,b);ctx.restore();
}

/** Read-only lesson cues. World coordinates are never snapped or applied. */
export function drawTutorialTarget(ctx,camera,bounds,objects,target,sceneLabels=null){
 if(!target)return;
 const colour="#ffe1a1",a=screen(camera,[bounds.minX,bounds.maxY]),b=screen(camera,[bounds.maxX,bounds.minY]);
 ctx.save();ctx.beginPath();ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.clip();
 ctx.strokeStyle=colour;ctx.lineWidth=2.5;ctx.lineJoin="round";
 if(target.kind==="object"){
  const o=objects.find(o=>o.id===target.id);
  if(o){path(ctx,camera,o.vertices);ctx.lineWidth=8;ctx.strokeStyle="#ffe1a155";ctx.stroke();ctx.lineWidth=2.5;ctx.strokeStyle=colour;ctx.stroke();}
 }else if(target.kind==="point"){
  const p=screen(camera,target.point);ctx.beginPath();ctx.arc(p.x,p.y,10,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fillStyle=colour;ctx.fill();
  ctx.font="600 11px system-ui, sans-serif";
  const w=ctx.measureText(target.label).width;
  if(sceneLabels){reserveSceneAnchor(sceneLabels,p,11);annotation(sceneLabels,target.label,p,colour,"tutorial",1);}
  else label(ctx,target.label,Math.max(6,Math.min(camera.width-w-6,p.x+13)),Math.max(12,Math.min(camera.height-12,p.y-17)),colour);
 }else if(target.kind==="mirror"){
  const segment=mirrorSegment({kind:"x",value:target.value},sceneLabels?{minX:Math.max(bounds.minX,camera.left),maxX:Math.min(bounds.maxX,camera.right),minY:Math.max(bounds.minY,camera.bottom),maxY:Math.min(bounds.maxY,camera.top)}:bounds);
  if(segment){ctx.setLineDash?.([7,5]);line(ctx,screen(camera,segment[0]),screen(camera,segment[1]));ctx.setLineDash?.([]);}
  if(segment){const p=screen(camera,sceneLabels?[(segment[0][0]+segment[1][0])/2,(segment[0][1]+segment[1][1])/2]:segment[1]);if(sceneLabels)annotation(sceneLabels,target.label,p,colour,"tutorial",1);else label(ctx,target.label,Math.max(6,Math.min(camera.width-55,p.x+6)),Math.max(13,p.y+17),colour);}
 }
 ctx.restore();
}
