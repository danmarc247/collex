# proving-bay-trials Specification

## Purpose

Give each chassis an optional trial in the Proving Bay that teaches its way of playing with borrowed health and energy, at no risk to gear, currency or progress.

## Requirements

### Requirement: Checkpointed chassis trials
Collex SHALL retry that room without losing gear, currency or earlier checkpoints.

#### Scenario: Failing the final obstacle
- **WHEN** failing the final obstacle
- **THEN** the game shall retry that room without losing gear, currency or earlier checkpoints

### Requirement: One trial per chassis
Outpost-04 SHALL offer the active chassis one optional trial of three rooms on the present floor of the Proving Bay. The Vanguard Breacher SHALL dodge through strikes, the Arc Technician SHALL follow an order of skill and weapon, and the Optic Marksman SHALL hold positions. Every weapon class SHALL be able to finish every trial. Each strike SHALL be marked at least 54 steps before it lands, and the first cycle of a room SHALL be shown without harm.

#### Scenario: Finishing a trial
- **WHEN** a chassis finishes its third room with any weapon class
- **THEN** the console marks the trial as passed, and XP, loot, currencies, bag, stims and campaign progress are the same as before the trial

#### Scenario: Playing with keys or a gamepad
- **WHEN** a player uses only keyboard and mouse, or only a gamepad
- **THEN** each trial can be started, finished and left

### Requirement: Borrowed health, energy and stims
A trial SHALL lend full health and energy and free injections, and SHALL return health, energy and a running stim as they were when it ends for any reason. Nothing in the bay SHALL break or pay during a trial.

#### Scenario: Leaving in any way
- **WHEN** a trial ends by success, leaving, walking away, travelling, a death with another cause, or a change of chassis or target setup
- **THEN** health, energy and stims are those from before the trial

#### Scenario: Saving during a trial
- **WHEN** the game saves while a trial runs
- **THEN** the save equals one made before the trial, and loading it starts no trial

#### Scenario: Damaged trial record
- **WHEN** a save holds unknown or damaged trial results
- **THEN** the character loads, and only known results are kept

### Requirement: Trial cues without sound, motion or colour
Each trial cue SHALL have a shape on the floor and words on the HUD as well as a sound. With Reduced motion or Reduce flashing, marks SHALL fill in three steps, stripes SHALL stand still and nothing SHALL flash.

#### Scenario: Sound off
- **WHEN** a mark fills with the sound off
- **THEN** the trial card counts 3, 2, 1 and names the current task

#### Scenario: Calm marks
- **WHEN** Reduced motion or Reduce flashing is on
- **THEN** marks fill in thirds, their stripes stand still and the strike does not flash
