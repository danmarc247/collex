# dynamic-sound-effects Specification

## Purpose

Reverb, delay, phaser and filter follow the game, so that the sound tells where the player is and how things stand.

## ADDED Requirements

### Requirement: Reverb follows the place
Reverb SHALL be shorter and closer in a passage than in a hall, almost dry in white Zones and widest in the finale. It SHALL blend while the player walks. Distant sounds SHALL be wetter than near ones.

#### Scenario: Passage and hall
- **WHEN** the player walks from a passage into a large hall
- **THEN** the reverb becomes longer and later without a step

#### Scenario: White Zone and finale
- **WHEN** the reverb of a white Zone, a dark Zone and the finale is compared
- **THEN** the white Zone is the driest and the finale the widest

#### Scenario: Near and far
- **WHEN** the same sound plays next to the player and far away
- **THEN** the distant one has the larger share of reverb

### Requirement: The filter tells health and halts
Below 35 % health the sound of the world SHALL become darker, down to 1.9 kHz, and open again with healing. A menu or a halt SHALL muffle it. The last blow on a boss SHALL open it for about two seconds. A wall between the player and a sound SHALL darken that sound.

#### Scenario: Low health
- **WHEN** health falls from full to nothing and is healed again
- **THEN** the filter closes only below 35 %, never under 1.9 kHz, and opens again

#### Scenario: Menu and halt
- **WHEN** a menu opens or the game halts
- **THEN** the world is muffled, and clear again afterwards

#### Scenario: Last blow
- **WHEN** a boss falls while the player has little health
- **THEN** the filter opens at once and closes again within about two seconds

#### Scenario: Behind a wall
- **WHEN** a wall stands between the player and an explosion
- **THEN** the explosion is darker than the same one in the open

### Requirement: Something is wrong with the signal
A slow phaser on the world SHALL grow with Friction. A quick sweep SHALL mark a broken picture and the arrival and fall of a boss. Zones with a failing signal, discharges and critical hits SHALL have a short broken echo.

#### Scenario: Friction
- **WHEN** Friction rises from nothing to full
- **THEN** the phaser starts at a quarter and grows up to its limit

#### Scenario: Sweep
- **WHEN** a sweep runs
- **THEN** it rises and falls without a step and leaves nothing behind

#### Scenario: Failing signal
- **WHEN** the same sound plays in a Zone with a failing signal and in another
- **THEN** only the first one is repeated by the broken echo

### Requirement: Warnings and voices stay clean
Warnings, voices, the interface and boss entrances SHALL NOT pass any of these effects and SHALL NOT be delayed. In a full fight a warning SHALL stay at least 3 dB above everything else in its band.

#### Scenario: Warnings and voices
- **WHEN** a warning plays with low health, full Friction and an open menu
- **THEN** it sounds the same as without effects

#### Scenario: Warning in a fight
- **WHEN** a warning plays in a crowded fight with all effects running
- **THEN** it is at least 3 dB above the rest in its band

### Requirement: Smooth, small and optional
Values SHALL move without clicks. The number of shared nodes SHALL be fixed, and no sound SHALL add one. The effects SHALL be off on the `minimal` tier and SHALL take at most 2 % of one processor core on `low` and 4 % on `mid`. With Reduce flashing or Reduced motion nothing SHALL sweep. Their strength SHALL follow the volume settings.

#### Scenario: No click
- **WHEN** menu, health and sweeps change while a steady tone plays
- **THEN** no step between two samples is larger than the tone itself makes

#### Scenario: Fixed number of nodes
- **WHEN** a thousand sounds have played
- **THEN** the graph has as many nodes as before

#### Scenario: Lowest tier
- **WHEN** the tier is `minimal`
- **THEN** the effects are disconnected and the plain room stays

#### Scenario: Cost
- **WHEN** the processor time of the sound is measured with and without effects on `low` and `mid`
- **THEN** the difference is at most 2 % and 4 % of one core

#### Scenario: Calm settings
- **WHEN** Reduce flashing or Reduced motion is on
- **THEN** nothing sweeps and the broken echo is half as loud

### Requirement: Faults are heard where they are seen
A short circuit, a shower of sparks and a breath of steam near the player SHALL be heard at its place as it starts. The sounds SHALL be quiet, SHALL have at least six versions, and at most one SHALL start every half second.

#### Scenario: Seen and heard together
- **WHEN** a discharge, a shower or a breath of steam starts within 13 m of the player
- **THEN** its sound starts in the same picture and from the same place

#### Scenario: Never a crowd
- **WHEN** many broken places are near the player
- **THEN** two of these sounds start at least half a second apart, and distant places are silent

#### Scenario: Nothing to see, nothing to hear
- **WHEN** calm settings hide discharges and sparks
- **THEN** they are not heard either
