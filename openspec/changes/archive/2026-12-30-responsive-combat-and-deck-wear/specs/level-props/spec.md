## ADDED Requirements

### Requirement: Damaged deck fittings
Every playable level SHALL have cosmetic broken pipework, dim faulty lights, steam and chipped deck pieces selected consistently for the same layout. These SHALL leave collision, targeting, navigation and rewards unchanged. Reduced flashing SHALL steady the lights and reduced motion SHALL stop drift.

#### Scenario: Occupied edges
- **WHEN** a level loads twice with the same seed
- **THEN** its fittings use the same positions and leave its simulation data untouched

#### Scenario: Comfortable lighting
- **WHEN** flashing and motion are reduced
- **THEN** the fixtures and vapour stay still
