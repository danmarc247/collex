# zone-rhythm Specification

## Purpose

Keep corridor exploration varied, highlight drops and preserve responsive movement in crowded fights.

## Requirements

### Requirement: Regional details
Each campaign zone SHALL have its own salvaged machine part. Small service bots SHALL be scenery only and keep clear of bosses.

#### Scenario: Salvage catalogue
- **WHEN** the campaign loads regional salvage
- **THEN** all fifteen designs are distinct

### Requirement: Corridor branches
Variable zones SHALL retain the long corridor, with short dead ends and occasional short connections where plots allow them. Zone 1 SHALL keep its fixed route.

#### Scenario: Branches and loops
- **WHEN** generating a range of variable floors
- **THEN** every room is reachable and the set includes both side rooms and local loops

### Requirement: Drop feedback
The game SHALL distinguish weapon and armour impacts at tiers one through five, with one shared artifact impact. Durations SHALL rise through 180, 285, 430, 635, 950 and 1580 ms. The roar starts at Rare, the sweep at Epic and the bell at Legendary. The drop review room SHALL create each combination. The radar SHALL show drops starting at Epic and the tactical map starting at Legendary on discovered ground only.

#### Scenario: Drop cues
- **WHEN** the player tests both categories at every tier
- **THEN** twelve actual drops route to eleven recordings and their map markers respect both thresholds

### Requirement: Animation under load
Distant locomotion MAY update less often in dense crowds while movement and combat timing remain continuous.

#### Scenario: Crowd animation budget
- **WHEN** at least eighteen enemies are visible
- **THEN** the view reduces distant locomotion work before missed frames and waits for sustained relief to restore it
