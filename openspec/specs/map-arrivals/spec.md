# map-arrivals Specification

## Purpose

Define the camera move, the orbital glitch and the hidden HUD when the player enters a map, including reduced-motion behaviour.

## Requirements

### Requirement: Map arrivals
Live travel SHALL reveal the destination with an eased camera move and fading orbital glitch.

#### Scenario: Opening
- **WHEN** Zone 0 opens
- **THEN** the camera makes a 360 degree orbit in three seconds and settles at gameplay zoom

#### Scenario: Travel
- **WHEN** a map finishes loading
- **THEN** a varied glitch accompanies the sweep and hubs finish much faster than regular zones

#### Scenario: Motion preferences
- **WHEN** reduced motion or test mode is active
- **THEN** arrivals snap into position without a sweep or glitch

### Requirement: HUD during an arrival
Gameplay UI SHALL stay hidden for the first 75 percent of a camera arrival and fade in smoothly over the remainder.

#### Scenario: Orbit
- **WHEN** a map entry circles the player
- **THEN** gameplay labels, controls and reticle are hidden until the final quarter and fully visible when the camera settles

#### Scenario: Bypass
- **WHEN** no camera sweep runs or a modal needs input
- **THEN** the interface is immediately available
