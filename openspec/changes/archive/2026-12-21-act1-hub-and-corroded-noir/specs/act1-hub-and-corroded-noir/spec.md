## ADDED Requirements

### Requirement: Corroded Noir Field Encounters (Call-Boxes & Sump Mechanic)
Zone 1 (`corroded_noir`) SHALL support deterministic wall intercom call-boxes and a non-hostile sump-pump mechanic behind a locked grate, driven by pure fixed-step (`1/60 s`) simulation using `yuka`, `@yantra-core/sutra`, and `tracery-grammar`.

#### Scenario: Wall intercom rings on proximity and plays a deterministic 3-line transmission
- **WHEN** K-04 moves within `4.5 m` of an idle wall intercom in `corroded_noir`
- **THEN** the intercom transitions from `idle` to `ringing`
- **AND** interacting with it transitions to `answered` and emits 3 deterministic hard sci-fi transmission lines identical for the same seed.

#### Scenario: Sump-pump mechanic rewards non-hostile patience with a Cipher Key
- **WHEN** K-04 stands within `3.5 m` of the sump-pump mechanic for `180` simulation steps (`3.0 s`) without attacking
- **THEN** the mechanic transitions from `guarded` to `trusted_trade` and unlocks a one-time `cipher_key` reward
- **AND** attacking near the grate resets the patience timer immediately.

### Requirement: Outpost-04 Hub I Three-Operator Triad in Ink
Sector I (`story/act1.ink` and `story/vendors.ink`) SHALL include Dr. Maren Solis (`optics_tech`) and Vesper Kroll (`telemetry_archivist`) alongside Pell Hargreave (`merchant`), with `trust_solis` and `trust_kroll` state variables and zero film-set or early unreality terms.

#### Scenario: Story compiles cleanly with Solis and Kroll Sector I chapters and greetings
- **WHEN** `npm run story:build` compiles `story/collex.ink`
- **THEN** `public/story/collex.json` contains playable knots for Kroll's Zone 1 briefing, Solis's calibration debrief, `greet_solis`, and `greet_kroll`
- **AND** every Sector I line contains zero forbidden film-set terms (`greenroom`, `director`, `soundstage`, `movie`).

### Requirement: Playable Shift Cycle 01 First-Hub Intro
Entering Outpost-04 Hub I on a fresh run SHALL progress deterministically through `arrival_lift` → `kroll_briefing` → `gear_draw` → `gate_deploy` → `complete`, and SHALL skip immediately when `testMode` is enabled.

#### Scenario: Fresh run completes Shift Cycle 01 in order and test mode skips cleanly
- **WHEN** a fresh Shift Cycle 01 controller receives `arrived`, `talked_kroll`, `equipped_or_drawn`, and `entered_gate` events
- **THEN** it advances through each beat in order to `complete`
- **AND** when created with `{ skipIntro: true }` it starts immediately in `complete`.
