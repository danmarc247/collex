# ADR-0001: Integrated Agentic Engineering Environment

- **Status:** Accepted
- **Date:** 2026-12-19
- **Context:** Collex requires a portable, harness-independent, multi-agent workflow supporting OpenSpec specifications, Beads execution graphs, Superpowers engineering discipline, Worktrunk worktree isolation, executable architecture checks, browser acceptance testing, and durable knowledge capture.
- **Decision:**
  1. Keep single-owner boundaries across OpenSpec, Beads, Superpowers, Worktrunk, `dependency-cruiser`, Playwright, and Basic Memory (documented in `docs/engineering/architecture.md` and `docs/agentic-engineering.md`).
  2. Do **not** install GitNexus (`PolyForm Noncommercial License 1.0.0`, incompatible with OSI-only / potential commercial constraints); enforce architecture and impact analysis via `dependency-cruiser` + TypeScript.
  3. Disable automatic scheduling via Beads Viewer (`bv v0.30.0`) because it reads `.beads/issues.jsonl` instead of live `.beads/embeddeddolt/`; keep native `bd ready --json` authoritative.
  4. Use deterministic TypeScript bridge scripts (`scripts/spec-beads-bridge.ts`, `scripts/spec-trace-check.ts`) rather than LLM-only state reconciliation.
- **Consequences:** All workflows remain portable across Antigravity, Claude Code, Codex, Gemini CLI, Cursor, and Grok Build with zero vendor lock-in and full automated test coverage in `tests/unit/workflow/agenticWorkflow.test.ts`.
