> **Artifact State:** `IMPLEMENTED / ARCHIVED` (as of 2026-12-21). Proposed skill updates were applied to `.agents/skills/multi-agent/SKILL.md` and `.agents/skills/beads-parallel/SKILL.md`. Kept for historical reference only.

# Learning Proposal: Problem-Free Multi-Agent Parallelization

## 1. Classification & Target Files

- **Type:** **Skill Updates** (prefer updating existing active skills over creating new files).
- **Why NOT `AGENTS.md`:** `AGENTS.md` is currently `11,971` bytes against its strict `< 12,000`-character ceiling, and `AGENTS.md` explicitly states: *"Keep this file < 12,000 chars. Put detail in skills, not here."*
- **Target files to update (upon approval):**
  1. [`.agents/skills/multi-agent/SKILL.md`](file:///Users/daniel/Documents/Collex/.agents/skills/multi-agent/SKILL.md) — fix an actively false claim and add multi-harness coexistence rules.
  2. [`.agents/skills/beads-parallel/SKILL.md`](file:///Users/daniel/Documents/Collex/.agents/skills/beads-parallel/SKILL.md) — codify the 6 concrete guardrails that eliminate lock contention, merge stomps, and mass validation failures when running 5–10 subagents.
- **Frontmatter compliance:** Both skills keep only `name` and `description` in YAML frontmatter (per `AGENTS.md` and `agy-customizations`).

---

## 2. Root Causes Observed in This Project

| Failure Mode Hit in Practice | Root Cause | Concrete Fix |
|---|---|---|
| **Embedded Dolt lock contention / failed `bd` writes** | `multi-agent/SKILL.md` line 35 falsely claimed *"Parallel `bd` writes are safe; the embedded database queues them."* Concurrent `bd` and `spec-beads-bridge --apply` runs collide on embedded Dolt locks. | **Lead-only sequential Dolt writes.** Workers NEVER run `bd update`, `bd close`, or `spec-beads-bridge --apply`. The lead runs them sequentially in a single `for` loop. |
| **Stomping another agent's live edits on `main`** | A parallel harness session (e.g., Claude Code) had unstaged edits in `src/sim/level/*` and `openspec/changes/bigger-sectors/` on the same working tree. Broad git commands (`git add -A`, `git stash`) would corrupt its work. | **Targeted path staging only.** Never run `git add -A`, `git stash`, or `git checkout -- .`. Always `git add <exact-owned-paths>` and check `git status --short` before committing. |
| **Shared-file merge collisions on hub files** | Multiple gameplay features touch the same "hub" files (`src/sim/traits.ts`, `src/sim/step.ts`, `src/sim/events.ts`, `src/game/hud/state.ts`, `src/game/hud/hud.css`). Dispatching them in the same wave causes overwrites. | **2-Phase Wave Split ("Contracts First, Modules Parallel").** Land shared types/traits/events in a quick lead/single-agent Wave 0, then fan out 5–10 workers into brand-new, strictly disjoint files. |
| **Build / verify / `openspec validate --all` races** | Running `npm run build`, `npm run verify`, or `npx openspec validate --all` inside parallel workers contends on `dist/`, Vite caches, and fails on half-written sibling folders. | **Scoped worker checks, serialized lead verification.** Workers validate *only* their owned paths (e.g., `npx openspec validate <slug> --strict`, `npx vitest run <owned-test>`, `npx biome check <owned>`). Only the lead runs global `npm run verify` and `npm run build`. |
| **Mass format failures across 10-worker spec waves** | Under-specified worker prompts caused 5–10 workers to all emit `## Purpose` headers, `> 460`-char requirements, or backticked nonexistent test paths in `verification.md`, requiring bulk lead cleanup. | **Pre-flight format invariants in every worker prompt.** Include exact structural constraints and the exact single-target validation command the worker must pass before returning. |
| **Slow / expensive parallel runs** | Spawning frontier models with huge context for menial tasks (asset fetching, spec authoring, registry edits) wastes tokens and throttles concurrency. | **Tiered model pool (`flash_lite` / `flash` / `inherit`)** with minimal, self-contained briefs; never pause asset/spec workers while building or deploying. |

---

## 3. Proposed Exact Diffs

### A. Update [`.agents/skills/multi-agent/SKILL.md`](file:///Users/daniel/Documents/Collex/.agents/skills/multi-agent/SKILL.md)

Replace lines 31–36 (`## Practical facts`):

```diff
 ## Practical facts
 
 - The dev server reloads on every edit, so do not play on it while agents work. Play on the stable build: `bash scripts/build-stable.sh`, port 4174 (4173 belongs to `vite preview` and the end-to-end checks).
 - Wall-clock and frame-time tests are unreliable while many agents run. Rerun alone before trusting a timing failure.
-- Parallel `bd` writes are safe; the embedded database queues them.
+- **Serialize all Beads/Dolt writes in the lead.** Embedded Dolt contends under concurrent writes. Workers must NOT run `bd update`, `bd close`, or `node scripts/spec-beads-bridge.ts import ... --apply` in parallel; the lead runs them sequentially after workers finish.
+- **Multi-session coexistence on `main`:** Another harness (e.g. Claude Code) may hold unstaged edits in the same working tree. NEVER run `git add -A`, `git stash`, or `git checkout -- .`. Inspect `git status --short` and stage ONLY your exact owned paths.
+- **No concurrent global builds:** Workers run only scoped checks on their owned files (`npx biome check <owned>`, `npx vitest run <owned-test>`, `npx openspec validate <slug> --strict`). Only the lead runs `npm run build`, `npm run verify`, and `npm run spec:trace`.
```

---

### B. Update [`.agents/skills/beads-parallel/SKILL.md`](file:///Users/daniel/Documents/Collex/.agents/skills/beads-parallel/SKILL.md)

Add a **Zero-Conflict Parallelization Guardrails** section and update the model tier table (`flash_lite` for menial/spec/fetch work):

```diff
 | Task Kind | Model | Example Scope |
 |---|---|---|
+| Menial downloads, catalogue browsing, OpenSpec authoring, docs | `flash_lite` | `openspec/changes/<slug>/*`, `assets-src/`, `README.md` |
-| Asset forging / Poly Haven fetch / WebP packing | `flash` | `scripts/forge-*.mjs`, `public/assets/<folder>/*` |
-| OpenSpec authoring / Beads planning / Docs / CI | `flash` | `openspec/changes/<name>/*`, `README.md`, `.github/` |
+| Asset forging / targeted module code / unit & browser tests | `flash` | `scripts/forge-*.mjs`, `public/assets/<folder>/*`, disjoint `src/**`, `tests/**` |
 | Bespoke projection murals & textures | `image-generator` | 1–2 murals per subagent -> `sharp` WebP conversion by lead |
-| Core simulation, WebGPU renderer, 60fps perf, unit/browser tests | `inherit` | Disjoint `src/sim/**`, `src/game/view/**`, `tests/**` |
+| Shared contract design, complex WebGPU/TSL debugging, lead integration | `inherit` | Shared hubs (`traits.ts`, `step.ts`, `events.ts`), final review |
```

And append Section 5 (`## 5. Zero-Conflict Guardrails (Learned)`):

```markdown
## 5. Zero-Conflict Guardrails (Learned)

1. **Contracts-first wave split:** Never let two active workers edit the same "hub" file (`src/sim/traits.ts`, `src/sim/step.ts`, `src/sim/events.ts`, `src/sim/actions.ts`, `src/game/hud/state.ts`, `src/game/hud/hud.css`). Land shared interface/trait additions first in one lead step, then fan out 5–10 workers into brand-new, disjoint files.
2. **Lead-only sequential Dolt writes:** Workers never invoke `bd update`, `bd close`, or `spec-beads-bridge.ts --apply`. The lead runs all Beads/Dolt mutations sequentially in one loop to avoid embedded Dolt lock errors.
3. **Scoped worker verification only:** Workers validate only their owned files (`npx biome check <files>`, `npx vitest run <test>`, `npx openspec validate <slug> --strict`). Never run `npm run build`, `npm run verify`, or `npx openspec validate --all` concurrently across workers.
4. **Coexist safely with parallel sessions:** Always inspect `git status --short` and commit via explicit `git add <exact-paths>`. Never run `git add -A`, `git stash`, or revert unowned unstaged files.
5. **Pre-flight format invariants in worker briefs:** For OpenSpec waves, always include the exact strict rules in the prompt (`## ADDED Requirements`, requirement bodies `<= 460` chars, `verification.md` 4-column table with `Planned ...` instead of backticked nonexistent test files) so workers pass `--strict` on the first try.
6. **Workspace mode selection:** Use `inherit` workspace with disjoint folders for new-folder waves (specs, assets, new isolated modules); use isolated worktrees (`Workspace: "branch"`) only when parallel workers must prototype competing edits to existing shared code.
```

---

## 4. Approval Request

> [!IMPORTANT]
> Approve this proposal to apply the two skill updates above to `.agents/skills/multi-agent/SKILL.md` and `.agents/skills/beads-parallel/SKILL.md`. Let me know if you want any rule added, removed, or adjusted before I edit them.
