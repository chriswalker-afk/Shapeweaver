import {deliveryFilled} from "../mechanisms/delivery.js";
import {mirrorRailFor,railEquation,railMirrorValue} from "../mechanisms/movable-mirrors.js";
import {dockedSocket} from "../mechanisms/hinge-sockets.js";
import {createObjectEngine} from "../core/object-engine.js";
import {getSpell,SPELLS} from "./identity.js";
import {screenToWorld} from "../rendering/camera.js";
import {parsePreviewRequest,parseMirrorLine} from "../transformations/preview-math.js";
import {SNAP_STEPS} from "../geometry/coordinates.js";
import {translationReference,requiredRotationCentre,graphicalSpellTarget,scalePresetAllowed} from "../geometry/spell-picking.js";
import {describeSpellRequest,transformationFeedback} from "./transformation-feedback.js";
const format=p=>"("+p[0]+", "+p[1]+")";
const refsText=refs=>refs.map(r=>r.id+" "+format(r.point)).join(" · ");
export function mountObjectInspector(document,room,getPlayer,onChange,onToggle,actions={}){
  const $=id=>document.getElementById(id);
  const panel=$("object-panel"),toggle=$("object-toggle");
  if(!panel||!toggle)return null;
  let engine=createObjectEngine(room);
  const select=$("object-select"),spell=$("object-spell"),form=$("object-form"),fields=$("object-fields");
  const result=$("object-result"),refs=$("object-references"),permissions=$("object-permissions");
  const apply=$("object-apply"),note=$("object-preview-note"),previewState=$("spell-preview-state"),summary=$("spell-summary"),previewButton=$("object-preview");
  let active=false,selected=null,preview=null,type=null,listOpen=false,previewRaw=null,previewPose=null;
  const palette=$("spell-palette"),paletteName=$("spell-palette-name");
  const paletteButtons=SPELLS.map(s=>[s,$("palette-"+s.id)]);
  const graphical=$("spell-graphical-tools"),pickButton=$("spell-pick"),pickLabel=$("spell-pick-label"),pickHelp=$("spell-pick-help"),snapInput=$("spell-snap"),indicator=$("spell-pick-indicator"),rotationButtons=$("spell-rotation-buttons"),detailsTitle=$("spell-details-title");
  const angleButtons=["90","180","270"].map(v=>[v,$("spell-angle-"+v)]);
  const directionButtons=["clockwise","anticlockwise"].map(v=>[v,$("spell-direction-"+v)]);
  const mirrorButtons=[["x","x"],["y","y"],["y=x","positive"],["y=-x","negative"]].map(([value,id])=>[value,$("spell-mirror-"+id)]);
  const scaleButtons=[["1/2","half"],["3/2","three-halves"],["2","two"],["3","three"]].map(([value,id])=>[value,$("spell-factor-"+id)]);
  const mirrorGroup=$("spell-mirror-buttons"),scaleGroup=$("spell-scale-buttons"),scaleRange=$("spell-scale-range"),linkedButton=$("spell-linked-mirror");
  let parameterPicking=false,parameterSnap=1,parameterTarget=null,pickMessage="",mirrorAxis="x";
  const graphicalType=()=>active&&["translate","rotate","reflect","enlarge"].includes(type);
  const currentRail=()=>mirrorRailFor(room,engine.get(selected));
  const lineKind=()=>parseMirrorLine(field("line")?.value)?.kind;
  const pickOptions=()=>({mirrorAxis,linkedMirror:currentRail()?railMirrorValue(currentRail()):null});
  const field=name=>Array.from(fields.querySelectorAll("input, select")).find(e=>e.name===name);
  function writeRaw(values){for(const [key,value] of Object.entries(values)){const input=field(key);if(input)input.value=String(value);}}
  function syncGraphical(){
    const available=Boolean(graphicalType()),object=engine.get(selected),ref=type==="translate"?translationReference(object):null,centre=type==="rotate"?requiredRotationCentre(object):null;
    const rail=type==="reflect"?currentRail():null;
    const line=type==="reflect"?lineKind():null;
    const chosenMirror=parameterPicking?mirrorAxis:line;
    const axis=parameterPicking?mirrorAxis:line==="y"?"y":"x";
    const title=type==="translate"?"Choose "+(ref?.id??"A")+"′ destination":type==="reflect"?"Position "+(axis==="x"?"vertical":"horizontal")+" mirror":"Choose centre";
    if(mirrorGroup)mirrorGroup.hidden=!available||type!=="reflect";
    if(scaleGroup)scaleGroup.hidden=!available||type!=="enlarge";
    if(scaleRange)scaleRange.textContent=object?.scaleRange?"Allowed per cast: "+object.scaleRange.join("–")+". Enter any allowed fraction or decimal.":"Enter an exact positive fraction or decimal.";
    if(linkedButton){linkedButton.hidden=!rail;linkedButton.textContent=rail?"Use linked mirror: "+railEquation(rail):"";}
    for(const [value,button] of mirrorButtons)if(button){
      button.disabled=Boolean(rail&&value!=="x");
      button.title=button.disabled?"This object must use its linked vertical mirror.":value==="x"?"Choose a vertical line on the grid":value==="y"?"Choose a horizontal line on the grid":value;
      button.setAttribute("aria-pressed",String(type==="reflect"&&chosenMirror===value));
    }
    const factor=parsePreviewRequest("enlarge",{factor:field("factor")?.value,cx:0,cy:0})?.factor;
    for(const [value,button] of scaleButtons)if(button){
      const allowed=type==="enlarge"&&scalePresetAllowed(object,value);
      button.disabled=!allowed;button.title=allowed?"Set scale factor "+value:"Outside this object's allowed scale range";
      button.setAttribute("aria-pressed",String(allowed&&factor===parsePreviewRequest("enlarge",{factor:value,cx:0,cy:0})?.factor));
    }
    if(graphical)graphical.hidden=!available;
    if(rotationButtons)rotationButtons.hidden=!available||type!=="rotate"||listOpen;
    if(detailsTitle){detailsTitle.hidden=!available||listOpen;detailsTitle.textContent=available?(object?.label??object?.id??"Object")+" · "+getSpell(type).label:"";}
    panel.dataset.graphical=String(available);
    panel.dataset.list=String(listOpen);
    panel.dataset.spell=type??"";
    if(pickButton){pickButton.setAttribute("aria-pressed",String(parameterPicking));pickButton.disabled=!available;}
    if(pickLabel)pickLabel.textContent=parameterPicking?"Cancel point selection":title;
    if(snapInput)snapInput.value=String(parameterSnap);
    if(pickHelp)pickHelp.textContent=parameterPicking?(pickMessage||(type==="reflect"?"Click or tap to position the mirror. Escape cancels.":"Click or tap a point in the room. Escape cancels.")):(ref?ref.id+" = "+format(ref.point)+". Pick its image "+ref.id+"′ or enter the vector.":type==="reflect"?(rail?"Use the current linked mirror "+railEquation(rail)+", or enter its exact equation.":"Choose a vertical or horizontal mirror, a fixed diagonal, or type an equation."):centre?"Pick the marked centre or enter its exact coordinates.":type==="enlarge"?"Choose a centre and scale factor; lengths change in the same ratio.":"Pick a centre or enter its exact coordinates.");
    if(indicator){indicator.hidden=!parameterPicking;indicator.textContent=parameterPicking?(pickMessage||title+" · click or tap the grid"):"";}
    for(const [value,button] of angleButtons)button?.setAttribute("aria-pressed",String(type==="rotate"&&field("angle")?.value===value));
    for(const [value,button] of directionButtons)button?.setAttribute("aria-pressed",String(type==="rotate"&&field("direction")?.value===value));
  }
  function resetParameterPick(){parameterPicking=false;parameterTarget=null;pickMessage="";}
  function setParameterPicking(value,axis=null){
    if(value&&!graphicalType())return false;
    if(value&&type==="reflect")mirrorAxis=currentRail()?"x":axis==="x"||axis==="y"?axis:lineKind()==="y"?"y":"x";
    resetParameterPick();parameterPicking=Boolean(value);
    syncPanels();
    // A cancelled pick can restore an older preview. Refresh it against the
    // current apprentice immediately rather than wait for the next physics tick.
    if(!parameterPicking)refreshPreview();
    syncApply();onChange();
    if(parameterPicking)actions.focusWorld?.(true);
    return parameterPicking;
  }
  function trackParameter(camera,p){
    if(!parameterPicking)return false;
    const next=p?graphicalSpellTarget(camera,room.bounds,engine.get(selected),type,p,parameterSnap,pickOptions()):null;
    if(JSON.stringify(next)===JSON.stringify(parameterTarget))return false;
    parameterTarget=next;return true;
  }
  function pickParameter(camera,p){
    if(!parameterPicking)return false;
    const target=graphicalSpellTarget(camera,room.bounds,engine.get(selected),type,p,parameterSnap,pickOptions());
    if(!target){pickMessage="Choose a point inside the room.";parameterTarget=null;syncGraphical();onChange();return true;}
    resetParameterPick();writeRaw(target.raw);syncPanels();
    preview=null;previewRaw=null;previewPose=null;result.dataset.state="";
    const raw=readRaw();
    if(parsePreviewRequest(type,raw))showPreview(raw);
    else{result.textContent="Centre selected: "+format([target.point.x,target.point.y])+(type==="enlarge"?". Choose a scale factor.":". Choose angle and direction.");syncApply();onChange();}
    return true;
  }
  const listeners=[];
  const on=(el,event,fn)=>{if(!el)return;el.addEventListener(event,fn);listeners.push([el,event,fn]);};
  function option(value,label){const el=document.createElement("option");el.value=value;el.textContent=label;return el;}
  function populate(){select.replaceChildren(option("","Choose an object…"),...engine.objects().map(o=>option(o.id,o.label??o.id)));}
  populate();
  function canApply(){return Boolean(active&&type&&actions.canApply?.(type));}
  function syncPanels(){
    const object=engine.get(selected);
    panel.hidden=!active||(!listOpen&&!type);
    if(palette)palette.hidden=!active||!object||parameterPicking;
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
    syncGraphical();
  }
  function pathScope(){return {translate:"translation-path",rotate:"rotation-path",enlarge:"enlargement-path",reflect:"reflection-destination"}[type];}
  function syncApply(){
    if(apply){apply.hidden=!canApply();apply.disabled=parameterPicking||!canApply()||!preview?.ok||preview.scope!==pathScope();apply.textContent=type?"Apply "+getSpell(type).label.toLowerCase():"Apply";}
    if(note)note.textContent=canApply()?"Preview is free. Apply uses one move.":"Practice preview only.";
    const state=parameterPicking?"picking":preview?.ok?"clear":preview?"invalid":"draft";
    if(previewState){previewState.dataset.state=state;previewState.textContent=parameterPicking?"Choose on the grid":preview?.ok?"Preview ready":preview?"Revise parameters":"Choose parameters";}
    if(summary){const description=parameterPicking?"":describeSpellRequest(preview?.request,previewRaw);summary.hidden=!description;summary.textContent=description;}
    if(previewButton)previewButton.disabled=parameterPicking;
    panel.dataset.preview=state;
  }
  function makeField(id,label,placeholder="",parent=fields){
    const wrap=document.createElement("label"),input=document.createElement("input");
    wrap.textContent=label+" ";input.name=id;input.type="text";input.inputMode=id==="line"||id==="factor"?"text":"decimal";input.autocomplete="off";input.placeholder=placeholder;input.setAttribute("aria-label",label);wrap.append(input);parent.append(wrap);
    return input;
  }
  function choice(id,label,items){
    const wrap=document.createElement("label"),input=document.createElement("select");wrap.textContent=label+" ";if(type==="rotate"&&(id==="angle"||id==="direction"))wrap.className="rotation-exact-choice";input.name=id;input.setAttribute("aria-label",label);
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
    resetParameterPick();if(direct)listOpen=false;
    selected=o?.id??null;type=null;preview=null;previewRaw=null;previewPose=null;updateObject();onChange();return Boolean(o);
  }
  function selectType(next){
    const o=engine.get(selected);
    resetParameterPick();type=o?.permissions.includes(next)?next:null;preview=null;previewRaw=null;previewPose=null;result.dataset.state="";spell.value=type??"";buildFields();result.textContent=type==="reflect"?(mirrorRailFor(room,o)?"Use the linked mirror or enter its equation.":"Choose a mirror line or enter its equation."):type==="translate"?"Pick the image of the marked vertex or type a column vector.":type==="rotate"?"Choose angle, direction and centre.":type==="enlarge"?"Choose a scale factor and centre.":"Choose a permitted transformation.";onChange();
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
    resetParameterPick();syncPanels();
    previewRaw={...raw};previewPose=pose();preview=calculate(previewRaw);renderPreview();onChange();return preview;
  }
  // Refresh only when the apprentice's collision-relevant pose changed.
  // Commit still performs its own full validation against the latest pose.
  function refreshPreview(){
    if(!active||parameterPicking||!previewRaw||!preview||pose()===previewPose)return false;
    previewPose=pose();const next=calculate(previewRaw);
    if(JSON.stringify(next)===JSON.stringify(preview))return false;
    preview=next;renderPreview();return true;
  }
  function clearPreview(){resetParameterPick();preview=null;previewRaw=null;previewPose=null;result.dataset.state="";result.textContent="Preview cleared. No move used.";syncPanels();syncApply();onChange();}
  function setActive(value,{list=true}={}){
    resetParameterPick();active=Boolean(value);listOpen=active&&list;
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
      if(event.detail===0){
        const first=type==="rotate"&&!listOpen?angleButtons[0][1]:fields.querySelectorAll("input, select")[0];
        first?.focus?.({preventScroll:true});
      }
      else {
        // On short screens spell details can fall below the viewport. Reveal
        // their title without focusing a text box or opening a mobile keyboard.
        actions.revealDetails?.();
        actions.focusWorld?.();
      }
    }
  });
  on(select,"change",()=>selectObject(select.value));on(spell,"change",()=>selectType(spell.value));
  on(pickButton,"click",()=>setParameterPicking(!parameterPicking));
  on(snapInput,"change",()=>{const value=Number(snapInput.value);if(SNAP_STEPS.includes(value))parameterSnap=value;parameterTarget=null;pickMessage="";syncGraphical();onChange();});
  function graphicalChoice(spellType,key,value){
    if(!active||type!==spellType)return;
    writeRaw({[key]:value});
    const raw=readRaw();
    if(!parameterPicking&&parsePreviewRequest(type,raw)){showPreview(raw);return;}
    preview=null;previewRaw=null;previewPose=null;result.dataset.state="";result.textContent=type==="enlarge"?"Choose a centre and scale factor.":"Choose all rotation parameters.";syncGraphical();syncApply();onChange();
  }
  for(const [value,button] of angleButtons)on(button,"click",event=>{graphicalChoice("rotate","angle",value);if(event.detail!==0)actions.focusWorld?.();});
  for(const [value,button] of directionButtons)on(button,"click",event=>{graphicalChoice("rotate","direction",value);if(event.detail!==0)actions.focusWorld?.();});
  function chooseMirror(value){
    if(!active||type!=="reflect"||(currentRail()&&value!=="x"))return;
    if(value==="x"||value==="y"){setParameterPicking(true,value);return;}
    writeRaw({line:value});showPreview(readRaw());
  }
  for(const [value,button] of mirrorButtons)on(button,"click",()=>chooseMirror(value));
  on(linkedButton,"click",()=>{const rail=currentRail();if(active&&type==="reflect"&&rail){writeRaw({line:railEquation(rail)});showPreview(readRaw());}});
  for(const [value,button] of scaleButtons)on(button,"click",()=>{if(scalePresetAllowed(engine.get(selected),value))graphicalChoice("enlarge","factor",value);});
  function readRaw(){const raw={};for(const input of fields.querySelectorAll("input, select"))raw[input.name]=input.value.replace(/\u2212/g,"-");return raw;}
  on(form,"submit",event=>{event.preventDefault();if(!parameterPicking)showPreview(readRaw());});
  on(apply,"click",()=>{
    if(parameterPicking||!canApply()||!preview?.ok||preview.scope!==pathScope())return;
    const raw=readRaw();
    // An autofill/programmatic edit must not silently apply different parameters than the ghost.
    if(JSON.stringify(parsePreviewRequest(type,raw))!==JSON.stringify(preview.request)){showPreview(raw);return;}
    const r=actions.apply(type,selected,raw);
    if(!r.ok){preview=r;previewPose=pose();renderPreview();onChange();}
  });
  function replaceRoom(next){resetParameterPick();engine=createObjectEngine(next);room=next;selected=null;type=null;preview=null;previewRaw=null;previewPose=null;populate();updateObject();}
  function fieldEdited(){if(preview||parameterPicking)clearPreview();else syncGraphical();}
  on(fields,"input",fieldEdited);on(fields,"change",fieldEdited);
  on($("object-clear"),"click",clearPreview);
  updateObject();setActive(false);
  return {setActive,replaceRoom,pick,hit,selectObject,selectType,showPreview,refreshPreview,clearPreview,setParameterPicking,trackParameter,pickParameter,getState:()=>({active,selected,type,preview,listOpen,parameterPicking,parameterSnap,parameterTarget,objects:engine.objects()}),destroy(){for(const [el,event,fn] of listeners)el.removeEventListener(event,fn);}};
}
