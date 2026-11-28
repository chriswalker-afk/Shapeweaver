# Public Puzzle Workshop — deferred, approved roadmap

Status: agreed concept, deliberately deferred until gameplay UI is accepted. Do not treat the old PR48–54 numbering as reserved; sequence the phases after the in-scene spell editor and any necessary visual follow-up. No workshop functionality is implemented by this planning commit.

## Goal and navigation
A student-friendly, local-first puzzle creator that reuses the proven internal workshop (workshop/model.js, workshop/replay.js, existing engine and validators), not its developer-facing JSON UI. Preserve the four illustrated home actions and 36-level campaign. Add Campaign / My Puzzles within Puzzle Library. My Puzzles has illustrated cards, draft/verified status, spell icons, Create and Import. Keep custom puzzle identity, attempts and results separate from campaign progress, Continue, scores and 108 stars.

## Experience
Build → Configure → Test → Verify → Share.
- Choose a beginner-friendly template or blank room. Large coordinate canvas with illustrated grouped palette, drag/drop, snapping (1, 0.5, 0.1), resize simple shapes, undo/redo, accessible item list and keyboard alternatives.
- Contextual properties panel: exact position/geometry, spell permissions using the existing icons, hinge/external centre placement, per-cast scale range. Advanced mechanisms use visual connections and selected-object lists instead of typed internal IDs. Collapsible trays on compact displays; canvas-first layout.
- Use the normal gameplay HUD, in-scene spell interface and real engine for playtesting. Preserve original authoring geometry separately from transformed attempt. Return to editing; any geometry/rule edit invalidates proof.
- Require actual successful portal completion and an independently replayed solution for verified status and playable export. Verified means a solution exists, not uniqueness or optimality. Recorded creator move count can be a benchmark; don't reveal solution by default.
- Autosave local drafts and verified puzzles, versioned import/export, duplicate/delete and custom play/results. Import must validate room and replay, not trust claimed proof or result. Use file export for backups/sharing across devices/classes. No backend, accounts or publicly submitted library in initial scope.
- Preserve current 2 MB file, 36,000-tick, 4,000-action, 100-item, 48-vertex, bounded finite-coordinate and world-extent limits; schema validation, isolated storage, safe text rendering and bounded replay processing. Ensure malformed inputs can't alter campaign state or freeze UI. Separate developer-only tooling from deliberately published reusable modules.

## Implementation phases (renumber after UI acceptance)
1. Foundation: shared model/validation/replay modules, safe isolated storage and navigation. Keep internal workshop working.
2. Visual editor: palette, placement, selection, snapping, resize, edit history.
3. Mathematical properties: exact coordinate inputs, permissions, centres/hinges and scale limits.
4. Advanced mechanisms: graphical links for gates, plates, mirrors, sockets and deliveries.
5. Integrated playtest: normal game controls and spells, recorded completion, independent verification, return to editing.
6. My Puzzles library: thumbnails, draft/verified states, import/export, duplication/deletion, isolated custom results.
7. Acceptance: security, persistence, responsive and keyboard/touch usability, full campaign and workshop regression, production deployment and physical-device review.

Keep both CI workflows green on each exact PR head before merging; do not weaken the existing campaign checks. Review each rendered interface before expanding scope.
