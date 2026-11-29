// Geometry is in CSS pixels, never backing pixels. Keep the guide readable and
// clear of the actual mathematical targets; prefer a stable side of the actor.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function rectOverlap(a,b,gap=0){
 return a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
}
export function dialogueBox(p,size){return {left:p.x,top:p.y,right:p.x+size.width,bottom:p.y+size.height};}
export function placeDialogue(view,anchor,size,avoid=[],previous=null,gap=8){
 const {width:W,height:H}=view,{width:w,height:h}=size;
 if(![W,H,w,h,anchor.x,anchor.y].every(Number.isFinite)||w<=0||h<=0||w+gap*2>W||h+gap*2>H)return null;
 const visible=anchor.x>=0&&anchor.x<=W&&anchor.y>=0&&anchor.y<=H;
 const left=clamp(anchor.x-w/2,gap,W-w-gap),top=clamp(anchor.y-h/2,gap,H-h-gap);
 const clampPoint=(x,y,side)=>({x:clamp(x,gap,W-w-gap),y:clamp(y,gap,H-h-gap),side});
 const candidates=[
  clampPoint(left,anchor.y-h-24,"above"),clampPoint(anchor.x+24,top,"right"),
  clampPoint(anchor.x-w-24,top,"left"),clampPoint(left,anchor.y+24,"below"),
  clampPoint(gap,gap,"upper-left"),clampPoint(W-w-gap,gap,"upper-right"),
  clampPoint(gap,H-h-gap,"lower-left"),clampPoint(W-w-gap,H-h-gap,"lower-right"),
  clampPoint((W-w)/2,gap,"upper-centre")
 ];
 const blockers=avoid.filter(b=>[b.left,b.top,b.right,b.bottom].every(Number.isFinite));
 let best=null;
 for(const p of candidates){
  const b=dialogueBox(p,size);
  if(blockers.some(q=>rectOverlap(b,q,4)))continue;
  // Prefer above the speaker, but keep a previous valid side where possible.
  const distance=Math.hypot(clamp(anchor.x,b.left,b.right)-anchor.x,clamp(anchor.y,b.top,b.bottom)-anchor.y);
  const score=distance+(p.side==="above"?0:24)+(previous&&previous.side!==p.side?55:0);
  if(!best||score<best.score)best={...p,visible,score};
 }
 return best;
}
export function dialogueTail(p,size,anchor){
 if(!p?.visible)return "";
 const b=dialogueBox(p,size),x=anchor.x,y=anchor.y;
 // Choose the closest edge and clamp the join away from rounded corners.
 const dx=x<b.left?b.left-x:x>b.right?x-b.right:0;
 const dy=y<b.top?b.top-y:y>b.bottom?y-b.bottom:0;
 if(dx===0&&dy===0)return "";
 let a,c;
 if(dx>dy){
  const edge=x<b.left?b.left:b.right,mid=clamp(y,b.top+16,b.bottom-16);
  a=[edge,mid-9];c=[edge,mid+9];
 }else{
  const edge=y<b.top?b.top:b.bottom,mid=clamp(x,b.left+16,b.right-16);
  a=[mid-9,edge];c=[mid+9,edge];
 }
 // For distant edge placements keep a narrow magical leader rather than a
 // wide wedge across the mathematical world.
 const mid=[(a[0]+c[0])/2,(a[1]+c[1])/2];
 const d=Math.hypot(x-mid[0],y-mid[1]);
 if(d>110)return "M "+mid.join(" ")+" L "+x+" "+y;
 return "M "+a.join(" ")+" L "+x+" "+y+" L "+c.join(" ")+" Z";
}
export function prefersSceneDock(width,height,rootFont=16){
 return width<1000||height<620||rootFont>20;
}
