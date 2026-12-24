# own-fonts Specification

## Purpose

The game loads its fonts from its own host and from nowhere else.

## Requirements

### Requirement: Fonts come with the game
The page and its styles SHALL request no font from another host. Bodoni Moda (400 to 600, italic 400), Inter (200, 300, 400, 500), IBM Plex Mono (300, 400, 500) and Noto Sans (400, 700) SHALL be served with the game under these names, and a subset SHALL load only when a text needs it.

#### Scenario: No foreign host
- **WHEN** the page, its styles and the loaded font files are inspected
- **THEN** none of them names or uses another host

#### Scenario: Every family loads
- **WHEN** a text in each family and weight is requested
- **THEN** exactly one face loads for it

#### Scenario: Optical size
- **WHEN** Bodoni Moda draws text at 64 px
- **THEN** it uses the cut for large text and not the enlarged small cut
