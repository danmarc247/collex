# ui-unified-character-inventory-sheet Specification

## Purpose

One screen for equipment, inventory and character values, opened with I or C.

## Requirements

### Requirement: Unified 3-Column Sheet Layout and Hotkeys
The HUD SHALL present Character stats, Paperdoll equipment, Augmentation sockets, and Bag inventory inside a single unified 3-column dialog toggled by `[I]` or `[C]` and dismissed by `[Escape]` or the close button.

#### Scenario: Opening via I or C renders the unified 3-column sheet
- **WHEN** the player is in the `playing` flow and triggers the `[I]` or `[C]` hotkey
- **THEN** the unified sheet dialog opens with Left (Character & Stats), Center (Equipped Gear & Augmentations), and Right (Expandable Bag) columns simultaneously visible in the DOM without requiring a tab switch

#### Scenario: Unified sheet fits 1280x720 and 4K viewports within frame budget under forceWebGL
- **WHEN** the unified sheet is opened under `?test=1&forceWebGL=1` at 1280×720 and 3840×2160 viewports
- **THEN** no column overflows horizontally outside the dialog, chart labels stay inside their box and clear of their values, all text respects the 12 px minimum floor, and frame time stays within the 16.6 ms mid-tier budget (no frame over 33 ms)

### Requirement: Left Column — Live K-04 Rig, Progression, Chassis Profile & Detailed Stats Drawer
The Left Column SHALL display the live K-04 rig preview (with 2D SVG fallback), Unit Level and XP progress, the active Chassis Profile badge (never using the word "class" in player-facing copy), core attributes, and a collapsible Detailed Stats Drawer.

#### Scenario: Left column displays rig preview, progression, Chassis Profile badge, and core attributes
- **WHEN** the unified sheet is open with a populated `HudState`
- **THEN** the Left Column renders the K-04 rig container, current Unit Level and XP progress, the active Chassis Profile badge label (e.g., `VANGUARD BREACHER`, `ARC TECHNICIAN`, or `OPTIC MARKSMAN`), and core attributes without the word "class" appearing in rendered text

#### Scenario: Toggling the Detailed Stats Drawer expands and collapses derived combat metrics
- **WHEN** the player activates the Detailed Stats Drawer toggle control
- **THEN** `aria-expanded` toggles and the drawer reveals DPS, Crit, Armor, Resistances, Move Speed, and Entropy values derived from `HudState` and `deriveModel()`, and collapses cleanly on a second activation

#### Scenario: Closing the sheet pauses the 3D rig viewport render loop
- **WHEN** the unified sheet is closed via `[Escape]`, `[I]`, `[C]`, or the close button
- **THEN** the K-04 rig viewport becomes inactive and performs zero render passes while the dialog is closed

### Requirement: Center Column — Paperdoll Slots & Inline Augmentation Socket Drawer
The Center Column SHALL render all 6 paperdoll equipment slots (`weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`) with rarity borders, item level, and socket pip indicators, and SHALL open an inline Augmentation Socket Drawer when a socketed item is selected.

#### Scenario: Paperdoll displays all 6 equipment slots with rarity borders, item level, and socket pips
- **WHEN** items are equipped across paperdoll slots including a Tier 5 or Tier 6 Rig Frame with sockets
- **THEN** each equipped slot renders its rarity border token, item level indicator, and filled/empty socket pips matching `item.sockets`

#### Scenario: Clicking a socketed paperdoll slot opens the inline Augmentation Socket Drawer
- **WHEN** the player selects an equipped paperdoll item that supports sockets
- **THEN** the inline Augmentation Socket Drawer opens in the Center Column listing mounted Optic Lens and Cue Core sockets, compatible bag augmentations, and active affix/effect bonuses

#### Scenario: Socketing and unsocketing an augmentation updates ECS state deterministically in one step
- **WHEN** the player dispatches `socket` or `unsocket` from the Augmentation Socket Drawer and `step(1)` runs
- **THEN** the augmentation moves between `inv.items` and `frame.sockets` within one simulation step, recalculates `sheet` stats deterministically, and preserves bag capacity bounds

### Requirement: Right Column — Expandable Bag with Filter, Sort, Side-by-Side Comparison, Junk & Currency Footer
The Right Column SHALL render a grid/list-toggleable 40-cell bag with Filter (`ALL`, `GEAR`, `AUGMENTATIONS`, `JUNK`) and Sort (`RARITY`, `POWER`, `SLOT`) controls, a Side-by-Side Comparison Tooltip with green/red stat deltas, single-click selection and double-click, Enter or Equip to equip, mark-as-junk with quick-salvage, and a persistent currency footer. Clicking or focusing a bag item SHALL keep its details visible while the pointer crosses other items. A single click SHALL NOT equip.

#### Scenario: Filter pills narrow bag view without mutating ECS inventory
- **WHEN** the player selects each bag filter (`ALL`, `GEAR`, `AUGMENTATIONS`, `JUNK`)
- **THEN** only matching bag items appear in the bag view while `snapshot()` confirms the underlying ECS `inv.items` array order and length are unchanged

#### Scenario: Sort control deterministically orders bag items by Rarity, Power, or Slot
- **WHEN** the player cycles or selects bag sort modes (`RARITY`, `POWER`, `SLOT`)
- **THEN** displayed bag items reorder deterministically with ascending `item.id` tie-breaking without mutating ECS inventory order

#### Scenario: Hovering or focusing a bag item renders a Side-by-Side Comparison Tooltip with green and red deltas
- **WHEN** the player hovers before selecting anything or keyboard-focuses an equippable bag item while another item is equipped in the same slot
- **THEN** the Side-by-Side Comparison Tooltip displays both items and lists exact positive (green, `▲`) and negative (red, `▼`) stat deltas

#### Scenario: Double-click, Enter or Equip equips a bag item and updates paperdoll and stats in one step
- **WHEN** the player double-clicks an equippable bag item, presses Enter on it or chooses Equip and `step(1)` runs
- **THEN** the `equip` command swaps the bag item into its paperdoll slot, returns any previous occupant to the bag, and updates displayed stats within one simulation step

#### Scenario: Marking bag items as junk and invoking Quick-Salvage converts unlocked junk into Tape and Bolts
- **WHEN** the player marks an unlocked bag item with `toggle_junk`, attempts `toggle_junk` on a locked item, and invokes `salvage_junk` followed by `step(1)`
- **THEN** the locked item remains protected and un-junked, all unlocked junk items are removed and converted into Tape & Bolts, and the currency footer updates Scrip, Tape & Bolts, and Redactions totals

### Requirement: Affix Roll Bars
Each affix with a known range SHALL show that range in numbers and, below it, a bar filled as far as the roll lies between the lowest and the highest value.

#### Scenario: Affix roll bar shows how high the roll is
- **WHEN** an item with an affix from the affix table is shown in the item view
- **THEN** the affix line shows its range in numbers and a bar whose filled share is (value − lowest) / (highest − lowest), and an affix without a table entry shows neither

### Requirement: Skinnable Design Tokens and Extension Registry
The sheet SHALL style all rarity borders, panel chrome, and typography via `skinTokens.css` CSS custom properties and SHALL expose a tab/drawer extension registry (`sheetRegistry.ts`) so future panels plug in without modifying core sheet code.

#### Scenario: All sheet chrome, typography, and rarity borders resolve from skinTokens.css variables
- **WHEN** `--skin-*` custom properties in `skinTokens.css` are overridden on `.hud` or `:root`
- **THEN** the sheet's panel backgrounds, borders, typography, delta colors, and rarity borders reflect the overridden token values without any JavaScript logic change

#### Scenario: Registering an external tab or drawer extension mounts cleanly without modifying core sheet code
- **WHEN** a module registers a new tab or drawer descriptor (such as Cosmetics, Codex, or Loadout Presets) via `sheetRegistry.ts`
- **THEN** the sheet renders the registered tab/drawer trigger, routes keyboard ArrowLeft/ArrowRight navigation and `HudState` updates to it, and disposes it cleanly on sheet teardown

### Requirement: Build comparisons and the next skill
Collex SHALL show the actual changes in granted skills including sockets without removing manual binding choices.

#### Scenario: Selecting an equipment swap
- **WHEN** selecting an equipment swap
- **THEN** the game shall show the actual changes in granted skills including sockets without removing manual binding choices
