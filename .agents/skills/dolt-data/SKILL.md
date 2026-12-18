---
name: dolt-data
description: Use when the game needs versioned data tables (balance values, item or enemy stats, level metadata) with branch, diff and merge, or when inspecting or repairing the Dolt database behind Beads.
---

# Dolt

Dolt is a SQL database with git-style versioning: branches, commits, diffs and merges on tables. Licence Apache-2.0. Current release at check time: 2.8.4.

It has two roles here.

## Role 1: the engine inside Beads (always on)

- `@beads/bd` embeds Dolt. No separate install is needed for task tracking, and this role was tested end to end (see `beads-tasks`).
- Data lives in `.beads/embeddeddolt/<prefix>/.dolt`. History, sync and merge go through `npx bd dolt commit | push | pull | status`.
- The embedded engine allows one writer at a time and queues the rest; that was enough for eight parallel `bd` processes.

## Role 2: the Dolt CLI (owner's machine, optional)

The standalone `dolt` program could not be installed in the test environment, so everything in this section is from Dolt's documentation and was not run. Try each command once and correct this skill if it differs.

Install on the owner's machine: `brew install dolt` (macOS, Linux), or the install script from the project's GitHub releases. Cloud sessions do not need it.

Use it for:

- **Looking inside the Beads database** when `bd` output is not enough: `cd .beads/embeddeddolt/<prefix> && dolt sql -q "select id, title, status from issues"`. Read only. Never write to these tables by hand.
- **Beads server mode** for many agents writing heavily on one machine: `npx bd init --server` connects to a running `dolt sql-server`. Only switch when the embedded mode shows lock timeouts.
- **Versioned game data**, below.

## Versioned game data (only if `GAME.md` has data-heavy content)

Good fit: tables that are tuned often and where "what changed between these two versions" matters, such as enemy stats, loot tables, item definitions, wave schedules. Not for assets, saves or anything the running game writes.

Pattern:

1. A Dolt repository in `data/`:

```bash
cd data && dolt init -b main
dolt sql -q "create table enemies (id varchar(32) primary key, hp int, speed double)"
dolt sql -q "insert into enemies values ('slime', 10, 1.5), ('bat', 6, 3.0)"
dolt add . && dolt commit -m "base enemy table"
```

2. Tune on a branch and review the difference as data, not as text:

```bash
dolt checkout -b tune-slime
dolt sql -q "update enemies set hp = 14 where id = 'slime'"
dolt commit -am "buff slime"
dolt diff main tune-slime
dolt checkout main && dolt merge tune-slime
```

3. Export at build time. The game reads JSON and never talks to Dolt:

```bash
dolt sql -r json -q "select * from enemies order by id" > ../public/data/enemies.json
```

4. Validate the exported JSON with a `zod` schema in `src/sim` when loading, and commit the exported JSON so cloud sessions without the `dolt` program can still build and test.

Rules:

- Stable ordering in every export query (`order by` the primary key) so exports are reproducible and diffs stay small.
- A data change that alters behaviour described in `openspec/specs/` needs an OpenSpec change like any other behaviour change. Pure tuning does not.
- Agents without the `dolt` program edit nothing under `data/`; they create a bead describing the wanted data change instead.
- Small, hand-edited tables do not need Dolt. A JSON or TypeScript file under `src/sim/data/` is simpler; reach for Dolt when reviewing data diffs has become a real need.
