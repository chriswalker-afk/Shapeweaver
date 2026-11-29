# PR50 — Apprentice-led Gatehouse tutorials

Levels 1–4 now teach a worked transformation using the apprentice's existing artwork and a numbered, first-person dialogue in the fixed-height stage guide. The text follows actual interaction state: select the prop, choose the spell, enter each parameter in the order of the in-scene editor, check the preview, apply, and travel. It gives both graphical and exact-entry instructions, mathematical reasons and explicit movement controls.

| Level | Worked example |
| --- | --- |
| Across the Brook | A (3, 3) to A′ (15, 3); vector (12, 0) |
| The Stubborn Gate | Centre H (14, 8), 90°, anticlockwise |
| A Little Cheesy | Centre B (25, 3), factor 3 (9 ÷ 3) |
| The Missing Barrel | Vertical line x = 15 (midpoint of 3 and 27) |

The script observes editor/room/player state rather than advancing on a timer. It handles cancelled picks, back, minimised card, rejected and non-useful previews, equivalent usable arrangements, casts, undo/reset, resumed attempts and physical travel milestones. The barrel lesson gives separate approach, first jump, landing, second jump and portal instructions. It does not auto-enter or apply answers, block experimentation, award extra moves or change puzzles or physics. Guide off remains available in Settings; independent campaign rooms and practice retain their existing guidance policy. The optional five-stage hint panel remains separate, but the first four lessons intentionally reveal the worked example when guidance is on.

Verification: pure dialogue regressions for all four spells and live correction, and existing graphical production browser journeys with new dialogue assertions at each editor step, across six layouts including touch and text zoom. Visual review is still required on the generated screenshots.

Acceptance fixes: explicitly redraw the settled interpolation frame; give exact labels for horizontal and vertical input, guide the brook jump and barrel landing, update obsolete UI wording assertions, and test Level 1 through real fixed-step movement in normal and reduced motion.

Focused Gatehouse browser acceptance follows all four lessons from selection through actual movement to the three-star results screen on desktop and portrait, using real touch picks in portrait and real keyboard movement. Observed player milestones are read-only. Portrait dialogue has a fixed taller rail to display several lines of mathematical text without resizing the playfield between steps.
