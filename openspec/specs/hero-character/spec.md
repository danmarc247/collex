# hero-character Specification

## Purpose

The body of Unit K-04: budget, silhouette, grounded feet and hands, and the names of the weapon classes.

## Requirements

### Requirement: Lean hero figure in budget
The hero SHALL render as one skinned body mesh and one mesh for equipment, together at most 15,000 triangles and 2 materials, with legs about half of its 1.7 m height, a gloss-white bubble helmet with a black visor, one crimson shoulder shell, coat-tails and a cyan accent; the KayKit source figure SHALL stay hidden.

#### Scenario: Budget and proportions
- **WHEN** the player is spawned and the actors view updates once
- **THEN** a skinned mesh `k04_body` exists with at most 15,000 triangles and one material, the KayKit `body` mesh is invisible, and hip-to-floor leg length divided by 1.7 m is between 0.48 and 0.56

### Requirement: Feet and hands stay where the clip puts them
The hero's soles SHALL touch and never sink below the floor in idle, walk, run, attack, hit and dodge, the dead hero SHALL lie on the floor, and with a two-handed weapon the left hand SHALL rest on the weapon's fore-grip.

#### Scenario: Grounded states
- **WHEN** each state plays for its length
- **THEN** the lowest sole point never goes below -0.03 m and reaches below 0.03 m at least once

#### Scenario: Two-handed grip
- **WHEN** the pole-cannon, pneumatic cannon or rail-rifle idles for 30 frames
- **THEN** the left palm is within 0.05 m of the fore-grip point

### Requirement: Industrial weapon names
No weapon class label or item base name SHALL use medieval weapon words; the halberd class is labelled "Sonic Hammer".

#### Scenario: Labels
- **WHEN** the weapon class names and base names are read
- **THEN** none matches /halberd|sword|axe|spear/i
