## ADDED Requirements
### Requirement: First outpost guidance
The hub SHALL distinguish speakers from ambient crew and guide only new characters arriving from Zone 0.

#### Scenario: Speakers
- **WHEN** a crew nameplate appears
- **THEN** only conversational crew display a talk cue

#### Scenario: Introduction
- **WHEN** a new character reaches Outpost-04 from Zone 0
- **THEN** a beam guides them to Kroll and then Pell and clears after both greetings

#### Scenario: Bypass
- **WHEN** a player loads a save, enters directly or leaves without following the beams
- **THEN** the guidance stays off
