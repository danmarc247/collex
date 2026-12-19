# Verification: Sector 01 Enemy Roster and Affixes

| Requirement | Scenario | Test Type | Test Path / Identifier |
|---|---|---|---|
| Common Sector 01 Enemy Roster | Roster defines five common enemy types with valid stats | Planned unit test | `tests/unit/enemy_roster.test.ts` |
| Common Sector 01 Enemy Roster | Standin enemy executes melee pursuit and attack loop | Planned unit test | `tests/unit/enemy_combat.test.ts` |
| Rare and Elite Enemy Affix Modifiers | Elite enemy spawns with affixed multiplier stats and metadata | Planned unit test | `tests/unit/enemy_elites.test.ts` |
| Rare and Elite Enemy Affix Modifiers | Thermal Slag elite applies burn buildup on proximity and hit | Planned unit test | `tests/unit/enemy_affixes.test.ts` |
| Pack Ecology and Encounter Pacing | Aggro propagation awakens nearby squad members | Planned unit test | `tests/unit/enemy_squad.test.ts` |
| Pack Ecology and Encounter Pacing | Ranged enemy telegraphs attack before damage application | Planned unit test | `tests/unit/enemy_telegraph.test.ts` |
