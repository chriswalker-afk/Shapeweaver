import {deliveryFilled} from "../mechanisms/delivery.js";
import {mirrorRailFor,railEquation} from "../mechanisms/movable-mirrors.js";
import {dockedSocket} from "../mechanisms/hinge-sockets.js";
import {createObjectEngine} from "../core/object-engine.js";
import {getSpell,SPELLS} from "./identity.js";
import {screenToWorld} from "../rendering/camera.js";
import {parsePreviewRequest} from "../transformations/preview-math.js";
import {transformationFeedback} from "./transformation-feedback.js";
const format=p=>"("+p[0]+", "+p[1]+")";
const refsText=refs=>refs.map(r=>r.id+" "+format(r.point)).join(" · ");
export function mountObjectInspector(document,room,getPlayer,onChange,onToggle,actions={}){
  const $=id=>document.getElementById(id);
  const panel=$("object-panel"),toggle=$("object-toggle");
  if(!panel||!toggle)return null;
  let engine=createObjectEngine(room);
  const select=$("object-select"),spell=$("object-spell"),form=$("object-form"),fields=$("object-fields");
  const result=$("object-result"),refs=$("object-references"),permissions=$("object-permissions");
  const apply=$("object-apply"),note=$("object-preview-note");
  let active=false,selected=null,preview=null,type=null,listOpen=false,previewRaw=null,previewPose=null;
  const palette=$("spell-palette"),paletteName=$("spell-palette-name");
  const paletteButtons=SPELLS.map(s=>[s,$("palette-"+s.id)]);
  const listeners=[];
  const on=(el,event,fn)=>{if(!el)return;el.addEventListener(event,fn);listeners.push([el,event,fn]);};
  function option(value,label){const el=document.createElement("option");el.value=value;el.textContent=label;return el;}
  function populate(){select.replaceChildren(option("","Choose an object…"),...engine.objects().map(o=>option(o.id,o.label??o.id)));}
  populate();
  function canApply(){return Boolean(active&&type&&actions.canApply?.(type));}
  function syncPanels(){
    const object=engine.get(selected);
    panel.hidden=!active||(!listOpen&&!type);
    if(palette)palette.hidden=!active||!object;
    if(paletteName)paletteName.textContent=object?.label??object?.id??"Enchanted object";
    toggle.setAttribute("aria-expanded",String(active&&listOpen));
    toggle.setAttribute("aria-pressed",String(active&&listOpen)); // compatibility for older fixtures
    const text=toggle.querySelector?.("[data-hud-label]")??toggle;text.textContent="Find object";
    for(const [s,b] of paletteButtons){
      if(!b)continue;
      const allowed=Boolean(active&&object?.permissions.includes(s.id));
      b.disabled=!allowed;b.setAttribute("aria-pressed",String(type===s.id&&allowed));
      b.setAttribute("aria-label",s.label+(allowed?"":" — unavailable for this object"));
      b.title=allowed?s.description:s.label+" is not permitted for this object.";
    }
  }
  function pathScope(){return {translate:"translation-path",rotate:"rotation-path",enlarge:"enlargement-path",reflect:"reflection-destination"}[type];}
  function syncApply(){
    if(apply){apply.hidden=!canApply();apply.disabled=!canApply()||!preview?.ok||preview.scope!==pathScope();apply.textContent=type?"Apply "+getSpell(type).label.toLowerCase():"Apply";}
    if(note)note.textContent=canApply()?"Preview, then apply when clear.":"Preview only for this spell/room.";
  }
  function makeField(id,label,placeholder="",parent=fields){
    const wrap=document.createElement("label"),input=document.createElement("input");
    wrap.textContent=label+" ";input.name=id;input.type="text";input.inputMode=id==="line"||id==="factor"?"text":"decimal";input.autocomplete="off";input.placeholder=placeholder;input.setAttribute("aria-label",label);wrap.append(input);parent.append(wrap);
    return input;
  }
  function choice(id,label,items){
    const wrap=document.createElement("label"),input=document.createElement("select");wrap.textContent=label+" ";input.name=id;input.setAttribute("aria-label",label);
    input.replaceChildren(...items.map(([v,l])=>option(v,l)));wrap.append(input);fields.append(wrap);
  }
  function buildFields(){
    fields.replaceChildren();
    if(type==="translate"){
      const vector=document.createElement("div");vector.className="vector-entry";
      vector.setAttribute("role","group");vector.setAttribute("aria-label","Column vector: horizontal then vertical");
      makeField("dx","Horizontal (x)","e.g. 4",vector);makeField("dy","Vertical (y)","e.g. −2",vector);
      fields.append(vector);
    }
    if(type==="rotate"){choice("angle","Angle",[["","Choose…"],["90","90°"],["180","180°"],["270","270°"]]);choice("direction","Direction",[["","Choose…"],["clockwise","Clockwise"],["anticlockwise","Anticlockwise"]]);}
    if(type==="enlarge")makeField("factor","Scale factor","e.g. 2 or 1/2");
    if(type==="rotate"||type==="enlarge"){makeField("cx","Centre x","x");makeField("cy","Centre y","y");}
    if(type==="reflect")makeField("line","Mirror line equation","e.g. x = 5");
    form.hidden=!type;syncApply();syncPanels();
  }
  function updateObject(){
    result.dataset.state="";const object=engine.get(selected);select.value=object?.id??"";
    spell.replaceChildren(option("","Choose a transformation…"),...(object?.permissions??[]).map(t=>option(t,getSpell(t).label)));
    spell.disabled=!object;spell.value=type??"";
    const rail=mirrorRailFor(room,object);
    const delivery=object?(room.deliveries??[]).find(t=>t.objectId===object.id):null;
    const sockets=object?(room.shapeSockets??[]).filter(s=>s.objectId===object.id):[];
    refs.textContent=object?refsText(engine.references(object.id))+(sockets.length?" · "+sockets.map(socket=>(socket.locking?(socket.label??"Lock")+" (captures key)":"Lock outline")+": "+socket.vertices.map((p,i)=>"S"+(i+1)+" "+format(p)).join(" · ")).join(" | "):"")+(delivery?" · Receiver: "+delivery.vertices.map((p,i)=>"T"+(i+1)+" "+format(p)).join(" · "):""):"Select a highlighted object in the room or from the list.";
    permissions.textContent=object?"Allowed: "+object.permissions.map(t=>getSpell(t).label).join(", ")+(object.hinge?" · "+(object.dockable?"Mobile hinge H "+format(object.hinge)+(dockedSocket(room,object)?" (docked)":" (undocked; translate to socket)"):object.pivotOnly?"Marked pivot H "+format(object.hinge):object.kind==="pivot-carrier"?"Movable socket H "+format(object.hinge):"Fixed hinge H "+format(object.hinge)):"")+(object.fixedCentre?" · Fixed external centre "+format(object.fixedCentre):"")+(object.bridgeDeck?" · Horizontal: solid bridge; upright: climbable ladder":"")+(object.kind==="mirror-rail"?" · Horizontal slider; current mirror "+railEquation(object)+"; translate with vertical component zero":"")+(rail?" · Linked mirror: "+railEquation(rail)+"; reflection requires this exact line":"")+(delivery?" · Crystal delivery "+(deliveryFilled(room,delivery)?"complete":"required")+"; exact receiver fit required before exit":"")+(object.kind==="compound-weight"?" · Rigid linked feet: all vertices move together":"")+(object.pressesPlates&&(room.plates??[]).some(p=>p.closedGateId!==undefined)?" · Selector weight: holding the plate opens its HELD gate and closes its FREE gate":"")+(object.kind==="pivot-carrier"?" · Carries "+room.objects.filter(o=>o.attachedTo===object.id).map(o=>o.label??o.id).join(", "):"")+(object.attachedTo?" · Attached to "+(room.objects.find(o=>o.id===object.attachedTo)?.label??object.attachedTo)+"; rotate about the current shared pivot":"")+(object.scaleRange?" · Scale factor per cast: "+object.scaleRange.join("–"):"")+(object.bearing==="both-ends"?" · Both ends require support":""):"";
    buildFields();result.textContent=object?"Choose a transformation and enter its parameters.":"No object selected.";
  }
  function selectObject(id,{direct=false}={}){
    const o=engine.get(id);
    if(direct)listOpen=false;
    selected=o?.id??null;type=null;preview=null;previewRaw=null;previewPose=null;updateObject();onChange();return Boolean(o);
  }
  function selectType(next){
    const o=engine.get(selected);
    type=o?.permissions.includes(next)?next:null;preview=null;previewRaw=null;previewPose=null;result.dataset.state="";spell.value=type??"";buildFields();result.textContent=type==="reflect"?(mirrorRailFor(room,o)?"Read the current linked mirror line and enter its equation. Then Preview.":"Enter the mirror line: x = a, y = b, y = x or y = −x. Then Preview."):type?"Enter mathematical parameters, then Preview.":"Choose a permitted transformation.";onChange();
    return Boolean(type);
  }
  const pose=()=>{const p=getPlayer();return p?[p.x,p.y,p.climbing,p.completed,p.blockedRespawn].join("|"):"";};
  function calculate(raw){return canApply()?actions.preview(type,selected,raw):engine.preview(getPlayer(),selected,type,raw);}
  function renderPreview(){
    result.textContent=transformationFeedback(preview,type)+(preview.ok&&preview.mechanismEffects?.length?" · "+preview.mechanismEffects.join(" "):"")+(preview.geometry?" · Image: "+refsText(preview.geometry.points):"")+(preview.attachedImages?.length?" · Attached image: "+preview.attachedImages.map(a=>refsText(a.geometry.points)).join(" | "):"");
    result.dataset.state=preview.ok?"clear":"invalid";syncApply();
  }
  function showPreview(raw){
    if(!active||!selected||!type)return null;
    previewRaw={...raw};previewPose=pose();preview=calculate(previewRaw);renderPreview();onChange();return preview;
  }
  // Refresh only when the apprentice's collision-relevant pose changed.
  // Commit still performs its own full validation against the latest pose.
  function refreshPreview(){
    if(!active||!previewRaw||!preview||pose()===previewPose)return false;
    previewPose=pose();const next=calculate(previewRaw);
    if(JSON.stringify(next)===JSON.stringify(preview))return false;
    preview=next;renderPreview();return true;
  }
  function clearPreview(){preview=null;previewRaw=null;previewPose=null;result.dataset.state="";result.textContent="Preview cleared. No move used.";syncApply();onChange();}
  function setActive(value,{list=true}={}){
    active=Boolean(value);listOpen=active&&list;
    if(!active){selected=null;type=null;preview=null;previewRaw=null;previewPose=null;result.dataset.state="";updateObject();}
    syncApply();syncPanels();
  }
  function hit(camera,p){
    if(!camera||!p)return null;
    return engine.hit(screenToWorld(camera,p),Math.min(.35,8/camera.scale));
  }
  function pick(camera,p){
    if(!active||!p)return false;
    return selectObject(hit(camera,p)?.id??"");
  }
  on(toggle,"click",()=>{if(active&&listOpen)onToggle(false);else onToggle(true,{list:true});});
  on($("object-close"),"click",()=>onToggle(false));on($("spell-palette-close"),"click",()=>onToggle(false));
  for(const [s,b] of paletteButtons)on(b,"click",event=>{
    if(!b.disabled&&selectType(s.id)){
      if(event.detail===0)fields.querySelectorAll("input, select")[0]?.focus?.({preventScroll:true});
      else actions.focusWorld?.();
    }
  });
  on(select,"change",()=>selectObject(select.value));on(spell,"change",()=>selectType(spell.value));
  function readRaw(){const raw={};for(const input of fields.querySelectorAll("input, select"))raw[input.name]=input.value.replace(/\u2212/g,"-");return raw;}
  on(form,"submit",event=>{event.preventDefault();showPreview(readRaw());});
  on(apply,"click",()=>{
    if(!canApply()||!preview?.ok||preview.scope!==pathScope())return;
    const raw=readRaw();
    // An autofill/programmatic edit must not silently apply different parameters than the ghost.
    if(JSON.stringify(parsePreviewRequest(type,raw))!==JSON.stringify(preview.request)){showPreview(raw);return;}
    const r=actions.apply(type,selected,raw);
    if(!r.ok){preview=r;previewPose=pose();renderPreview();onChange();}
  });
  function replaceRoom(next){engine=createObjectEngine(next);room=next;selected=null;type=null;preview=null;previewRaw=null;previewPose=null;populate();updateObject();}
  on(fields,"input",()=>{if(preview)clearPreview();});on(fields,"change",()=>{if(preview)clearPreview();});
  on($("object-clear"),"click",clearPreview);
  updateObject();setActive(false);
  return {setActive,replaceRoom,pick,hit,selectObject,selectType,showPreview,refreshPreview,clearPreview,getState:()=>({active,selected,type,preview,listOpen,objects:engine.objects()}),destroy(){for(const [el,event,fn] of listeners)el.removeEventListener(event,fn);}};
}
