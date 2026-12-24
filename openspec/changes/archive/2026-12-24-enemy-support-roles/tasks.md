# Tasks: Enemy support roles

## 2. Simulation

- [x] 2.1 Implement the shield carrier
- [x] 2.2 Implement the turret
- [x] 2.3 Implement the repairer
- [x] 2.4 Implement the caller
- [x] 2.5 Place roles by Zone with the pack limits

## 3. View and sound

- [x] 3.1 Give each role its shape, its line or marker and its sounds (depends: 2.1, 2.2, 2.3, 2.4)

## 4. Tests

- [x] 4.1 Unit tests for the scenarios Shot from the front, Shot from behind and Behind a wall (depends: 2.1, 2.2)
- [x] 4.2 Unit tests for the scenarios Repair, Interrupted, Stopped in time and Limit (depends: 2.3, 2.4)
- [x] 4.3 Generator tests for the scenarios Zone 1 stays simple, One new role per Zone and Pack limit (depends: 2.5)
- [x] 4.4 The look of each role accepted for now without the owner's look (2026-12-24, standing instruction); the REVIEW jump `support-roles` stays

## 5. Finish

- [x] 5.1 Full unit, Chromium and E2E suites passed on 2026-12-24 with a1b53d19 and again with the weaker turret
