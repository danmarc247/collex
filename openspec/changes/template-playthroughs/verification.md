# Verification for template-playthroughs

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A template finishes its Zone | `tests/unit/playthrough/templates/playTemplate.ts` | Collex-y82n.1 | Vitest passed 2026-12-23 at af86efff — all floors, the Zone boss and the exit, in each of 21 runs |
| Every class wins | `tests/unit/playthrough/templates/vanguardBreacher.test.ts`, `tests/unit/playthrough/templates/arcTechnician.test.ts`, `tests/unit/playthrough/templates/opticMarksman.test.ts` | Collex-y82n.3 | Vitest passed 2026-12-23 at af86efff — 21 of 21 templates in 223 seconds |
| The same run repeats | `tests/unit/playthrough/templates/opticMarksman.test.ts` | Collex-y82n.1 | Vitest passed 2026-12-23 at af86efff — two runs with one seed give equal records |
| The first stretch | `tests/unit/sim/calmOpening.test.ts` | Collex-y82n.2 | Vitest passed 2026-12-23 at af86efff — four seeds, same places and packs |
| Beyond the first stretch | `tests/unit/sim/calmOpening.test.ts` | Collex-y82n.2 | Vitest passed 2026-12-23 at af86efff — enemies past 80 m equal the generated ones |
