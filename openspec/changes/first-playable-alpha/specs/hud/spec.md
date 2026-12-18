## ADDED Requirements

### Requirement: HUD reads the store only
The HUD SHALL be HTML over the canvas, render from the HUD store and send intents; it SHALL not read the simulation.

#### Scenario: Bars follow the store
- **WHEN** the store's hp changes from 100 to 40 of 100
- **THEN** the health bar shows 40 %

### Requirement: Inventory and tooltips
The inventory SHALL list owned items by tier colour and shape, show a tooltip with stats, affixes and the narrative tell, and equip on activation.

#### Scenario: Equip from the inventory
- **WHEN** an inventory item is activated
- **THEN** an equip command for that item is sent

#### Scenario: Tier is not colour alone
- **WHEN** an item is shown
- **THEN** its tier is also given as text or shape

### Requirement: Vendor panels
Opening a station SHALL show its panel with real buttons that send buy, sell, gamble, scrap, calibrate, reroll and socket commands.

#### Scenario: Buy button
- **WHEN** the buy button of stock entry 0 is pressed in the merchant panel
- **THEN** a buy command for merchant index 0 is sent

### Requirement: Menus and settings
Title, pause and death screens SHALL be keyboard-operable; settings SHALL hold three volumes, reduced motion, subtitles, text size and quality.

#### Scenario: Start from the title
- **WHEN** the start button on the title screen is pressed
- **THEN** a start flow intent is sent

### Requirement: Interface decay
The HUD SHALL relabel itself as decay rises.

#### Scenario: Labels leak
- **WHEN** decay is above 0.8
- **THEN** the health label reads AUDIENCE RETENTION
