# PR60 — Compact graphical spell entry

Baseline: exact accepted PR59 head 2eafcc54a5d0e946b0c5227070333a239d43f218,
production 8984154d3458a4afba8db2ce0d906ac267581a79.
Actual graphical-spell artifact 15307601373, Browser QA 46253896494.
Centre-entry PNG heights (desktop / small desktop / landscape / portrait /
compact / 200% text): 768 / 600 / 401 / 844 / 746 / 1256 CSS px. In
compact and 200% text screenshots the floating editor covers the geometry
and clips controls; page height alone is not a useful readability measure.

## Interaction
- Four-icon selection palette stays in-scene, retaining drag/minimise.
- Roomy typed entry stays draggable. Short-wide entry uses a lateral
  shelf; narrow or enlarged-text entry uses a full-width shelf below the
  scene. No nested scrolling for these shelves.
- All graphical picking uses the same card in a separate shelf. Keep
  the existing snap selector, cancel button, and a Full room toggle
  plus the actual task instruction. Typed inputs, next, back and cast
  controls are hidden until the pick finishes or is cancelled.
- Cancel (button or Escape) leaves exact draft values and current step
  untouched and restores focus to the pick control. Successful picking
  advances the original step and focuses its heading or review feedback.
  The selected axis remains visible in the instruction; vertical/horizontal
  choices and linked/diagonal mirrors remain in the preceding mirror step.
- Compact entry/picking uses the apprentice action with the original
  optional explanation disclosure; no tutorial content or hint policy changes.
- Review uses the original PR58 dock and PR59 renderer. No new cast controls,
  mathematical defaults, moves, or preview/geometry state.
- Scroll only on meaningful activity/step transitions; keep user scrolling
  and live camera movement independent. Do not shrink text to fit.

## Acceptance
Existing graphical spell QA now captures all 24 picking states and asserts
zero canvas overlap, a single card/form, accessible 44px controls, no nested
overflow, camera toggle without cast, draft retention, cancel focus,
all four exact graphical/numeric paths, desktop drag and existing tutorial
completion. Existing direct-selection touch drag and all other suites remain.
Compare actual six-layout screenshots to the baseline rather than treating
page height as proof of readability. Require 48 spell reviews with PR59
leader clearance, 144 campaign cases, 16 tutorial journeys, 120 wardrobe
previews and seven rewards; both workflows and visual acceptance before merge.

### Final graphical acceptance follow-up
The first 24 picking captures showed the horizontal-mirror tutorial directing the player to a temporarily hidden back arrow. The cue now highlights Cancel pick while armed, then the back arrow when the editor returns. Browser evidence now includes both mirror orientations, exact cancelled drafts, and viewport captures verifying that the restored focused pick control is actually reachable without additional scrolling. This changes only the interaction cue, not the mathematical lesson or solution.

### Orientation-specific typed example
Visual inspection of artifact 15309620909 at head 0cf6b110156ab3bccc67c08ca0c31e340d2733b0 found that the restored horizontal mirror editor still displayed the vertical example `e.g. x = 5`. The line-step placeholder now follows the chosen axis (`x = 5` or `y = 5`). The six-layout browser test checks both examples after cancellation. The change is presentation-only; no mirror values, camera behaviour, tutorial answers or focus logic change. Require both workflows and renewed actual screenshot inspection at the new head before merge.
