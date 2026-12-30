# hero-loadout Specification

## Purpose

How the gear that the hero wears shows on the hero's body.

## Requirements

### Requirement: Equipped gear appears on the hero
Both field and character views SHALL show the equipped weapon and armor independently of the active chassis, without changing simulation state.

#### Scenario: Change equipment
- **WHEN** a player equips or removes head, chest, glove or boot armor
- **THEN** the matching parts appear or disappear while other slots remain unchanged

#### Scenario: Empty hands and weapon swaps
- **WHEN** the player changes weapon class or clears the weapon slot
- **THEN** only the equipped weapon appears, with no prop in an empty hand

### Requirement: Class identity survives equipment changes
Both views SHALL show one distinct chassis silhouette while retaining K-04's common body.

#### Scenario: Respec with the same gear
- **WHEN** the same loadout moves between Vanguard Breacher, Arc Technician and Optic Marksman
- **THEN** shoulder guard, paired capacitors and rangefinder respectively distinguish the three profiles without replacing equipped gear
