# Proposal: 6-Slot Local Character Roster Architecture

## Goal
Implement a robust, extensible 6-slot local character roster and shared account ledger for Collex, enabling players to manage up to six distinct operatives (`slot_1` through `slot_6`) with independent progression, while sharing an account-wide Stash, settings, and codex archive.

## Scope
- **6 Independent Operative Slots (`MAX_CHARACTER_SLOTS = 6`)**: Stored via a clean `RosterStorageAdapter` using browser `localStorage` (`collex:roster:v1` index + per-slot `collex:slot:<id>:v1` payloads).
- **Account-Wide Shared Layer**: `collex:account:v1` storing shared Stash (3×40 slots), settings, and codex archives.
- **Roster Lifecycle**: Creation with initial Chassis Profile (`vanguard_breacher`, `arc_technician`, `optic_marksman`), selection, deletion with confirmation, and local JSON backup/restore.
- **Schema Safety & Adaptability**: Envelope-based versioning (`schemaVersion`) with robust error handling for early-dev schema updates (`owner-savegame-format-adaptive-early-dev`).

## Out of Scope
- Backend cloud storage sync (abstracted via `RosterStorageAdapter` interface for future implementation).
- Multiplayer replication of character roster.
