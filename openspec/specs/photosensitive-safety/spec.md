# photosensitive-safety Specification

## Purpose

Keep flashes, flicker and full-screen effects within limits that are safe for photosensitive players.

## Requirements

### Requirement: Light flicker limit
A flash SHALL be a pair of opposite brightness changes of at least 10 % of full brightness where the darker level is below 80 %. No light SHALL produce more than 3 flashes in any 60 consecutive ticks, for any flicker kind, light index and start tick.

#### Scenario: Every flicker kind
- **WHEN** each kind is evaluated for light indices 0 to 199 over 3,600 ticks
- **THEN** no window of 60 ticks holds more than 3 flashes

#### Scenario: Still deterministic
- **WHEN** a light is evaluated twice at the same tick
- **THEN** both values are equal, and the sound cue fires on the same tick as the light

### Requirement: Full-screen flash limit
Full-screen flashes SHALL start at most 3 times per second in total, whatever their cause. Further causes within that time SHALL extend the running flash without raising its brightness. No full-screen flash SHALL exceed an opacity of 0.25.

#### Scenario: Hit every step
- **WHEN** the player is hit in each of 120 consecutive steps
- **THEN** at most 6 flashes start in those 2 seconds

#### Scenario: Hit and explosion
- **WHEN** a hit and an explosion arrive in one frame
- **THEN** one flash starts, with an opacity of at most 0.25

### Requirement: Reduce flashing setting
A setting *Reduce flashing* SHALL be stored with the settings and SHALL start on when the OS prefers reduced motion. While it is on, every light in Zones and outposts SHALL change by at most 10 % of full brightness per second, and full-screen flashes, glitch transitions and strobing boss effects SHALL be replaced by a fade without a flash.

#### Scenario: Setting on in the outpost
- **WHEN** the setting is on and an outpost runs for 600 ticks
- **THEN** no light changes by more than 10 % of full brightness within 60 ticks

#### Scenario: Zone transition
- **WHEN** the setting is on and the player changes Zone
- **THEN** a plain fade runs and no glitch pattern is drawn

#### Scenario: Applies at once
- **WHEN** the setting is switched on during play
- **THEN** the next frame follows it without a reload

### Requirement: First-start notice
On the first start the game SHALL show a still notice about flashing lights with the *Reduce flashing* setting before any flickering scene is drawn. It SHALL be reachable by keyboard, SHALL not return once confirmed, and SHALL not appear in test mode.

#### Scenario: First start
- **WHEN** no settings are stored and the page is opened
- **THEN** the notice appears first and no flickering light has been drawn

#### Scenario: Second start
- **WHEN** the notice was confirmed before
- **THEN** the title screen appears directly

### Requirement: Calm Collapse, climax and dioramas
While *Reduce flashing* is on, the finale Collapse SHALL stay below its whiteout and SHALL fade to black over its last 8 seconds instead of snapping, and a boss climax SHALL cause no exposure dip, flash or colour pulse. While *Reduced motion* is on, the Collapse SHALL leave the camera where the game has it. The hologram diorama of Outpost II SHALL hold its light under either setting.

#### Scenario: Collapse with Reduce flashing
- **WHEN** the Collapse runs with the setting on
- **THEN** no whiteout and no snap line is drawn and the picture turns black gradually

#### Scenario: Collapse with Reduced motion
- **WHEN** the Collapse runs with *Reduced motion* on
- **THEN** the camera is neither moved nor turned and its field of view stays

#### Scenario: Boss climax with Reduce flashing
- **WHEN** a boss announces itself with the setting on
- **THEN** the exposure does not change and no full-screen flash starts

#### Scenario: Outpost II diorama
- **WHEN** either calm setting is on in Outpost II
- **THEN** the glow of the diorama stands still

### Requirement: Settings reach the last places
The sound of the Collapse SHALL follow the volume settings and *Mute*. The dioramas and floating signs of the outposts SHALL stand still with *Reduced motion*.

#### Scenario: Collapse at volume zero
- **WHEN** the Collapse runs with effects or master volume at 0, or muted
- **THEN** it makes no sound

#### Scenario: Diorama and signs with Reduced motion
- **WHEN** an outpost is shown with *Reduced motion* on
- **THEN** its diorama does not turn and its signs do not bob
