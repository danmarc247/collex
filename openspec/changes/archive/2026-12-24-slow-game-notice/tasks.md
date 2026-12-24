## 1. Build

- [x] 1.1 Failing tests, then `src/engine/slowFrames.ts` and `src/game/game/slowGame.ts`, fed by the loop
- [x] 1.2 Failing tests, then the rule for long frames in `src/engine/adaptiveResolution.ts`
- [x] 1.3 Failing browser tests, then `src/game/hud/slowNotice.ts` during play and in the pause menu

## 2. Review

- [x] 2.1 REVIEW jump `slow-notice` and pictures in `review/2026-12-23-quality/`
- [x] 2.2 Owner signs off the look and the wording Accepted without the owner's look for now (GAME.md, 23 Dec 2026); the REVIEW jump stays.

## 3. Close

- [x] 3.1 Run `npm run verify` and archive Lead, 24 Dec 2026: run in parts on the tree of bd878a8f, all passed (5,562 unit, 1,100 Chromium, 109 end-to-end after one fix).
