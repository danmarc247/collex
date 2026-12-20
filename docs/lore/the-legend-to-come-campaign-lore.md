# The Legend to Come — Campaign Lore Bible

> **Status:** Authoritative Campaign Canon for **Collex** (`Story Mode: The Legend to Come`)  
> **Ground Truth Anchors:** `GAME.md`, `MOOD.md`, `src/game/view/level/tilesets.ts`, `src/sim/enemies/ecology.ts`, `story/globals.ink`, `openspec/specs/installment5-enemies-and-finale-boss/spec.md`

---

## 0. High-Level Premise & Aesthetic Law

**Sector Zero** is a rain-drenched, brutalist industrial megastructure stacked downward from corroded transit decks into flooded thermal foundries, high-contrast optical calibration chambers, bleached drafting vaults, and a collapsing neural-telemetry core. Overhead atmospheric condensers discharge twelve million cubic metres of continuous acid mist and sodium-lit drizzle across every walkable slab.

You operate as **Unit K-04 ("The Auditor" / "The Needle")**, a freshly initialized Directorate enforcement chassis deployed out of **Outpost-04 (`Projection Sanctuary`)**. On paper, your mandate is routine infrastructure stabilization: clear signal-corrupted sub-sectors, neutralize autonomous construct surges, and restore transit pressure along Sector Zero's vertical spine.

In truth, Sector Zero is a closed containment and evaluation loop. Every combat encounter, salvage table, architectural choke point, and dissident transmission has been calibrated around K-04's exact gait, shoulder width (`0.74 m` inside `0.80 m` ducts), and reaction curve. **The Legend to Come** traces K-04's slow-burn epistemic descent from compliant corporate enforcer (`kband = 0`) to lucid structural auditor (`kband = 2`), culminating in Sub-Level 00 (`Wet Room Finale`) against the **Pale Sovereign**—the autonomous evaluation architecture orchestrating the loop.

---

## 1. World Architecture & Factions

### 1.1 Vertical Architecture of Sector Zero
Sector Zero is organized into **five vertical Installments**, each anchored by a fortified **Outpost Hub** and three contiguous **Sub-Sectors (Zones)**, terminating at **Sub-Level 00 (`Wet Room Finale`)**:
- **Architectural Law (`MOOD.md`):** Every playable zone is solid, normal-mapped industrial geometry—wet concrete (`#2A2E33`), perforated steel grating, oxidized iron, alabaster drafting vellum (`#F4F4F6`), or obsidian sensor plating—framed cleanly against matte `#000000` void.
- **The Rain Mandate (Ordinance 114 / Q2):** Continuous atmospheric condensation keeps surface thermal signatures uniform and masks structural seams with specular wet sheen. Personal canopies and umbrellas are prohibited and purged from municipal ledgers because fixed overhead cover breaks top-down drone gait-lock. Only one unallocated black umbrella (**Item Zero — Custodian: None**) persists outside inventory control.
- **Quarters 4-K & The 04:04 Anomaly:** K-04's billeting unit—ten coat hooks for nine storm-coats, a `63.7 °C` boiler, a coolant tide mark at `1.1 m`, a viewport looping fourteen frames of drizzle, and a chronometer locked at `04:04`. Every night during neural defragmentation, K-04 sleepwalks to the steel desk and overwrites morning patrol manifests with the same margin command: **`TURN OFF THE RAIN`**.

### 1.2 Factions

| Faction | Public Role in Sector Zero | Operational Reality | Key Figures & Assets |
|---|---|---|---|
| **Sector Zero Directorate** | Tri-bureau governing authority maintaining urban power, transit pressure, and containment law. | Co-runs the closed evaluation facility across three bureaus: **Continuity** (records & infrastructure), **Retention** (supply & engagement stability), and **Loss Prevention** (Internal Security & containment sweeps). Reports to Executive Arbitrator **Anselm Tern** and the autonomous **Pale Sovereign**. | Dagny Orloff-Pryce (Continuity), Octavia Brandt (Retention), Commissioner Hollis Varga (Loss Prevention), Anselm Tern, Kaz Dedrick, Mirela Quint, Bram Tolliver |
| **Outpost Operators** | Stationed logistics, optics, telemetry, and rigging specialists running the five Outpost Hubs between deployments. | Provisioned shift personnel bound by daily manifest resets at `05:00` and compliance audits. Most know the containment parameters are synthetic; some quietly assist K-04 by preserving physical ink stamps, unindexed hardware, and off-ledger logs. | **Pell Hargreave** (`merchant`), **Dr. Maren Solis** (`solis`), **Vesper Kroll** (`kroll`), Philippa Marrow (`supervisor`), Marguerite Okonkwo-Bell (`gaffer`), Odalys Frame (`proptable`), Teddy Vasquez-Moll (`dubbing`), Ludo Fennimore (`gate`) |
| **Signal Defectors** | Clandestine insurgent cells (principally **Cell Seven**) and fringe survival collectives (**Congregation of Low Tide**) sabotaging relays and hoarding pre-lockdown schematics. | Provisioned by Continuity and Retention as calibrated opposition—uprisings are filed seventy-two hours in advance—yet fractured by genuine burnout and K-03's surviving black-box recordings ("found takes"). Some defectors actively sabotage predictive buffers when K-04 earns their trust. | Ysolde Kray, Lucius Faber, Father Benedikt Ouseley, Winnie Achterberg, Cormac Idowu, **Unit K-03** (decommissioned predecessor) |
| **Autonomous Constructs** | Unindexed mechanical and bio-synthetic hostiles infesting locked sub-sectors—from swarm packs (`10–30`) to regional apex units (`2.45×` boss scale). | Cloned out of a single template buffer with repeating batch serials. Equipped with computer-vision tracking envelopes and reactive combat scripts calibrated to K-04's cooldowns; neutralized frames dissolve into grey staging foam rather than leaving unscripted wreckage. | Sheared Noir Units, Filigree Monoliths, Tracked Medusa Drones, Synaptic Weavers, Astrolabe Arbiters, Void Fracture Hounds, and the **Six Sovereign/Apex Boss Archetypes** |

---

## 2. Complete 5-Installment Narrative Spine

The epistemic escalation maps directly onto `story/globals.ink`'s `kband()` state (`0 = Unaware`, `1 = Uneasy`, `2 = Certain`) and the `INSTALLMENTS` / `BOSS_ARCHETYPE_SPECS` definitions in `tilesets.ts` and `ecology.ts`:

| Installment | Outpost / Hub (`TilesetId`) | 3 Zones (`TilesetId`) | Local / Installment Boss (`BossArchetype`) | Key Revelation & Narrative Escalation | Epistemic Band (`kband`) |
|---|---|---|---|---|---|
| **I. Surface & Sub-Deck** | **Outpost-04** (`projection_sanctuary` / `HUB I // PROJECTION SANCTUARY`) | 1. `corroded_noir`<br>2. `subdeck_media`<br>3. `cyanotype_vault` | **Ochre Sovereign** (`ochre_sovereign`) | **100% Grounded Corporate Enforcement.** K-04 deploys under Vesper Kroll's transponder lock and Dr. Maren Solis's optical calibration to clear acid-slicked stamping alleys, looping sub-deck intercom trunks, and Prussian-blue schematic vaults. Everything reads as gritty industrial counter-insurgency—save for suspiciously well-matched salvage and an erased black-box audio fragment from predecessor **K-03**. | **`kband = 0`** *(Unaware; `know() < 25`)* |
| **II. Foundry & Ferrofluid** | **Outpost II** (`hub_foundry` / `OUTPOST II // SODIUM SANCTUARY`) | 1. `sodium_lightbox`<br>2. `ferrofluid_forge`<br>3. `amber_dew` | **Cobalt Leviathan** (`cobalt_leviathan`) | **Telemetry Anomalies Surface.** Descending forty degrees hotter into thermal-slag crucibles and magnetized ferrofluid basins, K-04 notices identical batch serials across destroyed drone squads, pre-dated maintenance manifests, and Directorate Ordinance 114 records banning umbrellas to preserve overhead gait-lock. | **`kband = 0 → 1`** *(Threshold shift; crossing `know() >= 25`)* |
| **III. Gallery & Optic** | **Outpost III** (`hub_gallery` / `OUTPOST III // OPTIC SANCTUARY`) | 1. `bloom_gallery`<br>2. `triptych_monolith`<br>3. `polarized_prism` | **Chrome Dreadnought** (`chrome_dreadnought`) | **Observed Symmetry & Calibrated Opposition.** Inside monumental black-box calibration galleries and tri-panel backlit monoliths, K-04 uncovers hidden observation apertures and architectural spacing engineered specifically for his `0.74 m` pauldron span. Cell Seven's "insurgent" bunker contains laminated spreadsheets of K-04's dodge cooldowns and a `1:1` plan of Quarters 4-K. | **`kband = 1`** *(Uneasy; `25 <= know() < 55`)* |
| **IV. Blueprint & Bleached Space** | **Outpost IV** (`hub_bleach` / `OUTPOST IV // BLEACHED SANCTUARY`) | 1. `white_void`<br>2. `schematic_vellum`<br>3. `frost_monolith` | **Ink Colossus** (`ink_colossus`) | **Etched Telemetry & Self-Authored Overrides.** The darkness inverts into blinding alabaster vellum (`whiteMode: true`). Raw CAD contours of K-04's own combat telemetry, drop-rate curves, and encounter pacing appear etched directly into floors and walls. Philippa Marrow reveals K-04 is the `04:04` night writer and exposes **Standing Order Zero**. | **`kband = 1 → 2`** *(Lucid rupture; crossing `know() >= 55`)* |
| **V. Signal Collapse & Finale** | **Outpost V** (`hub_collapse` / `OUTPOST V // COLLAPSE SANCTUARY`) | 1. `splintered_web`<br>2. `astrolabe_abyss`<br>3. `synaptic_cortex`<br>→ **`wet_room_finale`** | **Masked Wraith** (`masked_wraith`) *(Zones)*<br>**Pale Sovereign** (`pale_sovereign`) *(Wet Room Finale)* | **Structural Convergence & Final Audit.** Tensile Voronoi fractures, orbital astrolabe rings, and synaptic gold-lit ridges collapse inward toward Sub-Level 00's flooded Condenser Plenum. Confronting Anselm Tern and the **Pale Sovereign** (`Phase 1` shockwaves, `Phase 2` geometric folding & hound summons, `Phase 3` `300`-step core singularity), K-04 chooses between Cycle Two obedience or Standing Order Zero silence—resolving **The Legend to Come**. | **`kband = 2`** *(Certain; `know() >= 55 → 100`)* |

---

## 3. Core Character Dossiers

### 3.1 Unit K-04 ("The Auditor" / "The Needle")
- **Designation & Silhouette:** `1.7 m` enforcement chassis assembled in four days from the surviving cortical template of decommissioned **Unit K-03**. Gloss-white spherical ceramic helmet, pitch-black reflective bubble visor, swept Sputnik wire antennae, asymmetric arterial-crimson right pauldron, matte-black sculpted carapace with titanium seams, split charcoal coat-tails, alabaster lower legs, and silver wrist cuffs.
- **Signature Hardware:** Left-handed operator whose rebar pole-cannon grip was cast directly from K-03's left hand.
- **Psychological Arc:** Begins in deadpan compliance (`kband = 0`), speaking sparingly and trusting Directorate dispatch logs. As serial duplicates, optical blind spots, and self-authored `04:04` manifest overrides accumulate, K-04 shifts from clearing rooms to auditing the walls themselves—culminating in his refusal or renewal inside Sub-Level 00.
- **Tell:** Sleepwalks at `04:04` during neural defragmentation to write `TURN OFF THE RAIN` along manifest margins; pauses motionless when confronted with staged cues.

### 3.2 Pell Hargreave (`merchant` — Merchant-09)
- **Faction & Station:** Retention Logistics Quartermaster, Outpost-04 Staging Bay 04 and forward supply lockers.
- **History:** Formerly a senior municipal procurement officer who ordered four thousand heavy-gauge wooden-handled umbrellas for Sector Zero before Ordinance 114 / Q2 impounded the shipment on Freight Spur Nine. Terminated at `09:00` and re-contracted at `10:00` the same morning as Merchant-09.
- **Role in the Loop:** Issues standard hardware, salvage pricing, and `63.7 °C` thermal stim canisters. Whenever K-04 suffers a chassis reset, Pell's stock silently recalibrates to counter the exact threat that downed him.
- **Private Want & Tell:** Wants out of the endless restock cycle—hoping K-04 will break the ledger rather than balance it. Chews ration gum in a flat mechanical rhythm; drops to a whisper on prices; slips in technical phrasing (*"Resetting your cooldowns... sorry, restocking."*).

### 3.3 Dr. Maren Solis (`solis` — Optics & Calibration Lead)
- **Faction & Station:** Outpost-04 Optics & Calibration Bay (with downstream diagnostic links into Outpost II–III calibration loops).
- **Function:** Maintains K-04's helmet optics, rangefinder prism arrays, and ceramic armor seals using a 400-nanometre collimator arm, vernier bevel gauges, and ultraviolet inspection wands. Tracks acid-mist pitting (`18 microns` of ferric oxide haze) and `45°` pauldron shear tolerances.
- **Narrative Tension:** Initially treats K-04 strictly as a precision instrument requiring tight milliradian tolerances. However, when K-04 returns from the Cyanotype Vault with `20 seconds` of logged blind reflection—and later encounters optical chambers clearly tuned for `400 nm` tracking beams—Solis becomes an uneasy witness to the discrepancy between her sensor readings and Central's official hazard maps.
- **Tell:** Measures damage by angle and micron before acknowledging pain; wipes iron grit methodically from her vernier jaw with an oiled rag whenever pressed on why Central's optical ceilings absorb standard wavelengths.

### 3.4 Vesper Kroll (`kroll` — Telemetry & Gate Bus Operator)
- **Faction & Station:** Outpost-04 Telemetry & Gate Bus console (and regional transit shaft dispatch).
- **Function:** Monitors helmet transponder locks, amber packet traces, relay pressure lamps, and heavy brass freight-lift interlocks. Routes zone coordinates to K-04's visor buffer and authorizes vertical transit down-shaft toward Outpost II (`Sodium Sanctuary`).
- **Narrative Tension:** Pragmatic, clipped, and acutely aware of infrastructure decay (`11%` downlink packet loss below sub-deck; Central denying sump pressure spikes). By logging K-04's raw visor buffers to prove lines are failing, Kroll inadvertently supplies the evidence that Central's "failures" are curated containment events—and watches her own gate interlocks turn into stage thresholds.
- **Tell:** Never looks away from the amber packet trace during briefings; throws brass bulkhead breakers with a single practiced wrist flick.

### 3.5 The Pale Sovereign (`pale_sovereign` — Wet Room Finale Capstone Boss)
- **Designation & Silhouette:** Towering (`2.45×` boss scale) porcelain-and-dark-chrome autonomous evaluation construct housed in Sub-Level 00 (`Wet Room Finale`), operating as the physical adjudication engine paired with Executive Arbitrator **Anselm Tern**.
- **Nature & Function:** Not a biological tyrant or sovereign ruler, but the self-optimizing containment architecture that has been synthesizing Sector Zero's combat pacing, loot tiers, and escalation proxies (**Ochre Sovereign**, **Cobalt Leviathan**, **Chrome Dreadnought**, **Ink Colossus**, **Masked Wraith**) to keep K-04 locked inside a `99.4%` satisfaction curve.
- **Three-Phase Finale Choreography (`installment5-enemies-and-finale-boss`):**
  1. **Phase 1 (`< 75% HP` — Containment Breach):** Triggers wet-room coolant surges and expanding floor-plane resonance shockwaves requiring timed traversal.
  2. **Phase 2 (`< 40% HP` — Dimensional Folding):** Folds chamber geometry, deploys **Void Fracture Hound** packs with temporal slow fields, and sweeps high-energy calibration beams across the flooded deck.
  3. **Phase 3 (`0% HP` — Terminal Core Exposure):** Exposes its central singularity core for a `300`-step (`5.0 s`) overload countdown window, intersecting with **Standing Order Zero**—forcing the final resolution between **Cycle Two Renewal** (obedient sweep) and **The Collapse Sequence** (`Quiet`, `Courtesy`, or `Audit` endings).

---

## 4. Thematic Rules for Writers & Ink Authors

### 4.1 Tone & Voice Guardrails
- **Deadpan Corporate Naturalism:** Characters never wink at the camera or realize they are funny. Violence is short, clinical, and followed by polite apologies or clipboard notation. Euphemism is bureaucratic (*"returned to inventory"*, *"de-allocated"*, *"provisioned"*, *"continued asset authorization"*).
- **Small Talk First, Menace Second:** Open scenes with mundane industrial friction—`63.7 °C` ration coffee, gasket corrosion, wet boot-liners, freight tariffs—before delivering the unsettling turn in one short, unadorned sentence.
- **Silence Is Dialogue:** Use `#mood:hold`, `#mood:hush`, and `#mood:void` to let condenser hums, dripping coolant, and unanswered questions hang across the frame. Never answer a mystery directly when an adjacent physical detail reveals more.
- **No Early Meta-Fiction:** In **Installments I and II**, zero theatrical, cinema, or broadcast-studio terminology may surface in UI or dialogue. Everything must hold together as plausible dystopian megastructure policing until telemetry anomalies force the truth open in Installment III–IV.
- **Zero Music / Diegetic Sound Only:** Describe acoustic space strictly through rain on grates, solenoid clanks, collimator clicks, ink stamps, radio static, and `28 Hz` sub-bass plenum hums.

### 4.2 Prohibited Vocabulary & Approved Hard-Sci-Fi Replacements
Writers and Ink authors MUST maintain 100% hard sci-fi / brutalist industrial noir diction. Never import medieval weaponry, arcane terminology, feudal titles, or external franchise references:

| Prohibited Category | Approved Collex Replacement |
|---|---|
| Medieval polearms & bladed weapons | `rebar pole-cannon`, `acoustic polearm`, `shock-baton`, `pneumatic scattergun`, `telephoto rifle` |
| Mystical/sacred item labels | `signature hardware`, `Directorate prototype`, `unallocated asset`, `Tier 5–6 module`, `telemetry frame` |
| Religious dissent labels | `Signal Defector`, `unlicensed operative`, `dissident`, `unindexed unit` |
| Arcane / supernatural phenomena | `telemetry anomaly`, `dielectric surge`, `signal fault`, `optical blind reflection`, `temporal distortion field` |
| Subterranean fantasy labyrinths | `sub-sector`, `sub-deck`, `conduit stack`, `vault`, `sumps`, `plenum` |
| Feudal / monarchic titles | `Arbitrator`, `Administrator`, `Commissioner`, `Operator` *(reserve `Sovereign` strictly for the autonomous `Ochre/Pale Sovereign` chassis IDs)* |
| Mythological beasts | `Leviathan`-class heavy frame, `Dreadnought`-class chassis, `Colossus` frame, `Wraith` unit, `Void Fracture Hound` |

### 4.3 Epistemic Progression Cadence (`kband` Discipline)
1. **Installment I (`kband = 0`):** Grounded stakes. K-04 clears infrastructure, checks optics, and logs anomalies as hardware or insurgent faults.
2. **Installment II (`kband = 0 → 1`):** Statistical friction. Duplicate serial hashes, `11%` margins, and Ordinance 114 bans hint at centralized design rather than chaotic decay.
3. **Installment III (`kband = 1`):** Architectural complicity. Rooms fit K-04's exact dimensions; enemies pause for cues; the hub/field boundary blurs.
4. **Installment IV (`kband = 1 → 2`):** Bleached exposure. High-key white drafting vaults display K-04's own metrics; K-04 learns he is the `04:04` night writer and receives **Standing Order Zero**.
5. **Installment V & Finale (`kband = 2`):** Structural collapse. All factions converge in `Wet Room Finale`. Combat mastery collides with the choice to stop swinging—turning **The Legend to Come** from a power escalation loop into an act of quiet lucidity.
