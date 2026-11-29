const PARAMETER_HELP={
  translate:"Pick the marked vertex's image or enter both signed column vector components, including zero." ,
  rotate:"Choose an angle and direction, then pick the centre or enter both coordinates.",
  enlarge:"Choose a positive scale factor (a number or fraction), then pick or enter the centre.",
  reflect:"Enter an equation of the form x = a, y = b, y = x or y = −x."
};
const ADVICE={
  "not-selectable":"Select an outlined object or choose one from the object list.",
  permission:"Choose a transformation from this object's allowed list.",
  hinge:"Read the labelled hinge coordinates and use them as the centre.",
  "external-centre":"Read the marked Centre coordinates. The centre of rotation can lie outside the shape.",
  "bearing-unsupported":"Check both marked bearing ends. A platform must retain its support when another piece moves.",
  "not-docked":"Compare the current hinge and the labelled socket coordinates; translate by their difference.",
  "scale-limit":"Use a factor within the listed per-cast range.",
  identity:"Choose a transformation that changes at least one reference point.",
  geometry:"Check the numbers and use a non-degenerate image.",
  bounds:"Use the grid to check that every image vertex lies within the room.",
  "path-bounds":"Check the entire arc, not just the final image.",
  "solid-overlap":"Adjust the parameters so the image does not overlap solid terrain or another object.",
  "hazard-overlap":"Choose a dry, clear destination.",
  unsupported:"Place the image on a supporting surface.",
  "player-supported":"Step off the object first.",
  "player-overlap":"Move the apprentice away from the intended image.",
  "path-player":"Move the apprentice away from the spell's path.",
  "player-unsafe":"Return to safety or reposition the apprentice before trying again.",
  "gate-obstructed":"Move clear of the linked gate or reposition the object blocking it before releasing the plate.",
  "path-solid":"Change the parameters so the complete travel path is clear.",
  "path-hazard":"Choose a path that avoids hazards.",
  "attempt-ended":"Use Undo if available or Reset for a fresh attempt.",
  unavailable:"Finish the current action or select a permitted transformation."
};
/** Textual recovery advice supplements (never replaces) precise validator reasons. */
export function transformationFeedback(preview,type){
  if(!preview)return "";
  if(preview.ok)return preview.message;
  const advice=preview.code==="parameters"?PARAMETER_HELP[type]:ADVICE[preview.code];
  return "Not applied. "+preview.message+(advice?" "+advice:"")+" No move used.";
}

/** Display only the actual parsed request. Preserve a typed exact fraction
 * instead of silently turning a recurring fraction into a rounded decimal. */
export function describeSpellRequest(request,raw=null){
 if(!request)return "";
 const n=value=>String(Object.is(value,-0)?0:value).replace(/^-/, "−"),point=p=>"("+p.map(n).join(", ")+")";
 if(request.type==="translate")return "Column vector: "+n(request.dx)+" horizontal, "+n(request.dy)+" vertical";
 if(request.type==="rotate")return request.angle+"° "+request.direction+" about "+point(request.centre);
 if(request.type==="reflect")return "Mirror line: "+request.line.equation.replace(/-/g,"−");
 if(request.type==="enlarge"){
  const typed=String(raw?.factor??"").trim().replace(/\u2212/g,"-");
  const parts=typed.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  const factor=parts&&Number(parts[1])/Number(parts[2])===request.factor?parts[1]+"/"+parts[2]:n(request.factor);
  return "Scale factor "+factor+" about "+point(request.centre);
 }
 return "";
}

const CATEGORY={
 parameters:"parameters",geometry:"parameters",identity:"identity",
 bounds:"destination",unsupported:"destination","solid-overlap":"destination","hazard-overlap":"destination","player-overlap":"destination",
 "path-bounds":"path","path-solid":"path","path-hazard":"path","path-player":"path",
 hinge:"mechanism","external-centre":"mechanism","not-docked":"mechanism","mirror-line":"mechanism","mirror-rail-axis":"mechanism","scale-limit":"mechanism","bearing-unsupported":"mechanism","gate-obstructed":"mechanism","socket-locked":"mechanism",permission:"mechanism",
 "player-supported":"safety","player-unsafe":"safety","attempt-ended":"safety","not-selectable":"selection",unavailable:"selection"
};
const GROUP={
 hinge:"centre","external-centre":"centre","scale-limit":"factor","mirror-line":"line","mirror-rail-axis":"vector"
};
const QUESTION={
 translate:"How do the two signed components change every image coordinate?",
 rotate:"How do the angle, direction and distance from the centre affect the image and its arc?",
 enlarge:"How does the scale factor change each distance from the centre?",
 reflect:"Are corresponding points the same perpendicular distance from the mirror?"
};
const REASON={
 bounds:"Every image vertex must remain inside the room.",
 "path-bounds":"A point can leave the room during a turn even when both endpoints are inside.",
 "solid-overlap":"The image and the highlighted obstruction cannot occupy the same space.",
 "hazard-overlap":"The image overlaps an unsafe region.",
 unsupported:"The support test probes immediately below the image; it found no supporting solid.",
 "bearing-unsupported":"Both bearing pads must meet supporting solids. The highlighted pad or pads failed that test.",
 "path-solid":"The continuous swept shape intersects this obstacle, even if the final image is clear.",
 "path-hazard":"The continuous swept shape intersects a hazard.",
 "path-player":"The continuous swept shape crosses the apprentice's collision box.",
 "player-overlap":"The destination overlaps the apprentice's collision box.",
 "gate-obstructed":"The mechanism would close the highlighted gate on something.",
 hinge:"A rotation about a fixed hinge leaves that point unchanged.",
 "external-centre":"The marked centre is fixed, even though it is outside the object.",
 "mirror-line":"A reflection must use the current linked mirror equation.",
 "mirror-rail-axis":"A horizontal translation has vertical component zero.",
 "scale-limit":"The permitted positive scale factors are limited by this object.",
 identity:"All reference points remain unchanged by this particular transformation.",
 "not-docked":"The mechanism requires its current hinge to be docked before turning."
};
/** Classify only the current validation result. No puzzle targets, route
 * solutions, or hints are inputs. An available editor is not a recommendation
 * of an answer; a physical constraint can name its existing marked value. */
export function constructiveFeedback(preview,type){
 if(!preview)return null;
 if(preview.ok)return {category:"valid",reason:preview.scope==="final-pose"?"Final position is clear. Path not checked.":"Preview is valid. Decide whether it helps your route.",explanation:preview.scope==="final-pose"?"This checks only the final image, not the complete travel path.":"A legal transformation is not necessarily a useful move.",question:"What changes in the room after this move?",group:null,inspect:false};
 const category=CATEGORY[preview.code]??"unavailable";
 const invalidFields=preview.issue?.fields??[];
 let reason=preview.message;
 if(preview.code==="parameters"&&invalidFields.length){
  const missing=invalidFields.filter(f=>f.missing).map(f=>f.label),invalid=invalidFields.filter(f=>!f.missing).map(f=>f.label);
  reason=[missing.length?"Enter "+missing.join(" and ")+".":"",invalid.length?"Check "+invalid.join(" and ")+".":""].filter(Boolean).join(" ");
 }
 // Keep the short review's main message on its existing line budget.
 return {category,reason:reason+" No move used.",explanation:REASON[preview.code]??(preview.code==="parameters"?PARAMETER_HELP[type]:ADVICE[preview.code]??"Review the current move and the room's constraints."),question:category==="safety"||category==="selection"?"":QUESTION[type]??"",group:invalidFields[0]?.group??GROUP[preview.code]??null,inspect:Boolean(preview.issue?.parts?.length)};
}
