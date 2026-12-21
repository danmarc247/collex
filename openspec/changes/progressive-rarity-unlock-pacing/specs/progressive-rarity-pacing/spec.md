# Capability: Progressive Rarity Pacing

## ADDED Requirements

### Requirement: One rarity ceiling for every item source
One function in `src/sim/items` SHALL give the highest tier the player may meet, from campaign progress alone. Enemy drops, boss drops, chests, vendor stock, the Vending Machine, bounty and boss reward previews, reforging and sector-specific loot tables SHALL all obey it. Character level, enemy level, elite rank, Friction and best depth SHALL NOT raise it, except for tier 6 as stated in its own requirement.

| Campaign progress | Highest tier |
|---|---|
| Sector 1 Zone 1 (`corroded_noir`) not cleared | 1 Common |
| Sector 1 Zone 1 cleared | 2 Uncommon |
| Sector 1 capstone boss defeated | 3 Rare |
| Sector 2 capstone boss defeated | 4 Epic |
| Sector 3 capstone boss defeated | 5 Legendary |

#### Scenario: Ceiling follows progress
- **WHEN** the ceiling is read for each progress row, at levels 1, 13 and 30, elite and not elite
- **THEN** it equals the row's tier every time

#### Scenario: Entering a later sector early gives no better loot
- **GIVEN** a new character that has cleared no zone
- **WHEN** it plays in the Foundry
- **THEN** every dropped item is tier 1

#### Scenario: Reforge stops at the ceiling
- **WHEN** a reforge would raise an item above the ceiling
- **THEN** it is refused, nothing is spent and the item is unchanged

### Requirement: Common-only opening
Until Sector 1 Zone 1 is cleared, the game SHALL neither give nor show any item above tier 1. This covers the prologue, Outpost-04 and all floors of Zone 1. Items already owned in an older save SHALL stay as they are.

#### Scenario: Zone 1 drops are Common
- **GIVEN** no cleared zone and character levels 1 to 13
- **WHEN** 2000 drops each are rolled for normal enemies, elites and bosses
- **THEN** every item is tier 1

#### Scenario: First shop visit is Common
- **GIVEN** no cleared zone
- **WHEN** Merchant-09 is restocked on 200 seeds and the Vending Machine is pulled 200 times
- **THEN** every item is tier 1

#### Scenario: First bounty board is Common
- **GIVEN** no cleared zone
- **WHEN** the bounty board and the boss dossier are built on 200 seeds
- **THEN** no reward or text names a tier above 1

#### Scenario: Old saves keep their items
- **GIVEN** a save without a cleared zone and with a tier 3 item in the bag
- **WHEN** it is loaded
- **THEN** the item is still tier 3

### Requirement: Slow rise after an unlock
Tier shares SHALL come from the curve in `dynamicRarityScaling.ts`, read at the pacing level: the lower of the character level and the target level of the furthest unlocked zone. A newly unlocked tier SHALL therefore start rare, even for an over-levelled character.

#### Scenario: First Uncommon items are rare
- **GIVEN** Zone 1 cleared, Zone 2 (target level 3) unlocked and character level 13
- **WHEN** the shares for a normal enemy are computed
- **THEN** tier 2 is 4 percent and tier 1 is 96 percent

#### Scenario: Elites and bosses stay modest
- **GIVEN** the same progress
- **WHEN** the shares for an elite and a boss are computed
- **THEN** tier 2 is 6.4 and 11.2 percent, and tiers 3 to 6 are 0

#### Scenario: Shares never fall with progress
- **WHEN** shares are computed for each zone in campaign order at character level 30
- **THEN** the share of tier 1 never rises

### Requirement: Uncommon green marks only Uncommon items
On item surfaces (bag, tooltips, comparison, shop, bounty board, drop labels) the tier 2 colour SHALL be used only for the rarity of a tier 2 item. Stat gains in comparisons and completed bounties SHALL use another colour together with a sign or a word.

#### Scenario: Better Common item shows no green
- **WHEN** a tier 1 item with better stats is compared with an equipped tier 1 item
- **THEN** no element uses the `--ui-rarity-uncommon` colour value, and each gain has a plus sign

### Requirement: Sector V and Endless Stacks Tier 6 Gate
In Sector V and Endless Stacks (Levels 23+), Tier 6 (Unredacted Paradox, cap-breaking affixes) SHALL unlock exclusively after clearing the Act V finale OR in Endless Stacks sectors at high depth or high Entropy with Friction > 0. Before those gates, Tier 6 drop weight SHALL remain zero.

#### Scenario: Tier 6 Unredacted Paradox stays locked before Act V finale or deep Stacks
- **GIVEN** an Sector V run (`level = 24`, `friction = 60`) with `actVFinaleCleared = false` and `scene !== 'stacks'` (or `stacks` at `depth = 2`, `friction = 20`)
- **WHEN** `tierWeights` is evaluated
- **THEN** Tier 6 weight is `0`

#### Scenario: Act V finale clear or high-Entropy deep Stacks unlock Tier 6 cap-breaking items
- **GIVEN** a run with `level >= 23`, `friction > 0`, and either `actVFinaleCleared = true` OR (`scene = 'stacks'` with `depth >= 5` or `friction >= 50`)
- **WHEN** `tierWeights` is evaluated and a Tier 6 item is rolled
- **THEN** Tier 6 weight is `> 0` and generated Tier 6 items contain at least one `paradox: true` affix exceeding normal stat caps

### Requirement: Deterministic Bad-Luck Pity Protection
The simulation SHALL maintain a deterministic ECS dry-spell counter persisted in SaveData, incrementing on eligible item rolls that miss the current campaign chase tier and resetting on a hit. The chase tier SHALL be the current ceiling, and pity SHALL be off while that ceiling is tier 1. Reaching the tier's pity threshold SHALL guarantee the chase tier without Math.random() or wall-clock timers.

#### Scenario: Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop
- **GIVEN** a deterministic simulation initialized with `seed = 7` in Sector II (`chaseTier = 3`, the current ceiling) with `pity.misses = PITY_THRESHOLD[3] - 1`
- **WHEN** an eligible elite/item drop fails to roll Tier 3 naturally
- **THEN** the pity protection forces the drop to `tier = 3`
- **AND** `snapshot().pity.misses` resets to `0`

#### Scenario: Pity counter resets on chase tier drop and replays identically per seed
- **GIVEN** two independent simulations initialized with `seed = 7` and identical save state
- **WHEN** both execute the same sequence of kills, drops, save (`toSave`), and reload (`parseSave`)
- **THEN** both simulations produce identical `pity` counters and identical drop tiers

### Requirement: Boss First-Kill Guaranteed Tier Milestone
The simulation SHALL persist per-boss first-kill milestone flags in ECS state and SaveData. Defeating each Sector Capstone or Boss for the first time SHALL guarantee at least its signature unlocked tier drop and emit a rarity discovery event; repeat kills SHALL use normal boss weights and pity.

#### Scenario: First kill of an sector boss guarantees its milestone rarity tier
- **GIVEN** a fresh run where `foundry_capstone` has not yet been defeated
- **WHEN** the Foundry Capstone Boss is killed for the first time
- **THEN** its dropped loot includes at least one item of `tier >= 4` (Auteur Relic)
- **AND** `sim.events` emits a `rarityUnlock` event for Tier 4 and `bossMilestones` marks `foundry_capstone` cleared

#### Scenario: Subsequent kills of the same boss use normal boss drop weights and pity
- **GIVEN** a run where `foundry_capstone` is already marked cleared in `bossMilestones`
- **WHEN** the Foundry Capstone Boss is killed again
- **THEN** loot drops roll through standard boss tier weights plus deterministic pity without forcing the first-kill guarantee

### Requirement: Vendor Restock and Gamble Tier Gating
Vendor restocks and Vending Machine pulls SHALL give no gear or gem above the current ceiling. The Vending Machine SHALL give tier 1 items while the ceiling is tier 1. The Gaffer and the Script Supervisor, whose gems are tier 3, SHALL have no stock below a tier 3 ceiling.

#### Scenario: Shops follow the ceiling
- **WHEN** all vendors are restocked at ceilings 1, 2 and 3
- **THEN** no entry is above the ceiling, and gems appear only at ceiling 3

#### Scenario: Vending gamble cannot roll locked tiers
- **WHEN** 1000 pulls are made at each ceiling from 1 to 5
- **THEN** no item is above the ceiling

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
