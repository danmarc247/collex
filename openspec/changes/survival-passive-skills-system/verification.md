# Verification Traceability: survival-passive-skills-system

Test suites:
- Unit suite: `survivalPassives` (state per world, unlocks, all 8 passives, cooldowns, `passiveProc` events, determinism)
- Browser suite: `survivalPassivesHud` (HUD survival passive icon strip, active procs, cooldowns, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Unlocking passives from items rig modules and level-up milestones | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — unlocks passives from items, rig modules, and level milestones and aggregates static stats |
| Identical seeds and actions yield identical PassiveSkills state | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — produces deeply identical PassiveSkillsState across identical seed and 240-step sequences |
| Emergency Capacitor prevents lethal hit and enters cooldown | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — prevents lethal damage with 15% HP floor, 120-step Capacitor Shield, and 2700-step cooldown |
| Emergency Capacitor does not trigger while on cooldown | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — does not trigger cheat-death while on cooldown |
| Reactive Carapace stacks armor and damage reduction on consecutive hits | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — stacks armor and up to 35% DR on consecutive hits and expires after 240 idle steps |
| Kinetic Siphon restores HP and recharges Capacitor Shield on crits and kills | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — restores HP and recharges Capacitor Shield on crits and kills |
| Thermal Grounding reduces ailment buildup and DoT tick damage | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — reduces ailment buildup by 30% and DoT tick damage by 25% only when unlocked |
| Adrenaline Surge activates below 35 percent HP and clears when healed | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — activates below 35% HP with speed/energy/dodge-cooldown bonuses and clears when healed |
| Evade Phase grants damage reduction and deflects one projectile after dodge | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — opens a 90-step window on dodge, deflects 1 projectile, and applies 30% DR to subsequent hits |
| Auto-Stim Injector fires a carried stimpack below 20 percent HP | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — automatically fires a stimpack below 20% HP and respects stim count and cooldown |
| Reinforced Bulkhead regenerates over-shield while still or near cover | `tests/unit/sim/survivalPassives.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — regenerates Over-Shield when standing still or near cover and decays when exposed |
| Passive procs emit passiveProc SimEvent for audio and VFX | `tests/unit/audio/passiveSounds.test.ts`, `tests/unit/fx/passiveCue.test.ts` | Collex-49no.8 | Vitest passed 2026-12-23 at 4423d916 — the events of a deflected projectile and of a survived killing hit reach their sound and ring; per-hit passives stay silent |
| HUD survival passive strip displays active procs and cooldowns | `tests/unit/hud/statusChips.test.ts`, `tests/browser/survivalPassivesHud.browser.test.ts` | Collex-49no.11 | Vitest passed 2026-12-22 at 80c6db36 — renders all 8 survival passives with short codes, active highlights, stack/shield (SHD, OVR) readouts, and cooldown countdowns |
