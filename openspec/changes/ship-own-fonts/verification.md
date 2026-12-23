# Verification for ship-own-fonts

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| No foreign host | `tests/unit/architecture/ownHost.test.ts`, `tests/browser/ownFonts.browser.test.ts` | Collex-umqq.3 | Vitest passed 2026-12-23 at f7dcb0e0 — no style or page names another host and every loaded font file comes from the page's own host |
| Every family loads | `tests/browser/ownFonts.browser.test.ts` | Collex-umqq.3 | Vitest passed 2026-12-23 at f7dcb0e0 — twelve family and weight pairs load one face each |
| Optical size | `tests/browser/ownFonts.browser.test.ts` | Collex-umqq.3 | Vitest passed 2026-12-23 at f7dcb0e0 — the width at 64 px differs from the 6 pt cut |
