# sector1-ship-bar Specification

## Purpose

What has to work in Sector I before anything else counts: closing overlays, trading, healing and the final arena.

## Requirements

### Requirement: Modal Overlay Dismissal via Escape and Buttons
All HUD overlays, inventory panels, shop dialogs, and character sheets SHALL close reliably via both their on-screen close button and the `Escape` key, resetting `window.__game.snapshot().ui.activeOverlay` to `null`.

#### Scenario: Escape key and close buttons dismiss inventory and shop overlays
- **GIVEN** the game is running with an open inventory or Outpost-04 shop modal
- **WHEN** the user presses the `Escape` key OR clicks the modal close button
- **THEN** the overlay closes immediately and game focus returns to gameplay
- **AND** `window.__game.snapshot().ui.activeOverlay` is `null`

### Requirement: Outpost-04 Vendor Transactions
Outpost-04 shops SHALL execute buy, sell, gamble, and calibration transactions deterministically without deadlocks or state corruption.

#### Scenario: Outpost-04 shop transaction executes successfully
- **GIVEN** the player has sufficient currency at Outpost-04 and interacts with the vendor shop
- **WHEN** a buy or calibrate action is invoked with valid item IDs
- **THEN** player currency decreases by item cost, the item is added to inventory, and `sim.events` records a transaction event
- **AND** zero console errors or transaction deadlocks occur

### Requirement: Stimpack Feedback and Healing
Stimpack consumption SHALL provide immediate visual and audio feedback while healing HP according to inventory yield.

#### Scenario: Stimpack heals with immediate visual and audio feedback
- **GIVEN** the player is at partial HP and has `>=1` stim in inventory
- **WHEN** the `stim` action is triggered
- **THEN** player HP increases by stim yield, inventory stim count decreases by 1, screen flash effect triggers, and sound playback fires
- **AND** `snapshot().player.hp` reflects the heal on the next step

### Requirement: Readable UI Typography and Typewriter Dialogues
Inventory and character stat readouts SHALL use crisp text rendered at font size `>=12px`, and conversation dialogue lines SHALL render with smooth typewriter animation.

#### Scenario: Readable stats and animated conversation lines
- **GIVEN** character stats and dialogue panels are rendered on screen
- **WHEN** CSS and text layout are inspected
- **THEN** all inventory and character stat text font sizes are `>=12px`
- **AND** conversation lines animate text character-by-character via typewriter progression

### Requirement: Crisp Soft Character Shadows
The renderer SHALL output crisp, high-quality soft character shadows at 1024/2048px resolution with zero shadow acne or clipping.

#### Scenario: Soft shadows render without artifacts at 1024/2048px shadow map resolution
- **GIVEN** the renderer is initialized in Sector 01 with directional and point lights active
- **WHEN** `renderer.shadowMap.type` and shadow map sizes are inspected
- **THEN** shadow map resolution is set to `1024` or `2048` with `PCFSoftShadowMap` or equivalent high-tier filtering
- **AND** rendered character shadows exhibit zero shadow acne or light bleeding

### Requirement: Pure Foley Footstep Audio
Audio playback for footstep surfaces SHALL be pure foley with zero synthetic blips or click artifacts.

#### Scenario: Footstep audio produces pure foley with zero synthetic blips
- **GIVEN** the player walks across metallic, concrete, and grating ground types
- **WHEN** footstep audio events trigger during movement
- **THEN** every footstep is shaped noise with no tone (square wave or other) and starts and ends without a click

### Requirement: Closed rooms and glow on both renderers
Everything outside the walkable floor SHALL be pure black, so that no light and no empty space shows beyond the walls. The player glow and the ailment glow SHALL render under WebGPU and under the WebGL 2 fallback (`?forceWebGL=1`).

#### Scenario: Black outside the floor and glow on both renderers
- **GIVEN** a Zone is shown with its far corner in the picture
- **WHEN** frames are rendered on the WebGL 2 fallback
- **THEN** every sampled pixel beyond the floor is pure black
- **AND** the glow of burn, poison and shock renders without a shader error
