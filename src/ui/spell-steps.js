import {parsePreviewRequest,parseMirrorLine} from "../transformations/preview-math.js";
export const SPELL_STEPS=Object.freeze({translate:["vector"],rotate:["centre","angle","direction"],enlarge:["centre","factor"],reflect:["mirror","line"]});
export const STEP_LABELS=Object.freeze({vector:"Choose destination",centre:"Choose centre",angle:"Choose angle",direction:"Choose direction",mirror:"Choose mirror line",line:"Position mirror",factor:"Choose scale factor",review:"Check preview"});
export const POINT_STEPS=new Set(["vector","centre","line"]);
export function spellSteps(type,lineStep=true){return type==="reflect"&&!lineStep?["mirror"]:[...(SPELL_STEPS[type]??[])];}
export function firstSpellStep(type){return spellSteps(type)[0]??"choose";}
export function nextSpellStep(type,step,lineStep=true){const steps=spellSteps(type,lineStep),i=steps.indexOf(step);return i<0||i===steps.length-1?"review":steps[i+1];}
export function previousSpellStep(type,step,lineStep=true){const steps=spellSteps(type,lineStep);return step==="review"?steps.at(-1)??"choose":steps[steps.indexOf(step)-1]??"choose";}
export function stepFields(step){return {vector:["dx","dy"],centre:["cx","cy"],factor:["factor"],mirror:["line"],line:["line"],angle:[],direction:[],review:[]}[step]??[];}
export function validSpellStep(type,step,raw){
 switch(step){
  case "vector":return Boolean(parsePreviewRequest("translate",raw));
  case "centre":return Boolean(parsePreviewRequest("rotate",{cx:raw.cx,cy:raw.cy,angle:90,direction:"clockwise"}));
  case "angle":return ["90","180","270"].includes(String(raw.angle));
  case "direction":return ["clockwise","anticlockwise"].includes(raw.direction);
  case "factor":return Boolean(parsePreviewRequest("enlarge",{factor:raw.factor,cx:0,cy:0}));
  case "mirror":case "line":return Boolean(parseMirrorLine(raw.line));
  default:return false;
 }
}
export function stepError(step){return {vector:"Enter both signed column vector components, including zero.",centre:"Enter both exact centre coordinates.",angle:"Choose an angle.",direction:"Choose a direction.",factor:"Enter a positive scale factor, as a fraction or decimal.",mirror:"Choose a supported mirror or enter its exact equation.",line:"Enter a supported mirror equation."}[step]??"Complete this step.";}
