// ============================================================================
// COLLEX // act1.ink : ACT I, THE AUTHORIZED SWEEP (Installment I)
// Chapters 1 to 4. 100% grounded corporate-dystopian sci-fi.
// Zero film terms, zero early unreality hints.
//   ch01 TAKE FORTY-ONE            log        story 5
//   ch02 THE FOURTH COFFEE         talk       story 7   merchant
//   ch03 APPROVED UPRISING         broadcast  story 8
//   ch04 RESIDENTIAL UNIT 4-K      log        story 3
// ============================================================================

=== chapter_01
~ seen += ch01
~ learn(2)
Cycle forty-one. Recovered black-box audio from Sub-Level 00 drainage conduit. #card:CHAPTER ONE: TAKE FORTY-ONE #speaker:titlecard #sfx:slate #line:chapter_01_001
-> take_41

// ---------------------------------------------------------------------------
// CHAPTER 2: THE FOURTH COFFEE. Merchant-09 at Staging Bay 04.
// ---------------------------------------------------------------------------
=== chapter_02
~ seen += ch02
~ learn(2)
Shift Cycle One. Staging Bay 04. Atmospheric condensate: moderate. #card:CHAPTER TWO: THE FOURTH COFFEE #speaker:titlecard #sfx:slate #line:chapter_02_001
14:40 local. The ration dispenser finishes pressurizing a thermal canister without sounding its chime. #speaker:stage #mood:hush #line:chapter_02_002
Quick check, Unit. How many ration coffees have you drawn this shift? #speaker:merchant #line:chapter_02_003
* [Three. #line:chapter_02_004]
    Three. #speaker:k04 #line:chapter_02_005
    Three. And the fourth canister is where the stimulant threshold turns. #speaker:merchant #line:chapter_02_006
* [Why does that matter? #line:chapter_02_007]
    Why does that matter? #speaker:k04 #line:chapter_02_008
    Cumulative metabolic curve. Logistics tracks how many stims an enforcer draws per patrol cycle. #speaker:merchant #line:chapter_02_009
* [I do not drink coffee. #line:chapter_02_010]
    I do not drink coffee. #speaker:k04 #line:chapter_02_011
    You drink whatever thermal nutrient supply drops into your gauntlet. Same caffeine compound either way. #speaker:merchant #line:chapter_02_012
- The fourth canister hits differently. Keeps your hands steady when the third one wore off. #speaker:merchant #line:chapter_02_013
Pell Hargreave chews a strip of ration gum in a flat rhythm, eyes fixed on the boiler gauge. #speaker:stage #line:chapter_02_014
Know what temperature the dispenser locks at? Sixty-three point seven degrees Celsius. #speaker:merchant #line:chapter_02_015
Warm enough to keep numbness out of your fingers, cool enough you cannot scald your throat on a run. #speaker:merchant #line:chapter_02_016
Standard Directorate engineering spec. Logistics loves standardized margins across every sector. #speaker:merchant #line:chapter_02_017
-> ch02_menu

= ch02_menu
* [Ask about weather canopies. #line:chapter_02_018]
    Do you stock weather canopies or umbrellas? #speaker:k04 #line:chapter_02_019
    Banned across all lower wards since Ordinance Q2. Overhead patrol drones lose thermal gait-lock beneath black canopy fabric. #speaker:merchant #line:chapter_02_020
    Funny part is, I was the procurement officer before the ordinance hit. Ordered four thousand heavy-gauge umbrellas, wood handles, brass ribs. #speaker:merchant #line:chapter_02_021
    Know where that shipment ended up? #speaker:merchant #line:chapter_02_022
    Where? #speaker:k04 #line:chapter_02_023
    Impounded on Freight Spur Nine. Never cleared customs. Directorate terminated my procurement grade the same morning. #speaker:merchant #line:chapter_02_024
    Terminated at nine, re-contracted at ten as Merchant-09 down here in Staging Bay 04. Better dental coverage, worse humidity. #speaker:merchant #line:chapter_02_025
    ~ learn(3)
    -> ch02_menu
* [Ask what is inside the canister. #line:chapter_02_026]
    What is actually in the ration coffee? #speaker:k04 #line:chapter_02_027
    Synthetic espresso extract, glucose, electrolytes, and a trace beta-blocker to damp tremor spikes. #speaker:merchant #line:chapter_02_028
    Does it patch tissue trauma? #speaker:k04 #line:chapter_02_029
    Hardly. Just stops your knees from buckling until you reach a proper med-kit. #speaker:merchant #line:chapter_02_030
    ~ learn(1)
    -> ch02_menu
* [Stay silent. Watch the bay. #line:chapter_02_031]
    Condensate rattles against the ventilation louvers overhead in steady bursts. #speaker:stage #mood:hold #line:chapter_02_032
    Pell eyes the pressure gauge, waiting to see if you plan to buy hardware or move on. #speaker:stage #line:chapter_02_033
    You do not waste breath on small talk. Internal Security appreciates quiet enforcers. #speaker:merchant #line:chapter_02_034
    Still, silence costs less than asking questions down here. Coffee is free; curiosity gets audited. #speaker:merchant #line:chapter_02_035
    ~ learn(2)
    -> ch02_menu
* [Let him continue. #line:chapter_02_036]
    -> ch02_turn

= ch02_turn
Pell leans across the steel counter and lowers his voice beneath the hum of the cooling fan. #speaker:stage #line:chapter_02_037
Internal Security flagged your transfer dossier this morning. Not my business, they just told me to log your response. #speaker:merchant #line:chapter_02_038
What do your cortical records show from before your assignment to Quarters 4-K? #speaker:merchant #line:chapter_02_039
* [Nothing. Honestly. #line:chapter_02_040]
    Nothing. Honestly. #speaker:k04 #line:chapter_02_041
    ~ told_coffee_truth = true
    ~ bump(trust_merchant, 1)
    ~ learn(4)
    Clean wipe during transfer induction, then. Expected, though I am glad you did not bluff. #speaker:merchant #line:chapter_02_042
* [Who ordered the check? #line:chapter_02_043]
    Who ordered the file check? #speaker:k04 #line:chapter_02_044
    ~ learn(5)
    Three Directorate bureaus run Sector Zero. Continuity tracks infrastructure and records; Retention handles supply and personnel stability. #speaker:merchant #line:chapter_02_045
    Loss Prevention runs Internal Security and containment sweeps. I fall under Retention Logistics. We handle upkeep. #speaker:merchant #line:chapter_02_046
    Not that upkeep makes me popular with Security. #speaker:merchant #line:chapter_02_047
* [Take the canister and step back. #line:chapter_02_048]
    ~ took_the_can = true
    ~ bump(trust_merchant, -1)
    ~ learn(1)
    You lift the canister from the tray. It registers warm and steady against your palm. #speaker:stage #line:chapter_02_049
    Silent refusal. Security logs non-answers just as carefully as confessions. #speaker:merchant #line:chapter_02_050
- The dispenser solenoid clanks once, purging excess steam. #speaker:stage #sfx:clank #line:chapter_02_051
The airlock door cycles open. Kaz Dedrick of Internal Security strides in without scraping mud off his combat boots. #speaker:stage #line:chapter_02_052
Pell. Manifest board. #speaker:kaz #line:chapter_02_053
Pell hands over a yellow waterproof clipboard with a faded designation stenciled on the reverse. #speaker:stage #line:chapter_02_054
Kaz taps his encrypted ear-comm, listens for two seconds, then whips the clipboard edge straight across Pell's jaw. #speaker:stage #sfx:crack #line:chapter_02_055
It is a short, practiced strike. Bone and polymer crack sharp as a closing latch. #speaker:stage #line:chapter_02_056
Pell drops onto one knee beside the counter, jaws clenched around his gum, unsurprised. #speaker:stage #line:chapter_02_057
That citation was not on this morning's audit sheet. #speaker:merchant #line:chapter_02_058
Kaz boots the ration dispenser sideways. It skids four inches, and a spare thermal canister rolls across the wet linoleum to your toe. #speaker:stage #line:chapter_02_059
Unlogged supply transfers stay off record. Understand? #speaker:kaz #line:chapter_02_060
-> ch02_after

= ch02_after
* [Step between them. #line:chapter_02_061]
    You step directly into Kaz's line of reach. He checks your unit insignia, meets your visor, then glances down at his knuckles. #speaker:stage #line:chapter_02_062
    Easy, Unit K-04. This is a logistics compliance infraction, not your sector jurisdiction. #speaker:kaz #line:chapter_02_063
    ~ bump(trust_merchant, 2)
    ~ learn(4)
    Kaz steps back toward the airlock, flexing his gloved thumb once before holstering his baton. #speaker:stage #line:chapter_02_064
* [Hold position. #line:chapter_02_065]
    You hold your stance by the dispenser without intervening. #speaker:stage #line:chapter_02_066
    ~ bump(trust_merchant, -1)
    ~ learn(2)
    Kaz gives you a crisp nod of approval for observing chain of command. #speaker:stage #line:chapter_02_067
* [Pick up the canister and check the tag. #line:chapter_02_068]
    ~ kept_receipt = true
    ~ learn(5)
    You retrieve the spilled canister. Stamped beneath the rim is a narrow thermal paper audit slip. #speaker:stage #line:chapter_02_069
    DISPATCH 0004. ONE (1) RATION CANISTER, 63.7C. TIME: 14:40. RECIPIENT VITALS: NOMINAL. #speaker:telescreen #line:chapter_02_070
    Nominal. #speaker:k04 #line:chapter_02_071
- Kaz exits through the airlock. The hydraulic closer hisses until the seal locks shut. #speaker:stage #mood:hush #line:chapter_02_072
Pell dabs the corner of his split lip with a shop rag, staining it dark red and black coffee. #speaker:stage #line:chapter_02_073
Keep off Security's radar if you can, Unit. They audit harder every week. #speaker:merchant #line:chapter_02_074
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
In accordance with Municipal Stability Code, temporary occupation of three rooftops and one utility depot has been logged under District Containment Zone Four. #speaker:telescreen #line:chapter_03_004
Continuity Administrator Dagny Orloff-Pryce issued a clarifying directive earlier tonight. #speaker:telescreen #line:chapter_03_005
Civil disruptions impacting power routing must be filed seventy-two hours in advance to protect critical hospital grids. #speaker:dagny #line:chapter_03_006
Unauthorized sabotage outside designated blackout windows carries mandatory asset forfeiture. #speaker:dagny #line:chapter_03_007
In security operations, Ward Enforcer Unit K-04, designated The Needle, has entered Tenement Row to restore relay pressure. #speaker:telescreen #line:chapter_03_008
Sector monitors track the unit advancing through heavy runoff toward Junction Seven. #speaker:telescreen #line:chapter_03_009
Citizens are reminded to remain indoors behind sealed blast shutters until perimeter clearance tones sound. #speaker:telescreen #line:chapter_03_010
The Needle operates under direct Directorate mandate. Do not obstruct patrol corridors. #speaker:telescreen #line:chapter_03_011
Atmospheric status update from Weather Control. #speaker:telescreen #line:chapter_03_012
Tonight: heavy industrial condensate. Tomorrow: sustained acid precipitation across all lower tiers. #speaker:telescreen #line:chapter_03_013
Reminder: personal overhead weather canopies remain prohibited under Drone Visibility Ordinance Q2. #speaker:telescreen #line:chapter_03_014
Daily civic satisfaction poll: do you feel protected by Ward Security infrastructure? #speaker:telescreen #line:chapter_03_015
Terminal option one: affirmative. Terminal option two: affirmative, request additional patrols. #speaker:telescreen #line:chapter_03_016
Ninety-nine point four percent of active terminals logged option one before shift lock. #speaker:telescreen #line:chapter_03_017
Maintenance notice for Foundry Vaults Level Three: cease striking bulkhead water pipes with metal tools. #speaker:telescreen #line:chapter_03_018
Manual pipe vibration triggers false rupture alarms on central pressure telemetry. #speaker:telescreen #line:chapter_03_019
End of Ward Authority transmission. Maintain productivity. #speaker:telescreen #line:chapter_03_020
The news desk feed drops cleanly back to a static municipal corridor monitor. #speaker:telescreen #line:chapter_03_021
A single sodium lamp buzzes above a flooded stairwell grating, casting long reflections across oil-dark water. #speaker:stage #mood:hold #line:chapter_03_022
Rain beats steadily across the concrete lip until the screen cycles back to the grid map. #speaker:stage #line:chapter_03_023
-> DONE

=== chapter_04
~ seen += ch04
~ learn(4)
Cycle Zero. Recovered billeting log from Quarters 4-K. #card:CHAPTER FOUR: RESIDENTIAL UNIT 4-K #speaker:titlecard #sfx:slate #line:chapter_04_001
-> take_apartment
