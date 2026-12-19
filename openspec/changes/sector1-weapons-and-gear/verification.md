# Verification Traceability: Sector 01 Weapons and Gear Progression

| Spec Requirement | Scenario | Test Type | Test File / Reference |
|---|---|---|---|
| Five Sector 01 Weapon Classes and Combat Mechanics | Halberd executes wide sweep with deterministic stagger | Planned unit test | `tests/sim/weapons.test.ts` |
| Five Sector 01 Weapon Classes and Combat Mechanics | Arc-Baton accumulates Static Debt and discharges shock | Planned unit test | `tests/sim/weapons.test.ts` |
| Five Sector 01 Weapon Classes and Combat Mechanics | Rail-Rifle rewards still-crit when stationary | Planned unit test | `tests/sim/weapons.test.ts` |
| Tier 1-3 Armor and Lanyard Progression | Equipping Tier 2 Chest increases physical armor and poison resistance | Planned unit test | `tests/sim/gear.test.ts` |
| Tier 1-3 Armor and Lanyard Progression | Lanyard affix modifies active perk or cooldown | Planned unit test | `tests/sim/gear.test.ts` |
| Contraband Drops and Loot-Curve Pacing | Elite Sector 01 encounter drops guaranteed Tier 3 Contraband item | Planned unit test | `tests/sim/economy.test.ts` |
| Verification & Screenshot Review | All checks pass and visual check | Automated verification | `npm run verify` + E2E snapshot |
