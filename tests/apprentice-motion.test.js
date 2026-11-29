import test from "node:test";
import assert from "node:assert/strict";
import {createApprenticeMotion,advanceApprenticeMotion,interpolateApprentice,apprenticePose,staffTipLocal,STRIDE_LENGTH} from "../src/rendering/apprentice-motion.js";
import {staffMagicGeometry,SPELL_COLOURS} from "../src/rendering/cast-effects.js";
import {APPRENTICE_LAYERS} from "../src/rendering/apprentice-art.js";
import {readFile} from "node:fs/promises";
const ground={x:3,y:3,vx:7.2,vy:0,grounded:true,climbing:false,facing:1};
test("walk has alternating contact and swing, planted soles and bent knees",()=>{
 const poses=Array.from({length:40},(_,i)=>apprenticePose(ground,{phase:i/40*Math.PI*2,stride:1,landing:0}));
 assert.ok(poses.every(p=>p.mode==="walk"&&p.legs.some(l=>Math.abs(l.ankle.y-149)<1e-8)));
 for(const index of [0,1]){
  const legs=poses.map(p=>p.legs[index]);
  assert.ok(Math.max(...legs.map(l=>l.ankle.x))-Math.min(...legs.map(l=>l.ankle.x))>35);
  assert.ok(legs.some(l=>l.ankle.y<137));assert.ok(legs.every(l=>l.ankle.y<=149));
  assert.ok(legs.some(l=>Math.abs(l.knee.x-(l.hip.x+l.ankle.x)/2)>5));
 }
 assert.notEqual(poses[3].staff,poses[23].staff);
 assert.equal(apprenticePose({...ground,facing:-1},{phase:1,stride:1,landing:0}).facing,-1);
});
test("distance-driven gait accelerates, decelerates and separates climbing, takeoff, fall and landing",()=>{
 const initial=createApprenticeMotion();
 let state=initial,p=ground;
 for(let i=0;i<120;i++){const n={...p,x:p.x+7.2/120};state=advanceApprenticeMotion(state,p,n,1/120);p=n;}
 assert.ok(Math.abs(state.phase-7.2*2*Math.PI/STRIDE_LENGTH)<1e-6);assert.equal(state.stride,1);
 const airborne={...p,grounded:false,vy:11};
 const rise=apprenticePose(airborne,state),fall=apprenticePose({...airborne,vy:-10},state);
 assert.equal(rise.mode,"jump-rise");assert.equal(fall.mode,"jump-fall");assert.notDeepEqual(rise.legs,fall.legs);
 state=advanceApprenticeMotion(state,airborne,{...p,vx:0},1/120);
 assert.equal(apprenticePose(p,state).mode,"land");
 for(let i=0;i<30;i++)state=advanceApprenticeMotion(state,{...p,vx:0},{...p,vx:0},1/120);
 assert.equal(apprenticePose({...p,vx:0},state).mode,"idle");
 assert.equal(apprenticePose({...ground,climbing:true},state).mode,"climb");
});
test("render interpolation is bounded, immutable and snaps after discontinuities",()=>{
 const before={...ground,x:4,y:3},after={...ground,x:4.06,y:3.1},m=createApprenticeMotion(),n={phase:1,stride:.5,landing:0};
 const result=interpolateApprentice(before,after,m,n,.5);
 assert.ok(Math.abs(result.player.x-4.03)<1e-8);assert.equal(result.motion.phase,.5);
 assert.equal(after.x,4.06);assert.equal(m.stride,0);
 assert.equal(interpolateApprentice(before,{...after,event:"respawn"},m,n,0).player.x,4.06);
 assert.equal(interpolateApprentice(before,after,m,n,9).player.x,after.x);
});
test("cast pose faces target and moves actual staff tip; magic is bounded and deterministic",()=>{
 const idle=apprenticePose(ground),cast=apprenticePose(ground,createApprenticeMotion(),{targetX:0,progress:.5});
 assert.equal(cast.mode,"cast");assert.equal(cast.facing,-1);assert.ok(cast.staff>.8);assert.notDeepEqual(staffTipLocal(cast),staffTipLocal(idle));
 for(const type of Object.keys(SPELL_COLOURS)){
  const tip={x:20,y:50},target={x:180,y:80},g=staffMagicGeometry(tip,target,.5);
  assert.deepEqual(g,staffMagicGeometry(tip,target,.5));assert.ok(g.particles.length<=14&&g.particles.length>0);
  assert.deepEqual(g.head,target);assert.ok(g.particles.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.alpha>=0&&p.alpha<=1));
  assert.equal(staffMagicGeometry(tip,target,0).energy,0);
 }
});
test("articulated SVG layers are original, local, aligned and manifest-listed",async()=>{
 const manifest=JSON.parse(await readFile(new URL("../assets/manifest.json",import.meta.url),"utf8"));
 for(const path of Object.values(APPRENTICE_LAYERS)){
  const svg=await readFile(new URL("../assets/"+path,import.meta.url),"utf8");
  assert.match(svg,/viewBox="0 0 120 168"/);assert.doesNotMatch(svg,/<(?:script|image|foreignObject|animate)\b|\bon\w+=|href=["']https?:/i);
  assert.ok(manifest.assets.find(x=>x.path===path)?.provenance.includes("PR49"));
 }
});
