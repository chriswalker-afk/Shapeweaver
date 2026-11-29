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
 const placed=[],omitted=[];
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
    const distance=Math.hypot(cx-x,cy-y);
    if(!best||distance<best.distance)best={...box,cx,cy,distance};
   }
   if(best&&best.distance<=d+Math.max(w,h)/2+8)break;
  }
  if(!best){omitted.push({index,text,role:label.role,x,y,reason:"crowded"});continue;}
  occupied.push(best);placed.push({...label,index,...best});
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
 // Draw leaders first; opaque label backs cannot cover another label.
 for(const l of result.placed){
  if(!l.leader||l.distance<16)continue;
  const x=Math.max(l.left,Math.min(l.right,l.x)),y=Math.max(l.top,Math.min(l.bottom,l.y));
  ctx.strokeStyle="#211c31";ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(l.x,l.y);ctx.lineTo(x,y);ctx.stroke();
  ctx.strokeStyle=l.colour;ctx.lineWidth=.9;ctx.stroke();
 }
 ctx.textAlign="center";ctx.textBaseline="middle";
 for(const l of result.placed){
  ctx.font=font(l.size);ctx.fillStyle="#211c31f2";ctx.fillRect(l.left,l.top,l.right-l.left,l.bottom-l.top);
  ctx.fillStyle=l.colour;ctx.fillText(l.text,l.cx,l.cy);
 }
 ctx.restore();
 return {rect,reserved,anchors:queue.anchors,placed:result.placed,omitted:result.omitted,requested:queue.labels.length};
}
