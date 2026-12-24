## ADDED Requirements

### Requirement: The boss bar gives way to the boss
While the boss stands behind its bar in the picture, the bar SHALL turn see-through with a soft change, or at once with reduced motion. Its text SHALL keep a contrast of at least 4.5 to 1, also over a white floor. It SHALL turn solid again when the boss has left. The HUD SHALL NOT read layout in every frame for this.

#### Scenario: Boss behind the bar
- **WHEN** the boss walks behind the bar and out again
- **THEN** the bar is see-through while the boss is behind it, and solid afterwards

#### Scenario: Readable over white
- **WHEN** the bar is see-through over a white floor
- **THEN** each text of the bar has a contrast of at least 4.5 to 1

#### Scenario: No layout reads
- **WHEN** the boss moves for 100 frames and the layout stays the same
- **THEN** the place of the bar is not measured again
