import {deepFreeze,rectangle} from "../geometry/world.js";
import {castMembers,stationarySolids} from "../mechanisms/attached-pivots.js";
import {previewObject} from "../core/object-engine.js";
import {obstructionEvidence,playerEvidence} from "./issue-evidence.js";
import {translationSweepOverlaps} from "../geometry/translation-sweep.js";
import {playerBox} from "../physics/collision.js";
import {attemptEnded,commitValidated} from "./spell-transaction.js";

/** Full straight-line translation validation, layered on the shared final-pose validator. */
export function previewTranslation(room,player,id,raw){
  const final=previewObject(room,player,id,"translate",raw);
  const result=(ok,code,message,issue)=>deepFreeze({...final,ok,code,message,scope:"translation-path",...(issue?{issue}:{})});
  if(!final.ok)return result(false,final.code,final.message);
  const members=castMembers(room,id),{dx,dy}=final.request;
  const crosses=vertices=>members.find(o=>translationSweepOverlaps(o.vertices,vertices,dx,dy));
  for(const s of stationarySolids(room,id)){
    const member=crosses(s.vertices);if(member)return result(false,"path-solid","The object's travel path intersects "+(s.label??s.id)+".",obstructionEvidence("path",s,{objectId:member.id}));
  }
  for(const h of room.hazards){const member=crosses(h.vertices);if(member)return result(false,"path-hazard","The travel path intersects a hazard.",obstructionEvidence("path",h,{objectId:member.id}));}
  if(player){
    const b=playerBox(player);
    if(crosses(rectangle(b.minX,b.minY,b.maxX-b.minX,b.maxY-b.minY)))return result(false,"path-player","The travel path crosses the apprentice. Move out of the way.",playerEvidence(b));
  }
  return result(true,"translation-clear","The complete translation path and final position are clear. Apply to move the object.");
}

/** Recompute from current room and player; never trust the previous ghost.
 * An unsuccessful transaction changes nothing. A successful one returns one immutable
 * new room and matching collision index. The caller swaps both together, once. */
export function commitTranslation(room,player,id,raw){
  const ended=attemptEnded(player);if(ended)return ended;
  const preview=previewTranslation(room,player,id,raw);if(!preview.ok)return preview;
  const {dx,dy}=preview.request;
  return commitValidated(room,player,id,preview,"Translation applied.",{dx,dy},{type:"translate",dx,dy});
}
/** Presentation only; physics always uses the committed final room. */
export function translatedFrame(room,transition,progress){
  const t=Math.max(0,Math.min(1,progress));
  if(t===1)return room;
  const parts=new Map([transition,...(transition.attached??[])].map(p=>[p.id,p]));
  return {...room,objects:room.objects.map(o=>{const part=parts.get(o.id);return !part?o:{...o,vertices:part.from.map(([x,y])=>[x+transition.dx*t,y+transition.dy*t]),...(o.hinge?{hinge:[o.hinge[0]-transition.dx*(1-t),o.hinge[1]-transition.dy*(1-t)]}:{})};})};
}
