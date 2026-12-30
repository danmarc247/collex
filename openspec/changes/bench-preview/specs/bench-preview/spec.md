## ADDED Requirements

### Requirement: Deterministic workshop experiments
When a preview is cancelled, Collex SHALL leave the item, random stream and wallet unchanged.

#### Scenario: Cancelling a preview
- **WHEN** cancelling a preview
- **THEN** the game shall leave the item, random stream and wallet unchanged

### Requirement: Deterministic transfer
The game SHALL enforce the stated costs, one imprint per item and one protected slot during rerolls.

#### Scenario: Deterministic transfer in play
- **WHEN** a player extracts, imprints, protects and rerolls another affix
- **THEN** only the donor is destroyed, the imprint survives and duplicate confirmation spends nothing

### Requirement: Overclock risk
The game SHALL show benefit and drawback before spending a Cipher Key.

#### Scenario: Overclock risk in play
- **WHEN** an eligible player confirms overclock
- **THEN** one key is consumed and the paired benefit and penalty persist together

### Requirement: Reroll guarantee
The game SHALL offer three distinct eligible choices after five rejected paid rolls, or the whole smaller legal pool.

#### Scenario: Reroll guarantee in play
- **WHEN** a player reloads after the fifth rejection
- **THEN** the same options remain without a sixth charge or a way to reroll by reloading
