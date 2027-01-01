# minor-figure-look Specification

## Purpose

Make supporting figures recognizable by role and sector at the normal camera distance.

## Requirements

### Requirement: Lean proportions of minor figures
Enemies that walk on two legs and Outpost people SHALL have the hip between 0.46 and 0.54 of their height and a head of at most 0.16 of it, headgear not counted. The height of each kind SHALL stay as it was.

#### Scenario: Proportions of every walking figure
- **WHEN** every registered figure that walks on two legs is measured in its rest pose
- **THEN** hip and head lie in these limits and its height differs by at most 2 % from before

### Requirement: Materials per piece on minor figures
A minor enemy SHALL show at least five different surfaces, each with its own colour, roughness and metal, and SHALL still be drawn in one call together with all others of its batch.

#### Scenario: Surfaces of a body
- **WHEN** the file of any enemy body is read
- **THEN** it holds at least five different surfaces and at most one accent light colour

#### Scenario: Cost of a crowd
- **WHEN** 60 enemies of one kind are on screen
- **THEN** their bodies take as many draw calls as one enemy

### Requirement: A body per role and Sector
Stand-in, runner, enforcer, heretic and drone SHALL each have a body of their own in every Sector and in the finale, except where two roles are the same named enemy. In the finale this applies to the stand-in, the enforcer and the heretic, which are the only roles that stand there.

#### Scenario: Sector I has bodies
- **WHEN** a Zone of Sector I loads
- **THEN** no enemy wears the plain chassis and no two roles share a body

#### Scenario: The finale has bodies
- **WHEN** the finale loads
- **THEN** each of its three roles has a body of its own that no Sector uses

### Requirement: Readable from above
Each role SHALL be told from the other roles of its Zone by its outline alone at the distance of the game camera.

#### Scenario: Outlines differ
- **WHEN** the outlines of two roles of a Zone are drawn from the game camera and laid over each other
- **THEN** they differ in at least a quarter of their joint area

### Requirement: Menacing outline
An enemy that walks on two legs SHALL wear no headgear wider than its head, SHALL have shoulders of at least 2.4 head widths and SHALL show no light on its head wider than a quarter of the head. Enemies SHALL carry their Zone theme in material and one abstract shape, not in a costume or a prop.

#### Scenario: Hard heads and wide shoulders
- **WHEN** the head and the shoulders of every enemy body on two legs are measured in the rest pose
- **THEN** the crown is no wider than the cheeks, the shoulders are at least 2.4 head widths, and the light on the head is at most a quarter of its width

### Requirement: Menacing stance
A minor enemy that stands on two legs SHALL lean at the player with bent knees and its hands apart, and SHALL hold still between short twitches instead of swaying. Its wind-up SHALL raise an arm above its head early and then hold until the simulation strikes. A drone SHALL hang tilted and correct itself in jerks. Bosses, the hero and the people of the Outposts SHALL keep their own motion.

#### Scenario: Ready to strike
- **WHEN** a stand-in, runner, enforcer or heretic stands awake
- **THEN** its chest is 12 to 20 degrees ahead of its hips (runner 40 to 75, heretic 8 to 16), both knees are bent, its hands are on different levels and its hips stay on one level

#### Scenario: It stands alert
- **WHEN** one of them stands for 14 seconds
- **THEN** it goes from one guard into another over the other leg at uneven moments, and is nearly still for more than half of the time

#### Scenario: Feet stay on the floor
- **WHEN** one of them walks, winds up, strikes, recovers or is hit
- **THEN** no standing foot slides farther than the limit of the figure review and no sole goes under the floor

#### Scenario: A wind-up is seen from the game camera
- **WHEN** an attack begins
- **THEN** a hand is above the head and the pose is in place by 55 percent of the wind-up, it holds until the strike, and the strike begins on the step of the simulation

#### Scenario: Nothing waves or dances
- **WHEN** an enemy on two legs winds up, is hit or dies
- **THEN** a wind-up raises one arm only and the other hand stays below its shoulder, no hand goes above the shoulders in a hit or in the first steps of a death, and the feet stand apart

#### Scenario: The heretic watches
- **WHEN** the player moves around a heretic
- **THEN** its head is on the player within 4 steps while its body still trails behind

#### Scenario: The drone hangs and jerks
- **WHEN** a drone hovers
- **THEN** it holds dead still for at least 85 percent of the time and changes its tilt in single jerks

#### Scenario: Menace without twitches
- **WHEN** Reduced motion is on
- **THEN** every enemy keeps its stance and its wind-up, and no twitch plays

### Requirement: Weight in every attack
An attack of a minor enemy on two legs SHALL move the wrong way first, coil, strike in the time the simulation gives, run past the target and return with the hips before the arms. A role SHALL have two attacks that look different and SHALL take them in turn. Each Sector and the finale SHALL have a rhythm of its own for wind-up, settling and steps. The simulation SHALL keep every timing.

#### Scenario: Two attacks of one role
- **WHEN** one enemy attacks twice
- **THEN** wind-up, blow and follow-through of the second differ from the first by at least a fifth of its height

#### Scenario: The body moves in turn
- **WHEN** an attack is played
- **THEN** the hips are half way before the chest and the chest before the hand, the chest turns the wrong way first, and the hand goes on past the blow

#### Scenario: A rhythm for each Sector
- **WHEN** the same role winds up in two Sectors
- **THEN** its hand takes a different course through the same time, no standing foot slides, and the coil is in place by 55 percent of the wind-up

#### Scenario: Layers on top
- **WHEN** another layer turns bones after the stance
- **THEN** the next frame starts from the stance alone, so nothing adds up

### Requirement: Weight in reactions
A minor enemy SHALL react to every hit within two frames along the blow's direction and settle on springs without freezing under rapid hits; an enforcer SHALL barely bend while its plates jolt. Deaths SHALL match blow kind and role with abrupt stops and one last twitch, drones SHALL shed legs before crashing, and entrances SHALL never delay simulation timings. Reduced motion SHALL calm all of it.

#### Scenario: A blow pushes the way it goes
- **WHEN** a minor enemy is struck from any side
- **THEN** chest and head recoil along the blow within two frames, and a light side hit snaps the struck arm back farther than the other

#### Scenario: Hard at once, then it settles
- **WHEN** a heavy blow strikes a minor enemy
- **THEN** recoil reaches most of its peak within two frames and settles without rubbery wobble, lighter roles take a stagger step, and an enforcer barely bends while its plates jolt

#### Scenario: Quick hits add up
- **WHEN** several light hits strike in quick succession
- **THEN** recoil stacks past a single hit without folding over, and every hit still moves the body without freezing

#### Scenario: A death shows the blow
- **WHEN** a minor enemy is killed by a blade, blunt weapon, shock or from behind
- **THEN** the fall matches the blow and role without clipping walls, and a drone sheds legs from the struck side first before crashing

#### Scenario: A body stops dead
- **WHEN** a minor enemy finishes its death fall
- **THEN** it reaches the floor abruptly without balletic drift, never sinks through the floor, plays one last twitch, and then lies still deterministically

#### Scenario: An entrance costs no time
- **WHEN** a minor enemy spawns into a fight or wakes from idle
- **THEN** it rises, unfolds or drops into its stance visually, yields immediately to an attack or hit, and never delays simulation timings

#### Scenario: Calm reactions
- **WHEN** Reduced motion is on
- **THEN** hits reduce to a small damped lean without step, overshoot or plate jolt, deaths sink in place without a twitch, and entrances do not play

### Requirement: Hanging parts follow
Spines, cables, coat strips, claws, ring fragments and tails on minor enemies SHALL lag, overshoot and settle on springs driven by body motion in the vertex shader without adding draw calls or per-frame allocations. Processor cost for sixty visible enemies SHALL stay within 0.3 ms per frame at mid tier, with distant figures resting, and Reduced motion SHALL keep hanging parts still.

#### Scenario: A strip trails and swings through
- **WHEN** an enemy runs, turns or stops abruptly
- **THEN** hanging parts trail the motion, whip opposite the turn, overshoot on the stop and settle identically across frame rates

#### Scenario: Parts of a body are weighed
- **WHEN** a minor enemy body loads
- **THEN** coat strips, back spines, wrist claws, tails and drone legs receive root-to-tip lag weights while solid cores stay rigid, or read a baked sway attribute

#### Scenario: Calm strips
- **WHEN** Reduced motion is on or a figure is farther than 28 m
- **THEN** hanging parts remain at rest and consume no spring work

#### Scenario: Sixty enemies stay in budget
- **WHEN** sixty active enemies update reactions and hanging-part springs for a frame
- **THEN** processor work stays within budget and hot updates allocate no per-frame math objects
