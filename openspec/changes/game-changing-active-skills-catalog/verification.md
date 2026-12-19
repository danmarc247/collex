# Verification Traceability: game-changing-active-skills-catalog

Planned test targets (created when implementation begins — see `tasks.md` 4.1–4.4):
- Unit suite: `activeSkillsCore` (16-skill registry, loadout binding, determinism)
- Unit suite: `activeSkillsSpaceElemental` (Space & Crowd Control + Elemental & Ailment Overdrive)
- Unit suite: `activeSkillsMobilityBreakers` (Mobility & Deception + Telemetry & Boss-Breakers)
- Browser suite: `activeSkillsVfx` (WebGPU/TSL + `Line2NodeMaterial` pool, `?forceWebGL=1`, read-only sync)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry defines all 16 active skills with valid positive bounds | Planned unit test (activeSkillsCore) | TBD | Pending implementation |
| Equipping hardware binds active skill slot and fires on action | Planned unit test (activeSkillsCore) | TBD | Pending implementation |
| Gravity Well Sink pulls enemies inward faster over cyan paint | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Cryo-Bulkhead Stasis Dome halts projectiles and freezes enemies | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Magnetic Scrap Vortex shreds armor and absorbs Tier 1 drops into tape | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Kinetic Repulsor Slam reflects projectiles and triggers wall-slam stagger | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Arc-Chain Singularity chains targets, applies shock, and adds static debt | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Slag Meltdown Nova converts floor paint to amber and ignites enemies | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Corrosive Slurry Trench writes ochre corridor and strips armor | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Thermal Lance Sweep pierces cover and restricts dodge during channel | Planned unit test (activeSkillsSpaceElemental) | TBD | Pending implementation |
| Phase-Shift Decoy Detonation translocates K-04 and detonates decoy | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| Optic Mirror Clone mimics 3 player attacks and expires | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| Voltage Tether pulls light enemies and dashes K-04 to bosses | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| Blink-Strike Execution resets cooldown and spreads ailments on kill | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| Telemetry Time-Dilation slows enemies to 40 percent step rate | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| EMP Blackout Pulse strips shields and cancels boss windup | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| Capacitor Overdrive Surge eliminates energy costs and backfires on high static debt | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| Orbital Rail-Lock deals delayed kinetic strike and stamps void paint | Planned unit test (activeSkillsMobilityBreakers) | TBD | Pending implementation |
| Active skill VFX pool renders cleanly on WebGPU and forceWebGL without mutating sim | Planned browser test (activeSkillsVfx) | TBD | Pending implementation |
| Identical seeds and active skill inputs yield byte-identical snapshots | Planned unit test (activeSkillsCore) | TBD | Pending implementation |
