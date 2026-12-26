# attack-intent Specification

## Purpose

Define how attack targets, buffered taps and dodge timing behave across a swing.

## Requirements

### Requirement: A dodge during a swing is never lost
A dodge pressed during the wind-up or active part of an attack, with enough energy and no cooldown, SHALL be carried out. During the wind-up it SHALL cancel the attack at once. During the active part it SHALL run on the first recovery step. The direction SHALL be the movement input at the moment the dodge starts.

#### Scenario: Early press
- **WHEN** dodge is pressed on step 2 of a halberd swing
- **THEN** the player is in the dodge state on the next step and the swing deals no damage

#### Scenario: Press during the active part
- **WHEN** dodge is pressed on the first active step
- **THEN** the hit still lands and the dodge starts on the first recovery step

#### Scenario: No energy
- **WHEN** dodge is pressed with less energy than it costs
- **THEN** nothing is remembered and the swing continues

### Requirement: Attack taps are remembered
An attack pressed during an attack or a dodge SHALL be remembered for 12 steps and SHALL start the next attack as soon as it is allowed.

#### Scenario: Tap in the recovery
- **WHEN** attack is tapped 6 steps before the recovery ends
- **THEN** the next combo attack starts on the first allowed step

#### Scenario: Old tap
- **WHEN** attack is tapped 13 steps or more before it is allowed
- **THEN** no attack starts

### Requirement: A held attack keeps its target
When the attack button goes down on an enemy, that enemy SHALL stay the target while the button is held, until it dies or is more than 3 m beyond weapon reach. Then the living enemy nearest to the cursor within weapon reach plus 1 m SHALL become the target. When there is none, the player SHALL stand and attack towards the cursor and SHALL NOT walk until the button is pressed again.

#### Scenario: Cursor slips off
- **WHEN** the cursor moves to open ground while the button is held on a living enemy
- **THEN** the player keeps attacking that enemy

#### Scenario: Target dies
- **WHEN** the target dies and another enemy is in reach
- **THEN** the next attack goes to that enemy without a movement step in between

#### Scenario: Nobody left
- **WHEN** the target dies and no enemy is in reach
- **THEN** the player does not walk while the button stays held

#### Scenario: Click on ground
- **WHEN** the button goes down on open ground
- **THEN** the player walks to the cursor as before

### Requirement: Right-hand mouse alternatives
U SHALL issue the same cursor orders as left click unless already assigned. J SHALL retain the default right-click standing attack.

#### Scenario: Right hand alongside movement
- **WHEN** the player holds W and presses U or J
- **THEN** movement remains held and the corresponding cursor or attack input is active until release

#### Scenario: Custom U binding
- **WHEN** U is assigned to another action
- **THEN** U no longer issues cursor orders
