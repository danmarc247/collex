# background-loading Specification

## Purpose

Lets the player start sooner: the title needs no level, the next place downloads in the background, and nothing changes its model after the loading screen lifts.

## Requirements

### Requirement: Title before level
Before the title the game SHALL download and unpack what the first places of the character need, then build, compile and draw the first place once, unseen, behind the loading circle. No level SHALL be shown or kept with the title. When the downloads take longer than 45 seconds or the browser asks to save data, the title SHALL open without them. A preparation that fails SHALL not keep the title away.

#### Scenario: Title appears without a level
- **WHEN** the game opens on the title screen
- **THEN** the first place has been prepared and is kept out of the picture

#### Scenario: Start in the prepared place
- **WHEN** a new character starts in Zone 0, or a saved one in the place it was left in without a page reload
- **THEN** the prepared place is used as it stands and is not built or compiled a second time

#### Scenario: Start somewhere else
- **WHEN** the start leads to another place than the prepared one
- **THEN** the prepared place is released before the other one is built

#### Scenario: Start builds the level
- **WHEN** the player starts from the title and no level is built
- **THEN** the loading screen covers the view until the level is complete, and no file of the first place is downloaded again

### Requirement: Next place in the background
While the title or a level is shown, the game SHALL download the files of the next likely place at low priority, without parsing or showing them. Downloads in the background SHALL stop while a place is loading and when the browser asks to save data.

#### Scenario: Next place is chosen
- **WHEN** an outpost, a Zone or the title is shown
- **THEN** the next place is the first Zone of the Sector that is not cleared, the outpost of the Sector, or the place the character starts in

#### Scenario: Files match the level
- **WHEN** the file list of a place is compared with the files its level view requests
- **THEN** the list contains every one of them

#### Scenario: One low-priority request at a time
- **WHEN** several files are wanted
- **THEN** they are requested once each, one after another, with low priority

#### Scenario: Waiting downloads give way
- **WHEN** a place starts loading or the browser asks to save data
- **THEN** no further background download starts

#### Scenario: Failed background download
- **WHEN** a background download fails
- **THEN** the game goes on, and the file is requested again when it is needed

### Requirement: Late models are ready
The boss model of a Zone and the stations of an outpost SHALL be loaded and compiled before the loading screen lifts.

#### Scenario: Boss model is ready before the fight
- **WHEN** a Zone is shown
- **THEN** its boss model is loaded and was part of the shader warm-up

#### Scenario: Stations are complete
- **WHEN** an outpost is shown
- **THEN** its stations no longer change their models

### Requirement: Shaders stay compiled between places
The engine SHALL keep the compiled shaders of places the player has left, up to 512 pipelines, and SHALL release those unused longest first.

#### Scenario: Return to a place
- **WHEN** a place is left, its materials are disposed and it is entered again
- **THEN** no shader program is compiled for it a second time

#### Scenario: Another number of the same thing
- **WHEN** a place has a different number of lamps, crates or warning lines of another width than the last one
- **THEN** they use the shader programs that exist already

#### Scenario: Limit
- **WHEN** more pipelines are held than the limit and some are not in use
- **THEN** the ones unused longest are released

### Requirement: One journey at a time
A journey that is asked for while another runs SHALL start when the first has arrived, and the simulation SHALL stand still until the loading screen is gone.

#### Scenario: Second journey
- **WHEN** a second journey is asked for during the first
- **THEN** the first level is finished and shown before the second changes the level, and every view is disposed once
