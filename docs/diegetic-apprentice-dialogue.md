# PR51 — Diegetic apprentice dialogue

The four Gatehouse lessons now render a warm storybook speech bubble inside
the scene instead of the old toolbar rail. The same PR50 action-driven
controller remains authoritative. Each presentation separates the
apprentice's story, the next concrete instruction and the mathematical
reasoning, deriving coordinate, angle, scale and mirror values from the
current worked situation (including legal corrective casts).

- Floating: CSS-pixel sizing, current interpolated actor head projection,
  camera-aware candidate positions, collision checks against actor, object,
  ghost, mathematical target, exit, traversal path and draggable editor.
  A real speech tail connects to a visible actor; a long magical leader
  replaces an obstructive wedge. An offscreen actor never receives a false tail.
- Compact: a portrait-led, parchment scene margin, not a HUD help rail. The
  measured canvas remains a separate track. A speech marker follows the
  visible actor. Text remains readable and scrollable at enlarged root sizes.
  Floating placement that cannot fit safely latches the dock for the
  room/viewport, avoiding oscillating layout as the spell editor changes.
- Cues: exact object outlines, coordinate markers, mirror lines and relevant
  existing controls. They are read-only and never fill fields or cast.
- Hide / Show tutorial preserves lesson, geometry, moves and settings.
  Hint panel remains optional. Normal levels retain the existing small
  independent-puzzle guide. Movement, physics, scoring, geometry and saved
  progress remain unchanged.

Acceptance: pure geometry and presentation tests; existing six-layout
graphical spell QA now checks speech location, font size, canvas protection,
hide/restore, cue progression and independent levels. Existing two-layout
complete tutorial journey still completes all four rooms through actual
input, with screenshots and three-star results. Full campaign, motion,
HUD, workshop, build and deployment checks remain mandatory.

Design limitation: compact and collision-constrained screens use a reserved
scene margin rather than pretending there is room for a large floating
bubble. The margin may make the page vertically scroll on very small
landscape screens or at enlarged text sizes. The guide can be dismissed
without resetting the attempt.


## Graphical acceptance correction

The first passing browser artifacts exposed cropped dialogue on portrait and at enlarged text. The scene margin now has a stable minimum height, but grows naturally for longer instructions. All copy is shown without an internal scroll region. The duplicate toolbar Hide tutorial button is removed while the parchment is open; Show tutorial is available when dismissed. Shortened opening lines preserve the narrative, while translation explicitly teaches coordinate subtraction. The graphical and full-journey tests assert that all instructional lines fit inside the dialogue, including text zoom. On short viewports the page may scroll vertically rather than crop the mathematics.
