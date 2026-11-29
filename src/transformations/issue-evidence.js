import {GEOMETRY_EPS} from "../geometry/polygons.js";
import {rectangle} from "../geometry/world.js";
/** Detached, serializable witnesses from the precise rejecting branch.
 * An obstacle is not a claimed intersection polygon or first contact time.
 * Never attach the authored solution, a corrected image or mutable room data. */
const points=vertices=>vertices.map(p=>[...p]);
export const polygonEvidence=(role,vertices)=>({role,kind:"polygon",points:points(vertices)});
export const pointEvidence=(role,point)=>({role,kind:"point",points:[[...point]]});
export const lineEvidence=(role,a,b)=>({role,kind:"line",points:[[...a],[...b]]});
export const issueEvidence=(kind,parts=[],extra={})=>({kind,parts,...extra});
export function obstructionEvidence(kind,obstacle,{objectId=null,image=null}={}){
 return issueEvidence(kind,[polygonEvidence("obstruction",obstacle.vertices),...(image?[polygonEvidence("image",image)]:[])],{obstacleId:obstacle.id??null,obstacleLabel:obstacle.label??obstacle.id??"Apprentice",objectId});
}
export function playerEvidence(box,image=null){
 return obstructionEvidence("player",{id:"apprentice",label:"Apprentice",vertices:rectangle(box.minX,box.minY,box.maxX-box.minX,box.maxY-box.minY)},{image});
}
export function boundaryEvidence(kind,vertices,bounds){
 const {minX,maxX,minY,maxY}=bounds;
 const parts=[];
 for(const [axis,side,a,b] of [[0,minX,[minX,minY],[minX,maxY]],[0,maxX,[maxX,minY],[maxX,maxY]],[1,minY,[minX,minY],[maxX,minY]],[1,maxY,[minX,maxY],[maxX,maxY]]]){
  const lower=axis===0?side===minX:side===minY;
  if(vertices.some(p=>lower?p[axis]<side-GEOMETRY_EPS:p[axis]>side+GEOMETRY_EPS))parts.push(lineEvidence("boundary",a,b));
 }
 for(const p of vertices)if(p[0]<minX-GEOMETRY_EPS||p[0]>maxX+GEOMETRY_EPS||p[1]<minY-GEOMETRY_EPS||p[1]>maxY+GEOMETRY_EPS)parts.push(pointEvidence("outside",p));
 return issueEvidence(kind,parts);
}
export function centreEvidence(point){return issueEvidence("centre",[pointEvidence("constraint",point)]);}
export function mirrorEvidence(value,bounds){return issueEvidence("mirror",[lineEvidence("constraint",[value,bounds.minY],[value,bounds.maxY])]);}
export function supportEvidence(image,probe){return issueEvidence("support",[polygonEvidence("image",image),polygonEvidence("support-probe",probe)]);}
export function issuePoints(issue){return (issue?.parts??[]).flatMap(p=>p.points).filter(p=>p.length===2&&p.every(Number.isFinite));}
