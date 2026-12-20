// ============================================================================
// COLLEX // vendors.ink
// Station greetings. greet_<station> is visited when a station panel opens and
// no chapter conversation is waiting there. The line index is
//     g = band(trust) * 3 + kband()
// band: 0 cold, 1 neutral, 2 warm, 3 confidant (trust 0..2, 3..5, 6..8, 9..10)
// kband: 0 unaware, 1 uneasy, 2 certain (know() < 25, < 55, otherwise)
// kband == 0 is 100% grounded sci-fi with zero hints of unreality.
// ============================================================================

// ---------------------------------------------------------------------------
// MERCHANT-09 (Pell Hargreave, Supply & Rations).
// ---------------------------------------------------------------------------
=== greet_merchant
{
- act() >= 2 && know() >= 25 && pick < 35:
    -> merchant_slip
- deaths >= 3 && pick >= 35 && pick < 60:
    -> merchant_restock
}
{ band(trust_merchant) * 3 + kband():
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
- The supply crate updated overnight. No requisition filed, yet here is the exact countermeasure you needed. #speaker:merchant #line:greet_merchant_008
- You died {deaths} times. I have {deaths} new items. A coincidence of stock. #speaker:merchant #line:greet_merchant_009
- Nobody transmitted a combat report on what hit you. The rack still knew what to stock. #speaker:merchant #line:greet_merchant_010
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
- know() >= 40 && pick < 30:
    -> gaffer_goggles
}
{ band(trust_gaffer) * 3 + kband():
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
- I can trace every sodium beacon you stand under across all three sectors. #speaker:gaffer #line:greet_gaffer_012
- If Central wanted you blind in the Stacks, all they would do is kill breaker four. #speaker:gaffer #line:greet_gaffer_013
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
{ band(trust_supervisor) * 3 + kband():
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
- deaths >= 4 && pick >= 50:
    -> vending_deaths
}
{ kband():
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
{ band(trust_proptable) * 3 + kband():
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
{ band(trust_dubbing) * 3 + kband():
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
- My friend. Kept the unindexed laugh reel safe inside the locked drawer alongside the canopy. #speaker:dubbing #line:greet_dubbing_021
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
{ act():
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
- Coordinates locked. This is the final descent down to Sub-Level 00. #speaker:gate #line:greet_gate_010
- Twelve personnel are waiting in the rain beyond the Spire gate. The rest of us stay dry inside the hub. #speaker:gate #line:greet_gate_011
- The bulkhead latch was never bolted shut. Central just programmed you to wait for clearance. #speaker:gate #line:greet_gate_012
}
-> DONE

// ---------------------------------------------------------------------------
// OPTICS & CALIBRATION TECH (Dr. Maren Solis, Outpost-04 Optics Bay).
// ---------------------------------------------------------------------------
=== greet_solis
{
- act() >= 2 && know() >= 25 && pick < 35:
    -> solis_slip
}
{ band(trust_solis) * 3 + kband():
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
- act() >= 2 && know() >= 25 && pick < 35:
    -> kroll_slip
}
{ band(trust_kroll) * 3 + kband():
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
