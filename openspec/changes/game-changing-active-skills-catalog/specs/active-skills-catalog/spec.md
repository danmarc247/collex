# Capability: Active Skills Catalog

## ADDED Requirements

### Requirement: Active Skill Catalog Registry
The simulation SHALL define a pure-data `ACTIVE_SKILL_DEFS` registry in `src/sim/` covering all 16 active skills across 4 tactical archetypes (`space_cc`, `elemental_overdrive`, `mobility_deception`, `telemetry_breaker`), specifying `archetype`, `energyCost`, `cooldownSteps`, `range`, `radius`, and `durationSteps`.

#### Scenario: Registry defines all 16 active skills with valid positive bounds
- **GIVEN** the simulation module `src/sim/systems/activeSkillDefs.ts` is loaded
- **WHEN** `ACTIVE_SKILL_DEFS` is inspected across all 4 archetypes
- **THEN** exactly `16` unique `ActiveSkillId` entries exist (`4` per archetype) with `cooldownSteps > 0`, `energyCost >= 0`, and `range >= 0`

### Requirement: Item-Granted Loadout Slots and Activation
Equipping Collex items with an `activeSkill` field SHALL populate up to 4 active skill slots (`0..3`) on the player `ActiveSkills` trait. Triggering `Actions.skillSlot` when off cooldown and energy suffices SHALL deduct `energyCost`, set `cooldownSteps`, emit `skillCast`, and expose state in `snapshot().player.activeSkills`.

#### Scenario: Equipping hardware binds active skill slot and fires on action
- **GIVEN** Unit K-04 has `100` energy and equips a module granting `gravity_well_sink`
- **WHEN** `Actions.skillSlot` is set to `0` and `step()` runs once
- **THEN** `snapshot().player.activeSkills.slots[0].skillId` is `'gravity_well_sink'`
- **AND** `snapshot().player.energy` decreases by `35`, `cooldownSteps` equals `479`, and `sim.events` emits `skillCast`

### Requirement: Gravity Well Sink
Casting `gravity_well_sink` (35 energy, 480-step cooldown) SHALL spawn a `6.5 m` singularity zone at aim (max `8.0 m`) for `180` steps, pulling non-boss enemies inward at `7.5 m/s` (`+40%` faster on `cyan` paint) and raising AoE damage taken inside by `25%`, while also pulling loose floor drops toward the core.

#### Scenario: Gravity Well Sink pulls enemies inward faster over cyan paint
- **GIVEN** two standard enemies `5.0 m` from the target zone, one on bare concrete and one on `cyan` paint
- **WHEN** `gravity_well_sink` is cast and `step()` advances `30` steps
- **THEN** both enemies move closer to the zone center and the enemy on `cyan` paint closes `40%` more distance

### Requirement: Cryo-Bulkhead Stasis Dome
Casting `cryo_bulkhead_stasis_dome` (40 energy, 600-step cooldown) SHALL deploy a `4.5 m` dome for `210` steps that halts enemy projectiles entering its radius and applies `100` `cryo` buildup every `30` steps, freezing mobs so heavy hits trigger Shatter (`+45%` damage, `white` paint); halted projectiles remain live until dispersed or expired.

#### Scenario: Cryo-Bulkhead Stasis Dome halts projectiles and freezes enemies
- **GIVEN** an enemy projectile and a standard mob inside the `4.5 m` dome radius
- **WHEN** `cryo_bulkhead_stasis_dome` is cast and `step()` advances `35` steps
- **THEN** the projectile velocity inside the dome is `0` and the mob transitions to `frozen`

### Requirement: Magnetic Scrap Vortex
Casting `magnetic_scrap_vortex` (30 energy, 540-step cooldown) SHALL shred `35%` enemy armor within `5.5 m` and orbit up to `8` shrapnel blades around K-04 (`3.2 m`, `240` steps, `14` damage per `15` steps), coating blades in `ochre` or `crimson` paint (`poison`/`burn` buildup) while converting nearby Tier 1 floor drops into `tape`.

#### Scenario: Magnetic Scrap Vortex shreds armor and absorbs Tier 1 drops into tape
- **GIVEN** an armored enemy within `5.5 m` and an uncollected Tier 1 item drop within `3.2 m`
- **WHEN** `magnetic_scrap_vortex` is cast and `step()` advances `30` steps
- **THEN** the enemy armor reduction increases by `35%`, the Tier 1 drop is consumed, and `snapshot().player.currencies.tape` increases

### Requirement: Kinetic Repulsor Slam
Casting `kinetic_repulsor_slam` (25 energy, 360-step cooldown) SHALL emit a `5.0 m` radial impulse (`11.0 m/s` knockback, `+35%` slide on `foam` or `cyan`), triggering `+85%` wall-slam damage and `120` boss stagger on wall collision within `18` steps, and reflecting enemy projectiles inside `5.0 m` at `1.6x` damage.

#### Scenario: Kinetic Repulsor Slam reflects projectiles and triggers wall-slam stagger
- **GIVEN** an enemy projectile `3.0 m` away and a boss `1.5 m` from a wall tile inside `5.0 m`
- **WHEN** `kinetic_repulsor_slam` is cast and `step()` advances `12` steps
- **THEN** the projectile velocity reverses with `1.6x` damage and the boss enters `stagger` after hitting the wall

### Requirement: Arc-Chain Singularity
Casting `arc_chain_singularity` (35 energy, 420-step cooldown) SHALL chain high-voltage lightning across up to `8` enemies within `4.5 m` hops (`+1` hop on `cyan` paint), dealing `32` scaling arc damage and `100` `shock` buildup per target, detonating Overload vs `burn`, and adding `+25` `staticDebt` to K-04.

#### Scenario: Arc-Chain Singularity chains targets, applies shock, and adds static debt
- **GIVEN** `4` enemies spaced `3.0 m` apart, one standing on `cyan` paint, and K-04 at `0` `staticDebt`
- **WHEN** `arc_chain_singularity` is cast and `step()` resolves
- **THEN** all `4` enemies have active `shock` status and `snapshot().player.staticDebt` increases by `25`

### Requirement: Slag Meltdown Nova
Casting `slag_meltdown_nova` (45 energy, 600-step cooldown) SHALL detonate after `30` steps across `7.0 m`, converting `ochre` and `crimson` cells into molten `amber` paint for `240` steps (`18` thermal damage + `45` `burn` every `20` steps, Volatile Slag vs `poison`) while inflicting `15` `burn` per `60` steps on K-04 while standing inside.

#### Scenario: Slag Meltdown Nova converts floor paint to amber and ignites enemies
- **GIVEN** an enemy on `ochre` paint inside `7.0 m` of K-04
- **WHEN** `slag_meltdown_nova` is cast and `step()` advances `55` steps
- **THEN** the `ochre` cell converts to `amber` (`4`) and the enemy takes thermal damage and `burn` buildup

### Requirement: Corrosive Slurry Trench
Casting `corrosive_slurry_trench` (30 energy, 450-step cooldown) SHALL spray a `9.0 m x 2.6 m` `ochre` paint corridor over `24` steps, stripping `40%` enemy armor for `300` steps and applying `35` `poison` buildup per `20` steps (`+30%` poison DoT on `ochre`); K-04 suffers `ochre` `0.6x` slowdown unless wearing anchor boots.

#### Scenario: Corrosive Slurry Trench writes ochre corridor and strips armor
- **GIVEN** bare concrete floor cells along K-04's aim vector containing an armored enemy
- **WHEN** `corrosive_slurry_trench` is cast and `step()` advances `24` steps
- **THEN** corridor floor cells hold `ochre` (`3`) and the enemy suffers `40%` armor shred and `poison` buildup

### Requirement: Thermal Lance Sweep
Casting `thermal_lance_sweep` (50 energy, 540-step cooldown) SHALL channel a `12.0 m` piercing plasma beam for `90` steps (`16` damage + `25` `burn` per `10` steps, `+60%` crit vs `cryo`), slicing destructible cover and scorching `amber` paint, while locking K-04 to `35%` move speed and blocking dodge for `45` steps.

#### Scenario: Thermal Lance Sweep pierces cover and restricts dodge during channel
- **GIVEN** a destructible cover barrier between K-04 and an enemy within `12.0 m`
- **WHEN** `thermal_lance_sweep` is cast and `step()` advances `20` steps while `dodge` is pressed
- **THEN** both the barrier and enemy take damage and K-04 remains channeling without entering `dodge` state

### Requirement: Phase-Shift Decoy Detonation
Casting `phase_shift_decoy_detonation` (30 energy, 420-step cooldown) SHALL translocate K-04 `6.5 m` (clamped by walls, `12` i-frames, cleansing `burn` if departing `cyan`), add `25` `staticDebt`, and leave a `150`-step `Decoy` taunting within `7.0 m` before detonating for `65` arc damage + `80` `shock` (`6.0 m` radius on `cyan`).

#### Scenario: Phase-Shift Decoy Detonation translocates K-04 and detonates decoy
- **GIVEN** K-04 on `cyan` paint with active `burn` and an enemy `2.5 m` away
- **WHEN** `phase_shift_decoy_detonation` is cast and `step()` advances `150` steps
- **THEN** K-04 moves up to `6.5 m`, `burn` is cleansed, a `Decoy` taunts and detonates at `6.0 m`, and the enemy receives `shock` buildup

### Requirement: Optic Mirror Clone
Casting `optic_mirror_clone` (35 energy, 540-step cooldown) SHALL spawn a holographic clone offset `1.8 m` for `360` steps or `3` weapon combos that mirrors every player attack at `65%` weapon damage with full paint and `staticDebt` buildup; any enemy AoE or EMP hit immediately destroys the clone.

#### Scenario: Optic Mirror Clone mimics 3 player attacks and expires
- **GIVEN** `optic_mirror_clone` is active beside K-04 within weapon range of an enemy
- **WHEN** K-04 executes `3` attack combo hits
- **THEN** the enemy receives `3` mirrored clone hits at `65%` damage and the clone expires after the third combo

### Requirement: Voltage Tether
Casting `voltage_tether` (20 energy, 300-step cooldown) SHALL latch onto the first enemy within `10.0 m` for `90` steps, yanking light targets (`mass <= 1.0`) `6.5 m` toward K-04 (`+35%` damage/m over `ochre`/`amber`) or dashing K-04 (`15` i-frames) into heavy bosses with `40` `shock` buildup.

#### Scenario: Voltage Tether pulls light enemies and dashes K-04 to bosses
- **GIVEN** a light enemy at `8.0 m` in run A and a heavy boss at `8.0 m` in run B
- **WHEN** `voltage_tether` latches in each simulation and `step()` advances `30` steps
- **THEN** in run A the enemy is pulled toward K-04 and in run B K-04 dashes into melee range of the boss

### Requirement: Blink-Strike Execution
Casting `blink_strike_execution` (25 energy, 360-step cooldown) SHALL dash up to `8.0 m` through the lowest-HP target in a `2.0 m` aim cone, dealing `140%` damage (`260%` below `35%` HP). Killing within `10` steps resets cooldown to `0`, refunds `15` energy, and spreads `50%` of target ailments (`3.0 m`); failing adds `+1` `Friction` on shielded elites.

#### Scenario: Blink-Strike Execution resets cooldown and spreads ailments on kill
- **GIVEN** a `burn`-afflicted enemy at `20%` HP within `8.0 m` and an adjacent healthy enemy `2.0 m` away
- **WHEN** `blink_strike_execution` executes and kills the low-HP target within `10` steps
- **THEN** slot `cooldownSteps` resets to `0`, `15` energy is refunded, and the adjacent enemy gains `burn` buildup

### Requirement: Telemetry Time-Dilation
Casting `telemetry_time_dilation` (45 energy, 720-step cooldown) SHALL anchor a `6.0 m` zone for `240` steps where enemies and enemy projectiles advance on a deterministic `2-of-5` (`0.4x`) step cadence, extending enemy `stagger` windows by `2.5x`, while K-04 moves, cools down, and ticks self-ailments at `1.0x`.

#### Scenario: Telemetry Time-Dilation slows enemies to 40 percent step rate
- **GIVEN** an enemy projectile and an enemy inside the `6.0 m` zone
- **WHEN** `telemetry_time_dilation` is cast and `step()` runs `50` steps
- **THEN** the projectile advances only `20` simulation steps of travel while K-04 moves for all `50` steps

### Requirement: EMP Blackout Pulse
Casting `emp_blackout_pulse` (40 energy, 600-step cooldown) SHALL emit an `8.0 m` pulse (`+1.5 m` on `cyan`) that strips `100%` shields, interrupts enemy `windup` states into `90`-step `stagger`, disables turrets/drones for `240` steps, and applies `60` `shock` buildup, while destroying K-04's own clone and dimming visor HUD clarity for `90` steps.

#### Scenario: EMP Blackout Pulse strips shields and cancels boss windup
- **GIVEN** a boss in `windup` state with active energy shields inside `8.0 m`
- **WHEN** `emp_blackout_pulse` is cast and `step()` runs once
- **THEN** boss shields drop to `0`, boss state transitions to `stagger` for `90` steps, and `sim.events` emits `skillDetonate`

### Requirement: Capacitor Overdrive Surge
Casting `capacitor_overdrive_surge` (0 energy, 720-step cooldown) SHALL grant `300` steps of `+100%` attack speed, `0` energy cost on dodges and active skills, and `+8` `staticDebt` per attack across all weapon classes; ending with `staticDebt > 50` inflicts `60` `shock` buildup and `120` steps of `50%` slower energy regen on K-04.

#### Scenario: Capacitor Overdrive Surge eliminates energy costs and backfires on high static debt
- **GIVEN** K-04 activates `capacitor_overdrive_surge` and finishes `300` steps with `72` `staticDebt`
- **WHEN** `step()` completes step `301`
- **THEN** attacks during the window cost `0` dodge/skill energy and K-04 receives `60` `shock` buildup at expiry

### Requirement: Orbital Rail-Lock
Casting `orbital_rail_lock` (50 energy, 780-step cooldown) SHALL paint a `3.5 m` target lock up to `12.0 m` for `90` steps before impacting for `420%` weapon damage (guaranteed crit `+50%` vs CC'd foes), `180` boss stagger, `50%` armor shred (`300` steps), and permanent `void` (`7`) + `amber` (`4`) floor paint.

#### Scenario: Orbital Rail-Lock deals delayed kinetic strike and stamps void paint
- **GIVEN** an enemy immobilized inside `3.5 m` of the lock center
- **WHEN** `orbital_rail_lock` is cast and `step()` advances `90` steps
- **THEN** the impact emits `skillDetonate`, deals critical damage, and stamps `void` (`7`) at the center hex

### Requirement: WebGPU and TSL Skill VFX Pipeline
All 16 active skills SHALL render via pooled `three/webgpu`, `three/tsl`, and `Line2NodeMaterial` objects in `src/game/view/fx/activeSkillsVfx.ts` with zero raw GLSL, zero per-frame allocations, read-only ECS inspection, and `?forceWebGL=1` WebGL 2 parity.

#### Scenario: Active skill VFX pool renders cleanly on WebGPU and forceWebGL without mutating sim
- **GIVEN** the game boots with `?test=1&forceWebGL=1` and casts `cryo_bulkhead_stasis_dome` and `orbital_rail_lock`
- **WHEN** `frame()` steps and renders across active zones
- **THEN** pooled TSL meshes and `Line2NodeMaterial` lock rings render without shader errors or ECS state mutation

### Requirement: Fixed-Step Determinism and Frame Budgets
Active skill simulation SHALL execute within `src/sim/` with zero wall-clock or `Math.random()` calls, keeping total `step()` execution under `4 ms` and total scene draw calls within `GAME.md` quality-tier limits (`150` low / `300` mid / `600` high).

#### Scenario: Identical seeds and active skill inputs yield byte-identical snapshots
- **GIVEN** two independent simulations initialized at `seed = 7` with identical equipped items
- **WHEN** both execute the same 360-step combat sequence casting 4 active skills
- **THEN** `snapshot().player.activeSkills` and enemy states are deeply identical between both runs
