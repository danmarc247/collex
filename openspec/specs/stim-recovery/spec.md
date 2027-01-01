# stim-recovery Specification

## Purpose

Make the injector reusable on a cooldown and restore a small amount of health over time.

## Requirements

### Requirement: Reusable injector
The living player SHALL be able to inject a helpful stim without stock and wait 15 seconds of play before the next dose. The dock SHALL show remaining time.

#### Scenario: Injured with an empty bag
- **WHEN** an injured player uses a ready stim with no stock
- **THEN** the dose heals and another dose is unavailable for 900 steps

#### Scenario: Full health without poison
- **WHEN** a healthy player tries a stim
- **THEN** the injector stays ready

### Requirement: Slow recovery
A living player SHALL regenerate one percent of maximum health every five seconds of play, respecting healing modifiers and maximum health.

#### Scenario: Slow recovery tick
- **WHEN** an injured player completes 300 steps
- **THEN** base recovery restores one percent without reviving dead characters
