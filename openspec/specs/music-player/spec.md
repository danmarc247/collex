# music-player Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Owner loops only
The music player SHALL play only MP3 files that the owner supplies: no music SHALL be generated or bundled, and with no file present it SHALL stay silent and report the track label "none (drop .mp3 into public/music/)".

#### Scenario: Empty folder
- **WHEN** `public/music/` holds only its README and playFor is called
- **THEN** playFor resolves false and no sound starts

#### Scenario: Label
- **WHEN** nothing has played
- **THEN** currentTrack returns "none (drop .mp3 into public/music/)"

### Requirement: Track lookup order
playFor(scene, tileset) SHALL try `./music/<tileset>.mp3`, then `./music/<scene>.mp3`, then `./music/default.mp3`, and play the first one that loads and decodes; a response with content type text/html SHALL count as missing.

#### Scenario: Tileset file exists
- **WHEN** white_void.mp3 and hub.mp3 both exist and playFor('hub', 'white_void') is called
- **THEN** white_void.mp3 plays and the label is "white_void.mp3"

#### Scenario: Fallback
- **WHEN** only default.mp3 exists
- **THEN** default.mp3 plays

### Requirement: Loop and crossfade
A track SHALL loop seamlessly as an AudioBufferSourceNode and SHALL fade in over 1.1 s while a previous track fades out over the same time and is then stopped and disconnected; asking for the track that already plays SHALL change nothing and return true.

#### Scenario: Switching
- **WHEN** a second track starts while one plays
- **THEN** the first fades to 0.0001 over 1.1 s and stops 1.2 s after the switch

#### Scenario: Same track
- **WHEN** playFor resolves to the current url
- **THEN** no new source is created

### Requirement: Missing files are remembered
A failed or missing url SHALL be cached as missing and not requested again by the same player; a decoded buffer SHALL be cached for reuse.

#### Scenario: Second try
- **WHEN** playFor runs twice with no files present
- **THEN** each url is fetched at most once

#### Scenario: Decoded reuse
- **WHEN** a track is requested again after it played
- **THEN** it is not fetched again

### Requirement: Volume and stop
setVolume SHALL clamp to 0..1 (initial 0.7) and move the master gain with a time constant of 0.08 s; stop SHALL fade the current track to silence in 0.35 s, stop it after 0.42 s and set the label to "stopped".

#### Scenario: Clamp
- **WHEN** setVolume(1.7) is called
- **THEN** the volume is 1

#### Scenario: Stop
- **WHEN** stop is called while a track plays
- **THEN** the label reads "stopped" and the source ends after 0.42 s

### Requirement: Local audition
loadLocalFile(file) SHALL decode a user-chosen audio file, crossfade to it as a loop and return the label "<name> (local loop)".

#### Scenario: Pick a file
- **WHEN** the owner picks "theme.mp3" in the debug view
- **THEN** it loops and the track line shows "theme.mp3 (local loop)"

#### Scenario: Not audio
- **WHEN** the chosen file cannot be decoded
- **THEN** loadLocalFile rejects and the label stays unchanged

### Requirement: Reachable only from the debug view
The player SHALL be created only by the debug view (Tab), which offers a file input and a STOP LOOP button and shows the live track; the game SHALL NOT call playFor, so no scene or tileset music plays in normal play, and the player SHALL be disposed with the debug view.

#### Scenario: Normal play
- **WHEN** the player enters a zone with white_void.mp3 present
- **THEN** no music starts

#### Scenario: Debug view
- **WHEN** the debug view is opened and a file is picked
- **THEN** the loop plays and STOP LOOP ends it with a 0.35 s fade
