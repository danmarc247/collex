# figure-motion Specification

## Purpose

How K-04 and the minor enemies carry their weight when they move, strike and are struck.

## ADDED Requirements

### Requirement: The picture of a blow fits its damage
The hammer of K-04 SHALL be at its farthest reach ahead of the body on the step on which the simulation deals the damage, for each of the three blows and at every attack speed. The simulation SHALL NOT change for it.

#### Scenario: Contact on the step of the damage
- **WHEN** K-04 strikes any of the three blows of the hammer, at normal or raised attack speed
- **THEN** the head of the hammer points at the target on the step of the damage, and is behind or above the body half a wind-up earlier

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
