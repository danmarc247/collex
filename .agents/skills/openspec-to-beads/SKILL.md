---
name: openspec-to-beads
description: Import an approved OpenSpec change into Beads with idempotent epic/task hierarchy, explicit dependencies, stable spec-id and metadata links, cycle detection, and read-only dry-run preview
---

# OpenSpec to Beads (`openspec-to-beads`)

Maps approved OpenSpec changes (`openspec/changes/<change>/`) to executable Beads epics and tasks without creating duplicate issues or a competing task ledger.

## Responsibilities

- Read `proposal.md`, `specs/`, `design.md`, and `tasks.md` for an OpenSpec change.
- Create or reuse one Beads epic per change using stable identifier `--spec-id openspec:<change>` and metadata `{"openspec_change":"<change>","openspec_kind":"epic"}`.
- Create only missing deliverable tasks under that epic (`--parent <epicId>`, `--spec-id openspec:<change>#<taskId>`, `--metadata '{"openspec_change":"<change>","openspec_task":"<taskId>"}'`).
- Preserve existing issues and IDs across repeated imports (100% idempotent).
- Wire explicit blocking dependencies (`blocked-by:<id>`) declared via `(depends: 1.1, 1.2)` annotations in `tasks.md` or task ordering rules, and reject dependency cycles before mutating Beads.
- Identify potential file/subsystem conflicts and independently executable tasks.
- Support read-only preview (`--dry-run`) before any write.

## Deterministic Helper

Use the repository's TypeScript bridge script (`scripts/spec-beads-bridge.ts`) rather than relying on LLM-only identifier mapping:

```bash
# 1. Read-only preview (validates cycles, shows epic/tasks to create or reuse)
node scripts/spec-beads-bridge.ts import <change-name> --dry-run

# 2. Apply idempotently to Beads
node scripts/spec-beads-bridge.ts import <change-name>
```

*(For legacy `beads-plan` capability-tier profiles, `npm run plan -- compile <change>` remains compatible; `scripts/spec-beads-bridge.ts` provides native `spec_id` + `metadata` linking, cycle checks, and dry-run previews.)*

## Granularity & Spec Change Handling

- Keep `tasks.md` focused on independently verifiable deliverables; keep fine-grained execution details and sub-dependencies in Beads.
- When a specification changes after initial import:
  - Newly added deliverables in `tasks.md` create only the missing Beads tasks on re-import.
  - Existing unchanged deliverables reuse their existing Beads IDs.
  - Removed or invalidated deliverables are flagged in preview output so the coordinator can close or supersede them explicitly without silently discarding work.
- Never mirror every test run or commit back into `tasks.md`.
- Reserve `--external-ref` for external trackers such as Linear when configured.
