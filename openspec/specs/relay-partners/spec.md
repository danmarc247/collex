# relay-partners Specification

## Purpose

Let outpost operators join a replay over the radio. A partner gives information only, so playing alone stays equal in difficulty and pay.

## Requirements

### Requirement: Off-shift partner contracts
Collex SHALL keep both runs completable at the same enemy health and payout.

#### Scenario: Recruiting an operator and then playing solo
- **WHEN** recruiting an operator and then playing solo
- **THEN** the game shall keep both runs completable at the same enemy health and payout

#### Scenario: Choosing an operator at the gate
- **WHEN** all 15 Zones are cleared and the player asks an operator at a gate
- **THEN** that operator stays on the line for one scaled replay, and the player can replace them or send them home

#### Scenario: No partner outside scaled replays
- **WHEN** the player is in a first clear, in an outpost, or in the replay of another Zone
- **THEN** the operator makes no call

#### Scenario: Closing the game during a run with a partner
- **WHEN** the game is closed during a run with a partner and resumed
- **THEN** the same operator is on the line and the training of all three is kept

### Requirement: Partner calls are information only
Each of the three operators SHALL have one kind of call. A call SHALL NOT change enemies, paths, health, damage, XP or items, and SHALL end when its reason ends.

#### Scenario: A group comes from behind
- **WHEN** Vesper Kroll is on the line and a group of at least two hunts the hero from outside the direction the hero faces
- **THEN** the call gives its number and side once, and the floor marks the way and the group

#### Scenario: A dangerous attack winds up
- **WHEN** Dr. Maren Solis is on the line and a boss or elite announces an attack of at least 39 steps, or any boss attack pattern
- **THEN** the call names the kind of attack until it lands or is stopped

#### Scenario: The last enemies are out of sight
- **WHEN** Pell Hargreave is on the line, six to eight enemies are left, no boss is up and nobody is within 16 m
- **THEN** the call shows the walkable way to the nearest, and ends when the radar takes over at five

#### Scenario: The reason for a call ends
- **WHEN** the called enemies die or give up, the hero falls, or the player leaves the level
- **THEN** the call and its marks are gone in the same step

### Requirement: Partner training
A finished replay with an operator SHALL raise that operator by one rank, up to four. A rank SHALL only make the call come earlier.

#### Scenario: Training an operator
- **WHEN** the boss of the partner's Zone dies
- **THEN** that operator gains one finished replay and leaves the line

### Requirement: Partner presentation
A call SHALL be readable in words and shapes without sound, colour, subtitles or motion. The spoken line and its sound SHALL give way to story lines and keep at least 8 seconds apart.

#### Scenario: Reading a call without sound
- **WHEN** sound and subtitles are off, or reduced motion is on
- **THEN** the chip still says what is called, and the floor marks stand still

#### Scenario: A story line is on the screen
- **WHEN** a story line shows or a talk is open
- **THEN** the operator neither speaks nor sounds, and the chip and the marks stay
