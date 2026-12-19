# Integrated Agentic Engineering Architecture

Each component owns one authoritative concern with zero competing backlogs or duplicate specs:

| Component | Authoritative responsibility | Status in Collex |
|---|---|---|
| **Linear** | Product management & business priorities | Optional (not configured) |
| **OpenSpec** (`2.4.1`) | Requirements, specifications, design, acceptance (`openspec/`) | Installed & active |
| **Beads** (`1.4.0`) | Execution graph, dependencies, atomic claims, memory (`.beads/`) | Installed & active (embedded Dolt) |
| **Superpowers** (`v7.1.0` ref) | Engineering methodology (TDD, debugging, review, verification) | Integrated + harness plugin |
| **Worktrunk** (`0.85.1`) | Git worktree lifecycle & isolation (`.config/wt.toml`) | Installed & configured |
| **dependency-cruiser** (`18.9.1`) | Executable architectural constraints (`.dependency-cruiser.cjs`) | Installed & enforced |
| **GitNexus** (`v1.6.12`) | Structural code intelligence | **Not installed** (PolyForm Noncommercial license; using `dependency-cruiser` + `tsc`) |
| **Plannotator** (`0.29.47`) | Interactive human review & annotation | Installed (`~/.local/bin/plannotator`) |
| **Playwright CLI** (`0.1.27`) & **Test** (`1.66.1`) | Exploratory browser interaction & repeatable acceptance tests | Installed & configured |
| **Beads Viewer (`bv`)** (`0.30.0`) | Execution graph analytics | Installed; **auto-scheduling disabled** (reads stale `issues.jsonl`, not live embedded Dolt) |
| **Handoffs Spec Check** (`scripts/spec-trace-check.ts`) | Scenario-to-test traceability (`verification.md`) | Project-local equivalent implemented & tested |
| **Basic Memory** (`1.1.0`) | Persistent engineering knowledge | Installed via `uv tool` (project-scoped, local only) |
| **Beads Gates** (`bd gate`) | External execution dependencies (`human`, `timer`, `gh:run`, `gh:pr`, `bead`) | Native in `bd 1.4.0` |
| **MCP Agent Mail** | Cross-agent mailboxes & advisory file reservations | Optional local server (Beads + disjoint ownership fallback active) |
| **BeadSpec** (`v0.1.4`) | Graphical desktop inspection | Manual macOS `.dmg` install (optional) |
| **Git & GitHub Actions** | Source history, worktrees, CI (`.github/workflows/ci.yml`) | Active |
