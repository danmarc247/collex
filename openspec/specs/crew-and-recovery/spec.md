# crew-and-recovery Specification

## Purpose

Add noncombatant crew to the world and give equipment a role in improving stim recovery.

## Requirements

### Requirement: Civilian crew
Hubs SHALL stage local background crew. Rare zone visitors SHALL remain scenery outside boss encounters.

#### Scenario: Sector workers
- **WHEN** entering a hub or exploring a zone
- **THEN** each hub has its own crew and occasional zone workers have no health, collision or interaction

### Requirement: Stim gear
Chest armour MAY roll extra stim healing within its normal affix budget. The bonus SHALL apply equally to manual and automatic doses.

#### Scenario: Stronger dose
- **WHEN** wearing a twenty percent healing bonus
- **THEN** a dose heals 54 percent of maximum health with the usual cooldown
