---
name: execute-beads
description: Coordinate dependency-aware sequential or parallel Beads execution with atomic claims, unique worker actors, Git worktree isolation, Superpowers TDD/review discipline, sequential integration, and stale-lease recovery
---

# Execute Beads (`execute-beads`)

Executes ready Beads tasks safely with dependency awareness, atomic claiming, Git worktree isolation, Superpowers engineering discipline, and centralized sequential integration.

## Concurrency & Isolation Rules

- Default parallel implementation concurrency limit: **3 workers** (configurable per session; only parallelize when the harness supports subagents and the task authorizes delegation).
- Never parallelize tasks merely because they appear in `bd ready --json`. Serialize tasks that touch overlapping files, shared interfaces, database migrations, or shared generated artifacts.
- Every worker MUST use a unique actor identity (`--actor worker-<n>` or `BEADS_ACTOR=worker-<n>`) and claim atomically via:
  ```bash
  bd update <id> --claim --actor worker-1
  ```
  Never claim by reading status and issuing an unconditional status update.

## Coordinator Loop (12 Steps)

1. Read the originating OpenSpec change (`proposal.md`, `specs/`, `design.md`, `tasks.md`).
2. Discover ready work via `bd ready --json`.
3. Inspect dependencies, scope, and file ownership to select independent tasks.
4. Assign each worker a unique `--actor` and atomically claim its Bead (`bd update <id> --claim --actor <actor>`).
5. Create an isolated Git worktree and branch per worker (`bd worktree create <name> --branch <branch>` — automatically shares `.beads/` via git common dir). *(In owner-directed `main`-only sessions, enforce strict disjoint file ownership per `multi-agent`.)*
6. Dispatch the worker with its Bead ID, OpenSpec acceptance criteria, owned files, and Superpowers discipline (`test-driven-development`, `systematic-debugging`, `verification-before-completion`).
7. Monitor completion, heartbeats (`bd heartbeat`), and blockers; replenish slots only when safe and conflict-free.
8. Perform two-stage review on each completed diff: (a) spec compliance against OpenSpec scenarios, (b) code quality (`requesting-code-review`, `receiving-code-review`).
9. Integrate completed branches sequentially into the integration branch (workers never merge or push independently).
10. Verify the integrated result (`npm run verify` or scoped tests + `typecheck` + `lint`; treat skipped tests as unverified).
11. Record verification metadata (`bd update <id> --set-metadata integration_verified=true --set-metadata acceptance_verified=true`) and close the Bead (`bd close <id>`) ONLY after successful integration.
12. Re-evaluate unblocked tasks and run `reconcile-progress`.

## Worker Contract

- Stay strictly within assigned files and scope; respect shared interface contracts.
- Write failing tests first (TDD), run relevant checks, self-review, and report fresh command evidence.
- If blocked, preserve partial work, append notes (`bd update <id> --append-notes "..."`), and stop without closing the Bead or merging.

## Interrupted Session & Lease Recovery

- Check active claims: `bd list --status=in_progress --json`.
- Keep long-running worker leases alive with `bd heartbeat`.
- Recover abandoned claims from crashed workers using `bd reclaim --older-than 10m` (or narrow `bd reclaim --id <id> --older-than 0s` after confirming the worker is dead).
- Remove finished worktrees cleanly with `bd worktree remove <name>`.
