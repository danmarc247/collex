# Sector 1 Progressive Lore Matrix & Hub-Exit Gate Script

**Campaign:** *The Legend to Come* — Sector I (`projection_sanctuary` → `corroded_noir` / `subdeck_media` / `cyanotype_vault` → `hub_foundry`)  
**Tone Lock (`MOOD.md`):** 100% grounded hard corporate-dystopian industrial sci-fi. Zero fantasy or medieval terminology, zero external franchise references, and zero early meta-fiction or film-set vocabulary in player-facing UI or Sector I dialogue.

---

## 1. Audit of Existing Sector 1 Lore & Progression

Inspection of `story/act1.ink`, `src/sim/lore/codexArchive.ts`, `src/sim/npc/hubInteractionRouter.ts`, `src/sim/systems/sectorProgress.ts`, `src/sim/npc/hubProgression.ts`, `src/sim/save.ts`, `src/game/view/level/hubLandmarks.ts`, and `src/game/hud/telemetryWallPanel.ts` surfaces **six structural gaps** to resolve before Sector 1 ships:

### 1.1 Knot-Name Mismatches & Missing Knots (`hubInteractionRouter.ts` vs `story/act1.ink`)

Only **3 of 11** beats in `ACT1_OPERATOR_BEATS` (`src/sim/npc/hubInteractionRouter.ts:73-153`) resolve to an existing knot in `story/act1.ink`:

| Beat ID (`hubInteractionRouter.ts`) | Operator | Current `inkKnot` | Actual Knot in `story/act1.ink` | Audit Status |
|---|---|---|---|---|
| `merchant_arrival` | `merchant` (Pell Hargreave) | `chapter_02` | `chapter_02` (L20) | **Gate conflict** — `chapter_02` sets `seen += ch02` and triggers Kaz Dedrick's audit; `story/globals.ink:245` gates `chapter_ready(2)` behind `sectors >= 1 \|\| deaths >= 1`. Needs a dedicated `0/3` gear-issue knot (`hub_pell_arrival`). |
| `merchant_post_first_death` | `merchant` | `merchant_post_first_death` | `hub_pell_first_death` (L249) | **Broken link** — `inkKnot` mismatch. |
| `merchant_post_corroded_noir` | `merchant` | `merchant_post_corroded_noir` | `hub_pell_corroded_clear` (L231) | **Broken link** — `inkKnot` mismatch. |
| `merchant_post_subdeck_media` | `merchant` | `merchant_post_subdeck_media` | *(none)* | **Missing knot** — no Zone 2 beat in `act1.ink`. |
| `gaffer_rig_calibration` | `gaffer` (Dr. Maren Solis) | `ch02b_solis_calibration` | `ch02b_solis_calibration` (L200) | **Chronology leak** — `hubInteractionRouter.ts:104` has no `requiredClearedZones`, so it fires at `0/3`, yet `act1.ink:198-206` inspects a pauldron gouge from *"Corroded Noir stamping alleys"*. |
| `gaffer_post_corroded_noir` | `gaffer` | `gaffer_post_corroded_noir` | `hub_maren_corroded_clear` (L267) | **Broken link** — `inkKnot` mismatch. |
| `gaffer_post_cyanotype_vault` | `gaffer` | `gaffer_post_cyanotype_vault` | `hub_maren_cyanotype_clear` (L286) | **Broken link & order risk** — `inkKnot` mismatch; also tells K-04 *"Report to Vesper Kroll at the gate bus for Outpost II transit"* (`act1.ink:301`) even if other zones remain uncleared. |
| `supervisor_sector01_briefing` | `supervisor` (Vesper Kroll) | `ch01_kroll_briefing` | `ch01_kroll_briefing` (L167) | **Valid** — clean `0/3` briefing. |
| `supervisor_post_corroded_noir` | `supervisor` | `supervisor_post_corroded_noir` | `hub_kroll_corroded_clear` (L304) | **Broken link** — `inkKnot` mismatch. |
| `supervisor_post_subdeck_media` | `supervisor` | `supervisor_post_subdeck_media` | *(none)* | **Missing knot** — no Zone 2 beat in `act1.ink`. |
| `supervisor_outpost2_authorization` | `supervisor` | `supervisor_outpost2_authorization` | `hub_kroll_all_zones_clear` (L323) | **Broken link** — `inkKnot` mismatch. |

### 1.2 Missing Zone-Clear Operator Coverage
- **Zone 2 (`subdeck_media`)**: `ACT1_OPERATOR_BEATS` lacks a Maren Solis (`gaffer`) optical debrief (`hub_maren_subdeck_clear`), and Pell/Kroll have no written Ink knots.
- **Zone 3 (`cyanotype_vault`)**: Pell (`merchant`) lacks a Zone 3 / thermal-gasket stock debrief (`hub_pell_cyanotype_clear`), and there is no dedicated **Final Outpost-04 Telemetry Seal** log/confirmation after Kroll's sign-off.

### 1.3 Hub-Exit Gate Bypass (`src/sim/systems/sectorProgress.ts`)
- In `sectorProgress.ts` (`markZoneCleared` L323-345, `canTravelToHub` L464-478), clearing the 3rd Sector 1 zone immediately sets `canAccessOutpost2: true`, adds `'hub_foundry'` to `unlockedHubs`, and emits `nextHubUnlocked`. K-04 can walk straight onto the Sector 2 Transit Lift without triggering `hub_kroll_all_zones_clear` or receiving the Outpost II thermal hazard briefing.

### 1.4 Codex Archive Progressive Binding (`src/sim/lore/codexArchive.ts`)
- `TELEMETRY_LOG_CATALOG` (`codexArchive.ts:250-305`) defines `log-sector-01` through `log-sector-06`, but unlocks occur only via ad-hoc `recordTelemetryLog` pickups. There is no deterministic progression table linking `0/3`, `1/3`, `2/3`, `3/3`, and pre-exit seal milestones to Codex entries, and no dedicated Cyanotype Vault log (`log-sector-07`).
- Content check: `BESTIARY_CATALOG` (`codexArchive.ts:46-143`), `CODEX_ITEM_CATALOG` (`L164-237`), and `TELEMETRY_LOG_CATALOG` (`L250-305`) adhere strictly to Collex's clinical corporate-industrial tone with zero fantasy terms or early meta-fiction leaks.

### 1.5 Outpost-04 5-Wing & Boss Plaque Legacy Mismatch
- `sectorProgress.ts` and `ecology.ts` define **3** Sector 1 zones and bosses:
  1. `corroded_noir` → `THE RORSCHACH AUDITOR` (`ecology.ts:242`)
  2. `subdeck_media` → `DECK-05 SOVEREIGN` (`ecology.ts:250`)
  3. `cyanotype_vault` → `PRUSSIAN ARCHITECT` (`ecology.ts:258`)
- However, `hubLandmarks.ts:33` (`SECTOR_01_WING_COUNT = 5`), `hubProgression.ts` (`SECTOR_01_TOTAL_WINGS = 5`), and `telemetryWallPanel.ts:26` (`TELEMETRY_WALL_BOSS_NAME = 'VULC-9 SLAG CONSTRUCT'`) still reflect an older 5-wing Sector 01 template and a Sector 2 Foundry boss title.

### 1.6 Tone, Operator Identity & Save Persistence Checks
- **Tone (`MOOD.md:105-108`)**: `story/act1.ink:14` still displays `#card:CHAPTER ONE: TAKE FORTY-ONE` (locked by `openspec/specs/story/spec.md`), and `act1.ink:162` calls `take_apartment`. No other film-set terms (`movie`, `cut`, `director`, `greenroom`) or fantasy terms appear in `act1.ink`, `codexArchive.ts`, or `hubInteractionRouter.ts`. Ensure all new Sector 1 UI, Codex logs, and hub knots avoid film-set vocabulary completely.
- **Operator Identity Split**: `story/vendors.ink` and `docs/story/characters.md` use `Marguerite Okonkwo-Bell` (`gaffer`) and `Philippa Marrow` (`supervisor`), whereas `act1.ink`, `hubProgression.ts`, and `hubInteractionRouter.ts` establish Outpost-04's Sector I crew as **Pell Hargreave** (`merchant` / `QM-04`), **Dr. Maren Solis** (`gaffer` / `OPT-04`), and **Vesper Kroll** (`supervisor` / `ARC-04`). All Sector 1 hub beats must use Pell, Maren, and Vesper consistently.
- **Save Persistence (`src/sim/save.ts`)**: `SaveSchema` (`save.ts:200-225`) does not yet persist `sectorProgress`, `codexArchive`, or `seenBeatIds`.

---

## 2. Progressive Zone-by-Zone Unlock Plan (`0/3` → `3/3`)

### Master Progression Matrix

| Stage | Zone State | `outpost2GateState` | Codex Telemetry Unlocks | Operator `!` Debrief Beats (`ACT1_OPERATOR_BEATS` → `act1.ink`) | Outpost-04 Environment (Hologram + Plaques) |
|---|---|---|---|---|---|
| **0/3 Initial Arrival** | 0 cleared | `locked_zones` | `log-sector-01` (Relay 09 Containment Dispatch) | • `supervisor_sector01_briefing` → `ch01_kroll_briefing`<br>• `merchant_arrival` → `hub_pell_arrival`<br>• `gaffer_rig_calibration` → `hub_maren_arrival` | **0/3** hologram nodes lit (amber/dim); **0/3** plaques mounted; Threat Core pulsing arterial crimson |
| **1/3 Zone 1 Cleared** (`corroded_noir`) | `corroded_noir: 'cleared'` (Rorschach Auditor defeated) | `locked_zones` | `log-sector-02` (Sodium Corridor 07), `log-sector-05` (Drainage Spine 02 Slurry) | • `merchant_post_corroded_noir` → `hub_pell_corroded_clear`<br>• `gaffer_post_corroded_noir` → `ch02b_solis_calibration` (with follow-up `hub_maren_corroded_clear`)<br>• `supervisor_post_corroded_noir` → `hub_kroll_corroded_clear`<br>• *(If `deaths >= 1`)* `merchant_post_first_death` → `hub_pell_first_death` | **Node 1** lit industrial cyan (`#18e0d0`); **Plaque 1** mounted (`CORRODED NOIR // RORSCHACH AUDITOR NEUTRALIZED`) |
| **2/3 Zone 2 Cleared** (`subdeck_media`) | `subdeck_media: 'cleared'` (Deck-05 Sovereign defeated) | `locked_zones` | `log-sector-03` (Batch-04 Proxy Manifest), `log-sector-04` (Optics Variance 0.04) | • `merchant_post_subdeck_media` → `hub_pell_subdeck_clear`<br>• `gaffer_post_subdeck_media` → `hub_maren_subdeck_clear`<br>• `supervisor_post_subdeck_media` → `hub_kroll_subdeck_clear` | **Nodes 1–2** lit industrial cyan; **Plaque 2** mounted (`SUB-DECK MEDIA // DECK-05 SOVEREIGN NEUTRALIZED`) |
| **3/3 Zone 3 Cleared** (`cyanotype_vault`) | All 3 zones `'cleared'` (Prussian Architect defeated) | **`awaiting_exit_lore`** | `log-sector-07` (Cyanotype Vault Prussian-Blue Steel Archive) | • `gaffer_post_cyanotype_vault` → `hub_maren_cyanotype_clear`<br>• `merchant_post_cyanotype_vault` → `hub_pell_cyanotype_clear`<br>• **Mandatory Pre-Exit Step 1:** `supervisor_outpost2_authorization` → `hub_kroll_all_zones_clear`<br>• **Mandatory Pre-Exit Step 2:** `hub_outpost2_telemetry_seal` | **All 3/3** hologram nodes lit cyan; **Plaque 3** mounted (`CYANOTYPE VAULT // PRUSSIAN ARCHITECT NEUTRALIZED`); Gate console interlock amber (`AWAITING TRANSIT AUTH`) |
| **Pre-Exit Lore Complete** | All 3 zones `'cleared'` + Auth + Seal | **`authorized_open`** | `log-sector-06` (Chronometer Bus Frozen at 04:04) | All mandatory beats recorded in `seenBeatIds`; `!` beacons extinguished | Threat Core shifts from crimson to steady cyan; Lift bulkhead latches retract green; `canTravelToHub('hub_foundry')` returns `allowed: true` |

*(Note on out-of-order zone clears: Codex logs and operator debriefs for a specific zone unlock deterministically whenever that `zoneId` transitions to `'cleared'`, while `outpost2GateState` enters `'awaiting_exit_lore'` strictly when `clearedCount === 3`. `hub_maren_cyanotype_clear` only directs K-04 to Kroll for Outpost II transit when all 3 zones are cleared; otherwise Maren reminds K-04 of remaining uncleared zones.)*

---

### 2.1 State 0/3 — Initial Arrival at Outpost-04 (`locked_zones`)
- **Codex Unlocks:**
  - `log-sector-01` (`SUB-DECK RELAY 09 // CONTAINMENT DISPATCH`) seeded on arrival as K-04's baseline patrol authorization packet.
  - Bestiary entries start locked (`0` kills); equipped starter weapon unlocked in `armaments`.
- **Operator `!` Beats:**
  1. **Vesper Kroll (`supervisor_sector01_briefing` → `ch01_kroll_briefing`):** Issues Zone 01 Corroded Noir water-tower relay lock telemetry, warns of 11% packet loss and caustic mist, and unlatches Gate Four.
  2. **Pell Hargreave (`merchant_arrival` → `hub_pell_arrival`):** Grounded `0/3` gear issue at Requisition Lockers — issues initial 63.7 °C thermal nutrient canister, inspects K-04's chassis seals, and opens the requisition counter (keeping `chapter_02` / Kaz Dedrick reserved for post-Zone-1 or post-first-death).
  3. **Dr. Maren Solis (`gaffer_rig_calibration` → `hub_maren_arrival`):** Grounded `0/3` baseline optical calibration — zeros K-04's visor collimator to factory baseline under the 400 nm bench lamp prior to entering Corroded Noir (removing the post-Corroded-Noir gouge reference from `0/3`).
- **Environment:** Central diorama shows `0/3` lit zone nodes and crimson Threat Core; Telemetry Wall displays `0 / 3 ZONES CLEARED` and `[OUTPOST II: LOCKED — 3 ZONES REMAINING]`.

### 2.2 After Zone 1 (`corroded_noir` — THE RORSCHACH AUDITOR Defeated) (`1/3`, `locked_zones`)
- **Codex Unlocks:**
  - `log-sector-02` (`CONDUIT MANIFOLD IV // RESIDUAL CHARGE`): Documents 180 V standing condensate across hex floor seams and 14-second sodium floodlight fault cycles.
  - `log-sector-05` (`SLURRY SEEPAGE REPORT // CORROSIVE VALVE`): Documents pressurized ochre slurry venting into Drainage Spine 02 and Rorschach Auditor residual ferrofluid viscosity.
- **Operator `!` Beats:**
  - **Pell (`hub_pell_corroded_clear`):** Logs sump-valve restoration, offers fresh 63.7 °C canister ahead of Sub-Deck Media, and quotes salvage margins for uncrushed Corroded Noir copper coils.
  - **Maren (`ch02b_solis_calibration` / `hub_maren_corroded_clear`):** Measures the 45° hydraulic punch-press shear on K-04's crimson pauldron, flushes 18 microns of ferric oxide haze off the quartz lens, and re-zeros the reticle within 0.5 milliradians.
  - **Kroll (`hub_kroll_corroded_clear`):** Flips Zone 1's lamp from pulsing red to steady green, logs K-04's raw sump-pressure buffer against Central's denial of failing lines, and routes Sub-Deck Media coordinates.
  - **Conditional Death Beat (`hub_pell_first_death`):** Fires at priority 20 if `deaths >= 1`.
- **Environment:** Hologram Node 1 lights industrial cyan; Plaque 1 mounts (`CORRODED NOIR // THE RORSCHACH AUDITOR NEUTRALIZED`).

### 2.3 After Zone 2 (`subdeck_media` — DECK-05 SOVEREIGN Defeated) (`2/3`, `locked_zones`)
- **Codex Unlocks:**
  - `log-sector-03` (`BATCH-04 MANIFEST // PROXY DEPLOYMENT`): Reveals 48 Proxy Frame K-1 units crated under `Batch-04-K4` with patrol routes pre-loaded with Unit K-04 threat vectors *before* airlock unsealing.
  - `log-sector-04` (`OPTICS CALIBRATION AUDIT // VARIANCE 0.04`): Dr. Maren Solis's diagnostic note showing Sub-Deck Wing 03 supply drops matched K-04's weapon telemetry at 99.6% precision—indicating automated logistics were pre-staged.
- **Operator `!` Beats (Rising Industrial Tension Toward Cyanotype Vault):**
  - **Pell (`hub_pell_subdeck_clear`):** Notes that sealed ammunition crates recovered from Sub-Deck Media bore K-04's exact caliber stamp weeks before Deployment Cycle One, and warns that the final locked bulkhead leads into the reagent-flooded **Cyanotype Vault**.
  - **Maren (`hub_maren_subdeck_clear`):** Analyzes Deck-05 Sovereign's mirror-frequency residue and warns K-04 that the **Cyanotype Vault** walls are plated in potassium ferricyanide brine that scatters standard 400 nm rangefinders—applying an anti-halide filter coat before entry.
  - **Kroll (`hub_kroll_subdeck_clear`):** Confirms 2/3 clearance on the patch bay, reveals that Sub-Deck intercom trunks were looping K-04's own encrypted helmet carrier wave back at him, and unlocks coordinates to **Cyanotype Vault** where thirty-year etched-steel structural schematics are stored beneath brine locks.
- **Environment:** Hologram Nodes 1–2 lit cyan; Plaque 2 mounts (`SUB-DECK MEDIA // DECK-05 SOVEREIGN NEUTRALIZED`).

### 2.4 After Zone 3 (`cyanotype_vault` — PRUSSIAN ARCHITECT Defeated) (`3/3`, `awaiting_exit_lore`)
- **Codex Unlocks:**
  - `log-sector-07` (`CYANOTYPE VAULT // ETCHED STEEL ARCHIVE`): Recovered Prussian-blue steel schematic plate showing Sector 01 bulkhead trusses stamped with identical modular bay serials and an outbound freight lift shaft terminating at `OUTPOST II // SODIUM SANCTUARY (+40C THERMAL ZONE)`.
- **Operator `!` Beats:**
  - **Maren (`hub_maren_cyanotype_clear`):** Flushes potassium ferricyanide salt from K-04's rangefinder prism, confirms optical tolerance survived twenty seconds of blind vault reflection, and (when all 3 zones are clear) directs K-04 to **Vesper Kroll** at the gate bus for Outpost II transit authorization.
  - **Pell (`hub_pell_cyanotype_clear`):** Inspects K-04's salt-crusted seals and issues heavy thermal-grade gasket compound ahead of the descent into Sodium Sanctuary's foundry heat.
- **Environment & Gate State:**
  - All **3/3** hologram nodes lit cyan; Plaque 3 mounts (`CYANOTYPE VAULT // PRUSSIAN ARCHITECT NEUTRALIZED`).
  - **`outpost2GateState` transitions from `'locked_zones'` → `'awaiting_exit_lore'`**.
  - The Outpost II Transit Lift stays physically latched under an amber interlock lamp (`AWAITING TRANSIT AUTHORIZATION`).

---

## 3. Mandatory Pre-Exit Lore Before Leaving Outpost-04 (`hub_foundry`)

Before the Outpost-04 → Sector 2 (`hub_foundry` / Sodium Sanctuary) freight lift can unlatch, Unit K-04 MUST complete a two-step grounded hard-sci-fi pre-exit sequence:

### 3.1 Step 1 — Vesper Kroll's Sector 01 Sign-Off & Transit Authorization (`supervisor_outpost2_authorization` → `hub_kroll_all_zones_clear`)
- **Trigger:** All 3 Sector 1 zones (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) are `'cleared'` and player interacts with Vesper Kroll (`!` active at Archive Console).
- **Content (`story/act1.ink:323-341`):**
  1. Kroll verifies all three steady-green Sector 01 clearance lamps and unlatches the heavy brass interlock pin on the patch bay.
  2. Issues the encrypted thermal-sector transit token (`OUTPOST-II // SHAFT-TOKEN-02`) to K-04's helmet transponder.
  3. Briefs K-04 on Sector 2 (**Outpost II — Sodium Sanctuary**) hazards: **+40 °C** ambient thermal load, open slag vents, blinding crucible glare, ferrofluid viscosity, and zero condensate relief, instructing K-04 to check in with the Foundry quartermaster for heat-shield calibration upon arrival.
- **State Effect:** Sets `krollTransitAuthorized = true`.

### 3.2 Step 2 — Final Outpost-04 Telemetry Seal (`hub_outpost2_telemetry_seal`)
- **Trigger:** Immediately follows Step 1 at the Gate Manifest Console / Lift Interlock (or automatically chains as the closing sign-off log of Kroll's authorization sequence once `krollTransitAuthorized === true`), logging joint verification from **Vesper Kroll** (packet checksum), **Dr. Maren Solis** (optic prism & ceramic integrity seal), and **Pell Hargreave** (thermal canister & gasket manifest).
- **State Effect:**
  1. Sets `telemetrySealSigned = true`.
  2. Unlocks Codex log **`log-sector-06`** (`CHRONOMETER BUS // FROZEN AT 04:04`: Kroll's private archival note that Outpost-04's bulkhead chronometer remained locked at `04:04` across every extraction and that external uplink acknowledged packets without reply).
  3. Transitions `outpost2GateState` from **`'awaiting_exit_lore'`** → **`'authorized_open'`**.
  4. Sets `canAccessOutpost2 = true`, adds `'hub_foundry'` to `unlockedHubs`, emits `nextHubUnlocked` (`hubId: 'hub_foundry'`), and flips the lift interlock lamp from amber to steady green.

### 3.3 Diegetic Transit Lift Block Behavior (`awaiting_exit_lore`)
If Unit K-04 interacts with the Sector 2 Transit Lift (or calls `canTravelToHub(state, 'hub_foundry')`) while `outpost2GateState === 'awaiting_exit_lore'`:
- **Travel Result:** `{ allowed: false, hubId: 'hub_foundry', remainingZoneIds: [], reason: 'TRANSIT INTERLOCK HELD: Report to Vesper Kroll (!) at the Archive Console for Outpost II Transit Authorization and Final Telemetry Seal.' }`
- **HUD / Console Feedback:** Displays an amber Swiss-brutalist diagnostic banner above the lift grate (`[LIFT LOCKED // AWAITING EXIT CLEARANCE]`) and pulses Kroll's `!` beacon on the radar/HUD until both pre-exit steps complete.

---

## 4. Draft Ink Specifications for Missing `story/act1.ink` Knots

The following knots should be added to `story/act1.ink` in `2.2` (keeping all `#speaker`, `#sfx`, `#mood`, `#line` conventions from `openspec/specs/story/spec.md`):

### 4.1 `0/3` Arrival Beats (`hub_pell_arrival`, `hub_maren_arrival`)
- **`=== hub_pell_arrival ===`** (`merchant`, `0/3`): Pell wipes condensation off a fresh 63.7 °C thermal canister, checks K-04's bayonet latch, warns that caustic condensate in Corroded Noir eats standard rubber gaskets within twenty minutes, and offers three choices (`[Draw first ration canister]`, `[Check requisition ledger]`, `[Acknowledge]`).
- **`=== hub_maren_arrival ===`** (`gaffer`, `0/3`): Dr. Maren Solis sweeps the 400 nm collimator across K-04's factory-fresh visor before first deployment, calibrates zero-point reticle drift, and warns against staring directly into pulsing sodium arc-faults in Corroded Noir (`[Hold steady for baseline scan]`, `[Check ceramic seal tolerance]`, `[Clear the bench]`).

### 4.2 `2/3` Sub-Deck Media Beats (`hub_pell_subdeck_clear`, `hub_maren_subdeck_clear`, `hub_kroll_subdeck_clear`)
- **`=== hub_pell_subdeck_clear ===`** (`merchant`, `subdeck_media`): Pell inspects a recovered Sub-Deck supply shell stamped with K-04's exact bore gauge dated three weeks prior, notes Retention never logged the shipment, and issues chemical-resistant glove liners for the brine-flooded Cyanotype Vault.
- **`=== hub_maren_subdeck_clear ===`** (`gaffer`, `subdeck_media`): Solis notes Deck-05 Sovereign's harmonic interference left 120 Hz jitter in K-04's audio pickup and coats the outer quartz lens with anti-halide film so Prussian-blue archive walls will not blind the rangefinder.
- **`=== hub_kroll_subdeck_clear ===`** (`supervisor`, `subdeck_media`): Kroll flips Zone 2's status lamp green, warns that Sub-Deck intercom trunks were echoing K-04's own encrypted carrier wave back into the sector, and uploads coordinates for the **Cyanotype Vault**—the last lock holding back Outpost II transit.

### 4.3 `3/3` Zone 3 & Telemetry Seal Beats (`hub_pell_cyanotype_clear`, `hub_outpost2_telemetry_seal`)
- **`=== hub_pell_cyanotype_clear ===`** (`merchant`, `cyanotype_vault`): Pell scrapes dried cyanotype salt off K-04's boot treads, swaps in high-temp silicone seals rated for Sodium Sanctuary's +40 °C shaft, and confirms his requisition manifest is cleared for departure.
- **`=== hub_outpost2_telemetry_seal ===`** (`supervisor`, post-`hub_kroll_all_zones_clear`): Final Outpost-04 departure manifest confirming Kroll's encrypted shaft token, Solis's optical prism clearance, and Pell's thermal seal stamp; records the `04:04` chronometer anomaly in `log-sector-06` and drops the heavy hydraulic pins on the Sector 2 Freight Lift (`Lift seal verified. Outpost II — Sodium Sanctuary is open.`).
