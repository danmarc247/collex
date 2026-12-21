# outpost-terminal Specification

## Purpose

Defines the physical Outpost-04 Compliance Terminal, its operational states, authoritative read-only submenus, and feature-flagged Entropy narrative presentation variants.

## ADDED Requirements

### Requirement: Outpost-04 Compliance Terminal Lifecycle States
The Outpost-04 Compliance Terminal SHALL present distinct Idle, Proximity, Active, Submenu, and Disconnected visual states within `projection_sanctuary` using Collex's industrial visual vocabulary and at most 5 incremental draw calls.

#### Scenario: Terminal becomes available on proximity
- **WHEN** Unit K-04 moves from outside interaction range into the terminal's proximity radius
- **THEN** the terminal transitions from Idle to Proximity
- **AND** display intensity increases and an interaction affordance is revealed
- **AND** gameplay simulation state remains unchanged

### Requirement: Authoritative Read-Only Operational Submenus
When active, the terminal SHALL provide three read-only submenus — Operational Record, Equipment Register, and Sector Directives — populated exclusively from authoritative ECS state.

#### Scenario: Terminal displays authoritative equipment state
- **WHEN** Unit K-04 has an existing equipment inventory and opens the Equipment Register submenu
- **THEN** the displayed equipped items, names, stats, and rarities match the authoritative inventory
- **AND** no inventory item is modified

#### Scenario: Operational Record and Sector Directives reflect live run state
- **WHEN** Unit K-04 opens Operational Record or Sector Directives
- **THEN** clearance level, integrity, compliance, entropy, kills, sectors cleared, and current sector directives match the live `Run` and `Health` traits

### Requirement: Feature-Flagged Entropy Narrative Presentation
When the optional narrative presentation experiment flag is enabled, the terminal SHALL map `Run.friction` into four Entropy presentation bands (`low`, `moderate`, `high`, `extreme`) that introduce restrained diegetic interference fragments while preserving accurate gameplay values and respecting `reducedMotion`.

#### Scenario: Entropy changes presentation without corrupting gameplay readouts
- **WHEN** the narrative experiment is enabled and Unit K-04 enters a configured Entropy band
- **THEN** the corresponding presentation variant and narrative fragment are displayed
- **AND** authoritative gameplay values remain accurate and readable
- **AND** `reducedMotion` suppresses flicker/interference motion while retaining readable text
