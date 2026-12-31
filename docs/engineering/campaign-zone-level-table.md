# Campaign Zone Level Progression Table ("The Legend to Come")

> [!IMPORTANT]
> **Authoritative Campaign Scaling Rule (`owner-fixed-15-zone-levels-then-dynamic-scaling`):**
> 1. **Initial Campaign Pass (Zones 1–15):** Every Zone runs at its **fixed canonical Zone Level** below (dynamic scaling is **OFF** during the first pass through the 15 Zones, even though the engine supports a `dynamicScaling` flag for future Endless mode).
> 2. **Post-15-Zones Unlock (~Unit Level 27):** The moment **all 15 Campaign Zones have been cleared once**, **dynamic player-level scaling activates** across all 15 Zones (including earlier Outposts' Zones), and repeat clears lead from **Lv 27 to Lv 30**. The [31 December run](campaign-2026-12-31.md) took two. After the finale the Zones keep following the player's level.
> 3. **Finale Boss Stage (`wet_room_finale`):** Strictly gated behind **Unit Level 30** (Finale Boss spawns at `30 + 3 = Lv 33`).
> 4. **Within Any Zone:** Non-boss enemies roll `-2..+2` around the Zone's active level (clamped `>= 1`, frozen at spawn); Bosses spawn at `activeLevel + 3`.
> 5. **XP per Zone is fixed**, whatever the number of enemies: 1.15 times the XP between the entry and exit level, shared by the kills. Code: `src/sim/systems/campaignXp.ts`; rules: `openspec/changes/campaign-level-pacing`.

---

## Complete 15-Zone Fixed Level Table (+ Finale)

The [campaign route](../../tests/unit/fixtures/campaignRoute.ts) uses three, four and five floors
in each Sector. Amber Manifold is the local Amber Dew roster entry. The
[Sector II adapter](../../src/sim/sectors/sector2Adapter.ts) summons Cobalt Leviathan
as the final encounter there. A floor boss alone does not count as a Zone clear.

| # | Sector | Hub (Outpost) | Zone (`tilesetId`) | Floors | Fixed Zone Level | Expected Player Level on Entry → Exit | Local Boss (`+3` at Spawn) |
|---|---|---|---|---|---|---|---|
| **1** | **I — Surface & Sub-Deck** | Outpost-04 (`projection_sanctuary`) | `corroded_noir` | 3 | **Lv 1** | Lv 1 → Lv 3 | THE RORSCHACH AUDITOR (Lv 4) |
| **2** | **I — Surface & Sub-Deck** | Outpost-04 | `subdeck_media` | 4 | **Lv 3** | Lv 3 → Lv 5 | DECK-05 SOVEREIGN (Lv 6) |
| **3** | **I — Surface & Sub-Deck** | Outpost-04 | `cyanotype_vault` | 5 | **Lv 5** | Lv 5 → Lv 7 | PRUSSIAN ARCHITECT (Lv 8) |
| **4** | **II — Foundry & Ferrofluid** | Outpost II (`hub_foundry`) | `sodium_lightbox` | 3 | **Lv 7** | Lv 7 → Lv 9 | MONOLITH ARBITER (Lv 10) |
| **5** | **II — Foundry & Ferrofluid** | Outpost II | `ferrofluid_forge` | 4 | **Lv 9** | Lv 9 → Lv 11 | COPPER-OXIDE PRIME (Lv 12) |
| **6** | **II — Foundry & Ferrofluid** | Outpost II | `amber_dew` | 5 | **Lv 11** | Lv 11 → Lv 13 | COBALT LEVIATHAN (Lv 14) |
| **7** | **III — Gallery & Optic** | Outpost III (`hub_gallery`) | `bloom_gallery` | 3 | **Lv 13** | Lv 13 → Lv 15 | ULTRAVIOLET REGULATOR (Lv 16) |
| **8** | **III — Gallery & Optic** | Outpost III | `triptych_monolith` | 4 | **Lv 15** | Lv 15 → Lv 17 | THE THREE-PANEL WARDEN (Lv 18) |
| **9** | **III — Gallery & Optic** | Outpost III | `polarized_prism` | 5 | **Lv 17** | Lv 17 → Lv 19 | RUBY CHEVRON PRIME (Lv 20) |
| **10** | **IV — Blueprint & Bleached** | Outpost IV (`hub_bleach`) | `white_void` | 3 | **Lv 19** | Lv 19 → Lv 21 | ALABASTER CORAL (Lv 22) |
| **11** | **IV — Blueprint & Bleached** | Outpost IV | `schematic_vellum` | 4 | **Lv 21** | Lv 21 → Lv 23 | THE COMPASS VECTOR (Lv 24) |
| **12** | **IV — Blueprint & Bleached** | Outpost IV | `frost_monolith` | 5 | **Lv 23** | Lv 23 → Lv 24 | GOLD-VEINED MONOLITH (Lv 26) |
| **13** | **V — Signal Collapse** | Outpost V (`hub_collapse`) | `splintered_web` | 3 | **Lv 24** | Lv 24 → Lv 25 | SPLINTERED WEAVER (Lv 27) |
| **14** | **V — Signal Collapse** | Outpost V | `astrolabe_abyss` | 4 | **Lv 25** | Lv 25 → Lv 26 | CELESTIAL PARALLAX (Lv 28) |
| **15** | **V — Signal Collapse** | Outpost V | `synaptic_cortex` | 5 | **Lv 26** | Lv 26 → **Lv 27** | CORTEX NODE ZERO (Lv 29) |
| **—** | **Post-15 Repeatable Push** | Any Outpost I–V | Any of Zones 1–15 | 3–5 | **Dynamic (`= Player Level`)** | **Lv 27 → Lv 30** *(two clears in the measured run)* | Zone Boss (`Player + 3`) |
| **16** | **Finale Boss Stage** | Outpost V *(Lv 30 Gate)* | `wet_room_finale` | Finale | **Lv 30** *(strict Lv 30 gate)* | **Lv 30** | **THE PALE SOVEREIGN (Lv 33)** |

---

## Rarity & Affix Milestones Across the Table

Common equipment has **no affixes**. Green has one. Rare has two, with a 20% chance of a third from item level 20. Epic has four. Legendary has one unique effect and one regular affix, rising to two regular affixes on level 30 gear. Artifact effects are fixed with no random additions. The enemy affixes below belong to monsters.

Each return teaches at most one lesson. Profiles, modifiers, presets and the workshop wait until at least levels 20, 21, 22 and 23 respectively. Clearing all 15 distinct maps opens the full service list in every hub, including hubs revisited later.

Item rarity unlocks by **character level** and nothing else (owner, 21 Dec 2026). Clearing a zone or a boss never opens a tier. The zone names below only show where a player normally reaches that level.

- **Lv 1–2 (`corroded_noir`):** Strictly **Common** drops; Common enemies rarely roll 1 affix from Lv 2+.
- **Lv 3 (`subdeck_media`):** **Uncommon** drops ramp in smoothly.
- **Lv 6 (`cyanotype_vault` → Outpost II):** **Rare** drops unlock (and stay rare); **Mid-Game Chassis Profile Perk** unlocks at Lv 6.
- **Lv 10 (`ferrofluid_forge`):** **Rare enemies** begin rolling **1** random affix from the 12-affix pool.
- **Lv 12 (`amber_dew`):** **Epic** drops unlock.
- **Lv 16 (`triptych_monolith`):** **Endgame Chassis Profile Keystone** unlocks at Lv 16.
- **Lv 18 (`polarized_prism`):** **Legendary** drops unlock.
- **Lv 20 (`white_void`):** **Rare enemies** roll **1–2** unique affixes.
- **Lv 25 (`astrolabe_abyss`):** **Artifact** (Tier 6) drops unlock.
- **Lv 30 (`wet_room_finale`):** **Rare enemies** always roll **2–3** unique affixes; **Common enemies** very rarely roll 2 unique affixes; **Finale Boss Stage** unlocks!
