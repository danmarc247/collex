# Specification: Dynamic Loop Music System

## ADDED Requirements

### Requirement: Zero Placeholder Music Invariant
The music engine SHALL enforce a strict zero placeholder music invariant. If no audio loop manifest is registered or the manifest contains zero loops, the `MusicLoopDriver` MUST operate as a zero-overhead silent no-op without initiating network requests, audio context allocations, or synthesized fallback tones.

#### Scenario: Silent initialization with empty manifest
- **WHEN** the game boots with an empty or missing music loop manifest
- **THEN** the music driver initializes cleanly without network errors, 404s, or synthesized audio output.

#### Scenario: Zero runtime overhead when disabled
- **WHEN** the music system runs with zero registered loops during active gameplay simulation steps
- **THEN** zero audio nodes are allocated and update tick overhead is negligible.

---

### Requirement: Scalable Declarative Loop Manifest Schema
The system SHALL ingest and validate audio loop configurations using a Zod-validated declarative manifest located at `public/assets/music/manifest.json`, supporting dozens to hundreds of tracks across multiple installments, hubs, zones, and boss phases.

#### Scenario: Valid manifest parsing
- **WHEN** a valid JSON manifest containing multiple loop definitions across installments and tension ranges is loaded
- **THEN** the parser successfully validates all fields including BPM, bars, layer roles, and LUFS trims.

#### Scenario: Malformed manifest rejection
- **WHEN** a manifest containing invalid schema types or missing required fields is provided
- **THEN** Zod validation fails cleanly with descriptive parsing errors and falls back to a safe no-op state.

---

### Requirement: Hybrid Vertical Layering and Horizontal Crossfading
The `MusicLoopDriver` SHALL provide phase-locked vertical stem layering driven by continuous zone tension and quantized horizontal transitions with weighted non-repeating loop pool rotation.

#### Scenario: Phase-locked vertical layer crossfade
- **WHEN** zone tension shifts between floors or combat intensity changes
- **THEN** active vertical stems adjust their gain smoothly using equal-power curves while remaining locked to the shared transport clock.

#### Scenario: Quantized horizontal transition
- **WHEN** a horizontal transition or boss arrival event is triggered
- **THEN** playback switches at the next musical beat, bar, or immediately for urgent boss arrivals using equal-power crossfading.

---

### Requirement: Memory-Bounded Streaming and Installment Eviction
The system SHALL integrate with the memory budget manager and stream queue to enforce decoded `AudioBuffer` LRU memory limits, active voice caps, predictive prefetching, and immediate Installment eviction.

#### Scenario: LRU memory budget enforcement
- **WHEN** decoded audio buffer memory usage exceeds the device tier limit (`32MB` to `64MB`)
- **THEN** least-recently-used audio buffers are evicted from memory.

#### Scenario: Predictive prefetching and installment cleanup
- **WHEN** floor clearance reaches or exceeds 75% or an Installment transition occurs
- **THEN** upcoming boss loops are prefetched and previous Installment buffers are immediately dereferenced.

---

### Requirement: Bus Mixing, Ducking, and Debug Atlas
The music system SHALL route all playback through a dedicated `musicBus` targeting `-18 LUFS` with master limiting, automatic dialog ducking, visibility pause, and a live Debug Atlas inspection overlay.

#### Scenario: Automatic dialog ducking
- **WHEN** an Ink conversation, cutscene, or modal is opened
- **THEN** the music bus automatically ducks by `-6 dB` smoothly.

#### Scenario: Debug Atlas and visibility handling
- **WHEN** the browser tab loses visibility or the debug inspector is toggled
- **THEN** playback pauses or fades gracefully, and the Debug Atlas displays live loop states, layer gains, and decoded RAM usage.
