# skill-kinds Specification

## Purpose

Four skills that work differently from a direct hit: a delayed strike, sending enemy shots back, a lasting ground zone and a timed boost of the hero. This spec sets their rules, their floor marks and where they drop.

## Requirements

### Requirement: Delayed strike
Rail-Lock SHALL mark a circle of 2.4 m at the aim point, at most 9 m away and never behind a wall, and SHALL strike everything in it once, 45 steps after the mark. Walls SHALL shield from the strike.

#### Scenario: The strike lands later
- **WHEN** Rail-Lock is cast at an enemy 6 m away
- **THEN** the enemy takes no damage for 44 steps after the mark and is hit once at step 45

#### Scenario: An enemy that left is safe
- **WHEN** the enemy stands outside the circle at step 45
- **THEN** it takes no damage

#### Scenario: A wall limits the aim
- **WHEN** Rail-Lock is aimed through a wall
- **THEN** the mark lies in front of the wall

### Requirement: Projectile reflection
Return Policy SHALL turn back every enemy shot that comes within 1.8 m of the player for 60 steps. A returned shot SHALL count as a shot of the player and deal 1.5 times weapon damage. Thrown canisters SHALL not be returned.

#### Scenario: A shot comes back
- **WHEN** an enemy shot flies at the player while Return Policy is active
- **THEN** the player loses no health and the shot hits the enemy that fired it

#### Scenario: After the time
- **WHEN** a shot arrives after the 60 steps
- **THEN** it hits the player

#### Scenario: Canisters pass
- **WHEN** a canister flies over the player while Return Policy is active
- **THEN** it still belongs to the enemy

### Requirement: Lasting ground zone
Slurry Trench SHALL cover a circle of 2.5 m at the aim point, at most 6 m away, for 240 steps. Every 30 steps it SHALL hit each enemy in it once. The first two pulses that hit an enemy SHALL each build up 56 poison on it, and later pulses none, so the second one poisons it.

#### Scenario: Eight pulses
- **WHEN** an enemy stands in the zone for its whole time
- **THEN** it is hit exactly 8 times, 30 steps apart

#### Scenario: Other skills go on
- **WHEN** another skill is cast while the zone lasts
- **THEN** both hit the same enemy

#### Scenario: Two pulses poison
- **WHEN** an enemy stands in the zone
- **THEN** its poison becomes active with the second pulse that hits it, and pulses three to eight build up none

### Requirement: Timed self-buff
Capacitor Overdrive SHALL raise attack speed by 20 % and movement speed by 10 % for 300 steps and deal no damage. A second cast SHALL renew the time and not add to the bonus.

#### Scenario: On and off again
- **WHEN** Capacitor Overdrive is cast
- **THEN** both stats are higher for 300 steps and have their former values afterwards

#### Scenario: New gear in between
- **WHEN** gear changes while the buff lasts
- **THEN** the bonus counts once on the new values and is gone at the end

### Requirement: Lasting effects end cleanly
Lasting effects SHALL end on death and on a change of level, SHALL not be saved, and SHALL be the same for the same seed and input.

#### Scenario: Death ends them
- **WHEN** the player dies while all four are active
- **THEN** none is left in the next step and the bonus is gone

#### Scenario: Same seed, same fight
- **WHEN** two games with one seed get the same input with all four skills
- **THEN** health of all enemies and the effects are equal

### Requirement: Source and numbers of the new skills
The four skills SHALL use the skill table, keys 1 to 4 and the skill bar. Gear of tier 3 and higher SHALL grant them; the skill a promotion adds SHALL stay as it was. The skill screen SHALL show duration and radius, and no damage for a skill without damage.

#### Scenario: Gear grants each skill
- **WHEN** many weapons and armour pieces of tier 5 are generated
- **THEN** each of the four skills appears, and none on tier 1 and 2 gear

#### Scenario: The skill screen tells the truth
- **WHEN** the four skills are inspected
- **THEN** the zone shows 8 hits, the buff shows no damage, and all four show how long they last

### Requirement: Readable marks
Each lasting effect SHALL have a floor mark with its own shape that ends with the effect. Marks SHALL not use the hazard stripes of enemy attacks. With reduced motion or *Reduce flashing* they SHALL stand still without a flash.

#### Scenario: Each kind has its mark
- **WHEN** each skill is active
- **THEN** its mark changes the picture on WebGL 2, with and without reduced motion, and all four shapes differ
