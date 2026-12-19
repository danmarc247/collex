## 1. Rules and steering adapters
- [x] 1.1 Sutra rule tree: add the pack rally rule and reuse the result object
- [x] 1.2 Yuka adapter: allocation-free steering (seek, arrive, flee, separation) on one scratch vehicle
- [x] 1.3 `Tactic` trait added at spawn

## 2. Live tactics stage
- [x] 2.1 Awake-enemy grid, ally count and rally lookup per step
- [x] 2.2 Staggered intent evaluation (8 steps, offset by entity index, first awake step)
- [x] 2.3 Chase movement from intent through Yuka; attack start, phases and collision unchanged

## 3. Tests (tests/unit/sim/tactics.test.ts)
- [x] 3.1 One test per scenario in specs/enemy-tactics/spec.md
- [x] 3.2 Determinism and cadence tests

## 4. Verify
- [ ] 4.1 Run npm run verify and attach a screenshot
