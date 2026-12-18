## ADDED Requirements

### Requirement: One context, no music
All sound SHALL run on one AudioContext through one limiter. The game SHALL play no music.

#### Scenario: Shared context
- **WHEN** the audio engine is created and unlocked in a browser
- **THEN** zzfx, Tone.js and the engine report the same context

#### Scenario: No music
- **WHEN** the ambience layer table is inspected
- **THEN** no layer is tagged as music or uses a transport-scheduled melody

### Requirement: Blended ambience
The engine SHALL hold at least 24 ambience layers, each bound to zones, and blend them by the zone weights it is given, through shared reverb and delay sends.

#### Scenario: Layer count
- **WHEN** the layer table is inspected
- **THEN** it has at least 24 layers and every zone has at least 6

#### Scenario: Zone change moves the mix
- **WHEN** the mix changes from street to breakroom and time passes
- **THEN** the audible layer set differs

### Requirement: Events and lights are heard
Simulation events SHALL map to effects, and flickering lights SHALL be heard in step with what is seen.

#### Scenario: Every gameplay event has a sound
- **WHEN** the event-to-sound table is inspected
- **THEN** swing, shot, hit, death, dodge, step, pickup, drop, telegraph, vendor, stim and playerDeath all have an entry

### Requirement: Volumes
Master, effects and ambience volumes SHALL be adjustable, and audio SHALL pause with the game.

#### Scenario: Mute
- **WHEN** master volume is set to 0
- **THEN** the master gain value is 0
