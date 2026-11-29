# PR58 — Compact viewport composition and review flow

Baseline: PR57 exact production SHA 32dc9847c0a337385483cb0eb1ffd07eecd41424.
Browser QA 46247120946, spell review artifact 15304651145. Actual valid
translation Both screenshots (CSS pixel heights at DPR 1):

| Layout | Viewport | Page | Canvas |
|---|---:|---:|---:|
| Desktop | 1366 x 768 | 768 | 264 |
| Small desktop | 1024 x 600 | 691 | 190 |
| Landscape | 844 x 390 | 713 | 190 |
| Portrait | 390 x 844 | 997 | 245 |
| Compact | 320 x 568 | 1049 | 190 |
| 200% text | 390 x 844 | 1923 | 288 |

Measured responsive composition: roomy, compact, short-wide (at least
700 CSS px, at most 650 tall, ordinary text <=20px and adequate width in em).
Keep one authoritative scene, palette, inspector, review shelf, and controls.
On short-wide screens quick tools join the HUD and the review takes its own
lateral grid track, leaving the measured mathematical canvas unobstructed.
This trades some horizontal world extent for simultaneous primary actions;
Both/Source/Image/Full room and uniform scale remain available. Portrait and
large text use natural vertical reflow rather than shrink fonts or overlay
the preview. Moving, editing, picking, review and casting are presentation
states only. Movement remains available during inspection, as before; the
gamepad is unavailable only when the existing physics input is unavailable.

During compact review the apprentice's current actionable instruction stays
visible; Explanation opens the original story and detail. Explicit hints
are never collapsed. Restore normal full dialogue when leaving review.
Scroll only on entering/leaving review/casting, showing canvas and actions
together when they fit, otherwise the start of the region. Do not scroll
from physics ticks, camera pan or live validation. Preserve focus and
original accessible camera controls and draggable editor.

Wardrobe on <=650px: Browse and Try on show one pane at a time. Selecting
any item opens try-on; Back to item restores the selected tile and focus.
Locked preview, filters, current outfit and persistence are unchanged.
Hidden previews do not animate. Results use a native expandable
mathematical history, expanded by default on roomy desktop and collapsed
on compact layouts, with a cast count. The same navigation moves above
history on compact screens. Reward reveals, mathematical summaries, saved
bests, all formal history (including undone moves) and next milestones
remain accessible. No modifications to scoring, physics, camera projection,
levels, rewards, or any save schema.

Acceptance extends the existing six-layout 48 valid/invalid review suite:
record page height, canvas width/height, primary action union and zero
overlap; compare actual PR57 baseline, check review re-entry scroll,
explanation disclosure, unchanged draft and equal scale. Verify actual
screenshots before merge. Existing 144 campaign cases, 16 tutorial
completions, 120 wardrobe previews, 14 gameplay outfits, seven rewards
journeys, motion, camera, workshop and exact deployment gates remain.
Physical-device tests still required separately from browser emulation.
