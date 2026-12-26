# Verification for radar-only-enemies

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A wall hides what is behind it | `tests/browser/minimap.browser.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| Enemy in a remembered cell is not drawn | `tests/browser/minimap.browser.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| Re-entering restores full brightness | `tests/browser/minimap.browser.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| Soft edge | `tests/browser/minimap.browser.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| Recompute per hex | `tests/browser/minimap.browser.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| Shapes differ | `tests/browser/minimap.browser.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| NPC and station | `tests/browser/minimap.browser.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| Zoom steps | `tests/browser/minimap.browser.test.ts` | Collex-bllx.2 | Vitest run 2026-12-27, Build 118 passed |
| Wheel zoom keeps the point under the cursor | `tests/browser/minimap.browser.test.ts` | Collex-bllx.2 | Vitest run 2026-12-27, Build 118 passed |
| Drag pans, small move clicks | `tests/browser/minimap.browser.test.ts` | Collex-bllx.2 | Vitest run 2026-12-27, Build 118 passed |
| Small window | `tests/browser/minimap.browser.test.ts` | Collex-bllx.2 | Vitest run 2026-12-27, Build 118 passed |
| Idle enemy in view | `tests/unit/game/hudSyncParts.test.ts` | Collex-bllx.1 | Vitest run 2026-12-27, Build 118 passed |
| Planning without hostile positions | `tests/browser/minimap.browser.test.ts` | Collex-bllx.2 | Vitest run 2026-12-27, Build 118 passed |
