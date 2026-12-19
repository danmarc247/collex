# Capability: Progressive Rarity Pacing

## ADDED Requirements

### Requirement: Installment I Rarity Gate
In Installment I (Levels 1–6), standard enemy and crate drops SHALL roll only Tier 1 (Issue) and Tier 2 (Field-Modified) items. Tier 3 (Contraband) drops SHALL unlock exclusively on Sector 01 Rare/Elite packs and the Sector 01 Capstone Boss, while Tiers 4–6 SHALL have zero drop weight.

#### Scenario: Installment I normal mobs drop only Tiers 1 and 2
- **GIVEN** an Installment I simulation context at `level = 3`, `elite = false`, `boss = false`, and `friction = 0`
- **WHEN** `tierWeights` is evaluated and 500 item drops are rolled via `rollDrops`
- **THEN** weights for Tiers 3, 4, 5, and 6 are `0`
- **AND** every rolled item has `tier` in `[1, 2]`

#### Scenario: Installment I elites and Sector 01 boss can drop Tier 3 Contraband
- **GIVEN** an Installment I simulation context at `level = 4` with `elite = true` or `boss = true`
- **WHEN** `tierWeights` is inspected
- **THEN** Tier 3 weight is `> 0` while Tiers 4, 5, and 6 weights remain `0`

### Requirement: Installment II Rarity Gate
In Installment II (Levels 7–12), Tier 3 (Contraband) SHALL become a standard drop on elites, bosses, and mid-tier rolls. Tier 4 (Auteur Relic) SHALL unlock exclusively from the Foundry Capstone Boss and rare chests, while Tiers 5 and 6 SHALL have zero drop weight.

#### Scenario: Installment II promotes Tier 3 to standard elite and boss drops
- **GIVEN** an Installment II simulation context (`installment = 2`, `level = 9`, `source = 'mob'` or `'elite'`)
- **WHEN** `tierWeights` is evaluated
- **THEN** Tier 3 has positive weight across standard and elite rolls
- **AND** Tiers 4, 5, and 6 have weight `0` for non-capstone, non-rare-chest rolls

#### Scenario: Foundry Capstone Boss and rare chests unlock Tier 4 Auteur Relic
- **GIVEN** an Installment II simulation context (`installment = 2`, `level = 10`) with `source = 'capstone'` or `source = 'rare_chest'`
- **WHEN** `tierWeights` is evaluated
- **THEN** Tier 4 weight is `> 0` while Tiers 5 and 6 weights remain `0`

### Requirement: Installment III and IV Rarity Gate
Across Installments III and IV (Levels 13–22), Tier 4 (Auteur Relic) SHALL become a common elite and boss drop. Tier 5 (Socketed Rig Frame) SHALL unlock on the Installment III Capstone Boss and throughout Installment IV (Levels 17–22), while Tier 6 SHALL remain at zero drop weight.

#### Scenario: Installment III makes Tier 4 common on elites and bosses while blocking Tier 5 on mobs
- **GIVEN** an Installment III simulation context (`installment = 3`, `level = 14`) with `elite = true` and `source = 'elite'`
- **WHEN** `tierWeights` is evaluated
- **THEN** Tier 4 weight is `> 0` and Tiers 5 and 6 weights are `0`

#### Scenario: Installment III boss and Installment IV unlock Tier 5 Socketed Rig Frame
- **GIVEN** either an Installment III Capstone Boss (`installment = 3`, `boss = true`, `level = 16`) OR an Installment IV context (`installment = 4`, `level = 19`)
- **WHEN** `tierWeights` is evaluated and a Tier 5 item is rolled
- **THEN** Tier 5 weight is `> 0` and generated Tier 5 gear includes `{ lens: null, cue: null }` sockets
- **AND** Tier 6 weight remains `0`

### Requirement: Installment V and Endless Stacks Tier 6 Gate
In Installment V and Endless Stacks (Levels 23+), Tier 6 (Unredacted Paradox, cap-breaking affixes) SHALL unlock exclusively after clearing the Act V finale OR in Endless Stacks sectors at high depth or high Entropy with Friction > 0. Before those gates, Tier 6 drop weight SHALL remain zero.

#### Scenario: Tier 6 Unredacted Paradox stays locked before Act V finale or deep Stacks
- **GIVEN** an Installment V run (`level = 24`, `friction = 60`) with `actVFinaleCleared = false` and `scene !== 'stacks'` (or `stacks` at `depth = 2`, `friction = 20`)
- **WHEN** `tierWeights` is evaluated
- **THEN** Tier 6 weight is `0`

#### Scenario: Act V finale clear or high-Entropy deep Stacks unlock Tier 6 cap-breaking items
- **GIVEN** a run with `level >= 23`, `friction > 0`, and either `actVFinaleCleared = true` OR (`scene = 'stacks'` with `depth >= 5` or `friction >= 50`)
- **WHEN** `tierWeights` is evaluated and a Tier 6 item is rolled
- **THEN** Tier 6 weight is `> 0` and generated Tier 6 items contain at least one `paradox: true` affix exceeding normal stat caps

### Requirement: Deterministic Bad-Luck Pity Protection
The simulation SHALL maintain a deterministic ECS dry-spell counter persisted in SaveData, incrementing on eligible item rolls that miss the current campaign chase tier and resetting on a hit. Reaching the tier's pity threshold SHALL guarantee the chase tier without Math.random() or wall-clock timers.

#### Scenario: Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop
- **GIVEN** a deterministic simulation initialized with `seed = 7` in Installment II (`chaseTier = 3`) with `pity.misses = PITY_THRESHOLD[3] - 1`
- **WHEN** an eligible elite/item drop fails to roll Tier 3 naturally
- **THEN** the pity protection forces the drop to `tier = 3`
- **AND** `snapshot().pity.misses` resets to `0`

#### Scenario: Pity counter resets on chase tier drop and replays identically per seed
- **GIVEN** two independent simulations initialized with `seed = 7` and identical save state
- **WHEN** both execute the same sequence of kills, drops, save (`toSave`), and reload (`parseSave`)
- **THEN** both simulations produce identical `pity` counters and identical drop tiers

### Requirement: Boss First-Kill Guaranteed Tier Milestone
The simulation SHALL persist per-boss first-kill milestone flags in ECS state and SaveData. Defeating each Installment Capstone or Boss for the first time SHALL guarantee at least its signature unlocked tier drop and emit a rarity discovery event; repeat kills SHALL use normal boss weights and pity.

#### Scenario: First kill of an installment boss guarantees its milestone rarity tier
- **GIVEN** a fresh run where `foundry_capstone` has not yet been defeated
- **WHEN** the Foundry Capstone Boss is killed for the first time
- **THEN** its dropped loot includes at least one item of `tier >= 4` (Auteur Relic)
- **AND** `sim.events` emits a `rarityUnlock` event for Tier 4 and `bossMilestones` marks `foundry_capstone` cleared

#### Scenario: Subsequent kills of the same boss use normal boss drop weights and pity
- **GIVEN** a run where `foundry_capstone` is already marked cleared in `bossMilestones`
- **WHEN** the Foundry Capstone Boss is killed again
- **THEN** loot drops roll through standard boss tier weights plus deterministic pity without forcing the first-kill guarantee

### Requirement: Vendor Restock and Gamble Tier Gating
Hub vendor restocks (merchant, gaffer, supervisor) and vending gambles SHALL cap rolled gear and gem tiers to the player's highest unlocked campaign rarity tier so Outpost shops never expose late-game tiers prematurely.

#### Scenario: Outpost shops cap stocked item and gem tiers to current campaign unlock
- **GIVEN** an Installment I simulation (`sectorsCleared = 0`, `bestDepth = 0`, `maxUnlockedTier = 2`) arriving at `hub`
- **WHEN** `restock` populates `VendorStock` for `merchant`, `gaffer`, and `supervisor`
- **THEN** every stocked entry has `item.tier <= 2`
- **AND** after unlocking Tier 3 (`sectorsCleared >= 1`), `restock` permits up to Tier 3 entries

#### Scenario: Vending gamble cannot roll locked late-game tiers early
- **GIVEN** a simulation at Installment I (`maxUnlockedTier = 2`) with sufficient Scrip at the `vending` station
- **WHEN** 100 `gamble` commands execute sequentially
- **THEN** zero gambled items exceed `tier = 2`

### Requirement: Escalating Drop Beams, Audio, and Callouts
Drop beams SHALL scale height, core width, and intensity monotonically across Tiers 1–6 with distinct polygon ground rings and WebGPU/WebGL 2 parity. Tier-indexed audio stingers, Tier 3+ world-space callouts, and HUD first-unlock toasts SHALL fire without mutating ECS state.

#### Scenario: Drop beams and polygon ground rings escalate monotonically across Tiers 1 to 6
- **GIVEN** six dropped `Item` entities of Tiers `1` through `6` on the sector floor
- **WHEN** `Drops.update()` builds beam instances and ground ring decals
- **THEN** beam heights and gain increase monotonically from Tier 1 to Tier 6, Tier 6 emits chromatic split beams, and `TIER_RING_SIDES` assigns a distinct ground ring shape per tier

#### Scenario: Tier 3 plus drops and first tier unlocks trigger world callouts, HUD toast, and tier audio
- **GIVEN** a Tier 4 drop event and a `rarityUnlock` event emitted by `step()`
- **WHEN** `FxView`, `AudioEngine`, and `hudSync` process `frameEvents`
- **THEN** `AudioEngine` resolves `drop:t4` and the unlock stinger, `WorldTextLayer` spawns a Tier 4 callout banner, and the HUD store surfaces the tier discovery toast

#### Scenario: WebGL 2 fallback renders escalating drop beams cleanly without mutating ECS state
- **GIVEN** Chromium launches `/?test=1&seed=7&scene=tenement&forceWebGL=1` with active Tier 1–6 floor drops
- **WHEN** `await frame()` renders
- **THEN** zero uncaught page errors or shader compilation warnings occur and `snapshot()` item/pity state is unchanged
