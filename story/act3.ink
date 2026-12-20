// ============================================================================
// COLLEX // act3.ink : ACT III, SYSTEM EXHAUSTION (Installments III -> IV)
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
Shift Cycle Ten. Deep Stacks, Floor {best_depth}. Mind the calibration tape. #card:CHAPTER THIRTEEN: STAGE MARKS #speaker:titlecard #sfx:slate #line:chapter_13_001
Sub-level {best_depth}. The corridor walls here are raw composite panels—half painted to mimic weathered concrete, half stripped bare to aluminum ribbing. #speaker:stage #mood:hush #line:chapter_13_002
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
// CHAPTER 14: THE PAGES REWRITE THEMSELVES. Direct Confrontation (Installment IV).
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
    What about the pain when my ribs cracked in the Stacks? What about the memories I almost catch before waking? Are those fabricated telemetry? #speaker:k04 #line:chapter_14_031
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
