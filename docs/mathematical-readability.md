# PR59 — Mathematical scene readability and adaptive detail

Baseline: accepted PR58 head 7ab07b4e64936ef26ed15497aa76dcdcd63ef465,
production 051b55f15354bf5c337ecfd8e36460e1bb02a012.
Actual spell-review screenshots: Browser QA 46251654695, artifact 15305914478.
Six layouts, all four spells, valid and invalid previews. Baseline review page
heights 768 / 600 / 499 / 896 / 903 / 1665 CSS px (translation Both).

## Visual hierarchy

PR58 kept review controls separate but source and image vertices, angle arcs,
centres and construction labels could still cover each other. PR59 adds a
single deterministic screen-space label queue during mathematical inspection.
Mathematical annotations and cursor labels take priority, followed by tutorial
targets, source/image reference labels, mechanism targets and scenery.
All reference dots and centre markers retain their original projected
positions; labels move independently, using short leader lines and dark
backing. Ruler bands, marker bounds and other placed labels are reserved.
When no fit exists, omit only text; exact mathematical coordinates remain in
the original formal details and are available in close-up views. No solution
coordinates are introduced. The queue uses actual player-entered draft
parameters and existing lesson cues, not authored solution data.

Grid spacing remains an integer 1–2–5 hierarchy aligned with zero, at
adaptive CSS-pixel spacing. Major lines are not redrawn as minor lines.
Measured tick labels reserve space; rulers remain distinct from true axes.
The source is solid, the image dashed with a contrasting under-stroke and
transformation-coloured fill; invalid preview colours remain distinct. Vectors
show signed components including zero; rotation shows actual signed sweep,
centre and angle; enlargement shows exact rays and scale factor; reflection
shows the visible part of the mirror, its equation and correspondence.
The scenery-only background tint and decorative attenuation stop when
inspection ends. Terrain, hazards, mechanism art, player and exit remain
undimmed. No new settings, scoring, physics, save format, camera projection
or level changes.

## Acceptance

- Pure deterministic placement with priority, reserved bands, preserved anchor
  coordinates, deliberate omission in pathological congestion.
- All four rendered guides with signed/zero vectors, 270° clockwise, fractional
  enlargement and diagonal reflection, exact projected reference anchors.
- Existing 48 valid/invalid spell review cases: actual shared label evidence,
  zero label/marker/ruler overlap, formal details, no cast/parameter mutation,
  camera scale equality and restoration of normal scenery.
- Compare actual six-layout PR59 screenshots against exact PR58 baseline
  (including close-ups, enlarged text, invalid drafts and existing lesson cues).
- Existing 144 campaign cases, 16 tutorial journeys, 120 reward previews,
  seven reward results, movement/picking and wardrobe gates unchanged.
  Physical device testing remains separate from browser emulation.
- No merge until both workflows and graphical inspection pass. Verify exact
  hosted HTTPS release after merging.

### Graphical acceptance follow-up
Actual compact translation screenshots showed long vertex leaders behind the vector annotation even though label boxes did not collide. Placement now penalizes leader occlusion and routes blocked connections through visible label corners; no hidden segments are drawn. New deterministic compact-beam and six-layout browser checks cover leader clearance and exact start anchors. All existing acceptance gates remain required.
