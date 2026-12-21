# Collex ↔ Classic ARPG Terminology Map

> [!NOTE]
> Owner-requested internal engineering glossary mapping Collex's hard-sci-fi terms to classic ARPG equivalents. Every player-facing "tech" label in Collex is decoupled from internal save/simulation IDs so you can rename any term later in a single lookup table without breaking saves or logic.

---

## 1. Core Stats, Resources & Vitals

| Collex Term | Classic ARPG Equivalent (Diablo / PoE) | Where Display Label Lives (1-Place Rename) |
|---|---|---|
| **Integrity** | Health / Life (HP) | `src/game/hud/bars.ts`, `src/game/hud/strings.ts` |
| **Stamina / Energy** | Mana / Fury / Resource | `src/game/hud/bars.ts`, `src/game/hud/strings.ts` |
| **Unit Level (`LV 01`–`LV 30`)** *(candidate renames: `Revision / REV`, `Grade / GR`, `Clearance Tier`)* | Character Level (`Lv 1–99`) | `src/game/hud/character/characterMath.ts` (`formatLevel`), `src/sim/items/tuning.ts` |
| **Telemetry XP (`XP`)** *(candidate renames: `Field Data`, `Sync`)* | Experience Points (XP) | `src/game/hud/xpRing.ts`, `src/game/hud/character/characterMath.ts` |
| **Item Level (`ILVL`)** *(candidate renames: `Spec Grade`, `Batch Rev`)* | Item Level (`iLvl` / Item Power) | `src/sim/items/types.ts`, `src/sim/items/dynamicRarityScaling.ts` |
| **Stimpack (`Q`)** | Health Potion / Life Flask | `src/game/hud/currencies.ts`, `src/sim/items/tuning.ts` |
| **Armor** | Armor / Physical Damage Reduction | `src/sim/items/types.ts`, `src/game/hud/character/characterMath.ts` |
| **Retention** | Max Life / Vitality | `src/sim/items/types.ts`, `src/game/hud/character/characterMath.ts` |
| **Caffeine** | Max Mana / Energy Capacity | `src/sim/items/types.ts`, `src/game/hud/character/characterMath.ts` |
| **Rating** | Combo / Kill-Streak / Rampage / MF Bonus | `src/sim/systems/rating.ts`, `src/game/hud/bars.ts` |
| **Entropy / Friction** | Corruption / Delirium / Risk-Reward Juice | `src/sim/systems/rating.ts`, `src/game/hud/bars.ts` |
| **Static Debt** | Shock Stacks / Lightning Charge | `src/sim/items/types.ts`, `src/sim/systems/ailments.ts` |

---

## 2. Item Rarity Tiers (6-Tier Character-Level Scaling)

Tiers unlock by character level, not by campaign progress (owner, 21 Dec 2026): Common 1, Uncommon 3, Rare 6, Epic 12, Legendary 18, Artifact 25.

| Tier | Standard Label | Collex In-World Designation | Diablo / PoE Equivalent | Where Display Label Lives |
|---|---|---|---|---|
| **1** | **Common** | `Issue` | Common / Normal (White) | `src/sim/items/dynamicRarityScaling.ts`, `rarityPacing.ts` |
| **2** | **Uncommon** | `Field-Modified` | Magic (Blue) | `src/sim/items/dynamicRarityScaling.ts`, `rarityPacing.ts` |
| **3** | **Rare** | `Contraband` | Rare (Yellow) | `src/sim/items/dynamicRarityScaling.ts`, `rarityPacing.ts` |
| **4** | **Epic** | `Auteur Prototype` | Legendary / Unique (Orange/Purple) | `src/sim/items/dynamicRarityScaling.ts`, `rarityPacing.ts` |
| **5** | **Legendary** | `Socketed Rig Frame` / `Director's Cut` | Ancient Legendary / High-Tier Socketed Unique | `src/sim/items/dynamicRarityScaling.ts`, `rarityPacing.ts` |
| **6** | **Artifact** | `Unredacted Paradox` | Primal Ancient / Corrupted Mirror-Tier Unique | `src/sim/items/dynamicRarityScaling.ts`, `rarityPacing.ts` |

---

## 3. Gear Slots, Weapons, Sockets & Crafting

| Collex Term | Classic ARPG Equivalent (Diablo / PoE) | Where Display Label Lives |
|---|---|---|
| **Sonic Pole-Cannon** *(id: `halberd`)* | 2H Polearm / Cleave Weapon | `src/sim/items/types.ts` (`WEAPON_CLASS_NAMES`) |
| **Arc-Baton** *(id: `baton`)* | 1H Fast Mace / Claw / Lightning Melee | `src/sim/items/types.ts` (`WEAPON_CLASS_NAMES`) |
| **Pneumatic Cannon** *(id: `shotgun`)* | Cone-Blast / Scatter Crossbow | `src/sim/items/types.ts` (`WEAPON_CLASS_NAMES`) |
| **Rail-Rifle** *(id: `rifle`)* | Piercing Longbow / Snipe Rifle | `src/sim/items/types.ts` (`WEAPON_CLASS_NAMES`) |
| **Rigged Floodlight** *(id: `proptool`)* | AoE Staff / Utility Caster Tool | `src/sim/items/types.ts` (`WEAPON_CLASS_NAMES`) |
| **Optic Lens** *(id: `lens`)* | Socketable Gem / Support Gem | `src/sim/items/types.ts`, `outpostServices.ts` |
| **Cue Core** *(id: `cue`)* | Rune / Keystone Socket / Trigger Gem | `src/sim/items/types.ts`, `outpostServices.ts` |
| **Lanyard** *(id: `lanyard`)* | Amulet / Charm | `src/sim/items/types.ts` |
| **Forearm Rig** *(id: `gloves`)* | Gloves / Gauntlets | `src/sim/items/gear.ts` |
| **Calibration (`0..15`)** | Masterworking / Tempering / Weapon Upgrading | `src/sim/economy/outpostServices.ts` |
| **Scrip** | Gold | `src/game/hud/currencies.ts` |
| **Alloy & Bolts** *(id: `tape`)* | Crafting Mats / Salvage Parts / Alteration Orbs | `src/game/hud/currencies.ts` |
| **Cipher Keys** *(id: `redactions`)* | Chaos / Divine / Reroll & Paradox Orbs | `src/game/hud/currencies.ts` |
| **Cargo Bay** | Inventory / Backpack (40 slots) | `src/game/hud/inventory.ts` |
| **Stash Locker** | Stash (3 tabs × 40 slots) | `src/game/hud/stashPanel.ts` |

---

## 4. World Structure, Hub & Progression

| Collex Term | Classic ARPG Equivalent (Diablo / PoE) | Notes |
|---|---|---|
| **The Legend to Come** | Campaign / Story Mode | Active development target |
| **Sector I–V** | Act I–V | 5 Sectors total (each Sector contains 3 **Zones** + 1 Outpost Hub) |
| **Outpost (e.g., Outpost-04)** | Town / Encampment / Hideout (Hub) | 1 Outpost Hub per Sector |
| **Zone (3 per Sector)** | Campaign Zone / Area / Dungeon | Unlocked sequentially (`1 → 2 → 3`) |
| **Multi-Floor Descent (3 / 4 / 5 Floors)** | Multi-Level Dungeon (No Backtracking) | Clear floor → One-Way Descent Gate; extract saves checkpoint |
| **Sector Clearance Gauge + Boss Summon** | Rift Progress Bar + Rift Guardian / Zone Boss | Final floor clear summons Local Boss (120-step telegraph) |
| **Pell Hargreave** *(id: `merchant`)* | Town Vendor / Quartermaster | Buy / sell / quick-prep |
| **Dr. Maren Solis** *(id: `gaffer`)* | Blacksmith / Jeweler / Crafting Bench | Calibration, sockets, rerolls, weapon rack |
| **Vesper Kroll** *(id: `supervisor`)* | Quest Giver / Bounty & Map Officer | Bounties, Sector Dispatch, Outpost II transit authorization |
| **Ballistics Proving Bay** | Training Dummy / DPS Testing Grounds | Free weapon, `1–4` skill & ailment testing |
| **1–4 Item-Granted Active Skills** | Skill Bar / Gem-Granted Active Abilities | Granted by equipped weapons & rig modules |
| **8 Survival Passives** | Defensive Passive Tree / Cheat-Death & Guard Passives | Auto-triggered mitigation & cheat-death |
| **Burn / Poison / Shock** | Elemental Ailments (Ignite / Poison / Shock) | With active counterplay (dodge sheds burn, stim cleanses poison) |
| **Chassis Profile** *(reconfigurable at Outpost)* | Character Class / Ascendancy / Spec | Zero profile-specific items; minimal Lv 1–5, tangible Lv 6–15, build-defining Lv 16+ |
| — **Vanguard Breacher** | Barbarian / Juggernaut / Marauder | Stagger → *Impact Momentum* → *Seismic Overdrive* kinetic detonations |
| — **Arc Technician** | Sorcerer / Elementalist / Witch | Ailments → *Conductive Relay* → *Harmonic Overload* multi-ailment cascades |
| — **Optic Marksman** | Demon Hunter / Deadeye / Ranger | Precision → *Telemetry Lock* → *Zero-Latency Execution* crit echoes |

---

## 5. Flexibility Note (Easy Future Renaming)
- **Internal IDs stay frozen** (`halberd`, `tape`, `redactions`, `merchant`, `gaffer`, `supervisor`, `heretic`) so saves (`src/sim/save.ts`) and simulation rules never break.
- **Player-facing strings live in centralized tables** (`WEAPON_CLASS_NAMES`, `DYNAMIC_RARITY_TIERS`, `src/game/hud/strings.ts`, `outpostServices.ts`, `story/*.ink`) so renaming any "tech" term later is a fast, safe single-pass edit.
