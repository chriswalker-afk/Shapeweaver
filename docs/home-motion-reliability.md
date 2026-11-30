# PR65 — Home animation accessibility and reliability

Base: verified PR64 production b4cf45ff4a60b98c10c766728df5cdce5b141779.
Public Puzzle Workshop foundation is deferred to PR66.

The PR64 runtime did not remove the home animation. Its PR39/40 controller
hid the only playback button whenever the OS/browser requested reduced
motion, the stored game preference requested reduced motion, or the
viewport met the compact rule. Switching game motion back to system
cannot override an OS/browser preference, and resizing may hide the
showcase. The user's particular browser state was not directly observed.

## Behavior
- Retain the existing four exact spell examples, 24-second cycle, 30 Hz
  write budget, menu cards, art and nonintercepting decorative projection.
- Home always offers a visible status, context-appropriate Show/Play/Pause
  magic control and Game motion preference (system/reduced). All hide away
  from home. One shared preference instance preserves sound and existing
  local storage format; the room cannot reapply a stale copy.
- Respect device/app reduced motion by default: complete static diagram.
  Only deliberate Play magic can opt into the decorative SVG on this home
  session. The visible status explains that device/app reduction remains
  in effect elsewhere. No saved override, no automatic opt-in and no
  global CSS override (fireflies and gameplay effects remain reduced).
  New device/app preference change revokes opt-in; reload resets it.
- Compact view initially preserves the accepted layout. Show magic opens
  a small separate in-flow scene above the cards; Hide magic restores the
  old layout. Under reduced motion Show reveals a static diagram first.
  The menu remains accessible with ordinary scrolling. High text zoom
  retains a real minimum scene height rather than collapsing the projection.
- Manual pause persists across navigation, with an obvious Play action.
  Stop away from home/in background; resume on page visibility, pageshow
  and focus, without elapsed hidden-time catch-up or duplicate frames.
  Unavailable RAF shows a truthful static status.
- Keep focus on the still-visible control when viewport/system preferences
  change; return focus to Show after Hide. No fifth primary action.

## Acceptance
Retain 424 inherited unit/integration checks, all 14 browser jobs including
35 Practice Room journeys/96 casts, 144 campaign, 16 tutorials, 120 wardrobe,
7 rewards, 48 reviews, 30 handles, 24 editable reviews, 54 feedback journeys.
Update obsolete hidden-button expectations to require visible actionable
status while retaining static/no-frame accessibility checks, exact geometry,
pointer transparency, card bounds and mutation limits. Add unit coverage
for home-only opt-in, new preference changes, shared instance, compact
reveal, lifecycle, unsupported RAF. Required actual browser playback
without fake clock across eight layouts incl compact, landscape, enlarged
text, all four spells in a complete real cycle, navigation, keyboard/touch,
shared preference both directions and explicit override not persisted.
Inspect actual screenshot archive against PR64 accepted home evidence.
Open focused PR, merge only after full CI and actual graphical acceptance.

### First acceptance follow-up
Scaffold 46337333285 passed. The initial Browser QA run 46337333328 passed 13 home layout/progress cases, motion lifecycle, all four campaign shards and the first three real playback journeys. Portrait playback reached system reduced state but the old more-specific header selector allowed a 36px touch control after media emulation changed the pointer mode. Actual archive 15340372734 compared with PR64 15336022144: intended header changes, no scene/menu overlap, portrait touch-target defect. Enforce 44px touch targets on coarse-pointer or phone/tablet-width layouts regardless of emulation; grow the enlarged-text scene enough for the projection. Restore focus if Hide magic disappears on resize; test that explicit playback does not override CSS fireflies. No relaxed thresholds.
