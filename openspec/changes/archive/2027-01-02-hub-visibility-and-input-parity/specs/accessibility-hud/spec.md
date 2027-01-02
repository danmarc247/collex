## ADDED Requirements

### Requirement: Full-game three-way menu and overlay navigation
All menus, dialogs, inventory actions, controls rebinding, settings sliders and selects, tactical map panning and pinning, field guide navigation, world-space terminal, save recovery notice, collapse prompt, and title sub-views SHALL be fully operable by Keyboard + Mouse, Keyboard-only, and Gamepad (including non-standard mappings) without dead-ends or focus traps.

#### Scenario: Unified menu navigation operates sliders, selects, tabs, and 2D grids
- **WHEN** a user navigates Settings, Inventory, or Tactical Map with keyboard or gamepad menu actions
- **THEN** sliders step on left/right, selects cycle options, `LB`/`RB` switch tabs, `A`/Space on an inventory cell jumps to Inspector actions for that pinned item, and `B`/Escape returns cleanly

#### Scenario: World terminal and collapse prompt accept gamepad and keyboard actions
- **WHEN** the Outpost-04 compliance terminal is captured or the collapse `[START NEW TAKE]` prompt appears
- **THEN** gamepad and keyboard actions navigate, activate, or dismiss without softlocking
