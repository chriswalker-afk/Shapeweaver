// Presentation only: measure CSS pixels and the actual root text size.
// A short wide viewport can use a side-by-side review without squeezing
// enlarged text. Narrow and large-text layouts retain natural page flow.
export function compositionMode(width,height,font=16){
 if(width>=700&&height<=650&&font<=20&&width/font>=43)return "short";
 if(width<=1050||height<=650||font>20)return "compact";
 return "roomy";
}
export function compositionFor(document,view){
 const font=Number.parseFloat(view?.getComputedStyle?.(document.documentElement)?.fontSize??"16")||16;
 return compositionMode(view?.innerWidth??1366,view?.innerHeight??768,font);
}
export function activityFor({casting=false,reviewing=false,editing=false,picking=false}={}){
 return casting?"casting":reviewing?"review":picking?"picking":editing?"editing":"moving";
}
/** Return a minimal vertical displacement. A fitting union is shown
 * together; an oversized union starts at its upper edge. */
export function scrollDelta(top,bottom,height,margin=6){
 if(![top,bottom,height,margin].every(Number.isFinite)||height<=0||bottom<top)return 0;
 const space=Math.max(0,height-2*margin);
 if(bottom-top>space)return top-margin;
 if(top<margin)return top-margin;
 if(bottom>height-margin)return bottom-height+margin;
 return 0;
}
export function revealRegion(view,...elements){
 const rects=elements.filter(e=>e?.getClientRects?.().length).map(e=>e.getBoundingClientRect());
 if(!rects.length||!view?.scrollBy)return false;
 const dy=scrollDelta(Math.min(...rects.map(r=>r.top)),Math.max(...rects.map(r=>r.bottom)),view.innerHeight??0);
 if(Math.abs(dy)<1)return false;
 view.scrollBy({top:dy,left:0,behavior:"instant"});return true;
}


/** One persistent card, four presentation states. The icon palette always
 * stays attached to its selected object. Picking always gets a clear scene. */
export function spellEntryMode(composition,{active=false,type=null,step="choose",parameterPicking=false}={}){
 if(!active||!type||step==="choose")return "floating";
 if(step==="review")return "review";
 if(parameterPicking)return "picking";
 return composition==="roomy"?"floating":"shelf";
}
