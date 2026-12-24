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
