# Design: Game-Changing Active Skills Catalog

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../AGENTS.md) (fixed `1/60 s` step, pure `src/sim/` with no `three`/DOM/wall-clock, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` parity, 60 FPS frame budget).
- Applicable skills in `.agents/skills/`:
  - `game-systems` (ECS traits, fixed-step ordering, deterministic `createRng` streams, save/snapshot schemas)
  - `threejs-webgpu-tsl` (`Line2NodeMaterial`, TSL `MeshBasicNodeMaterial` / `MeshPhysicalNodeMaterial`, `userData` uniforms, zero raw GLSL)
  - `look-and-lighting` (hard sci-fi Sector Zero palette, clamped emissive bloom, wet concrete readability)
  - `game-feel` (hit-stop, camera impulse, two-channel action feedback, input buffering)
  - `ui-input-accessibility` (device-independent `Actions`, WCAG-AA 4-slot skill bar with cooldown/key labels)
  - `test-strategy` & `verify-game` (unit scenario tests, Chromium browser VFX tests, `npm run verify`)

## Architecture & Module Map

### 1. Pure Simulation (`src/sim/` — zero `three`, zero DOM)

- **`src/sim/items/types.ts` & `src/sim/items/affixes.ts`**:
  - Add `ActiveSkillId` (16-member string literal union) and optional `activeSkill?: ActiveSkillId` on `Item`.
  - Equipping items in `weapon`, `head`, `chest`, `gloves`, `boots`, or `lanyard` updates the player's deterministic 4-slot `ActiveSkillLoadout` (slots `0..3` filled in canonical slot order, or swapped explicitly via `Command` `{ type: 'bindSkill', skillId, slot }`).
- **`src/sim/actions.ts`**:
  - Extend `Actions` with `skillSlot: 0 | 1 | 2 | 3 | null` (device-independent action index; game input maps `Q/E/R/F` and gamepad chords to `0..3`).
  - Add `{ type: 'cast_skill'; skillId: ActiveSkillId; aimX?: number; aimZ?: number }` to `DebugCommand` for deterministic test/sandbox invocation.
- **`src/sim/traits.ts` & `src/sim/create.ts`**:
  - Add `ActiveSkills` trait on the player entity holding `{ slots: ActiveSkillSlotState[4], overdriveSteps: number, channelSkill: ActiveSkillId | null, channelSteps: number }` where each slot stores `{ skillId, cooldownSteps, maxCooldownSteps }`.
  - Add `ActiveSkillZone` entity trait for persistent spatial fields (`gravity_well_sink`, `cryo_bulkhead_stasis_dome`, `slag_meltdown_nova`, `telemetry_time_dilation`, `orbital_rail_lock`, `magnetic_scrap_vortex`, `optic_mirror_clone`, `voltage_tether`) with deterministic `remainingSteps`, `tickTimer`, `radius`, `originX`, `originZ`, and `ownerId`.
- **`src/sim/systems/activeSkills.ts`** (new, plus `src/sim/systems/activeSkillDefs.ts` pure-data catalog):
  - `ACTIVE_SKILL_DEFS: Record<ActiveSkillId, ActiveSkillDef>` defines `archetype`, `name`, `energyCost`, `cooldownSteps`, `range`, `radius`, `durationSteps`, and `paintSynergy`.
  - `activeSkillStep(sim, actions)` executes in `src/sim/step.ts` right after `playerStep` and before `combatStep` / `projectileStep` / `ailmentStep`:
    1. Ticks down `cooldownSteps`, `overdriveSteps`, and active `ActiveSkillZone` entities.
    2. Consumes `actions.skillSlot` (or debug `cast_skill`), validates energy (`0` during `Capacitor Overdrive Surge`) and cooldown (`0`), deducts energy, sets cooldown, and spawns zone/beam/tether/clone effects.
    3. Applies spatial constraints cleanly: `Cryo-Bulkhead Stasis Dome` freezes matching `Projectile` velocities inside `radius`; `Telemetry Time-Dilation` applies a deterministic `2-of-5` (`40%`) step gate to enemies and projectiles inside `radius`; `Kinetic Repulsor Slam` reverses projectile vectors inside `5.0 m` and computes wall-tile collision impulses; `Gravity Well Sink` pulls non-boss enemies inward and prevents `Drop` auto-pickup until expiry; `Orbital Rail-Lock` commits at step `90` and stamps `void` (`7`) + `amber` (`4`) cells on `PaintGrid`.
- **`src/sim/events.ts` & `src/sim/summary.ts`**:
  - Add `SimEvent` variants: `skillCast`, `skillTick`, `skillDetonate`, `skillExpire`, and `skillReflect`.
  - Expose `snapshot().player.activeSkills` (`{ slots, overdriveSteps, channelSkill }`) and `snapshot().activeSkillZones` count/metadata for headless assertions.

### 2. Engine & Input (`src/engine/`)

- **`src/engine/input.ts`**:
  - Bind four rebindable skill action keys (`KeyQ`, `KeyE`, `KeyR`, `KeyF` by default) plus gamepad shoulder combos into `Actions.skillSlot` (`0..3`), never leaking raw key state into `src/sim`.
- **`src/engine/audio/`**:
  - Map `skillCast`, `skillDetonate`, and `skillReflect` events to layered procedural `zzfx` / `tone` industrial synthesis effects (sub-bass gravity thump, cryo bulkhead hiss, arc crackle, railgun transient) respecting the `-18 LUFS` master limiter.

### 3. WebGPU / TSL Rendering & HUD (`src/game/`)

- **`src/game/view/fx/activeSkillsVfx.ts`** (new, mounted inside `FxView` in `src/game/view/fx/index.ts`):
  - **Zero raw GLSL, zero per-frame allocations**: pre-allocates pooled instanced rings, geodesic cryo dome shells, `Line2NodeMaterial` telegraphs/arcs/tethers, and plasma beam cylinders at view creation and toggles `visible` / `userData` uniforms from `ActiveSkillZone` state and `SimEvent`s.
  - **TSL Node Shaders (`three/tsl` + `three/webgpu`)**:
    - *Gravity Well Sink*: radial UV vortex swirl on `MeshBasicNodeMaterial` (`#7a3cff` accretion rim).
    - *Cryo-Bulkhead Stasis Dome*: `MeshPhysicalNodeMaterial` translucent shell with TSL hex-grid Fresnel edge (`#18e0d0`).
    - *Magnetic Scrap Vortex*: instanced ferro-shards with metallic TSL rim glint (`#c8922a` / `#18e0d0`).
    - *Kinetic Repulsor Slam*, *Arc-Chain Singularity*, *Voltage Tether*, *Orbital Rail-Lock*: `Line2NodeMaterial` with TSL animated dash/jitter/countdown nodes (`?forceWebGL=1` tested).
    - *Slag Meltdown Nova* & *Corrosive Slurry Trench*: additive floor-overlay TSL cellular heat/caustic shader nodes (`#ffb347` / `#76e62e`).
    - *Thermal Lance Sweep*: additive scrolling plasma cylinder (`#ffb347` core, `#ff2e88` sheath).
    - *Phase-Shift Decoy*, *Optic Mirror Clone*, *Blink-Strike Execution*, *Telemetry Time-Dilation*: TSL scanline/chromatic-offset/dilation-ring shaders; *EMP Blackout Pulse* & *Capacitor Overdrive Surge* drive `flicker` fixture dips and `heroMesh.ts` `userData` surge rim.
  - **Quality Tiers**: `low` tier caps particle bursts and disables secondary refraction shells while preserving core readable silhouettes and `Line2NodeMaterial` telegraphs within the `150` draw-call budget.
- **`src/game/hud/`**:
  - Sync the 4-slot active skill bar (`skillId`, `cooldownPct`, `energyReady`, `keyLabel`) into `HudState` and render high-contrast HTML/CSS skill slots with tooltip synergies.

## Catalog Summary: Archetypes, Synergies, and Trade-offs

| Archetype | Skill | Cost / CD (steps) | Paint & Ailment Synergy | Built-in Trade-off |
|---|---|---|---|---|
| Space & CC | *Gravity Well Sink* | 35 E / 480 | `+40%` pull speed on `cyan` paint; `+25%` AoE damage taken | Drags loose `Drop` items to core until expiry |
| Space & CC | *Cryo-Bulkhead Stasis Dome* | 40 E / 600 | `100` `cryo`/30 steps; heavy hit triggers *Shatter* (`white` paint) | Halted enemy projectiles stay live hazards inside dome |
| Space & CC | *Magnetic Scrap Vortex* | 30 E / 540 | Coats blades in `ochre`/`crimson` (`poison`/`burn` on hit) | Consumes nearby Tier 1 drops into `tape` salvage |
| Space & CC | *Kinetic Repulsor Slam* | 25 E / 360 | `+35%` slide on `foam`/`cyan`; reflects projectiles (`1.6x`) | Scatters melee packs away unless paired with pull |
| Elemental | *Arc-Chain Singularity* | 35 E / 420 | `cyan` adds `+1` bounce; hits on `burn` trigger *Overload* | Adds `+25` `staticDebt` on cast |
| Elemental | *Slag Meltdown Nova* | 45 E / 600 | Converts `ochre`/`crimson` to molten `amber`; `poison` -> *Volatile Slag* | Overwrites tactical `ochre`/`crimson`; adds `burn` to K-04 in slag |
| Elemental | *Corrosive Slurry Trench* | 30 E / 450 | Writes `ochre`; `+30%` `poison` DoT on `ochre`; ignites to slag | `ochre` slows K-04 (`0.6x`) without anchor boots |
| Elemental | *Thermal Lance Sweep* | 50 E / 540 | Scorches `amber`; `+60%` *Thermal Shock* crit vs `cryo` targets | Locks move speed to `35%` and blocks dodge for `45` steps |
| Mobility | *Phase-Shift Decoy Detonation* | 30 E / 420 | `cyan` doubles blast radius (`6.0 m`); cleanses `burn` on warp | Clamped by wall tiles; adds `+25` `staticDebt` |
| Mobility | *Optic Mirror Clone* | 35 E / 540 | Doubles `halberd` paint streaks and `baton` `staticDebt` gain | Shatters immediately on any AoE or EMP hit |
| Mobility | *Voltage Tether* | 20 E / 300 | Dragging across `ochre`/`amber` adds `+35%` damage/m | Yanks K-04 into boss melee windup range |
| Mobility | *Blink-Strike Execution* | 25 E / 360 | `<35%` HP `260%` dmg + kill reset; spreads `50%` target ailments | Full `360`-step CD on failed kill; `+1` `Friction` on shielded elite |
| Boss-Breaker | *Telemetry Time-Dilation* | 45 E / 720 | `0.4x` enemy/projectile step rate; extends `stagger` `2.5x` | K-04 cooldowns, regen, and self-ailments tick at `1.0x` |
| Boss-Breaker | *EMP Blackout Pulse* | 40 E / 600 | Strips `100%` shields, cancels boss windups, `+1.5 m` on `cyan` | Destroys own clone and dims visor HUD clarity for `90` steps |
| Boss-Breaker | *Capacitor Overdrive Surge* | 0 E / 720 | `2x` attack speed, `0` energy costs, `+8` `staticDebt` per swing | Unspent `staticDebt > 50` at expiry inflicts `60` `shock` on K-04 |
| Boss-Breaker | *Orbital Rail-Lock* | 50 E / 780 | Guaranteed crit vs CC'd foes; stamps `void` (`7`) + `amber` (`4`) | `90`-step lock delay; `void` cell permanently blocks paint |
