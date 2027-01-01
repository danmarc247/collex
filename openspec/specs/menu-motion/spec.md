# menu-motion Specification

## Purpose

Give menus immediate visual feedback while respecting reduced motion preferences.

## Requirements

### Requirement: Menus answer with movement
Opening, closing, changing tabs, selecting an item and changing a value SHALL each show a movement of 120 to 280 ms on the object that changed.

#### Scenario: Selecting another item
- **WHEN** the player selects another item in the bag
- **THEN** the changed values move and the rest of the panel stands still

#### Scenario: Quick keys
- **WHEN** a panel is closed and another opened within 100 ms
- **THEN** the second is usable at once and nothing of the first remains

### Requirement: Calm menus with Reduced motion
With Reduced motion on, every menu SHALL show its end state at once.

#### Scenario: Reduced motion
- **WHEN** Reduced motion is on and any menu opens
- **THEN** no element moves and the panel is complete in its first frame
