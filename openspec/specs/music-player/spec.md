# music-player Specification

## Purpose

Play the owner's music loops under player control.

## Requirements

### Requirement: Owner loops only
The music player SHALL play only MP3 files that the owner supplies in `public/music/`: no music SHALL be generated, synthesised, bundled or sourced by agents, and with no file present it SHALL stay silent and make no music request. `CUSTOM_MUSIC.md` in the repository root SHALL list every file name.

#### Scenario: Empty folder
- **WHEN** `public/music/` is empty and the player enters a zone
- **THEN** no music request is made and no sound starts

#### Scenario: Label
- **WHEN** nothing has been auditioned in the debug view
- **THEN** its track label reads "none (drop .mp3 into public/music/)"

#### Scenario: File list
- **WHEN** `CUSTOM_MUSIC.md` is compared with the slot list
- **THEN** both name the same files

### Requirement: Loop and crossfade
A loop SHALL repeat seamlessly as an AudioBufferSourceNode and SHALL fade in over 1.1 s while a previous loop fades out over the same time from the level it has reached, and is then stopped and disconnected; asking for the slot that already plays SHALL change nothing.

#### Scenario: Switching
- **WHEN** a second slot starts while one plays
- **THEN** the first fades to silence in 1.1 s, then stops

#### Scenario: Same track
- **WHEN** the slot stays the same
- **THEN** no new source is created and no file is requested

#### Scenario: Interrupted fade
- **WHEN** the slot changes 0.5 s into a fade-in
- **THEN** the loop falls from the level it had, without a jump

### Requirement: Volume and stop
In the debug audition, setVolume SHALL clamp to 0..1 (initial 0.7) and move the gain with a time constant of 0.08 s; stop SHALL fade the current track to silence in 0.35 s, stop it after 0.42 s and set the label to "stopped".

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

### Requirement: Fixed slot list
The game SHALL know exactly 42 music slots, each one file: `menu.mp3`; `hub_1.mp3` to `hub_5.mp3` for Outpost I to V; `zone_<tilesetId>.mp3` for each of the 16 combat zones (15 campaign zones and `wet_room_finale`); `boss_<tilesetId>.mp3` for the boss encounter of each of those 16 zones; `boss_cobalt_leviathan.mp3` for the Sector II capstone; `won.mp3`; `refused.mp3`; `credits.mp3`.

#### Scenario: Slot count
- **WHEN** the slot list is read
- **THEN** it holds 42 distinct file names: 1 menu, 5 hub, 16 zone, 17 boss, 1 won, 1 refused, 1 credits

#### Scenario: Every zone has a zone and a boss slot
- **WHEN** the slot list is compared with the campaign zone tilesets
- **THEN** each of the 16 zone tilesets has one `zone_` and one `boss_` file and each of the 5 hub tilesets maps to one `hub_` file

### Requirement: One loop per slot
Each slot SHALL play one seamless loop with no stems, layers, intensity variants or fallback files; a slot whose file is absent SHALL be silent while the game is in it.

#### Scenario: Missing slot
- **WHEN** only `zone_corroded_noir.mp3` exists and the player meets the Corroded Noir boss
- **THEN** the zone loop fades out and nothing plays during the boss encounter

#### Scenario: Old names ignored
- **WHEN** `public/music/` holds `default.mp3` and `corroded_noir.calm.mp3` but no slot file
- **THEN** no music plays in Corroded Noir

### Requirement: Slot follows the game
Each frame the game SHALL select `menu` for the title or roster, `credits` for open credits, or the current hub or zone slot. An awake zone boss within 30 m SHALL take over until death or a distance above 45 m. The finale boss slot SHALL cover the whole fight. Defeat of the Pale Sovereign SHALL select `won` until the next level loads. Refusal SHALL select `refused` during the last words and again at the post-Collapse prompt.

#### Scenario: Title and credits
- **WHEN** the title screen shows and the CREDITS panel is opened, then closed
- **THEN** `menu.mp3` plays, crossfades to `credits.mp3`, then back to `menu.mp3`

#### Scenario: Hub
- **WHEN** the hero arrives at Outpost III
- **THEN** `hub_3.mp3` plays

#### Scenario: Zone and boss
- **WHEN** the hero enters Bloom Gallery and its boss wakes 20 m away, and later dies
- **THEN** `zone_bloom_gallery.mp3` plays, crossfades to `boss_bloom_gallery.mp3`, then back to the zone loop

#### Scenario: Capstone
- **WHEN** the Cobalt Leviathan wakes within 30 m in Amber Dew
- **THEN** `boss_cobalt_leviathan.mp3` plays, not `boss_amber_dew.mp3`

#### Scenario: Finale
- **WHEN** the finale enters its ensemble or sovereign phase, and the Pale Sovereign is later defeated
- **THEN** `boss_wet_room_finale.mp3` plays during the fight and `won.mp3` plays from the defeat until the next level loads

#### Scenario: Refused finale
- **WHEN** the finale ends with a refusal
- **THEN** `refused.mp3` plays while the last words show, stops when the transition to the Collapse starts, and plays again at the `[START NEW TAKE]` prompt; `won.mp3` does not play

#### Scenario: White Void
- **WHEN** the current zone uses the `white_void` tileset without an active boss
- **THEN** `zone_white_void.mp3` plays there

### Requirement: Mix and silence rules
Music SHALL follow Master × Music volume (muted or zero means silent and no new load), SHALL duck by 6 dB while a conversation is open, and SHALL be silent from the refusal transition to the end of the Collapse's black hold and while the page is hidden.

#### Scenario: Slider at zero
- **WHEN** the Music slider is 0 and the hero enters a zone with its file present
- **THEN** no music file is requested

#### Scenario: Collapse
- **WHEN** the refusal transition runs
- **THEN** no music plays until the `[START NEW TAKE]` prompt appears

### Requirement: Load only what plays
The build SHALL list the MP3 files present in `public/music/` so absent slots cause no request; at most two decoded loops SHALL be held at once (the current one and the one fading out), a file over 12 MB SHALL be skipped with one console warning, and a file that failed SHALL not be requested again. The debug view SHALL show the current slot and whether its file is present.

#### Scenario: Decoded cap
- **WHEN** the hero passes through three slots in a row
- **THEN** the first loop is dropped before the third is loaded

#### Scenario: Oversized file
- **WHEN** `zone_white_void.mp3` is 13 MB
- **THEN** it is not played, one warning names it, and the slot stays silent

#### Scenario: Debug line
- **WHEN** the LIVE STATE tab is open in Amber Dew and `zone_amber_dew.mp3` is absent
- **THEN** its music slot line reads "zone_amber_dew.mp3 · missing"

### Requirement: Mute keeps the place
Muting or a Music slider at 0 SHALL let the loop that plays run on unheard, so that unmuting continues it; a disposed player SHALL start nothing.

#### Scenario: Mute and unmute
- **WHEN** the player mutes and unmutes in the same slot
- **THEN** the loop goes on without a new request

#### Scenario: After dispose
- **WHEN** a slot is selected on a disposed player
- **THEN** no file is requested
