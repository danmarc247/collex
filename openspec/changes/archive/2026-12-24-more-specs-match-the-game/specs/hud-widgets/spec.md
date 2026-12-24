## MODIFIED Requirements

### Requirement: Unified Single-Bar Action and 4-Skill Dock
The HUD SHALL render core combat actions (`LMB`, `RMB`, `SPC`), the 4 configurable skill slots (`1`–`4`), Stim (`Q`), and compact inventory/skill-loadout utility buttons (`I`, `K`) inside a single horizontal dock in `zone-bc` with an integrated top vitals rail. `LMB` SHALL name the equipped weapon class (SONIC, BATON, CANNON, RIFLE or LIGHT, and UNARMED without a weapon). A click on `Q`, `I` or `K` SHALL act as the key does. `SPC` SHALL dim while energy is below the cost of a dodge or the dodge cools down. The badge on `I` SHALL show the number of carried items only when it is above 0. The skill slots are specified in `item-skill-bar`.

#### Scenario: Core actions and 4 configurable skills share one horizontal row
- **WHEN** the HUD mounts in playing mode
- **THEN** all core action slots, skill slots `0..3`, stim slot, and `[I]`/`[K]` utility buttons render inside one `.action-dock` container in `zone-bc` with total dock height `<= 68px` at standard desktop scale before high-resolution zoom

#### Scenario: Weapon name

- **WHEN** a shotgun is equipped
- **THEN** the first slot reads CANNON

#### Scenario: Low energy

- **WHEN** energy is one below the cost of a dodge
- **THEN** the dodge slot is dimmed

#### Scenario: Empty bag

- **WHEN** the player carries no items
- **THEN** the badge on `I` is hidden

#### Scenario: Skill slot displays cooldown, energy insufficiency, and empty-slot configurator trigger
- **WHEN** a configurable skill slot has `energyCost` greater than current player energy
- **THEN** the slot sets `data-insufficient-energy="true"` and displays its energy cost badge
- **AND** clicking an empty skill slot invokes the Skill Loadout Configurator intent (`toggleSkillLoadout`)
