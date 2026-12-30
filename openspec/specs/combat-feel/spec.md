# combat-feel Specification

## Purpose

What makes a hit and a dodge readable: hit-stop, buffered input and attack marks.

## Requirements

### Requirement: Event hit-stop windows
The game loop SHALL use the shared feedback table and hold the real-time accumulator without changing simulation state. A critical or elite hit requests two 60 Hz steps. Ordinary hits request zero. The strongest request wins, up to four steps.

#### Scenario: Heavy weapon hit triggers deterministic hitstop freeze
- **GIVEN** normal play with motion enabled and no recent freeze
- **WHEN** a heavy weapon lands a critical strike on an enemy
- **THEN** two frames at 60 Hz render without simulation advancement
- **AND** the next frame resumes fixed steps without banking the pause

### Requirement: Input Buffering and Dodge Cancel Frames
The player action queue SHALL remember attack taps for 12 simulation steps as specified by `attack-intent`. An eligible dodge SHALL cancel wind-up immediately, wait until the first recovery step if pressed during the active phase, or cancel recovery immediately.

#### Scenario: Buffered input executes immediately upon recovery end
- **GIVEN** the player is in recovery frames from a halberd swing
- **WHEN** a follow-up attack is pressed 4 frames before recovery ends
- **THEN** the next attack begins instantly on the very next available simulation step

### Requirement: Attack marks stand still with reduced motion
With *Reduced motion* or *Reduce flashing* on, the floor marks of enemies and the warning lines of bosses SHALL keep their place, shape, colours and dark outline, and SHALL still fill up or grow until the strike. Their stripes and dashes SHALL NOT move, the lines SHALL NOT pulse or turn, and a floor mark SHALL NOT flash on the strike. A change of either setting SHALL apply on the next frame.

#### Scenario: Enemy mark with reduced motion
- **GIVEN** reduced motion is on
- **WHEN** an enemy winds up for 30 steps and strikes
- **THEN** the mark is filled to 20 % after 6 steps and to 80 % after 24 steps
- **AND** its stripes look the same at two different times, and it does not flash on the strike

#### Scenario: Boss lines with reduced motion or reduced flashing
- **WHEN** a boss warning grows from 20 % to 80 % with either setting on
- **THEN** dashes, brightness, angle and size of its lines are the same at both moments

#### Scenario: Attack marks move without the settings
- **WHEN** both settings are off
- **THEN** the stripes crawl, the lines of a boss move and an enemy mark flashes on the strike

### Requirement: Action Combat announcements
Collex SHALL show one dimensional count and title for a run of at least three kills, at least three broken props within a chain, or a lethal environmental hit. The remaining time SHALL follow simulation steps. These announcements SHALL confer no new rewards, bonuses or changes to combat.

#### Scenario: Growing streak
- **WHEN** a player reaches a kill milestone and keeps killing
- **THEN** the count grows and the meter follows the existing streak window

#### Scenario: Wreckage
- **WHEN** a player breaks three objects no more than two seconds apart
- **THEN** a wreckage count appears without a speed or resource bonus

#### Scenario: Backfire
- **WHEN** a barrel or a floor hazard deals a killing blow
- **THEN** the environmental kill takes priority without counting nonlethal hits

#### Scenario: Quiet and bounded
- **WHEN** motion or flashing is reduced
- **THEN** one static, noninteractive announcement shows and clears on expiry or travel

### Requirement: Preserve brief attack inputs
A quick attack SHALL survive render-only frames and a cancelled backswing's remaining cooldown within the existing twelve-step tap window. It SHALL retain the press aim without increasing attack rate.

#### Scenario: Released between simulation steps
- **WHEN** a player taps attack and releases before a fixed step
- **THEN** the next step sees one attack at the pressed location

#### Scenario: Reattack while walking
- **WHEN** a player moves out of recovery and taps attack shortly before the next swing is legal
- **THEN** the swing starts at the legal step, once

### Requirement: One aimed skill follow-up
A skill pressed up to eight steps before recovery or recharge completes SHALL be remembered once. A newer press replaces it. Starting a weapon swing, losing the binding, dodging, dying or changing place SHALL discard it. Charge and energy SHALL be checked again when it fires.

#### Scenario: Deliberate skill chain
- **WHEN** a second usable skill is tapped in the last eight steps of recovery
- **THEN** it starts on the first legal step aimed at the requested point

#### Scenario: Early recharge press
- **WHEN** a tap is more than eight steps early
- **THEN** it expires without spending energy or charges

#### Scenario: Interrupted intent
- **WHEN** a dodge interrupts a pending follow-up
- **THEN** the pending skill does not fire afterwards

#### Scenario: Weapon priority
- **WHEN** a weapon swing starts while a skill is pending
- **THEN** the buffered skill is discarded without interrupting the swing

### Requirement: Directional contact
Surviving enemies SHALL recoil along the impact in local pose space without changing navigation or damage. Reduced motion SHALL suppress that recoil.

#### Scenario: Side strike
- **WHEN** a hit crosses an enemy from its left
- **THEN** it leans to its right and settles
