# Proposal: Survival Passive Skills System

## Problem

Unit K-04's survivability currently relies only on static equipment armor, flat HP (`retention`), dodge iframes, and manual stimpacks (`F` / `useStim`). High-pressure Sector Zero encounters and deep Stacks runs lack reactive defensive layers, cheat-death safety nets, cover/positioning rewards, or automated emergency recovery, and neither gear/rig modules nor character level-ups grant hard sci-fi defensive passive systems.

## Proposal

1. **Deterministic Survival Passive Engine (`survival-passives` in `src/sim/`)**:
   - Store K-04's unlocked passives, internal cooldowns, Capacitor Shield, Over-Shield, and reactive stacks in a deterministic ECS `PassiveSkills` trait running on the fixed `1/60 s` step (`60` steps = `1 s`).
   - Unlock and scale passives through three deterministic sources: equipped gear affixes/effects, Rig Frame socket modules, and `Run.level` milestone unlocks, aggregated into `sim.p.stats` during `refreshStats()`.
   - Implement eight hard sci-fi survival passives:
     - **Emergency Capacitor**: lethal hit leaves K-04 at `15%` max HP, grants a `2 s` (`120`-step) Capacitor Shield, and enters a `45 s` (`2700`-step) cooldown.
     - **Reactive Carapace**: consecutive hits ramp flat armor and damage reduction up to `+35%` for `4 s` (`240` steps).
     - **Kinetic Siphon**: crits and kills restore HP and recharge Capacitor Shield.
     - **Thermal Grounding**: reduces burn/poison/shock buildup by `30%` and DoT tick damage by `25%`.
     - **Adrenaline Surge**: below `35%` HP, grants `+25%` move speed, `+40%` energy regen, and faster dodge recovery.
     - **Evade Phase**: `1.5 s` (`90`-step) post-dodge window grants `30%` damage reduction and deflects `1` hostile projectile.
     - **Auto-Stim Injector**: automatically fires a carried stimpack below `20%` HP with zero manual input.
     - **Reinforced Bulkhead**: standing still or fighting near cover regenerates Over-Shield.
   - Emit `{ type: 'passiveProc', ... }` `SimEvent` notifications and expose passive telemetry in `summarize()` (`snapshot().player.passives`).

2. **Audio/VFX & HUD Survival Strip (`src/engine/` & `src/game/`)**:
   - Consume `passiveProc` read-only in audio (`zzfx`/`tone`) and FX views (`three/webgpu`, `three/tsl`).
   - Add a compact, WCAG-AA survival passive icon strip to the HTML/CSS HUD showing active procs, stacks, shield gauges, and cooldown timers.

## Out of Scope

- Active skill hotbar cooldown abilities, manual shield-toggle inputs, or enemy-side passive skills.
- Fantasy/magic mechanics (only hard sci-fi capacitors, plating, injectors, and phase deflectors).
- New npm packages, external 3D models, or audio asset files (uses existing `koota`, `three/webgpu`, `three/tsl`, and procedural audio).

## Rules & Dependencies

- Adheres to all rules in [AGENTS.md](../../../../AGENTS.md): pure `src/sim/` (zero `three`/DOM), deterministic `1/60 s` step, `three/webgpu` + `three/tsl` only, and `?forceWebGL=1` compatibility.
- No new packages or external assets required.
