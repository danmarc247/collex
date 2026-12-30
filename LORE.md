# LORE

> **Full spoilers.** This file tells the whole story, all four endings and every secret. If you want to play first, stop here.

This is the story of the game as its own dialogue tells it, and how the player finds it out. It is a reference for writers, not a design plan. Where the game does not say something, the file says "not stated".

## Contents

1. [How to read this file](#1-how-to-read-this-file)
2. [What the player is told, and what is true](#2-what-the-player-is-told-and-what-is-true)
3. [The whole story in the order it happened](#3-the-whole-story-in-the-order-it-happened)
4. [People](#4-people)
5. [Offices, factions, machines and bosses](#5-offices-factions-machines-and-bosses)
6. [Places](#6-places)
7. [Objects, rules, numbers and running jokes](#7-objects-rules-numbers-and-running-jokes)
8. [How it is revealed](#8-how-it-is-revealed)
9. [Choices, consequences and endings](#9-choices-consequences-and-endings)
10. [Unreliable statements, contradictions, open questions, dead threads](#10-unreliable-statements-contradictions-open-questions-dead-threads)
11. [Written, but not heard in the campaign](#11-written-but-not-heard-in-the-campaign)
12. [Planned or background, not in the game](#12-planned-or-background-not-in-the-game)
13. [Knots without story content](#13-knots-without-story-content)

## 1. How to read this file

**Sources.** A source such as `act1.ink · chapter_02` means the knot `chapter_02` in `story/act1.ink`. A part of a knot (a stitch) is named by its own name, or as `vendors.ink · greet_merchant.g6`. Several knots of one file are separated by commas. Text that lives in code is given by file name.

**Authority.** What a player can read or hear wins. The older documents in `docs/lore`, `docs/story` and `GAME.md` are background; what only they say is in section 12.

**Marks used in the tables**

| Mark | Meaning |
|---|---|
| **[optional]** | The player can walk past it and still finish the game |
| **[either/or]** | One of several answers; a player hears one of them per character |
| **[random]** | Drawn from a pool; one character hears only part of the pool |
| **[after]** | Plays only after an ending |
| **[unheard]** | Written, but the campaign never plays it (section 11) |

**Words.** The game has five **Sectors**, each with three **Zones** and one **Outpost**. In the unlock rules "Zones cleared" is the ink variable `sectors`, which counts cleared Zones, not Sectors (`src/sim/systems/flow/sector1/bossStep.ts`). "Knowledge" is a hidden number from 0 to 100, "trust" a hidden number from 0 to 10 per person. Compliance is shown as RATING and Friction as ENTROPY (`src/game/contracts/strings.ts`).

## 2. What the player is told, and what is true

| Subject | What the player is told at first | What is true |
|---|---|---|
| The job | K-04 is a Ward Enforcer who clears insurgents and restores relay pressure (`act1.ink · chapter_03, ch01_kroll_briefing`) | Every fight, supply crate and corridor is laid out for him. "You were being kept engaged inside a wet box with a lid" (`act3.ink · ch14_confront`) |
| The enemy | Cell Seven is an insurgent faction that breaks relays (`act1.ink · chapter_03`) | Cell Seven pays its rent to the same office that pays K-04, and gets his patrol routes with its wages (`act2.ink · chapter_08`). Its papers about him are printed by Retention (`act3.ink · hub3_teddy_triptych_clear`) |
| The rain | Acid weather, announced by Weather Control (`act1.ink · chapter_03`) | A decision of a four-person committee. It is pumped, and it exists to make a warm body stand out against cold wet concrete (`act2.ink · chapter_05, hub2_philippa_sodium_clear`) |
| The umbrella ban | So that patrol drones can see how people walk (`act1.ink · ch02_menu`) | That, and one more reason: "an umbrella is a roof you can carry. Give a man a roof and he can stand still" (`act2.ink · chapter_05`) |
| Death | Emergency extraction and medical care at the Outpost (`telescreens.ink · bark_death_first, bark_death_1`) | The scene is put back to its start. His skin is reset overnight; the pain is real (`telescreens.ink · bark_death_2, bark_death_3`; `act3.ink · ch11_menu`) |
| K-04 himself | A unit with no memory from before Quarters 4-K (`act1.ink · ch02_turn`) | He was put together in four days with the left hand, the walk and probably more of K-03. His childhood streets were put in by Retention (`act3.ink · ch11_menu`) |
| The person in charge | A Chief Systems Architect, whom K-03 asked for (`takes.ink · take_41`) | A seat with a card that reads A. NOBODY. Nobody has sat there for years (`act3.ink · ch12_menu, ch14_choice`) |
| The Sectors | Five Sectors, one below the other, joined by lifts | The lift goes sideways. Outpost V is Outpost-04 again, desk for desk, 212 steps apart (`outpost4.ink · greet_bleach_gate.g2, hub4_marguerite_frost_clear`; `outpost5.ink · hub5_solis_arrival`) |
| The way out | Win: "You go in, you deal with what comes" (`act4.ink · ch15_hollis`) | Stop. If K-04 stands still in Sub-Level 00, the whole facility halts and waits (`act3.ink · ch14_choice`) |

The game never says **why** the facility exists, who paid for it, or what the satisfaction number is for. Everything points at one subject being watched and kept busy; the word "audience" appears only on the last screen of the renewal ending (`act4.ink · chapter_17`).

## 3. The whole story in the order it happened

The game tells its chapters out of order and never says so. The order below follows the story index in `story/globals.ink` and `src/game/story/table.ts`. Told as chapters: 5, 6, 4, 9, 1, 11, 2, 3, 7, 8, 12, 10, 13, 14, 15, 16, 17.

### 3.1 Before K-04

**The committee (told as chapter 5).** Before the lockdown a Security Committee holds its fourteenth session: Anselm Tern in the chair, Dagny Orloff-Pryce, Octavia and Hollis Varga. They fix the coffee at 63.7 °C in every ward, because hands stay steady and nobody burns their mouth. They keep the mist on permanently. Dagny adds a private reason: when it is dry you can see all the way down a street, and that was unpleasant. In this rain nobody stops between two checkpoints. Then Hollis raises umbrellas. Logistics wants to sell one to everybody, at an eleven per cent margin that would pay for the pumps. Hollis objects: from above an umbrella is a black circle that hides the face, the walk and the fear, and a man with a roof can stand still. "If we can't see him, we can't keep him." Umbrellas are to be removed from every list, so that nobody remembers them. The vote is on Ordinance One Hundred Fourteen; the recording does not contain a count. (`act2.ink · chapter_05`)

**Item Zero.** One umbrella is left on the main list: black, wooden handle, custodian none. It was leaning dry by the main lock on the morning the pumps were first fired. Nobody ordered it and there is no invoice. Dagny watched it burn in Furnace Four; the next morning it stood by the airlock again, dry. The system cannot discard it because the system never owned it. Something shatters in the room, and Hollis takes that as the point: a thing nobody owns that will not break when told. (`act2.ink · chapter_05`)

**Pell's umbrellas.** At some time before the ordinance Pell Hargreave, then a buyer for the district, had ordered four thousand umbrellas because it was raining. The truck was left in the rain at Freight Spur Nine, crates and all. Pell was out at nine and back at ten as Merchant-09. (`act1.ink · ch02_menu`; `outpost4.ink · hub4_pell_vellum_clear`)

**The candidates (told as chapter 6).** Four hundred people were put out in the wet for about seventy hours to see whose links would fail. Salt gets under the contacts; first a fingertip goes, then the hand. By the third patrol all had reported numbness except K-03. He was quiet and tidy, folded his coat over the chair and asked eleven questions while the link was put in, with an even pulse. The last one passed him: "If the pumps fail, who pays the families?" (`act2.ink · chapter_06, ch06_menu`)

**K-03 moves in (told as chapter 4).** Nadia shows him Quarters 4-K. The boiler is at 63.7 °C and sulks if changed. A water mark at 1.1 m comes from a main left open on Deck Five; it is kept so they will know if it happens again. Nine coats from "other people's shifts" hang by the door, with a tenth peg "for whoever's next", which Nadia at once takes back. A black umbrella stands by the airlock and may not be touched. The mattress keeps the shape of somebody taller. The locker holds twenty-four cans from Pell and half a tub of licorice from the previous tenant, who got it instead of cigarettes. The clock has stopped at 04:04. The previous tenant's boots are under the bed; a sister is to collect them. The rain outside is "Petrus's weather". People listen in the hall. (`act1.ink · chapter_04`; `takes.ink · take_apartment`)

**K-03's patrol logs.** Fragments of his recordings, found much later by K-04. In order: he lets the rain run on his glove and finds it is mostly copper (6); a machine gives him coffee before he has scanned in (9); compliance 98 per cent "felt like being weighed" (11); Odalys keeps cutting his coat for somebody wider (19); he finds an umbrella under the stairs, the only thing without a number (22); an answer arrives before he has asked (30); three drones with one number in Foundry East (33); a wall on Deck Four, by Marguerite's lamps, gives way when he leans on it (34); exactly one lamp for each person in the corridor (36); do not take the fourth coffee, they come and question you after it (38); the Chief Systems Architect is probably a machine that forwards post (39); what if he just stopped? (40); do not trust the tape on the switch (41); turning it off is very easy, and that frightens him (41, again). (`takes.ink · bark_scrap, scrap_early, scrap_later, scrap_deep`)

**The night pages (told as chapter 9).** Petrus and Bram stand over a sleeper who writes at 04:04. The top of tomorrow's sheet is as it was sent: go to the Foundry Vaults, get rid of everybody. The bottom has been added in his sleep: nobody owns a roof, and the weather is there to keep us in. The night crew must have the pages out before five. Philippa Marrow asks for the old sheets and copies them, "because nobody told him to write it. Nothing else that crosses my desk has that excuse." The last sheet says: turn off the rain. Bram tears it up. They call the sleeper "K". The story index places this before the hearing, which makes him K-03; no line says so. (`act3.ink · chapter_09`; `takes.ink · take_0404`) Philippa later confirms that K-03 did this in his final week, at the same hour, with the same line, and that he was scrubbed twice for it (`act3.ink · ch14_truth`).

**Cycle Forty-One (told as chapter 1).** K-03 is brought before Tern in Sub-Level 00 to sign for the water. He has written down what the gauges said. The expected answers had been on his visor before he went out. He says the water is let out over houses with people asleep in them. Three weeks earlier he had asked "Where is the Chief Systems Architect?", a question nobody had given him. He asks for something that is not on the form; there is nothing that is not on the form, so he asks to be put down as retired. Marguerite's lamp crew have children upstairs, Tern warns him; K-03 knows them, and has seen the umbrellas they hide in their lockers. He tapes the switch down and says "Turn it off. All of it." Odalys is sent for with cutters. Hollis: "Retire him. Send him back down to the cold." Whether the rain stopped, even for a moment, is not stated. (`act1.ink · chapter_01`; `takes.ink · take_41`) Tern says later that K-03 tore that tape with his teeth, and that the torn tape is still on the switch, though its glue gave out years ago (`act4.ink · ending_quiet, chapter_16`).

**K-03's messages to the next one.** The yellow clipboards track you, not repairs. The chair in Sub-Level 00 is bolted down; sit in it if you are tired. When the rain stops it comes down in one sheet, so look at the floor first. "They will tell you this whole place was built for you. Worse, they mean it." (`takes.ink · scrap_deep`)

### 3.2 K-04 is made

**Returned to Inventory (told as chapter 11, in his seventh week).** K-03 came up from Sub-Level 00 "in two crates and a bin". Odalys signed for him, did all the work herself and kept every nerve that was whole. Four days later K-04 woke with K-03's left hand and K-03's walk. She had cast the grip of the pole-cannon from K-03's hand, who held still for twenty minutes. The half-remembered childhood streets were flashed in by Retention at the cold boot. The number under his left forearm plate is K-03's. (`act3.ink · chapter_11, ch11_menu`) When he leaves the bench she says 313 rivets were hand-peened over four shifts: "He's all there. He's just waiting for something." (`act3.ink · ch11_end`) Philippa, in chapter 6, says it more coolly: same socket, same optic nerve mapping, "when they find a chassis that lasts, they reissue it" (`act2.ink · chapter_06`).

### 3.3 The campaign

**First shift.** K-04 wakes in a corridor and follows a signal to Outpost-04. Three drones attack him: "They used to let me through." Somebody has left a light on (`src/sim/systems/prologueOnboarding.ts`). Vesper Kroll briefs him: Cell Seven holds the water tower, the pumps are to be won back, and the mechanic at Junction Four called every hour for relief until he was pulled out at dawn (`act1.ink · ch01_kroll_briefing`).

**The Fourth Coffee (chapter 2, first shift cycle).** Pell counts K-04's coffees for the people upstairs. The talk turns: Security told Pell to ask what K-04 remembers from before Quarters 4-K, and to write down the answer. Kaz arrives and hits Pell across the jaw with a clipboard, because things handed out must be written down. Pell says that was not on this morning's sheet. K-04 can step in, stay out, or read the canister's tag. (`act1.ink · chapter_02, ch02_menu, ch02_turn, ch02_after`)

**Approved Uprising (chapter 3, first shift cycle).** The 21:00 bulletin reports that Cell Seven has taken three rooftops and a depot on Tenement Row. Dagny Orloff-Pryce, Continuity Administrator, reminds everybody that disruptions must be filed seventy-two hours in advance. K-04 is introduced to the public as The Needle. A poll asks whether people feel protected; both answers are yes, and 99.4 per cent chose the first. Level Three of the Foundry Vaults is told to stop striking the pipes. (`act1.ink · chapter_03`)

**The Correct Way to Fall Down (chapter 7, third week).** Marguerite teaches falling: fourteen ways in the manual, nine if you want to keep your legs. The lamps stand over every corner so that "they" can see him through the wet. K-03 once rolled into a cupboard without light in the Foundry Vaults and was lost for twelve seconds; the watchers panicked. The stairs in Block Six are cracked, families still use them, and the repair order was closed. Kaz, Bram and Mirela arrive because her lamp is off its mark, and Mirela tips over her cart. (`act2.ink · chapter_07, ch07_menu, ch07_end`)

**Blueprints of a Bedroom (chapter 8, sixth week).** K-04 finds Cell Seven's command post one shaft below his own patrol route. On the wall are his dodge time, his bias to the left, his hormone curve, his shoulder width and a plan of Quarters 4-K with the note DO NOT CORRECT SEEPAGE. Ysolde has expected him since the ninth and has a report to write either way. She points at the red stamp: the office Cell Seven pays its rent to is his own. She gives him the plan. A second pair of boots walks when he walks and stops when he stops. Ludo appears because the two had stood still for five seconds. Dagny speaks over a channel: "Anomaly Two is unconfirmed." (`act2.ink · chapter_08`)

**Retention (chapter 12, seventh week).** Teddy tells him about the Subject Retention Index of 99.4, the trunk line he is locked out of, and the seat with the card A. NOBODY, to which all three offices report. He called it once; it was engaged. K-04's famous battle cry is only his first breath, made deeper afterwards. There is also an unused tape of K-03 laughing. K-04 records something nobody asked for, and Teddy hides the tape in his left boot. (`act3.ink · chapter_12, ch12_menu, ch12_record`)

**Inside the Line (chapter 10, ninth week).** Lucius waits for K-04 in a courtyard, asks after the coffee and asks if he is kneeling in the right place. He is inside the line. "You didn't ask why there's a line." The pole-cannon strikes. Over an open channel Ines praises the shot and Dagny tells her to stop, because K-04 can hear. His own report sheet is crossed out in blue ink: "Let him question the protocol. No one will strike back if you stop." (`act3.ink · chapter_10`)

**Stage Marks (chapter 13, tenth week).** On an unlisted deck under the Spire, Ludo asks him to step half a metre to the left, because the seven people behind the door are waiting. The cards with their shouts come down a tube from the Spire every morning; Ludo has never seen who writes them, and used to leave a note in the tube. Ines says over the radio that she is only watching. Ludo sends him left, where nobody is. (`act3.ink · chapter_13`)

**The Pages Rewrite Themselves (chapter 14, eleventh week).** Philippa's lamp is off and she has stopped stamping. The blue handwriting at the bottom of his orders is his own: at 04:04 he gets up asleep and writes. Forty sheets end with "Turn off the rain." Loss Prevention searches his rooms every dawn for an intruder; Retention calls it line noise. She was told to burn the pages and kept them. Nobody scheduled them, and they are the one thing here that belongs only to him. There are contingency files for riot, sabotage and berserk failure, none for an operative who simply stops. At the bottom of the charter stands Standing Order Zero: if he stops in Sub-Level 00, neither fighting nor advancing, the facility halts and waits for instruction, and nobody is there to give it. (`act3.ink · chapter_14, ch14_menu, ch14_truth, ch14_confront, ch14_choice`)

**The truth about the place, Outposts III to V.** Between these chapters the people at the Outposts find out for themselves that the walls are thin, the supplies planned and the lifts false. In the white halls of Sector IV they can see it written on the walls; in Sector V the building comes apart and lets in daylight. Section 8.4 has every step.

### 3.4 The last night

**Twelve Clipboards (chapter 15).** People queue along the wall at the Spire gate; twelve clipboards hang there and one is K-04's. Hollis asks him to fight, say he is satisfied and go to bed, and admits that no page exists for a man who just stands there. Father Benedikt has died six hundred and twelve times and asks to be left dead once. Winnie has prepared the next cycle, with two boilers and softer rain. Petrus, who makes the weather for all five Sectors, explains how the rain goes off: the whole ceiling comes down in one sheet, then eleven seconds until the air clears, and it only listens to somebody in the room. (`act4.ink · chapter_15, ch15_menu, ch15_hollis, ch15_priest, ch15_winnie, ch15_petrus, ch15_end`)

**Turn Off the Rain (chapter 16).** In Sub-Level 00 Tern sits in the steel chair. He names Pell as the man with the four thousand umbrellas, admits that a crate K-04 once missed was moved six metres so that he would find it, and that this was enough: "whenever you slowed down, we put something in your path." The operatives were paid with a dry bunk for every three shifts. K-04 asks for the Chief Systems Architect; K-03 asked the same on the same spot, with his weight on the same foot. Tern asks for one last sweep. (`act4.ink · chapter_16, ch16_pivot, ch16_obedient`)

**If he fights,** twelve operatives raise their rigs (`act4.ink · ch16_swing`). When they are down, the dust sheet behind Tern's chair stands up: the Pale Sovereign. Nobody ordered it; one morning it was on the inventory with K-04's measurements. It says K-04 built it: every time he enjoyed himself, it was logged, until there was enough of it to stand up. Asked who is in charge, it answers "He is, sir." (`act4.ink · chapter_16_sovereign_rises`) At the end it opens its plate. Inside is an empty coat hook. "You have five seconds. They are not for me. Was it enough?" (`act4.ink · sovereign_core`)

**If he destroys it,** the cycle is logged and a slot is reserved for tomorrow (`act4.ink · chapter_16_sovereign_down`). This is the renewal ending: Tern sends a second cycle up and nobody objects, "nobody ever does". K-04 is back in Quarters 4-K, 63.7 °C, clock at 04:04. A new night begins with Petrus asking where to leave the boots. The last line reads SEASON TWO, AUDIENCE RETENTION: 99.7%. (`act4.ink · chapter_17`)

**If he stops,** at the start or in the middle of either fight, the operative at the front puts his boot down, the Sovereign learns that one may stop and sits down in the water, and K-04 says "Turn off the rain." Tern asks what he is supposed to say when K-04 has walked to the end of the street and seen it. K-04 chooses his last words, and Tern turns the switch: "Anybody upstairs? Oh, to hell with it." (`act4.ink · ch16_silence, chapter_16_ensemble_silence, chapter_16_sovereign_silence, ending_quiet, ending_courtesy, ending_audit, ending_collapse`) Section 9.4 compares the endings.

### 3.5 Afterwards

After a refusal the rain has stopped, the overnight edits have ended, walls have fallen or turned out to be brick, and there is weather, daylight and a bird. The people stay at their counters because they want to. After a renewal everything is back at the first day, it rains, and everybody half remembers. Both are in section 9.5.

## 4. People

The names in capitals are the names shown on screen (`src/game/contracts/speakerName.ts`, `src/game/contracts/strings/stations.ts`). "Tag" is the speaker tag in the ink files. Pronouns are given where the game uses them. Trust starts at 3 for Pell, 2 for Marguerite, Philippa, Teddy and Odalys, and 0 for Solis and Kroll (`story/globals.ink`). Sunil and Ludo have no trust value.

### 4.1 The two units

**K-04** (he; tag `k04`)
- Public name The Needle, Ward Enforcer Unit (`act1.ink · chapter_03`). In one ending he calls himself the Auditor (`act4.ink · ending_audit`).
- He speaks little and exactly. His first own lines are complaints: a wet left glove, a seam he sewed on Tuesday, doors that open inward, no awning in the whole ward (`telescreens.ink · bark_k04_1`).
- Body: 1.7 m sightline (`act3.ink · hub3_solis_arrival`), shoulders 0.62 m, 0.74 m with the pauldron (`act2.ink · chapter_08`). 313 rivets (`act3.ink · chapter_11`). Left shoulder hurt since Sector I; Solis wrote "forty-five degrees" eleven times and called it a value (`outpost5.ink · hub5_solis_arrival`). His left hand closes a little early, as K-03's did (`outpost4.ink · greet_bleach_proptable.g2`). He breathes in before he swings (`outpost3.ink · greet_gallery_dubbing.g2`), turns left when he is tired (`outpost3.ink · gallery_solis_deaths`) and pauses at every corner in mid-step (`outpost5.ink · hub5_teddy_web_clear`).
- Something is his own: he warms his hands on a pipe, and "somebody taught you that" (`outpost5.ink · greet_collapse_gaffer.g3`); he laughed once, four seconds, in week two, when something fell off a shelf (`outpost5.ink · hub5_teddy_cortex_clear`); under a harsh lamp he holds steady where K-03 flinched, "different operator" (`outpost5.ink · hub5_solis_abyss_clear`).
- What he wants, in his own words: somewhere with a window, and to see what is outside the wall (`telescreens.ink · bark_k04_4`). He tries to remember one face from before 4-K and gets as far as the coat (`telescreens.ink · bark_k04_3`).

**K-03** (he; tag `k03`)
- The unit before him. Quiet, tidy, exact. Section 3.1 has his story. He laughed on tape, off duty; Philippa should have wiped the file (`act3.ink · ch12_menu`).
- Every night he hung the umbrella on the tenth hook, although he never owned one, and Odalys logged an empty hook every morning (`post_story.ink · post_story_hub4_odalys` **[after]**).
- **His name was Aurel.** It stood on the inside of his collar; Odalys had read it out for the inventory and never heard it. A tram ticket in his coat is still valid (`post_story.ink · post_story_hub5_odalys` **[after]**, refusal endings only).

**The one before K-03.** Never named. Taller than K-03, ate licorice instead of smoking, left his boots for a sister (`takes.ink · take_apartment`). What became of him is not stated.

### 4.2 The people at the Outposts

**PELL HARGREAVE** (he; tags `merchant`, Merchant-09)
- Quartermaster in every Outpost, employed by Retention, the office of the stores (`act1.ink · ch02_turn`). Formerly district buyer (section 3.1).
- Warm, talkative, afraid of silence. He leaves gaskets, spare seals and dry socks for K-04 and counts lots and coffees. He keeps two cups for shifts that never come back (`vendors.ink · greet_foundry_merchant.g6`), and once had another regular customer who "stopped coming" (`vendors.ink · greet_merchant.g6`).
- He knows more than he wants to. His stock changes after every death; his slips give it away: "a note that says to look surprised when you come in" (`outpost3.ink · gallery_merchant_slip`). He was proud of his timing until he saw that the crates come before the need (`act3.ink · hub3_pell_arrival, hub3_pell_triptych_clear`), and he packed one of them himself (`outpost4.ink · hub4_pell_vellum_clear`).
- What he wants: once he had a desk with a window, and he keeps looking for it (`outpost3.ink · greet_gallery_merchant.g3`); now a small shop with four thousand umbrellas and a bell on the door (`outpost5.ink · greet_collapse_merchant.g3`).
- Tern names him as the paymaster of the operatives and as one of "everybody" in the last room. There he forgets which scene he is in and holds his rig by the wrong end (`act4.ink · chapter_16, ch16_swing`). Benedikt mentions that Pell is still in line behind him (`act4.ink · ch15_priest`).

**DR. MAREN SOLIS** (she; tags `solis`, `gaffer` at her stations)
- Optics at Outpost-04, III and V. Precise, dry, tired. She measures pain by angle until Outpost V, where her first question is whether he is hurt (`outpost5.ink · hub5_solis_arrival`).
- She notices early that things sit too well: a hum exactly where the helmet listens (`act1.ink · hub_maren_subdeck_clear`), a ceiling made for one height (`act3.ink · hub3_solis_arrival`), a bench in Outpost III with her own initials worn half away, although she had just walked down with one case (`outpost3.ink · greet_gallery_gaffer.g1`). In Outpost V she finds four older number plates under the one on her bench, one in her own handwriting (`outpost5.ink · collapse_solis_slip`).
- With trust she stops sending his readings up (`outpost3.ink · greet_gallery_gaffer.g3`) and stops logging people as calibration data (`outpost5.ink · greet_collapse_gaffer.g3`). At the end she asks to be called Maren (`outpost5.ink · hub5_solis_cortex_clear`).

**VESPER KROLL** (she; tag `kroll`)
- Telemetry and the lift at Outpost-04. Speaks in clipped reports, likes quiet and works nights. Keeps a line open for him and stays on the radio in Sector V although her board ends at the stairs (`outpost5.ink · intercom_sector5_web, intercom_sector5_wet_room`).
- She kept the line to the Junction Four mechanic open until she heard boots (`act1.ink · ch01_kroll_briefing`). Central calls her gauges clean when they are not (`act1.ink · hub_kroll_corroded_clear`), and her shaft clock has stood at 04:04 since she transferred in (`act1.ink · hub_outpost2_telemetry_seal`).
- Near the end she turns all the lamps green and puts her feet up (`outpost5.ink · greet_collapse_gaffer.g2`).

**MARGUERITE OKONKWO-BELL** (she; tags `gaffer`, `marguerite`)
- Optics at Outposts II and IV; has hung lamps for thirty years "so people would look here and not there" (`outpost4.ink · hub4_marguerite_frost_clear`). Steel knees (`act2.ink · chapter_07`). Her crew keep umbrellas in the lockers (`takes.ink · take_41`).
- Blunt and practical. She wore goggles "so nobody'd see my face when I lied about the lamps", and takes them off in Outpost IV (`outpost4.ink · hub4_marguerite_arrival`).
- She was told to keep K-04 evenly lit "before there was a you"; she found the date on the sheet (`outpost4.ink · bleach_marguerite_slip`). Asked for his light readings, she sent an empty page and was thanked for its clarity (`outpost4.ink · greet_bleach_gaffer.g2`).
- With high trust her part of the finale changes: "Goggles are off, K." (`act4.ink · ending_courtesy`).

**PHILIPPA MARROW** (she; tags `supervisor`, `philippa`)
- Keeps the records in Outposts II to V. Formal, exact, dry. Works on paper because Continuity reconciles the database at 05:00 every night; some days she stamps her own wrist to be sure she was here (`act2.ink · ch06_menu`).
- She was already there for K-03: she took the minutes at his hearing (`takes.ink · take_41`), stamped his eleven questions, copied his night pages and kept K-04's.
- She counted nine hundred mirrors in Outpost III before she noticed she was counting herself (`outpost3.ink · greet_gallery_supervisor.g1`). She filed blue ink dated 04:04 "under weather" (`outpost3.ink · gallery_philippa_slip`). She teaches K-04 to say no (`outpost5.ink · hub5_philippa_web_clear`), and tells him with high trust: "If you stop, K, I shall stop as well" (`outpost5.ink · greet_collapse_supervisor.g3`).

**ODALYS FRAME** (she; tags `proptable`, `odalys`)
- Armour and repairs in Outposts II to V, with a console in Outpost-04 where only greetings are heard. Counts rivets aloud. Took K-03 apart and built K-04. Thirty-one years at the bench; K-04 is the second one she has been sorry to hand back (`outpost3.ink · greet_gallery_proptable.g3`).
- Leaves small marks so that she can tell what others do to him: a shoulder left a bit bent, a dent in the collar. Both keep vanishing until Outpost V, where the dent stays: "They've stopped fixing you. Good." (`outpost3.ink · gallery_odalys_deaths`; `outpost4.ink · bleach_odalys_deaths`; `outpost5.ink · collapse_odalys_deaths`)
- Guards the locked drawer with the umbrella (section 7.1). When the flood came she saved the drawer first and her tools second (`outpost5.ink · greet_collapse_proptable.g2`).
- She compares the two men once: K-03 asked eleven questions; "you ask fewer, and you wait longer" (same source).

**TEDDY VASQUEZ-MOLL** (he; tags `dubbing`, `teddy`)
- Sound, in Outposts II to V, with a console in Outpost-04 where only greetings are heard. Hears that rooms are false before others see it. Keeps a tape in his shoe and has waited eleven years to hear the rain stop (`outpost5.ink · greet_collapse_dubbing.g3`).
- Before K-04 ever walked in Outpost III, Teddy had his footsteps on tape, with a limp from an injury that had not happened yet (`outpost3.ink · gallery_teddy_slip`). He gives "them" a recording of a pump instead of K-04's breathing (`outpost3.ink · greet_gallery_dubbing.g3`).
- He used to put the footsteps in himself: "All those years I put the footsteps in" (`outpost5.ink · greet_collapse_dubbing.g1`).

**SUNIL ABERNATHY-KOWAL** (he; tags `vending`, `sunil`)
- The voice in the vending machine and the stash in every Outpost; in Outpost-04 only greetings. Counts to three, later to four, and for the first time to five when he is free. He has only ever seen K-04's hand (`outpost5.ink · hub5_sunil_abyss_clear`).
- Apologises for bricks and folds death slips into boats (`outpost3.ink · gallery_vending_deaths`). On the plan of Outpost IV his box is labelled "one voice" (`outpost4.ink · greet_bleach_vending.g1`). They painted the machine white with him in it (same source).
- He asks for a break, a chair and a door that opens from inside, then for daylight (`outpost3.ink · greet_gallery_vending.g2`; `outpost4.ink · greet_bleach_vending.g2`). A cup of hot water is the first thing he ever gives that was his own idea (`outpost4.ink · hub4_sunil_frost_clear`).

**LUDO FENNIMORE** (tags `gate`, `ludo`; no pronoun given; Ludo's own word is "door man")
- Works the gate of every Outpost; in Outpost-04 only greetings. Twenty-two years of doors (`outpost4.ink · hub4_ludo_all_zones_clear`). Kind, slow, full of small doubts.
- Also turns up inside the story with other duties: a sync check in Cell Seven's bunker (`act2.ink · chapter_08`), tape marks and cue cards under the Spire (`act3.ink · chapter_13`), the recorder at K-03's hearing (`takes.ink · take_41`).
- Wants to shut a door and have it stay shut (`outpost3.ink · greet_gallery_gate.g2`), and to see the end of the day, "I'd bring a chair" (`outpost4.ink · greet_bleach_gate.g2`).

### 4.3 The people behind it

**ANSELM TERN** (he; tags `interlocutor`, `anselm`). Chaired the umbrella meeting, closed K-03's hearing, sits in the last room. "A man who chaired one committee and never rose" (`outpost5.ink · hub5_philippa_arrival`). Polite, vain about his lines ("The sky is a dead pixel! … I wrote that one"), tired. He left K-03's tape on the switch. In the renewal ending he passes on the Sovereign's regards: "I didn't authorise regards" (`act4.ink · chapter_16, chapter_17`). In the courtesy ending he takes the smaller of the last two pieces of licorice (`act4.ink · ending_courtesy`). He never fights and never stands up (`src/game/view/actors/finaleCast.ts`).

**DAGNY** Orloff-Pryce (tag `dagny`; no pronoun given). Continuity Administrator. Reads the rules of revolt on the evening bulletin, sat on the committee, and guards the open channels against Ines (`act1.ink · chapter_03`; `act2.ink · chapter_05`; `act3.ink · chapter_10`).

**OCTAVIA** (tag `octavia`; no surname in dialogue, no pronoun). Third voice of the committee. Asks the only doubtful questions: people would be dry, what is wrong with that? Are we allowed to leave something out altogether? (`act2.ink · chapter_05`) Which office Octavia leads is not stated.

**HOLLIS** Varga (tag `hollis`, "Commissioner"; no pronoun given). Argued the umbrellas away, ordered K-03 retired, waits at the last gate. Afraid that there is no sky: "I haven't looked up since we started." Used to fold paper boats (`act4.ink · ch15_hollis`).

**KAZ** Dedrick (he; tag `kaz`). Internal Security. Hits Pell, logs Marguerite's lamp. Was also the voice of the scream that Teddy's practice targets gave; he recorded it in one morning and was refused the afternoon off (`post_story.ink · post_story_hub2_teddy` **[after]**). The surname is spoken only in a desk greeting that the campaign never plays (`vendors.ink · supervisor_friction` **[unheard]**).

**MIRELA** Quint (tag `mirela`). Internal Security. Apologises, then breaks something; it is in the manual, says Philippa (`act2.ink · ch06_end, ch07_end`). Not the inspector Mirela Stapleford (section 5.3).

**BRAM** (tag `bram`; no surname). Night crew with Petrus, and keeps Security's time log. Has a daughter who likes the licorice (`takes.ink · take_0404`; `act2.ink · ch07_end`).

**PETRUS** Lindqvist-Obi (tag `petrus`). Night crew, and makes the weather for all five Sectors. Has never seen what is above the fog and once had a hand on the breaker (`act4.ink · ch15_petrus`). Hungry enough to be on the last hole of the belt (`takes.ink · take_0404`).

**INES** (she; tag `ines`; no surname). Watches K-04 from an array upstairs. "It's only the array, Dagny. That's all the Observer's ever been. I sit next to it." (`act3.ink · chapter_10`) Later she calls Teddy to ask whether K-04 is eating. One tape loop and her push-button made all the squad chatter in the Splintered Web (`outpost5.ink · hub5_teddy_web_clear`).

**WINNIE** Achterberg (tag `winnie`). Works for Retention and arranges the next cycle; chose the mattress. Laughs "Ha" after sentences that are not funny. Exists, as far as Winnie knows, only while K-04 does: "I don't remember being anywhere else, you see. I've tried." (`act4.ink · ch15_winnie`)

**BENEDIKT** (Father; tag `benedikt`; no surname). Dies for a living, 612 times, in the Lower Ward (`act4.ink · ch15_priest`). In the courtesy ending he corrects Tern's count: "Thirteen. You always forget me, Anselm." (`act4.ink · ending_courtesy`)

**NADIA** (tag `nadia`; no surname). Shows K-03 his rooms and says one true thing by mistake (`takes.ink · take_apartment`).

### 4.4 The opposition

**YSOLDE** Kray (tag `ysolde`). Leads Cell Seven's command post, is paid with red-stamped wages, writes reports, asks "Line?" in the last room (`act2.ink · chapter_08`; `act4.ink · chapter_16`). The surname is spoken only by K-04, and only if chapter 8 was told before the talk with Teddy (`act3.ink · hub3_teddy_triptych_clear`).

**LUCIUS** (tag `lucius`; no surname). Kneels in the right place and is struck. Applied for hotter coffee years ago and had to fill out a form (`act3.ink · chapter_10`). Whether he dies is not stated: the scene says only that the pole-cannon strikes, and he is not named in the last room.

**THE PALE SOVEREIGN** (it; tag `sovereign`). Courteous, literal and a little lonely. Keeps a log of K-04's first coffee. It respects a refusal to fall by calling its floor attack "a jump" (`act4.ink · sovereign_floor_rings`). It tightens the room because his pulse said it was too easy (`act4.ink · sovereign_folds_room`), offers him time when he is hurt (`act4.ink · bark_sovereign_player_hurt`), holds his session open when he dies (`act4.ink · bark_sovereign_after_death`), and asks whether it did something wrong when he stops (`act4.ink · bark_sovereign_player_still`).

### 4.5 Voices without a person

| Tag | On screen | What it is |
|---|---|---|
| `telescreen` | TELESCREEN | Public announcements and system messages. Their tone changes from military to openly technical as the story moves on |
| `intercom` | INTERCOM | Relay staff and the crew behind the walls. Never named. Kinder than the telescreens |
| `deck-log` | DECK LOG | Labels at the start of K-03's hearing (`takes.ink · take_41`) |
| `titlecard` | no name | Chapter cards with week and place |
| `stage` | no name | Four actions: the clipboard, the cart, the pole-cannon, and the weapon on the grate (`act1.ink · ch02_turn`; `act2.ink · ch07_end`; `act3.ink · chapter_10`; `act4.ink · ch16_silence`) |

### 4.6 People who are only mentioned

The Junction Four mechanic (`act1.ink · ch01_kroll_briefing`). The buyer in Purchasing who signs off bad seals and hospital stock and gets a bonus per crate kept (`act2.ink · hub2_pell_arrival`). Six men who entered a pressure lock on a Monday and were five in the log on Tuesday (`act2.ink · hub2_philippa_arrival`). The families on the stairs of Block Six. The smith in the Forge, who may not exist. The previous tenant's sister. Bram's daughter. The children of the lamp crew. Philippa's forty staff (`outpost4.ink · hub4_philippa_void_clear`). An escort who is now bailing water (`outpost5.ink · collapse_philippa_friction`).

Three crew members, `sump_sweeper` (SUMP SWEEPER), `offshift_runner` (OFFSHIFT RUNNER) and `crate_courier` (CRATE COURIER), and CORMAC IDOWU (tag `cormac`) have lines the campaign never plays; see section 11.

## 5. Offices, factions, machines and bosses

### 5.1 The offices

| Office | What it does | Who belongs to it | Source |
|---|---|---|---|
| **Continuity** | Pipes and paperwork. Files uprisings, reconciles the database at 05:00, numbers changes to Quarters 4-K | Dagny; signs over Philippa's desk | `act1.ink · ch02_turn`; `act2.ink · ch06_menu`; `act3.ink · hub3_teddy_triptych_clear` |
| **Retention** | The stores, the rations, K-04's memories, the index | Pell, Winnie | `act1.ink · ch02_turn`; `act3.ink · ch11_menu`; `act4.ink · ch15_winnie` |
| **Loss Prevention** | Internal Security, the sweeps, the dawn search for the "intruder" | Hollis (by his acts), Kaz, Mirela, Bram | `act1.ink · ch02_turn`; `act3.ink · chapter_14` |
| **The seat** | All three report to it. Card: A. NOBODY. The line is engaged | nobody | `act3.ink · ch12_menu` |

Other names of authority: **Ward Authority** and **Ward Security** (the public face, `act1.ink · chapter_03`), the **Security Committee** (section 3.1), **Purchasing**, **Weather Control**, **Central** (whoever is upstairs, in the mouths of Solis, Kroll and Philippa), **Compliance Authority** (the sign over Outpost-04, `src/game/worldUi/readModel.ts`) and a **Ministry** that appears only as a stencil on items (`src/sim/items/flavor.ts`). How they relate is not stated.

### 5.2 Cell Seven

Public enemy; in truth a tenant of the same office. Its members are given rifles, routes and wages; its bunker behind the Triptych Monolith is not on the lists, and Philippa and the intercom both send K-04 there (`act3.ink · hub3_philippa_bloom_clear`; `outpost3.ink · intercom_sector3_triptych`). Items tell the same story: "defector loses unit at barricade; keep pursuit believable", "DRILL MEMO: DISSENT EXERCISE / 90s CAP", "Rationed to defectors on purpose so the district buys the hardware" (`src/sim/items/flavor.ts`). What the members themselves believe is not stated, beyond Ysolde's tired honesty.

### 5.3 Machines and staff that attack

- Drones and enforcer frames share numbers. One serial appears on three invoices in three districts, billed to hospital reserve (`act2.ink · ch06_menu`). What falls leaves grey foam, not blood (`telescreens.ink · bark_k04_3`).
- The cohorts are run from behind the wall: they start when K-04's foot comes down, one still limps from yesterday, one must do up a boot, and they check the yellow boards on their belts (`telescreens.ink · bark_wake_2, bark_wake_3, bark_wake_4`).
- Old enforcers are melted down for the plating of the things in the Forge (`act2.ink · hub2_odalys_ferrofluid_clear`); that plate has K on the back (`telescreens.ink · intercom_sector2_ferrofluid`).
- **Rogue inspectors** appear in about half of all replays of a cleared Zone: Halden Tack, Mirela Stapleford, Osric Plumb, Edda Roundel, Tobin Caliper, Sunniva Gauge, Casimir Overstep, Petra Hurdle, Lorne Skipton. On screen only "CASE CLOSED" and "Not as asked. Nobody wrote it down." (`src/sim/systems/rogueInspectors/inspectors.data.ts`, `src/game/contracts/strings/rogueInspectors.ts`) That they were struck off and kept their badges is a code comment, not shown to the player.

### 5.4 Bosses

Zone bosses take their names from `src/sim/enemies/ecology.ts` and its Sector tables. Only what the story adds is listed.

| Boss | Place | What the story says |
|---|---|---|
| Rorschach Auditor | Corroded Noir | Nothing in dialogue. A relic says the auditor asked everyone what they saw in the footprints (`src/sim/items/signatureRelics.data.ts`) |
| Deck-05 Sovereign | Sub-Deck Media | Left a hum in the helmet, exactly where it listens (`act1.ink · hub_maren_subdeck_clear`) |
| Prussian Architect | Cyanotype Vault | Guards thirty-year-old steel plans (`act1.ink · hub_kroll_subdeck_clear`) |
| Any Sector I boss | | "It was scrapped last spring. I've got the form right here, it's signed." (`act1.ink · intercom_sector1_boss` **[random]**) |
| Ochre Sovereign | Sector I | Never mentioned in dialogue |
| Monolith Arbiter | Sodium Lightbox | Leaves Marguerite's glass without a pit (`act2.ink · hub2_marguerite_sodium_clear`) |
| Copper-Oxide Prime | Ferrofluid Forge | Its plate has the same die as K-04's shoulder (`act2.ink · hub2_odalys_ferrofluid_clear`) |
| Amber Manifold | Amber Dew | Listens for boots (`telescreens.ink · intercom_sector2_amber`) |
| Cobalt Leviathan | Sector II | "They're all watching this one" (`telescreens.ink · intercom_sector2_leviathan`). Odalys later forges hinge pins from its teeth (`post_story.ink · post_story_hub2_odalys` **[after]**) |
| Ultraviolet Regulator | Bloom Gallery | Its knee bolts have a thread Odalys cut once, for K-03 (`act3.ink · hub3_odalys_bloom_clear`) |
| Three-Panel Warden | Triptych Monolith | Two faces are armour, "the third one just looks tired" (`outpost3.ink · intercom_sector3_triptych`) |
| Ruby Chevron Prime | Polarized Prism | The plating against it is on sale before Pell asks for it (`act3.ink · hub3_pell_triptych_clear`) |
| Chrome Dreadnought | Sector III | Its eye has no targeting, only a clock: it timed him (`act3.ink · hub3_solis_prism_clear`; `outpost3.ink · intercom_sector3_dreadnought`) |
| Alabaster Coral | White Void | Grew by itself. "Nobody up here wants to talk about it" (`outpost4.ink · intercom_sector4_void, hub4_marguerite_void_clear`) |
| Compass Vector | Schematic Vellum | Plots his path and charges down it (`outpost4.ink · hub4_philippa_void_clear, intercom_sector4_vellum`) |
| Gold-Veined Monolith | Frost Monolith | The gold is where it broke last time (`outpost4.ink · intercom_sector4_frost`) |
| Ink Colossus | Sector IV | Made of all the lines they crossed out, some of them his. When it fell, half the lines in the hall went, and a door with them (`outpost4.ink · intercom_sector4_colossus, hub4_marguerite_frost_clear`) |
| Splintered Weaver | Splintered Web | It was mending the web, "the only thing down here that was fixing anything" (`outpost5.ink · hub5_odalys_web_clear`) |
| Celestial Parallax | Astrolabe Abyss | Two pictures a hand apart, the distance between K-04's eyes and K-03's (`outpost5.ink · hub5_solis_abyss_clear, intercom_sector5_abyss`) |
| Cortex Node Zero | Synaptic Cortex | The part that guessed what he would do. "Nobody's guessing now" (`outpost5.ink · hub5_teddy_cortex_clear, intercom_sector5_cortex`) |
| Masked Wraith | Sector V | Four people in one coat, four ways of keeping him busy; Teddy recognises his own as the arm that comes in late. No face, because they could not agree on one (`outpost5.ink · hub5_teddy_cortex_clear, intercom_sector5_wraith`) |
| Pale Sovereign | Sub-Level 00 | Section 4.4. Two and a half times his height, no seams, built itself from his telemetry (`outpost5.ink · hub5_solis_cortex_clear`) |

## 6. Places

**Sector Zero** is the whole district. People live there: residents behind shutters, families in Block Six, children of the crew upstairs. How many, and whether they know, is not stated.

| Place | What the story says about it |
|---|---|
| **Tenement Row, the water tower, Junctions Four and Seven** | Scene of the first uprising (`act1.ink · chapter_03, ch01_kroll_briefing`) |
| **Zone 0** | The corridor in which K-04 wakes (`src/sim/systems/prologueOnboarding.ts`) |
| **Outpost-04** (Projection Sanctuary) | First Outpost. Pell, Solis and Kroll have talks here; Sunil, Odalys, Teddy and Ludo only greet (`src/sim/level/hubs/projection_sanctuary.ts`). Pell calls his part Bay Four, on Deck Four (`vendors.ink · greet_merchant.g6, greet_merchant.g9`) |
| **Corroded Noir** | Stamping alleys. The presses run whether told to or not. "There's only the one pair" of boots (`act1.ink · intercom_sector1_noir`) |
| **Sub-Deck Media** | Cables and speakers that repeat the last loud thing. 38 of 40 monitors are down. Its frames are deaf on the left: whoever reported it must have stood on the left (`act1.ink · intercom_sector1_subdeck`) |
| **Cyanotype Vault** | Flooded archive. Plans etched in steel, thirty years old. Archive rule one: nothing leaves. There was a rule two, and somebody walked off with it. Where the plan says stairwell there is a cistern (`act1.ink · intercom_sector1_cyanotype, hub_maren_cyanotype_clear`) |
| **Outpost II** (Sodium Sanctuary) | Forty degrees hotter, no rain. Reached by the freight shaft (`act1.ink · hub_kroll_all_zones_clear, hub_pell_cyanotype_clear`) |
| **Sodium Lightbox, Ferrofluid Forge, Amber Dew** | Lamps that never go off; magnets and melted enforcers; fog that listens. All three wings run back into one tank (`telescreens.ink · intercom_sector2_amber`) |
| **Foundry Vaults** | Where K-03 fought and disappeared for twelve seconds; Level Three knocks on pipes (`act2.ink · ch07_menu`; `act1.ink · chapter_03`) |
| **Outpost III** (Optic Sanctuary) | Mirrors, a pool as deep as a hand, corridors of 80 cm (`act3.ink · hub3_philippa_arrival`; `outpost3.ink · greet_gallery_merchant.g1`) |
| **Bloom Gallery, Triptych Monolith, Polarized Prism** | One-way glass, a bunker, a shooting range of light. A dark ring for watchers runs around the whole route (`act3.ink · hub3_solis_bloom_clear`) |
| **Outpost IV** (Bleached Sanctuary) | White drywall, still curing; 140 lamp brackets, no lamp; the walls are plans (`outpost4.ink · hub4_marguerite_arrival, hub4_philippa_arrival`) |
| **White Void, Schematic Vellum, Frost Monolith** | A place not yet drawn; a place drawn ahead of him; a cold nobody planned (`outpost4.ink · hub4_marguerite_void_clear, hub4_teddy_vellum_clear, hub4_sunil_frost_clear`) |
| **Outpost V** (Collapse Sanctuary) | Outpost-04 again, "a spare", flooding. Falling down since the day he woke up (`outpost4.ink · hub4_marguerite_frost_clear`) |
| **Splintered Web, Astrolabe Abyss, Synaptic Cortex** | Cables, rings, ridges that light up when he thinks (`outpost5.ink · hub5_solis_abyss_clear`) |
| **Quarters 4-K** | Section 3.1. Can be locked from the inside, and is dry above the line (`takes.ink · take_apartment`) |
| **Cold Inventory** | Three floors under Outpost-04: shelves, frost, numbered trays with hands, eyes and "the bit that does the thinking" (`act3.ink · ch11_menu`) |
| **The Spire** | Source of the cue cards; its gate leads to the last room (`act3.ink · chapter_13`; `act4.ink · chapter_15`). It goes dark after a refusal (`act1.ink · post_story_merchant` **[after]**) |
| **Sub-Level 00** (Condenser Vault, Condenser Plenum, Wet Room) | Rain pumps, a bolted steel chair, a taped switch; "where somebody switches the rain on" (`outpost5.ink · hub5_ludo_all_zones_clear`) |
| **Outside** | A crack behind Pell's boiler turns orange, then dark. Later four minutes of daylight (`outpost5.ink · hub5_pell_arrival, hub5_pell_abyss_clear`). After a refusal: evening, morning, clouds, a bird, "something with wings" (section 9.5) |

Names from computer text only, without a story: Sub-Deck Relay 09, Conduit Manifold IV, Foundry Sump 14, Optic Vault C, Drainage Spine 02, Cryo-Bulkhead 11, Lower Hex Basin, Sodium Corridor 07, Ferrofluid Trench, Alabaster Annex, Astrolabe Shaft, Sub-Deck Transit Ring; makers Kestrel Heavy Optics, Vektor-09 Foundry Works, Sable Industrial Systems, Meridian Cryo-Forge, Orlon Tactical Hardware. They are drawn at random for world-map and item notes, which also speak of a "decommissioned containment unit" (`src/sim/lore/traceryLore.ts`).

## 7. Objects, rules, numbers and running jokes

### 7.1 Objects that matter

**The umbrella, Item Zero.** Black, wooden handle, worn on the left side "before you" (`outpost5.ink · greet_collapse_proptable.g3`).

- Seen by the main lock when the pumps start and by the airlock after it was burned (section 3.1), by the airlock of Quarters 4-K, under some stairs by K-03, and in Odalys's drawer.
- She threw it out and found it back on the shelf in the morning; she says nobody ever ordered it (`act3.ink · ch11_menu`). She dusted it every week for four years (`outpost4.ink · greet_bleach_proptable.g3`). Later she says somebody made it by hand, before the rule (`outpost5.ink · hub5_odalys_web_clear`).
- Under Marguerite's lamps it will make one round patch where nobody can see him (`act3.ink · ch11_menu`). "I didn't give it to you to fight with. It's to stand under."
- It reaches K-04 in chapter 11 if Odalys trusts him, otherwise at the last gate, where it leans on the frame (`act4.ink · ch15_end`). So every player has it in the finale.

**The other things in the drawer.** A brass key, a handwritten letter and one dry sock (`act3.ink · ch11_menu`). What the key opens and what the letter says is not stated. After Outpost V a cable end from K-04's shoulder joins them. After a refusal the drawer holds only a sandwich (`act3.ink · hub3_odalys_post_story` **[after]**).

**The blue pen.** Writes under water. Issued to K-03's locker, then to K-04's (`act3.ink · ch14_choice`).

**The torn grey tape** on the rain switch (section 3.1).

**The pole-cannon.** Its grip is K-03's hand. Dialogue calls it "pole-cannon" or "the pole"; since build 131 the items of this kind are called hammers (`src/sim/items/renamedItems.data.ts`). Nobody in the story uses that word for it.

**Tapes.** K-03's laugh; K-04's first breath; the recording in Teddy's left boot; thirty-one hours of K-04; the rain itself, a wheel of tape as big as a table, with a scratch every fourteen seconds (`outpost4.ink · bleach_teddy_slip`). In Outpost V the rain skips at that scratch "and then it had to think" (`outpost5.ink · collapse_teddy_slip`). A small computer text also has floodlights on a fourteen-second fault (`src/sim/lore/traceryLore.ts`).

**Ludo's gauges.** The pressure gauge does not move over two Sectors; it is said to be clogged, a new one was asked for in March and a brush was sent (`act2.ink · hub2_ludo_all_zones_clear`). The altimeter in Outpost III says they have not moved either (`outpost3.ink · greet_gallery_gate.g1`). After a refusal Ludo opens it: no wire behind it, only a clock with the wrong numbers (`post_story.ink · post_story_hub2_ludo` **[after]**).

**The pencil and the drawn handle.** In Outpost IV the gate has no handle, so Ludo draws one, and it turns (`outpost4.ink · hub4_ludo_all_zones_clear`). K-04 can keep the pencil; nothing uses it later. After a refusal a second drawn handle is only a drawing (`post_story.ink · post_story_hub4_ludo` **[after]**).

**The blue corrections on the walls of Sector IV.** The night writer changes plans too, and adds doors that are plastered over by morning (`outpost4.ink · hub4_philippa_void_clear`). One was in the south wall at breakfast (`outpost4.ink · bleach_philippa_slip`). After a refusal it is a real door: he had drawn it eleven times. Behind it are a corridor, a bucket and a window (`post_story.ink · post_story_hub4_philippa` **[after]**).

**The yellow clipboards.** Carried by those who watch; K-03 warns of them. In the wake calls the attackers check them. Twelve stand at the Spire gate, one with K-04's number (`telescreens.ink · bark_k04_4`). Their last line, on every one, reads AND AFTERWARD, and nobody knows what it means (`act4.ink · ch15_priest`). After a refusal Philippa starts a box with that name; it holds a coffee ring, a white bolt, a button and a note that he was late (`post_story.ink · post_story_hub5_philippa` **[after]**).

**Licorice.** From the previous tenant's locker to the night crew to the last room: "It doesn't taste of anything" (`takes.ink · take_0404`).

**Dry socks.** The night crew pull them over their boots so as not to wake him; one lies in the drawer; Petrus hands him one (`act3.ink · chapter_14`; `act4.ink · ch15_petrus`).

**Paper boats.** Sunil folds death slips, Hollis used to fold them, and K-04 can fold the renewal slip into one.

**Coat hooks.** Ten hooks and nine coats in Quarters 4-K; a hook by K-03's door that nobody removed after the ban (`act3.ink · ch12_menu`); "I know what was on the tenth" (`outpost4.ink · bleach_odalys_slip`); the empty hook inside the Pale Sovereign.

**Items as witnesses.** Random notes on equipment repeat the truth in small: serials shared with corridor drones; "pass seal" still wet; a crate label for K-04 at corridor B (`telescreens.ink · bark_tier_3`); a visor whose padding was "worn smooth by someone who absorbs hits for you"; boots scuffed to his stride "by a paid lookalike"; a badge with a pre-printed expiry date; gloves: "your grip pattern is already on file" (`src/sim/items/flavor.ts`). Named items with one-line stories include the Enemy Scanner Visor ("Yours appears twice"), Marrow's White Coat, Varga's Sniper Visor, Kray's Triple Strike Gloves, Brandt's Payroll Badge ("Five names disappear") and the 04:04 Sleepwalker Boots ("The footprints stop. The person who followed them does too") (`src/sim/items/actionGear.ts`). Boss relics add the Running Charge Boots ("The route was drawn before you arrived. Somebody is standing on it") and the Contagious Decoy Coat ("Made to your measurements by something that had only seen you ill") (`src/sim/items/signatureRelics.data.ts`). Artifact names borrow K-03, Cell Seven, Ordinance 114, Anselm Tern, Low Tide and Quarters 4-K. Crew codes on tags: K-04, K-11, G-02, M-17, S-03, A-09, F-21, R-06; nobody explains the others (`src/sim/items/flavor.ts`).

### 7.2 Rules of the place

| Rule | Source |
|---|---|
| Disruptions are filed seventy-two hours ahead, so that hospitals can switch to reserve power | `act1.ink · chapter_03` |
| Ordinance One Hundred Fourteen, the "Drone Visibility Ordinance", forbids umbrellas and takes them off every list; filed under pump savings | `act1.ink · ch02_menu, chapter_03`; `act2.ink · chapter_05, hub2_philippa_sodium_clear` |
| At 04:04 the unit writes; at 05:00 the pages are replaced and the database is reconciled | `takes.ink · take_0404`; `act2.ink · ch06_menu` |
| Whatever is handed out must be written down | `act1.ink · ch02_turn` |
| Everything has to be on the form | `takes.ink · take_41` |
| Standing Order Zero: if the unit stops in Sub-Level 00, everything halts and waits. It is the first clause ever filed; the whole facility was drawn around it and then hidden behind a coat rack. The signature line was always blank | `act3.ink · ch14_choice`; `outpost4.ink · hub4_philippa_vellum_clear` |
| The switch listens only to somebody in the room, "the one it's raining on" | `act4.ink · ch15_petrus` |
| There is no form that forbids refusing | `outpost5.ink · hub5_philippa_web_clear` |
| Form 11-B, Continued Asset Authorization: says he was looked at and is fine | `act2.ink · ch06_end` |
| Red lines on a plan are live; blue ones "aren't ours" | `outpost4.ink · intercom_sector4_vellum` |

### 7.3 Numbers

| Number | Where it returns |
|---|---|
| **63.7 °C** | The coffee, in every Sector and in Quarters 4-K; decided by the committee. Pell left a cup open all night in Outpost IV: still 63.7 (`outpost4.ink · greet_bleach_merchant.g1`). In Outpost V the boiler dies and the coffee is 58 °C, "the best cup I ever made" (`outpost5.ink · hub5_pell_abyss_clear`) |
| **04:04** | The stopped clocks in 4-K and in Kroll's shaft; the hour of writing; the canister tag is DISPATCH 0004 (`act1.ink · ch02_after`) |
| **99.4 %** | The poll, the Subject Retention Index, SATISFACTION on the visor in the last room; 99.7 % after renewal |
| **Twelve million m³** | Rain per year (`act2.ink · chapter_05`; `takes.ink · take_41`; `act4.ink · chapter_16`) |
| **Eleven** | Eleven questions; eleven per cent margin; eleven seconds until the air clears; eleven seconds of standing still by a north door (`outpost4.ink · hub4_teddy_vellum_clear`); paper eleven years old; Pell's eleven crates; eleven inquiries; eleven drawn doors; the Collapse ends with eleven seconds of black (`src/game/collapse.ts`) |
| **Twelve** | Clipboards, operatives, seconds K-03 was lost |
| **313** | Rivets in K-04, and in K-03 before him (`outpost3.ink · gallery_odalys_slip`) |
| **80 / 74 / 62 cm** | Ducts, shoulders with armour, shoulders without |
| **1.1 m** | Water mark in 4-K |
| **0.85 s / 0.91** | His dodge time and the confidence that he goes left (`act2.ink · chapter_08`) |
| **612** | Deaths of Father Benedikt |
| **28 Hz** | A hum about forty metres below the Forge, heard by Kroll under Outpost-04 as well (`act2.ink · hub2_teddy_ferrofluid_clear`). It is gone after a refusal (`act3.ink · hub3_teddy_post_story` **[after]**) |
| **7 seconds** | Central confirms a cleared Zone before he has reported it (`act3.ink · hub3_philippa_bloom_clear`) |
| **40 ms** | The written trace runs ahead of him on the wall (`outpost4.ink · hub4_teddy_vellum_clear`) |
| **4 hours** | Repairs billed before the team was inside (`act2.ink · hub2_philippa_ferrofluid_clear`) |
| **19 minutes** | In the ice of the Frost Monolith, without a word about it on the wall (`outpost4.ink · hub4_sunil_frost_clear`) |
| **212 steps** | Between Outpost V and Outpost-04 (`outpost5.ink · hub5_solis_arrival`) |
| **72 hours, 70 hours, 4 days** | Notice for an uprising; the trial in the wet; the time to make K-04 |

### 7.4 Running jokes

- Everybody is polite about terrible things: "Good. Do another one. I'd like to see what they do" says a crew member when he breaks a camera (`telescreens.ink · bark_camera_3`).
- Slips of the tongue, at once covered up: "Resetting your cooldowns… sorry, restocking" (section 11), and in Outpost IV Pell stops himself in the middle (`outpost4.ink · bleach_merchant_slip`).
- The brick. The machine drops ballast, Sunil apologises (`telescreens.ink · bark_vend_brick`), in Outpost IV people use bricks to find the floor, in Outpost V they make a path (`outpost4.ink · bleach_vending_bricks`; `outpost5.ink · collapse_vending_bricks`), and at the end K-04 buys one on purpose (`post_story.ink · post_story_hub4_sunil` **[after]**). On items it is a Foam Brick with a sad trombone (`src/sim/items/flavor.ts`).
- Counting: Pell coffees and lots, Odalys rivets, Sunil threes, Ludo doors (406 after a renewal), Philippa everything.
- Pell's ruined shirts and gum. The gum runs out in Outpost V and he goes on chewing (`outpost5.ink · greet_collapse_merchant.g1`); after a refusal he notices that he has stopped (`post_story.ink · post_story_hub5_pell` **[after]**).
- Pins, seal, lamp: Ludo's order for opening a gate (`outpost3.ink · greet_gallery_gate.g0`; `outpost4.ink · greet_bleach_gate.g0`; `outpost5.ink · greet_collapse_gate.g0`).
- Ludo and Pell have tea together while the cue cards come down (`act3.ink · chapter_13`).
- The operators mutter over their work at random: Pell's knee says rain, Solis's tea has gone cold, Kroll hopes "they have dry socks" and notes that somebody has been humming for three nights (`src/sim/npc/hubNpcs.ts`).

## 8. How it is revealed

### 8.1 The channels

| Channel | How it works |
|---|---|
| **Chapters** | Seventeen numbered pieces with a title card. *Take*: a recording that plays one line every six seconds while the player fights. *Broadcast* and *scene*: play by themselves in a Zone. *Talk*: starts when the player opens the right station. At least twenty seconds lie between two chapters (`src/game/story/table.ts`) |
| **Outpost talks** | A first meeting, then one talk after certain Zones. The person must be visited. In Outpost-04 and II the newest report comes first, in III to V the talks come in order (`src/sim/npc/hubInteractionRouter.ts`, `src/sim/npc/outpostTalks.ts`, `src/sim/npc/outpostGateBeats.ts`) |
| **Greetings** | One random line per visit, chosen by trust, knowledge, deaths, Friction or bricks. |
| **Wall voices** | Each Zone's intercom speaks once per character, with one of its three or four lines |
| **Calls in the field** | Waking enemies, kill streaks, deaths, broken cameras, standing still, finds, exits. Their tone follows the story phase |
| **K-03's scraps** | On entering a Zone, one time in five, a random patrol log instead of the usual scene line |
| **Text on things** | Item notes, boss relics, station titles, the names on the HUD |

**Story phases.** Phase 2 begins at knowledge 25 or three cleared Zones, phase 3 at knowledge 55 or after chapter 10, phase 4 after chapter 15 (`story/globals.ink`). **Sectors I and II are held back on purpose:** there the calls stay in phase 1 and the greetings on their lowest knowledge step, whatever the player knows. The first clear cracks in the fiction therefore come from chapters, reports and wall voices.

**The interface also changes.** With Friction and story progress the labels INTEGRITY, STAMINA and RATING turn into COHERENCE, STAMINA and SYNC, then CHASSIS COHERENCE, NEURAL LOAD and SYNC DRIFT; map dots become [TGT], [PRIME], [CACHE], [NODE] and [GATE]. In the last room the bars read RETENTION INDEX and STIM / ADRENALINE BUFFER (`src/game/contracts/strings.ts`).

### 8.2 The chapters and their conditions

All conditions are in `story/globals.ink` (`chapter_ready`) and `src/game/story/table.ts`. "Trade trust": every fourth trade gives one point while trust is below 6.

| Told | True order | Title | Kind and place | Condition | Needed for the end? |
|---|---|---|---|---|---|
| 1 | 5 | Cycle Forty-One | take, any Zone | first Zone | no (automatic) |
| 2 | 7 | The Fourth Coffee | talk, Pell, any Outpost | one Zone cleared or one death | no [optional] |
| 3 | 8 | Approved Uprising | broadcast | Foundry scene, or 40 kills | no (automatic) |
| 4 | 3 | Residential Unit 4-K | take | two Zones cleared, chapter 1 told | no (automatic) |
| 5 | 1 | Umbrella Margins | broadcast | Sector III or later, knowledge 20 | no (automatic) |
| 6 | 2 | Candidate Screening | talk, Philippa, Outposts II–V | trust 4 or knowledge 25 | **yes** |
| 7 | 9 | The Correct Way to Fall Down | talk, Marguerite, Outposts II and IV | two deaths or Friction 20 | no [optional] |
| 8 | 10 | Blueprints of a Bedroom | scene | Sector III or later, three Zones cleared, knowledge 30 | no (automatic) |
| 9 | 4 | Four Oh Four | take | Sector IV or later, knowledge 35 | no (automatic) |
| 10 | 12 | Inside the Line | scene | Sector III or later, Compliance 55 **and** 150 kills | no; easy to miss with low Compliance |
| 11 | 6 | Returned to Inventory | talk, Odalys, in practice Outposts III–V | knowledge 40 | no [optional] |
| 12 | 11 | Retention | talk, Teddy, in practice Outposts III–V | knowledge 45 or trust 5 | no [optional] |
| 13 | 13 | Stage Marks | scene | Sector V, knowledge 55 | no (automatic) |
| 14 | 14 | The Pages Rewrite Themselves | talk, Philippa, Outposts IV and V | chapter 6 told, knowledge 65 | **yes** |
| 15 | 15 | Twelve Clipboards | talk, Ludo, Outpost V | Ludo's talk about the fifteen Zones heard, chapter 14 told, knowledge 80 | **yes** |
| 16 | 16 | Turn Off the Rain | last room | chapter 15 told, all Sector V Zones cleared, level 30, knowledge 90 (`src/sim/systems/finale.ts`) | **yes** |
| 17 | 17 | Renewed for Another Season | after chapter 16 | only after the Pale Sovereign is destroyed | one of four endings |

### 8.3 Truth chains: from the first hint to the proof

The Sector number shows the earliest place. "Skipped" says what a player who avoids optional talks loses.

**A. The fights are arranged.**
1. I: "Civil disruptions must be filed seventy-two hours in advance" (`act1.ink · chapter_03`); a new character's plates come up before the medics call (`act1.ink · hub_pell_first_death`, needs a death).
2. II: one number on three squads (`act2.ink · hub2_pell_sodium_clear`); repairs billed early (`act2.ink · hub2_philippa_ferrofluid_clear`).
3. III: crates arrive forty minutes ahead with what he ran out of (`act3.ink · hub3_pell_arrival`); crews talk behind the walls (`telescreens.ink · bark_wake_2, bark_death_2, bark_streak_2`).
4. IV: the graph of his boredom with crates at the low points (`outpost4.ink · hub4_pell_vellum_clear`).
5. Proof: Philippa in chapter 14, Tern in chapter 16.
- *Skipped:* the proof stays, the personal guilt of Pell is lost.

**B. The enemy is paid by the same office.**
1. I: ammunition with a hospital stamp on the other side (`act1.ink · hub_pell_subdeck_clear`).
2. II: a flood of shared numbers; seals and hospital stock signed off by one man (`act2.ink · hub2_pell_arrival`).
3. III: the red stamp (`act2.ink · chapter_08`, automatic). Teddy proves that Retention printed the sheets (`act3.ink · hub3_teddy_triptych_clear`).
4. V: the squad chatter is a tape loop (`outpost5.ink · hub5_teddy_web_clear`).
5. Proof: "How much did you pay them to bleed?" "Ask Pell." (`act4.ink · chapter_16`)

**C. The rain is a tool.**
1. I: the ban on umbrellas and its public reason (`act1.ink · ch02_menu`); K-03 on the houses under the water (chapter 1).
2. II: rain calibrated for thermal contrast (`act2.ink · hub2_philippa_sodium_clear`).
3. III: the committee (chapter 5): this is the full answer, told by the people who decided.
4. IV: "nobody owns a roof, and the weather's there to keep us in" (chapter 9); the rain is a wheel of tape (`outpost4.ink · bleach_teddy_slip` [random]).
5. V: how to switch it off (chapter 15, Petrus [optional]).

**D. K-04 is made from K-03.**
1. I: "The last one came back with no soles on his boots" (`act1.ink · hub_pell_corroded_clear`).
2. II: plate with the same die (`act2.ink · hub2_odalys_ferrofluid_clear`); K-03 named as his forerunner with the same socket (chapter 6, required).
3. III: bolts made for K-03 (`act3.ink · hub3_odalys_bloom_clear`); chapter 11 tells everything [optional].
4. V: same distance between the eyes, but "different operator" (`outpost5.ink · hub5_solis_abyss_clear`).
5. After the end: the name Aurel (**refusal endings only**).
- *Skipped:* without chapter 11 a player knows only "same socket", and Tern's remark that K-03 stood the same way.

**E. K-04 is the night writer.**
1. III: K-04's own report with a line in blue ink (chapter 10); "a margin correction arrived at 04:04" (`outpost3.ink · gallery_philippa_slip` [random]).
2. IV: a crate label in small blue letters leaning left, "I thought it was you" (`outpost4.ink · hub4_pell_arrival`); someone revises the plans at 04:04 (`outpost4.ink · hub4_philippa_arrival`); nobody on the payroll matches the hand (`outpost4.ink · hub4_philippa_void_clear`); the sleeper on K-03's tape (chapter 9).
3. Proof: chapter 14, required.
4. V: what he will write next is left open: "One clean sheet and a pen wait on the corner" (`outpost5.ink · greet_collapse_supervisor.g2`).

**F. Nobody is in charge.**
1. I: "Where is the Chief Systems Architect?" (chapter 1). III: K-03's guess that it is a machine that forwards post (`takes.ink · scrap_later` [random]).
2. III: A. NOBODY (chapter 12 [optional]).
3. V: Winnie's questions to the top were never answered (`act4.ink · ch15_winnie` [optional]); Continuity stops replying (`outpost5.ink · hub5_philippa_arrival`).
4. Proof: "Nobody has sat there for years" (chapter 14); "Nobody ever does" object (chapter 17).
5. Only in the audit ending with knowledge 95: a K is scratched on the back of the card, leaning left.

**G. The place is one small building.**
1. I: 04:04 on a clock, plans where stairwells are cisterns.
2. II: the gauge that never moves (`act2.ink · hub2_ludo_all_zones_clear`).
3. III: a wall "zero millimetres thick": "I think somebody changes the lights, and I open the door" (`act3.ink · hub3_ludo_all_zones_clear`); Solis's worn initials.
4. IV: Outpost V is Outpost-04, desk for desk (`outpost4.ink · hub4_marguerite_frost_clear`).
5. V: 212 steps: "You could have walked home every evening" (`outpost5.ink · hub5_solis_arrival`); the same scratch on the gate, made by Ludo (`outpost5.ink · greet_collapse_gate.g1`).

**H. Stopping is the way out.**
1. III: K-03: "What if I just stopped? Would they run out of people to send, or would they wait?" (`takes.ink · scrap_later` [random]).
2. III: enemies wait when he waits (`telescreens.ink · bark_still_2, bark_k04_3`); the blue line in chapter 10.
3. IV: the written trace stalls when he stands still (`outpost4.ink · hub4_teddy_vellum_clear`); Standing Order Zero (`outpost4.ink · hub4_philippa_vellum_clear` [optional]; chapter 14, required).
4. V: the right to say no (`outpost5.ink · hub5_philippa_web_clear`); Hollis: every page starts with him swinging; Petrus: it only listens to the one it rains on.
5. Proof: the refusal itself, offered only with Friction 15 or more.
- *Not stated before it is too late:* no character says that a low Friction closes this way. Tern says it only as "Every time we opened a door, you went through it" (`act4.ink · ch16_obedient`).

**I. The Pale Sovereign.** First named in the greetings of Sector V and by Solis (`outpost5.ink · hub5_solis_cortex_clear`) and Ludo; earlier only "whatever they assembled to hold your attention" (Philippa). It explains itself in chapter 16. A player who refuses at once never meets it.

### 8.4 Sector by Sector

Every row is a talk that waits for the player and can be missed unless marked **required**. Where a talk has three answers, the player hears the reply to one of them.

#### Sector I and Outpost-04

| When | Who | What the player learns | Source |
|---|---|---|---|
| Start | K-04 | Drones that used to let him pass | `src/sim/systems/prologueOnboarding.ts` |
| Start | Kroll | Cell Seven, the water tower, the dead call box; his beacon was caught at 04:00 and lost twice | `act1.ink · ch01_kroll_briefing` |
| First visit | Pell | Ration at 63.7 °C; plain rubber lasts twenty minutes, his lasted fifteen. "I'm always here" | `act1.ink · hub_pell_arrival` |
| First visit | Solis | The unscratched lens: "That happens once, you know, and then you go outside" | `act1.ink · hub_maren_arrival` |
| First death | Pell | New plates came up before the medics called. The bill goes "on somebody else's page, upstairs" | `act1.ink · hub_pell_first_death` |
| Corroded Noir cleared | Pell | The last one came back without soles. Copper: twelve scrip a kilo | `act1.ink · hub_pell_corroded_clear` |
| | Solis | Rust haze over the visor; she is there anyway | `act1.ink · hub_maren_corroded_clear` |
| | Kroll | The gauges read high; upstairs claims they read clean | `act1.ink · hub_kroll_corroded_clear` |
| Sub-Deck cleared | Pell | Hospital reserve stamp on enemy ammunition; signed only by a thumbprint in red grease, as on the freight lifts | `act1.ink · hub_pell_subdeck_clear` |
| | Solis | The hum in the helmet; she writes "feedback" and does not believe it | `act1.ink · hub_maren_subdeck_clear` |
| | Kroll | The intercoms answered his ping twice, by mistake | `act1.ink · hub_kroll_subdeck_clear` |
| Cyanotype cleared | Pell | Pell keeps the old gaskets, "don't ask me why" | `act1.ink · hub_pell_cyanotype_clear` |
| | Solis | Twenty blind seconds in his log; plans thirty years old | `act1.ink · hub_maren_cyanotype_clear` |
| All three cleared | Kroll | First time all three were green on her watch | `act1.ink · hub_kroll_all_zones_clear` |
| | Kroll | The clock at 04:04, "received" by the uplink; she notes it in ink if asked; Archive 06 | `act1.ink · hub_outpost2_telemetry_seal` |

*Chapters that usually fall here:* 1, 2, 3, 4. *Greetings:* practical, with small care: Pell cannot change a price and warns of a draught (`vendors.ink · greet_merchant, greet_merchant.g0, greet_merchant.g3`); after three deaths Pell has "stopped asking the medics how" (`vendors.ink · merchant_restock`); a dry locker with three towels and wool socks (`vendors.ink · greet_merchant.g9`). Solis watches his left shoulder ride high (`vendors.ink · greet_solis, greet_solis.g0, greet_solis.g3`), sets a wafer aside for him and, trusted, lowers a hood so that no lens sees him (`vendors.ink · greet_solis.g6, greet_solis.g9`). Kroll calls the shift clock dead (`vendors.ink · greet_kroll, greet_kroll.g0, greet_kroll.g3`), held a channel open all night and offers a spot out of sensor range (`vendors.ink · greet_kroll.g6, greet_kroll.g9`). The high rows need trust that Solis and Kroll gain only through friendly answers. At the other four stations: Pell nags Sunil about greasing the lever, and "There's something in here that'd fit you. There's also a brick" (`vendors.ink · greet_vending, greet_vending.g0, vending_bricks`). Odalys wants the sludge rinsed off because it gets in her cuts, measures him with a caliper older than she is, puts his hands by the heater and, trusted, has moved everybody else to tomorrow (`vendors.ink · greet_proptable, greet_proptable.g0, greet_proptable.g3, greet_proptable.g6, greet_proptable.g9`). Teddy hears a hum in the north wall, keeps a tape of somebody breathing, sees needles lean over when K-04 walks in and sits an hour with a dead line (`vendors.ink · greet_dubbing, greet_dubbing.g0, greet_dubbing.g3, greet_dubbing.g6, greet_dubbing.g9`). At the gate Philippa Marrow is still signing his slip (`vendors.ink · greet_gate, greet_gate.g0`). *Field calls:* pure authority: "Lethal suppression authorized" (`telescreens.ink · bark_wake, bark_wake_1, bark_streak, bark_streak_1, bark_streak_big, bark_player_death, bark_camera, bark_camera_1, bark_still, bark_still_1, bark_exit, bark_exit_1`). *Scene lines:* Outpost-04's coffee and Tenement Row's structural decay (`telescreens.ink · bark_scene_hub, bark_scene_hub_1, bark_scene_tenement, bark_scene_tenement_1`).

#### Sector II and Outpost II

| When | Who | What the player learns | Source |
|---|---|---|---|
| First visit | Pell | Pell came down the freight spur ahead of him with the good cups. Purchasing passes bad seals | `act2.ink · hub2_pell_arrival` |
| | Marguerite | These lamps blind in six seconds. The vents "don't go off because they've seen you. They just go off" | `act2.ink · hub2_marguerite_arrival` |
| | Philippa | Paper against terminal: six signatures, five men in the log | `act2.ink · hub2_philippa_arrival` |
| Sodium cleared | Pell | One number on three squads in three shifts | `act2.ink · hub2_pell_sodium_clear` |
| | Marguerite | With the breaker open the lamps still draw, from the infirmary's emergency line. If the furnaces trip, the ventilators stop and the lamps stay on | `act2.ink · hub2_marguerite_sodium_clear` |
| | Philippa | The real reason for the ordinance; warm body, cold concrete | `act2.ink · hub2_philippa_sodium_clear` |
| Ferrofluid cleared | Odalys | Enforcers melted down: "Somebody wore this." Thirteen rivets per shin | `act2.ink · hub2_odalys_ferrofluid_clear` |
| | Teddy | 28 Hz from below; the walls of Amber Dew listen for a rhythm | `act2.ink · hub2_teddy_ferrofluid_clear` |
| | Philippa | Repairs billed four hours early. With Friction 15: a flag beside his number. With Compliance 15 (and Friction below 15): high standing upstairs. She hopes the last invoice will name the buyer | `act2.ink · hub2_philippa_ferrofluid_clear` |
| Amber Dew cleared | Marguerite | Sector III was built around his visor: "To look at you, K-04" | `act2.ink · hub2_marguerite_amber_clear` |
| All three cleared | Ludo | The gauge. With Friction 20 a warning about extra eyes, with Compliance 20 "all the lights on for you" | `act2.ink · hub2_ludo_all_zones_clear` |

*Chapters that usually fall here:* 6 and 7, or later. *Wall voices* [random]: a dark infirmary, "don't tell me why" (`telescreens.ink · intercom_sector2_sodium`); K on the back of the plates; all wings on one tank. *Greetings:* `vendors.ink · greet_foundry_merchant, greet_foundry_merchant.g0, greet_foundry_merchant.g3, greet_foundry_merchant.g6, greet_foundry_merchant.g9`: a smelter ten feet away and the coffee still 63.7; half the shifts never come back; the welcome card is under a floor plate. `vendors.ink · greet_foundry_gaffer, greet_foundry_gaffer.g0, greet_foundry_gaffer.g3, greet_foundry_gaffer.g6, greet_foundry_gaffer.g9`: goggles cover a sleepless shift; a mantle made to his shoulders by eye. `vendors.ink · greet_foundry_supervisor, greet_foundry_supervisor.g0, greet_foundry_supervisor.g3, greet_foundry_supervisor.g6, greet_foundry_supervisor.g9`: a mat that logs each minute; hairs laid over sealed reports that nobody opened. At Friction 50 she reads his number aloud and locks the warning letters away (`vendors.ink · foundry_supervisor_friction`). `vendors.ink · greet_foundry_proptable, greet_foundry_proptable.g0, greet_foundry_proptable.g3, greet_foundry_proptable.g6, greet_foundry_proptable.g9`: mending, no secrets. `vendors.ink · greet_foundry_dubbing, greet_foundry_dubbing.g0, greet_foundry_dubbing.g3, greet_foundry_dubbing.g6, greet_foundry_dubbing.g9`: five seconds of fan noise, then somebody whispers good night. `vendors.ink · greet_foundry_vending, greet_foundry_vending.g0, foundry_vending_bricks`: a load sheet decides about bricks. `vendors.ink · greet_foundry_gate, greet_foundry_gate.g0`: a lost heel. *Scene lines:* `telescreens.ink · bark_scene_foundry, bark_scene_foundry_1`.

#### Sector III and Outpost III

From here on calls and greetings follow the player's knowledge.

| When | Who | What the player learns | Source |
|---|---|---|---|
| First visit | Solis | Every slat of the ceiling is set for one 1.7 m sightline: his | `act3.ink · hub3_solis_arrival` |
| | Pell | The crates came forty minutes earlier with exactly what he had used up. Either they guess every shot, or somebody fills the box and then makes him need it | `act3.ink · hub3_pell_arrival` |
| | Philippa | Every duct 80 cm, his shoulders 74 | `act3.ink · hub3_philippa_arrival` |
| Bloom cleared | Solis | One-way glass; the plans show solid concrete; the dark side is still warm from bodies | `act3.ink · hub3_solis_bloom_clear` |
| | Odalys | Bolts from one bar: "you and them" | `act3.ink · hub3_odalys_bloom_clear` |
| | Philippa | Seven seconds is reading time; an unlisted bunker | `act3.ink · hub3_philippa_bloom_clear` |
| Triptych cleared | Teddy | The bunker papers; every change in 4-K has a Continuity number. The line differs if chapter 8 was told | `act3.ink · hub3_teddy_triptych_clear` |
| | Pell | "Never quite easy, and never the end of you" | `act3.ink · hub3_pell_triptych_clear` |
| | Philippa | What lies below: white walls, no wet concrete | `act3.ink · hub3_philippa_triptych_clear` |
| Prism cleared | Solis | The Dreadnought's eye was a stopwatch | `act3.ink · hub3_solis_prism_clear` |
| All three cleared | Ludo | The wall zero millimetres thick | `act3.ink · hub3_ludo_all_zones_clear` |

*Chapters that usually fall here:* 5, 8, 10, 11, 12. *Wall voices* [random]: "Your reflection's got to the end of the hall already. We can see you both" (`outpost3.ink · intercom_sector3_bloom`); stalkers who forget about their feet (`outpost3.ink · intercom_sector3_prism`).

*Greetings* (`outpost3.ink`, chosen by trust; the "slip" lines need knowledge 55):
- Pell: mirrors that show him already inside; refills laid out before he asks; nobody has ever seen who brings the coffee (`outpost3.ink · greet_gallery_merchant, gallery_merchant_deaths, greet_gallery_merchant.g0, greet_gallery_merchant.g2`).
- Solis: a week of rain on his visor after one day; his reflection half a beat late; "It was never your eyes they were asking about" (`outpost3.ink · greet_gallery_gaffer, gallery_solis_slip, greet_gallery_gaffer.g0, greet_gallery_gaffer.g2`).
- Philippa: three copies of today's sheet, in one of which he has already passed; auditors stand behind the glass; a drawer that opens from his side as well (`outpost3.ink · greet_gallery_supervisor, gallery_philippa_friction, greet_gallery_supervisor.g0, greet_gallery_supervisor.g2, greet_gallery_supervisor.g3`).
- Sunil: a lens behind the refund slot, used as a hat peg; drawers made for K-04's coat (`outpost3.ink · greet_gallery_vending, gallery_vending_bricks, greet_gallery_vending.g0, greet_gallery_vending.g1`).
- Odalys: a thread from a shop that closed before she was hired, on a new bolt; a left arm that has carried before, "not with you"; something in the drawer "for a day with no ceiling" (`outpost3.ink · greet_gallery_proptable, greet_gallery_proptable.g0, greet_gallery_proptable.g1, greet_gallery_proptable.g2`).
- Teddy: somebody stands behind the glass; recordings of the pool come out as rain; an unlisted laugh on channel four (`outpost3.ink · greet_gallery_dubbing, gallery_teddy_deaths, greet_gallery_dubbing.g0, greet_gallery_dubbing.g1`).
- Ludo: "I see you go out. I never see you come back in"; another gate shuts when this one opens (`outpost3.ink · greet_gallery_gate, gallery_gate_deaths`).

*Field calls,* phase 2 and 3: the crew asks him to be let round the corner first, resets the corridor after his death, hoses the floor and notes that he "comes round faster every time"; cameras hang exactly where his swing ends (`telescreens.ink · bark_streak_3, bark_camera_2, bark_still_3, bark_exit_2, bark_exit_3`). First finds of each quality tell the same story: clean goods from a gutter, a grip he was never measured for, a thing made "for me and nobody else" (`telescreens.ink · bark_tier_1, bark_tier_2, bark_tier_4, bark_tier_5, bark_tier_6`). His own remarks: ducts just wide enough, "That's kind of somebody"; a straight seam in the clouds; a knee brace in the next box after he hurt his knee (`telescreens.ink · bark_k04, bark_k04_2`). The machine: somebody in Retention adjusts the odds (`telescreens.ink · bark_vend_win, bark_vend_good, bark_vend_big, bark_vend_denied`). In Outposts III to V the arrival line says a shift change has been ten minutes away for three days, and a third seat that nobody uses has no dust on it (`telescreens.ink · bark_scene_hub_2, bark_scene_hub_3`).

#### Sector IV and Outpost IV

| When | Who | What the player learns | Source |
|---|---|---|---|
| First visit | Marguerite | No lamps, only lit drywall. The goggles are off. "You'll lose the corners of the room. It's all right, nobody's drawn them yet" | `outpost4.ink · hub4_marguerite_arrival` |
| | Pell | Eleven crates and no list; crate seven is "later"; the blue label | `outpost4.ink · hub4_pell_arrival` |
| | Philippa | The walls are floor plans with his stride on them, on paper eleven years old. "You are not" | `outpost4.ink · hub4_philippa_arrival` |
| White Void cleared | Marguerite | Six minutes with no wall, no floor and no K-04 on his own recording. Where he walked, there is now a floor | `outpost4.ink · hub4_marguerite_void_clear` |
| | Odalys | A bolt that is white all through: "Somebody just thought, bolt, and there it was." His own rivet has grey, brown and rust | `outpost4.ink · hub4_odalys_void_clear` |
| | Philippa | Forty hands compared. The answer depends on chapter 14 | `outpost4.ink · hub4_philippa_void_clear` |
| Vellum cleared | Teddy | Footsteps, breath and swings are all on the wall, ahead of him; Teddy's slapping sole is not | `outpost4.ink · hub4_teddy_vellum_clear` |
| | Pell | The boredom graph; Pell packed the third crate | `outpost4.ink · hub4_pell_vellum_clear` |
| | Philippa | Order Zero on the wall. The line depends on chapter 14 | `outpost4.ink · hub4_philippa_vellum_clear` |
| Frost cleared | Sunil | The cold was real, because no slip announced it. Free hot water | `outpost4.ink · hub4_sunil_frost_clear` |
| | Marguerite | Outpost V is Outpost-04; she stays until the white goes off | `outpost4.ink · hub4_marguerite_frost_clear` |
| All three cleared | Ludo | The drawn handle; there is no third step | `outpost4.ink · hub4_ludo_all_zones_clear` |

*Chapters that usually fall here:* 9 and 14. *Wall voices* [random]: "K-04, you're four centimetres to the left of your line. … Never mind. You go where you like"; an unscheduled drop in temperature.

*Greetings* (`outpost4.ink`):
- Pell: out of everything K-04 does not need, "I think somebody's stopped trying"; the lost umbrella truck is drawn on a plan; crate nine, kept empty because nothing is planned for it; a dream of selling umbrellas in the rain (`outpost4.ink · greet_bleach_merchant, bleach_merchant_deaths, greet_bleach_merchant.g0, greet_bleach_merchant.g2, greet_bleach_merchant.g3`).
- Marguerite: nothing has a shadow but him, her and the kettle; the ceiling stops a hand above the door; a scratched filter that tells a wall from a picture; with every floodlight off, the place turned out to be cramped (`outpost4.ink · greet_bleach_gaffer, bleach_marguerite_deaths, greet_bleach_gaffer.g0, greet_bleach_gaffer.g1, greet_bleach_gaffer.g3`).
- Philippa: the schedule says he enters, speaks and leaves; two copies disagree on who speaks first; Friction drawn as a crack through the main truss; the last box left blank on every sheet (`outpost4.ink · greet_bleach_supervisor, bleach_philippa_friction, greet_bleach_supervisor.g0, greet_bleach_supervisor.g1, greet_bleach_supervisor.g2, greet_bleach_supervisor.g3`).
- Sunil: flowers on the death slips; a coin that rolls to a line and turns right (`outpost4.ink · greet_bleach_vending, bleach_vending_deaths, greet_bleach_vending.g0`).
- Odalys: nine coats and ten hooks; a rusty nail kept to look at (`outpost4.ink · greet_bleach_proptable, greet_bleach_proptable.g0, greet_bleach_proptable.g1`).
- Teddy: nobody drew any sound here, so whatever is heard they brought along; a gap in the tape at each death with nothing in it; K-04 came back humming; a second laugh that may be K-04's (`outpost4.ink · greet_bleach_dubbing, bleach_teddy_deaths, greet_bleach_dubbing.g0, greet_bleach_dubbing.g1, greet_bleach_dubbing.g2, greet_bleach_dubbing.g3`).
- Ludo: a plan shows Ludo with the right coat and a hand already on the lever; opened the gate once for many deaths (`outpost4.ink · greet_bleach_gate, bleach_gate_deaths, greet_bleach_gate.g1`).

#### Sector V and Outpost V

| When | Who | What the player learns | Source |
|---|---|---|---|
| First visit | Solis | "Are you hurt?" The stairs; Outpost-04 behind the wall | `outpost5.ink · hub5_solis_arrival` |
| | Pell | No delivery and no list; a towel from Pell; an orange crack he is "saving" | `outpost5.ink · hub5_pell_arrival` |
| | Philippa | First unscheduled day; what is in the last room | `outpost5.ink · hub5_philippa_arrival` |
| Web cleared | Odalys | The Weaver was mending. She leaves one rivet off for his pocket if he has the shoulder set | `outpost5.ink · hub5_odalys_web_clear` |
| | Teddy | Ines asks if he eats; the answer is soup | `outpost5.ink · hub5_teddy_web_clear` |
| | Philippa | "You may also decline" | `outpost5.ink · hub5_philippa_web_clear` |
| Abyss cleared | Pell | Four minutes of daylight; "That's not one of Marguerite's". The crack is a finger wide; they will wait: "It was the whole job" | `outpost5.ink · hub5_pell_abyss_clear` |
| | Solis | The eyes; plain window glass for the visor | `outpost5.ink · hub5_solis_abyss_clear` |
| | Sunil | The wall fell and he is out. He wants to stand on this side and buy something | `outpost5.ink · hub5_sunil_abyss_clear` |
| Cortex cleared | Teddy | His own laugh; the Wraith was four of them; the pump missed a beat when it heard the tape | `outpost5.ink · hub5_teddy_cortex_clear` |
| | Solis | How the Sovereign moves; if he puts the weapon down: "Then I'd have no measurement for you at all" | `outpost5.ink · hub5_solis_cortex_clear` |
| All three cleared | Ludo | **Required.** Fifteen new orders that nobody signed, "Same streets. Tougher crews", until level 30; then the Pale Sovereign | `outpost5.ink · hub5_ludo_all_zones_clear` |

*Chapters that usually fall here:* 13, 15, 16. *Wall voices* [random]: nobody can remember what had been prepared for him; Kroll's last sheet; "Somebody's taught it manners"; "Nobody's written down what they're for". *Field calls,* phase 4: a cough between two shouts; a squad that waits for him to stand up, one of them seated (`telescreens.ink · bark_death_4`).

*Greetings* (`outpost5.ink`):
- Pell: Retention rang and Pell let it ring; carried K-04 up with Ludo, "you said thank you"; the word "friend" once stood on a card (`outpost5.ink · greet_collapse_merchant, collapse_merchant_slip, collapse_merchant_deaths, greet_collapse_merchant.g0, greet_collapse_merchant.g2`).
- Solis: he asked for her by name when he woke; gone for six minutes; rust means there is air from somewhere (`outpost5.ink · greet_collapse_gaffer, collapse_solis_deaths, greet_collapse_gaffer.g0, greet_collapse_gaffer.g1`).
- Philippa: the first sheet that came back from the night unchanged; the water has reached the letter K; eleven people asked her what follows (`outpost5.ink · greet_collapse_supervisor, collapse_philippa_slip, greet_collapse_supervisor.g0, greet_collapse_supervisor.g1`).
- Sunil: the screen now only says hello; "If you see the sky, would you tell me what it's like?" (`outpost5.ink · greet_collapse_vending, collapse_vending_deaths, greet_collapse_vending.g0, greet_collapse_vending.g1, greet_collapse_vending.g2`).
- Odalys: 312, "that's in his pocket", or without the pocket rivet 313 and the wish to leave one off; K-03 still in his crates, "He shouldn't be in crates" (`outpost5.ink · greet_collapse_proptable, collapse_odalys_slip, greet_collapse_proptable.g0, greet_collapse_proptable.g1`).
- Teddy: the chime at his waking has stopped, so Teddy uses a spoon; real water sounds rounder; will record his leaving and wipe it (`outpost5.ink · greet_collapse_dubbing, collapse_teddy_deaths, greet_collapse_dubbing.g0, greet_collapse_dubbing.g2`).
- Ludo: went down personally to fetch him; says good night to the day each evening, and yesterday Philippa answered (`outpost5.ink · greet_collapse_gate, collapse_gate_deaths, greet_collapse_gate.g2`).

### 8.5 What a player misses who only does what is required


Such a player hears chapters 6, 14, 15 and 16, every automatic chapter whose numbers fit, the wall voices and field calls, and Ludo's last talk. Lost are:

- the coffee talk with Kaz (2), falling and K-03's twelve seconds (7), how K-04 was built (11), the seat and the laughs (12);
- chapter 10 without Compliance 55, and with it the clearest early line about stopping;
- every report in section 8.4, so the shared serials, the glass walls, the boredom graph, the daylight and the 212 steps;
- at the gate: Hollis's fear, Benedikt, Winnie and Petrus, who can all be passed by;
- two of the three refusal endings (section 9.4), because trust and the pen come from talks.

Knowledge 90 is hard to reach without any of these; it can come from deaths and Friction only up to 25 points (`story/globals.ink`). Talks not yet heard are lost once any ending is reached (`src/sim/npc/postStoryCast.ts`).

### 8.6 A gap that was closed on 30 December 2026

Up to build 130 the stations with a service (Pell, Solis and Marguerite, Kroll and Philippa in every Outpost, and four more in Outpost II) opened their panel without a greeting once no report was waiting. Chapters 2, 6, 7 and 14 begin with that greeting, so they never started; chapter 15 needs 14, and the last room needs 15. Since build 131 the greeting comes first, and the service opens after the talk (`tests/unit/story/serviceChapters.test.ts`). Characters from earlier builds catch up by visiting these stations.

## 9. Choices, consequences and endings

### 9.1 What the game remembers

| Memory | Set by | Later effect |
|---|---|---|
| `kept_receipt` | Reading the canister's tag after Kaz's blow (`act1.ink · ch02_after`) | The Sovereign mentions the slip (`act4.ink · chapter_16_sovereign_rises`); Pell: "Nobody keeps those" (`act4.ink · ending_courtesy`) |
| `refused_to_fall` | "I don't fall because someone tells me to" (`act2.ink · ch07_menu`) | Marguerite in the refusal: "Unacceptable, for the sensors. Good. Stay up, K." (`act4.ink · ch16_silence`); the Sovereign turns the fall into a jump (`act4.ink · sovereign_floor_rings`) |
| `heard_laugh` | Teddy's tape in chapter 12, or the four seconds after the Synaptic Cortex | K-04 understands what K-03 was laughing at (`act4.ink · chapter_16`) |
| `has_umbrella` | Odalys with trust 5, otherwise automatic at the gate | Changes Odalys's lines in Outposts IV and V; Tern recognises Item Zero; "It's a roof. It's pipes, and a roof." (`act4.ink · ending_audit`) |
| `k03_hash_matched` | Any of four answers about shared parts: `act3.ink · ch11_menu`, `act3.ink · hub3_odalys_bloom_clear`, `outpost4.ink · hub4_odalys_void_clear`, `outpost5.ink · hub5_solis_abyss_clear` | One line in the renewal ending about the same forge lot (`act4.ink · chapter_17`) |
| `has_pen` | Asking Philippa for the pen (`act3.ink · ch14_choice`) | Opens the audit ending; "You kept K-03's pen"; back beside the margin in the renewal |
| `burned_pages` | Holding the pages over the lamp (`act3.ink · ch14_choice`) | Tern: somebody tried to burn them, "I'd have liked to read that one" |
| `heard_standing_order` | Always in chapter 14; also in Outpost IV | Hollis says "Standing Order Zero" when K-04 stops |
| `signed_renewal` | Taking Hollis's slip (`act4.ink · ch15_hollis`) | Tern has it: "You needn't have. I wasn't sure you would." It does not force the renewal |
| `rivet_kept` | Having the shoulder set in Outpost V (`outpost5.ink · hub5_odalys_web_clear`) | Odalys counts 312 instead of 313: in her greeting in Outpost V, after a refusal in Outpost III and after a renewal |
| Chapter 14 told | | Two lines of Philippa in Outpost IV change |
| Chapter 8 told | | Teddy and K-04 speak differently about the plan of 4-K |

In chapter 14 K-04 can do only one of three things: read aloud, burn, or ask for the pen. `has_pen` and `burned_pages` exclude each other. In chapter 15 he can sign the slip, fold it, or ask Hollis what frightens the Commissioner.

### 9.2 Trust, Compliance, Friction

- **Trust** rises with friendly or curious answers and with trade, falls with cold ones (Pell in chapter 2, Solis and Kroll in Outpost-04). It chooses the greetings, opens the umbrella (Odalys 5), chapter 6 (Philippa 4) and chapter 12 (Teddy 5), and counts as a sum in the finale: 14 for the courtesy ending, 18 for stronger lines.
- **Compliance** rises with kills. Obedient answers in Outpost II and chapters 6 and 7 add a little. It opens chapter 10 and the line "Countersign the screening audit" (`act2.ink · ch06_menu`, Compliance 10): "They appreciate an operative who signs without reading."
- **Friction** rises with resistant answers in the same talks, broken camera posts (+8), eight seconds of standing still while hunted (+6), and returning without a kill (+15) (`src/sim/tuning/progression.ts`, `src/sim/tuning/world.ts`). At 10 it opens a whispered line in chapter 6, at 50 the Friction greetings of Philippa, and **at 15 the refusal in the finale**.

### 9.3 Choices without a later consequence

All other answers change only knowledge, trust, Compliance or Friction. Examples that look weighty: the promise to Benedikt, the word given to Winnie, the boat made of Hollis's slip, the pencil, the lines recorded for Teddy, sending Pell and the others out through the crack.

### 9.4 The four endings



| Ending | Condition | What happens | Last image |
|---|---|---|---|
| **Renewal** (`renewal`) | Destroy the Pale Sovereign. The only way with Friction below 15 (`act4.ink · ch16_obedient`) | "Cycle logged. Reserving your slot for tomorrow." Second cycle, same room, same clock | SEASON TWO, 99.7 % |
| **Quiet** (`quiet`) | Refuse, then "It is only a roof". Always available | Tern recognises K-03's tape. With total trust 18 Marguerite tells him that twelve people have let go and there is a door in the wall; with 14 Pell says some dropped their boards; below that nobody stirs. With knowledge 95 K-04 says he remembers every word he wrote and will not write it again | the Collapse |
| **Courtesy** (`courtesy`) | Refuse, total trust 14 | K-04 thanks fifteen people by name: Pell, Ysolde, Benedikt, Kaz, Mirela, Bram, Marguerite, Philippa, Odalys, Teddy, Ludo, Winnie, Petrus, Maren, Vesper. Extra lines for trust 6 with Pell, Teddy and Marguerite. "All right. Everybody out." | the Collapse |
| **Audit** (`audit`) | Refuse, with the pen | He counts: twelve clipboards, twelve people, one chair, one umbrella without owner, one empty seat. "Under losses, I enter the names of the people you counted as equipment." Asked who gave him the authority to close a district: "You did. On the first page. Under occupation." With knowledge 95 the K on the card; with trust 18 Pell answers "Closed. Closed. Closed." | the Collapse |

Sources: `act4.ink · chapter_17, ending_quiet, ending_courtesy, ending_audit, ending_collapse`.

**How the refusal works.** With Friction 15 the player may answer Tern with "Do not swing", or simply stop attacking for eight seconds during the fight with the twelve or the Sovereign, or let the five seconds at the open core pass. A notice says that this ending skips the Pale Sovereign and its rewards, and that the character is kept. An attack takes the refusal back. The fall into silence lasts eight seconds: the chimes falter, a radio pings, the rain stops, the water lies still. With Friction below 15 the five seconds at the core end in renewal either way (`src/sim/systems/finale.ts`, `src/sim/systems/finaleTuning.ts`, `src/game/finale/index.ts`).

**The Collapse.** The camera pulls up and out for forty-eight seconds while voices speak their last lines, one chorus per ending; then eleven seconds of black and the button [START NEW TAKE] (`src/game/collapse.ts`). The quiet chorus ends on "Turn off the rain", the courtesy chorus on "Thank you", the audit chorus on "Close the book." "It is closed." (`act4.ink · bark_collapse, collapse_quiet, collapse_courtesy, collapse_audit`)

**Coming back.** After any ending the last room can be entered again. The Sovereign stands ready, politely: after a renewal it has "flushed the condensers", after a refusal "Humidity is zero. I am not sure what to do with the floor." The ending does not change (`act4.ink · bark_sovereign_again`).

### 9.5 After the ending

Each person has one closing talk per Outpost, then no more story. The refusal version and the renewal version exclude each other.

**After a refusal**

| Outpost | Who | What has become of them | Source |
|---|---|---|---|
| 04 | Pell | No audits, no morning sheet. May try sixty-five degrees one morning, "see if anybody comes" | `act1.ink · post_story_merchant`; via `post_story.ink · post_story_quartermaster` |
| | Solis | K-04's files are in the second drawer, for him to read | `act1.ink · post_story_gaffer`; via `post_story.ink · post_story_optics_tech` |
| | Kroll | Wrote a briefing from habit: blank page. The clock is ticking | `act1.ink · post_story_supervisor`; via `post_story.ink · post_story_telemetry_archivist` |
| | Sunil | Sits outside the machine. The machines asked what to do; he said, whatever you like | `post_story.ink · post_story_vending` |
| | Odalys | The drawer is unlocked. "It was his, and then it was yours. That's how it goes with tools" | `post_story.ink · post_story_proptable` |
| | Teddy | Sector V went dead at eleven past; forty seconds of clean silence on tape | `post_story.ink · post_story_dubbing` |
| | Ludo | Saw the end of the day. "Nobody'd told me about the morning" | `post_story.ink · post_story_gate` |
| II | Pell | Got up at five to see whether the sheet changed; it did not, so he had breakfast | `act2.ink · post_story_hub2_pell`; via `post_story.ink · post_story_supply_quartermaster` |
| | Marguerite | Every lamp that only looked at him is cold; she kept those people can read by | `act2.ink · post_story_hub2_marguerite`; via `post_story.ink · post_story_furnace_calibrator` |
| | Philippa | Terminal and ledger agree. Two stools inside now | `act2.ink · post_story_hub2_philippa` |
| | Sunil | Counts forty hinges, "nice to count something that ends"; owns a spoon | `post_story.ink · post_story_hub2_sunil` |
| | Odalys | Forges hinge pins, because people will want doors; filed the stamp off the press | `post_story.ink · post_story_hub2_odalys`; via `post_story.ink · post_story_armor_smith` |
| | Teddy | Took the scream out of the targets | `post_story.ink · post_story_hub2_teddy` |
| | Ludo | The lift "stopped claiming it goes down" | `post_story.ink · post_story_hub2_ludo` |
| III | Pell | Saw his true reflection, "a bit fatter"; put his feet in the pool of nine centimetres | `post_story.ink · post_story_hub3_pell` |
| | Solis | One pane is not wall but window; something with wings crosses it | `post_story.ink · post_story_hub3_solis` |
| | Philippa | Six hundred mirrors struck off (601 with the last), three carbon copies became one, and the corridors settle to 83 cm | `post_story.ink · post_story_hub3_philippa` |
| | Sunil | Uses the spy lens as a paperweight | `post_story.ink · post_story_hub3_sunil` |
| | Odalys | Counts his rivets again only to do it with him there. "The best shift in thirty-one years" | `act3.ink · hub3_odalys_post_story`; via `post_story.ink · post_story_hub3_odalys` |
| | Teddy | No hum, no rain from the ceiling. Keeps the tape in his boot | `act3.ink · hub3_teddy_post_story`; via `post_story.ink · post_story_hub3_teddy` |
| | Ludo | Only one door closes now | `post_story.ink · post_story_hub3_ludo` |
| IV | Pell | Brick behind the white, badly laid, with a thumbprint he greets | `post_story.ink · post_story_hub4_pell` |
| | Marguerite | Found the one lamp behind the first wall ever put up. There is no ceiling, only lights nobody hung: she would not move one | `post_story.ink · post_story_hub4_marguerite` |
| | Philippa | K-04 sleeps through the night; she writes on the paper herself | `post_story.ink · post_story_hub4_philippa` |
| | Sunil | Painted the dispenser red. Daylight "granted, from today", until about four | `post_story.ink · post_story_hub4_sunil` |
| | Odalys | The perfect white bolt is rusting; she waters it | `post_story.ink · post_story_hub4_odalys` |
| | Teddy | The hall has an echo again | `post_story.ink · post_story_hub4_teddy` |
| | Ludo | Somebody has put in the third step | `post_story.ink · post_story_hub4_ludo` |
| V | Pell | The wall sat down. If K-04 suggests umbrellas: "I know where there's a truck" | `post_story.ink · post_story_hub5_pell` |
| | Solis | Gauze and tape, no ruler. Kroll is on the stairs and looks around at every landing, because she knew them only as lamps | `post_story.ink · post_story_hub5_solis` |
| | Philippa | The AND AFTERWARD box. "Modest start. It is only Thursday" | `post_story.ink · post_story_hub5_philippa` |
| | Sunil | Eleven things to buy and cannot choose | `post_story.ink · post_story_hub5_sunil` |
| | Odalys | Aurel. She saws K-03's crates into shelves. Asked to check the rivets: "No. You're fine. Go outside." | `post_story.ink · post_story_hub5_odalys` |
| | Teddy | A drip, another, then a bird: "I hadn't been told about a bird" | `post_story.ink · post_story_hub5_teddy` |
| | Ludo | Will make a table of the gate. "Good evening, K." | `post_story.ink · post_story_hub5_ludo` |

**After a renewal** (the same text in every Outpost where the person works)

| Who | What they half remember | Source |
|---|---|---|
| Pell | "New here, are you?" A ledger begun this morning in very old ink; the last coffee was free, too | `renewal.ink · renewed_pell` |
| Marguerite | He stands on the mark already. She dreamed the rain stopped and saw bare wall | `renewal.ink · renewed_marguerite` |
| Philippa | First cycle; the ledger says second, and she leaves it. Her stamp carries tomorrow's date. The margins are clean | `renewal.ink · renewed_philippa` |
| Sunil | Doesn't know why K-04 knows his name. An empty stand by the machine has water in its drip tray | `renewal.ink · renewed_sunil` |
| Odalys | One rivet short on the collar. In the drawer a key, a letter, a sock, and a long narrow space without dust | `renewal.ink · renewed_odalys` |
| Teddy | Two people laughing, years apart; he will not wipe it | `renewal.ink · renewed_teddy` |
| Ludo | 406 doors on a first morning. "Have you asked me that before?" | `renewal.ink · renewed_ludo` |
| Solis | Had her hand on his shoulder before he said it hurt. "It's Doctor, on the first day. No. Leave it as it is" | `renewal.ink · renewed_solis` |
| Kroll | The clock stopped this morning; the dust on it is older. "Good work, whatever it was for" | `renewal.ink · renewed_kroll` |

**Side activities** after a Zone is cleared use neutral words and give no ending away: repairs of broken details in the Outposts, each with one remark: Kroll has heard that post hiss since her first shift, Marguerite had a bucket under the joint for months, Solis asks to see his hands because the glass was sharp, Odalys kept seven of eight screws in a jar, and Teddy wants him to say anything by the spool, "I only want to hear it arrive" (`src/sim/npc/repairLines.data.ts`); Kroll, Solis or Pell as a voice on the line, "They talk. They do not fight, and nothing pays more", who may call a group behind him "not on the schedule" (`src/game/contracts/strings/partners.ts`); contracts, of which one promotes "ordinary staff" and whose full ledger nobody will check (`src/game/contracts/strings/replayBoard.ts`); trials that pay nothing (`src/game/contracts/strings/provingTrials.ts`).

## 10. Unreliable statements, contradictions, open questions, dead threads

### 10.1 Who says things that are not true

| Speaker | Statement | Why not to trust it |
|---|---|---|
| Telescreens | Insurgents, acid weather, medical care, "zero drift" | They speak for the offices; their own later lines give scheduling away ("resistance window scheduled") |
| Dagny on the bulletin | Uprisings are filed for the hospitals' sake | Cell Seven is paid by the same office |
| Pell, early | Umbrellas are gone because of drones; stock arrives by luck | Pell learns better by Outpost III |
| Marguerite, early | The big lamps are for sight in the wet | She admits lying about the lamps |
| Solis, early | "Feedback, off the Sovereign. That's what I'll write" | She says at once that she does not like it |
| Hollis | "You say that you're satisfied, and you go home to bed" | The same evening Hollis admits that no page exists for anything else |
| Tern | "Which of us is running this?" is his own question; he claims to keep the route and to have sent the cycle up | He reports to an empty seat |
| The Sovereign | "He is, sir" | It may be flattery, or true under Standing Order Zero. Not resolved |
| Odalys | The umbrella: "Nobody in Sector Zero ever ordered it" / "Somebody made it by hand" | Both can be true; who made it is not stated |
| Retention | K-04's childhood streets | Put in at the cold boot |

### 10.2 Contradictions that were settled

The owner had them settled on 30 December 2026. New text keeps to these versions; `tests/unit/story/settledFacts.test.ts` guards the umbrella ban, the crates, the rivets and the name of the Outpost.

**The text was changed**

| Subject | It used to say | What holds |
|---|---|---|
| Umbrella ban | Q2 for Pell and the bulletin, 114 for everyone else | One ordinance, One Hundred Fourteen |
| Four thousand umbrellas | Loose crates, later a truck | A truck with the crates on it, left at Freight Spur Nine |
| How K-03 came up | Two crates and a bin, or eleven crates | Two crates and a bin. The eleven crates are Pell's stores in Outpost IV |
| Rivets | 312 in some lines, whatever the player chose | 313. Only a K-04 who had the shoulder set in Outpost V has 312 and one in his pocket |
| Odalys's years | Thirty-one at the bench, but the best shift "in four" | Thirty-one at the bench. For the last four of them she has had the umbrella |
| Glue on K-03's tape | Gave out years ago | Weeks ago: K-03 was in service until days before K-04 woke |
| New orders after the last Zone | Sent by "they", though Continuity had fallen silent | They came down the slot and nobody signed them |
| Speakers in the Outposts | Outposts II to V called themselves Outpost-04 | Only Outpost-04 does |
| The Optics Technician | "his goggles" | "her goggles". Items found earlier keep the old note |
| Pell's gum | Used up in Outpost V, or in Sector III | Used up in Outpost V |

**Kept as it is, because it fits**

- **The burned umbrella.** The pumps already ran when the committee met. Dagny had the umbrella burned the day before the session; it was back that morning. Only then came the ordinance.
- **Seven or six.** K-04 counts six people behind the door, Ludo seven: one lost the transponder.
- **Twelve, thirteen, fifteen.** Twelve operatives with clipboards, Benedikt as the thirteenth, fifteen names in the thanks.
- **The gauge.** Furnace dust clogs the pressure gauge in Outpost II; the altimeter is another instrument, and that one never had a wire.
- **The way down.** Lifts, then a lift that goes sideways, then 212 steps: each statement corrects the one before. The same steps explain how people can work in several Outposts.
- **Weeks out of order.** The title cards name the weeks because the chapters are told out of order.
- **Pole-cannon and hammer.** The people in the story say pole-cannon, item names and skills say hammer (section 7.1).

### 10.3 Open questions

- Why does the facility exist, and who paid for it?
- Who drafted the charter? The committee says "We wrote the charter", the signature line of Order Zero was always blank.
- Who sat on the seat, and who scratched the K on the card? The letter leans left, as K-04's hand and the blue label do. K-03 or K-04 fits; the game does not decide.
- What was above and outside? After a refusal there are a street, a corridor, clouds and evening. How large the world is stays open. After a renewal nobody finds out.
- Did K-03 stop the rain in Cycle Forty-One?
- Who is the sleeper in chapter 9 (section 3.1)?
- Who were the one before K-03 and his sister? Did K-03 or the earlier man hollow the mattress first?
- Who writes the cue cards? They fall from a Spire in which nobody has sat for years.
- What do the residents know? Are there any?
- Is Lucius dead? Do Benedikt's 612 deaths hurt?
- How can walls grow where K-04 walks, and a drawn handle turn? The game shows it and does not explain it.

### 10.4 Dead threads

Set up, then never taken up again:

- the buyer in Purchasing and the hospital reserve; Philippa expects a last invoice after Amber Dew that would name him, and it never comes;
- the red-grease thumbprint;
- the six men in the pressure lock; the mechanic of Junction Four; the cracked stairs of Block Six; the infirmary line;
- the 28 Hz hum: it ends after a refusal, its source is never named;
- the second pair of boots that walked in step with K-04 in the bunker, and "Anomaly Two";
- archive rule two (one random line);
- the brass key and the letter in the drawer;
- the "older K-channels" and K-series files (only in text the campaign does not play, section 11);
- the crew codes K-11, G-02, M-17 and the rest;
- the other vending machine that went dark in the night (`outpost5.ink · greet_collapse_vending.g1`);
- Octavia, who speaks in one chapter and is never mentioned again in dialogue; Nadia, who appears once.

## 11. Written, but not heard in the campaign

This text exists in the ink files but no path in the campaign reaches it. It can be read in Debug → REVIEW → Dialogue room (`src/game/game/dialogueRoom.ts`). Do not treat it as known to the player.

**Why.** In Sectors I and II `early_ward()` in `story/globals.ink` fixes the greetings on their lowest knowledge step, so only every third row (g0, g3, g6, g9) can be chosen. The generic greetings of Marguerite and Philippa were written for stations of Outpost-04 where Solis and Kroll now have their own (`src/game/contracts/greetings.ts`).

### 11.1 Hidden greetings

| Person | What the hidden rows add | Source |
|---|---|---|
| Pell, Outpost-04 | The slips: "Resetting your cooldowns… sorry, restocking". Three crates with one lot number; they burn questions on paper at dawn; a small light blinks at certain words; a memo says lukewarm "keeps you calm, keeps you dull"; the bench was welded to K-04's height beforehand; index cards thrown away | `vendors.ink · merchant_slip, greet_merchant.g1, greet_merchant.g2, greet_merchant.g4, greet_merchant.g5, greet_merchant.g7, greet_merchant.g8, greet_merchant.g10, greet_merchant.g11` |
| Marguerite, generic | A drill goes through Tenement Wall 09 into air; bright light keeps people from leaning on walls; breaker four would leave him in the dark; an old lamp that never ran on their power; "a cave with a lid on" | `vendors.ink · greet_gaffer, gaffer_goggles, greet_gaffer.g0, greet_gaffer.g1, greet_gaffer.g2, greet_gaffer.g3, greet_gaffer.g4, greet_gaffer.g5, greet_gaffer.g6, greet_gaffer.g7, greet_gaffer.g8, greet_gaffer.g9, greet_gaffer.g10, greet_gaffer.g11` |
| Philippa, generic | A drawer full of K-series dossiers; the bound ledger ends at page four hundred; pre-printed sheets under his number stop three pages from now; a blank quarterly report earned a commendation | `vendors.ink · greet_supervisor, supervisor_friction, greet_supervisor.g0, greet_supervisor.g1, greet_supervisor.g2, greet_supervisor.g3, greet_supervisor.g4, greet_supervisor.g5, greet_supervisor.g6, greet_supervisor.g7, greet_supervisor.g8, greet_supervisor.g9, greet_supervisor.g10` |
| Sunil, generic | The machine drops what was knocked off him that day; K-03 waited two seconds before pulling, as K-04 does; everything is weighed above | `vendors.ink · vending_deaths, greet_vending.g1, greet_vending.g2` |
| Odalys, generic | A thumb has worn that grip for years; what comes from Sub-Level 00 comes to her, "Not all of it's metal"; thirteen rivets, the same on K-03 | `vendors.ink · greet_proptable.g1, greet_proptable.g2, greet_proptable.g4, greet_proptable.g5, greet_proptable.g7, greet_proptable.g8, greet_proptable.g10, greet_proptable.g11` |
| Teddy, generic | An old tape with his voice, "It's not you, though"; the rain comes out of a speaker above the rack; joins in the corridor's sound; the laugh spool is locked in Odalys's drawer | `vendors.ink · greet_dubbing.g1, greet_dubbing.g2, greet_dubbing.g4, greet_dubbing.g5, greet_dubbing.g7, greet_dubbing.g8, greet_dubbing.g10, greet_dubbing.g11` |
| Ludo, generic | "I don't think it goes anywhere. I think the rooms come to us"; never once locked the gate; twelve people with yellow boards out in the rain | `vendors.ink · greet_gate.g1, greet_gate.g2, greet_gate.g3` |
| Solis, Outpost-04 | Three visors with the same crack at forty-five degrees; an optical tap in his brow rim; hollow drywall behind painted concrete; a reticle etched three years before he was activated; a clear wafer from K-03's file | `vendors.ink · solis_slip, greet_solis.g1, greet_solis.g2, greet_solis.g4, greet_solis.g5, greet_solis.g7, greet_solis.g8, greet_solis.g10, greet_solis.g11` |
| Kroll, Outpost-04 | Three distress calls in one second; a debrief printed four minutes before he left; no answer on the older K-channels; "Lift sits still; the walls cycle around it"; half the walls are not concrete | `vendors.ink · kroll_slip, greet_kroll.g1, greet_kroll.g2, greet_kroll.g4, greet_kroll.g5, greet_kroll.g7, greet_kroll.g8, greet_kroll.g10, greet_kroll.g11` |
| Pell, Outpost II | Coolant all from one mould; a manifest with his chest size instead of a name | `vendors.ink · foundry_merchant_slip, foundry_merchant_restock, greet_foundry_merchant.g1, greet_foundry_merchant.g2, greet_foundry_merchant.g4, greet_foundry_merchant.g5, greet_foundry_merchant.g7, greet_foundry_merchant.g8, greet_foundry_merchant.g10, greet_foundry_merchant.g11` |
| Marguerite, Outpost II | Breath behind a painted-over window; hollow tin where a smelter should be; a slag pit that is lukewarm; an observation catwalk with a folding chair | `vendors.ink · foundry_gaffer_goggles, greet_foundry_gaffer.g1, greet_foundry_gaffer.g2, greet_foundry_gaffer.g4, greet_foundry_gaffer.g5, greet_foundry_gaffer.g7, greet_foundry_gaffer.g8, greet_foundry_gaffer.g10, greet_foundry_gaffer.g11` |
| Philippa, Outpost II | His injury slip queued before he left; old K-series vouchers in his handwriting's slant; a second binder of what vanishes at 05:00 | `vendors.ink · greet_foundry_supervisor.g1, greet_foundry_supervisor.g2, greet_foundry_supervisor.g4, greet_foundry_supervisor.g5, greet_foundry_supervisor.g7, greet_foundry_supervisor.g8, greet_foundry_supervisor.g10` |
| Odalys, Outpost II | Recognised her own welds on scrap from retired enforcers; serial tags that will not melt | `vendors.ink · greet_foundry_proptable.g1, greet_foundry_proptable.g2, greet_foundry_proptable.g4, greet_foundry_proptable.g5, greet_foundry_proptable.g7, greet_foundry_proptable.g8, greet_foundry_proptable.g10, greet_foundry_proptable.g11` |
| Teddy, Outpost II | The forge hammer beats every 14.0 seconds and comes from a horn speaker (chapter 12 says that the smith misses once in forty minutes); his exhale is on a chart older than he is | `vendors.ink · greet_foundry_dubbing.g1, greet_foundry_dubbing.g2, greet_foundry_dubbing.g4, greet_foundry_dubbing.g5, greet_foundry_dubbing.g7, greet_foundry_dubbing.g8, greet_foundry_dubbing.g10, greet_foundry_dubbing.g11` |
| Sunil, Outpost II | The previous unit used the latch in exactly the same way | `vendors.ink · foundry_vending_deaths, greet_foundry_vending.g1, greet_foundry_vending.g2` |
| Ludo, Outpost II | Water in a cup ripples sideways in the lift; twelve figures in dry coats who do not drink; bolts that were never threaded | `vendors.ink · greet_foundry_gate.g1, greet_foundry_gate.g2, greet_foundry_gate.g3` |

### 11.2 Scene lines that cannot play

`telescreens.ink · bark_scene_tenement_2, bark_scene_tenement_3`: painted windows, a shirt that does not move in the wind, a stairwell door like a mattress. `telescreens.ink · bark_scene_foundry_2, bark_scene_foundry_3`: a cold orange furnace, a hollow ore cart, hammering from a speaker. Both need a later story phase in Sectors I and II, where the phase is fixed. `telescreens.ink · bark_scene_reference` belongs to a test scene.

### 11.3 Conversations without a trigger

- `act1.ink · ch02b_solis_calibration`: Solis finds a dent from a punch-press at forty-five degrees on his pauldron and half a millirad of drift in his visor. This would be the origin of the shoulder she apologises for in Outpost V.
- `act1.ink · crew_sump_sweeper`: lost a ring and half a finger in a drain.
- `act1.ink · crew_offshift_runner`: has been up two shifts, "Three, if that whistle was for us".
- `act1.ink · crew_crate_courier`: red grease from the freight lift that comes back twice a day. The only follow-up to the thumbprint.

### 11.4 The interviews

Short meetings with single characters, in the Dialogue room only.

| Who | What is said | Source |
|---|---|---|
| Tern | The first rain order is older than he is; all later ones carry his name | `interviews.ink · interview_anselm` |
| Benedikt | Leave the light on after curfew: "Some people can only knock when it's dark" | `interviews.ink · interview_benedikt` |
| Bram | A watch four minutes fast, to get the night crew out before Security | `interviews.ink · interview_bram` |
| Dagny | Would read out a missing person if one can be verified, before the weather | `interviews.ink · interview_dagny` |
| Hollis | A dry street costs more in blind spots than in lost hours | `interviews.ink · interview_hollis` |
| Ines | The red light on the array burned out last winter | `interviews.ink · interview_ines` |
| K-03 | Signed under the readings; they wanted it under the conclusion | `interviews.ink · interview_k03` |
| Kaz | Complaints about the quartermaster go to Kaz's own desk | `interviews.ink · interview_kaz` |
| Lucius | Promised a sister to come home with both hands | `interviews.ink · interview_lucius` |
| Mirela | Pays for Marguerite's broken lenses, one a week | `interviews.ink · interview_mirela` |
| Nadia | The man on the last peg swore it was warmer there; the pipe behind it is cold | `interviews.ink · interview_nadia` |
| Octavia | Helps with ration appeals: "Leave the diagnosis blank. I'll do the rest" | `interviews.ink · interview_octavia` |
| Petrus | Dries boot liners on the return pipe | `interviews.ink · interview_petrus` |
| The Sovereign | Hears the water in his lungs, and a hand on a switch somewhere above | `interviews.ink · interview_sovereign` |
| Winnie | Found him a better room with a window that opens | `interviews.ink · interview_winnie` |
| Ysolde | The ward stamp is under the grip of the rifles | `interviews.ink · interview_ysolde` |
| Cormac Idowu | Practises K-04's walk; needs a coin in the boot for the limp | `interviews.ink · interview_cormac` |

## 12. Planned or background, not in the game

Only the documents say this. Where they contradict the dialogue, the dialogue counts.

| Background statement | Where | In the game |
|---|---|---|
| Everything is a production on a sound stage; all people are actors; departments, Board, Executive Producer, Season One | `docs/story/synopsis.md`, `docs/story/characters.md` | Never stated. The game speaks of a facility, operatives, shifts and a retention index. Traces remain: "Line?", cue cards, tape marks, "Season Two" |
| Tern wears a gold puffer vest and holds a remote and a megaphone | `docs/story/characters.md` | No description in dialogue; there is a switch, not a remote |
| K-03's full name is Aurel Danz | `docs/story/characters.md` | Only Aurel |
| Surnames Ouseley (Benedikt), Tolliver (Bram), Halloran (Ines), Bright (Nadia), Faber (Lucius) | both folders | Not used. Brandt (Octavia) exists only in an item name, Idowu (Cormac) only in the Dialogue room |
| Octavia heads Retention, Dagny Continuity, Hollis Loss Prevention | both folders | Fits, but only Dagny's office is spoken |
| The Congregation of Low Tide, a cult, with Winnie as its Choir Mother | both folders | Only the words "Low Tide" on Artifacts |
| Memo 114 | `docs/story` | Ordinance One Hundred Fourteen |
| Hangar-00, Greenroom-04, Stage 11, the Stacks | `docs/story` | Sub-Level 00, Outpost-04 and Quarters 4-K. Greenroom, Hangar and Stacks have no place |
| The umbrella, opened, shows the shadow of the nozzle rig; that is why it was banned | `docs/story/synopsis.md` | Only "It's pipes, and a roof" |
| K-04 and K-03 are "the same man twice" | `docs/story/synopsis.md` | Parts and gait are shared. Solis says "different operator" |
| Philippa leaves the night pages out on purpose | `docs/story` | She keeps and copies them; in Outpost IV she leaves clean sheets ready |
| Four hundred candidates chosen by "wet trials" of one neural template | `docs/lore` | Same socket and nerve mapping; a "template" is not mentioned |
| "The Auditor" is K-04's public title | both folders | He uses it himself in one ending; the public name is The Needle |
| The Directorate and its three bureaus; Signal Defectors; Autonomous Constructs | `docs/lore/the-legend-to-come-campaign-lore.md` | The word Directorate is not on screen; Signal Defector is an enemy name |
| Cell Seven is genuinely divided, and some members sabotage the system for K-04 | `docs/lore` | Only Ysolde's help in chapter 8 |
| Private wishes and habits: Kaz wants a pension, Sunil a union, Benedikt coughs three times | `docs/story/characters.md` | Not stated; Sunil's request for breaks and daylight comes closest |
| The rules of the endings speak of Friction in the last chapters and a "Collapse sequence" as its own story event | `docs/lore`, `docs/story/chapters.md` | As in section 9.4 |

Old item names with a film theme were renamed; saves are converted (`src/sim/items/renamedItems.ts`).

## 13. Knots without story content

These parts of the ink files hold only machinery:

- `collex.ink`: the file that includes all others; it has no knot.
- `globals.ink · clamp, bump, learn, passive, know, band, kband, total_trust, act, in_sector, zone_sector, chapter_seen, at, note_trade, story_index, chapter_act, chapter_ready, story_progress, refusal_open, early_ward, ambient_act, ambient_band`: variables and functions. Their rules are described in sections 8 and 9.
- `act2.ink · comply, resist`: change Compliance and Friction.
