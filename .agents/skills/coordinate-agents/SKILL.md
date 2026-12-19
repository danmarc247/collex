---
name: coordinate-agents
description: Coordinate concurrent worker identities, Beads atomic task claims, file reservations, resumable handoffs, and fallback coordination when MCP Agent Mail is unavailable
---

# Coordinate Agents (`coordinate-agents`)

Keeps parallel workers isolated, non-overlapping, and resumable on the shared main checkout.

## Ownership Boundaries

- **Beads:** Issue ownership (`--claim --actor <id>`), dependencies, and execution status.
- **Worktrunk** is for disposable fixture exercises only. In Collex the lead coordinates disjoint paths on main.
- **MCP Agent Mail (when running locally):** Cross-agent message threads (keyed by Bead ID) and advisory file reservations.
- **Fallback (when MCP Agent Mail is unavailable):** Coordinator enforces explicit disjoint file-ownership lists in each worker brief and records handoff notes in Beads (`bd update <id> --append-notes`).

## Worker Protocol

1. Register a unique worker identity (`worker-<n>`).
2. Claim the Bead atomically (`bd update <id> --claim --actor worker-<n>`).
3. Follow [agent operations](../../../docs/engineering/agent-operations.md). Run `npm run agent -- check <id> <paths...>` and resolve unscoped claims with the lead. Set BEADS_ACTOR and run `npm run agent -- reserve <id> <paths...>`.
4. Work strictly inside the assigned file scope; never treat advisory reservations as OS-level locks.
5. Announce interface changes or newly discovered dependencies to the coordinator.
6. Run `npm run agent -- handoff <id> "<evidence and next step>"` after stopping writes.

## Recovery

- Inspect `npm run agent -- claims`, the diff and the last handoff. Confirm the worker stopped before a targeted reclaim. Never reclaim based on age alone.
- Release expired reservations before dispatching a replacement worker.
