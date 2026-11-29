# PR53 — Adaptive camera and playfield composition

Camera intent is distinct from the uniform world-to-screen projection.
Adaptive is the default; Full room remains a one-action overview; manual
panning/zooming and the optional map suspend automatic framing. Resume
adaptive returns to the current player or interaction. Existing Locate
source/image temporarily reframe actual geometry. Reset, undo, return and
resume restore a sensible player camera. Full room remains an explicit
override.

Adaptive movement targets a comfortable CSS-pixel scale (up to 28px/unit
unless the existing overview is larger), constrained by the measured width,
height and the existing zoom cap. A dead zone, velocity look-ahead and
time-based easing filter character motion; reduced motion uses immediate
dead-zone positioning. The camera cannot modify physics or puzzle state.

Selecting an object frames its actual vertices, hinge or fixed centre. A
valid preview frames the actual source, image, attached images and supplied
centre. Where a safe region fits, it reserves space for the existing card;
otherwise the draggable/minimisable overlay and scene dialogue keep their
existing placement rules. No authored solution, hint or tutorial target
enters the camera policy. Point-picking and pointer gestures hold the
projection. Resize preserves CSS scale where feasible and rejects a stale
pointer release rather than choosing a different mathematical coordinate.
The Full room control exposes distant destinations; typed exact input and
existing snap options remain available. Cast framing holds the actual
source/image view, returning to adaptive movement after the animation.
A manual override remains deliberate.

The optional room map uses current terrain, objects, portal, player and
visible camera rectangle. It lives in existing Settings, not over the
mathematical grid. Tap a map location to reframe, or use the existing
keyboard-accessible pan and zoom buttons. Portrait composition removes
unnecessary dialogue minimum height and allocates a larger local canvas.
Very narrow or short screens can still require vertical page scrolling;
the world is never stretched to fill it.

QA: pure camera scale/round-trip, dead zone, preview geometry, resize,
manual intent and freeze tests; focused six-layout browser QA of adaptive
versus full room, physical movement, all three snap intervals and map
navigation. Existing direct-object and graphical journeys use the actual
read-only camera projection instead of guessing overview coordinates.
Gatehouse and Garden full portal journeys, all 36 campaign levels, motion,
workshop and release integrity remain required. Inspect actual screenshots
and compare the reported CSS-pixel scale against PR52 before merging.

The focused camera journey jumps onto the solid initial beam, then uses Return
before editing. It also captures normal-motion follow samples and expanded /
minimised review states. The dedicated adaptive job runs alongside the other
browser jobs, and the existing required browser-smoke gate requires its success.
