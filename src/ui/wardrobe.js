import {CATEGORIES,getCosmetic,REWARDS,cosmeticCollection} from "../core/cosmetic-catalog.js";
import {frameCosmeticThumbnail} from "./cosmetic-thumbnail.js";
import {drawApprentice,WARDROBE_ART} from "../rendering/apprentice-art.js";
import {drawStaffMagic,SPELL_COLOURS} from "../rendering/cast-effects.js";
import {loadWorldArt} from "../rendering/world-art.js";
import {mountViewport} from "../rendering/viewport.js";
import {createPresentationPreferences} from "../core/presentation.js";

export function mountWardrobe(document,view,wardrobe){
 const $=id=>document.getElementById(id),root=$("wardrobe-view"),canvas=$("wardrobe-canvas"),stage=$("wardrobe-stage");
 if(!root||!canvas||!stage)return null;
 const tabs=$("wardrobe-tabs"),items=$("wardrobe-items"),equip=$("wardrobe-equip"),equipped=$("wardrobe-equipped");
 const controls=Object.fromEntries(["idle","walk","cast"].map(s=>[s,$("wardrobe-"+s)]));
 const pause=$("wardrobe-pause"),show=$("wardrobe-show-equipped"),back=$("wardrobe-return");
 const filters=$("wardrobe-filters"),castTypes=$("wardrobe-cast-types"),display=$("wardrobe-display");
 const spellNames={translate:"Translation",rotate:"Rotation",reflect:"Reflection",enlarge:"Enlargement"};
 const filterNames={all:"All",unlocked:"Unlocked",equipped:"Equipped"};
 let filter="all",spellType="translate",returnItem=null,pane="browse";
 const browseButton=$("wardrobe-browse"),tryButton=$("wardrobe-try-on");
 const mobile=()=>Boolean(view.matchMedia?.("(max-width:650px)")?.matches);
 let active=false,category="robe",selected=wardrobe.loadout.robe,mode="walk",paused=false,frame=null,start=null,elapsed=0,images=null,viewport=null;
 const previewVisible=()=>!mobile()||pane==="try-on";
 function artReady(){root.dataset.previewReady=String(Object.keys(WARDROBE_ART).every(key=>images?.art?.[key]));}
 function setPane(next){pane=next;root.dataset.pane=pane;browseButton?.setAttribute("aria-pressed",String(pane==="browse"));tryButton?.setAttribute("aria-pressed",String(pane==="try-on"));viewport?.resize();schedule();}
 let preferences=createPresentationPreferences(view);
 const reduced=()=>preferences.reduceMotion||document.documentElement?.getAttribute("data-motion")==="reduced";
 const text=(id,v)=>{$(id).textContent=v;};
 const previewLoadout=()=>({...wardrobe.loadout,[category]:selected});
 function paint(ctx,m){
  if(!active||!previewVisible())return;
  ctx.setTransform(m.scaleX,0,0,m.scaleY,0,0);ctx.clearRect(0,0,m.width,m.height);
  const scale=Math.min(m.height*.76/1.72,m.width/(mode==="cast"?3.6:2.65)),camera={width:m.width,height:m.height,cx:0,cy:.88,scale};
  const staticPose=reduced()||mode==="idle";
  const castMode=mode==="cast",progress=reduced()?.55:Math.min(1,(elapsed%2300)/1450);
  const player={x:castMode?-.45:0,y:0,vx:mode==="walk"?7.2:0,vy:0,grounded:true,facing:1};
  const motion={phase:elapsed/1000*Math.PI*2*1.7,stride:mode==="walk"&&!staticPose?.85:0,landing:0};
  const cast=castMode&&!reduced()?{type:spellType,progress,targetX:1.15}:null;
  ctx.save();ctx.strokeStyle="#d8b77977";ctx.lineWidth=1.1;ctx.beginPath();ctx.ellipse(m.width/2,m.height/2+.88*scale,Math.min(m.width*.31,scale*.95),8,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  const loadout=previewLoadout(),art=images?.art??{};
  const result=drawApprentice(ctx,camera,player,art,reduced(),{motion,cast,loadout});
  if(castMode)drawStaffMagic(ctx,camera,result.tip,{x:1.25,y:1.35},spellType,progress,loadout.effect);
  root.dataset.previewMode=mode;root.dataset.previewSpell=spellType;root.dataset.previewFrame=String(Math.round(elapsed));root.dataset.previewLoadout=JSON.stringify(loadout);
  artReady();
 }
 function stop(){if(frame!==null)view.cancelAnimationFrame?.(frame);frame=null;start=null;}
 function animate(now){
  frame=null;if(!active||!previewVisible()||paused||reduced()||mode==="idle"||document.hidden)return;
  if(start!==null)elapsed+=Math.min(50,now-start);start=now;viewport?.redraw();
  frame=view.requestAnimationFrame(animate);
 }
 function schedule(){stop();viewport?.redraw();if(active&&previewVisible()&&!paused&&!reduced()&&mode!=="idle"&&!document.hidden&&view.requestAnimationFrame)frame=view.requestAnimationFrame(animate);}
 function setMode(next){mode=next;elapsed=0;for(const [k,b] of Object.entries(controls))b.setAttribute("aria-pressed",String(k===mode));castTypes.hidden=mode!=="cast";schedule();}
 function setSpell(type){if(!Object.hasOwn(spellNames,type))return;spellType=type;for(const b of castTypes.children)b.setAttribute("aria-pressed",String(b.dataset.spell===type));setMode("cast");}
 function collection(){return cosmeticCollection(category,wardrobe.stars,wardrobe.loadout,filter);}
 function normalizeSelection(){if(!collection().items.some(c=>c.id===selected))selected=wardrobe.loadout[category];}
 function itemButton(id){return items.querySelector('[data-item="'+id+'"]');}
 function returnToItem(){setPane("browse");const target=itemButton(returnItem??selected)??itemButton(selected)??tabs.querySelector('[data-category="'+category+'"]');target?.focus({preventScroll:true});target?.scrollIntoView?.({block:"nearest",behavior:"instant"});}
 function openTryOn(id){returnItem=id;setPane("try-on");const target=$("wardrobe-preview-heading");if(mobile()){target.focus({preventScroll:true});display.scrollIntoView?.({block:"start",behavior:"instant"});}else itemButton(id)?.focus({preventScroll:true});}
 function render(){
  const item=getCosmetic(selected),stars=wardrobe.stars,loadout=wardrobe.loadout,next=wardrobe.next,unlocked=wardrobe.canEquip(selected),worn=loadout[category]===selected;
  text("wardrobe-stars","★ "+stars+" / 108 stars");text("wardrobe-count",wardrobe.unlocked.length+" / "+REWARDS.length+" rewards");
  const bar=$("wardrobe-progress-bar");bar.max=next?.stars??108;bar.value=stars;
  text("wardrobe-next",next?"Next reward: "+next.name+" · "+(next.stars-stars)+" more stars":"All rewards unlocked!");
  text("wardrobe-selected-category",CATEGORIES.find(c=>c.id===category).label);
  text("wardrobe-selected-name",item.name);text("wardrobe-selected-description",item.description);
  text("wardrobe-selected-requirement",worn?"Currently equipped":unlocked?"Unlocked · ready to equip":"Unlock at "+item.stars+" stars · "+(item.stars-stars)+" more needed");
  text("wardrobe-preview-status",worn?"Equipped":unlocked?"Trying on":"Locked item preview");
  equip.disabled=worn||!unlocked;equip.textContent=worn?"Equipped":unlocked?"Equip "+item.name:"Locked · "+item.stars+" stars";
  text("wardrobe-storage",wardrobe.persisted?"Your outfit is saved in this browser.":"Outfit available for this session; browser storage is unavailable.");
  for(const b of tabs.children){const c=CATEGORIES.find(c=>c.id===b.dataset.category),counts=cosmeticCollection(c.id,stars,loadout);b.setAttribute("aria-pressed",String(c.id===category));b.textContent=c.label+" · "+counts.unlocked+"/"+counts.total; b.setAttribute("aria-label",c.label+", "+counts.unlocked+" of "+counts.total+" unlocked");}
  const current=collection();for(const b of filters.children)b.setAttribute("aria-pressed",String(b.dataset.filter===filter));
  text("wardrobe-filter-summary",current.items.length+" shown · "+current.unlocked+" of "+current.total+" unlocked");
  root.dataset.filter=filter;root.dataset.category=category;root.dataset.previewLoadout=JSON.stringify(previewLoadout());
  items.replaceChildren();
  for(const c of current.items){
   const button=document.createElement("button");button.type="button";button.className="wardrobe-item";button.dataset.item=c.id;button.dataset.category=c.category;
   button.dataset.unlocked=String(wardrobe.canEquip(c.id));button.dataset.equipped=String(loadout[category]===c.id);
   button.setAttribute("aria-pressed",String(selected===c.id));
   const art=document.createElement("div");art.className="wardrobe-item-art";frameCosmeticThumbnail(art,c);art.style.setProperty("--item-glow",c.colour+"66");
   if(c.art){const img=document.createElement("img");img.src=new URL("../../assets/"+c.art,import.meta.url).href;img.alt="";art.append(img);}
   else{const glyph=document.createElement("span");glyph.textContent="✧";glyph.setAttribute("aria-hidden","true");art.append(glyph);}
   const name=document.createElement("strong");name.textContent=c.name;const status=document.createElement("small");
   status.className="wardrobe-item-status";status.textContent=(loadout[category]===c.id?"Equipped":wardrobe.canEquip(c.id)?"Unlocked":"Locked")+" · "+(c.stars?c.stars+" stars":"Starter");
   button.append(art,name,status);
   button.addEventListener("click",()=>{selected=c.id;if(category==="effect")setMode("cast");render();openTryOn(c.id);});
   items.append(button);
  }
  equipped.replaceChildren();
  for(const c of CATEGORIES){const box=document.createElement("div"),label=document.createElement("span"),value=document.createElement("strong");label.textContent=c.label;value.textContent=getCosmetic(loadout[c.id]).name;box.append(label,value);equipped.append(box);}
  pause.disabled=reduced();pause.textContent=reduced()?"Reduced motion":paused?"Resume":"Pause";pause.setAttribute("aria-pressed",String(paused||reduced()));
  viewport?.redraw();
 }
 for(const c of CATEGORIES){
  const b=document.createElement("button");b.type="button";b.dataset.category=c.id;b.textContent=c.label;
  b.addEventListener("click",()=>{category=c.id;selected=wardrobe.loadout[category];returnItem=null;if(category==="effect")setMode("cast");else if(mode==="cast")setMode("walk");render();});
  tabs.append(b);
 }
 for(const [id,name] of Object.entries(filterNames)){const b=document.createElement("button");b.type="button";b.dataset.filter=id;b.textContent=name;b.addEventListener("click",()=>{filter=id;normalizeSelection();returnItem=null;render();});filters.append(b);}
 for(const [id,name] of Object.entries(spellNames)){const b=document.createElement("button");b.type="button";b.dataset.spell=id;b.textContent=name;b.style.setProperty("--spell-colour",SPELL_COLOURS[id]);b.setAttribute("aria-pressed",String(id===spellType));b.addEventListener("click",()=>setSpell(id));castTypes.append(b);}
 for(const [key,b] of Object.entries(controls))b.addEventListener("click",()=>setMode(key));
 back.addEventListener("click",returnToItem);
 browseButton?.addEventListener("click",returnToItem);
 tryButton?.addEventListener("click",()=>openTryOn(selected));
 const reflow=()=>{if(active){viewport?.resize();schedule();}};
 view.addEventListener?.("resize",reflow);
 pause.addEventListener("click",()=>{paused=!paused;render();schedule();});
 equip.addEventListener("click",()=>{if(wardrobe.equip(selected)){text("wardrobe-announcement",getCosmetic(selected).name+" equipped.");render();show.focus({preventScroll:true});}});
 show.addEventListener("click",()=>{selected=wardrobe.loadout[category];render();});
 document.addEventListener("visibilitychange",schedule);
 return {setActive(value){
  active=Boolean(value);if(!active){stop();return;}
  preferences=createPresentationPreferences(view);
  category="robe";selected=wardrobe.loadout.robe;filter="all";returnItem=null;spellType="translate";elapsed=0;paused=false;
  setPane("browse");
  for(const b of castTypes.children)b.setAttribute("aria-pressed",String(b.dataset.spell===spellType));
  if(!images&&typeof view.Image==="function")images=loadWorldArt(view,()=>{artReady();viewport?.redraw();},WARDROBE_ART);
  if(!viewport)viewport=mountViewport(canvas,stage,view,paint);
  setMode("walk");render();artReady();viewport?.resize();
 },destroy(){stop();images?.destroy();viewport?.destroy();document.removeEventListener("visibilitychange",schedule);view.removeEventListener?.("resize",reflow);}};
}
