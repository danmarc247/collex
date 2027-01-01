# surface-harmony Specification

## Purpose

Keep surfaces and figures within their local palette while preserving the contrast of combat and loot signals.

## Requirements

### Requirement: Props belong to their Zone
Furniture, fixtures, rubble and landmarks SHALL take their surfaces from the material palette of the Zone they stand in. Warnings, hazards and loot keep their fixed colours.

#### Scenario: White Zones
- **WHEN** the props of white_void, schematic_vellum, frost_monolith and Outpost IV are read
- **THEN** no large surface is rust, brown or orange, and their mean brightness lies within the range of the Zone's palette

#### Scenario: Every Zone has a palette
- **WHEN** the tilesets are listed
- **THEN** each has one palette with base, second, metal, accent and light

### Requirement: Neon lights its surroundings
A neon fixture SHALL have a dark housing and SHALL colour the wall or floor next to it in its own hue. A Zone SHALL use at most two neon hues.

#### Scenario: Hues of a Zone
- **WHEN** the neon fixtures of a Zone are listed
- **THEN** they use at most two hues and both are in the Zone's palette

### Requirement: Signals stay on top
Attack warnings and loot colours SHALL stay the most saturated surfaces on screen in every Zone.

#### Scenario: Warning on a neon floor
- **WHEN** an attack warning lies in the light of a neon fixture
- **THEN** it keeps the contrast the readability tests ask for

### Requirement: Figures stay in the palette of their Sector
Every surface colour of an enemy SHALL lie close to a colour of the palettes of the Zones it lives in. It SHALL have at most one accent hue, on at most a twentieth of its surface, less saturated than an attack warning or loot. Textures SHALL change brightness, roughness and relief, not hue.

#### Scenario: Colours of a body
- **WHEN** the surface colours of every enemy body are compared with the palettes of its Sector
- **THEN** each neutral colour lies near a palette colour and all accents share one hue of that palette

#### Scenario: Zones keep their own look
- **WHEN** pictures of all Zones before and after a change of surfaces or light are compared
- **THEN** the mean colour of each Zone stays near its former one and no two Zones have moved closer together by more than a tenth of their distance

### Requirement: One main palette
The main palette SHALL be the palettes of all Zones taken together, without colours of its own. What is met in every Zone SHALL keep to it. Warnings, loot and the player's focus colour SHALL be a separate set.

#### Scenario: Main palette
- **WHEN** the main palette is compared with the palettes of the Zones
- **THEN** it holds each of their colours and no other

### Requirement: Grey material, coloured light
Grey floors outside Sector II SHALL look grey. The main light of a dark Zone there SHALL be neutral or carry a hue of its palette, not the sodium lamp of the foundry.

#### Scenario: No brown floor
- **WHEN** the main light of a dark Zone outside Sector II falls on neutral grey
- **THEN** the grey does not turn yellow or brown

### Requirement: Objects keep to the colours of their Zone
Every piece of furniture and every landmark SHALL stay within the saturation and brightness of the palette of each Zone in which it stands. Painted accents SHALL cover at most 7 % of it. The warning red SHALL be only on what explodes. Wear SHALL take the metal of the Zone, and wood grain SHALL appear only in Sector II.

#### Scenario: Saturation of an object
- **WHEN** a shipped object is read in the colours of each of its Zones
- **THEN** its material is no stronger than the material of that palette, and no part of it is stronger than the accent

#### Scenario: Wear has the colour of the Zone
- **WHEN** rubbed edges and old print are drawn in a dark Zone
- **THEN** they have the hue of the metal of that Zone

#### Scenario: Wood stays in Sector II
- **WHEN** a cable drum stands outside Sector II
- **THEN** it shows no wood grain

### Requirement: Objects share one finish
Furniture and landmarks SHALL take relief, roughness and value from one shared sheet, chosen by their material: rubber, painted metal, bare metal or concrete. Narrow edges SHALL be rubbed. Without the sheet they SHALL keep their plain finishes. It SHALL add no draw call.

#### Scenario: Grain per material
- **WHEN** a model file is read
- **THEN** each finish gets the grain of its material, and glass and lamps get none

#### Scenario: Worn edges
- **WHEN** a plate has a narrow bevel
- **THEN** the bevel is worn and the broad faces are not
