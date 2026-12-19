# Tasks: Sector 01 Enemy Roster and Affixes

- [ ] 1.1 Implement pure data roster and affix definitions in `src/sim/enemies/roster.ts` and write unit test verifying roster bounds and affix multipliers. (`Scenario: Roster defines five common enemy types with valid stats`, `Scenario: Elite enemy spawns with affixed multiplier stats and metadata`)
- [ ] 1.2 Implement enemy AI pursuit, attack loop, and telemetry in `src/sim/enemies/enemySystem.ts` and write simulation test for standin attack loop. (`Scenario: Standin enemy executes melee pursuit and attack loop`)
- [ ] 1.3 Implement elite affix behavior (Thermal Slag burn application) and write test for thermal burn buildup. (`Scenario: Thermal Slag elite applies burn buildup on proximity and hit`)
- [ ] 1.4 Implement squad aggro propagation and ranged attack telegraphing window in simulation system and write verification tests. (`Scenario: Aggro propagation awakens nearby squad members`, `Scenario: Ranged enemy telegraphs attack before damage application`)
- [ ] 1.5 Implement Three.js TSL enemy rendering view and elite rim lighting in `src/game/view/actors/enemyView.ts`.
- [ ] 1.6 Run `npm run verify` and review test coverage and screenshot verification.
