# interface-decay Specification

## Purpose

Communicate rising decay through changes to the interface.

## Requirements

### Requirement: Decay value
Interface decay SHALL be a number from 0 to 1 computed each frame as the lesser of 1 and (friction divided by 100, times 0.6, plus the story share). The story share SHALL be the story progress (0 to 1) times 0.4. A debug override SHALL replace it until cleared.

#### Scenario: Friction only
- **WHEN** friction is 50 and the story has not begun
- **THEN** decay is 0.3

#### Scenario: Cap
- **WHEN** friction 100 (0.6) and a fully told story (0.4) are combined
- **THEN** decay is 1

#### Scenario: Override
- **WHEN** the debug view forces decay to 1
- **THEN** decay stays 1 until it is set back to automatic

### Requirement: Labels by decay
The HUD labels SHALL come from one function; the dock gives them on pointing and as accessible names. Decay below 0.35: INTEGRITY, STAMINA, RATING, ENTROPY. From 0.35 the same, but from 0.6 COHERENCE for health and SYNC for the rating. Above 0.8: CHASSIS COHERENCE, NEURAL LOAD, SYNC DRIFT, ENTROPY, and damage numbers get the prefix "Δ ". Values outside 0 to 1 and non-finite values SHALL be clamped to the range (NaN reads as 0).

#### Scenario: Clean interface
- **WHEN** decay is 0.2
- **THEN** the bars read INTEGRITY and STAMINA and the meters RATING and ENTROPY

#### Scenario: Mid decay
- **WHEN** decay is 0.65
- **THEN** health reads COHERENCE and the rating meter reads SYNC

#### Scenario: Leak
- **WHEN** decay is 0.85
- **THEN** health reads CHASSIS COHERENCE, energy NEURAL LOAD, the compliance meter SYNC DRIFT and a damage float reads "Δ " followed by the number

#### Scenario: Boundary
- **WHEN** decay is exactly 0.8
- **THEN** the mid labels apply, not the leak labels

### Requirement: Minimap marks
At decay above 0.8 the minimap SHALL replace dot shapes with text marks: [TGT] enemy, [PRIME] elite, [CACHE] drop, [NODE] station, [GATE] exit.

#### Scenario: Marks at high decay
- **WHEN** decay is 0.9 and an enemy is on the minimap
- **THEN** it is drawn as [TGT]

### Requirement: Decay overlay and stage attribute
The HUD root SHALL carry data-decay low (below 0.35), mid (0.35 to 0.8) or high (above 0.8). A scanline overlay SHALL switch on above 0.05 decay, add jitter above 0.5 and SHALL never jitter under reduced motion.

#### Scenario: Jitter off with reduced motion
- **WHEN** decay is 0.7 and reduced motion is on
- **THEN** the overlay is on and still, without jitter
