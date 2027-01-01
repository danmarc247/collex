# surface-wear Specification

## Purpose

Show wear and combat traces on sharp floor surfaces without obscuring navigation.

## Requirements

### Requirement: Floors stay sharp near the camera
A floor SHALL show grain at the nearest camera distance of the game, without a visible repeat across one room.

#### Scenario: Nearest camera
- **WHEN** the floor of each dark Zone is drawn at the nearest camera distance
- **THEN** its fine contrast is at least that of the scan at its natural size, and Corroded Noir and Tenement Row reach at least one and a half times their value of build 131

### Requirement: Places show use
Floors and walls SHALL carry wear that fits their Zone: chipped joints, stains, run marks or worn paths. A Zone SHALL keep its own colour and material.

#### Scenario: Wear per Zone
- **WHEN** the wear table is read
- **THEN** each Zone has a row of its own, and white Zones have no rust

#### Scenario: Zones stay distinct
- **WHEN** the mean colours of all Zone floors and walls are compared in pairs with those of build 131
- **THEN** no distance has shrunk by more than a tenth

### Requirement: Fights leave traces
Shots, blows and explosions SHALL leave casings, chips or burns within the decal limit that exists.

#### Scenario: After a fight
- **WHEN** thirty enemies have been killed with each weapon class
- **THEN** the floor shows traces that belong to that weapon, and the number of decals stays within its limit
