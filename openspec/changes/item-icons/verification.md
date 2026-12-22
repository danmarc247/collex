# Verification for item-icons

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Every base has its own icon | `tests/unit/hud/itemIcons.test.ts` | Collex-e9s | Vitest passed 2026-12-22 |
| Unknown base falls back to its kind | `tests/unit/hud/itemIcons.test.ts` | Collex-e9s | Vitest passed 2026-12-22 |
| Empty slot placeholder | `tests/unit/hud/itemIcons.test.ts` | Collex-e9s | Vitest passed 2026-12-22 at 80c6db36 — Empty slot placeholder: every equipment slot has a dashed placeholder with no accent |
| Drawings stay inside the live area | `tests/unit/hud/itemIcons.test.ts` | Collex-e9s | Vitest passed 2026-12-22 |
| One stroke, one colour | `tests/unit/hud/itemIcons.test.ts` | Collex-e9s | Vitest passed 2026-12-22 |
| Inventory cell shows the icon | `tests/browser/itemIcons.browser.test.ts` | Collex-e9s | Vitest passed 2026-12-22 |
| Icons are decorative | `tests/browser/itemIcons.browser.test.ts` | Collex-e9s | Vitest passed 2026-12-22 |
| No per-frame work | `tests/browser/itemIcons.browser.test.ts` | Collex-e9s | Vitest passed 2026-12-22 |
| Sheet lists the whole set | Planned check in `tests/browser/itemIcons.browser.test.ts` | Collex-e9s | Pending |
