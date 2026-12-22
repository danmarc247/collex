# Verification for attack-lock-and-early-dodge

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Early press | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Press during the active part | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| No energy | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Tap in the recovery | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Old tap | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Cursor slips off | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Target dies | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Nobody left | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Click on ground | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Press and hold | `tests/unit/rulebook/camera-controls.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — W is pressed for the first frame and held until keyup |
| Auto-repeat ignored | `tests/unit/rulebook/camera-controls.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — Auto-repeat is ignored: repeated keydown events for a held key do not press again |
| Focus loss | `tests/unit/rulebook/camera-controls.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — blur releases both mouse buttons, Shift and movement together |
| Shift stands still | Planned check in `tests/unit/hud/controlsHelp.test.ts` | Collex-lmux | Pending |
| One key, one meaning | Planned check in `tests/unit/hud/controlsHelp.test.ts` | Collex-lmux | Pending |
