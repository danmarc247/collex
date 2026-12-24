# Design: Sector I run and quality checks

## The run

`tests/browser/sectorOneRun.browser.test.ts` boots the game with all views and the HUD, seed 7, on WebGL 2. The hero walks to the merchant, buys, stores the item in the stash and takes the gate. On each of the three floors the test fights enemies with the hero's own weapon, then removes the rest through the game's death path: walking to 150 more enemies would take minutes and test nothing new. The boss falls to the hero's weapon. Any console error or warning, page error or game fault fails the test.

The title screen is not part of this run, because choosing a character reloads the page. `tests/e2e/new-game.spec.ts` covers that step.

## Quality checks

- Exposure: mean luminance 35 to 55 of 255, clipped highlights under 1 %, crushed shadows under 18 %. The owner kept the dark reference on 23 December 2026.
- Fonts: computed size of at least 12 px in all seven overlays, at 1280 × 720 and 3840 × 2160.
- Words: a scan of all texts; exceptions stand in the test with their reason.
- Drawing: at most 300 draw calls, the mid tier of GAME.md. Counted on WebGL 2; the count does not depend on the graphics card.

## Decisions of 24 December 2026

- **Frame time is measured elsewhere.** The first draft asked for a p95 of 16.6 ms in this change. The owner accepted 50–55 FPS for the current release on 23 December 2026, and the measurement on a real graphics card belongs to Collex-urj3.11. The limit of 4 ms for a simulation step stands in GAME.md.
- **No screenshot gallery here.** Pictures to compare against belong to Collex-nv8. Each visible change already has its jump in the debug menu under REVIEW.
- **No `dist-stable`.** The folder no longer exists; `npm run build` is the build.
- **No separate sign-off package.** The owner accepted the looks for now on 23 December 2026, and every visible change keeps its REVIEW jump.
