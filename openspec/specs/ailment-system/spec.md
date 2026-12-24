# ailment-system Specification

## Purpose

How burning, poison and shock build up on K-04, act and end.

## Requirements

### Requirement: Data-Driven Ailment Registry
The simulation SHALL define a pure-data `AILMENT_DEFS` registry in `src/sim/` covering at least `burn`, `poison`, and `shock`, where every ailment specifies `threshold`, `decayPerStep`, `decayDelaySteps`, `durationSteps`, `maxStacks`, `tickIntervalSteps`, `dotPerStack`, `immunitySteps`, and combat modifiers.

#### Scenario: Registry defines core ailments with valid positive bounds
- **GIVEN** the simulation module `src/sim/systems/ailments.ts` is loaded
- **WHEN** `AILMENT_DEFS` is inspected for `burn`, `poison`, and `shock`
- **THEN** each entry has `threshold > 0`, `durationSteps > 0`, `maxStacks >= 1`, `tickIntervalSteps > 0`, and `immunitySteps >= 0`

### Requirement: Deterministic Buildup, Decay, and Activation
Applying ailment buildup to the player SHALL scale `rawBuildup` by the player's resistance (`clamp(1 - resistPct / 100, 0.1, 1.5)`), ignore buildup while `immunitySteps > 0`, decay `buildup` by `decayPerStep` after `decayDelaySteps` without re-application, and activate the ailment when `buildup >= threshold`.

#### Scenario: Buildup crosses threshold and activates Burn
- **GIVEN** a deterministic simulation at seed `7` where the player has `0` burn buildup and `0%` burn resistance
- **WHEN** `applyAilmentBuildup(sim, 'burn', threshold)` is invoked and `step()` runs once
- **THEN** `snapshot().player.ailments.burn.active` is `true`
- **AND** `snapshot().player.ailments.burn.stacks` is `1`
- **AND** `snapshot().player.ailments.burn.remainingSteps` equals `AILMENT_DEFS.burn.durationSteps - 1`
- **AND** `sim.events` contains an `ailmentApply` event with `ailment: 'burn'`

#### Scenario: Partial buildup decays back to zero after decay delay
- **GIVEN** the player receives `50%` of `AILMENT_DEFS.poison.threshold` buildup
- **WHEN** `step()` runs for `decayDelaySteps + ceil(buildup / decayPerStep)` steps with no further poison buildup
- **THEN** `snapshot().player.ailments.poison.active` is `false`
- **AND** `snapshot().player.ailments.poison.buildup` is `0`

#### Scenario: Resistance reduces incoming buildup deterministically
- **GIVEN** the player has `50%` shock resistance (`resistShockPct: 50`)
- **WHEN** `applyAilmentBuildup(sim, 'shock', AILMENT_DEFS.shock.threshold)` is invoked once
- **THEN** `snapshot().player.ailments.shock.active` remains `false`
- **AND** `snapshot().player.ailments.shock.buildup` equals `0.5 * AILMENT_DEFS.shock.threshold`

### Requirement: Ailment Resistances on Gear
`resistBurnPct`, `resistPoisonPct` and `resistShockPct` SHALL be item stats that add up over worn gear. Armour of tier 2 and higher SHALL have a 20 percent chance that its last flat or plain affix is a resistance allowed for its slot, valued 6 to 12 percent with a growth of 0.01 per item level. The roll SHALL come from the item's own facts and SHALL NOT draw from the loot stream. Weapons and tier 1 gear SHALL NOT carry one. Item text SHALL name the ailment and the value.

#### Scenario: Worn resistance slows build-up
- **GIVEN** the player wears one item with a burn, poison or shock resistance of `v` percent and no other resistance
- **WHEN** `50` raw buildup of that ailment is applied
- **THEN** its buildup is `50 * (1 - v / 100)` and the item text reads `+v%` with the name of the resistance

#### Scenario: Other rolls stay the same
- **GIVEN** an item with a refund, a plain and a conditional affix
- **WHEN** it gains a resistance
- **THEN** only the plain affix is replaced, and the pool for ordinary rolls, rerolls and crafting holds no resistance

#### Scenario: Saved items load
- **WHEN** an item saved before resistances existed, or one that carries a resistance, is loaded
- **THEN** it is unchanged

### Requirement: Active Ticks, Stacking, and Combat Modifiers
While active, `ailmentStep` SHALL decrement `remainingSteps` each fixed step, tick every `tickIntervalSteps`, cap stacks at `maxStacks` while refreshing duration on re-trigger, and apply per-ailment modifiers: `burn` deals `dotPerStack * stacks` HP damage; `poison` deals `dotPerStack * stacks` HP damage and cuts healing/leech by `40%`; `shock` amplifies incoming hit damage by `20%` per stack (cap `60%`) and drains energy on pulse.

#### Scenario: Active Burn deals deterministic DoT on tick cadence and expires into immunity
- **GIVEN** the player has active `burn` (`stacks: 1`) and full HP (`100`)
- **WHEN** `step()` runs for `AILMENT_DEFS.burn.durationSteps` steps
- **THEN** HP decreases by `floor(durationSteps / tickIntervalSteps) * dotPerStack`
- **AND** `snapshot().player.ailments.burn.active` becomes `false`
- **AND** `snapshot().player.ailments.burn.immunitySteps` is `> 0`

#### Scenario: Active Shock amplifies incoming hit damage
- **GIVEN** the player has active `shock` (`stacks: 1`)
- **WHEN** an enemy hit with base damage `20` lands on the player
- **THEN** HP loss is `20%` higher than the identical unshocked baseline

#### Scenario: Active Poison reduces stim healing efficiency
- **GIVEN** the player is at `40` HP with active `poison`
- **WHEN** the player triggers a `stim` action
- **THEN** poison is cleansed per the Counterplay requirement, OR if healed via leech while poisoned, leech HP gained is reduced by `40%`

### Requirement: Active Counters and Environmental Synergies
The player SHALL have deterministic counters: `dodge` sheds `1` `burn` stack (or `50%` duration), extinguishing at `0`; `stim` cleanses `poison` into `immunitySteps` and emits `ailmentCleanse`; `Paint.CYAN` floor tiles double `burn` decay and add `+35%` incoming `shock` buildup; hub return or respawn clears all ailments and timers.

#### Scenario: Dodge roll extinguishes active Burn
- **GIVEN** the player has active `burn` (`stacks: 1`) and full energy
- **WHEN** the player executes two `dodge` actions separated by dodge cooldown
- **THEN** `snapshot().player.ailments.burn.active` is `false`
- **AND** `sim.events` contains an `ailmentCleanse` event with `ailment: 'burn'` and `reason: 'dodge'`

#### Scenario: Stim cleanses active Poison and grants immunity
- **GIVEN** the player has active `poison` and `stims >= 1`
- **WHEN** the player triggers `stim` and `step()` runs
- **THEN** `snapshot().player.ailments.poison.active` is `false`
- **AND** `snapshot().player.ailments.poison.immunitySteps` equals `AILMENT_DEFS.poison.immunitySteps`
- **AND** `sim.events` contains an `ailmentCleanse` event with `ailment: 'poison'` and `reason: 'stim'`

### Requirement: Snapshot and Determinism Contract
The ailment system SHALL use no wall-clock time (`Date.now()`, `performance.now()`) or `Math.random()`. `snapshot().player.ailments` SHALL report `{ active, buildup, threshold, stacks, remainingSteps, immunitySteps }` for each ailment, and two runs with identical seed and action lists SHALL produce byte-identical ailment snapshots.

#### Scenario: Identical seeds and actions yield identical ailment state
- **GIVEN** two independent simulations initialized with `seed = 7`
- **WHEN** both execute the same 180-step sequence including burn/shock buildup and a dodge
- **THEN** `snapshot().player.ailments` is deeply identical between both simulations
