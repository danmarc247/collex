# Design: 6-Slot Local Character Roster Architecture

## Architecture & Systems
- **Storage Interface**: Define `RosterStorageAdapter` in `src/engine/storage/RosterStorageAdapter.ts` with local implementation using `localStorage`.
- **ECS & Sim Integration**: Slot data loaded into ECS world state on selection; simulation (`src/sim/`) remains pure and deterministic.
- **Relevant Skills**: `game-systems`, `ui-input-accessibility`, `openspec`.

## Data Structures
- **Slot Payload**: `slotId`, `callsign`, `chassisProfileId` (`vanguard_breacher` | `arc_technician` | `optic_marksman`), `unitLevel`, `xp`, `activeOutpost`, `equipped`, `cargoBay`, `loadouts`, `sectorProgress` (cleared Zones, extract floor checkpoints, `outpost2GateState`), `seenBeatIds`, `storySnapshot`, `createdAt`, `lastPlayedAt`.
- **Account Ledger**: `collex:account:v1` containing shared `stash` (3×40), `settings`, and `codexArchive`.
