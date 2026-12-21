## ADDED Requirements

### Requirement: Compliance
Fast kill streaks SHALL raise Compliance; it SHALL decay slowly without kills.

#### Scenario: Streak raises Compliance
- **WHEN** five enemies die within 180 steps
- **THEN** Compliance is higher than before and a compliance event is emitted

### Requirement: Friction
Unscripted acts SHALL raise Friction: breaking a camera post, standing still in front of an awake pack for a long time, and leaving a sector without killing anyone.

#### Scenario: Shooting a camera
- **WHEN** a camera post prop is destroyed
- **THEN** Friction rises, a friction event is emitted and a Redaction drop appears

#### Scenario: Stillness under attack
- **WHEN** the player stands still for 480 steps while a pack is awake nearby
- **THEN** Friction rises

### Requirement: Consequences
Higher Friction SHALL raise the chance of elite spawns and, from character level 25, of tier 6 drops; Friction SHALL drive the interface decay value.

#### Scenario: Friction unlocks tier 6
- **WHEN** many drops are rolled at character level 25 and Friction 100
- **THEN** at least one is tier 6
