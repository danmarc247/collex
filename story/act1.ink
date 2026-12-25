// ============================================================================
// COLLEX // act1.ink : Story phase I, THE AUTHORIZED SWEEP (Sector I)
// Chapters 1 to 4. 100% grounded corporate-dystopian sci-fi.
// Zero film terms, zero early unreality hints.
//   ch01 CYCLE FORTY-ONE           log        story 5
//   ch02 THE FOURTH COFFEE         talk       story 7   merchant
//   ch03 APPROVED UPRISING         broadcast  story 8
//   ch04 RESIDENTIAL UNIT 4-K      log        story 3
// ============================================================================

=== chapter_01
~ seen += ch01
~ learn(2)
Cycle forty-one. Recovered black-box audio from Sub-Level 00 drainage conduit. #card:CHAPTER ONE: CYCLE FORTY-ONE #speaker:titlecard #sfx:slate #line:chapter_01_001
-> take_41

// ---------------------------------------------------------------------------
// CHAPTER 2: THE FOURTH COFFEE. Merchant-09 at Staging Bay 04.
// ---------------------------------------------------------------------------
=== chapter_02
~ seen += ch02
~ learn(2)
Shift Cycle One. Outpost-04. Atmospheric condensate: moderate. #card:CHAPTER TWO: THE FOURTH COFFEE #speaker:titlecard #sfx:slate #line:chapter_02_001
14:40 local. The coffee machine finishes filling a canister and forgets to chime. #speaker:stage #mood:hush #line:chapter_02_002
How many coffees today, K? Don't count the one I spilled. #speaker:merchant #line:chapter_02_003
* [Three. #line:chapter_02_004]
    Three. #speaker:k04 #line:chapter_02_005
    Three. You look like three. It's the fourth one that starts looking back. #speaker:merchant #line:chapter_02_006
* [Why does it matter? #line:chapter_02_007]
    Why does it matter? #speaker:k04 #line:chapter_02_008
    It doesn't, to me. Upstairs keeps a tally of what each of you drinks on a shift. I just fill it in. #speaker:merchant #line:chapter_02_009
* [I don't drink coffee. #line:chapter_02_010]
    I don't drink coffee. #speaker:k04 #line:chapter_02_011
    You do. They put it in the ration that goes in your arm. Same stuff, you just miss out on the smell. #speaker:merchant #line:chapter_02_012
- I like the fourth. Hands go quiet, about when the third one has let you down. #speaker:merchant #line:chapter_02_013
Pell Hargreave chews his gum in a slow, flat rhythm and watches the boiler gauge instead of you. #speaker:stage #line:chapter_02_014
Know how hot this thing runs? Sixty-three point seven degrees. I put a thermometer in it once. #speaker:merchant #line:chapter_02_015
Warm enough that you can feel your fingers. Cool enough to get it down when the siren goes. #speaker:merchant #line:chapter_02_016
Same in every sector, they tell me. Somebody sat in a room and decided that. I think about them a lot. #speaker:merchant #line:chapter_02_017
-> ch02_menu

= ch02_menu
* [Ask if he sells umbrellas. #line:chapter_02_018]
    Do you have an umbrella back there? #speaker:k04 #line:chapter_02_019
    No. Nobody does. Ordinance Q2, all the lower wards. The patrol drones can't follow you if they can't see how you walk. #speaker:merchant #line:chapter_02_020
    I used to buy for the district, you know. Before the ordinance. I ordered four thousand of them. Wooden handles, brass ribs. Lovely things. #speaker:merchant #line:chapter_02_021
    Want to know where they went? #speaker:merchant #line:chapter_02_022
    Where? #speaker:k04 #line:chapter_02_023
    Freight Spur Nine. They sat there in the rain, in their crates. I'd lost my job before lunch. #speaker:merchant #line:chapter_02_024
    Out at nine, back at ten as Merchant-09, down here. Better dentist. My shirts haven't been dry since. #speaker:merchant #line:chapter_02_025
    ~ learn(3)
    -> ch02_menu
* [Ask what's in the cup. #line:chapter_02_026]
    What do you put in it, Pell? #speaker:k04 #line:chapter_02_027
    Coffee, more or less. Sugar, salts, and a drop of something so your hands don't shake. #speaker:merchant #line:chapter_02_028
    Will it close a wound? #speaker:k04 #line:chapter_02_029
    No. It'll keep your knees under you till you find a med-kit. That's all I've ever asked of it. #speaker:merchant #line:chapter_02_030
    ~ learn(1)
    -> ch02_menu
* [Say nothing. Listen to the rain. #line:chapter_02_031]
    Rain ticks on the vent covers overhead, stops, and starts again somewhere further along. #speaker:stage #mood:hold #line:chapter_02_032
    Pell looks at the gauge, then at you, then at the gauge. He wipes a clean bit of counter. #speaker:stage #line:chapter_02_033
    Not a talker. That's all right. Security like the quiet ones. #speaker:merchant #line:chapter_02_034
    I talk enough for two anyway. Careful with questions down here, though. The coffee's the only thing that's free. #speaker:merchant #line:chapter_02_035
    ~ learn(2)
    -> ch02_menu
* [Let him go on. #line:chapter_02_036]
    -> ch02_turn

= ch02_turn
Pell leans across the steel counter. When he speaks again it is hardly louder than the fan. #speaker:stage #line:chapter_02_037
Security had your file out this morning. I didn't ask to be in it. They told me to put something to you and write down what you say. #speaker:merchant #line:chapter_02_038
What do you remember? From before they gave you the room. Quarters 4-K. #speaker:merchant #line:chapter_02_039
* [Nothing. Honestly. #line:chapter_02_040]
    Nothing. Honestly. #speaker:k04 #line:chapter_02_041
    ~ bump(trust_merchant, 1)
    ~ learn(4)
    Nothing at all. No, well. Thank you for not making something up. #speaker:merchant #line:chapter_02_042
* [Who wants to know? #line:chapter_02_043]
    Who wants to know? #speaker:k04 #line:chapter_02_044
    ~ learn(5)
    There's three offices run Sector Zero. Continuity has the pipes and the paperwork. Retention has the stores, and people like me. #speaker:merchant #line:chapter_02_045
    Loss Prevention is the third. Security's theirs, and the sweeps. I'm Retention, I keep the shelves full and the kettle on. #speaker:merchant #line:chapter_02_046
    It doesn't make me popular with the other two. #speaker:merchant #line:chapter_02_047
* [Pick up the cup and step back. #line:chapter_02_048]
    ~ bump(trust_merchant, -1)
    ~ learn(1)
    You lift the canister off the tray. It is warm all the way round, and somebody has wiped the rim. #speaker:stage #line:chapter_02_049
    That's an answer too. I'll have to write it down, you know. They like those best. #speaker:merchant #line:chapter_02_050
- The coffee machine clanks once and lets out its steam. #speaker:stage #sfx:clank #line:chapter_02_051
The airlock opens. Kaz Dedrick of Internal Security comes in without wiping his boots. #speaker:stage #line:chapter_02_052
Pell. The board. #speaker:kaz #line:chapter_02_053
Pell hands over a yellow waterproof clipboard. There is a name on the back, too faded to read. #speaker:stage #line:chapter_02_054
Kaz touches his earpiece, listens for two seconds, and swings the clipboard edge straight across Pell's jaw. #speaker:stage #sfx:crack #line:chapter_02_055
It is short and practised. It makes the sound of a drawer being shut. #speaker:stage #line:chapter_02_056
Pell goes down on one knee beside the counter, still holding his gum in his teeth. He does not look surprised. #speaker:stage #line:chapter_02_057
That wasn't on this morning's sheet. #speaker:merchant #line:chapter_02_058
Kaz puts his boot to the coffee machine. It slides four inches, and a spare canister rolls across the wet linoleum to your toe. #speaker:stage #line:chapter_02_059
You hand things out, you write them down. All right? #speaker:kaz #line:chapter_02_060
-> ch02_after

= ch02_after
* [Step between them. #line:chapter_02_061]
    You step in close enough to smell the rain on Kaz's coat. He looks at your visor, and then down at his own knuckles. #speaker:stage #line:chapter_02_062
    Easy, K-04. He's behind on his paperwork. Stay out of it. #speaker:kaz #line:chapter_02_063
    ~ bump(trust_merchant, 2)
    ~ learn(4)
    Kaz backs off toward the airlock, flexing his thumb. He holsters the baton on the second try. #speaker:stage #line:chapter_02_064
* [Stay where you are. #line:chapter_02_065]
    You stay by the machine. The canister rocks against your boot and settles. #speaker:stage #line:chapter_02_066
    ~ bump(trust_merchant, -1)
    ~ learn(2)
    Kaz nods to you on his way past, the way people nod to someone who has held a door. #speaker:stage #line:chapter_02_067
* [Pick up the canister and read the tag. #line:chapter_02_068]
    ~ kept_receipt = true
    ~ learn(5)
    You pick up the canister. Under the rim, still damp, is a narrow paper slip. #speaker:stage #line:chapter_02_069
    DISPATCH 0004. ONE (1) RATION CANISTER, 63.7C. TIME: 14:40. RECIPIENT VITALS: NOMINAL. #speaker:telescreen #line:chapter_02_070
    Nominal. #speaker:k04 #line:chapter_02_071
- Kaz leaves. The door takes a long time to close behind him, and nobody says anything until it has. #speaker:stage #mood:hush #line:chapter_02_072
Pell presses a shop rag to his lip. It comes away red, and brown from the coffee. #speaker:stage #line:chapter_02_073
Try not to be interesting for a while, K. They come round more often than they used to. #speaker:merchant #line:chapter_02_074
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 3: APPROVED UPRISING. Ward Authority broadcast.
// ---------------------------------------------------------------------------
=== chapter_03
~ seen += ch03
~ learn(2)
Shift Cycle One. All-sector public telemetry bulletin. #card:CHAPTER THREE: APPROVED UPRISING #speaker:titlecard #sfx:static #line:chapter_03_001
Good evening, Sector Zero. This is the twenty-one hundred hours grid dispatch. #speaker:telescreen #line:chapter_03_002
Lead bulletin: insurgent faction Cell Seven has breached water-tower relays across Tenement Row. #speaker:telescreen #line:chapter_03_003
Under Municipal Stability Code, occupation of three rooftops and one depot is logged under Containment Zone Four. #speaker:telescreen #line:chapter_03_004
Continuity Administrator Dagny Orloff-Pryce issued a clarifying directive at twenty hundred hours. #speaker:telescreen #line:chapter_03_005
Civil disruptions must be filed seventy-two hours in advance. Hospitals require time to switch to reserve power. #speaker:dagny #line:chapter_03_006
Sabotage outside designated blackout windows carries mandatory asset forfeiture. #speaker:dagny #line:chapter_03_007
Ward Enforcer Unit K-04, designated The Needle, has entered Tenement Row to restore relay pressure. #speaker:telescreen #line:chapter_03_008
Monitors track K-04 advancing through heavy runoff toward Junction Seven. #speaker:telescreen #line:chapter_03_009
Remain indoors behind sealed blast shutters until perimeter clearance tones sound. #speaker:telescreen #line:chapter_03_010
The Needle operates under direct Ward Authority mandate. Do not obstruct patrol corridors. #speaker:telescreen #line:chapter_03_011
Weather Control update. #speaker:telescreen #line:chapter_03_012
Tonight: heavy condensate. Tomorrow: sustained acid precipitation across all lower tiers. #speaker:telescreen #line:chapter_03_013
Personal weather canopies remain prohibited under Drone Visibility Ordinance Q2. #speaker:telescreen #line:chapter_03_014
Daily civic poll: do you feel protected by Ward Security? #speaker:telescreen #line:chapter_03_015
Option one: affirmative. Option two: affirmative, request additional patrols. #speaker:telescreen #line:chapter_03_016
Ninety-nine point four percent of active terminals logged option one before lock. #speaker:telescreen #line:chapter_03_017
Foundry Vaults Level Three: cease striking bulkhead pipes with metal tools. #speaker:telescreen #line:chapter_03_018
Pipe vibration trips false rupture alarms on central pressure telemetry. #speaker:telescreen #line:chapter_03_019
End of Ward Authority transmission. Maintain productivity. #speaker:telescreen #line:chapter_03_020
The news feed drops back to a static corridor monitor. #speaker:telescreen #line:chapter_03_021
A single sodium lamp buzzes above a flooded stairwell grating, casting long reflections across oil-dark water. #speaker:stage #mood:hold #line:chapter_03_022
Rain beats steadily across the concrete lip until the screen cycles back to the grid map. #speaker:stage #line:chapter_03_023
-> DONE

=== chapter_04
~ seen += ch04
~ learn(4)
Cycle Zero. Recovered billeting log from Quarters 4-K. #card:CHAPTER FOUR: RESIDENTIAL UNIT 4-K #speaker:titlecard #sfx:slate #line:chapter_04_001
-> take_apartment

// ---------------------------------------------------------------------------
// SHIFT CYCLE 01 BRIEFING: Vesper Kroll at Outpost-04 Telemetry & Gate Bus.
// ---------------------------------------------------------------------------
=== ch01_kroll_briefing
Shift Cycle One. Outpost-04 Telemetry & Gate Bus. #speaker:titlecard #sfx:static #line:ch01_kroll_briefing_001
Rainwater comes in along the west bulkhead and has made a black pool in front of the lift. Someone has put down a towel. #speaker:stage #mood:hush #line:ch01_kroll_briefing_002
Vesper Kroll is behind the console with one hand on her headset. She holds up a finger for you to wait. #speaker:stage #line:ch01_kroll_briefing_003
K-04. Relay Four caught you at 04:00, then dropped you twice. Fix your transponder. #speaker:kroll #line:ch01_kroll_briefing_004
Cell Seven holds the water tower. We want the pumps back. #speaker:kroll #line:ch01_kroll_briefing_023
Corroded Noir's been sealed since the relay blew. You're first through. #speaker:kroll #line:ch01_kroll_briefing_005
Both lower call boxes are out of service. Last one died at dawn. #speaker:kroll #line:ch01_kroll_briefing_006
Leave your beacon on. Below street level it's all I have. #speaker:kroll #line:ch01_kroll_briefing_007
* [Ask who was on the last call. #line:ch01_kroll_briefing_008]
    Beacon's on. Who was on the line? #speaker:k04 #line:ch01_kroll_briefing_009
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Junction Four mechanic. Called every hour for relief. #speaker:kroll #line:ch01_kroll_briefing_010
    They pulled him out at dawn. Kept the line open till I heard boots. #speaker:kroll #line:ch01_kroll_briefing_011
* [Ask what's waiting down there. #line:ch01_kroll_briefing_012]
    What am I walking into? Send me what you have. #speaker:k04 #line:ch01_kroll_briefing_013
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Sent to your visor. Rust, blind corners, dead power along the east sump. #speaker:kroll #line:ch01_kroll_briefing_014
    Report dead relays. Upstairs counts missing hardware, then calls me. #speaker:kroll #line:ch01_kroll_briefing_015
* [Skip the summary. Open the gate. #line:ch01_kroll_briefing_016]
    Skip the summary. Open the gate. #speaker:k04 #line:ch01_kroll_briefing_017
    ~ bump(trust_kroll, -1)
    Fine. Less talking suits nights. #speaker:kroll #line:ch01_kroll_briefing_018
    Shut your visor past the lower seal. Acid mist pits glass in minutes. #speaker:kroll #line:ch01_kroll_briefing_019
- Kroll throws the brass breaker with one flick of her wrist, without looking for it. #speaker:stage #sfx:clank #line:ch01_kroll_briefing_020
Under the floor grating the locks let go, one after another. #speaker:stage #line:ch01_kroll_briefing_021
Gate Four's armed. Hit Pell if you need gear. Move. #speaker:kroll #line:ch01_kroll_briefing_022
-> DONE

// ---------------------------------------------------------------------------
// POST-ZONE-1 CALIBRATION: Dr. Maren Solis at Outpost-04 Optics & Calibration Bay.
// ---------------------------------------------------------------------------
=== ch02b_solis_calibration
Outpost-04 Optics & Calibration Bay. Post-patrol inspection. #speaker:titlecard #sfx:click #line:ch02b_solis_calibration_001
Dr. Maren Solis pulls the lamp arm down over the bench until its cyan ring settles on your right shoulder. She has not said hello yet. #speaker:stage #mood:hush #line:ch02b_solis_calibration_002
Hold still, K-04. No, let the arm hang. Something's had a good go at that enamel. #speaker:solis #line:ch02b_solis_calibration_003
She lays a steel gauge in the gouge on your pauldron and leans in until her loupe almost touches it. #speaker:stage #line:ch02b_solis_calibration_004
Forty-five degrees, near enough. Down to the white ceramic. It hasn't chipped underneath, so you were lucky or you were quick. #speaker:solis #line:ch02b_solis_calibration_005
That's not shrapnel. That's the head of a punch-press, one of the big ones in the Corroded Noir stamping alleys. Did you stand under it? #speaker:solis #line:ch02b_solis_calibration_006
* [Hold still and tell her how it happened. #line:ch02b_solis_calibration_007]
    The power surged and a press came down across Corridor Four. I turned the pauldron into it. #speaker:k04 #line:ch02b_solis_calibration_008
    ~ bump(trust_solis, 2)
    ~ learn(2)
    You turned into it. Well. At forty-five degrees most of the weight slid off. Square on, I'd be setting your collarbone. #speaker:solis #line:ch02b_solis_calibration_009
    I'll seal it. It'll smell for an hour. And I'm writing down where it hit, in case it aches later. #speaker:solis #line:ch02b_solis_calibration_010
* [Ask if the plate and the visor are all right. #line:ch02b_solis_calibration_011]
    Is the plate cracked? The visor's been pulling to one side. #speaker:k04 #line:ch02b_solis_calibration_012
    ~ bump(trust_solis, 1)
    ~ learn(1)
    The plate's sound. The visor you're right about, it's drifted left. Half a milliradian. Most people wouldn't have noticed. #speaker:solis #line:ch02b_solis_calibration_013
    Ten seconds under the clamp and it'll sit straight again. You can breathe, by the way. #speaker:solis #line:ch02b_solis_calibration_014
* [Pull away. There's another sector to sweep. #line:ch02b_solis_calibration_015]
    Just seal it and let me go. I've another sector to sweep. #speaker:k04 #line:ch02b_solis_calibration_016
    ~ bump(trust_solis, -1)
    Fine. I'll write that you left before I'd finished. I write that a lot. #speaker:solis #line:ch02b_solis_calibration_017
    If you start missing low, in the yellow light, it's the visor and not your hands. Come back then. #speaker:solis #line:ch02b_solis_calibration_018
- Solis swings the lamp clear of your helmet and wipes the rust off her gauge with an oiled rag, tooth by tooth. #speaker:stage #sfx:clank #line:ch02b_solis_calibration_019
That's dry. Don't lean on it tonight, K-04, if you can help it. #speaker:solis #line:ch02b_solis_calibration_020
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST-04 HUB REACTIVE KNOTS: Pell Hargreave, Dr. Maren Solis, Vesper Kroll.
// ---------------------------------------------------------------------------
=== hub_pell_corroded_clear ===
Pell is counting copper slugs into a crate. He loses the number when he hears your boots, and does not seem to mind. #speaker:stage #line:hub_pell_corroded_clear_001
You walked out of the Corroded Noir stamping alleys on your own feet, K-04. The last one came back with no soles on his boots. #speaker:merchant #line:hub_pell_corroded_clear_002
I heard the sump valves go, and then nothing for a while. Never mind. Something to drink, or are you here to buy? #speaker:merchant #line:hub_pell_corroded_clear_003
* [Draw fourth canister #line:hub_pell_corroded_clear_004]
    Same again. The fourth one. #speaker:k04 #line:hub_pell_corroded_clear_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    It's fresh. Get it down before Sub-Deck Media. It's cold there, and your hands will notice. #speaker:merchant #line:hub_pell_corroded_clear_006
* [Ask what copper fetches #line:hub_pell_corroded_clear_007]
    What do you pay for copper from down there? #speaker:k04 #line:hub_pell_corroded_clear_008
    ~ learn(1)
    Twelve scrip a kilo, if you brush the scale off first. Relay coils if you can, and don't sit on them. #speaker:merchant #line:hub_pell_corroded_clear_009
* [Move on #line:hub_pell_corroded_clear_010]
    I'm all right. Going back out. #speaker:k04 #line:hub_pell_corroded_clear_011
    Dry your seals tonight, then. That rust gets into the rubber while you sleep. #speaker:merchant #line:hub_pell_corroded_clear_012
- -> DONE

=== hub_pell_first_death ===
Pell already has a canister open on the counter when you come in. The steam has nearly stopped. He has been waiting a while. #speaker:stage #mood:hush #line:hub_pell_first_death_001
Rough extraction from the lower deck, K-04. Long time on the table. Pulse took forever. #speaker:merchant #line:hub_pell_first_death_002
New plates came up first. Before the medics even called. Don't look at me like that. #speaker:merchant #line:hub_pell_first_death_003
* [Draw the canister #line:hub_pell_first_death_004]
    Leave it there. I'll drink it. #speaker:k04 #line:hub_pell_first_death_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Slowly. And before you go down again, not after. Your grip goes first, and you don't notice. #speaker:merchant #line:hub_pell_first_death_006
* [Ask what it cost #line:hub_pell_first_death_007]
    What do I owe for getting carried out? #speaker:k04 #line:hub_pell_first_death_008
    ~ learn(2)
    Nothing I can see. It goes on somebody else's page, upstairs. I'd leave it there. #speaker:merchant #line:hub_pell_first_death_009
* [Stay silent #line:hub_pell_first_death_010]
    Pell waits a bit, chews twice, and goes back to sorting shells so that you do not have to talk. #speaker:stage #line:hub_pell_first_death_011
    Check your seals before the lift goes. Please. #speaker:merchant #line:hub_pell_first_death_012
- -> DONE

=== hub_maren_corroded_clear ===
Dr. Maren Solis runs a violet lamp down your chest plate. Every seam lights up with rust. #speaker:stage #line:hub_maren_corroded_clear_001
Corroded Noir's done, then. Stand still. You're shedding on my floor, K-04. #speaker:solis #line:hub_maren_corroded_clear_002
There's rust haze over the whole visor. You've been squinting, haven't you? Give me a second to flush it. #speaker:solis #line:hub_maren_corroded_clear_003
* [Zero the reticle #line:hub_maren_corroded_clear_004]
    Go ahead. Straighten the sights while you're there. #speaker:k04 #line:hub_maren_corroded_clear_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    There. That's as straight as I can get them. You'll be glad of it in the Sub-Deck, it's dark. #speaker:solis #line:hub_maren_corroded_clear_006
* [Ask how the glass is #line:hub_maren_corroded_clear_007]
    How long before that stuff eats through the glass? #speaker:k04 #line:hub_maren_corroded_clear_008
    ~ learn(1)
    Three more trips, if you never wash it. So bring me the helmet in between. It's no trouble, I'm here anyway. #speaker:solis #line:hub_maren_corroded_clear_009
* [Skip calibration #line:hub_maren_corroded_clear_010]
    Just wipe it. I'm not staying. #speaker:k04 #line:hub_maren_corroded_clear_011
    ~ bump(trust_solis, -1)
    As you like. I'll put down that I offered. #speaker:solis #line:hub_maren_corroded_clear_012
- -> DONE

=== hub_maren_cyanotype_clear ===
Blue dust falls off your gauntlets onto Solis's clean steel mat. She looks at it, then at you, and lets it go. #speaker:stage #mood:hush #line:hub_maren_cyanotype_clear_001
So that's the Cyanotype Vault. I didn't think your lenses would come back from that brine. I'd put a spare pair out. #speaker:solis #line:hub_maren_cyanotype_clear_002
Those blue walls swallow the rangefinder. There's twenty seconds in your log where you couldn't see a thing. What did you do? #speaker:solis #line:hub_maren_cyanotype_clear_003
* [Have the prism checked #line:hub_maren_cyanotype_clear_004]
    Look at the prism. I think there's salt in it. #speaker:k04 #line:hub_maren_cyanotype_clear_005
    ~ bump(trust_solis, 2)
    ~ learn(2)
    Hardly any. You kept the shutter closed the whole way, didn't you? Good. Nobody ever listens to me about the shutter. #speaker:solis #line:hub_maren_cyanotype_clear_006
* [Ask why they flooded it #line:hub_maren_cyanotype_clear_007]
    Why would anyone flood an archive with that stuff? #speaker:k04 #line:hub_maren_cyanotype_clear_008
    ~ learn(2)
    Paper rots down here. Steel etched in blue doesn't. There are building plans in there thirty years old, and you can still read every one. #speaker:solis #line:hub_maren_cyanotype_clear_009
* [Clear the bench #line:hub_maren_cyanotype_clear_010]
    Wash the salt off and sign my sheet. #speaker:k04 #line:hub_maren_cyanotype_clear_011
    Signed. Vesper Kroll has the lift to Outpost II. Go and see her, she's been asking. #speaker:solis #line:hub_maren_cyanotype_clear_012
- -> DONE

=== hub_kroll_corroded_clear ===
Vesper Kroll flips a switch, and the lamp for Zone One goes from red to green. She looks at it a moment longer than she needs to. #speaker:stage #sfx:click #line:hub_kroll_corroded_clear_001
Corroded Noir pressure's back. Held your ping the whole way, minus press noise. #speaker:kroll #line:hub_kroll_corroded_clear_002
Two left before the big lock: Sub-Deck Media and Cyanotype Vault. #speaker:kroll #line:hub_kroll_corroded_clear_003
* [Ask for the next coordinates #line:hub_kroll_corroded_clear_004]
    Send me the way to both of them. #speaker:k04 #line:hub_kroll_corroded_clear_005
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Uploaded. Sub-Deck intercoms echo. Check it's my voice before you answer. #speaker:kroll #line:hub_kroll_corroded_clear_006
* [Tell her about the gauges #line:hub_kroll_corroded_clear_007]
    The sump gauges were reading high before I pulled the breaker. #speaker:k04 #line:hub_kroll_corroded_clear_008
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Knew it. Upstairs claims those gauges read clean. Keeping your log. #speaker:kroll #line:hub_kroll_corroded_clear_009
* [Go back out #line:hub_kroll_corroded_clear_010]
    Understood. I'm going back down. #speaker:k04 #line:hub_kroll_corroded_clear_011
    Beacon on. Two more and the Outpost II lift opens. #speaker:kroll #line:hub_kroll_corroded_clear_012
- -> DONE

=== hub_kroll_all_zones_clear ===
All three Sector One lamps are green above the gate console. Kroll pulls a heavy brass pin out of the board and rubs the mark it left on her palm. #speaker:stage #sfx:clank #line:hub_kroll_all_zones_clear_001
Corroded Noir, Sub-Deck, Cyanotype. All green. First time on my watch. #speaker:kroll #line:hub_kroll_all_zones_clear_002
Freight token for Outpost II is yours. Sign the departure seal at the gate console. #speaker:kroll #line:hub_kroll_all_zones_clear_003
Sodium Sanctuary's forty degrees hotter. Slag vents, hard lamps, zero rain. #speaker:kroll #line:hub_kroll_all_zones_clear_004
* [Accept transit token #line:hub_kroll_all_zones_clear_005]
    I'll have the token for the shaft. #speaker:k04 #line:hub_kroll_all_zones_clear_006
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Yours. Hit the console, pull the pins, drop straight to Sodium Sanctuary. #speaker:kroll #line:hub_kroll_all_zones_clear_007
* [Ask about the heat #line:hub_kroll_all_zones_clear_008]
    What goes first in that heat? #speaker:k04 #line:hub_kroll_all_zones_clear_009
    ~ bump(trust_kroll, 1)
    ~ learn(2)
    Seals go first, then cheap glass, then people. Find the Foundry quartermaster on landing. #speaker:kroll #line:hub_kroll_all_zones_clear_010
* [Ask for the shaft #line:hub_kroll_all_zones_clear_011]
    Get the shaft ready. I'm going to the console. #speaker:k04 #line:hub_kroll_all_zones_clear_012
    Cage is coming up. Gate console arms the drop. #speaker:kroll #line:hub_kroll_all_zones_clear_013
- -> DONE

=== hub_pell_arrival ===
Pell Hargreave wipes the steam off a canister with his sleeve, reads 63.7 °C off the side, and checks the latch on your forearm without asking. #speaker:stage #mood:hush #line:hub_pell_arrival_001
First shift, K-04. You look cold. There's a ration and a set of gaskets here for you, before Corroded Noir. #speaker:merchant #line:hub_pell_arrival_002
The wet down there goes through plain rubber in twenty minutes. Mine lasted fifteen. Keep a spare canister on your belt. #speaker:merchant #line:hub_pell_arrival_003
* [Draw first ration canister #line:hub_pell_arrival_004]
    I'll have the canister. And a spare ring. #speaker:k04 #line:hub_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Sixty-three point seven, it's always sixty-three point seven. Hold it a minute before you drink. It helps when the pumps start up. #speaker:merchant #line:hub_pell_arrival_006
* [Check requisition ledger #line:hub_pell_arrival_007]
    What am I allowed to have? #speaker:k04 #line:hub_pell_arrival_008
    ~ learn(1)
    What you're wearing, some scrip, a couple stims. Thin stock—bring me intact copper relay coils and I'll fill the rack. #speaker:merchant #line:hub_pell_arrival_009
* [Acknowledge #line:hub_pell_arrival_010]
    Seals are on. Going to the gate. #speaker:k04 #line:hub_pell_arrival_011
    Mind the iron plates, they're slick. I'm here when you get back. I'm always here. #speaker:merchant #line:hub_pell_arrival_012
- -> DONE

=== hub_maren_arrival ===
Dr. Maren Solis brings the lamp arm down over the bench and turns your helmet a little to the left, with two fingers, until the ring sits square. #speaker:stage #mood:hush #line:hub_maren_arrival_001
I like to look at people before their first time out, K-04. There's not a mark on this lens. Remember it like that. #speaker:solis #line:hub_maren_arrival_002
Don't look straight at the lamps in Corroded Noir when they flicker. It burns a line across your sight, and I can't polish it out. #speaker:solis #line:hub_maren_arrival_003
If your build doesn't suit you, my Calibration Bench does Chassis Profiles too. Free up to Unit Level 10. #speaker:solis #line:hub_maren_arrival_013
* [Hold steady for the scan #line:hub_maren_arrival_004]
    Go ahead. Take a look. #speaker:k04 #line:hub_maren_arrival_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    Dead straight. Nothing to correct. That happens once, you know, and then you go outside. #speaker:solis #line:hub_maren_arrival_006
* [Have her check the seals #line:hub_maren_arrival_007]
    Check the collar for me. And the shoulder. It pinches. #speaker:k04 #line:hub_maren_arrival_008
    ~ learn(1)
    It's meant to pinch a little. They're both sitting properly. Keep the muck out of the hinges and they'll stay that way. #speaker:solis #line:hub_maren_arrival_009
* [Clear the bench #line:hub_maren_arrival_010]
    I can see fine. I'll go. #speaker:k04 #line:hub_maren_arrival_011
    Go on, then. If it fogs up out there, don't rub it with your glove. Bring it to me. #speaker:solis #line:hub_maren_arrival_012
- -> DONE

=== hub_pell_subdeck_clear ===
Pell is holding a brass shell under the counter lamp, turning it to read the rim. He has stopped chewing. #speaker:stage #line:hub_pell_subdeck_clear_001
You got Deck-05 Sovereign, and that's Sub-Deck Media clear. Sit down a second. There's something about what you brought up. #speaker:merchant #line:hub_pell_subdeck_clear_002
See that stamp? Hospital reserve. Somebody sold the ward's ammunition to the people shooting at you. #speaker:merchant #line:hub_pell_subdeck_clear_003
* [Draw chemical glove liners #line:hub_pell_subdeck_clear_004]
    I need the thick glove liners. For the next one. #speaker:k04 #line:hub_pell_subdeck_clear_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    I put a pair by. The one that's left is the Cyanotype Vault, and that brine will have the skin off your knuckles. #speaker:merchant #line:hub_pell_subdeck_clear_006
* [Look at the stamp #line:hub_pell_subdeck_clear_007]
    Who signed them out of the hospital? #speaker:k04 #line:hub_pell_subdeck_clear_008
    ~ learn(2)
    Nobody. There's just a thumbprint, in red grease. You get that stuff on the freight lifts. #speaker:merchant #line:hub_pell_subdeck_clear_009
* [Go back to the bay #line:hub_pell_subdeck_clear_010]
    Write it down. And stay open. #speaker:k04 #line:hub_pell_subdeck_clear_011
    I will. Go slow in the Cyanotype Vault, where it's flooded. There are edges under there you won't see. #speaker:merchant #line:hub_pell_subdeck_clear_012
- -> DONE

=== hub_maren_subdeck_clear ===
Dr. Maren Solis clips a probe to your helmet and watches a jagged line crawl over the monitor. She rubs her own ear. #speaker:stage #mood:hush #line:hub_maren_subdeck_clear_001
So that's Sub-Deck Media. Are your ears still ringing? Deck-05 Sovereign left a hum in the helmet, I can see it from here. #speaker:solis #line:hub_maren_subdeck_clear_002
If you're for the Cyanotype Vault next, your rangefinder won't like it. The brine throws the light everywhere. #speaker:solis #line:hub_maren_subdeck_clear_003
* [Apply anti-halide coat #line:hub_maren_subdeck_clear_004]
    Put something on the glass, then. For the blue. #speaker:k04 #line:hub_maren_subdeck_clear_005
    ~ bump(trust_solis, 2)
    ~ learn(1)
    There, it's dry. In the brine, look for the edge of the grate before you look for anything else. #speaker:solis #line:hub_maren_subdeck_clear_006
* [Ask about the hum #line:hub_maren_subdeck_clear_007]
    What was that hum, in Sub-Deck Media? #speaker:k04 #line:hub_maren_subdeck_clear_008
    ~ learn(2)
    Feedback, off the Sovereign. That's what I'll write. It's only that it sat exactly where your helmet listens, and I don't care for that. #speaker:solis #line:hub_maren_subdeck_clear_009
* [Seal it and go #line:hub_maren_subdeck_clear_010]
    Get rid of the noise. I'll do the rest. #speaker:k04 #line:hub_maren_subdeck_clear_011
    It's quiet now, K-04. Keep the shutter tight in the vault. I mean it about the shutter. #speaker:solis #line:hub_maren_subdeck_clear_012
- -> DONE

=== hub_kroll_subdeck_clear ===
Vesper Kroll throws the second brass switch, and Sub-Deck Media goes green beside Corroded Noir. She has her headset round her neck for once. #speaker:stage #sfx:click #line:hub_kroll_subdeck_clear_001
Two of three. Deck-05 Sovereign's off my board. Finally quiet. #speaker:kroll #line:hub_kroll_subdeck_clear_002
Old Sub-Deck intercoms bounced your own ping back. Answered you twice by mistake. #speaker:kroll #line:hub_kroll_subdeck_clear_003
* [Ask for the Cyanotype route #line:hub_kroll_subdeck_clear_004]
    Send me the way to the Cyanotype Vault. #speaker:k04 #line:hub_kroll_subdeck_clear_005
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Sent. Thirty years of steel plans behind those locks. Drop the Prussian Architect and Outpost II opens. #speaker:kroll #line:hub_kroll_subdeck_clear_006
* [Ask about the echo #line:hub_kroll_subdeck_clear_007]
    Why would the intercoms play me back? #speaker:k04 #line:hub_kroll_subdeck_clear_008
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Flooded junction box. Signal jumps lines—I get lift motors on med-band. #speaker:kroll #line:hub_kroll_subdeck_clear_009
* [Move to the lock #line:hub_kroll_subdeck_clear_010]
    One left. I'm on my way. #speaker:k04 #line:hub_kroll_subdeck_clear_011
    Beacon on. Clear Cyanotype, report back, I'll sign you down. #speaker:kroll #line:hub_kroll_subdeck_clear_012
- -> DONE

=== hub_pell_cyanotype_clear ===
Pell has your foot up on a crate and is scraping blue salt off the heel with a kitchen spatula. A ring of orange gaskets waits on the counter. #speaker:stage #line:hub_pell_cyanotype_clear_001
That's the Cyanotype Vault done, then, and it's nearly done your boots. Hold still. #speaker:merchant #line:hub_pell_cyanotype_clear_002
Outpost II's forty degrees hotter than here, all the way down the freight shaft. This rubber's finished. I'll put silicone on you instead. #speaker:merchant #line:hub_pell_cyanotype_clear_003
* [Install thermal gaskets #line:hub_pell_cyanotype_clear_004]
    Go on, swap them. I'm leaving after this. #speaker:k04 #line:hub_pell_cyanotype_clear_005
    ~ bump(trust_merchant, 2)
    ~ learn(1)
    There. All the way round, no gaps. You're signed out for Sodium Sanctuary. I kept the old ones, don't ask me why. #speaker:merchant #line:hub_pell_cyanotype_clear_006
* [Ask about Sodium Sanctuary #line:hub_pell_cyanotype_clear_007]
    What will I be short of in Outpost II? #speaker:k04 #line:hub_pell_cyanotype_clear_008
    ~ learn(1)
    Coolant, and clean water. The quartermaster there counts everything twice, so bring scrip. And keep the lids on your canisters. #speaker:merchant #line:hub_pell_cyanotype_clear_009
* [Clear the counter #line:hub_pell_cyanotype_clear_010]
    Got it. I'm going to Kroll. #speaker:k04 #line:hub_pell_cyanotype_clear_011
    Don't touch the lift rails with your bare hands, K-04. And eat something down there. #speaker:merchant #line:hub_pell_cyanotype_clear_012
- -> DONE

=== hub_outpost2_telemetry_seal ===
Three green lights come on across the gate console. Kroll slides a brass key into the lift lock and keeps hold of it. #speaker:stage #sfx:clank #line:hub_outpost2_telemetry_seal_001
Final Outpost-04 departure telemetry seal, K-04. Sign it, I turn the key, Outpost II opens. #speaker:kroll #line:hub_outpost2_telemetry_seal_002
Shaft clock reads 04:04. Stuck since I transferred in. Uplink logs it "received." #speaker:kroll #line:hub_outpost2_telemetry_seal_003
* [Commit telemetry seal #line:hub_outpost2_telemetry_seal_004]
    I'll sign. Open the Sector Two lift. #speaker:k04 #line:hub_outpost2_telemetry_seal_005
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Logged in Archive 06, name spelled right. Pins drawn. Sodium Sanctuary's open. #speaker:kroll #line:hub_outpost2_telemetry_seal_006
* [Ask her to note the clock #line:hub_outpost2_telemetry_seal_007]
    Write down that the clock's stopped. 04:04. #speaker:k04 #line:hub_outpost2_telemetry_seal_008
    ~ bump(trust_kroll, 2)
    ~ learn(3)
    Noted in ink. Lift's armed—Outpost II is open. #speaker:kroll #line:hub_outpost2_telemetry_seal_009
* [Step onto the lift #line:hub_outpost2_telemetry_seal_010]
    All green. I'm going down. #speaker:k04 #line:hub_outpost2_telemetry_seal_011
    Armed. Watch the slag vents at the bottom. I'll stay on comms till the cable drops. #speaker:kroll #line:hub_outpost2_telemetry_seal_012
- -> DONE

// ---------------------------------------------------------------------------
// POST-STORY (POST-SECTOR V FINALE) EPILOGUE KNOTS: Outpost-04 Triad.
// ---------------------------------------------------------------------------
=== post_story_merchant ===
{ ending == "renewal":
    -> renewed_pell
}
The boiler ticks. The rack is quiet. Pell Hargreave wipes a counter that has been dry for some time. #speaker:stage #mood:hush #line:post_story_merchant_001
There's nothing coming out of Sector V, K-04. No audits, no morning sheet. I keep picking up the phone to see if it still hums. #speaker:merchant #line:post_story_merchant_002
Counter stays functional—scrip, canisters, fresh gaskets. Stop in whenever you pass. #speaker:merchant #line:post_story_merchant_003
* [Check ration stock #line:post_story_merchant_004]
    Keep the coffee on. And the rack full. #speaker:k04 #line:post_story_merchant_005
    ~ bump(trust_merchant, 1)
    It'll be hot. I might try sixty-five degrees one morning, see if anybody comes. You'll find the counter open either way. #speaker:merchant #line:post_story_merchant_006
* [Ask about Sector V #line:post_story_merchant_007]
    Have you heard anything from Sector V? #speaker:k04 #line:post_story_merchant_008
    Not a word since the Spire went dark. No deliveries I didn't order, either. I've started counting things because I want to know. #speaker:merchant #line:post_story_merchant_009
* [Open the counter #line:post_story_merchant_010]
    Good. Stay open. #speaker:k04 #line:post_story_merchant_011
    I will. I wouldn't know where else to stand, to be honest with you. #speaker:merchant #line:post_story_merchant_012
- -> DONE

=== post_story_gaffer ===
{ ending == "renewal":
    -> renewed_solis
}
Dr. Maren Solis has parked the lamp arm and laid out a clean mat. The little light that meant somebody upstairs was watching has gone off. #speaker:stage #mood:hush #line:post_story_gaffer_001
It went out when you finished Sector V, K-04. Nobody's asked me for a single one of your files since. I keep looking at it. #speaker:solis #line:post_story_gaffer_002
Bench remains functional for lenses, seals, chassis alignment. Come in without a work order. #speaker:solis #line:post_story_gaffer_003
* [Confirm bench readiness #line:post_story_gaffer_004]
    Keep the lamp on for me. #speaker:k04 #line:post_story_gaffer_005
    ~ bump(trust_solis, 1)
    It's on. I'll straighten your sights whenever you like, and I won't write a word of it down. #speaker:solis #line:post_story_gaffer_006
* [Ask where his records go now #line:post_story_gaffer_007]
    My files. Do they stay in this room now? #speaker:k04 #line:post_story_gaffer_008
    They do. Nothing's gone upstairs since Sector V. They're in the second drawer, if you ever want to read them. #speaker:solis #line:post_story_gaffer_009
* [Clear the bay #line:post_story_gaffer_010]
    Good to know. I'm off. #speaker:k04 #line:post_story_gaffer_011
    Come in when the seals wear, K-04. Or a bit before. You always leave it too late. #speaker:solis #line:post_story_gaffer_012
- -> DONE

=== post_story_supervisor ===
{ ending == "renewal":
    -> renewed_kroll
}
Vesper Kroll switches the board over to local. The Sector One lamps stay green. She has taken her headset off for once. #speaker:stage #sfx:click #line:post_story_supervisor_001
Sector V's dead air, K-04. Central too. Drafted a briefing from habit—blank page. #speaker:kroll #line:post_story_supervisor_002
Board and gate stay functional. Pick your own contracts, leave when you want. #speaker:kroll #line:post_story_supervisor_003
* [Confirm gate and bounties #line:post_story_supervisor_004]
    Keep the gate running. And the board. #speaker:k04 #line:post_story_supervisor_005
    ~ bump(trust_kroll, 1)
    Both green. Standard bounties. Still on nights if you want a voice on comms. #speaker:kroll #line:post_story_supervisor_006
* [Ask about the bulkhead clock #line:post_story_supervisor_007]
    The clock over the door. Is it going? #speaker:k04 #line:post_story_supervisor_008
    Ticking since Sector V. Thought it was a pipe leak before I looked up. #speaker:kroll #line:post_story_supervisor_009
* [Leave it with her #line:post_story_supervisor_010]
    Good. Keep the gate armed. #speaker:k04 #line:post_story_supervisor_011
    Armed. Board's live. Call in when you're back. #speaker:kroll #line:post_story_supervisor_012
- -> DONE

// ---------------------------------------------------------------------------
// SECTOR I WALL INTERCOMS. One line on first entry of a zone, one when its boss wakes.
// Grounded only: Sector I gives no hint that the city is not what it seems.
// ---------------------------------------------------------------------------
=== intercom_sector1_noir
{shuffle:
- Relay CN-01, Corroded Noir. Acid mist's up to your knees. Mind your boots, there's only the one pair. #speaker:intercom #line:intercom_sector1_noir_001
- The lines on the lower catwalk are down. If you're in trouble, use the beacon. #speaker:intercom #line:intercom_sector1_noir_002
- The presses in this alley run whether or not anyone's told them to. If the floor counts to three, be gone by two. #speaker:intercom #line:intercom_sector1_noir_003
- If you go into the service ducts, leave the hatch open. We've had to go in after people. #speaker:intercom #line:intercom_sector1_noir_004
}
-> DONE

=== intercom_sector1_subdeck
{shuffle:
- Relay SD-02, Sub-Deck Media. The water on the cable floor is live in two places. We've only found one of them. #speaker:intercom #line:intercom_sector1_subdeck_001
- The speakers on this deck repeat the last loud thing they heard. You might hear yourself. Try not to answer. #speaker:intercom #line:intercom_sector1_subdeck_002
- Sub-Deck Media to K-04. Thirty-eight of our forty monitors are down. You'll have to look round corners yourself. #speaker:intercom #line:intercom_sector1_subdeck_003
- The enforcer frames below are deaf on the left side. Somebody did tell them. They must have stood on the left. #speaker:intercom #line:intercom_sector1_subdeck_004
}
-> DONE

=== intercom_sector1_cyanotype
{shuffle:
- Relay CV-03, Cyanotype Vault. The plates don't like light. Neither do the units guarding them. #speaker:intercom #line:intercom_sector1_cyanotype_001
- Stay off the wet blue floor. Whatever stands on it stays there. You've got about nine seconds. #speaker:intercom #line:intercom_sector1_cyanotype_002
- Archive rule one. Nothing leaves the vault. There was a rule two. We think somebody walked off with it. #speaker:intercom #line:intercom_sector1_cyanotype_003
- The plans on the north wall are older than the flood. Where it says stairwell, don't. It's a cistern now. #speaker:intercom #line:intercom_sector1_cyanotype_004
}
-> DONE

=== intercom_sector1_boss
{shuffle:
- Something heavy's waking up on your floor. It was scrapped last spring. I've got the form right here, it's signed. #speaker:intercom #line:intercom_sector1_boss_001
- There's a chassis ahead that's not on any list, and it's bigger than you. It lifts one arm before it hits. Watch the arm. #speaker:intercom #line:intercom_sector1_boss_002
- Pressure on your floor just dropped a third. Something huge just drew air. Get your back to concrete. #speaker:intercom #line:intercom_sector1_boss_003
}
-> DONE

=== crew_sump_sweeper
Water's up to the second bolt again. Keep your boots off the drain, would you? #speaker:sump_sweeper #line:crew_sump_sweeper_001
* [Need a hand? #line:crew_sump_sweeper_002]
    Hold the light. Last time I reached in blind I lost a ring, and half the finger. #speaker:sump_sweeper #line:crew_sump_sweeper_003
* [Give them room. #line:crew_sump_sweeper_004]
    Ta. Mind the hose on your way out. #speaker:sump_sweeper #line:crew_sump_sweeper_005
- -> DONE

=== crew_offshift_runner
If anyone asks, I'm still on my round. I only sat down. #speaker:offshift_runner #line:crew_offshift_runner_001
* [How long have you been up? #line:crew_offshift_runner_002]
    Two shifts. Three, if that whistle was for us. #speaker:offshift_runner #line:crew_offshift_runner_003
* [Let them rest. #line:crew_offshift_runner_004]
    Much obliged. Really. #speaker:offshift_runner #line:crew_offshift_runner_005
- -> DONE

=== crew_crate_courier
Sign here. Careful, the ink runs. #speaker:crate_courier #line:crew_crate_courier_001
* [Check the seal. #line:crew_crate_courier_002]
    Red grease. Freight lift. I scrub it off twice a day and it's back. #speaker:crate_courier #line:crew_crate_courier_003
* [I didn't order this. #line:crew_crate_courier_004]
    Back up six flights, then. #speaker:crate_courier #line:crew_crate_courier_005
- -> DONE
