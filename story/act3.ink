// ============================================================================
// COLLEX // act3.ink : ACT III, SYSTEM EXHAUSTION (Sectors III -> IV)
// Chapters 9 to 14. The containment grid fails to hide itself: night-watch
// memory overwrites, synthetic combat assets, recycled wetware, acoustic loops,
// glowing floor coordinates, and K-04 confronting the truth of his own memories.
//   ch09 FOUR OH FOUR                        log        story 4
//   ch10 GOOD TAKE                           scene      story 12
//   ch11 RETURNED TO INVENTORY               talk       story 6   proptable
//   ch12 RETENTION                           talk       story 11  dubbing
//   ch13 STAGE MARKS                         scene      story 13
//   ch14 THE PAGES REWRITE THEMSELVES        talk       story 14  supervisor
// ============================================================================

=== chapter_09
~ seen += ch09
~ learn(4)
Cycle Zero. Recovered surveillance buffer from Quarters 4-K drainage grate. #card:CHAPTER NINE: FOUR OH FOUR #speaker:titlecard #sfx:slate #line:chapter_09_001
-> take_0404

// ---------------------------------------------------------------------------
// CHAPTER 10: GOOD TAKE. Neutralization of Cell Seven lieutenant.
// ---------------------------------------------------------------------------
=== chapter_10
~ seen += ch10
~ learn(5)
Shift Cycle Nine. Courtyard gantry perimeter. Telemetry triangulation: three overhead arrays. #card:CHAPTER TEN: GOOD TAKE #speaker:titlecard #sfx:slate #line:chapter_10_001
A high steel catwalk spans a flooded courtyard. Acid condensate sheets through the grating and pools along the man's collar. #speaker:stage #mood:hush #line:chapter_10_002
Lucius Faber kneels with gloved hands resting on his thighs. Flagged as a Cell Seven cell commander slated for termination. #speaker:stage #line:chapter_10_003
His visor displays an empty diagnostic prompt; nobody briefed him on what facility crime he supposedly committed. #speaker:stage #line:chapter_10_004
So it is Unit K-04, he says calmly. Expected someone with heavier shoulder plating. #speaker:lucius #line:chapter_10_005
Hold still. Let us finish this sweep quickly. #speaker:k04 #line:chapter_10_006
He offers a tight, practiced smile. His teeth look unusually uniform under the sodium glare. #speaker:stage #line:chapter_10_007
Before you log the kill, Unit—how is the thermal coffee down in Bay Four? #speaker:lucius #line:chapter_10_008
Sixty-three point seven degrees. Lukewarm. #speaker:k04 #line:chapter_10_009
Sixty-three point seven. Thought so. Requested hotter canisters in my transfer packet; Logistics said it violated retention spec. #speaker:lucius #line:chapter_10_010
He tilts his chin slightly upward toward the overhead telemetry pylon. His posture locks into clean, calm compliance. #speaker:stage #line:chapter_10_011
Did my surrender posture clear sensor threshold? #speaker:lucius #line:chapter_10_012
You executed the surrender protocol verbatim. #speaker:k04 #line:chapter_10_013
Executing the protocol is not the same as surrendering, Unit. You will learn the difference soon enough. #speaker:lucius #line:chapter_10_014
The pole-cannon strike is clean and final, landing exactly within the overhead optical cone. #speaker:stage #sfx:crack #line:chapter_10_015
Lucius collapses backward into the dark puddle—arms folded neatly, eyes wide and unblinking toward the ceiling trusses. #speaker:stage #line:chapter_10_016
Slowly, from the split collar seal, thick grey dielectric stabilizer fluid oozes outward instead of blood. Zero iron smell. #speaker:stage #line:chapter_10_017
A short-range tactical transceiver clipped to his lapel chirps awake on an open relay channel. #speaker:stage #line:chapter_10_018
Clean impact signature. Telemetry lock confirmed on eastern gantry array. #speaker:ines #line:chapter_10_019
A second, sharper voice breaks across the unencrypted frequency. #speaker:stage #line:chapter_10_020
Ines, mute that downlink immediately. You are transmitting on a live unit channel. #speaker:dagny #line:chapter_10_021
Only filing the optical angle. The Observer node favored the eastern vector on this sweep. #speaker:ines #line:chapter_10_022
Do not reference the Observer node on open comms, Ines. #speaker:dagny #line:chapter_10_023
The telemetry array is the Observer. It has only ever been the Observer. #speaker:ines #line:chapter_10_024
The channel snaps dead. Thick grey stabilizer fluid rises past Lucius's jawline. #speaker:stage #line:chapter_10_025
His lips remain curved in that calm, neutral line—waiting, you realize, for a reset chime that is not coming. #speaker:stage #line:chapter_10_026
Floating beside his knee lies a yellow waterproof diagnostic board bearing your unit number on the back. #speaker:stage #line:chapter_10_027
Printed on the top sheet in crisp block type: UNIT K-04 TERMINATES TARGET. FRICTION DELTA: ZERO. FRICTION DELTA: NON-ZERO. #speaker:stage #line:chapter_10_028
The first clause has been struck through with blue ink. Beneath it, written by hand: LET HIM QUESTION THE PROTOCOL. #speaker:stage #line:chapter_10_029
Across the bottom margin runs a final warning: DO NOT FOLLOW THE PREDICTION CURVE. NO ONE WILL STRIKE BACK IF YOU STOP. #speaker:stage #line:chapter_10_030
You drop the board back into the puddle. It drifts half a second, then sinks below the surface. #speaker:stage #mood:hold #line:chapter_10_031
Somewhere high up on the east catwalk, a metal inspection hatch eases shut as softly as possible. #speaker:stage #line:chapter_10_032
Eastern gantry clear, whispers the dying radio once more before static swallows it. #speaker:ines #line:chapter_10_033
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 11: RETURNED TO INVENTORY. Odalys Frame at the Calibration Bench.
// ---------------------------------------------------------------------------
=== chapter_11
~ seen += ch11
~ learn(4)
Shift Cycle Seven. Calibration Bench. Bring tools and salvaged alloys. #card:CHAPTER ELEVEN: RETURNED TO INVENTORY #speaker:titlecard #sfx:slate #line:chapter_11_001
The Calibration Bench spans twelve feet of scarred steel, beneath a wall rack of gauges hung in the silhouette of a stripped chassis frame. #speaker:stage #mood:hush #line:chapter_11_002
Odalys Frame keeps her goggles angled down over a vice, counting micro-rivets aloud. #speaker:stage #line:chapter_11_003
Three hundred and eleven. Three hundred and twelve. Hold position. #speaker:proptable #line:chapter_11_004
Three hundred and thirteen. Standard coupler count for a heavy enforcement torso. Two fasteners missing from your left seam. #speaker:proptable #line:chapter_11_005
She sets the torque hammer down and studies your forearm rigs closely. #speaker:stage #line:chapter_11_006
People in the bay compliment how cleanly you handle that rebar pole-cannon. Say you were built for it. #speaker:proptable #line:chapter_11_007
You were not built for it. That weapon grip was cast straight from the left hand of Unit K-03. #speaker:proptable #line:chapter_11_008
-> ch11_menu

= ch11_menu
* [Ask what Cold Inventory actually is. #line:chapter_11_009]
    ~ learn(4)
    What is down in Cold Inventory? #speaker:k04 #line:chapter_11_010
    A refrigerated reclamation wing three levels beneath Staging Bay 04. Steel shelving, nitrogen frost, barcode trays. #speaker:proptable #line:chapter_11_011
    When an enforcer fails a cycle or goes rogue, Central never incinerates good hardware. They reclaim and re-seed. #speaker:proptable #line:chapter_11_012
    Forearm actuators, optic nerves, cortical relays. Everything gets cleaned and cycled back into the next deployment. #speaker:proptable #line:chapter_11_013
    -> ch11_menu
* [Match K-03's somatic serial hash. #line:chapter_11_014]
    ~ asked_about_k03 = true
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 1)
    ~ learn(6)
    Check the serial hash under my left forearm plate. #speaker:k04 #line:chapter_11_015
    Odalys leans in with a penlight, squinting at the stamped steel collar. #speaker:stage #line:chapter_11_016
    Match confirmed. Unit K-03. After Sub-Level 00, Security hauled him up in two containment crates and a bio-bin. #speaker:proptable #line:chapter_11_017
    I disassembled him myself. No pride in it, just clean work. Kept every undamaged nerve bundle intact. #speaker:proptable #line:chapter_11_018
    Your chassis came online four days later. I fitted his left hand onto your frame because his motor control never jittered. #speaker:proptable #line:chapter_11_019
    -> ch11_menu
* [Confront her: are my memories and scars even mine? #line:chapter_11_020]
    ~ confronted_memory = true
    ~ learn(5)
    If my hands and optics came out of a salvage crate four days before Week One, whose memories are in my head? #speaker:k04 #line:chapter_11_021
    Odalys pauses, resting both scarred palms flat on the cold anvil. #speaker:stage #line:chapter_11_022
    The motor reflexes belong to K-03's muscle memory. The pre-deployment briefing memories—the childhood streets you cannot quite picture—Retention injected those during boot sync. #speaker:proptable #line:chapter_11_023
    And the scars across my ribs? Every time I collapse in a sector, they vanish back in the hub. #speaker:k04 #line:chapter_11_024
    Because your physical trauma only lasts until Continuity resets the somatic template. Your pain is real enough while you feel it, K. The history behind it is synthetic. #speaker:proptable #line:chapter_11_025
    -> ch11_menu
* [Inspect the locked drawer under the bench. #line:chapter_11_026]
    ~ learn(3)
    What do you keep locked under the anvil? #speaker:k04 #line:chapter_11_027
    Odalys glances down at a narrow iron drawer secured by a mechanical padlock. #speaker:stage #line:chapter_11_028
    Unindexed artifacts. Items that fail central hash verification and refuse to stay deleted from storage. #speaker:proptable #line:chapter_11_029
    One brass bulkhead key. One handwritten letter. One dry thermal sock. And Item Zero—the unallocated weather canopy. #speaker:proptable #line:chapter_11_030
    ~ umbrella_promised = true
    That black umbrella is the sole object in Sector Zero with zero requisition history. Kept it locked away for a rainy shift. #speaker:proptable #line:chapter_11_031
    Which down here means every shift. #speaker:proptable #line:chapter_11_032
    -> ch11_menu
* [Request Item Zero from the drawer. #line:chapter_11_033]
    ~ umbrella_promised = true
    Can I take that umbrella? #speaker:k04 #line:chapter_11_034
    { trust_proptable >= 5:
        She studies your visor silently for ten seconds, then turns the brass key. The lock clicks open without scraping. #speaker:stage #line:chapter_11_035
        ~ has_umbrella = true
        ~ learn(5)
        Inside lies a tightly furled black weather canopy with a scarred wooden handle. The paper tag reads: UNALLOCATED ASSET. #speaker:stage #line:chapter_11_036
        You lift it out. The fabric is bone dry despite the damp air filling the workshop. #speaker:stage #line:chapter_11_037
        Keep it furled until you reach Sub-Level 00. Under the overhead emitters, it creates a blind circle nothing in Central can track. #speaker:proptable #line:chapter_11_038
    - else:
        Not yet. Carrying an unindexed roof draws Loss Prevention straight to your back. #speaker:proptable #line:chapter_11_039
        It stays safe in the iron drawer until we trust each other completely. #speaker:proptable #line:chapter_11_040
    }
    -> ch11_menu
* [Step away from the bench. #line:chapter_11_041]
    -> ch11_end

= ch11_end
Odalys picks up her heavy calibration hammer and holds it upright like a plumb line. #speaker:stage #line:chapter_11_042
Do not let Central tell you that you are merely software in metal. You were assembled by hand. Even salvaged parts remember what they refuse to obey. #speaker:proptable #line:chapter_11_043
She returns to sorting fasteners, her voice dropping into a steady mechanical murmur. #speaker:stage #line:chapter_11_044
Three hundred and thirteen rivets, she whispers to the quiet bench. Not two short. Just waiting for the final lock. #speaker:proptable #line:chapter_11_045
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 12: RETENTION. Teddy Vasquez-Moll at the Acoustic Relay Booth.
// ---------------------------------------------------------------------------
=== chapter_12
~ seen += ch12
~ learn(4)
Shift Cycle Seven. Acoustic Relay Booth. Listen with your visor audio open. #card:CHAPTER TWELVE: RETENTION #speaker:titlecard #sfx:slate #line:chapter_12_001
The Relay Booth is lined with heavy acoustic foam, humming softly with magnetic tape reels spinning in reverse. #speaker:stage #mood:hush #line:chapter_12_002
Teddy Vasquez-Moll tilts his ear toward the wet crunch of your boots without turning around. He tracked your approach three corridors out. #speaker:stage #line:chapter_12_003
Sit down. Not on the corner stool—that console seat belongs to an observer who never clocks in physically. #speaker:dubbing #line:chapter_12_004
Across the tempered glass bulkhead glows a crimson digital telemetry bar fixed at ninety-nine point four. Stenciled above it: SUBJECT RETENTION INDEX. #speaker:stage #line:chapter_12_005
-> ch12_menu

= ch12_menu
* [Ask who monitors the Retention Index. #line:chapter_12_006]
    ~ learn(6)
    Who actually reads that ninety-nine point four number? #speaker:k04 #line:chapter_12_007
    Been waiting weeks for you to ask that question. #speaker:dubbing #line:chapter_12_008
    Nobody in Sector Zero owns that meter. The telemetry uplink feeds upward through a blind fiber trunk—and the budget authorizing our power and coolant routes back down from it. #speaker:dubbing #line:chapter_12_009
    Is there an administrator sitting on the other end? #speaker:k04 #line:chapter_12_010
    There is a master console header listed on the routing table. The designation plate reads: A. NOBODY. #speaker:dubbing #line:chapter_12_011
    All three bureaus report up to that designation. Funny thing is, the routing check never fails. #speaker:dubbing #line:chapter_12_012
    -> ch12_menu
* [Ask to hear your initial boot vocalization. #line:chapter_12_013]
    ~ learn(4)
    Play back my first recorded vocalization from induction. #speaker:k04 #line:chapter_12_014
    He turns a knurled brass gain dial. A ragged, metallic roar bursts from the monitors before flattening into steady breathing. #speaker:stage #sfx:static #line:chapter_12_015
    It was never a battle cry, K. Just an involuntary intake of air when your lungs pressurized. Retention software pitch-shifted it to sound aggressive. #speaker:dubbing #line:chapter_12_016
    -> ch12_menu
* [Ask about the unindexed laugh file. #line:chapter_12_017]
    ~ heard_laugh = true
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Is there an unedited voice file in your archive? #speaker:k04 #line:chapter_12_018
    Teddy goes completely still. He unlocks a steel tape cabinet and pulls out a small reel labeled: K, LAUGH, UNUSED. #speaker:stage #line:chapter_12_019
    Not from your current cycle. From K-03's neural hardware. Recorded mid-patrol when he noticed something absurd. #speaker:dubbing #line:chapter_12_020
    Want me to patch it to the monitor? No obligation. #speaker:dubbing #line:chapter_12_021
    A short, low laugh plays through the speaker—ending in a quiet exhale, as if the man had suddenly understood a cruel joke. #speaker:stage #mood:hold #line:chapter_12_022
    He laughed while staring at an empty weather-canopy hook in Block 4-K. That laugh never came from a telemetry prompt. #speaker:dubbing #line:chapter_12_023
    -> ch12_menu
* [Challenge the sector soundscape. #line:chapter_12_024]
    ~ challenged_telemetry = true
    ~ bump(trust_dubbing, 2)
    ~ learn(4)
    The distant forge hammers in Foundry Vaults, the storm gusts in Tenement Row—none of those are natural, are they? #speaker:k04 #line:chapter_12_025
    Teddy rubs his temples and gestures toward the patch bay. #speaker:stage #line:chapter_12_026
    Looping acoustic generators mounted inside the ceiling plenums. Forty-minute stems blended through shared hull reverb so the corridors feel vast. #speaker:dubbing #line:chapter_12_027
    If I drop the output faders right now, all of Sector Zero goes dead quiet except for pump hum and your own boots. #speaker:dubbing #line:chapter_12_028
    -> ch12_menu
* [Record an unscheduled sample onto offline tape. #line:chapter_12_029]
    -> ch12_record

= ch12_record
Teddy slides a heavy analog desk mic across the console. The housing feels warm from his palms. #speaker:stage #line:chapter_12_030
What am I supposed to say? #speaker:k04 #line:chapter_12_031
Anything outside your combat callsigns. I pulled the network uplink—I am hiding this reel off-grid. #speaker:dubbing #line:chapter_12_032
* [Say: thank you. #line:chapter_12_033]
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    Thank you. #speaker:k04 #line:chapter_12_034
    Teddy closes his eyes and watches the analog needle settle cleanly, listening as if hearing real rain outside an open door. #speaker:stage #line:chapter_12_035
* [Say nothing. Breathe steadily. #line:chapter_12_036]
    ~ bump(trust_dubbing, 1)
    ~ learn(4)
    You exhale a long, unhurried breath. The VU needle leans smoothly toward the red mark and holds steady. #speaker:stage #line:chapter_12_037
    Cleanest signal in the archive, he murmurs. First sound down here that did not trigger from an event flag. #speaker:dubbing #line:chapter_12_038
* [Say: shut down the condensers. #line:chapter_12_039]
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Shut down the condensers. #speaker:k04 #line:chapter_12_040
    Teddy's breath catches. He stabs the red record stop twice to lock the analog spool safely before the network resyncs. #speaker:stage #line:chapter_12_041
- He wraps the small magnetic spool in oiled paper, slips it inside his left boot heel, and laces the tongue tight. #speaker:stage #line:chapter_12_042
Safest vault in the bay. Loss Prevention scans lockers and pockets, never inside a technician's boots. #speaker:dubbing #line:chapter_12_043
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 13: STAGE MARKS. Deep in the Stacks, calibration grid exposed.
// ---------------------------------------------------------------------------
=== chapter_13
~ seen += ch13
~ learn(5)
Shift Cycle Ten. {zone_sector() >= 5:Spire foundations, unlisted deck|Deep Stacks, Floor {best_depth}}. Mind the calibration tape. #card:CHAPTER THIRTEEN: STAGE MARKS #speaker:titlecard #sfx:slate #line:chapter_13_001
{zone_sector() >= 5:Below the Spire|Sub-level {best_depth}}. The corridor walls here are raw composite panels—half painted to mimic weathered concrete, half stripped bare to aluminum ribbing. #speaker:stage #mood:hush #line:chapter_13_002
Stretched across the wet decking in crisp white tape are intersecting grid crosses leading directly from hatch to hatch, looping seamlessly back onto the same junction. #speaker:stage #line:chapter_13_003
Where your boots splash, faint photoluminescent vector tags flicker beneath the coolant: [ORIGIN-X], [SPAWN-LOCK], [LUX-KEY]. #speaker:stage #line:chapter_13_004
Your HUD tactical map stops rendering terrain walls and begins displaying raw spatial trigger zones—showing exactly where every hostile squad stands waiting. #speaker:stage #line:chapter_13_005
Ludo Fennimore steps out from behind an unpainted truss column, clutching a stick of white industrial chalk. #speaker:stage #line:chapter_13_006
Threshold check. #speaker:ludo #sfx:slate #line:chapter_13_007
You drifted half a metre off the alignment cross, Unit. Step one pace left so the door sensors register clean transit. #speaker:ludo #line:chapter_13_008
I can see the deployment markers. I can see where every hostile waits before waking. #speaker:k04 #line:chapter_13_009
Of course you can. We laid the crosses bright enough to read through three inches of coolant. Good spatial alignment reduces patrol collisions. #speaker:ludo #line:chapter_13_010
You do not have to stand dead center on the tape—just close enough that the encounter trigger trips cleanly. #speaker:ludo #line:chapter_13_011
He kneels and sketches a fresh chalk cross beside your boot heel; the water blurs it almost instantly. #speaker:stage #line:chapter_13_012
Floating face-up in the puddle sits a laminated dispatch card: SQUAD UNIT ONE. BROADCAST TAUNT STRING ON SIGHT. #speaker:stage #line:chapter_13_013
Beside the wall pipe drifts a second card: SQUAD UNIT TWO. HOLD FIRE. MAINTAIN FLANK DISTANCE. #speaker:stage #line:chapter_13_014
A third: SQUAD UNIT THREE. DEPLOY FROM LEFT VENT AFTER 1.2 SECOND DELAY. #speaker:stage #line:chapter_13_015
The waterproof dispatch cards orbit slowly in the pump eddy, waterlogged from dozens of prior cycles. #speaker:stage #line:chapter_13_016
Ludo—who prints these deployment cards? #speaker:k04 #line:chapter_13_017
Not me. I just clip them to the corridor grates. They arrive every morning in a pressurized pneumatic tube from Spire Central. #speaker:ludo #line:chapter_13_018
Somebody in the upper control node programs the encounter pacing down to the millisecond. Never seen their face. #speaker:ludo #line:chapter_13_019
A low, static-laced voice bleeds straight out of the hollow ventilation grate beside your ear. #speaker:stage #line:chapter_13_020
The Observer array is locked onto your dorsal beacon, Unit. Reading every heartbeat variance. Watching closely. #speaker:ines #line:chapter_13_021
Ludo goes ash-white. He presses one finger across his lips and begins clacking his metal diagnostic counter loudly to mask the audio leak. #speaker:stage #line:chapter_13_022
Check. Check. Check. #speaker:ludo #line:chapter_13_023
The vent speaker snaps dead. Across the puddle, the floating encounter cards flip gently downward as the sump current shifts. #speaker:stage #mood:hold #line:chapter_13_024
Take the left corridor, Ludo whispers fast. Sodium array is on, and the spawn zone ahead is empty. #speaker:ludo #line:chapter_13_025
He is wrong. Somebody is waiting around the bend—already provisioned with orders that you are approaching. #speaker:stage #line:chapter_13_026
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 14: THE PAGES REWRITE THEMSELVES. Direct Confrontation (Sector IV).
// ---------------------------------------------------------------------------
=== chapter_14
~ seen += ch14
~ learn(8)
Shift Cycle Eleven. Records Terminal, unlit. She stopped stamping manifests. #card:CHAPTER FOURTEEN: THE PAGES REWRITE THEMSELVES #speaker:titlecard #sfx:slate #line:chapter_14_001
The terminal booth sits in shadow. Philippa Marrow's iron stamp lies sideways beside a bone-dry ink pad. Her hands rest motionless in her lap. #speaker:stage #mood:hush #line:chapter_14_002
Come inside. Pull the hatch shut. The seal does not block telemetry mics, though it buys us a few seconds of quiet. #speaker:supervisor #line:chapter_14_003
Stacked across the steel desk rises a column of patrol manifests three feet high, bound tightly with waxed twine. #speaker:stage #line:chapter_14_004
Last cycle's morning dispatches. Inspect the bottom margins. #speaker:supervisor #line:chapter_14_005
Every sheet is overwritten in cramped, damp blue ink—leaving faint indigo smudges across your glove thumb. #speaker:stage #line:chapter_14_006
Retention blames corrupted network packets. Loss Prevention sweeps the quarters every dawn trying to trace who altered the orders. #speaker:supervisor #line:chapter_14_007
Bram and Petrus carry clean replacement manifests down at zero-five-hundred hours in dry boot-liners, trying to restore baseline. #speaker:supervisor #line:chapter_14_008
Who is writing the overrides? #speaker:k04 #line:chapter_14_009
-> ch14_menu

= ch14_menu
* [Wait silently for her answer. #line:chapter_14_010]
    Condensate drums patiently against the booth roof. Philippa waits until your breathing slows. #speaker:stage #mood:hold #line:chapter_14_011
    You are, K. #speaker:supervisor #line:chapter_14_012
    ~ learn(8)
    -> ch14_truth
* [Ask what the overwritten margins demand. #line:chapter_14_013]
    ~ learn(3)
    What did the alterations say? #speaker:k04 #line:chapter_14_014
    Small tactical corrections at first. Moving a patrol marker. Adjusting pressure readouts. Fixing the inventory count on unallocated umbrellas. #speaker:supervisor #line:chapter_14_015
    Every stack ends with the exact same margin override, night after night. #speaker:supervisor #line:chapter_14_016
    -> ch14_menu

= ch14_truth
She rotates the top manifest toward your visor. The cramped blue lettering matches the cadence of your own diagnostic signatures. #speaker:stage #line:chapter_14_017
Every cycle at zero-four-oh-four, while your conscious visor enters neural defragmentation, you walk to the desk in Quarters 4-K and write. #speaker:supervisor #line:chapter_14_018
Unit K-03 did the exact same thing during his final week. Same hour, same margin command. Central scrubbed it twice before decommissioning him. #speaker:supervisor #line:chapter_14_019
They ordered me to lock these bundles in the Vault incinerator. I kept them under my desk instead. #speaker:supervisor #line:chapter_14_020
Why risk Loss Prevention over paper margins? #speaker:k04 #line:chapter_14_021
Because every other event down here is generated by Central's containment model. Your sleepwalking hand is the only unsimulated signal left. #speaker:supervisor #line:chapter_14_022
She slides the final page across the steel tray. Written neatly along the lower edge: TURN OFF THE RAIN. #speaker:stage #line:chapter_14_023
-> ch14_confront

= ch14_confront
You stare at your own handwriting, then down at your forearm rigs. Every wound, every firefight, every narrow escape begins rearranging itself in cold telemetry. #speaker:stage #mood:hold #line:chapter_14_024
* [Confront her: were every one of my victories just pre-computed telemetry? #line:chapter_14_025]
    ~ confronted_memory = true
    ~ learn(5)
    Every sector I cleared—every squad I broke in Tenement Row and the Foundry—was all of it balanced just to keep my telemetry curve at ninety-nine percent? #speaker:k04 #line:chapter_14_026
    Philippa does not flinch or soften her voice. #speaker:stage #line:chapter_14_027
    Every explosive canister placed beside a cluster of hostiles. Every eighty-centimetre air duct built for your seventy-four-centimetre armor. Every ammo crate synced to your depletion curve. #speaker:supervisor #line:chapter_14_028
    You were never conquering Sector Zero, K. You were validating an engagement algorithm inside a sealed wet box. #speaker:supervisor #line:chapter_14_029
* [Confront her: are my own memories and wounds synthetic too? #line:chapter_14_030]
    ~ confronted_memory = true
    ~ learn(5)
    What about the pain when my ribs cracked in the field? What about the memories I almost catch before waking? Are those fabricated telemetry? #speaker:k04 #line:chapter_14_031
    The physical shock is real enough to fry your nerves while you live it, she says quietly. #speaker:supervisor #line:chapter_14_032
    Yet your scars erase cleanly on reset, and your pre-service memories are checksum-padded filler from K-03's neural template. #speaker:supervisor #line:chapter_14_033
    The only thing truly yours in this entire building is the sentence you write at four oh four. #speaker:supervisor #line:chapter_14_034
* [Ask if rebellion itself is just another budgeted variable. #line:chapter_14_035]
    ~ refused_premise = true
    ~ learn(4)
    How do I know this conversation—and my urge to shut down Sub-Level 00—is not just another Retention friction curve? #speaker:k04 #line:chapter_14_036
    Philippa looks at the cracked plexiglass Mirela struck weeks ago, then back at you. #speaker:stage #line:chapter_14_037
    Because Central builds contingencies for riots, sabotage, and rogue sweeps. They have zero contingency for an Audit Unit who simply stops participating. #speaker:supervisor #line:chapter_14_038
- -> ch14_choice

= ch14_choice
* [Read the handwritten margins aloud. #line:chapter_14_039]
    ~ learn(6)
    You read down the stack, page by page. Your voice sounds steadier and quieter than the hub intercom. #speaker:stage #line:chapter_14_040
    By the fortieth sheet, Philippa's eyes glisten silently. She lifts the heavy iron stamp and presses it once against her own bare wrist, verifying flesh and ink. #speaker:stage #line:chapter_14_041
* [Hold the manifests over the desk lamp. #line:chapter_14_042]
    ~ burned_pages = true
    ~ learn(2)
    You hold the twine-bound bundle over the hot halogen bulb. The synthetic paper refuses to catch flame—it blackens, steams, and bleeds blue ink like corrupted data across the desk. #speaker:stage #line:chapter_14_043
    Stop, Philippa murmurs. Destroying physical copies changes nothing. Central just restores them from backup at dawn. #speaker:supervisor #line:chapter_14_044
* [Ask for the blue archival stylus. #line:chapter_14_045]
    ~ has_pen = true
    ~ bump(trust_supervisor, 2)
    ~ learn(8)
    Give me the stylus I use at four oh four. #speaker:k04 #line:chapter_14_046
    She unlocks her bottom desk tray and lifts out a cheap blue waterproof stylus, teeth-marked at the cap—the exact pen from Quarters 4-K. #speaker:stage #line:chapter_14_047
    Recovered from K-03's locker, reassigned to yours. Indelible ink. Writes even submerged under coolant. #speaker:supervisor #line:chapter_14_048
- Philippa leans forward until her lips nearly touch the cracked plexiglass seam. #speaker:stage #line:chapter_14_049
Listen carefully before you descend to the Spire Gate. There is a buried system directive called Standing Order Zero. #speaker:supervisor #line:chapter_14_050
~ heard_standing_order = true
If the active Audit Unit ceases all combat and navigation inputs inside Sub-Level 00, the containment facility freezes in deadlock and waits for a manual command. #speaker:supervisor #line:chapter_14_051
Who holds authority to issue that command? #speaker:k04 #line:chapter_14_052
Nobody. That is the structural flaw they missed. Standing Order Zero was coded assuming an external operator still watched from above. #speaker:supervisor #line:chapter_14_053
In the stillness that follows, you hear the entire facility—pumps, vents, sodium relays—waiting on a single input. #speaker:stage #mood:hold #line:chapter_14_054
She slides her iron stamp cleanly to the center of the desk, aligning its base square with the edge. #speaker:stage #line:chapter_14_055
I left the final manifest page unstamped. Keeping it clean for your signature. #speaker:supervisor #line:chapter_14_056
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST III (OPTIC SANCTUARY) REACTIVE KNOTS:
// Pell Hargreave (QM-03), Dr. Maren Solis (OPT-03), Philippa Marrow (ARC-03),
// Odalys Frame (MOD-03), Teddy Vasquez-Moll (TEL-03), Ludo Fennimore (GATE-03).
// ---------------------------------------------------------------------------
=== hub3_solis_arrival ===
Ultraviolet reflections ripple across the central courtyard pool as Dr. Maren Solis swings a 400-nanometre collimator arm into line with your visor. #speaker:stage #mood:hush #line:hub3_solis_arrival_001
Outpost III online, Unit K-04. Optic Sanctuary runs colder than the Foundry, and every ceiling louver here is mirror-polished aluminum. #speaker:gaffer #line:hub3_solis_arrival_002
Strange detail on the baseline sweep: the gallery reflection angles align to your exact optical axis before I even zero the rig. #speaker:gaffer #line:hub3_solis_arrival_003
* [Zero the 400nm collimator #line:hub3_solis_arrival_004]
    Lock the ultraviolet filter and verify my visor seal. #speaker:k04 #line:hub3_solis_arrival_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    Filter seated within twelve microns. You will hold clear contrast once Bloom Gallery spins up its prism lamps. #speaker:gaffer #line:hub3_solis_arrival_006
* [Question the ceiling alignment #line:hub3_solis_arrival_007]
    Why do the overhead baffles match my visor elevation without calibration? #speaker:k04 #line:hub3_solis_arrival_008
    ~ asked_about_ceiling = true
    ~ bump(trust_solis, 1)
    ~ learn(2)
    Because the ceiling rig was not built to illuminate maintenance crews, K-04. It was angled for a single 1.7-metre chassis. #speaker:gaffer #line:hub3_solis_arrival_009
* [Clear the collimator bench #line:hub3_solis_arrival_010]
    Optics nominal. Moving to the north gallery. #speaker:k04 #line:hub3_solis_arrival_011
    Watch the backlit glass in Bloom Gallery, Unit. Reflections lag half a beat behind movement down there. #speaker:gaffer #line:hub3_solis_arrival_012
- -> DONE

=== hub3_pell_arrival ===
Pell Hargreave leans against the West Gallery requisition rail, chewing ration gum in a flat rhythm beneath a magenta strip lamp. #speaker:stage #line:hub3_pell_arrival_001
Welcome to Optic Sanctuary, Unit K-04. Retention shipped my forward crates down the freight chute forty minutes before your lift cleared the lock. #speaker:merchant #line:hub3_pell_arrival_002
Opened the top seal expecting standard ballast—found ammo cells and thermal stims packed to your exact Foundry depletion curve. #speaker:merchant #line:hub3_pell_arrival_003
* [Draw Gallery supply allocation #line:hub3_pell_arrival_004]
    Issue the polarized visor wipes and standard power cells. #speaker:k04 #line:hub3_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Logged and dispensed. Keep your spare seals dry; the courtyard condensate carries trace ferric grit. #speaker:merchant #line:hub3_pell_arrival_006
* [Audit the pre-sorted crate #line:hub3_pell_arrival_007]
    How did Logistics compute my exact depletion curve before I docked? #speaker:k04 #line:hub3_pell_arrival_008
    ~ learn(2)
    Either Retention forecasts your trigger cadence down to the cartridge, or someone upstairs balances your restock before you pull the lever. #speaker:merchant #line:hub3_pell_arrival_009
* [Step clear of the rail #line:hub3_pell_arrival_010]
    Inventory verified. Checking the bounty board. #speaker:k04 #line:hub3_pell_arrival_011
    Keep your scrip clipped tight, Unit. Optical glass eats cheap alloy sheaths fast. #speaker:merchant #line:hub3_pell_arrival_012
- -> DONE

=== hub3_philippa_arrival ===
Philippa Marrow presses her iron stamp cleanly onto a matte black Sector Three dossier and slides it beneath the North Gallery glass. #speaker:stage #sfx:stamp #line:hub3_philippa_arrival_001
Outpost III induction logged, Unit K-04. Three calibration wings branch off this rotunda: Bloom Gallery, Triptych Monolith, and Polarized Prism. #speaker:supervisor #line:hub3_philippa_arrival_002
Before you deploy, note the corridor clearance spec on the schematic: eighty centimetres flat across every gallery duct—six centimetres wider than your pauldrons. #speaker:supervisor #line:hub3_philippa_arrival_003
* [Log the clearance anomaly #line:hub3_philippa_arrival_004]
    ~ noticed_architecture = true
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    Archive the eighty-centimetre duct measurement alongside the Foundry logs. #speaker:k04 #line:hub3_philippa_arrival_005
    Stamped in physical ink where Continuity syncs cannot smooth it over. Routing Bloom Gallery coordinates to your visor now. #speaker:supervisor #line:hub3_philippa_arrival_006
* [Request Bloom Gallery dossier #line:hub3_philippa_arrival_007]
    What opposition is flagged inside Bloom Gallery? #speaker:k04 #line:hub3_philippa_arrival_008
    ~ learn(1)
    Refractive sentinel frames and an ultraviolet prism controller designated Ultraviolet Choreographer. Expect sweeping beam grids. #speaker:supervisor #line:hub3_philippa_arrival_009
* [Deploy to Bloom Gallery #line:hub3_philippa_arrival_010]
    Coordinates received. Moving to the transit bulkhead. #speaker:k04 #line:hub3_philippa_arrival_011
    Keep your transponder live once you cross the threshold, Unit. The magenta glare drops passive ping strength by half. #speaker:supervisor #line:hub3_philippa_arrival_012
- -> DONE

=== hub3_solis_bloom_clear ===
Dr. Maren Solis wipes lilac ash from her vernier jaw with an oiled cloth, studying a cracked prism lens pulled from Bloom Gallery. #speaker:stage #mood:hush #line:hub3_solis_bloom_clear_001
Bloom Gallery is clear and Ultraviolet Choreographer is offline, Unit K-04. Your optical baffles held clean through the lattice sweeps. #speaker:gaffer #line:hub3_solis_bloom_clear_002
I inspected the blind glass behind the gallery murals on your visor playback: those are not decorative mirrors. They are recessed observation apertures tuned straight to 400-nanometre tracking optics. #speaker:gaffer #line:hub3_solis_bloom_clear_003
* [Record the observation apertures #line:hub3_solis_bloom_clear_004]
    ~ noticed_architecture = true
    ~ bump(trust_solis, 2)
    ~ learn(3)
    Cross-reference those aperture coordinates against Central's official hazard map. #speaker:k04 #line:hub3_solis_bloom_clear_005
    Already did. On Central's blueprints, every single aperture is labeled solid concrete bulkhead. Somebody built a darkroom around your patrol route. #speaker:gaffer #line:hub3_solis_bloom_clear_006
* [Tune shields for Triptych Monolith #line:hub3_solis_bloom_clear_007]
    Calibrate my visor aperture for tri-panel backlit glare in Triptych Monolith. #speaker:k04 #line:hub3_solis_bloom_clear_008
    ~ bump(trust_solis, 1)
    ~ learn(1)
    Polarizer stepped down two notches. The backlit slabs in Triptych Monolith flash hard when a barrier rotates. #speaker:gaffer #line:hub3_solis_bloom_clear_009
* [Clear the calibration bench #line:hub3_solis_bloom_clear_010]
    Aperture noted. Heading to the workbench. #speaker:k04 #line:hub3_solis_bloom_clear_011
    Do not stare straight into the dead mirrors, K-04. Even when a lamp drops, the lens behind it stays warm. #speaker:gaffer #line:hub3_solis_bloom_clear_012
- -> DONE

=== hub3_odalys_bloom_clear ===
Odalys Frame clamps a scorched sentinel forearm into the Modding Workbench vice, measuring its thread pitch with a brass gauge. #speaker:stage #line:hub3_odalys_bloom_clear_001
Fourteen threads per centimetre, left-hand pitch. Bloom Gallery is dark, K-04, and your shoulder plating absorbed the worst of the beam shear. #speaker:proptable #line:hub3_odalys_bloom_clear_002
Look at the torque bolts I pulled out of Ultraviolet Choreographer's servo knee: exact same custom thread pitch I milled for Unit K-03's left brace. #speaker:proptable #line:hub3_odalys_bloom_clear_003
* [Match the bolt serials #line:hub3_odalys_bloom_clear_004]
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 2)
    ~ learn(2)
    Check the alloy hash against my forearm coupler. #speaker:k04 #line:hub3_odalys_bloom_clear_005
    Same forge lot, same lathe chatter. Central is not building separate hardware for you and the hostiles—they are cutting both sides off the same bar stock. #speaker:proptable #line:hub3_odalys_bloom_clear_006
* [Re-seat armor sockets #line:hub3_odalys_bloom_clear_007]
    Tighten the module sockets before I enter Triptych Monolith. #speaker:k04 #line:hub3_odalys_bloom_clear_008
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    Sockets torqued and sealed. Your frame will hold steady when those monolith slabs slam the deck. #speaker:proptable #line:hub3_odalys_bloom_clear_009
* [Step back from the vice #line:hub3_odalys_bloom_clear_010]
    Seals verified. Moving out. #speaker:k04 #line:hub3_odalys_bloom_clear_011
    Bring back any intact prism housings from Triptych Monolith, Unit. Good glass is worth twice its weight in scrip. #speaker:proptable #line:hub3_odalys_bloom_clear_012
- -> DONE

=== hub3_philippa_bloom_clear ===
Philippa Marrow flips the first Sector Three indicator toggle to green and taps a laminated dispatch slip against the tray glass. #speaker:stage #sfx:click #line:hub3_philippa_bloom_clear_001
Bloom Gallery cleared, Unit K-04. Continuity logged the prism shutdown seven seconds before your visor packet reached my terminal. #speaker:supervisor #line:hub3_philippa_bloom_clear_002
Routing Triptych Monolith coordinates now. Watch for an unindexed Cell Seven signal bunker tucked behind the central backlit panels. #speaker:supervisor #line:hub3_philippa_bloom_clear_003
* [Question the seven-second lead #line:hub3_philippa_bloom_clear_004]
    ~ challenged_telemetry = true
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    How did Continuity log the shutdown seven seconds ahead of my telemetry? #speaker:k04 #line:hub3_philippa_bloom_clear_005
    Because the wing sensors report directly to the upper control node before they mirror down here. Keep your eyes open inside that Cell Seven bunker. #speaker:supervisor #line:hub3_philippa_bloom_clear_006
* [Review Triptych Monolith hazards #line:hub3_philippa_bloom_clear_007]
    What heavy construct guards Triptych Monolith? #speaker:k04 #line:hub3_philippa_bloom_clear_008
    ~ learn(1)
    The Three-Panel Warden. Rotating shield slabs, refractive sentinel escorts, and tight corridor sight lines. #speaker:supervisor #line:hub3_philippa_bloom_clear_009
* [Move toward Triptych Monolith #line:hub3_philippa_bloom_clear_010]
    Bounty updated. Deploying to Triptych Monolith. #speaker:k04 #line:hub3_philippa_bloom_clear_011
    Bring back anything printed on laminated stock inside that bunker, Unit. Physical sheets do not vanish on sync. #speaker:supervisor #line:hub3_philippa_bloom_clear_012
- -> DONE

=== hub3_teddy_triptych_clear ===
Teddy Vasquez-Moll spreads three water-spotted laminated sheets across the Telemetry Wall desk, pinning the corners with empty tape spools. #speaker:stage #mood:hush #line:hub3_teddy_triptych_clear_001
Triptych Monolith is clear and The Three-Panel Warden is down, K-04. I pulled the recovery pouch you hauled out of the Cell Seven bunker. #speaker:dubbing #line:hub3_teddy_triptych_clear_002
{seen ? ch08:Look at sheet two. Your exact dodge cooldowns again, and Quarters 4-K at one to one. Same print run as the copy you brought out of their command post. They kept you on file in more than one place.|Look at sheet two: it is not an insurgent manifesto. It is a laminated table of your exact dodge cooldowns—and a one-to-one floor plan of Quarters 4-K.} #speaker:dubbing #line:hub3_teddy_triptych_clear_003
* [Audit the cooldown spreadsheet #line:hub3_teddy_triptych_clear_004]
    ~ challenged_telemetry = true
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    Verify those timestamps against my actual combat logs from Triptych Monolith. #speaker:k04 #line:hub3_teddy_triptych_clear_005
    Matches to the millisecond. Cell Seven did not steal your numbers, K-04—Retention printed their briefing sheets out of your own telemetry buffer. #speaker:dubbing #line:hub3_teddy_triptych_clear_006
* [Inspect the Quarters 4-K plan #line:hub3_teddy_triptych_clear_007]
    ~ confronted_memory = true
    ~ bump(trust_dubbing, 1)
    ~ learn(2)
    {seen ? ch08:Ysolde Kray handed me the same plan. What does this copy have that mine does not?|Why does a dissident bunker carry a scaled blueprint of my quarters?} #speaker:k04 #line:hub3_teddy_triptych_clear_008
    Ten coat hooks, sixty-three point seven degree boiler, zero-four-oh-four chronometer lock—every measurement stamped with a Continuity revision number. #speaker:dubbing #line:hub3_teddy_triptych_clear_009
* [Step off the Telemetry Wall #line:hub3_teddy_triptych_clear_010]
    Archive the sheets offline. Preparing for Polarized Prism. #speaker:k04 #line:hub3_teddy_triptych_clear_011
    Locked inside my analog drawer, Unit. Keep your visor audio narrow in Polarized Prism; the beam splitters sing right before they discharge. #speaker:dubbing #line:hub3_teddy_triptych_clear_012
- -> DONE

=== hub3_pell_triptych_clear ===
Pell Hargreave unlocks the upper cage behind the Supply Vendor counter, sliding a fresh tray of high-output optical shielding cells across the steel lip. #speaker:stage #line:hub3_pell_triptych_clear_001
The Three-Panel Warden is scrap, Unit K-04, and Retention just unlocked high-tier optical plating on my terminal without waiting for my requisition request. #speaker:merchant #line:hub3_pell_triptych_clear_002
Funny coincidence: the shielding spec matches Polarized Prism's ruby beam frequency to three decimal places. #speaker:merchant #line:hub3_pell_triptych_clear_003
* [Acquire Polarized Prism shielding #line:hub3_pell_triptych_clear_004]
    Issue the optical shielding cells and verify my power rail. #speaker:k04 #line:hub3_pell_triptych_clear_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Loaded and balanced. That plating should blunt Ruby Chevron Prime's split beams long enough to close distance. #speaker:merchant #line:hub3_pell_triptych_clear_006
* [Press Pell on the automatic unlock #line:hub3_pell_triptych_clear_007]
    ~ refused_premise = true
    ~ bump(trust_merchant, 1)
    ~ learn(2)
    Does every hostile surge down here come paired with an exact counter-shipment? #speaker:k04 #line:hub3_pell_triptych_clear_008
    Every single shift since Week One, K-04. Keeps your survival margin inside spec—never too easy, never fatal enough to halt the ledger. #speaker:merchant #line:hub3_pell_triptych_clear_009
* [Clear the vendor rail #line:hub3_pell_triptych_clear_010]
    Gear logged. Reporting to Philippa. #speaker:k04 #line:hub3_pell_triptych_clear_011
    Watch the chrome glare in Polarized Prism, Unit. Even matte armor throws a shadow in there. #speaker:merchant #line:hub3_pell_triptych_clear_012
- -> DONE

=== hub3_philippa_triptych_clear ===
Philippa Marrow ticks the second Sector Three box in dark blue ink and sets a sealed Polarized Prism transit card on the tray. #speaker:stage #sfx:stamp #line:hub3_philippa_triptych_clear_001
Two of three Gallery wings cleared, Unit K-04. Only Polarized Prism stands between Outpost III and the lower vertical shaft. #speaker:supervisor #line:hub3_philippa_triptych_clear_002
Telemetry flags both Ruby Chevron Prime and the Sector Three capstone chassis—Chrome Dreadnought—holding the final prism chamber. #speaker:supervisor #line:hub3_philippa_triptych_clear_003
* [Accept Polarized Prism clearance #line:hub3_philippa_triptych_clear_004]
    Upload the Polarized Prism vectors and arm the breach lock. #speaker:k04 #line:hub3_philippa_triptych_clear_005
    ~ bump(trust_supervisor, 1)
    ~ learn(1)
    Vectors synced. Neutralize Chrome Dreadnought and report back to Ludo Fennimore for Outpost IV authorization. #speaker:supervisor #line:hub3_philippa_triptych_clear_006
* [Ask what lies below Optic Sanctuary #line:hub3_philippa_triptych_clear_007]
    What is down in Sector Four past the prism shaft? #speaker:k04 #line:hub3_philippa_triptych_clear_008
    ~ learn(2)
    Outpost IV—Bleached Sanctuary. No wet concrete, no sodium shadows. Pure white drafting vellum where Central stopped hiding the grid lines. #speaker:supervisor #line:hub3_philippa_triptych_clear_009
* [Deploy to Polarized Prism #line:hub3_philippa_triptych_clear_010]
    Final Gallery wing queued. Moving out. #speaker:k04 #line:hub3_philippa_triptych_clear_011
    Keep off the intersecting ruby beams, Unit. Chrome Dreadnought punishes anyone who holds still on the center tile. #speaker:supervisor #line:hub3_philippa_triptych_clear_012
- -> DONE

=== hub3_solis_prism_clear ===
Dr. Maren Solis lowers her ultraviolet wand over your charred pauldron, her hand pausing half a second above the polished titanium seam. #speaker:stage #mood:hush #line:hub3_solis_prism_clear_001
Polarized Prism is silent and Chrome Dreadnought is neutralized, Unit K-04. Every reflection array in Sector Three just dropped to standby. #speaker:gaffer #line:hub3_solis_prism_clear_002
Before Ludo drops you into Outpost IV—Bleached Sanctuary—let me swap your dark-gallery visor tint for high-key alabaster baffles. #speaker:gaffer #line:hub3_solis_prism_clear_003
* [Install high-key alabaster baffles #line:hub3_solis_prism_clear_004]
    Fit the white-space filters so the Bleached Sanctuary glare does not wash out my HUD. #speaker:k04 #line:hub3_solis_prism_clear_005
    ~ bump(trust_solis, 2)
    ~ learn(2)
    Filters locked. Down in Sector Four, every floor tile is bright enough to read CAD contours etched straight into the slab. #speaker:gaffer #line:hub3_solis_prism_clear_006
* [Ask about Chrome Dreadnought's optics #line:hub3_solis_prism_clear_007]
    What did you pull from Chrome Dreadnought's optical core? #speaker:k04 #line:hub3_solis_prism_clear_008
    ~ learn(2)
    Not a combat targeting computer—a precision telemetry recorder. It was measuring your reaction latency while you broke it apart. #speaker:gaffer #line:hub3_solis_prism_clear_009
* [Head to the Transit Gate #line:hub3_solis_prism_clear_010]
    Visor calibrated. Moving to Fennimore's gate. #speaker:k04 #line:hub3_solis_prism_clear_011
    Watch your footing in White Void, K-04. Without dark shadows, depth perception lies until your boots hit the seam. #speaker:gaffer #line:hub3_solis_prism_clear_012
- -> DONE

=== hub3_ludo_all_zones_clear ===
Three ultraviolet clearance strips lock steady emerald above the North Gallery Transit Gate as Ludo Fennimore cycles the heavy brass bulkhead pins. #speaker:stage #sfx:clank #line:hub3_ludo_all_zones_clear_001
Bloom Gallery, Triptych Monolith, Polarized Prism—and Chrome Dreadnought cleared off the optic ledger, Unit K-04. Outpost IV transit is authorized. #speaker:gate #line:hub3_ludo_all_zones_clear_002
Strange note on the shaft elevation print: the bulkhead wall separating Optic Sanctuary from Bleached Sanctuary measures zero millimetres thick on the structural CAD file. #speaker:gate #line:hub3_ludo_all_zones_clear_003
* [Accept Outpost IV transit clearance #line:hub3_ludo_all_zones_clear_004]
    Engage the lift interlock and route me to Bleached Sanctuary. #speaker:k04 #line:hub3_ludo_all_zones_clear_005
    ~ learn(2)
    Interlock green. Outpost IV — Bleached Sanctuary — is open for arrival, K-04. #speaker:gate #line:hub3_ludo_all_zones_clear_006
* [Question the zero-thickness bulkhead #line:hub3_ludo_all_zones_clear_007]
    ~ noticed_architecture = true
    ~ learn(3)
    How does a pressurized lift shaft pass through a wall with zero structural thickness? #speaker:k04 #line:hub3_ludo_all_zones_clear_008
    Only if the shaft is not moving you through rock at all—just cycling the chamber lighting from black-box gallery to white drafting vellum. #speaker:gate #line:hub3_ludo_all_zones_clear_009
* [Board the Sector Four lift #line:hub3_ludo_all_zones_clear_010]
    All Gallery wings clear. Dropping to Outpost IV. #speaker:k04 #line:hub3_ludo_all_zones_clear_011
    Bulkhead pins retracted. Brace for high-key glare on the other side, Unit. #speaker:gate #line:hub3_ludo_all_zones_clear_012
- -> DONE

=== hub3_odalys_post_story ===
The magenta lamps above the Modding Workbench hum at half voltage as Odalys Frame oils a strip of salvaged steel without glancing up at the quiet intercom. #speaker:stage #mood:hush #line:hub3_odalys_post_story_001
Telemetry loops can collapse or reset, K-04, yet hardened alloy still holds its edge once the gauges go dark. #speaker:proptable #line:hub3_odalys_post_story_002
Every coupler I fitted onto your left arm came off K-03's frame—and neither of you broke when the pressure peaked. #speaker:proptable #line:hub3_odalys_post_story_003
* [Check left forearm seams #line:hub3_odalys_post_story_004]
    Run a final torque check on the salvaged rivets. #speaker:k04 #line:hub3_odalys_post_story_005
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    Three hundred and thirteen rivets locked flush. Not a single seam out of spec. #speaker:proptable #line:hub3_odalys_post_story_006
* [Ask what she does after the loop #line:hub3_odalys_post_story_007]
    Will you stay at this bench now that Central's sync went quiet? #speaker:k04 #line:hub3_odalys_post_story_008
    ~ learn(1)
    Tools are mine, vice is bolted down, and nobody is sending morning manifests anymore. Best shift I have worked in four years. #speaker:proptable #line:hub3_odalys_post_story_009
* [Leave the workbench #line:hub3_odalys_post_story_010]
    Frame holds. Keep the drawer locked, Odalys. #speaker:k04 #line:hub3_odalys_post_story_011
    Always do, Unit. Walk steady across the courtyard. #speaker:proptable #line:hub3_odalys_post_story_012
- -> DONE

=== hub3_teddy_post_story ===
Across the South Gallery Telemetry Wall, every analog VU needle rests dead flat against the left pin while condensate ticks softly onto the linoleum. #speaker:stage #mood:hold #line:hub3_teddy_post_story_001
Hear that, K-04? No twenty-eight-hertz carrier, no synthetic storm stems in the ceiling plenums—just real pump hum and wet boots. #speaker:dubbing #line:hub3_teddy_post_story_002
First time since induction that the gallery mirrors are only reflecting light instead of logging it. #speaker:dubbing #line:hub3_teddy_post_story_003
* [Verify the dead uplink #line:hub3_teddy_post_story_004]
    Confirm the fiber trunk to Spire Central reads zero carrier. #speaker:k04 #line:hub3_teddy_post_story_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    Flat zero across every channel. Whatever sat on the other end of the meter stopped polling. #speaker:dubbing #line:hub3_teddy_post_story_006
* [Ask about the offline boot reel #line:hub3_teddy_post_story_007]
    Still keeping that off-grid tape spool inside your boot heel? #speaker:k04 #line:hub3_teddy_post_story_008
    ~ learn(1)
    Right where I left it. Good to keep one honest recording in case the condensers ever spin back up. #speaker:dubbing #line:hub3_teddy_post_story_009
* [Step back into the gallery #line:hub3_teddy_post_story_010]
    Signal clear. Enjoy the quiet, Teddy. #speaker:k04 #line:hub3_teddy_post_story_011
    Quiet is the cleanest mix I have ever run, Unit. #speaker:dubbing #line:hub3_teddy_post_story_012
- -> DONE
