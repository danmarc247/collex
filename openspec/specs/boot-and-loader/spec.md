# boot-and-loader Specification

## Purpose

Define how the game loads its first playable scene and reports progress or boot errors.

## Requirements

### Requirement: Boot sequence
The boot SHALL run in this order: start the intro loader, create the engine (WebGPU, or WebGL 2 with `forceWebGL=1`) and apply the look, load settings, the save and the story in parallel (the save and story are skipped in test mode), load the pluggable modules, create the game, finish the loader, publish the test hooks and set `ready` to true.

#### Scenario: Normal boot
- **WHEN** the page opens without parameters
- **THEN** `ready` becomes true only after the game exists and the loader has been told to finish

#### Scenario: Test boot
- **WHEN** the page opens with `?test=1`
- **THEN** no save and no story are read and the game starts from the seed

### Requirement: Loader progress stages
The intro loader SHALL show a percentage with three digits and a stage line: 24 percent "INITIALIZING WEBGPU PIPELINE", 52 percent "LOADING HEX LATTICE & AUDIO ENGINE", 84 percent "CALIBRATING 16 REGIONAL TILESETS", then 100 percent "OUTPOST-04 // SIGNAL LOCKED"; progress SHALL never go back, and the shown value SHALL ease toward the target by 12 percent of the gap per frame. With *Reduce flashing* the picture behind it SHALL turn without jitter, noise or dropouts.

#### Scenario: Calm loader
- **WHEN** the stored settings hold *Reduce flashing*
- **THEN** the loader draws no glitch from the moment they are read

#### Scenario: Monotonic
- **WHEN** setProgress is called with 52 and then 30
- **THEN** the target stays 52

#### Scenario: Start state
- **WHEN** the loader is created
- **THEN** it shows "000%" and the stage "INIT // " followed by the build label in capitals

### Requirement: Loader duration and dismissal
The loader SHALL stay at least 900 ms, then dismiss once finish was called and the shown value is 99 or more; a failsafe timer set by finish (the rest of the 900 ms plus 260 ms, at least 340 ms) SHALL dismiss it even when animation frames are throttled; dismissal SHALL fade the loader for 460 ms, remove the intro-active body class, add intro-reveal and remove the element.

#### Scenario: Fast load
- **WHEN** finish is called after 200 ms
- **THEN** the loader is dismissed no earlier than 900 ms after its start

#### Scenario: Background tab
- **WHEN** finish is called and animation frames stop
- **THEN** the failsafe timer dismisses the loader anyway

### Requirement: Loader skipped
The loader SHALL NOT be created (every method does nothing) in test mode, in collapse preview (`?collapse=1`) or when no document exists; a stale loader element from a hot reload SHALL be removed on start.

#### Scenario: Collapse preview
- **WHEN** the page opens with `?collapse=1`
- **THEN** no .intro-loader element is added

#### Scenario: Hot reload
- **WHEN** the loader starts while an old .intro-loader exists
- **THEN** the old one is removed first

### Requirement: Crash path
Any uncaught error, unhandled rejection, boot failure or device loss SHALL abort the loader, set the hook `error` to "Name: message" (the first one stays), and show the overlay "System fault detected." with a hint, the build label and a Reload button. When neither WebGPU nor WebGL 2 is available, the overlay SHALL say so instead and name hardware acceleration as the thing to turn on.

#### Scenario: No 3D graphics
- **WHEN** the browser offers neither WebGPU nor WebGL 2
- **THEN** the overlay shows "This browser cannot show 3D graphics." with what to change

#### Scenario: Boot failure
- **WHEN** engine creation throws
- **THEN** `__game.error` holds the message and the overlay shows the Reload button

#### Scenario: Second error
- **WHEN** a second error follows the first
- **THEN** `error` keeps the first message

#### Scenario: Graphics device lost during play
- **WHEN** the graphics device is lost while a stored character is played
- **THEN** the game saves, loads the page again and continues with the same character

#### Scenario: Graphics device lost twice
- **WHEN** the device is lost again within 60 seconds of the last loss
- **THEN** the game saves and the overlay with its Reload button stays

### Requirement: Title menu

The title screen SHALL offer the character slots, Settings and Credits, a hint line and the build label, and SHALL have no other way to start play (`character-entry`) than the labelled debug start of `debug-view`, which is absent in test mode. Settings SHALL open the settings dialog.

#### Scenario: Ways into the game

- **WHEN** the title screen is shown
- **THEN** play can be started only from a character slot or, outside test mode, with the debug start

#### Scenario: Settings

- **WHEN** Settings is activated and closed again
- **THEN** the title screen shows with the focus back on Settings

### Requirement: Start in test mode
In test mode the flow SHALL begin in the playing state, skipping the title screen; otherwise it SHALL begin on the title.

#### Scenario: Test URL
- **WHEN** `?test=1` is opened
- **THEN** the flow state is playing at once

#### Scenario: Normal URL
- **WHEN** the page opens without test
- **THEN** the title menu shows with its first button focused

### Requirement: Boot URL effects beyond the hooks
`?collapse=1` SHALL start play and the collapse sequence straight away; `?tileset=<id>` SHALL force that regional tileset for every level; `?quality=<tier>` SHALL override the tier; the FPS readout SHALL be offered only in a development build outside test mode.

#### Scenario: Collapse preview
- **WHEN** `?collapse=1` is opened
- **THEN** the flow is playing and the collapse phase is running without a loader

#### Scenario: Bad tileset
- **WHEN** `?tileset=nope` is opened
- **THEN** the override is ignored and tilesets resolve normally

### Requirement: Deploying from the atlas
The atlas SHALL dispatch live gate commands without a page reload. Only the developer override SHALL use URL deployment and preserve unrelated query parameters.

#### Scenario: Deploy
- **WHEN** a character selects an open Tenement Zone from Outpost-04
- **THEN** the atlas sends the Sector I deployment command and the address stays unchanged

#### Scenario: Other parameters
- **WHEN** a developer activates a Zone with `?dev=1&forceWebGL=1`
- **THEN** the destination preserves the renderer override

### Requirement: Character startup
Normal startup SHALL retire incompatible characters once and introduce a title, where only the owner's `menu.mp3` may play as music, with deferred character selection.

#### Scenario: First boot after upgrade
- **WHEN** old characters exist on normal startup
- **THEN** the roster and their saves, story and copies are purged once while settings, account data and subsequent characters survive

#### Scenario: Loader audio
- **WHEN** the loader is present and audio is permitted
- **THEN** a low hum with static fades out as COLLEX appears and muted players hear nothing

#### Scenario: Menu
- **WHEN** the title opens
- **THEN** the logo precedes six slots, Settings and Credits, with no Exit and subtle hover feedback

#### Scenario: Start or resume
- **WHEN** a player confirms a new character or continues a saved one
- **THEN** a new character enters Zone 0 with the chosen or default class and a returning character loads its own save
