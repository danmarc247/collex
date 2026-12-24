# death-recap Specification

## Purpose

Show players what killed them and which recent hits contributed to their death.

## Requirements

### Requirement: Damage history
The simulation SHALL record every loss of player health of the last 600 steps with its step, amount after mitigation, source name and kind (melee, projectile, explosion, hazard, ailment, shockwave, laser). Losses from the same source and kind within 30 steps SHALL be merged into one entry. At most 32 entries SHALL be kept. The record SHALL not change the outcome of the simulation.

#### Scenario: Mixed damage
- **WHEN** the player takes a melee hit, steps in a hazard and burns within 600 steps
- **THEN** the history holds one entry of each kind with the summed amounts

#### Scenario: Old damage drops out
- **WHEN** 601 steps pass after a hit without further damage
- **THEN** the history is empty

#### Scenario: Same result
- **WHEN** the same seed and inputs run with the history read every step and never read
- **THEN** both snapshots are equal

### Requirement: Killing blow
On death the simulation SHALL store the source name, kind, amount, enemy rank and affixes of the damage that took health to 0, and SHALL keep it until the player respawns.

#### Scenario: Killed by an elite
- **WHEN** a volatile elite brute explodes and the player dies
- **THEN** the killing blow names the brute, the kind explosion, its amount and the affix volatile

#### Scenario: Killed by an ailment
- **WHEN** burn damage takes health to 0
- **THEN** the killing blow names burn and the enemy or hazard that applied it

#### Scenario: Cleared on respawn
- **WHEN** the player respawns
- **THEN** no killing blow is stored

### Requirement: Death screen content
The death screen SHALL show, above the run counters, the killing blow as one sentence, the three largest sources of the history with amount and share of maximum health, and one hint chosen by kind, or by source where the rule for the kind does not help. Every hint SHALL be true for the damage it is shown for. All of it SHALL be readable text that a screen reader announces when the dialog opens.

#### Scenario: Recap visible
- **WHEN** the player dies to a slam of 84 at 210 maximum health
- **THEN** the screen names the enemy, shows 84 and 40 %, and hints that a dodge avoids it

#### Scenario: Single source
- **WHEN** only one source did damage
- **THEN** one row is shown and no empty rows

#### Scenario: Hints are true
- **WHEN** a hint is shown for a kind or a source of damage
- **THEN** following it in the simulation avoids or ends that damage as the hint says

#### Scenario: Way on in a small window
- **WHEN** the death screen opens in a window of 640 by 360
- **THEN** the redeploy button is fully visible without scrolling and only the text above it scrolls

#### Scenario: Best depth
- **WHEN** the player dies outside the endless Stacks
- **THEN** no best depth is shown, because only the Stacks count it

#### Scenario: Die and redeploy
- **WHEN** the player dies in the game and presses the redeploy button
- **THEN** the screen has named the cause and the game goes on alive

### Requirement: Show the booked Scrip loss
The death screen SHALL show the exact positive Scrip loss booked for this death and omit the line for zero loss.

#### Scenario: Paid death
- **WHEN** death deducts 120 Scrip
- **THEN** the screen shows “Lost: 120 Scrip” once and Redeploy remains reachable at 640 × 360

#### Scenario: Free death after a paid death
- **WHEN** the next death costs zero Scrip
- **THEN** the screen contains no loss line
