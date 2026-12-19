---
name: coordinate-agents
description: Coordinate concurrent worker identities, Beads atomic task claims, file reservations, resumable handoffs, and fallback coordination when MCP Agent Mail is unavailable
---

# Coordinate Agents (`coordinate-agents`)

Keeps parallel workers isolated, non-overlapping, and resumable across worktrees and sessions.

## Ownership Boundaries

- **Beads:** Issue ownership (`--claim --actor <id>`), dependencies, and execution status.
- **Worktrunk (`wt`) / Git worktrees:** Filesystem and branch isolation (`agent/<bead-id>-<slug>`).
- **MCP Agent Mail (when running locally):** Cross-agent message threads (keyed by Bead ID) and advisory file reservations.
- **Fallback (when MCP Agent Mail is unavailable):** Coordinator enforces explicit disjoint file-ownership lists in each worker brief and records handoff notes in Beads (`bd update <id> --append-notes`).

## Worker Protocol

1. Register a unique worker identity (`worker-<n>`).
2. Claim the Bead atomically (`bd update <id> --claim --actor worker-<n>`).
3. Reserve shared file paths (via Agent Mail if running, or verify disjoint ownership with coordinator).
4. Work strictly inside the assigned worktree and file scope; never treat advisory reservations as OS-level locks.
5. Announce interface changes or newly discovered dependencies to the coordinator.
6. Release reservations and leave a structured handoff note on completion or block.

## Recovery

- Detect stale claims with `bd list --status=in_progress --json` and recover dead workers via `bd reclaim --older-than 10m`.
- Release expired reservations before dispatching a replacement worker.
