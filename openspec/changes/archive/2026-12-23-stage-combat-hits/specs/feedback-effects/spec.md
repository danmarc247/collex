## MODIFIED Requirements

### Requirement: Floating numbers
With combat text enabled, damage SHALL appear once in world space, rounded to at least one, with distinct critical and player hits. A burst within pool capacity SHALL appear over at most three rendered frames. Level changes and disabling text SHALL discard pending hits.

#### Scenario: Crit number
- **WHEN** an enemy takes 21.4 damage from a crit
- **THEN** one world label reads "CRIT 21!" without a HUD copy

#### Scenario: Cap
- **WHEN** a full pool of hits arrives together
- **THEN** damage labels appear in three batches and clearing the layer cancels any remaining batches
