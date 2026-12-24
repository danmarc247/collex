# Verification for ship-own-fonts

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| No foreign host | `tests/unit/architecture/ownHost.test.ts`, `tests/browser/ownFonts.browser.test.ts` | Collex-umqq.3 | Vitest passed 2026-12-23 at f7dcb0e0 — no style or page names another host and every loaded font file comes from the page's own host |
| Every family loads | `tests/browser/ownFonts.browser.test.ts` | Collex-umqq.3 | Vitest passed 2026-12-23 at f7dcb0e0 — twelve family and weight pairs load one face each |
| Optical size | `tests/browser/ownFonts.browser.test.ts` | Collex-umqq.3 | Vitest passed 2026-12-23 at f7dcb0e0 — the width at 64 px differs from the 6 pt cut |

## Before and after, 24 December 2026

The commit before the change (`f7dcb0e0^`, fonts from `fonts.gstatic.com`) and the working tree of 24 December
(fonts from its own host) were built separately and opened in Chromium at 1280×720 with seed 7. Rendering was
in software, which does not affect the text.

- **Title:** 22 of 23 texts found in both. Font, size, weight, width and height are the same. 42 interface pixels differ,
  all in the last digit of the build number (151, 153).
- **HUD in Tenement Row:** 38 of 41 texts found in both, all the same. 837 of 921,600 interface pixels differ, by at
  most 7 of 255 levels.
- **Outpost-04:** 43 of 43 texts found in both, all the same. The pixels can't be compared: three name plates follow
  people who walk elsewhere in the newer game.

The three further HUD texts belong to a deck-log transmission that only the newer build had in the page. No font file failed to load on either
side. Nothing had to be corrected.
