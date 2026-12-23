# Verification for character-screen

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Open on CHARACTER & GEAR | `tests/browser/characterScreen.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 13efe71b — Chromium opened the primary sheet with stats, paper doll and bag visible together. |
| Return to CHARACTER & GEAR | `tests/browser/characterScreen.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 13efe71b — The inspection extension hid the bag and returning restored all three columns. |
| Keyboard | `tests/browser/characterScreen.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 13efe71b — Arrow keys moved focus between tabs and both Enter and Space activated each tab. |
| Chassis bonuses | `tests/browser/characterScreen.browser.test.ts` | Collex-gil | Vitest passed 2026-12-22 at 781e7313 — Chassis bonuses: expected hit adds the chassis to weapon and affixes · profile changes refresh combat stats through each chassis stage |
| Read-only store block | `tests/unit/hud/combatHudFeed.test.ts` | Collex-gil | Vitest passed 2026-12-22 at 7a54b7d4 — character feed carries level, XP, weapon and chassis from the live simulation |
| Worked example | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Level 1 | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Mitigation axis | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Health axis | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Range bar | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Paradox affix | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Weapon swap | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Nothing equipped in the slot | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Leaving the item | `tests/browser/characterScreen.browser.test.ts`, `tests/browser/hud.browser.test.ts` | Collex-gil | PASS 2026-12-22 at 7a1fda91 — Moving focus to Lock after pointer exit clears all delta rows and hides the third radar shape. Base and equipped shapes remain drawn and Lock acts on the selected item. |
| Partial level | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Level cap | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Forward kinematics | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Slot pose | `tests/unit/hud/characterMath.test.ts` | Collex-gil | Vitest passed 2026-12-22 |
| Loop stops when closed | `tests/browser/characterScreen.browser.test.ts`, `tests/unit/hud/rigViewport.test.ts` | Collex-gil | PASS 2026-12-22 at 254ad494 — Closing the sheet clears the active chart ticker and cancels the rig frame |
| Reduced motion | `tests/browser/characterScreen.browser.test.ts` | Collex-gil | Vitest passed 2026-12-22 at 781e7313 — Reduced motion updates expected hit immediately without animation lag |
| Small viewport | `tests/browser/characterScreen.browser.test.ts` | Collex-gil | Vitest passed 2026-12-22 at 781e7313 — Small viewport text sizes: core stat tiles stay within panel width at text size 0.85 and 1.3 |

Owner review 5 on 23 December 2026 — Change approved once applied. Preserve the layout and enlarge the small title and chart labels at 4K.

[Decision 5 applied](../../../../docs/engineering/media/decisions/character-3840.png) on 23 December. The 4K sheet retains three columns. The title now exceeds 30 px at Auto and visible radar and damage labels exceed 20 px in the test fixture.
