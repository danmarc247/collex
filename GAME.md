# GAME.md

Owner fills this in. Agents read it first and ask when a field is empty.

- Working title: Collex
- One-sentence pitch: A rain-soaked, top-down sci-fi action RPG in which enforcer Unit K-04 loots his way through the megacity Sector Zero and slowly learns that every fight, drop and line was staged for him alone.
- Genre and core loop (what the player does every 30 seconds): top-down action RPG. Push into a room, read the telegraphs, dodge-cancel through a mob, kill in masses, leave paint and slurry on the floor for good, pick up and compare loot, move on.
- Camera: top-down, at a high angle; the player can circle it around the map and zoom
- Scope: campaign "The Legend to Come" — 5 Sectors × 3 Zones + Finale (16 combat zones; the finale `wet_room_finale` is the extra last map of Sector 5) and 5 Outpost hubs (starting at Outpost-04), with hand-set anchors and semi-procedural layouts (see `docs/design-bible.md`)
- Campaign enemy count (owner, 21 Dec 2026): every generated floor of the 15 campaign zones holds 150 to 200 enemies in total, bosses and elites included. Packs keep their size; there are fewer of them. Campaign only: "later we will have much more enemies in ENDLESS play", so the endless Stacks keep their own, higher numbers.
- Combat routes (27 Dec 2026) keep the tutorial and five outposts unchanged. Place packs on one continuous sweep with occasional short detours and open a nearby gate after a full clear. Increase density on entry after player levels 5 and 10. Show enemies on the minimap only. All 15 zones scale after the first full campaign clear at level 27. Reach level 30 through replays before the finale.
- Art direction: stylized low-poly with deep normal-mapped wet textures: one character rig family, re-materialed dark with neon accents; wet, dirty, half-broken, flickering night city
- Equipment (owner, 23 Dec 2026): show worn armor and the equipped weapon. Keep Vanguard Breacher, Arc Technician and Optic Marksman subtly distinct, even with identical gear.
- Target devices: desktop browser
- Story and dialogue: yes
- Procedural levels: yes
- Multiplayer: no
- Desktop build: no (local browser play; no server and no accounts)
- Offline play: no
- Languages: en
- First milestone (the smallest playable thing): one Sector I map, generated from a seed, seen from the circling top-down camera in rain and neon. K-04 moves, dodge-rolls and swings a rebar-halberd; a mob of stand-ins attacks and dies; paint stays on the floor; loot drops and can be picked up; layered ambience plays. (Music came later, see Audio.)

## Out of scope

- Generated or sourced music. The owner supplies every loop (see Audio); agents add none.
- Multiplayer, accounts, servers, desktop build, offline shell.
- Any setting that is not science fiction.
- Names of, or references to, other games or franchises, anywhere: game text, code, docs, commits, PRs.
- Touch controls and phone layouts (until the target devices change).

## Quality bar

Numbers below are starting values. Change them here; skills and tests read them from this file.

### Design pillars

Three sentences every feature is tested against. A feature that serves none of them is cut.

1. Kinetic soup: mob combat is fast and weighty, and its mess (paint, slurry, loot) stays on the floor.
2. Wet neon decay: a dirty, half-broken, flickering night megacity that reads clearly from above and is heard as much as seen.
3. The staging shows: everything is a little too convenient, and the game (drops, actors, interface) quietly admits it, deadpan and slightly weird.

### Look (skill `look-and-lighting`)

- Tone mapping: NeutralToneMapping for stylized, AgXToneMapping for photoreal, ACESFilmicToneMapping for high-contrast neon noir. Exposure 1.0. Output sRGB. In use: ACESFilmicToneMapping.
- Lighting: one sun with soft shadows, hemisphere or HDRI fill, fog colour matched to the sky. Here the "sun" is a sodium floodlight at night; neon and broken fixtures add flickering local light.
- Post stack, in order: ambient occlusion (optional), bloom (subtle), colour grading LUT (optional), antialiasing.
- Palette (5 to 8 hex colours): night `#07090c`, wet concrete `#2a2e33`, sodium amber `#ffb347`, industrial cyan `#18e0d0`, neon magenta `#ff2e88`, arterial crimson `#d1123f`, ochre oil `#c8922a`, ultraviolet `#7a3cff`
- Scale: 1 unit = 1 m. Player height 1.7 m. Field of view 44 to 60 degrees.
- Exposure guard on the reference shot: mean luminance 35 to 55 of 255, clipped pixels under 1 %, crushed pixels under 18 %. The owner retained the dark reference on 23 December (mean 44.47, 14.04 % crushed).

### Performance (skill `performance-budgets`)

The owner accepted 50–55 FPS for the current release work on 23 December 2026.
The owner resumed performance work on 24 December. The table retains the long-term targets.

| Tier | Example device | Frame target | Resolution scale | Draw calls | Triangles | GPU memory |
|---|---|---|---|---|---|---|
| low | phone, old laptop with integrated graphics | 16.6 ms | 0.80 | 150 | 200k | 256 MB |
| mid | recent laptop with integrated graphics | 16.6 ms | 0.85 | 300 | 500k | 512 MB |
| high | desktop with a dedicated GPU | 8.3 ms | 0.95 | 600 | 1.5M | 1 GB |

The minimal and ultra presets use scales of 0.75 and 1.00 respectively.

- Simulation: all work for one step under 4 ms.
- Hitches: no frame over 33 ms during normal play.
- First playable frame: under 5 s on a 50 Mbit connection with an empty cache.
- Download: target 10 MB per zone or outpost, with a ceiling of 12 MB for higher-resolution textures. Boot, title and the first two places together under 25 MB: they are loaded before the title (owner, 30 December 2026).
- Real-GPU test machine used on 24 December 2026: Ryzen 9 9950X3D, GeForce RTX 5090, Windows 11 Pro, Brave (Chromium 159).

### Feel (skill `game-feel`)

See [Interaction feel](docs/interaction-feel.md) for the playtest baseline, controls, recovery and browser reload expectations.

- Rendering interpolates between simulation steps.
- Input to visible response: at most 2 frames.
- Camera smoothing 0.08 to 0.2 s. Animation blends 0.15 to 0.25 s.
- Every player action answers on at least two channels (animation, sound, particles, camera, HUD).

### Content (skill `content-standards`)

| Class | Triangles | Materials | Texture | File |
|---|---|---|---|---|
| hero character | 15k | 2 | 1024 | 4 MB |
| other character | 8k | 2 | 1024 | 3 MB |
| prop | 3k | 1 | 1024 | 2 MB |
| kit piece | 2k | 1 | 1024 | 1 MB |

The seven Gallery devices share a single 2048 px atlas and a combined 1.4 MB download limit (1536 px / 1 MB for Foundry).

- Texel density: 256 px per metre for stylized, 512 for photoreal.
- Levels are built in: code and data

### Audio (skill `game-audio`)

- Samples normalized to -18 LUFS integrated, true peak at most -1.5 dB. One limiter on the master output.
- Music: the owner supplies seamless loops, one per slot, 42 in all: main menu (1), hubs (5), each zone with the finale (16), each zone's boss encounter plus the Sector II capstone (17), won game (1), refused finale (1), credits (1). No music is generated. A slot without a file is silent. File names: `CUSTOM_MUSIC.md`.
- All other sound is effects and many blended ambience layers through shared reverb and delay, tied to place and to the lighting (a flickering tube is also heard).

### Review (skill `review-loop`)

- Every PR that changes what the player sees or feels carries a clip and the fixed-camera gallery.
- The owner signs off on look and feel changes. Agents do not self-approve them.

### Hosting (skill `deploy-hosting`)

- Target: GitHub Pages
- Public URL: https://danmarc247.github.io/collex/

## Decisions log

Agents append one line per decision that changes how the game is built: date, decision, reason.

- 2026-12-18: Brief filled in from the owner's design bible (`docs/design-bible.md`) and session request. Fields marked "assumed" were not stated and wait for the owner.
- 2026-12-18: Scaffold uses the always-installed packages only, plus `@types/node` for the config and test files. Reason: add feature packages when a feature needs them (AGENTS.md rule 6).
- 2026-12-18: Scenes move one camera between named views instead of holding one camera per view. Reason: the post pipeline binds a single camera.
- 2026-12-21 (owner): Every character keeps a separate stash; no shared tab for now.
- 2026-12-21 (owner): Bosses get signature relics, starting with the three of Sector I. Agents pick relics and effects within the rarity gates (`boss-signature-relics`).
- 2026-12-21 (owner): Four enemy support roles, none in Zone 1, one new role per Zone from Zone 2 to 5 (`enemy-support-roles`).
- 2026-12-21 (owner): Optional places in Zones are a trial in Zones 2 and 3 (`zone-points-of-interest`). The owner judges it before it spreads.
- 2026-12-21 (owner): No detailed plans for play after the finale. Once all 15 Zones are cleared, every Zone follows the player's level, and still does after the finale (`campaign-level-pacing`).
- 2026-12-21 (owner): A game closed in a Zone restarts that floor with all enemies back; earned XP and loot stay. Enemies already killed in that Zone run pay nothing again, so it cannot be farmed (`save-recovery-and-resume`).
- 2026-12-21 (owner): The plan `endless-stacks-and-modifiers` is withdrawn, with its code and spec. Endless play may come later with a new plan.
- 2026-12-21 (owner): After the `renewal` ending it still rains and the staff barely remember. The closing talks in which the rain has stopped belong to the three refusal endings; `renewal` gets its own short set.
- 2026-12-21 (owner): Teddy has two laughs on tape: K-03's first, then K-04's own at Outpost V.
- 2026-12-21 (owner): In chapter 16 the Pale Sovereign rises after the twelve operatives fall. The `renewal` ending is set only after that fight. The owner approves the new lines.
- 2026-12-21 (owner): Chapter 14 (K-04 is the night writer) plays from Outpost IV on, not earlier.
- 2026-12-21 (owner): Of the 16 story choices that are stored but never read, two or three get a payoff and the rest are removed.
- 2026-12-21 (owner): The Pale Sovereign talks. It is an overly polite host built from the player's own satisfaction telemetry, slightly technical in tone, and plain-spoken once its core opens. This replaces the silent version.
- 2026-12-21 (coordinator, on the owner's instruction to decide open questions; the owner can change each): the fields marked "assumed" above count as confirmed for planning: stylized low-poly, desktop browser, no desktop build, no offline play, GitHub Pages as the hosting target. Nothing gets published by this.
- 2026-12-21 (coordinator, same instruction): the hero stays 1.7 m tall, as built. The exposure guard applies only to the reference shot, not to dark Zones.
- 2026-12-21 (coordinator, same instruction, provisional): bosses last 60 to 180 s with halberd, baton and shotgun in the scripted measurement. With fewer enemies per floor, the expected loot of a Zone stays as it was (items: changed on 22 Dec, see below).
- 2026-12-22 (owner): Approved after before/after pictures and numbers: enemies get their arms and legs, the UI polish pass, and the shorter boss fights in Sectors I to III (about 40 to 160 s with halberd, baton or shotgun and 30 to 46 s with the rifle in the scripted measurement; it was about 490 s in Corroded Noir).
- 2026-12-22 (owner): Traps get a more metal, technical look before they go into the game, and stand along the route instead of in one corner. Their number stays for now and goes up later.
- 2026-12-22 (coordinator, on the owner's delegation): with fewer enemies per floor a kill drops items as often as before, so the bag does not fill three times as fast; a Zone pays about 90 to 300 items. Scrip, tape and redactions per Zone stay as they were.
- 2026-12-22 (owner): No generated music. The owner supplies loops for the main menu, the hubs, each zone, each zone's boss encounter, the won game and the credits: 41 slots (`owner-music-loops`). This replaces "No music" and the layered-score plans `music-score` and `dynamic-loop-music-system`.
- 2026-12-22 (owner): Refusing the final fight gets its own loop, `refused.mp3`, which makes 42 slots. It plays under the last words and at the prompt after the Collapse; the Collapse itself keeps its own sound (`refusal-music-loop`).
- 2026-12-23 (owner): Old specs are discarded. Withdrawn, because newer work replaces them: the four `class-*` changes, `rare-enemy-affix-system`, `arpg-campaign-and-build-depth` and `avatar-pose-view`. The live chassis profiles stay as they are.
- 2026-12-23 (owner): Look and feel approved as built for the level gap, menus, finale, enemy density, Foundry fairness, word-by-word text, tileset grades, cave rooms, hero, calmer flicker, Controls tab, Sector size, Outpost characters and rarity colours. Items that are off by default, such as the grades, stay off.
- 2026-12-23 (owner): No formal release and nothing deferred. Work goes straight to `main`, merged early, committed and pushed.
- 2026-12-23 (lead session, on the owner's request to remove outdated and duplicate plans): 16 plans withdrawn, because the live game already covers them in another form or an owner decision excludes them: the five `weapon-*` changes, `game-changing-active-skills-catalog`, `player-skill-tree-and-passive-matrix`, `crafting-sockets-and-tier6-paradox`, the movement course and the training bay of Outpost-04, `zone-subdeck-media-and-cyanotype` (Sector I stays free of hazards), `hub-outposts-2-to-5-services` (merged into `outpost-trade-and-bench-access`), `pixel-glitch-warp-transitions`, `kinetic-editorial-ui`, `zero-popin-dynamic-asset-streaming` and `audio-foley-and-dynamic-ambience`. Kept as beads: Collex-gad.3.3, 7tb8 and du61. The texts stay in the git history; the owner can bring any of them back.
- 2026-12-23 (owner, "go with your recommendations"): The finale keeps its current difficulty until the owner has played it. Outpost II gets two consumables that work by themselves, with no new key: one lowers heat, one reduces slipping. Each boss of Sectors II to IV gets one signature relic. Bosses appear at least 8 m away, as built.
- 2026-12-23 (owner, same answer): Outside the walkable floor is pure black; `void-chasm-sky` is dropped. The outline is the only wall display. The final arena opens onto daylight as a backdrop behind the dark floor. The finale is called "SUB-LEVEL 00 // CONDENSER PLENUM".
- 2026-12-24 (owner) Nearby Outpost-04 operators show their generated idle lines. Retire call-boxes and the sump mechanic. Apply full enemy ailment buildup. Guards can pursue beyond six meters. Keep the current resolution scales in the quality table.
- 2026-12-24 (owner) Use each late boss’s own transitions. Sectors III and IV shift at 75, 50 and 25 % health. The Sector IV capstone shifts at 50 and 25 %, and the finale at 75 and 40 %.
- 2026-12-24 (implementation) The three attack speeds in III and IV change at 50 and 25 %.
- 2026-12-23 (owner, same answer): Bosses without sector-specific rules change phase at 66 and 33 % health, whatever caused the damage. Only enemy figures that visibly slide or bend badly are rebuilt; 15 joints are accepted. Below 20 FPS for 10 s the game offers lower quality, once per session.
- 2026-12-23 (owner, same answer): Dropped: the codex, the endless Stacks as a playable place (the scene id `stacks` stays, because the finale uses it) and the tileset of medium brightness, until the owner names a place for it.
- 2026-12-23 (owner, "accept without my look for now"): Look, feel and sound changes that are built and tested count as accepted without the owner's look. This is provisional: every such change keeps its Debug → REVIEW jump, and the owner can reopen any of them. It does not replace a playtest that decides on tuning.
- 2026-12-24 (owner, "Finish all of them. Unblock all blocked beads. Work unattended. Confirm everything you can."): In the night of 23 to 24 December open questions of the OpenSpec changes are decided with the recommended option by the lead session. Each such decision is listed below or in the `design.md` of its change, and the owner can reopen any of them.
- 2026-12-24 (lead session, under that order): The Pale Sovereign's ground fissure stays in. Over 10 seeds per weapon nobody died and nothing got longer; the fight with the baton is 23 % shorter (median 373 s to 287 s), the others 1 to 4 %. To take it out, remove `'fissure'` from `ORDER` in `src/sim/systems/finaleSovereign.ts`.
- 2026-12-24 (lead session, same order): Outpost V does not collapse and the water of the last arena does not conduct electricity. A destroyed Outpost would break free roam after the campaign, and water damage would punish one story ending. Withdrawn as well: sliding on wet asphalt, ferrofluid drag for K-04's own steps and a camera kick on top of the approved shake.
- 2026-12-24 (lead session, same order): Breakable cover crates are withdrawn. Outpost transitions keep their variants in the arrival overlay, with no extra picture effect. The HUD may read simulation data; only the borders that exist today are enforced. 18 open numbers of the rulebook now state what the game does ("Settled numbers" in the `design.md` of `gameplay-rulebook`). Rigged offers cost +10 Friction and one logged anomaly.
- 2026-12-24 (lead session, same order): No new strength curves for equipment and enemies. The owner's wish that the Pale Sovereign is the hardest fight is not met by the measurements (2.46 health bars lost at Frost Monolith, 2.02 in the finale). That needs the owner's playtest: bead Collex-zepq.
- 2026-12-24 (lead session, same order): Light walls are 9 m tall in Sectors and 11.7 m in Outposts. They are measured with a figure of 1.8 m; the hero stays 1.7 m. Their size, number and look are accepted for now without the owner's look (REVIEW jump `light-walls`).
- 2026-12-24 (lead session, same order): The stations and operators of Outposts II to V use the models of Outpost-04, tinted per Sector. No separate models are made for them. Built in Collex-qrk.
- 2026-12-24 (lead session, same order): In Sodium Lightbox the rig cools away from pools and vents, so that heat alone does not kill a hero who fights on one spot for a minute. Points of interest prefer places that no wall hides from the camera. With *Reduce flashing* on, the hero does not flash when struck, and on white floors a hit is red instead of white.
- 2026-12-25 (lead session, on the owner's instruction "Resolve all open questions"): Confirmed all previously assumed GAME.md fields (stylized low-poly with deep normal-mapped textures, desktop browser, no desktop build, no offline play, GitHub Pages target at `https://danmarc247.github.io/collex/`) and added `.github/workflows/deploy.yml` per `deploy-hosting`.
- 2026-12-30 (owner): In narrow places the wall in front of the player drops to a low edge, only close to the player. Outlines stay for everything else. This replaces "The outline is the only wall display" of 2026-12-23.
