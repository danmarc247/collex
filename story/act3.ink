// ============================================================================
// COLLEX // act3.ink : Story phase III, SYSTEM EXHAUSTION (Sectors III -> IV)
// Chapters 9 to 14. The containment grid fails to hide itself: night-watch
// memory overwrites, synthetic combat assets, recycled wetware, acoustic loops,
// glowing floor coordinates, and K-04 confronting the truth of his own memories.
//   ch09 FOUR OH FOUR                        log        story 4
//   ch10 INSIDE THE LINE                           scene      story 12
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
// CHAPTER 10: INSIDE THE LINE. Neutralization of Cell Seven lieutenant.
// ---------------------------------------------------------------------------
=== chapter_10
~ seen += ch10
~ learn(5)
Ninth week. The gantry above the courtyard. Three arrays overhead, all turned the same way. #card:CHAPTER TEN: INSIDE THE LINE #speaker:titlecard #sfx:slate #line:chapter_10_001
So you're K-04. I thought you'd be bigger across the shoulders. #speaker:lucius #mood:hush #line:chapter_10_005
Keep your hands where I can see them. #speaker:k04 #line:chapter_10_006
Can I ask you something first? How's the coffee, down in Bay Four? #speaker:lucius #line:chapter_10_008
Sixty-three point seven. Pell checks it every morning. #speaker:k04 #line:chapter_10_009
Still? I put in for hotter coffee years ago. He made me fill out a form. #speaker:lucius #line:chapter_10_010
Am I kneeling in the right place? #speaker:lucius #line:chapter_10_012
You're inside the line. #speaker:k04 #line:chapter_10_013
That's what I asked. You didn't ask why there's a line. #speaker:lucius #line:chapter_10_014
The pole-cannon strikes. #speaker:stage #sfx:crack #line:chapter_10_015
That was clean. I had all of it, from the east side. Oh, he folded his arms. #speaker:ines #line:chapter_10_019
Ines, turn that off. Turn it off now. He can hear you, and Teddy's recording every open channel. #speaker:dagny #line:chapter_10_021
I'm only putting down the angle. The Observer liked it better from the east today. #speaker:ines #line:chapter_10_022
Not on this line, Ines. We've had this conversation. #speaker:dagny #line:chapter_10_023
It's only the array, Dagny. That's all the Observer's ever been. I sit next to it. #speaker:ines #line:chapter_10_024
"Unit K-04 terminates target. Friction delta: zero." Crossed out in blue ink: "Let him question the protocol. No one will strike back if you stop." #speaker:k04 #mood:hold #line:chapter_10_028
That's the east side done. #speaker:ines #line:chapter_10_033
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 11: RETURNED TO INVENTORY. Odalys Frame at the Calibration Bench.
// ---------------------------------------------------------------------------
=== chapter_11
~ seen += ch11
~ learn(4)
Seventh week. The repair bench. Bring whatever's broken. #card:CHAPTER ELEVEN: RETURNED TO INVENTORY #speaker:titlecard #sfx:slate #line:chapter_11_001
Three hundred and eleven. Three hundred and twelve. Stand still. #speaker:proptable #mood:hush #line:chapter_11_004
Three hundred and thirteen. That's what a big one like you should have. You've two loose on the left. Did you feel them go? #speaker:proptable #line:chapter_11_005
Everyone keeps telling me how well that grip fits your hand. #speaker:proptable #line:chapter_11_007
I made the mould myself. K-03 held still for twenty minutes while it set. #speaker:proptable #line:chapter_11_008
-> ch11_menu

= ch11_menu
* [Ask about Cold Inventory. #line:chapter_11_009]
    ~ learn(4)
    What's Cold Inventory? #speaker:k04 #line:chapter_11_010
    Three floors under Outpost-04. Shelves, frost, numbered trays. Even Pell won't go down there without a coat. #speaker:proptable #line:chapter_11_011
    When one of you wears out, or won't go, they don't burn it. Good hands are hard to make. They send it down to me. #speaker:proptable #line:chapter_11_012
    The arms, the eyes, the bit that does the thinking. I clean it all and I put it by. Then somebody comes down with a list. #speaker:proptable #line:chapter_11_013
    -> ch11_menu
* [Ask her to read the number in his arm. #line:chapter_11_014]
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 1)
    ~ learn(6)
    There's a number under my left forearm plate. Read it to me. #speaker:k04 #line:chapter_11_015
    That's K-03's. They brought him up from Sub-Level 00 in two crates and a bin. I had to sign for him. #speaker:proptable #line:chapter_11_017
    I did it all myself. I didn't want anybody else to. Every nerve that was whole, I kept whole. #speaker:proptable #line:chapter_11_018
    You woke four days later with his left hand. Steady grip, zero tremor—I wasn't leaving a hand like that in a frost tray. #speaker:proptable #line:chapter_11_019
    -> ch11_menu
* [Ask if any of it is his. #line:chapter_11_020]
    ~ learn(5)
    If my hands came out of a crate four days before I woke up, whose memories have I got? #speaker:k04 #line:chapter_11_021
    The gait is his. Those half-remembered childhood streets? Retention flashed them during cold boot. #speaker:proptable #line:chapter_11_023
    And the scars on my ribs? Every time I go down out there, they're gone when I wake up. #speaker:k04 #line:chapter_11_024
    They reset your skin overnight—not my bench. The pain while it happens is real, K. Only the old streets were flashed in. #speaker:proptable #line:chapter_11_025
    -> ch11_menu
* [Ask about the locked drawer. #line:chapter_11_026]
    ~ learn(3)
    What's in the drawer? #speaker:k04 #line:chapter_11_027
    Things that won't go through the machine. I throw them out, and in the morning they're back on the shelf. #speaker:proptable #line:chapter_11_029
    There's a brass key. A letter, in handwriting. One dry sock. And Item Zero, which is an umbrella. #speaker:proptable #line:chapter_11_030
    It's black. Nobody in Sector Zero ever ordered it. I thought I'd keep it for a day when it rained. #speaker:proptable #line:chapter_11_031
    Well. You've seen the weather. #speaker:proptable #line:chapter_11_032
    -> ch11_menu
* [Ask for the umbrella. #line:chapter_11_033]
    Can I have it? #speaker:k04 #line:chapter_11_034
    { trust_proptable >= 5:
        ~ has_umbrella = true
        ~ learn(5)
        Take it. Item Zero—unallocated asset, dry all the way through. #speaker:proptable #line:chapter_11_036
        Don't open it till you're at Sub-Level 00. Under Marguerite's lamps there'll be one round patch where nobody can see you. I'd like you to have that. #speaker:proptable #line:chapter_11_038
    - else:
        Not yet. You walk out of here with a roof in your hand, and they'll be on you before the stairs. #speaker:proptable #line:chapter_11_039
        It's safe in there. Come and ask me again, when we know each other better. #speaker:proptable #line:chapter_11_040
    }
    -> ch11_menu
* [Leave the bench. #line:chapter_11_041]
    -> ch11_end

= ch11_end
Three hundred and thirteen rivets, hand-peened over four shifts. Don't let anyone call that spare parts. #speaker:proptable #line:chapter_11_043
Three hundred and thirteen. He's all there. He's just waiting for something. #speaker:proptable #line:chapter_11_045
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 12: RETENTION. Teddy Vasquez-Moll at the Acoustic Relay Booth.
// ---------------------------------------------------------------------------
=== chapter_12
~ seen += ch12
~ learn(4)
Seventh week. The relay booth. Come in quietly. #card:CHAPTER TWELVE: RETENTION #speaker:titlecard #sfx:slate #line:chapter_12_001
Hold on—not that stool. Keep that one clear. Nobody's ever shown up for it, still keep it clear. #speaker:dubbing #mood:hush #line:chapter_12_004
-> ch12_menu

= ch12_menu
* [Ask who reads the number. #line:chapter_12_006]
    ~ learn(6)
    Subject Retention Index—ninety-nine point four. Who looks at that? #speaker:k04 #line:chapter_12_007
    I've been waiting weeks for you to ask me that. #speaker:dubbing #line:chapter_12_008
    Runs straight up a trunk line I'm locked out of. Same cable feeds our power and my pay. #speaker:dubbing #line:chapter_12_009
    Is there somebody at the other end? #speaker:k04 #line:chapter_12_010
    There's a seat. It's on the wiring plan, with a name card and everything. It says A. NOBODY. #speaker:dubbing #line:chapter_12_011
    All three offices report to it. I rang it once. It was engaged. #speaker:dubbing #line:chapter_12_012
    -> ch12_menu
* [Ask to hear his first sound. #line:chapter_12_013]
    ~ learn(4)
    You've got the first sound I ever made. Play it. #speaker:k04 #line:chapter_12_014
    They've always called it a battle cry. It's you getting your first breath, K. That's all it is. Retention made it deeper afterwards. #speaker:dubbing #sfx:static #line:chapter_12_016
    -> ch12_menu
* [Ask about the laugh. #line:chapter_12_017]
    ~ heard_laugh = true
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Is there one in here they never used? #speaker:k04 #line:chapter_12_018
    That's K-03. Off duty. Philippa was supposed to wipe those files at the end of the shift. #speaker:dubbing #line:chapter_12_020
    Want to hear him laugh? #speaker:dubbing #mood:hold #line:chapter_12_021
    There was a hook by his door. They'd made umbrellas illegal and nobody had thought to remove the hook. #speaker:dubbing #line:chapter_12_023
    -> ch12_menu
* [Ask about the hammer in the Forge. #line:chapter_12_024]
    ~ bump(trust_dubbing, 2)
    ~ learn(4)
    That hammer in the Forge. How often does the smith miss? #speaker:k04 #line:chapter_12_025
    Once every forty minutes. Always the same little double tap when he hits the edge of the anvil. #speaker:dubbing #line:chapter_12_027
    I can pull it down and let you hear how big it really is out there. Just the pumps, and your boots. #speaker:dubbing #line:chapter_12_028
    -> ch12_menu
* [Record something nobody asked for. #line:chapter_12_029]
    -> ch12_record

= ch12_record
What am I supposed to say into that? #speaker:k04 #line:chapter_12_031
Anything you wouldn't say out there. I've pulled the cable. This one's only for us. #speaker:dubbing #line:chapter_12_032
* [Say: thank you. #line:chapter_12_033]
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    Thank you. #speaker:k04 #line:chapter_12_034
    Cleanest needle drop I've had all week, K. #speaker:dubbing #line:chapter_12_035
* [Say nothing. Just breathe. #line:chapter_12_036]
    ~ bump(trust_dubbing, 1)
    ~ learn(4)
    That's the cleanest thing I've got. Nobody set that off. You just did it. #speaker:dubbing #line:chapter_12_038
* [Say: turn it all off. #line:chapter_12_039]
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Turn it all off. The pumps, the rain. #speaker:k04 #line:chapter_12_040
    Stopped the deck before the cable came back on. #speaker:dubbing #line:chapter_12_041
- Into my left boot it goes. They go through the lockers and my pockets—even Kroll's sweeps never look in my boots. #speaker:dubbing #line:chapter_12_043
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 13: STAGE MARKS. Below the Spire, calibration grid exposed.
// ---------------------------------------------------------------------------
=== chapter_13
~ seen += ch13
~ learn(5)
Tenth week. Under the Spire, on a deck that isn't listed. Mind the tape on the floor. #card:CHAPTER THIRTEEN: STAGE MARKS #speaker:titlecard #sfx:slate #line:chapter_13_001
Mind the line. #speaker:ludo #mood:hush #sfx:slate #line:chapter_13_007
Half a metre to your left, K. You're making them wait. #speaker:ludo #line:chapter_13_008
There are six people behind that door. #speaker:k04 #line:chapter_13_009
Seven. One of them lost his transponder in the drain. He's still looking. #speaker:ludo #line:chapter_13_010
Just put a foot on the cross. They can manage the rest. #speaker:ludo #line:chapter_13_011
"Squad Unit One, broadcast taunt string. Squad Unit Two, hold fire." Ludo, who writes these cards? #speaker:k04 #line:chapter_13_017
Not me. I only clip them up. They come down the tube from the Spire every morning, while I'm having tea with Pell. #speaker:ludo #line:chapter_13_018
Somebody sits up there and works it all out, down to when they cough. I've never seen who. I used to leave a note in the tube. #speaker:ludo #line:chapter_13_019
I've got you, K-04. Even Dr. Solis doesn't get a pulse readout this clean. It's all right. I'm only watching. #speaker:ines #line:chapter_13_021
Check. Check. Check. #speaker:ludo #mood:hold #line:chapter_13_023
Go left. The lamps are on, and there's nobody in there. I looked. #speaker:ludo #line:chapter_13_025
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 14: THE PAGES REWRITE THEMSELVES. Direct Confrontation (Sector IV).
// ---------------------------------------------------------------------------
=== chapter_14
~ seen += ch14
~ learn(8)
Eleventh week. Philippa's desk. The lamp's off. She has stopped stamping. #card:CHAPTER FOURTEEN: THE PAGES REWRITE THEMSELVES #speaker:titlecard #sfx:slate #line:chapter_14_001
Come in, and pull the door to. They can still hear us. It just takes them a little longer. #speaker:supervisor #mood:hush #line:chapter_14_003
These are your orders, from the last few weeks. Look at the blue ink at the bottom of the page. #speaker:supervisor #line:chapter_14_005
Retention calls it line noise. Loss Prevention sweeps your quarters every dawn looking for an intruder. #speaker:supervisor #line:chapter_14_007
Bram and Petrus bring clean copies down at five. They put dry socks on over their boots, so as not to wake you. #speaker:supervisor #line:chapter_14_008
Whose writing is it? #speaker:k04 #line:chapter_14_009
-> ch14_menu

= ch14_menu
* [Wait. #line:chapter_14_010]
    Yours, K. I kept the first sheet. Match the slant against your morning receipt. #speaker:supervisor #mood:hold #line:chapter_14_012
    ~ learn(8)
    -> ch14_truth
* [Ask what it says. #line:chapter_14_013]
    ~ learn(3)
    What did I write? #speaker:k04 #line:chapter_14_014
    Small revisions at first. Moved patrols, corrected gauges, repeated notes on the umbrella count. #speaker:supervisor #line:chapter_14_015
    And along the bottom, the same line every night. #speaker:supervisor #line:chapter_14_016
    -> ch14_menu

= ch14_truth
At 04:04 you rise asleep, walk to the desk in Quarters 4-K, and write. #speaker:supervisor #line:chapter_14_018
K-03 did the same in his final week. Same hour, same line. They scrubbed him twice, then sent him down. #speaker:supervisor #line:chapter_14_019
Orders were to burn these. I kept them under my desk. #speaker:supervisor #line:chapter_14_020
You'd be in trouble for this. Why keep them? #speaker:k04 #line:chapter_14_021
Everything else that crosses this desk is scheduled, K. Nobody scheduled these. Look at the last page: "Turn off the rain." #speaker:supervisor #line:chapter_14_022
-> ch14_confront

= ch14_confront
* [Ask if any of it was ever won. #line:chapter_14_025]
    ~ learn(5)
    Tenement Row. The Foundry. All those people I fought. Was that only to keep a number at ninety-nine? #speaker:k04 #mood:hold #line:chapter_14_026
    The canister always near the crowd. Eighty-centimetre ducts for seventy-four-centimetre shoulders. Pell stocking fresh clips right as you ran dry. I filed every requisition. #speaker:supervisor #line:chapter_14_028
    You were not winning, K. You were being kept engaged inside a wet box with a lid. #speaker:supervisor #line:chapter_14_029
* [Ask about the pain, and the memories. #line:chapter_14_030]
    ~ learn(5)
    My ribs broke. I felt it. And there's something I nearly remember, just before I wake up. Is that made up as well? #speaker:k04 #line:chapter_14_031
    It hurt because it hurt. Nobody could have written that for you. #speaker:supervisor #line:chapter_14_032
    They repair you overnight without logging it. The half-memories were seeded to fill dead space—K-03's before yours. #speaker:supervisor #line:chapter_14_033
    One thing in this facility belongs solely to you: what you write at 04:04. #speaker:supervisor #line:chapter_14_034
* [Ask if she was told to say this. #line:chapter_14_035]
    ~ learn(4)
    How do I know this isn't one more of their ideas? You telling me. Me wanting to go down there and stop it. #speaker:k04 #line:chapter_14_036
    I checked. They hold contingency files for riots, sabotage, and berserk failure. None for an operative who simply stops. #speaker:supervisor #line:chapter_14_038
- -> ch14_choice

= ch14_choice
* [Read it aloud. #line:chapter_14_039]
    ~ learn(6)
    "Turn off the rain." Every single page, Philippa. #speaker:k04 #line:chapter_14_040
    Forty sheets of it, all in your hand. #speaker:supervisor #line:chapter_14_041
* [Hold the pages over the lamp. #line:chapter_14_042]
    ~ burned_pages = true
    ~ learn(2)
    Don't burn them—they'll only steam and print again by morning. And I'd have lost yours. #speaker:supervisor #line:chapter_14_044
* [Ask for the pen. #line:chapter_14_045]
    ~ has_pen = true
    ~ bump(trust_supervisor, 2)
    ~ learn(8)
    Have you got the pen? The one I use. #speaker:k04 #line:chapter_14_046
    Issued to K-03's locker, then yours. Writes under water. I tested it in Odalys's sink. #speaker:supervisor #line:chapter_14_048
- Listen before you reach the Spire Gate. At the bottom of the charter sits Standing Order Zero. #speaker:supervisor #line:chapter_14_050
~ heard_standing_order = true
If you stop in Sub-Level 00—neither fighting nor advancing—the whole facility halts and waits for instruction. #speaker:supervisor #line:chapter_14_051
Who tells it? #speaker:k04 #line:chapter_14_052
Nobody. Whoever drafted it assumed someone would always sit upstairs watching. Nobody has sat there for years. #speaker:supervisor #line:chapter_14_053
I have left the final page unstamped. #speaker:supervisor #mood:hold #line:chapter_14_056
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST III (OPTIC SANCTUARY) REACTIVE KNOTS:
// Pell Hargreave (QM-03), Dr. Maren Solis (OPT-03), Philippa Marrow (ARC-03),
// Odalys Frame (MOD-03), Teddy Vasquez-Moll (TEL-03), Ludo Fennimore (GATE-03).
// ---------------------------------------------------------------------------
=== hub3_solis_arrival ===
Outpost III, K-04. Optic Sanctuary. Cold after the Foundry, and Philippa didn't mention every overhead slat is mirrored. #speaker:solis #mood:hush #line:hub3_solis_arrival_002
Before I touched a dial, every reflection in this bay already converged on your eyes. #speaker:solis #line:hub3_solis_arrival_003
* [Zero the 400nm lamp #line:hub3_solis_arrival_004]
    Put the violet filter in. And check the seal. #speaker:k04 #line:hub3_solis_arrival_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    Seated. You'll hold clean contrast when Bloom Gallery fires its arrays. Blink twice for me. #speaker:solis #line:hub3_solis_arrival_006
* [Ask about the ceiling #line:hub3_solis_arrival_007]
    Why's the ceiling already at my height? #speaker:k04 #line:hub3_solis_arrival_008
    ~ bump(trust_solis, 1)
    ~ learn(2)
    Every overhead slat is angled for a single 1.7-metre sightline. I checked your height against the jig. #speaker:solis #line:hub3_solis_arrival_009
* [Clear the bench #line:hub3_solis_arrival_010]
    I can see fine. I'll start with the north gallery. #speaker:k04 #line:hub3_solis_arrival_011
    Watch backlit glass in Bloom Gallery. Your reflection lags half a beat down there. Don't wait on it. #speaker:solis #line:hub3_solis_arrival_012
- -> DONE

=== hub3_pell_arrival ===
It's called the Optic Sanctuary, K-04. Dr. Solis warned me about the glare, and my crates got here forty minutes before you did. #speaker:merchant #line:hub3_pell_arrival_002
I opened the top one and I thought, it'll be ballast. It was cells and stims. Exactly what you ran out of in the Foundry. Exactly. #speaker:merchant #line:hub3_pell_arrival_003
* [Draw Gallery supplies #line:hub3_pell_arrival_004]
    I'll have the visor wipes. And cells. #speaker:k04 #line:hub3_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    There you go. Keep the spare seals dry, that courtyard drip's full of rust. I've ruined a shirt already. #speaker:merchant #line:hub3_pell_arrival_006
* [Ask about the crate #line:hub3_pell_arrival_007]
    How did they know what I'd run out of? #speaker:k04 #line:hub3_pell_arrival_008
    ~ learn(2)
    Either they can guess every shot you'll fire, or somebody fills the box first and then sees to it that you need it. I don't sleep well on either. #speaker:merchant #line:hub3_pell_arrival_009
* [Leave the rail #line:hub3_pell_arrival_010]
    It's all there. I'll look at the bounties. #speaker:k04 #line:hub3_pell_arrival_011
    Keep your scrip in an inside pocket. And come back and stand here a bit, if you've time. It's a big room. #speaker:merchant #line:hub3_pell_arrival_012
- -> DONE

=== hub3_philippa_arrival ===
You are signed in to Outpost III, K-04. Three wings off this gallery: Bloom Gallery, Triptych Monolith, Polarized Prism. #speaker:supervisor #sfx:stamp #line:hub3_philippa_arrival_002
Inspect the blueprint first. Odalys confirmed every duct measures eighty centimetres against your seventy-four-centimetre shoulders. #speaker:supervisor #line:hub3_philippa_arrival_003
* [Note the measurement #line:hub3_philippa_arrival_004]
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    Eighty. Put it with the ones from the Foundry. #speaker:k04 #line:hub3_philippa_arrival_005
    Stamped in ink. It will remain there tomorrow. Bloom Gallery coordinates are queued. #speaker:supervisor #line:hub3_philippa_arrival_006
* [Ask about Bloom Gallery #line:hub3_philippa_arrival_007]
    What's waiting in Bloom Gallery? #speaker:k04 #line:hub3_philippa_arrival_008
    ~ learn(1)
    Sentinels that reflect incoming fire, plus the Ultraviolet Regulator driving the overhead sweep lamps. #speaker:supervisor #line:hub3_philippa_arrival_009
* [Go to Bloom Gallery #line:hub3_philippa_arrival_010]
    I have it. I'm going. #speaker:k04 #line:hub3_philippa_arrival_011
    Keep your radio open past the door. Violet glare halves the signal; static is preferable to silence. #speaker:supervisor #line:hub3_philippa_arrival_012
- -> DONE

=== hub3_solis_bloom_clear ===
Bloom Gallery's clear, Ultraviolet Regulator down. Your baffles held; my pulse didn't. #speaker:solis #mood:hush #line:hub3_solis_bloom_clear_002
Teddy and I checked your visor playback. Those mural mirrors are one-way observation glass—400-nanometre optics tracking you from the dark side. #speaker:solis #line:hub3_solis_bloom_clear_003
* [Note where the windows are #line:hub3_solis_bloom_clear_004]
    ~ bump(trust_solis, 2)
    ~ learn(3)
    Put them against Central's map. #speaker:k04 #line:hub3_solis_bloom_clear_005
    Already cross-checked. Solid concrete on every blueprint—they built a dark ring all around your route. #speaker:solis #line:hub3_solis_bloom_clear_006
* [Set the visor for Triptych Monolith #line:hub3_solis_bloom_clear_007]
    It's Triptych Monolith next. There'll be light from behind. #speaker:k04 #line:hub3_solis_bloom_clear_008
    ~ bump(trust_solis, 1)
    ~ learn(1)
    Stepped down two notches. When those slabs pivot, they flash. Drop your eyes to the floor on the hinge groan. #speaker:solis #line:hub3_solis_bloom_clear_009
* [Clear the bench #line:hub3_solis_bloom_clear_010]
    I'll remember the windows. I'm going to the workbench. #speaker:k04 #line:hub3_solis_bloom_clear_011
    Skip looking into dark panes, K-04. Lamp's off, glass still holds body heat on the far side. #speaker:solis #line:hub3_solis_bloom_clear_012
- -> DONE

=== hub3_odalys_bloom_clear ===
Fourteen threads to the centimetre, left-hand. So Bloom Gallery's dark. Your shoulder caught most of that. Does it lift? #speaker:proptable #line:hub3_odalys_bloom_clear_002
These bolts came out of the Ultraviolet Regulator's knee. I know them. I turned that thread myself, for K-03's left brace. I only ever did it the once. #speaker:proptable #line:hub3_odalys_bloom_clear_003
* [Compare the bolts #line:hub3_odalys_bloom_clear_004]
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 2)
    ~ learn(2)
    Hold it up against my forearm. #speaker:k04 #line:hub3_odalys_bloom_clear_005
    Same alloy bar, same lathe chatter. One billet sawed into two halves—you and them. #speaker:proptable #line:hub3_odalys_bloom_clear_006
* [Have the sockets tightened #line:hub3_odalys_bloom_clear_007]
    Tighten the sockets. I'm going to Triptych Monolith. #speaker:k04 #line:hub3_odalys_bloom_clear_008
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    They're tight. When one of those slabs comes down, let your knees go with it. I can mend a knee, but I'd rather not. #speaker:proptable #line:hub3_odalys_bloom_clear_009
* [Get down from the bench #line:hub3_odalys_bloom_clear_010]
    It's all holding. I'm going. #speaker:k04 #line:hub3_odalys_bloom_clear_011
    If you see a prism housing in Triptych Monolith that isn't broken, bring it. Good glass is worth double. And I like to look at it. #speaker:proptable #line:hub3_odalys_bloom_clear_012
- -> DONE

=== hub3_philippa_bloom_clear ===
Bloom Gallery is clear, K-04. Central's confirmation beat your transmission by seven seconds—Teddy logged the lag. #speaker:supervisor #sfx:click #line:hub3_philippa_bloom_clear_002
Triptych Monolith is queued next. An unlisted Cell Seven bunker sits behind the center panels. Inspect it. #speaker:supervisor #line:hub3_philippa_bloom_clear_003
* [Ask about the seven seconds #line:hub3_philippa_bloom_clear_004]
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    How did they know before you did? #speaker:k04 #line:hub3_philippa_bloom_clear_005
    Traffic routes upstairs first. Seven seconds is reading time. Check that bunker. #speaker:supervisor #line:hub3_philippa_bloom_clear_006
* [Ask about Triptych Monolith #line:hub3_philippa_bloom_clear_007]
    What's guarding Triptych Monolith? #speaker:k04 #line:hub3_philippa_bloom_clear_008
    ~ learn(1)
    The Three-Panel Warden. Rotating shields, flanking sentinels, tight clearance. Pace yourself. #speaker:supervisor #line:hub3_philippa_bloom_clear_009
* [Go to Triptych Monolith #line:hub3_philippa_bloom_clear_010]
    I'll do Triptych Monolith. #speaker:k04 #line:hub3_philippa_bloom_clear_011
    Bring me any printed sheets from that bunker. Paper survives the night. #speaker:supervisor #line:hub3_philippa_bloom_clear_012
- -> DONE

=== hub3_teddy_triptych_clear ===
That's Triptych Monolith done, and The Three-Panel Warden, K-04. I opened the bag you brought up from the Cell Seven bunker. I hope you don't mind. #speaker:dubbing #mood:hush #line:hub3_teddy_triptych_clear_002
{seen ? ch08:Look at sheet two. It's how fast you dodge, again, and Quarters 4-K at one to one. Same print run as the copy you brought out of their command post. They've been handing you round.|Look at sheet two. I thought it'd be a manifesto. It's a table of how fast you dodge. And a floor plan, one to one, of Quarters 4-K.} #speaker:dubbing #line:hub3_teddy_triptych_clear_003
* [Check the numbers #line:hub3_teddy_triptych_clear_004]
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    Are those right? Put them next to what I did in Triptych Monolith. #speaker:k04 #line:hub3_teddy_triptych_clear_005
    They're right to the thousandth. Cell Seven didn't steal these, K-04. Retention printed them, off your own visor, and gave them out. #speaker:dubbing #line:hub3_teddy_triptych_clear_006
* [Look at the plan of Quarters 4-K #line:hub3_teddy_triptych_clear_007]
    ~ bump(trust_dubbing, 1)
    ~ learn(2)
    {seen ? ch08:Ysolde Kray gave me one of those. What's on this one that isn't on mine?|What are rebels doing with a drawing of my room?} #speaker:k04 #line:hub3_teddy_triptych_clear_008
    Ten hooks. The boiler, at sixty-three point seven. The clock, stopped at four oh four. And a Continuity number by each one, for when they changed it. #speaker:dubbing #line:hub3_teddy_triptych_clear_009
* [Leave the Telemetry Wall #line:hub3_teddy_triptych_clear_010]
    Keep those somewhere off the line. I'm going to Polarized Prism. #speaker:k04 #line:hub3_teddy_triptych_clear_011
    Locked in my drawer. Hold on—drop your audio gain in Polarized Prism. Those splitters hum right before discharge. #speaker:dubbing #line:hub3_teddy_triptych_clear_012
- -> DONE

=== hub3_pell_triptych_clear ===
The Three-Panel Warden's scrap, K-04. And the good plating's just come free on my terminal. I hadn't asked. I'd only just thought of asking. #speaker:merchant #line:hub3_pell_triptych_clear_002
It's made for ruby beams. And what have they got in Polarized Prism? You see. Three decimal places, I looked it up. #speaker:merchant #line:hub3_pell_triptych_clear_003
* [Buy Polarized Prism shielding #line:hub3_pell_triptych_clear_004]
    I'll have it. And look at my power while you're there. #speaker:k04 #line:hub3_pell_triptych_clear_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    It's in, and it's even. That should dull Ruby Chevron Prime a bit, long enough for you to get up close. #speaker:merchant #line:hub3_pell_triptych_clear_006
* [Ask if it's always like this #line:hub3_pell_triptych_clear_007]
    ~ bump(trust_merchant, 1)
    ~ learn(2)
    Is there always a crate, just before it gets bad? #speaker:k04 #line:hub3_pell_triptych_clear_008
    Every shift since your first week, K-04. Never quite easy, and never the end of you. I used to be proud of my timing. #speaker:merchant #line:hub3_pell_triptych_clear_009
* [Leave the rail #line:hub3_pell_triptych_clear_010]
    I've got what I need. I'm going to Philippa. #speaker:k04 #line:hub3_pell_triptych_clear_011
    Mind the chrome in Polarized Prism. I'll put something hot by for after. #speaker:merchant #line:hub3_pell_triptych_clear_012
- -> DONE

=== hub3_philippa_triptych_clear ===
Two of three, K-04. Only Polarized Prism stands between Outpost III and the deep shaft. #speaker:supervisor #sfx:stamp #line:hub3_philippa_triptych_clear_002
Both targets occupy the final chamber: Ruby Chevron Prime and Chrome Dreadnought. I verified the roster twice. #speaker:supervisor #line:hub3_philippa_triptych_clear_003
* [Accept Polarized Prism clearance #line:hub3_philippa_triptych_clear_004]
    I'll have the card. Open Polarized Prism. #speaker:k04 #line:hub3_philippa_triptych_clear_005
    ~ bump(trust_supervisor, 1)
    ~ learn(1)
    Cleared. Once Chrome Dreadnought falls, see Ludo Fennimore for transit to Outpost IV. #speaker:supervisor #line:hub3_philippa_triptych_clear_006
* [Ask what's below #line:hub3_philippa_triptych_clear_007]
    What's down there, in Sector Four? #speaker:k04 #line:hub3_philippa_triptych_clear_008
    ~ learn(2)
    Outpost IV, the Bleached Sanctuary. White walls, bare drafting lines, no wet concrete. #speaker:supervisor #line:hub3_philippa_triptych_clear_009
* [Go to Polarized Prism #line:hub3_philippa_triptych_clear_010]
    Last one here. I'm going. #speaker:k04 #line:hub3_philippa_triptych_clear_011
    Stay clear of crossing ruby beams, and never pause on the center tile. Chrome Dreadnought tracks hesitation. #speaker:supervisor #line:hub3_philippa_triptych_clear_012
- -> DONE

=== hub3_solis_prism_clear ===
Polarized Prism is clear, Chrome Dreadnought down. Every mirror in Sector Three just dropped off tracking. #speaker:solis #mood:hush #line:hub3_solis_prism_clear_002
Ludo will clear you for Outpost IV, Bleached Sanctuary. Solid white down there—let me fit pale baffles before the glare splits your skull. #speaker:solis #line:hub3_solis_prism_clear_003
* [Fit the pale baffles #line:hub3_solis_prism_clear_004]
    Go on. I'd like to see where I'm walking. #speaker:k04 #line:hub3_solis_prism_clear_005
    ~ bump(trust_solis, 2)
    ~ learn(2)
    Seated. Sector Four runs so bright you can read bare pencil gridlines in the concrete. #speaker:solis #line:hub3_solis_prism_clear_006
* [Ask about Chrome Dreadnought's eye #line:hub3_solis_prism_clear_007]
    What did you find in Chrome Dreadnought's eye? #speaker:k04 #line:hub3_solis_prism_clear_008
    ~ learn(2)
    An optical timing rig—zero targeting circuitry. While you dismantled it, it clocked your split times. #speaker:solis #line:hub3_solis_prism_clear_009
* [Go to the Transit Gate #line:hub3_solis_prism_clear_010]
    I can see. I'm going to Fennimore. #speaker:k04 #line:hub3_solis_prism_clear_011
    Watch your footing in White Void, K-04. Zero shadows—depth perception fails until your boot strikes floor. #speaker:solis #line:hub3_solis_prism_clear_012
- -> DONE

=== hub3_ludo_all_zones_clear ===
Bloom Gallery, Triptych Monolith, Polarized Prism. And Chrome Dreadnought, I heard that one from here. You're cleared for Outpost IV, K-04. #speaker:gate #sfx:clank #line:hub3_ludo_all_zones_clear_002
There's a thing on this drawing. The wall between the Optic Sanctuary and the Bleached Sanctuary. It says it's zero millimetres thick. I've been leaning on it. #speaker:gate #line:hub3_ludo_all_zones_clear_003
* [Accept Outpost IV transit clearance #line:hub3_ludo_all_zones_clear_004]
    Start the lift. I'm going to the Bleached Sanctuary. #speaker:k04 #line:hub3_ludo_all_zones_clear_005
    ~ learn(2)
    It's green. That's Outpost IV, the Bleached Sanctuary, open for you, K-04. #speaker:gate #line:hub3_ludo_all_zones_clear_006
* [Ask about the wall #line:hub3_ludo_all_zones_clear_007]
    ~ learn(3)
    How do you get a lift through a wall that isn't there? #speaker:k04 #line:hub3_ludo_all_zones_clear_008
    You don't. I don't think we go through anything. I think somebody changes the lights, and I open the door. #speaker:gate #line:hub3_ludo_all_zones_clear_009
* [Board the Sector Four lift #line:hub3_ludo_all_zones_clear_010]
    That's all of them. Going down to Outpost IV. #speaker:k04 #line:hub3_ludo_all_zones_clear_011
    Pins are out. It's very bright over there, so open your eyes slowly. That's what I do. #speaker:gate #line:hub3_ludo_all_zones_clear_012
- There. Choose Transit to Outpost IV. Give your eyes a second when the doors open. #speaker:gate #line:hub3_ludo_all_zones_clear_020
-> DONE

=== hub3_odalys_post_story ===
{ ending == "renewal":
    -> renewed_odalys
}
Everything's stopped, K-04, and the steel's still sharp. Even Pell's stopped yelling about requisitions. Come in out of the door. #speaker:proptable #mood:hush #line:hub3_odalys_post_story_002
Every joint in your left arm came off K-03's frame. Held up through the whole run, and so did you. #speaker:proptable #line:hub3_odalys_post_story_003
* [Check left forearm seams #line:hub3_odalys_post_story_004]
    Go over the rivets once more. #speaker:k04 #line:hub3_odalys_post_story_005
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    {rivet_kept:Three hundred and twelve, all flush, and the one in your pocket. I knew that. I just wanted to count them with you here.|Three hundred and thirteen, all flush. I knew they were. I just wanted to count them with you here.} #speaker:proptable #line:hub3_odalys_post_story_006
* [Ask what she'll do now #line:hub3_odalys_post_story_007]
    Will you stay, now it's all gone quiet? #speaker:k04 #line:hub3_odalys_post_story_008
    ~ learn(1)
    They're my tools, and the vice is bolted down. Nobody sends me a list in the morning. It's been the best shift in thirty-one years. #speaker:proptable #line:hub3_odalys_post_story_009
* [Leave the workbench #line:hub3_odalys_post_story_010]
    It's holding. Keep that drawer locked, Odalys. #speaker:k04 #line:hub3_odalys_post_story_011
    It's only my sandwich in there now. I lock it anyway. Go carefully. #speaker:proptable #line:hub3_odalys_post_story_012
- -> DONE

=== hub3_teddy_post_story ===
{ ending == "renewal":
    -> renewed_teddy
}
Hear that, K-04? No. That's just it. No twenty-eight hertz, no rain out of the ceiling. Odalys says even her bench is quiet. #speaker:dubbing #mood:hold #line:hub3_teddy_post_story_002
And the mirrors are only mirrors. I pulled a face in one this morning, and it didn't go anywhere. #speaker:dubbing #line:hub3_teddy_post_story_003
* [Check the dead cable #line:hub3_teddy_post_story_004]
    Is there anything at all on the cable to the Spire? #speaker:k04 #line:hub3_teddy_post_story_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    Nothing. I sat with it for a day. Whoever was at the other end has put the phone down. #speaker:dubbing #line:hub3_teddy_post_story_006
* [Ask about the tape in his boot #line:hub3_teddy_post_story_007]
    Have you still got that tape in your boot? #speaker:k04 #line:hub3_teddy_post_story_008
    ~ learn(1)
    Still there. I walk a bit crooked, but I like knowing. If that rain ever starts up again, I've got one thing that's real. #speaker:dubbing #line:hub3_teddy_post_story_009
* [Go back to the gallery #line:hub3_teddy_post_story_010]
    That's all I wanted to know. Enjoy the quiet, Teddy. #speaker:k04 #line:hub3_teddy_post_story_011
    I am. I didn't know it had so much in it. #speaker:dubbing #line:hub3_teddy_post_story_012
- -> DONE
