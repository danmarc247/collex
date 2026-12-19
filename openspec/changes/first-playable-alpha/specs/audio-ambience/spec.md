## ADDED Requirements

### Requirement: One context, no music
All sound SHALL run on one AudioContext through one limiter. The game SHALL synthesize and bundle no music. An optional loop player for owner-supplied MP3 files in `public/music/` SHALL exist only as an audition tool in the debug view.

#### Scenario: Shared context
- **WHEN** the audio engine is created and unlocked in a browser
- **THEN** zzfx, Tone.js and the engine report the same context

#### Scenario: No music
- **WHEN** the ambience layer table is inspected
- **THEN** no layer is tagged as music or uses a transport-scheduled melody

#### Scenario: Music has no volume channel
- **WHEN** the volume settings are read
- **THEN** they hold master, effects and ambience and no music value

### Requirement: Blended ambience
The engine SHALL hold at least 30 ambience layers (45 as built), each bound to the eight zones street, alley, tenement, foundry, vault, flooded, breakroom and shaft with a weight, and blend them by the zone weights it is given, through shared reverb and delay sends.

#### Scenario: Layer count
- **WHEN** the layer table is inspected
- **THEN** it has at least 30 layers and every zone is used by at least 8 of them (17 at the fewest as built)

#### Scenario: Zone change moves the mix
- **WHEN** the mix changes from street to breakroom and time passes
- **THEN** the audible layer set differs

### Requirement: Events and lights are heard
Simulation events SHALL map to effects, and flickering lights SHALL be heard in step with what is seen.

#### Scenario: Every gameplay event has a sound
- **WHEN** the event-to-sound table is inspected
- **THEN** swing, shot, hit, death, dodge, step, pickup, drop, telegraph, vendor, stim, playerDeath, explosion, propBreak and exitOpen all have an entry, and kind-specific keys such as `swing:halberd`, `death:enforcer` and `vendor:denied` take precedence over the plain key

### Requirement: Volumes
Master, effects and ambience volumes SHALL be adjustable. The audio context SHALL be suspended while the page is hidden and during the collapse ending, but not in the pause menu or a station panel, where ambience SHALL stay on with its gain ducked to 0.6.

#### Scenario: Mute
- **WHEN** master volume is set to 0
- **THEN** the master gain value is 0

#### Scenario: Hidden tab sleeps
- **WHEN** the page becomes hidden
- **THEN** the audio context is suspended and it resumes when the page is visible again

#### Scenario: Menus duck the ambience
- **WHEN** a menu or station panel is open while the page is visible
- **THEN** the context keeps running and the ambience gain target is 0.6 of its normal value
