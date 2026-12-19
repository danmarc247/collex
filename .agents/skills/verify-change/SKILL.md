---
name: verify-change
description: Validate an OpenSpec change end-to-end across structural specs, scenario-to-test traceability, automated tests, architectural boundaries, and browser evidence before acceptance
---

# Verify Change (`verify-change`)

Executes quality gates proportionally to change scope and produces an explicit acceptance report (`Passed` / `Failed` / `Blocked` / `Skipped with justification` / `Not applicable`).

## Activation & Inputs

- **Activate on:** `Verify`, `Prove`, `Validate`, or pre-integration / pre-archive acceptance checks.
- **Required inputs:** OpenSpec change name (`openspec/changes/<change>/`).
- **Preconditions:** Implementation integrated or ready for verification.

## Procedure

0. **Dependency-aware plan:** Run `npm run verify:plan` (or `npm run impact -- --base main --json`) to inspect the OPA-computed `required_checks`, `excluded_checks`, `unresolved_dependencies`, and `required_human_decisions` before choosing checks (or run `npm run verify:affected` to execute the approved plan).
1. **G01 OpenSpec structural validity:** `openspec validate <change>` (or `openspec validate --all`).
2. **G06/G07 Typecheck, lint & unit tests:** `npm run typecheck`, `npm run lint`, `npm test`.
3. **G08 Architectural boundaries:** `npm run architecture:check` (`dependency-cruiser`).
4. **G10 Browser acceptance (when UI/3D/runtime changed):** `npm run test:browser` and `npm run e2e`.
5. **G11 Scenario-to-test traceability:** If `openspec/changes/<change>/verification.md` exists, run `node scripts/spec-trace-check.ts <change>` to verify every referenced test file exists and maps to a valid scenario.
6. Treat any skipped mandatory test as **unverified** (never `Passed`).
7. Output a gate-by-gate summary without pushing or deploying.

## Failure & Recovery

- If any mandatory gate fails, record the failing command output in the relevant Bead (`bd update <id> --append-notes "..."`) and set `integration_verified=false` until fixed.
