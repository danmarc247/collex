# Verification Traceability: survival-passive-skills-system

Planned test targets (created when implementation begins — see `tasks.md` 3.3–3.5):
- Unit suite: `survivalPassives` (sim ECS trait, unlocks, all 8 passives, cooldowns, `passiveProc` events, determinism)
- Browser suite: `survivalPassivesHud` (HUD survival passive icon strip, active procs, cooldowns, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Unlocking passives from items rig modules and level-up milestones | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Identical seeds and actions yield identical PassiveSkills state | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Emergency Capacitor prevents lethal hit and enters cooldown | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Emergency Capacitor does not trigger while on cooldown | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Reactive Carapace stacks armor and damage reduction on consecutive hits | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Kinetic Siphon restores HP and recharges Capacitor Shield on crits and kills | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Thermal Grounding reduces ailment buildup and DoT tick damage | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Adrenaline Surge activates below 35 percent HP and clears when healed | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Evade Phase grants damage reduction and deflects one projectile after dodge | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Auto-Stim Injector fires a carried stimpack below 20 percent HP | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Reinforced Bulkhead regenerates over-shield while still or near cover | Planned unit test (survivalPassives) | TBD | Pending implementation |
| Passive procs emit passiveProc SimEvent for audio and VFX | Planned unit test (survivalPassives) | TBD | Pending implementation |
| HUD survival passive strip displays active procs and cooldowns | Planned browser test (survivalPassivesHud) | TBD | Pending implementation |
