# PR52 — Fading apprentice scaffolding

The Enchanted Gardens retain all original levels, transformations, physics,
efficiency thresholds and flexible cast order. PR51's parchment presentation
now has four explicit automatic policies:

- 5 Guided application: cue the beam and its translation; remind of coordinate
  subtraction. Ask which spell would swing the gate; no exact vector, angle,
  direction or centre is supplied.
- 6 Prompted reasoning: cue the relevant prop, explain the weight-operated
  plate and spring mushroom, and ask students to reason about the image.
  Mathematical methods are reminders after the player chooses a spell.
- 7 Strategic prompts: describe the reachable route and ladder mechanism;
  no object/coordinate/spell cue. Teach jumping to the step and using Up/W.
- 8 Independent application: goal and light encouragement only, with movement
  coaching once the taught route is built. The results screen marks the
  transition to independent problem solving.

Automatic dialogue never reads the worked answer, raw parameters or reasoning
from the hint engine. Legal previews prompt the learner to judge their own
image; invalid previews relay the actual engine feedback. The dialogue
observes both obstacles and accepts the reverse order. Readiness recognises
the taught route, not every possible geometry; no dialogue blocks a cast,
movement, alternative solution or completion.

Ask apprentice opens the existing five-stage hint ladder inside the parchment.
Hints can be requested even when the automatic guide is off. Previous, Next,
explicit Show worked solution and Close reuse the existing hint controller;
no additional costs, storage changes or duplicate hint content. Hints reset
on cast/undo/recovery/reset and resume from live geometry. Gatehouse and
Levels 9–36 keep their existing hint presentation. New movement cues depend
on actual player state, including barrel traversal, spring cap, ladder
catch/climb/exit and intermediate platform jumps. Keyboard and touch labels
are explicit.

Acceptance: pure policies, no-answer invariants, explicit hint stages, both
cast orders, all eight deterministic traversals, UI regressions, a six-layout
Garden browser review, and eight real desktop/portrait portal completions
with two casts. Capture actual screenshots before merging. Full CI and
exact hosted release verification remain required.
