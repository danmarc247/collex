# actor-mesh-quality Specification

## Purpose

What the model of every enemy, boss and operator must meet: skeleton, clips, budgets, foot sliding and sources.

## Requirements

### Requirement: Every figure moves on a skeleton
Every enemy, boss and outpost figure SHALL move through the bones of a skeleton of at least 15 joints. A model file SHALL either carry that skeleton itself, or be a kit of rigid parts that each name the bone of the shared skeleton they hang on. The registry of figures SHALL name every such file once, and no file in `public/assets/enemies/` or `public/assets/bosses/` SHALL be missing from it.

#### Scenario: Registry check
- **WHEN** the check runs over every file of the registry
- **THEN** each file passes its class, a file that fails is named together with the failed measurement, and every enemy, boss and operator file on disk is in the registry

#### Scenario: Missing skeleton
- **WHEN** a boss file has 0 joints
- **THEN** the check fails with "joints 0 < 15" and names the missing bones

### Requirement: Budgets by class
Each model SHALL stay within the limits of its class, which are at or under those of `GAME.md`. The limits SHALL be written in one place that the command, the tests and the debug view read.

#### Scenario: Over budget
- **WHEN** a grunt model has 6,400 triangles
- **THEN** the check fails with "tris 6400 > 6000"

#### Scenario: Class mapping
- **WHEN** the command is given `public/assets/characters/standin.glb` as a grunt
- **THEN** it passes

#### Scenario: Boss budget is one number
- **WHEN** the boss triangle limit changes in the table
- **THEN** command, tests and debug view use the new number without another edit

#### Reference: Budgets by class

| Class | Figures | Triangles | Materials | Texture | File | Joints |
|---|---|---|---|---|---|---|
| grunt | standin, runner, heretic | 6,000 | 2 | 1024 | 1.5 MB | 15 to 41 |
| heavy | enforcer | 8,000 | 2 | 1024 | 2.5 MB | 15 to 41 |
| boss | the six bosses | 8,000 | 2 | 1024 | 3 MB | 15 to 80 |
| npc | operators and outpost figures | 8,000 | 2 | 1024 | 3 MB | 15 to 41 |
| parts | the kits of named enemies made for the short skeleton | 2,000 | 1 | none | 0.15 MB | 0, hung on the shared skeleton |
| figure | the bodies of named enemies on the lean skeleton | 3,500 | 1 | none | 0.15 MB | 0, hung on the shared skeleton |

### Requirement: Required clips
Every enemy and boss SHALL find each clip it can play in the clip set of its skeleton.

#### Scenario: All clips are there
- **WHEN** the clip names of every registered figure are looked up
- **THEN** none is missing

#### Scenario: Missing clip
- **WHEN** a clip is taken out of the set
- **THEN** the check names the figure and the clip

### Requirement: Locomotion fit and foot sliding
An enemy SHALL choose its walk or run clip by its pace (speed x 1.7 / figure height) and play it at pace / measured ground speed of the clip. At the chase speed of the figure that playing speed SHALL lie between 0.6 and 1.5; for runners up to 2.0, for swarms of figures under 0.8 m up to 6. While a foot stands on the floor it SHALL move at most 5 cm over the floor on a figure of 1.7 m, and in proportion on a taller one.

#### Scenario: Pace of every figure
- **WHEN** the playing speed is computed for every figure that walks
- **THEN** it lies in its range, and the stand-in runs on `Running_A` at 0.9 to 1.1

#### Scenario: Measured sliding
- **WHEN** a figure is animated at its chase speed for 2 s as the game draws it
- **THEN** no planted foot moves further over the floor than the limit between touchdown and lift-off

### Requirement: Limbs of plain enemies bend
Enemies without a kit SHALL have thighs, shins, boots, upper arms and forearms as separate parts on their own bones, without gaps at neck, waist, knee, ankle and elbow, and the whole body SHALL still be one draw call.

#### Scenario: Closed joints
- **WHEN** a plain enemy stands in its rest pose
- **THEN** the boots stand on the floor within 3 cm, neighbouring parts of body and limbs overlap, and the forearms reach the hands

### Requirement: Review sheet
The debug view SHALL have a tab MODELS that lists every registered figure once with its class, triangles, joints, pace, foot slide and result, and shows the chosen figure at 8, 20 and 40 m with each of its clips in turn or one held. A figure that fails SHALL be marked by colour and by words. The tab SHALL free its renderer when it closes.

#### Scenario: Sheet lists all
- **WHEN** the tab opens
- **THEN** it has one row for each registered figure and ends with the number of checked and failed models

#### Scenario: Red row
- **WHEN** a figure fails a check
- **THEN** its row is marked, says FAIL and gives each reason, for example "joints 0 < 15"

### Requirement: Sources are recorded
Every model file SHALL have a line in `assets-src/SOURCES.md` with source and licence, and SHALL come from a source in `assets-sourcing` or be built in code.

#### Scenario: Missing line
- **WHEN** a model file has no line in `SOURCES.md`
- **THEN** the test fails with the file name
