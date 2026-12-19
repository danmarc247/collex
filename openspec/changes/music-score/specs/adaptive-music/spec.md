## ADDED Requirements

### Requirement: Music is owner-supplied
The game SHALL play only audio files that the owner places in `public/music/`; no agent SHALL generate, bundle or source music while `GAME.md` lists music as out of scope. With no file present the music system SHALL stay silent, request each missing file at most once and raise no error.

#### Scenario: Empty folder
- **WHEN** the game boots with `public/music/` holding only its README and manifest and the player enters a sector
- **THEN** no music source is created, every stem url is requested at most once, and the console shows no error

#### Scenario: One file only
- **WHEN** only `default.mp3` exists
- **THEN** every slot resolves to it as a calm stem, the combat stem is absent, and the combat state plays the calm stem alone

### Requirement: Slots per family
The system SHALL map each scene and tileset to one slot of the manifest: `title`, `hub`, `installment_1` to `installment_5`, `boss` and `finale`. A tileset SHALL use its own file first (`<tilesetId>`), then its installment slot, then its scene fallback, then `default`.

#### Scenario: Corroded Noir
- **WHEN** the level's tileset is `corroded_noir`
- **THEN** the slot is `installment_1`, and the first file tried is `corroded_noir.calm.mp3`

#### Scenario: Hub variant
- **WHEN** the scene is `hub` with tileset `hub_foundry`
- **THEN** the slot is `hub`, the first file tried is `hub_foundry.calm.mp3`, and no combat stem is requested

#### Scenario: Finale
- **WHEN** the tileset is `wet_room_finale`
- **THEN** the slot is `finale`

### Requirement: Stem layout
Each non-hub slot SHALL have a `calm` stem and a `combat` stem of equal length, named `<slot>.calm.mp3` and `<slot>.combat.mp3`, and the game SHALL start both on the same audio context time and loop both. A slot SHALL have a loop of at most 45 s, mono or stereo at 48 kHz. The `boss` slot SHALL have one stem, `boss.mp3`.

#### Scenario: Both stems start together
- **WHEN** a sector slot starts
- **THEN** the start time of the calm and combat sources is the same value of `currentTime`, and the combat gain is 0

#### Scenario: Unequal lengths
- **WHEN** the combat stem is 40.0 s long and the calm stem 45.0 s
- **THEN** the system logs one warning naming the slot and plays both, and the debug view lists the mismatch

### Requirement: States and targets
The music director SHALL be a pure function of its facts and SHALL choose one state per call from: `silent`, `title`, `hub`, `calm`, `combat`, `boss`. The target gains SHALL be: calm state calm 1 combat 0; combat state calm 0.3 combat 1; boss state boss 1 and the others 0; silent state all 0.

#### Scenario: Walking into a fight
- **WHEN** the state is calm and the combat level is 0.5 for 0.5 s without a break
- **THEN** the state becomes combat and the combat gain target is 1

#### Scenario: Priority
- **WHEN** a boss is awake within 30 m and the combat level is 0.9
- **THEN** the state is boss, not combat

### Requirement: Hysteresis
Combat SHALL start when the combat level has been at or above 0.35 for 0.5 s and SHALL end when it has been below 0.15 for 3 s. A level between 0.15 and 0.35 SHALL keep the current state and restart neither timer.

#### Scenario: Flicker
- **WHEN** the combat level alternates 0.4 for 0.3 s and 0.1 for 0.3 s for 10 s
- **THEN** the state stays calm

#### Scenario: Leaving combat
- **WHEN** the last enemy dies and the level falls to 0 at t = 0
- **THEN** the state stays combat until t = 3.0 s and is calm after it

#### Scenario: Dip
- **WHEN** the level falls to 0.1 at t = 0, rises to 0.2 at t = 2 s and stays there
- **THEN** the state stays combat, because 0.2 is in the hold band

### Requirement: Crossfades
Gain changes SHALL be linear ramps: 1.5 s between calm and combat, 2.5 s into the boss state, 4 s out of the boss state, 0.35 s to silent, and 1.1 s when the slot changes (the old slot's stems fall while the new slot's rise). A request for the state already playing SHALL change nothing.

#### Scenario: Calm to combat
- **WHEN** the state becomes combat at t = 10 s
- **THEN** the combat gain is 0.5 at t = 10.75 s and 1 at t = 11.5 s

#### Scenario: Slot change
- **WHEN** the player leaves a hub for `corroded_noir`
- **THEN** the hub stem falls to 0.0001 over 1.1 s while `installment_1.calm` rises over the same time, and the hub source is stopped and disconnected 1.2 s after the change

#### Scenario: Same state
- **WHEN** the director asks for calm while calm plays
- **THEN** no gain is scheduled

### Requirement: Ducking under dialogue and menus
The music bus SHALL duck to 0.4 of its level while a conversation with spoken lines or choices is open, and to 0.6 while any other menu is open (the menu flag of the audio mix). The duck SHALL fall with a time constant of 0.25 s and recover with 0.8 s. Effects and ambience SHALL be unchanged by the music duck.

#### Scenario: Conversation opens
- **WHEN** a conversation opens with music volume 0.7
- **THEN** the music bus target is 0.7 x 0.4 = 0.28, and it reaches 63 percent of the way after 0.25 s

#### Scenario: Both flags
- **WHEN** a conversation is open and the inventory is also open
- **THEN** the duck factor is 0.4, the lower of the two, not 0.24

#### Scenario: Recovery
- **WHEN** the conversation closes
- **THEN** the duck factor returns to 1 with a time constant of 0.8 s

### Requirement: Collapse and pause
The music SHALL fade to silence in 0.35 s when the Collapse leaves idle and SHALL NOT restart in that session. While the audio engine is paused (hidden page), the music context SHALL be suspended with it.

#### Scenario: Collapse starts
- **WHEN** the Collapse phase becomes running
- **THEN** the state is silent and all stem gains reach 0 within 0.35 s

#### Scenario: Hidden tab
- **WHEN** the page becomes hidden during combat
- **THEN** the shared context is suspended and the combat state is kept; on return the stems resume in phase

### Requirement: Music volume
The settings SHALL hold a music volume from 0 to 1 (default 0.7), saved with the other settings, separate from master, effects and ambience. The final music gain SHALL be master x music x duck. Values outside 0 to 1 SHALL be clamped.

#### Scenario: Master and music
- **WHEN** master is 0.8, music 0.5 and no duck is active
- **THEN** the music bus gain is 0.4

#### Scenario: Zero
- **WHEN** music is set to 0
- **THEN** the bus gain is 0 and no new stems are fetched

### Requirement: Loading after the first frame
The music module SHALL be loaded with dynamic `import()` and SHALL request no audio file before the first playable frame and the first input gesture. Boot download SHALL NOT include any music file.

#### Scenario: First frame
- **WHEN** the game boots with a `calm` stem present
- **THEN** no request for a file under `./music/` is made before `__game.ready` is true and the audio context is unlocked

#### Scenario: Next slot prefetch
- **WHEN** the player stands within 8 m of the exit of a sector
- **THEN** the next level's slot stems are fetched once, not played

### Requirement: Memory budget
Decoded music SHALL stay at or below 80 MB (48 kHz, 32-bit float, 384 KB per stereo second). When a new buffer would exceed it, the least recently used buffer that is not playing or fading SHALL be released first. A single file SHALL NOT exceed 1.5 MB on disk and a slot SHALL NOT exceed 3 MB.

#### Scenario: Worked example
- **WHEN** a slot has two stems of 45 s stereo
- **THEN** it costs 2 x 45 x 0.384 = 34.6 MB decoded, so two slots fit (69.1 MB) and a third makes the oldest idle one leave

#### Scenario: Eviction spares what plays
- **WHEN** the cache is full and the only old buffers are playing
- **THEN** nothing playing is released and the new request is refused with one warning

### Requirement: Debug view
The debug view SHALL show the slot, the state, the three stem gains and the decoded memory in MB, and SHALL keep its local audition of one file.

#### Scenario: Live line
- **WHEN** the state is combat in slot `installment_2`
- **THEN** the line reads the slot, "combat", gains near 0.3, 1, 0 and the memory total
