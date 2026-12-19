# Agent operations on main

Start with `npm run agent -- inventory`. The output checks local executable discovery,
the shared Claude import and skill link, metadata, routing vocabulary and ADR IDs.
A CLI on PATH says nothing about credentials or a native plugin. Use the same
project commands from Claude Code, Codex, Cursor, Antigravity, Gemini CLI and Grok
Build. For a client without automatic discovery, explicitly load AGENTS.md and the
named project skill. Never copy the policy into a second harness file.

## Route a request

The [routing table](../agentic-engineering.md#12-verb-based-workflow-routing)
drives the CLI. Suggestions are ordered by clause and never execute commands.

```sh
npm run agent -- route "Trace a function and compare the results"
npm run agent -- route "Vergleiche und prüfe dann die Spezifikation"
```

The helper handles common conjunctions, inflections and explicit aliases. Review
negation, scope and ambiguous objects in the original request. Preserve a dry run.
An explicit skill overrides a keyword. Use Plannotator for requested interactive
review when installed. Keep owner approval separate from review findings.

## Coordinate a shared checkout

Only delegate when authorized. The lead assigns up to three independent workers
by default. Check `bd ready --json`, input consumers, shared interfaces, generated
outputs, port use and existing edits before assignment. Keep Beads authoritative.
Viewer integration is retired because the export can lag Dolt. Worktrunk exercises belong in disposable repositories.

Use one unique BEADS_ACTOR per worker. Replace the sample issue ID and paths
with the actual assignment. The initial check is read-only.

```sh
export BEADS_ACTOR=worker-alpha
npm run agent -- claims
npm run agent -- check ISSUE-ID src/sim/level port:4173
```

Resolve overlapping paths and claims without scopes with the lead. Once authorized,
claim the ready issue and record the complete ownership set.

```sh
npx bd update ISSUE-ID --claim --actor "$BEADS_ACTOR"
npm run agent -- reserve ISSUE-ID src/sim/level port:4173
```

Reservations are advisory metadata on the live issue. Use literal repository-relative
files or directories and shared resource names such as `port:4173`. Replacing a
reservation requires listing every retained path. A post-write collision requires
both workers to pause. One lead serializes assignments. If Agent Mail is available,
use the same issue ID and scope there and release both reservations on handoff.
Without it, the lead reviews the Beads metadata before dispatch.

Check heartbeats, claim expiry, partial edits and the latest handoff before
reassignment. Expiry alone cannot establish that a worker stopped. Preserve the
work and use targeted recovery only after checking ownership. A worker stops writing
before recording the handoff. Supply actual evidence, unresolved risks and the next step.

```sh
npm run agent -- handoff ISSUE-ID "Scope, revision, checks and outcomes, remaining risks, next step"
```

Handoff clears the reservation and appends the note while retaining issue status.
The lead reviews requirements, then implementation quality, verifies the combined
revision, commits named files and reconciles verified issues. Only explicit owner
instructions authorize a push.

## Retrieve decisions and connect a harness

Keep the authoritative decision once under `docs/engineering/decisions/ADR-NNNN-topic.md`.
Search by ID or full-text substring before adding a new one. Include provenance,
trade-offs, limits and a reproducible check. Keep live task status in Beads.

```sh
npm run agent -- recall ADR-0002
npm run agent -- recall "runtime observations"
```

Optional Basic Memory integration uses the installed CLI. Each checkout gets its
own configuration, SQLite data and generated ADR pointers under ignored
`.tools/memory/`. Rebuild after adding or renaming an ADR. The main project
inside this isolated configuration is local. Full-text lookup needs no embedding
model. The Git-backed lookup above works without Basic Memory.

```sh
npm run agent -- memory index
npm run agent -- memory search ADR-0002
npm run --silent agent -- mcp-config
```

The last command prints a checkout-specific stdio launcher for clients accepting
`mcpServers`. Use its command and argument array for clients with another format.
Keep absolute paths local. No global settings are changed. Enable only the
read and search tools needed for lookup in clients with tool restrictions.
The MCP server exposes write tools too. Never direct it at a personal vault.
To disconnect, remove only the Collex server entry from the client that enabled it.
The generated index can be recreated from the tracked ADRs.

For recovery, rerun inventory and use native Beads, the routing table and ADR files
if an optional client fails. Run `node_modules/.bin/vitest run tests/unit/workflow/agentTools.test.ts`
to check routing, ADR identity, reservations, conflict detection and guarded handoff
in a disposable repository.
