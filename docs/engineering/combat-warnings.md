# Combat warning review

These Chromium WebGL 2 captures isolate the Sector IV and V effects layer three
steps before release. Both cameras look down from 40 metres above the same
reference floor. The left column uses the pre-fix code at `5b1c5cec`. The right
column uses the corrected warnings. Owner review of gameplay feel is still open.

| Attack | Before | After |
|---|---|---|
| Drafting Drone aiming west | ![A full striped disk covers the floor](media/warnings/drone-before.png) | ![The striped cone points west and leaves the other directions clear](media/warnings/drone-after.png) |
| Astrolabe Arbiter after a shield break | ![Eight short lanes stop at five metres](media/warnings/arbiter-before.png) | ![All eight lanes extend to the outer reach of the bolts](media/warnings/arbiter-after.png) |

## What changed

The drone’s outside bolts can fall on opposite sides of the angle wrap. Taking
the smallest and largest signed angles turned a 36° cone into a 360° disk.
The view now uses the simulation’s predicted aim and spread directly. A pixel
check also guards against residual stripes outside the cone. The previous
120-step flight allowed a 36.28 m reach including bolt radius. The live volley
now travels 52 steps at 18 m/s and fits inside its 16 m warning.

The Arbiter records the origin, aim and damage when the warning begins. Moving
sideways during the warning no longer redirects the bolts. Each lane spans the
64-step flight at 14 m/s plus the 0.36 m bolt radius, about 15.29 m. A test
moves the player, compares the first and last warning and checks each bolt’s
endpoint against a different lane.

## Reproduce

Run the [simulation and decal checks](../../tests/unit/fx/sectors/sector5Effects.test.ts)
with `npm test -- sector4Effects sector5Effects lateSectorFairness combatFairness`.
To capture both warnings from [the browser fixture](../../tests/browser/sectorEffects.browser.test.ts),
use a directory inside the checkout.

```bash
mkdir -p .vite-browser/warnings
VITE_WARNING_SHOTS="$PWD/.vite-browser/warnings" npm run test:browser -- sectorEffects.browser -t 'warning renders'
```
