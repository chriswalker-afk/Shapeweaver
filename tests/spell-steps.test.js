import test from "node:test";
import assert from "node:assert/strict";
import {spellSteps,firstSpellStep,nextSpellStep,previousSpellStep,stepFields,validSpellStep} from "../src/ui/spell-steps.js";
test("four progressive spell sequences are reversible and expose only the current mathematical inputs",()=>{
 for(const [type,steps] of Object.entries({translate:["vector"],rotate:["centre","angle","direction"],enlarge:["centre","factor"],reflect:["mirror","line"]})){
  assert.deepEqual(spellSteps(type),steps);assert.equal(firstSpellStep(type),steps[0]);
  for(let i=0;i<steps.length;i++){assert.equal(nextSpellStep(type,steps[i]),steps[i+1]??"review");assert.equal(previousSpellStep(type,steps[i]),steps[i-1]??"choose");}
  assert.equal(previousSpellStep(type,"review"),steps.at(-1));
 }
 assert.deepEqual(spellSteps("reflect",false),["mirror"]);assert.equal(nextSpellStep("reflect","mirror",false),"review");assert.equal(previousSpellStep("reflect","review",false),"mirror");
 assert.deepEqual(stepFields("centre"),["cx","cy"]);assert.deepEqual(stepFields("factor"),["factor"]);assert.deepEqual(stepFields("review"),[]);
});
test("partial mathematical fields use the same strict parser; zero, fractions and valid angles are not confused with missing values",()=>{
 assert.ok(validSpellStep("translate","vector",{dx:"−2.5",dy:"0"}));assert.equal(validSpellStep("translate","vector",{dx:"2",dy:""}),false);
 assert.ok(validSpellStep("rotate","centre",{cx:"0",cy:"-1.5"}));assert.equal(validSpellStep("rotate","centre",{cx:"",cy:"0"}),false);
 assert.ok(validSpellStep("rotate","angle",{angle:"270"}));assert.equal(validSpellStep("rotate","angle",{angle:"45"}),false);
 assert.ok(validSpellStep("rotate","direction",{direction:"anticlockwise"}));assert.equal(validSpellStep("rotate","direction",{direction:""}),false);
 assert.ok(validSpellStep("enlarge","factor",{factor:"2/3"}));assert.equal(validSpellStep("enlarge","factor",{factor:"1/0"}),false);assert.equal(validSpellStep("enlarge","factor",{factor:"-1"}),false);
 for(const line of ["x = -2.5","y=0","y=x","y=-x"])assert.ok(validSpellStep("reflect","mirror",{line}));assert.equal(validSpellStep("reflect","line",{line:"y=2x"}),false);
});
