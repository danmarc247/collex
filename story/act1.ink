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
Shift Cycle One. Staging Bay 04. Atmospheric condensate: moderate. #card:CHAPTER TWO: THE FOURTH COFFEE #speaker:titlecard #sfx:slate #line:chapter_02_001
14:40 local. The ration dispenser finishes pressurizing a thermal canister without sounding its chime. #speaker:stage #mood:hush #line:chapter_02_002
How many coffees today, K? Don't count the one I spilled. #speaker:merchant #line:chapter_02_003
* [Three. #line:chapter_02_004]
    Three. #speaker:k04 #line:chapter_02_005
    Three. And the fourth canister is where the stimulant threshold turns. #speaker:merchant #line:chapter_02_006
* [Why does that matter? #line:chapter_02_007]
    Why does that matter? #speaker:k04 #line:chapter_02_008
    Cumulative metabolic curve. Logistics tracks how many stims an enforcer draws per patrol cycle. #speaker:merchant #line:chapter_02_009
* [I do not drink coffee. #line:chapter_02_010]
    I do not drink coffee. #speaker:k04 #line:chapter_02_011
    You drink whatever thermal nutrient supply drops into your forearm rig. Same caffeine compound either way. #speaker:merchant #line:chapter_02_012
- The fourth canister hits differently. Keeps your hands steady when the third one wore off. #speaker:merchant #line:chapter_02_013
Pell Hargreave chews a strip of ration gum in a flat rhythm, eyes fixed on the boiler gauge. #speaker:stage #line:chapter_02_014
Know what temperature the dispenser locks at? Sixty-three point seven degrees Celsius. #speaker:merchant #line:chapter_02_015
Hot enough to get your fingers moving. Cold enough to swallow when the siren goes. #speaker:merchant #line:chapter_02_016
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
    What do you put in it, Pell? #speaker:k04 #line:chapter_02_027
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
    ~ bump(trust_merchant, 1)
    ~ learn(4)
    Transfer wiped the lot, then. Thanks for telling me straight. #speaker:merchant #line:chapter_02_042
* [Who ordered the check? #line:chapter_02_043]
    Who ordered the file check? #speaker:k04 #line:chapter_02_044
    ~ learn(5)
    Three Directorate bureaus run Sector Zero. Continuity tracks infrastructure and records; Retention handles supply and personnel stability. #speaker:merchant #line:chapter_02_045
    Loss Prevention runs Internal Security and containment sweeps. I fall under Retention Logistics. We handle upkeep. #speaker:merchant #line:chapter_02_046
    Not that upkeep makes me popular with Security. #speaker:merchant #line:chapter_02_047
* [Pick up the canister and step back. #line:chapter_02_048]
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
Civil disruptions must be filed seventy-two hours in advance. Hospitals need time to switch to reserve power. #speaker:dagny #line:chapter_03_006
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

// ---------------------------------------------------------------------------
// SHIFT CYCLE 01 BRIEFING: Vesper Kroll at Outpost-04 Telemetry & Gate Bus.
// ---------------------------------------------------------------------------
=== ch01_kroll_briefing
Shift Cycle One. Outpost-04 Telemetry & Gate Bus. #speaker:titlecard #sfx:static #line:ch01_kroll_briefing_001
Rainwater leaks along the west bulkhead seam, pooling black against the lift threshold plating. #speaker:stage #mood:hush #line:ch01_kroll_briefing_002
Vesper Kroll stands behind the angled patch-bay console without looking away from the amber packet trace. #speaker:stage #line:ch01_kroll_briefing_003
K-04. Relay Four picked up your signal at four this morning. I lost it twice on the way in. #speaker:kroll #line:ch01_kroll_briefing_004
You made it through the service corridor. Good. Cell Seven has the water tower and we need the pumps back. #speaker:kroll #line:ch01_kroll_briefing_023
Corroded Noir has been sealed since the relay blew. You're the first patrol through. #speaker:kroll #line:ch01_kroll_briefing_005
Two call boxes still work on the lower walk. If you hear one ring, someone down there needs a line out. #speaker:kroll #line:ch01_kroll_briefing_006
Keep your beacon on. Once you get below the street, it's the only way I can find you. #speaker:kroll #line:ch01_kroll_briefing_007
* [Confirm transponder lock and ask about the call-boxes. #line:ch01_kroll_briefing_008]
    Transponder green. Who is routing calls to those corroded wall boxes? #speaker:k04 #line:ch01_kroll_briefing_009
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    There's a mechanic near Junction Four. He's been calling every hour for a relief crew. #speaker:kroll #line:ch01_kroll_briefing_010
    If you find him, tell him I got his messages. All of them. #speaker:kroll #line:ch01_kroll_briefing_011
* [Request raw hazard telemetry before deployment. #line:ch01_kroll_briefing_012]
    Transmit the raw acoustic and pressure logs to my visor buffer. #speaker:k04 #line:ch01_kroll_briefing_013
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Transferring packet archive now. Expect heavy iron scale, blind corner grates, and erratic power spikes along the east sump. #speaker:kroll #line:ch01_kroll_briefing_014
    Log any stalled relay junctions you pass. Central audits missing packets harder than broken armor. #speaker:kroll #line:ch01_kroll_briefing_015
* [Skip the summary and unlatch the transit gate. #line:ch01_kroll_briefing_016]
    Skip the summary. Unlatch the transit lift. #speaker:k04 #line:ch01_kroll_briefing_017
    ~ bump(trust_kroll, -1)
    Understood, Unit. Minimal chatter logged. #speaker:kroll #line:ch01_kroll_briefing_018
    Keep your visor closed once the lift clears the lower seal. The caustic mist strips unsealed optics in minutes. #speaker:kroll #line:ch01_kroll_briefing_019
- Kroll throws the brass bulkhead breaker with one practiced flick of her wrist. #speaker:stage #sfx:clank #line:ch01_kroll_briefing_020
Hydraulic locks hiss open beneath the floor grating. #speaker:stage #line:ch01_kroll_briefing_021
Gate Four is armed, K-04. Check your hardware with Pell or deploy when ready. #speaker:kroll #line:ch01_kroll_briefing_022
-> DONE

// ---------------------------------------------------------------------------
// POST-ZONE-1 CALIBRATION: Dr. Maren Solis at Outpost-04 Optics & Calibration Bay.
// ---------------------------------------------------------------------------
=== ch02b_solis_calibration
Outpost-04 Optics & Calibration Bay. Post-patrol inspection. #speaker:titlecard #sfx:click #line:ch02b_solis_calibration_001
Dr. Maren Solis swings an articulated 400-nanometre collimator arm over the steel bench until its cyan ring settles across your right shoulder. #speaker:stage #mood:hush #line:ch02b_solis_calibration_002
Hold still under the beam, Unit K-04. That crimson enamel caught a clean industrial shear. #speaker:solis #line:ch02b_solis_calibration_003
She sets a steel bevel gauge against the gouge on your pauldron and reads the vernier scale through loupe glasses. #speaker:stage #line:ch02b_solis_calibration_004
Forty-five degrees off the vertical flange. Deep enough to expose the white ceramic core, zero spalling on the underside. #speaker:solis #line:ch02b_solis_calibration_005
That is not street shrapnel or masonry impact. That bevel matches a heavy hydraulic punch-press head from the Corroded Noir stamping alleys. #speaker:solis #line:ch02b_solis_calibration_006
* [Describe the stamping alley impact and hold steady for the micrometer scan. #line:ch02b_solis_calibration_007]
    A pneumatic press cycled across Corridor Four during the power surge. I angled the pauldron to absorb the stroke. #speaker:k04 #line:ch02b_solis_calibration_008
    ~ bump(trust_solis, 2)
    ~ learn(2)
    Good shoulder discipline. Angling at forty-five deflected eighty percent of the piston load off your collarbone joint. #speaker:solis #line:ch02b_solis_calibration_009
    I am sealing the enamel score with conductive primer and saving the stress profile to your calibration record. #speaker:solis #line:ch02b_solis_calibration_010
* [Ask whether the ceramic armor core and visor optics remain within tolerance. #line:ch02b_solis_calibration_011]
    Did the impact crack the ceramic substrate or drift my visor collimator? #speaker:k04 #line:ch02b_solis_calibration_012
    ~ bump(trust_solis, 1)
    ~ learn(1)
    The ceramic lattice held within zero-point-zero-two millimetres. Your visor alignment shifted half a milliradian left from the shockwave. #speaker:solis #line:ch02b_solis_calibration_013
    Give me ten seconds on the magnetic clamp and I will zero the reticle back onto factory baseline. #speaker:solis #line:ch02b_solis_calibration_014
* [Pull away from the bench and demand immediate field clearance. #line:ch02b_solis_calibration_015]
    Seal the scratch and clear my transponder. I have another sector to sweep. #speaker:k04 #line:ch02b_solis_calibration_016
    ~ bump(trust_solis, -1)
    Suit yourself, Unit. I am logging an uncalibrated shock event against your chassis sheet. #speaker:solis #line:ch02b_solis_calibration_017
    Do not blame Optics if your ranging reticle drifts by half a metre in low sodium glare. #speaker:solis #line:ch02b_solis_calibration_018
- Solis clicks the collimator housing clear of your helmet crest and wipes iron grit from the vernier jaw with an oiled rag. #speaker:stage #sfx:clank #line:ch02b_solis_calibration_019
Pauldron seal cured. Optical calibration logged for Shift Cycle One, K-04. #speaker:solis #line:ch02b_solis_calibration_020
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST-04 HUB REACTIVE KNOTS: Pell Hargreave, Dr. Maren Solis, Vesper Kroll.
// ---------------------------------------------------------------------------
=== hub_pell_corroded_clear ===
Pell taps brass calipers against a fresh crate of sealed copper slugs as your boots hit the bay grating. #speaker:stage #line:hub_pell_corroded_clear_001
You cleared the Corroded Noir stamping alleys in one piece, K-04. Most patrol units come back with melted boot soles and half a visor. #speaker:merchant #line:hub_pell_corroded_clear_002
Relay telemetry says you tripped the sump valves before the press line jammed. Need hardware or fresh canister stims? #speaker:merchant #line:hub_pell_corroded_clear_003
* [Draw fourth canister #line:hub_pell_corroded_clear_004]
    Draw another thermal canister. Sixty-three point seven. #speaker:k04 #line:hub_pell_corroded_clear_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Fresh off the boiler coil. Keeps the hand tremor down when you drop into Sub-Deck Media. #speaker:merchant #line:hub_pell_corroded_clear_006
* [Ask salvage margins #line:hub_pell_corroded_clear_007]
    What is Logistics paying for recovered Corroded Noir copper? #speaker:k04 #line:hub_pell_corroded_clear_008
    ~ learn(1)
    Twelve scrip a kilo once acid scale is brushed off. Bring me uncrushed relay coils and we both clear quota. #speaker:merchant #line:hub_pell_corroded_clear_009
* [Move on #line:hub_pell_corroded_clear_010]
    Gear holds. Returning to patrol. #speaker:k04 #line:hub_pell_corroded_clear_011
    Keep your seal tight, Unit. Corroded rust eats gaskets overnight. #speaker:merchant #line:hub_pell_corroded_clear_012
- -> DONE

=== hub_pell_first_death ===
The thermal boiler hisses steam across the wet concrete as Pell slides an unopened glucose canister onto the steel counter. #speaker:stage #mood:hush #line:hub_pell_first_death_001
Rough extraction from the lower deck, K-04. Medical logged a full chassis reset before your pulse stabilized. #speaker:merchant #line:hub_pell_first_death_002
Do not look at me like that. Retention replaces plating faster than they explain why a corridor collapsed. #speaker:merchant #line:hub_pell_first_death_003
* [Draw the canister #line:hub_pell_first_death_004]
    Leave it on the tray. #speaker:k04 #line:hub_pell_first_death_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Smart. Drink before your next drop, or your grip locks halfway through a reload. #speaker:merchant #line:hub_pell_first_death_006
* [Check recovery cost #line:hub_pell_first_death_007]
    What did the emergency extraction bill to my ledger? #speaker:k04 #line:hub_pell_first_death_008
    ~ learn(2)
    Nothing on your visible balance. Central writes chassis losses straight into sector overhead until your quota settles. #speaker:merchant #line:hub_pell_first_death_009
* [Stay silent #line:hub_pell_first_death_010]
    Pell watches your visor dim, taps his gum twice, and returns to sorting brass shells. #speaker:stage #line:hub_pell_first_death_011
    Check your seals before the lift drops again. #speaker:merchant #line:hub_pell_first_death_012
- -> DONE

=== hub_maren_corroded_clear ===
Dr. Maren Solis sweeps an ultraviolet inspection wand over your chest plate, illuminating fine ferric dust along every seam. #speaker:stage #line:hub_maren_corroded_clear_001
Corroded Noir is offline and your telemetry survived the acid mist, Unit K-04. #speaker:solis #line:hub_maren_corroded_clear_002
Your visor coating picked up eighteen microns of iron oxide haze. Give me a second to flush the quartz lens. #speaker:solis #line:hub_maren_corroded_clear_003
* [Zero the reticle #line:hub_maren_corroded_clear_004]
    Run the collimator sweep and zero the sights. #speaker:k04 #line:hub_maren_corroded_clear_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    Reticle locked within half a milliradian. You are clean for Sub-Deck entry. #speaker:solis #line:hub_maren_corroded_clear_006
* [Ask lens wear #line:hub_maren_corroded_clear_007]
    How long before the caustic haze pits the outer quartz? #speaker:k04 #line:hub_maren_corroded_clear_008
    ~ learn(1)
    Three more sweeps without a washdown. Keep bringing the helmet back between zones and I will hold tolerances tight. #speaker:solis #line:hub_maren_corroded_clear_009
* [Skip calibration #line:hub_maren_corroded_clear_010]
    Wipe the dust off and clear the bench. #speaker:k04 #line:hub_maren_corroded_clear_011
    ~ bump(trust_solis, -1)
    Noted. Uncalibrated lens drift stays on your patrol sheet. #speaker:solis #line:hub_maren_corroded_clear_012
- -> DONE

=== hub_maren_cyanotype_clear ===
Blue chemical residue flakes off your gauntlets onto Solis's stainless calibration mat under the 400-nanometre bench lamp. #speaker:stage #mood:hush #line:hub_maren_cyanotype_clear_001
Cyanotype Vault cleared. I did not expect your optic sensors to survive the potassium ferricyanide brine down there. #speaker:solis #line:hub_maren_cyanotype_clear_002
Those Prussian-blue archive walls absorb standard rangefinder wavelengths. Your telemetry log shows twenty seconds of blind reflection. #speaker:solis #line:hub_maren_cyanotype_clear_003
* [Inspect prism array #line:hub_maren_cyanotype_clear_004]
    Check the rangefinder prism for salt crust. #speaker:k04 #line:hub_maren_cyanotype_clear_005
    ~ bump(trust_solis, 2)
    ~ learn(2)
    Minimal fouling on the inner mirror. Whatever you did in the vault kept the shutter sealed through every surge. #speaker:solis #line:hub_maren_cyanotype_clear_006
* [Ask vault chemistry #line:hub_maren_cyanotype_clear_007]
    Why flood an archive vault with blueprint reagent? #speaker:k04 #line:hub_maren_cyanotype_clear_008
    ~ learn(2)
    Because paper schematics rot in condensate, whereas steel plates etched in cyanotype hold thirty-year building plans intact. #speaker:solis #line:hub_maren_cyanotype_clear_009
* [Clear the bench #line:hub_maren_cyanotype_clear_010]
    Flush the salt and stamp my sheet. #speaker:k04 #line:hub_maren_cyanotype_clear_011
    Cleared. Report to Vesper Kroll at the gate bus for Outpost II transit. #speaker:solis #line:hub_maren_cyanotype_clear_012
- -> DONE

=== hub_kroll_corroded_clear ===
Vesper Kroll taps an amber switch on the patch bay, flipping Zone One's status lamp from pulsing red to steady green. #speaker:stage #sfx:click #line:hub_kroll_corroded_clear_001
Corroded Noir relay pressure restored, K-04. Your transponder held sync through the worst of the stamping-alley interference. #speaker:kroll #line:hub_kroll_corroded_clear_002
Two sub-sectors remain locked behind Sector One's transit bulkhead: Sub-Deck Media and the Cyanotype Vault. #speaker:kroll #line:hub_kroll_corroded_clear_003
* [Request next coordinates #line:hub_kroll_corroded_clear_004]
    Route the Sub-Deck Media and Cyanotype coordinates to my visor. #speaker:k04 #line:hub_kroll_corroded_clear_005
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Packet uploaded. Watch the acoustic blind spots in Sub-Deck Media; old intercom trunks still loop stray telemetry. #speaker:kroll #line:hub_kroll_corroded_clear_006
* [Report relay anomalies #line:hub_kroll_corroded_clear_007]
    The lower sump gauges read high before I tripped the breaker. #speaker:k04 #line:hub_kroll_corroded_clear_008
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Logged. Central denies pressure spikes down there, so having your raw visor buffer helps prove the lines are failing. #speaker:kroll #line:hub_kroll_corroded_clear_009
* [Acknowledge and deploy #line:hub_kroll_corroded_clear_010]
    Acknowledged. Moving back to the gate. #speaker:k04 #line:hub_kroll_corroded_clear_011
    Keep your beacon live, Unit. Clear the remaining two zones and I can unseal the Outpost II lift. #speaker:kroll #line:hub_kroll_corroded_clear_012
- -> DONE

=== hub_kroll_all_zones_clear ===
All three Sector One clearance lamps glow steady green above the gate console as Kroll unlatches a heavy brass interlock pin. #speaker:stage #sfx:clank #line:hub_kroll_all_zones_clear_001
Corroded Noir, Sub-Deck Media, and the Cyanotype Vault all report verified clearance, Unit K-04. #speaker:kroll #line:hub_kroll_all_zones_clear_002
I am issuing your transit clearance token for the main freight shaft to Outpost II, pending your final departure telemetry seal at the gate console. #speaker:kroll #line:hub_kroll_all_zones_clear_003
Sodium Sanctuary runs forty degrees hotter than this bay. Expect slag vents, crucible glare, and zero condensate relief. #speaker:kroll #line:hub_kroll_all_zones_clear_004
* [Accept transit token #line:hub_kroll_all_zones_clear_005]
    Transmit the Outpost II shaft token to my transponder. #speaker:k04 #line:hub_kroll_all_zones_clear_006
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Token uploaded, K-04. Commit your departure telemetry seal at the Outpost II lift console to retract the hydraulic pins into Sodium Sanctuary. #speaker:kroll #line:hub_kroll_all_zones_clear_007
* [Ask heat hazards #line:hub_kroll_all_zones_clear_008]
    What equipment fails first under Sodium Sanctuary heat? #speaker:k04 #line:hub_kroll_all_zones_clear_009
    ~ bump(trust_kroll, 1)
    ~ learn(2)
    Unshielded seals and low-grade visor coatings. Commit your departure telemetry seal at the lift console when ready, and check in with the Foundry quartermaster as soon as you land. #speaker:kroll #line:hub_kroll_all_zones_clear_010
* [Request shaft clearance #line:hub_kroll_all_zones_clear_011]
    Queue the freight shaft. I am heading to the console. #speaker:k04 #line:hub_kroll_all_zones_clear_012
    Transit token queued, K-04. Sign the final departure telemetry seal at the Outpost II gate to arm the lift. #speaker:kroll #line:hub_kroll_all_zones_clear_013
- -> DONE

=== hub_pell_arrival ===
Pell Hargreave wipes boiler condensation off a fresh 63.7 °C thermal canister and checks the bayonet latch on your forearm rig. #speaker:stage #mood:hush #line:hub_pell_arrival_001
Shift Cycle One, Unit K-04. Standard ration and gasket issue before you drop into Corroded Noir. #speaker:merchant #line:hub_pell_arrival_002
Caustic condensate down there eats untreated rubber seals inside twenty minutes. Keep spare canisters clipped to your belt. #speaker:merchant #line:hub_pell_arrival_003
* [Draw first ration canister #line:hub_pell_arrival_004]
    Issue the first thermal canister and spare seal ring. #speaker:k04 #line:hub_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Sixty-three point seven degrees, per Logistics spec. Keeps finger tremor down when the alley pumps surge. #speaker:merchant #line:hub_pell_arrival_006
* [Check requisition ledger #line:hub_pell_arrival_007]
    What hardware is cleared on my patrol requisition? #speaker:k04 #line:hub_pell_arrival_008
    ~ learn(1)
    Starter chassis kit, standard scrip counter, and field stims. Bring back intact copper relay coils and I can expand your rack. #speaker:merchant #line:hub_pell_arrival_009
* [Acknowledge #line:hub_pell_arrival_010]
    Gaskets sealed. Moving to the gate. #speaker:k04 #line:hub_pell_arrival_011
    Watch your footing on wet iron plating, Unit. Requisition lock stays open whenever you make it back. #speaker:merchant #line:hub_pell_arrival_012
- -> DONE

=== hub_maren_arrival ===
Dr. Maren Solis swings the 400-nanometre collimator arm over the steel bench and aligns its cyan ring across your factory-fresh visor. #speaker:stage #mood:hush #line:hub_maren_arrival_001
Baseline optical check before Shift Cycle One deployment, Unit K-04. Your quartz lens has zero field pitting so far. #speaker:solis #line:hub_maren_arrival_002
Do not stare straight into pulsing sodium arc-faults inside Corroded Noir. Unfiltered glare burns ghost lines across the rangefinder. #speaker:solis #line:hub_maren_arrival_003
My Calibration Bench is also open for Chassis Profile reconfiguration — free up to Unit Level 10. #speaker:solis #line:hub_maren_arrival_013
* [Hold steady for baseline scan #line:hub_maren_arrival_004]
    Run the baseline collimator sweep. #speaker:k04 #line:hub_maren_arrival_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    Zero-point reticle drift confirmed at zero-point-zero-zero milliradians. Your optics are locked to factory spec. #speaker:solis #line:hub_maren_arrival_006
* [Check ceramic seal tolerance #line:hub_maren_arrival_007]
    Verify the collar and pauldron seals before I deploy. #speaker:k04 #line:hub_maren_arrival_008
    ~ learn(1)
    Ceramic plating sits flush within two hundredths of a millimetre. Keep caustic slurry off the hinge seams and it will hold. #speaker:solis #line:hub_maren_arrival_009
* [Clear the bench #line:hub_maren_arrival_010]
    Visor reads nominal. Clearing the bench. #speaker:k04 #line:hub_maren_arrival_011
    Good hunting in the alleys, Unit. Bring your helmet back under the lamp if the mist clouds your rangefinder. #speaker:solis #line:hub_maren_arrival_012
- -> DONE

=== hub_pell_subdeck_clear ===
Pell turns an unspent brass cartridge shell under the counter lamp, squinting at the stamped bore gauge on its rim. #speaker:stage #line:hub_pell_subdeck_clear_001
Deck-05 Sovereign is down, and Sub-Deck Media is clear. Funny detail on the salvage you hauled up, though. #speaker:merchant #line:hub_pell_subdeck_clear_002
See that stamp? Hospital reserve. Somebody sold the ward's ammunition to the people shooting at you. #speaker:merchant #line:hub_pell_subdeck_clear_003
* [Draw chemical glove liners #line:hub_pell_subdeck_clear_004]
    Issue the heavy glove liners before I enter the next bulkhead. #speaker:k04 #line:hub_pell_subdeck_clear_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Smart move. The last locked wing is the Cyanotype Vault, and its reagent brine strips bare polymer off your knuckles. #speaker:merchant #line:hub_pell_subdeck_clear_006
* [Inspect the crate stamp #line:hub_pell_subdeck_clear_007]
    Who signed the crates out of the hospital? #speaker:k04 #line:hub_pell_subdeck_clear_008
    ~ learn(2)
    No signature. Just a thumbprint in red grease. You get that stuff on the freight lifts. #speaker:merchant #line:hub_pell_subdeck_clear_009
* [Return to the bay #line:hub_pell_subdeck_clear_010]
    Log the salvage and keep the counter open. #speaker:k04 #line:hub_pell_subdeck_clear_011
    Done. Watch the brine depth inside the Cyanotype Vault; flooded grates hide sharp steel seams. #speaker:merchant #line:hub_pell_subdeck_clear_012
- -> DONE

=== hub_maren_subdeck_clear ===
Dr. Maren Solis hooks an oscilloscope probe to your helmet crest and studies a jagged 120-hertz trace across the bench monitor. #speaker:stage #mood:hush #line:hub_maren_subdeck_clear_001
Sub-Deck Media cleared, though Deck-05 Sovereign left harmonic jitter across your audio pickup and telemetry buffer. #speaker:solis #line:hub_maren_subdeck_clear_002
If your next drop is the Cyanotype Vault, standard 400-nanometre rangefinders scatter badly against potassium ferricyanide brine. #speaker:solis #line:hub_maren_subdeck_clear_003
* [Apply anti-halide coat #line:hub_maren_subdeck_clear_004]
    Coat the outer quartz lens for Prussian-blue vault reflection. #speaker:k04 #line:hub_maren_subdeck_clear_005
    ~ bump(trust_solis, 2)
    ~ learn(1)
    Coating's dry. Even in the brine, you should be able to see the edge of the grate. #speaker:solis #line:hub_maren_subdeck_clear_006
* [Ask about the jitter #line:hub_maren_subdeck_clear_007]
    What caused the 120-hertz carrier spike in Sub-Deck Media? #speaker:k04 #line:hub_maren_subdeck_clear_008
    ~ learn(2)
    Standing feedback off the Sovereign's emitter array—almost like the sub-deck intercoms were tuned to your helmet frequency in advance. #speaker:solis #line:hub_maren_subdeck_clear_009
* [Seal and deploy #line:hub_maren_subdeck_clear_010]
    Damp the noise and clear my visor. #speaker:k04 #line:hub_maren_subdeck_clear_011
    Filter locked, K-04. Keep your shutter tight once you cross into the reagent vault. #speaker:solis #line:hub_maren_subdeck_clear_012
- -> DONE

=== hub_kroll_subdeck_clear ===
Vesper Kroll throws the second brass patch-bay toggle, shifting Sub-Deck Media's indicator lamp to steady green beside Corroded Noir. #speaker:stage #sfx:click #line:hub_kroll_subdeck_clear_001
Two of three Sector One wings cleared, Unit K-04. Deck-05 Sovereign is neutralized on the central bus. #speaker:kroll #line:hub_kroll_subdeck_clear_002
During your sweep, the Sub-Deck intercom trunks were looping your own encrypted helmet carrier wave straight back into the corridor. #speaker:kroll #line:hub_kroll_subdeck_clear_003
* [Upload Cyanotype coordinates #line:hub_kroll_subdeck_clear_004]
    Route the Cyanotype Vault coordinates to my visor. #speaker:k04 #line:hub_kroll_subdeck_clear_005
    ~ bump(trust_kroll, 1)
    ~ learn(1)
    Coordinates uploaded. Thirty-year etched-steel structural plates sit behind those brine locks—clear the Prussian Architect and Outpost II unlocks. #speaker:kroll #line:hub_kroll_subdeck_clear_006
* [Query carrier loop #line:hub_kroll_subdeck_clear_007]
    Why were Sub-Deck trunks echoing my helmet carrier wave? #speaker:k04 #line:hub_kroll_subdeck_clear_008
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Water in a junction box. The signal jumps the gap between the lines. I can hear the lift motor on the medical channel. #speaker:kroll #line:hub_kroll_subdeck_clear_009
* [Move to the lock #line:hub_kroll_subdeck_clear_010]
    One wing left. Moving to the vault bulkhead. #speaker:k04 #line:hub_kroll_subdeck_clear_011
    Keep your beacon live, K-04. Clear the Cyanotype Vault and report back here for Outpost II transit sign-off. #speaker:kroll #line:hub_kroll_subdeck_clear_012
- -> DONE

=== hub_pell_cyanotype_clear ===
Pell scrapes crusty Prussian-blue salt off your heel plating with a flat steel spatula and tosses a ring of orange silicone gaskets onto the counter. #speaker:stage #line:hub_pell_cyanotype_clear_001
Cyanotype Vault cleared, and your boots look like they walked through a chemical boiler. #speaker:merchant #line:hub_pell_cyanotype_clear_002
Outpost II down the freight shaft runs forty degrees hotter than this bay. Let me swap your salt-rotted rubber for high-temp silicone seals. #speaker:merchant #line:hub_pell_cyanotype_clear_003
* [Install thermal gaskets #line:hub_pell_cyanotype_clear_004]
    Swap the seals and log my departure stock. #speaker:k04 #line:hub_pell_cyanotype_clear_005
    ~ bump(trust_merchant, 2)
    ~ learn(1)
    Silicone rings seated around every collar flange. My requisition manifest is stamped clear for Sodium Sanctuary descent. #speaker:merchant #line:hub_pell_cyanotype_clear_006
* [Ask about Sodium Sanctuary #line:hub_pell_cyanotype_clear_007]
    What supply shortages should I expect in Outpost II? #speaker:k04 #line:hub_pell_cyanotype_clear_008
    ~ learn(1)
    Coolant cartridges and clean water. The Foundry quartermaster runs a tight ledger—bring scrip and keep your canister seals tight. #speaker:merchant #line:hub_pell_cyanotype_clear_009
* [Clear the counter #line:hub_pell_cyanotype_clear_010]
    Manifest noted. Heading to Kroll's console. #speaker:k04 #line:hub_pell_cyanotype_clear_011
    Do not burn your knuckles on the lift rails, K-04. Good luck down in the heat. #speaker:merchant #line:hub_pell_cyanotype_clear_012
- -> DONE

=== hub_outpost2_telemetry_seal ===
Three green verification indicators lock across the Gate Manifest Console as Kroll slides a brass checksum key into the lift interlock slot. #speaker:stage #sfx:clank #line:hub_outpost2_telemetry_seal_001
Final Outpost-04 departure telemetry seal, Unit K-04. Your chassis telemetry seal is the last handshake needed to finalize the Outpost II lift lock. #speaker:kroll #line:hub_outpost2_telemetry_seal_002
Notice the bulkhead chronometer above the shaft door still holds steady at 04:04, even as the uplink bus acknowledges our packet without reply. #speaker:kroll #line:hub_outpost2_telemetry_seal_003
* [Commit telemetry seal #line:hub_outpost2_telemetry_seal_004]
    Commit the departure checksum and unlatch the Sector Two lift. #speaker:k04 #line:hub_outpost2_telemetry_seal_005
    ~ bump(trust_kroll, 2)
    ~ learn(2)
    Telemetry seal committed to Archive Log 06. Lift armed and hydraulic pins retracted — Outpost II, Sodium Sanctuary, is authorized open. #speaker:kroll #line:hub_outpost2_telemetry_seal_006
* [Log chronometer anomaly #line:hub_outpost2_telemetry_seal_007]
    Record the frozen 04:04 bulkhead clock on the exit manifest. #speaker:k04 #line:hub_outpost2_telemetry_seal_008
    ~ bump(trust_kroll, 2)
    ~ learn(3)
    Logged in permanent ink on my private ledger. Lift armed and seal verified — Outpost II, Sodium Sanctuary, is open. #speaker:kroll #line:hub_outpost2_telemetry_seal_009
* [Step onto the lift #line:hub_outpost2_telemetry_seal_010]
    All seals green. Opening the freight shaft. #speaker:k04 #line:hub_outpost2_telemetry_seal_011
    Lift armed and seal verified. Outpost II — Sodium Sanctuary is open. Watch the slag vents at the bottom of the drop, K-04. #speaker:kroll #line:hub_outpost2_telemetry_seal_012
- -> DONE

// ---------------------------------------------------------------------------
// POST-STORY (POST-SECTOR V FINALE) EPILOGUE KNOTS: Outpost-04 Triad.
// ---------------------------------------------------------------------------
=== post_story_merchant ===
{ ending == "renewal":
    -> renewed_pell
}
The thermal boiler ticks evenly beside a quiet requisition rack as Pell Hargreave wipes condensation off the steel counter. #speaker:stage #mood:hush #line:post_story_merchant_001
Sector V went quiet on every logistics channel, K-04. No more central audits, no more shift briefings—just clean hardware and ration stock. #speaker:merchant #line:post_story_merchant_002
From here on, this counter runs purely functional: scrip, canisters, and gaskets whenever you cycle through. #speaker:merchant #line:post_story_merchant_003
* [Check ration stock #line:post_story_merchant_004]
    Keep the sixty-three-point-seven-degree dispenser pressurized and the rack stocked. #speaker:k04 #line:post_story_merchant_005
    ~ bump(trust_merchant, 1)
    Boiler stays hot and the ledger stays open. Strictly supply and requisition from this point forward. #speaker:merchant #line:post_story_merchant_006
* [Ask about Sector V silence #line:post_story_merchant_007]
    Any manifest traffic coming down from Sector V? #speaker:k04 #line:post_story_merchant_008
    Dead carrier on every terminal since the Spire went dark. No dispatches, no surprises—just inventory. #speaker:merchant #line:post_story_merchant_009
* [Open the counter #line:post_story_merchant_010]
    Understood. Keep the counter operational. #speaker:k04 #line:post_story_merchant_011
    Counter stays active whenever you need supplies, Unit. Purely functional from here on. #speaker:merchant #line:post_story_merchant_012
- -> DONE

=== post_story_gaffer ===
{ ending == "renewal":
    -> renewed_solis
}
Dr. Maren Solis parks the 400-nanometre collimator arm beside a clean stainless mat as the bay's uplink diode stays dark. #speaker:stage #mood:hush #line:post_story_gaffer_001
The central telemetry bus dropped offline after Sector V cleared, Unit K-04. No more external diagnostic pulls or compliance logs. #speaker:solis #line:post_story_gaffer_002
My calibration bench remains open in purely functional mode—optical alignment, seal checks, and chassis tuning whenever you deploy. #speaker:solis #line:post_story_gaffer_003
* [Confirm bench readiness #line:post_story_gaffer_004]
    Keep the collimator aligned and the calibration bench powered. #speaker:k04 #line:post_story_gaffer_005
    ~ bump(trust_solis, 1)
    Bench power is steady and tolerances are locked. Step up anytime for calibration—no further debriefs. #speaker:solis #line:post_story_gaffer_006
* [Check local diagnostics #line:post_story_gaffer_007]
    Are my visor logs staying isolated on this bay console? #speaker:k04 #line:post_story_gaffer_008
    Zero uplink draw since Sector V went dark. Every stress profile stays strictly local on this bench now. #speaker:solis #line:post_story_gaffer_009
* [Clear the bay #line:post_story_gaffer_010]
    Bench status noted. Moving out. #speaker:k04 #line:post_story_gaffer_011
    Purely functional maintenance from here on, K-04. Bring your chassis in whenever the seals wear. #speaker:solis #line:post_story_gaffer_012
- -> DONE

=== post_story_supervisor ===
{ ending == "renewal":
    -> renewed_kroll
}
Vesper Kroll toggles the patch-bay bus to local standby, leaving every Sector One indicator lamp glowing steady green. #speaker:stage #sfx:click #line:post_story_supervisor_001
Sector V is neutralized and Central's directive feed is silent, Unit K-04. There are no further operational briefings left to issue. #speaker:kroll #line:post_story_supervisor_002
The bounty board and transit gate now run purely functional—pull contracts and deploy on your own schedule. #speaker:kroll #line:post_story_supervisor_003
* [Confirm gate telemetry #line:post_story_supervisor_004]
    Keep the transit interlocks and bounty board online. #speaker:k04 #line:post_story_supervisor_005
    ~ bump(trust_kroll, 1)
    All relay lamps are green and the board posts standard contracts. Strictly operational from here. #speaker:kroll #line:post_story_supervisor_006
* [Ask about the bulkhead clock #line:post_story_supervisor_007]
    Did the bulkhead chronometer start moving after Sector V went dark? #speaker:k04 #line:post_story_supervisor_008
    Ticking forward again for the first time in cycles. No more command directives—just open transit. #speaker:kroll #line:post_story_supervisor_009
* [Acknowledge dispatch mode #line:post_story_supervisor_010]
    Understood. Keep the gate armed. #speaker:k04 #line:post_story_supervisor_011
    Gate stays armed and purely functional, K-04. Pull contracts from the board whenever you deploy. #speaker:kroll #line:post_story_supervisor_012
- -> DONE

// ---------------------------------------------------------------------------
// SECTOR I WALL INTERCOMS. One line on first entry of a zone, one when its boss wakes.
// Grounded only: Sector I gives no hint that the city is not what it seems.
// ---------------------------------------------------------------------------
=== intercom_sector1_noir
{shuffle:
- Relay CN-01, Corroded Noir. Acid mist at knee height. Boots are issued once. #speaker:intercom #line:intercom_sector1_noir_001
- Two call boxes still work on the lower catwalk. Emergency calls have priority. #speaker:intercom #line:intercom_sector1_noir_002
- Stamping presses in this alley run without power sheets. If the floor counts to three, be elsewhere on two. #speaker:intercom #line:intercom_sector1_noir_003
- Patrols entering the service ducts must leave the inspection hatch open. #speaker:intercom #line:intercom_sector1_noir_004
}
-> DONE

=== intercom_sector1_subdeck
{shuffle:
- Relay SD-02, Sub-Deck Media. Water on the cable floor is live in two places. Maintenance has marked one. #speaker:intercom #line:intercom_sector1_subdeck_001
- Speaker stacks on this deck repeat the last loud thing they heard. You may recognise yourself. #speaker:intercom #line:intercom_sector1_subdeck_002
- Sub-Deck Media to Unit K-04. Thirty-eight of forty monitors are down. Check corners by sight. #speaker:intercom #line:intercom_sector1_subdeck_003
- Enforcer frames below are deaf on the left side. They were told this. They did not hear it. #speaker:intercom #line:intercom_sector1_subdeck_004
}
-> DONE

=== intercom_sector1_cyanotype
{shuffle:
- Relay CV-03, Cyanotype Vault. The plates are light sensitive. So are the units guarding them. #speaker:intercom #line:intercom_sector1_cyanotype_001
- Keep off the wet blue floor. It fixes whatever stands on it, in about nine seconds. #speaker:intercom #line:intercom_sector1_cyanotype_002
- Archive rule one. Nothing leaves the vault. Rule two was removed from the vault. #speaker:intercom #line:intercom_sector1_cyanotype_003
- Plans on the north wall predate the flood. The stairwell shown in blue is now a cistern. #speaker:intercom #line:intercom_sector1_cyanotype_004
}
-> DONE

=== intercom_sector1_boss
{shuffle:
- Heavy frame waking on your floor. It was decommissioned last spring. The paperwork is in order. #speaker:intercom #line:intercom_sector1_boss_001
- Unregistered chassis ahead, rated above your weight. It raises one arm before it strikes. That is manners, not a warning. #speaker:intercom #line:intercom_sector1_boss_002
- Pressure on this floor just dropped by a third. Something large has breathed in. #speaker:intercom #line:intercom_sector1_boss_003
}
-> DONE

=== crew_sump_sweeper
Water's up to the second bolt. Keep your boots off the drain. #speaker:sump_sweeper #line:crew_sump_sweeper_001
* [Need a hand? #line:crew_sump_sweeper_002]
    Hold the light. Last time I reached in blind I lost a ring and half the finger. #speaker:sump_sweeper #line:crew_sump_sweeper_003
* [Give them room. #line:crew_sump_sweeper_004]
    Mind the hose on your way out. #speaker:sump_sweeper #line:crew_sump_sweeper_005
- -> DONE

=== crew_offshift_runner
If anyone asks, I'm still on my round. #speaker:offshift_runner #line:crew_offshift_runner_001
* [How long have you been on duty? #line:crew_offshift_runner_002]
    Two shifts. Three, if that whistle was for us. #speaker:offshift_runner #line:crew_offshift_runner_003
* [Let them rest. #line:crew_offshift_runner_004]
    Much obliged, Unit. #speaker:offshift_runner #line:crew_offshift_runner_005
- -> DONE

=== crew_crate_courier
Sign here. Careful, the ink runs. #speaker:crate_courier #line:crew_crate_courier_001
* [Check the seal. #line:crew_crate_courier_002]
    Red grease. Freight lift. I scrub it off twice a day. #speaker:crate_courier #line:crew_crate_courier_003
* [Decline the delivery. #line:crew_crate_courier_004]
    Back up six flights, then. #speaker:crate_courier #line:crew_crate_courier_005
- -> DONE
