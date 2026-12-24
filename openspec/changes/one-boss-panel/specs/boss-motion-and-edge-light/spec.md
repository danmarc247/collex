## REMOVED Requirements

### Requirement: Signs on a boss fit its drawn size
**Reason**: It asked for a health bar over the head, which no boss has. The panel of `hud-widgets` shows the health.
**Migration**: The immunity cage and the light of a hit go on in "Cage and hit light fit the drawn boss".

## ADDED Requirements

### Requirement: Cage and hit light fit the drawn boss
The immunity cage of a boss SHALL fit the size in which it is drawn, for the boss of a Zone and for the larger boss of a floor. A hit SHALL show on the boss itself, at most three times a second, and weaker with reduced flashing.

#### Scenario: Hits
- **WHEN** a boss is hit ten times a second
- **THEN** it lights up at most three times a second, and less brightly with reduced flashing

#### Scenario: Immunity cage
- **WHEN** a boss cannot be hurt during a phase change
- **THEN** a wire cage encloses its whole figure and the boss stays visible in it
