# prologue-onboarding Specification

## Purpose

Teach movement, combat and equipment use in the Prologue Corridor before opening the exit to Outpost-04.

## Requirements

### Requirement: Bent prologue corridor
The prologue level SHALL be a 52 x 34 cell map whose route runs east, turns south, and turns east again to the exit. The shortest walk from start to exit SHALL be 52 to 62 m. The level SHALL contain exactly 3 level 1 hostiles, none elite and none with affixes, and SHALL pass `validateLevel`. One definition SHALL describe the map; no second set of corridor coordinates SHALL exist.

#### Scenario: Route is longer and not straight
- **WHEN** the prologue level is built
- **THEN** the shortest walkable route from start to exit is between 52 and 62 m
- **AND** it is at least 10 percent longer than the straight distance, and no straight walkable line joins start and exit

#### Scenario: Level is valid and deterministic
- **WHEN** the level is built twice with the same seed
- **THEN** both are identical, `validateLevel` reports no errors, and there are exactly 3 non-elite hostiles

#### Scenario: Hostiles sleep behind the corner
- **WHEN** the player stands at the dash seam for 600 steps
- **THEN** no hostile has woken

#### Scenario: No field encounters in the prologue
- **WHEN** the prologue level is loaded
- **THEN** it has no intercoms and no sump mechanic

### Requirement: Spaced tutorial steps
The steps SHALL stay in the order move, dash, combat, pickup and equip, enter hub, complete. The dash, combat and exit steps SHALL each have a place on the route. A step's prompt SHALL show only once the player has reached its place; until then the banner SHALL show a line that points along the route. A dodge SHALL complete the dash step only at or beyond the dash place.

#### Scenario: Dash prompt waits for the seam
- **WHEN** the player has walked 4 m from the start
- **THEN** the move step is complete and the banner shows the route line, not the dash prompt
- **AND** the dash prompt shows when the player reaches the seam

#### Scenario: Early dodge does not use up the dash step
- **WHEN** the player dodges before reaching the seam
- **THEN** the dash step is still open at the seam

#### Scenario: Combat prompt waits for the encounter bay
- **WHEN** the player has dodged at the seam and has not reached the encounter bay
- **THEN** the banner shows the route line, and the combat prompt shows on entering the bay

### Requirement: Distance between tutorial steps
Start to dash seam, dash seam to encounter bay, and drop point to exit SHALL each be at least 12 m of walking.

#### Scenario: Distances between places
- **WHEN** walking distances are measured on the built level
- **THEN** start to seam, seam to encounter bay, and drop point to exit are each at least 12 m

### Requirement: Guaranteed first drop
When the last prologue hostile dies, the simulation SHALL spawn the Recovered Conduit Vest in that same step, whatever tutorial step is active and whatever killed the hostiles. The vest SHALL be tier 1, level 1, without affixes, and SHALL lie at a fixed walkable drop point in the encounter bay. It SHALL be the only gear that prologue hostiles drop. It SHALL spawn from `step()` alone, without help from `src/game`.

#### Scenario: Normal order
- **WHEN** the player moves, dodges at the seam and kills the 3 hostiles
- **THEN** exactly one vest lies at the drop point in the step of the last kill

#### Scenario: Hostiles killed before the dash
- **WHEN** 1, 2 or all 3 hostiles die before the dash step is complete
- **THEN** the vest still spawns with the last kill, and the tutorial goes to pickup and equip

#### Scenario: All hostiles die in one step
- **WHEN** one area hit kills all 3 hostiles
- **THEN** exactly one vest spawns

#### Scenario: Every seed drops it
- **WHEN** the prologue is cleared on 200 different seeds
- **THEN** every run has exactly one vest at the drop point and no other gear on the floor

### Requirement: Vest pickup and equip are checked by item
The pickup step SHALL advance only when the player picks up the vest, and the equip step only when the vest is equipped. A full bag SHALL leave the vest on the floor.

#### Scenario: Another item does not count
- **WHEN** the player picks up or equips an item that is not the vest, or an equip command is refused
- **THEN** the tutorial step does not change

#### Scenario: Vest equipped
- **WHEN** the player picks up and equips the vest
- **THEN** the tutorial goes to enter hub

### Requirement: Exit needs the finished tutorial
The prologue exit SHALL stay shut until the vest is equipped. Leaving through it SHALL complete the prologue. The pause menu's way to the outpost SHALL not be available during the prologue; Skip Tutorial SHALL remain, and SHALL mark the prologue complete. Both ways out are a hub arrival, which fills the stims up to 2; Skip Tutorial SHALL give nothing else.

#### Scenario: Exit shut before the vest is equipped
- **WHEN** all 3 hostiles are dead, the vest is not equipped and the player interacts at the exit
- **THEN** the player stays in the prologue

#### Scenario: Leaving completes the prologue
- **WHEN** the vest is equipped and the player interacts at the exit
- **THEN** the scene is the hub and `prologueCompleted` is `true`

#### Scenario: Skipping gives only the arrival stims
- **WHEN** a new character uses Skip Tutorial
- **THEN** the character is in the hub with 2 stims, and the equipment, bag and credits are those of a new character

### Requirement: Prologue survives death and reload
Death or a reload during the prologue SHALL return the player to the corridor start, not to the hub. Finished steps SHALL stay finished. If the player does not yet own the vest, the 3 hostiles SHALL be there again and the vest SHALL drop again when they die. If the player owns it, neither SHALL appear again.

#### Scenario: Death before the vest is picked up
- **WHEN** the player dies in the encounter bay and respawns
- **THEN** the player is at the corridor start with 3 hostiles alive, and killing them drops one vest

#### Scenario: Reload with the vest in the bag
- **WHEN** a save made after picking up the vest and before equipping it is loaded
- **THEN** the player is in the corridor with the vest in the bag, no hostiles and no second vest

### Requirement: Zone 1 unlock and prompt voice
Each prompt SHALL be one line of hard science-fiction self-talk from `k04-internal`, without fantasy or film-set terms. `isZone1UnlockedByPrologue` SHALL be `true` only when both `prologueCompleted` and `firstHubBriefingComplete` are `true`. No prompt SHALL name a compass direction that the route does not keep.

#### Scenario: Prompt voice
- **WHEN** the prompt or route line of every step is read
- **THEN** each is a single non-empty line spoken by `k04-internal`, and none says to go only east

#### Scenario: Zone 1 waits for the briefing
- **WHEN** the prologue is complete and the first hub briefing is not
- **THEN** Zone 1 is locked, and it unlocks when the briefing is complete
