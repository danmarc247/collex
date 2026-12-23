# xstate-overlay-machines Specification

## Purpose

Manages the lifecycle, mutual exclusion, and state transitions of all in-game UI overlays (`inventory`, `worldMap`, `localMap`, `shop`, `conversation`, `pause`, `debug`, `settings`) using XState v5.

## Requirements

### Requirement: Overlay Mutual Exclusion
The system SHALL ensure that only one primary UI overlay is active at a time, preventing modal collisions or overlapping backdrop traps.

#### Scenario: Opening an overlay when another is open
- **WHEN** the player requests to open the `inventory` overlay while `worldMap` is active
- **THEN** the active overlay transitions directly to `inventory` or safely closes the previous overlay first, maintaining single-overlay exclusion.

### Requirement: Deterministic Dismissal and Toggle
The system SHALL support clean Escape key dismissal or toggle actions for all active overlays, returning the game flow to active gameplay.

#### Scenario: Pressing Escape with an active overlay
- **WHEN** the player presses the Escape key while an overlay such as `settings` is open
- **THEN** the active overlay is dismissed and the game returns to the active gameplay state.

### Requirement: Test Inspection Hook
The system SHALL expose deterministic state inspection hooks for automated testing of the current overlay state.

#### Scenario: Inspecting overlay state in tests
- **WHEN** test code queries the game flow state or overlay machine state
- **THEN** it returns the exact active overlay identifier or gameplay state deterministically.
