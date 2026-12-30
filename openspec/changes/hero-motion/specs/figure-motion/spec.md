# figure-motion Specification

## Purpose

How K-04 and the minor enemies carry their weight when they move, strike and are struck.

## ADDED Requirements

### Requirement: The picture of a blow fits its damage
The hammer of K-04 SHALL be at its farthest reach ahead of the body on the step on which the simulation deals the damage, for each of the three blows and at every attack speed. The simulation SHALL NOT change for it.

#### Scenario: Contact on the step of the damage
- **WHEN** K-04 strikes any of the three blows of the hammer, at normal or raised attack speed
- **THEN** the head of the hammer points at the target on the step of the damage, and is behind or above the body half a wind-up earlier

### Requirement: Every weapon has its own body
The baton, the light, the shotgun and the rifle SHALL each have their own poses for standing, running, dashing, being hit and striking. A blow of the baton or the light SHALL reach its target, and a gun SHALL point at it, on the step on which the simulation deals the damage or lets the shot go. Both hands SHALL hold a gun.

#### Scenario: Contact of the stick on the step of the damage
- **WHEN** K-04 strikes any of the three blows of the baton, at normal or raised attack speed
- **THEN** the stick is in front of K-04 on the step of the damage and was behind or above it in the wind-up

#### Scenario: On the target when the shot leaves
- **WHEN** K-04 fires the rifle or the shotgun
- **THEN** the barrel points within 6 degrees of the target on the step of the shot and is thrown up right after it

#### Scenario: Left hand on the fore-grip
- **WHEN** K-04 stands, runs, turns, stops or fires with a gun
- **THEN** the left hand is within 7 cm of the fore-grip

#### Scenario: Every weapon has its own stance
- **WHEN** K-04 stands with the hammer, the baton, the shotgun or the rifle
- **THEN** the hands are at different places for each of them

### Requirement: Footsteps on the feet one sees
The sound of a footstep of K-04 SHALL be heard when a drawn foot comes down, with the sound of the floor it comes down on. The step events of the simulation SHALL stay as they are.

#### Scenario: A sound for every foot that lands
- **WHEN** K-04 walks or runs
- **THEN** every landing of a foot gives one sound, left and right in turn, and standing still gives none

### Requirement: Splashes under the feet one sees
On a wet floor a splash SHALL rise where a drawn foot of the player comes down, in the picture in which it lands. The steps that the rules count SHALL NOT splash.

#### Scenario: A splash under the drawn foot
- **WHEN** a drawn foot comes down on a wet spot, and the next one on a dry spot
- **THEN** one splash rises at the first foot and none at the second

### Requirement: No input delay
An attack and a dash SHALL change the pose in the first frame of their state.

#### Scenario: Attack and dash answer at once
- **WHEN** the player strikes or dashes while standing or running
- **THEN** the hands or the pelvis have moved visibly in the next frame

### Requirement: Feet and hands hold
A foot of K-04 that stands SHALL stay in its place in the world. Both hands SHALL stay on the hammer while K-04 stands, runs, turns, stops and strikes.

#### Scenario: Planted feet
- **WHEN** K-04 runs, turns round, stops and strikes
- **THEN** a foot on the floor moves less than 5 cm before it is lifted again

#### Scenario: Both hands on the grip
- **WHEN** K-04 stands, runs, turns, stops or strikes with the hammer
- **THEN** each hand is within 5 cm of its place on the shaft

### Requirement: The hammer reads while running
While K-04 runs, the head of its hammer SHALL lie against the floor on the picture of the play camera and never in front of the body, whichever way K-04 runs.

#### Scenario: Hammer clear of the body
- **WHEN** K-04 runs in any of eight directions
- **THEN** the middle of the hammer's head is at least 10 cm beside the outline of body and legs on the picture

#### Scenario: A sharp turn to the left
- **WHEN** K-04 turns sharply to the left while it runs
- **THEN** the hammer goes round in front of the body, up and out, and is behind it for at most two pictures

### Requirement: Weight
Starting, stopping and turning SHALL show in the whole body: it leans into a start, sits back in a stop, and the hammer arrives after the chest.

#### Scenario: Start, stop and turn
- **WHEN** K-04 sets off, stops from a run, or turns round
- **THEN** the chest pitches ahead, then back, and the hammer still swings after K-04 stands

### Requirement: Parts that hang trail behind
The antennas, the hoses at the neck and the pack of K-04 SHALL stay behind when the body is thrown, by at most 11 cm at the tip, and SHALL come to rest within two seconds. With *Reduced motion* on they SHALL NOT move.

#### Scenario: Antennas trail
- **WHEN** K-04 sets off and stops
- **THEN** the tips of the antennas leave their place on the helmet, never by more than 11 cm, and return to it

### Requirement: Reduced motion
With *Reduced motion* on, K-04 SHALL hold its poses without springs, breath or trailing parts. Blows SHALL keep their poses.

#### Scenario: Calm figure
- **WHEN** *Reduced motion* is on and K-04 stands
- **THEN** no bone moves

### Requirement: Common enemies strike and suffer with their body
The standin SHALL step into its blow. A light hit SHALL turn its chest by at least 8 degrees at once. Enemies of a kind SHALL differ in speed and length of step by their seed, and the same seed SHALL give the same motion.

#### Scenario: Step into the blow
- **WHEN** a standin strikes
- **THEN** its front foot lands at least 25 cm ahead of its guard and the rear foot stays

#### Scenario: Light hit in a crowd
- **WHEN** a light hit meets a standin
- **THEN** its chest has turned by at least 8 degrees within two frames and is back within a second

#### Scenario: No two alike
- **WHEN** two standins with different seeds walk the same way
- **THEN** their steps differ in length or speed, and a third with the seed of the first moves exactly like it

### Requirement: The standin falls and walks with its weight
A standin that a blade kills SHALL give way at the knees first, stay on them for a moment, and only then drop its upper body. When it walks, its shoulders SHALL turn against its hips and its hips SHALL sag as a foot lands.

#### Scenario: Knees before the upper body
- **WHEN** a hammer kills a standin, from any side
- **THEN** both knees are down within 16 steps with the chest still up, and the chest reaches the floor at least 6 steps later and within 0.6 seconds of the blow

#### Scenario: Hips against shoulders
- **WHEN** a standin walks
- **THEN** its chest turns against its hips by at least 45 degrees from one step to the other, and its hips go down and up by at least 3 % of its height

### Requirement: The hound moves with its back
The hound SHALL bend and stretch its back in the gallop with a steady head, gather low and back before the pounce, and take the landing on its forelegs.

#### Scenario: Spine in the gallop
- **WHEN** the hound gallops
- **THEN** its back bends by at least 30 degrees between gathered and stretched, and its head stays within 30 cm of height

#### Scenario: Gather and land
- **WHEN** the hound pounces
- **THEN** its hips are a quarter lower and farther back at the end of the wind-up, and after the flight its chest dips while its hips are still up

### Requirement: Main bosses carry their weight
The feet of the six main bosses SHALL stay in their place in the world while they carry: walking, turning, stopping and striking are steps and never slides. A turn SHALL start in the pelvis. A blow SHALL wind up long over the rear foot, start in the pelvis, land with both feet on the floor, stop dead and be followed by a slow way back. Lengths and hits of the attacks SHALL NOT change. With *Reduced motion* on, breath, habits and trailing SHALL rest while feet and blows stay.

#### Scenario: Feet of a boss hold
- **WHEN** a main boss walks, turns on the spot by 125 degrees and plays its three attacks
- **THEN** no foot moves while it carries, the leg ends on it, and the turn takes at least three steps

#### Scenario: The blow comes out of the floor
- **WHEN** a main boss slams
- **THEN** its pelvis goes back in the warning, is half-way through the blow before the head is, both feet are down at the hit, and it hangs in the blow before it rises

#### Scenario: Hips lead a turn
- **WHEN** a main boss turns
- **THEN** its chest stays behind its pelvis by at least 8 degrees

#### Scenario: Never quite still
- **WHEN** a main boss stands and waits
- **THEN** it moves all the time, and with *Reduced motion* on it does not

#### Scenario: Each boss by its own movement
- **WHEN** two different main bosses stand side by side
- **THEN** they move in clearly different ways: one hauls its heavy arm, one undulates, one ratchets, one topples and catches itself, one hangs under its own head, one grows and tips its head

#### Scenario: Main bosses strike differently
- **WHEN** the six main bosses play the same slam
- **THEN** wind-up and blow differ clearly between any two of them, while feet, lengths and hits stay the same

### Requirement: Smaller bosses have a habit each
The eleven bosses that share a body with a main boss SHALL stand, walk and strike with planted feet, and each SHALL have one habit that neither its body as a main boss nor another smaller boss has. The habit SHALL follow the Zone, or the name of the boss where a Zone has two, and SHALL NOT depend on the mesh.

#### Scenario: Smaller bosses stand on their feet
- **WHEN** a smaller boss waits, walks and plays its three attacks
- **THEN** no foot moves while it carries

#### Scenario: One habit each
- **WHEN** a smaller boss waits beside its main boss and beside any other smaller boss
- **THEN** it moves in a clearly different way, and with *Reduced motion* on it rests

### Requirement: New bodies move by their build
The trooper of Sector II, the glass usher, the bent fork, the prism caster, the synaptic weaver and the astrolabe arbiter SHALL each have an own way to wait, to travel, to wind up, to take a hit and to die. Lengths and hits of their attacks SHALL stay those of their kind.

#### Scenario: A movement for each build
- **WHEN** two of these bodies wait, are hit or die
- **THEN** no two of them do it alike, and none does it like the usual body of its kind

#### Scenario: Feet of the new bodies hold
- **WHEN** trooper or usher walks, stands and strikes
- **THEN** a foot on the floor slides no more than that of the usual soldier, and no sole goes under the floor

#### Scenario: New bodies strike on the step of the damage
- **WHEN** one of these bodies attacks
- **THEN** it is drawn back at the end of the warning, through the blow within the active steps, and runs on past it before it comes back

#### Scenario: Wrecks lie on the floor
- **WHEN** one of the four that fly dies, whatever side the blow came from
- **THEN** its wreck touches the floor and lies still after 32 steps

#### Scenario: Calm bodies
- **WHEN** *Reduced motion* is on
- **THEN** they hang still while they wait, and the wind-up stays readable
