# One loading circle, and everything ready before the title

## Why
Owner, 30 December 2026, about the published build 132: "The loading before the title is very jerky, maybe start with a pre-pre-loading so we always have all assets in memory. The start after selecting a character again has the awful progress 0->52%->100% (and instantly in). We wanted a circle in which different glitch overlays [take turns]."

Measured on that build, graphics card, first visit: after the choice of a character the number stood at 52 for 9.0 seconds; the page froze for 1.8, 1.9 and 4.1 seconds in that time, so nothing on it could move. The number was a constant in the code.

## What Changes
- A framed countdown and the original dial before the title. A radial display for travel. A ring fills around it, the number stands in its middle, and the 14 glitch variants take turns inside.
- It is drawn in a worker, so it moves evenly while the page builds and compiles.
- The number follows the steps of the work, each with the share of time it took last time on this device. It never leaps and never claims a step that is not done.
- Before the title the game downloads and unpacks what the first places need, then builds, compiles and draws the first place once, unseen. The start finds all of it ready.
- At 100 the circle opens onto the place while the camera turns in.

## Impact
- Keeps the original title frame and replaces the transit card and the rule that the title waits for no level.
- The first visit downloads more before the title. GAME.md's limit for boot and title changes with it.
