## MODIFIED Requirements

### Requirement: Lean hero figure in budget
The hero SHALL render as one skinned body mesh and one mesh for equipment, together at most 15,000 triangles and 2 materials, with legs about half of its 1.7 m height, a gloss-white bubble helmet with a black visor, one crimson shoulder shell, coat-tails and a cyan accent; the KayKit source figure SHALL stay hidden.

#### Scenario: Budget and proportions
- **WHEN** the player is spawned and the actors view updates once
- **THEN** a skinned mesh `k04_body` exists with at most 15,000 triangles and one material, the KayKit `body` mesh is invisible, and hip-to-floor leg length divided by 1.7 m is between 0.48 and 0.56
