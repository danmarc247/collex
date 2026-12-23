## 1. Spec
- [x] 1.1 Proposal, `enemy-placement` spec and `enemy-ecology` MODIFIED delta

## 2. Tileset and species
- [x] 2.1 `src/sim/enemies/tilesets.ts`: sim-side tileset rule equal to the view's `resolveTileset`
- [x] 2.2 Optional `species` on spawns (`schema.ts`)
- [x] 2.3 `spawnEnemy` takes an optional health multiplier; `flow.ts` passes the species' multiplier for non-elites

## 3. Placement
- [x] 3.1 `src/sim/level/placementTuning.ts`: density curve, progress bands, templates, sites, spacing, each with a comment
- [x] 3.2 `src/sim/level/placement.ts`: safe start mask, progress, sites in order, templates by role, role ordering in packs, pack halo
- [x] 3.3 `generate.ts` calls the new module on the `spawns` stream; `sectorParams` takes Stacks totals from the curve; `MAX_SPAWNS` 600

## 4. Tests
- [x] 4.1 `tests/unit/level/placement.test.ts` covers every scenario (fast-check over seeds where it fits)
- [x] 4.2 Regenerate `tests/golden/levels.json` (sector entries change; hub and reference stay)

## 5. Measure
- [x] 5.1 Step time with every enemy awake on the densest sectors, before and after (budget 4 ms)

## 7. Campaign floor total (owner decision, 21 Dec 2026, bead Collex-nbvk)
- [x] 7.1 Campaign ranges in `placementTuning.ts`, area top-up for the Stacks only
- [x] 7.2 Tests for "Campaign floor total"; old count tests and `tests/golden/levels.json` updated
- [x] 7.3 Owner plays a campaign floor and signs off how full it feels (approved by the owner on 23 Dec 2026 as built)

## 6. Review
- [x] 6.1 Owner plays a tenement and a deep Stacks floor and signs off the density (approved by the owner on 23 Dec 2026 as built)
- 6.2 Follow-ups: species speed and scale in the sim, species visuals in the view **Moved.** Split off: Collex-6jn.6.2.
