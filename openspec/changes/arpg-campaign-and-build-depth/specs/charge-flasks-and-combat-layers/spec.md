# Capability: Charge Canisters and Combat Layers

## ADDED Requirements

### Requirement: Kill-Charged Utility Canisters
Unit K-04 SHALL carry `3` Utility Canister slots with discrete charge pools. Canisters SHALL refill to `maxCharges` on entering a Sector Outpost and gain charges on kills by hostile tier (`normal: 1`, `elite: 3.5`, `rare: 6`, `boss: 11`) plus `1` charge on critical hits (`60`-step internal cooldown).

#### Scenario: Defeating hostiles refills Utility Canister charges by tier and Outpost fills to max
- **GIVEN** canister slot `0` (`maxCharges: 30`, `chargesPerUse: 10`) starts at `0` charges
- **WHEN** K-04 defeats `1` normal hostile, `1` elite hostile, and `1` rare hostile
- **THEN** `snapshot().player.canisters[0].charges` equals `10.5` (`1 + 3.5 + 6`)
- **AND** transiting to `'sector_outpost_01'` refills `snapshot().player.canisters[0].charges` to `30`

#### Scenario: Activating a Utility Canister consumes charges and applies its timed effect
- **GIVEN** canister slot `1` (`'capacitor_surge'`, `charges: 20`, `chargesPerUse: 10`, `durationSteps: 240`)
- **WHEN** action `canister2` is triggered and `step()` runs once
- **THEN** `snapshot().player.canisters[1].charges` equals `10`
- **AND** `snapshot().player.canisters[1].activeRemainingSteps` equals `239`

### Requirement: Three-Layer Defensive Mitigation
Incoming hits SHALL resolve in strict order: (1) entropy-based Reactive Evasion against attack hits (never hazards/DoTs), (2) Ballistic Armor mitigating kinetic hits by `armor / (armor + 5 * rawDamage)` capped at `90%` (never DoTs), and (3) Capacitor Shield absorbing damage before HP and recharging after `120` undamaged steps (`2.0 s`).

#### Scenario: Entropy-based Reactive Evasion avoids attacks in a deterministic distribution
- **GIVEN** Unit K-04 has `50%` effective evade chance against an attacker and initial entropy `0`
- **WHEN** the attacker lands `10` consecutive ballistic attack attempts
- **THEN** exactly `5` attacks are evaded and `5` connect with zero streaks exceeding `2` consecutive hits or evades

#### Scenario: Ballistic Armor mitigates small kinetic hits more strongly than heavy hits
- **GIVEN** Unit K-04 has `500` Ballistic Armor and `0` Capacitor Shield
- **WHEN** K-04 receives a `20` raw kinetic hit versus a `200` raw kinetic hit
- **THEN** the `20` hit is mitigated by `83.33%` (`500 / 600`) while the `200` hit is mitigated by `33.33%` (`500 / 1500`)

#### Scenario: Capacitor Shield absorbs hit damage before HP and recharges after 120 undamaged steps
- **GIVEN** Unit K-04 has `100` HP, `60` max Capacitor Shield (`60` current), and `20/s` recharge rate
- **WHEN** K-04 takes a `40` post-mitigation hit and then `step()` runs `180` undamaged steps
- **THEN** HP remains `100`, Capacitor Shield drops to `20`, stays `20` for `120` steps, and recharges to `40` by step `180`

### Requirement: Two-Stage Damage Conversion and Scaling
Hit damage conversion SHALL execute in two deterministic stages: (1) skill-intrinsic conversion, then (2) global gear and keystone conversion, scaling down proportionally if a source exceeds `100%`. Converted damage SHALL benefit from both source and target type multipliers; DoT effects SHALL never convert.

#### Scenario: Two-stage conversion scales with both kinetic and thermal multipliers
- **GIVEN** a `100` base kinetic hit with `50%` skill conversion to thermal, `+20%` kinetic damage, and `+30%` thermal damage
- **WHEN** `computeHitDamage()` evaluates the hit
- **THEN** the unconverted `50` kinetic scales by `1.20` (`60`) and the converted `50` thermal scales by `1.50` (`75`)

#### Scenario: Over-100-percent conversion normalizes proportionally without inflating base damage
- **GIVEN** a `100` base kinetic hit with `60%` global conversion to thermal and `60%` global conversion to arc
- **WHEN** `computeHitDamage()` evaluates the hit
- **THEN** thermal receives `50` and arc receives `50` with `0` kinetic remaining

### Requirement: Resistance Penetration and Ailment Isolation
Hit resolution SHALL subtract matching final-type Resistance Penetration from the target's effective resistance without mutating stored resistance. Post-conversion damage types SHALL govern ailment eligibility, and hit Resistance Penetration SHALL never apply to ailment DoT ticks.

#### Scenario: Resistance Penetration applies only to post-conversion hit type and not to ailment DoT
- **GIVEN** a target with `50%` thermal resistance and `50%` kinetic resistance hit by `100` kinetic converted `100%` to thermal with `20%` kinetic pen and `15%` thermal pen
- **WHEN** the hit resolves and inflicts `burn`
- **THEN** the hit uses `35%` effective thermal resistance (ignoring kinetic pen), stored target thermal resistance stays `50%`, and `burn` ticks mitigate against full `50%` thermal resistance

### Requirement: Simulation Performance Budget
Evaluating campaign triggers, linked skill math, Utility Canister charges, and 3-layer defense mitigation for all active entities SHALL complete within the `4 ms` per-step simulation budget (`GAME.md`) with deterministic fixed-step execution.

#### Scenario: Full combat step with linked skills, canisters, and 3-layer defense stays under 4 ms
- **GIVEN** a seeded combat sector with `40` active hostiles carrying Sutra modifiers, `4` linked Rig Skills, and `3` active Utility Canisters
- **WHEN** `step()` executes `600` fixed steps in Node
- **THEN** the median per-step simulation duration is `< 4.0 ms` and identical seeds produce identical final snapshots
