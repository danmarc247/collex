# Verification: Sector Clearance and Boss Summoning

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Initial clearance state | `tests/unit/sim/sectorClearance.test.ts` | bd-1 | Vitest passed 2026-12-22 — guarantees zero pre-spawned local boss and locked exit gate on sector boot |
| Defeated hostile update | `tests/unit/sim/sectorClearance.test.ts` | bd-1 | Vitest passed 2026-12-22 — tracks defeatedHostiles, remainingHostiles, and clearancePct deterministically |
| Straggler pings active | `tests/unit/sim/sectorClearance.test.ts`, `tests/unit/game/hudSyncParts.test.ts` | Collex-5h04 | Vitest passed 2026-12-23 at ecfb9d7a plus this commit — the last five hostiles are marked where they are now; six, a boss or an outpost mark none |
| Stragglers in the fog | `tests/browser/minimap.browser.test.ts` | Collex-5h04 | Vitest passed 2026-12-23 at ecfb9d7a plus this commit — last hostiles show through the fog: on the disc when near, at the rim when far |
| Straggler pings inactive | `tests/unit/sim/sectorClearance.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — reveals exact straggler minimap pings only when 1 <= remainingHostiles <= 5 |
| Telegraph triggers on zero hostiles | `tests/unit/sim/sectorClearance.test.ts` | bd-1 | Vitest passed 2026-12-22 — triggers a 120-step telegraph on zero hostiles and summons the local boss on completion |
| Telegraph completion spawns boss | `tests/unit/sim/sectorClearance.test.ts` | bd-1 | Vitest passed 2026-12-22 — triggers a 120-step telegraph on zero hostiles and summons the local boss on completion |
| Spawn tile at sufficient distance | `tests/unit/sim/sectorClearance.test.ts` | bd-1 | Vitest passed 2026-12-22 — selects a walkable tile >= 8 m from K-04 in large rooms and falls back to farthest tile in small rooms |
| Fallback spawn tile in small room | `tests/unit/sim/sectorClearance.test.ts` | bd-1 | Vitest passed 2026-12-22 — selects a walkable tile >= 8 m from K-04 in large rooms and falls back to farthest tile in small rooms |
| Exit locked during clearance | `tests/unit/sim/sectorClearance.test.ts` | bd-1 | Vitest passed 2026-12-22 — keeps exitGateUnlocked === false until onLocalBossDefeated() unlocks it and emits exitGateUnlocked |
| Exit unlocked upon boss defeat | `tests/unit/sim/sectorClearance.test.ts`, `tests/unit/sim/bossPayout.test.ts`, `tests/browser/hudPolish.browser.test.ts` | Collex-1mp0 | Vitest passed 2026-12-22 — keeps exitGateUnlocked === false until onLocalBossDefeated() unlocks it and emits exitGateUnlocked |
| Clearance gauge rendering | `tests/unit/hud/sectorClearanceHud.test.ts` | bd-2 | Vitest passed 2026-12-22 at 80c6db36 — scoped CSS obeys >= 12px typography floor and contains no external references or film-set terms · renders CLEARANCE 0%..100% progress bar, REMAINING count, straggler badge, telegraph countdown, boss_active yield, and exit unlock across full sim lifecycle |
| Transition to Boss HP banner | `tests/browser/hudPolish.browser.test.ts` | bd-2 | Vitest passed 2026-12-22 at 29809a55 — summoning a boss replaces the clearance gauge with HP and stagger |

## Additional checks outside the current scenarios

- Full sector clearance flow e2e — Planned e2e test (`sectorClearance.e2e.ts`) — bd-2 — Playwright test running full clearance and boss summon workflow
