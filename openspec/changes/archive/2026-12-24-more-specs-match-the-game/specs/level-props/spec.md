## REMOVED Requirements

### Requirement: Breakable props have hit points
**Reason**: Every breakable prop breaks at the first hit since furniture became destructible (Collex-p5pw).
**Migration**: See "The first hit breaks a prop".

## ADDED Requirements

### Requirement: The first hit breaks a prop
Every breakable prop of a level SHALL become one entity that breaks at the first strike that deals 1 damage or more, whatever its kind. Other props SHALL take no damage.

#### Scenario: One hit breaks a crate
- **WHEN** a crate is struck for 1 damage
- **THEN** it breaks and a propBreak event with kind `crate#<index>` is emitted at its position

#### Scenario: Unbreakable stays
- **WHEN** a dumpster is struck
- **THEN** nothing happens to it
