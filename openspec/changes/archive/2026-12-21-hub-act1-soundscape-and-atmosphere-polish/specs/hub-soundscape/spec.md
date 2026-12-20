# hub-soundscape Specification

## ADDED Requirements

### Requirement: Zone-Weighted Spatial Ambience
The audio engine SHALL provide smooth crossfading spatial audio emitters tied to K-04's position within Outpost-04, including the central rotunda generator hum, skylight rain patter, flooded cyan conduit water trickle, Gaffer bench electrical hum, and Eastern Warp Gate low harmonic resonance.

#### Scenario: Crossfade near rotunda generator
- **WHEN** K-04 moves within 5 meters of the central rotunda generator
- **THEN** the generator hum gain increases smoothly to maximum volume while other zone ambiences attenuate according to distance weighting

#### Scenario: Rain patter under skylight
- **WHEN** K-04 positions under the skylight zone
- **THEN** the skylight rain patter emitter becomes prominent with ambient reverb

### Requirement: Light-Audio Flicker Coupling
The system SHALL synchronize flickering hub light fixtures and signs with micro-buzz and ballast click audio cues driven by `flicker.ts`.

#### Scenario: Ballast click on light toggle
- **WHEN** a hub fluorescent tube or sign undergoes a flicker dropout or ignition event via `flicker.ts`
- **THEN** a synchronized ballast click and micro-buzz sound cue plays instantly

#### Scenario: Continuous flicker buzz attenuation
- **WHEN** a light fixture remains in an active flicker state
- **THEN** a low-level electrical ballast buzz plays proportional to the fixture flicker intensity

### Requirement: Station & UI Foley Polish
The audio system SHALL generate crisp tactile mechanical relays, terminal clicks, locker latches, and calibration servo cues using pure filtered noise and foley without harsh synth blips.

#### Scenario: Terminal click feedback
- **WHEN** the player interacts with a station terminal or menu button
- **THEN** a crisp mechanical tactile click audio cue plays within 10ms of input

#### Scenario: Locker latch mechanical actuation
- **WHEN** a storage locker or hatch mechanism is triggered
- **THEN** a distinct mechanical latch and servo release sound plays

### Requirement: Conversation & Overlay Ducking
The audio master bus SHALL perform smooth gain ducking of `-6 dB` over `200 ms` when opening Ink conversations or station modal panels, and smoothly restore gain upon closure.

#### Scenario: Ducking on conversation start
- **WHEN** an Ink conversation or station modal panel opens
- **THEN** ambient and background audio master gain decreases by 6 dB over a 200 ms transition window

#### Scenario: Gain restoration on panel close
- **WHEN** the Ink conversation or station modal panel closes
- **THEN** master audio gain restores to its prior level over a 200 ms window

### Requirement: Headless Test and WebAudio Safety
The audio manager SHALL support safe WebAudio context unlocking and complete mute/mock parity when running under headless `?test=1` mode.

#### Scenario: Headless test mute parity
- **WHEN** the game boots with `?test=1`
- **THEN** all audio emitters remain silent without throwing WebAudio initialization errors
