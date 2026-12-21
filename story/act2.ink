// ============================================================================
// COLLEX // act2.ink : ACT II, STRUCTURAL SEAMS (Sector II -> III)
// Chapters 5 to 8. Pre-lockdown surveillance archive, biometric screening,
// kinetic impact training, and a rebel bunker holding K-04's own schematics.
//   ch05 UMBRELLA MARGINS                    broadcast  story 1
//   ch06 CASTING CALL                        talk       story 2   supervisor
//   ch07 THE CORRECT WAY TO FALL DOWN        talk       story 9   gaffer
//   ch08 BLUEPRINTS OF A BEDROOM             scene      story 10
// ============================================================================

=== function comply(n)
~ compliance = clamp(compliance + n, 0, 100)
~ return compliance

=== function resist(n)
~ friction = clamp(friction + n, 0, 100)
~ return friction

// ---------------------------------------------------------------------------
// CHAPTER 5: UMBRELLA MARGINS. Archived Directorate Policy Reel.
// ---------------------------------------------------------------------------
=== chapter_05
~ seen += ch05
~ learn(5)
Pre-lockdown archive. Security Committee Session 14. Audio-only clearance. #card:CHAPTER FIVE: UMBRELLA MARGINS #speaker:titlecard #sfx:static #line:chapter_05_001
A windowless sub-level conference room with four steel chairs. Heavy condenser mist patters beyond the outer plating. #speaker:stage #mood:hush #line:chapter_05_002
Four administrators sit around a thermal carafe of coffee gone cold at the base. #speaker:stage #line:chapter_05_003
Session will come to order. Item one: municipal ration coffee calibration. #speaker:anselm #line:chapter_05_004
Anselm Tern appears decades younger than in his Spire broadcasts, wearing an unbadged utility jacket. #speaker:stage #line:chapter_05_005
The dispenser downstairs holds sixty-three point seven degrees Celsius across all wards. Retention Logistics logged the spec. #speaker:dagny #line:chapter_05_006
Warm enough to stave off vascular constriction, cool enough to prevent scald claims. Record that threshold. #speaker:octavia #line:chapter_05_007
Recorded. Item two: atmospheric condensate discharge. #speaker:anselm #line:chapter_05_008
Continuous mist keeps street-level thermal signatures clean against cold concrete. Continuity recommends keeping the condensers at full cycle. #speaker:dagny #line:chapter_05_009
Dry air reduces conductive corrosion, which lowers maintenance friction. Too clean, too visible. #speaker:dagny #line:chapter_05_010
Retention agrees. Persistent rain keeps patrol units moving from checkpoint to checkpoint. #speaker:octavia #line:chapter_05_011
Loss Prevention has a containment objection. #speaker:hollis #line:chapter_05_012
Hollis Varga keeps his eyes on the table, rotating his metal security badge between thumb and forefinger. #speaker:stage #line:chapter_05_013
Go ahead, Hollis. #speaker:anselm #line:chapter_05_014
Personal weather canopies. Umbrellas. #speaker:hollis #line:chapter_05_015
Nobody smiles. The word lands flat on the steel tabletop. #speaker:stage #line:chapter_05_016
I ran the procurement projections. Twelve million cubic metres of condensate per year, eleven percent retail margin on civilian umbrellas. #speaker:hollis #line:chapter_05_017
Bulk Logistics wants to sell one to every sector resident and recover the condenser operating cost. #speaker:hollis #line:chapter_05_018
An eleven percent revenue recovery is substantial. Why oppose the rollout? #speaker:octavia #line:chapter_05_019
Because an umbrella is a portable roof. A roof establishes fixed cover. A subject under fixed cover can stop moving indefinitely. #speaker:hollis #line:chapter_05_020
And overhead optical tracking. #speaker:dagny #line:chapter_05_021
Overhead drones lose facial geometry and gait lock under a black circular canopy. You cannot track stress posture or pulse dilation from above. #speaker:hollis #line:chapter_05_022
If the telemetry arrays lose visual lock on the subject, containment fails. #speaker:hollis #line:chapter_05_023
So Loss Prevention moves to prohibit personal umbrellas across Sector Zero. #speaker:anselm #line:chapter_05_024
Not merely prohibit. Purge them from municipal inventory so completely nobody remembers issuing them. #speaker:hollis #line:chapter_05_025
Does the charter permit total omission? #speaker:octavia #line:chapter_05_026
We drafted the charter. We also control the atmospheric grid. #speaker:hollis #line:chapter_05_027
An eleven-minute procedural debate follows over replacing the word "ban" with "de-allocate". #speaker:stage #line:chapter_05_028
Nobody raises their voice. Every syllable sounds like an accounting ledger closing. #speaker:stage #line:chapter_05_029
Item three. Ordinance One Hundred Fourteen. All in favor of de-allocating umbrellas from Sector Zero. #speaker:anselm #line:chapter_05_030
Three hands lift. Octavia's rises second, fingers slightly curled. #speaker:stage #line:chapter_05_031
Silence settles while the glass carafe ticks as it cools. #speaker:stage #mood:hold #line:chapter_05_032
One anomaly remains in the central supply manifest. I flagged it this morning. #speaker:dagny #line:chapter_05_033
Dagny slides a single printout across the steel table. It reads: ITEM ZERO. WEATHER CANOPY, BLACK, WOODEN HANDLE. CUSTODIAN: NONE. #speaker:stage #line:chapter_05_034
Which bureau ordered it? #speaker:anselm #line:chapter_05_035
None of them. No requisition invoice exists. It turned up beside the main intake lock when the condensers first powered on. #speaker:dagny #line:chapter_05_036
Incinerate it. #speaker:hollis #line:chapter_05_037
We fed it into Furnace Four yesterday. It was leaning dry against the corridor airlock at dawn. #speaker:dagny #line:chapter_05_038
It is the only asset in Sector Zero without an owner code. Our automated salvage system cannot delete what was never provisioned. #speaker:dagny #line:chapter_05_039
Hollis stands slowly, gripping the heavy glass carafe by its handle. #speaker:stage #line:chapter_05_040
He lets it drop onto the steel table. The thick glass refuses to shatter, rolling with a dull bell-tone against Anselm's elbow. #speaker:stage #sfx:clank #line:chapter_05_041
Hollis sweeps it onto the floor and crushes it cleanly under his boot heel. #speaker:stage #sfx:crack #line:chapter_05_042
That is what an unowned roof represents. Something that refuses to break on schedule. Locate Item Zero and lock it down. #speaker:hollis #line:chapter_05_043
Hollis exits. Anselm stares at the shattered glass for a long moment before glancing up toward the ceiling sensor node. #speaker:stage #line:chapter_05_044
Session adjourned. Next agenda item: ballistic impact mitigation protocols for field units. #speaker:anselm #line:chapter_05_045
The archive feed drops to static, leaving only the cold hum of a ventilation grate and dark water gathering in the corner. #speaker:stage #mood:hold #line:chapter_05_046
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 6: CASTING CALL. Philippa Marrow at the Records Terminal.
// ---------------------------------------------------------------------------
=== chapter_06
~ seen += ch06
~ learn(3)
Pre-deployment archive. Screening records from Continuity File 02. #card:CHAPTER SIX: CASTING CALL #speaker:titlecard #sfx:slate #line:chapter_06_001
The terminal booth smells of ozone, dry paper, and damp concrete. Philippa Marrow does not look up from her ledger as you step to the glass. #speaker:stage #mood:hush #line:chapter_06_002
Sit down, Unit. I am going to show you a restricted screening file. Let me stamp the access slip first so Security sees a routine audit. #speaker:supervisor #line:chapter_06_003
Stamp. #speaker:supervisor #sfx:stamp #line:chapter_06_004
Four hundred biometric candidates were screened when Sector Zero went online. Central needed a cortical frame that would not degrade under constant barometric pressure. #speaker:supervisor #line:chapter_06_005
Condensate-tolerant. That was the actual engineering specification. Most neural links drift or seize after seventy hours in wet sodium mist. #speaker:supervisor #line:chapter_06_006
Candidate frames looked sturdy in dry lab bays and collapsed within three patrols down here. His never drifted. #speaker:supervisor #line:chapter_06_007
His? #speaker:k04 #line:chapter_06_008
K-03. Yours. Same cranial socket, same optic-nerve routing. When Central finds a tolerant chassis template, they do not waste it. #speaker:supervisor #line:chapter_06_009
-> ch06_menu

= ch06_menu
* [Ask who K-03 was before deployment. #line:chapter_06_010]
    ~ asked_about_k03 = true
    ~ bump(trust_supervisor, 1)
    ~ resist(3)
    ~ learn(5)
    Who was he before the sector transfer? #speaker:k04 #line:chapter_06_011
    Unit K-03. Quiet, methodical. During cortical induction he asked eleven technical questions without raising his pulse once. #speaker:supervisor #line:chapter_06_012
    I stamped every query into the record. The eleventh question is why the Directorate cleared him for active service. #speaker:supervisor #line:chapter_06_013
    What did he ask? #speaker:k04 #line:chapter_06_014
    He looked at the ceiling vent and asked: "If the atmospheric condensers fail, who absorbs the containment liability?" #speaker:supervisor #line:chapter_06_015
    -> ch06_menu
* [Ask about the duplicate serial hashes. #line:chapter_06_016]
    ~ noticed_serials = true
    ~ resist(4)
    ~ learn(4)
    Three drones I downed in different districts carried identical chassis serial hashes. Explain that. #speaker:k04 #line:chapter_06_017
    Philippa pauses, her thumb resting on the ink pad. #speaker:stage #line:chapter_06_018
    You actually checked the salvage tags? Most enforcers never look closer than the scrap weight. #speaker:supervisor #line:chapter_06_019
    Every morning, the overnight dispatch manifests update themselves. Whole squad designations repeat across sectors without an assembly invoice. #speaker:supervisor #line:chapter_06_020
    It looks less like manufacturing and more like automated cloning out of a single template buffer. #speaker:supervisor #line:chapter_06_021
    -> ch06_menu
* [Ask why she still uses an ink stamp. #line:chapter_06_022]
    ~ bump(trust_supervisor, 1)
    ~ resist(2)
    ~ learn(2)
    Why stamp physical paper when everything routes through the main terminal? #speaker:k04 #line:chapter_06_023
    Because digital records silently roll back at zero-five-hundred hours when Continuity syncs the network. #speaker:supervisor #line:chapter_06_024
    Physical ink stays where I press it. Some days I stamp my own wrist just to verify my shift actually happened. #speaker:supervisor #line:chapter_06_025
    -> ch06_menu
* [Ask why she is sharing restricted files. #line:chapter_06_026]
    ~ bump(trust_supervisor, 1)
    ~ comply(2)
    ~ learn(5)
    Why hand me restricted induction records? #speaker:k04 #line:chapter_06_027
    Because sooner or later someone in Loss Prevention will feed you a fabricated version to force compliance. Better you see the raw file first. #speaker:supervisor #line:chapter_06_028
    -> ch06_menu
* { friction >= 10 } [Flag the Continuity rollback discrepancy off-record. #line:chapter_06_041]
    ~ bump(trust_supervisor, 1)
    ~ resist(5)
    ~ learn(3)
    Keep my friction log off the main Continuity trunk, Philippa. Someone is editing the manifest overnight. #speaker:k04 #line:chapter_06_042
    Already written in iron gall on the back leaf. Loss Prevention cannot scrub what never hits copper. #speaker:supervisor #line:chapter_06_043
    -> ch06_menu
* { compliance >= 10 } [Countersign the screening audit under Ward retention code. #line:chapter_06_044]
    ~ comply(5)
    ~ learn(1)
    Log my biometric review under standard Ward retention clearance. #speaker:k04 #line:chapter_06_045
    Countersigned and stamped cleanly. Security likes compliant assets who sign on the dotted line. #speaker:supervisor #line:chapter_06_046
    -> ch06_menu
* [Thank her and stand up. #line:chapter_06_029]
    ~ comply(2)
    -> ch06_end

= ch06_end
She slides a crisp card through the pass-through tray: FORM 11-B, CONTINUED ASSET AUTHORIZATION. Stamped and pre-signed. #speaker:stage #line:chapter_06_030
Keep that sealed in dry nylon. Consider it proof your chassis cleared inspection. #speaker:supervisor #line:chapter_06_031
Fluorescent tubes down the hub corridor flicker, and a tall shadow halts outside the armored plexiglass. #speaker:stage #mood:hold #line:chapter_06_032
Mirela Quint of Internal Security steps up to the booth, gripping a heavy shock-baton loosely at her side. #speaker:stage #line:chapter_06_033
I am truly sorry about this. #speaker:mirela #line:chapter_06_034
She drives the baton downward against the plexiglass partition. A tight starburst of silver fractures spiders outward across the pane. #speaker:stage #sfx:crack #line:chapter_06_035
Apologies again. Routine structural stress audit. Compliance quota requires quarterly verification. #speaker:mirela #line:chapter_06_036
She strikes a second time. The armored sheet bows inward a fraction of an inch and holds firm. #speaker:stage #line:chapter_06_037
Philippa has not flinched. Her hand rests calmly over the wooden stamp handle. #speaker:stage #line:chapter_06_038
Security always apologizes before swinging. Standardized courtesy protocol. #speaker:supervisor #line:chapter_06_039
Mirela wipes condensation from her visor rim with one gloved wrist and walks quietly back down the corridor. #speaker:stage #line:chapter_06_040
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 7: THE CORRECT WAY TO FALL DOWN. Optics & Rigging Tech.
// ---------------------------------------------------------------------------
=== chapter_07
~ seen += ch07
~ learn(3)
Shift Cycle Three. Optics & Rigging Cart. Brace your joints before dropping. #card:CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN #speaker:titlecard #sfx:slate #line:chapter_07_001
Marguerite's equipment cart is packed with glass prisms, sodium arc-bulbs, and calibrated optical filters gleaming softly under mist. #speaker:stage #mood:hush #line:chapter_07_002
Marguerite Okonkwo-Bell pushes her dark arc-shield goggles up to her brow, eyes squinting against the dim bay, then snaps them back down. #speaker:stage #line:chapter_07_003
Do you know how many survivable ways exist to hit wet concrete under heavy armor load? #speaker:gaffer #line:chapter_07_004
Fourteen documented impact protocols. I teach nine to field units. The other five are internal security takedowns. #speaker:gaffer #line:chapter_07_005
First: the forward tuck. Chin locked, exhale on contact, elbows tucked tight around your rib plating. #speaker:gaffer #line:chapter_07_006
Second: the lateral slide. Bleed horizontal velocity across wet decking instead of taking the impulse through your knees. #speaker:gaffer #line:chapter_07_007
Third: the controlled drop. Built for shockwave knockbacks when you cannot afford a snapped femur actuator. #speaker:gaffer #line:chapter_07_008
Fourth: the collapse. Drop your center of mass straight down like a de-energized bulkhead. Saves your spine relays when armor power fails. #speaker:gaffer #line:chapter_07_009
Fifth: the brace roll. For kinetic trauma from frontal gunfire when you still need your pole-cannon arm clear. #speaker:gaffer #line:chapter_07_010
Every single impact works on one principle: anticipate the surface before your boots leave it. #speaker:gaffer #line:chapter_07_011
-> ch07_menu

= ch07_menu
* [Ask about the overhead tracking arrays. #line:chapter_07_012]
    ~ resist(2)
    ~ learn(4)
    Why do the overhead flood-arrays sit directly over every combat chokepoint? #speaker:k04 #line:chapter_07_013
    To keep thermal and optical sensors clear of mist interference. If you drop outside the flood cone, telemetry flags a blind spot. #speaker:gaffer #line:chapter_07_014
    And when telemetry flags a blind spot, Security comes down to my cart asking why my lamps drifted off angle. #speaker:gaffer #line:chapter_07_015
    -> ch07_menu
* [Ask how K-03 handled falls. #line:chapter_07_016]
    ~ asked_about_k03 = true
    ~ resist(3)
    ~ learn(5)
    Did the unit before me follow your impact drills? #speaker:k04 #line:chapter_07_017
    Once he broke formation completely. Sector Thirty-One, heavy drop. He rolled backward straight into an unlit service alcove, out of sensor range. #speaker:gaffer #line:chapter_07_018
    Command went frantic for twelve seconds trying to reacquire his transponder. Cleanest piece of evasion I ever witnessed. #speaker:gaffer #line:chapter_07_019
    -> ch07_menu
* [Ask her to demonstrate the drop. #line:chapter_07_020]
    ~ learn(2)
    Show me the lateral slide. #speaker:k04 #line:chapter_07_021
    Marguerite checks the wet floor plating, bends her left knee, and drops smoothly across the linoleum without a single jarring thud. #speaker:stage #line:chapter_07_022
    She holds low for three heartbeats, then rises cleanly and brushes grit from her coveralls. #speaker:stage #line:chapter_07_023
    Your turn, Unit. Let me check your joint clearance. #speaker:gaffer #line:chapter_07_024
    * * [Execute the forward tuck. #line:chapter_07_025]
        ~ fell_on_cue = true
        ~ bump(trust_gaffer, 1)
        ~ comply(4)
        You drop and roll. The floor grate yields slightly beneath padded polymer plating, absorbing the impact cleanly inside the sodium pool. #speaker:stage #line:chapter_07_026
        Text-book form, she says quietly. Keep your eyes level when you stand. No need to advertise you practiced it. #speaker:gaffer #line:chapter_07_027
        -> ch07_menu
    * * [Refuse the drill. #line:chapter_07_028]
        ~ refused_to_fall = true
        ~ bump(trust_gaffer, 2)
        ~ resist(6)
        ~ learn(3)
        I do not fall on command. #speaker:k04 #line:chapter_07_029
        She lifts her dark goggles. Her eyes are bloodshot from arc-glare and wet at the corners. #speaker:stage #line:chapter_07_030
        Unacceptable, she whispers loudly for the hall sensors—then drops her voice: good. Stay upright as long as you can. #speaker:gaffer #line:chapter_07_031
        -> ch07_menu
* [Ask about the hollow corridor walls. #line:chapter_07_032]
    ~ noticed_architecture = true
    ~ resist(4)
    ~ learn(4)
    I struck a sealed Tenement bulkhead yesterday. No echo. Why are there hollow partitions where load-bearing walls should be? #speaker:k04 #line:chapter_07_033
    Marguerite's fingers tighten around a brass prism ring until her knuckles whiten. #speaker:stage #line:chapter_07_034
    Do not drill into the Tenement masonry. Two weeks ago I anchored a sodium bracket into Block Six, and the bit punched straight through painted fiberglass into dead air. #speaker:gaffer #line:chapter_07_035
    There are no apartments behind half those doors, K. Just steel scaffolding struts and silence. #speaker:gaffer #line:chapter_07_036
    -> ch07_menu
* [Thank her and move on. #line:chapter_07_037]
    -> ch07_end

= ch07_end
Marguerite lifts an amber optical filter toward the bay light, bathing her face in warm sodium gold. #speaker:stage #line:chapter_07_038
Protect your knee actuators down in the Stacks. Those corridors loop back on themselves harder the deeper you descend. #speaker:gaffer #line:chapter_07_039
The bay door slides open. Three Internal Security officers file in with quiet, practiced efficiency. #speaker:stage #mood:hold #line:chapter_07_040
Kaz Dedrick taps his comm earpiece. Mirela Quint carries her shock-baton at low ready. Bram Tolliver checks his wrist chronometer. #speaker:stage #line:chapter_07_041
Infraction logged. Unauthorized optical divergence. #speaker:kaz #line:chapter_07_042
Mirela rests one gloved palm against the steel handle of Marguerite's lens cart. She whispers a soft apology twice. #speaker:stage #line:chapter_07_043
Then she shoves hard. The cart tips sideways, spilling hundreds of calibrated glass prisms and bulbs across the concrete in a shattering chime. #speaker:stage #sfx:glass #line:chapter_07_044
Refracted sodium beams scatter across the ceiling pipes like bright fractured grids. #speaker:stage #line:chapter_07_045
Bram glances from his wrist chronometer to the wall clock. They sit four minutes apart. #speaker:stage #line:chapter_07_046
Kaz stoops, selects a single unbroken targeting lens, inspects the serial etch, and pockets it. #speaker:stage #line:chapter_07_047
Marguerite lies flat beside the overturned cart—knees soft, spine straight, having executed the lateral slide to perfection. #speaker:stage #line:chapter_07_048
Her eyes stay fixed on the refracted ceiling beams, refusing to blink. #speaker:stage #line:chapter_07_049
Textbook impact mitigation, she calls out flatly to the empty ceiling sensors. Zero joint trauma. #speaker:gaffer #line:chapter_07_050
Mirela helps her upright, brushing glass dust off her coat shoulders while murmuring another quiet apology. #speaker:stage #line:chapter_07_051
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 8: BLUEPRINTS OF A BEDROOM. Cell Seven bunker (Sector III).
// ---------------------------------------------------------------------------
=== chapter_08
~ seen += ch08
~ learn(6)
Shift Cycle Six. Intercepted rebel safehouse beneath Foundry Vaults. #card:CHAPTER EIGHT: BLUEPRINTS OF A BEDROOM #speaker:titlecard #sfx:slate #line:chapter_08_001
The heavy blast door stands unlatched. Stenciled across the steel lintel: CELL SEVEN COMMAND. AUTHORIZED ENTRY ONLY. #speaker:stage #mood:hush #line:chapter_08_002
Inside stretches a long drafting chamber lined with tables and a hundred green-shaded desk lamps, every bulb switched off. #speaker:stage #line:chapter_08_003
Pinned across the concrete walls hang laminated telemetry spreadsheets. Every column tracks a single subject identifier. #speaker:stage #line:chapter_08_004
DODGE-THRUST COOLDOWN: 0.85 S, PLUS OR MINUS 0.04. TARGET SOURCE: UNIT K-04. #speaker:telescreen #line:chapter_08_005
EVASION VECTOR BIAS: LEFT-FLANK ROLL. PREDICTIVE CONFIDENCE: 0.91. #speaker:telescreen #line:chapter_08_006
SEROTONIN / CORTISOL CURVE: PEAK POST-STIM, SHARP TROUGH POST-CANISTER. #speaker:telescreen #line:chapter_08_007
SHOULDER SPAN: 0.62 M. PAULDRON ARMOR: 0.74 M. STANDARDIZED VENT DUCT WIDTH: 0.80 M. #speaker:telescreen #line:chapter_08_008
Someone has underlined that final measurement twice in graphite pencil and drawn a small check mark beside it. #speaker:stage #line:chapter_08_009
Spread across the central drafting table lies a crisp architectural blueprint inked on blue vellum. #speaker:stage #line:chapter_08_010
It maps a single compartment: a metal bunk, a cracked viewport, a boiler, ten wall hooks, and a door swinging inward. #speaker:stage #line:chapter_08_011
Printed along the lower margin: COOLANT TIDE MARK AT 1.1 M. DO NOT CORRECT SEEPAGE. #speaker:stage #line:chapter_08_012
It is a 1:1 schematic of Quarters 4-K—down to the compression hollow in your bunk mattress sketched in dotted line. #speaker:stage #mood:hold #line:chapter_08_013
A floor grate shifts. A woman steps out from behind the server racks, wearing a rain-slicked trench coat and grey wool scarf. #speaker:stage #line:chapter_08_014
Ysolde Kray. Field commander of the Cell Seven insurgency—eyes sharp, posture disciplined, voice gravelly from damp air. #speaker:stage #line:chapter_08_015
At last you breached Sector Four. Cell Seven has been tracking your approach since the ninth of the cycle. #speaker:ysolde #line:chapter_08_016
Stand down or open fire, Enforcer. Either way works for my morning report. #speaker:ysolde #line:chapter_08_017
Where is the Chief Systems Architect. #speaker:k04 #line:chapter_08_018
Ysolde freezes mid-stride. She glances down at a heavy mechanical chronometer strapped over her sleeve, listening to its loud tick. #speaker:stage #line:chapter_08_019
Prompt? #speaker:ysolde #line:chapter_08_020
...What did you say? #speaker:k04 #line:chapter_08_021
I said—comms prompt. Sorry. Reflex when my visor uplink drops packets. #speaker:ysolde #line:chapter_08_022
From behind a stack of ammo crates steps Ludo Fennimore, the transit gate operator, holding a portable diagnostic bulkhead counter. #speaker:stage #line:chapter_08_023
Sync check! #speaker:ludo #sfx:slate #line:chapter_08_024
Ludo. Not down here. #speaker:ysolde #line:chapter_08_025
Telemetry flagged a five-second stall outside the blast door. Came down to verify neither of you locked up. #speaker:ludo #line:chapter_08_026
Ysolde sinks slowly onto the edge of the drafting table. Suddenly she looks decades older, exhausted beneath the fluorescent hum. #speaker:stage #line:chapter_08_027
You inspected the spreadsheets. You were routed to clear the courtyard, not read the telemetry walls. #speaker:ysolde #line:chapter_08_028
Why does an insurgent cell keep blueprints of my sleeping quarters? #speaker:k04 #line:chapter_08_029
Because Continuity operates Cell Seven, K. We maintain structural consistency—and we supply your calibrated opposition so your combat metrics hold steady. #speaker:ysolde #line:chapter_08_030
Steady contract, hazard pay, dry boots in the back offices. Half the "rebels" you fought last week clock out on the same lift I do. #speaker:ysolde #line:chapter_08_031
She folds the blue schematic of Quarters 4-K cleanly along the crease and presses it into your forearm rig. #speaker:stage #line:chapter_08_032
Keep this copy. Central maintains redundant backups of every millimeter in Sector Zero anyway. #speaker:ysolde #line:chapter_08_033
A clipped radio voice crackles from the hallway intercom: Anomaly Two is unconfirmed. Keep Sector Four containment sealed. #speaker:dagny #line:chapter_08_034
Ysolde reaches behind the desk and yanks the intercom power lead straight out of its wall socket. #speaker:stage #line:chapter_08_035
Move out through the north shaft. Arrive thirty seconds late to the next junction—it will throw off their predictive buffer, and it helps me bury this audit. #speaker:ysolde #line:chapter_08_036
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II (SODIUM SANCTUARY) REACTIVE KNOTS:
// Pell Hargreave (QM-02), Marguerite Okonkwo-Bell (OPT-02),
// Philippa Marrow (ARC-02), Odalys Frame (ARM-02),
// Teddy Vasquez-Moll (PRV-02), Ludo Fennimore (GATE-02).
// ---------------------------------------------------------------------------
=== hub2_pell_arrival ===
Sodium heat rolls off the central nave grating as Pell Hargreave slides a chilled coolant vial across the steel bay counter. #speaker:stage #mood:hush #line:hub2_pell_arrival_001
Outpost II runs forty degrees hotter than the upper sanctuary, Unit K-04. Retention rotated me down the freight spur ahead of your lift. #speaker:merchant #line:hub2_pell_arrival_002
Funny thing on the intake sheet—my forward rack already logged your exact silicone gasket size before the bulkhead pins retracted. #speaker:merchant #line:hub2_pell_arrival_003
* [Draw sodium coolant vial #line:hub2_pell_arrival_004]
    Issue the coolant vial and check my thermal seals. #speaker:k04 #line:hub2_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ comply(3)
    ~ learn(1)
    Sealed and pressurized. Crack it the second Sodium Lightbox pushes your suit temp over spec. #speaker:merchant #line:hub2_pell_arrival_006
* [Question the pre-logged sheet #line:hub2_pell_arrival_007]
    Why did the forward manifest list my gaskets before the lift arrived? #speaker:k04 #line:hub2_pell_arrival_008
    ~ resist(4)
    ~ learn(2)
    Automated Logistics syncs every bay at zero-five-hundred. Either Retention guessed right, or they filed your arrival hours ago. #speaker:merchant #line:hub2_pell_arrival_009
* [Clear the counter #line:hub2_pell_arrival_010]
    Gaskets hold. Moving to calibration. #speaker:k04 #line:hub2_pell_arrival_011
    ~ comply(1)
    Keep your scrip clipped dry, Unit. Slag mist turns cheap clips brittle inside an hour. #speaker:merchant #line:hub2_pell_arrival_012
- -> DONE

=== hub2_marguerite_arrival ===
Marguerite Okonkwo-Bell adjusts her dark arc-shield goggles over her brow and clamps an amber filter housing beside the furnace bench. #speaker:stage #mood:hush #line:hub2_marguerite_arrival_001
Welcome to Sodium Sanctuary, Unit. Outpost-04 runs cool cyan mist; down here the vapor lamps blind uncalibrated visors in six seconds. #speaker:gaffer #line:hub2_marguerite_arrival_002
Set your helmet in the jig so I can lock your heat-shield aperture before you step into Sodium Lightbox. #speaker:gaffer #line:hub2_marguerite_arrival_003
* [Lock heat-shield aperture #line:hub2_marguerite_arrival_004]
    Run the furnace calibration sweep and clamp the aperture. #speaker:k04 #line:hub2_marguerite_arrival_005
    ~ bump(trust_gaffer, 1)
    ~ comply(3)
    ~ learn(1)
    Aperture locked within two hundredths of a millimetre. Those sodium arcs will not bleach your reticle now. #speaker:gaffer #line:hub2_marguerite_arrival_006
* [Ask about thermal pitting #line:hub2_marguerite_arrival_007]
    How does the dry slag mist affect helmet quartz compared to Sector One? #speaker:k04 #line:hub2_marguerite_arrival_008
    ~ resist(3)
    ~ learn(2)
    Fewer acid pits, twice the thermal expansion warp. Keep the frame cooled between sweeps or the bezel binds shut. #speaker:gaffer #line:hub2_marguerite_arrival_009
* [Step clear of the bench #line:hub2_marguerite_arrival_010]
    Aperture verified. Clearing the bay. #speaker:k04 #line:hub2_marguerite_arrival_011
    ~ comply(1)
    Watch the floor vents in Sodium Lightbox, K-04. They cycle on pressure, not sight lines. #speaker:gaffer #line:hub2_marguerite_arrival_012
- -> DONE

=== hub2_philippa_arrival ===
Behind armored plexiglass, Philippa Marrow presses a heavy wooden ink stamp onto a crisp yellow transit ledger before sliding it through the tray. #speaker:stage #sfx:stamp #line:hub2_philippa_arrival_001
Induction verified for Outpost II, Unit K-04. I keep Sector Two telemetry on physical bond paper where Continuity syncs cannot erase it overnight. #speaker:supervisor #line:hub2_philippa_arrival_002
Three zones sit locked beneath the furnace spine: Sodium Lightbox, Ferrofluid Forge, and Amber Dew. Routing Lightbox coordinates to your visor now. #speaker:supervisor #line:hub2_philippa_arrival_003
* [Accept stamped sheet #line:hub2_philippa_arrival_004]
    Logging physical clearance. Upload the Lightbox coordinates. #speaker:k04 #line:hub2_philippa_arrival_005
    ~ bump(trust_supervisor, 1)
    ~ comply(3)
    ~ learn(1)
    Coordinates uploaded. Bring back intact drone batch tags if you find any along the slag troughs. #speaker:supervisor #line:hub2_philippa_arrival_006
* [Ask why paper survives sync #line:hub2_philippa_arrival_007]
    Why distrust the automated Continuity network on Sector Two logs? #speaker:k04 #line:hub2_philippa_arrival_008
    ~ resist(4)
    ~ learn(2)
    Because yesterday's maintenance ticket printed with tomorrow's pressure spike already solved. Ink does not revise itself. #speaker:supervisor #line:hub2_philippa_arrival_009
* [Move to the transit grate #line:hub2_philippa_arrival_010]
    Clearance acknowledged. Heading to the grate. #speaker:k04 #line:hub2_philippa_arrival_011
    ~ comply(1)
    Stamp logged, Unit. Keep your transponder hot once you cross the Lightbox threshold. #speaker:supervisor #line:hub2_philippa_arrival_012
- -> DONE

=== hub2_pell_sodium_clear ===
Pell Hargreave lines up three scorched drone chassis plates under the sodium lamp, tapping each serial badge with the blunt edge of his caliper. #speaker:stage #line:hub2_pell_sodium_clear_001
Monolith Arbiter is scrap and Sodium Lightbox is clear, K-04. Look closely at the salvage you hauled out of Bay Two. #speaker:merchant #line:hub2_pell_sodium_clear_002
Three separate squads from three shifts—every single chassis plate carries the identical batch serial hash down to the final hyphen. #speaker:merchant #line:hub2_pell_sodium_clear_003
* [Inspect the duplicate serials #line:hub2_pell_sodium_clear_004]
    ~ noticed_serials = true
    ~ bump(trust_merchant, 1)
    ~ resist(4)
    ~ learn(2)
    Record those serial hashes. They were cloned out of a single template buffer. #speaker:k04 #line:hub2_pell_sodium_clear_005
    Quiet while the intercom diode is amber. Unlocking Ferro-Traction Cleats on the rack for your drop into Ferrofluid Forge. #speaker:merchant #line:hub2_pell_sodium_clear_006
* [Check restock tier #line:hub2_pell_sodium_clear_007]
    What upgrades cleared on the Foundry requisition ledger? #speaker:k04 #line:hub2_pell_sodium_clear_008
    ~ comply(3)
    ~ learn(1)
    High-traction cleats and reinforced heat-shield cells. You will need both when the ferrofluid surge tides rise in the Forge. #speaker:merchant #line:hub2_pell_sodium_clear_009
* [Return to the spine #line:hub2_pell_sodium_clear_010]
    Bag the salvage. Moving to the next bay. #speaker:k04 #line:hub2_pell_sodium_clear_011
    ~ comply(1)
    Keep your boots dry on the magnetic grates, Unit. Ferrofluid climbs seams fast. #speaker:merchant #line:hub2_pell_sodium_clear_012
- -> DONE

=== hub2_marguerite_sodium_clear ===
Marguerite sets a smoked prism across your rangefinder bezel, squinting through the amber glass toward the overhead sodium conduit. #speaker:stage #mood:hush #line:hub2_marguerite_sodium_clear_001
Sodium Lightbox is offline, and your visor glass held clean through Monolith Arbiter's arc sweeps. #speaker:gaffer #line:hub2_marguerite_sodium_clear_002
Strange reading in the power bus, though: the overhead tracking flood-arrays inside Lightbox pulled full wattage straight over solid bedrock walls. #speaker:gaffer #line:hub2_marguerite_sodium_clear_003
* [Calibrate for Ferrofluid Forge #line:hub2_marguerite_sodium_clear_004]
    Tighten the glare shutter for magnetic coil flashes in the Forge. #speaker:k04 #line:hub2_marguerite_sodium_clear_005
    ~ bump(trust_gaffer, 1)
    ~ comply(3)
    ~ learn(1)
    Shutter tuned. Magnetic arcs flare ultraviolet before discharge—keep your chin tucked if a coil hums. #speaker:gaffer #line:hub2_marguerite_sodium_clear_006
* [Question the ceiling power draw #line:hub2_marguerite_sodium_clear_007]
    Why wire high-output optical arrays over solid rock partitions? #speaker:k04 #line:hub2_marguerite_sodium_clear_008
    ~ resist(4)
    ~ learn(2)
    Only reason to rig flood cones above dead rock is if the rock is painted hollow framing hiding observation walkways. #speaker:gaffer #line:hub2_marguerite_sodium_clear_009
* [Clear the rigging cart #line:hub2_marguerite_sodium_clear_010]
    Optics hold. Moving out. #speaker:k04 #line:hub2_marguerite_sodium_clear_011
    ~ comply(1)
    Keep off the center flood lines, K-04. Perimeter shadows are cooler and harder to track. #speaker:gaffer #line:hub2_marguerite_sodium_clear_012
- -> DONE

=== hub2_philippa_sodium_clear ===
Philippa flips Zone One's indicator pin from amber to green and slides a de-allocated municipal bulletin across the pass-through tray. #speaker:stage #sfx:click #line:hub2_philippa_sodium_clear_001
Sodium Lightbox telemetry is clear, K-04. While auditing the power logs, I pulled Ordinance One Hundred Fourteen from the Continuity vault. #speaker:supervisor #line:hub2_philippa_sodium_clear_002
Loss Prevention purged personal weather canopies from Sector Zero ledgers—not for condenser savings, but because fixed overhead roofs break top-down drone gait-lock. #speaker:supervisor #line:hub2_philippa_sodium_clear_003
* [Archive the ordinance #line:hub2_philippa_sodium_clear_004]
    ~ challenged_telemetry = true
    ~ bump(trust_supervisor, 2)
    ~ resist(5)
    ~ learn(3)
    Log Ordinance One Hundred Fourteen under active containment anomalies. #speaker:k04 #line:hub2_philippa_sodium_clear_005
    Stamped and sealed in my private ledger. Routing Ferrofluid Forge coordinates to your visor buffer now. #speaker:supervisor #line:hub2_philippa_sodium_clear_006
* [Ask about gait-lock arrays #line:hub2_philippa_sodium_clear_007]
    How does overhead optical lock read my chassis beneath mist? #speaker:k04 #line:hub2_philippa_sodium_clear_008
    ~ resist(2)
    ~ learn(2)
    Continuous drizzle keeps thermal contrast uniform against wet concrete. Every drop of rain is a calibration medium. #speaker:supervisor #line:hub2_philippa_sodium_clear_009
* [Proceed to Ferrofluid Forge #line:hub2_philippa_sodium_clear_010]
    Ordinance noted. Deploying to the Forge. #speaker:k04 #line:hub2_philippa_sodium_clear_011
    ~ comply(3)
    Watch the magnetic surge channels in Ferrofluid Forge, Unit. Copper-Oxide Prime pulls loose metal straight toward the sump. #speaker:supervisor #line:hub2_philippa_sodium_clear_012
- -> DONE

=== hub2_odalys_ferrofluid_clear ===
Odalys Frame scrapes dark magnetic sludge from your knee actuator with a brass wire brush, counting the shin rivets softly under her breath. #speaker:stage #line:hub2_odalys_ferrofluid_clear_001
Eleven rivets, twelve, thirteen. Copper-Oxide Prime is neutralized, and your lower frame survived the ferrofluid surge tides intact. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_002
Here is what should bother you, K-04: the heavy armor slabs sheared off Copper-Oxide Prime carry the exact titanium seam stamp as your own pauldrons. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_003
* [Inspect the armor alloy #line:hub2_odalys_ferrofluid_clear_004]
    Verify the metallurgy against my left forearm brace. #speaker:k04 #line:hub2_odalys_ferrofluid_clear_005
    ~ bump(trust_proptable, 1)
    ~ resist(4)
    ~ learn(2)
    Identical pour lot and rivet spacing. Someone is melting down decommissioned enforcement frames to plate the Forge constructs. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_006
* [Check repair tolerances #line:hub2_odalys_ferrofluid_clear_007]
    Flush the magnetic grit from my ankle joints before Amber Dew. #speaker:k04 #line:hub2_odalys_ferrofluid_clear_008
    ~ bump(trust_proptable, 1)
    ~ comply(3)
    ~ learn(1)
    Joints flushed and oiled. Your traction seals will hold through the viscous amber resin ahead. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_009
* [Clear the anvil #line:hub2_odalys_ferrofluid_clear_010]
    Plating holds. Returning to the nave. #speaker:k04 #line:hub2_odalys_ferrofluid_clear_011
    ~ comply(1)
    Count your rivets after every surge, Unit. Iron remembers what ledgers erase. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_012
- -> DONE

=== hub2_teddy_ferrofluid_clear ===
Teddy Vasquez-Moll tilts his head toward your wet boots on the grate, watching the twin VU meters quiver across the proving console. #speaker:stage #mood:hush #line:hub2_teddy_ferrofluid_clear_001
Ferrofluid Forge cleared, and I captured the acoustic trace from Copper-Oxide Prime's magnetic vortex before the coils cooled. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_002
Listen to the sub-bass floor: twenty-eight hertz, pulsed at eleven percent cadence—the exact carrier signature looping beneath Outpost-04. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_003
* [Isolate the 28 Hz carrier #line:hub2_teddy_ferrofluid_clear_004]
    Lock that twenty-eight-hertz waveform into the local diagnostic tape. #speaker:k04 #line:hub2_teddy_ferrofluid_clear_005
    ~ bump(trust_dubbing, 1)
    ~ resist(4)
    ~ learn(2)
    Locked off-network. Whatever drives the Forge coils is wired to the same central plenum humming forty metres below us. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_006
* [Test target calibration #line:hub2_teddy_ferrofluid_clear_007]
    Run a proving-bay pulse check on my acoustic polearm. #speaker:k04 #line:hub2_teddy_ferrofluid_clear_008
    ~ bump(trust_dubbing, 1)
    ~ comply(3)
    ~ learn(1)
    Resonance crisp and tight. Amber Dew's thick mist dampens sound, so lean on your close-range shock cone. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_009
* [Step off the console #line:hub2_teddy_ferrofluid_clear_010]
    Signal logged. Moving on. #speaker:k04 #line:hub2_teddy_ferrofluid_clear_011
    ~ comply(1)
    Keep one boot quiet in Amber Dew, K-04. The wall mics down there listen for cadence, not volume. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_012
- -> DONE

=== hub2_philippa_ferrofluid_clear ===
Philippa Marrow taps her iron stamp twice against the desk corner before sliding a pre-printed Amber Dew work order under the glass. #speaker:stage #sfx:stamp #line:hub2_philippa_ferrofluid_clear_001
Two of three Sector Two wings cleared, Unit K-04. Ferrofluid Forge telemetry is green on the central spine. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_002
Before you drop into Amber Dew, look at the repair manifest Retention pushed down the wire this morning: it was pre-dated four hours ahead of your victory. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_003
{
- friction >= 15:
    Your friction score already tripped Continuity's amber warning diode, K-04. Keep your visor clean of audit tags. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_013
- compliance >= 15:
    Your compliance index sits high enough that Loss Prevention expects an unquestioned sign-off on Amber Dew. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_014
}
* [Log the pre-dated manifest #line:hub2_philippa_ferrofluid_clear_004]
    Stamp the time discrepancy and archive it with the Ordinance file. #speaker:k04 #line:hub2_philippa_ferrofluid_clear_005
    ~ bump(trust_supervisor, 2)
    ~ resist(5)
    ~ learn(3)
    Logged in permanent ink. Clearing Amber Dew opens the Foundry capstone—and proves whether those manifests predict or schedule you. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_006
* [Request Amber Dew briefing #line:hub2_philippa_ferrofluid_clear_007]
    What hazards wait inside Amber Dew? #speaker:k04 #line:hub2_philippa_ferrofluid_clear_008
    ~ comply(3)
    ~ learn(1)
    Dense amber condensation, Amber Manifold's slag fissures, and thermal resonance shields around the upper condenser nodes. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_009
* [Deploy to Amber Dew #line:hub2_philippa_ferrofluid_clear_010]
    One zone left. Routing to Amber Dew. #speaker:k04 #line:hub2_philippa_ferrofluid_clear_011
    ~ comply(2)
    Clear Amber Dew and report to Ludo Fennimore at the east gate for Outpost III lift clearance. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_012
- -> DONE

=== hub2_marguerite_amber_clear ===
Marguerite wipes golden amber condensation off your shoulder casing with an oiled rag, her dark goggles pushed up against her forehead. #speaker:stage #mood:hush #line:hub2_marguerite_amber_clear_001
Amber Dew is clear and Amber Manifold is down, Unit K-04. Your thermal seals came back cleaner than the Forge drop. #speaker:gaffer #line:hub2_marguerite_amber_clear_002
If Ludo opens the lower shaft to Outpost III—Optic Sanctuary—expect raw ultraviolet and polarized prism glare tuned straight to your visor wavelength. #speaker:gaffer #line:hub2_marguerite_amber_clear_003
* [Apply polarized visor shield #line:hub2_marguerite_amber_clear_004]
    Coat the lens for high-contrast ultraviolet galleries in Sector Three. #speaker:k04 #line:hub2_marguerite_amber_clear_005
    ~ bump(trust_gaffer, 2)
    ~ comply(3)
    ~ learn(2)
    Filter cured. Beyond Optic Sanctuary, nobody pretends the ceiling lamps are for maintenance anymore. #speaker:gaffer #line:hub2_marguerite_amber_clear_006
* [Ask about Sector Three optics #line:hub2_marguerite_amber_clear_007]
    Why tune an entire sanctuary around polarized visor wavelengths? #speaker:k04 #line:hub2_marguerite_amber_clear_008
    ~ resist(4)
    ~ learn(2)
    Because Optic Sanctuary is an observation gallery, K-04. Every reflection down there is aimed at measuring how fast you turn. #speaker:gaffer #line:hub2_marguerite_amber_clear_009
* [Head to the east gate #line:hub2_marguerite_amber_clear_010]
    Seals verified. Moving to Fennimore's gate. #speaker:k04 #line:hub2_marguerite_amber_clear_011
    ~ comply(1)
    Keep your eyes level when you step off the lift, Unit. And watch the corridor dimensions in Sector Three. #speaker:gaffer #line:hub2_marguerite_amber_clear_012
- -> DONE

=== hub2_ludo_all_zones_clear ===
Three emerald clearance lamps lock steady above the eastern furnace bulkhead as Ludo Fennimore checks a brass diagnostic counter against the lift frame. #speaker:stage #sfx:clank #line:hub2_ludo_all_zones_clear_001
Sodium Lightbox, Ferrofluid Forge, Amber Dew—and Cobalt Leviathan neutralized across the foundry grid, Unit K-04. #speaker:gate #line:hub2_ludo_all_zones_clear_002
Funny detail on the shaft altimeter, though: after dropping two full sectors, my barometric needle shows the exact same manifold pressure as Outpost-04. #speaker:gate #line:hub2_ludo_all_zones_clear_003
{
- friction >= 20:
    With your friction trace running hot, Continuity will route extra optic sweeps in Sector Three. Keep to the unlit struts. #speaker:gate #line:hub2_ludo_all_zones_clear_013
- compliance >= 20:
    Your compliance ledger cleared automated review without a single flag. Optic Sanctuary has full floodlighting queued. #speaker:gate #line:hub2_ludo_all_zones_clear_014
}
* [Accept Outpost III transit manifest #line:hub2_ludo_all_zones_clear_004]
    Log the pressure reading and arm the shaft to Optic Sanctuary. #speaker:k04 #line:hub2_ludo_all_zones_clear_005
    ~ comply(4)
    ~ learn(2)
    Lift pins retracted. Outpost III — Optic Sanctuary — is cleared for arrival, K-04. #speaker:gate #line:hub2_ludo_all_zones_clear_006
* [Question the flat barometric reading #line:hub2_ludo_all_zones_clear_007]
    Why does barometric pressure stay flat across two vertical sectors? #speaker:k04 #line:hub2_ludo_all_zones_clear_008
    ~ resist(5)
    ~ learn(3)
    Either the freight cage circulates laterally between modular bays, or the altimeter dial was never wired to depth. #speaker:gate #line:hub2_ludo_all_zones_clear_009
* [Step onto the furnace lift #line:hub2_ludo_all_zones_clear_010]
    All Foundry bays green. Dropping to Sector Three. #speaker:k04 #line:hub2_ludo_all_zones_clear_011
    ~ comply(2)
    Hydraulic interlock clear. Outpost III awaits—watch the sight lines in the gallery, Unit. #speaker:gate #line:hub2_ludo_all_zones_clear_012
- -> DONE

// ---------------------------------------------------------------------------
// POST-STORY (POST-SECTOR V FINALE) EPILOGUE KNOTS: Outpost II Triad.
// ---------------------------------------------------------------------------
=== post_story_hub2_pell ===
Sodium heat hums steadily along the Foundry grating as Pell Hargreave latches a fresh crate of coolant vials behind the steel counter. #speaker:stage #mood:hush #line:post_story_hub2_pell_001
Freight spur traffic from Sector V stopped dead once the Spire went offline, K-04. No more overnight Retention syncs rewriting my shelves. #speaker:merchant #line:post_story_hub2_pell_002
This Foundry counter stays open in purely functional mode—coolant, cleats, and hardware stock whenever you pass through. #speaker:merchant #line:post_story_hub2_pell_003
* [Confirm Foundry stock #line:post_story_hub2_pell_004]
    Keep the coolant vials and high-temp seals stocked on the spur. #speaker:k04 #line:post_story_hub2_pell_005
    ~ bump(trust_merchant, 1)
    Racks are full and the ledger stays clean. Strictly functional supply from this point forward. #speaker:merchant #line:post_story_hub2_pell_006
* [Ask about automated syncs #line:post_story_hub2_pell_007]
    Are zero-five-hundred manifests still overwriting your requisition sheet? #speaker:k04 #line:post_story_hub2_pell_008
    Not a single packet since Sector V went silent. What I stamp on the sheet is what stays on the rack. #speaker:merchant #line:post_story_hub2_pell_009
* [Clear the counter #line:post_story_hub2_pell_010]
    Noted. Keep the Foundry counter open. #speaker:k04 #line:post_story_hub2_pell_011
    Always open, Unit. No further briefings—just bring scrip when you need hardware. #speaker:merchant #line:post_story_hub2_pell_012
- -> DONE

=== post_story_hub2_marguerite ===
Marguerite Okonkwo-Bell pushes her arc-shield goggles onto her brow and resets the amber aperture jig beside the furnace bench. #speaker:stage #mood:hush #line:post_story_hub2_marguerite_001
Every overhead tracking array across the Foundry dropped power after Sector V cleared, Unit K-04. Only working sodium lamps remain online. #speaker:gaffer #line:post_story_hub2_marguerite_002
My rigging bench now operates in purely functional mode—heat-shield alignment and chassis calibration, no further telemetry chatter. #speaker:gaffer #line:post_story_hub2_marguerite_003
* [Confirm furnace bench #line:post_story_hub2_marguerite_004]
    Keep the aperture jig calibrated for deep sector sweeps. #speaker:k04 #line:post_story_hub2_marguerite_005
    ~ bump(trust_gaffer, 1)
    Jig is zeroed and glare shutters are ready. Strictly functional bench work from now on. #speaker:gaffer #line:post_story_hub2_marguerite_006
* [Ask about the flood-arrays #line:post_story_hub2_marguerite_007]
    Did the ceiling tracking arrays drop offline across every Foundry bay? #speaker:k04 #line:post_story_hub2_marguerite_008
    Every last relay went cold after Sector V. No more observation glare—just clean work lighting. #speaker:gaffer #line:post_story_hub2_marguerite_009
* [Step off the bench #line:post_story_hub2_marguerite_010]
    Optics hold. Moving back to the nave. #speaker:k04 #line:post_story_hub2_marguerite_011
    Keep your visor clean, K-04. Bench stays open in purely functional mode whenever you cycle through. #speaker:gaffer #line:post_story_hub2_marguerite_012
- -> DONE

=== post_story_hub2_philippa ===
Philippa Marrow sets her wooden ink stamp neatly beside a closed archive binder behind the armored plexiglass partition. #speaker:stage #sfx:stamp #line:post_story_hub2_philippa_001
Continuity network syncs ceased the minute Sector V went dark, Unit K-04. My physical ledger and the terminal finally match without interference. #speaker:supervisor #line:post_story_hub2_philippa_002
This records booth now runs purely functional—pull Foundry contracts and transit clearances whenever you deploy, no further archive debriefs. #speaker:supervisor #line:post_story_hub2_philippa_003
* [Confirm contract board #line:post_story_hub2_philippa_004]
    Keep the Foundry bounty sheets and clearance stamps active. #speaker:k04 #line:post_story_hub2_philippa_005
    ~ bump(trust_supervisor, 1)
    Ink pad is fresh and the contract board is live. Purely functional dispatch from here on. #speaker:supervisor #line:post_story_hub2_philippa_006
* [Ask about ledger rollbacks #line:post_story_hub2_philippa_007]
    Has Continuity attempted any overnight record rollbacks since Sector V cleared? #speaker:k04 #line:post_story_hub2_philippa_008
    Zero uplink traffic. Whatever you clear in the Foundry stays logged in permanent ink. #speaker:supervisor #line:post_story_hub2_philippa_009
* [Clear the terminal #line:post_story_hub2_philippa_010]
    Clearance confirmed. Returning to the spine. #speaker:k04 #line:post_story_hub2_philippa_011
    Terminal remains purely functional, Unit. Pull contracts whenever you are ready to deploy. #speaker:supervisor #line:post_story_hub2_philippa_012
- -> DONE
