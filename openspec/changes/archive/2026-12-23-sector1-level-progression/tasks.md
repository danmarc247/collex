# Tasks: Sector 01 Level Progression

- [ ] 1.1 Implement deterministic Sector 01 5-stage wing generator in `src/sim/level/sector01Generator.ts`
- [ ] 1.2 Add unit test verifying wing sequence and navigable path for scenario "Wing sequence generates in strict ordered progression"
- [ ] 1.3 Add unit test verifying pack difficulty scaling for scenario "Enemy pack difficulty scales with wing depth"
- [ ] 2.1 Implement environmental hazards and destructible cover simulation in `src/sim/level/hazards.ts`
- [x] 2.2 Add unit test for coolant pool buildup in scenario "Coolant pools inflict deterministic hazard buildup"
- [ ] 2.3 Add unit test for cover destruction in scenario "Destructible cover objects break under weapons fire"
- [ ] 3.1 Implement field encounters, intercom call-boxes, and story triggers in `src/sim/npc/fieldEncounters.ts` and `story/act1.ink`
- [ ] 3.2 Add unit test for intercom lore trigger in scenario "Intercom call-box triggers Sector I narrative lore"
- [ ] 4.1 Implement Outpost-04 hub-to-sector loop, extraction, and death penalties in `src/sim/loop/hubLoop.ts`
- [ ] 4.2 Add unit test for successful extraction in scenario "Successful boss extraction transfers loot and advances hub state"
- [ ] 4.3 Add unit test for player death in scenario "Player death applies scrip penalty and returns to Outpost-04"
- [ ] 5.1 Run `npm run verify` and perform screenshot review
