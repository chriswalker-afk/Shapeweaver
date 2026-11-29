# PR56 — Reward celebrations and results integration

The live completion handler records an official best exactly once and compares
campaign stars before and after the record. Newly crossed milestones satisfy
before < threshold <= after. Stars gained are the difference, not the
attempt's rating. The same PR55 catalogue supplies milestone names, art,
thresholds, eligibility and next reward. No new storage schema, spendable
currency or unlock flag. Existing bests count immediately, but only new
crossings receive celebrations. Restoring a completed results view without a
live delta displays collection progress without old celebrations.

The results screen retains its heading, efficiency rating, all stats,
personal best, ordered formal solution history (including undone moves),
Garden milestone, replay/library/next actions and completion logic. A
full-width inline collection section follows the mathematical summary.
It shows the additional stars, original cosmetic art for each newly earned
reward, and the next milestone (or the complete 108-star collection).
No modal, blocking animation, sound or automatic equipment. Equip now calls
the existing wardrobe's eligibility/persistence method. Keep current leaves
the item unlocked and changes no save data. Both actions resolve in place
with a polite accessible confirmation. Navigating away is always allowed.
The one-shot 480ms reveal is disabled by OS or in-game reduced motion.
Small screens can scroll vertically, with naturally reflowed text/buttons.

Tests: all milestone boundaries and possible 0–3-star gains, real recording,
invalid/practice rejection, no repeat or lower-score rewards, retroactive
progress, persistent and session-only equipment, stale action rejection and
preservation of the existing results history and navigation. The dedicated
browser job uses genuine Level 1 completions in all six responsive layouts,
including a fresh player, existing progress, one- and two-star improvements,
the final 108-star state, Equip now and Keep current, repeat and lower-score
replays, OS and game reduced motion, real screenshot evidence and reload to
wardrobe/gameplay. Previously saved bests are seeded only to establish prior
progress. All original campaign, wardrobe, tutorial, camera and review
regressions remain mandatory. Review the actual evidence before merging.
