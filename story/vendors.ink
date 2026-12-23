// ============================================================================
// COLLEX // vendors.ink
// Station greetings. greet_<station> is visited when a station panel opens and
// no chapter conversation is waiting there. The line index is
//     g = band(trust) * 3 + ambient_band()
// band: 0 cold, 1 neutral, 2 warm, 3 confidant (trust 0..2, 3..5, 6..8, 9..10)
// kband: 0 unaware, 1 uneasy, 2 certain (know() < 25, < 55, otherwise)
// kband == 0 is 100% grounded sci-fi with zero hints of unreality.
// ============================================================================

// ---------------------------------------------------------------------------
// MERCHANT-09 (Pell Hargreave, Supply & Rations).
// ---------------------------------------------------------------------------
=== greet_merchant
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> merchant_slip
- deaths >= 3 && pick >= 35 && pick < 60:
    -> merchant_restock
}
{ band(trust_merchant) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= merchant_slip
{shuffle:
- Resetting your cooldowns... sorry, restocking. #speaker:merchant #line:greet_merchant_002
- Resetting your cooldowns... sorry, restocking. Ignore that phrasing. Ration strip? #speaker:merchant #line:greet_merchant_003
- Refreshing your loadout table... sorry, refreshing the supply rack. #speaker:merchant #line:greet_merchant_004
- I had the telemetry manifest open. I mean the supply crate. The crate was open. #speaker:merchant #line:greet_merchant_005
- Resetting your stim timers... sorry, restocking the bin. Long shift. #speaker:merchant #line:greet_merchant_006
}
-> DONE

= merchant_restock
{shuffle:
- Oh, you made it back from med-bay. I have fresh armor plating rated for whatever dropped you. #speaker:merchant #line:greet_merchant_007
- Med-bay sent your old plates back. I could put a fist through the left one. #speaker:merchant #line:greet_merchant_008
- You died {deaths} times. I am running out of ways to tell the medics you fell down the stairs. #speaker:merchant #line:greet_merchant_009
- I put a spare seal in your pocket. On the house. #speaker:merchant #line:greet_merchant_010
}
-> DONE

= g0
{shuffle:
- Everything is final. Requisition slips are also final. #speaker:merchant #line:greet_merchant_011
- State your requisition. Keep the hatch clear. #speaker:merchant #line:greet_merchant_012
- Rations and stims on the left rack. Keep wet gear off the counter. #speaker:merchant #line:greet_merchant_013
}
-> DONE

= g1
{shuffle:
- Everything is final. Funny thing, though, three crates arrived today with identical batch numbers. #speaker:merchant #line:greet_merchant_014
- You stare at my supply shelf like you expect the serial plates to peel off. #speaker:merchant #line:greet_merchant_015
- State your requisition. Pretend I did not already pull your size before you stepped in. #speaker:merchant #line:greet_merchant_016
}
-> DONE

= g2
{shuffle:
- Everything is final. Please stop watching the frozen chronometer behind my shoulder. #speaker:merchant #line:greet_merchant_017
- You know my supply greeting. I know your combat tally. Let us skip straight to the trade. #speaker:merchant #line:greet_merchant_018
- Hardware on the left. Questions in writing. Writing fed into the shredder at dawn. #speaker:merchant #line:greet_merchant_019
}
-> DONE

= g3
{shuffle:
- Another shift, another ration strip. Seals holding out against the runoff? #speaker:merchant #line:greet_merchant_020
- Thermal coffee is hot today. By hot I mean sixty-three point seven degrees, per regulation. #speaker:merchant #line:greet_merchant_021
- You made it back ahead of rotation. Good haul out there? #speaker:merchant #line:greet_merchant_022
}
-> DONE

= g4
{shuffle:
- Another shift, another ration strip. You did not flinch when the bulkhead hummed. #speaker:merchant #line:greet_merchant_023
- Coffee is lukewarm. Always exactly sixty-three point seven degrees. Have you ever wondered why the heater never varies? #speaker:merchant #line:greet_merchant_024
- You arrived early. My manifest terminal had not even chimed your approach yet. #speaker:merchant #line:greet_merchant_025
}
-> DONE

= g5
{shuffle:
- Another shift. Another ration strip. Whenever I say that phrase, the relay diode above my booth blinks once. #speaker:merchant #line:greet_merchant_026
- The coffee stays lukewarm because a Retention telemetry loop monitors your cortisol spike. #speaker:merchant #line:greet_merchant_027
- You are off-schedule again. Good. Keeps the automated audit confused. #speaker:merchant #line:greet_merchant_028
}
-> DONE

= g6
{shuffle:
- Good to see you back in one piece. Kept the clean nutrient strips behind the counter. #speaker:merchant #line:greet_merchant_029
- Take a seat if your armor seals need a minute. That bench is sized for your frame. #speaker:merchant #line:greet_merchant_030
- Best customer on Deck Four. Not much competition down here, truth be told. #speaker:merchant #line:greet_merchant_031
}
-> DONE

= g7
{shuffle:
- Good to see you. Kept one canister off the thermal limiter so it actually boils. #speaker:merchant #line:greet_merchant_032
- Sit if you want. That steel bench was welded to your hip height before your transfer even posted. #speaker:merchant #line:greet_merchant_033
- I would slash the scrip cost, except Central locks the price table remotely. #speaker:merchant #line:greet_merchant_034
}
-> DONE

= g8
{shuffle:
- Talk plain with me. I still have to recite the supply check afterward, or the booth flags me. #speaker:merchant #line:greet_merchant_035
- The rack generates what Retention wants you to test. I am just the hand passing it across. #speaker:merchant #line:greet_merchant_036
- Take whatever stabilizes your frame. I will file it as combat spoilage. #speaker:merchant #line:greet_merchant_037
}
-> DONE

= g9
{shuffle:
- My friend. The bench, the rations, the rack: take what keeps you breathing. #speaker:merchant #line:greet_merchant_038
- Saved you a dry locker in a facility where nothing is supposed to stay dry. #speaker:merchant #line:greet_merchant_039
- Welcome back to Bay Four. Mean it this time, not just the terminal greeting. #speaker:merchant #line:greet_merchant_040
}
-> DONE

= g10
{shuffle:
- My friend. I hear your bootfalls down the passage. Sound like a metronome refusing to drift. #speaker:merchant #line:greet_merchant_041
- The rack is yours, the bench is yours, and I owe you an honest accounting. #speaker:merchant #line:greet_merchant_042
- You walk in here to buy gear from a closed loop. Letting you choose is the one real thing I have left. #speaker:merchant #line:greet_merchant_043
}
-> DONE

= g11
{shuffle:
- My friend. Whatever happens at Sub-Level 00, I am glad I refused to stay on protocol. #speaker:merchant #line:greet_merchant_044
- Empty the crate. I would rather be cleaned out by you than restocked by Central. #speaker:merchant #line:greet_merchant_045
- The synthetic licorice is real enough to chew. Only thing in this bay not tagged for combat telemetry. #speaker:merchant #line:greet_merchant_046
}
-> DONE

// ---------------------------------------------------------------------------
// OPTICS & RIGGING TECH (Dr. Maren Solis, arc-shield goggles indoors).
// ---------------------------------------------------------------------------
=== greet_gaffer
{
- not early_ward() && know() >= 40 && pick < 30:
    -> gaffer_goggles
}
{ band(trust_gaffer) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= gaffer_goggles
{shuffle:
- She lifts her arc-shield goggles for one second, eyes red from sodium glare, then drops them back into place. #speaker:stage #line:greet_gaffer_002
- Do not ask what the overhead flood-rig actually powers. If I explain the wiring, Loss Prevention pulls my clearance. #speaker:gaffer #line:greet_gaffer_003
- Central ordered me to keep your visor targets bright and high-contrast. They did not say why. #speaker:gaffer #line:greet_gaffer_004
}
-> DONE

= g0
{shuffle:
- Hold this prism housing. No, the insulated end. #speaker:gaffer #line:greet_gaffer_005
- Targeting optics are precision glass, not street salvage. #speaker:gaffer #line:greet_gaffer_006
- Crack a housing and Maintenance deducts the glass from your scrip balance. #speaker:gaffer #line:greet_gaffer_007
}
-> DONE

= g1
{shuffle:
- Hold this prism housing. Funny, your left hand finds the balance notch without looking. #speaker:gaffer #line:greet_gaffer_008
- Weird batch of lenses came up from Sub-Level Four. Half of them have identical microscopic scratches. #speaker:gaffer #line:greet_gaffer_009
- Sodium emitters above Tenement Row draw power even when the block is supposedly empty. #speaker:gaffer #line:greet_gaffer_010
}
-> DONE

= g2
{shuffle:
- Hold this lens. No, the other end. That casing houses a tracking diode. #speaker:gaffer #line:greet_gaffer_011
- I can trace every sodium beacon you stand under in every sector. #speaker:gaffer #line:greet_gaffer_012
- If Central wanted you blind down there, all they would do is kill breaker four. #speaker:gaffer #line:greet_gaffer_013
}
-> DONE

= g3
{shuffle:
- Back again, Unit. Bring that lens housing closer to the bench lamp so I can inspect the seal. #speaker:gaffer #line:greet_gaffer_014
- Arc-light never lies about hairline fractures. Good discipline in the field. #speaker:gaffer #line:greet_gaffer_015
- Spent all shift wiping condensate off these prisms. Same haze returns every hour. #speaker:gaffer #line:greet_gaffer_016
}
-> DONE

= g4
{shuffle:
- Back again. Tried anchoring a flood-bracket into Tenement Wall 09 yesterday. Drill went straight through thin composite into dead air. #speaker:gaffer #line:greet_gaffer_017
- Light behaves consistently. That is why Central uses flood-arrays to hide how shallow the walls really are. #speaker:gaffer #line:greet_gaffer_018
- I keep an arc-lamp pointed down your sector corridor. Protocol requires full illumination. #speaker:gaffer #line:greet_gaffer_019
}
-> DONE

= g5
{shuffle:
- Back again. They ordered maximum key-illumination on your vector. I throttled it down so the glare spares your eyes. #speaker:gaffer #line:greet_gaffer_020
- High-output lighting draws telemetry power. Darkness hides what is bolted to the rafters. #speaker:gaffer #line:greet_gaffer_021
- Step closer. Do not stare straight up at the overhead emitter grid while the rain shuts off. #speaker:gaffer #line:greet_gaffer_022
}
-> DONE

= g6
{shuffle:
- Good timing, Unit. Set aside a clean optical crystal for your loadout. #speaker:gaffer #line:greet_gaffer_023
- The goggles are for arc-glare. Mostly, anyway. Good for hiding tired eyes on double shift. #speaker:gaffer #line:greet_gaffer_024
- Steady hands on the cart. Those focusing prisms have survived more deployments than either of us. #speaker:gaffer #line:greet_gaffer_025
}
-> DONE

= g7
{shuffle:
- Good timing. Loss Prevention expects a movement log every time you visit the cart. I stopped filing mine. #speaker:gaffer #line:greet_gaffer_026
- Every lens guarantees something stays sharp inside the mist. Keep one spare in your kit. #speaker:gaffer #line:greet_gaffer_027
- Security asks what anomalies you mentioned. I tell them you never speak a word. #speaker:gaffer #line:greet_gaffer_028
}
-> DONE

= g8
{shuffle:
- Listen close. If the overhead flood-arrays ever shut off simultaneously, move toward the unlit edges, not the center. #speaker:gaffer #line:greet_gaffer_029
- I quit taking Central's wiring directives last cycle. Nobody came down to reprimand me. #speaker:gaffer #line:greet_gaffer_030
- Take this crystal. Safer than saying out loud what I found behind the wall panels. #speaker:gaffer #line:greet_gaffer_031
}
-> DONE

= g9
{shuffle:
- Stay steady, K. Whatever overhead array scans the bay, it loses lock while I shield the bench. #speaker:gaffer #line:greet_gaffer_032
- There is one unwired sodium lamp in my bottom crate that never drew power from Central. Saving it for you. #speaker:gaffer #line:greet_gaffer_033
- Prisms, filters, focusing rings. Use them to see past the haze, not just target through it. #speaker:gaffer #line:greet_gaffer_034
}
-> DONE

= g10
{shuffle:
- Stay steady, K. When these goggles finally come off, do not flinch at how exhausted the crew actually looks. #speaker:gaffer #line:greet_gaffer_035
- I will keep the corridor beacons lit as long as the breakers hold. Beyond the perimeter, you carry your own light. #speaker:gaffer #line:greet_gaffer_036
- Hold this prism. No, the other end. Look through the bevel at the ceiling seam. You see it now. #speaker:gaffer #line:greet_gaffer_037
}
-> DONE

= g11
{shuffle:
- The goggles come off today, K. Nothing left down here worth shielding my eyes from. #speaker:gaffer #line:greet_gaffer_038
- Forty shifts rigging lights inside a sealed cavern. Let me stand in the real dark beside you. #speaker:gaffer #line:greet_gaffer_039
- Hold this housing. It ends at Sub-Level 00, and I am glad it is you holding the breaker. #speaker:gaffer #line:greet_gaffer_040
}
-> DONE

// ---------------------------------------------------------------------------
// RECORDS & COMPLIANCE OFFICER (Vesper Kroll, Continuity archives).
// ---------------------------------------------------------------------------
=== greet_supervisor
{
- friction >= 50 && pick < 40:
    -> supervisor_friction
}
{ band(trust_supervisor) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- else:
    -> g10
}

= supervisor_friction
{shuffle:
- She stamps the manifest twice. Friction index: {friction}. She does not look up from the ledger. #speaker:stage #line:greet_supervisor_002
- Your protocol friction sits at {friction} and climbing. Central flags every deviation above fifty. #speaker:supervisor #line:greet_supervisor_003
- You have broken deployment routing {friction} times in the telemetry log. I stopped filing formal warnings. #speaker:supervisor #line:greet_supervisor_004
}
-> DONE

= g0
{shuffle:
- Incident logged. I log every patrol discrepancy. #speaker:supervisor #line:greet_supervisor_005
- Stand by. Completing a sector clearance entry. #speaker:supervisor #line:greet_supervisor_006
- Stamp. Stamp. State your compliance code. #speaker:supervisor #line:greet_supervisor_007
}
-> DONE

= g1
{shuffle:
- Incident logged. Funny thing, three separate sector dispatches arrived today with identical timestamps. #speaker:supervisor #line:greet_supervisor_008
- Stand by. Filing a maintenance anomaly for tomorrow's patrol that somehow printed this morning. #speaker:supervisor #line:greet_supervisor_009
- Stamp. State your business. Though my terminal already populated your loadout data. #speaker:supervisor #line:greet_supervisor_010
}
-> DONE

= g2
{shuffle:
- Logged that you noticed the duplicate timestamps. Kept it off the main network. #speaker:supervisor #line:greet_supervisor_011
- Stand by. Nobody in Central knows what happens once the ledger reaches page four hundred. #speaker:supervisor #line:greet_supervisor_012
- Stamp. Speak softly. This plexiglass booth leaks acoustics straight into the ceiling vents. #speaker:supervisor #line:greet_supervisor_013
}
-> DONE

= g3
{shuffle:
- Back from patrol. The manifest files are orderly today. Everything balanced within tolerance. #speaker:supervisor #line:greet_supervisor_014
- Logged your clearance. Solid kinetic efficiency in the lower alleys. #speaker:supervisor #line:greet_supervisor_015
- Hold one moment. Let me stamp your supply authorization slip. #speaker:supervisor #line:greet_supervisor_016
}
-> DONE

= g4
{shuffle:
- Back again. My physical paper manifests do not match the morning digital backup anymore. #speaker:supervisor #line:greet_supervisor_017
- Logged it. Lately my terminal predicts your casualty reports five minutes before you deploy. #speaker:supervisor #line:greet_supervisor_018
- Hold one moment. There are way too many decommissioned K-series folders in this archive cabinet. #speaker:supervisor #line:greet_supervisor_019
}
-> DONE

= g5
{shuffle:
- Back again. I do not even open the briefing packet to know which sector you are clearing next. #speaker:supervisor #line:greet_supervisor_020
- Logged it. Do you know how heavy it feels to archive anomalies nobody in command wants fixed? #speaker:supervisor #line:greet_supervisor_021
- Lean closer to the slot. The armored glass is thinner than the spec sheet claims. #speaker:supervisor #line:greet_supervisor_022
}
-> DONE

= g6
{shuffle:
- Come in, Unit. Boiled clean water for tea. No ration flavoring, just warm water. #speaker:supervisor #line:greet_supervisor_023
- Logged your clearance in permanent ink so the automated night sync cannot overwrite it. #speaker:supervisor #line:greet_supervisor_024
- Step inside the booth. Keep clear of the corridor sensor strip. #speaker:supervisor #line:greet_supervisor_025
}
-> DONE

= g7
{shuffle:
- Step in. Haven't touched the compliance stamp for an entire hour. Best quiet I have had all quarter. #speaker:supervisor #line:greet_supervisor_026
- Logged it. There was no column for unscheduled survival, so I ruled one in by hand. #speaker:supervisor #line:greet_supervisor_027
- Keep your voice low. The ventilator duct behind my desk carries an active mic. #speaker:supervisor #line:greet_supervisor_028
}
-> DONE

= g8
{shuffle:
- You came. The predictive routing tables only have three pages left for your cycle. #speaker:supervisor #line:greet_supervisor_029
- Started a second ledger inside my coat pocket. Only records what Central omits. #speaker:supervisor #line:greet_supervisor_030
- Come in. That iron stamp weighs half a kilo. Hold it if your hands are shaking. #speaker:supervisor #line:greet_supervisor_031
}
-> DONE

= g9
{shuffle:
- You came. Is this the final audit cycle? Part of me hopes the pumps finally stop. #speaker:supervisor #line:greet_supervisor_032
- I laid the stylus down. Let us see how the sector behaves when nobody logs a single line. #speaker:supervisor #line:greet_supervisor_033
- Step inside. Central stopped listening to my reports weeks ago anyway. #speaker:supervisor #line:greet_supervisor_034
}
-> DONE

= g10
{shuffle:
- You came. End of the manifest. The final sheet is blank, and it belongs to you. #speaker:supervisor #line:greet_supervisor_035
- I logged nothing. It is the bravest entry I have ever left blank. #speaker:supervisor #line:greet_supervisor_036
}
-> DONE

// ---------------------------------------------------------------------------
// THE VENDING MACHINE (Sunil Abernathy-Kowal, Logistics Dispenser intercom).
// ---------------------------------------------------------------------------
=== greet_vending
{
- vend_bricks >= 2 && pick < 50:
    -> vending_bricks
- not early_ward() && deaths >= 4 && pick >= 50:
    -> vending_deaths
}
{ ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= vending_bricks
{shuffle:
- Statistically, the hopper owes you live hardware. Statistics make no guarantees. #speaker:vending #line:greet_vending_002
- Ballast bricks dispensed: {vend_bricks}. The chute is not jamming on purpose. Probably. #speaker:vending #line:greet_vending_003
- A ballast brick is not defective stock. It is counterweight keeping the hopper seated. #speaker:vending #line:greet_vending_004
}
-> DONE

= vending_deaths
{shuffle:
- Logged {deaths} chassis recoveries. Fresh recovery rations stocked for every reset. #speaker:vending #line:greet_vending_005
- Welcome back. The pull lever recognizes your grip pressure. Rust holds a mechanical memory. #speaker:vending #line:greet_vending_006
}
-> DONE

= g0
{shuffle:
- Insert scrip. Receive hardware crate. Grade varies by hopper rotation. #speaker:vending #line:greet_vending_007
- Pull the lever. Standard logistics lottery. All draws non-refundable. #speaker:vending #line:greet_vending_008
- Sector Logistics Automated Dispenser online. Valid scrip accepted. #speaker:vending #line:greet_vending_009
- Something inside this chassis fits your frame. Something else fits the scrap bin. #speaker:vending #line:greet_vending_010
}
-> DONE

= g1
{shuffle:
- Insert scrip. Receive randomized drop. Funny how the crate always matches the damage you just took. #speaker:vending #line:greet_vending_011
- Someone is counting scrip coins in threes behind the steel bulkhead. You can hear them clink. #speaker:vending #line:greet_vending_012
- Those sealed black supply boxes carry zero factory origin stamps. #speaker:vending #line:greet_vending_013
- Dispenser sensor notes you pull the lever on the exact cadence as the unit before you. #speaker:vending #line:greet_vending_014
}
-> DONE

= g2
{shuffle:
- Insert scrip. I could tell you what slot is queued next, except the routing daemon adjusts it mid-pull. #speaker:vending #line:greet_vending_015
- Somebody has to say it aloud: nothing inside this machine is randomized. #speaker:vending #line:greet_vending_016
- The technician behind the bulkhead used to count coins in threes. Today he counts in fours, trying to stay awake. #speaker:vending #line:greet_vending_017
- Retention probability curve sets the drop tier before your fingers touch the lever. #speaker:vending #line:greet_vending_018
}
-> DONE

// ---------------------------------------------------------------------------
// THE CALIBRATION BENCH (Odalys Frame, Ordnance & Chassis Fabricator).
// ---------------------------------------------------------------------------
=== greet_proptable
{ band(trust_proptable) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Bring me alloy worth reforging. Keep scrap clean of coolant sludge. #speaker:proptable #line:greet_proptable_001
- Eleven coupler rivets, twelve, thirteen. Do not break my count. #speaker:proptable #line:greet_proptable_002
}
-> DONE

= g1
{shuffle:
- Bring me alloy worth reforging. I can tell factory-seeded junk from real street wear. #speaker:proptable #line:greet_proptable_003
- Eleven, twelve, thirteen. That pole-cannon grip feels suspiciously worn for a fresh issue. #speaker:proptable #line:greet_proptable_004
}
-> DONE

= g2
{shuffle:
- Bring me metal that was not pre-scored for your swing arc. #speaker:proptable #line:greet_proptable_005
- Forty, forty-one. I count rivets aloud so I stop thinking about where the steel parts originate. #speaker:proptable #line:greet_proptable_006
}
-> DONE

= g3
{shuffle:
- Step up to the bench, Unit. Let us check your frame tolerances. #speaker:proptable #line:greet_proptable_007
- Eleven rivets, plus your forearm lock. Twelve. Hold steady while I reset the caliper. #speaker:proptable #line:greet_proptable_008
}
-> DONE

= g4
{shuffle:
- Step up. You grip that weapon handle like your fingers remember an older shaft. #speaker:proptable #line:greet_proptable_009
- Eleven rivets, twelve. Everything on this fabrication bench has been melted down and recast twice. #speaker:proptable #line:greet_proptable_010
}
-> DONE

= g5
{shuffle:
- Step up. There is a locked drawer beneath this bench holding parts that failed inventory hash checks. #speaker:proptable #line:greet_proptable_011
- I reclaim and reassemble everything that comes back from Sub-Level 00. Even chassis wetware. #speaker:proptable #line:greet_proptable_012
}
-> DONE

= g6
{shuffle:
- Back in one piece. Kept the forge heater warm for your frame seals. #speaker:proptable #line:greet_proptable_013
- Drop the damaged hardware on the anvil. We will hammer it straight. #speaker:proptable #line:greet_proptable_014
}
-> DONE

= g7
{shuffle:
- Back again. Grip this calibration hammer. Notice how much heavier honest iron feels than standard alloy. #speaker:proptable #line:greet_proptable_015
- Calibration is just listening to metal until it admits where it was stressed. #speaker:proptable #line:greet_proptable_016
}
-> DONE

= g8
{shuffle:
- Back again. I count for your survival now, not Central's ledger. One, two, three, still standing. #speaker:proptable #line:greet_proptable_017
- Whatever unindexed salvage you bring to this bench stays off Loss Prevention's manifest. #speaker:proptable #line:greet_proptable_018
}
-> DONE

= g9
{shuffle:
- Friend of iron. This bench is yours whenever you need a true edge. #speaker:proptable #line:greet_proptable_019
- Bring me armor that refuses to yield, or bring yourself. I will brace both carefully. #speaker:proptable #line:greet_proptable_020
}
-> DONE

= g10
{shuffle:
- Friend of iron. Counted the micro-rivets along your forearm casing. Thirteen. Same mold as K-03. #speaker:proptable #line:greet_proptable_021
- Locked the black weather-canopy in the bottom drawer for you. Dry as bone inside the rain. #speaker:proptable #line:greet_proptable_022
}
-> DONE

= g11
{shuffle:
- Friend of iron. Time to forge something Central never listed in the schematic. #speaker:proptable #line:greet_proptable_023
- Whatever hardware you shatter down in the Plenum, I cleared it from the ledger already. #speaker:proptable #line:greet_proptable_024
}
-> DONE

// ---------------------------------------------------------------------------
// THE ACOUSTIC RELAY BOOTH (Teddy Vasquez-Moll, Comms & Signal Engineer).
// ---------------------------------------------------------------------------
=== greet_dubbing
{ band(trust_dubbing) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Signal noise clears cleanly through the relay filter. Drop your comms module here. #speaker:dubbing #line:greet_dubbing_001
- Repeat your unit callsign. Need to match the vox-scrambler frequency. #speaker:dubbing #line:greet_dubbing_002
}
-> DONE

= g1
{shuffle:
- Clean filter, though funny enough your voice waveform matches an older archived callsign. #speaker:dubbing #line:greet_dubbing_003
- Say something else. Most logs down here repeat the exact same cadence every fourteen hours. #speaker:dubbing #line:greet_dubbing_004
}
-> DONE

= g2
{shuffle:
- We can scrub static from any channel. Even your earliest boot-cycle memory buffer, if you sit still. #speaker:dubbing #line:greet_dubbing_005
- Speak into the mic again. Want to check if the resonance matches the prior unit's vocal chords. #speaker:dubbing #line:greet_dubbing_006
}
-> DONE

= g3
{shuffle:
- Pull up a stool. Isolated an odd low-frequency hum coming through the north bulkhead. #speaker:dubbing #line:greet_dubbing_007
- Back again. Listen: steady rainfall drumming against thin sheet steel overhead. #speaker:dubbing #line:greet_dubbing_008
}
-> DONE

= g4
{shuffle:
- Pull up a stool. That rain noise is not hitting a high roof. It is looping off an acoustic emitter right above my rack. #speaker:dubbing #line:greet_dubbing_009
- Back again. Speak any random word. Let me check if it already exists in the predictive speech table. #speaker:dubbing #line:greet_dubbing_010
}
-> DONE

= g5
{shuffle:
- Pull up a stool. Started catching unindexed frequencies slipping between the synthesized ambience tracks. #speaker:dubbing #line:greet_dubbing_011
- Back again. Bothers me how much of your combat chatter matches stored telemetry waveforms. #speaker:dubbing #line:greet_dubbing_012
}
-> DONE

= g6
{shuffle:
- Come in, Unit. Pulled an analog recording off the lower wire. Strange signal, worth keeping. #speaker:dubbing #line:greet_dubbing_013
- Watch the VU needles on this board. Every dial leans toward your transponder frequency. #speaker:dubbing #line:greet_dubbing_014
}
-> DONE

= g7
{shuffle:
- Come in. Running the buffer backwards exposes how cleanly the sector sounds were spliced together. #speaker:dubbing #line:greet_dubbing_015
- Look at those meter needles tremble. Even the acoustic grid is waiting for your next deployment. #speaker:dubbing #line:greet_dubbing_016
}
-> DONE

= g8
{shuffle:
- Come in. Speak freely here. Severed the exterior telemetry uplink for three minutes. #speaker:dubbing #line:greet_dubbing_017
- Say whatever you want. The diagnostic recorder is offline. I checked the jumper pins twice. #speaker:dubbing #line:greet_dubbing_018
}
-> DONE

= g9
{shuffle:
- My friend. Tell me which channel to wipe and I will scrub it clean. #speaker:dubbing #line:greet_dubbing_019
- Listen to that. Dead carrier wave with zero Retention telemetry riding on top. Pure quiet. #speaker:dubbing #line:greet_dubbing_020
}
-> DONE

= g10
{shuffle:
- My friend. Kept the unindexed laugh recording safe inside the locked drawer alongside the canopy. #speaker:dubbing #line:greet_dubbing_021
- Let us capture one acoustic waveform that Central's predictive table never synthesized. #speaker:dubbing #line:greet_dubbing_022
}
-> DONE

= g11
{shuffle:
- My friend. Local tape is armed. Leave whatever honest words you want behind. #speaker:dubbing #line:greet_dubbing_023
- When the condensers shut down, let the last signal be yours, not a system prompt. #speaker:dubbing #line:greet_dubbing_024
}
-> DONE

// ---------------------------------------------------------------------------
// THE TRANSIT GATE (Ludo Fennimore, Bulkhead & Lift Operator).
// ---------------------------------------------------------------------------
=== greet_gate
{ ambient_act():
- 1:
    -> g0
- 2:
    -> g1
- 3:
    -> g2
- else:
    -> g3
}

= g0
{shuffle:
- Select your transit sector. Verify hazard clearance before stepping onto the lift. #speaker:gate #line:greet_gate_001
- Bulkhead locked. Which sector coordinates are we routing to? #speaker:gate #line:greet_gate_002
- Lift transit requires valid Ward authorization. Keep clear of the hydraulic seals. #speaker:gate #line:greet_gate_003
}
-> DONE

= g1
{shuffle:
- Select a sector. Strange thing, though—three different transit shafts drop to the same barometric pressure. #speaker:gate #line:greet_gate_004
- Lock engaged. Sometimes I pull the lift lever out of muscle memory before anyone enters a destination. #speaker:gate #line:greet_gate_005
- Take the transit manifest. Ignore the duplicate grid coordinates printed on the reverse. #speaker:gate #line:greet_gate_006
}
-> DONE

= g2
{shuffle:
- Select a sector. I marked the floor plating with chalk so you can see where the geometry resets. #speaker:gate #line:greet_gate_007
- Lock engaged. Chalk ran dry yesterday; been scraping boundary lines with my steel boot heel. #speaker:gate #line:greet_gate_008
- This transit shaft never moves laterally. It just cycles the same room modules back into place. #speaker:gate #line:greet_gate_009
}
-> DONE

= g3
{shuffle:
- Coordinates locked. Twelve people went out this morning with yellow boards. Not one of them asked me for a lift. #speaker:gate #line:greet_gate_010
- Twelve personnel are waiting in the rain beyond the Spire gate. The rest of us stay dry inside the hub. #speaker:gate #line:greet_gate_011
- I have never once had to lock this gate. Nobody ever tried it before I said so. #speaker:gate #line:greet_gate_012
}
-> DONE

// ---------------------------------------------------------------------------
// OPTICS & CALIBRATION TECH (Dr. Maren Solis, Outpost-04 Optics Bay).
// ---------------------------------------------------------------------------
=== greet_solis
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> solis_slip
}
{ band(trust_solis) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= solis_slip
{shuffle:
- Recalibrating your hit-zone bounds... sorry, zeroing your visor collimator. #speaker:solis #line:greet_solis_001
- Adjusting frame luminance tolerance... sorry, checking the bench lamp ballast. #speaker:solis #line:greet_solis_002
- Flushing your telemetry buffer... I mean wiping condensate off the quartz prism. #speaker:solis #line:greet_solis_003
}
-> DONE

= g0
{shuffle:
- Set your helmet on the calibration cradle. Keep gloves off the collimator glass. #speaker:solis #line:greet_solis_004
- Optics Bay Four is active. State your visor drift index and step behind the yellow line. #speaker:solis #line:greet_solis_005
- Do not touch the sodium prism housing. Uncalibrated grease clouds the quartz. #speaker:solis #line:greet_solis_006
}
-> DONE

= g1
{shuffle:
- Set your helmet on the cradle. Odd thing, three visor plates arrived today with identical scratch vectors. #speaker:solis #line:greet_solis_007
- Your calibration curve matched yesterday's log to four decimal places before I even powered the bench. #speaker:solis #line:greet_solis_008
- Step behind the line. The overhead sodium grid draws power on walls the schematic marks as solid rock. #speaker:solis #line:greet_solis_009
}
-> DONE

= g2
{shuffle:
- Set your helmet on the cradle. I disabled the secondary tracking diode inside your visor ring. #speaker:solis #line:greet_solis_010
- You keep watching the ceiling emitter grid. Good. Now you see why Continuity runs the lamps at full voltage. #speaker:solis #line:greet_solis_011
- Optical bench is clear. Ask your questions without pointing your helmet microphone toward the duct. #speaker:solis #line:greet_solis_012
}
-> DONE

= g3
{shuffle:
- Back from patrol, Unit. Bring your shoulder casing under the lamp so I can inspect the ceramic seals. #speaker:solis #line:greet_solis_013
- Four-hundred-nanometre beam is locked. Condensate mist settles on the lenses every forty minutes down here. #speaker:solis #line:greet_solis_014
- Good posture on the bench. Hold still while I check your visor rangefinder. #speaker:solis #line:greet_solis_015
}
-> DONE

= g4
{shuffle:
- Back again. I drilled an anchor bolt into Corridor Wall Nine yesterday and punched straight into hollow framing. #speaker:solis #line:greet_solis_016
- Light scatters predictably. Central floods the wet concrete with sodium glare so nobody measures how thin the bulkheads really are. #speaker:solis #line:greet_solis_017
- Your left optic reads clean, though the chassis serial stamped beneath the rim belongs to an older batch. #speaker:solis #line:greet_solis_018
}
-> DONE

= g5
{shuffle:
- Back again. Central ordered maximum optical contrast on your HUD reticle. I dialed the luminance down to spare your eyes. #speaker:solis #line:greet_solis_019
- Do not stare upward when the overhead condensers cycle off. The ceiling rigging is bolted straight to empty trusses. #speaker:solis #line:greet_solis_020
- Step closer to the bench. Let me shield your visor sensor while we talk. #speaker:solis #line:greet_solis_021
}
-> DONE

= g6
{shuffle:
- Good timing, K-04. I set aside a clean quartz filter and fresh dielectric grease for your pauldron seam. #speaker:solis #line:greet_solis_022
- Steady hands on the caliper. That visor glass has survived rougher shifts than most of the hub crew. #speaker:solis #line:greet_solis_023
- Sit for a minute if the caustic mist got under your collar seal. The bench air scrubbers are clear. #speaker:solis #line:greet_solis_024
}
-> DONE

= g7
{shuffle:
- Good timing. Loss Prevention asked for a full visor diagnostic trace after your last run. I archived a blank file. #speaker:solis #line:greet_solis_025
- Every prism on this rack keeps edges crisp inside the runoff fog. Keep a spare filter in your pocket. #speaker:solis #line:greet_solis_026
- Security asked whether you noticed anything unusual in the lighting arrays. I told them you never spoke a word. #speaker:solis #line:greet_solis_027
}
-> DONE

= g8
{shuffle:
- Listen closely. If the sodium flood-arrays ever drop simultaneously, move along the unlit perimeter walls, not the center. #speaker:solis #line:greet_solis_028
- I stopped uploading optical telemetry to Central two shifts ago. Nobody in Continuity noticed the gap. #speaker:solis #line:greet_solis_029
- Accept this spare prism. Safer than naming aloud what is bolted behind the bulkhead panels. #speaker:solis #line:greet_solis_030
}
-> DONE

= g9
{shuffle:
- Stay steady, K-04. While the bench lamp is shielded, no corridor sensor can read your visor frequency. #speaker:solis #line:greet_solis_031
- I kept one sealed collimator kit in the lower drawer that never went through Central procurement. #speaker:solis #line:greet_solis_032
- Bring your gear whenever the runoff hits hard. This bay stays dry as long as my heaters hold. #speaker:solis #line:greet_solis_033
}
-> DONE

= g10
{shuffle:
- Stay steady, K-04. Look through the bevelled prism toward the upper bulkhead seam and tell me what you see. #speaker:solis #line:greet_solis_034
- I will keep the corridor beacons calibrated as long as the breakers hold. Beyond the outer lock, trust your own eyes. #speaker:solis #line:greet_solis_035
- Forty shifts aligning optics inside an unmapped shaft, and you are the first unit who actually checked the reflection. #speaker:solis #line:greet_solis_036
}
-> DONE

= g11
{shuffle:
- No more diagnostic logs today, K-04. Nothing left on this bench worth hiding from Central. #speaker:solis #line:greet_solis_037
- When you reach Sub-Level 00, shatter the primary emitter housing and step into unlit air. #speaker:solis #line:greet_solis_038
- Hold this optical filter. It belongs to the one unit who refused to calibrate on schedule. #speaker:solis #line:greet_solis_039
}
-> DONE

// ---------------------------------------------------------------------------
// TELEMETRY ARCHIVIST / GATE CONTROL (Vesper Kroll, Outpost-04 Archive Bus).
// ---------------------------------------------------------------------------
=== greet_kroll
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> kroll_slip
}
{ band(trust_kroll) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= kroll_slip
{shuffle:
- Resetting your sector seed... sorry, cycling the gate coordinates. #speaker:kroll #line:greet_kroll_001
- Polling the encounter queue... I mean checking the transit lift pressure log. #speaker:kroll #line:greet_kroll_002
- Flushing your run manifest... sorry, clearing yesterday's packet trace. #speaker:kroll #line:greet_kroll_003
}
-> DONE

= g0
{shuffle:
- State your sector clearance. Keep clear of the hydraulic lift threshold. #speaker:kroll #line:greet_kroll_004
- Telemetry bus is live. Verify your transponder ping before stepping onto the grate. #speaker:kroll #line:greet_kroll_005
- Bulkhead interlocks are sealed. Wait for the pressure gauge to drop below green. #speaker:kroll #line:greet_kroll_006
}
-> DONE

= g1
{shuffle:
- State your clearance. Funny thing, three sector dispatches arrived today with identical millisecond timestamps. #speaker:kroll #line:greet_kroll_007
- Verify your ping. My terminal pre-filled your return timestamp before the lift even cleared Deck Two. #speaker:kroll #line:greet_kroll_008
- Bulkhead sealed. Do not ask why the barometric needle reads zero change across three supposedly deeper shafts. #speaker:kroll #line:greet_kroll_009
}
-> DONE

= g2
{shuffle:
- Logged that you spotted the duplicate packet headers. Kept that trace off the primary Continuity bus. #speaker:kroll #line:greet_kroll_010
- Keep your voice low near the lift shaft. The intercom grill feeds straight to an upper monitoring rack. #speaker:kroll #line:greet_kroll_011
- Gate armed. Whenever you decide to ignore the routing table, tell me before you pull the lever. #speaker:kroll #line:greet_kroll_012
}
-> DONE

= g3
{shuffle:
- Back from deployment, Unit. Your packet integrity held at ninety-four percent through the runoff. #speaker:kroll #line:greet_kroll_013
- Gate Four hydraulics are pressurized and nominal. Ready whenever you want another sector drop. #speaker:kroll #line:greet_kroll_014
- Hold one second while I stamp your transit log and clear the lift interlock. #speaker:kroll #line:greet_kroll_015
}
-> DONE

= g4
{shuffle:
- Back again. My paper transit manifests no longer match the morning digital archive. #speaker:kroll #line:greet_kroll_016
- Hold a moment. Lately the telemetry terminal predicts your sector kill tally four minutes before you enter the alley. #speaker:kroll #line:greet_kroll_017
- There are too many decommissioned K-series transponder IDs buried in this console buffer. #speaker:kroll #line:greet_kroll_018
}
-> DONE

= g5
{shuffle:
- Back again. I do not even open the briefing packet anymore to know which corridor lock will trip next. #speaker:kroll #line:greet_kroll_019
- Lean closer to the glass. The armored partition is thinner than Central claims, and the microphone behind me is live. #speaker:kroll #line:greet_kroll_020
- Archive logs keep resetting overnight, except the checksum mismatch stays in my handwritten ledger. #speaker:kroll #line:greet_kroll_021
}
-> DONE

= g6
{shuffle:
- Good timing, K-04. I flushed the line static and reserved a clean uplink channel for your visor. #speaker:kroll #line:greet_kroll_022
- Stepped off the lift ahead of schedule again. Solid work down in the corroded alleys. #speaker:kroll #line:greet_kroll_023
- Keep your boots clear of the hydraulic drain while I balance the pressure valves for you. #speaker:kroll #line:greet_kroll_024
}
-> DONE

= g7
{shuffle:
- Come by the console. I skipped logging your unscheduled detour near the lower drainage grate. #speaker:kroll #line:greet_kroll_025
- I started keeping a paper notebook in my coat pocket. It only records what the digital bus erases. #speaker:kroll #line:greet_kroll_026
- The predictive routing table only shows three clean pages left for your cycle, K-04. #speaker:kroll #line:greet_kroll_027
}
-> DONE

= g8
{shuffle:
- I severed the exterior telemetry uplink for ninety seconds. Speak freely while the relay diode is dark. #speaker:kroll #line:greet_kroll_028
- The lift shaft never travels laterally between sectors. It just rotates the same modular chambers beneath us. #speaker:kroll #line:greet_kroll_029
- Whatever unindexed hardware you haul up from the lower wards stays off my gate manifest. #speaker:kroll #line:greet_kroll_030
}
-> DONE

= g9
{shuffle:
- Welcome back, K-04. Clean carrier wave, no static, and the bulkhead lock is yours on your signal. #speaker:kroll #line:greet_kroll_031
- Brewed plain hot water behind the console if your seals are chilled from the lower deck. #speaker:kroll #line:greet_kroll_032
- Step inside the gate alcove. Central never checks the blind spot behind the ballast tanks. #speaker:kroll #line:greet_kroll_033
}
-> DONE

= g10
{shuffle:
- I laid the archival stylus down an hour ago. Let us see how the grid reacts when nobody files a report. #speaker:kroll #line:greet_kroll_034
- The bulkhead latch was never mechanically bolted shut. The timer just trained units to wait for clearance. #speaker:kroll #line:greet_kroll_035
- When you reach the bottom of the shaft, remember every dead-end wall on the map is drawn thinner than concrete. #speaker:kroll #line:greet_kroll_036
}
-> DONE

= g11
{shuffle:
- End of the telemetry ledger, K-04. The final page is blank, and I am leaving it blank for you. #speaker:kroll #line:greet_kroll_037
- Downlink unlocked. Whatever happens at Sub-Level 00, I cleared your transponder from the audit log. #speaker:kroll #line:greet_kroll_038
- Go through the lower lock. Let the last packet on this bus be yours, not a system prompt. #speaker:kroll #line:greet_kroll_039
}
-> DONE

// ============================================================================
// OUTPOST II (hub_foundry / Sodium Sanctuary, hubDepth === 1) GREETINGS
// Cast:
//   merchant   -> Pell Hargreave (QM-02)
//   gaffer     -> Marguerite Okonkwo-Bell (OPT-02)
//   supervisor -> Philippa Marrow (ARC-02)
//   proptable  -> Odalys Frame (ARM-02)
//   dubbing    -> Teddy Vasquez-Moll (PRV-02)
//   vending    -> Sunil Abernathy-Kowal (LOG-02)
//   gate       -> Ludo Fennimore (GATE-02)
// ============================================================================

// ---------------------------------------------------------------------------
// OUTPOST II QUARTERMASTER (Pell Hargreave, QM-02).
// ---------------------------------------------------------------------------
=== greet_foundry_merchant
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> foundry_merchant_slip
- not early_ward() && deaths >= 3 && pick >= 35 && pick < 60:
    -> foundry_merchant_restock
}
{ band(trust_merchant) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= foundry_merchant_slip
{shuffle:
- Pre-loading your Foundry coolant allocation... sorry, restocking the forward spur rack. #speaker:merchant #line:greet_foundry_merchant_001
- Checking your thermal hazard threshold curve... I mean checking your gasket pressure seal. #speaker:merchant #line:greet_foundry_merchant_002
- Syncing your restock tier manifest... sorry, counting crates on Bay Two. #speaker:merchant #line:greet_foundry_merchant_003
}
-> DONE

= foundry_merchant_restock
{shuffle:
- Med-lift hauled you back up from the Foundry floor. Fresh coolant vials are chilled and waiting. #speaker:merchant #line:greet_foundry_merchant_004
- Four extraction resets logged on the spur, and my rack already had your exact seal size pulled. #speaker:merchant #line:greet_foundry_merchant_005
- No casualty packet crossed the wire, yet the automated crate dropped heat-rated gaskets anyway. #speaker:merchant #line:greet_foundry_merchant_006
}
-> DONE

= g0
{shuffle:
- Keep slag grit off the requisition tray. Coolant vials and rations are final issue. #speaker:merchant #line:greet_foundry_merchant_007
- State your Foundry requisition. The freight spur runs hot on this deck. #speaker:merchant #line:greet_foundry_merchant_008
- Check your thermal seals before stepping back onto the nave grating. #speaker:merchant #line:greet_foundry_merchant_009
}
-> DONE

= g1
{shuffle:
- Odd detail on this morning's spur crate: three coolant batches arrived stamped with identical serial hashes. #speaker:merchant #line:greet_foundry_merchant_010
- You check the shelf labels like you expect the alloy tags to peel off. #speaker:merchant #line:greet_foundry_merchant_011
- State your requisition, Unit. Pretend my rack did not already set out your exact Chassis Profile sizing. #speaker:merchant #line:greet_foundry_merchant_012
}
-> DONE

= g2
{shuffle:
- Skip the thermal manifest check. We both know the zero-five-hundred sync wrote the order before your lift arrived. #speaker:merchant #line:greet_foundry_merchant_013
- Hardware on the left rack. Questions about pre-dated manifests stay off the intercom wire. #speaker:merchant #line:greet_foundry_merchant_014
- Keep your scrip dry. Sodium vapor eats thin alloy clips inside one patrol sweep. #speaker:merchant #line:greet_foundry_merchant_015
}
-> DONE

= g3
{shuffle:
- Back from the furnace bays, Unit. High-temp silicone seals holding out against the sodium glare? #speaker:merchant #line:greet_foundry_merchant_016
- Ration coffee holds sixty-three point seven degrees even down here beside the smelter ducts. #speaker:merchant #line:greet_foundry_merchant_017
- Forward spur cleared fresh coolant vials and slag-guard stims. #speaker:merchant #line:greet_foundry_merchant_018
}
-> DONE

= g4
{shuffle:
- Back again. My spur terminal logged your return tonnage four minutes before the east gate cycled open. #speaker:merchant #line:greet_foundry_merchant_019
- Funny how the ration boiler never drifts a tenth of a degree even with blast vents cycling below us. #speaker:merchant #line:greet_foundry_merchant_020
- You made it back ahead of Retention's schedule. Keeps the automated manifest guessing. #speaker:merchant #line:greet_foundry_merchant_021
}
-> DONE

= g5
{shuffle:
- Whenever the relay diode above my bay blinks amber, Retention is polling your restock tier remotely. #speaker:merchant #line:greet_foundry_merchant_022
- The supply rack sets out whatever countermeasure the next Foundry wing is tuned to test. #speaker:merchant #line:greet_foundry_merchant_023
- Keep your voice low near the freight chute. Acoustic pickup bounces straight up the shaft. #speaker:merchant #line:greet_foundry_merchant_024
}
-> DONE

= g6
{shuffle:
- Good to see you upright, K-04. Kept chilled sodium coolant behind the cold baffle for your rig. #speaker:merchant #line:greet_foundry_merchant_025
- Rest your pauldrons against the bay rail if the ferrofluid drag wore down your joints. #speaker:merchant #line:greet_foundry_merchant_026
- Best customer in Sodium Sanctuary, though nobody else down here survives past the Lightbox. #speaker:merchant #line:greet_foundry_merchant_027
}
-> DONE

= g7
{shuffle:
- Kept one ration canister unthrottled so it actually clears the chill out of your collar. #speaker:merchant #line:greet_foundry_merchant_028
- I would waive the scrip balance on cleats, except Central locks the price ledger remotely. #speaker:merchant #line:greet_foundry_merchant_029
- Grab whatever stabilizes your seals. I will write the variance off as furnace evaporation. #speaker:merchant #line:greet_foundry_merchant_030
}
-> DONE

= g8
{shuffle:
- Talk plain while the spur fan runs. It masks our voices from the overhead telemetry strip. #speaker:merchant #line:greet_foundry_merchant_031
- Everything on the rack was provisioned for your frame before we left the upper deck. #speaker:merchant #line:greet_foundry_merchant_032
- Grab the cryo canisters and cleats. Better in your pack than sitting in a Retention audit bin. #speaker:merchant #line:greet_foundry_merchant_033
}
-> DONE

= g9
{shuffle:
- My friend. Coolant, cleats, and clean water behind the counter whenever the Foundry runs hot. #speaker:merchant #line:greet_foundry_merchant_034
- Saved a dry locker inside Bay One where the sodium vapor cannot pit your spare fittings. #speaker:merchant #line:greet_foundry_merchant_035
- Welcome back to Sodium Sanctuary, K-04. Mean it for real, not just the terminal prompt. #speaker:merchant #line:greet_foundry_merchant_036
}
-> DONE

= g10
{shuffle:
- Hear your boots ringing along the central grate. Steady rhythm, refusing to slip in the surge. #speaker:merchant #line:greet_foundry_merchant_037
- The rack is yours and the spur ledger stays blank where it counts. #speaker:merchant #line:greet_foundry_merchant_038
- Letting you pick your own loadout is the one real choice left in this furnace. #speaker:merchant #line:greet_foundry_merchant_039
}
-> DONE

= g11
{shuffle:
- Empty the forward rack if you need it, K-04. Rather clear stock for you than hand it back to Retention. #speaker:merchant #line:greet_foundry_merchant_040
- Keep the thermal seals tight past Amber Dew. Nobody deserves to melt inside a sealed boiler. #speaker:merchant #line:greet_foundry_merchant_041
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II FURNACE & OPTICS CALIBRATOR (Marguerite Okonkwo-Bell, OPT-02).
// ---------------------------------------------------------------------------
=== greet_foundry_gaffer
{
- not early_ward() && know() >= 40 && pick < 30:
    -> foundry_gaffer_goggles
}
{ band(trust_gaffer) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= foundry_gaffer_goggles
{shuffle:
- Marguerite lifts her dark arc-shield goggles for half a heartbeat, eyes stinging from sodium flare, then snaps them down. #speaker:stage #line:greet_foundry_gaffer_001
- Do not ask why those Lightbox flood-lamps pull full wattage over dead bedrock walls. Loss Prevention watches the breaker logs. #speaker:gaffer #line:greet_foundry_gaffer_002
- Command told me to tune your heat-shield aperture to ninety-eight percent visibility and leave the glare filters thin. #speaker:gaffer #line:greet_foundry_gaffer_003
}
-> DONE

= g0
{shuffle:
- Set your helmet in the furnace jig. Keep gloves off the amber aperture glass. #speaker:gaffer #line:greet_foundry_gaffer_004
- Sodium Lightbox vapor blinds unshielded optics in six seconds flat. Calibrate before stepping out. #speaker:gaffer #line:greet_foundry_gaffer_005
- Bay Two handles heat-shield calibration and visor glare shutters. State your Chassis Profile tolerance. #speaker:gaffer #line:greet_foundry_gaffer_006
}
-> DONE

= g1
{shuffle:
- Odd reading on the bench today: three spare visor bezels arrived with identical thermal warp marks. #speaker:gaffer #line:greet_foundry_gaffer_007
- Your helmet lock clicked into my bracket without me adjusting the vernier screw by a single notch. #speaker:gaffer #line:greet_foundry_gaffer_008
- The sodium flood-arrays above Lightbox pull steady current even on sealed partitions. #speaker:gaffer #line:greet_foundry_gaffer_009
}
-> DONE

= g2
{shuffle:
- That amber filter casing holds a passive telemetry diode. I clipped its lead before clamping your visor. #speaker:gaffer #line:greet_foundry_gaffer_010
- Half the overhead furnace lamps in this sector are wired to observation booths behind painted fiberglass. #speaker:gaffer #line:greet_foundry_gaffer_011
- Keep off center floor grates when the slag vents telegraph. Perimeter shadows stay cooler. #speaker:gaffer #line:greet_foundry_gaffer_012
}
-> DONE

= g3
{shuffle:
- Back in Bay Two, Unit. Let me wipe molten sodium haze off your outer quartz lens. #speaker:gaffer #line:greet_foundry_gaffer_013
- Heat-shield baffle held clean through the sweep. Good impact discipline on the grates. #speaker:gaffer #line:greet_foundry_gaffer_014
- Spent half the shift balancing arc shutters against the nave furnace flare. #speaker:gaffer #line:greet_foundry_gaffer_015
}
-> DONE

= g4
{shuffle:
- Back again. Anchored a lamp bracket into the west Foundry wall yesterday and punched straight into hollow scaffolding. #speaker:gaffer #line:greet_foundry_gaffer_016
- Sodium glare looks fierce from ten metres, yet the steel grating three inches off the pit stays strangely cool. #speaker:gaffer #line:greet_foundry_gaffer_017
- Central uses bright sodium flare to keep you from checking how thin the furnace bays really are. #speaker:gaffer #line:greet_foundry_gaffer_018
}
-> DONE

= g5
{shuffle:
- They ordered maximum arc luminance across your patrol lane. I dialed the ballast down to spare your retinas. #speaker:gaffer #line:greet_foundry_gaffer_019
- Bright light hides overhead rigging. Watch the shadows along the condenser columns instead. #speaker:gaffer #line:greet_foundry_gaffer_020
- Step close to the anvil lamp so the furnace hum covers our voices. #speaker:gaffer #line:greet_foundry_gaffer_021
}
-> DONE

= g6
{shuffle:
- Good timing, K-04. Set aside an MK-II ferro-ceramic lens filter and fresh dielectric grease for your rig. #speaker:gaffer #line:greet_foundry_gaffer_022
- These dark goggles hide tired eyes better than they hide sodium arcs, truth be told. #speaker:gaffer #line:greet_foundry_gaffer_023
- Steady hands on the jig. Your Chassis Profile optics hold tighter tolerances than any frame on this deck. #speaker:gaffer #line:greet_foundry_gaffer_024
}
-> DONE

= g7
{shuffle:
- Loss Prevention asked for a thermal-exposure trace after your last sweep. I filed a zeroed blank sheet. #speaker:gaffer #line:greet_foundry_gaffer_025
- Keep a spare amber prism in your pocket. It cuts right through Amber Dew condensation glare. #speaker:gaffer #line:greet_foundry_gaffer_026
- Security asked whether you questioned the hollow furnace bulkheads. I told them you never said a word. #speaker:gaffer #line:greet_foundry_gaffer_027
}
-> DONE

= g8
{shuffle:
- If the Foundry sodium arrays ever shut off simultaneously, hug the unlit outer struts, never the middle grate. #speaker:gaffer #line:greet_foundry_gaffer_028
- Stopped forwarding lamp wattage logs to Central two cycles ago. Nobody upstairs noticed the missing packets. #speaker:gaffer #line:greet_foundry_gaffer_029
- Accept this calibrated lens ring. Safer than speaking aloud what sits behind the furnace facade. #speaker:gaffer #line:greet_foundry_gaffer_030
}
-> DONE

= g9
{shuffle:
- Stay level, K-04. While the furnace hood shields the jig, no ceiling array can lock your visor frequency. #speaker:gaffer #line:greet_foundry_gaffer_031
- Kept one unwired arc-shield mantle in my lower locker that never passed through Central procurement. #speaker:gaffer #line:greet_foundry_gaffer_032
- Optical filters and thermal baffles—use them to see past the glare, not just fight inside it. #speaker:gaffer #line:greet_foundry_gaffer_033
}
-> DONE

= g10
{shuffle:
- Stay steady, K-04. When these goggles come off at the end of the cycle, you will see how worn out the crew is. #speaker:gaffer #line:greet_foundry_gaffer_034
- I will hold the bay lamps steady as long as the breakers last. Beyond the east gate, trust your own eyes. #speaker:gaffer #line:greet_foundry_gaffer_035
- Look through the beveled amber edge at the ceiling truss seam. You can see the observation catwalks now. #speaker:gaffer #line:greet_foundry_gaffer_036
}
-> DONE

= g11
{shuffle:
- Goggles off today, K-04. Nothing left in this foundry worth shielding my eyes from. #speaker:gaffer #line:greet_foundry_gaffer_037
- Forty shifts rigging heat lamps inside a hollow boiler shell. Glad it is you holding the breaker. #speaker:gaffer #line:greet_foundry_gaffer_038
- Carry the spare crucible baffle. Keep upright all the way down to Sub-Level 00. #speaker:gaffer #line:greet_foundry_gaffer_039
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II RECORDS & TELEMETRY SUPERVISOR (Philippa Marrow, ARC-02).
// ---------------------------------------------------------------------------
=== greet_foundry_supervisor
{
- friction >= 50 && pick < 40:
    -> foundry_supervisor_friction
}
{ band(trust_supervisor) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- else:
    -> g10
}

= foundry_supervisor_friction
{shuffle:
- Philippa stamps the Foundry sheet twice. Friction index: {friction}. She keeps her eyes on the yellow ledger. #speaker:stage #line:greet_foundry_supervisor_001
- Your protocol friction reads {friction} on the Continuity bus. Loss Prevention flags every deviation past fifty. #speaker:supervisor #line:greet_foundry_supervisor_002
- You have broken Foundry deployment routing {friction} times now. I stopped forwarding formal reprimands. #speaker:supervisor #line:greet_foundry_supervisor_003
}
-> DONE

= g0
{shuffle:
- Stamp. State your Sector Two deployment request. #speaker:supervisor #line:greet_foundry_supervisor_004
- Records Booth ARC-02 active. Verify zone clearance before pulling Foundry bounty sheets. #speaker:supervisor #line:greet_foundry_supervisor_005
- Keep wet ferrofluid off the pass-through tray while I stamp your transit sheet. #speaker:supervisor #line:greet_foundry_supervisor_006
}
-> DONE

= g1
{shuffle:
- Stamp. Funny detail on the wire: three Foundry maintenance tickets arrived with identical millisecond timestamps. #speaker:supervisor #line:greet_foundry_supervisor_007
- Stand by. Filing tomorrow's slag-vent repair slip that somehow printed on my desk at zero-four-hundred. #speaker:supervisor #line:greet_foundry_supervisor_008
- State your Chassis Profile loadout, though the Continuity terminal already auto-populated your socket list. #speaker:supervisor #line:greet_foundry_supervisor_009
}
-> DONE

= g2
{shuffle:
- Logged that you flagged the duplicate batch hashes. Kept the trace in paper ink, off the main network. #speaker:supervisor #line:greet_foundry_supervisor_010
- Speak low near the pass-through slot. Armored plexiglass vibrates straight into the ceiling microphone. #speaker:supervisor #line:greet_foundry_supervisor_011
- Nobody in Continuity explains why the Foundry telemetry ledger rolls back at zero-five-hundred. #speaker:supervisor #line:greet_foundry_supervisor_012
}
-> DONE

= g3
{shuffle:
- Back from the Foundry wings, Unit. Telemetry packets stayed clean through the magnetic surge. #speaker:supervisor #line:greet_foundry_supervisor_013
- Bounty board updated. Slide your clearance card through the tray for stamping. #speaker:supervisor #line:greet_foundry_supervisor_014
- Hold one moment. Signing Form 11-B for your next Sector Two deployment. #speaker:supervisor #line:greet_foundry_supervisor_015
}
-> DONE

= g4
{shuffle:
- Back again. My physical bond ledger no longer matches the morning digital backup from Continuity. #speaker:supervisor #line:greet_foundry_supervisor_016
- Lately the terminal predicts your Foundry casualty tally five minutes before you step onto the grate. #speaker:supervisor #line:greet_foundry_supervisor_017
- There are far too many archived K-series Chassis Profile folders locked in this cabinet. #speaker:supervisor #line:greet_foundry_supervisor_018
}
-> DONE

= g5
{shuffle:
- I do not even open the briefing folder anymore to know which Foundry wing you are deploying to. #speaker:supervisor #line:greet_foundry_supervisor_019
- Physical ink stays where I stamp it. Some shifts I stamp my own wrist just to prove the hour happened. #speaker:supervisor #line:greet_foundry_supervisor_020
- Lean closer to the glass. The armored pane is thinner than the Continuity spec claims. #speaker:supervisor #line:greet_foundry_supervisor_021
}
-> DONE

= g6
{shuffle:
- Step inside the booth, K-04. Kept clean boiled water behind the terminal—no ration additives. #speaker:supervisor #line:greet_foundry_supervisor_022
- Logged your Foundry clearance in permanent ink so the overnight network sync cannot erase it. #speaker:supervisor #line:greet_foundry_supervisor_023
- Stand clear of the bay door threshold strip while we review the bounty sheet. #speaker:supervisor #line:greet_foundry_supervisor_024
}
-> DONE

= g7
{shuffle:
- Step in. Left the compliance stamp on the shelf for an hour. Best quiet I have had all week. #speaker:supervisor #line:greet_foundry_supervisor_025
- Ruled a blank margin in my hand-written book for unscheduled returns. Central never provided a column for them. #speaker:supervisor #line:greet_foundry_supervisor_026
- Keep your voice low. The vent grating behind my archive rack carries a live Security line. #speaker:supervisor #line:greet_foundry_supervisor_027
}
-> DONE

= g8
{shuffle:
- You made it back. The predictive routing manifest only has two blank lines left for Sector Two. #speaker:supervisor #line:greet_foundry_supervisor_028
- Started a second pocket ledger containing only what Continuity deletes at dawn. #speaker:supervisor #line:greet_foundry_supervisor_029
- Hold this iron stamp if your actuators are jittering from the Forge magnets. Weighs half a kilo. #speaker:supervisor #line:greet_foundry_supervisor_030
}
-> DONE

= g9
{shuffle:
- You came. Put the stylus down an hour ago—let us see how the Foundry behaves when nobody logs a single entry. #speaker:supervisor #line:greet_foundry_supervisor_031
- Step inside the glass. Continuity stopped reading my anomaly tickets three shifts ago anyway. #speaker:supervisor #line:greet_foundry_supervisor_032
}
-> DONE

= g10
{shuffle:
- End of the Foundry manifest, K-04. The final page is blank, and I am leaving it blank for you. #speaker:supervisor #line:greet_foundry_supervisor_033
- Logged nothing today. Bravest line in this entire archive booth. #speaker:supervisor #line:greet_foundry_supervisor_034
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II ARMOR SMITH & STASH CONSOLE (Odalys Frame, ARM-02).
// ---------------------------------------------------------------------------
=== greet_foundry_proptable
{ band(trust_proptable) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Keep ferrofluid sludge off the anvil. Eleven seam rivets, twelve, thirteen—do not break my count. #speaker:proptable #line:greet_foundry_proptable_001
- Stash locker and armor repair bench active. Drop damaged plating on the iron rail. #speaker:proptable #line:greet_foundry_proptable_002
}
-> DONE

= g1
{shuffle:
- Eleven, twelve, thirteen. Funny how that Foundry armor seam matches factory dies stamped years before your transfer. #speaker:proptable #line:greet_foundry_proptable_003
- I know genuine slag pitting from pre-scored factory plating. Your Chassis Profile frame carries real miles. #speaker:proptable #line:greet_foundry_proptable_004
}
-> DONE

= g2
{shuffle:
- Bring me honest alloy that was not pre-weakened for an automated durability metric. #speaker:proptable #line:greet_foundry_proptable_005
- Forty rivets, forty-one. Counting welds aloud keeps me from asking whose armor we melted to pour these plates. #speaker:proptable #line:greet_foundry_proptable_006
}
-> DONE

= g3
{shuffle:
- Step up to Bay Five, Unit. Let me flush the magnetic grit out of your knee actuators. #speaker:proptable #line:greet_foundry_proptable_007
- Eleven rivets plus your collar lock. Hold steady while I torque the shoulder bracket. #speaker:proptable #line:greet_foundry_proptable_008
}
-> DONE

= g4
{shuffle:
- Every plate in this Foundry locker has been smelted and recast at least twice. Iron keeps the memory. #speaker:proptable #line:greet_foundry_proptable_009
- You brace your polearm grip like your fingers already wore through two prior shafts. #speaker:proptable #line:greet_foundry_proptable_010
}
-> DONE

= g5
{shuffle:
- Locked a bottom drawer under the stash console holding alloy tags that failed Continuity checksum verification. #speaker:proptable #line:greet_foundry_proptable_011
- Someone is stripping decommissioned enforcement frames to plate the Forge constructs. Same titanium pour lot. #speaker:proptable #line:greet_foundry_proptable_012
}
-> DONE

= g6
{shuffle:
- Back in one piece, K-04. Kept the induction heater warm for your joint seals. #speaker:proptable #line:greet_foundry_proptable_013
- Drop bent hardware on the anvil. We will hammer the slag warp straight before you deploy again. #speaker:proptable #line:greet_foundry_proptable_014
}
-> DONE

= g7
{shuffle:
- Heft this calibration mallet. Honest steel feels twice as dense as Retention's hollow composite struts. #speaker:proptable #line:greet_foundry_proptable_015
- Armor repair is just listening to metal until it tells you where the stress fracture started. #speaker:proptable #line:greet_foundry_proptable_016
}
-> DONE

= g8
{shuffle:
- Counting for your survival now, not Central's quota sheet. Thirteen rivets, all holding fast. #speaker:proptable #line:greet_foundry_proptable_017
- Whatever unindexed salvage you store in this stash locker stays off Loss Prevention's inventory wire. #speaker:proptable #line:greet_foundry_proptable_018
}
-> DONE

= g9
{shuffle:
- Friend of iron. This bench and stash rack stay open whenever your armor takes heavy slag. #speaker:proptable #line:greet_foundry_proptable_019
- Bring me plating that refuses to bend, or bring yourself. I will brace both clean. #speaker:proptable #line:greet_foundry_proptable_020
}
-> DONE

= g10
{shuffle:
- Counted the micro-rivets along your left vambrace. Thirteen—identical spacing to K-03's bench log. #speaker:proptable #line:greet_foundry_proptable_021
- Locked a dry oilcloth bundle beneath the stash bench. Real steel, zero Retention tracking tags. #speaker:proptable #line:greet_foundry_proptable_022
}
-> DONE

= g11
{shuffle:
- Time to forge hardware Central never drew on any blueprint, K-04. #speaker:proptable #line:greet_foundry_proptable_023
- Every plate you shatter past Amber Dew, I already struck from the Foundry asset register. #speaker:proptable #line:greet_foundry_proptable_024
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II PROVING BAY & ACOUSTIC CONSOLE (Teddy Vasquez-Moll, PRV-02).
// ---------------------------------------------------------------------------
=== greet_foundry_dubbing
{ band(trust_dubbing) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Proving Bay Console PRV-02 online. Step onto the mark if you want target telemetry before deploying. #speaker:dubbing #line:greet_foundry_dubbing_001
- Acoustic dampening calibrated for Foundry slag blasts. State your weapon cadence. #speaker:dubbing #line:greet_foundry_dubbing_002
}
-> DONE

= g1
{shuffle:
- Watch the VU needles twitch when you step onto the grate. Your footstep cadence matches an archived log. #speaker:dubbing #line:greet_foundry_dubbing_003
- Funny thing: the ambient hammer rhythm echoing down the Foundry bays repeats cleanly every fourteen seconds. #speaker:dubbing #line:greet_foundry_dubbing_004
}
-> DONE

= g2
{shuffle:
- Isolated a twenty-eight-hertz sub-bass pulse under the Ferrofluid Forge coils. Identical carrier to Outpost-04. #speaker:dubbing #line:greet_foundry_dubbing_005
- Speak into the console mic again. Checking whether your Chassis Profile frequency matches the prior unit. #speaker:dubbing #line:greet_foundry_dubbing_006
}
-> DONE

= g3
{shuffle:
- Pull up a crate, Unit. Proving targets are armed for thermal and ferrofluid resistance checks. #speaker:dubbing #line:greet_foundry_dubbing_007
- Listen to that steam pipe overhead—steady pulse keeping time with the bay transformers. #speaker:dubbing #line:greet_foundry_dubbing_008
}
-> DONE

= g4
{shuffle:
- That heavy hammer clank from Sector Two is not coming from a drop forge. It is looping from a ceiling transducer. #speaker:dubbing #line:greet_foundry_dubbing_009
- Say any phrase into the console buffer. Want to test if the predictive speech index already holds it. #speaker:dubbing #line:greet_foundry_dubbing_010
}
-> DONE

= g5
{shuffle:
- Caught unindexed carrier tones slipping between Amber Dew's resonance hums. #speaker:dubbing #line:greet_foundry_dubbing_011
- Bothers me how cleanly your combat barks line up with stored Retention waveform templates. #speaker:dubbing #line:greet_foundry_dubbing_012
}
-> DONE

= g6
{shuffle:
- Come in, K-04. Pulled an analog tape trace off the south plenum duct worth hearing. #speaker:dubbing #line:greet_foundry_dubbing_013
- Every VU needle on this board tilts toward your helmet transponder the second you cross the nave. #speaker:dubbing #line:greet_foundry_dubbing_014
}
-> DONE

= g7
{shuffle:
- Running the Foundry ambience track backward shows where the loops were spliced together. #speaker:dubbing #line:greet_foundry_dubbing_015
- Look at those meters tremble. Even the proving targets wake up before your boots reach the line. #speaker:dubbing #line:greet_foundry_dubbing_016
}
-> DONE

= g8
{shuffle:
- Speak freely here—unplugged the external Retention relay jumper for three minutes. #speaker:dubbing #line:greet_foundry_dubbing_017
- Diagnostic recorder is dead offline. Checked the terminal pins myself twice. #speaker:dubbing #line:greet_foundry_dubbing_018
}
-> DONE

= g9
{shuffle:
- My friend. Name any telemetry channel and I will wipe its trace off the Foundry bus. #speaker:dubbing #line:greet_foundry_dubbing_019
- Listen to that pure twenty-eight-hertz hum with zero command telemetry riding on top. #speaker:dubbing #line:greet_foundry_dubbing_020
}
-> DONE

= g10
{shuffle:
- Kept that analog voice tape locked inside the console chassis where no night sync can purge it. #speaker:dubbing #line:greet_foundry_dubbing_021
- Let us record one real swing cadence Central never pre-computed in the proving table. #speaker:dubbing #line:greet_foundry_dubbing_022
}
-> DONE

= g11
{shuffle:
- Local buffer is armed, my friend. Leave whatever honest signal you want on the tape. #speaker:dubbing #line:greet_foundry_dubbing_023
- When the Foundry condensers finally shut down, let the last tone be yours. #speaker:dubbing #line:greet_foundry_dubbing_024
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II LOGISTICS DISPENSER / STASH LOCKER (Sunil Abernathy-Kowal, LOG-02).
// ---------------------------------------------------------------------------
=== greet_foundry_vending
{
- vend_bricks >= 2 && pick < 50:
    -> foundry_vending_bricks
- not early_ward() && deaths >= 4 && pick >= 50:
    -> foundry_vending_deaths
}
{ ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= foundry_vending_bricks
{shuffle:
- Hopper LOG-02 dispensed {vend_bricks} ballast bricks so far. Counterweight compliance holds steady. #speaker:vending #line:greet_foundry_vending_001
- Ballast counterweight dropped cleanly. Do not blame the Foundry chute for Retention's stock table. #speaker:vending #line:greet_foundry_vending_002
}
-> DONE

= foundry_vending_deaths
{shuffle:
- Logged {deaths} Foundry chassis recoveries. Stash locker stocked fresh emergency coolant strips. #speaker:vending #line:greet_foundry_vending_003
- Locker handle recognizes your palm pressure across {deaths} returns. Rust remembers grip geometry. #speaker:vending #line:greet_foundry_vending_004
}
-> DONE

= g0
{shuffle:
- Logistics Dispenser LOG-02 online. Stash locker and quick-prep bays cleared for Outpost II. #speaker:vending #line:greet_foundry_vending_005
- Insert scrip or pull stored Chassis Profile gear. All Foundry locker seals pressurized. #speaker:vending #line:greet_foundry_vending_006
- Keep molten slag clear of the keypad. Valid Foundry scrip accepted. #speaker:vending #line:greet_foundry_vending_007
}
-> DONE

= g1
{shuffle:
- Stash locker pre-sorted your spare heat-resist plating before your lift reached Outpost II. #speaker:vending #line:greet_foundry_vending_008
- Behind the steel locker bulkhead, someone is tapping a brass wrench in threes to keep awake. #speaker:vending #line:greet_foundry_vending_009
- Dispenser sensor notes you pull the stash latch on the exact same cadence as the unit before you. #speaker:vending #line:greet_foundry_vending_010
}
-> DONE

= g2
{shuffle:
- Nothing inside Logistics Dispenser LOG-02 is truly random. Retention weights the chute before you touch it. #speaker:vending #line:greet_foundry_vending_011
- Sealed supply boxes inside this locker carry zero forge origin stamps—straight from template stock. #speaker:vending #line:greet_foundry_vending_012
- The technician behind the bulkhead stopped counting in threes; today he counts in fours. #speaker:vending #line:greet_foundry_vending_013
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II TRANSIT GATE (Ludo Fennimore, GATE-02).
// ---------------------------------------------------------------------------
=== greet_foundry_gate
{ ambient_act():
- 1:
    -> g0
- 2:
    -> g1
- 3:
    -> g2
- else:
    -> g3
}

= g0
{shuffle:
- East furnace gate pressurized. Verify zone clearance for Sodium Lightbox, Ferrofluid Forge, or Amber Dew. #speaker:gate #line:greet_foundry_gate_001
- Bulkhead interlocks armed, Unit K-04. Which Sector Two wing are we routing to? #speaker:gate #line:greet_foundry_gate_002
- Keep boots clear of the hydraulic lift pins while the Foundry gate cycles. #speaker:gate #line:greet_foundry_gate_003
}
-> DONE

= g1
{shuffle:
- Strange reading on the shaft gauge: dropping from Sodium Sanctuary into the Forge reads zero barometric delta. #speaker:gate #line:greet_foundry_gate_004
- Pulled the east gate lever out of muscle memory before your visor even pinged the console. #speaker:gate #line:greet_foundry_gate_005
- Ignore the duplicate zone coordinates printed on the back of this Foundry transit ticket. #speaker:gate #line:greet_foundry_gate_006
}
-> DONE

= g2
{shuffle:
- Marked the east gate sill with soapstone so you can see where the corridor floor plates swap out. #speaker:gate #line:greet_foundry_gate_007
- This freight lift does not drop into deeper bedrock. It rotates laterally between modular furnace bays. #speaker:gate #line:greet_foundry_gate_008
- Keep your heat-shield topped up before crossing into Amber Dew. Cobalt Leviathan waits past the upper manifold. #speaker:gate #line:greet_foundry_gate_009
}
-> DONE

= g3
{shuffle:
- Foundry clearance locked. Outpost III lift shaft stands ready whenever you step onto the grate. #speaker:gate #line:greet_foundry_gate_010
- Twelve personnel wait beyond the lower bulkhead. The rest of us stay dry inside the sanctuary bays. #speaker:gate #line:greet_foundry_gate_011
- The east gate latch was never bolted shut. Central just trained us to wait for green lamps. #speaker:gate #line:greet_foundry_gate_012
}
-> DONE
