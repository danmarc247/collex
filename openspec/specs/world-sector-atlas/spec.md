# world-sector-atlas Specification

## Purpose

Show nearby threats, local routes and sector destinations at the appropriate map scale.

## Requirements

### Requirement: Navigation map triad structure

The HUD SHALL expose three coordinated navigation scales: an always-on circular radar in the top-right corner and a `[M]` tactical map overlay (both specified in `minimap`), and a `[N]` World Sector Atlas modal. The atlas SHALL open only while playing; opening it replaces another open panel (`xstate-overlay-machines`). Both overlays SHALL read HUD store and registry data only and SHALL NEVER mutate simulation state.

#### Scenario: Mutual exclusion between M and N overlays
- **WHEN** `[M]` opens the Local Map and the player then presses `N`, or `[N]` opens the World Sector Atlas and the player presses `M`
- **THEN** at most one map overlay is open at a time, and pressing `Escape` closes the active overlay without pausing the game

#### Scenario: Quick trigger from minimap to World Sector Atlas
- **WHEN** the player activates the `[ATLAS N]` button in the minimap or Local Map header while playing
- **THEN** the World Sector Atlas opens and captures keyboard focus cleanly

### Requirement: Five sectors, five outposts, and sixteen zones
The World Sector Atlas (`[N]`) SHALL render 5 Sector columns (`SECTORS` I through V), each containing its Outpost hub node followed by its combat Zone nodes (3 Zones per Sector plus 1 Finale Zone in Sector V), totaling 5 Outpost nodes and 16 Zone nodes.

#### Scenario: Complete node census
- **WHEN** the World Sector Atlas opens
- **THEN** the grid contains exactly 5 Sector sections, 5 Outpost hub buttons, and 16 Zone buttons

#### Scenario: Zone and Outpost card telemetry
- **WHEN** any Zone node and Outpost node are inspected in the atlas DOM
- **THEN** each Zone node displays a primary accent swatch matching `TILESETS[id].primaryAccent`, its label, a `FINALE` / `HIGH-KEY` / `NOIR` tag, and its boss name or travel hint. Each Outpost node displays `◇ HUB` and its label. Tileset ids remain available in the DOM without appearing in player text

### Requirement: Active sector beacon and legend
The atlas SHALL display a triad legend (`● ACTIVE SECTOR`, `◇ OUTPOST HUB`, `■ COMBAT ZONE`, `◆ SECTOR BOSS`) and SHALL mark exactly the active tileset node (or the Sector I Outpost when in the hub without a `?tileset=` override) with `is-active`.

#### Scenario: Active zone via URL parameter
- **WHEN** the page is loaded with `?tileset=polarized_prism&dev=1` and `[N]` is opened
- **THEN** only the `polarized_prism` node carries the `is-active` class

### Requirement: One-click sector deployment
In live play the atlas SHALL send the same commands as the outpost gates, close on departure and preserve the current page. It SHALL restrict Zone deployment to the correct outpost and honor Zone, operator and finale requirements. Once all 15 campaign Zones are cleared, it SHALL deploy any of them from any outpost as an ordinary replay. With `?dev=1`, it SHALL allow inspection of any node by setting the scene and tileset query parameters while preserving unrelated parameters.

#### Scenario: Deploy to a Sector III zone
- **WHEN** a developer selects a Sector III Zone with `?seed=7&dev=1`
- **THEN** the destination has `scene=foundry`, the chosen tileset, seed 7 and the developer override

#### Scenario: Live gate deployment
- **WHEN** a character at Outpost III, IV or V selects an unlocked Zone in that Sector
- **THEN** the atlas sends the gate command for that Zone without a page reload

#### Scenario: Unsigned transfer
- **WHEN** an operator still has to sign a transfer after the Sector is clear
- **THEN** the next Outpost remains locked until the operator signs

#### Scenario: Last gate
- **WHEN** an Outpost V character meets the last outstanding finale condition with the atlas open
- **THEN** the finale becomes available and deployment uses the current story facts

#### Scenario: Replay from any outpost
- **WHEN** a character with 15 cleared Zones at Outpost V selects a Sector I Zone
- **THEN** the atlas deploys it directly, without a stop at Outpost-04

### Requirement: Triad input capture and dialog accessibility
While the World Sector Atlas is open, it SHALL present `role="dialog"` and `aria-modal="true"`, trap `Tab` focus inside its interactive nodes, and cause `hud.capturesInput()` to return `true` so combat actions do not fire behind the atlas.

#### Scenario: Input captured while atlas open
- **WHEN** the World Sector Atlas is open during active play
- **THEN** `hud.capturesInput()` is `true`, and activating `CLOSE [N / ESC]` or pressing `N` or `Escape` closes the dialog and restores `capturesInput()` to `false`
