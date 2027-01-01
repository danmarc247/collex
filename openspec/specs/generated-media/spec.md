# generated-media Specification

## Purpose

Pictures, films and patterns that local generative tools make for the game: where they come from, how they fit the Zones and how large they may be.

## Requirements

### Requirement: Known origin
Every shipped picture, film and pattern from a generative tool SHALL have an entry in `assets-src/SOURCES.md` with tool, model, licence and the file it can be made from again. Films from an image model SHALL be marked as such in that entry and in the credits.

#### Scenario: Origin of every file
- **WHEN** the shipped media files are compared with the list of sources
- **THEN** each has an entry with tool and licence, and no entry names a model whose licence limits the use of its output

### Requirement: Media wear the colours of their Zone
A generated picture or film SHALL use only the hues of the palette of its Zone and SHALL be less saturated than attack warnings and loot. It SHALL show no readable text, logo or face.

#### Scenario: Hues of a picture
- **WHEN** the colours of every generated picture and of sample frames of every film are compared with the palette of its Zone
- **THEN** at least 97 % of the coloured pixels lie near one of its hues

### Requirement: Films loop and stay small
A film SHALL loop without a visible jump, SHALL carry no sound track and SHALL keep each Zone within its download budget. With reduced flashing or reduced motion the place SHALL show a still frame.

#### Scenario: Seam of a loop
- **WHEN** the last and the first frame of a film are compared
- **THEN** they differ no more than two neighbouring frames in the middle do

#### Scenario: Reduced motion
- **WHEN** reduced motion is on
- **THEN** every film shows one still frame
