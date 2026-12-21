## ADDED Requirements

### Requirement: Save backup
A backup exported on the title screen SHALL hold the character list, the shared ledger, and the save and story of every character. Restoring it SHALL replace all characters. The file SHALL be checked before anything is written; a file that cannot be used SHALL be refused with the reason and SHALL change nothing. A game that is already loaded SHALL NOT continue with a restored character or save over it; starting SHALL load that character's save.

#### Scenario: Restore after losing everything
- **WHEN** a backup is exported, all browser storage is cleared and the backup is restored
- **THEN** every slot loads with the same level, items and story as before

#### Scenario: Backup that cannot be used
- **WHEN** the file is damaged, of an unknown version, or an old backup without saves
- **THEN** the restore is refused with the reason, and characters, saves and ledger are unchanged

#### Scenario: Restore over the running game
- **WHEN** a backup is restored after quitting a character to the title screen
- **THEN** the loaded game no longer saves to that slot, and starting loads the restored save
