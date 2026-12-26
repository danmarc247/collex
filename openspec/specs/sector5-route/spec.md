# sector5-route Specification

## Purpose

The order of the Zones of Sector V, the gate to the finale and free travel after it.

## Requirements

### Requirement: Zones of Sector V in order
The gate of Outpost V (`hub_collapse`) SHALL start the Zone that the player chooses: `splintered_web` (3 floors, level 24), `astrolabe_abyss` (4 floors, level 25) or `synaptic_cortex` (5 floors, level 26). Order, floors, Zone boss, leaving, death, replay and restart SHALL follow the same rules as in Sector IV (`sector4-route`).

#### Scenario: A Zone from start to end
- **WHEN** a player defeats all enemies of the 3 floors of `splintered_web`, then its boss, and takes the exit
- **THEN** the player stands in Outpost V, `splintered_web` is cleared and `astrolabe_abyss` is open

### Requirement: The last gate speaks
Once the three Zones of Sector V are cleared, the gate of Outpost V SHALL play `hub5_ludo_all_zones_clear` once. Before offering choices, Ludo SHALL explain that all fifteen zones now scale to the player, any can be replayed and the final fight awaits at level 30. Chapter 15 waits for it.

#### Scenario: Ludo at the last gate
- **WHEN** `synaptic_cortex` was the last Zone and the player uses the gate of Outpost V
- **THEN** `hub5_ludo_all_zones_clear` plays, and it does not play again on the next use

### Requirement: The gate to the finale
The gate of Outpost V SHALL offer the way to `wet_room_finale` under the conditions of `finale-stage` in the change `act4-finale`, and SHALL name each condition that is not met. The arena SHALL be one map without floors. A death there SHALL lead back to Outpost V, and so SHALL a restart of the game.

#### Scenario: A condition is missing
- **WHEN** a level 29 character that meets all other conditions uses the gate
- **THEN** no travel starts and the gate names level 30

#### Scenario: All conditions met
- **WHEN** a level 30 character with the three Zones cleared, chapter 15 told and knowledge 90 chooses the finale
- **THEN** the finale starts in `wet_room_finale`

### Requirement: Free roam over the whole route
After an ending every outpost SHALL stay reachable, every Zone SHALL start with enemies at the level of the player, and the gate of Outpost V SHALL lead to the finale again without conditions.

#### Scenario: Back to an old Zone
- **WHEN** a level 30 character starts `subdeck_media` after the finale
- **THEN** its enemies roll around level 30
