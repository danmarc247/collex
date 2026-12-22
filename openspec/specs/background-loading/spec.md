# background-loading Specification

## Purpose

Lets the player start sooner: the title needs no level, the next place downloads in the background, and nothing changes its model after the loading screen lifts.

## Requirements

### Requirement: Title before level
The title screen SHALL appear without waiting for a level to be downloaded, built or compiled. The level SHALL be built behind the loading screen when the player starts.

#### Scenario: Title appears without a level
- **WHEN** the game opens on the title screen
- **THEN** no level is built before the title is shown

#### Scenario: Start builds the level
- **WHEN** the player starts from the title and no level is built
- **THEN** the loading screen covers the view until the level is complete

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
