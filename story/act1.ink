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
Still raining upstairs, Kroll says. #speaker:merchant #mood:hush #line:chapter_02_002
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
Know how hot this thing runs? Sixty-three point seven degrees. I put a thermometer in it once. #speaker:merchant #line:chapter_02_015
Warm enough that you can feel your fingers. Cool enough to get it down when the siren goes. #speaker:merchant #line:chapter_02_016
Same in every sector, they tell me. Somebody sat in a room and decided that. I think about them a lot. #speaker:merchant #line:chapter_02_017
-> ch02_menu

= ch02_menu
* [Ask if he sells umbrellas. #line:chapter_02_018]
    Do you have an umbrella back there? #speaker:k04 #line:chapter_02_019
    No. Nobody does. Ordinance One Hundred Fourteen, all the lower wards. The patrol drones can't follow you if they can't see how you walk. #speaker:merchant #line:chapter_02_020
    I used to buy for the district, you know. Before the ordinance. I ordered four thousand of them. Wooden handles, brass ribs. Lovely things. #speaker:merchant #line:chapter_02_021
    Want to know where they went? #speaker:merchant #line:chapter_02_022
    Where? #speaker:k04 #line:chapter_02_023
    Freight Spur Nine. The truck sat there in the rain, crates and all. I'd lost my job before lunch. #speaker:merchant #line:chapter_02_024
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
* [Say nothing. #line:chapter_02_031]
    Not a talker. That's all right. Vesper Kroll likes the quiet ones, and so does Security. #speaker:merchant #line:chapter_02_034
    I talk enough for two anyway. Careful with questions down here, though. The coffee's the only thing that's free. #speaker:merchant #line:chapter_02_035
    ~ learn(2)
    -> ch02_menu
* [Let him go on. #line:chapter_02_036]
    -> ch02_turn

= ch02_turn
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
    That's an answer too. I'll have to write it down, you know. They like those best. #speaker:merchant #line:chapter_02_050
- Pell. The board. #speaker:kaz #line:chapter_02_053
Clipboard cracks across Pell's jaw. #speaker:stage #sfx:crack #line:chapter_02_055
That wasn't on this morning's sheet, Kaz. #speaker:merchant #line:chapter_02_058
You hand things out, you write them down. All right? #speaker:kaz #line:chapter_02_060
-> ch02_after

= ch02_after
* [Step between them. #line:chapter_02_061]
    Easy, K-04. He's behind on his paperwork. Stay out of it. #speaker:kaz #line:chapter_02_063
    ~ bump(trust_merchant, 2)
    ~ learn(4)
* [Stay where you are. #line:chapter_02_065]
    ~ bump(trust_merchant, -1)
    ~ learn(2)
    Smart call, K-04. Stay out of Internal Security business. #speaker:kaz #line:chapter_02_067
* [Pick up the canister and read the tag. #line:chapter_02_068]
    ~ kept_receipt = true
    ~ learn(5)
    DISPATCH 0004. ONE (1) RATION CANISTER, 63.7C. TIME: 14:40. RECIPIENT VITALS: NOMINAL. #speaker:telescreen #line:chapter_02_070
    Nominal. #speaker:k04 #line:chapter_02_071
- Try not to be interesting for a while, K. Kaz comes round more often than he used to. Have Maren Solis check your seals. #speaker:merchant #line:chapter_02_074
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
Personal weather canopies remain prohibited under Drone Visibility Ordinance One Hundred Fourteen. #speaker:telescreen #line:chapter_03_014
Daily civic poll: do you feel protected by Ward Security? #speaker:telescreen #line:chapter_03_015
Option one: affirmative. Option two: affirmative, request additional patrols. #speaker:telescreen #line:chapter_03_016
Ninety-nine point four percent of active terminals logged option one before lock. #speaker:telescreen #line:chapter_03_017
Foundry Vaults Level Three: cease striking bulkhead pipes with metal tools. #speaker:telescreen #line:chapter_03_018
Pipe vibration trips false rupture alarms on central pressure telemetry. #speaker:telescreen #line:chapter_03_019
End of Ward Authority transmission. Maintain productivity. #speaker:telescreen #line:chapter_03_020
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
Outpost-04. #speaker:titlecard #sfx:static #line:ch01_kroll_briefing_001
K-04? Good, I can hear you now. #speaker:kroll #line:ch01_kroll_briefing_004
Both pumps in Corroded Noir are out of service. Can you get them running again? #speaker:kroll #line:ch01_kroll_briefing_023
I'll hold the gate for you. #speaker:kroll #line:ch01_kroll_briefing_005
* [Ask who was on the last call. #line:ch01_kroll_briefing_008]
    I heard someone on this channel. Who was that? #speaker:k04 #line:ch01_kroll_briefing_009
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Mechanic at Junction Four. He'd been asking for relief all night. #speaker:kroll #line:ch01_kroll_briefing_010
    They got him out at dawn. I stayed on till I heard him walking. #speaker:kroll #line:ch01_kroll_briefing_011
* [Ask what's waiting down there. #line:ch01_kroll_briefing_012]
    How bad is it down there? #speaker:k04 #line:ch01_kroll_briefing_013
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Dark. We lost the lights by the east sump. #speaker:kroll #line:ch01_kroll_briefing_014
    I've marked the turn on your visor. It's easy to miss. #speaker:kroll #line:ch01_kroll_briefing_015
* [I'd better get moving. #line:ch01_kroll_briefing_016]
    You can fill me in on the way. #speaker:k04 #line:ch01_kroll_briefing_017
    ~ bump(trust_kroll, -1)
    That works. I'll keep the line open. #speaker:kroll #line:ch01_kroll_briefing_018
    Visor down past the seal. Solis has enough glass to polish. #speaker:kroll #line:ch01_kroll_briefing_019
- Oh, and stop by Pell's counter first. He's got something for you. #speaker:kroll #sfx:clank #line:ch01_kroll_briefing_022
-> DONE

// ---------------------------------------------------------------------------
// POST-ZONE-1 CALIBRATION: Dr. Maren Solis at Outpost-04 Optics & Calibration Bay.
// ---------------------------------------------------------------------------
=== ch02b_solis_calibration
Outpost-04 Optics & Calibration Bay. Post-patrol inspection. #speaker:titlecard #sfx:click #line:ch02b_solis_calibration_001
Hold still, K-04. No, let the arm hang. Something's had a good go at that pauldron enamel. #speaker:solis #line:ch02b_solis_calibration_003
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
- That's dry. Don't lean on it tonight, K-04, and tell Pell Hargreave I'm still waiting on my gaskets. #speaker:solis #sfx:clank #line:ch02b_solis_calibration_020
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST-04 HUB REACTIVE KNOTS: Pell Hargreave, Dr. Maren Solis, Vesper Kroll.
// ---------------------------------------------------------------------------
=== hub_pell_corroded_clear ===
You walked out of the Corroded Noir stamping alleys on your own feet, K-04. The last one came back with no soles on his boots. #speaker:merchant #line:hub_pell_corroded_clear_002
Kroll called down when the sump valves went, then nothing for a while. Something to drink, or are you here to buy? #speaker:merchant #line:hub_pell_corroded_clear_003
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
    Check your seals before the lift goes. Please. #speaker:merchant #line:hub_pell_first_death_012
- -> DONE

=== hub_maren_corroded_clear ===
Corroded Noir's done, then. Stand still. You're shedding rust on my floor, K-04. #speaker:solis #line:hub_maren_corroded_clear_002
There's rust haze over the whole visor. You've been squinting, haven't you? Give me a second to flush it. #speaker:solis #line:hub_maren_corroded_clear_003
* [Zero the reticle #line:hub_maren_corroded_clear_004]
    Go ahead. Straighten the sights while you're there. #speaker:k04 #line:hub_maren_corroded_clear_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    There. Straight as I can get them. Grab a warm canister from Pell before Sub-Deck, it's freezing down there. #speaker:solis #line:hub_maren_corroded_clear_006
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
I can hear the pumps from here. You did it. #speaker:kroll #sfx:click #line:hub_kroll_corroded_clear_002
That leaves Sub-Deck Media and Cyanotype Vault. #speaker:kroll #line:hub_kroll_corroded_clear_003
* [Ask for the next coordinates #line:hub_kroll_corroded_clear_004]
    Can you mark both on my visor? #speaker:k04 #line:hub_kroll_corroded_clear_005
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Uploaded. Sub-Deck intercoms echo. Check it's my voice before you answer. #speaker:kroll #line:hub_kroll_corroded_clear_006
* [Tell her about the gauges #line:hub_kroll_corroded_clear_007]
    The sump gauges were reading high before I pulled the breaker. #speaker:k04 #line:hub_kroll_corroded_clear_008
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Knew it. Upstairs claims those gauges read clean. Keeping your log. #speaker:kroll #line:hub_kroll_corroded_clear_009
* [Go back out #line:hub_kroll_corroded_clear_010]
    I'll head back down. #speaker:k04 #line:hub_kroll_corroded_clear_011
    I'll be here. Two more and I can get you a lift to Outpost II. #speaker:kroll #line:hub_kroll_corroded_clear_012
- -> DONE

=== hub_kroll_all_zones_clear ===
Corroded Noir, Sub-Deck, Cyanotype. All green. First time on my watch. #speaker:kroll #sfx:clank #line:hub_kroll_all_zones_clear_002
Here's your freight token. I keep the seal here at my desk. #speaker:kroll #line:hub_kroll_all_zones_clear_003
Sodium Sanctuary's forty degrees hotter. Slag vents, hard lamps, zero rain. #speaker:kroll #line:hub_kroll_all_zones_clear_004
* [Accept transit token #line:hub_kroll_all_zones_clear_005]
    I'll have the token for the shaft. #speaker:k04 #line:hub_kroll_all_zones_clear_006
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    There you go. Still warm from the press. #speaker:kroll #line:hub_kroll_all_zones_clear_007
* [Ask about the heat #line:hub_kroll_all_zones_clear_008]
    What goes first in that heat? #speaker:k04 #line:hub_kroll_all_zones_clear_009
    ~ bump(trust_kroll, 1)
    ~ learn(2)
    Seals go first, then glass, then people. Find Pell down in Foundry. #speaker:kroll #line:hub_kroll_all_zones_clear_010
* [Ask for the shaft #line:hub_kroll_all_zones_clear_011]
    Can you bring the lift up? #speaker:k04 #line:hub_kroll_all_zones_clear_012
    Already on its way. Hear the chains? #speaker:kroll #line:hub_kroll_all_zones_clear_013
- One last thing, K. Talk to me again before you go. I need your name on the seal. #speaker:kroll #line:hub_kroll_all_zones_clear_020
-> DONE

=== hub_pell_arrival ===
Hold still a second. You've got your stims tucked round the back of your belt. #speaker:merchant #line:hub_pell_arrival_002
There. If you get hurt, use one. It'll patch you up. #speaker:merchant #line:hub_pell_arrival_003
* [Check the seal #line:hub_pell_arrival_004]
    Is this one supposed to rattle? #speaker:k04 #line:hub_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    That's the cap. See? Seal's still good. #speaker:merchant #line:hub_pell_arrival_006
* [When should I use one? #line:hub_pell_arrival_007]
    How bad does it have to get? #speaker:k04 #line:hub_pell_arrival_008
    ~ learn(1)
    If you're wondering whether you'll survive the next hit, use one. I'd quite like to see you again. #speaker:merchant #line:hub_pell_arrival_009
* [Thanks, Pell. #line:hub_pell_arrival_010]
    I can reach them now. Thanks, Pell. #speaker:k04 #line:hub_pell_arrival_011
    Any time. Watch your step on those wet plates by the gate. #speaker:merchant #line:hub_pell_arrival_012
- -> DONE

=== hub_maren_arrival ===
Hold still, K-04. Let me check that lens. #speaker:solis #line:hub_maren_arrival_002
Don't look straight at the lamps in Corroded Noir when they flicker. It burns a line across your sight, and I can't polish it out. #speaker:solis #line:hub_maren_arrival_003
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
You got Deck-05 Sovereign, and that's Sub-Deck Media clear. Sit down a second. There's something about what you brought up. #speaker:merchant #line:hub_pell_subdeck_clear_002
See that stamp? Hospital reserve. Philippa Marrow would have a fit—somebody sold the ward's ammunition to the people shooting at you. #speaker:merchant #line:hub_pell_subdeck_clear_003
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
So that's Sub-Deck Media. Kroll said your comms were echoing—Deck-05 Sovereign left a hum in the helmet, I can see it from here. #speaker:solis #line:hub_maren_subdeck_clear_002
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
Two of three. Deck-05 Sovereign's off my board. Finally quiet. #speaker:kroll #sfx:click #line:hub_kroll_subdeck_clear_002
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
Final Outpost-04 departure telemetry seal, K-04. Sign it, I turn the key, Outpost II opens. #speaker:kroll #sfx:clank #line:hub_outpost2_telemetry_seal_002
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
- Head to the gate. Choose Transit to Outpost II, Sodium Sanctuary. I'll see you on the other side. #speaker:kroll #line:hub_outpost2_telemetry_seal_020
-> DONE

// ---------------------------------------------------------------------------
// POST-STORY (POST-SECTOR V FINALE) EPILOGUE KNOTS: Outpost-04 Triad.
// ---------------------------------------------------------------------------
=== post_story_merchant ===
{ ending == "renewal":
    -> renewed_pell
}
There's nothing coming out of Sector V, K-04. No audits, no morning sheet. I keep picking up the phone to see if it still hums. #speaker:merchant #line:post_story_merchant_002
Counter stays functional—scrip, canisters, fresh gaskets. Stop in whenever you pass. #speaker:merchant #line:post_story_merchant_003
* [Check ration stock #line:post_story_merchant_004]
    Keep the coffee on. And the rack full. #speaker:k04 #line:post_story_merchant_005
    ~ bump(trust_merchant, 1)
    It'll be hot. I might try sixty-five degrees one morning, see if anybody comes. You'll find the counter open either way. #speaker:merchant #line:post_story_merchant_006
* [Ask about Sector V #line:post_story_merchant_007]
    Have you heard anything from Sector V? #speaker:k04 #line:post_story_merchant_008
    Not a word since the Spire went dark. Maren's uplink light went off too, and Kroll's clock started ticking. I've started counting things because I want to know. #speaker:merchant #line:post_story_merchant_009
* [Open the counter #line:post_story_merchant_010]
    Good. Stay open. #speaker:k04 #line:post_story_merchant_011
    I will. I wouldn't know where else to stand, to be honest with you. #speaker:merchant #line:post_story_merchant_012
- -> DONE

=== post_story_gaffer ===
{ ending == "renewal":
    -> renewed_solis
}
The uplink light went out when you finished Sector V, K-04. Pell came in just to stare at it. Nobody's asked me for a single one of your files since. #speaker:solis #line:post_story_gaffer_002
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
Sector V's dead air, K-04. Central too. Drafted a briefing from habit—blank page. #speaker:kroll #sfx:click #line:post_story_supervisor_002
Board and gate stay functional. Pick your own contracts, leave when you want. #speaker:kroll #line:post_story_supervisor_003
* [Confirm gate and bounties #line:post_story_supervisor_004]
    Keep the gate running. And the board. #speaker:k04 #line:post_story_supervisor_005
    ~ bump(trust_kroll, 1)
    Both green. Standard bounties. Still on nights if you want a voice on comms. #speaker:kroll #line:post_story_supervisor_006
* [Ask about the bulkhead clock #line:post_story_supervisor_007]
    The clock over the door. Is it going? #speaker:k04 #line:post_story_supervisor_008
    Ticking since Sector V. Solis heard it from her bay. #speaker:kroll #line:post_story_supervisor_009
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

// Radio checks. One short exchange per return, with a pause for the player's reply.
=== teach_scrap ===
That buckled plate's worth more in pieces. Mark it as junk in your bag. Salvage Junk gets you the metal back. #speaker:merchant #line:teach_scrap_001
* [Might as well get something out of it. #line:teach_scrap_002]
- -> DONE

=== teach_skills ===
See the empty slots in Skills? Pick one move and put it in the first slot. Try it on your next run. #speaker:solis #line:teach_skills_001
* [Just one. I can do that. #line:teach_skills_002]
- -> DONE

=== teach_stash ===
You're carrying both of those all the way down? Leave one in the Stash Locker. It'll keep. #speaker:merchant #line:teach_stash_001
* [I'll leave the spare here. #line:teach_stash_002]
- -> DONE

=== teach_bounty ===
I still owe you for that job. Hit Claim on my bounty board and I can pay you. #speaker:kroll #line:teach_bounty_001
* [I was wondering about that. #line:teach_bounty_002]
- -> DONE

=== teach_practice ===
I'd like to see where that thing shoots. There's a target in the Proving Bay at Outpost-04. #speaker:solis #line:teach_practice_001
* [So would I. #line:teach_practice_002]
- -> DONE

=== teach_profile ===
If the rig feels wrong, I can change its profile at my calibration bench in Outpost-04. You keep your gear. I'll quote you first. #speaker:solis #line:teach_profile_001
* [How much are we talking? #line:teach_profile_002]
- -> DONE

=== teach_modifier ===
Look under Augmentations in Skills. See the bonus marked Active? Your rig does that on its own. #speaker:solis #line:teach_modifier_001
* [So I can leave my slots alone. #line:teach_modifier_002]
- -> DONE

=== teach_preset ===
You finally got that kit sitting right. Save the set at the Stash Locker and you can put it all back on at once. #speaker:merchant #line:teach_preset_001
* [Saves me remembering which boots. #line:teach_preset_002]
- -> DONE

=== teach_workshop ===
I can replace one bonus at the workshop. Have a look at the preview before you pay me. The old bonus goes. #speaker:solis #line:teach_workshop_001
* [Show me what I'd lose. #line:teach_workshop_002]
- -> DONE

=== teach_challenge ===
You've cleared every zone. Even back in Corroded Noir, the enemy matches your level now. #speaker:kroll #line:teach_challenge_001
* [So much for an easy trip home. #line:teach_challenge_002]
- -> DONE

=== teach_trade ===
Bring that spare weapon by my counter at Outpost-04. I'll make you an offer. You can always walk away. #speaker:merchant #line:teach_trade_001
* [I'll hear you out. #line:teach_trade_002]
- -> DONE

=== teach_report ===
Couldn't tell what hit you? I've got your last run on the telemetry wall. Come have a look. #speaker:kroll #line:teach_report_001
* [Let's see it. #line:teach_report_002]
- -> DONE

=== teach_vending ===
That machine at Outpost-04 gave me boots three times running. Gear comes out at random, so mind the price. #speaker:merchant #line:teach_vending_001
* [Were they good boots? #line:teach_vending_002]
- -> DONE

=== teach_socket ===
Pick a piece you're wearing with an empty socket. Open Augmentations and fit a matching gem. You can take it out again. #speaker:solis #line:teach_socket_001
* [Good. I'll try one. #line:teach_socket_002]
- -> DONE

=== teach_trial ===
I've set up a trial at the Proving Bay console. Pick one and the targets will show you what to do. #speaker:solis #line:teach_trial_001
* [Let's see how I do. #line:teach_trial_002]
- -> DONE

=== teach_partner ===
You don't have to go down there alone. Pick a partner at the gate and they'll stay on the radio for the run. #speaker:kroll #line:teach_partner_001
* [I'd like the company. #line:teach_partner_002]
- -> DONE
