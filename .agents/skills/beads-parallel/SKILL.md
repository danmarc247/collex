---
name: beads-parallel
description: Use when executing many open Beads (bd) and OpenSpec tasks in parallel waves with subagents, strict file-ownership partitioning, tiered model selection, and automated beads-plan syncing.
---

# Beads Parallel Wave Orchestration

Run 5–10 lean subagents concurrently across the Beads (`bd`) and OpenSpec (`beads-plan`) queues without merge conflicts or wasted tokens.

## 1. Wave Selection Script (Fast, Zero Context Bloat)

Query ready work as JSON instead of reading long prose lists:

```bash
export PATH="/opt/homebrew/bin:$PATH"
npx bd ready --json | node -e "
const items = JSON.parse(require('fs').readFileSync(0,'utf8'));
for (const x of items.slice(0, 30)) console.log(x.id, 'P'+x.priority, '['+x.issue_type+']', x.title);
"
```

Check OpenSpec-to-Beads alignment:

```bash
npm run plan -- status
```

## 2. Partition into Non-Overlapping File Waves

Group 5–10 independent beads into one **Wave**. Every subagent receives an explicit **file ownership allowlist** — no two subagents in the same wave may edit the same file.

| Task Kind | Model | Example Scope |
|---|---|---|
| Asset forging / Poly Haven fetch / WebP packing | `flash` | `scripts/forge-*.mjs`, `public/assets/<folder>/*` |
| OpenSpec authoring / Beads planning / Docs / CI | `flash` | `openspec/changes/<name>/*`, `README.md`, `.github/` |
| Bespoke projection murals & textures | `image-generator` | 1–2 murals per subagent -> `sharp` WebP conversion by lead |
| Core simulation, WebGPU renderer, 60fps perf, unit/browser tests | `inherit` | Disjoint `src/sim/**`, `src/game/view/**`, `tests/**` |

## 3. Subagent Contract

Every subagent prompt MUST state:
1. Exact owned file paths (strict boundary — never touch unowned files).
2. `NEVER run git commit` — only the lead reviews, verifies, and commits.
3. Verify owned files before returning (`npm run typecheck`, `npx biome check <owned>`, relevant `vitest` / `gltf-transform validate`).
4. Check all visual/asset outputs against `mood.md` (and `style-refs/anti-01-waving-shader-slop.jpg`) and `DESIGN.md`.

## 4. Rolling Parallel Grinding Pool (No Wave Barriers)

Maintain a continuous **rolling pool of 5–10 active subagents** (never wait for the slowest agent in a batch before starting new work):

1. Whenever **any** subagent finishes and frees a slot, immediately inspect its output, verify its owned files, and **launch a replacement subagent** on the next non-overlapping ready bead (`npx bd ready --json`) so concurrency stays at 5–10 continuously.
2. Claim active beads (`npx bd update <id> --claim`) or track owned file paths centrally in the lead so no two active workers ever touch the same file.
3. Batch-commit periodically on `main` (raising `BUILD` in `src/build.ts`, running `npm run typecheck && npm run lint && npm test && npm run build && npx openspec validate --all`, syncing `npm run plan -- sync`, closing finished beads, pushing `git push origin main` + `npx bd dolt push`, and updating `dist-stable/` via `bash scripts/build-stable.sh`).
4. Keep `README.md`, `AGENT_HANDOFF.md`, and `ARCHITECTURE.md` current at every milestone commit.
