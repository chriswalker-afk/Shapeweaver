import test from "node:test";
import assert from "node:assert/strict";
import {placeSpellPalette,projectedBounds,createPaletteLayout} from "../src/ui/spell-palette.js";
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
test("dock fallback is stable for the selection and resets on another selection or width",()=>{
 const attrs={},palette={hidden:false,offsetWidth:330,offsetHeight:124,style:{},setAttribute(k,v){attrs[k]=v;}},field={offsetLeft:0,offsetTop:40};
 const layout=createPaletteLayout(palette,field),bounds={minX:0,maxX:40,minY:0,maxY:12};
 const object={id:"beam",vertices:[[3,3],[15,3],[15,3.5],[3,3.5]]};
 layout.update(createCamera(bounds,390,500),object);assert.equal(attrs["data-docked"],"true");
 layout.update(createCamera(bounds,900,500),object);assert.equal(attrs["data-docked"],"false");assert.match(palette.style.top,/px$/);
 const huge={id:"wall",vertices:[[0,0],[40,0],[40,12],[0,12]]};
 layout.update(createCamera(bounds,900,138),huge);assert.equal(attrs["data-docked"],"true");
 layout.update(createCamera(bounds,900,800),huge);assert.equal(attrs["data-docked"],"true");
 layout.update(createCamera(bounds,900,800),object);assert.equal(attrs["data-docked"],"false");
});

test("palette avoids player, exit and image reservations or safely docks",()=>{
 const object={left:300,right:490,top:240,bottom:280},above={left:200,right:480,top:0,bottom:230},below={left:200,right:480,top:290,bottom:500};
 assert.equal(placeSpellPalette(view,object,card,10,[above]).side,"below");
 assert.equal(placeSpellPalette(view,object,card,10,[above,below]).side,"right");
 assert.equal(placeSpellPalette(view,object,card,10,[above,below,{left:490,right:900,top:0,bottom:500},{left:0,right:300,top:0,bottom:500}]),null);
});
test("temporarily hiding palette during picking retains the existing dock",()=>{
 const attrs={},palette={hidden:false,offsetWidth:330,offsetHeight:124,style:{},setAttribute(k,v){attrs[k]=v;}},field={offsetLeft:0,offsetTop:40};
 const layout=createPaletteLayout(palette,field),bounds={minX:0,maxX:40,minY:0,maxY:12},object={id:"beam",vertices:[[3,3],[15,3],[15,3.5],[3,3.5]]};
 layout.update(createCamera(bounds,900,138),object);assert.equal(attrs["data-docked"],"true");
 palette.hidden=true;layout.update(createCamera(bounds,900,800),object);
 palette.hidden=false;layout.update(createCamera(bounds,900,800),object);assert.equal(attrs["data-docked"],"true");
 layout.reset();layout.update(createCamera(bounds,900,800),object);assert.equal(attrs["data-docked"],"false");
});
