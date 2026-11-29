import {createPresentationPreferences} from "../core/presentation.js";
import {createGameAudio} from "../core/game-audio.js";
import {polygonBounds} from "../geometry/world.js";
import {deliveryFilled} from "../mechanisms/delivery.js";
import { validateRoom } from "../levels/gatehouse-preview.js";
import {PRACTICE_STATIONS,DEFAULT_PRACTICE,practiceStation,availableRoomSpells} from "../levels/practice-room.js";
import {LEVELS as CAMPAIGN_LEVELS} from "../levels/campaign.js";
import { previewReflection, commitReflection, reflectedFrame } from "../transformations/reflection.js";
import { previewEnlargement, commitEnlargement, enlargedFrame } from "../transformations/enlargement.js";
import { previewRotation, commitRotation, rotatedFrame } from "../transformations/rotation.js";
import { previewTranslation, commitTranslation, translatedFrame } from "../transformations/translation.js";
import { FIXED_DT, MOTION } from "../physics/platformer.js";
import {returnToSafety} from "../physics/recovery.js";
import {resolveMechanisms} from "../mechanisms/pressure-plates.js";
import {createAttemptHistory,rememberSafePosition,recordCast,undoLastCast,attemptSummary} from "../core/attempt-history.js";
import {completedResult} from "../core/level-results.js";
import {HINT_STAGES,tutorialSituation,contextualGuide,tutorialHint,castStatusMessage} from "../levels/tutorial-guidance.js";
import {gatehouseDialogue,gatehouseTravel,isGatehouseLesson} from "../levels/gatehouse-tutorial.js";
import {gatehousePresentation} from "../levels/gatehouse-presentation.js";
import {gardenDialogue,gardenTravel} from "../levels/garden-dialogue.js";
import {isGardenLesson} from "../levels/scaffold-policy.js";
import {createTutorialDialogue} from "./tutorial-dialogue.js";
import {compositionFor,activityFor,revealRegion} from "./compact-composition.js";
import { createCamera, panCamera, zoomCamera, frameBoundsCamera, MAX_ZOOM, ZOOM_STEP } from "../rendering/camera.js";
import {createAdaptiveCameraController,mapPoint} from "../rendering/adaptive-camera.js";
import { loadWorldArt, renderWorld } from "../rendering/world-art.js";
import { mountViewport } from "../rendering/viewport.js";
import { drawCoordinateOverlay,rulerLayout } from "../rendering/coordinate-grid.js";
import {createSceneLabels,drawSceneLabels} from "../rendering/label-layout.js";
import {createPhysicsWorld,playerBox} from "../physics/collision.js";
import {createPlayer,stepPlayer} from "../physics/platformer.js";
import {createFixedLoop} from "../core/fixed-loop.js";
import {mountMovementInput} from "./movement-input.js";
import {mountCanvasTap} from "./canvas-tap.js";
import {mountObjectInspector} from "./object-inspector.js";
import {mountPreviewHandle} from "./preview-handle.js";
import {createPaletteLayout,projectedBounds} from "./spell-palette.js";
import {drawIssueEvidence,issueFocusBounds} from "../rendering/issue-overlay.js";
import {drawEnchantedObjects,drawObjectOverlay,drawSpellPickGuide,drawReflectionFlash,drawTutorialTarget} from "../rendering/object-overlay.js";
import {castProgress,drawCastAura} from "../rendering/cast-effects.js";
import {createApprenticeMotion,advanceApprenticeMotion,interpolateApprentice} from "../rendering/apprentice-motion.js";
import {restorePointerGameplayFocus} from "./movement-input.js";
import { SNAP_STEPS,pickCoordinate,parseCoordinate,formatCoordinate,clientToScreen } from "../geometry/coordinates.js";

// Keep spell dispatch and tutorial copy data-driven as new transformation types arrive.
const TUTORIALS=Object.freeze({
  translate:{label:"Translation",preview:previewTranslation,commit:commitTranslation,frame:translatedFrame,duration:.65,
    ready:"Translation applied. Walk towards the brook and jump onto the beam.",finished:"You crossed the brook."},
  rotate:{label:"Rotation",preview:previewRotation,commit:commitRotation,frame:rotatedFrame,duration:.75,
    ready:"Rotation applied. Walk beneath the open gate if the passage is clear.",finished:"You passed the gate."},
  enlarge:{label:"Enlargement",preview:previewEnlargement,commit:commitEnlargement,frame:enlargedFrame,duration:.8,
    ready:"Enlargement applied. Walk up the ramp if it reaches the ledge.",finished:"You reached the high ledge."},
  reflect:{label:"Reflection",preview:previewReflection,commit:commitReflection,frame:reflectedFrame,duration:.8,
    ready:"Reflection applied. Jump onto the barrel, then onto the ledge.",finished:"You rescued the barrel and reached the ledge."}
});
const LEVELS=Object.freeze(Object.fromEntries(CAMPAIGN_LEVELS.map(l=>[l.route,l.room])));
const roomSpells=availableRoomSpells;

/** Movement practice room, coordinate inspection, and deterministic simulation. */
export function mountRoomPreview(document,view,{onComplete=()=>{},getLoadout=()=>undefined}={}) {
  const canvas=document.getElementById("room-canvas"),host=document.getElementById("room-stage");
  const status=document.getElementById("room-status");
  // Rails are inside the stage but outside the measured mathematical viewport.
  const playfield=document.getElementById("room-playfield")??host;
  if(!canvas||!host||!status)return null;
  let initialRoom=DEFAULT_PRACTICE.room,room=initialRoom;
  const $=id=>document.getElementById(id);
  let physics=createPhysicsWorld(room),animation=null,history=createAttemptHistory(),hintStage=0,result=null;
  let player=createPlayer(physics),active=false,lastEvent=null,objectMode=false,inspector=null;
  let previousVisual=player,motion=createApprenticeMotion(),previousMotion=motion,renderAlpha=1;
  function snapCharacter(){previousVisual=player;motion=createApprenticeMotion();previousMotion=motion;renderAlpha=1;}
  let guidanceEnabled=true,situation=tutorialSituation(room,player),hovered=null,previewTick=0;
  const speech=createTutorialDialogue(document,view,playfield);
  const paletteLayout=createPaletteLayout(document.getElementById("spell-palette"),playfield,{grip:document.getElementById("spell-drag"),resetButton:document.getElementById("spell-reposition"),onPositionChange:()=>{dirty=true;}});
  let lastSafe=rememberSafePosition(physics,player);
  const playStatus=$("play-status"),followButton=$("follow-toggle"),movementPanel=$("movement-controls");
  const toolsButton=$("room-tools-toggle"),secondaryTools=$("room-secondary-tools"),climbControls=$("climb-controls");
  let toolsOpen=false;
  const guide=$("tutorial-guide"),hintButton=$("tutorial-hint"),moves=$("tutorial-moves"),tutorialTools=$("tutorial-tools");
  const guidanceButton=$("tutorial-guidance-toggle"),hintPanel=$("tutorial-hint-panel"),hintTitle=$("tutorial-hint-title"),hintText=$("tutorial-hint-text"),hintPrevious=$("tutorial-hint-previous"),hintNext=$("tutorial-hint-next"),hintClose=$("tutorial-hint-close");
  const canHint=()=>Boolean(active&&situation&&!animation&&!player.completed&&!player.blockedRespawn);
  const undoButton=$("undo-cast"),returnButton=$("return-safety"),recoveryCount=$("recovery-count");
  const practicePicker=$("practice-station-picker"),practiceSelect=$("practice-station");
  if(practiceSelect&&document.createElement){
    const groups=new Map();
    for(const station of PRACTICE_STATIONS){
      if(!groups.has(station.group)){const group=document.createElement("optgroup");group.label=station.group;groups.set(station.group,group);practiceSelect.appendChild(group);}
      const option=document.createElement("option");option.value=station.id;option.textContent=station.label;groups.get(station.group).appendChild(option);
    }
  }
  const resetButton=$("reset-practice"),resetDialog=$("room-reset-dialog"),resetCancel=$("room-reset-cancel"),resetConfirm=$("room-reset-confirm");
  const canUndo=()=>active&&!animation&&!player.completed&&history.stack.length>0;
  const tutorial=()=>TUTORIALS[roomSpells(room)[0]];
  const actionLabel=()=>TUTORIALS[animation?.type]?.label??"Transformation";
  const readyMessage=()=>room.practice?"Transformation applied. Experiment further, Undo or Reset.":castStatusMessage(room,situation,guidanceEnabled,tutorial()?.ready);
  const preferences=createPresentationPreferences(view),audio=createGameAudio(view,preferences),root=$("room-view");
  const focusButton=$("focus-toggle"),soundButton=$("sound-toggle"),motionButton=$("motion-toggle"),quickCamera=$("quick-camera"),locateButton=$("object-locate"),imageButton=$("object-image");
  const reducedMotion=()=>preferences.reduceMotion;
  let focusView=false,locating=false,dirty=true;
  const framing=createAdaptiveCameraController();
  let pointerCamera=null,pointerId=null,pointerRect=null,overviewOpen=false,previewHandles=null;
  let reviewView="both",wasReview=false;
  const quickTools=$("room-quick-tools"),quickHome=$("room-stage-tools"),hud=root?.querySelector?.(".game-hud");
  let composition="",activity="",layoutEpoch=0,entryKey="";
  function updateComposition(){
    const next=compositionFor(document,view);let s=inspector?.getState();
    const phase=activityFor({casting:Boolean(animation),reviewing:objectMode&&s?.step==="review",editing:objectMode,picking:picking||Boolean(s?.parameterPicking)});
    if(next!==composition){
      composition=next;root?.setAttribute?.("data-composition",next);
      const parent=next==="short"?hud:quickHome;
      if(quickTools&&parent&&quickTools.parentElement!==parent){const focused=document.activeElement;const restore=quickTools.contains?.(focused);if(parent===quickHome)parent.prepend(quickTools);else parent.insertBefore(quickTools,hud.querySelector(".hud-actions"));if(restore)focused?.focus?.({preventScroll:true});}
      inspector?.setComposition(next);s=inspector?.getState();
      speech.setCompactViewport?.(next!=="roomy"||Boolean(s?.parameterPicking),s?.step==="review"||s?.entryMode==="shelf"||Boolean(s?.parameterPicking));
    }
    const key=[phase,s?.step,s?.entryMode].join("|");
    if(key!==entryKey){
      entryKey=key;const old=activity;activity=phase;root?.setAttribute?.("data-activity",phase);
      const epoch=++layoutEpoch;
      // Only an interaction transition may reposition the page. Never
      // scroll on a simulation tick, camera pan or live parameter update.
      if(active&&(s?.entryMode==="picking"||s?.entryMode==="shelf"||old==="picking"||composition!=="roomy"&&(phase==="review"||old==="review"||old==="casting")))view.requestAnimationFrame?.(()=>{
        if(!active||epoch!==layoutEpoch||entryKey!==key)return;
        if(s?.entryMode==="picking")revealRegion(view,playfield,$("spell-pick-controls"));
        else if(phase==="review")revealRegion(view,playfield,$("spell-action-footer"));
        else if(s?.entryMode==="shelf"){
          // Reveal editable controls, not the top of a potentially oversized
          // dialogue. Page scrolling remains natural at enlarged text.
          revealRegion(view,$("spell-entry-dock"));
        }else revealRegion(view,playfield);
      });
    }
  }
  const reviewButtons=Object.fromEntries(["both","source","image","full"].map(v=>[v,$("review-"+v)]));
  function cue(name){if(!document.hidden)audio.play(name);}
  function updatePresentation(){
    root?.setAttribute?.("data-focus",String(focusView));
    document.documentElement?.setAttribute?.("data-motion",preferences.reduced?"reduced":"system");
    focusButton?.setAttribute("aria-pressed",String(focusView));setText(focusButton,focusView?"Focus: on":"Focus view");
    soundButton?.setAttribute("aria-pressed",String(preferences.sound));setText(soundButton,preferences.sound?"Sound: on":"Sound: off");
    motionButton?.setAttribute("aria-pressed",String(preferences.reduced));setText(motionButton,preferences.reduced?"Motion: reduced":reducedMotion()?"Motion: system (reduced)":"Motion: system");
  }
  updatePresentation();
  const input=mountMovementInput(document,view,()=>active&&!resetDialog?.open&&!animation&&!player.completed&&!player.blockedRespawn&&!previewHandles?.dragging&&!inspector?.getState().reviewEditor);
  let wasInterpolating=false;
  const loop=createFixedLoop(view,()=>{
    if(!active||document.hidden||resetDialog?.open)return;
    if(animation){dirty=true;animation.elapsed+=FIXED_DT;if(reducedMotion()||animation.elapsed>=animation.duration){if(animation.mechanismChanged)cue("mechanism");if(animation.resumeAdaptive)framing.setIntent("adaptive");animation=null;if(playStatus)playStatus.textContent=readyMessage();updateGuide();}return;}
    framing.tick(FIXED_DT);
    const previous=player,next=stepPlayer(physics,player,input.sample());
    if(!pointerCamera&&framing.needsMovement(room.bounds,next,reducedMotion()))dirty=true;
    const moved=["x","y","pose","facing","phase","checkpoint","grounded","completed","blockedRespawn"].some(k=>next[k]!==previous[k]);
    if(moved||next.event)dirty=true;
    previousVisual=previous;previousMotion=motion;
    motion=advanceApprenticeMotion(motion,previous,next,FIXED_DT);
    if(motion.phase!==previousMotion.phase||motion.stride!==previousMotion.stride||motion.landing!==previousMotion.landing)dirty=true;
    player=next;
    if(["respawn","reset-required","exit"].includes(next.event))snapCharacter();
    lastSafe=rememberSafePosition(physics,player,lastSafe);
    // Do not run expensive swept-path validation every physics tick.
    if(++previewTick>=12){previewTick=0;if(objectMode&&inspector?.refreshPreview()){dirty=true;if(!previewHandles?.dragging&&!inspector?.getState().reviewEditor)updateGuide();}}
    if(next.event==="exit"||next.event==="respawn"||next.event==="reset-required"){
      hovered=null;paletteLayout.reset();
      if(objectMode){objectMode=false;inspector?.setActive(false);}
      if(picking)picking=false;
      if(locating){framing.setIntent("adaptive");locating=false;}
      if(next.event!=="exit"&&framing.intent==="adaptive")framing.setIntent("adaptive");
    }
    if(next.event&&next.event!==lastEvent){
      if(next.event==="respawn"||next.event==="exit"||next.event==="reset-required")input.clear();
      if(next.event==="checkpoint")cue("checkpoint");else if(next.event==="respawn"||next.event==="reset-required")cue("return");else if(next.event==="exit")cue("complete");
      if(playStatus)playStatus.textContent=next.event==="respawn"?(player.checkpoint?"Returned to the last safe checkpoint.":"Returned to the start.")+" Your transformations are kept.":next.event==="checkpoint"?"Checkpoint reached.":next.event==="exit"?(room.tutorial?"Level "+room.number+" complete! "+(room.chapter!==1?"You reached the portal.":tutorial().finished)+" Reset to try again.":"Practice portal reached."):"No safe return point. "+(canUndo()?"Undo a transformation or reset.":"Reset to start a fresh attempt.");
    }
    lastEvent=next.event;
    // Refresh movement-dependent guidance only on stage changes.
    if(room.tutorial&&room.chapter>=5&&(moved||next.event)){const nextSituation=tutorialSituation(room,player);if(nextSituation?.phase!==situation?.phase){situation=nextSituation;hintStage=0;updateGuide();}else situation=nextSituation;}
    if(moved&&situation?.ready&&isGatehouseLesson(room)&&gatehouseTravel(room,previous).key!==gatehouseTravel(room,player).key)updateGuide();
    if(moved&&situation?.ready&&isGardenLesson(room)&&gardenTravel(room,previous).phase!==gardenTravel(room,player).phase)updateGuide();
    if(["exit","respawn","reset-required"].includes(next.event))updateGuide();
    if(next.event==="exit"&&!result){
      result=completedResult(room,player,history);
      if(result)onComplete(result);
    }
  },alpha=>{
    const changedAlpha=renderAlpha!==alpha;renderAlpha=alpha;
    const inBetween=previousVisual.x!==player.x||previousVisual.y!==player.y||previousMotion.phase!==motion.phase||previousMotion.stride!==motion.stride||previousMotion.landing!==motion.landing;
    // Paint the exact settled pose even if the last interpolation sample
    // was fractional and the final fixed step raised no dirty flag.
    const settled=wasInterpolating&&!inBetween;wasInterpolating=inBetween;
    if(active&&!document.hidden&&(dirty||(!reducedMotion()&&(settled||changedAlpha&&inBetween)))){dirty=false;viewport?.redraw();}
  });
  const controls=Object.fromEntries(["overview","inspect","left","right","up","down","zoom-in","zoom-out"].map(id=>[id,$("camera-"+id)]));
  const gridButton=$("grid-toggle"),axesButton=$("axes-toggle"),pickButton=$("pick-toggle"),panel=$("coordinate-panel");
  const snapInput=$("coordinate-snap"),xInput=$("coordinate-x"),yInput=$("coordinate-y"),form=$("coordinate-form"),message=$("coordinate-result");
  let camera=null,viewport=null,plan=null;
  const mapPanel=$("camera-map-panel"),mapButton=$("camera-map-toggle"),mapSvg=$("camera-map"),mapWorld=$("camera-map-world"),mapView=$("camera-map-view"),mapPlayer=$("camera-map-player"),mapPortal=$("camera-map-portal");
  let mapKey="";
  let grid=true,axes=true,picking=false,snap=1,point=null;
  const images=loadWorldArt(view,()=>viewport?.resize());
  inspector=mountObjectInspector(document,room,()=>player,()=>{if(!previewHandles?.dragging&&!inspector?.getState().reviewEditor)updateGuide();redraw();},setObjectMode,{
    composition:()=>compositionFor(document,view),
    canApply:type=>Boolean(roomSpells(room).includes(type)&&!animation&&!player.completed&&!player.blockedRespawn),
    preview:(type,id,raw)=>TUTORIALS[type].preview(room,player,id,raw),
    apply:applySpell,inspectIssue:issue=>{const box=issueFocusBounds(issue,room.bounds);if(!box||!camera)return false;input.clear();locating=true;useCamera(frameBoundsCamera(camera,room.bounds,box));canvas.scrollIntoView?.({block:"center",inline:"nearest",behavior:"instant"});return true;},leaveIssue:()=>selectReviewView("both"),clearMovement:()=>input.clear(),focusHandle:()=>{if(!previewHandles?.focus()){selectReviewView("full");previewHandles?.focus();}},focusWorld:(reveal=false)=>{if(reveal)canvas.scrollIntoView?.({block:"center",inline:"nearest",behavior:"instant"});canvas.focus?.({preventScroll:true});}
  });
  previewHandles=mountPreviewHandle($("spell-preview-handle"),canvas,playfield,document,view,{
    camera:()=>camera,bounds:()=>room.bounds,
    canEdit:()=>Boolean(active&&objectMode&&!picking&&!animation&&!resetDialog?.open&&!player.completed&&!player.blockedRespawn&&inspector?.getState().step==="review"&&!inspector?.getState().reviewEditor),
    begin:()=>{input.clear();return inspector?.beginPreviewEdit();},
    move:(point,bounds)=>inspector?.movePreviewHandle(point,bounds),
    finish:cancel=>{if(!inspector?.finishPreviewEdit(cancel))redraw();},
    nudge:key=>{input.clear();return inspector?.nudgePreviewHandle(key);},redraw
  });
  function updateControls(){
    updateComposition();
    if(secondaryTools)secondaryTools.hidden=!toolsOpen;
    if(toolsButton){toolsButton.setAttribute("aria-expanded",String(toolsOpen));setText(toolsButton,"Settings");}
    if(climbControls)climbControls.hidden=!(physics.ladders?.length);
    controls.overview?.setAttribute("aria-pressed",String(framing.intent==="overview"));
    controls.inspect?.setAttribute("aria-pressed",String(framing.intent==="adaptive"));
    mapButton?.setAttribute("aria-expanded",String(overviewOpen));
    if(mapPanel)mapPanel.hidden=!overviewOpen||!toolsOpen;
    gridButton?.setAttribute("aria-pressed",String(grid));
    axesButton?.setAttribute("aria-pressed",String(axes));
    pickButton?.setAttribute("aria-pressed",String(picking));
    setText(gridButton,grid?"Grid: on":"Grid: off");
    if(axesButton)axesButton.textContent=axes?"Axes: on":"Axes: off";
    if(pickButton)pickButton.textContent=picking?"Picking point":"Pick point";
    if(panel)panel.hidden=!picking;
    const parameterPicking=Boolean(inspector?.getState().parameterPicking),pickView=$("spell-pick-view");
    if(pickView){
      pickView.setAttribute("aria-pressed",String(framing.intent==="overview"));
      setText(pickView,"Full room");
      pickView.title=framing.intent==="overview"?"Return to adaptive view":"Show full room";
    }
    if(canvas.style)canvas.style.cursor=picking||parameterPicking?"crosshair":hovered?"pointer":"default";
    host.setAttribute?.("data-parameter-picking",String(parameterPicking));
    host.setAttribute?.("data-hovered-object",hovered??"");
    host.setAttribute?.("data-selected-object",inspector?.getState().selected??"");
    updateRecoveryControls();
    if(!camera)return;
    const b=room.bounds,e=.0001;
    for(const [id,allowed] of Object.entries({left:camera.left>b.minX+e,right:camera.right<b.maxX-e,up:camera.top<b.maxY-e,down:camera.bottom>b.minY+e})){
      if(controls[id])controls[id].disabled=!allowed;
    }
    if(controls["zoom-in"])controls["zoom-in"].disabled=camera.zoom>=MAX_ZOOM-e;
    if(controls["zoom-out"])controls["zoom-out"].disabled=camera.zoom<=1+e;
    quickCamera?.setAttribute("aria-pressed",String(framing.intent!=="overview"));setText(quickCamera,framing.intent==="overview"?"Adaptive":"Full room");
    host.setAttribute?.("data-camera-intent",framing.intent);
    host.setAttribute?.("data-camera-phase",framing.phase);
    // Read-only rendered projection, useful for exact browser hit testing.
    host.setAttribute?.("data-camera",JSON.stringify(camera));
    const inspection=inspector?.getState();if(locateButton)locateButton.disabled=!objectMode||!inspection?.selected;if(imageButton)imageButton.disabled=!objectMode||parameterPicking||!inspection?.preview?.geometry;
    const reviewing=Boolean(objectMode&&inspection?.step==="review");
    const visibleReview=reviewing?(framing.intent==="overview"?"full":framing.intent==="manual"?"manual":reviewView):"";
    host.setAttribute?.("data-review-view",visibleReview);
    for(const [name,button] of Object.entries(reviewButtons))if(button){
      button.setAttribute("aria-pressed",String(visibleReview===name));
      button.disabled=!reviewing||(name==="image"&&!inspection?.preview?.geometry);
    }
    const gridStatus=(grid||parameterPicking)&&plan?" · Grid "+plan.minorStep+(plan.minorStep===1?" unit":" units"):"";
    const zoomLabel=Number(camera.zoom.toFixed(2));
    const label=(framing.intent==="overview"?"Full room":(framing.intent==="adaptive"?"Adaptive":"Manual")+" · "+zoomLabel+"× fit")+gridStatus+" · "+(animation?"Casting "+actionLabel().toLowerCase():parameterPicking?"Choosing spell point":picking?"Picking coordinates":room.tutorial?"Level "+room.number:"Practice room");
    if(status.textContent!==label)status.textContent=label;
    followButton?.setAttribute("aria-pressed",String(framing.intent==="adaptive"));
    setText(followButton,framing.intent==="adaptive"&&(objectMode||picking)?"Follow: held":framing.intent==="adaptive"?"Follow: on":"Resume adaptive");
    if(followButton)followButton.title="Resume adaptive framing. Follow is held during spell and coordinate selection.";
    updateMap();
    if(movementPanel)movementPanel.hidden=Boolean(animation)||player.blockedRespawn||player.completed;
    if(pickButton)pickButton.disabled=Boolean(animation);
    if($("object-toggle"))$("object-toggle").disabled=Boolean(animation);
  }
  viewport=mountViewport(canvas,playfield,view,(ctx,metrics)=>{
    const visual=reducedMotion()?{player,motion}:interpolateApprentice(previousVisual,player,previousMotion,motion,renderAlpha);
    const previousCamera=camera,inspection=inspector?.getState();
    const selected=inspection?.objects.find(o=>o.id===inspection.selected),card=$("spell-palette");
    const reviewing=Boolean(objectMode&&inspection?.step==="review");
    if(reviewing!==wasReview){reviewView="both";wasReview=reviewing;}
    if(reviewView==="image"&&!inspection?.preview?.geometry)reviewView="both";
    const related=reviewing?(inspection.preview?.attachedImages??[]).map(a=>inspection.objects.find(o=>o.id===a.id||o.id===a.objectId)).filter(Boolean):[];
    camera=framing.update({bounds:room.bounds,width:metrics.width,height:metrics.height,player,
      object:selected,preview:inspection?.preview,editing:objectMode,picking:picking||Boolean(inspection?.parameterPicking),
      casting:Boolean(animation),reduced:reducedMotion(),forceHold:Boolean(pointerCamera||previewHandles?.dragging),
      card:card&&!card.hidden&&!reviewing&&inspection?.entryMode==="floating"?{width:card.offsetWidth,height:card.offsetHeight}:null,
      reviewView:reviewing?reviewView:null,related});
    if(previousCamera&&["width","height","cx","cy","scale"].some(k=>Math.abs(previousCamera[k]-camera[k])>1e-7))inspector?.trackParameter(camera,null);
    const progress=animation?castProgress(animation.elapsed/animation.duration):0;
    const frame=animation?resolveMechanisms(TUTORIALS[animation.type].frame(room,animation.transition,progress)):room;
    const castObject=animation&&frame.objects.find(o=>o.id===animation.transition.id);
    const castBounds=castObject?polygonBounds(castObject.vertices):null;
    const castTarget=castBounds?{x:(castBounds.minX+castBounds.maxX)/2,y:(castBounds.minY+castBounds.maxY)/2}:null;
    const loadout=getLoadout(),s=inspector?.getState();
    const mathInspection=Boolean(!animation&&!player.completed&&(picking||s?.selected));
    const sceneLabels=mathInspection?createSceneLabels():null;
    host.setAttribute?.("data-math-inspection",String(mathInspection));
    host.setAttribute?.("data-cosmetics",JSON.stringify(loadout??{}));
    const characterMode=renderWorld(ctx,metrics,camera,frame,images.art,visual.player,reducedMotion(),{axes,motion:visual.motion,loadout,inspection:mathInspection,sceneLabels,cast:animation?{type:animation.type,progress:Math.min(1,animation.elapsed/animation.duration),target:castTarget,targetX:castTarget?.x}:null});
    host.setAttribute?.("data-character-pose",characterMode);
    // Read-only simulation observations for the browser acceptance journeys.
    host.setAttribute?.("data-player-x",String(player.x));
    host.setAttribute?.("data-player-y",String(player.y));
    host.setAttribute?.("data-player-grounded",String(player.grounded));
    host.setAttribute?.("data-player-climbing",String(player.climbing));
    host.setAttribute?.("data-character-art",!reducedMotion()&&images.art.apprenticeBody&&images.art.apprenticeScarf&&images.art.apprenticeStaff?"articulated":"static");
    host.setAttribute?.("data-casting-spell",animation?.type??"");
    plan=drawCoordinateOverlay(ctx,camera,room.bounds,{grid:grid||Boolean(s?.parameterPicking),axes,picking,point,inspection:mathInspection,sceneLabels});
    if(animation?.type==="reflect")drawReflectionFlash(ctx,camera,room.bounds,animation.transition.line,progress);
    if(animation&&animation.type!=="reflect"&&!reducedMotion())for(const id of [animation.transition.id,...(animation.transition.attached??[]).map(o=>o.id)])drawCastAura(ctx,camera,frame.objects.find(o=>o.id===id),animation.type,progress);
    const issueDrawn=s?.issueShown&&!animation&&!player.completed?drawIssueEvidence(ctx,camera,room.bounds,s.preview?.issue):[];
    host.setAttribute?.("data-issue-evidence",JSON.stringify(issueDrawn));
    if(s&&!animation&&!player.completed){
      drawEnchantedObjects(ctx,camera,room.bounds,s.objects,s.selected,hovered,sceneLabels);
      if(guidanceEnabled&&!hintStage)drawTutorialTarget(ctx,camera,room.bounds,s.objects,speech.target,sceneLabels);
      if(s.selected)drawObjectOverlay(ctx,camera,room.bounds,s.objects.filter(o=>o.id===s.selected),s.selected,s.parameterPicking?null:s.preview,{shapeSockets:room.shapeSockets??[],deliveries:(room.deliveries??[]).map(t=>({...t,filled:deliveryFilled(room,t)})),gridPlan:plan,axes,sceneLabels});
      const selectedObject=s.objects.find(o=>o.id===s.selected);
      if(s.parameterPicking&&selectedObject)drawSpellPickGuide(ctx,camera,room.bounds,selectedObject,s.type,s.parameterTarget,sceneLabels);
      if(s.active&&s.entryMode==="floating"){
        const p=playerBox(player),e=room.exit;
        // The exit is drawn about its centre x with its base at y.
        const avoid=[projectedBounds(camera,[[p.minX,p.minY],[p.maxX,p.maxY]]),
          projectedBounds(camera,[[e.x-e.width/2,e.y],[e.x+e.width/2,e.y+e.height]])];
        if(s.preview?.geometry)avoid.push(projectedBounds(camera,s.preview.geometry.vertices));
        for(const part of s.preview?.attachedImages??[])avoid.push(projectedBounds(camera,part.geometry.vertices));
        paletteLayout.update(camera,selectedObject,avoid,s.selected??"list");
      }
    }
    previewHandles?.render(ctx,reviewing?inspector?.getReviewHandle():null,camera,room.bounds,plan?.rect,axes&&plan?rulerLayout(plan)?.boxes??[]:[],sceneLabels);
    if(sceneLabels&&plan){
      const report=drawSceneLabels(ctx,sceneLabels,plan.rect,axes?rulerLayout(plan)?.boxes??[]:[]);
      // Observation only; no rendering or gameplay consumes this test evidence.
      if(reviewing)host.setAttribute?.("data-scene-labels",JSON.stringify(report));
      else host.setAttribute?.("data-scene-labels","");
    }else host.setAttribute?.("data-scene-labels","");
    speech.layout(camera,visual.player,room,s);
    updateControls();
  });
  if(!viewport)status.textContent="Canvas 2D is unavailable in this browser.";
  const listeners=[];
  function on(element,event,fn){if(!element?.addEventListener)return;element.addEventListener(event,fn);listeners.push([element,event,fn]);}
  function redraw(){dirty=false;viewport?.resize();if(!camera)updateControls();}
  function selectReviewView(next){
    const s=inspector?.getState();
    if(!camera||!objectMode||s?.step!=="review"||!Object.hasOwn(reviewButtons,next)||(next==="image"&&!s.preview?.geometry))return false;
    previewHandles?.cancel();locating=false;reviewView=next;
    framing.setIntent(next==="full"?"overview":"adaptive");redraw();
    return true;
  }
  function locateGeometry(image=false){
    if(!objectMode||!camera)return false;
    if(inspector?.getState().step==="review")return selectReviewView(image?"image":"source");
    const s=inspector?.getState(),object=s?.objects.find(o=>o.id===s.selected);
    const geometry=image?s?.preview?.geometry:object;if(!geometry)return false;
    const points=[...geometry.vertices,...(geometry.hinge?[geometry.hinge]:[]),...(!image&&object.fixedCentre?[object.fixedCentre]:[])];
    if(image)for(const part of s.preview.attachedImages??[])points.push(...part.geometry.vertices);
    const box=polygonBounds(points),next=frameBoundsCamera(camera,room.bounds,box);
    locating=true;useCamera(next);return true;
  }
  function setFocusView(value){previewHandles?.cancel();focusView=Boolean(value);if(focusView)setToolsOpen(false);updatePresentation();redraw();return focusView;}
  function setMode(next){
    if(next!=="overview"&&next!=="inspect"&&next!=="adaptive"&&next!=="manual")return false;
    previewHandles?.cancel();const intent=next==="inspect"?"adaptive":next;
    framing.setIntent(intent);locating=false;if(intent==="adaptive")reviewView="both";redraw();return true;
  }
  function useCamera(next){previewHandles?.cancel();framing.setManual(next);redraw();}
  function pan(dx,dy){if(!camera||camera.zoom<=1)return false;locating=false;useCamera(panCamera(camera,room.bounds,dx,dy));return true;}
  function changeZoom(multiplier){if(!camera)return false;locating=false;useCamera(zoomCamera(camera,room.bounds,multiplier));return true;}
  function updateMap(){
    if(!overviewOpen||!toolsOpen||!mapSvg||!camera||!mapWorld)return;
    const b=room.bounds,w=b.maxX-b.minX,h=b.maxY-b.minY;
    mapSvg.setAttribute("viewBox","0 0 "+w+" "+h);
    const key=JSON.stringify([room.id,room.objects.map(o=>[o.id,o.vertices,o.open])]);
    if(key!==mapKey){
      mapKey=key;mapWorld.replaceChildren();
      const add=(item,colour)=>{const el=document.createElementNS("http://www.w3.org/2000/svg","polygon");
       el.setAttribute("points",item.vertices.map(([x,y])=>(x-b.minX)+","+(b.maxY-y)).join(" "));
       el.setAttribute("fill",colour);mapWorld.append(el);};
      for(const item of room.terrain)add(item,"#8e9b78");
      for(const item of room.hazards??[])add(item,"#527b9e");
      for(const item of room.objects)if(!item.open)add(item,"#e6c18c");
      mapPortal.setAttribute("cx",String(room.exit.x-b.minX));mapPortal.setAttribute("cy",String(b.maxY-room.exit.y-room.exit.height/2));
    }
    const l=Math.max(b.minX,camera.left),r=Math.min(b.maxX,camera.right),t=Math.min(b.maxY,camera.top),d=Math.max(b.minY,camera.bottom);
    for(const [k,v] of Object.entries({x:l-b.minX,y:b.maxY-t,width:Math.max(0,r-l),height:Math.max(0,t-d)}))mapView.setAttribute(k,String(v));
    mapPlayer.setAttribute("cx",String(player.x-b.minX));mapPlayer.setAttribute("cy",String(b.maxY-player.y-.8));
  }
  function chooseMap(event){
    if(!camera||!mapSvg)return;
    // SVG letterboxing is handled by its actual screen transform.
    const matrix=mapSvg.getScreenCTM?.();if(!matrix)return;
    const pt=mapSvg.createSVGPoint();pt.x=event.clientX;pt.y=event.clientY;
    const local=pt.matrixTransform(matrix.inverse()),b=room.bounds,w=b.maxX-b.minX,h=b.maxY-b.minY;
    if(local.x<0||local.x>w||local.y<0||local.y>h)return;
    const target=mapPoint(b,{width:w,height:h},local);
    const z=Math.max(camera.zoom,Math.min(MAX_ZOOM,2.5));
    locating=false;useCamera(createCamera(b,camera.width,camera.height,"inspect",target,z));
  }
  function setOverlay(key,value){
    if(key==="grid")grid=Boolean(value);else if(key==="axes")axes=Boolean(value);else return false;
    redraw();return true;
  }
  function setToolsOpen(value){
    toolsOpen=Boolean(value);
    if(!toolsOpen&&picking)setPicking(false);
    redraw();return toolsOpen;
  }
  function setPicking(value){
    if(animation)return false;previewHandles?.cancel();
    if(value)toolsOpen=true;
    picking=Boolean(value);hovered=null;if(picking&&objectMode){objectMode=false;inspector?.setActive(false);}updateGuide();redraw();
    if(message)message.textContent=point?formatCoordinate(point):"Click or tap the room, or enter coordinates.";
    return picking;
  }
  function setObjectMode(value,{list=true}={}){
    if(!inspector||animation||player.completed||player.blockedRespawn)return false;
    previewHandles?.cancel();objectMode=Boolean(value);
    if(objectMode)picking=false;
    hovered=null;inspector.setActive(objectMode,{list});paletteLayout.reset();updateGuide();redraw();
    if(!objectMode){if(locating){framing.setIntent("adaptive");locating=false;redraw();}canvas.focus?.({preventScroll:true});}
    return objectMode;
  }
  function setSnap(value){if(!SNAP_STEPS.includes(value))return false;snap=value;return true;}
  function report(text){if(message)message.textContent=text;}
  function setPoint(next){
    if(!next)return false;point={x:next.x,y:next.y};
    if(xInput)xInput.value=String(point.x);if(yInput)yInput.value=String(point.y);
    report(formatCoordinate(point));redraw();return true;
  }
  function pickAt(screenPoint){
    if(!camera||!picking)return false;
    const picked=pickCoordinate(camera,room.bounds,screenPoint,snap);
    if(!picked){report("Choose a point inside the room.");return false;}
    return setPoint(picked);
  }
  function enterPoint(x,y){
    const parsed=parseCoordinate(x,y,room.bounds);
    if(!parsed){const b=room.bounds;report("Enter coordinates inside the room: "+b.minX+" ≤ x ≤ "+b.maxX+", "+b.minY+" ≤ y ≤ "+b.maxY+".");return false;}
    return setPoint(parsed);
  }
  function clearPoint(){point=null;if(xInput)xInput.value="";if(yInput)yInput.value="";report("No point selected");redraw();}
  on(controls.overview,"click",()=>setMode("overview"));on(controls.inspect,"click",()=>setMode("inspect"));
  on(controls.left,"click",()=>pan(-3,0));on(controls.right,"click",()=>pan(3,0));on(controls.up,"click",()=>pan(0,2));on(controls.down,"click",()=>pan(0,-2));
  on(controls["zoom-in"],"click",()=>changeZoom(ZOOM_STEP));on(controls["zoom-out"],"click",()=>changeZoom(1/ZOOM_STEP));
  on(gridButton,"click",()=>setOverlay("grid",!grid));on(axesButton,"click",()=>setOverlay("axes",!axes));
  on(pickButton,"click",()=>setPicking(!picking));
  on($("coordinate-close"),"click",()=>{setPicking(false);canvas.focus?.({preventScroll:true});});
  on(toolsButton,"click",()=>setToolsOpen(!toolsOpen));
  on(quickCamera,"click",()=>setMode(framing.intent==="overview"?"adaptive":"overview"));
  on($("spell-pick-view"),"click",()=>setMode(framing.intent==="overview"?"adaptive":"overview"));
  on(mapButton,"click",()=>{overviewOpen=!overviewOpen;redraw();});
  on(mapSvg,"click",chooseMap);
  on(locateButton,"click",()=>locateGeometry(false));on(imageButton,"click",()=>locateGeometry(true));
  for(const [name,button] of Object.entries(reviewButtons))on(button,"click",()=>selectReviewView(name));
  on(focusButton,"click",()=>{setFocusView(!focusView);canvas.focus?.({preventScroll:true});});
  on(soundButton,"click",()=>{audio.setEnabled(!preferences.sound);updatePresentation();if(preferences.sound)cue("checkpoint");});
  on(motionButton,"click",()=>{preferences.setReduced(!preferences.reduced);updatePresentation();redraw();});
  on(document,"pointerdown",()=>{if(active&&preferences.sound)audio.unlock();});
  on(document,"keydown",event=>{
    if(active&&preferences.sound)audio.unlock();
    if(!active||event.code!=="Escape"||animation||resetDialog?.open)return;
    if(previewHandles?.cancel()){}
    else if(inspector?.finishTypedEdit(true)){}
    else if(inspector?.getState().parameterPicking){inspector.setParameterPicking(false);}
    else if(hintStage){setHintStage(0);hintButton?.focus?.({preventScroll:true});}
    else if(picking){setPicking(false);canvas.focus?.({preventScroll:true});}
    else if(objectMode)setObjectMode(false);
    else if(toolsOpen){setToolsOpen(false);toolsButton?.focus?.({preventScroll:true});}
    else return;
    event.preventDefault?.();
  });
  on(snapInput,"change",()=>setSnap(Number(snapInput.value)));
  on(form,"submit",event=>{event.preventDefault();enterPoint(xInput?.value,yInput?.value);});
  on($("coordinate-clear"),"click",clearPoint);
  function screenPoint(event){return camera?clientToScreen(canvas.getBoundingClientRect(),event.clientX,event.clientY,camera):null;}
  on(canvas,"pointermove",event=>{
    if(!active||animation||picking||event.pointerType==="touch"||player.completed||player.blockedRespawn)return;
    const p=screenPoint(event);
    if(inspector?.getState().parameterPicking){if(hovered){hovered=null;dirty=true;}if(inspector.trackParameter(camera,p))dirty=true;return;}
    const id=inspector?.hit(camera,p)?.id??null;
    if(id!==hovered){hovered=id;dirty=true;}
  });
  on(canvas,"pointerleave",()=>{if(hovered){hovered=null;dirty=true;}if(inspector?.trackParameter(camera,null))dirty=true;});
  // Hold the exact projection from pointerdown through activation. A
  // resize/orientation change cancels a stale click instead of selecting a
  // different mathematical point under the same finger.
  on(canvas,"pointerdown",event=>{if(event.isPrimary!==false&&camera&&active){pointerCamera=camera;pointerId=event.pointerId;pointerRect=canvas.getBoundingClientRect();}});
  const releasePointer=event=>{if(pointerId===null||event.pointerId===pointerId){pointerCamera=null;pointerId=null;pointerRect=null;dirty=true;}};
  on(canvas,"pointercancel",releasePointer);
  on(view,"blur",()=>{pointerCamera=null;pointerId=null;pointerRect=null;dirty=true;});
  on(document,"visibilitychange",()=>{pointerCamera=null;pointerId=null;pointerRect=null;dirty=true;});
  on(document,"pointerup",event=>{if(event.pointerId===pointerId){const held=pointerCamera;view.requestAnimationFrame?.(()=>{if(pointerCamera===held)releasePointer(event);});}});
  function activateCanvas(event){
    if(!active||!camera||animation||resetDialog?.open||player.completed||player.blockedRespawn||inspector?.getState().reviewEditor)return;
    const held=pointerCamera,rect=pointerRect;pointerCamera=null;pointerId=null;pointerRect=null;
    const actual=canvas.getBoundingClientRect();
    if(held&&(["width","height","cx","cy","scale"].some(k=>Math.abs(held[k]-camera[k])>1e-7)||
      rect&&["left","top","width","height"].some(k=>Math.abs(rect[k]-actual[k])>.5))){dirty=true;return;}
    const p=screenPoint(event);if(!p)return;
    if(picking){pickAt(p);return;}
    if(!active||!inspector)return;
    if(inspector.pickParameter(camera,p))return;
    const hit=inspector.hit(camera,p);
    if(hit){
      if(!objectMode)setObjectMode(true,{list:false});
      if(inspector.getState().selected!==hit.id){paletteLayout.reset();inspector.selectObject(hit.id,{direct:true});}
    }else if(objectMode)setObjectMode(false);
    canvas.focus?.({preventScroll:true});
  }
  const canvasTap=mountCanvasTap(canvas,document,view,activateCanvas,()=>Boolean(active&&camera&&!animation&&!resetDialog?.open&&!player.completed&&!player.blockedRespawn));
  function setActive(value){
    previewHandles?.cancel();canvasTap.reset();pointerCamera=null;pointerId=null;pointerRect=null;snapCharacter();active=Boolean(value);layoutEpoch++;input.clear();
    if(active){dirty=true;updatePresentation();viewport?.resize();loop.start();}else{loop.stop();if(!result)audio.silence();animation=null;hovered=null;paletteLayout.reset();objectMode=false;inspector?.setActive(false);}
    if(!active){hintStage=0;if(resetDialog?.open)resetDialog.close();}
    updateGuide();
  }
  function updateRecoveryControls(){
    if(undoButton){
      undoButton.disabled=!canUndo();
      const text=history.stack.length?"Undo ("+history.stack.length+")":"Undo";
      setText(undoButton,text);
      undoButton.setAttribute("aria-label","Undo last applied transformation; "+history.stack.length+" available. Committed moves still count.");
    }
    if(returnButton)returnButton.disabled=!active||Boolean(animation)||player.completed||player.blockedRespawn;
    if(recoveryCount){
      const undos=history.entries.length-history.stack.length;
      const text=undos||player.respawns?"Undos: "+undos+" · Returns: "+player.respawns:"";
      if(recoveryCount.textContent!==text)recoveryCount.textContent=text;
      recoveryCount.hidden=!text;
    }
  }
  function setText(el,text){const label=el?.querySelector?.("[data-hud-label]")??el;if(label&&label.textContent!==text)label.textContent=text;}
  function updateGuide(){
    updateComposition();
    if(!canHint())hintStage=0;
    const config=situation?.config;
    if(tutorialTools)tutorialTools.hidden=!config&&!room.practice;
    if(hintButton)hintButton.hidden=!config;
    const context=contextualGuide(room,player,inspector?.getState(),{casting:Boolean(animation),picking,canUndo:canUndo(),moves:history.entries.length,situation});
    const hint=hintStage?tutorialHint(room,player,hintStage,situation):null;
    const garden=isGardenLesson(room);
    if(guide){
      const inspection=inspector?.getState(),gardenLesson=garden?gardenDialogue(room,player,inspection,context,hint):null;
      const lesson=gardenLesson??gatehouseDialogue(room,player,inspection,context,situation);
      // A specifically requested Garden hint is available even with the
      // automatic guide disabled; closing it restores the prior preference.
      guide.hidden=!config||(!guidanceEnabled&&!(garden&&hint))||Boolean(!garden&&lesson&&hintStage);
      guide.setAttribute?.("data-scaffold",gardenLesson?.policy??"");
      guide.setAttribute?.("data-step",context?.step??"");
      guide.setAttribute?.("data-dialogue",lesson?"apprentice":"context");
      guide.setAttribute?.("data-lesson-phase",lesson?.phase??"");
      const portrait=$("tutorial-guide-portrait"),speaker=$("tutorial-guide-speaker");
      if(portrait)portrait.hidden=!lesson;
      if(speaker){speaker.hidden=!lesson;setText(speaker,lesson?"Apprentice"+(lesson.number?" · "+lesson.number+"/"+lesson.total:""):"");}
      const body=$("tutorial-guide-text")??guide;
      const message=lesson?.text??(context?context.step+" · "+context.text:"");
      const handled=speech.setMessage(lesson,gardenLesson??gatehousePresentation(room,player,inspection,lesson,situation),!guide.hidden,inspection?.step==="review"||inspection?.entryMode==="shelf"||Boolean(inspection?.parameterPicking),composition!=="roomy"||Boolean(inspection?.parameterPicking));
      if(!handled&&body.textContent!==message){setText(body,message);guide.scrollTop=0;}
    }
    if(guidanceButton){guidanceButton.hidden=!config;guidanceButton.setAttribute("aria-pressed",String(guidanceEnabled));setText(guidanceButton,guidanceEnabled?"Guide: on":"Guide: off");}
    if(moves)setText(moves,"Moves: "+history.entries.length);
    if(hintButton){const label=hintStage?"Hide hints":garden?"Ask apprentice":"Hints";hintButton.setAttribute("aria-expanded",String(hintStage>0));setText(hintButton,label);hintButton.setAttribute("aria-label",label);hintButton.title=label;hintButton.disabled=!canHint();}
    if(hintPanel)hintPanel.hidden=!hint;
    setText(hintTitle,hint?"Hint "+hint.stage+" of "+HINT_STAGES.length+" · "+hint.label:"");
    setText(hintText,hint?.text??"");
    if(hintPrevious)hintPrevious.disabled=hintStage<=1;
    if(hintNext){hintNext.hidden=hintStage>=HINT_STAGES.length;hintNext.disabled=!hint||hintStage>=HINT_STAGES.length;setText(hintNext,hintStage===HINT_STAGES.length-1?"Show worked solution":"Next hint");}
    updateRecoveryControls();
  }
  function setHintStage(stage){
    if(!canHint()||!Number.isInteger(stage)||stage<0||stage>HINT_STAGES.length)return false;
    hintStage=stage;input.clear();updateGuide();redraw();return true;
  }
  function setGuidance(value){guidanceEnabled=Boolean(value);updateGuide();redraw();return guidanceEnabled;}
  function applySpell(type,id,raw){
    if(!roomSpells(room).includes(type)||!objectMode||animation||resetDialog?.open||player.completed||player.blockedRespawn)return {ok:false,code:"unavailable",message:"That spell is not available now."};
    const tx=TUTORIALS[type].commit(room,player,id,raw);
    if(!tx.ok)return tx;
    const castSource=room.objects.find(o=>o.id===id),castPreview=inspector?.getState().preview;
    framing.prepareCast(camera,room.bounds,castSource,castPreview);
    // Commit geometry + collision index together; animation is presentation only.
    history=recordCast(history,physics,player,lastSafe,tx.record);
    const mechanismChanged=room.objects.some(o=>o.kind==="linked-gate"&&o.open!==tx.room.objects.find(v=>v.id===o.id)?.open)||(room.deliveries??[]).some(t=>deliveryFilled(room,t)!==deliveryFilled(tx.room,t));
    room=tx.room;physics=tx.physics;situation=tutorialSituation(room,player);lastSafe=rememberSafePosition(physics,player,lastSafe);hintStage=0;
    // Establish the cast phase before inspector callbacks can redraw.
    if(!reducedMotion())animation={type,transition:tx.transition,elapsed:0,duration:TUTORIALS[type].duration,mechanismChanged};
    objectMode=false;hovered=null;paletteLayout.reset();inspector?.setActive(false);inspector?.replaceRoom(room);input.clear();
    if(locating){locating=false;if(!animation)framing.setIntent("adaptive");else animation.resumeAdaptive=true;}
    cue(reducedMotion()&&mechanismChanged?"mechanism":type);
    snapCharacter();
    if(playStatus)playStatus.textContent=animation?TUTORIALS[type].label+" applied. Wait for the object to settle.":readyMessage();
    updateGuide();redraw();canvas.focus?.({preventScroll:true});return tx;
  }
  function clearRecoveryInteraction(){
    previewHandles?.cancel();snapCharacter();animation=null;hintStage=0;lastEvent=null;hovered=null;paletteLayout.reset();input.clear();locating=false;objectMode=false;picking=false;point=null;
    pointerCamera=null;pointerId=null;pointerRect=null;if(framing.intent!=="overview")framing.setIntent("adaptive");
    inspector?.setActive(false);inspector?.replaceRoom(room);
    if(xInput)xInput.value="";if(yInput)yInput.value="";
    if(message)message.textContent="No point selected";
  }
  function undoCast(){
    if(!canUndo())return false;
    const tx=undoLastCast(history,player);
    if(!tx.ok){if(playStatus)playStatus.textContent=tx.message;return false;}
    history=tx.history;room=tx.room;physics=tx.physics;player=tx.player;situation=tutorialSituation(room,player);
    lastSafe=rememberSafePosition(physics,player);clearRecoveryInteraction();
    cue("undo");if(playStatus)playStatus.textContent="Last transformation undone. Restored a safe earlier position. The original move still counts.";
    updateGuide();redraw();canvas.focus?.({preventScroll:true});return true;
  }
  function recoverPlayer(){
    if(!active||animation||player.completed||player.blockedRespawn)return false;
    const tx=returnToSafety(physics,player,MOTION.coyote);
    if(!tx.ok){if(playStatus)playStatus.textContent="No safe checkpoint or start in the current world. "+(canUndo()?"Try Undo or Reset.":"Try Reset.");return false;}
    player={...tx.player,event:null};situation=tutorialSituation(room,player);lastSafe=rememberSafePosition(physics,player);clearRecoveryInteraction();
    cue("return");if(playStatus)playStatus.textContent=(tx.code==="checkpoint"?"Returned to the last safe checkpoint.":"Returned to the start.")+" Your transformations and moves are kept.";
    updateGuide();redraw();canvas.focus?.({preventScroll:true});return true;
  }
  function resetPlayer(){
    audio.silence();room=initialRoom;physics=createPhysicsWorld(room);player=createPlayer(physics);history=createAttemptHistory();result=null;situation=tutorialSituation(room,player);
    lastSafe=rememberSafePosition(physics,player);clearRecoveryInteraction();
    if(playStatus)playStatus.textContent=room.practice?room.practice.description+" Preview freely; Apply when clear.": "Click a glowing object · Preview freely · Apply when clear";
    updateGuide();redraw();
  }
  // Session-local trusted snapshot: never serialized or loaded from storage.
  function captureAttempt(){return {room,player:{...player},history,lastSafe};}
  function setLevel(key,attempt=null,stationId=DEFAULT_PRACTICE.id){
    previewHandles?.cancel();canvasTap.reset();speech.reset();framing.reset();reviewView="both";wasReview=false;pointerCamera=null;pointerId=null;pointerRect=null;overviewOpen=false;mapKey="";
    const station=practiceStation(stationId)??DEFAULT_PRACTICE;
    initialRoom=validateRoom(Object.hasOwn(LEVELS,key)?LEVELS[key]:station.room);
    if(practicePicker)practicePicker.hidden=!initialRoom.practice;
    if(practiceSelect){practiceSelect.value=station.id;practiceSelect.title="Changing station starts a fresh practice attempt.";}
    root?.setAttribute?.("data-practice",String(Boolean(initialRoom.practice)));
    root?.setAttribute?.("data-practice-station",initialRoom.practice?.station??"");
    toolsOpen=false;
    const heading=$("room-heading"),chapter=$("room-chapter");
    if(heading)heading.textContent=initialRoom.title;
    document.title=initialRoom.practice?"Practice Room | Shapeweaver":initialRoom.title+" | Shapeweaver";
    const back=$("close-room");if(back){const label=initialRoom.practice?"Home":"Levels";setText(back,label);back.setAttribute("aria-label",initialRoom.practice?"Back to home":"Back to levels");back.title=initialRoom.practice?"Back to home":"Back to levels";}
    const resetLabel=initialRoom.practice?"Reset station":"Reset puzzle";setText(resetButton,resetLabel);
    canvas.setAttribute("aria-label",initialRoom.title+". Arrow keys or WASD to move; Space or Z to jump. Click or tap a glowing object to choose a spell. Movement remains available while inspecting objects.");
    if(chapter)chapter.textContent=initialRoom.tutorial?"Chapter "+(["","I","II","III","IV","V","VI","VII"][initialRoom.chapter]??String(initialRoom.chapter))+" · Level "+initialRoom.number+" · "+roomSpells(initialRoom).map(t=>TUTORIALS[t].label).join(" + "):"Free practice · No campaign score";
    if(attempt?.room?.id===initialRoom.id&&attempt.player&&!attempt.player.completed){
      room=attempt.room;physics=createPhysicsWorld(room);player={...attempt.player};history=attempt.history;lastSafe=attempt.lastSafe;result=null;situation=tutorialSituation(room,player);
      clearRecoveryInteraction();if(playStatus)playStatus.textContent="Attempt resumed. Your transformations and moves are kept.";updateGuide();redraw();
    }else resetPlayer();
  }
  on(practiceSelect,"change",()=>{
    if(!active||!room.practice)return;
    const station=practiceStation(practiceSelect.value);if(!station){practiceSelect.value=room.practice.station;return;}
    if(station.id===room.practice.station)return;
    input.clear();setLevel("room",null,station.id);practiceSelect.focus?.({preventScroll:true});
  });
  on(guidanceButton,"click",()=>setGuidance(!guidanceEnabled));
  on($("tutorial-show"),"click",()=>{if(hintStage)setHintStage(0);else setGuidance(!guidanceEnabled);});
  on($("tutorial-dismiss"),"click",()=>{if(isGardenLesson(room)&&hintStage)setHintStage(0);else setGuidance(false);canvas.focus?.({preventScroll:true});});
  on(hintButton,"click",()=>setHintStage(hintStage?0:1));
  on(hintPrevious,"click",()=>{if(hintStage>1)setHintStage(hintStage-1);});
  on(hintNext,"click",()=>{if(hintStage>0&&hintStage<HINT_STAGES.length){setHintStage(hintStage+1);if(hintStage===HINT_STAGES.length)hintClose?.focus?.({preventScroll:true});}});
  on(hintClose,"click",()=>{setHintStage(0);hintButton?.focus?.({preventScroll:true});});
  on(undoButton,"click",undoCast);on(returnButton,"click",recoverPlayer);
  on(followButton,"click",()=>{if(framing.intent==="adaptive"&&camera){framing.setManual(camera);redraw();}else setMode("adaptive");});
  function finishReset(confirm){
    if(resetDialog?.open)resetDialog.close();
    input.clear();
    if(confirm){setToolsOpen(false);resetPlayer();canvas.focus?.({preventScroll:true});}
    else resetButton?.focus?.({preventScroll:true});
  }
  on(resetButton,"click",()=>{
    if(!active||resetDialog?.open)return;
    input.clear();
    if(typeof resetDialog?.showModal==="function"){resetDialog.showModal();resetCancel?.focus?.({preventScroll:true});}
    else if(typeof view.confirm==="function"){if(view.confirm("Restart this puzzle? Your current transformations and moves will be reset."))finishReset(true);}
    else finishReset(true); // lightweight DOM fixtures have no modal implementation
  });
  on(resetCancel,"click",()=>finishReset(false));
  on(resetConfirm,"click",()=>finishReset(true));
  on(resetDialog,"cancel",event=>{event.preventDefault();finishReset(false);});
  // A pointer-activated HUD button returns focus to gameplay so Space
  // jumps. Keyboard-activated controls, text inputs, drag grips, and
  // dialog focus keep their normal accessible behavior.
  on(root,"click",event=>{
    // The cancel-pick action explicitly restores the initiating control.
    if(event.target?.closest?.("#spell-pick, [data-preview-handle]"))return;
    restorePointerGameplayFocus(event,document,canvas,root,active&&!resetDialog?.open&&!player.completed&&!player.blockedRespawn);
  });
  // Canvas clicks also restore focus; no button doubles as a world click.
  on(host,"click",event=>{if((event.target===canvas||!event.target)&&!picking&&!objectMode)canvas.focus?.({preventScroll:true});});
  updateControls();updateGuide();
  return {get room(){return room;},setLevel,captureAttempt,setActive,resetPlayer,setObjectMode,inspector,undoCast,recoverPlayer,getResult:()=>result,setToolsOpen,getToolsOpen:()=>toolsOpen,setGuidance,setHintStage,getTutorialState:()=>({guidanceEnabled,hintStage,step:contextualGuide(room,player,inspector?.getState(),{casting:Boolean(animation),picking,canUndo:canUndo(),moves:history.entries.length,situation})?.step??null}),getAttemptSummary:()=>attemptSummary(history,player),getRecords:()=>history.entries.map(e=>e.record),getPlayer:()=>({...player}),setMode,pan,changeZoom,setOverlay,setPicking,setSnap,pickAt,enterPoint,clearPoint,
    getCamera:()=>camera,locateGeometry,selectReviewView,setFocusView,getPresentation:()=>({focus:focusView,sound:preferences.sound,reduced:reducedMotion()}),getCoordinateState:()=>({grid,axes,picking,snap,point:point?{...point}:null}),
    refresh:()=>viewport?.resize(),
    destroy(){loop.stop();audio.destroy();input.destroy();previewHandles?.destroy();canvasTap.destroy();paletteLayout.destroy();speech.destroy();inspector?.destroy();viewport?.destroy();images.destroy();for(const [el,event,fn] of listeners)el.removeEventListener(event,fn);}};
}
