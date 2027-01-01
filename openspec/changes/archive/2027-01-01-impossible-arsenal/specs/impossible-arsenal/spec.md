# impossible-arsenal Specification

## Purpose

The best finds are recognised by their shape: the higher the tier, the less the thing could exist.

## ADDED Requirements

### Requirement: Own models for the two highest tiers
Each of the five weapon classes SHALL have at least two Legendary and two Artifact models. An item SHALL always show the same model, also after saving and loading. Hand, floor, inventory and inspection SHALL show the same one.

#### Scenario: Same item, same model
- **WHEN** a Legendary rifle is dropped, looked at, equipped, saved and loaded
- **THEN** the same model appears each time

#### Scenario: Unique outlines
- **WHEN** the outlines of all twenty weapons are compared at game size
- **THEN** no two cover each other by more than 80 %

### Requirement: Stranger with each tier
Legendary models SHALL contain one physically impossible part. Artifact models SHALL contain at least three and move in at least two places. Tiers 1 to 4 SHALL contain none. No model SHALL read as a joke, a toy, an everyday tool or a medieval weapon.

#### Scenario: Three steps side by side
- **WHEN** an Epic, a Legendary and an Artifact weapon of one class stand side by side
- **THEN** the order can be told from the shape alone, without colour or label

### Requirement: Armour changes the outline
Legendary and Artifact armour SHALL visibly change the outline of the hero at the usual game distance, and SHALL NOT pass through the body by more than 2 cm in any movement clip.

#### Scenario: Running and dodging
- **WHEN** the hero runs, dodges, attacks and falls with each set
- **THEN** no part passes through body or floor by more than 2 cm

### Requirement: Handling stays the same
The new models SHALL NOT change reach, timing, grip, muzzle position, damage or drop chances. Attack marks SHALL stay readable beside them.

#### Scenario: Same run
- **WHEN** the same inputs are played with a class model and with a new model
- **THEN** both runs end in the same state

### Requirement: Loaded without a hitch
Models SHALL load only when needed. Equipping or dropping one SHALL NOT cause a frame longer than 33 ms on the `mid` tier. With Reduced motion their parts SHALL stand still.

#### Scenario: Equip in a fight
- **WHEN** an Artifact weapon is equipped during a fight
- **THEN** the class model is shown until the new one is ready, and no frame is longer than 33 ms
