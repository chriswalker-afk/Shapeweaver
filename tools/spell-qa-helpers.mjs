// All helpers exercise real, visible application controls.
import assert from "node:assert/strict";
export const spellField=(page,name)=>page.locator('#object-fields [name="'+name+'"]');
export async function stepIs(page,step){await page.waitForFunction(s=>document.getElementById("spell-palette").dataset.step===s,step);}
export async function enterSpellParameters(page,type,raw){
 const fill=async name=>{const input=spellField(page,name);assert.ok(await input.isVisible(),"current parameter "+name+" is visible");await input.fill(String(raw[name]));};
 const next=()=>page.locator("#object-preview").click();
 if(type==="translate"){await stepIs(page,"vector");await fill("dx");await fill("dy");await next();}
 else if(type==="reflect"){await stepIs(page,"mirror");await fill("line");await next();}
 else{
  await stepIs(page,"centre");await fill("cx");await fill("cy");await next();
  if(type==="rotate"){await stepIs(page,"angle");await page.locator("#spell-angle-"+raw.angle).click();await stepIs(page,"direction");await page.locator("#spell-direction-"+raw.direction).click();}
  else{await stepIs(page,"factor");await fill("factor");await next();}
 }
 await stepIs(page,"review");
}
export async function showSpellDetails(page){const details=page.locator("#spell-extra");assert.ok(await details.isVisible());if(!await details.evaluate(e=>e.open))await details.locator("summary").click();}
export async function closeSpellDetails(page){const details=page.locator("#spell-extra");if(await details.evaluate(e=>e.open))await details.locator("summary").click();}
export async function backSpell(page,n=1){for(let i=0;i<n;i++)await page.locator("#spell-back").click();}
export async function dragSpell(page,dx,dy,touch=false){
 const grip=page.locator("#spell-drag");await grip.scrollIntoViewIfNeeded();const b=await grip.boundingBox();assert.ok(b);
 const p={x:b.x+b.width/2,y:b.y+b.height/2},q={x:p.x+dx,y:p.y+dy};
 if(touch){
  const cdp=await page.context().newCDPSession(page);
  try{await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...p,id:1}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...q,id:1}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}finally{await cdp.detach();}
 }else{await page.mouse.move(p.x,p.y);await page.mouse.down();try{await page.mouse.move(q.x,q.y,{steps:5});}finally{await page.mouse.up();}}
 assert.equal(await page.locator("#spell-palette").getAttribute("data-manual-position"),"true");
}
export async function exposeWorldPoint(page,x,y,touch=false){
 const hit=()=>page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==="room-canvas",{x,y});
 if(await hit())return;
 const card=page.locator("#spell-palette");
 if(await card.getAttribute("data-entry")==="picking")assert.fail("picking shelf must leave every visible grid point unobstructed");
 if(await card.isVisible()){
  if(await card.getAttribute("data-minimized")!=="true")await page.locator("#spell-minimize").click();
  if(!await hit()){
   const cb=await page.locator("#room-canvas").boundingBox(),pb=await card.boundingBox(),g=await page.locator("#spell-drag").boundingBox();
   const desiredX=x<cb.x+cb.width/2?cb.x+cb.width-pb.width-6:cb.x+6;
   const desiredY=y<cb.y+cb.height/2?cb.y+cb.height-pb.height-6:cb.y+6;
   const vp=page.viewportSize(),gx=g.x+g.width/2,gy=g.y+g.height/2;
   await dragSpell(page,Math.max(1,Math.min(vp.width-1,gx+desiredX-pb.x))-gx,Math.max(1,Math.min(vp.height-1,gy+desiredY-pb.y))-gy,touch);
  }
 }
 // Allow the resized card and browser hit-test tree to settle. The caller
 // still performs exactly one real tap.
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.ok(await hit(),"grid target must be exposed before selecting it");
}

/** Observe the rendered projection, never reconstruct a guessed camera. */
export async function readCamera(page){
 const value=await page.locator("#room-stage").getAttribute("data-camera");
 assert.ok(value,"rendered camera observation");return JSON.parse(value);
}
export async function fullRoom(page){
 if(await page.locator("#room-stage").getAttribute("data-camera-intent")!=="overview")await page.locator("#quick-camera").click();
 assert.equal(await page.locator("#room-stage").getAttribute("data-camera-intent"),"overview");
}
/** Deliberately use Full room when the requested point is outside the view.
 * No injected camera state or direct calls into the game. */
export async function visibleWorldPoint(page,world,allowOverview=true){
 const canvas=page.locator("#room-canvas");
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await canvas.scrollIntoViewIfNeeded();
 let b=await canvas.boundingBox(),camera=await readCamera(page);
 assert.ok(b);
 let p={x:camera.width/2+(world.x-camera.cx)*camera.scale,y:camera.height/2-(world.y-camera.cy)*camera.scale};
 if(allowOverview&&(p.x<1||p.x>camera.width-1||p.y<1||p.y>camera.height-1)){
  await fullRoom(page);await canvas.scrollIntoViewIfNeeded();b=await canvas.boundingBox();camera=await readCamera(page);
  p={x:camera.width/2+(world.x-camera.cx)*camera.scale,y:camera.height/2-(world.y-camera.cy)*camera.scale};
 }
 assert.ok(p.x>=-.001&&p.x<=camera.width+.001&&p.y>=-.001&&p.y<=camera.height+.001,"world point must be visible: "+JSON.stringify({world,camera,p}));
 return {x:b.x+p.x*b.width/camera.width,y:b.y+p.y*b.height/camera.height};
}
