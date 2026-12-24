# save-recovery Specification

## Purpose

Protect each character’s saved progress and resume a floor without duplicating its rewards.

## Requirements

### Requirement: Rolling backups
For each operative slot the game SHALL keep the current save and two older copies. A copy SHALL be taken when the current save is at least 5 minutes of play older than the newest copy, and SHALL be taken only from a save that validates. Test mode SHALL write none of them.

#### Scenario: Copy after five minutes
- **WHEN** 5 minutes of play pass after the last copy and a save is written
- **THEN** the previous current save becomes the newest copy and the oldest copy is dropped

#### Scenario: Slots stay apart
- **WHEN** slot 2 is saved
- **THEN** the copies of slot 1 are unchanged

### Requirement: Copies belong to one character
Creating a character in a slot or deleting its character SHALL remove the copies and the resume point of that slot. A copy SHALL never be restored into another character.

#### Scenario: New character in a used slot
- **WHEN** a character with items in its bag is deleted, a new one is created in the same slot and its first save is damaged
- **THEN** no item of the deleted character appears in the new one

### Requirement: Recovery from an unreadable save
When the current save of a slot fails to validate, the game SHALL load the newest copy that validates and SHALL tell the player which save was restored. When no copy validates, the title screen SHALL offer to export the raw data or to start over, and SHALL NOT write to that slot until the player has chosen.

#### Scenario: Restore a copy
- **WHEN** the current save holds a level of 0 and a copy is valid
- **THEN** the copy is loaded and a message names its level and age

#### Scenario: Nothing readable
- **WHEN** the current save and both copies are invalid
- **THEN** the stored data is unchanged until the player chooses, and the export contains it

### Requirement: Save failures are visible
After two failed writes in a row the HUD SHALL show a warning that progress is not being saved, and SHALL remove it after the next successful write.

#### Scenario: Storage full
- **WHEN** two writes in a row fail
- **THEN** the warning is shown and the game keeps running

#### Scenario: Storage works again
- **WHEN** a write succeeds while the warning is shown
- **THEN** the warning disappears

### Requirement: Resume the last floor
When a save names an unfinished campaign Zone, selecting that character SHALL resume the saved floor directly with all its enemies back. The pause menu SHALL offer a return to the outpost. XP, items and currency already earned SHALL stay. A death and every ending of the finale SHALL clear the resume point. An unfinished prologue SHALL follow `prologue-onboarding` instead, which returns the player to the corridor start after death and reload.

#### Scenario: Resume
- **WHEN** a character left on floor 3 and the player chooses to resume
- **THEN** the character starts at the entrance of floor 3 with the same level, XP, bag and equipment, and every planned enemy of the floor is alive

#### Scenario: No resume after death
- **WHEN** the character died in the Zone
- **THEN** the character loads in the outpost

#### Scenario: No resume into the finale
- **WHEN** an ending was reached and the page is reloaded
- **THEN** the character loads in the outpost and no resume choice is shown

#### Scenario: Unfinished prologue
- **WHEN** the game is reloaded during the prologue
- **THEN** the character starts at the corridor start and no resume choice is shown

### Requirement: A floor pays once per Zone run
A Zone run SHALL last from entering a campaign Zone until the Zone is cleared; closing the game, dying and leaving for the outpost SHALL NOT end it. During a run each floor SHALL keep its seed. The save SHALL list, per floor, the enemies already killed and the containers already opened. When a floor restarts, these SHALL be there again but SHALL give no XP, items, currency or bounty progress. A new run SHALL start with a new seed and an empty list.

#### Scenario: Reload does not farm
- **WHEN** 40 enemies of a floor are killed, the game is closed, the floor is resumed and the same 40 are killed again
- **THEN** XP, currency and drops are the same as before the second fight

#### Scenario: The rest still pays
- **WHEN** an enemy not killed before the reload is killed after it
- **THEN** it gives its normal XP and drops

#### Scenario: Out and in again
- **WHEN** the player leaves an unfinished Zone for the outpost and enters it again
- **THEN** the floor has the same layout and the enemies already killed give nothing

#### Scenario: Next run
- **WHEN** a cleared Zone is entered again
- **THEN** the seed is new and every enemy pays

#### Scenario: Read with defaults
- **WHEN** a save with paid enemies, opened containers and a resume point is read and its missing fields are filled in
- **THEN** all three are still there

### Requirement: A slot is never overwritten by an older game
Every save of a slot SHALL store a revision that names the page that wrote it. A page SHALL replace the save only when it loaded that revision or wrote it itself, and only while the slot still belongs to the same character. Both checks SHALL be made in the same IndexedDB transaction as the write. Saves without a revision, from before 24 Dec 2026, SHALL load and be replaced as usual.

#### Scenario: Two tabs
- **WHEN** two tabs load the same character, one saves, and the other saves afterwards
- **THEN** the second save is refused, the stored save is the first one, and the title screen shows its level

#### Scenario: Replaced while waiting
- **WHEN** a character is deleted and a new one is created in its slot while a save still waits
- **THEN** the save is not written and the new character stays without a save

#### Scenario: Overlapping saves
- **WHEN** several saves are asked for before the first one is finished
- **THEN** each write is started at once and the last one asked for is the one that stays

### Requirement: One tab plays a character
Where the browser has `navigator.locks`, starting a character SHALL take a lock on its slot until the page closes. A tab that does not get the lock within 1.5 seconds SHALL save nothing while it waits. A tab that may not save, for this reason or because its save is older, SHALL show a notice that says so. Without `navigator.locks` the revision check alone SHALL apply.

#### Scenario: Same character in two tabs
- **WHEN** a character is started in a second tab while the first one plays it
- **THEN** the second tab shows the notice and saves nothing, and the first tab saves as before

#### Scenario: First tab closes
- **WHEN** the first tab closes without a newer save
- **THEN** the second tab saves and its notice disappears

#### Scenario: No lock manager
- **WHEN** the browser has no `navigator.locks` or refuses it
- **THEN** the character is saved as usual
