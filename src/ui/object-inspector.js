import {spellEntryMode} from "./compact-composition.js";
import {mountReviewHistoryTap} from "./review-history-tap.js";
import {createPreviewHistory,sameRaw,reviewGroups,canConfirmReview,mirrorOrientation,orientationEquation,mergeHandlePatch} from "./review-draft.js";
import {previewHandle,handlePatch,nudgeHandle} from "../geometry/preview-handles.js";
import {deliveryFilled} from "../mechanisms/delivery.js";
import {mirrorRailFor,railEquation,railMirrorValue} from "../mechanisms/movable-mirrors.js";
import {dockedSocket} from "../mechanisms/hinge-sockets.js";
import {createObjectEngine} from "../core/object-engine.js";
import {getSpell,SPELLS} from "./identity.js";
import {screenToWorld} from "../rendering/camera.js";
import {parsePreviewRequest,parseMirrorLine} from "../transformations/preview-math.js";
import {SNAP_STEPS} from "../geometry/coordinates.js";
import {translationReference,requiredRotationCentre,graphicalSpellTarget,scalePresetAllowed} from "../geometry/spell-picking.js";
import {constructiveFeedback,describeSpellRequest,transformationFeedback} from "./transformation-feedback.js";
import {STEP_LABELS,POINT_STEPS,spellSteps,firstSpellStep,nextSpellStep,previousSpellStep,stepFields,validSpellStep,stepError} from "./spell-steps.js";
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
  let active=false,selected=null,preview=null,type=null,listOpen=false,previewRaw=null,previewPose=null,previewEdit=null,typedEdit=null,reviewHistory=null,settlingTypedEdit=false;
  const editParams=$("review-parameters"),editorHeading=$("review-editor-heading"),editorTitle=$("review-editor-title"),orientationWrap=$("review-orientation-wrap"),orientation=$("review-orientation"),doneEdit=$("review-done"),cancelEdit=$("review-cancel"),historyTools=$("review-edit-history"),undoEdit=$("review-undo-edit"),resetEdit=$("review-reset-edit");
  const chips=Object.fromEntries(["vector","angle","direction","centre","factor","line"].map(key=>[key,$("review-edit-"+key)]));
  const reviewSnap=$("review-handle-snap"),reviewTools=$("review-handle-tools"),reviewFocus=$("review-focus-handle");
  const palette=$("spell-palette"),paletteName=$("spell-palette-name");
  const paletteButtons=SPELLS.map(s=>[s,$("palette-"+s.id)]);
  const graphical=$("spell-graphical-tools"),pickButton=$("spell-pick"),pickLabel=$("spell-pick-label"),pickHelp=$("spell-pick-help"),snapInput=$("spell-snap"),indicator=$("spell-pick-indicator"),rotationButtons=$("spell-rotation-buttons"),detailsTitle=$("spell-details-title");
  const angleButtons=["90","180","270"].map(v=>[v,$("spell-angle-"+v)]);
  const directionButtons=["clockwise","anticlockwise"].map(v=>[v,$("spell-direction-"+v)]);
  const mirrorButtons=[["x","x"],["y","y"],["y=x","positive"],["y=-x","negative"]].map(([value,id])=>[value,$("spell-mirror-"+id)]);
  const scaleButtons=[["1/2","half"],["3/2","three-halves"],["2","two"],["3","three"]].map(([value,id])=>[value,$("spell-factor-"+id)]);
  const mirrorGroup=$("spell-mirror-buttons"),scaleGroup=$("spell-scale-buttons"),scaleRange=$("spell-scale-range"),linkedButton=$("spell-linked-mirror");
  const cardContent=$("spell-card-content"),paletteOptions=$("spell-palette-options"),paletteNote=$("spell-palette-note"),backButton=$("spell-back"),minimizeButton=$("spell-minimize"),currentIcon=$("spell-current-icon");
  const listPanel=$("spell-object-list"),stepHeading=$("spell-step-heading"),stepTitle=$("spell-step-title"),stepCount=$("spell-step-count"),stepValues=$("spell-step-values"),pickControls=$("spell-pick-controls"),angleGroup=$("spell-angle-group"),directionGroup=$("spell-direction-group"),actionBar=$("spell-action-bar"),actionFooter=$("spell-action-footer"),extra=$("spell-extra"),reviseButton=$("object-clear");
  const reviewDock=$("spell-review-dock"),entryDock=$("spell-entry-dock"),paletteHome=palette?.parentElement,resultHome=result.parentElement;
  const pickView=$("spell-pick-view"),dragGrip=$("spell-drag"),reposition=$("spell-reposition");
  let viewportComposition=actions.composition?.()??"roomy",entryMode="floating";
  const reviewFeedback=$("spell-review-feedback"),reviewViews=$("spell-review-views"),extraLabel=$("spell-extra-label");
  const issuePanel=$("review-issue-panel"),issueExplanation=$("review-issue-explanation"),issueQuestion=$("review-issue-question"),issueLegend=$("review-issue-legend"),editIssue=$("review-edit-issue"),inspectIssue=$("review-inspect-issue");
  let issueShown=false;
  const vector=$("spell-review-vector"),vectorX=$("spell-vector-x"),vectorY=$("spell-vector-y");
  let step="choose",lineStep=false,minimized=false,draftError="",fieldWrappers=new Map();
  // Reparent the single existing card. Keep form fields, handlers, IDs and
  // the authoritative preview together; no mirrored state or cast buttons.
  function syncReviewLayout(review){
    entryMode=spellEntryMode(viewportComposition,{active,type,step,parameterPicking});
    const shelf=entryMode==="shelf"||entryMode==="picking";
    if(palette){
      palette.dataset.review=String(review);palette.dataset.entry=entryMode;
      palette.dataset.docked=String(shelf);
    }
    if(reviewDock&&paletteHome&&palette){
      const parent=review?reviewDock:shelf&&entryDock?entryDock:paletteHome;
      if(palette.parentElement!==parent){
        const focused=document.activeElement,restore=palette.contains?.(focused);
        parent.append(palette);
        if(restore)focused?.focus?.({preventScroll:true});
      }
      reviewDock.hidden=!review;
      if(entryDock)entryDock.hidden=!shelf;
    }
    if(dragGrip)dragGrip.hidden=review||shelf;
    if(reposition)reposition.hidden=review||shelf;
    if(pickView)pickView.hidden=!parameterPicking;
    if(resultHome&&extra){
      const parent=review?extra:resultHome;
      if(result.parentElement!==parent)parent.append(result);
      result.setAttribute("aria-live",review?"off":"polite");
    }
    if(reviewFeedback)reviewFeedback.hidden=!review;
    if(reviewViews)reviewViews.hidden=!review||Boolean(typedEdit);
    if(extraLabel)extraLabel.textContent=review?(preview&&!preview.ok?"Why? · Inspect / edit":"Details"):"Object details & view tools";
  }
  let parameterPicking=false,parameterSnap=1,parameterTarget=null,pickMessage="",mirrorAxis="x";
  const graphicalType=()=>active&&["translate","rotate","reflect","enlarge"].includes(type);
  const currentRail=()=>mirrorRailFor(room,engine.get(selected));
  const lineKind=()=>parseMirrorLine(field("line")?.value)?.kind;
  const pickOptions=()=>({mirrorAxis,linkedMirror:currentRail()?railMirrorValue(currentRail()):null});
  const field=name=>Array.from(fields.querySelectorAll("input, select")).find(e=>e.name===name);
  function writeRaw(values){for(const [key,value] of Object.entries(values)){const input=field(key);if(input&&input.value!==String(value))input.value=String(value);}}
  function syncGraphical(){
    const available=Boolean(graphicalType()),object=engine.get(selected),ref=type==="translate"?translationReference(object):null,centre=type==="rotate"?requiredRotationCentre(object):null;
    const rail=type==="reflect"?currentRail():null;
    const line=type==="reflect"?lineKind():null;
    const chosenMirror=parameterPicking?mirrorAxis:line;
    const axis=step==="line"?mirrorAxis:line==="y"?"y":"x";
    // Match the typed equation example to the chosen mirror orientation.
    const lineInput=type==="reflect"?field("line"):null;
    if(lineInput&&step==="line")lineInput.placeholder=axis==="x"?"e.g. x = 5":"e.g. y = 5";
    const title=type==="translate"?"Choose "+(ref?.id??"A")+"′ destination":type==="reflect"?"Position "+(axis==="x"?"vertical":"horizontal")+" mirror":"Choose centre";
    if(mirrorGroup)mirrorGroup.hidden=!available||step!=="mirror";
    if(scaleGroup)scaleGroup.hidden=!available||step!=="factor";
    if(scaleRange)scaleRange.textContent=object?.scaleRange?"Allowed per cast: "+object.scaleRange.join("–")+". Enter any allowed fraction or decimal.":"Enter an exact positive fraction or decimal.";
    if(linkedButton){linkedButton.hidden=!rail||step!=="mirror";linkedButton.textContent=rail?"Use linked mirror: "+railEquation(rail):"";}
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
    if(graphical)graphical.hidden=!available||step==="review";
    if(pickControls)pickControls.hidden=!available||!POINT_STEPS.has(step);
    if(rotationButtons)rotationButtons.hidden=!available||!["angle","direction"].includes(step);
    if(angleGroup)angleGroup.hidden=step!=="angle";
    if(directionGroup)directionGroup.hidden=step!=="direction";
    if(detailsTitle){detailsTitle.hidden=!available||listOpen;detailsTitle.textContent=available?(object?.label??object?.id??"Object")+" · "+getSpell(type).label:"";}
    panel.dataset.graphical=String(available);
    panel.dataset.list=String(listOpen);
    panel.dataset.spell=type??"";
    if(pickButton){pickButton.setAttribute("aria-pressed",String(parameterPicking));pickButton.disabled=!available||!POINT_STEPS.has(step);}
    if(pickLabel)pickLabel.textContent=parameterPicking?"Cancel pick":title;
    if(pickButton)pickButton.setAttribute("aria-label",parameterPicking?"Cancel pick and return to parameters":title);
    if(snapInput)snapInput.value=String(parameterSnap);
    if(pickHelp)pickHelp.textContent=parameterPicking?(pickMessage||"Click or tap the grid."):(ref?ref.id+" = "+format(ref.point)+". Pick its image or type the vector.":type==="reflect"?"Position the mirror or type its equation.":centre?"Pick the marked centre or type coordinates.":"Pick or type the centre.");
    if(indicator){
      indicator.hidden=!parameterPicking;
      const instruction=type==="translate"?"Tap the destination of "+(ref?.id??"A")+"′.":type==="reflect"?"Tap a point on "+(mirrorAxis==="x"?"the vertical mirror (x = a).":"the horizontal mirror (y = b)."):"Tap the centre on the grid.";
      indicator.textContent=parameterPicking?(pickMessage||instruction):"";
    }
    for(const [value,button] of angleButtons)button?.setAttribute("aria-pressed",String(type==="rotate"&&field("angle")?.value===value));
    for(const [value,button] of directionButtons)button?.setAttribute("aria-pressed",String(type==="rotate"&&field("direction")?.value===value));
    syncStep();
  }
  function syncStep(){
    const editing=Boolean(active&&type),review=editing&&step==="review",raw=readRaw(),steps=spellSteps(type,lineStep);
    if(review)minimized=false;
    syncReviewLayout(review);
    const floating=entryMode==="floating",collapsed=floating&&minimized;
    if(palette){palette.dataset.step=step;palette.dataset.spell=type??"";palette.dataset.minimized=String(collapsed);palette.dataset.picking=String(parameterPicking);}
    if(cardContent)cardContent.hidden=collapsed;
    if(minimizeButton){minimizeButton.hidden=!floating;minimizeButton.textContent=collapsed?"+":"−";minimizeButton.setAttribute("aria-expanded",String(!collapsed));minimizeButton.setAttribute("aria-label",collapsed?"Expand spell card":"Minimise spell card");}
    if(backButton)backButton.hidden=!editing||parameterPicking;
    if(currentIcon){currentIcon.hidden=!editing;if(editing)currentIcon.setAttribute("src","./assets/ui/"+type+".svg");}
    if(listPanel)listPanel.hidden=editing||!listOpen;
    if(stepHeading)stepHeading.hidden=!editing||review||parameterPicking;
    if(stepTitle)stepTitle.textContent=STEP_LABELS[step]??"";
    if(stepCount)stepCount.textContent=review?"Review":editing?"Step "+(steps.indexOf(step)+1)+" of "+(type==="reflect"&&step==="mirror"?2:steps.length):"";
    const previous=step==="angle"||step==="direction"||step==="factor"?"Centre "+format([raw.cx,raw.cy])+(step==="direction"?" · "+raw.angle+"°"+(raw.angle==="180"?" (either direction)":""):""):step==="line"?(mirrorAxis==="x"?"Vertical mirror":"Horizontal mirror"):"";
    if(stepValues){stepValues.hidden=!previous||parameterPicking;stepValues.textContent=previous;}
    const names=parameterPicking?[]:review&&typedEdit?typedEdit.fields:stepFields(step);
    for(const [name,wrapper] of fieldWrappers)wrapper.hidden=!names.includes(name);
    fields.hidden=!editing||!names.length;
    if(actionBar)actionBar.hidden=!editing||!review;
    if(actionFooter)actionFooter.hidden=collapsed||!editing||parameterPicking||(!review&&!names.length);
    if(previewButton){previewButton.hidden=review||parameterPicking||!names.length;previewButton.textContent=nextSpellStep(type,step,lineStep)==="review"?"Preview":"Next";}
    if(reviseButton)reviseButton.hidden=!review||Boolean(typedEdit);
    if(extra){extra.hidden=!selected||Boolean(typedEdit)||(!review&&Boolean(type))||(!review&&!listOpen);if(!review)extra.open=false;}
    result.hidden=!editing||parameterPicking||(!review&&!draftError);
    if(draftError&&!review){result.textContent=draftError;result.dataset.state="invalid";}
  }
  function invalidatePreview(){issueShown=false;preview=null;previewRaw=null;previewPose=null;previewEdit=null;typedEdit=null;draftError="";result.dataset.state="";}
  function changeStep(next,{focus=false}={}){
    resetParameterPick();invalidatePreview();step=next;minimized=false;syncPanels();syncApply();if(cardContent)cardContent.scrollTop=0;onChange();
    if(focus)stepTitle?.focus?.({preventScroll:true});
  }
  function advanceStep({focus=false}={}){
    if(!active||!type||step==="review"||parameterPicking)return false;
    const raw=readRaw();
    if(!validSpellStep(type,step,raw)){draftError=stepError(step);syncPanels();syncApply();onChange();return false;}
    if(type==="reflect"&&step==="mirror")lineStep=false;
    const next=nextSpellStep(type,step,lineStep);
    if(next==="review"){showPreview(raw);if(focus)reviewFeedback?.focus?.({preventScroll:true});}
    else changeStep(next,{focus});
    return true;
  }
  function goBack(){
    if(typedEdit||previewEdit)return;
    if(parameterPicking){setParameterPicking(false);return;}
    const previous=previousSpellStep(type,step,lineStep);
    if(previous==="choose"){selectType(null);paletteButtons.find(([s,b])=>!b?.disabled)?.[1]?.focus?.({preventScroll:true});return;}
    changeStep(previous,{focus:true});
  }
  function toggleMinimized(){if(entryMode!=="floating")return;minimized=!minimized;syncPanels();syncApply();onChange();}

  function resetParameterPick(){parameterPicking=false;parameterTarget=null;pickMessage="";}
  function setParameterPicking(value,axis=null){
    if(value&&(!graphicalType()||!POINT_STEPS.has(step)))return false;
    if(value&&type==="reflect")mirrorAxis=currentRail()?"x":axis==="x"||axis==="y"?axis:mirrorAxis;
    // Do not clear raw fields, errors, or the manual card position when
    // entering or leaving the temporary picking presentation.
    const wasPicking=parameterPicking;
    resetParameterPick();parameterPicking=Boolean(value);
    syncPanels();
    // A cancelled pick can restore an older preview. Refresh it against the
    // current apprentice immediately rather than wait for the next physics tick.
    if(!parameterPicking)refreshPreview();
    syncApply();onChange();
    if(parameterPicking)actions.focusWorld?.();
    else if(wasPicking)pickButton?.focus?.({preventScroll:true});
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
    resetParameterPick();minimized=false;writeRaw(target.raw);invalidatePreview();advanceStep({focus:true});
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
    if(palette)palette.hidden=!active||(!object&&!listOpen);
    if(paletteOptions)paletteOptions.hidden=!active||!object||Boolean(type);
    if(paletteNote)paletteNote.hidden=!active||!object||Boolean(type);
    if(paletteName){paletteName.textContent=type?getSpell(type).label:object?.label??object?.id??"Find object";paletteName.title=object?.label??object?.id??"Find object";}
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
    if(apply){apply.hidden=!canApply()||step!=="review"||Boolean(typedEdit);apply.disabled=step!=="review"||parameterPicking||Boolean(previewEdit||typedEdit)||!canApply()||!preview?.ok||preview.scope!==pathScope();apply.textContent="Apply";apply.setAttribute("aria-label",type?"Apply "+getSpell(type).label.toLowerCase():"Apply");}
    const handle=getReviewHandle();
    if(note){note.hidden=Boolean(typedEdit);note.textContent=previewEdit?"Release to review · Escape cancels.":handle&&!handle.locked?(canApply()?"Edit or drag · Apply: 1 move.":"Edit or drag · Preview only."):(canApply()?"Preview is free. Apply uses one move.":"Practice preview only.");}
    if(reviewTools)reviewTools.hidden=!handle||handle.locked;
    if(reviewSnap)reviewSnap.value=String(parameterSnap);
    if(reviseButton)reviseButton.disabled=Boolean(previewEdit||typedEdit);
    if(backButton)backButton.disabled=Boolean(previewEdit||typedEdit);
    reviewFeedback?.setAttribute("aria-live",previewEdit?"off":"polite");
    const state=parameterPicking?"picking":preview?.ok?"clear":preview?"invalid":"draft";
    if(previewState){previewState.dataset.state=state;previewState.textContent=parameterPicking?"Choose on the grid":preview?.ok?"Preview ready":preview?"Revise parameters":"Choose parameters";}
    const request=preview?.request??(step==="review"?parsePreviewRequest(type,previewRaw):null);
    if(summary){const description=parameterPicking?"":describeSpellRequest(request,previewRaw);summary.hidden=!description;summary.textContent=description;}
    const isVector=Boolean(step==="review"&&type==="translate"&&previewRaw);
    if(vector)vector.hidden=!isVector;
    if(vectorX&&vectorY){const n=v=>String(Object.is(v,-0)?0:v).replace(/^-/,"−");vectorX.textContent=isVector?n(previewRaw.dx):"";vectorY.textContent=isVector?n(previewRaw.dy):"";}
    if(previewButton)previewButton.disabled=parameterPicking||step==="review";
    panel.dataset.preview=state;syncReviewEditor();syncIssueFeedback();
  }
  function makeField(id,label,placeholder="",parent=fields){
    const wrap=document.createElement("label"),input=document.createElement("input");
    fieldWrappers.set(id,wrap);wrap.textContent=label+" ";input.name=id;input.type="text";input.inputMode=id==="line"||id==="factor"?"text":"decimal";input.autocomplete="off";input.placeholder=placeholder;input.setAttribute("aria-label",label);wrap.append(input);parent.append(wrap);
    return input;
  }
  function choice(id,label,items){
    const wrap=document.createElement("label"),input=document.createElement("select");fieldWrappers.set(id,wrap);wrap.textContent=label+" ";if(type==="rotate"&&(id==="angle"||id==="direction"))wrap.className="rotation-exact-choice";input.name=id;input.setAttribute("aria-label",label);
    input.replaceChildren(...items.map(([v,l])=>option(v,l)));wrap.append(input);fields.append(wrap);
  }
  function buildFields(){
    fields.replaceChildren();fieldWrappers.clear();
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
    reviewHistory=null;const o=engine.get(id);
    resetParameterPick();if(direct)listOpen=false;
    selected=o?.id??null;type=null;step="choose";lineStep=false;minimized=false;invalidatePreview();updateObject();onChange();return Boolean(o);
  }
  function selectType(next){
    reviewHistory=null;const o=engine.get(selected);
    resetParameterPick();type=o?.permissions.includes(next)?next:null;step=firstSpellStep(type);lineStep=false;minimized=false;invalidatePreview();spell.value=type??"";buildFields();result.textContent=type==="reflect"?(mirrorRailFor(room,o)?"Use the linked mirror or enter its equation.":"Choose a mirror line or enter its equation."):type==="translate"?"Pick the image of the marked vertex or type a column vector.":type==="rotate"?"Choose angle, direction and centre.":type==="enlarge"?"Choose a scale factor and centre.":"Choose a permitted transformation.";onChange();
    return Boolean(type);
  }
  const pose=()=>{const p=getPlayer();return p?[p.x,p.y,p.climbing,p.completed,p.blockedRespawn].join("|"):"";};
  function calculate(raw){return canApply()?actions.preview(type,selected,raw):engine.preview(getPlayer(),selected,type,raw);}
  function renderPreview(){
    result.textContent=transformationFeedback(preview,type)+(preview.ok&&preview.mechanismEffects?.length?" · "+preview.mechanismEffects.join(" "):"")+(preview.geometry?" · Image: "+refsText(preview.geometry.points):"")+(preview.attachedImages?.length?" · Attached image: "+preview.attachedImages.map(a=>refsText(a.geometry.points)).join(" | "):"");
    result.dataset.state=preview.ok?"clear":"invalid";
    if(reviewFeedback){
      // Keep the exact reason visible. Vertex lists and longer mechanism
      // details live in the expandable original output.
      const feedback=constructiveFeedback(preview,type);
      const message=feedback.reason;
      if(reviewFeedback.textContent!==message)reviewFeedback.textContent=message;
      reviewFeedback.dataset.category=feedback.category;
      reviewFeedback.dataset.state=result.dataset.state;
    }
    syncApply();
  }
  function showPreview(raw){
    if(!active||!selected||!type)return null;
    resetParameterPick();previewEdit=null;typedEdit=null;minimized=false;draftError="";step="review";writeRaw(raw);
    issueShown=false;previewRaw=readRaw();if(reviewHistory)reviewHistory.record(previewRaw);else reviewHistory=createPreviewHistory(previewRaw);previewPose=pose();preview=calculate(previewRaw);syncPanels();renderPreview();if(cardContent)cardContent.scrollTop=0;onChange();return preview;
  }
  // Refresh only when the apprentice's collision-relevant pose changed.
  // Commit still performs its own full validation against the latest pose.
  // A handle is derived even for a rejected draft with no ghost geometry.
  function getReviewHandle(){
    if(!active||step!=="review"||!previewRaw)return null;
    const rail=type==="reflect"?currentRail():null;
    return previewHandle(engine.get(selected),parsePreviewRequest(type,previewRaw),{linkedMirror:rail?railMirrorValue(rail):null});
  }
  function updatePreviewDraft(raw){
    if(!active||step!=="review"||!previewRaw)return false;
    writeRaw(raw);previewRaw=readRaw();previewPose=pose();preview=calculate(previewRaw);renderPreview();onChange();return true;
  }
  function beginPreviewEdit(){
    const handle=getReviewHandle();if(!handle||handle.locked||previewEdit||typedEdit)return false;
    previewEdit={raw:{...previewRaw}};syncApply();return true;
  }
  function movePreviewHandle(world,bounds=room.bounds){
    if(!previewEdit)return false;
    const patch=handlePatch(getReviewHandle(),world,bounds,parameterSnap);
    if(!patch)return false;
    const next=mergeHandlePatch(previewRaw,patch);return sameRaw(next,previewRaw)?false:updatePreviewDraft(next);
  }
  function finishPreviewEdit(cancel=false){
    if(!previewEdit)return false;
    const raw=cancel?previewEdit.raw:previewRaw;previewEdit=null;
    if(!cancel)reviewHistory?.record(raw);
    return updatePreviewDraft(raw);
  }
  function nudgePreviewHandle(key){
    if(previewEdit||typedEdit)return false;
    const patch=nudgeHandle(getReviewHandle(),key,parameterSnap,room.bounds);
    if(!patch)return false;const raw=mergeHandlePatch(previewRaw,patch);
    if(sameRaw(raw,previewRaw))return false;
    reviewHistory?.record(raw);return updatePreviewDraft(raw);
  }
  // One editor, one authoritative set of fields. Only its target fields
  // are revealed; all other exact raw strings stay untouched.
  function currentGroups(raw=previewRaw){
    if(!active||step!=="review"||!raw)return [];
    const rail=type==="reflect"?currentRail():null;
    return reviewGroups(type,engine.get(selected),raw,{linkedMirror:rail?railMirrorValue(rail):null});
  }
  function syncReviewEditor(){
    const groups=currentGroups(),review=groups.length>0,editing=Boolean(typedEdit&&review);
    if(palette){palette.dataset.reviewEditor=editing?typedEdit.id:"";palette.dataset.previewEdits=String(review?reviewHistory?.count??0:0);}
    if(editParams)editParams.hidden=!review||editing;
    for(const [id,chip] of Object.entries(chips)){
      if(!chip)continue;
      const group=groups.find(g=>g.id===id);
      chip.hidden=!group;chip.disabled=Boolean(!group||previewEdit||editing);
      chip.setAttribute("aria-disabled",String(Boolean(!group||group.locked||previewEdit||editing)));
      chip.dataset.locked=String(Boolean(group?.locked));
      if(!group)continue;
      const label=chip.querySelector?.("[data-parameter-label]"),value=chip.querySelector?.("[data-parameter-value]");
      if(label&&label.textContent!==group.label)label.textContent=group.label;
      if(value&&value.textContent!==group.value)value.textContent=group.value;
      chip.setAttribute("aria-label",(group.locked?group.label+" "+group.value+" (locked)":"Edit "+group.label+": "+group.value));
      chip.title=group.locked?"Fixed by this mechanism":group.constrained?"Mechanism restriction applies":"Edit "+group.label.toLowerCase();
    }
    if(editorHeading)editorHeading.hidden=!editing;
    const group=editing?groups.find(g=>g.id===typedEdit.id):null;
    if(editorTitle)editorTitle.textContent=editing?"Edit "+group?.label.toLowerCase():"";
    if(orientationWrap)orientationWrap.hidden=!editing||typedEdit.id!=="line";
    if(orientation){
      orientation.disabled=Boolean(editing&&typedEdit.id==="line"&&currentRail());
      if(editing&&typedEdit.id==="line")orientation.value=mirrorOrientation(previewRaw.line);
    }
    if(doneEdit){doneEdit.hidden=!editing;doneEdit.disabled=!editing||!canConfirmReview(type,previewRaw,group);}
    if(cancelEdit)cancelEdit.hidden=!editing;
    if(historyTools)historyTools.hidden=!review||editing||!(reviewHistory?.count>0);
    for(const button of [undoEdit,resetEdit])if(button)button.disabled=!review||Boolean(typedEdit||previewEdit)||!(reviewHistory?.count>0);
    if(undoEdit)undoEdit.setAttribute("aria-label","Undo preview edit; "+(reviewHistory?.count??0)+" available");
    for(const name of fieldWrappers.keys()){
      const input=field(name);if(!input)continue;
      input.readOnly=Boolean(editing&&typedEdit.lockedFields.includes(name));
      if(editing&&typedEdit.fields.includes(name)&&!canConfirmReview(type,previewRaw,group))input.setAttribute("aria-invalid","true");
      else input.removeAttribute?.("aria-invalid");
    }
  }
  function syncIssueFeedback(){
    const info=step==="review"?constructiveFeedback(preview,type):null;
    // Keep the optional disclosure stable during a captured gesture; the
    // main reason and the actual current overlay can still update live.
    if(previewEdit){if(editIssue)editIssue.disabled=true;if(inspectIssue)inspectIssue.disabled=true;return;}
    if(!info?.inspect)issueShown=false;
    const blocked=Boolean(typedEdit);
    if(issuePanel)issuePanel.hidden=!info||Boolean(typedEdit);
    if(issueExplanation&&issueExplanation.textContent!==(info?.explanation??""))issueExplanation.textContent=info?.explanation??"";
    if(issueQuestion){issueQuestion.hidden=!info?.question;if(issueQuestion.textContent!==(info?.question??""))issueQuestion.textContent=info?.question??"";}
    if(issueLegend){issueLegend.hidden=!info?.inspect;const caption=preview?.issue?.obstacleLabel?(issueShown?"Highlighted obstruction: ":"Inspect obstruction: ")+preview.issue.obstacleLabel+".":preview?.issue?.kind==="centre"||preview?.issue?.kind==="mirror"?"Highlight: existing mechanism constraint.":preview?.issue?.kind==="support"||preview?.issue?.kind==="bearing"?"Highlight: image and actual failed support probe.": "Highlight: actual failed boundary or mechanism.";issueLegend.textContent=info?.inspect?caption:"";}
    if(extraLabel&&step==="review"){const title=info&&info.category!=="valid"?"Why? · Inspect / edit":"Details";if(extraLabel.textContent!==title)extraLabel.textContent=title;}
    if(editIssue){editIssue.hidden=!info||info.category==="valid"||!currentGroups().some(g=>!g.locked);editIssue.disabled=blocked;}
    if(inspectIssue){inspectIssue.hidden=!info?.inspect;inspectIssue.disabled=blocked;inspectIssue.setAttribute("aria-pressed",String(issueShown));inspectIssue.textContent=issueShown?"Hide issue":"Inspect issue";}
  }
  function editIssueParameters(){
    if(typedEdit||previewEdit||step!=="review"||!preview||preview.ok)return false;
    const groups=currentGroups().filter(g=>!g.locked),info=constructiveFeedback(preview,type);
    // Specific input/constraint errors lead to the corresponding field.
    // For general geometric issues leave the choice of parameter to the
    // student, rather than steering them towards a winning move.
    if(info.group&&groups.some(g=>g.id===info.group)){if(extra)extra.open=false;return beginTypedEdit(info.group);}
    if(groups.length===1){if(extra)extra.open=false;return beginTypedEdit(groups[0].id);}
    if(groups.length){if(extra)extra.open=false;focusReviewControl(groups[0].id);return true;}
    return false;
  }
  function toggleIssueInspection(){
    if(typedEdit||previewEdit||step!=="review"||!preview?.issue?.parts?.length)return false;
    issueShown=!issueShown;syncIssueFeedback();
    if(issueShown)actions.inspectIssue?.(preview.issue);else actions.leaveIssue?.();
    onChange();return true;
  }
  function focusReviewControl(id){
    const target=chips[id]&&!chips[id].hidden&&!chips[id].disabled?chips[id]:reviewFeedback;
    target?.focus?.({preventScroll:true});target?.scrollIntoView?.({block:"nearest",inline:"nearest",behavior:"instant"});
  }
  function beginTypedEdit(id){
    const group=currentGroups().find(g=>g.id===id);
    if(!group||group.locked||typedEdit||previewEdit)return false;
    typedEdit={id,fields:[...group.fields],lockedFields:[...group.lockedFields],raw:{...previewRaw}};
    actions.clearMovement?.();syncPanels();syncApply();onChange();
    const input=field(group.fields.find(name=>!group.lockedFields.includes(name)));
    input?.focus?.({preventScroll:true});input?.scrollIntoView?.({block:"nearest",inline:"nearest",behavior:"instant"});
    return true;
  }
  function syncMirrorDraft(){
    if(type!=="reflect")return;
    const axis=parseMirrorLine(previewRaw?.line)?.kind;
    if(axis==="x"||axis==="y")mirrorAxis=axis;else if(axis)lineStep=false;
  }
  function typedDraftRaw(){
    const values=readRaw(),next={...typedEdit.raw};
    // Even browser autofill or an unexpected event on a hidden field must
    // not overwrite the other exact parameters of a targeted transaction.
    for(const name of typedEdit.fields)if(!typedEdit.lockedFields.includes(name))next[name]=values[name];
    return next;
  }
  function finishTypedEdit(cancel=false){
    if(!typedEdit)return false;
    const edit=typedEdit,raw=cancel?edit.raw:typedDraftRaw(),group=currentGroups(raw).find(g=>g.id===edit.id);
    if(!cancel&&!canConfirmReview(type,raw,group)){updatePreviewDraft(raw);return false;}
    // Hiding a focused input can synchronously dispatch change/blur.
    // Finish the transaction and focus transfer atomically, without
    // interpreting that event as an unrelated edit of the hidden form.
    settlingTypedEdit=true;
    try{
      typedEdit=null;
      if(!cancel)reviewHistory?.record(raw);
      writeRaw(raw);previewRaw=readRaw();syncMirrorDraft();syncPanels();
      updatePreviewDraft(previewRaw);focusReviewControl(edit.id);return true;
    }finally{settlingTypedEdit=false;}
  }
  function historyAction(reset=false){
    if(typedEdit||previewEdit||step!=="review"||!reviewHistory?.count)return false;
    const raw=reset?reviewHistory.reset():reviewHistory.undo();
    if(!raw)return false;
    writeRaw(raw);previewRaw=readRaw();syncMirrorDraft();
    updatePreviewDraft(previewRaw);
    // If the last history control disappeared, keep focus in the review.
    if(!reviewHistory.count)focusReviewControl(currentGroups().find(g=>!g.locked)?.id);
    return true;
  }
  function refreshPreview(){
    if(!active||parameterPicking||!previewRaw||!preview||pose()===previewPose)return false;
    previewPose=pose();const next=calculate(previewRaw);
    if(JSON.stringify(next)===JSON.stringify(preview))return false;
    preview=next;renderPreview();return true;
  }
  function clearPreview(){if(typedEdit||previewEdit)return;changeStep(step==="review"?previousSpellStep(type,step,lineStep):step,{focus:true});}
  function setActive(value,{list=true}={}){
    resetParameterPick();active=Boolean(value);listOpen=active&&list;
    if(!active||list){reviewHistory=null;selected=null;type=null;step="choose";lineStep=false;minimized=false;invalidatePreview();updateObject();}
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
      if(event.detail===0)stepTitle?.focus?.({preventScroll:true});else actions.focusWorld?.();
    }
  });
  on(select,"change",()=>selectObject(select.value));on(spell,"change",()=>selectType(spell.value));
  for(const [id,chip] of Object.entries(chips))on(chip,"click",()=>beginTypedEdit(id));
  on(doneEdit,"click",()=>finishTypedEdit(false));on(cancelEdit,"click",()=>finishTypedEdit(true));
  const historyTap=mountReviewHistoryTap(document,document.defaultView,[[undoEdit,()=>historyAction(false)],[resetEdit,()=>historyAction(true)],[editIssue,editIssueParameters],[inspectIssue,toggleIssueInspection]]);
  on(orientation,"change",()=>{if(typedEdit?.id!=="line"||currentRail())return;const line=orientationEquation(previewRaw.line,orientation.value);updatePreviewDraft({...previewRaw,line});field("line")?.focus?.();});
  on(backButton,"click",goBack);on(minimizeButton,"click",toggleMinimized);on(extra,"toggle",onChange);
  on(pickButton,"click",()=>setParameterPicking(!parameterPicking));
  function changeParameterSnap(value){if(!SNAP_STEPS.includes(value)||previewEdit||typedEdit)return;parameterSnap=value;parameterTarget=null;pickMessage="";syncGraphical();syncApply();onChange();}
  on(snapInput,"change",()=>changeParameterSnap(Number(snapInput.value)));
  on(reviewSnap,"change",()=>changeParameterSnap(Number(reviewSnap.value)));
  on(reviewFocus,"click",()=>actions.focusHandle?.());
  on(reviewFocus,"keydown",event=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key)){event.preventDefault();event.stopPropagation?.();nudgePreviewHandle(event.key);}});
  function graphicalChoice(spellType,key,value,event){
    if(!active||type!==spellType||step!==key||parameterPicking)return;
    writeRaw({[key]:value});invalidatePreview();advanceStep({focus:event?.detail===0});
    if(event?.detail!==0)actions.focusWorld?.();
  }
  for(const [value,button] of angleButtons)on(button,"click",event=>graphicalChoice("rotate","angle",value,event));
  for(const [value,button] of directionButtons)on(button,"click",event=>graphicalChoice("rotate","direction",value,event));
  function chooseMirror(value,event){
    if(!active||type!=="reflect"||step!=="mirror"||(currentRail()&&value!=="x"))return;
    if(value==="x"||value==="y"){lineStep=true;mirrorAxis=value;changeStep("line");setParameterPicking(true,value);return;}
    lineStep=false;writeRaw({line:value});showPreview(readRaw());if(event?.detail===0)reviewFeedback?.focus?.({preventScroll:true});
  }
  for(const [value,button] of mirrorButtons)on(button,"click",event=>chooseMirror(value,event));
  on(linkedButton,"click",()=>{const rail=currentRail();if(active&&type==="reflect"&&step==="mirror"&&rail){lineStep=false;writeRaw({line:railEquation(rail)});showPreview(readRaw());}});
  for(const [value,button] of scaleButtons)on(button,"click",event=>{if(scalePresetAllowed(engine.get(selected),value))graphicalChoice("enlarge","factor",value,event);});
  function readRaw(){const raw={};for(const input of fields.querySelectorAll("input, select"))raw[input.name]=input.value;return raw;}
  on(form,"submit",event=>{event.preventDefault();if(typedEdit)finishTypedEdit(false);else if(!parameterPicking)advanceStep({focus:true});});
  on(apply,"click",()=>{
    if(step!=="review"||parameterPicking||previewEdit||typedEdit||!canApply()||!preview?.ok||preview.scope!==pathScope())return;
    const raw=readRaw();
    // An autofill/programmatic edit must not silently apply different parameters than the ghost.
    if(JSON.stringify(parsePreviewRequest(type,raw))!==JSON.stringify(preview.request)){showPreview(raw);return;}
    const r=actions.apply(type,selected,raw);
    if(!r.ok){preview=r;previewPose=pose();renderPreview();onChange();}
  });
  function replaceRoom(next){reviewHistory=null;resetParameterPick();engine=createObjectEngine(next);room=next;selected=null;type=null;step="choose";lineStep=false;minimized=false;invalidatePreview();populate();updateObject();}
  function fieldEdited(){
    if(settlingTypedEdit)return;
    if(typedEdit){
      const raw=typedDraftRaw();
      if(!sameRaw(raw,previewRaw))updatePreviewDraft(raw);else writeRaw(raw);
      return;
    }
    // A late native change event after Done/Cancel is not a new draft.
    if(step==="review"&&previewRaw&&sameRaw(readRaw(),previewRaw))return;
    if(preview||parameterPicking)clearPreview();else{draftError="";syncPanels();syncApply();onChange();}
  }
  on(fields,"input",fieldEdited);on(fields,"change",fieldEdited);
  on(fields,"keydown",event=>{if(typedEdit&&event.key==="Enter"&&event.target?.tagName==="INPUT"){event.preventDefault();event.stopPropagation?.();finishTypedEdit(false);}});
  on($("object-clear"),"click",clearPreview);
  function setComposition(next){
    if(next===viewportComposition)return;
    viewportComposition=next;syncPanels();syncApply();
  }
  updateObject();setActive(false);
  return {setComposition,setActive,replaceRoom,pick,hit,selectObject,selectType,showPreview,refreshPreview,clearPreview,setParameterPicking,trackParameter,pickParameter,goBack,advanceStep,getReviewHandle,beginPreviewEdit,movePreviewHandle,finishPreviewEdit,nudgePreviewHandle,beginTypedEdit,finishTypedEdit,undoPreviewEdit:()=>historyAction(false),resetPreviewEdits:()=>historyAction(true),getState:()=>({active,selected,type,step,minimized,entryMode,preview,issueShown,listOpen,parameterPicking,parameterSnap,parameterTarget,mirrorAxis,previewEditing:Boolean(previewEdit),reviewEditor:typedEdit?.id??null,previewEdits:reviewHistory?.count??0,canAdjustPreview:!typedEdit&&getReviewHandle()?.locked===false,canEditReview:currentGroups().some(g=>!g.locked),objects:engine.objects()}),destroy(){historyTap.destroy();for(const [el,event,fn] of listeners)el.removeEventListener(event,fn);}};
}
