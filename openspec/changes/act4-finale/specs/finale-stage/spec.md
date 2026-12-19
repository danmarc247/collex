## ADDED Requirements

### Requirement: Entering the Condenser Plenum
The exit of a stacks floor SHALL lead to the scene `plenum` instead of the next floor when chapter 16 is due: scene stacks, best depth 10 or more, chapter 15 told, knowledge 90 or more, and chapter 16 not told. Otherwise the exit SHALL work as before. The scene SHALL use the tileset `wet_room_finale`, a hand-built level of 48 by 48 cells, with the chair at the centre cell and the player's start 16 m south of it.

#### Scenario: Due
- **WHEN** the player takes the exit of a stacks floor at depth 10 with chapter 15 told, knowledge 90 and chapter 16 not told
- **THEN** the next scene is `plenum` and the level hash equals the golden hash for seed 7

#### Scenario: Not due
- **WHEN** the same exit is taken with knowledge 89
- **THEN** the next scene is the stacks floor at depth 11

#### Scenario: Only once
- **WHEN** chapter 16 has been told and the exit is taken at depth 10
- **THEN** the next scene is a stacks floor, not `plenum`

### Requirement: Stage layout
The plenum SHALL hold: the command chair with Anselm Tern at cell centre (0 m, 0 m), 12 operative stations on a ring of 9 m radius at every 30 degrees starting at 0 degrees, a flooded floor, and no exit until the ending. The minimap SHALL be hidden, the health bar SHALL read RETENTION INDEX and the stamina bar STIM / ADRENALINE BUFFER.

#### Scenario: Ring positions
- **WHEN** the level is built
- **THEN** operative station k (0 to 11) stands at 9 m x (sin 30k degrees, cos 30k degrees) from the chair, within 0.6 m (the hex cell)

#### Scenario: HUD relabel
- **WHEN** the scene is entered
- **THEN** the minimap is hidden and the two bars carry their new labels

#### Scenario: No exit
- **WHEN** the player stands on the exit cell before the ending
- **THEN** no travel starts (the level has no exit station)

### Requirement: Phase machine
The finale SHALL run the phases Address, Pivot, Ensemble, Silence and Ending in the order given by the table of `design.md`. Address SHALL start when the player is within 10 m of the chair or at step 300, whichever is first; attack actions SHALL be ignored during Address and Pivot. Phase changes SHALL depend only on the tick, the player's actions and story flags passed in as values, so that a run is deterministic per seed and input list.

#### Scenario: Address by distance
- **WHEN** the player walks north at 6 m/s from 16 m south of the chair
- **THEN** Address starts at the step where the distance first falls to 10 m or less (about step 60), not at step 300

#### Scenario: Address by time
- **WHEN** the player stands still
- **THEN** Address starts at step 300

#### Scenario: No attack in Address
- **WHEN** the player presses attack during Address
- **THEN** no swing starts and no operative is awake

#### Scenario: Same hash twice
- **WHEN** the same seed and input list run twice for 3600 steps
- **THEN** the two snapshots are equal

### Requirement: Ensemble
When the player raises the halberd at the pivot, the 12 operatives SHALL wake at once: 3 stand-ins, 3 heretics and 6 enforcers (none elite), each with the weapon prop of its kind. During the Ensemble every operative's recover time SHALL be 50 percent of its normal value and paint splats SHALL have 1.5 times their radius. A slain operative SHALL lie flat in a state `down`, and when all 12 are down the Ensemble SHALL end.

#### Scenario: All wake
- **WHEN** the player chooses to raise the halberd at tick T
- **THEN** at tick T + 1 twelve enemies are awake and none is elite

#### Scenario: Faster recovery
- **WHEN** a stand-in's recover phase would last 24 steps
- **THEN** during the Ensemble it lasts 12 steps

#### Scenario: Lie flat
- **WHEN** an operative's health reaches 0
- **THEN** it enters `down`, stays at its position and no longer attacks, and 11 operatives remain

#### Scenario: Ensemble ends
- **WHEN** the 12th operative is down
- **THEN** the phase is Ending with ending `renewal`, and the epilogue chapter 17 starts

### Requirement: The silence trigger
When the story allows refusal (friction 15 or more), the Silence phase SHALL start when the player has made no attack action for 480 consecutive steps (8 s) during the Ensemble with energy full, or when the player chooses "Do not swing" at the pivot. The counter SHALL reset on any attack action and SHALL NOT count steps spent in Address or Pivot. With friction below 15 the counter SHALL NOT run and the pivot SHALL offer only "Raise the halberd".

#### Scenario: Eight seconds
- **WHEN** friction is 15, the Ensemble is running, energy is full and no attack is made for 480 steps
- **THEN** Silence starts on step 480 of that stretch, not on step 479

#### Scenario: Attack resets
- **WHEN** the player attacks at step 300 of a stretch
- **THEN** the counter is 0 at step 301 and Silence can start 480 steps later at the earliest

#### Scenario: Not allowed
- **WHEN** friction is 14 and the player stands still for 2000 steps during the Ensemble
- **THEN** Silence never starts

#### Scenario: Energy not full
- **WHEN** energy is 90 percent and no attack is made for 600 steps
- **THEN** Silence has not started; it starts when energy reaches full if the counter is already past 480

### Requirement: Silence beats and last words
During Silence, enemy attacks SHALL stop and operatives SHALL hold, and the beats SHALL run at these steps from the start of Silence: 0 warning chimes stutter, 240 a thin radio ping, 360 the last emitter whine ends, 480 the water is still and the paint decals hover. At step 480 the last-words choice SHALL appear with the gates of the story spec. An attack action before step 480 SHALL end Silence and return to the Ensemble.

#### Scenario: Choice appears at 480
- **WHEN** Silence has run 479 steps
- **THEN** no choice is shown; at 480 the choice is shown

#### Scenario: Attack breaks it
- **WHEN** the player attacks at step 200 of Silence
- **THEN** the phase is Ensemble, the enemies act again and the silence counter restarts at 0

#### Scenario: Gates
- **WHEN** the choice appears with total trust 14 and the pen from chapter 14
- **THEN** all three of quiet, courtesy and audit are offered

### Requirement: Ending sequence
After a refusal ending is chosen in `plenum` the HUD text SHALL melt to hexadecimal strings for 120 steps, then show the single cursor `>` for 60 steps, and then the Collapse SHALL start (180 steps after the choice). The ending `renewal` SHALL start no Collapse and SHALL play chapter 17. Outside `plenum` (debug view, `?collapse=1`) the Collapse SHALL start at once as before.

#### Scenario: Timeline of a refusal
- **WHEN** ending `quiet` is chosen at tick T
- **THEN** the melt runs from T to T + 120, the cursor shows from T + 120 to T + 180, and the Collapse phase is `running` at T + 180

#### Scenario: Renewal
- **WHEN** the ending is `renewal`
- **THEN** the Collapse phase stays `idle` and chapter 17 is told

#### Scenario: Debug start
- **WHEN** the page loads with `?collapse=1`
- **THEN** the Collapse phase is `running` on the first frame

### Requirement: Save state after the ending
When the Collapse starts, the game SHALL delete the run save and the story state and SHALL add the ending to the stored list `endings` (unique values of quiet, courtesy, audit). The title screen SHALL offer only START NEW TAKE while the Collapse has run and no new run has started. Reloading during the Collapse SHALL NOT resume the plenum. A `renewal` ending SHALL keep the run save.

#### Scenario: Reload mid-collapse
- **WHEN** the page is reloaded 30 s into the Collapse
- **THEN** no run save is found, the title shows no CONTINUE, and `endings` lists the ending

#### Scenario: Second ending
- **WHEN** a later run ends with `audit` after an earlier `quiet`
- **THEN** `endings` holds both, in order of first reach, without duplicates

#### Scenario: Renewal keeps the save
- **WHEN** the ending is `renewal` and the player reloads after chapter 17
- **THEN** the run save loads

#### Scenario: Test mode
- **WHEN** the page runs with `?test=1`
- **THEN** no save or `endings` entry is written
