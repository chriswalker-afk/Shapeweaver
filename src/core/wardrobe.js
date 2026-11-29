import {campaignProgress} from "../levels/campaign.js";
import {DEFAULT_LOADOUT,REWARDS,getCosmetic,eligibleLoadout,nextReward} from "./cosmetic-catalog.js";
export const WARDROBE_KEY="shapeweaver.wardrobe.v1";
// The official best results remain the sole source of stars and unlocks.
// Only equipped IDs are persisted. No separate balance or farming.
export function createWardrobe(view,best){
 let storage=null,persisted=false,raw={...DEFAULT_LOADOUT};
 const stars=()=>campaignProgress(best).stars;
 try{
  storage=view?.localStorage??null;
  const saved=JSON.parse(storage?.getItem(WARDROBE_KEY)??"null");
  if(saved?.version===1)raw=eligibleLoadout(saved.equipped,stars());
  persisted=Boolean(storage);
 }catch{persisted=false;}
 function save(){
  try{if(storage){storage.setItem(WARDROBE_KEY,JSON.stringify({version:1,equipped:eligibleLoadout(raw,stars())}));persisted=true;}}catch{persisted=false;}
 }
 function equip(id){
  const item=getCosmetic(id);if(!item||item.stars>stars())return false;
  raw={...eligibleLoadout(raw,stars()),[item.category]:id};save();return true;
 }
 function reset(){raw={...DEFAULT_LOADOUT};save();}
 return {equip,reset,get loadout(){return eligibleLoadout(raw,stars());},get stars(){return stars();},
  get unlocked(){return REWARDS.filter(r=>r.stars<=stars());},get next(){return nextReward(stars());},
  canEquip(id){const item=getCosmetic(id);return Boolean(item&&item.stars<=stars());},get persisted(){return persisted;}};
}
