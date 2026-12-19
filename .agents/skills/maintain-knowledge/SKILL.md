---
name: maintain-knowledge
description: Retrieve and store durable engineering knowledge, architectural decision rationales (ADRs), debugging discoveries, and constraints using Basic Memory or project ADRs without duplicating OpenSpec or Beads
---

# Maintain Knowledge (`maintain-knowledge`)

Manages durable, reusable engineering knowledge separately from ephemeral execution state and normative specifications.

## Activation & Inputs

- **Activate on:** `Recall`, `Remember`, `Learn`, `Decide`, or post-debugging lesson capture.
- **Preconditions:** Project-scoped Basic Memory vault (when configured) and/or `docs/engineering/decisions/` ADR directory.

## What Belongs Here vs. Elsewhere

- **Store:** Architectural decision rationales (stable IDs `ADR-0001`, `ADR-0002`, ...), root-cause debugging discoveries, recurring failure patterns, measured performance findings, and non-obvious technical constraints.
- **Never store:** Duplicate copies of OpenSpec specs, duplicate Beads tasks, routine execution logs, raw transcripts, credentials, or unverified speculation. Reference authoritative paths instead of copying them.

## Procedure

1. Run `npm run agent -- recall <topic-or-ADR-ID>` before adding a note or ADR. Search existing knowledge (`basic-memory` or `docs/engineering/decisions/`) to prevent duplicates.
2. For architectural decisions, record once under `docs/engineering/decisions/ADR-XXXX-<slug>.md` and reference it from OpenSpec `design.md` and refresh the local Basic Memory link index with `npm run agent -- memory index` when available.
3. Keep all knowledge project-scoped; never connect to unrelated personal vaults or enable paid hosted sync automatically.

## Failure & Recovery

- If `basic-memory` is not configured for the current machine, persist verified ADRs and engineering notes directly in `docs/engineering/decisions/` and `bd remember` (Beads project memory).
