# tension-audio Specification

## Purpose

Sounds that tell the player when danger rises, without repeating themselves or replacing what is on screen.

## Requirements

### Requirement: Rate-limit escalation and announce boss changes
The game SHALL use existing cues and volume controls for upward tension transitions and boss phases.

#### Scenario: Fluctuating tension
- **WHEN** the band rises, falls and rises again within 1200 simulation ticks
- **THEN** only the first rise sounds and a new rise at or after 1200 ticks can sound again

#### Scenario: Boss arrival and phase
- **WHEN** a boss telegraph leads into phase one and then phase two
- **THEN** arrival and phase two each sound once, independently of the ordinary escalation cooldown

#### Scenario: Muted effects
- **WHEN** effects volume is zero during a transition
- **THEN** no cue is audible
