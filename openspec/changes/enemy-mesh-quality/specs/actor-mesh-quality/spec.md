## ADDED Requirements

### Requirement: Only skinned and animated models
Every enemy, boss, NPC and drone model in the game SHALL be skinned to a skeleton and SHALL play clips; a model file with 0 joints SHALL NOT be registered as an enemy, boss or NPC body. A static mesh MAY be used only as a part bound to one joint of a skinned model at export time.

#### Scenario: Registry check
- **WHEN** `scripts/asset-lint.mjs` is run on every file the actor registries name
- **THEN** each file reports at least the minimum joints of its class (41 for grunt, heavy, boss and npc; 3 for drone; 2 for swarm) and the check fails with the file name for any that reports 0

#### Scenario: Today's static files
- **WHEN** the lint runs on `public/assets/enemies/cortex_walker.glb` (0 joints, 3,220 triangles)
- **THEN** it fails with "joints 0 < 41", and the file is on the list of models to replace

### Requirement: Budgets by class
Each model SHALL pass the budget of its class. Triangles, materials, largest texture, file size and joint count SHALL NOT exceed the values below, which are at or under the `GAME.md` limit of its content class.

#### Scenario: Over budget
- **WHEN** a grunt model has 6,400 triangles
- **THEN** the lint fails with "tris 6400 > 6000"

#### Scenario: Class mapping
- **WHEN** the lint is given `public/assets/characters/standin.glb` (5,288 triangles, 2 materials, 41 joints, 1024) as class grunt
- **THEN** it passes

#### Scenario: Boss budget is one number
- **WHEN** the owner changes the boss triangle limit
- **THEN** it is changed in `scripts/asset-lint.mjs` only, and the tests read it from there

#### Reference: Budgets by class

| Class | Triangles | Materials | Texture | File | Joints |
|---|---|---|---|---|---|
| grunt (standin, runner, heretic) | 6,000 | 2 | 1024 | 1.5 MB | 41 |
| heavy (enforcer, elites) | 8,000 | 2 | 1024 | 2.5 MB | 41 |
| drone | 3,000 | 1 | 512 | 1 MB | 12 |
| swarm | 800 | 1 | 256 | 0.4 MB | 8 |
| boss | 8,000 | 2 | 1024 | 3 MB | 80 |
| npc | 8,000 | 2 | 1024 | 3 MB | 41 |

### Requirement: GPU texture memory per level
The character textures of all distinct enemy models alive in one level SHALL occupy at most 48 MB of GPU memory (a 1024 map with mips counts 5.6 MB, a 512 map 1.4 MB, a 256 map 0.35 MB), and a level SHALL use at most 10 distinct skinned enemy models at once.

#### Scenario: Worked example
- **WHEN** a sector uses 6 grunt or heavy models at 1024 (33.6 MB), 1 drone at 512 (1.4 MB) and 2 swarm models at 256 (0.7 MB)
- **THEN** the total is 35.7 MB and passes; a seventh 1024 model makes it 41.3 MB and an eighth 46.9 MB, both pass the texture budget (the eighth already exceeds the distinct model cap). A ninth 1024 model makes it 52.5 MB and fails

#### Scenario: Distinct count
- **WHEN** a sector would load 11 distinct skinned models
- **THEN** the debug view marks the level as over the model cap

### Requirement: Required clips
Every enemy kind SHALL resolve each clip name of its `ENEMY_ANIM` entry (asleep, idle, walk, run, every attack, stagger, wake) and `Hit_A`, `Hit_B`, `Death_A` and `Death_B` in the clip set of its skeleton. A boss SHALL also have a phase-change clip and a telegraph clip per attack of its sequence.

#### Scenario: Stand-in
- **WHEN** the clip set is searched for the stand-in's names
- **THEN** `Lie_Idle`, `Sit_Chair_Idle`, `Idle_B`, `Unarmed_Idle`, `Walking_B`, `Running_A`, `1H_Melee_Attack_Chop`, `Unarmed_Melee_Attack_Punch_A`, `Hit_B`, `Spawn_Ground`, `Death_A` and `Death_B` are all found

#### Scenario: Missing clip
- **WHEN** a name is not in the clip set
- **THEN** the test fails and names the kind and the clip

### Requirement: Blend times
Transitions between clips SHALL blend over a time inside the `GAME.md` window of 0.15 to 0.25 s: locomotion to locomotion 0.2 s, any state to attack 0.15 s, attack to idle 0.2 s, any state to stagger 0.15 s, any state to death 0.15 s, wake to idle 0.25 s.

#### Scenario: Idle to walk
- **WHEN** an enemy changes from idle to walk
- **THEN** the walk weight reaches 1 after 0.2 s and the idle weight 0

#### Scenario: Hit while attacking
- **WHEN** a stagger starts during an attack clip
- **THEN** the attack fades out and the stagger fades in over the same 0.15 s

### Requirement: Locomotion fit and foot sliding
The locomotion clip chosen for a kind SHALL need a time scale between 0.6 and 1.5 at the kind's sim speed, using scale = speed / clip speed x 1.7 / figure height. A planted foot SHALL slide at most 0.05 m horizontally during one stance phase of a locomotion cycle at that speed. Clips SHALL be authored in place: root translation per cycle SHALL be 0 m (within 0.01 m).

#### Scenario: Runner passes
- **WHEN** the fit is computed for the runner
- **THEN** the scale is 5.4 / 5.0 x 1.7 / 1.75 = 1.05 and passes

#### Scenario: Stand-in fails until a jog clip exists
- **WHEN** the fit is computed for the stand-in on `Running_A`
- **THEN** the scale is 3.2 / 5.2 x 1.7 / 1.8 = 0.58, below 0.6, and the test fails with the kind named; with a jog clip of 3.2 m/s the scale is 0.94 and it passes

#### Scenario: Measured sliding
- **WHEN** a browser test plays a model's run clip at its sim speed for 2 s and samples the planted foot's world position every frame
- **THEN** the foot moves at most 0.05 m on the ground plane between touchdown and lift-off

#### Reference: Locomotion fit and foot sliding

| Kind | Speed (m/s) | Height (m) | Clip (speed) | Scale | Passes |
|---|---|---|---|---|---|
| runner | 5.4 | 1.75 | `Running_B` (5.0) | 1.05 | yes |
| enforcer | 2.2 | 1.9 | `Walking_A` (1.75) | 1.12 | yes |
| standin | 3.2 | 1.8 | `Running_A` (5.2) | 0.58 | no |
| heretic | 3.0 | 1.8 | `Running_B` (5.0) | 0.57 | no |

### Requirement: Level of detail
A model SHALL have a lower detail form for distance: past 22 m from the camera its triangle count SHALL be at most 50 percent of the full model and its animation SHALL update every second frame; past 40 m the triangle count SHALL be at most 20 percent (at most 1,200) with one material, and its animation SHALL update every fourth frame. A swap SHALL NOT change the clip or the clip time.

#### Scenario: Far grunt
- **WHEN** a 6,000-triangle grunt stands 30 m from the camera
- **THEN** the mesh drawn has at most 3,000 triangles and its pose updates on every second frame

#### Scenario: Very far
- **WHEN** it stands 45 m away
- **THEN** the mesh drawn has at most 1,200 triangles, one material, and updates every fourth frame

#### Scenario: Same time
- **WHEN** the model swaps from LOD0 to LOD1 mid-clip at clip time 0.43 s
- **THEN** the LOD1 clip time is 0.43 s and no pop in the pose larger than 0.05 m at the hands and feet is visible in the review sheet

### Requirement: Review sheet
The debug view SHALL have a review sheet that lists every registered actor model with its class, its lint result and its fit table row, and plays each of its required clips in turn at 8, 20 and 40 m from a fixed camera. The sheet SHALL mark a model red when its lint, clip, fit or slide check fails.

#### Scenario: Sheet lists all
- **WHEN** the sheet opens
- **THEN** it lists one row for each of the registered enemy, boss, npc and drone models and 0 rows for models that are not registered

#### Scenario: Red row
- **WHEN** a model has 0 joints
- **THEN** its row is red with the text "joints 0 < 41"

### Requirement: Order of replacement
Models SHALL be replaced in this order, each batch ending with the owner's sign-off before the next starts: (1) standin and runner; (2) enforcer, heretic and the elite look; (3) the species of `corroded_noir`; (4) the bosses, starting with `understudy`; (5) the three hub operators; (6) drones and swarms. A replaced static file SHALL be removed from the registry and from `public/assets/` in the same change.

#### Scenario: Batch 1 done
- **WHEN** batch 1 is merged
- **THEN** standin and runner pass the lint, `attachSciFiChassis` is no longer used for them, and no registry entry points to a 0-joint file for those kinds

#### Scenario: Retired file
- **WHEN** a static file is replaced
- **THEN** `rg` finds no reference to its filename in `src/` and the file is gone from `public/assets/`

### Requirement: Sources are recorded
Every new model file SHALL have a line in `assets-src/SOURCES.md` naming the source and licence, SHALL come from a source listed in `assets-sourcing` or be built in code, and SHALL NOT be copied from a demo, tutorial or another game.

#### Scenario: Missing line
- **WHEN** a file in `public/assets/enemies/` or `public/assets/characters/` has no line in `SOURCES.md`
- **THEN** the lint test fails with the file name

#### Scenario: Atlas-09
- **WHEN** a model derived from the atlas-09 repository is added before the owner accepts its provenance
- **THEN** the review rejects it
