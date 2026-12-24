# Verification Traceability: Combat Feel, Hitstop, and Telegraphs

Task 3.3 is open: the lead runs `npm run verify`, the owner has not judged the still marks yet.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Heavy weapon hit triggers deterministic hitstop freeze | `tests/unit/game/loop.test.ts`, `tests/unit/game/screenFeedback.test.ts` | Collex-lmux | PASS 2026-12-22 at 1952c81a — The approved critical-hit event rendered two 60 Hz frames with no simulation call, then resumed with one fixed step and no accumulated pause. |
| Buffered input executes immediately upon recovery end | `tests/unit/sim/swingInput.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Halberd follow-ups tapped 4, 6 and 8 steps before recovery ends start on the first allowed step. A tap 12 steps early still counts and 13 does not. |
| Enemy mark with reduced motion | `tests/unit/fx/stillMarks.test.ts`, `tests/browser/markerContrast.browser.test.ts` | Collex-fx6w.7 | Vitest and Chromium (WebGL 2) passed 2026-12-23 (working tree on 6a32afdd) — fill 0.2 and 0.8 as specified, no strike flash; no measured point of the picture changed between two times |
| Boss lines with reduced motion or reduced flashing | `tests/unit/fx/stillMarks.test.ts` | Collex-fx6w.7 | Vitest passed 2026-12-23 (working tree on 6a32afdd) — time, dash offset, angle and size of all shown lines equal at 0.3 s and 1.1 s while progress went from 0.2 to 0.8, for each setting alone |
| Attack marks move without the settings | `tests/unit/fx/stillMarks.test.ts`, `tests/browser/markerContrast.browser.test.ts` | Collex-fx6w.10 | Vitest and Chromium (WebGL 2) passed 2026-12-23 (working tree on 6a32afdd) — stripes crawl, boss lines move, the strike flashes |
