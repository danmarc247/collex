# outpost-guidance Specification

## Purpose

Guide first-time visitors through the first two outposts and towards their next deployment.

## Requirements

### Requirement: First deployment guidance
Each of the first two outposts SHALL guide new characters to the gate after Pell.

#### Scenario: Gates
- **WHEN** Pell is greeted after the supervisor
- **THEN** the beam targets the current sector gate until departure

#### Scenario: Foundry
- **WHEN** a new character reaches Outpost II for the first time through the campaign
- **THEN** guidance visits Philippa, Pell and the gate without repeating on return or direct entry

### Requirement: First outpost guidance
The hub SHALL distinguish speakers from ambient crew and guide only new characters arriving from Zone 0.

#### Scenario: Speakers
- **WHEN** a crew nameplate appears
- **THEN** only conversational crew display a talk cue

#### Scenario: Introduction
- **WHEN** a new character reaches Outpost-04 from Zone 0
- **THEN** a beam guides them to Kroll, then Pell, then the Sector I gate

#### Scenario: Bypass
- **WHEN** a player loads a save, enters directly or leaves without following the beams
- **THEN** the guidance stays off

### Requirement: Spotlight on the next contact
The guidance beam SHALL be a stage light in the 3D scene that stands behind the person, never in front: a soft cone from above, a ring of light round the feet and sinking dust. It SHALL follow a walking person, else the operator at the desk, else the station.

#### Scenario: Person stays clear
- **WHEN** the light marks a person
- **THEN** the person is drawn in front of the cone, and walls nearer to the camera cover it

#### Scenario: Next contact
- **WHEN** the contact changes
- **THEN** the light goes out, moves while dark and comes up on the next one

#### Scenario: Contact out of view
- **WHEN** the contact is outside the picture
- **THEN** the highlighted name at the edge carries an arrow towards it

#### Scenario: Reduced motion
- **WHEN** Reduced motion is on
- **THEN** ring, shafts and dust stand still
