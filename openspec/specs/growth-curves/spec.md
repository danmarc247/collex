# growth-curves Specification

## Purpose

How numbers that grow with level, depth and tier are computed: one small set of named, pure curve functions (linear, stepped, geometric, capped) that every system uses for its scaling, so growth can be read, tested and tuned in one place.

## Requirements

### Requirement: Curve catalogue
The simulation SHALL provide pure curve functions in `src/sim/core/curves.ts`: linear, geometric, polynomial, stepped, soft-capped, rounded, geometric and linear summed cost, and levels affordable with a budget. They SHALL hold no state and use no time or randomness.

#### Scenario: Worked values
- **WHEN** linear(18, 8, 10), geometric(100, 1.22, 9) and stepped(2, 1, 10, 3) are read
- **THEN** they are 98, about 598.7 (rounds to 599) and 5

### Requirement: Curves are total
Every curve SHALL return a finite number that is never NaN and never negative, for any input. A negative or non-finite step count SHALL count as 0, so the start value is returned. Results SHALL be limited to 2^53 - 1. Curves SHALL return unrounded reals; the caller rounds half up.

#### Scenario: Hostile input
- **WHEN** a curve is given NaN, infinity or a negative step count
- **THEN** it returns its start value or the limit, never NaN or a negative number

### Requirement: Summed cost and affordable levels
The summed cost of buying n levels from level k SHALL have a closed form for linear and geometric prices and SHALL equal the loop sum within a relative error of 1e-9. The levels affordable with a budget SHALL never cost more than the budget, and one more level SHALL cost more than the budget.

#### Scenario: Geometric prices
- **WHEN** levels cost 100 times 1.22 to the power of the level index, starting at index 0, and the budget is 1000
- **THEN** four levels cost 552.42, five cost 773.96, and the affordable count is 5

#### Scenario: Nothing affordable
- **WHEN** the budget is 0
- **THEN** the affordable count is 0

### Requirement: Scaled numbers come from named curves
Every number the simulation scales by level, depth, tier, count or streak SHALL be computed by a named curve whose constants live in a tuning file. Moving a formula onto a curve SHALL NOT change any result.

#### Scenario: XP needed per level
- **WHEN** the XP needed at levels 1, 10, 50 and 99 is read
- **THEN** it is 100, 599, 1704636 and 29057845221

#### Scenario: XP per kill
- **WHEN** a normal enemy of level 1, 10 and 99 is killed
- **THEN** the XP is 26, 98 and 810, and 2.5 times as much for an elite and 8 times for a boss

#### Scenario: Item level scale and price
- **WHEN** the item level scale (growth 0.18) and the stim price are read at level 1, 11 and 51
- **THEN** the scale is 1, 2.8 and 10 and the stim price is 25, 50 and 150

#### Scenario: Calibrate and reroll cost
- **WHEN** a level 10 Tier 3 item with calibration 0 and 14 is priced
- **THEN** calibrating costs 12 and 71 Tape and a reroll costs 94 Scrip

#### Scenario: Refactor is value preserving
- **WHEN** the old hand-written formula and the curve-based code are compared over levels 1 to 99, tiers 1 to 6, calibration 0 to 15 and counts 0 to 200
- **THEN** every pair is equal
