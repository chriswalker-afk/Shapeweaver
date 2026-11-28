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
