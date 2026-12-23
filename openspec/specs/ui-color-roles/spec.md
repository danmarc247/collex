# ui-color-roles Specification

## Purpose

Assign consistent colours to interface roles so that status, rarity and actions remain distinguishable.

## Requirements

### Requirement: Colour roles in both skins
The interface SHALL take its colours from named roles for surfaces, lines, ink, accents, rarity and status. Industrial Noir and High-Contrast Telemetry SHALL each define every role. Canvas drawing, the debug menu and the notice shown before a skin loads MAY use fixed colours.

#### Scenario: Every role has both values
- **WHEN** the two built-in skins are compared
- **THEN** each colour role of one is also defined in the other

#### Scenario: Direct colours are rejected
- **WHEN** an interface style contains `color: #18e0d0`
- **THEN** the colour check names the file and the value

#### Scenario: Panels follow the skin
- **WHEN** the skin changes to High-Contrast Telemetry while a panel is open
- **THEN** its text and lines take the colours of that skin

### Requirement: One rarity palette
The default skin SHALL show the six item tiers in the same colours as loot in the world. In both skins the six colours SHALL differ from each other, and Legendary SHALL differ from the warning colour.

#### Scenario: Bag and world agree
- **WHEN** an item of each tier is shown in the interface under Industrial Noir
- **THEN** its colour equals the colour of that tier in `TIER_COLORS`

### Requirement: Readable text colours
Ink, accent, rarity and status colours SHALL reach a contrast of 4.5 to 1 on the base and raised surfaces in Industrial Noir, and 7 to 1 in High-Contrast Telemetry.

#### Scenario: Contrast of both skins
- **WHEN** the contrast of each text role is computed on the base and raised surfaces
- **THEN** it reaches the minimum of its skin

### Requirement: Serif and glitch signature
The title, loader, Zone reveal and safety notice SHALL use the Bodoni Moda serif in both skins. Other interface text SHALL use Inter, and readings and codes IBM Plex Mono. The loader and travel glitch SHALL keep their crimson and cyan split. Only the settings for reduced motion and reduced flashing SHALL calm the glitch effects.

#### Scenario: Signature in both skins
- **WHEN** the title is shown in Industrial Noir and in High-Contrast Telemetry
- **THEN** its logo uses the serif in both

#### Scenario: Colour split of the glitch
- **WHEN** the glitch of the loader is drawn
- **THEN** crimson and cyan lines are part of it
