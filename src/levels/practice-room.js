import {rectangle,deepFreeze} from "../geometry/world.js";
import {LEVELS} from "./campaign.js";
import {validateRoom} from "./gatehouse-preview.js";
import {TYPES} from "../transformations/preview-math.js";

/** An open training floor: no puzzle solution, tutorial, or scoring.
 * Each tool has room to move and a simple, independently legal cast.
 * The fixed ladder remains an ordinary movement aid, not an enchanted item. */
const starter={
 schemaVersion:1,id:"practice-basics",title:"Practice Room",chapter:1,
 bounds:{minX:0,maxX:44,minY:0,maxY:14},
 spawn:{x:1.5,y:3},exit:{x:42,y:3,width:2,height:3.1},
 terrain:[
  {id:"training-floor",label:"Training floor",material:"stone",vertices:rectangle(0,0,44,3),grass:true},
  {id:"training-shelf",label:"Climbing platform",material:"stone",vertices:rectangle(37,7,6,.6),grass:false}
 ],
 hazards:[],
 objects:[
  {id:"practice-crate",label:"Sliding crate",kind:"crate",material:"timber",vertices:rectangle(5,3,2,2),permissions:["translate"],support:"supported"},
  {id:"practice-turn",label:"Enchanted turning wedge",kind:"wedge",material:"brass",vertices:[[12,7],[15,7],[15,9]],permissions:["rotate"],support:"enchanted"},
  {id:"practice-scale",label:"Resizable cheese ramp",kind:"wedge",material:"cheese",vertices:[[20,3],[23,3],[23,4.5]],permissions:["enlarge"],support:"supported",scaleRange:[.25,3]},
  {id:"practice-mirror",label:"Mirror barrel",kind:"barrel",material:"timber",vertices:rectangle(29,3,2,2),permissions:["reflect"],support:"supported"}
 ],
 ladders:[{id:"training-ladder",x:37,width:.65,bottom:3,top:7.6}],
 checkpoints:[{id:"training-checkpoint",x:33,y:3}],
 decor:[{kind:"lantern",x:3,y:5},{kind:"lantern",x:17,y:5},{kind:"lantern",x:27,y:5},{kind:"lantern",x:40,y:9},{kind:"fern",x:.5,y:3}]
};
// Curated copies of proven, authored mechanism scenes. No hidden answer,
// hint, level identity, progress or tutorial metadata is copied into practice.
const definitions=[
 ["basics","Essentials","Four spells","Move, turn, resize and reflect separate objects. Climb the ladder and try the checkpoint.",null],
 ["hinge","Essentials","Fixed hinge & bridge","Rotate a hinged gate; slide a beam over water.",5],
 ["ladder","Essentials","Hinged ladder","Rotate the ladder upright and move the stepping crate.",7],
 ["floating","Essentials","Floating platform","Reflect an enchanted platform or resize the ramp.",8],
 ["shrink","Essentials","Fractional scale factors","Practise shrinking and enlarging a supported block.",25],
 ["resize","Essentials","Resizable bridge","Combine translation and enlargement of a floating bridge.",26],
 ["plate","Gates and locks","Pressure plate & mushroom","Explore a pressure-operated gate and a resizable spring mushroom.",6],
 ["socket","Gates and locks","Dockable hinge","Translate the mobile hinge into its socket, then rotate about it.",9],
 ["pivot","Gates and locks","Moving pivot","Rotate about a marked pivot and translate the same object.",10],
 ["key","Gates and locks","Shape key & recess","Enlarge and turn an asymmetric key to match a recess.",12],
 ["two-plates","Gates and locks","Two pressure plates","Try both counterweights and watch the gate's two conditions.",15],
 ["latch","Gates and locks","Latch & hold plates","Compare a permanent latch with a plate that must stay held.",21],
 ["locking","Gates and locks","Capturing key sockets","Explore irreversible key capture. Undo or reset to release the key.",22],
 ["compound","Gates and locks","Compound weight","Move the connected feet of a single rigid weight together.",23],
 ["mixed","Gates and locks","Mixed gate conditions","Explore a gate controlled by both plates and a key.",24],
 ["selector","Gates and locks","Two-state selector","Move a weight to switch which of two gates is open.",29],
 ["bearing","Advanced geometry","Diagonal mirror & bearings","Reflect in a diagonal line and test a span supported at both ends.",16],
 ["wheel","Advanced geometry","Waterwheel","Rotate a whole paddle assembly about its fixed axle.",17],
 ["orbit","Advanced geometry","External centre","Turn an orbiting platform about a centre outside its shape.",18],
 ["bridge-ladder","Advanced geometry","Bridge-ladder","Rotate a ladder between climbable and solid bridge configurations.",20],
 ["carrier","Advanced geometry","Attached pivot","Move the socket and attached beam together, then rotate the beam.",27],
 ["reflected-carrier","Advanced geometry","Reflected pivot assembly","Reflect a linked assembly through a barrier, then turn its beam.",28],
 ["mirror-slider","Advanced geometry","Movable mirror line","Translate a slider horizontally, then reflect the linked shape in the current line.",31],
 ["linked-assembly","Advanced geometry","Linked mirror & pivot","Combine a movable mirror with a socket and attached beam.",32],
 ["delivery","Advanced geometry","Crystal receiver","Transform a crystal to fit its receiver and observe portal readiness.",34]
];
function makeRoom(key,source,description){
 const {tutorial,number,...geometry}=source;
 return validateRoom(deepFreeze({...geometry,id:"practice-"+key,title:"Practice Room",practice:{station:key,description}}));
}
export const PRACTICE_STATIONS=deepFreeze(definitions.map(([id,group,label,description,number])=>{
 const source=number?LEVELS.find(l=>l.number===number).room:starter;
 return {id,group,label,description,sourceLevel:number,room:makeRoom(id,source,description)};
}));
export const DEFAULT_PRACTICE=PRACTICE_STATIONS[0];
export const practiceStation=id=>PRACTICE_STATIONS.find(s=>s.id===id)??null;
export function availableRoomSpells(room){
 return room.tutorial?(room.tutorial.spells??[room.tutorial.spell??"translate"]):room.practice?TYPES.filter(t=>room.objects.some(o=>!o.decorative&&o.permissions?.includes(t))):[];
}
/** Semantic coverage includes kinds and each authored mechanism variant,
 * not every combination of the same object and spell. */
export function practiceFeatures(room){
 const features=new Set();
 for(const o of room.objects){
  if(o.permissions?.length){
   features.add("object:"+o.kind);
   for(const type of o.permissions)features.add("spell:"+type);
   for(const key of ["hinge","fixedCentre","dockable","pivotOnly","bridgeDeck","attachedTo","mirrorRailId","bearing","pressesPlates","scaleRange"])if(o[key])features.add("object-property:"+key);
   features.add("support:"+o.support);
   if(o.scaleRange?.[0]<1)features.add("fractional-scale");
  }
  if(o.kind==="linked-gate")features.add("linked-gate");
 }
 for(const key of ["hazards","ladders","checkpoints","plates","sockets","shapeSockets","deliveries"])if(room[key]?.length)features.add(key);
 for(const p of room.plates??[]){if(p.latch)features.add("latch");else if(p.closedGateId)features.add("selector");else features.add("hold-plate");}
 for(const p of room.shapeSockets??[])features.add(p.locking?"locking-socket":"reusable-socket");
 for(const gate of room.objects.filter(o=>o.kind==="linked-gate")){
  const plates=(room.plates??[]).filter(p=>p.gateId===gate.id),sockets=(room.shapeSockets??[]).filter(p=>p.gateId===gate.id);
  if(plates.length>1)features.add("multi-plate");
  if(plates.length&&sockets.length)features.add("mixed-gate");
 }
 return [...features].sort();
}
