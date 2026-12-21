# Complete save backup

## Why
EXPORT BACKUP on the title screen wrote the list of characters and the shared ledger, but not the saves.
A player who restored it had lost level, items and story of every character.

## What Changes
- A backup holds the save and the story of every character as well (version 2).
- A restore checks the whole file first and changes nothing when it cannot be used.
- Old backups (version 1) hold no saves; they are refused with that reason.

## Impact
- Specs: `saves-settings`
- Code: `src/game/saveBackup.ts` (new), `storage.ts`, `characterSession.ts`, `contracts/rosterStorage.ts`, `hud/menus.ts`
