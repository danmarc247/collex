# COLLEX: game design and production bible

Written by the owner, 18 Dec 2026. Stored as given; only the tables were re-flowed. `GAME.md` is the binding brief and `openspec/specs/` the current truth. This file is the source both are drawn from.

Owner's direction next to the bible:

- Local, single player, science fiction only. Dark, dystopian, neon, dirty, half broken, flickering, chaotic, night.
- Be a bit quirky and weird. The look may be mainstream; the game must not be a copy of anything.
- The camera circles from above over many complex maps with semi-procedural parts and endless dungeons.
- Enemies come in masses, are well animated and drop loot. Movement must feel great.
- A very large amount of sound: dozens of blended atmospheres with reverb and delay, subtly tied to lighting and shadows. No generated music: the owner supplies loops for the main menu, hubs, zones, boss encounters, won game, refused finale and credits (22 Dec 2026).
- Best free models and textures (deep normal maps, shadows) that agents can source without the owner's help.

Owner's decisions of 21 Dec 2026, which win over the text below:

- Item rarity unlocks by **character level**, not by campaign progress: Uncommon 3, Rare 6, Epic 12, Legendary 18, Artifact 25. Friction raises the chance of Tier 6 but does not unlock it.
- The game's final map is the extra map after Sector 5, `wet_room_finale`. "Story phase IV" below is the last story phase; it ends on that map. Sector 4 and the Stacks hold no finale.
- The final boss is the Pale Sovereign. The Interlocutor (Anselm Tern) never fights.
- Refusing to fight skips the Pale Sovereign and its rewards, and the game says so plainly. No ending deletes the save, so the title screen keeps its continue button. The Pale Sovereign can be fought again in free roam.

## 1. Concept overview and aesthetic identity

**COLLEX** is an isometric, rain-soaked, dystopian sci-fi action RPG (ARPG) built around high-velocity loot loops, brutalist industrial paranoia, and a slow, deadpan existential breakdown.

- **The premise:** You play as **Unit K-04 ("The Auditor")**, a supposedly rogue enforcer hunting "Unscripted Dissenters" across **Sector Zero**, a sprawling, sodium-lit concrete megacity where it never stops raining and nobody seems to own an umbrella.
- **The core twist (slow-burn):** Nothing in Sector Zero is actually autonomous. Every ambush, faction war, boss monologue, and "lucky" rare loot drop is a staged telemetry test designed around K-04 alone. Every merchant, cultist, and enforcer is a provisioned actor following cues to optimize your engagement and combat reactions.
- **Tone and visual identity:**
  - **Surface layer:** Wet brutalist concrete, buzzing CRT scanlines, ankle-deep hydraulic slurry, exposed plywood flats, and oversized neon paint-splatter combat effects that linger permanently on the arena floor.
  - **Pacing layer:** Long, eerie stretches of deadpan quiet interrupted by absurdly loud, frantic bursts of kinetic violence and awkward corporate small talk.
  - **UI/UX decay:** Early acts look like a gritty, tactile ARPG. By the late game, the UI begins leaking stage directions: minimaps display camera cones instead of fog-of-war, health bars rename themselves `AUDIENCE RETENTION`, and damage numbers track _Compliance Delta_.

## 2. Coarse story arc (the slow-burn realization)

### Story phase I: The Authorized Hunt _(denial and routine)_

- **Beat:** K-04 clears tenement slums and foundry vaults. Telescreens broadcast "Approved Uprisings" and refer to K-04 as _The Needle_.
- **Subtle cracks:** Loot drops suspiciously match your exact build. If you linger after clearing a room, fallen enemies dissolve into grey staging foam rather than blood.

### Story phase II: The Mirroring _(unease)_

- **Beat:** K-04 infiltrates a "secret" underground resistance cell. Deep inside their bunker, he finds architectural blueprints of his own apartment, and laminated spreadsheets tracking his exact dodge-roll cooldowns.
- **Subtle cracks:** Bosses pause awkwardly mid-monologue if you break their aggro leash. A vendor accidentally slips up: _"Resetting your cooldowns... sorry, restocking."_

### Story phase III: The Ensemble _(dread)_

- **Beat:** Every faction skirmish reveals itself as choreographed theatre. When K-04 executes a high-value "traitor," their collar radio chirps: _"Good take. Strike two on the eastern scaffolding."_
- **Subtle cracks:** NPCs drop cue cards into the puddles. The minimap swaps enemy icons for stage marks (`[X]`, `[SLATE]`, `[KEY LIGHT]`).

### Story phase IV: The Fourth Wall Collapse _(devastation)_

_Plays in Sector 5 and ends on its final map, `wet_room_finale`._

- **Beat:** K-04 storms the Ministry Spire expecting an all-powerful mastermind. Instead, he walks onto a flooded indoor soundstage where every NPC he has ever met stands in deadpan silence, holding waterproof clipboards.
- **Climax:** Refusing to attack breaks the simulation's fallback authority, triggering the real-time **Collapse Sequence** into prism-refracted light and total, permanent blackness.

## 3. Core gameplay loop and diegetic mechanics

- **Combat:** Fast, weighty isometric ARPG combat featuring dodge-cancels, heavy telegraphing, persistent floor decals (thick ribbons of cyan, crimson, and ochre oil/slurry), and escalating mob density.
- **Secondary resource, _Compliance_ vs. _Friction_:**
  - Executing stylish, fast kills raises **Rating / Compliance** (unlocks louder audio, brighter neon loot beams, more aggressive praise from telescreens).
  - Doing _unscripted_ things (sparing targets, shooting overhead cameras, standing completely still during a boss speech, breaking quest props) raises **Friction**, which spawns weirder enemies and raises the chance of corrupted Tier 6 drops (from character level 25).
- **The loot filter as horror:** Late-game loot filters let you toggle between highlighting _Weapons_, _Armor_, _Stage Props_, _Wire Taps_, and _Stand-Ins_.

## 4. Weapon and armor system

Equipment in **Collex** is both a deep ARPG stat puzzle and a piece of physical surveillance theatre.

### Weapon classes

| Class | Archetype | Feel and signature mechanic |
|---|---|---|
| **Rebar-Halberds (2H)** | Wide cleave / crowd control | Heavy, rattling poles wrapped in wiring. Swings leave thick, persistent paint/oil arcs that slow or slide enemies. |
| **Shock-Batons (1H + offhand)** | Fast combo / stagger | Snappy melee hits that build _Static Debt_, detonating in noisy blue sparks when full. |
| **Pneumatic Shotguns** | Short-range burst | Fires concussive industrial slugs and pressurized slurry canisters. Massive knockback into props/walls. |
| **Telephoto Rifles** | Long-range precision | Rewards deadpan stillness; damage ramps up sharply if you do not move or blink your aim cone. |
| **Prop-Tools (exotic)** | Utility / chaos | Converted stage equipment (e.g., leaking floodlights, rigged megaphones, pressurized paint sprayers) that alter arena physics. |

### Armor slots and visuals

- **Headgear (optics / visors):** Governs crit, detection radius, and _UI Clarity_. Higher-tier visors literally peel back visual illusions (showing enemy hitboxes or cue marks early).
- **Chest (rig / outerwear):** Governs base Armor, _Retention_ (HP), and socket capacity for **Cue Cores**.
- **Gloves (grips):** Governs attack speed, weapon swap speed, and _Splatter Spread_.
- **Boots (treads):** Governs move speed, dodge-cancel distance, and interaction with floor slurry (e.g., _Frictionless Skate_ vs. _Grounded Anchor_).
- **Talisman / lanyard:** Neck-slot badge holding access clearances and passive narrative multipliers (e.g., _Visitor Pass_, _Press Credentials_, _Unpaid Intern_).

## 5. Multi-tier item progression

### Tier 1: Issue Gear _(white / grey, standardized)_

- Factory-stamped batons, utility coats, plastic visors.
- **Affixes:** Flat damage, armor, move speed.
- **Narrative tell:** Serial numbers match the local crowd-control drones.

### Tier 2: Field-Modified _(blue / magic, improvised)_

- Tape-wrapped shockers, scavenged lenses, patched kevlar.
- **Affixes:** Conditional procs (e.g., _+18% Crit vs. Staggered_).
- **Narrative tell:** Supposedly "scavenged" parts still bear fresh Ministry QA stickers.

### Tier 3: Contraband / Dissent _(yellow / rare, curated rebellion)_

- Multi-affix weapons dropped by "heretics" and cell leaders.
- **Affixes:** Synergistic triggers, cooldown refunds, resource leech.
- **Narrative tell:** Flavor text reads like script notes (_"Wait for K-04 to clear the doorway before popping smoke"_).

### Tier 4: Experimental Prototypes _(orange / unique, signature props)_

- Build-defining gear tied to named bosses and story beats.
- **Affixes:** Mechanical rewrites (e.g., _Dash leaves a cardboard decoy that draws aggro for 2s_).
- **Narrative tell:** Equipping them dynamically changes how town merchants greet you.

### Tier 5: Director's Cuts _(crimson, three-slot meta-chassis)_

Every Tier 5 item is a **Rig Frame** with **3 linked sockets**:

- **Frame (hardware):** Dictates base stats and physical silhouette (brushed titanium bolted with duct tape).
- **Lens Gem (shader):** Converts damage type _and_ alters how the screen renders your hits.
- **Cue Core (stage direction):** Rewrites enemy AI based on _theatrical timing_.

| Component | Name | Effect and absurdist perk |
|---|---|---|
| **Lens Gem** | _Sodium Overdrive_ | Converts Physical to Burn. Every crit leaves a permanent blinding amber smear on the floor texture. |
| **Lens Gem** | _Chromatic Shearing_ | Splits attacks into RGB trails hitting 0.15s apart; screen slightly double-visions during kill streaks. |
| **Cue Core** | _Missed Mark_ | If an enemy swings at your empty dodge-shadow, they freeze for 1.8s, apologizing via crackling intercom. |
| **Cue Core** | _Austerity_ | Killing 5 enemies in 3s despawns the next wave's armor, replacing it with painted cardboard (_+65% Fragile dmg_). |

### Tier 6: Solipsist / Unredacted _(prismatic corrupted, endgame breakdown)_

Dropped only when you **deliberately disobey** scripted objectives (killing quest-givers, standing still during ambushes, ignoring boss telegraphs).

- **Signature rule:** Ignores stat caps via **Paradox Affixes** that warp gameplay balance and visual integrity.
- **Visual state:** Inventory icons jitter between hyper-detailed 3D models and raw wireframe cubes; tooltip words black out or rewrite themselves while hovered.
- **Example build 1, the "Dripping Canvas" berserker:**
  - _Weapon:_ **Rebar of the Unpaid Intern** (2H halberd): `+240% Splash Radius; Attacks spray permanent physics sludge that boosts slide speed by +80%.`
  - _Sockets:_ **Lens:** _Industrial Cyan_ + **Cue Core:** _Afterimage_ (resurrects slain trash mobs as translucent stand-ins that burst into paint when bumped).
- **Example build 2, the "Dead Air" sniper:**
  - _Weapon:_ **Telephoto Rifle "Focal Length: God"**: `+180% Crit Damage while standing completely still for >4s. Stillness forces nearby actors to nervously check their watches (+30% vulnerability).`
  - _Sockets:_ **Lens:** _Monochrome Bleach_ + **Cue Core:** _Blackout_ (headshots turn the enemy's floor tile into a dead black void).

## 6. Upgrades, crafting and economy

**Collex** uses a cynical corporate-production economy instead of gold.

### Currencies

- **Scrip (standard):** Used for basic repairs, refills, and Tier 1 to 3 shop purchases.
- **Tape & Bolts (salvage):** Earned by scrapping unwanted gear at _The Prop Table_. Used to raise **Rig Calibration Level** (`+1` to `+15`), boosting base stats and socket links.
- **Redactions (endgame currency):** Earned exclusively by raising **Friction** (breaking scripts, hitting hidden cameras). Used to roll **Paradox Affixes** on Tier 5 to 6 items.

### Upgrade stations

- **The Prop Table (blacksmith):**
  - **Calibrate (`+1` to `+15`):** Increases base damage/armor. Above `+10`, weapons visibly sprout extra exposed wires, warning tags, and dripping paint nozzles.
  - **Re-Socket:** Rerolls linked slots for **Lens Gems** and **Cue Cores**.
  - **Strip Paint (purge):** Removes unwanted visual smear effects if your arena becomes too visually cluttered to read enemy telegraphs.
- **The Dubbing Booth (enchanting / reroll):**
  - Reroll one individual affix on an item. Instead of magic sparkles, you hear a bored sound engineer scrubbing audio tape backward before stamping a new stat line onto the tooltip.

## 7. Shops and vendors (the hub: _Greenroom-04_)

The safe zone isn't a cozy tavern. It's a fluorescent-lit breakroom/warehouse with vending machines, wet linoleum, and actors waiting between scenes.

- **Quartermaster / Merchant-09 (general gear and consumables):**
  - Sells standard weapons, armor, and **Stim Cartridges** (healing flasks styled like lukewarm espresso cans).
  - _Quirk:_ Inventory mysteriously refreshes whenever you die, stocked with items suspiciously calibrated to kill whatever boss just beat you.
- **The Gaffer (Lens Gems and shader mods):**
  - Wears welding goggles indoors and operates a cart overflowing with cracked stage lights and glass prisms.
  - Sells and merges **Lens Gems**, letting you tune both your elemental build and the color palette of your combat splatter.
- **The Script Supervisor (Cue Cores and Redactions):**
  - Sits behind a plexiglass booth stamping clipboards.
  - Trades **Redactions** for **Cue Cores**, **Contract Modifiers** (optional difficulty mutators like _Double Rain_, _No Hud_, or _Cardboard Armor Only_), and lets you inspect your own **Telemetry Log** (tracking how many times you "fell for" staged traps).
- **The Vending Machine (gambling):**
  - Costs **Scrip** to pull a lever. Clanks loudly and drops an unlabelled black cardboard box containing random gear, up to the tier the character level has unlocked, plus a 5% chance to drop a **prop brick** worth nothing that makes a tiny sad trombone sound when picked up.

## 8. Final boss-stage script: _Hangar-00 ("The Wet Room")_, Sector 5 final map `wet_room_finale`

**SCENE: HANGAR-00. CONTINUOUS DRIZZLE, NO CEILING**

_A cavernous, ankle-deep flood of warm hydraulic fluid and rain. Giant industrial gantries hang overhead, dripping neon slurry onto raw plywood flats painted to look like brutalist concrete. In the center sits a pristine, absurdly small leather office chair, on a rotating hydraulic pedestal, next to a half-eaten tub of synthetic licorice._

_The isometric camera slowly flattens into a lingering, deadpan wide shot. Ambient sound: a distant foghorn, wet footsteps, the wet thwock-thwock of a failing wiper blade._

**HUD STATE:** _Minimaps are gone. Health bar is labeled `AUDIENCE RETENTION`. Mana is labeled `CAFFEINE / ADRENALINE`._

**THE INTERLOCUTOR**
_(seated in the swivel chair, wearing a stained gold puffer vest over a bespoke hazmat tuxedo; spinning lazily, holding a megaphone taped to a vintage rotary phone)_
You know what the funniest thing about the rain is?
_(long pause; rain briefly stops, hangs like glass beads, then drops in one thick sheet)_
Nobody here actually owns an umbrella. Think about that. Twelve million cubic meters of atmospheric dampening, zero retail umbrella margins. Complete oversight. Somebody got fired for that in Q2.

**K-04**
_(boots sloshing; drags a sputtering, splatter-painted rebar-halberd behind him)_
Where's the Architect.

**THE INTERLOCUTOR**
_(snorts, eats a piece of licorice, stares straight through the camera)_
Oh, man. "The Architect." What a line. Did we write that? Tell me we didn't write that.
_(snaps fingers)_
Roll the tape!

_Three overhead floodlights slam on. Out of the ankle-deep murk step **twelve actors**: Merchant-09, the Rebel Leader, the Dying Priest, three Enforcers, and six nameless slum dogs. They stand in deadpan silence, soaked to the bone, holding waterproof clipboards._

**MERCHANT-09**
_(monotone, chewing gum)_
"Another day, another ration strip. Wait, did you find the encrypted keycard?"

**REBEL LEADER**
_(checking wristwatch)_
Line.

**THE INTERLOCUTOR**
_(gleeful, tossing licorice into the floodwater)_
"The sky is a dead pixel!" Boom! Nailed it! Listen to that cadence! You love that cadence! You _built_ your whole dodge-roll rhythm around that cadence!

_K-04 raises the halberd. The tip vibrates, shedding wild drips of glowing magenta and rust-orange slurry that paint jagged, chaotic arcs across the water._

**K-04**
_(quietly)_
Everyone here is paid to bleed when I swing.

**THE INTERLOCUTOR**
_(suddenly deadly serious; stands up, towering weirdly because he's wearing platform hydraulics)_
Paid? No, buddy. _Provisioned._ Look around! Every dumpster you kicked open? Tailored to your serotonin curve! Every time you thought you were "outsmarting the system" by taking the ventilation shaft? That vent was **six inches wider** than standard code just for your shoulder pauldrons!
_(laughs, a sharp, barking cackle)_
We literally put a giant glowing red barrel next to a guy holding a flare gun and you screamed _"I'm a tactical genius!"_

**HUD SHIFT:** _A giant, glitching banner flickers across the top of the screen:_
`[COLLEX TELEMETRY // SESSION 01 // SATISFACTION: 99.4% -- WARNING: SUBJECT IS READING THE CHYRON]`

_The Interlocutor pulls a gleaming chrome remote from his tux. It has one button, wrapped in dirty masking tape._

**THE INTERLOCUTOR**
Okay. Here's the pivot. Big third-act spectacle. We're gonna throw **everyone** at you at once. No cooldowns. Infinite splash damage. Pure, uncut kinetic soup. Just splatter the whole room until the floor looks like a crime scene inside a paint factory.
_(leans in, whispering)_
Or... don't swing. Do the funny little quiet thing. Let's see if you actually have the guts to bore yourself to death.

### Phase 1: The Ensemble _(mandatory trigger)_

_All 12 actors draw absurdly oversized props: cardboard-and-steel chainsaws, leaking flamethrowers, neon-drenched sledgehammers. Every hit sprays thick, sticky ribbons of bioluminescent cyan, arterial crimson, and ochre oil that persist permanently on the arena floor._

- **Audio:** Polite jazz-drum brush hits smashed by distorted industrial sub-bass and overlapping radio chatter.
- **Mechanic:** Slain actors lie flat, stare at the ceiling, and quietly mark notes on their clipboards.

### Phase 2: The Unscripted Silence _(collapse trigger)_

_If K-04 stops attacking for **8 consecutive seconds** while at full charge:_

- The jazz drums cut out. The water stops rippling. The glowing paint splatters slowly lift off the concrete, hovering in mid-air like suspended neon clouds.

**K-04**
_(drops the halberd into the shallow water: one crisp, loud **CLANK**)_
Turn off the rain.

**THE INTERLOCUTOR**
_(voice cracking, suddenly small)_
...If I turn off the rain, there's no wet sheen. Without the wet sheen, it's just drywall and dirt, K. It's _nothing_.

**HUD SHIFT:** _All UI text melts into flickering hexadecimal strings, then collapses into a single flashing white cursor:_ `>`

_The Interlocutor presses the taped button._

## 9. The Collapse Sequence: shader, camera and audio spec

Triggered live inside the game engine. **No cut to pre-rendered video.**

### Camera progression

- **0:00 to 0:12 (the pullback):** Isometric camera unlocks from K-04's shoulder and zooms violently upward, piercing painted ceiling rigs, plywood scaffolding, and tangled catwalks, revealing the entire world as a tiny lit box floating in empty void.
- **0:12 to 0:25 (FOV inversion):** Field of view accelerates past `120°` to `175°` to negative distortion. The horizon splits along a razor-sharp horizontal slit.
- **0:25 to 0:48 (the corridor):** Two parallel walls of refracted light rush past at hyper-velocity, embedded with warped textures from the player's own run: _loot tooltips, merchant faces, paint splatters, rain sheets, error logs._

### Shader and color pipeline

- **Chromatic split escalation:** Separate `R`, `G`, and `B` channels along a radial vector from screen center (`0.002` to `0.45` screen units).
- **Color grading phases:**
  1. _Phase A (sodium burn):_ Toxic amber and industrial teal bleed into saturated neon magenta.
  2. _Phase B (polygonal bleed):_ Wireframe edges glow electric white; solid geometry drops to `20%` opacity.
  3. _Phase C (prismatic overexposure):_ Additive blend stack washes the screen in violent streaks of ultraviolet, cyan, liquid gold, and dead-pixel crimson until brightness hits `HDR 12.0` (optical whiteout).
- **The snap:** At `0:48.000`, all shader passes terminate on **one exact frame**. A single hairline cyan streak collapses inward to a `1x1` pixel dot, then vanishes.

### Audio architecture

- **Layer 1 (sub-reality drop):** Low-pass filter collapses every raindrop and gantry hum down to a trembling `28 Hz` tectonic rumble.
- **Layer 2 (chorus of telemetry):** Overlapping, pitch-shifted snippets of the player's own combat grunts, weapon clangs, and merchant greetings pan erratically left-to-right until they blur into a metallic roar.
- **Layer 3 (the pure tone):** A single clean sine wave sweeps from `180 Hz` to `14,200 Hz`: bright, clinical, hollow.
- **The cut:** At the `1x1` pixel collapse, **all audio channels hard-mute to `-inf dB`**. Zero reverb tail. Zero room tone.

### Final frame and exit behavior

- **Blackness hold:** Absolute `#000000` black for **11 full seconds**. No credits scroll. No logo. No post-credits teaser.
- **Resolution:** On frame 11.01, the game returns directly to the desktop, or to an empty title screen with a continue button for the kept character and a single blinking prompt:
  `[START NEW TAKE]`
