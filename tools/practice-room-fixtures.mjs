import {PRACTICE_STATIONS} from "../src/levels/practice-room.js";
import {RECORDED_ROUTES} from "./campaign-audit.mjs";
import {commitTranslation} from "../src/transformations/translation.js";
import {commitRotation} from "../src/transformations/rotation.js";
import {commitEnlargement} from "../src/transformations/enlargement.js";
import {commitReflection} from "../src/transformations/reflection.js";
export const commits={translate:commitTranslation,rotate:commitRotation,enlarge:commitEnlargement,reflect:commitReflection};
const essentials=[
 {objectId:"practice-crate",type:"translate",dx:2,dy:0},
 {objectId:"practice-turn",type:"rotate",angle:90,direction:"anticlockwise",cx:12,cy:7},
 {objectId:"practice-scale",type:"enlarge",factor:2,cx:23,cy:3},
 {objectId:"practice-mirror",type:"reflect",line:"x = 32"}
];
export const practiceCases=PRACTICE_STATIONS.map(s=>({...s,casts:s.sourceLevel?RECORDED_ROUTES.find(r=>r.number===s.sourceLevel).casts:essentials}));
export function rawFor(c){const {type,objectId,...params}=c;return Object.fromEntries(Object.entries(params).map(([k,v])=>[k,String(v)]));}
