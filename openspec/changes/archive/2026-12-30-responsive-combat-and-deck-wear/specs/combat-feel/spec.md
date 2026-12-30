## ADDED Requirements

### Requirement: Preserve brief attack inputs
A quick attack SHALL survive render-only frames and a cancelled backswing's remaining cooldown within the existing twelve-step tap window. It SHALL retain the press aim without increasing attack rate.

#### Scenario: Released between simulation steps
- **WHEN** a player taps attack and releases before a fixed step
- **THEN** the next step sees one attack at the pressed location

#### Scenario: Reattack while walking
- **WHEN** a player moves out of recovery and taps attack shortly before the next swing is legal
- **THEN** the swing starts at the legal step, once

### Requirement: One aimed skill follow-up
A skill pressed up to eight steps before recovery or recharge completes SHALL be remembered once. A newer press replaces it. Starting a weapon swing, losing the binding, dodging, dying or changing place SHALL discard it. Charge and energy SHALL be checked again when it fires.

#### Scenario: Deliberate skill chain
- **WHEN** a second usable skill is tapped in the last eight steps of recovery
- **THEN** it starts on the first legal step aimed at the requested point

#### Scenario: Early recharge press
- **WHEN** a tap is more than eight steps early
- **THEN** it expires without spending energy or charges

#### Scenario: Interrupted intent
- **WHEN** a dodge interrupts a pending follow-up
- **THEN** the pending skill does not fire afterwards

#### Scenario: Weapon priority
- **WHEN** a weapon swing starts while a skill is pending
- **THEN** the buffered skill is discarded without interrupting the swing

### Requirement: Directional contact
Surviving enemies SHALL recoil along the impact in local pose space without changing navigation or damage. Reduced motion SHALL suppress that recoil.

#### Scenario: Side strike
- **WHEN** a hit crosses an enemy from its left
- **THEN** it leans to its right and settles
