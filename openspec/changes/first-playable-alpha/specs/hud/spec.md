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
Title, pause and death screens SHALL be keyboard-operable. The title screen SHALL offer DEPLOY TO ZONE (deploy intent), ENTER OUTPOST-04 (start intent) and SETTINGS; the pause screen RESUME, SETTINGS and RETURN TO OUTPOST plus the controls list; the death screen (SIGNAL LOST) the run stats and REDEPLOY (respawn intent). Settings SHALL hold three volumes (master, effects, ambience), reduced motion, subtitles, text size and graphics quality.

#### Scenario: Start from the title
- **WHEN** the ENTER OUTPOST-04 button on the title screen is pressed
- **THEN** a start flow intent is sent

#### Scenario: Deploy from the title
- **WHEN** the DEPLOY TO ZONE button is pressed
- **THEN** a deploy flow intent is sent

#### Scenario: Death screen
- **WHEN** the flow is dead
- **THEN** the screen shows kills, depth, best depth, last zone and streak, and REDEPLOY sends a respawn intent

#### Scenario: Text size options
- **WHEN** the text size slider is read
- **THEN** it ranges from 0.85 to 1.3 in steps of 0.05 and the HUD root scale follows the chosen value

#### Scenario: Quality options
- **WHEN** the quality select is read
- **THEN** it offers ultra (default), high, mid, low, minimal and auto

#### Scenario: Reduced motion class
- **WHEN** reduced motion is switched on
- **THEN** the HUD root carries the reduced-motion class and the decay jitter stops

### Requirement: Interface decay
The HUD SHALL relabel itself as decay rises, using one label function: INTEGRITY and STAMINA with RATING and ENTROPY meters at first, COHERENCE and SYNC from decay 0.6, and CHASSIS COHERENCE, NEURAL LOAD, SYNC DRIFT and a "Δ " damage prefix above 0.8. The full rules are in the interface-decay spec of the as-built baseline.

#### Scenario: Labels leak
- **WHEN** decay is above 0.8
- **THEN** the health label reads CHASSIS COHERENCE and the energy label NEURAL LOAD

#### Scenario: Clean labels
- **WHEN** decay is below 0.35
- **THEN** the health label reads INTEGRITY

### Requirement: Overlay keys and capture
The HUD SHALL own M (expanded minimap), N (world map), Tab or F9 (debug view, not in test mode) and Escape (close the topmost layer, else pause or resume). While any overlay, station panel, settings, a conversation with choices or a collapse sequence is open the HUD SHALL capture game input.

#### Scenario: Pause by Escape
- **WHEN** nothing is open during play and Escape is pressed
- **THEN** a pause flow intent is sent

#### Scenario: Station closes first
- **WHEN** a vendor panel is open and Escape is pressed
- **THEN** the panel closes and the game is not paused

### Requirement: In-play displays
The HUD SHALL show during play health and energy bars, compliance and friction meters, stim count, currency strip, kill streak (from 3), place and depth banner, barks (at most 6), floating numbers (at most 24), enemy health bars, loot labels (at most 14, within 14 m) and a minimap with enemies, drops, stations and the exit within 26 m. Elite and boss bars SHALL be marked.

#### Scenario: Float cap
- **WHEN** more than 24 floating numbers are requested
- **THEN** only 24 are shown

#### Scenario: Minimap range
- **WHEN** an enemy is 30 m from the player
- **THEN** it is not drawn on the minimap
