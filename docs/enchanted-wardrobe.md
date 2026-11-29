# PR55 — The Enchanted Wardrobe
Rewards use the official campaign's existing best-result total (0–108).
Milestones: 3 Crimson Scarf; 6 Crystal Staff; 12 Gatehouse Robes; 24
Enchanted Vine Staff; 36 Firefly Magic; 48 Clockwork Robes; 60 Frostweave
Scarf; 72 Moonstone Staff; 90 Starlight Magic; 108 Master Shapeweaver.
Four starter cosmetics are available at zero. Stars are not spent and a
repeated or lower score never earns more. Existing personal bests count
immediately. Educational content and all puzzles remain available.

The home star counter opens the wardrobe without another adventure card.
Browse four categories; locked items can be tried on, never equipped.
Equip one item in each category; choose a starter to revert. The independent
versioned local wardrobe record holds only IDs. Read/write errors fall back
to session-only, and malformed, wrong-category or unearned IDs are rejected.
The existing best-result storage is never modified by the wardrobe.

17 original registered SVG layers use the established 120 x 168 apprentice
rig. Body and sleeve match, scarf wraps and tails match, staff crystal
origin stays at (104,62); original collision body, walk/jump/climb and
cast timing remain intact. Reduced-motion users retain the outfit in a
static pose. Cosmetic magic adds small warm motes or violet starbursts
alongside the original spell-coloured stream without changing transformation
geometry or semantic colour. The wardrobe preview uses the same renderer,
has Idle/Walk/Cast/Pause controls, stops off-view, and honours reduced motion.
The locked preview is temporary and cannot change the gameplay loadout.

QA: milestones and score improvements, no farming/unknown IDs, backwards
compatibility, local-only persistence, invalid storage, manifest coverage,
registered art and render calls, six responsive browser layouts including
200% text, real keyboard/touch UI, all reward previews, reload and gameplay
loadout, actual first portal completion unlocking the scarf. The dedicated
wardrobe job is required by the existing browser-smoke gate. All existing
36-level, camera, spell review, tutorial and workshop regressions remain.
Inspect actual graphical evidence before merging. PR56 integrates unlock
celebrations, equip-now and next-reward progress on results.

Acceptance fixes: preview-stage ellipse supplies the complete Canvas API
argument list; actual canvas pixel changes and pause stability are checked.
The earned-unlock journey returns from Results through Puzzle Library to
Home before opening the wardrobe; browser errors include stack traces.

Graphical follow-up: the preview caption has its own non-overlapping row;
mobile cards and equipped summaries use a minimum width in rem so 200%
text reflows naturally instead of fragmenting names across narrow columns.
The small-screen wardrobe suppresses redundant version metadata.
