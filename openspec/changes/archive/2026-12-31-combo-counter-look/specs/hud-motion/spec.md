## REMOVED Requirements

### Requirement: Place banner and streak pulse
**Reason**: The older counter and its pulse are gone; `combat-feel` describes the one kill counter that is left.
**Migration**: The banner half stays as "Place banner entrance".

## ADDED Requirements

### Requirement: Place banner entrance
A change of place name or depth SHALL play a banner entrance (0.55 s fall-in of 10 px, name tracking 0.44em to 0.2em over 0.72 s, depth line fading in over 0.45 s).

#### Scenario: Banner on zone change
- **WHEN** the place changes from the hub to a sector
- **THEN** the banner entrance plays once
