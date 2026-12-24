## ADDED Requirements

### Requirement: Settings reach the last places
The sound of the Collapse SHALL follow the volume settings and *Mute*. The dioramas and floating signs of the outposts SHALL stand still with *Reduced motion*.

#### Scenario: Collapse at volume zero
- **WHEN** the Collapse runs with effects or master volume at 0, or muted
- **THEN** it makes no sound

#### Scenario: Diorama and signs with Reduced motion
- **WHEN** an outpost is shown with *Reduced motion* on
- **THEN** its diorama does not turn and its signs do not bob
