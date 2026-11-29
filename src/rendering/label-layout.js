/** Screen-space label placement: exact anchor stays put, text may move.
 * Prefer non-overlapping visible labels. On very crowded views, omit only a
 * label for which no non-overlapping position fits; inspect zoom reveals it. */
export function layoutWorldLabels(labels,rect,measure){
 const out=[],occupied=[],clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 for(const label of labels){
  const {x,y,text}=label,w=measure(text)+8,h=16;
  if(w>rect.right-rect.left||h>rect.bottom-rect.top||x<rect.left-28||x>rect.right+28||y<rect.top-28||y>rect.bottom+28)continue;
  let best=null;
  for(const dy of [0,-17,17,-34,34,-51,51]){
   const cx=clamp(x,rect.left+w/2,rect.right-w/2),cy=clamp(y+dy,rect.top+h/2,rect.bottom-h/2);
   const b={left:cx-w/2,right:cx+w/2,top:cy-h/2,bottom:cy+h/2};
   if(occupied.some(o=>b.left<o.right+2&&b.right>o.left-2&&b.top<o.bottom+2&&b.bottom>o.top-2))continue;
   const distance=Math.hypot(cx-x,cy-y);
   if(!best||distance<best.distance)best={...b,cx,cy,distance};
  }
  if(best){occupied.push(best);out.push({...label,...best});}
 }
 return out;
}


// Segment/rectangle clipping in CSS space. A leader must not disappear
// behind another opaque label. Padding leaves a visible stroke clearance.
export function leaderHitsBox(a,b,box,padding=0){
 let lo=0,hi=1;
 for(const [v,d,min,max] of [[a.x,b.x-a.x,box.left-padding,box.right+padding],[a.y,b.y-a.y,box.top-padding,box.bottom+padding]]){
  if(Math.abs(d)<1e-9){if(v<=min||v>=max)return false;continue;}
  const t0=(min-v)/d,t1=(max-v)/d;
  lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
  if(hi-lo<=1e-8)return false;
 }
 return hi-lo>1e-8;
}
const closestEdge=(p,b)=>({x:Math.max(b.left,Math.min(b.right,p.x)),y:Math.max(b.top,Math.min(b.bottom,p.y))});
const segmentLength=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function initialLeader(label,box){
 if(label.leader===false)return [];
 const a={x:label.x,y:label.y},b=closestEdge(a,box);
 return segmentLength(a,b)>=4?[a,b]:[];
}
function pathHitsBox(path,box,padding=0){
 return path.some((p,i)=>i>0&&leaderHitsBox(path[i-1],p,box,padding));
}
/** Shortest visible polyline around label corners; most leaders are direct.
 * Only blocked leaders build the small visibility graph. */
function routeLeader(path,rect,blockers,cornerOffset=2.5){
 if(path.length===0)return path;
 const clear=(a,b)=>!blockers.some(o=>leaderHitsBox(a,b,o,1.25));
 const [start,end]=path;
 if(clear(start,end))return path;
 const nodes=[start,end];
 for(const o of blockers){
  for(const x of [o.left-cornerOffset,o.right+cornerOffset])for(const y of [o.top-cornerOffset,o.bottom+cornerOffset]){
   if(x<rect.left+1||x>rect.right-1||y<rect.top+1||y>rect.bottom-1)continue;
   if(blockers.some(b=>x>b.left-1.25&&x<b.right+1.25&&y>b.top-1.25&&y<b.bottom+1.25))continue;
   nodes.push({x,y});
  }
 }
 const distance=nodes.map(()=>Infinity),parent=nodes.map(()=>-1),done=new Set();distance[0]=0;
 for(let count=0;count<nodes.length;count++){
  let i=-1;for(let k=0;k<nodes.length;k++)if(!done.has(k)&&(i<0||distance[k]<distance[i]))i=k;
  if(i<0||!Number.isFinite(distance[i]))break;
  if(i===1){const route=[];for(let k=1;k>=0;k=parent[k])route.unshift(nodes[k]);return route;}
  done.add(i);
  for(let j=0;j<nodes.length;j++){
   if(done.has(j)||j===i)continue;
   const next=distance[i]+segmentLength(nodes[i],nodes[j])+2;
   if(next<distance[j]&&clear(nodes[i],nodes[j])){distance[j]=next;parent[j]=i;}
  }
 }
 return null;
}

/** The nearest edge of a label can be inaccessible even when another edge
 * has a clear approach. Keep the original route in ordinary views. Only
 * crowded failures search the other edges and the tighter visibility graph. */
export function routeInspectionLeader(label,rect,blockers){
 const initial=initialLeader(label,label);
 const direct=routeLeader(initial,rect,blockers);
 if(direct!==null)return direct;
 const start={x:label.x,y:label.y};
 const endpoints=[initial.at(-1)];
 for(const x of [label.left,(label.left+label.right)/2,label.right])for(const y of [label.top,label.bottom])endpoints.push({x,y});
 for(const y of [label.top,(label.top+label.bottom)/2,label.bottom])for(const x of [label.left,label.right])endpoints.push({x,y});
 let best=null,length=Infinity;
 for(const end of endpoints){
  if(!end)continue;
  for(const offset of [2.5,1.4]){
   const path=routeLeader([start,end],rect,blockers,offset);
   if(!path)continue;
   const distance=path.slice(1).reduce((sum,p,i)=>sum+segmentLength(path[i],p)+2,0);
   if(distance<length){best=path;length=distance;}
  }
 }
 return best;
}

/** One screen-space pass for mathematical annotations, exact anchors and
 * lower-priority scene labels. Stable priority/order, no geometry mutation,
 * no covering a marker or ruler, no overlapping fallback. When crowded,
 * retain the dots and let the existing close-up/detail views reveal text. */
export function layoutInspectionLabels(labels,rect,measure,{anchors=[],reserved=[],gap=2}={}){
 const inside=(x,y)=>x>=rect.left-.1&&x<=rect.right+.1&&y>=rect.top-.1&&y<=rect.bottom+.1;
 const overlap=(a,b)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const occupied=reserved.slice();
 for(const a of anchors){
  const r=a.radius??4;
  const b={left:a.x-r,right:a.x+r,top:a.y-r,bottom:a.y+r};
  if(overlap(b,rect))occupied.push(b);
 }
 // Guide anchors also need clearance from opaque backs, not just vertex dots.
 for(const l of labels)if(l.priority===0&&inside(l.x,l.y)){
  occupied.push({left:l.x-3,right:l.x+3,top:l.y-3,bottom:l.y+3});
 }
 const anchorObstacles=occupied.slice(),placed=[],omitted=[];
 const ordered=labels.map((label,index)=>({label,index})).sort((a,b)=>(a.label.priority??5)-(b.label.priority??5)||a.index-b.index);
 for(const {label,index} of ordered){
  const {x,y,text}=label,size=label.size??12,w=Math.max(14,measure(text,size)+10),h=size+7;
  if(!inside(x,y)||w+4>rect.right-rect.left||h+4>rect.bottom-rect.top){omitted.push({index,text,role:label.role,x,y,reason:"outside"});continue;}
  let best=null;
  // Test nearby positions first, then wider positions. Distances are in CSS
  // pixels, not world units; they never change projection or click targets.
  const distances=[0,8,16,26,40,58,80];
  for(const d of distances){
   const dx=w/2+d,dy=h/2+d;
   for(const [ox,oy] of [[dx,-dy],[-dx,-dy],[dx,dy],[-dx,dy],[0,-dy],[0,dy],[dx,0],[-dx,0],[0,0]]){
    const cx=clamp(x+ox,rect.left+w/2+2,rect.right-w/2-2),cy=clamp(y+oy,rect.top+h/2+2,rect.bottom-h/2-2);
    const box={left:cx-w/2,right:cx+w/2,top:cy-h/2,bottom:cy+h/2};
    if(occupied.some(o=>overlap(box,o)))continue;
    // Construction annotations anchor to a line or arc: do not mask it at
    // the anchor. World signs can retain their original centered placement.
    if(label.priority===0&&overlap(box,{left:x-3,right:x+3,top:y-3,bottom:y+3}))continue;
    const distance=Math.hypot(cx-x,cy-y),leaderPath=initialLeader(label,box);
    // Do not make a later label cover a leader that was already readable.
    // Prefer direct unobstructed leaders over shorter but hidden connections.
    const blocked=placed.filter(p=>pathHitsBox(leaderPath,p,1.25)).length;
    const covers=placed.filter(p=>pathHitsBox(p.leaderPath,box,1.25)).length;
    const score=distance+(blocked+covers)*500;
    if(!best||score<best.score)best={...box,cx,cy,distance,score,leaderPath};
   }
   if(best&&best.score<=d+Math.max(w,h)/2+8)break;
  }
  if(!best){omitted.push({index,text,role:label.role,x,y,reason:"crowded"});continue;}
  occupied.push(best);placed.push({...label,index,...best});
 }
 // Resolve routes with every opaque back present. Preserve the established
 // placement whenever the original route works. If another edge cannot be
 // reached either, look for a new non-overlapping position for that label.
 // A disconnected mathematical label is misleading; only after exhausting
 // these alternatives omit its text, retaining the exact marker and Details.
 for(let index=0;index<placed.length;index++){
  const p=placed[index],others=placed.filter(q=>q!==p);
  let path=routeInspectionLeader(p,rect,others);
  if(path===null&&p.role&&p.role!=="world"){
   const w=p.right-p.left,h=p.bottom-p.top,obstacles=[...anchorObstacles,...others];
   const existing=others.map(q=>routeInspectionLeader(q,rect,others.filter(r=>r!==q)));
   let best=null;
   for(const d of [0,8,16,26,40,58,80,110,150]){
    const dx=w/2+d,dy=h/2+d;
    for(const [ox,oy] of [[dx,-dy],[-dx,-dy],[dx,dy],[-dx,dy],[0,-dy],[0,dy],[dx,0],[-dx,0]]){
     const cx=clamp(p.x+ox,rect.left+w/2+2,rect.right-w/2-2),cy=clamp(p.y+oy,rect.top+h/2+2,rect.bottom-h/2-2);
     const candidate={...p,left:cx-w/2,right:cx+w/2,top:cy-h/2,bottom:cy+h/2,cx,cy};
     if(obstacles.some(o=>overlap(candidate,o)))continue;
     if(existing.some(route=>route&&pathHitsBox(route,candidate,1.25)))continue;
     const route=routeInspectionLeader(candidate,rect,others);
     if(route&&(!best||Math.hypot(cx-p.x,cy-p.y)<best.distance))best={candidate,route,distance:Math.hypot(cx-p.x,cy-p.y)};
    }
    if(best)break;
   }
   if(best){Object.assign(p,best.candidate,{distance:best.distance});path=best.route;}
   else{
    omitted.push({index:p.index,text:p.text,role:p.role,x:p.x,y:p.y,reason:"leader-clearance"});
    placed.splice(index--,1);continue;
   }
  }
  p.leaderBlocked=path===null;p.leaderPath=path??[];
 }
 // Recheck after relocation/removal. Relocations preserve all existing
 // readable routes, and removing a blocker can only open up space.
 for(const p of placed){
  const route=routeInspectionLeader(p,rect,placed.filter(q=>q!==p));
  if(route!==null){p.leaderPath=route;p.leaderBlocked=false;}
 }
 return {placed,omitted};
}
export function createSceneLabels(){return {labels:[],anchors:[]};}
export function queueSceneLabel(queue,text,x,y,colour,{priority=2,role="guide",size=12,leader=true}={}){
 queue.labels.push({text:String(text),x,y,colour,priority,role,size,leader});
}
export function reserveSceneAnchor(queue,p,radius=4){queue.anchors.push({x:p.x,y:p.y,radius});}
export function drawSceneLabels(ctx,queue,rect,reserved=[]){
 ctx.save();ctx.beginPath();ctx.rect(rect.left,rect.top,Math.max(0,rect.right-rect.left),Math.max(0,rect.bottom-rect.top));ctx.clip();
 const font=size=>"700 "+size+"px system-ui, sans-serif";
 const result=layoutInspectionLabels(queue.labels,rect,(text,size)=>{ctx.font=font(size);return ctx.measureText(text).width;},{anchors:queue.anchors,reserved});
 // Each leader is a visible polyline; no other label back covers it.
 for(const l of result.placed){
  if(l.leaderPath.length<2)continue;
  ctx.strokeStyle="#211c31";ctx.lineWidth=2.6;ctx.lineJoin="round";
  ctx.beginPath();l.leaderPath.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
  ctx.strokeStyle=l.colour;ctx.lineWidth=1.05;ctx.stroke();
 }
 ctx.textAlign="center";ctx.textBaseline="middle";
 for(const l of result.placed){
  ctx.font=font(l.size);ctx.fillStyle="#211c31f2";ctx.fillRect(l.left,l.top,l.right-l.left,l.bottom-l.top);
  ctx.fillStyle=l.colour;ctx.fillText(l.text,l.cx,l.cy);
 }
 ctx.restore();
 return {rect,reserved,anchors:queue.anchors,placed:result.placed,omitted:result.omitted,requested:queue.labels.length};
}
