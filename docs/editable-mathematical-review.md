# PR62 — Editable mathematical review

Accepted base: PR61 production e7d7715e1e9f7f489e13b64711f2b9f8fc4c1a6e
(HTTPS verification, Pages run 46266089311). Baseline actual screenshots:
15312216241 (132 handles), 15311816310 (71 reviews), 15311708232
(147 graphical entry states). Reuse the PR61 acceptance record in #61.

## Interaction and invariants
- The review shelf shows editable vector, angle, direction, centre, factor
  and mirror chips. They reveal only the matching original form fields,
  not a duplicate form or second source of truth. Vector and centre are
  paired mathematical parameters; each component is editable.
- The editor replaces the review chips and temporarily collapses secondary
  view/details controls. The scene, exact source/image geometry and
  feedback remain visible. Done confirms a parseable draft; an invalid
  geometric path can still be confirmed and revised. Missing or malformed
  parameters remove stale ghost geometry and block Done and Apply.
- Cancel/Escape restore the exact raw entry strings and originating chip
  focus. Apply cannot run while editing. Enter submits Done, never a cast.
  Changing a mirror orientation sets the equation prefix or an exact
  diagonal, without guessing an intercept. Other raw fields are retained.
- A correctly entered fixed hinge, pivot, external centre or linked mirror
  is locked. Previously rejected constrained parameters can be corrected,
  but Done will not confirm another off-mechanism value. Mirror-slider
  vertical component remains zero. The original validators remain final
  authority, including scale limits and collision/path checks.
- Session-local raw history starts at the first reviewed draft. Completed
  drag, keyboard nudge, confirmed typed edit, or completed fallback Revise
  adds one transaction only if values changed. No intermediate frame is
  recorded. Cancelled/no-op edits never add history. Undo restores the
  previous raw draft; Reset preview restores the original and clears
  history. Different object/spell, close, actual cast or room reset clears
  the session. Existing gameplay Undo is independent.
- PR61 exact handles preserve spelling of numerically unchanged components
  and retain scale-factor fractions. No preview edit changes a move,
  geometry, puzzle solution, score or tutorial scaffold. During targeted
  entry, keyboard/pointer gameplay and handle edits cannot compete.

## Acceptance
Retain all 405 PR61 unit/integration tests (including exact unmodified raw
value assertion), 144 campaign cases, 16 tutorial journeys, 120 wardrobe
previews, seven reward journeys, 48 spell reviews, 30 handle journeys,
all established layout, label and leader-clearance gates. Add mandatory
24 six-layout editable review journeys, plus constrained centre/mirror/
slider checks. Use actual pointer/touch drag after typed entry, invalid
and incomplete feedback, fraction preservation, orientation, cancelled
and completed edits, undo/reset, focus and one real cast per layout.
Capture actual before/incomplete/live/committed history and lock evidence.
Compare new screenshot archives with the exact accepted PR61 artifacts
before merging. PR63 remains constructive transformation feedback.

### First acceptance follow-up
At 719eff8, Scaffold CI 46266873603 passed all 410 tests and the inherited
30-handle journey job passed. Browser QA 46266873555 found a six-pixel
landscape height regression (artifact 15312597383) and a landscape Undo
edit tap after a drag that did not update the draft (artifact 15312019457,
nine completed journeys). Preserve the old height budget by reducing
spacing only, not 44px hit targets. The browser journey exposes and checks
the actual Undo target after the drag changes layout, taps once and waits
for the corresponding history transition. Do not treat this as accepted
until the real touch journey passes. Targeted editor reads only its own
fields even if a hidden value changes unexpectedly; Enter confirms Done.
Gatehouse cues now mention editing the values without adding answer cues.

At 3a9c171, the inherited spell-review job passed the compact layout budget, and the new Enter journey revealed a late change event on the field as the editor closed (artifact 15312835793). Complete the typed draft transaction and focus transfer atomically; ignore unchanged late notifications, but retain invalidation for a genuine external raw-field edit. The unit regression now distinguishes those two cases. Require a fresh exact-head browser run.

### Touch-history acceptance follow-up
The exact ca2c63e run (46267547155) completed every inherited job but the new journey still failed at landscape rotation Undo after a captured drag (artifact 15312424804). Actual screenshot shows a visible, enabled Undo edit and the rejected dragged draft. Shapeweaver already avoids Chromium's occasionally omitted post-drag compatibility click for canvas taps. Use the same physical primary-pointer down/up approach for preview history buttons, keeping mouse/keyboard native. Reject moved, cancelled, multi-pointer and off-target taps; consume the corresponding compatibility click at document capture even if layout changes. The real touch test still taps once, checks trusted pointer release, exact history transition and raw values; logs event trace on failure. No merge until exact-head CI and final screenshot inspection.

The genuine touch-history correction at 609207c passed the formerly failing landscape rotation, all portrait journeys, and compact translation (17 completed, artifact 15332531873). The compact rotation live typed review exposed a blocked leader E in dense source/image/socket geometry. Retain the no-blocked-leader assertion. The renderer now tries the established nearest route first, then alternate label edges and tighter clearance-preserving graph corners; if needed, relocates a label without covering any visible route. Only where all alternatives fail may text be omitted (explicit leader-clearance reason, exact marker remains). New label tests cover alternative approaches and crowded mathematical anchors. No preview geometry or camera rule changes.

### Final screenshot evidence follow-up
At c4a516b the 415 tests and 24 editable review journeys passed; all 30 inherited handle and 48 review journeys passed. The compact rotation label E is visibly relocated with its unobstructed leader. Two 200%-text full-page screenshots (rotation and enlargement live edit) contained a blank lower editor region although Done was hit-tested and successfully activated later. Before acceptance, additionally expose the entire enlarged live editor in the real viewport, assert each control and feedback hit point is visible, and capture actual viewport screenshots as well as full-page evidence. This is an evidence-only change; no game code changes from c4a516b. Inspect actual rendered controls, not just DOM geometry.
