# Specification-to-Test Traceability

Optional per-change artifact: `openspec/changes/<change-id>/verification.md`.

## Current specs: priority and proof

`npm run spec:coverage` lists every capability of `openspec/specs/` by priority (`engineering/spec-priorities.json`)
and the scenarios no test names; add a capability name to see its requirements, scenarios and test files.
P0: the game starts, keeps its saves and stays safe to look at. P1: a run can be played to the end. P2: breadth
and presentation. P3: decoration and tools. A new capability needs a priority, and
`tests/unit/workflow/specCoverage.test.ts` fails when a scenario arrives without a test. Name the scenario in the
test title, or put `// Scenario: <title or scenario-id>` above the test that checks it.

## Table Format

```markdown
| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| S-001 | tests/unit/sim/example.test.ts | Collex-123 | CI vitest pass |
| S-002 | Manual WebGPU visual inspection | Collex-124 | Owner sign-off |
```

## Verification and identity

Run `npm run spec:trace` to validate table structure, file references (including Rego and
Markdown), and failed or skipped evidence. It reports legacy coverage gaps separately.
Run `node scripts/spec-trace-check.ts <change> --strict` for acceptance. Strict mode
also rejects missing tables, unmatched scenario titles, missing verification targets
and pending or undated results. Use the exact OpenSpec scenario title, a concrete test
path or manual procedure, linked issue ID and a passing run ID, revision or dated approval.
Review the linked result itself before acceptance. Text checks cannot authenticate a run.

Both `npm run plan -- compile <change> --dry-run` and the TypeScript importer use the
same resolver. It preserves legacy epic metadata and numbered primary tasks, plus
canonical spec IDs and metadata. Resolve ambiguous identities before writing.
Preview `npm run plan -- sync <change> --dry-run` before applying. Closed issues
need integration_verified and acceptance_verified flags. Reopening a linked task
invalidates completion. Sync never closes a Bead from a Markdown tick.
