# Proposal: Item-Granted Active Skills (1-2-3-4 Hotbar)

## Problem

Unit K-04 currently has primary weapon attacks (`LMB`/`RMB`), a dodge roll (`Space`), and a stim heal (`Q`), while equipped armor, lanyards, weapons, and socketed `lens`/`cue` modules only contribute passive stats and rule hooks. Players have no `1`–`4` active skill hotbar whose abilities come directly from equipped gear, limiting build expression and tactical combat variety.

## Proposal

1. **Hotbar Input & Actions (`1`–`4`)**:
   - Wire `skill1`..`skill4` into `src/engine/input.ts` (`Digit1`–`Digit4` by default, plus gamepad shoulder-face chords) and `src/sim/actions.ts` (`skill1`–`skill4` boolean actions and slot-rebind commands).
2. **Item-Granted Skill Loadout**:
   - Add `grantedSkills: SkillId[]` to `Item` in `src/sim/items/types.ts` across all gear slots (`weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`) and socketed `lens`/`cue` modules.
   - Equipping or socketing an item auto-assigns its granted skills to open `1`–`4` slots; players can swap/rebind skills across `1`–`4` in the Inventory/Character sheet; unequipping cleanly removes the granted skill and immediately cancels any active channel.
3. **Deterministic Fixed-Step Skill Engine**:
   - Implement `src/sim/systems/skills.ts` running at `1/60 s` with `SKILL_DEFS` (energy cost, cooldown steps, multi-charge stacks, `windup`/`active`/`recovery` phases, dodge-cancelability) and `SimEvent` emissions (`skillCast`, `skillHit`, `skillReady`).
4. **HUD `1-2-3-4` Skill Bar**:
   - Render clickable slots `1`–`4` in `src/game/hud/actionDock.ts` with radial cooldown sweeps, charge badges, energy-dim state, and tooltips naming the granting equipped item.

## Out of Scope

- Passive skill trees, talent matrices, or XP-unlocked character abilities.
- New 3D models, external audio packs, or third-party npm packages.
- Enemy-cast versions of item skills or multiplayer skill replication.

## Rules & Dependencies

- Complies with [AGENTS.md](../../../../AGENTS.md): zero `three`/DOM imports in `src/sim/`, deterministic `1/60 s` execution, `?forceWebGL=1` parity, and no new packages or external assets.
