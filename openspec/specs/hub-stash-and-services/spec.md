# hub-stash-and-services Specification

## Purpose

Store spare equipment, recall saved loadouts and prepare for the next run from the outpost.

## Requirements

### Requirement: Persistent Multi-Tab Stash Locker
The simulation SHALL provide a persistent multi-tab stash locker at Outpost-04 (`projection_sanctuary`) consisting of 3 tabs with 40 slots each, fully persisted across game runs.

#### Scenario: Opening and navigating stash tabs
- **Given** player accesses stash locker at Outpost-04
- **When** player selects tab 1, 2, or 3
- **Then** simulation renders the 40 item slots for the active stash tab

#### Scenario: Stash persistence across save load cycles
- **Given** player deposits items into stash tabs
- **When** game state is serialized and reloaded
- **Then** all stash items and slot occupancies persist accurately

### Requirement: Deterministic Stash Transfer Commands & Locked Flag Protection
The simulation SHALL support deterministic transfer commands (`stash_deposit`, `stash_withdraw`) that respect item `locked` flags to prevent accidental transfer or scrapping.

#### Scenario: Depositing and withdrawing items deterministically
- **Given** player has an item in inventory and free stash slot
- **When** player executes `stash_deposit` command
- **Then** item transfers to stash with deterministic state update

#### Scenario: Locked item protection against transfer
- **Given** an inventory item is flagged as `locked: true`
- **When** player attempts deposit or bulk-scrap action
- **Then** simulation SHALL block the operation and preserve the item

### Requirement: Backward-Compatible Stash Save Schema
The simulation save schema (`src/sim/save.ts`) SHALL validate stash state using Zod while providing backward compatibility for legacy save files without stash data.

#### Scenario: Loading legacy save without stash data
- **Given** a legacy save file lacking stash structure
- **When** simulation parses save data with Zod schema
- **Then** parser SHALL initialize empty 3-tab stash state without failing

### Requirement: Quick-Swap Loadout Presets
The simulation SHALL support 3 quick-swap loadout preset slots at the Calibration Bench, saving equipped gear and active 1-2-3-4 skill slot assignments.

#### Scenario: Saving a loadout preset at Calibration Bench
- **Given** player has equipped rig and active skill assignments
- **When** player invokes save loadout preset command for slot 1
- **Then** simulation records gear and skill bindings to preset slot 1

#### Scenario: Applying a saved loadout preset
- **Given** player has a previously saved preset in slot 1
- **When** player applies loadout preset 1 at Calibration Bench
- **Then** simulation equips saved gear and updates skill slot assignments

### Requirement: Graceful Missing Item Handling for Loadouts
The simulation SHALL handle missing items gracefully when applying a loadout preset if a saved item was previously scrapped, sold, or stashed.

#### Scenario: Applying loadout with missing components
- **Given** a loadout preset references an item that is no longer in inventory
- **When** player applies the loadout preset
- **Then** simulation equips available items and logs missing item warnings without crashing

### Requirement: One-Click Pre-Run Quick-Prep Service
The Outpost-04 supply console SHALL provide one-click refill and cleanse, and confirmed salvage of unlocked tier 1 items marked as junk.

#### Scenario: Refilling stims and cleansing ailments
- **Given** player interacts with Outpost-04 supply console
- **When** player clicks "Refill Stims & Cleanse Ailments" with sufficient scrip
- **Then** simulation replenishes stim charges, clears ailments, and deducts cost

#### Scenario: Bulk-scrapping unlocked tier 1 junk items
- **Given** player inventory contains unlocked tier 1 junk items
- **When** player presses "Bulk-Scrap T1 Junk" and confirms the same items and payout
- **Then** simulation converts only those marked items into scrip and rejects a changed item list or payout

### Requirement: Accessible HTML/CSS HUD Panels & Overlay Integration
Stash, loadout, and service HUD panels SHALL adhere to accessibility standards with a `>= 12px` typography floor and keyboard/Escape/backdrop dismissal via `overlayMachine`.

#### Scenario: Dismissing service panels with Escape key
- **Given** stash or calibration bench HUD panel is open
- **When** player presses Escape or clicks backdrop
- **Then** `overlayMachine` closes the panel and returns focus to gameplay
