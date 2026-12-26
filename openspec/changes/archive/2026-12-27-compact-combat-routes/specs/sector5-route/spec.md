## MODIFIED Requirements

### Requirement: The last gate speaks
Once the three Zones of Sector V are cleared, the gate of Outpost V SHALL play `hub5_ludo_all_zones_clear` once. Before offering choices, Ludo SHALL explain that all fifteen zones now scale to the player, any can be replayed and the final fight awaits at level 30. Chapter 15 waits for it.

#### Scenario: Ludo at the last gate
- **WHEN** `synaptic_cortex` was the last Zone and the player uses the gate of Outpost V
- **THEN** `hub5_ludo_all_zones_clear` plays, and it does not play again on the next use
