import {getSpell} from "./identity.js";
import {mountRewardResults} from "./reward-results.js";
import {compositionFor} from "./compact-composition.js";
export function mountResults(document,onNavigate,{wardrobe,view=document.defaultView}={}){
  const $=id=>document.getElementById(id),root=$("results-view");
  if(!root)return null;
  const heading=$("results-heading"),level=$("results-level"),stars=$("results-stars"),message=$("results-message"),
    stats=$("results-stats"),thresholds=$("results-thresholds"),best=$("results-best"),list=$("results-history"),
    replay=$("results-replay"),next=$("results-next"),title=$("results-title");
  if(![heading,level,stars,message,stats,thresholds,best,list,replay,next,title].every(Boolean))return null;
  const rewards=mountRewardResults(document,wardrobe);
  let current=null,route=null,nextRoute=null;
  const details=$("results-solution-details"),solution=root.querySelector?.(".results-solution"),nav=root.querySelector?.(".results-actions"),sheet=root.querySelector?.(".results-sheet");
  let layout="";
  function compose(reset=false){
    const mode=compositionFor(document,view);
    if(!reset&&mode===layout)return;
    layout=mode;root.setAttribute("data-composition",mode);
    if(details&&sheet&&nav&&solution){
      // Keep the single navigation element in visual and keyboard order.
      if(mode==="roomy")sheet.append(nav);else sheet.insertBefore(nav,solution);
      if(reset)details.open=mode==="roomy";
    }
  }
  const resize=()=>{if(current)compose();};view?.addEventListener?.("resize",resize);
  const listeners=[];
  function on(el,fn){el.addEventListener("click",fn);listeners.push([el,fn]);}
  function el(tag,content,className){const node=document.createElement(tag);if(content!==undefined)node.textContent=content;if(className)node.className=className;return node;}
  const starText=n=>"★".repeat(n)+"☆".repeat(3-n);
  const moveText=n=>n+" move"+(n===1?"":"s");
  function stat(label,value){const item=el("div",undefined,"result-stat");item.append(el("dt",label),el("dd",String(value)));return item;}
  function historyRow(entry){
    const item=el("li",undefined,"result-history-item"+(entry.undone?" result-undone":""));
    const symbol=el("img");symbol.src=getSpell(entry.type)?.icon??"";symbol.alt="";symbol.width=30;symbol.height=30;
    const details=el("div",undefined,"result-history-detail");
    details.append(el("strong",entry.objectLabel+" · "+entry.name));
    const math=el("div",undefined,"result-math");
    if(entry.vector){
      math.append(el("span","Column vector"));
      const v=el("span",undefined,"column-vector");v.setAttribute("role","img");v.setAttribute("aria-label",entry.text);
      for(const component of entry.vector){const part=el("span",component);part.setAttribute("aria-hidden","true");v.append(part);}
      math.append(v);
    }else math.append(el("span",entry.text));
    details.append(math);
    const state=el("span",entry.undone?"Undone · still counted":"Applied","result-cast-state");
    item.append(symbol,details,state);return item;
  }
  function show(result,bestUpdate,currentRoute,followingRoute,progress=null,rewardUpdate=null){
    const all=Boolean(progress&&progress.completed===progress.total),summit=Boolean(progress&&result.number===progress.total);
    current=result;route=currentRoute;nextRoute=all?null:followingRoute??(summit?progress.next?.route:null);
    heading.textContent=all?"Adventure complete!":summit?"Summit reached!":"Level complete!";
    root.setAttribute("data-campaign-complete",String(all));
    const campaignStatus=$("results-campaign-progress");
    if(campaignStatus){campaignStatus.hidden=!progress;campaignStatus.textContent=progress?(all?"All seven chapters completed. ":"Journey progress: ")+progress.completed+" / "+progress.total+" puzzles · "+progress.stars+" / "+progress.maximum+" stars."+(all&&progress.stars<progress.maximum?" Revisit the library to improve your stars.":all?" Every star earned!":""):"";}
    level.textContent="Level "+result.number+" · "+result.title;
    stars.replaceChildren(...Array.from({length:3},(_,i)=>{
      const s=el("span",i<result.stars?"★":"☆",i<result.stars?"earned-star":"empty-star");s.setAttribute("aria-hidden","true");return s;
    }));
    stars.setAttribute("aria-label",result.stars+" out of 3 stars");
    const milestone=$("results-garden-milestone");if(milestone)milestone.hidden=result.number!==8;
    message.textContent=result.stars===3?"Efficient solution achieved!":result.stars===2?"Well done! Can you find a shorter solution?":"You solved the puzzle! Replay whenever you want to refine your route.";
    stats.replaceChildren(stat("Moves used",result.moves),stat("Target moves",result.thresholds.threeStar),stat("Undos",result.undos),stat("Returns",result.returns));
    thresholds.textContent="3 stars: "+result.thresholds.threeStar+" or fewer · 2 stars: up to "+result.thresholds.twoStar+" · 1 star: any completed solution. No time, hint or fall penalty.";
    best.textContent=bestUpdate?(bestUpdate.improved?"Personal best! ":"Personal best: ")+starText(bestUpdate.best.stars)+" · "+moveText(bestUpdate.best.moves)+(bestUpdate.persisted?" · Saved on this browser":" · This session only"):"";
    list.replaceChildren(...result.entries.map(historyRow));list.scrollTop=0;
    const count=$("results-history-count");if(count)count.textContent=" · "+result.entries.length+" "+(result.entries.length===1?"cast":"casts");
    compose(true);
    const empty=$("results-empty");if(empty)empty.hidden=result.entries.length!==0;
    next.hidden=!nextRoute;next.disabled=!nextRoute;
    next.textContent=nextRoute?(followingRoute?"Next level →":"Continue · Level "+progress.next.number+" →"):"";
    replay.disabled=!route;
    rewards?.show(rewardUpdate,progress);
  }
  on(replay,()=>{if(current&&route)onNavigate(route);});
  on(next,()=>{if(current&&nextRoute)onNavigate(nextRoute);});
  on(title,()=>onNavigate($("campaign-view")?"campaign":"title"));
  return {show,getResult:()=>current,clear(){current=null;route=null;nextRoute=null;rewards?.clear();},destroy(){rewards?.clear();view?.removeEventListener?.("resize",resize);for(const [el,fn] of listeners)el.removeEventListener("click",fn);}};
}
