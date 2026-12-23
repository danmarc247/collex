# Tasks: Campaign level pacing

## 1. Owner decision

- [x] 1.1 Owner picks option A, B or C for enemies per floor and the choice is noted in the proposal (A)

## 2. Simulation

- [x] 2.1 Add `src/sim/systems/campaignXp.ts` with the 15-Zone table and budgets; test the budgets against the level curve and all 15 levels against the sector constants (Sector V becomes 24, 25, 26)
- [x] 2.2 Plan each floor in `enterLevel()`: equal floor share, rank weights, boss weight reserved on the last floor (depends: 2.1)
- [x] 2.3 Grant kill XP from the plan in `combat.ts`, keep the level-difference factor, give summons and repeated enemies none, save the paid enemies (depends: 2.2)
- [x] 2.4 Keep fractional XP in state and save; round down in the HUD
- [x] 2.5 Spawn enemies at the fixed Zone level, and at the player's level once all 15 Zones or the finale are done (depends: 2.1)
- [x] 2.6 Keep the expected Scrip, tape and redactions of a floor whatever the enemy count is; items follow the kills (`campaignLootMult`), with tests on the sum per floor and on the rolls (depends: 2.2)

## 3. Tests

- [x] 3.1 Unit tests for every scenario except the three pacing ones (depends: 2.3, 2.4, 2.5)
- [x] 3.2 Headless pacing test for the scenarios Zone 1 full clear, Campaign in order and Push to the cap; Zones that cannot be deployed yet run on a stand-in floor with the same enemy counts and are named in the test (depends: 2.3, 2.5)

## 4. Finish

- [x] 4.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2)
