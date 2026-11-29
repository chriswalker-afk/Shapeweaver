import {polygonBounds} from "../geometry/world.js";
import {ladderSegment} from "../mechanisms/transformable-ladders.js";
import {onMushroomCap} from "../mechanisms/mushroom.js";
import {gardenPolicy} from "./scaffold-policy.js";
import {MOTION} from "../physics/platformer.js";

const bounds=(room,id)=>polygonBounds(room.objects.find(o=>o.id===id).vertices);
const byId=(room,id)=>room.objects.find(o=>o.id===id);
const near=(a,b)=>Math.abs(a-b)<1e-7;
const RIGHT="Right (→ / D or the right button)";
const JUMP="Jump (Space / Z or the jump button)";
const UP="Up (↑ / W or the up button)";
const travel=(key,story,action,detail="")=>({phase:"garden-travel-"+key,story,action,detail});
// Distinguish an ordinary first jump from a second launch without an
// elapsed-time flag. This uses the player's actual ballistic state; small
// integration errors are allowed by the margin.
const energyFrom=(p,floor)=>p.vy*p.vy+2*MOTION.gravity*(p.y-floor);
const ordinaryEnergy=MOTION.jumpSpeed*MOTION.jumpSpeed;


// Each predicate is an observation of current geometry, not a lock on
// gameplay. These recognise the taught route and alternative cast order.
// Other valid geometry remains legal and completion is always the physics
// engine's decision.
export function gardenProgress(room){
 if(!gardenPolicy(room))return null;
 let first,second,firstId,secondId;
 if(room.number===5){
  firstId="garden-beam";secondId="garden-hinge";
  const b=bounds(room,firstId),g=bounds(room,secondId);
  first=near(b.minY,3)&&b.minX<=16+1e-7&&b.maxX>=26-1e-7;second=g.minY>=8-1e-7;
 }else if(room.number===6){
  firstId="garden-barrel";secondId="garden-mushroom";
  const m=bounds(room,secondId);
  first=Boolean(byId(room,"plate-gate").open);
  second=near(m.maxY-m.minY,2.5)&&near((m.minX+m.maxX)/2,30)&&near(m.minY,3);
 }else if(room.number===7){
  firstId="garden-ladder";secondId="ladder-crate";
  const l=ladderSegment(byId(room,firstId)),c=bounds(room,secondId);
  first=Boolean(l&&near(l.top,12)&&near(l.bottom,7));
  second=near(c.minY,3)&&c.minX<=22+1e-7&&c.maxX>=23.4-1e-7;
 }else{
  firstId="mirror-platform";secondId="garden-wedge";
  const b=bounds(room,firstId),w=bounds(room,secondId);
  first=near(b.maxY,5)&&near(b.minX,12)&&near(b.maxX,19.5);
  second=near(w.maxY,13)&&near(w.minY,7)&&near(w.maxX,34)&&near(w.minX,22);
 }
 return {first,second,firstId,secondId,ready:first&&second};
}

// Movement is an explicit game lesson, not another mathematical hint.
// Instructions change at physical milestones instead of elapsed time.
export function gardenTravel(room,p){
 const n=room.number,x=p.x,y=p.y,g=p.grounded;
 if(n===5){
  if(x<14&&y<3.45)return travel("brook-approach","Our route is taking shape!","Hold "+RIGHT+" until just before the brook.");
  if(x<17&&y<3.45&&g)return travel("brook-jump","Here's the bank.","Hold "+RIGHT+" and tap "+JUMP+" to get onto the beam.");
  if(x<27)return travel("brook-cross","The bridge is holding.","Keep moving right across the brook.");
 }else if(n===6){
  const b=bounds(room,"garden-barrel"),m=bounds(room,"garden-mushroom");
  if(x>=34&&y>=10.95&&g)return travel("portal","What a jump!","Walk right to the portal.");
  if(onMushroomCap(room,p)&&g)return travel("mushroom-spring","I'm standing on the spring cap!","Hold "+RIGHT+" and tap "+JUMP+" again to spring onto the terrace.");
  if(!g&&x>=m.minX-.4&&energyFrom(p,m.maxY)>ordinaryEnergy+25)return travel("mushroom-flight","I'm springing up!","Keep holding Right towards the terrace.");
  if(!g&&x>=m.minX+.15&&x<=m.maxX+.35&&y>m.maxY&&p.vy<=0)return travel("mushroom-land","Let me land on the cap.","Release Right and Jump. Wait until my feet touch the mushroom.");
  if(!g&&x>=m.minX-1&&x<m.maxX+.35&&y>m.maxY)return travel("mushroom-air","Aim for the mushroom cap.","Release Right when above the cap; land before jumping again.");
  if(!g&&x>=m.minX-5)return travel("mushroom-air","Aim for the mushroom cap.","Keep moving right until above the cap, then release Right.");
  if(x>=m.maxX+.35&&y<10.95)return travel("mushroom-return","I need to launch from the mushroom.","Move left to the cap and jump onto it.");
  if(x>=m.minX-2.3&&x<m.maxX+.35&&g)return travel("mushroom-jump","A spring mushroom launches me higher than a normal jump.","Hold "+RIGHT+" and tap "+JUMP+" to jump onto its cap; release Right above it.");
  if(x>b.maxX+.35)return travel("mushroom-approach","The gate is open.","Walk right towards the spring mushroom.");
  if(x>=b.minX-2.8&&g&&y<b.maxY-.05)return travel("barrel-jump","The barrel is holding down the plate.","Hold "+RIGHT+" and tap "+JUMP+" to jump over it.");
  if(!g||y>=b.maxY-.05)return travel("barrel-cross","Keep the weight on the plate.","Continue right over the barrel and through the gate.");
  return travel("barrel-approach","The plate is held down.","Walk right towards the barrel.");
 }else if(n===7){
  const l=ladderSegment(byId(room,"garden-ladder")),c=bounds(room,"ladder-crate");
  if(x>=24&&y>=11.95&&g&&!p.climbing)return travel("portal","We've reached the terrace!","Walk right to the portal.");
  if(p.climbing&&l&&y>=l.top-.06)return travel("ladder-exit","I'm at the top!","Hold "+RIGHT+" and tap "+JUMP+" to leave the ladder.");
  if(p.climbing)return travel("ladder-climb","I've caught the ladder.","Keep holding "+UP+" to climb to the top.");
  if(!g&&l&&x>=l.x-.5&&y>=l.top-.06)return travel("ladder-flight","We're almost there!","Keep holding Right onto the terrace.");
  if(!g&&l&&Math.abs(x-l.x)<=.75&&y>=c.maxY+.8)return travel("ladder-catching","I'm within reach of the ladder.","Hold "+UP+" to catch it.");
  if(g&&l&&x>=l.x-.7&&x<=l.x+.7&&y>=c.maxY-.05){
   return travel("ladder-catch","I can reach the ladder from here.","Release Right, tap "+JUMP+" straight up and hold "+UP+" to catch it.");
  }
  if(g&&y>=c.maxY-.05&&x>=c.minX-.35&&x<=c.maxX+.35)return travel("crate-top","I'm on the crate.","Walk right beneath the ladder, then stop.");
  if(!g&&x>=c.minX+.2&&x<=c.maxX+.35&&y>=c.maxY)return travel("crate-land","Aim for the crate top.","Release Right and Jump and let me land.");
  if(g&&x>=c.minX-2.6&&x<c.maxX+.35&&y<c.maxY-.05)return travel("crate-jump","The crate gives us a step.","Hold "+RIGHT+" and tap "+JUMP+". Release Right above the crate.");
  if(x>c.maxX+.35&&y<11.95)return travel("crate-return","I need the step to reach the ladder.","Move left to the crate.");
  return travel("crate-approach","A vertical ladder can be climbed.","Walk right towards the crate.");
 }else if(n===8){
  const b=bounds(room,"mirror-platform");
  if(x>=20&&y>=6.95&&g)return travel("ramp","We're on the middle walkway.","Walk up the ramp and continue to the portal.");
  if(g&&x>=b.minX-.35&&x<=b.maxX+.35&&y>=b.maxY-.05)return travel("platform-second-jump","I'm on the intermediate platform.","Hold "+RIGHT+" and tap "+JUMP+" again towards the middle walkway.");
  if(!g&&x>=b.minX-.3&&energyFrom(p,3)>ordinaryEnergy+35)return travel("platform-flight","On to the middle walkway!","Keep holding Right until you land.");
  if(!g&&x>=b.minX+.15&&x<=b.maxX-.25&&y>b.maxY)return travel("platform-land","Time to land on the platform.","Release Right and Jump, then wait for me to land.");
  if(g&&x>=b.minX-2.4&&x<14.3&&y>=2.95)return travel("platform-jump","Here's the first ledge.","Hold "+RIGHT+" and tap "+JUMP+" towards the platform.");
  if(x>=14&&y<2.95)return travel("platform-return","I've dropped into the recess.","Use Return to safety and try the jumps again.");
  return travel("platform-approach","Let's try the route we've built.","Walk right towards the edge of the approach.");
 }
 return travel("portal","The way looks clear!","Walk right to the portal.");
}

const FIELD={
 vector:"Choose the image point or enter the signed column vector.",
 centre:"Choose the centre on the grid or enter its coordinates.",
 angle:"Choose the rotation angle.",
 direction:"Choose clockwise or anticlockwise.",
 mirror:"Choose a mirror orientation or enter its equation.",
 line:"Position the mirror line or enter its equation.",
 factor:"Choose or enter a scale factor."
};
const METHOD={
 translate:"Subtract the original coordinates from the image coordinates.",
 rotate:"What stays fixed? Compare the original and image directions about that point.",
 reflect:"Corresponding points are equally far from the mirror line.",
 enlarge:"Compare corresponding lengths to find the scale factor."
};
function objective(room,progress,selected){
 const {first,second,firstId,secondId}=progress,n=room.number;
 const focus=selected===firstId&&!first?firstId:selected===secondId&&!second?secondId:!first?firstId:secondId;
 const otherDone=focus===firstId?second:first;
 if(n===5){
  if(focus===firstId)return {story:otherDone?"The gate is open. We still have a brook to cross!":"Two problems this time: a brook and a closed gate.",action:"Try translating the timber beam. Can you work out the vector?",detail:METHOD.translate,target:{kind:"object",id:firstId},spell:focus===selected?"palette-translate":null};
  return {story:first?"The beam is ready. The gate still blocks the path.":"Let's look at the gate first. We'll still need to cross the brook.",action:"Which spell would swing the gate open?",detail:METHOD.rotate,target:{kind:"object",id:secondId}};
 }
 if(n===6){
  if(focus===firstId)return {story:(otherDone?"The spring is prepared! ":"")+"The amber plate controls the gate. My weight alone won't hold it down.",action:"How could the barrel reach the plate through the wall?",detail:"The gate opens while a weight covers the plate.",target:{kind:"object",id:firstId}};
  return {story:"A spring mushroom launches me higher than a normal jump. This one looks too small.",action:"Can you prepare it to reach the terrace?",detail:"Jump onto the cap, land, then jump again to spring.",target:{kind:"object",id:secondId}};
 }
 if(n===7){
  if(first&&!second)return {story:"The ladder is upright, but its bottom is still too high for a floor jump.",action:"How could you make a route to it?",detail:"When in reach, hold "+UP+" to climb."};
  if(second&&!first)return {story:"We have a useful step. The terrace is still out of reach.",action:"How can we make a climbable route?",detail:"Only an upright ladder can be climbed."};
  return {story:"That terrace is too high to jump to.",action:"Can you make a route using both objects?",detail:"Only an upright ladder can be climbed."};
 }
 if(first||second)return {story:"One obstacle down!",action:"Can you make the rest of the route to the upper terrace?"};
 return {story:"The portal is all the way up there! You've learned all four kinds of magic.",action:"Find a route to the upper terrace. I think you're ready."};
}

/** No reads of situation.raw, worked or reasoning in the automatic branch.
 * Hint text is supplied only by an explicit tutorialHint request, through
 * the existing validator. No parameter is entered or cast by this module. */
export function gardenDialogue(room,p,inspection,context,hint=null){
 const policy=gardenPolicy(room);if(!policy||!context)return null;
 const progress=gardenProgress(room);
 const make=(phase,story,action="",detail="",target=null,control=null,type="")=>({phase,story,action,detail,target,control,type,policy:policy.name,text:[story,action,detail].filter(Boolean).join(" "),hint:Boolean(hint)});
 if(hint)return make("garden-hint","Here's a clue.", "", "",null,null,"");
 if(context.step==="Recover")return make("garden-recover","I need to return to safe ground.",context.text);
 if(context.step==="Complete")return make("garden-complete","We made it!",room.number===8?"You've mastered the basics. The next puzzles are yours to solve!":"On to the next puzzle.");
 if(context.step==="Cast")return make("garden-cast","Watch my magic!","Wait for the spell to settle.");
 if(context.step==="Read coordinates")return make("garden-coordinate","Use the grid to inspect the scene.","Close Pick point to return to the puzzle.");
 if(progress.ready){
  const t=gardenTravel(room,p);
  return make(t.phase,t.story,t.action,inspection?.active?"Close the spell card first. "+t.detail:t.detail);
 }
 const selected=inspection?.active?inspection.selected:null,type=inspection?.type??"";
 const selectedReady=(selected===progress.firstId&&progress.first)||(selected===progress.secondId&&progress.second);
 const goal=objective(room,progress,selected);
 const cue=policy.objects?goal.target??null:null;
 if(inspection?.active&&inspection.selected&&inspection.type){
  if(inspection.preview){
   if(!inspection.preview.ok)return make("garden-revise","That spell isn't clear yet.",inspection.preview.message||"Read the preview feedback.", "Revise for free, or choose another approach.",null,null,type);
   return make("garden-review","Look at the ghost image.","Does this help you reach the portal?","Apply if it helps; otherwise Revise for free.",null,null,type);
  }
  if(inspection.minimized&&!inspection.parameterPicking)return make("garden-expand","Let's open the spell card again.","Click + to continue.", "",null,null,type);
  const action=inspection.parameterPicking?"Choose a point on the grid. Escape cancels.":FIELD[inspection.step]??"Enter the parameters and preview.";
  const detail=policy.method?(room.number===5?METHOD[type]??"":type==="reflect"?"Compare corresponding points and their distances from a possible mirror.":type==="enlarge"?"Compare the current size with the size you need.":""):"";
  return make("garden-parameters",room.number<=6?"Think about the image you need.":"Choose your own approach.",action,detail,null,null,type);
 }
 if(inspection?.active&&selected){
  if(selectedReady)return make("garden-spell","This piece looks useful already.","Inspect the remaining obstacle, or experiment with this piece.");
  const control=policy.spell&&goal.spell?goal.spell:null;
  return make("garden-spell",goal.story,policy.objects?goal.action:"Which spell could help your plan?",policy.method?goal.detail??"":"",cue,control,type);
 }
 return make("garden-explore",goal.story,goal.action,goal.detail??"",cue,null,type);
}
