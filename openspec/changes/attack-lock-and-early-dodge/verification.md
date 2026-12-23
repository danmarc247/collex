# Verification for attack-lock-and-early-dodge

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Early press | `tests/unit/sim/swingInput.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — Wind-up cancelled on the next step without a hit. |
| Press during the active part | `tests/unit/sim/combat.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — The hit landed before dodge began on the first recovery step. |
| No energy | `tests/unit/sim/swingInput.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — An unaffordable dodge left the swing running without queuing a roll. |
| Tap in the recovery | `tests/unit/sim/swingInput.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — The combo continued at the first allowed step after a recovery tap. |
| Old tap | `tests/unit/sim/swingInput.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — A tap survived 12 steps and expired at 13. |
| Cursor slips off | `tests/unit/game/groundAttack.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — Halberd and rifle kept aiming at the held target after cursor movement. |
| Target dies | `tests/unit/game/groundAttack.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — Both weapons switched targets without issuing a move order. |
| Nobody left | `tests/unit/game/groundAttack.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — After the final kill, movement waited for a new click even when another enemy spawned. |
| Click on ground | `tests/unit/game/groundAttack.test.ts` | Collex-7tlk | PASS 2026-12-22 at 83bc8da6 — A ground press, held or released before the frame, started walking toward the cursor in the simulation without attacking. |
| Press and hold | `tests/unit/rulebook/camera-controls.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — W is pressed for the first frame and held until keyup |
| Auto-repeat ignored | `tests/unit/rulebook/camera-controls.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — Auto-repeat is ignored: repeated keydown events for a held key do not press again |
| Focus loss | `tests/unit/rulebook/camera-controls.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — blur releases both mouse buttons, Shift and movement together |
| Shift stands still | `tests/unit/game/groundAttack.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — A stationary attack preserved position, energy and dodge cooldown. |
| One key, one meaning | `tests/unit/hud/controlsHelp.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — Default controls had distinct meanings across HUD and actions. Owner approved Space, Left Shift, C and G on 2026-12-22. |

## Integrated run on 23 December 2026

A clean checkout of `fccc1595` passed `npm run verify` in one run. TypeScript,
Biome, module boundaries, file size limits, the production build and the trace
baseline passed. Vite still warned about large chunks. The subsequent
`npm run bench` used the same checkout.

```text
Unit        4996 passed | 2 skipped | 1 todo
Chromium     849 passed
Playwright   104 passed (17.8m)
OpenSpec     186 passed, 0 failed
Bench          4 passed
```
