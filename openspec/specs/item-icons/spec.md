# item-icons Specification

## Purpose

Give each item and empty equipment slot a distinct drawing. Keep names and tiers
readable with assistive technology and without relying on colour.

## Requirements

### Requirement: An icon for every item type
The interface SHALL have an original line icon for every item base, every lens gem, every cue core and the prop brick, and a placeholder for every equipment slot. An item whose base has no icon of its own SHALL fall back to the icon of its kind.

#### Scenario: Every base has its own icon
- **WHEN** the icon of each item base, lens gem, cue core and the prop brick is requested
- **THEN** each one gets an icon of its own, and no two of them have the same drawing

#### Scenario: Unknown base falls back to its kind
- **WHEN** an item with a base id that has no icon is shown
- **THEN** it shows the icon of its weapon class, slot or gem kind, and nothing throws

#### Scenario: Empty slot placeholder
- **WHEN** an equipment slot holds no item
- **THEN** the slot shows that slot's dashed placeholder icon

### Requirement: One design language
Every icon SHALL follow the set's design language: a 24 by 24 grid with the drawing inside 2 to 22, one stroke weight drawn in the current text colour, no gradients, filters or shadows, and at most one solid accent block.

#### Scenario: Drawings stay inside the live area
- **WHEN** the coordinates of every icon's paths, rectangles and circles are read
- **THEN** all of them lie between 2 and 22 on both axes

#### Scenario: One stroke, one colour
- **WHEN** any icon is built
- **THEN** its strokes use the current text colour and one stroke width, it has no gradient, filter or image element, and at most one filled accent

### Requirement: Icons shown with items
Inventory cells, equipment slots, vendor entries and the item tooltip SHALL show the item's icon, coloured by the item's tier colour. The tier SHALL still be readable without colour.

#### Scenario: Inventory cell shows the icon
- **WHEN** a bag holds a Rebar Pole-Cannon of tier 3
- **THEN** its cell contains that base's icon and the cell's label still names the item and its tier in words

#### Scenario: Icons are decorative
- **WHEN** an icon is shown next to an item
- **THEN** it is hidden from assistive technology and cannot take keyboard focus

#### Scenario: No per-frame work
- **WHEN** the interface state updates 300 times without the bag changing
- **THEN** the number of elements in the inventory does not change

### Requirement: Review sheet
The debug view SHALL offer a sheet that lists every icon with its item name at 24, 48 and 96 pixels, so the set can be reviewed as a whole.

#### Scenario: Sheet lists the whole set
- **WHEN** the review sheet is opened
- **THEN** it shows one row per icon of the set, each with its name and three sizes
