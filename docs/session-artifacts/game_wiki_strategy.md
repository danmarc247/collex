> **Artifact State:** `ACTIVE / UNIMPLEMENTED` (as of 2026-12-21, HEAD `6374db6`). Tracked in Beads under `Collex-kmbd`. Check `npx bd show Collex-kmbd` and `openspec/` before starting work.

# Collex Mechanics Wiki — Information Architecture & Strategy

> **Scope:** Player-facing **game mechanics only** — zero story spoilers, zero narrative dumps, zero references to other games or franchises (`GAME.md` Out-of-Scope rule). At most brief 1-line atmospheric diegetic headers where helpful for orientation.

---

## 1. Codebase Terminology & Mechanics Audit

Before defining the Wiki structure, a read-only audit of `docs/engineering/arpg-terminology-map.md`, `docs/engineering/campaign-zone-level-table.md`, and `src/sim/` confirms several places where the live simulation and HUD use **updated canonical names** rather than early draft names from `docs/design-bible.md`. The Wiki **must exclusively use the live codebase terms**:

| Concept | Stale Draft Term (Avoid) | Canonical Live Codebase Term (Use) | Source of Truth |
|---|---|---|---|
| **Hub Name** | Greenroom-04 | **Outpost-04** (`projection_sanctuary`), plus Outpost II–V | `docs/engineering/campaign-zone-level-table.md` |
| **Hub NPCs** | Merchant-09 / Gaffer / Script Supervisor | **Pell Hargreave** (`merchant`), **Dr. Maren Solis** (`gaffer`), **Vesper Kroll** (`supervisor`) | `docs/engineering/arpg-terminology-map.md` |
| **Salvage Currency** | Tape & Bolts | **Alloy & Bolts** (internal id: `tape`) | `docs/engineering/arpg-terminology-map.md` |
| **Endgame Currency** | Redactions | **Cipher Keys** (internal id: `redactions`) | `docs/engineering/arpg-terminology-map.md` |
| **Weapon Classes** | Rebar-Halberd, Shock-Baton, Pneumatic Shotgun, Telephoto Rifle, Prop-Tool | **Sonic Pole-Cannon** (`halberd`), **Arc-Baton** (`baton`), **Pneumatic Cannon** (`shotgun`), **Rail-Rifle** (`rifle`), **Rigged Floodlight** (`proptool`) | `src/sim/items/types.ts` (`WEAPON_CLASS_NAMES`) |
| **Armor / Gear Slots** | Gloves, Talisman, Gem, Frame | **Forearm Rig** (`gloves`), **Lanyard** (`lanyard`), **Optic Lens** (`lens`), **Cue Core** (`cue`), **Socketed Rig Frame** (Tier 5) | `docs/engineering/arpg-terminology-map.md`, `src/sim/items/types.ts` |
| **Item Tiers (1–6)** | White/Blue/Yellow/Orange/Crimson/Prismatic | **Common** (`Issue`), **Uncommon** (`Field-Modified`), **Rare** (`Contraband`), **Epic** (`Auteur Prototype`), **Legendary** (`Socketed Rig Frame` / `Director's Cut`), **Artifact** (`Unredacted Paradox`) | `docs/engineering/arpg-terminology-map.md` |
| **Vitals & Progression** | Health / Mana / Level | **Integrity** (HP), **Stamina / Energy**, **Unit Level (`LV 01`–`LV 30`)**, **Telemetry XP**, **Item Level (`ILVL`)**, **Stimpack (`Q`)** | `docs/engineering/arpg-terminology-map.md` |
| **Secondary Meters** | Satisfaction | **Rating / Compliance** (`0–100`) and **Entropy / Friction** (`0–100`) | `src/sim/systems/rating.ts` |
| **Storage** | Backpack / Bank | **Cargo Bay** (40 slots) & **Stash Locker** (3 tabs × 40 slots) | `docs/engineering/arpg-terminology-map.md` |
| **Spec / Class** | Class | **Chassis Profile** (**Vanguard Breacher**, **Arc Technician**, **Optic Marksman**) | `src/sim/systems/chassisProfiles.ts` |

**Terminology Resilience Rule:** Because `arpg-terminology-map.md` allows 1-place label renames in `WEAPON_CLASS_NAMES`, `DYNAMIC_RARITY_TIERS`, and `src/game/hud/strings.ts`, every Wiki lemma refers to concepts by their **canonical display name** and never hardcodes internal save keys (`tape`, `redactions`, `halberd`) in player-facing prose (except in YAML tags if needed for automated checks).

---

## 2. Repository Folder Structure

### Recommendation: `docs/wiki/` (with `docs/wiki/media/`)

Store the entire mechanics wiki at **`docs/wiki/`** rather than top-level `wiki/` or `public/wiki/`:

- **Why `docs/wiki/` over `/wiki/`:** Keeps root clean alongside `docs/engineering/`, `docs/story/`, and `docs/lore/` (which holds narrative notes — kept strictly separate from `docs/wiki/`).
- **Why `docs/wiki/` over `public/wiki/`:** Files in `public/` are copied unconditionally into `dist/` and risk confusion with live boot assets. Keeping Markdown in `docs/wiki/` ensures **0 KB impact on initial boot** (`GAME.md` enforces `< 5 MB` boot/first view) while allowing Vite (`?raw` / `import.meta.glob`) or a build-time index script to bundle/lazy-load the exact same files later.
- **Media path strategy:** Store canonical images in `docs/wiki/media/` so relative links (`![Prop Table](./media/outpost-stations--prop-table.webp)`) render natively on GitHub, in IDEs, and in Markdown previews. When the in-game modal ships, a tiny Vite asset rule or build step mirrors `docs/wiki/media/*.webp` into `dist/wiki-media/` (fetched strictly on-demand when the user opens a lemma).

```text
docs/
  wiki/
    _Index.md                         # Category portal & navigation hub (rendered as Wiki Home)
    _manifest.json                    # Optional auto-generated index for fast search (built by wiki:sync)
    media/                            # On-demand compressed WebP captures (git-tracked, budget-capped)
      zone-0-prologue--corridor.webp
      outpost-stations--prop-table.webp
      ...
    # --- Core & Controls ---
    Controls_and_Targeting.md
    Zone_0_Prologue.md
    Combat_and_Stagger.md
    Compliance_and_Friction.md
    Death_Penalty.md
    # --- Character & Builds ---
    Unit_Level.md
    Stats_and_Damage_Math.md
    Chassis_Profiles.md
    Passive_Matrix.md
    Survival_Passives.md
    Active_Skills.md
    # --- Gear, Loot & Economy ---
    Weapons_and_Classes.md
    Armor_and_Sockets.md
    Item_Tiers.md
    Currency_and_Loot.md
    Outpost_Stations.md
    # --- Combat Systems & World ---
    Ailments_and_Combos.md
    Destructible_Props.md
    Enemy_Affixes.md
    Boss_Phases.md
    Floor_Descent_and_Extraction.md
    Campaign_Zones.md
    Endless_Stacks.md
    Bestiary_and_Codex.md
```

---

## 3. Classical Lemma Taxonomy & Cross-Link Map

Every lemma is a focused, single-topic reference article (`PascalCase_With_Underscores.md`) written in **mechanics-only** neutral telemetry style.

### Core Lemma Map (24 Focused Lemmas)

| Category | Lemma File | Scope (Verified Against `src/sim/`) | Key Cross-Links ("See Also") |
|---|---|---|---|
| **Getting Started** | `Controls_and_Targeting.md` | Keyboard/Mouse (`WASD`, click-to-move, `Shift` stand-attack, `Space`/`LShift` dodge, `Q` stim, `1–4` skills, `F`/`E` interact, `I`/`Tab` Cargo Bay, `Z`/`C`/middle-drag orbit, wheel zoom) & Gamepad chords. | `Zone_0_Prologue.md`, `Combat_and_Stagger.md` |
| **Getting Started** | `Zone_0_Prologue.md` | 28×14 hex onboarding corridor (`move` → `dash` → `combat` vs 3 Lv 1 Drones → `pickup_and_equip` K-04 Issue Arc-Baton → `enter_hub` into Outpost-04). | `Controls_and_Targeting.md`, `Outpost_Stations.md` |
| **Progression** | `Unit_Level.md` | `LV 01`–`LV 30` curve, Telemetry XP (`xpForLevel`), full Integrity/Energy restore on level-up, `ILVL` separation (dropped items stay fixed at drop level), Lv 6 / Lv 16 / Lv 20 / Lv 30 milestones. | `Stats_and_Damage_Math.md`, `Chassis_Profiles.md`, `Death_Penalty.md` |
| **Progression** | `Chassis_Profiles.md` | Reconfigurable specs at Outpost Calibration Bench (**Vanguard Breacher**, **Arc Technician**, **Optic Marksman**); zero item restrictions; Lv 1–5 early nudge (≤ 5%), Lv 6 mid perk, Lv 16 endgame keystone; free respec Lv 1–10, Scrip fee Lv 11+. | `Unit_Level.md`, `Passive_Matrix.md`, `Outpost_Stations.md` |
| **Progression** | `Passive_Matrix.md` | Connected undirected graph from `core_telemetry` across **Ballistics / Impact**, **Arc / Capacitor**, **Optics / Mobility** (`minor`, `notable`, `keystone`); connectivity rules for refunding; 100 Scrip Outpost respec. | `Chassis_Profiles.md`, `Stats_and_Damage_Math.md` |
| **Progression** | `Survival_Passives.md` | All 8 defensive/cheat-death passives (`Emergency Capacitor`, `Reactive Carapace`, `Kinetic Siphon`, `Thermal Grounding`, `Evade Phase`, `Adrenaline Surge`, `Auto-Stim Injector`, `Reinforced Bulkhead`), unlock levels & cooldowns. | `Combat_and_Stagger.md`, `Ailments_and_Combos.md` |
| **Combat** | `Combat_and_Stagger.md` | Fixed 60 Hz step rules, 3-hit combo windows (`24` steps), dodge i-frames (`12` of `15` steps, `20` energy, `22`-step cooldown), stagger buildup, persistent floor paint & slurry movement interaction, Stimpack (`45%` heal over `60` steps). | `Weapons_and_Classes.md`, `Ailments_and_Combos.md`, `Active_Skills.md` |
| **Combat** | `Stats_and_Damage_Math.md` | Exact formulas from `sheetNumbers.ts` & `rating.ts`: `maxHpFor`, `weaponLevelMult`, `sheetWeaponDamage`, Armor DR (`100 / (100 + armor)`), flat vs `%` stacking, crit chance/mult, `Rating` vs `stillCritPct`. | `Unit_Level.md`, `Weapons_and_Classes.md`, `Item_Tiers.md` |
| **Combat** | `Active_Skills.md` | 16 item-granted active skills across 4 archetypes (`space_cc`, `elemental_overdrive`, `mobility_deception`, `telemetry_breaker`), hotbar slots `1–4` assignment/swapping, paint synergies & ailment triggers. | `Ailments_and_Combos.md`, `Weapons_and_Classes.md` |
| **Combat** | `Ailments_and_Combos.md` | Player ailments (`Burn` — dodge sheds; `Poison` — stim cleanses; `Shock` / `Static Debt`), Enemy ailments (`Burn`, `Poison`, `Shock`, `Cryo` buildup/decay/immunity), and 5 Combo Detonations (`Thermal Shock`, `Overload`, `Volatile Slag`, `Corrosive Melt`, `Shatter`). | `Combat_and_Stagger.md`, `Active_Skills.md`, `Destructible_Props.md` |
| **Combat** | `Compliance_and_Friction.md` | **Rating / Compliance** (`0–100`, kill streaks in 3 s window, decay on inactivity, loot/feedback intensity) vs **Entropy / Friction** (`0–100`, unscripted acts like breaking camera posts or stillness, raises the Tier 6 / Artifact chance from character Lv 25). | `Item_Tiers.md`, `Endless_Stacks.md`, `Destructible_Props.md` |
| **Combat** | `Death_Penalty.md` | Level-gated penalty (`LV 1–19`: 0% loss; `LV 20–29`: 10% Scrip; `LV 30+`: 10% Scrip + 5% current-level XP, never de-levels), floor checkpoint reset, Hub respawn & post-death merchant armor restock (`min(deaths, 3)` pre-calibrated). | `Unit_Level.md`, `Outpost_Stations.md`, `Floor_Descent_and_Extraction.md` |
| **Items & Economy** | `Weapons_and_Classes.md` | All 5 weapon classes (**Sonic Pole-Cannon**, **Arc-Baton** + Static Debt, **Pneumatic Cannon**, **Rail-Rifle** + stillness crit, **Rigged Floodlight**), combo timings, arcs, ranges, and projectiles. | `Combat_and_Stagger.md`, `Armor_and_Sockets.md`, `Active_Skills.md` |
| **Items & Economy** | `Armor_and_Sockets.md` | Gear slots (`weapon`, `head`, `chest`, `gloves` Forearm Rig, `boots`, `lanyard`), **Optic Lens** (`sodium_overdrive`, `chromatic_shearing`, `industrial_cyan`, `monochrome_bleach`) & **Cue Core** (`missed_mark`, `budget_cut`, `second_take`, `cut_to_black`) rules. | `Item_Tiers.md`, `Outpost_Stations.md` |
| **Items & Economy** | `Item_Tiers.md` | 6-tier rarity progression (**Common** `Issue` → **Uncommon** `Field-Modified` → **Rare** `Contraband` → **Epic** `Auteur Prototype` → **Legendary** `Socketed Rig Frame` → **Artifact** `Unredacted Paradox`), unlock by character level (Lv 1 / 3 / 6 / 12 / 18 / 25), Paradox Affixes, and item locking. | `Currency_and_Loot.md`, `Compliance_and_Friction.md`, `Armor_and_Sockets.md` |
| **Items & Economy** | `Currency_and_Loot.md` | **Scrip**, **Alloy & Bolts**, **Cipher Keys**, **Cargo Bay** (40 slots), **Stash Locker** (3×40 tabs), loot filters, scrap yields, Vending Machine gamble odds (incl. 5% **Prop Brick**). | `Item_Tiers.md`, `Outpost_Stations.md`, `Compliance_and_Friction.md` |
| **Hubs** | `Outpost_Stations.md` | Outpost stations & NPCs (**Pell Hargreave**, **Dr. Maren Solis**, **Vesper Kroll**, **Prop Table** Calibration `+0..+15` & Strip Paint, **Dubbing Booth** affix reroll, **Vending Machine**, **Calibration Bench**, **Ballistics Proving Bay** 3 target modes, **Stash Locker**, Outpost Standing). | `Currency_and_Loot.md`, `Chassis_Profiles.md`, `Campaign_Zones.md` |
| **World & Enemies** | `Destructible_Props.md` | 5 Cover Tiers (`wood_crate` to `vault_bulkhead`), shatter thresholds, LoS/collision & high-caliber penetration, plus 4 hazard types (Slag Canisters chain-detonation, Coolant Conduits 40% slow, Pressure Vents, Arc Pylons) & Camera Posts (+Friction). | `Combat_and_Stagger.md`, `Ailments_and_Combos.md`, `Compliance_and_Friction.md` |
| **World & Enemies** | `Enemy_Affixes.md` | 6 enemy kinds (`standin`, `drone`, `enforcer`, `heretic`, `runner`, `understudy`), the 12-affix pool (`Thermal Slag` through `Volatile Core`), roll caps by Zone Level (Lv 2+, Lv 10, Lv 20, Lv 30), and anti-clumping rules. | `Campaign_Zones.md`, `Boss_Phases.md`, `Bestiary_and_Codex.md` |
| **World & Enemies** | `Boss_Phases.md` | Zone Boss spawn rules (`activeLevel + 3`, 6–8 m ahead, 120-step summon telegraph), 3-phase choreography (`66%` & `33%` HP), `0.8 s` (`48`-tick) invulnerable phase-shift knockback pulse, pattern escalation, guaranteed boss payout. | `Floor_Descent_and_Extraction.md`, `Enemy_Affixes.md`, `Campaign_Zones.md` |
| **World & Enemies** | `Floor_Descent_and_Extraction.md` | 3–5 sequential one-way floors (`NO BACKTRACK`), floor escalation profile, Sector Clearance Gauge, straggler pings, Boss summon on final floor, Extraction Gate unlock & checkpoint saves. | `Campaign_Zones.md`, `Boss_Phases.md`, `Death_Penalty.md` |
| **World & Enemies** | `Campaign_Zones.md` | Sectors I–V (15 fixed-level Zones, Lv 1–26) → Post-15 dynamic scaling unlock (`~Lv 27 → Lv 30`) → Lv 30 Finale Zone (`wet_room_finale`, mechanics/level gate only, zero story spoilers). | `Floor_Descent_and_Extraction.md`, `Enemy_Affixes.md`, `Outpost_Stations.md` |
| **Endgame** | `Endless_Stacks.md` | Depth `1–10,000` scaling (`1.15x` HP, `1.08x` dmg, `1.07x` hazard per depth), seeded Sector Mutators, and Tier 6 (**Artifact**) drops from character Lv 25, with a higher chance the higher the Friction. Depth never unlocks a tier. | `Compliance_and_Friction.md`, `Item_Tiers.md`, `Campaign_Zones.md` |
| **Reference** | `Bestiary_and_Codex.md` | Codex & Bestiary dossier progression (Kill thresholds `1` = silhouette, `5` = tactical weakpoints, `15` = provenance; armament & telemetry archive completion tracking). | `Enemy_Affixes.md`, `Boss_Phases.md` |

---

## 4. Classical Wiki Lemma Template & Pure-Markdown Spec

Every lemma follows a **strict pure-Markdown subset** so that it renders identically on GitHub, in documentation tools, and inside a future **In-Game Mechanics Wiki Modal** without requiring an HTML sanitizer or custom parser extensions.

### Allowed vs. Disallowed Markdown Subset

- **Allowed:** YAML frontmatter (`---`), ATX headings (`#`, `##`, `###`), GFM pipe tables (`| Key | Value |`), bold/italic/inline code, fenced code blocks (only for math/controls, never Mermaid in player-facing lemmas unless supported), relative Markdown links (`[Unit Level](./Unit_Level.md)` or `./Unit_Level.md#milestones`), relative WebP image refs (`![Alt text](./media/slug--subject.webp)`), bullet/numbered lists, standard blockquotes (`> Note: ...`).
- **Disallowed:** Zero raw HTML (`<table>`, `<div>`, `<br>`, `<details>`, `<img>`, `<span>`), zero MDX/JSX, zero MediaWiki `[[brackets]]`, zero external URLs.

### YAML Frontmatter Schema (Zod-Validated)

Every lemma begins with this exact frontmatter block:

```yaml
---
id: chassis_profiles          # snake_case unique ID matching filename
title: Chassis Profiles       # Display title in Wiki & Modal header
category: character           # getting-started | progression | combat | items | hubs | world | endgame | reference
tags:                         # Search & cross-filter keywords
  - spec
  - respec
  - vanguard-breacher
  - arc-technician
  - optic-marksman
minSector: 1                  # 0 = Prologue, 1..5 = Sector I..V, 6 = Endgame/Stacks (progressive disclosure hint)
spoilerSafe: true             # Must ALWAYS be true in docs/wiki/ (enforced by wiki:check)
updatedBuild: 138             # Build number from src/build.ts at last verification
---
```

### Canonical Lemma Layout (Example: `Death_Penalty.md`)

```markdown
---
id: death_penalty
title: Death Penalty
category: combat
tags:
  - respawn
  - scrip
  - xp
  - outpost
minSector: 1
spoilerSafe: true
updatedBuild: 138
---

# Death Penalty

> A combat defeat extracts Unit K-04 to the active Outpost Hub with Integrity and Energy restored, applying a Unit-Level-gated recovery deduction.

| Infobox | Details |
|---|---|
| **Applies To** | Combat Zones (Sectors I–V, Endless Stacks) |
| **Safe Zones** | Outpost Hubs (no combat defeat possible) |
| **Level Gates** | Lv 1–19 (Free) / Lv 20–29 (Scrip) / Lv 30+ (Scrip + XP) |
| **De-Leveling** | Never (`current XP` clamped at `0`) |
| **Hub Side Effect** | Resets active Zone floor checkpoint; refreshes Vendor stock |

## Penalty Curve by Unit Level

<!-- GENERATED:START death-penalty-table -->
| Unit Level Band | Scrip Loss | Current-Level XP Loss | De-Level Possible? |
|---|---|---|---|
| **LV 01–19** | `0%` | `0%` | No |
| **LV 20–29** | `10%` (floored) | `0%` | No |
| **LV 30** | `10%` (floored) | `5%` of current XP | No |
<!-- GENERATED:END death-penalty-table -->

## What Happens on Respawn

1. **Hub Return:** K-04 respawns at the Outpost Hub governing the active Sector (e.g., [Outpost-04](./Outpost_Stations.md) for Sector I) with full Integrity and Stamina / Energy.
2. **Checkpoint Reset:** Unfinished progress inside the active multi-floor Zone resets to Floor 1. Completed Zone unlocks and banked Stash Locker items remain intact.
3. **Vendor Refresh:** All Outpost vendors restock immediately. After a death, [Pell Hargreave](./Outpost_Stations.md) biases stock toward Armor and Retention gear, pre-calibrated up to `min(deaths, 3)` pips.

## See Also

- [Unit Level](./Unit_Level.md) — Level gates and XP thresholds
- [Floor Descent and Extraction](./Floor_Descent_and_Extraction.md) — Extraction checkpoints vs. mid-Zone defeat
- [Outpost Stations](./Outpost_Stations.md) — Post-death vendor restocking
```

---

## 5. Screenshot Capture & Budget Plan

Screenshots illustrate mechanics visually (HUD gauges, Prop Table UI, Floor Descent Gate, Telegraphs) **without running on every commit or bloating the repo**.

### Storage & Formats

- **Location:** `docs/wiki/media/`
- **Format:** Lossy **WebP** (`quality: 78`, `effort: 4`), compressed directly with **`sharp`** (already installed in `package.json` `devDependencies`). Avoid uncompressed PNGs in `docs/wiki/media/`.
- **Resolution:** `960×540` (`16:9`, `deviceScaleFactor: 1`) for full-viewport captures; `480×360` max for cropped UI panels.
- **File Budget:**
  - `<= 80 KB` per `.webp` image (target `35–65 KB`).
  - Max `2` screenshots per lemma (`<= 30` images total across the initial Wiki, `< 2.5 MB` total).
- **Naming Convention:** `<lemma-slug>--<subject>.webp` (lowercase kebab-case), e.g.:
  - `zone-0-prologue--corridor.webp`
  - `outpost-stations--prop-table.webp`
  - `combat-and-stagger--paint-and-telegraph.webp`
  - `floor-descent-and-extraction--descent-gate.webp`
  - `chassis-profiles--calibration-bench.webp`

### On-Demand Playwright Pipeline (`scripts/wiki-screenshots.mjs`)

Modeled directly on existing `scripts/gallery.mjs` (never included in `npm run verify` or `npm run e2e`):

1. **Command:** `npm run wiki:shots` (runs `vite preview` on port `4173` after a build, or targets an already-running preview server).
2. **Deterministic Boot:** Opens `http://localhost:4173/?test=1&seed=7&scene=<id>&forceWebGL=1&quality=mid`, waits for `window.__game.ready`, and drives deterministic setups via `window.__game.step(n)`, `window.__game.setActions(...)`, and `window.__game.setCamera(...)`.
3. **Selective Capture:** Supports `--only <lemma-slug>` (e.g., `npm run wiki:shots -- --only outpost-stations`) so updating one visual panel captures only 1–2 files in `< 5 s`.
4. **Auto-Compression:** Captures Playwright PNG buffer in memory (`page.screenshot()`), converts & resizes to WebP via `sharp`, writes to `docs/wiki/media/<name>.webp`, and fails if any output exceeds `80 KB`.

---

## 6. Low-Maintenance Freshness Cadence

The biggest risk for an in-repo game wiki is **churn fatigue** (regenerating docs/screenshots on every refactor or minor fix). Solve this by separating **prose** from **numeric tables** and gating updates on **explicit triggers**.

### Two-Speed Content Architecture

1. **Hand-Written Prose & Rules (Stable):**
   - Explains *how* mechanics work (e.g., "Dodge sheds Burn", "Refunds in the Passive Matrix cannot disconnect allocated nodes", "Extraction Gate opens after the final-floor Boss falls").
   - Rarely changes across builds; edited by hand or during OpenSpec feature review only when a rule changes.
2. **Marker-Delimited Tuning Tables (`<!-- GENERATED:START ... -->`):**
   - Holds numbers, caps, cooldowns, costs, and zone tables pulled directly from `src/sim/` (`tuning.ts`, `chassisProfiles.ts`, `enemyAffixes.ts`, `ailmentCombos.ts`, `survivalPassives.ts`, `flow.ts`, `campaign-zone-level-table.md`).
   - Updated deterministically by a zero-browser Node script (`npm run wiki:sync`, reading TypeScript/data exports via Node/tsx or TypeScript compiler API) in `< 1 s`.
   - Also emits `docs/wiki/_manifest.json` (lightweight metadata/search index).

### Update Triggers (When to Touch vs. Skip)

| Change Type | Update Prose? | Run `wiki:sync`? | Run `wiki:shots`? |
|---|---|---|---|
| **Bugfix / Internal Refactor / Perf / Lint** | **NO** | **NO** | **NO** |
| **Tuning / Balance Tweaks** (mid-sprint) | **NO** | Optional (defer to milestone) | **NO** |
| **OpenSpec Change altering a player-facing rule** | **YES** (update affected lemma) | **YES** | Only if HUD/visual telegraph changed (`--only`) |
| **Milestone / Sector Lock** (e.g., Sector II lock) | Review new lemmas | **YES** (refresh all tables & `updatedBuild`) | **YES** (for new/changed scenes only) |

### Lightweight Verification Script (`npm run wiki:check`)

Runs in `< 500 ms` with **zero browser launch and zero regeneration** (safe to run manually or as a non-blocking check before milestone commits):

1. **Frontmatter Validation:** Parses every `docs/wiki/*.md` file (except `_Index.md` if exempt or give it `id: index`) and validates against a **Zod schema** (`id`, `title`, `category`, `tags`, `minSector`, `spoilerSafe === true`, `updatedBuild`).
2. **Pure-Markdown Guard:** Fails on any raw HTML tags (`<[a-zA-Z][^>]*>` outside fenced code blocks), MDX imports, or `[[wiki]]` shortcodes.
3. **Link Integrity:** Verifies every relative `.md` link (`./Foo.md` and optional `#anchor` heading) resolves to an existing file and heading in `docs/wiki/`.
4. **Media Integrity & Budget:** Verifies every `![...](./media/...)` reference exists on disk, is `.webp`, and is `<= 80 KB` (also warns on unreferenced orphaned images in `docs/wiki/media/`).
5. **Spoiler / Term Hygiene (Optional Heuristic):** Flags banned franchise references (`GAME.md` rule) or story-spoiler keywords configured in a small deny-list (e.g., `Interlocutor`, `Fourth Wall`, `Stagehand` plot terms) so `spoilerSafe: true` remains truthful.

---

## 7. Future In-Game Wiki Modal Readiness

Because `docs/wiki/*.md` uses strict YAML frontmatter + pure GFM Markdown + relative links + WebP media, the future **In-Game Mechanics Wiki Modal** can consume the exact same repository files without duplicating content.

### Runtime Architecture (Zero Boot Overhead)

1. **XState Overlay Integration:** Register a new modal state (e.g., `wiki`) inside `src/game/hud/overlayMachine.ts` (bound to `F1` or an Outpost / Pause Menu button, capturing gameplay input just like Inventory/Settings).
2. **Lazy Chunk Loading (Preserving `< 5 MB` Boot Budget):**
   - Use Vite's lazy glob import inside a dynamically imported module `src/game/hud/wiki/wikiLoader.ts`:
     ```ts
     // Compiled into per-file async chunks by Vite; 0 bytes loaded at boot.
     export const WIKI_LOADERS = import.meta.glob('../../../../docs/wiki/*.md', {
       query: '?raw',
       import: 'default',
     });
     ```
   - Alternatively, load `docs/wiki/_manifest.json` (generated by `wiki:sync`, `< 15 KB`) when the modal opens for instant title/tag/category search, then fetch/load only the selected lemma `.md` chunk on click.
   - For media (`./media/*.webp`), map `./media/<file>.webp` via a Vite asset glob (`import.meta.glob('../../../../docs/wiki/media/*.webp', { import: 'default' })`) or copy `docs/wiki/media/` to `dist/wiki-media/` during `vite build` so images load lazily only when a lemma containing an image is opened.
3. **Pure-Markdown Renderer (`src/game/hud/wiki/markdownRenderer.ts`):**
   - Write a small (`~150–250` lines), zero-dependency or tiny deterministic GFM subset renderer targeting DOM nodes directly (safe against XSS since raw HTML is forbidden by `wiki:check`):
     - Parses frontmatter → renders Category badge + `Updated Build` chip.
     - First 2-column table titled `Infobox` → styled as a right-floated classical wiki infobox card (`hud.css` tokens from `DESIGN.md`).
     - Relative links (`[Title](./Slug.md#section)`) → intercepted click handlers that call `openLemma('slug', 'section')` and push onto a Back/Forward history stack inside the modal.
4. **Progressive Disclosure via `minSector` & `spoilerSafe`:**
   - Every file in `docs/wiki/` has `spoilerSafe: true` (mechanics only).
   - The modal can optionally dim or collapse `minSector > highestUnlockedSector` entries under a `"Later Sector Mechanics (Spoilers: Mechanics Only)"` toggle, while keeping all basic combat, controls, and Outpost lemmas immediately visible from Minute 1.

---

## 8. Recommended Implementation Rollout (When Ready)

1. **Phase 1 (Foundation):** Create `docs/wiki/_Index.md`, 6 core Day-1 lemmas (`Controls_and_Targeting.md`, `Zone_0_Prologue.md`, `Combat_and_Stagger.md`, `Chassis_Profiles.md`, `Item_Tiers.md`, `Outpost_Stations.md`), and `scripts/wiki-check.ts` (`npm run wiki:check`).
2. **Phase 2 (Full Mechanics + Sync):** Add remaining 18 lemmas, implement `scripts/wiki-sync.ts` for `<!-- GENERATED:START -->` tuning tables + `_manifest.json`, and add `scripts/wiki-screenshots.mjs` (`npm run wiki:shots`) for on-demand WebP captures.
3. **Phase 3 (In-Game Modal):** Wire lazy `wiki` state into `src/game/hud/overlayMachine.ts` with search, category tabs, infobox styling, and hyperlinked lemma history.
