# Verification for tileset-key-light

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Own light on near-black floors | `tests/unit/level/keyLight.test.ts` | Collex-y8sq.2 | PASS (2026-12-23) Triptych Monolith, Synaptic Cortex and Outpost V |
| Ruby light | `tests/unit/level/keyLight.test.ts` | Collex-y8sq.2 | PASS (2026-12-23) Polarized Prism |
| Other tilesets are unchanged | `tests/unit/level/keyLight.test.ts` | Collex-y8sq.2 | PASS (2026-12-23) Every other dark tileset except Bloom Gallery |
| Warning on a relit floor | `tests/browser/markerContrast.browser.test.ts` | Collex-y8sq.4 | PASS (2026-12-23) Six measured floor colours, at least 3 to 1 |

The owner can judge the light through Debug, REVIEW, Collex-zopz. Pictures before and after are in `docs/engineering/media/decisions/key-light.jpg`.

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/browser/markerContrast.browser.test.ts`
- `tests/unit/level/keyLight.test.ts`

Existing review captures include [Lighting comparison](../../../../docs/engineering/media/decisions/key-light.jpg).

## Full verification

On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
