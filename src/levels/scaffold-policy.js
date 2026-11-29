// Automatic support is deliberately independent of the worked-hint engine.
const policy=(level,name,objects,spell,method)=>Object.freeze({level,name,objects,spell,method,exact:false});
export const GARDEN_SCAFFOLDS=Object.freeze({
 5:policy(5,"Guided application",true,true,true),
 6:policy(6,"Prompted reasoning",true,false,true),
 7:policy(7,"Strategic prompts",false,false,false),
 8:policy(8,"Independent application",false,false,false)
});
export function gardenPolicy(room){
 return room?.chapter===2&&room.id==="gardens-0"+room.number?GARDEN_SCAFFOLDS[room.number]??null:null;
}
export const isGardenLesson=room=>Boolean(gardenPolicy(room));
