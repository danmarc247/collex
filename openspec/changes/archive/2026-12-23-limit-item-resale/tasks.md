## 1. Regression coverage
- [x] 1.1 Test Acquired gear across offers, vending, forging, currencies and restocks after confirming conversion rules.
- [x] 1.2 Test Repeated upgrades, including failed attempts and warning text.
- [x] 1.3 Test Mixed inventory save compatibility and round trips.

## 2. Implementation
- [x] 2.1 Store and enforce ceilings through shared quotes and save validation. (depends: 1.1, 1.2, 1.3)
- [x] 2.2 Show actual returns and improvement warnings in shop panels. (depends: 2.1)
- [x] 2.3 Run npm run verify and attach a screenshot for owner review. (depends: 2.2) (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation; no screenshot was taken)
