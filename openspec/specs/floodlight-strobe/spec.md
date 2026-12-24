# floodlight-strobe Specification

## Purpose

Give the Prop-Tool a mechanic of its own: its third hit throws a light cone that staggers normal enemies, with a soft version for reduced flashing.

## Requirements

### Requirement: Light cone of the Prop-Tool
The third hit of a Prop-Tool SHALL also throw a light cone of 5 m and 50 degrees. Awake normal enemies in it that no wall hides SHALL stagger at once, each at most every 180 steps. The cone SHALL deal no damage and SHALL not lower the accuracy of enemies. Range, arc and damage of the swing itself SHALL stay those of the baton.

#### Scenario: Third hit staggers at a distance
- **WHEN** a Prop-Tool combo reaches its third hit with a normal enemy 4 m ahead
- **THEN** that enemy staggers and keeps its health, and the first two hits do nothing to it

#### Scenario: Not again at once
- **WHEN** a second third hit follows within 180 steps
- **THEN** the same enemy does not stagger again

#### Scenario: Outside the light
- **WHEN** an enemy stands behind the player, beyond 5 m, behind a wall or asleep
- **THEN** nothing happens to it

#### Scenario: Elites and bosses
- **WHEN** the cone reaches an elite or a boss
- **THEN** it gets 30 stagger build-up and does not stagger at once

#### Scenario: Only this class
- **WHEN** a baton makes its third hit
- **THEN** no light cone appears

### Requirement: Safe light
Light cones SHALL become bright at most 3 times in any 60 consecutive frames at 60 Hz. With *Reduce flashing* the cone SHALL fade in and out without a flash and light no lamp.

#### Scenario: Fast combos
- **WHEN** a cone event arrives every 6 steps for 2 seconds
- **THEN** at most 3 bright cones start within any second

#### Scenario: Reduce flashing
- **WHEN** the setting is on and a cone appears
- **THEN** its brightness rises for at least 0.2 s, stays below half of the normal cone, and no lamp is lit
