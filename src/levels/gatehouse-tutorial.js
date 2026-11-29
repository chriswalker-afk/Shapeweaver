import {polygonBounds} from "../geometry/world.js";
import {parsePreviewRequest,parseMirrorLine,referencePoints} from "../transformations/preview-math.js";
import {translationReference} from "../geometry/spell-picking.js";
import {tutorialSituation} from "./tutorial-guidance.js";

// These four lessons deliberately teach a worked example, not an independent
// challenge. The live room, spell editor and normal validators remain authoritative.
const LESSONS=Object.freeze({
 "gatehouse-01":{opening:"I need to cross the brook. Click or tap a glowing object: the timber beam.",concept:"Choose Translation (the arrow icon). A translation slides every point by the same vector.",steps:["vector"],success:"The beam bridges the brook!"},
 "gatehouse-02":{opening:"That gate is blocking me. Click or tap the glowing hinged gate.",concept:"Choose Rotation (the curved arrow). A rotation turns a shape around a fixed centre.",steps:["centre","angle","direction"],success:"The gate is open!"},
 "gatehouse-03":{opening:"I can't reach that ledge. Click or tap the glowing cheese wedge.",concept:"Choose Enlargement. An enlargement multiplies every length by a scale factor from a fixed centre.",steps:["centre","factor"],success:"The ramp reaches the ledge!"},
 "gatehouse-04":{opening:"My barrel is trapped behind the wall. Click or tap the glowing barrel in the store.",concept:"Choose Reflection. A reflection flips a shape across a mirror line.",steps:["mirror","line"],success:"The barrel is on my side of the wall!"}
});
const fmt=n=>Number(n.toFixed(10));
const point=p=>"("+p.map(fmt).join(", ")+")";
const right="Right (→ / D, or the gamepad arrow)";
const jump="Jump (Space or the gamepad)";
const near=(a,b)=>Math.abs(a-b)<1e-7;
export function isGatehouseLesson(room){return Boolean(LESSONS[room?.id]);}
function objectFor(room,situation){return room.objects.find(o=>o.id===situation.config.objectId);}
function parameterText(room,situation,inspection,step){
 const r=situation.raw,o=objectFor(room,situation),armed=inspection.parameterPicking;
 if(step==="vector"){
  const ref=translationReference(o),target=[ref.point[0]+r.dx,ref.point[1]+r.dy];
  const maths=ref.id+" "+point(ref.point)+" → "+ref.id+"′ "+point(target)+": subtract coordinates to get ("+r.dx+", "+r.dy+").";
  return armed?"Tap "+point(target)+" on the grid. "+maths:"Click Choose "+ref.id+"′ destination, then "+point(target)+". Or enter Horizontal "+r.dx+", Vertical "+r.dy+"; press Preview. "+maths;
 }
 if(step==="centre"){
  const centre=point([r.cx,r.cy]),isRotation=situation.config.type==="rotate";
  const reason=isRotation?"The hinge H must stay fixed.":"The lower corner B needs to stay at the foot of the ledge.";
  const label=isRotation?"hinge H ":"centre ";
  return armed?"Tap "+label+centre+" on the grid. "+reason:"Click Choose centre, then "+centre+". Or enter Centre x = "+r.cx+", y = "+r.cy+" and press Next. "+reason;
 }
 if(step==="angle")return "Click "+r.angle+"°. "+(r.angle===90?"That's a quarter-turn.":"That's "+r.angle/90+" quarter-turns.");
 if(step==="direction")return "Click "+(r.direction==="clockwise"?"Clockwise":"Anticlockwise")+". Watch the preview arc around the fixed centre.";
 if(step==="factor"){
  const refs=referencePoints(o),b=refs.find(p=>p.id==="B")?.point,c=refs.find(p=>p.id==="C")?.point,h=b&&c?fmt(c[1]-b[1]):null;
  const preset=[.5,1.5,2,3].includes(r.factor);
  const choice=preset?"Click "+({.5:"1/2",1.5:"3/2"}[r.factor]??r.factor)+", or type "+r.factor+" and press Preview.":"Type "+r.factor+" as the scale factor and press Preview.";
  return choice+" "+(h!==null&&near(9/h,r.factor)?"The ledge is 9 units high; 9 ÷ "+h+" = "+r.factor+".":"This scales the wedge towards the required 9-unit height.");
 }
 if(step==="mirror"||step==="line"){
  const line=parseMirrorLine(r.line),axis=line?.kind,value=line?.value;
  if(axis!=="x")return "Enter "+r.line+" and press Preview.";
  const a=referencePoints(o).find(p=>p.id==="A")?.point;
  const image=fmt(2*value-a[0]);
  const reason="A goes from x = "+a[0]+" to x = "+image+"; their midpoint is "+value+".";
  if(step==="mirror")return "Click x = a (vertical mirror), or type x = "+value+" and press Preview. "+reason;
  return armed?"Tap anywhere on x = "+value+" on the grid. "+reason:"Click Position vertical mirror, then x = "+value+". Or enter x = "+value+" and press Preview. "+reason;
 }
 return situation.worked;
}
function readyPreview(room,situation,preview){
 if(!preview?.ok||!preview.geometry?.vertices)return false;
 const id=situation.config.objectId,g=preview.geometry;
 const projected={...room,objects:room.objects.map(o=>o.id!==id?o:{...o,vertices:g.vertices,vertexIds:g.vertexIds,...(o.hinge&&g.hinge?{hinge:g.hinge}:{})})};
 if(tutorialSituation(projected)?.ready)return true;
 // A legal intermediate enlargement (or other corrective worked cast) may
 // be useful even when the destination is not yet the final arrangement.
 return JSON.stringify(preview.request)===JSON.stringify(parsePreviewRequest(situation.config.type,situation.raw));
}
/** Movement instructions change only at physical milestones, not on a timer. */
export function gatehouseTravel(room,player){
 const x=player.x,y=player.y;
 if(room.id==="gatehouse-01"){
  if(x<13)return {key:"approach",text:"Hold "+right+" to approach the beam at x = 13."};
  if(x<16&&y<3.45&&player.grounded)return {key:"bridge-jump",text:"Keep holding "+right+" and tap "+jump+" now to get onto the beam."};
  if(x<26)return {key:"cross",text:"Keep holding "+right+" to cross the beam."};
 }else if(room.id==="gatehouse-03"){
  if(x<25)return {key:"ramp",text:"Hold "+right+" to walk up the cheese ramp."};
 }else if(room.id==="gatehouse-04"){
  const b=polygonBounds(room.objects.find(o=>o.id==="missing-barrel").vertices),launch=Math.floor(b.minX-2);
  if(x>=28-.45&&y>=7.98&&player.grounded)return {key:"portal",text:"Hold "+right+" to walk to the portal."};
  if(player.grounded&&y>=b.maxY-.05&&x>=b.minX-.45&&x<=b.maxX+.45)return {key:"second-jump",text:"I'm on the barrel! Hold "+right+" and tap "+jump+" again to reach the ledge."};
  if(!player.grounded&&x>=b.minX+.15&&x<=b.maxX+.5&&y>b.maxY)return {key:"land",text:"Release Right and Jump. Let me land on top of the barrel."};
  if(x<launch)return {key:"approach-barrel",text:"Hold "+right+" until I'm near x = "+launch+", just before the barrel."};
  if(x>b.maxX+.45)return {key:"return-barrel",text:"Move left to the barrel; I need to jump onto it before I can reach the ledge."};
  return {key:"first-jump",text:"Hold "+right+" and tap "+jump+". Release Right above the barrel so I land on it."};
 }
 return {key:"portal",text:"Hold "+right+" to walk to the portal."};
}

/** A read-only, action-driven script. No timers, forced inputs, fills, casts
 * or extra completion requirements. Back, cancel, undo and reset naturally
 * recalculate the current instruction. Non-tutorial rooms return null. */
export function gatehouseDialogue(room,player,inspection,context,situation){
 const lesson=LESSONS[room?.id];if(!lesson||!context||!situation)return null;
 const total=lesson.steps.length+4,review=total-1;
 const say=(number,text,phase)=>({number,total,text,phase});
 if(context.step==="Recover")return say(null,"I need safe ground. "+context.text,"recover");
 if(context.step==="Complete")return say(total,"We made it! "+context.text,"complete");
 if(context.step==="Cast")return say(review,"Watch my magic move the object. Let it settle before we move.","cast");
 if(context.step==="Read coordinates")return say(null,"Close Pick point to return to the lesson. You can still read coordinates on the grid.","coordinates");
 if(situation.ready){
  const travel=gatehouseTravel(room,player);
  return say(total,(inspection?.active?"Close the spell card. ":travel.key==="approach"||travel.key==="approach-barrel"||travel.key==="ramp"?lesson.success+" ":"")+travel.text,travel.key);
 }
 if(!inspection?.active||!inspection.selected)return say(1,lesson.opening+" You can also use Find object.","select");
 if(inspection.selected!==situation.config.objectId)return say(1,lesson.opening,"select");
 if(!inspection.type)return say(2,lesson.concept,"spell");
 if(!situation.raw)return say(null,"Undo or Reset so I can show you the original worked example. "+situation.worked,"recover");
 if(inspection.minimized&&!inspection.parameterPicking)return say(inspection.step==="review"?review:Math.max(3,3+lesson.steps.indexOf(inspection.step)),"Click + to expand my spell card and continue.","expand");
 if(inspection.step==="review"||inspection.preview){
  if(!inspection.preview?.ok)return say(review,"That preview isn't clear. Read the feedback, then "+(inspection.canEditReview?"edit a value or use an available handle. ":inspection.canAdjustPreview?"drag the handle or choose Revise. ":"use Revise or the back arrow. ")+situation.worked,"revise");
  if(!readyPreview(room,situation,inspection.preview))return say(review,"That preview doesn't make the route I need. "+(inspection.canEditReview?"Edit a value or use an available handle. ":inspection.canAdjustPreview?"Drag the handle or choose Revise. ":"Use Revise or the back arrow. ")+situation.worked,"revise");
  return say(review,"That's the image I need! Click Apply to cast the spell. Preview is free; Apply uses one move.","apply");
 }
 const step=inspection.step??lesson.steps[0],number=3+Math.max(0,lesson.steps.indexOf(step));
 return say(number,parameterText(room,situation,inspection,step),step);
}
