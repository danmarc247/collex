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
| Sheet lists the whole set | `tests/browser/itemIcons.browser.test.ts` | Collex-e9s | PASS 2026-12-22 at 72a5e599 — Opened the debug item sheet in Chromium and verified a unique named row for each drawing, with matching SVG keys and square sizes of 24, 48 and 96 pixels. |

## Integration on 23 December 2026

At `d929f5e6`, five unit tests and eight Chromium tests passed. The unit suite enumerated
36 bases, gems and the brick plus six distinct slot placeholders. Chromium checked the
Rebar Pole-Cannon cell and tier name, its 32 px inspector icon, vendor art, accessibility,
300 unchanged updates and all three sizes on the review sheet. The original task proposed
48 px in the tooltip. The current inspector uses 32 px and the specification requires the
icon and a readable tier. Collex-qy1a records the owner's visual approval on 22 December.
