## ADDED Requirements

### Requirement: Six Operative Slots Management
The storage engine MUST support exactly `MAX_CHARACTER_SLOTS = 6` independent operative slots (`slot_1` through `slot_6`), persisting each slot payload via `collex:slot:<id>:v1` and maintaining a roster index in `collex:roster:v1`.

#### Scenario: Roster Index Initialization
- **WHEN** the game boots with uninitialized local storage
- **THEN** the roster index initializes with 6 empty slots and an account-wide shared ledger.

#### Scenario: Slot Creation
- **WHEN** a player creates an operative in an empty slot with a selected Chassis Profile and callsign
- **THEN** the slot is marked occupied, initialized at Level 1 in Outpost-04, and persisted.

### Requirement: Account-Wide Shared Ledger
The storage system MUST maintain an account-wide shared ledger (`collex:account:v1`) separating shared stash, settings, and codex archives from per-slot operative progression.

#### Scenario: Shared Stash Access
- **WHEN** any active operative accesses the Stash Locker
- **THEN** items can be transferred between operative cargo bays and the 3×40 shared stash.

### Requirement: Roster Lifecycle and JSON Backup
The UI and storage layer MUST provide roster listing, slot deletion with confirmation, and local JSON export/import backup functionality.

#### Scenario: JSON Export Backup
- **WHEN** the player triggers roster backup export
- **THEN** a valid JSON string containing all occupied slots and the shared ledger is generated for download.

### Requirement: Adaptive Early-Dev Schema Safety
All persisted payloads MUST include a `schemaVersion` envelope, ensuring incompatible early-dev payloads fail safely with a clean warning and reset option.

#### Scenario: Schema Version Validation
- **WHEN** loading a save payload with an outdated or invalid `schemaVersion`
- **THEN** the system catches the mismatch, presents a warning, and offers a safe reset option without crashing boot.
