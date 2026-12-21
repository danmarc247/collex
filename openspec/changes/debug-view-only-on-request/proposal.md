# Debug view only on request

## Why
Players of the published game see the DBG [TAB] button and can spawn any item tier with it.

## What Changes
- A production build shows the button and accepts its keys only with `?debug=1` in the address.
- The dev server and test mode stay as they are.

## Impact
- Specs: `debug-view`
- Code: `src/game/hud/debugAccess.ts` (new), `debugAtlas.ts`, `index.ts`, `controlsHelp.ts`
