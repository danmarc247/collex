# furniture-breakup Specification

## Purpose

How a destroyed object comes apart in the picture, and what is left of it.

## ADDED Requirements

### Requirement: Pieces of the object itself
Every breakable kind SHALL come apart into 5 to 10 pieces and at most 3 chips, cut from the model that stands in the Zone and in its colours. Pieces SHALL glow nowhere. No piece SHALL have more than 130 triangles. On the low and minimal tiers there SHALL be at most 5 pieces and 1 chip.

#### Scenario: Pieces belong to their kind
- **WHEN** each breakable kind is cut, in every model a Zone uses for it
- **THEN** the pieces lie within the outline of the model, use its colours, bare metal and dark insides, and keep to the limits

### Requirement: The blow decides the flight
Direction and force SHALL come from the blow. A heavy weapon SHALL throw pieces farther than a light one. A shot SHALL tear off the side it hits. An explosion SHALL throw outward and up. The same blow on the same object SHALL give the same flight.

#### Scenario: Direction of the blow
- **WHEN** an object is broken by a swing, a shot, a dodge or an explosion from any side
- **THEN** its pieces move away from the blow on average, and those of an explosion rise highest

#### Scenario: Same blow, same flight
- **WHEN** the same break is shown twice
- **THEN** all pieces come to rest at the same places

### Requirement: Weight and rest
Pieces SHALL fall with real gravity, keep turning in flight, lose speed at every contact and come to rest within 5 seconds on a stable face. No piece SHALL come to rest below the floor, upright on a narrow edge or inside a wall. Drums SHALL roll.

#### Scenario: At rest on the floor
- **WHEN** every breakable kind is broken by every kind of blow
- **THEN** each piece lies on the floor on a stable face, with no corner below it

#### Scenario: Inside the room
- **WHEN** objects are broken beside walls and in corners
- **THEN** no piece passes a wall or rests in one

### Requirement: Limits
At most 150 pieces SHALL fly and 250 rest, on the low and minimal tiers 60 and 100. The oldest SHALL dissolve first. All pieces SHALL be one drawn object with one material, ready before the Zone is shown. A break SHALL build no shape and compile no program.

#### Scenario: A hall full of furniture
- **WHEN** 60 objects break at once and 60 more after them
- **THEN** the limits hold in every frame

#### Scenario: Ready before the first break
- **WHEN** the first object of a Zone breaks
- **THEN** the number of shapes, textures and programs stays the same, and at most one drawn object is added to the picture and one to the shadow

### Requirement: Picture only
Pieces SHALL NOT change simulation, collision or loot. Resting pieces SHALL be darker than the object was, and a large one SHALL NOT cover an attack warning.

#### Scenario: Same game
- **WHEN** a run with broken furniture is played with and without the pieces
- **THEN** both simulations are identical

#### Scenario: Warning on a littered floor
- **WHEN** an enemy marks an attack where large pieces lie
- **THEN** those pieces dissolve

### Requirement: Calm motion
With *Reduced motion* pieces SHALL fly less than half as far, without a bounce, and lie still within 1.5 seconds. With *Reduce flashing* a broken lamp SHALL go out without a flicker.

#### Scenario: Reduced motion
- **WHEN** an object breaks with *Reduced motion* on
- **THEN** its pieces stay near it and rest within 1.5 seconds

### Requirement: Impact by material and weight
Landings SHALL sound by material (sheet, block, glass) and weight, with at most 3 sounds in 0.1 seconds. Heavy pieces SHALL raise dust close to the floor and leave a mark. Terminals SHALL spark, lamps SHALL go out and pressure vessels SHALL let off steam. Metal things SHALL NOT throw wood splinters.

#### Scenario: Landing
- **WHEN** a locker and a terminal break
- **THEN** sheet, block and glass are heard, never more than 3 in 0.1 seconds, and the heavy pieces leave marks

#### Scenario: What the object was
- **WHEN** a terminal, a lamp and a pressure vessel break
- **THEN** the first sparks, the second goes out and the third lets off steam
