## ADDED Requirements

### Requirement: Key hints follow the bindings

Every HUD text and key mark that names a key of an action or a panel SHALL show the key that is bound now, by default the first one of the action. It SHALL change without a reload. A panel whose key has been bound to an action SHALL show no key. Mouse gestures, Escape in panels and debug keys are fixed and MAY be written out.

#### Scenario: Rebound action

- **WHEN** `dodge` is bound to `KeyV`
- **THEN** the hint strip says "V dodge" and the dodge tile of the skill loadout shows V

#### Scenario: Panel key taken

- **WHEN** `inventory` is bound to `KeyM`
- **THEN** the title of the minimap says "Click for the tactical map" and names no key
