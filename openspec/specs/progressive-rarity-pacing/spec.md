# progressive-rarity-pacing Specification

## Purpose

Decide which item tiers a character may meet at which level, how fast the shares of higher tiers rise, and how bad luck and first boss kills are compensated.

## Requirements

### Requirement: One rarity ceiling for every item source
The normal roll ceiling SHALL be Common from 1, Uncommon from 3, Rare from 6, Epic from 12, Legendary from 18 and Artifact from 25. Apply campaign elite and boss guarantees after the roll, as specified by zone-loot. The first Sovereign victory uses finale-stage.

#### Scenario: Ceiling by character level
- **WHEN** the ceiling is read at levels 1, 2, 3, 5, 6, 11, 12, 17, 18, 24, 25 and 30
- **THEN** it is 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6 and 6

#### Scenario: Enemy level does not raise the ceiling
- **GIVEN** a level 1 character
- **WHEN** 2000 drops are rolled for level 3 elites
- **THEN** every item is tier 1

#### Scenario: Entering a later sector early gives no better loot
- **GIVEN** a level 1 character
- **WHEN** enemies, elites and bosses of the Foundry make their base rolls before campaign guarantees
- **THEN** every base item is tier 1

#### Scenario: Reforge stops at the ceiling
- **WHEN** a reforge would raise an item above the ceiling
- **THEN** it is refused, nothing is spent and the item is unchanged

### Requirement: Common-only opening
At character levels 1 and 2 shops, ordinary rolls and previews SHALL stay at tier 1. Eligible enemy rewards follow zone-loot. Items already owned in an older save SHALL stay as they are.

#### Scenario: Early drops are Common
- **GIVEN** a character of level 1 or 2
- **WHEN** 2000 base drops each are rolled for normal enemies, elites and bosses
- **THEN** every item is tier 1

#### Scenario: First shop visit is Common
- **GIVEN** a level 1 character
- **WHEN** the `merchant` station is restocked on 200 seeds and the Vending Machine is pulled 200 times
- **THEN** every item is tier 1

#### Scenario: First bounty board is Common
- **GIVEN** a level 1 character
- **WHEN** the bounty board and the boss dossier are built on 200 seeds
- **THEN** no reward or text names a tier above 1

#### Scenario: Old saves keep their items
- **GIVEN** a level 1 save with a tier 3 item in the bag
- **WHEN** it is loaded
- **THEN** the item is still tier 3

### Requirement: Slow rise after an unlock
Base tier shares before rank guarantees SHALL come from the curve in `dynamicRarityScaling.ts`, read at the character's level, and SHALL NOT depend on the zone. Item level and item power SHALL still follow the enemy.

#### Scenario: First Uncommon items are rare
- **WHEN** the shares at character level 3 are computed for a normal enemy, an elite and a boss
- **THEN** tier 2 is 1.2, 1.92 and 3.36 percent, and tiers 3 to 6 are 0

#### Scenario: Shares never fall with level
- **WHEN** shares are computed for levels 1 to 30
- **THEN** the share of tier 1 never rises

#### Scenario: Slow rise from zone to zone
- **GIVEN** one character that clears the nine zones of Sectors 1 to 3 in order, on the twenty fixed campaign test seeds
- **WHEN** the items of each zone are counted without the boss
- **THEN** 83, 82, 83, 88, 89, 88, 33, 42 and 49 percent of them are above tier 1, each within 3 points across the twenty test seeds
- **AND** the share rises through Sector III after the sector-specific elite guarantees end

#### Scenario: Slow rise through Sectors 4 and 5
- **GIVEN** one character of level 19 that clears the six zones of Sectors 4 and 5 in order, on the twenty fixed campaign test seeds
- **WHEN** the items of each zone are counted without the boss
- **THEN** 53, 58, 59, 66, 65 and 68 percent of them are above tier 1, each within 3 points
- **AND** Sector 5 has a higher share than Sector 4

### Requirement: Uncommon green marks only Uncommon items
On item surfaces (bag, tooltips, comparison, shop, bounty board, drop labels) the tier 2 colour SHALL be used only for the rarity of a tier 2 item. Stat gains in comparisons and completed bounties SHALL use another colour together with a sign or a word.

#### Scenario: Better Common item shows no green
- **WHEN** a tier 1 item with better stats is compared with an equipped tier 1 item
- **THEN** no element uses the `--ui-rarity-uncommon` colour value, and each gain has a plus sign

### Requirement: Deterministic Bad-Luck Pity Protection
The simulation SHALL maintain a deterministic ECS dry-spell counter persisted in SaveData, incrementing on eligible item rolls that miss the current campaign chase tier and resetting on a hit. The chase tier SHALL be the current ceiling capped at Legendary, and pity SHALL be off while that ceiling is tier 1. Reaching the tier's pity threshold (60, 100, 200 and 400 items for tiers 2 to 5) SHALL guarantee the chase tier without Math.random() or wall-clock timers.

#### Scenario: Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop
- **GIVEN** a deterministic simulation initialized with `seed = 7` at character level 9 (`chaseTier = 3`, the current ceiling) with `pity.misses = PITY_THRESHOLD[3] - 1`
- **WHEN** an eligible elite/item drop fails to roll Tier 3 naturally
- **THEN** the pity protection forces the drop to `tier = 3`
- **AND** `snapshot().pity.misses` resets to `0`

#### Scenario: Pity counter resets on chase tier drop and replays identically per seed
- **GIVEN** two independent simulations initialized with `seed = 7` and identical save state
- **WHEN** both execute the same sequence of kills, drops, save (`toSave`), and reload (`parseSave`)
- **THEN** both simulations produce identical `pity` counters and identical drop tiers

### Requirement: Boss First-Kill Guaranteed Tier Milestone
The simulation SHALL persist per-boss first-kill flags. Milestones can raise a roll as far as Legendary. Both first and repeat kills SHALL respect the zone-loot guarantees.

#### Scenario: First kill of a sector boss guarantees its milestone tier
- **GIVEN** a level 12 character that has not defeated the Foundry capstone boss
- **WHEN** that boss dies
- **THEN** its loot has at least one tier 5 item, and its first-kill flag is set

#### Scenario: First kill below the level gate
- **GIVEN** a level 5 character
- **WHEN** the Sector 1 capstone boss dies for the first time
- **THEN** its loot has an Epic at the level of the encounter

#### Scenario: Subsequent kills of the same boss use normal boss drop weights and pity
- **GIVEN** a run where `inst2_foundry` is already marked cleared in `bossMilestones`
- **WHEN** the Foundry Capstone Boss is killed again
- **THEN** loot drops roll through standard boss tier weights plus deterministic pity while retaining the Legendary minimum

### Requirement: Vendor Restock and Gamble Tier Gating
Vendor restocks and Vending Machine pulls SHALL give no gear or gem above the current ceiling. The Vending Machine SHALL give tier 1 items while the ceiling is tier 1. The stations `gaffer` and `supervisor`, whose gems are tier 3, SHALL have no stock below a tier 3 ceiling.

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
