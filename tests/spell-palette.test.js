import test from "node:test";
import assert from "node:assert/strict";
import {placeSpellPalette,projectedBounds,createPaletteLayout,clampSpellCard,edgeSpellCard} from "../src/ui/spell-palette.js";
import {createCamera} from "../src/rendering/camera.js";
const view={width:900,height:500},card={width:330,height:124};
test("contextual palette fits above, below or beside selected geometry, never on it",()=>{
 for(const object of [{left:240,right:480,top:300,bottom:320},{left:0,right:120,top:0,bottom:30},{left:10,right:80,top:0,bottom:500},{left:820,right:900,top:0,bottom:500}]){
  const p=placeSpellPalette(view,object,card);assert.ok(p);
  assert.ok(p.x>=10&&p.y>=10&&p.x+card.width<=890&&p.y+card.height<=490);
  assert.ok(p.x+card.width<=object.left||p.x>=object.right||p.y+card.height<=object.top||p.y>=object.bottom);
 }
 assert.equal(placeSpellPalette({width:320,height:138},{left:10,right:310,top:10,bottom:128},card),null);
 assert.equal(placeSpellPalette(view,{left:-400,right:-10,top:20,bottom:80},card),null);
});
test("projected bounds use current camera and uniform coordinates",()=>{
 const camera=createCamera({minX:0,maxX:40,minY:0,maxY:12},1000,500);
 const r=projectedBounds(camera,[[3,3],[15,3],[15,3.5],[3,3.5]]);
 assert.equal(r.right-r.left,12*camera.scale);assert.equal(r.bottom-r.top,.5*camera.scale);
});
test("palette avoids player, exit and image reservations or safely docks",()=>{
 const object={left:300,right:490,top:240,bottom:280},above={left:200,right:480,top:0,bottom:230},below={left:200,right:480,top:290,bottom:500};
 assert.equal(placeSpellPalette(view,object,card,10,[above]).side,"below");
 assert.equal(placeSpellPalette(view,object,card,10,[above,below]).side,"right");
 assert.equal(placeSpellPalette(view,object,card,10,[above,below,{left:490,right:900,top:0,bottom:500},{left:0,right:300,top:0,bottom:500}]),null);
});

function layoutFixture(){
 const attrs={},events=new Map(),palette={hidden:false,offsetWidth:330,offsetHeight:124,style:{},dataset:{},setAttribute(k,v){attrs[k]=v;}};
 const grip={addEventListener(k,v){events.set(k,v)},removeEventListener(k){events.delete(k)},focus(){},setPointerCapture(){}};
 const layout=createPaletteLayout(palette,{}, {grip}),fire=(key,e={})=>events.get(key)?.({preventDefault(){},stopPropagation(){},...e});
 return {attrs,palette,layout,fire,events};
}
const bounds={minX:0,maxX:40,minY:0,maxY:12},object={id:"beam",vertices:[[3,3],[15,3],[15,3.5],[3,3.5]]};
test("in-scene fallback is clamped and never creates a dock",()=>{
 const {attrs,palette,layout}=layoutFixture();palette.offsetWidth=308;palette.offsetHeight=126;
 layout.update(createCamera(bounds,320,138),object);assert.equal(attrs["data-docked"],"false");
 assert.equal(attrs["data-side"],"edge");assert.equal(palette.style.left,"6px");assert.equal(palette.style.top,"6px");
 assert.deepEqual(clampSpellCard({width:320,height:138},{width:308,height:126},{x:999,y:-999}),{x:6,y:6});
 assert.deepEqual(edgeSpellCard(view,card,[{left:0,top:0,right:500,bottom:500}]),{x:564,y:6});
});
test("pointer and keyboard drag preserve position through step changes, clamp on resize and reset on new selection",()=>{
 const {attrs,palette,layout,fire,events}=layoutFixture(),camera=createCamera(bounds,900,500);
 layout.update(camera,object);fire("pointerdown",{pointerId:1,clientX:100,clientY:100,button:0});
 fire("pointermove",{pointerId:2,clientX:900,clientY:900});assert.equal(attrs["data-dragging"],"true");
 fire("pointermove",{pointerId:1,clientX:900,clientY:900});fire("pointerup",{pointerId:1});assert.equal(attrs["data-dragging"],"false");
 assert.equal(attrs["data-manual-position"],"true");assert.equal(palette.style.left,"564px");assert.equal(palette.style.top,"370px");
 palette.offsetHeight=200;palette.dataset.step="centre";layout.update(camera,object);assert.equal(palette.style.left,"564px");assert.equal(palette.style.top,"294px");
 fire("keydown",{code:"ArrowLeft",shiftKey:true});assert.equal(palette.style.left,"532px");
 palette.hidden=true;layout.update(camera,object);palette.hidden=false;layout.update(camera,object);assert.equal(palette.style.left,"532px");
 palette.offsetWidth=308;palette.offsetHeight=126;layout.update(createCamera(bounds,320,138),object);assert.equal(palette.style.left,"6px");assert.equal(palette.style.top,"6px");
 fire("keydown",{code:"Home"});assert.equal(attrs["data-manual-position"],"false");
 layout.update(camera,{...object,id:"another"});assert.equal(attrs["data-manual-position"],"false");layout.destroy();assert.equal(events.size,0);
});
