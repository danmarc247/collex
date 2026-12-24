# Tasks: Combat Feel, Hitstop, and Telegraphs

## 1. Hit-stop and input
- [x] 1.1 Use the shared event table for critical and elite hit-stop.
- [x] 1.2 Hold the real-time accumulator in the game loop.
- [x] 1.3 Implement input buffering queue and dodge-cancel frame windows in player input handling.

Tasks 1.4, 2.1, 2.2 and 2.4 were withdrawn on 2026-12-23, see design.md.

## 2. Attack marks
- [x] 2.3 Floor marks and boss lines stand still with reduced motion or reduced flashing and still fill up. Debug → REVIEW `still-marks`.

## 3. Tests and verification
- [x] 3.1 Hit-stop in `loop.test.ts` and `screenFeedback.test.ts`; attack taps and dodge cancel in `swingInput.test.ts`.
- [x] 3.2 `tests/unit/fx/stillMarks.test.ts` for marks and lines, and one picture test in `tests/browser/markerContrast.browser.test.ts` for the stripes.
- [x] 3.3 Run `npm run verify`; the owner judges the still marks (Debug → REVIEW). — accepted for now without the owner's look on 2026-12-24; tested and pushed in a1b53d19
