# survival-passives Specification

## Purpose

The passive skills that keep the player alive: when they trigger, what they do and how the HUD shows it.

## Requirements

### Requirement: Deterministic PassiveSkills ECS Storage and Acquisition
The simulation SHALL keep a `PassiveSkills` state for Unit K-04, one per ECS world, storing unlocked passives, active window timers, shield pools, and step cooldowns. Passives SHALL unlock from equipped items, Rig Frame modules, and `Run.level` milestones, aggregate static bonuses into `sim.p.stats` during `refreshStats()`, and use zero wall-clock time or `Math.random()`.

#### Scenario: Unlocking passives from items rig modules and level-up milestones
- **GIVEN** a deterministic simulation at seed `7` with K-04 at level `1` and no passives unlocked
- **WHEN** an item granting `thermal_grounding`, a Rig Frame module granting `kinetic_siphon`, and `Run.level` reaching the `emergency_capacitor` milestone are applied before `refreshStats()`
- **THEN** `snapshot().player.passives.unlocked` contains `thermal_grounding`, `kinetic_siphon`, and `emergency_capacitor`
- **AND** aggregated sheet stats in `sim.p.stats` reflect their static defensive bonuses

#### Scenario: Identical seeds and actions yield identical PassiveSkills state
- **GIVEN** two independent simulations initialized with `seed = 7` and identical unlocked survival passives
- **WHEN** both execute the same `240`-step combat and dodge sequence
- **THEN** `snapshot().player.passives` is deeply identical between both simulations

### Requirement: Emergency Capacitor Cheat-Death
When `emergency_capacitor` is unlocked and its cooldown is `0`, a hit that would reduce HP to `0` or below SHALL clamp HP to `15%` of `Health.max`, activate a `2 s` (`120`-step) Capacitor Shield absorbing incoming damage, set a `45 s` (`2700`-step) cooldown, and emit a `passiveProc` event. Hits while cooldown `> 0` SHALL NOT re-trigger cheat-death.

#### Scenario: Emergency Capacitor prevents lethal hit and enters cooldown
- **GIVEN** K-04 has `emergency_capacitor` unlocked, `cooldownSteps === 0`, `Health.max === 100`, and `hp === 10`
- **WHEN** an incoming hit deals `40` post-mitigation damage during `step()`
- **THEN** `snapshot().player.hp` equals `15` and `snapshot().flow` remains `'playing'`
- **AND** `snapshot().player.passives.capacitorShield > 0` for `120` steps
- **AND** `snapshot().player.passives.cooldowns.emergency_capacitor` equals `2700`
- **AND** `sim.events` contains a `passiveProc` event with `passiveId: 'emergency_capacitor'`

#### Scenario: Emergency Capacitor does not trigger while on cooldown
- **GIVEN** K-04 has `emergency_capacitor` unlocked with `cooldowns.emergency_capacitor > 0` and `hp === 5`
- **WHEN** a lethal hit deals `25` damage and Capacitor Shield is `0`
- **THEN** K-04 dies (`snapshot().flow === 'dead'`)

### Requirement: Reactive Carapace and Kinetic Siphon
With `reactive_carapace` unlocked, taking consecutive hits SHALL ramp flat armor and percentage damage reduction up to `+35%` over max stacks for `4 s` (`240` steps), refreshing duration per hit. With `kinetic_siphon` unlocked, player critical hits and enemy kills SHALL deterministically restore HP and recharge Capacitor Shield.

#### Scenario: Reactive Carapace stacks armor and damage reduction on consecutive hits
- **GIVEN** K-04 has `reactive_carapace` unlocked with `0` stacks
- **WHEN** K-04 takes consecutive non-lethal hits within `240` steps until max stacks are reached
- **THEN** `snapshot().player.passives.carapaceStacks` increases up to the stack cap with damage reduction reaching `35%`
- **AND** after `240` steps without taking a hit, `carapaceStacks` resets to `0`

#### Scenario: Kinetic Siphon restores HP and recharges Capacitor Shield on crits and kills
- **GIVEN** K-04 has `kinetic_siphon` unlocked at `50 / 100` HP and `0` Capacitor Shield
- **WHEN** K-04 scores a critical hit and kills an enemy
- **THEN** `snapshot().player.hp > 50` and `snapshot().player.passives.capacitorShield > 0`

### Requirement: Thermal Grounding and Adrenaline Surge
With `thermal_grounding` unlocked, incoming `burn`, `poison`, and `shock` buildup SHALL be reduced by `30%` and active DoT tick damage SHALL be reduced by `25%`. With `adrenaline_surge` unlocked, while `hp / Health.max < 0.35`, K-04 SHALL gain `+25%` move speed, `+40%` energy regeneration, and faster dodge cooldown recovery.

#### Scenario: Thermal Grounding reduces ailment buildup and DoT tick damage
- **GIVEN** K-04 has `thermal_grounding` unlocked and baseline `0%` ailment resistance
- **WHEN** raw burn buildup equal to `100` and an active burn tick occur
- **THEN** applied buildup is `70` (`30%` reduction) and tick HP loss is `75%` of baseline (`25%` reduction)

#### Scenario: Adrenaline Surge activates below 35 percent HP and clears when healed
- **GIVEN** K-04 has `adrenaline_surge` unlocked and HP drops to `30 / 100`
- **WHEN** `step()` runs
- **THEN** `snapshot().player.passives.adrenalineActive` is `true`, effective move speed increases by `25%`, energy regen increases by `40%`, and dodge cooldown recovers faster
- **AND** after healing above `35%` HP, `adrenalineActive` becomes `false`

### Requirement: Evade Phase Projectile Deflection
With `evade_phase` unlocked, starting a dodge SHALL open a `1.5 s` (`90`-step) window granting `30%` damage reduction and arming `1` projectile deflection charge. The first hostile projectile hitting K-04 during that window SHALL be deflected with zero damage, consume the charge, and emit `passiveProc`.

#### Scenario: Evade Phase grants damage reduction and deflects one projectile after dodge
- **GIVEN** K-04 has `evade_phase` unlocked and executes a `dodge` action
- **WHEN** a hostile projectile strikes K-04 after `iframes` expire and within `90` steps, followed by a second hostile projectile within the same window
- **THEN** the first projectile is deflected with `0` damage and emits `passiveProc` (`phase: 'deflect'`)
- **AND** the second projectile deals `70%` of normal post-armor damage (`30%` damage reduction)

### Requirement: Auto-Stim Injector and Reinforced Bulkhead
With `auto_stim_injector` unlocked, dropping below `20%` HP with the injector ready and off internal cooldown SHALL automatically trigger a stimpack heal without `useStim` input. With `reinforced_bulkhead` unlocked, standing still or fighting adjacent to solid cover (a wall or an unbroken solid prop) SHALL regenerate Over-Shield up to cap.

#### Scenario: Auto-Stim Injector fires the reusable injector below 20 percent HP
- **GIVEN** K-04 has `auto_stim_injector` unlocked, a ready injector, `hp: 30 / 100`, and no active stim heal
- **WHEN** an enemy hit lowers HP to `15` and `step()` finishes
- **THEN** the shared injector cooldown starts, stim healing activates automatically, and `sim.events` contains `passiveProc` (`passiveId: 'auto_stim_injector'`)

#### Scenario: Reinforced Bulkhead regenerates over-shield while still or near cover
- **GIVEN** K-04 has `reinforced_bulkhead` unlocked and `overShield === 0`
- **WHEN** K-04 stands still or fights adjacent to a wall/solid prop for `60` steps
- **THEN** `snapshot().player.passives.overShield > 0` up to its configured Over-Shield cap

### Requirement: PassiveProc SimEvent and HUD Survival Strip
The simulation SHALL emit `{ type: 'passiveProc', passiveId, phase, value, cooldownSteps }` in `sim.events` for read-only audio and VFX consumers. `hudSync` SHALL copy active passive procs, stacks, shields, and cooldowns into `HudState`, and the HTML/CSS HUD SHALL render a WCAG-AA survival passive icon strip using labels and icons.

#### Scenario: Passive procs emit passiveProc SimEvent for audio and VFX
- **GIVEN** K-04 triggers `emergency_capacitor`, `evade_phase`, or `auto_stim_injector` during `step()`
- **WHEN** `sim.events` is inspected after the step
- **THEN** `sim.events` contains a `passiveProc` event with matching `passiveId`, `phase`, and `cooldownSteps`

#### Scenario: HUD survival passive strip displays active procs and cooldowns
- **GIVEN** K-04 has unlocked survival passives with `reactive_carapace` active and `emergency_capacitor` on cooldown in `?test=1&seed=7&forceWebGL=1`
- **WHEN** `await frame()` syncs the HUD
- **THEN** the HUD survival passive strip renders accessible icon chips showing the active stack badge and remaining cooldown timer
