# Verification Traceability: game-changing-active-skills-catalog

Planned test targets (created when implementation begins — see `tasks.md` 4.1–4.4):
- Unit suite: `activeSkillsCore` (16-skill registry, loadout binding, determinism)
- Unit suite: `activeSkillsSpaceElemental` (Space & Crowd Control + Elemental & Ailment Overdrive)
- Unit suite: `activeSkillsMobilityBreakers` (Mobility & Deception + Telemetry & Boss-Breakers)
- Browser suite: `activeSkillsVfx` (WebGPU/TSL + `Line2NodeMaterial` pool, `?forceWebGL=1`, read-only sync)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry defines all 16 active skills with valid positive bounds | `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — ACTIVE_SKILL_CATALOG defines exactly 16 unique hard sci-fi skills (4 per archetype) · validateSkillCatalogBounds passes on ACTIVE_SKILL_CATALOG and enforces strict bounds |
| Equipping hardware binds active skill slot and fires on action | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Gravity Well Sink pulls enemies inward faster over cyan paint | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Cryo-Bulkhead Stasis Dome halts projectiles and freezes enemies | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Magnetic Scrap Vortex shreds armor and absorbs Tier 1 drops into tape | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Kinetic Repulsor Slam reflects projectiles and triggers wall-slam stagger | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Arc-Chain Singularity chains targets, applies shock, and adds static debt | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Slag Meltdown Nova converts floor paint to amber and ignites enemies | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Corrosive Slurry Trench writes ochre corridor and strips armor | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Thermal Lance Sweep pierces cover and restricts dodge during channel | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Phase-Shift Decoy Detonation translocates K-04 and detonates decoy | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Optic Mirror Clone mimics 3 player attacks and expires | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Voltage Tether pulls light enemies and dashes K-04 to bosses | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Blink-Strike Execution resets cooldown and spreads ailments on kill | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Telemetry Time-Dilation slows enemies to 40 percent step rate | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| EMP Blackout Pulse strips shields and cancels boss windup | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Capacitor Overdrive Surge eliminates energy costs and backfires on high static debt | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Orbital Rail-Lock deals delayed kinetic strike and stamps void paint | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Active skill VFX pool renders cleanly on WebGPU and forceWebGL without mutating sim | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
| Identical seeds and active skill inputs yield byte-identical snapshots | Planned check in `tests/unit/sim/skillCatalog.test.ts` | Collex-lmux | Pending implementation |
