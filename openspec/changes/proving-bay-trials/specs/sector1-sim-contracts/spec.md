## MODIFIED Requirements

### Requirement: Action Contracts
The simulation SHALL support action intents for `skill1` through `skill4`, `assign_skill`, `swap_skill_slots`, `toggle_lock`, `stash_deposit`, `stash_withdraw`, `loadout_save`, `loadout_apply`, `quick_prep`, `proving_mode`, `proving_trial`, and `apply_ailment`.

#### Scenario: Process skill and inventory actions
- **WHEN** action intents such as `skill1` or `stash_deposit` are passed into `step()`
- **THEN** the simulation updates the matching state

### Requirement: Typed events
The simulation SHALL emit typed events for ailments (`ailmentBuildup`, `ailmentApply`, `ailmentTick`, `ailmentExpire`, `ailmentCleanse`), skills (`skillCast`, `skillHit`, `skillReady`), passives (`passiveProc`), training targets (`provingTelemetry`), chassis trials (`trial`), rarity (`rarityUnlock`) and each left or right `step`.

#### Scenario: Emit simulation events
- **WHEN** ailments tick, skills cast or hit, or passives fire during a simulation step
- **THEN** the matching typed events are in the event list of that step
