> **Artifact State:** `IMPLEMENTED / ARCHIVED` (as of 2026-12-21). Outpost-04 first hub implementation is complete and verified. Kept for historical design reference only.

# Implementation Plan: Making Outpost-04 (First Hub) Awesome & Fun to Interact With

## Goal Description

Transform **Outpost-04: Projection Sanctuary** (the first Hub in **"The Legend to Come"** campaign) from a static staging room into an atmospheric, tactile, deeply interactive **medium-scale industrial courtyard** that players genuinely enjoy returning to between Sector 01 runs.

This plan directly incorporates your 5 design decisions:
1. **Medium Industrial Courtyard + Pluggable Shortcut Registry:** Distinct rain-lit architectural wings (`5–6 s` brisk walk from the central rotunda) paired with a clean, extensible `HubShortcutRegistry` ready for the exact in-game shortcuts you will specify later.
2. **Deep Reactive Ink Storytelling → Seamless Activity Handoff:** Rich, branching Ink arcs for the Operator Triad (**Pell Hargreave**, **Dr. Maren Solis**, **Vesper Kroll**) accessed via short, crisp menu points — and the moment all currently available dialogue with an operator is exhausted, interacting with them goes **straight to their station/activity** (Vendor, Calibration/Foundry, Bounty/Tactical Dispatch) with zero repetitive menus!
3. **Front-and-Center Live Ballistics Proving Bay:** Physical target-selector console (`Single Stand-In`, `3-Pack Cluster`, `Armored Elite`) where you freely test weapons, `1-2-3-4` active skills, ailments, and live rolling 5-second DPS / peak crit telemetry with zero ammo/death penalty.
4. **Grounded Industrial Progression:** As you clear Sector 01's 3 Zones (`Corroded Noir`, `Subdeck Media`, `Cyanotype Vault`), the central rotunda **3D Tactical Hologram** lights up node-by-node, the **Telemetry & Trophy Wall** mounts physical clearance plaques, supply crate stacks shift, and unread `!` debrief beacons beckon you to operators with fresh dialogue.
5. **Instant Entry & Return Flow:** Every entry/return plays a fresh CW/CCW `orbitalTransitionOverlay` sweep and drops K-04 directly into **instant playable control** at the central rotunda with clear visual sightlines and `!` operator beacons.

---

## User Review Required

> [!IMPORTANT]
> **Parallel Session Boundary (`src/sim/level/*`):** This plan keeps `src/sim/level/*` untouched (avoiding conflicts with the parallel session) and wires all Outpost-04 visual/interactive systems through `src/game/view/level/`, `src/game/view/actors/`, `src/game/hud/`, `src/engine/audio/`, and `src/sim/systems/` / `src/sim/npc/`.

> [!NOTE]
> **Pluggable Shortcut Registry (Decision #1):** Until you specify your exact shortcut bindings (e.g., `B` Bounty, `V` Vendor, `P` Proving Bay, or radial quick-jump), the `HubShortcutRegistry` will ship with a clean, data-driven registration API and zero hardcoded unapproved keybinds so your exact scheme plugs in with a 10-line config.

---

## Architecture & Player Loop

```mermaid
flowchart TB
  ENTRY["Orbital Glitch Transition (CW/CCW)<br/>Instant Playable Control @ Central Rotunda"]

  subgraph COURTYARD["Outpost-04: Medium Industrial Courtyard (5-6s Walk Between Wings)"]
    HOLO["Central Rotunda<br/>3D Sector 01 Tactical Hologram<br/>(Lights up per cleared Zone 1-3)"]
    PROV["Ballistics Proving Bay (Front-and-Center)<br/>Single / 3-Pack / Armored Elite Dummies<br/>Live 5s DPS + 1-2-3-4 Skill Testing"]
    PELL["East Wing: Pell Hargreave (Merchant)<br/>Deep Ink Arc -> Auto-Handoff to Shop"]
    MAREN["West Wing: Dr. Maren Solis (Gaffer)<br/>Deep Ink Arc -> Auto-Handoff to Calibration & Weapon Rack"]
    KROLL["North Wing: Vesper Kroll (Supervisor)<br/>Deep Ink Arc -> Auto-Handoff to Bounty Board & Zone Deploy"]
    STASH["South Alcove: Stash Locker + Quick-Prep<br/>3x40 Stash, 3 Loadouts, Telemetry & Trophy Wall"]
    GATE["North-East: Sector 01 Warp Gate<br/>Multi-Floor Descent (3-5 Floors, No Backtrack)"]
  end

  SHORT["HubShortcutRegistry<br/>(Ready for owner-specified shortcuts)"]

  ENTRY --> HOLO
  HOLO -->|"Color-coded floor conduits"| PROV & PELL & MAREN & KROLL & STASH & GATE
  SHORT -.->|"Instant jump / open"| PELL & MAREN & KROLL & STASH & PROV
  PELL & MAREN & KROLL -->|"Unread Ink lines?"| BEACON["Overhead '!' Debrief Beacon<br/>(Clears once dialogue exhausted -> Direct Activity)"]
```

---

## Proposed Changes

We already built and unit-tested ~70% of the underlying modular pieces (`hubLandmarks.ts`, `hubNpcView.ts`, `hubWeaponRack.ts`, `provingDummies.ts`, `provingBay.ts`, `provingReadout.ts`, `hubBountyPanel.ts`, `stashPanel.ts`, `telemetryWallPanel.ts`, `hubRoutines.ts`, `hubProgression.ts`, `hubSoundscape.ts`). This plan organizes the remaining work into **4 clean parallel waves** to wire everything live, elevate the look/feel, and verify visually in Chromium.

---

### Wave 1 — Seamless NPC Storytelling → Activity Handoff & Pluggable Shortcut Registry

#### [NEW] `src/sim/npc/hubInteractionRouter.ts`
Pure simulation decision helper implementing your **Decision #2**:
- Inspects an operator's unread Ink knot/beat queue (`hasUnreadDialogue(storyState, operatorId, clearedZones, deaths)`).
- **When unread dialogue exists:** Opens the crisp, short-menu Ink conversation panel (1–2 word action choices + animated typewriter text, fast-skippable).
- **Once all currently available dialogue is exhausted:** Automatically routes interact (`E` / click) **directly to the operator's station activity** (Pell → Merchant Shop, Maren → Calibration/Foundry Bench, Kroll → Bounty & Sector Dispatch Board), while keeping a subtle `[TALK]` button inside the station header to revisit lore anytime!
- Emits `{ operatorId, hasUnread: boolean }` so overhead `!` beacons turn on/off reactively after every Zone clear, boss kill, or death.

#### [NEW] `src/game/hud/hubShortcuts.ts`
Pluggable `HubShortcutRegistry` implementing your **Decision #1**:
- Clean registry (`registerHubShortcut({ id, label, key, targetStation, enabled })`) integrated with `overlayMachine` so shortcuts never fire while typing or inside combat sectors.
- Ready to bind your exact shortcut list later with zero structural changes.

#### [MODIFY] `src/game/story/narrator.ts` & `story/act1.ink`
- Add reactive post-Zone-clear (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) and post-death short-menu Ink beats for Pell, Maren, and Kroll so returning to Outpost-04 always rewards you with fresh, grounded hard-sci-fi dialogue before handing back to their station activity.

---

### Wave 2 — Live Outpost-04 Courtyard Assembly (Landmarks, Brutalist Sightlines, Living Crew & Spatial Soundscape)

#### [MODIFY] `src/game/view/level/index.ts` & `src/game/game.ts`
Mount our already-tested Hub view modules directly when `sim.level.scene === 'hub'`:
- **`hubLandmarks.ts`**: Color-coded recessed floor conduit strips radiating from the central rotunda (Amber → Merchant, Magenta → Gaffer, Ultraviolet → Supervisor, Crimson → Proving Bay, Cyan → Warp Gate), overhead industrial lightboxes, and the **Central 3D Sector 01 Tactical Hologram** (`<= 11` draw calls).
- **`hubNpcView.ts`**: Living Operator Triad (`Pell`, `Maren`, `Kroll`) running deterministic `@yantra-core/sutra` + `yuka` waypoint routines, pausing and turning smoothly toward K-04 within `3.5 m`, with floating overhead `!` debrief beacons synced to `hubInteractionRouter.ts`, plus 3 ambient crew (sump sweeper, off-shift runner, crate courier) emitting cooldown-gated proximity barks.
- **`hubWeaponRack.ts`**: Physical weapon rack beside Dr. Maren Solis displaying unlocked Sector 01 weapon classes + diegetic calibration spark/servo pulses.
- **`hubSoundscape.ts`**: Spatial pure-foley/ambience crossfade across courtyard wings (rotunda generator hum, skylight rain patter, cyan conduit water trickle, Gaffer arc buzz, Warp Gate harmonic, `-6 dB` conversation ducking; the hub's music is the owner's loop).

---

### Wave 3 — Front-and-Center Live Ballistics Proving Bay & Grounded Industrial Progression

#### [MODIFY] `src/game/view/actors/index.ts` & `src/sim/step.ts`
Wire our already-tested **Ballistics Proving Bay** (`provingBay.ts` + `provingDummies.ts` + `provingReadout.ts`) live into Outpost-04:
- Physical target-selector console (`Single Stand-In`, `3-Pack Cluster`, `Armored Elite`) right off the central rotunda.
- Dummies take real hits from all 5 weapon classes, `1-2-3-4` active skills, and `Burn / Poison / Shock` ailments (showing live damage floaters, hit-stop, and TSL impact flashes) with automatic 3-second idle reset and zero resource/death penalty.
- Live Swiss-brutalist **Ballistics Telemetry Readout** (`provingReadout.ts`) showing rolling 5 s DPS, peak crit, active ailments, and hit count while inside the Proving Bay zone.

#### [MODIFY] `src/game/hud/index.ts` & `src/game/hudSync.ts`
Wire grounded progression panels + progression reactivity (**Decision #4**):
- **Central 3D Hologram & Trophy Wall Sync:** Sync `sectorProgress.ts` (`corroded_noir`, `subdeck_media`, `cyanotype_vault` cleared states + Outpost II unlock state) into `hubLandmarks.ts` (lighting up cleared Zone nodes on the central hologram) and `telemetryWallPanel.ts` (mounting physical clearance plaques & run telemetry).
- **Stash & Bounty Panels:** Wire `stashPanel.ts` (3×40 Stash + 3 Loadouts + Quick-Prep) and `hubBountyPanel.ts` (Seeded Sector 01 Bounties + Zone Clearance Overview) into the unified `overlayMachine` (`Escape` + shared backdrop dismissal).
- **Instant Entry Flow (Decision #5):** Ensure every Hub load runs `orbitalTransitionOverlay` (CW/CCW) and immediately grants playable control at `@` with active `!` beacons visible on frame 1.

---

### Wave 4 — Verification, Visual Evidence & `dist-stable/` Sign-Off

1. **Automated Unit & Browser Verification:**
   - `tests/unit/npc/hubInteractionRouter.test.ts` — verifies unread Ink dialogue → exhausted auto-handoff to station activity → fresh `!` beacon re-activation after clearing a Zone.
   - `tests/unit/hud/hubShortcuts.test.ts` — verifies pluggable shortcut dispatch, overlay mutual exclusion, and combat-sector lock.
   - `tests/browser/outpost04Hub.browser.test.ts` — Chromium WebGL 2 test verifying `drawCalls <= 300`, zero console errors, Proving Bay dummy hits + live DPS readout, Hologram node lighting on Zone clear, and seamless NPC dialogue → shop handoff.
2. **Visual Evidence Gallery (Playwright Screenshots in Chat):**
   - Capture and present live screenshots of:
     1. Central Rotunda with 3D Sector 01 Hologram + color-coded conduits + `!` operator beacons
     2. Live Ballistics Proving Bay mid-combat (hitting 3-pack dummies with active DPS readout)
     3. Operator short-menu Ink dialogue → seamless station handoff
     4. Grounded visual progression (before vs. after clearing 2/3 Sector 01 Zones)
3. **Final Gates:**
   - `npm run typecheck && npm run architecture:check && npm test && npm run build && bash scripts/build-stable.sh`.

---

## Verification Plan

### Automated Tests
```bash
npm run typecheck
npm run architecture:check
npx vitest run tests/unit/npc/ tests/unit/hud/ tests/unit/sim/provingBay.test.ts tests/unit/sim/hubStashLoadouts.test.ts
npx vitest run -c vitest.browser.config.ts tests/browser/outpost04Hub.browser.test.ts tests/browser/hud.browser.test.ts
npm run build
```

### Manual Verification (Owner Playtest)
1. Boot `http://localhost:5173/?scene=hub` — verify orbital glitch transition lands you in instant playable control at the central rotunda with clear conduit sightlines and `!` operator beacons.
2. Walk to **Pell Hargreave** — complete his short-menu Ink dialogue, close, and interact again to confirm it opens the Merchant Shop directly.
3. Step into the **Ballistics Proving Bay** — switch between `Single`, `3-Pack`, and `Armored Elite`, fire `1-2-3-4` skills, and verify live rolling DPS + ailment procs.
4. Clear a Sector 01 Zone and return to Outpost-04 — verify the central 3D Hologram lights up the cleared Zone node, a Trophy Wall plaque mounts, and fresh `!` debrief beacons appear.
