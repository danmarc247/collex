# Tasks: Attack lock and early dodge

## 1. Simulation

- [x] 1.1 Let a dodge cancel the wind-up and run at the first recovery step after the active part
- [x] 1.2 Remember attack taps for 12 steps

## 2. Game layer

- [x] 2.1 Add the target lock for the held attack in `src/game/game/playerInput.ts`
- [x] 2.2 Split dodge and stand-still, reserve X for camRight, keep Tab and F9 under the debug-view access rules and correct the controls list

## 3. Tests

- [x] 3.1 Unit tests for the scenarios Early press, Press during the active part, No energy, Tap in the recovery and Old tap (depends: 1.1, 1.2)
- [x] 3.2 Tests for the scenarios Cursor slips off, Target dies, Nobody left and Click on ground (depends: 2.1)
- [x] 3.3 Tests for the scenarios Press and hold, Auto-repeat ignored, Focus loss, Shift stands still and One key, one meaning (depends: 2.2)

## 4. Owner

- [x] 4.1 Owner approved the halberd and rifle preview behavior and key layout for main on 2026-12-22 (depends: 1.1, 1.2, 2.1)

## 5. Finish

- [ ] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 1.2, 2.1, 2.2, 3.1, 3.2, 3.3, 4.1)
