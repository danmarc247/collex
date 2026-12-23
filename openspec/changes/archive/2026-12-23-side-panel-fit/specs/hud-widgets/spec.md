## ADDED Requirements

### Requirement: Side panels leave title and dock free
A station panel SHALL start below the place title and end above the action dock at every HUD scale, and SHALL scroll its content inside. While it is open, the key hint SHALL be hidden. In windows up to 780 pixels wide or 440 pixels high the panel MAY use the full height.

#### Scenario: Long panel at 1280x720
- **WHEN** a station panel with more content than fits is open at 1280x720 with a HUD scale of 1, 1.25 or 1.5
- **THEN** it overlaps neither the place title nor the action dock, and its content scrolls

#### Scenario: Small window
- **WHEN** a station panel is open at 640x360
- **THEN** it uses the full height of the window
