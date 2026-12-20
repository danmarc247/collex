# Verification: 6-Slot Local Character Roster Architecture

- **S-01 (Roster Index Initialization)**: Planned unit test (`tests/unit/roster-storage.test.ts`) verifying uninitialized storage defaults to 6 empty slots and shared account ledger.
- **S-02 (Slot Creation)**: Planned unit test (`tests/unit/roster-storage.test.ts`) verifying operative slot creation with chassis profile and starting Outpost-04 state.
- **S-03 (Shared Stash Access)**: Planned unit test (`tests/unit/account-ledger.test.ts`) verifying items transfer between operative cargo bays and the 3×40 shared stash.
- **S-04 (JSON Export Backup)**: Planned unit test (`tests/unit/roster-backup.test.ts`) verifying export and import of roster state.
- **S-05 (Schema Version Validation)**: Planned unit test (`tests/unit/schema-safety.test.ts`) verifying adaptive handling of legacy or invalid `schemaVersion` envelopes.
