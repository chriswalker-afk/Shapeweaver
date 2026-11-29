import {CATEGORIES,REWARDS} from "../core/cosmetic-catalog.js";
import {rewardProgress} from "../core/reward-results.js";
import {frameCosmeticThumbnail} from "./cosmetic-thumbnail.js";

/** One inline, non-blocking reveal per newly crossed milestone.
 * Equipment is delegated to the same eligibility-checked wardrobe used
 * by the Home screen. Keep current is only a presentation decision. */
export function mountRewardResults(document,wardrobe){
 const $=id=>document.getElementById(id),root=$("results-rewards"),reveals=$("results-new-rewards"),announcement=$("results-reward-announcement");
 if(!root||!reveals||!announcement||!wardrobe)return null;
 const text=(id,value)=>{$(id).textContent=value;};
 const make=(tag,value,className)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(className)e.className=className;return e;};
 const plural=n=>n===1?"star":"stars";
 let generation=0;
 function clear(){
  generation++;
  root.hidden=true;reveals.replaceChildren();announcement.textContent="";
  root.setAttribute("data-earned","0");root.setAttribute("data-new-rewards","0");
 }
 function card(item,token){
  const box=make("article",undefined,"reward-reveal");
  box.setAttribute("data-reward",item.id);box.setAttribute("data-choice","pending");
  const picture=make("div",undefined,"reward-picture");
  frameCosmeticThumbnail(picture,item);picture.setAttribute("aria-hidden","true");
  const img=make("img");img.src=new URL("../../assets/"+item.art,import.meta.url).href;img.alt="";img.width=120;img.height=168;
  picture.append(img);
  const copy=make("div",undefined,"reward-reveal-copy");
  const category=CATEGORIES.find(c=>c.id===item.category)?.label??"Cosmetic";
  copy.append(make("p","New reward unlocked","reward-kicker"),make("h4",item.name),make("p",item.stars+" campaign stars · "+category,"reward-milestone"),make("p",item.description,"reward-description"));
  const choices=make("div",undefined,"reward-choices");
  const equip=make("button","Equip now","gold-button");
  const keep=make("button","Keep current","secondary-title-button");
  equip.type=keep.type="button";equip.setAttribute("data-reward-action","equip");keep.setAttribute("data-reward-action","keep");
  equip.setAttribute("aria-label","Equip "+item.name+" now");keep.setAttribute("aria-label","Keep current outfit; save "+item.name+" for later");
  const status=make("p","","reward-choice-status");status.hidden=true;status.setAttribute("tabindex","-1");
  let decided=false;
  function resolve(choice,message){
   if(decided||token!==generation)return;
   decided=true;box.setAttribute("data-choice",choice);choices.hidden=true;status.hidden=false;status.textContent=message;announcement.textContent=message;status.focus?.({preventScroll:true});
  }
  equip.addEventListener("click",()=>{
   if(decided||token!==generation)return;
   if(wardrobe.equip(item.id)){
    resolve("equipped",item.name+" equipped. "+(wardrobe.persisted?"Saved on this browser.":"Available for this session."));
   }else{
    announcement.textContent="This reward is not currently available. Your outfit is unchanged.";
   }
  });
  keep.addEventListener("click",()=>resolve("kept",item.name+" is unlocked in your wardrobe. Your outfit is unchanged."));
  choices.append(equip,keep);copy.append(choices,status);box.append(picture,copy);
  return box;
 }
 function show(update,progress){
  clear();if(!progress)return;
  // A caller restoring an old completion receives progress only, never a
  // retroactive celebration. Normal live completions supply the actual delta.
  const reward=update??rewardProgress(progress.stars,progress.stars);
  const token=generation;
  root.hidden=false;root.setAttribute("data-earned",String(reward.earned));root.setAttribute("data-new-rewards",String(reward.newlyUnlocked.length));
  text("results-reward-count",reward.unlocked+" / "+REWARDS.length+" rewards unlocked");
  text("results-star-gain",reward.earned?"+"+reward.earned+" new "+plural(reward.earned)+" added to your campaign total.":"No additional campaign stars this time. Your best scores are kept.");
  reveals.replaceChildren(...reward.newlyUnlocked.map(item=>card(item,token)));
  const bar=$("results-reward-progress"),next=reward.next;
  bar.max=next?.stars??progress.maximum;bar.value=reward.after;
  bar.setAttribute("aria-label",next?"Campaign stars towards "+next.name:"Collection complete");
  text("results-reward-next",next?"Next unlock: "+next.name:"Collection complete!");
  text("results-reward-total",reward.after+" / "+(next?.stars??progress.maximum)+" ★");
  text("results-reward-remaining",next?"Earn "+(next.stars-reward.after)+" more "+plural(next.stars-reward.after)+".":"Every cosmetic is available in your wardrobe.");
  announcement.textContent=reward.newlyUnlocked.length?"New reward unlocked: "+reward.newlyUnlocked.map(item=>item.name).join(", ")+".":"";
 }
 return {show,clear};
}
