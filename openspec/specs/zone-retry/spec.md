# zone-retry Specification

## Purpose

Let the player retry in the current Zone or return to the hub while keeping the first Zone familiar.

## Requirements

### Requirement: Retry or return
The death menu SHALL offer a retry of the current campaign floor and an outpost return. T and the outpost button SHALL return a playing character from a campaign zone.

#### Scenario: Retry a campaign floor
- **WHEN** a player retries a failed floor
- **THEN** the same floor starts again with health restored and the cost charged once

#### Scenario: Leave voluntarily
- **WHEN** an active player uses T or the return button
- **THEN** the player returns to the current sector hub

### Requirement: Familiar first Zone
New runs of Corroded Noir SHALL use the same three layouts while later generated zones retain their per-run floor seeds.

#### Scenario: Replay the first Zone
- **WHEN** another character starts Corroded Noir
- **THEN** the first floor has the same layout
