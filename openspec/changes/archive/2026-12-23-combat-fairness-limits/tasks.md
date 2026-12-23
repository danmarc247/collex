# Tasks: Combat fairness limits

## 1. Simulation

- [x] 1.1 Turn the volatile death explosion into a marked, delayed one
- [x] 1.2 Raise short warnings and publish aura radii to the view
- [x] 1.3 Apply the limit for one hit and the grace period in `hurtPlayer`
- [x] 1.4 Add the attacker limit to the tactics pass
- [x] 1.5 Replace it by the limit of 3 marked attacks with a gap between starts (depends: 1.4)
- [x] 1.6 Let every volatile enemy explode from Sector II on and bar the trait in Sector I (depends: 1.1)

- [x] 1.7 Let the abilities of Sectors III to V follow the same limits (depends: 1.3, 1.5)

## 2. View

- [x] 2.1 Draw the death explosion marker and the aura radius with the existing marker style (depends: 1.1, 1.2)

## 3. Tests

- [x] 3.1 Unit tests for the scenarios Time to leave and Standing still (depends: 1.1)
- [x] 3.2 Roster test for the scenarios Roster check and Aura visible (depends: 1.2)
- [x] 3.3 Unit tests for the scenarios Boss phase 3, Under-levelled, Two slams together and Small hits (depends: 1.3)
- [x] 3.4 Unit tests for the scenarios Crowd, Elite first and Boss in a crowd, and a benchmark with 50 awake enemies (depends: 1.5)
- [x] 3.5 Unit tests for the scenarios Sector III and Sector I (depends: 1.6)
- [x] 3.6 Unit tests for the scenario Abilities of the late sectors (depends: 1.7)

## 4. Owner

- [x] 4.1 Owner plays a foundry floor before and after and signs off the feel (depends: 2.1, 1.3, 1.4) (approved by the owner on 23 Dec 2026 as built)

## 5. Finish

- [x] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 1.2, 1.3, 1.4, 2.1, 3.1, 3.2, 3.3, 3.4, 4.1) (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation)
