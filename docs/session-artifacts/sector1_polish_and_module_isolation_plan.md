> **Artifact State:** `IMPLEMENTED / ARCHIVED` (as of 2026-12-21). Plugin isolation (`src/sim/content/`), `depcruise` rules, hardening (`Collex-3xc9`), and Sector 0/1 E2E sweep (`Collex-7wiw`) are shipped and closed. Kept for historical reference only.

# Plan: Sector 1 & Main Game Polish Bar + Main-Game / Sector-Hub-Zone Module Isolation

## Goal Description

Answer two strategic questions before starting the next implementation wave:
1. **How much polish should be done on Sector 1 (Zone 0 + Hub 1 + Zones 1F–3F) and the Main Game?** — Define a crisp **Vertical-Slice Finish Line** so Sector 1 plays like a real commercial ARPG vertical slice without falling into endless micro-polishing before Sectors II–V.
2. **How do we keep the Main Game cleanly isolated from Sector, Hub, and Zone modules?** — Replace the current hardcoded `sector1Progress` / `sector2Progress` / `sector3Progress` / `hub_*` / `prologueCorridor` imports inside core `src/sim/` and `src/game/` files with a strict, `depcruise`-enforced **Plugin/Registry Contract** (`SectorModule`, `HubModule`, `ZoneModule`) so adding Sector 4, Sector 5, or a brand-new Hub/Zone requires **zero edits to core game/sim files**.

---

## Part 1: How Much Polish Should Be Done on Sector 1 & the Main Game?

### Current Reality Check
Sector 1 and the Main Game are already **~93–97% complete**:
- **0 open `[bug]` beads** across the entire repository.
- **38 / 38 actor GLBs** rigged, skinned, animated (6 clips each), and validated.
- **Full skinnable UI** shipped & E2E-tested (Tactical HUD, 4-Tab Options + live skin switch, Corner Minimap + `[M]` Large Map + Waypoints, Unified 3-Column Character/Gear/Augmentations/Inventory sheet, `[K]` Skill Loadout Configurator).
- **Drop glow & audio** shipped (T1 Common whisper → T6 Artifact large beat + shockwave, tiny secondary cues, 5 material furniture demolition cues, complete Sector 1 enemy/boss/affix sound sets, harmonically matched D-minor/tritone greater events).

### Recommended Polish Finish Line ("Ship-Ready Vertical Slice")

> [!IMPORTANT]
> **Rule of thumb:** Polish anything a player experiences in the **first 20 minutes** (Zone 0 → Outpost-04 → Sector 1 Zones 1–3 → Ochre Sovereign Boss → Outpost II Gate) and anything **shared by all 5 Sectors** (Main Game combat feel, UI ergonomics, audio/VFX clarity, performance). Defer bespoke deep-endgame or visual-micro-polish until Sectors II–V are playable.

#### Worth Doing Now (High Return — ~1–2 focused sessions)
1. **Combat Feel & Moment-to-Moment Loop (`sector1-polish-combat-feel-and-feedback`, 2 tasks left):**
   - Ensure hit-stop, damage floats, enemy hurt/attack/aggro audio triggers, and furniture demolition audio actually fire cleanly during live combat (`src/sim/systems/combat.ts` & `src/game/game.ts` event bridge check).
2. **One Full End-to-End Playthrough Verification (Zone 0 → Outpost-04 → 1F/2F/3F → Ochre Sovereign → Outpost II Gate):**
   - Implement **`autoplay-bot-playthrough-suite`** (already specced!) so a deterministic headless bot + Debug `AUTO-PLAY` toggle proves Sector 1 is 100% playable start-to-finish with zero softlocks, balanced XP/TTK, and clean loot drops.
3. **Close Remaining Tiny Hub 1 Gaps (only high-visibility items):**
   - Verify all Outpost-04 interactive stations (`stashPanel`, `calibrationBench`, `hubBountyPanel`, `provingBay`) work end-to-end with the new unified `[C]`/`[I]` sheet and `[K]` skill configurator.
4. **Archive the 18+ Completed OpenSpec Changes (`Collex-u6v`):**
   - Keep `openspec/changes/` clean so active work stands out immediately.

#### Stop-List (Do NOT Over-Polish Yet — Diminishing Returns)
- Do **not** spend days hand-polishing extra PBR props, bespoke weather variants, or custom per-zone shaders for Sector 1 before Sectors II–V are wired.
- Do **not** build custom music tracks (owner-supplied per `GAME.md`, machinery already ready).
- Do **not** pursue 100% completion of legacy cosmetic OpenSpecs (`smeared-paint`, `void-chasm-sky`, `landmark-light-walls`, `interface-glyphs`) until the 5-Sector campaign spine is locked in.

---

## Part 2: Keeping the Main Game Strictly Isolated from Sector, Hub & Zone Modules

### The Coupling Flaw We Just Found in the Codebase
Right now, adding a new Sector forces edits into **5 core files**:
- [src/sim/create.ts](file:///Users/daniel/Documents/Collex/src/sim/create.ts) directly imports `sector2Progress`, `sector3Progress`.
- [src/sim/save.ts](file:///Users/daniel/Documents/Collex/src/sim/save.ts) hardcodes `sector1Progress`, `sector2Progress`, `sector3Progress` schemas, defaults, `toSave()`, and `applySave()`.
- [src/sim/step.ts](file:///Users/daniel/Documents/Collex/src/sim/step.ts) directly calls `sector1Step(s)`.
- [src/sim/systems/flow.ts](file:///Users/daniel/Documents/Collex/src/sim/systems/flow.ts) directly imports `prologueCorridor`, `sector2Progress`, `sector3Progress`, and hardcodes `hub_foundry`..`hub_collapse` lookup tables.
- [src/game/hudSync.ts](file:///Users/daniel/Documents/Collex/src/game/hudSync.ts) directly calls `getSector1Progress(sim)`.

If we keep that pattern for Sectors 4 and 5, core files will balloon and break isolation.

### Target Architecture: Inverted Content Plugin Contracts

```mermaid
flowchart TD
    subgraph Core["Main Game Core (Zero Sector/Hub/Zone Imports)"]
        SIM["src/sim/ (create, step, save, flow)"]
        ENGINE["src/engine/ (renderer, audio, assets, input)"]
        GAME["src/game/ (game.ts, hudSync.ts, hud/, view/)"]
    end

    subgraph Contracts["Content Contracts & Registry"]
        CC["src/sim/content/contracts.ts\nSectorModule · HubModule · ZoneModule"]
        CR["src/sim/content/registry.ts\nregisterSector / registerHub / registerZone"]
    end

    subgraph Modules["Isolated Content Modules (Pluggable)"]
        S1["src/content/sector1/ (Zone 0 + Hub 1 + Zones 1F–3F)"]
        S2["src/content/sector2/ (Hub 2 + Foundry Zones)"]
        S3["src/content/sector3/ (Hub 3 + Gallery Zones)"]
        S4["src/content/sector4/ (Hub 4 + Bleached Zones)"]
        S5["src/content/sector5/ (Hub 5 + Collapse + Finale)"]
    end

    SIM --> CR
    GAME --> CR
    CR --> CC
    S1 -.registers into.-> CR
    S2 -.registers into.-> CR
    S3 -.registers into.-> CR
    S4 -.registers into.-> CR
    S5 -.registers into.-> CR
```

### Core Contract Design

#### [NEW] `src/sim/content/contracts.ts`
Defines three narrow, pure-sim interfaces (zero `three` or DOM):

```ts
export type SectorId = 'sector1' | 'sector2' | 'sector3' | 'sector4' | 'sector5';

export interface ZoneModule {
  readonly id: string;
  readonly sectorId: SectorId;
  readonly tilesetId: string;
  readonly targetLevel: number;
  readonly isPrologue?: boolean;
  readonly isBossArena?: boolean;
  generateLayout(seed: number, opts?: Record<string, unknown>): unknown;
  onEnter?(sim: Sim): void;
  onStep?(sim: Sim, dt: number): void;
  onBossDefeated?(sim: Sim): void;
}

export interface HubModule {
  readonly id: string; // e.g. 'hub_outpost_04', 'hub_foundry', ...
  readonly sectorId: SectorId;
  readonly displayName: string;
  readonly nextSectorGate?: { targetHubId: string; isUnlocked(sim: Sim): boolean };
  buildLayout(seed: number): unknown;
  getNpcDefinitions(): readonly unknown[];
  getStationDefinitions(): readonly unknown[];
}

export interface SectorModule {
  readonly id: SectorId;
  readonly order: number; // 1..5
  readonly displayName: string;
  readonly hub: HubModule;
  readonly zones: readonly ZoneModule[];
  readonly bossArchetypeId: string;
  createInitialProgress(): Record<string, unknown>;
  parseProgress(raw: unknown): Record<string, unknown>;
  onStep?(sim: Sim): void;
  getHudSummary(sim: Sim): SectorHudSummary; // generic shape consumed by hudSync.ts
}
```

#### [NEW] `src/sim/content/registry.ts`
- `registerSectorModule(mod: SectorModule)`, `getSectorModule(id)`, `listSectorModules()`, `getHubModule(hubId)`, `getZoneModule(zoneId)`.
- Bootstrapping happens in ONE composition root (`src/content/registerAllSectors.ts`, called once by `boot.ts` / test setup) — **never** imported by `src/sim/create.ts`, `src/sim/step.ts`, `src/sim/save.ts`, `src/sim/systems/flow.ts`, or `src/game/hudSync.ts`!

#### [MODIFY] `src/sim/save.ts` (Generic Per-Sector Save Bag)
- Replace hardcoded `sector1Progress`, `sector2Progress`, `sector3Progress` fields with a single extensible map:
  ```ts
  sectorProgressById: Record<string, Record<string, unknown>>;
  ```
- Keep one tiny backward-compatible migration reader in `resolveSaveDefaults()` that lifts legacy `sector1Progress`/`sector2Progress`/`sector3Progress` into `sectorProgressById` automatically so existing local saves keep working seamlessly.
- `toSave()` and `applySave()` simply iterate `listSectorModules()` — adding Sector 4 or Sector 5 requires **zero edits to `save.ts`**!

#### [MODIFY] `src/sim/step.ts`, `src/sim/systems/flow.ts`, `src/game/hudSync.ts`
- `step.ts` calls `activeSector?.onStep?.(sim)` and `activeZone?.onStep?.(sim, dt)` instead of hardcoding `sector1Step(s)`.
- `flow.ts` resolves hubs, gates, and zone deployments through `getHubModule(id)` / `getZoneModule(id)` instead of hardcoded `hub_foundry`/`hub_gallery`/`prologueCorridor` switches.
- `hudSync.ts` calls `activeSector.getHudSummary(sim)` instead of `getSector1Progress(sim)`.

#### [MODIFY] `.dependency-cruiser.cjs` (Automated Isolation Enforcement!)
Add two strict `severity: 'error'` rules so **no agent can ever accidentally re-couple the main game to a specific sector, hub, or zone**:

```js
{
  name: 'core-sim-no-direct-sector-hub-zone-imports',
  severity: 'error',
  from: { path: '^src/sim/(create|step|save|sim)\\.ts$|^src/sim/systems/flow\\.ts$' },
  to: { path: '^src/sim/(systems/sector[0-9]|enemies/(sector|act)[0-9]|level/hubs/|level/prologueCorridor)' },
},
{
  name: 'core-game-no-direct-sector-imports',
  severity: 'error',
  from: { path: '^src/game/(game|hudSync|hud/.*)\\.ts$' },
  to: { path: '^src/sim/(systems/sector[0-9]|enemies/(sector|act)[0-9]|level/hubs/)' },
}
```

Combined with our existing `npm run architecture:check` and OPA `verification.rego`, any future PR or agent edit that leaks a Sector/Hub/Zone import into core will fail immediately!

---

## User Review Required

> [!IMPORTANT]
> Please confirm your preference on the scope before we start implementing:
> 1. **Should we execute the Module Isolation refactor FIRST** (so Sectors 4 & 5 and all future Sector 1 polish plug into the clean `SectorModule`/`HubModule`/`ZoneModule` registry with `depcruise` enforcement), **and then** run the 4-item Sector 1 polish finish line (combat event audio/FX verification + Autoplay Bot playthrough + Hub 1 station pass + archive completed OpenSpecs)?
> 2. **Keep existing folder paths (`src/sim/systems/sector*Progress.ts`, `src/sim/level/hubs/*`) wrapped by thin module adapters** (lowest churn, zero broken tests) vs. **physically moving files into `src/content/sector1..5/`** (cleaner tree, more import path churn)? *(Recommended: thin module adapters first, physical move optional later.)*

---

## Verification Plan

### Automated Tests
1. `npm run architecture:check` — verify the 2 new `depcruise` isolation rules pass with **0 errors, 0 warnings** across all modules.
2. `tests/unit/content/sectorRegistry.test.ts` — verify registering a mock Sector/Hub/Zone works through `createSim`, `step`, `toSave`/`applySave`, `flow`, and `hudSync` with zero core edits.
3. `npx vitest run tests/unit/sim/save* tests/unit/hud/` — verify legacy save migration (`sector1Progress`/`sector2Progress`/`sector3Progress` → `sectorProgressById`) and all HUD/sim tests pass.
4. `npm run typecheck && npx biome check src/ && npm run build`.
5. `npx playwright test tests/e2e/zone0-tutorial-ui.spec.ts tests/e2e/outpost04-hub-interactions.spec.ts tests/e2e/sector1-loop.spec.ts tests/e2e/ui-menus-and-hud.spec.ts`.

### Manual Verification
- Play Zone 0 → Outpost-04 → Sector 1 Zone 1 → kill enemies & smash furniture → confirm escalating drop glow/sounds, enemy sounds, unified `[C]`/`[I]` sheet, `[K]` skill configurator, and `[M]` map waypoints all feel crisp and cohesive.
