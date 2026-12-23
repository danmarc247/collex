# tileset-key-light Specification

## Purpose

Give each tileset a distinct key light that preserves the visibility of combat warnings.

## Requirements

### Requirement: Key light per tileset
The key light of a dark tileset SHALL be the sodium lamp mixed 18% towards the tileset's primary accent at full strength, unless the tileset names its own colour, share and strength. Triptych Monolith, Polarized Prism, Synaptic Cortex and Outpost V SHALL name their own. White tilesets SHALL keep their neutral white key.

#### Scenario: Own light on near-black floors
- **WHEN** the key light is created for triptych_monolith, synaptic_cortex and hub_collapse
- **THEN** its red and blue channels differ by less than a third of the difference in the sodium lamp

#### Scenario: Ruby light
- **WHEN** the key light is created for polarized_prism
- **THEN** its red channel is at least twice its green and its blue channel

#### Scenario: Other tilesets are unchanged
- **WHEN** the key light is created for every other dark tileset except bloom_gallery
- **THEN** its colour is the sodium lamp mixed 18% towards the primary accent and its strength is 3.55

### Requirement: Warnings stay readable
The outline of an attack warning SHALL keep a contrast of at least 3 to 1 against the lit floor of each tileset that names its own light.

#### Scenario: Warning on a relit floor
- **WHEN** a circle, small circle, cone and lane appear on the measured floor colours of the changed tilesets
- **THEN** each outline reaches at least 3 to 1
