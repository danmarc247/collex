# Tasks: Campaign level pacing

## 1. Owner decision

- [ ] 1.1 Owner picks option A, B or C for enemies per floor and the choice is noted in `GAME.md`

## 2. Simulation

- [ ] 2.1 Add the Zone XP budgets from the level table to `src/sim/tuning.ts` with a unit test that recomputes them from the level curve
- [ ] 2.2 Compute the planned rank-weight sum per Zone and correct it on the last floor
- [ ] 2.3 Grant kill XP from the budget in `src/sim/systems/rating.ts`, keep the level-difference factor, give summons none (depends: 2.1, 2.2)
- [ ] 2.4 Keep fractional XP in state and save; round down in the HUD

## 3. Tests

- [ ] 3.1 Unit tests for the scenarios Stand-in at level 1, Elite and boss, Deeper enemies pay more, Small shares add up and Summons pay nothing (depends: 2.3, 2.4)
- [ ] 3.2 Headless pacing test for the scenarios Zone 1 full clear, Campaign in order and Push to the cap; Zones without a player path are skipped by name (depends: 2.3)

## 4. Finish

- [ ] 4.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2)
