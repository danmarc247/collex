# Tasks

## 1. Local session

- [x] 1.1 Implement and test local transport ownership across gameplay, review and test hooks
- [x] 1.2 Move hub and story actions into validated session transactions and test paused results (depends: 1.1)
- [x] 1.3 Implement and test world and HUD snapshots and migrate actors, effects, HUD, audio and story consumers (depends: 1.1)

## 2. Sector lifecycle

- [x] 2.1 Consolidate identifiers and metadata and test parity, collisions and prologue ownership
- [x] 2.2 Migrate I–V to typed operations and test legal and rejected travel in each sector (depends: 2.1)
- [x] 2.3 Isolate legacy read and write adapters and test conflict precedence, recovery and round trips (depends: 2.2)
- [x] 2.4 Extend the synthetic Sector VI test through full travel, combat, extraction and persistence (depends: 2.3)
- [x] 2.5 Measure production before and after splitting eager roster imports and test cancellation, residency and transfer limits (depends: 2.2)

## 3. Integration and evidence

- [x] 3.1 Test the full Node campaign through public inputs and compare browser checkpoints (depends: 1.2, 1.3, 2.3)
- [x] 3.2 Add and test architecture rules and negative fixtures and update ARCHITECTURE.md (depends: 1.2, 1.3, 2.4, 2.5)
- 3.3 Run npm run verify, measure simulation and frame costs, attach a screenshot and record evidence (depends: 3.1, 3.2) **Moved.** Checks verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation. The hardware frame time is measured in Collex-urj3.11.
