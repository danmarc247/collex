# Tasks: Death recap

## 1. Simulation

- [x] 1.1 Add the damage history to `src/sim` and pass source and kind through every call that lowers player health
- [x] 1.2 Store the killing blow on death and clear it on respawn (depends: 1.1)

## 2. Interface

- [x] 2.1 Expose the recap through the HUD store (own module `src/game/deathRecap.ts`, set when the player dies) and show it on the death screen with strings in `strings.ts` (depends: 1.2)

## 3. Tests

- [x] 3.1 Unit tests for the scenarios Mixed damage, Old damage drops out and Same result (depends: 1.1)
- [x] 3.2 Unit tests for the scenarios Killed by an elite, Killed by an ailment and Cleared on respawn (depends: 1.2)
- [x] 3.3 Browser tests for the scenarios Recap visible and Single source, with an axe check (depends: 2.1)

## 4. Finish

- [ ] 4.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 1.2, 2.1, 3.1, 3.2, 3.3)
