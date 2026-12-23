# arrival-hud Specification

## Purpose

Keep the destination visible during camera arrivals and restore the gameplay HUD as the camera settles.

## Requirements

### Requirement: Cinematic entry
Gameplay UI SHALL stay hidden for the first 75 percent of a camera arrival and fade in smoothly over the remainder.

#### Scenario: Orbit
- **WHEN** a map entry circles the player
- **THEN** gameplay labels, controls and reticle are hidden until the final quarter and fully visible when the camera settles

#### Scenario: Bypass
- **WHEN** no camera sweep runs or a modal needs input
- **THEN** the interface is immediately available
