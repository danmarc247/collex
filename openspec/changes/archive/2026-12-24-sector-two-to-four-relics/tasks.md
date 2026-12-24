# Tasks: Signature relics of Sectors II to IV

## 1. Simulation

- [x] 1.1 Add the nine relics, their ids and texts, with tests for source and wording
- [x] 1.2 Implement the three Sector II effects with a test per scenario (depends: 1.1)
- [x] 1.3 Implement the three Sector III effects with a test per scenario (depends: 1.1)
- [x] 1.4 Implement the three Sector IV effects with a test per scenario (depends: 1.1)
- [x] 1.5 Test every effect for self-triggering, alone and with all nine active (depends: 1.2, 1.3, 1.4)

## 2. View

- [x] 2.1 Add one cue per relic in its own file (depends: 1.2, 1.3, 1.4)
- [x] 2.2 Add the REVIEW jump `sector-relics` and pictures under `review/2026-12-23-relics/` (depends: 2.1)

## 3. Balance

- [x] 3.1 Play the templates of Sectors II to IV before and after and record the differences (depends: 1.5)
- [x] 3.2 Build the finale fissure, measure length and survival, and decide by the numbers (Collex-b7j7)

## 4. Finish

- [x] 4.1 Owner judges the nine relics through Debug → REVIEW `sector-relics` (depends: 2.2) — accepted for now without the owner's look on 2026-12-24; tested and pushed in a1b53d19
- [x] 4.2 Run `npm run verify` (depends: 1.5, 2.2, 3.1, 3.2) — tested and pushed in a1b53d19
