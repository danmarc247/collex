# progression Specification

## Purpose

The way through a session: scenes, exits, seeds, death and saving.

## Requirements

### Requirement: Session loop and scene graph
A session SHALL cycle hub, sector, exit, hub. The gate SHALL lead to the tenement, the foundry and the campaign Zones. The scene `stacks` SHALL be one floor that only the final map and the Debug previews use (`remove-endless-stacks`). The exit of the tenement SHALL lead to the foundry, and the exits of the foundry and of the scene `stacks` SHALL lead to the hub. The player SHALL be able to travel from any sector straight back to the hub.

#### Scenario: Reference values <!-- scenario-id: progression-session-loop-and-scene-graph-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

```mermaid
flowchart TD
  T[Title screen] -->|START| H[Hub: Outpost-04]
  H -->|Gate: tenement| TE[Tenement Row<br/>enemy level 1]
  H -->|Gate: foundry| FO[Foundry Vaults<br/>enemy level 3]
  TE -->|elite room cleared, exit| FO
  FO -->|boss room cleared, exit| H
  TE -->|travel to hub| H
  FO -->|travel to hub| H
  TE -->|death: from Unit Level 20 on, 10 percent Scrip lost| D[Dead screen]
  FO -->|death| D
  D -->|respawn| H
```

| From | Command | Needs | To |
|---|---|---|---|
| Hub | travel tenement or foundry | standing at the gate | that sector |
| Tenement | travel foundry, or interact at the exit | exit open | foundry, depth 0 |
| Foundry | travel hub, or interact at the exit | exit open | hub |
| Any sector | travel hub | nothing | hub |
| Hub | travel hub | not allowed | unchanged |
| Dead | Retry Floor or Return to Outpost | flow is dead | current floor or hub |

#### Scenario: Gate to the tenement
- **WHEN** a travel command to the tenement is processed while the player stands at the gate
- **THEN** the scene is tenement, the player stands at its start and a level event is emitted

#### Scenario: Gate to a Sector I zone
- **WHEN** a zone of Sector I is chosen at the gate of Outpost-04
- **THEN** its first or saved floor starts if the zone is unlocked, and nothing happens if it is locked

#### Scenario: Sector II is closed to a new character
- **WHEN** a character who has not completed Sector I sends a travel command to the foundry from Outpost-04
- **THEN** the scene stays hub

#### Scenario: Gate needs presence
- **WHEN** a travel command to the foundry is processed 5 m from the gate
- **THEN** nothing happens

#### Scenario: Tenement leads to the foundry
- **WHEN** the tenement exit is used
- **THEN** the scene is foundry at depth 0 and sectors cleared rose by 1

#### Scenario: Foundry leads home
- **WHEN** the foundry exit is used
- **THEN** the scene is hub and sectors cleared rose by 1

#### Scenario: Leaving early
- **WHEN** a travel command to the hub is processed in a sector with the exit closed
- **THEN** the scene is hub and sectors cleared did not rise

### Requirement: Exit opens when the guards are dead
Every sector SHALL have a room of kind elite (tenement, stacks) or boss (foundry) before the exit. The enemies spawned in it SHALL be guards. The exit SHALL open in the step the last guard dies, emit an exitOpen event with the exit position, and SHALL be used with the interact action or a travel command while the player stands at it. The hub SHALL have no exit.

#### Scenario: Reference values <!-- scenario-id: progression-exit-opens-when-the-guards-are-dead-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Sector | Guard room | Guards |
|---|---|---|
| Tenement Row | elite room | 5 to 12 enemies, 1 to 2 elite leaders of enforcer or heretic, the rest the sector mix as generated (the room is filled to the sector pack size, minus placements that did not fit) |
| Foundry Vaults | boss room | the Understudy (elite) plus 3 to 4 escorts of enforcer or Proxy Frame (Proxy Frames count as escorts) |
| Scene `stacks` | elite room | 4 or more enemies at the floor's pack size, 1 to 2 elite leaders of enforcer or heretic, the rest the sector mix |

#### Scenario: Exit opens
- **WHEN** every enemy of the elite room is dead
- **THEN** the exit is open and an exitOpen event is emitted in that step

#### Scenario: Others do not count
- **WHEN** all enemies except one guard are dead
- **THEN** the exit stays closed

#### Scenario: Closed exit does nothing
- **WHEN** the player interacts at a closed exit
- **THEN** nothing happens

#### Scenario: Hub has no exit
- **WHEN** the hub is entered
- **THEN** the exit is not open and no exitOpen event is emitted

### Requirement: Level seeds and repeatability
A level SHALL be built from the seed derived from the master seed and the string scene, depth and sectors cleared. The same state SHALL always give the same level, byte for byte. Dying SHALL NOT change the layout of the sector the player enters next with the same counters. Clearing a sector SHALL change the seed of every later sector.

#### Scenario: Reference values <!-- scenario-id: progression-level-seeds-and-repeatability-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| State | Level seed string |
|---|---|
| First tenement of a new run | `tenement:0:0` |
| Tenement after one cleared sector | `tenement:0:1` |
| Hub | `hub:0:n` (the hub ignores the seed) |

#### Scenario: Same state, same level
- **WHEN** the same scene, depth, counters and master seed are built twice
- **THEN** both levels are deeply equal

#### Scenario: Clearing changes the next layout
- **WHEN** the tenement is built at 0 and at 1 cleared sectors with one master seed
- **THEN** the two levels differ

#### Scenario: Death keeps the layout
- **WHEN** the player dies in the tenement at 0 cleared and enters the tenement again at 0 cleared
- **THEN** the level hash is equal

#### Scenario: Hub is fixed
- **WHEN** the hub is built with two different seeds
- **THEN** the tiles, props and stations are equal

### Requirement: Sector parameters
The generator SHALL build each sector from its parameter row: grid side, enemy level, spawn total, pack size and camera posts.

#### Scenario: Parameter rows
- **WHEN** the sectors are generated
- **THEN** Tenement Row has a 170 by 170 grid, enemy level 1, 165 to 185 spawn target bounds and packs of 6 to 12; Foundry Vaults 180 by 180, level 3, 180 to 198 and packs of 7 to 14; the scene `stacks` 196 by 196, level 3, 240 to 300 and packs of 6 to 12 (the sizes and the rise of the spawn total with progress are specified in `growing-sectors`, capability sector-growth); the generator draws 2 to 5 camera posts per sector, and a finished sector holds 2 to 9 once the posts that come from clutter and templates are counted

#### Scenario: Caps
- **WHEN** any level is generated
- **THEN** it holds at most 600 spawns and 420 lights, no spawn lies closer than 8 m to the start, and generation makes at most 20 attempts before failing loudly

#### Scenario: Foundry has a boss
- **WHEN** a foundry is generated
- **THEN** its boss room holds exactly one Understudy flagged elite

#### Scenario: Camera posts
- **WHEN** a sector is generated
- **THEN** the generator draws 2 to 5 camera posts, and the finished sector holds 2 to 9 camera posts in all (clutter and templates add more)

#### Scenario: Retry limit
- **WHEN** 20 attempts fail validation
- **THEN** generation throws instead of returning an invalid level

### Requirement: Restock level and item level
Items sold or rolled by the economy SHALL use the restock level: round(1 plus 0.75 times sectors cleared), at least 1. Items dropped by enemies SHALL use the enemy's level.

| Sectors cleared | Restock level | Merchant item level | Drop level of a level 8 enemy |
|---|---|---|---|
| 0 | 1 | 1 | 8 |
| 2 | 3 | 3 | 8 |
| 5 | 5 | 5 | 8 |
| 10 | 9 | 9 | 8 |

#### Scenario: New run
- **WHEN** a new run's merchant is stocked
- **THEN** every item is level 1

#### Scenario: Progress raises the shop
- **WHEN** ten sectors are cleared and the hub is entered
- **THEN** the merchant's items are level 9

#### Scenario: Drops follow the enemy
- **WHEN** a level 8 enemy drops an item
- **THEN** the item's level is 8

#### Scenario: Gamble level
- **WHEN** the Fabricator is pulled at restock level 9
- **THEN** the item level is 9

### Requirement: Run counters and telemetry
The run SHALL count kills (every enemy death), deaths (when the player dies), sectors cleared (at an exit use) and logged anomalies (`fellFor`), which rise with every death of the player and with every rigged offer taken (`zone-points-of-interest`). The Telemetry Archive SHALL show them. Counters SHALL survive death and be saved.

#### Scenario: Reference values <!-- scenario-id: progression-run-counters-and-telemetry-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Event | Counter |
|---|---|
| Enemy dies | kills plus 1 |
| Player dies | deaths plus 1, anomalies plus 1 |
| Rigged offer taken | anomalies plus 1 |
| Sector exit used | sectors cleared plus 1 |

#### Scenario: Kill count
- **WHEN** 10 enemies die
- **THEN** the kill counter is 10

#### Scenario: Deaths count when the player dies
- **WHEN** the player dies and respawns
- **THEN** the death counter rises by 1 at the death and is unchanged by the respawn

#### Scenario: Exit counts, hub travel does not
- **WHEN** a sector is left through its open exit and another through a hub travel command
- **THEN** sectors cleared rose by 1 only for the first

#### Scenario: Death logs an anomaly
- **WHEN** the player dies once and respawns
- **THEN** the anomaly counter is 1

#### Scenario: Telemetry in the panel
- **WHEN** the panel of the Telemetry Archive opens after 2 deaths
- **THEN** it shows the death count 2

### Requirement: Death
When the player's health reaches zero the flow SHALL become dead, a playerDeath event SHALL be emitted, the player state SHALL be dead, the streak SHALL reset, a running stim SHALL stop and enemies SHALL return to idle. Only a respawn command SHALL be processed afterwards. What the death costs (Scrip, the floor checkpoint of the Zone) SHALL be booked once, at that moment, and saved; the respawn only moves the player, and loading a save never books a death again.

#### Scenario: Death event
- **WHEN** a hit takes the player's health from 8 to 0
- **THEN** a playerDeath event is emitted and the flow is dead

#### Scenario: Game closed on the death screen
- **WHEN** the player dies, closes the game on the death screen and loads it again
- **THEN** Scrip, XP, death count and floor checkpoints are the same as after a respawn, however often the save is loaded

#### Scenario: World calms
- **WHEN** the player is dead
- **THEN** no enemy attacks and no damage is dealt to the player

#### Scenario: Stim does not resurrect
- **WHEN** a stim was running at death
- **THEN** health stays 0

#### Scenario: Death screen
- **WHEN** the flow becomes dead
- **THEN** the dead screen shows the run counters

### Requirement: Respawn
Retry Floor SHALL restart the failed floor by default. Return to Outpost SHALL take the player home. Both choices restore the player with full health and energy, zero Static Charge and no streak. The death before it SHALL cost no Scrip below Unit Level 20 and one tenth of it, rounded down, from Unit Level 20 on. It SHALL cost no XP at any level, keep every item and every other currency, keep Compliance and Friction and all counters (deaths rises by 1), and restock the vendors. Scenes, paint and enemies of the old level SHALL be discarded.

#### Scenario: Reference values <!-- scenario-id: progression-respawn-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Unit Level | Scrip before | Lost | Scrip after |
|---|---|---|---|
| 1 | 100 | 0 | 100 |
| 19 | 100 | 0 | 100 |
| 20 | 0 | 0 | 0 |
| 20 | 9 | 0 | 9 |
| 20 | 40 | 4 | 36 |
| 20 | 100 | 10 | 90 |
| 20 | 1234 | 123 | 1111 |
| 30 | 100 | 10 | 90 |

#### Scenario: Die and respawn
- **WHEN** the player's health reaches zero and Return to Outpost is chosen
- **THEN** the scene is hub, health is full and the death count rose by one

#### Scenario: Scrip penalty
- **WHEN** the player dies holding 100 Scrip at Unit Level 19, 20 and 30
- **THEN** Scrip is 100, 90 and 90, and the XP is unchanged

#### Scenario: Items are kept
- **WHEN** the player respawns with 12 bag items and 6 equipped items
- **THEN** all 18 are still owned

#### Scenario: Meters are kept
- **WHEN** the player respawns at Compliance 30 and Friction 20
- **THEN** both are unchanged

#### Scenario: Merchant leans after death
- **WHEN** the player respawns after the first death
- **THEN** the merchant stock is biased toward armour calibrated to 1

### Requirement: Save data
A version 2 save SHALL store the master seed, inventory, run counters and any campaign resume point as validated JSON. The game SHALL rebuild the floor from the resume point under `save-recovery`. Live enemies, tick, paint and vendor stock SHALL NOT be serialized. Invalid saves SHALL follow the backup and export rules of `save-recovery`. Settings and story state SHALL use separate keys. The game SHALL save every 12 seconds of play, when the page is hidden and when it is left.

#### Scenario: Reference values <!-- scenario-id: progression-save-data-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Stored under key | Content |
|---|---|
| `collex:save:slot:${slotIndex}` | version 2 save for slot 0 to 5 |
| `collex:story:slot:${slotIndex}` | story progress for the same slot |
| `collex.save.v1`, `collex.story.v1` | legacy single-character save and story progress |
| `collex.uiOptions.v1` | localStorage settings including volumes (0 to 1), reduced motion, subtitles, HUD scale (0.85 to 1.3) and quality |
| `collex.settings.v1` | IndexedDB fallback for settings, accepting legacy text scale (0.5 to 2) before clamping to HUD scale |

Inventory: bag, equipped items with their gems, stims, currencies, next item id. Run counters: kills, deaths, sectors cleared, Compliance, Friction, anomalies (`fellFor`). A best depth in an older save is read and not written again.

Validity rules: at most 40 bag items; legacy stims 0 to 5, injector cooldown 0 to 900 steps; calibration 0 to 15; tier 1 to 6; Compliance and Friction 0 to 100; item ids unique and below the next id; every equipped item sits in its own slot.

#### Scenario: Save round trip
- **WHEN** a save is written, parsed by the save schema and loaded into a new simulation
- **THEN** inventory and counters are equal

#### Scenario: When the game saves
- **WHEN** more than 12 seconds of play have passed since the last save, or the page becomes hidden
- **THEN** the character is saved

#### Scenario: Broken save is ignored
- **WHEN** a save fails the schema, for example with friction 140
- **THEN** the parser rejects it and the slot loads the newest valid backup if available, otherwise preserving the data until the player chooses export or a fresh start

#### Scenario: Duplicate ids are rejected
- **WHEN** two items share an id
- **THEN** the schema rejects the save

#### Scenario: Load starts in the hub
- **WHEN** a foundry save without a campaign resume point is loaded
- **THEN** the scene is hub and the vendors are freshly stocked

#### Scenario: Blocked storage
- **WHEN** storage is unavailable
- **THEN** the game plays without saves and shows no error screen
