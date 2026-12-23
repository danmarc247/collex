# Verification Traceability: game-changing-active-skills-catalog

Planned test targets (created when implementation begins — see `tasks.md` 4.1–4.4):
- Unit suite: `activeSkillsCore` (16-skill registry, loadout binding, determinism)
- Unit suite: `activeSkillsSpaceElemental` (Space & Crowd Control + Elemental & Ailment Overdrive)
- Unit suite: `activeSkillsMobilityBreakers` (Mobility & Deception + Telemetry & Boss-Breakers)
- Browser suite: `activeSkillsVfx` (WebGPU/TSL + `Line2NodeMaterial` pool, `?forceWebGL=1`, read-only sync)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry defines all 16 active skills with valid positive bounds | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Equipping hardware binds active skill slot and fires on action | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Gravity Well Sink pulls enemies inward faster over cyan paint | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Cryo-Bulkhead Stasis Dome halts projectiles and freezes enemies | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Magnetic Scrap Vortex shreds armor and absorbs Tier 1 drops into tape | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Kinetic Repulsor Slam reflects projectiles and triggers wall-slam stagger | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Arc-Chain Singularity chains targets, applies shock, and adds static debt | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Slag Meltdown Nova converts floor paint to amber and ignites enemies | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Corrosive Slurry Trench writes ochre corridor and strips armor | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Thermal Lance Sweep pierces cover and restricts dodge during channel | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Phase-Shift Decoy Detonation translocates K-04 and detonates decoy | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Optic Mirror Clone mimics 3 player attacks and expires | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Voltage Tether pulls light enemies and dashes K-04 to bosses | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Blink-Strike Execution resets cooldown and spreads ailments on kill | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Telemetry Time-Dilation slows enemies to 40 percent step rate | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| EMP Blackout Pulse strips shields and cancels boss windup | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Capacitor Overdrive Surge eliminates energy costs and backfires on high static debt | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Orbital Rail-Lock deals delayed kinetic strike and stamps void paint | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Active skill VFX pool renders cleanly on WebGPU and forceWebGL without mutating sim | No live check yet. Former check `skillCatalog.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Identical seeds and active skill inputs yield byte-identical snapshots | `tests/unit/sim/stepSkillsPassives.test.ts`, `tests/browser/fixedStepHooks.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Two seed-7 runs matched byte for byte at each of 360 steps, including all four skill casts and enemy states. Chromium verified snapshot isolation for slot cooldowns and hit lists. |
