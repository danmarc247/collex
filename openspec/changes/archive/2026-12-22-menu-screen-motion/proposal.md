# Menu and screen motion

## Why
Menus and screens open with small text motion only and vanish at once. The owner asked for every menu
and screen to appear and disappear with a very brief, technical motion, as if it came out of space and
vanished again.

## What Changes
- Every menu, panel and full-screen map opens out of a thin line of light (160 ms) and collapses back
  into it (110 ms). The dark layer behind it fades over the same times.
- State, focus and clicks still change at once; the motion is only what the player sees.
- The motion is off with the reduced-motion setting, the OS preference and `?test=1`.
- The spec numbers of the dialog entrance are corrected to what the game does.

## Impact
- Specs: `hud-motion`
- Code: `src/game/hud/screenMotion.css` (new), `src/game/hud/index.ts`
- Not touched: loading, zone transition and collapse screens, which have their own choreography
