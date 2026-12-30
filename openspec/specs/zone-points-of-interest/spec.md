# zone-points-of-interest Specification

## Purpose

Reward optional exploration in Subdeck Media and Cyanotype Vault with a guarded store or a clearly priced ambush offer on each floor.

## Requirements

### Requirement: Placement
Each floor of `subdeck_media` and `cyanotype_vault` SHALL hold one point of interest, a locked store or a rigged offer, at least four steps away from the shortest path from entrance to exit, at most 25 m of walking away from it. It SHALL be placed deterministically per seed and SHALL never block the way. No other Zone SHALL hold one, except the side room of a scaled replay. Its enemies SHALL come from the floor's planned number, not on top of it.

#### Scenario: Off the path
- **WHEN** the floors of both Zones are generated on 100 seeds
- **THEN** each holds exactly 1 point, not on the shortest path and at most 25 m away from it, and the enemy count is the same as without it

#### Scenario: Trial Zones only
- **WHEN** all other Zones are generated on 100 seeds
- **THEN** none holds a point of interest; only entering the last floor of a scaled replay may add its side room

#### Scenario: Optional
- **WHEN** a floor is finished without touching its points of interest
- **THEN** the exit opens as usual

### Requirement: In plain sight
A point of interest SHALL stand where no wall hides its sign from the play camera at its starting angle, unless the floor has no such place for it.

#### Scenario: In plain sight
- **WHEN** the floors of both Zones are generated on 100 seeds
- **THEN** a wall stands between the play camera at its starting angle and the sign on at most 2 % of them

### Requirement: Locked store
A locked store SHALL open when its marked guard group is dead, and SHALL then drop one item of the Zone's level and one stim. The item SHALL be of the highest tier the character level allows, at most tier 3. A store SHALL pay once per Zone run.

#### Scenario: Guards dead
- **WHEN** the last guard dies
- **THEN** the store opens and drops one item and one stim

### Requirement: Rigged offer
A rigged offer SHALL show one item in full and the ambush it triggers. Taking it SHALL raise Friction by 10 and wake one elite pack within 12 m. Leaving it SHALL have no effect. The item SHALL respect the rarity limit of the character level.

#### Scenario: Take it
- **WHEN** the player takes the item
- **THEN** it is in the bag, Friction has risen by 10 and an elite pack is awake

#### Scenario: Leave it
- **WHEN** the player walks away
- **THEN** nothing wakes and Friction is unchanged

### Requirement: Discovery
A point of interest SHALL appear on the minimap when it is within 20 m or in view, and SHALL be greyed out after use.

#### Scenario: Walk past
- **WHEN** the player passes at 15 m
- **THEN** the marker appears and stays
