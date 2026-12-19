---
name: reconcile-progress
description: Reconcile Beads execution state and verified integration/acceptance evidence against OpenSpec tasks.md deliverables with dry-run preview, reopen/invalidation handling, and idempotent updates
---

# Reconcile Progress (`reconcile-progress`)

Keeps OpenSpec acceptance checkboxes (`openspec/changes/<change>/tasks.md`) strictly truthful against Beads execution state and verified integration evidence.

## Core Rule

- **Beads owns execution state.**
- **OpenSpec owns acceptance state.**
- Closing a Bead alone is **not** sufficient to check off an OpenSpec deliverable.

A deliverable checkbox in `tasks.md` is marked `[x]` ONLY when ALL of the following hold:
1. Every Beads task linked to that deliverable (`spec_id = openspec:<change>#<taskId>` or metadata `openspec_task`) is `closed`.
2. Integration has succeeded and is recorded (`metadata.integration_verified === true`).
3. Relevant acceptance scenarios have been verified (`metadata.acceptance_verified === true`).

## Handling Edge Cases

- **Partial completion:** If a deliverable maps to multiple Beads tasks and any linked task is still `open` or `in_progress`, the checkbox stays `[ ]`.
- **Failed integration:** If `metadata.integration_verified === false` (or unset), the deliverable stays `[ ]` even if the Bead was closed prematurely.
- **Reopened or invalidated work:** If a previously checked `[x]` deliverable has a linked Bead reopened (`open`/`in_progress`) or marked `acceptance_verified === false`, reconciliation unticks it back to `[ ]` and reports the regression explicitly.
- **Missing or orphaned links:** Reported in the summary without silently deleting tasks or discarding work.
- **Idempotency:** Running reconciliation repeatedly when state has not changed produces zero edits.
- **Linear:** If Linear is configured, preserve external references and never bulk-sync internal engineering tasks automatically.

## Deterministic Helper

```bash
# 1. Read-only preview
node scripts/spec-beads-bridge.ts reconcile <change-name> --dry-run

# 2. Apply verified checkbox updates to openspec/changes/<change-name>/tasks.md
node scripts/spec-beads-bridge.ts reconcile <change-name>
```

## Pre-Archive Gate

Before archiving an OpenSpec change (`openspec-archive-change`):
1. Run `node scripts/spec-beads-bridge.ts reconcile <change-name>` and confirm all required deliverables are `[x]`.
2. Run `npx openspec validate <change-name>` and `npm run verify`.
3. Resolve any discrepancies before syncing specs and archiving.
