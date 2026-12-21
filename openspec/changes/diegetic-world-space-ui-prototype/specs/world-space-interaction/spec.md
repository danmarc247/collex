# world-space-interaction Specification

## Purpose

Defines input ownership capture, keyboard-only and pointer UV raycast interaction, priority handling, and clean disconnection for world-space terminals.

## ADDED Requirements

### Requirement: Input Ownership Capture While Active
While a world-space terminal is active, the interaction controller SHALL capture gameplay input so terminal navigation never triggers combat, movement, skills, or unintended station/inventory actions.

#### Scenario: Terminal captures interaction
- **WHEN** the terminal is active and the player confirms a menu selection
- **THEN** the selected submenu opens
- **AND** no weapon attack is triggered
- **AND** no movement command or skill activation is issued

### Requirement: Keyboard-Only and Pointer UV Raycast Operation
The terminal SHALL support full keyboard-only navigation (up, down, confirm, back, disconnect) as well as mouse pointer hover and click mapped through UV raycasting on the terminal screen mesh.

#### Scenario: Pointer movement outside terminal and keyboard operation
- **WHEN** the player navigates via keyboard without mouse input, or moves the pointer outside the terminal screen bounds
- **THEN** keyboard selection and confirmation remain fully functional
- **AND** pointer hovers outside screen bounds clear hover state without triggering unintended clicks

### Requirement: Clean Disconnection and State Restoration
The terminal SHALL disconnect cleanly on explicit Disconnect selection, Escape/cancel action, leaving interaction range, scene transition, player incapacitation, or opening a mutually exclusive HUD overlay.

#### Scenario: Terminal disconnects and restores gameplay control
- **WHEN** the terminal is active and the player cancels interaction or leaves interaction range
- **THEN** the terminal returns to Idle or Proximity state
- **AND** gameplay input ownership and previous focus state are restored
- **AND** rapid activation and cancellation leave no stale capture state
