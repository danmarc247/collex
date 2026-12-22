# Quality Gates (G01–G14)

Apply gates proportionally to change scope; full acceptance verification runs at integration boundaries. Every applicable gate records one explicit outcome: **Passed**, **Failed**, **Blocked**, **Skipped with justification**, or **Not applicable**. Never treat an unexecuted mandatory gate as passed.

| Gate | Validation | Command / Tool |
|---|---|---|
| **G01** | OpenSpec structural validity | `npx openspec validate --all` |
| **G02** | Requirement & design coherence | OpenSpec review (`proposal.md`, `specs/`, `design.md`) |
| **G03** | Execution graph integrity (no cycles/duplicates) | `node scripts/spec-beads-bridge.ts import <change> --dry-run` |
| **G04** | Source impact analysis | `analyze-impact` (`npm run architecture:check` + caller check) |
| **G05** | Task ownership & workspace isolation | `bd update <id> --claim --actor <id>` + `wt` / Git worktree |
| **G06** | Relevant implementation tests | `npm test` (Vitest unit & workflow tests) |
| **G07** | Type checking & linting | `npm run typecheck && npm run lint` |
| **G08** | Architectural dependency validation | `npm run architecture:check` (`dependency-cruiser`, then the file size limits of `scripts/file-size-check.ts`) |
| **G09** | Independent two-stage code review | `review-change` (+ optional `plannotator`) |
| **G10** | Browser acceptance tests | `npm run test:browser && npm run test:e2e` |
| **G11** | Scenario-to-test traceability | `npm run spec:trace` (`scripts/spec-trace-check.ts`) |
| **G12** | Integrated branch verification | Full `npm run verify` on integrated tree |
| **G13** | OpenSpec acceptance reconciliation | `node scripts/spec-beads-bridge.ts reconcile <change>` |
| **G14** | Knowledge & handoff updates | `maintain-knowledge` (`docs/engineering/decisions/` / `basic-memory`) |
