# hub-gallery-outpost Specification

## Purpose

Provide a safe Sector III outpost with terminals and routes into the Gallery Zones.

## Requirements

### Requirement: Hub Gallery Outpost Initialization
The simulation SHALL define `hub_gallery` as a safe outpost hub containing re-arming stations, lore telemetry terminals, and bi-directional portal anchors to the three gallery zones.

#### Scenario: Hub gallery initializes with safe zones and portal anchors
- **GIVEN** the simulation is started with `scene = 'hub_gallery'` and `seed = 42`
- **WHEN** `snapshot().player.currentZone` is inspected
- **THEN** `currentZone` equals `'hub_gallery'`
- **AND** enemy spawn directors are inactive while safe terminals are active
