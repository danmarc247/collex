# interface-glyphs Specification

## Purpose

Give stations, maps and actions a consistent icon language at small sizes. Keep the serif title in play.

## Requirements

### Requirement: Drawing language
Every glyph SHALL follow the language of `item-icons`: a 24 by 24 grid with the drawing inside 2 to 22 (the wordmark: 144 by 24, inside 2 to 142 and 2 to 22), one stroke weight of 1.25 in `currentColor`, square caps, miter joins, no gradient, filter, shadow or image element, and at most one solid accent. Glyphs SHALL be built with `createElementNS`, be `aria-hidden` and not focusable.

#### Scenario: Live area
- **WHEN** the coordinates of every glyph's paths and circles are read
- **THEN** all of them lie between 2 and 22 on both axes (the wordmark: 2 to 142 by 2 to 22)

#### Scenario: One stroke, one accent
- **WHEN** any glyph is built
- **THEN** it has one stroke width, no gradient, filter or image, and at most one filled accent

#### Scenario: Decorative
- **WHEN** a glyph is placed next to a visible label
- **THEN** it has `aria-hidden="true"` and `focusable="false"`

### Requirement: Title mark
The title screen SHALL show an original vector symbol on the 24 grid in place of the `.wave-glyph` decoration. The title heading SHALL keep its text "COLLEX" for assistive technology.

#### Scenario: Symbol on the title
- **WHEN** the title screen is shown
- **THEN** it contains the symbol as an `aria-hidden` SVG, the `.wave-glyph` element is absent, and the heading's text content is "COLLEX"

### Requirement: Wordmark
There SHALL be a wordmark "COLLEX" of straight segments on a 6-unit letter grid (letters 4 units wide, 2 units apart, 6 letters, 144 units wide) with one horizontal glitch cut 1 unit tall through the letters at y = 14 and an offset of 2 units for the upper part. It SHALL be available in the review sheet and SHALL NOT replace the Bodoni `.logo` text.

#### Scenario: Wordmark geometry
- **WHEN** the wordmark data is read
- **THEN** its viewBox is `0 0 144 24`, it has 6 letter groups, and every letter's x range is within its own 4-unit cell

#### Scenario: Glitch cut
- **WHEN** the wordmark is built
- **THEN** exactly one cut exists, at y = 14 with a 1-unit gap and a 2-unit horizontal offset of the upper part

### Requirement: Station glyphs
There SHALL be one glyph for each station kind in `STATION_KINDS`, 8 in all. Each station panel SHALL show its glyph at 24 px in its header, and the minimap and atlas legends SHALL show it at 16 px next to the station name from `stationName(kind)`.

#### Scenario: One per kind
- **WHEN** the glyph of each of the 8 station kinds is requested
- **THEN** each gets its own glyph, and no two have the same path data

#### Scenario: Panel header
- **WHEN** the merchant station panel opens
- **THEN** its header contains the merchant glyph at 24 px and the title "QUARTERMASTER-09 // SUPPLY" is unchanged

#### Scenario: New station kind
- **WHEN** a station kind without a glyph is requested
- **THEN** a generic station glyph is returned, nothing throws, and a unit test lists the missing kind

### Requirement: Map glyphs
There SHALL be six map glyphs: `player`, `exit`, `station`, `boss`, `cache`, `unexplored`. The `unexplored` glyph SHALL be drawn dashed. The minimap and atlas legends SHALL draw them from the same path data as the radar, so the legend and the map never differ. Each map glyph SHALL be told apart from the others by outline alone.

#### Scenario: Legend matches the radar
- **WHEN** the minimap legend and the radar's marker for `exit` are read
- **THEN** both use the same path data of the `exit` glyph

#### Scenario: Distinct outlines
- **WHEN** the six map glyphs are rasterised at 16 px in one colour
- **THEN** every pair differs in at least 12 percent of its ink pixels

#### Scenario: Unexplored is dashed
- **WHEN** the `unexplored` glyph is built
- **THEN** its stroke uses a dash array and it has no accent

### Requirement: Hotbar glyphs
The hotbar SHALL show a glyph in each slot beside its key: `attack`, `dodge`, `stim`, `gear`. A slot's state SHALL be shown by one of the state glyphs `ready`, `cooling`, `empty` in its corner in addition to the existing dimming, so state does not rely on colour. The slot's accessible name SHALL keep its text label.

#### Scenario: Recharging stim slot
- **WHEN** the injector is cooling down
- **THEN** the stim slot shows the `cooling` state glyph, keeps the `hb-dim` class, and its accessible name still contains "STIM"

#### Scenario: Dodge cooling
- **WHEN** the dodge is not ready
- **THEN** the dodge slot shows the `cooling` state glyph, and shows `ready` again when the dodge is ready

#### Scenario: Compact layout
- **WHEN** the HUD is compact (`hud-viewport-scale`)
- **THEN** the slot shows key and glyph without the text label

### Requirement: Legible redraws at 24 px
The seven icons listed in the reference SHALL be redrawn so that, rasterised at 24 px in one colour on transparent, ink covers between 8 and 30 percent of the 24 by 24 cell and the longer bounding-box side is at least 16 units. Icons of the same weapon class SHALL differ in at least 12 percent of their ink pixels. Every redraw SHALL still pass the `item-icons` rules (live area, one stroke, at most one accent).

#### Scenario: Ink coverage
- **WHEN** each of the 7 redrawn icons is rasterised at 24 px
- **THEN** its ink coverage is between 8 and 30 percent and its longer side is at least 16 units

#### Scenario: Siblings differ
- **WHEN** the two shotgun icons are rasterised at 24 px, and the two rifle icons likewise
- **THEN** each pair differs in at least 12 percent of its ink pixels

#### Scenario: Old rules hold
- **WHEN** the `item-icons` unit tests run
- **THEN** they pass without being changed

#### Reference: Legible redraws at 24 px

Redrawn icons: `pneumatic_shotgun`, `slurry_shotgun`, `telephoto_rifle`, `longlens_rifle`, `cable_truncheon`, `steel_toe_treads` and `prop_brick`.

### Requirement: Review sheet
The debug view SHALL offer a "GLYPHS" sheet listing every glyph of this change (1 symbol, 1 wordmark, 8 station, 6 map, 7 hotbar, 7 redrawn item icons: 30 rows) with its name at 24, 48 and 96 px on pure black.

#### Scenario: Sheet lists everything
- **WHEN** the GLYPHS tab is opened
- **THEN** it has 30 rows, each with its name and three sizes

#### Scenario: No requests
- **WHEN** the GLYPHS tab is opened and every glyph has been built
- **THEN** no network request was made by the tab
