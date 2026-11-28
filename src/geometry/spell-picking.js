import {pickCoordinate} from "./coordinates.js";
import {worldToScreen} from "../rendering/camera.js";
import {referencePoints} from "../transformations/preview-math.js";

const clean=n=>Math.abs(n)<1e-10?0:Number(n.toFixed(10));
/** The displayed reference is the same first vertex used by the preview arrow. */
export function translationReference(object){
 return object?referencePoints(object)[0]??null:null;
}
export function requiredRotationCentre(object){
 if(!object)return null;
 if(object.fixedCentre)return [...object.fixedCentre];
 if(object.support==="hinged"||object.dockable||object.pivotOnly)return object.hinge?[...object.hinge]:null;
 return null;
}
/** Convert a real CSS-pixel click through the current uniform camera. Snap the
 * destination, not the displacement. A click near a marked constrained centre
 * selects that exact point, even if it is fractional or off the chosen lattice.
 * Nothing is committed here: spell validators remain the single source of truth. */
export function graphicalSpellTarget(camera,bounds,object,type,screenPoint,snap=1){
 if(!object||!["translate","rotate"].includes(type)||!object.permissions?.includes(type))return null;
 const snapped=pickCoordinate(camera,bounds,screenPoint,snap);
 if(!snapped)return null;
 let point=snapped,marked=false;
 if(type==="rotate"){
  const centre=requiredRotationCentre(object);
  if(centre){
   const projected=worldToScreen(camera,{x:centre[0],y:centre[1]});
   // Restrict assistance to the already-visible marked centre, within 9 CSS px
   // and at most 0.45 world units (important for distant/mobile overview).
   if(projected.x>=0&&projected.x<=camera.width&&projected.y>=0&&projected.y<=camera.height&&
      Math.hypot(projected.x-screenPoint.x,projected.y-screenPoint.y)<=Math.min(9,.45*camera.scale)){
    point={x:centre[0],y:centre[1]};marked=true;
   }
  }
  return {point,marked,raw:{cx:point.x,cy:point.y}};
 }
 const ref=translationReference(object);
 if(!ref)return null;
 return {point,marked:false,reference:ref,raw:{dx:clean(point.x-ref.point[0]),dy:clean(point.y-ref.point[1])}};
}
