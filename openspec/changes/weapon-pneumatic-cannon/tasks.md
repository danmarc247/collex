# Tasks: Pneumatic Cannon Weapon Family (Tiers 1–6)

## 1. Simulation & Weapon Bases (`src/sim/`)
- [ ] 1.1 Define Tier 1–6 pneumatic cannon weapon definitions, base stats, and spread configuration in `src/sim/items/weapons.ts`.
- [ ] 1.2 Implement multi-pellet projectile spawn and conical dispersion calculation in `src/sim/systems/combat.ts`.
- [ ] 1.3 Add independent per-pellet critical hit evaluation and random roll seeding in combat step.
- [ ] 1.4 Implement distance-scaled knockback impulse and stagger buildup for close-range shots.
- [ ] 1.5 Add slug variant (`standard`, `incendiary`, `corrosive`) loading logic and ailment buildup infusion.

## 2. View & FX Layer (`src/game/view/`)
- [ ] 2.1 Implement pneumatic cannon muzzle-blast point light flash and particle burst controller in `src/game/view/fx/muzzleBlast.ts`.
- [ ] 2.2 Wire view synchronization for pneumatic cannon discharge events in `src/game/view/fx/index.ts`.
- [ ] 2.3 Verify WebGPU and `?forceWebGL=1` WebGL 2 rendering parity for weapon FX.

## 3. Scenario Tests & Verification
- [ ] 3.1 Unit test `tests/unit/sim/pneumaticCannon.test.ts`: multi-pellet spread count, independent per-pellet crits, close-range knockback scaling, and slug variant ailment buildup.
- [ ] 3.2 Browser test `tests/browser/pneumaticCannon.browser.test.ts`: muzzle flash rendering, particle burst sync, and `?forceWebGL=1` execution.
- [ ] 3.3 Run `npm run verify`, capture screenshots of pneumatic cannon firing and muzzle blast FX, and reconcile `verification.md`.
