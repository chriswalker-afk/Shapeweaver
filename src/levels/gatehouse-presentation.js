// PR51: the worked example remains a read-only lesson. Presentation gives the
// apprentice a voice, a single action, optional maths, and exact cue metadata.
import {referencePoints,parseMirrorLine} from "../transformations/preview-math.js";
import {translationReference} from "../geometry/spell-picking.js";
const fmt=n=>Number(n.toFixed(10));
const coord=p=>"("+p.map(fmt).join(", ")+")";
const INTRO={
 "gatehouse-01":["That timber beam could make a fine bridge across this brook!","Click or tap the glowing timber beam."],
 "gatehouse-02":["This gate is blocking us. Let's swing it open!","Click or tap the glowing hinged gate."],
 "gatehouse-03":["That ledge is too high. Let's turn the cheese into a ramp!","Click or tap the glowing cheese wedge."],
 "gatehouse-04":["Oh dear, our barrel is trapped! I'll need it to reach the ledge.","Click or tap the glowing barrel."]
};
const SPELL={
 translate:["Translation","I can slide objects without turning them or changing their size."],
 rotate:["Rotation","I can turn objects around a fixed point."],
 enlarge:["Enlargement","I can multiply every length while keeping the shape similar."],
 reflect:["Reflection","I can flip a shape across a mirror line, even through this wall."]
};
const FACTOR_BUTTON={0.5:"half",1.5:"three-halves",2:"two",3:"three"};
const same=(a,b)=>Math.abs(a-b)<1e-7;
export function gatehousePresentation(room,player,inspection,lesson,situation){
 if(!lesson||!situation||!INTRO[room.id])return null;
 const {phase}=lesson,{config,raw}=situation,type=config.type,o=room.objects.find(v=>v.id===config.objectId);
 const make=(story,action="",detail="",target=null,control=null)=>({story,action,detail,target,control,type,phase});
 const object={kind:"object",id:config.objectId};
 const mark=(p,label)=>({kind:"point",point:p,label});
 const armed=Boolean(inspection?.parameterPicking);
 const pickControl=armed?null:"spell-pick";
 if(phase==="select")return make(...INTRO[room.id],"Use Full room or Find object if it is outside your view.",object);
 if(phase==="spell")return make(SPELL[type][1],"Choose "+SPELL[type][0]+".","",object,"palette-"+type);
 if(phase==="expand")return make("Let's open my spell card again.","Click + to expand the spell card.","",null,"spell-minimize");
 if(phase==="cast")return make("Watch my magic! The object is moving.","Wait for the spell to settle.");
 if(phase==="recover")return make("I need to get back to a safe position.",lesson.text.replace(/^I need safe ground\. /,""));
 if(phase==="coordinates")return make("We're inspecting coordinates.","Close Pick point to return to my lesson.","",null,"pick-toggle");
 if(phase==="complete")return make("We made it!","On to the next puzzle.");
 if(phase==="apply")return make("That's the image I need!","Click Apply to cast the spell.","Preview is free; Apply uses one move.",null,"object-apply");
 if(phase==="revise"){
  const code=inspection?.preview?.code;
  const story=code==="hinge"?"That hinge must stay fixed.":code==="scale-limit"?"That scale factor is outside the allowed range.":inspection?.preview?.ok?"We're getting closer, but I still need a useful route.":"Something is blocking my spell.";
  return make(inspection?.canAdjustPreview?"Let’s adjust the preview.":story,inspection?.canEditReview?(inspection.canAdjustPreview?"Edit a value or drag the handle.":"Edit a value or choose Revise."):inspection?.canAdjustPreview?"Drag the handle or choose Revise.":"Click Revise or the back arrow, then correct the parameters.",situation.worked,null,"object-clear");
 }
 if(raw&&o){
  if(phase==="vector"){
   const a=translationReference(o),p=[fmt(a.point[0]+raw.dx),fmt(a.point[1]+raw.dy)];
   return make("Let's slide the beam into position.",armed?"Select "+coord(p)+" on the grid.":"Choose "+a.id+"′ destination, then "+coord(p)+".",a.id+" "+coord(a.point)+" → "+a.id+"′ "+coord(p)+". Subtract coordinates: Horizontal "+raw.dx+", Vertical "+raw.dy+". Or enter these values and press Preview.",mark(p,a.id+"′ "+coord(p)),pickControl);
  }
  if(phase==="centre"){
   const p=[raw.cx,raw.cy],isRotate=type==="rotate";
   const story=isRotate?"The hinge must stay exactly where it is.":"The lower corner must stay at the foot of the ledge.";
   return make(story,armed?"Select "+coord(p)+" on the grid.":"Choose centre, then "+coord(p)+".","Or enter Centre x = "+raw.cx+", y = "+raw.cy+"; press Next.",mark(p,(isRotate?"H ":"Centre ")+coord(p)),pickControl);
  }
  if(phase==="angle")return make(raw.angle===90?"We need a quarter-turn.":"We need "+raw.angle/90+" quarter-turns.","Click "+raw.angle+"°.","",null,"spell-angle-"+raw.angle);
  if(phase==="direction")return make("Watch which way the gate swings around its centre.","Click "+(raw.direction==="clockwise"?"Clockwise":"Anticlockwise")+".","",null,"spell-direction-"+raw.direction);
  if(phase==="factor"){
   const refs=referencePoints(o),b=refs.find(r=>r.id==="B")?.point,c=refs.find(r=>r.id==="C")?.point,h=b&&c?fmt(c[1]-b[1]):null;
   const name=FACTOR_BUTTON[raw.factor],label=raw.factor===.5?"½":raw.factor===1.5?"1½":raw.factor;
   return make("The ledge is 9 units above the floor.",name?"Choose scale factor "+label+".":"Enter scale factor "+raw.factor+" and press Preview.",h&&same(9/h,raw.factor)?"Height ratio: 9 ÷ "+h+" = "+raw.factor+". Or type "+raw.factor+" and press Preview.":"Use this factor to move towards the required height.",null,name?"spell-factor-"+name:"object-preview");
  }
  if(phase==="mirror"||phase==="line"){
   const l=parseMirrorLine(raw.line);
   if(l?.kind!=="x")return make("Let's choose a mirror line.","Enter "+raw.line+" and press Preview.");
   const a=referencePoints(o).find(r=>r.id==="A").point[0],image=fmt(2*l.value-a);
   const target={kind:"mirror",value:l.value,label:l.equation};
   if(phase==="mirror")return make("We want to move sideways without changing height.","Choose x = a (vertical mirror).","Or type "+l.equation+" and press Preview.",null,"spell-mirror-x");
   if(inspection?.mirrorAxis==="y")return make("We need a vertical mirror, not a horizontal one.",armed?"Cancel pick, then go back and choose x = a.":"Use the back arrow, then choose x = a.","",null,armed?"spell-pick":"spell-back");
   return make("The mirror is halfway between the original and image.",armed?"Tap anywhere on "+l.equation+".":"Position vertical mirror at "+l.equation+".","Midpoint of "+a+" and "+image+" is "+l.value+". Or enter "+l.equation+" and press Preview.",target,pickControl);
  }
 }
 const travel={
  approach:"Excellent, our beam is ready!",
  "bridge-jump":"Here's the edge of the beam.",
  cross:"Keep going, our bridge is holding!",
  ramp:"Who knew cheese could be so useful?",
  "approach-barrel":"The barrel is on our side now!",
  "first-jump":"Let's use the barrel as a stepping stone.",
  land:"Steady! Time to land.",
  "second-jump":"Now we're high enough to reach the ledge.",
  "return-barrel":"We need to land on the barrel first.",
  portal:"The way is clear!"
 };
 if(travel[phase])return make(travel[phase],lesson.text.replace(/^(Close the spell card\. )?(The beam bridges the brook! |The ramp reaches the ledge! |The barrel is on my side of the wall! |I'm on the barrel! )/,""),inspection?.active?"Close the spell card first.":"");
 return make(lesson.text);
}
