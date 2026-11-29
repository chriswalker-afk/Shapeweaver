# PR49 — Character animation and gameplay focus

## Scope
Retain the existing purple-hooded apprentice and verified deterministic 120 Hz physics. Replace the static image rock/stretch with separately registered original body, scarf and staff layers, two articulated legs, alternating grounded contact and lifted swing, velocity-driven gait blend, separate ascending/descending jump, landing recovery and ladder poses. Interpolate displayed position and gait between fixed simulation ticks; snap on recovery, reset, route change, undo and pause/resume. No collision shape, acceleration, gravity, jump, checkpoint, scoring, level data or transformation timing changes.

The staff turns toward the selected object only in the rendered casting pose. A restrained, deterministic spell-coloured thread and up to 14 sparks originate at the transformed staff crystal and follow the current animated object centre. Keep the existing geometric ghost, reflection flash and object aura. These effects are cosmetic, not another mathematical construction path. Reduced-motion retains static art and existing instantaneous cast.

Pointer-activated room buttons return focus to the canvas if the button still owns focus. Native keyboard button activation, typed coordinates, select controls, drag grip, gamepad controls and modal focus stay intact. Space must jump without retoggling Grid after mouse activation. No new toolbar mode.

## Acceptance
Pure tests cover alternating contact and swing, knee bend, distance-driven gait, ascent/fall/landing, interpolation and discontinuities, layer provenance and bounded staff particles. HUD browser tests exercise Space after pointer activation of Grid/Close-up and preserve keyboard-activated movement controls. A normal-motion browser journey checks actual rendered movement/casts plus reduced-motion and captures frames. Full 144-case campaign, release integrity, graphical spell, direct touch and workshop gates remain mandatory. Real-device animation fluidity and visual evaluation are required after CI.
