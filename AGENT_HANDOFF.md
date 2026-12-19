# AGENT_HANDOFF

Handoff between coding agents on Collex (Claude Code, Codex, Antigravity). Read this after
`AGENTS.md` and before `npx bd ready`. Whoever ends a session updates it; the owner's rule is
that it is always current.

It holds what the tracking systems do not: the state of the checkout, the rules in force that
are not yet in `AGENTS.md`, decisions and how sure we are of them, and what the next agent
cannot see. Work items themselves live in Beads; this file only points at them by id, because
`AGENTS.md` allows no markdown task list outside an OpenSpec change.

## 1. Sender, receiver, trigger

| | |
|---|---|
| Sender | Claude Code (Fable 5.2 lead with Haiku, Sonnet and Opus subagents) |
| Receiver | any agent opening this repository next |
| Written | 19 Dec 2026, during the session, not at its end |
| Trigger | the owner asked for a standing handoff file; Antigravity built Builds 106 to 134 while Claude was not usable, and nothing recorded what was open |
| Trace | see `git log origin/main..main` for what is local and not pushed; last full `npm run verify`: Build 135, commit `2e61477` |

## 2. Rules in force (inherit these)

`AGENTS.md` is binding. On top of it the owner said, on 18 and 19 Dec 2026:

- Work only on `main`. Commit early and often with real commit messages. **Do not push** (code or `bd dolt push`) until the owner says so. This replaces the branch-and-PR step of `AGENTS.md` rule 12; the file itself still has the old wording (bead `Collex-jv3`).
- Always use Beads and OpenSpec. Every piece of open work is a bead. All functional logic is described in OpenSpec, spec first, with many concrete scenarios.
- Keep `README.md` current and sensible, and raise the build number in `src/build.ts` after major changes.
- Be sparing with tokens: Haiku for plain text, logic runs and test generation; Sonnet for scans; Opus for most other work; the lead model only for the hardest task.
- Many small, documented modules; each library behind one adapter file.
- Be careful with shaders: this is a game, not a shader demo.
- Budgets and look decisions in `GAME.md` are the owner's. Agents never approve their own look changes.

## 3. Where things live

| What | Where | State on 19 Dec 2026 |
|---|---|---|
| Work queue and project memory | Beads: `npx bd ready`, `npx bd list --status=open`, `npx bd memories` | current for everything found today; the old epic `collex-u3d` and its 14 children are stale (bead `Collex-2d5`) |
| Behaviour | OpenSpec: `openspec/changes/<name>/`, `npx openspec list`, `npx openspec view` | `openspec/specs/` is empty: no change was ever archived. Open changes: `first-playable-alpha`, `gameplay-rulebook`, `story-four-acts` (corrected against the code on 19 Dec 2026), `as-built-baseline` (15 capabilities that had no spec), `labyrinth-layouts`, `enemy-tactics-live` |
| Story | ink sources in `story/*.ink`, built by `npm run story:build`, played by `src/game/story/` (inkjs) | 4 acts; 4 tasks open in `story-four-acts` |
| World-building engine | our own hex generator in `src/sim/level/` (odd-r hexes, macro layouts, fBm elevation and moisture) with Labyrinthos cellular caves as one interior variant (`labyrinth.ts`, `labyrinthosAdapter.ts`) | caves committed today; not yet seen by the owner |
| Decision engine | Sutra rule tree for enemy intent (`src/sim/ai/sutraRules.ts`), Yuka and Kompute for steering (`yukaAgent.ts`, `komputeSteering.ts`) | live since 19 Dec 2026 for every awake enemy (`src/sim/systems/tactics.ts`); Kompute is still unused; hub NPCs and spawning do not use it yet |
| Look | `style-refs/` (79 pictures) and `style-refs/NOTES.md`, which translates each picture into the game | reviewed today; scores and the ten most valuable changes are in the notes of bead `Collex-hw7` |

## 4. In flight and not committed

The sending session runs subagents in parallel, each in its own file area. None of them
commits; the lead reviews, verifies and commits each result by path. If you find these files
modified and no agent running, the work was interrupted: read the bead, run `npm test`, then
finish it or ask the owner. Do not discard it.

| Work | Bead | Files in the working tree |
|---|---|---|
| Debug view: Beads, OpenSpec and ink viewers, three.js Inspector, a sample per library | `Collex-4hm`, `Collex-4ng` | `src/game/hud/debug/**`, `src/game/hud/debugAtlas.ts`, `src/engine/libraryRegistry.ts`, `scripts/vite-devdata.mjs`, `vite.config.ts`, `src/game/story/*` |
| Dark floors and a floor surface per tileset (artwork) | `Collex-hw7` | `src/game/view/level/{floor,lights}/**`, `tilesets.ts`, `public/assets/textures/**` |
| Hero silhouette and industrial weapons (artwork) | `Collex-hw7`, `Collex-jha` | `src/game/view/actors/{heroMesh,weapons,ornaments,character,rig,animate}.ts` |
| Enemy placement rules, density curve, ecology per tileset | `Collex-3qw`, `Collex-o9u` | `src/sim/level/**`, `src/sim/enemies/**`, `openspec/changes/enemy-placement/` |
| Mech models from atlas-09 through the asset pipeline (not wired into the game) | `Collex-jha` | `public/assets/characters/mech_*.glb`, `scripts/fetch-atlas-mechs.mjs`, `assets-src/SOURCES.md` |
| Level and XP in saves; level-up HP bonus | `Collex-fja`, `Collex-3lp` | `src/sim/systems/*`, `src/game/storage.ts`, `openspec/changes/level-persistence/` |
| Station names in prompts; reduced-motion setting | `Collex-msw`, `Collex-w0o` | `src/game/hud/hudSync.ts`, `src/engine/{gsapUi,animeThree,motion}.ts` |
| Old beads and task lists against the code | `Collex-2d5` | `openspec/changes/{first-playable-alpha,gameplay-rulebook,story-four-acts}/tasks.md` |

## 5. Open matters that no tracker fully holds

These have beads, but each needs context a bead title does not carry.

- **Nothing is verified end to end since Build 135.** Every commit since landed on typecheck and unit tests only (the working tree always held other agents' unfinished files). `npm run verify` must run once section 4 is empty; e2e goldens that show enemy positions, floors or the hero will change and need a deliberate update with the reason in the commit.
- **Licences (bead `Collex-reg`, owner decision).** `@yantra-core/sutra` and `labyrinthos` are AGPL-3.0, this repository is public, and `package.json` says `UNLICENSED`. Publishing the game with them means offering the whole game's source under AGPL terms. GSAP's licence is not an open-source licence, which `AGENTS.md` rule 6 requires. The owner asked for Sutra and Labyrinthos by name and has not yet been asked about the licence; today's work made both live in the game.
- **The documentation overstates the integration (bead `Collex-jv3`).** `README.md`, `src/engine/libraryRegistry.ts` and the debug atlas list libraries as loaded that nothing called. As of today: motion, Labyrinthos, Sutra and Yuka are live; Kompute is test-only; `@pixiv/three-vrm` is dead (`Collex-a5x`); the three-pathfinding navmesh is built on every level load and never queried (`Collex-meq`); Rapier downloads 4.3 MB and steps a world nothing reads (`Collex-a2n`).
- **Owner sign-off pending on look:** the simplified crate and road barrier (Build 135), the cave interiors, the panel entrances. Two props are still over the prop budget (`Collex-u61`).
- **The owner's wishlist of 19 Dec 2026 was vetted.** Verdicts and reasons are in `npx bd memories` (search `rejected`) and in the beads for what was adopted: yuka-kit `Collex-4yv`, scatter `Collex-8y7`, native mesh lines `Collex-vmr`, minimap `Collex-7p4`, menu stack `Collex-0ru`, grading and shaders `Collex-yxq`, enemy placement `Collex-3qw`, meshes `Collex-jha`, stats and avatar `Collex-vfo`. Second batch: the Codrops performance article could not be read (its site blocks AI agents; the owner must paste its rules); idlekit is adapted as our own growth curves (`Collex-8xy`); atlas-09 models are CC0 but its provenance file says they were generated from AI images, which the owner has been told and has not ruled on (`Collex-jha`).
- **Debug view.** The owner wants it very feature rich: a runnable sample for every library and the three.js Inspector (`Collex-4ng`), and viewers for Beads, OpenSpec and the ink story inside the game (`Collex-4hm`).
- **All functional logic into OpenSpec (bead `Collex-9vt`).** First pass committed. The bead's notes list the systems still without a spec. The writers found bugs that are now beads: level and XP not saved (`Collex-fja`), level-up HP bonus lost (`Collex-3lp`), tileset ecology unused by the spawner (`Collex-o9u`), conditional affixes are flat sums (`Collex-6kn`), camera values outside the `GAME.md` ranges (`Collex-c0k`).
- **The owner set a standing goal on 19 Dec 2026:** work through everything in Beads and OpenSpec without stopping, and start finding and creating real artwork.
- **Three HUD oddities** seen only under headless software rendering and not confirmed (`Collex-um3`).

## 6. How sure we are

| Claim | Basis | Confidence |
|---|---|---|
| Prop culling keeps sectors inside the triangle budgets | measured in a real browser on WebGPU and in tests | high |
| The six deleted props and the dropped font subsets are unused | grep by a Haiku agent, build checked | high for props; fonts: any text outside Latin, Latin Extended and Greek now falls back to a system font |
| Library use status in section 5 | a Sonnet audit that read import and call sites; one of its claims was wrong (`@gltf-transform/cli` is used by the asset scripts) | medium: re-check before deleting anything |
| Labyrinthos output depends only on our seed | library source read, 360 seeds swept, property test | high |
| Licence facts | `package.json` of the installed packages; other sites read by an Opus agent | high for Sutra, Labyrinthos, GSAP; medium for the rest |
| Style scores | one Opus agent, software-rendered 1280x720 captures; hub, inventory, pause and title were captured badly or not at all | medium to low for UI |

## 7. What this handoff does not carry

- The screenshots and contact sheets of the style review, the vetting downloads and the audit's raw notes were in a session scratch folder and are gone.
- The full text of the subagent reports. Their conclusions are in bead notes and `bd memories`.
- The owner's two wishlist pastes in full. Every item has a bead or a memory, but the owner's emphasis and wording do not.
- Hosts that must not be fetched are in `bd memories` (search `robots`).

## 8. Keeping this file honest

Update sections 1, 4 and 5 whenever a commit lands, an agent starts or stops, or the owner
decides something. Remove a matter from section 5 when its bead closes. If this file and Beads
disagree, Beads is right and this file is stale: fix it in the same commit.
