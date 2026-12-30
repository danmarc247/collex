# scaled-route-board Specification

## Purpose

Give the time after the campaign a board of all cleared Zones: one action starts an ordinary replay, and optional contracts and side rooms change the encounter for a named reward target.

## Requirements

### Requirement: Quick replay board and optional side rooms
Collex SHALL allow any cleared zone to be replayed immediately and keep level 30 as the finale requirement. Once all 15 campaign zones are cleared, the panel of every gate SHALL show the board with the ordinary replay as its first button, which starts with one action, for any of the 15 zones and at no cost.

#### Scenario: Returning to the gate at level 27
- **WHEN** returning to the gate at level 27
- **THEN** the game shall allow any cleared zone to be replayed immediately and keep level 30 as the finale requirement

### Requirement: Side room
The last floor of a scaled replay SHALL hold at most one optional side room, a breach, a defence or a salvage, at most 25 m on foot from one of the last packs before the exit and off the shortest way. Its enemies SHALL be enemies of the floor. It SHALL pay 4 Alloy & Bolts and 1 stim once per run, and no item and no XP. Leaving it SHALL cost nothing, and the exit SHALL open beside the last fight whether or not it was used.

#### Scenario: Near the last pack
- **WHEN** the last floors of the replayed zones outside Subdeck Media and Cyanotype Vault are entered on several seeds
- **THEN** at least 80 % hold a side room, and every floor still has 150 to 200 enemies

#### Scenario: Hold the ring
- **WHEN** the player starts a defence and stays in its ring for 600 steps
- **THEN** it pays once, and packs already on the floor were woken

### Requirement: Contract offers
The game SHALL present three distinct seeded challenge and reward pairs on any scaled zone after all 15 first clears. Offers SHALL follow from the character seed and the number of finished replays, and SHALL survive a reload. The contract SHALL be chosen at deployment and SHALL last until that run of the zone is finished.

#### Scenario: Contract offers in play
- **WHEN** a level 27 player opens the board twice without a clear
- **THEN** offers remain identical and immediate ordinary replay stays available

### Requirement: Five contracts
Every contract SHALL change the encounter and name one reward target, as listed in the reference below. Every contract SHALL keep 150 to 200 enemies per floor and SHALL stay clearable.

#### Scenario: Same crowd
- **WHEN** a floor is entered under each contract on several seeds
- **THEN** it has as many enemies as the same floor in an ordinary replay

#### Scenario: Hierarchy pays the same
- **WHEN** an elite dies that Hierarchy put in the place of an ordinary enemy
- **THEN** it pays the drops and XP of the enemy it replaced

#### Reference: Five contracts

| Contract | Challenge | Reward target |
|---|---|---|
| Overpopulation | the same enemies in packs 30 % larger | crafting materials |
| Blackout | marked circles that warn for 75 steps and then surge | Lenses and Cues |
| Hierarchy | one in ten ordinary enemies is an elite | rare affixes |
| Recursion | the boss borrows the patterns of its next phase | signature relics |
| Corruption | elites carry a compatible pair of modifiers | Artifacts |

### Requirement: Targeted farming
The game SHALL apply the five contract mappings with twice the relative weight for eligible targets. A target with share p SHALL get 2p / (1 + p) by exchanging other rolls. Lenses and Cues have no weight on an ordinary kill; only under Blackout they SHALL stand in the pool of Rare and lower gear with weight 6 against 100, doubled to 12.

#### Scenario: Targeted farming in play
- **WHEN** a player completes a contracted zone
- **THEN** the selected encounter changes and reward weights normalize without extra gear rolls or bypassing eligibility

### Requirement: Horizontal mastery
The game SHALL save unlocked modifier combinations without gating the Wet Room. Two contracts cleared alone SHALL unlock their pair, except for Hierarchy with Corruption. The board SHALL count the contracts and pairs cleared so far; nothing SHALL ask for that count.

#### Scenario: Horizontal mastery in play
- **WHEN** a level 30 character with no contract clears enters the finale
- **THEN** the Pale Sovereign remains available and contracts can be played afterward
