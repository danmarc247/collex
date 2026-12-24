## MODIFIED Requirements

### Requirement: Sector roll for cave interiors
A generated sector SHALL decide from its own seed, on an RNG stream separate from layout, decoration, spawns and lights, whether it uses cave interiors. The chance SHALL be 30 % for tenement, 40 % for foundry and 35 % for stacks.

#### Scenario: Other streams unchanged
- **WHEN** a sector does not roll cave interiors
- **THEN** its level is the same as before this change
