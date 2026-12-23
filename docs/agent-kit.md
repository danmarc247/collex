# Agent kit: install and verification record

For the owner. Agents do not need to read this file.

## Install

Workflow tools: OpenSpec (specs), Beads (tasks and memory) and Dolt (the database inside Beads). All three are free and open source (MIT, MIT, Apache-2.0).

First time, on your own machine, in the root of the game repository:

1. Copy the contents of this kit into the repository (`AGENTS.md`, `CLAUDE.md`, `GAME.md`, `.agents/`, `openspec/`, `scripts/`, `assets-src/`, `docs/`) and fill in `GAME.md`.
2. Add the two tools and switch off their usage statistics:

```bash
npm i -D --save-exact @fission-ai/openspec@2.4.2 @beads/bd@1.4.2
npx openspec config set telemetry.enabled false
npx bd metrics off
```

3. Create the skills link for Claude Code: `bash scripts/link-skills.sh` (add `--copy` if Claude Code does not list the skills).
4. Initialize Beads. This creates a git commit of its own:

```bash
npx bd init --non-interactive --skip-agents --skip-hooks --prefix <short-game-name>
```

5. Generate the OpenSpec skills into the repository (it keeps the provided `openspec/config.yaml`):

```bash
npx openspec init --scope project --tools claude,codex,antigravity
```

6. Commit and push everything, then publish the task database: `npx bd dolt push --yes`. This writes `refs/dolt/data` and a branch `__dolt_remote_info__` to the git remote.
7. Optional, for looking into the database or versioned game data: `brew install dolt`.

Agent environments:

- Cloud (Claude Code, Codex): set `bash scripts/setup.sh` as the setup script and allow the hosts `api.polyhaven.com`, `dl.polyhaven.org` and `ambientcg.com` next to npm and GitHub. The script restores the Beads database, regenerates missing OpenSpec skills and links the skills folder. It needs Node 22.20 or newer.
- Antigravity: open the repository folder and run `bash scripts/setup.sh` once; it reads `AGENTS.md` and `.agents/skills/` by itself.
- First task for an agent: "Read AGENTS.md and GAME.md, create beads for the first milestone, scaffold the project with the always-installed packages, the test hooks and `npm run verify`, and show one screenshot of a lit cube."

Why these flags:

- `--skip-agents`: otherwise Beads appends about 80 lines to `AGENTS.md` (12,569 characters in testing, past Antigravity's reported 12,000 cap) and writes `.claude/settings.json`, `.codex/` and `.cursor/` files. The `beads-tasks` skill replaces that text.
- `--skip-hooks`: otherwise Beads installs five git hooks and sets `core.hooksPath`. Enable later with `npx bd hooks install` if you want them.
- `--scope project`: OpenSpec's default writes its skills to `~/.agents/skills/` on the machine, which a fresh cloud session does not have.
- Session hooks: `npx bd setup claude` and `npx bd setup codex` can make sessions run `bd prime` automatically. They edit agent config files, so review the diff before committing.

## Quality bar and assessment tools

`GAME.md` now has a Quality bar section (pillars, look, performance tiers, feel, content budgets, audio, review, hosting). The numbers in it are starting values for you to change. Tools per area, all free and open source:

| Area | Define in | Assess with | Run in testing |
|---|---|---|---|
| Look | `GAME.md`, skill `look-and-lighting` | Playwright golden screenshots from fixed cameras; `sharp` luminance statistics as exposure guard | yes |
| Frame time | skill `performance-budgets` | `renderer.info` counters; animation-frame intervals via `__game.bench`; Chrome CPU throttling and tracing through Playwright | yes, on software rendering |
| GPU time | same | WebGPU timestamp queries (`trackTimestamp`) | no, needs a real GPU |
| Download size | same | `rollup-plugin-visualizer` | yes |
| Leaks, soak | same | `renderer.info.memory`; JS heap through the Chrome DevTools protocol | yes |
| Threads | same | `comlink` with Rapier in a worker, tested in Vitest browser mode | yes |
| Feel | skill `game-feel` | frame-exact clips: Playwright stepping plus `ffmpeg` | yes |
| Content | skill `content-standards` | `scripts/asset-lint.mjs` (glTF Transform), glTF validator | yes |
| Levels by hand | same | Blender, exporting glTF with custom properties | no, Blender not available |
| Audio loudness | skill `game-audio` | `ffmpeg` `ebur128` and `loudnorm` | yes |
| Review | skill `review-loop` | gallery and clip as CI artifacts; playtest checklist | parts |
| Hosting | skill `deploy-hosting` | GitHub Pages through Actions; smoke test on the public URL | no |

On your own machine: `brew install ffmpeg` (clips, loudness), Blender if you build levels by hand, and a GitHub Actions self-hosted runner if you want real-GPU numbers on every PR. Lighthouse also ran, but its CPU metrics are meaningless under software rendering and the game's own first-playable mark is more useful, so it is not part of the kit.

Three findings changed the kit:

- The renderer redraws at most once per browser animation frame. Test hooks that render are now asynchronous; a synchronous benchmark loop reported 0.18 ms per frame, which was wrong.
- Timings must stay out of `snapshot()`, or identical runs no longer compare equal.
- Rapier's package is 1.6 MB compressed, more than three times the renderer. It must load after the first frame.

## Verification record

Date: 18 Dec 2026. Environment: Linux, Node 22.23, npm 10, headless Chrome with software rendering, no physical GPU.

## Run and passed

- `npm install` of the whole pinned stack in one project: no version or peer conflicts.
- TypeScript 7.1.2 typecheck of a slice using every runtime package: 0 errors (after adding a local `zzfx.d.ts`).
- Vite 8 production build of that slice. Everything imported eagerly gives one 6.6 MB chunk (2.3 MB gzip).
- Headless Chrome, WebGL 2 fallback: skinned character from a Meshopt + WebP GLB with 76 clips, TSL node material, bloom through `RenderPipeline`, Rapier physics, BVH raycast, navmesh path, koota, xstate, zustand, nanoevents, seeded RNG and noise, i18next, IndexedDB save, shared audio context for Three.js, Tone.js and zzfx. Screenshot looked correct.
- Headless Chrome, WebGPU backend: initializes and runs the same slice. Page screenshot is blank.
- `three.quarks/webgpu` particles and a `tsl-textures` material through the Vite dev server: rendered correctly on WebGL 2.
- Colyseus server and SDK client in Node: join, message, state sync, HTTP route.
- inkjs: compile via CLI and API, run, tags, choices, variables, save and restore.
- Vitest 5 with a fast-check property test.
- `vite-plugin-pwa` build with precache.
- glTF Transform: optimize with rig-safe flags, validate, inspect. KTX2 commands fail without the `ktx` program.
- Rapier: two worlds with the same steps give identical positions on this machine.
- manifold-3d boolean and mesh export in Node.
- ORM packing of an ambientCG material with sharp.
- OpenSpec 2.4.1: project-scope init for Claude Code, Codex and Antigravity (7 skills into `.agents/skills/`, `AGENTS.md` untouched), new change, status, instructions, validate, archive with spec merge. Generated skills screened for network calls and risky commands: none found.
- Beads 1.4.0 with embedded Dolt: init, create, dependencies, ready, claim, close, remember, prime; push to and restore from a git remote; two clones merging; eight parallel writers; a claim race (one winner, one clean failure); export and import of issues.
- The whole kit: first-time setup, then a fresh clone running `scripts/setup.sh`, which restored the bead and the memory. Second run changed nothing.
- Vitest browser mode in headless Chrome: renderer boot on WebGL 2, IndexedDB round trip, worker round trip.
- Vitest benchmark of Rapier and ECS step cost through the test-context `bench` API (a top-level `bench` import fails in this version).
- fast-check scheduler: found the race in a deliberately racy loader, passed for the fixed one.
- `@colyseus/testing`: eight concurrent clients, 200 messages, no lost updates.
- Quality lab scene (tone mapping, soft shadows, fog, bloom, skinned character): three tone mappers rendered; fixed-camera gallery; exposure statistics; byte-identical screenshots from two fresh pages; interpolation positions; 120-frame clip encoded with ffmpeg; CPU throttling; Chrome trace; leak probe (disposed objects return to baseline, undisposed ones show up in `renderer.info.memory`).
- Asset lint script on the KayKit knight; ffmpeg loudness measurement and normalization; bundle breakdown with Vite 8; Rapier in a worker through comlink (two workers, identical results, no special headers).

## Read but not run

- Electron, electron-vite, electron-builder, electron-updater.
- PostgreSQL with drizzle-orm (imports only).
- Vite HMR hot-swap pattern.
- KTX2 output and `KTX2Loader` wiring.
- `renderer.initTexture`, `HDRLoader`, `renderer.onDeviceLost` (typechecks).
- `@dgreenheck/ez-tree`, `nipplejs`, `@axe-core/playwright`, `animejs/adapters/three`.
- manifold-3d in the browser.
- The standalone Dolt CLI (2.8.4): installing it in the test environment was blocked, so `dolt` commands, Beads server mode and the versioned game-data pattern are from documentation only.
- `@colyseus/loadtest`.
- GPU timestamp queries, the colour grading LUT node, cascaded shadows and HDRI lighting.
- Input latency measurement, the device tier picker and the crash screen (patterns only).
- Blender level export; the GitHub Pages workflow; a self-hosted runner.
- Whether a cloud session's git proxy accepts `bd dolt push` (it writes `refs/dolt/data`). The fallback is in the `beads-tasks` skill.

## Assets checked

- KayKit Adventures pack cloned from GitHub: `LICENSE.txt` states CC0; contents as listed in the `assets-sourcing` skill.
- ambientCG API v3 and one material zip downloaded and unpacked.
- Poly Haven API: asset lists, file listing, API terms read.
- Quaternius Universal Animation Library: licence file and GLB inspected.
- Kenney: pack pages state CC0; pack contents not downloaded.
- `robots.txt` on 18 Dec 2026: kenney.nl and opengameart.org disallow AI agents; ambientcg.com allows all; polyhaven.com has no agent rule.

## Notes on the workflow tools

- `npm audit` reports high-severity advisories in `tar`, a dependency the two tools pull in to unpack their own downloads. It is a development-time dependency and nothing of it ships in the game. `brew install beads` and `brew install openspec` avoid the npm route on your own machine.
- Both tools collect anonymous usage statistics unless switched off; the setup script switches both off.
- `bd prime` tells agents not to keep markdown task lists, while OpenSpec writes a `tasks.md` per change. `AGENTS.md` settles it: `tasks.md` inside a change is allowed, one bead tracks the change.

## Not covered

- Real GPUs, Firefox, Safari, mobile devices.
- How agents actually behave with these instructions. A fair test: give the same first task to two sessions, one with this kit and one with only `GAME.md`, and compare the results.

## Agent platform facts used

- Codex reads `AGENTS.md` and `.agents/skills/`; combined instruction size limit 32 KiB by default.
- Antigravity reads `AGENTS.md` as a rule (reported cap 12,000 characters per rule file) and skills from `.agents/skills/`.
- Claude Code reads `CLAUDE.md` (here a one-line import of `AGENTS.md`) and `.claude/skills/`.
