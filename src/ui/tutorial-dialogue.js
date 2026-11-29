import {worldToScreen} from "../rendering/camera.js";
import {placeDialogue,dialogueTail,prefersSceneDock} from "./dialogue-layout.js";
import {projectedBounds} from "./spell-palette.js";
import {playerBox} from "../physics/collision.js";
const pad=(b,n)=>({left:b.left-n,right:b.right+n,top:b.top-n,bottom:b.bottom+n});
const writeText=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value;};
const hidden=(el,value)=>{if(el&&el.hasAttribute("hidden")!==value)el.toggleAttribute("hidden",value);};
const attr=(el,key,value)=>{if(el&&el.getAttribute(key)!==value)el.setAttribute(key,value);};
function localRect(el,parent){
 const a=el.getBoundingClientRect(),b=parent.getBoundingClientRect();
 return {left:a.left-b.left,right:a.right-b.left,top:a.top-b.top,bottom:a.bottom-b.top};
}
export function createTutorialDialogue(document,view,field){
 const $=id=>document.getElementById(id),guide=$("tutorial-guide"),home=$("tutorial-guide-home"),dock=$("tutorial-scene-dock"),
  tail=$("tutorial-speech-tail"),path=$("tutorial-speech-path"),marker=$("tutorial-speech-marker"),action=$("tutorial-guide-action"),detail=$("tutorial-guide-detail"),dismiss=$("tutorial-dismiss"),content=$("tutorial-dialogue-content"),show=$("tutorial-show"),card=$("spell-palette");
 const hintPanel=$("tutorial-hint-panel"),hintHome=hintPanel?.parentElement,expand=$("tutorial-expand"),story=$("tutorial-guide-text");
 const available=Boolean(guide&&home&&dock&&field&&tail&&path&&action&&detail&&dismiss&&show&&guide.parentElement);
 function placeHint(inSpeech){
  if(hintPanel&&hintHome&&content){const parent=inSpeech?content:hintHome;if(hintPanel.parentElement!==parent)parent.append(hintPanel);}
  if(guide)guide.setAttribute("data-hint",String(Boolean(inSpeech)));
  // Let the hint's own live region announce the requested clue; do not
  // repeatedly announce the surrounding interactive controls.
  if(content)content.setAttribute("aria-live",inSpeech?"off":"polite");
 }
 let message=null,previous=null,forcedDock=false,reviewDock=false,mode="",viewportKey="",highlight=null;
 let compact=false,expanded=false,expansionKey="",compactViewport=false;
 function setCompactViewport(value,dock=reviewDock){reviewDock=Boolean(dock);compactViewport=Boolean(value);const next=Boolean(expand&&reviewDock&&compactViewport&&!message?.hint&&message?.action);if(next!==compact){compact=next;expanded=false;syncDisclosure();}}
 function syncDisclosure(){
  const collapsed=compact&&!expanded;
  hidden(expand,!compact);attr(expand,"aria-expanded",String(!collapsed));
  writeText(expand,collapsed?"Explanation":"Less");
  hidden(story,collapsed&&Boolean(message?.action));
  hidden(detail,collapsed||!message?.detail);
  attr(guide,"data-compact-dialogue",String(compact));attr(guide,"data-expanded",String(!collapsed));
 }
 function toggleExplanation(){expanded=!expanded;syncDisclosure();}
 expand?.addEventListener?.("click",toggleExplanation);
 function clearHighlight(){if(highlight)highlight.removeAttribute?.("data-tutorial-highlight");highlight=null;}
 function setHighlight(id){
  const next=id?$(id):null;if(next===highlight)return;
  clearHighlight();if(next){next.setAttribute("data-tutorial-highlight","true");highlight=next;}
 }
 function relocate(next){
  if(!available)return;
  const parent=next==="float"?field:next==="dock"?dock:home;
  if(guide.parentElement!==parent)parent.append(guide);
  dock.hidden=next!=="dock";hidden(tail,true);
  guide.setAttribute("data-placement",next);
  // Compact dialogue is fully readable in the page flow, not a nested
  // scrolling region which can hide the next required action.
  if(content){content.removeAttribute("tabindex");content.removeAttribute("data-tutorial-scroll");}
  if(next!==mode){previous=null;mode=next;}
 }
 function preference(){
  const font=Number.parseFloat(view.getComputedStyle?.(document.documentElement)?.fontSize??"16")||16;
  const w=view.innerWidth??field.clientWidth,h=view.innerHeight??field.clientHeight,key=[w,h,font].join("|");
  if(key!==viewportKey){viewportKey=key;forcedDock=false;previous=null;}
  return reviewDock||forcedDock||prefersSceneDock(w,h,font)?"dock":"float";
 }
 function setMessage(lesson,presentation,visible,review=false,viewportCompact=false){
  if(!available)return false;
  reviewDock=review;compactViewport=viewportCompact;
  const enabled=Boolean(lesson&&visible&&presentation);
  // The visible parchment already has a dismiss button. Only offer the
  // toolbar button when restoration is needed; do not consume a second row.
  show.hidden=!lesson||enabled;
  show.setAttribute("aria-pressed",String(enabled));writeText(show,enabled?"Hide tutorial":"Show tutorial");
  dismiss.hidden=!lesson;message=enabled?presentation:null;
  placeHint(enabled&&presentation?.hint);
  if(!lesson||!enabled){compact=false;expanded=false;expansionKey="";syncDisclosure();clearHighlight();relocate("rail");action.hidden=true;detail.hidden=true;guide.setAttribute("data-target-kind","");guide.setAttribute("data-target-point","");return Boolean(lesson);}
  const old=guide.dataset.lessonKey,newKey=[presentation.phase,presentation.story,presentation.action,presentation.detail].join("|");
  guide.setAttribute("data-lesson-key",newKey);
  guide.setAttribute("data-spell",presentation.type);
  guide.setAttribute("data-target-kind",presentation.target?.kind??"");
  guide.setAttribute("data-target-point",presentation.target?.kind==="point"?presentation.target.point.join(","):presentation.target?.kind==="mirror"?String(presentation.target.value):"");
  writeText($("tutorial-guide-text"),presentation.story);
  writeText(action,presentation.action);action.hidden=!presentation.action;
  writeText(detail,presentation.detail);detail.hidden=!presentation.detail;
  compact=Boolean(expand&&review&&compactViewport&&!presentation.hint&&presentation.action);
  if(!compact||expansionKey!==newKey)expanded=false;
  expansionKey=newKey;syncDisclosure();
  if(newKey!==old&&content)content.scrollTop=0;
  setHighlight(presentation.control);
  relocate(preference());
  return true;
 }
 function layout(camera,player,room,inspection){
  if(!available||!message||guide.hidden||!camera||!field.clientWidth)return;
  const wanted=preference();
  if(wanted!==mode)relocate(wanted);
  const anchor=worldToScreen(camera,{x:player.x,y:player.y+1.48});
  const anchorVisible=anchor.x>=0&&anchor.x<=camera.width&&anchor.y>=0&&anchor.y<=camera.height;
  attr(guide,"data-anchor-visible",String(anchorVisible));
  attr(tail,"viewBox","0 0 "+camera.width+" "+camera.height);
  if(mode==="dock"){
   // Pair the compact portrait panel with a speech marker over the actual actor.
   hidden(path,true);
   if(marker){
    const visible=anchorVisible&&anchor.y>=24;
    hidden(marker,!visible);hidden(tail,!visible);
    attr(marker,"transform","translate("+Math.round(anchor.x)+" "+Math.round(anchor.y-18)+")");
   }else hidden(tail,true);
   return;
  }
  hidden(path,false);hidden(marker,true);
  const size={width:guide.offsetWidth,height:guide.offsetHeight};
  if(!size.width||!size.height)return;
  const p=playerBox(player),exit=room.exit;
  const avoid=[pad(projectedBounds(camera,[[p.minX,p.minY],[p.maxX,p.maxY]]),12),
   pad(projectedBounds(camera,[[exit.x-exit.width/2,exit.y],[exit.x+exit.width/2,exit.y+exit.height]]),6)];
  const relevant=room.objects.find(o=>o.id===inspection?.selected)||room.objects.find(o=>o.id===message.target?.id)||room.objects[0];
  if(relevant)avoid.push(pad(projectedBounds(camera,relevant.vertices),8));
  // The Gardens have two pieces plus linked mechanisms. Keep them visible
  // without adding any new mathematical cue to the scene.
  if(room.chapter===2){
   for(const o of room.objects)if(o!==relevant&&!o.decorative)avoid.push(pad(projectedBounds(camera,o.vertices),8));
   for(const plate of room.plates??[])avoid.push(pad(projectedBounds(camera,[[plate.x,plate.y],[plate.x+plate.width,plate.y+.3]]),8));
  }
  if(inspection?.preview?.geometry)avoid.push(pad(projectedBounds(camera,inspection.preview.geometry.vertices),8));
  if(card&&!card.hidden&&card.parentElement===field&&card.dataset.review!=="true")avoid.push(pad(localRect(card,field),8));
  const target=message.target;
  if(target?.kind==="point"){
   const q=worldToScreen(camera,{x:target.point[0],y:target.point[1]});
   avoid.push({left:q.x-35,right:q.x+90,top:q.y-28,bottom:q.y+26});
  }else if(target?.kind==="mirror"){
   const q=worldToScreen(camera,{x:target.value,y:room.bounds.minY});
   avoid.push({left:q.x-15,right:q.x+15,top:0,bottom:camera.height});
  }
  if(!inspection?.active&&(message.phase.startsWith("garden-travel-")||["approach","bridge-jump","cross","ramp","approach-barrel","first-jump","land","second-jump","portal","return-barrel"].includes(message.phase))){
   // Reserve a path ahead of the feet; the speech should not mask jump landings.
   avoid.push(pad(projectedBounds(camera,[[player.x-1,player.y-1],[player.x+7,player.y+2.7]]),4));
  }
  const next=placeDialogue(camera,anchor,size,avoid,previous);
  if(!next){
   // A single fallback for this room/viewport, not an oscillating reflow.
   forcedDock=true;relocate("dock");return;
  }
  previous=next;const x=Math.round(next.x)+"px",y=Math.round(next.y)+"px";
  if(guide.style.left!==x)guide.style.left=x;if(guide.style.top!==y)guide.style.top=y;
  attr(guide,"data-side",next.side);
  const d=dialogueTail(next,size,anchor);
  hidden(tail,!d);attr(tail,"viewBox","0 0 "+camera.width+" "+camera.height);
  attr(path,"d",d);attr(path,"data-leader",String(!d.endsWith("Z")));
 }
 return {available,setMessage,layout,setCompactViewport,get target(){return message?.target??null;},
  reset(){forcedDock=false;reviewDock=false;previous=null;compact=false;expanded=false;expansionKey="";},destroy(){expand?.removeEventListener?.("click",toggleExplanation);clearHighlight();placeHint(false);relocate("rail");}};
}
