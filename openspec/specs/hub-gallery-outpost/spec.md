# hub-gallery-outpost Specification

## Purpose

Provide a safe Sector III outpost with terminals and routes into the Gallery Zones.

## Requirements

### Requirement: Hub Gallery Outpost Initialization
The simulation SHALL define `hub_gallery` as a safe outpost hub with its terminals and portal anchors to the three gallery zones. The terminals mark where the stations stand: services SHALL run through the outpost stations and travel through the gate.

#### Scenario: Hub gallery initializes with safe zones and portal anchors
- **GIVEN** the simulation is started with `scene = 'hub_gallery'` and `seed = 42`
- **WHEN** the loaded level is inspected
- **THEN** it is the map of `hub_gallery`
- **AND** it holds no enemy, and its seven stations can be used
