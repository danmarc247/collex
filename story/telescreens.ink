// ============================================================================
// COLLEX // telescreens.ink
// Reactive one-liners: Ward telemetry chyrons, facility intercoms, and K-04's
// rare observations. Each trigger visits a knot named bark_<trigger>.
// Lines escalate by ambient_act(), shifting from grounded corporate sci-fi (Story phase I)
// to architectural doubt, telemetry leaks, and ontological lucidity.
// ============================================================================

// ---------------------------------------------------------------------------
// PACK WAKE: a group of hostiles detects K-04.
// ---------------------------------------------------------------------------
=== bark_wake
{ ambient_act():
- 1:
    -> bark_wake_1
- 2:
    -> bark_wake_2
- 3:
    -> bark_wake_3
- else:
    -> bark_wake_4
}

= bark_wake_1
{shuffle:
- Armed insurgents detected in corridor. Authorized for lethal suppression. #speaker:telescreen #line:bark_wake_001
- Hostile Cell Seven squad converging on your transponder. #speaker:telescreen #line:bark_wake_002
- Grid alert: unauthorized combatant group blocking sector transit. #speaker:telescreen #line:bark_wake_003
- Patrol warning: multiple thermal signatures ahead. Engage at will. #speaker:telescreen #line:bark_wake_004
- Rogue militia unit confirmed. Clear the block to restore power routing. #speaker:telescreen #line:bark_wake_005
- Ward Authority dispatch: hostile contact logged in current quadrant. #speaker:telescreen #line:bark_wake_006
- Reminder: ammunition and stim expenditure are logged per engagement. #speaker:telescreen #line:bark_wake_007
}
-> DONE

= bark_wake_2
{shuffle:
- They stepped out the exact second I crossed the threshold line. #speaker:k04 #line:bark_wake_008
- Eleven hostiles. All eleven shouted the identical ward-siren warning word for word. #speaker:k04 #line:bark_wake_009
- Hostile threat index calibrated at four point zero. #speaker:telescreen #line:bark_wake_010
- Audio leak on channel four: hold squad deployment until his visor clears the corner. #speaker:intercom #line:bark_wake_011
- Wait. Hold position. Sync confirmed. Release patrol group. #speaker:intercom #line:bark_wake_012
- The squad stood motionless in the dark until your proximity beacon pinged. #speaker:stage #line:bark_wake_013
- Insurgent resistance window scheduled between junction lights two and three. #speaker:telescreen #line:bark_wake_014
}
-> DONE

= bark_wake_3
{shuffle:
- Check spacing. Keep the vanguard inside the primary telemetry cone. #speaker:intercom #line:bark_wake_015
- Deploy sub-unit C. Not sub-unit B, their serial hashes already tripped his scanner. #speaker:intercom #line:bark_wake_016
- Hostile squad active. Delay charge by zero point four seconds. Now. #speaker:telescreen #line:bark_wake_017
- They wake in the exact sequence as yesterday's sweep. Watch their left boots. #speaker:k04 #line:bark_wake_018
- Cohort C, hostility parameters locked. Cohort C, maintain aggression baseline. #speaker:telescreen #line:bark_wake_019
- Encounter cycle {1 + deaths + kills % 7} initialized. #speaker:telescreen #line:bark_wake_020
- Every hostile in this sector deploys like a clockwork mechanism. #speaker:k04 #line:bark_wake_021
}
-> DONE

= bark_wake_4
{shuffle:
- They raise their weapons, then glance down at the yellow diagnostic boards clipped to their belts. #speaker:stage #line:bark_wake_022
- The squad activates. Neither side appears surprised, least of all the hostiles. #speaker:stage #line:bark_wake_023
- [HOSTILE COHORT: PROVISIONED] #speaker:telescreen #line:bark_wake_024
- Simulated combatants standing by at sector coordinates. #speaker:intercom #line:bark_wake_025
- A flat silence hangs between their battle cries while the routing buffer catches up. #speaker:stage #line:bark_wake_026
- Maintain clean target geometry for overhead telemetry capture. #speaker:intercom #line:bark_wake_027
}
-> DONE

// ---------------------------------------------------------------------------
// KILL STREAK: `streak` kills inside the streak window.
// ---------------------------------------------------------------------------
=== bark_streak
{ ambient_act():
- 1:
    -> bark_streak_1
- 2:
    -> bark_streak_2
- else:
    -> bark_streak_3
}

= bark_streak_1
{ streak >= 12:
    -> bark_streak_big
}
{shuffle:
- Neutralization velocity above quota. Directorate commendation logged. #speaker:telescreen #line:bark_streak_001
- Combat efficiency confirmed. Proceed to next containment pocket. #speaker:telescreen #line:bark_streak_002
- Rapid suppression logged. Sector threat rating falling. #speaker:telescreen #line:bark_streak_003
- High kinetic output, Unit. Maintain forward pressure. #speaker:telescreen #line:bark_streak_004
- Compliance index rising. Ration bonus credited to Hub account. #speaker:telescreen #line:bark_streak_005
- Five targets cleared inside three seconds. Optimal tactical cadence. #speaker:telescreen #line:bark_streak_006
}
-> DONE

= bark_streak_big
{shuffle:
- Twelve targets neutralized in one burst. Command alerted. #speaker:telescreen #line:bark_streak_007
- Sector suppression record updated. #speaker:telescreen #line:bark_streak_008
- Area saturation complete. Residual slurry marked non-hazardous. #speaker:telescreen #line:bark_streak_009
}
-> DONE

= bark_streak_2
{ streak >= 12:
    -> bark_streak_big
}
{shuffle:
- Five identical impacts. Not one of them tried a different evasion vector. #speaker:k04 #line:bark_streak_010
- Target cadence matched. Our predictive model predicted your swing three frames early. #speaker:intercom #line:bark_streak_011
- Confirmed kills: {kills}. Total matches morning allocation estimate. #speaker:telescreen #line:bark_streak_012
- Strike rhythm within zero point two seconds of projection. #speaker:telescreen #line:bark_streak_013
- Positive feedback chime queued. #speaker:telescreen #line:bark_streak_014
- That skirmish lasted three point one seconds. Just like the previous three. #speaker:k04 #line:bark_streak_015
}
-> DONE

= bark_streak_3
{shuffle:
- Clean telemetry pass. #speaker:intercom #line:bark_streak_016
- Data curve nominal. Hold for next deployment wave. #speaker:intercom #line:bark_streak_017
- Engagement spike archived for Retention calibration. #speaker:telescreen #line:bark_streak_018
- [ENGAGEMENT TELEMETRY: NOMINAL] #speaker:telescreen #line:bark_streak_019
- They collapsed along a neat grid line. Somebody spaced their spawn points. #speaker:k04 #line:bark_streak_020
- Flag that spike. Purge the variance log. #speaker:intercom #line:bark_streak_021
}
-> DONE

// ---------------------------------------------------------------------------
// PLAYER DEATH
// ---------------------------------------------------------------------------
=== bark_player_death
{ deaths <= 1:
    -> bark_death_first
}
{ ambient_act():
- 1:
    -> bark_death_1
- 2:
    -> bark_death_2
- 3:
    -> bark_death_3
- else:
    -> bark_death_4
}

= bark_death_first
Unit K-04 vitals flatlined. Emergency extraction beacon triggered. #speaker:telescreen #line:bark_player_death_001
-> DONE

= bark_death_1
{shuffle:
- Unit K-04 chassis offline. Automated retrieval squad dispatched. #speaker:telescreen #line:bark_player_death_002
- Somatic stabilization in progress. Stand by at Staging Bay 04. #speaker:telescreen #line:bark_player_death_003
- Critical trauma logged. Re-routing power to neural core. #speaker:telescreen #line:bark_player_death_004
- Medical suspension active. Asset integrity must be preserved. #speaker:telescreen #line:bark_player_death_005
- Casualty event {deaths}. Hardware wear logged in maintenance ledger. #speaker:telescreen #line:bark_player_death_006
}
-> DONE

= bark_death_2
{shuffle:
- Critical failure did not terminate consciousness. The feed simply rolled back. #speaker:intercom #line:bark_player_death_007
- Merchant-09 notified of chassis reset. Supply inventory updating. #speaker:telescreen #line:bark_player_death_008
- Re-initializing sector geometry. Hold current state. #speaker:intercom #line:bark_player_death_009
- Iteration {deaths + 1}. Resetting enemy positions to corridor start. #speaker:intercom #line:bark_player_death_010
- The squad that dropped me knew my blind-spot cooldown before I swung. #speaker:k04 #line:bark_player_death_011
- Unit K-04 offline. Overhead sodium array dims synchronously across the sector. #speaker:stage #line:bark_player_death_012
}
-> DONE

= bark_death_3
{shuffle:
- Halt simulation loop. Pull last somatic state checksum. #speaker:intercom #line:bark_player_death_013
- Flush the floor slurry. Re-initialize his cortical buffer. #speaker:intercom #line:bark_player_death_014
- [CONTINUITY: SUBJECT STATE RESTORED] #speaker:telescreen #line:bark_player_death_015
- My armor seals are dry again. Not even residue on the boots. #speaker:k04 #line:bark_player_death_016
- Reboot complete. Neural memory continuity reports zero drift. #speaker:telescreen #line:bark_player_death_017
- Redeploy from bulkhead alpha. Keep the variance within bounds. #speaker:intercom #line:bark_player_death_018
}
-> DONE

= bark_death_4
{shuffle:
- Nobody rushes in with a stretcher. The corridors simply wait for your boot sequence. #speaker:stage #line:bark_player_death_019
- The hostile squads freeze in place until your visor finishes calibrating. #speaker:stage #line:bark_player_death_020
- Termination {deaths}: buffered and discarded. #speaker:telescreen #line:bark_player_death_021
- Your eyes close, and somewhere beneath the deck a cold-storage drawer slides open. #speaker:stage #line:bark_player_death_022
}
-> DONE

// ---------------------------------------------------------------------------
// OVERHEAD SENSOR POST DESTROYED (a propBreak of kind camera)
// ---------------------------------------------------------------------------
=== bark_camera
{ ambient_act():
- 1:
    -> bark_camera_1
- 2:
    -> bark_camera_2
- else:
    -> bark_camera_3
}

= bark_camera_1
{shuffle:
- Ward surveillance post damaged. Property destruction fine logged. #speaker:telescreen #line:bark_camera_001
- Optical relay node offline. Maintenance crew notified. #speaker:telescreen #line:bark_camera_002
- Do not strike municipal sensor pylons. Hardware replacement reduces sector credits. #speaker:telescreen #line:bark_camera_003
- Telemetry link severed at post three. Rerouting grid feed. #speaker:telescreen #line:bark_camera_004
}
-> DONE

= bark_camera_2
{shuffle:
- Optic relay down. Switch to overhead array B. Where is array B coverage. #speaker:intercom #line:bark_camera_005
- Sensor post shattered. Identical replacement unit already queued in adjacent locker. #speaker:telescreen #line:bark_camera_006
- The red indicator diode dies. Someone behind an intercom lets out a slow breath. #speaker:stage #line:bark_camera_007
- Clean break. Funny how every sensor pylon is mounted at exact pole-cannon swing height. #speaker:k04 #line:bark_camera_008
- Unauthorized blind spot created in quadrant four. Patching feed. #speaker:intercom #line:bark_camera_009
}
-> DONE

= bark_camera_3
{shuffle:
- Friction anomaly logged. Subject actively breaking telemetry relays. #speaker:telescreen #line:bark_camera_010
- The sensor housing was mounted to track your exact shoulder arc. #speaker:intercom #line:bark_camera_011
- Coverage gap in sector ceiling. Retention team flagging the blind spot. #speaker:telescreen #line:bark_camera_012
- When the glass stops falling, you hear a faint cooling fan humming behind the plaster wall. #speaker:stage #line:bark_camera_013
- Good. Break another node. Let us see what happens to the telemetry. #speaker:intercom #line:bark_camera_014
}
-> DONE

// ---------------------------------------------------------------------------
// STANDING STILL TOO LONG (still_secs >= 10)
// ---------------------------------------------------------------------------
=== bark_still
{ ambient_act():
- 1:
    -> bark_still_1
- 2:
    -> bark_still_2
- else:
    -> bark_still_3
}

= bark_still_1
{shuffle:
- Unit K-04 stationary. Confirm transponder integrity. #speaker:telescreen #line:bark_still_001
- Proceed to the next sector waypoint to clear patrol backlog. #speaker:telescreen #line:bark_still_002
- Insurgent pockets remain active ahead. Resume sweep. #speaker:telescreen #line:bark_still_003
- Idle state detected. Atmospheric hazards remain active in this zone. #speaker:telescreen #line:bark_still_004
- Do not loiter beneath high-voltage junction signs. #speaker:telescreen #line:bark_still_005
}
-> DONE

= bark_still_2
{shuffle:
- Down the corridor, nobody advances until you take a step forward. #speaker:stage #line:bark_still_006
- Why has K-04 stopped moving. Check his kinetic polling rate. #speaker:intercom #line:bark_still_007
- Ten seconds without input. The ambient rain loops without drifting a single gust. #speaker:stage #line:bark_still_008
- Hold. Hold. He is standing still. Does the protocol cover prolonged stillness. #speaker:intercom #line:bark_still_009
- Only your breath moves. Even the condensate seems to wait for your boots. #speaker:stage #line:bark_still_010
}
-> DONE

= bark_still_3
{shuffle:
- Faint static whispers behind the partition walls. #speaker:stage #line:bark_still_011
- Check the neural transceiver. The subject has ceased navigation inputs. #speaker:intercom #line:bark_still_012
- [SUBJECT INERTIA DETECTED: SYSTEM HOLDING] #speaker:telescreen #line:bark_still_013
- Unscheduled stillness breaks the Retention curve. Resume patrol immediately. #speaker:telescreen #line:bark_still_014
- Move, K. If you stand there much longer, the whole corridor buffers to a halt. #speaker:intercom #line:bark_still_015
- Water pools motionless around your heels while the sector waits for a single command. #speaker:stage #line:bark_still_016
}
-> DONE

// ---------------------------------------------------------------------------
// ENTERING A SCENE
// ---------------------------------------------------------------------------
=== bark_scene_hub
{ ambient_act():
- 1:
    -> bark_scene_hub_1
- 2:
    -> bark_scene_hub_2
- else:
    -> bark_scene_hub_3
}

= bark_scene_hub_1
{shuffle:
- Staging Bay 04. Clean condensate from boots before approaching supply terminals. #speaker:telescreen #line:bark_scene_hub_001
- Thermal coffee dispenser primed at sixty-three point seven degrees. #speaker:telescreen #line:bark_scene_hub_002
- Sector Zero Logistics thanks you for maintaining grid stability. #speaker:telescreen #line:bark_scene_hub_003
- Off-shift personnel are reminded to keep comm channels clear. #speaker:telescreen #line:bark_scene_hub_004
}
-> DONE

= bark_scene_hub_2
{shuffle:
- Every technician in the bay turns toward me before I clear the airlock door. #speaker:k04 #line:bark_scene_hub_005
- The linoleum wear-pattern repeats seamlessly every four tiles. #speaker:stage #line:bark_scene_hub_006
- Staging Bay 04: all stations operational and awaiting your transit. #speaker:telescreen #line:bark_scene_hub_007
- Behind a locked maintenance door, you hear complete, airless silence. #speaker:stage #line:bark_scene_hub_008
}
-> DONE

= bark_scene_hub_3
{shuffle:
- Nobody makes eye contact until you step inside their proximity radius. #speaker:stage #line:bark_scene_hub_009
- The vending unit hums a flat synthetic tone that matches no power grid frequency. #speaker:stage #line:bark_scene_hub_010
- Staging Bay 04. Shift rotation begins in ten minutes. The clock has said ten minutes for three days. #speaker:telescreen #line:bark_scene_hub_011
- Nobody sits in the third bench seat. Its cushion holds no dust and no weight. #speaker:k04 #line:bark_scene_hub_012
}
-> DONE

=== bark_scene_tenement
{ ambient_act():
- 1:
    -> bark_scene_tenement_1
- 2:
    -> bark_scene_tenement_2
- else:
    -> bark_scene_tenement_3
}

= bark_scene_tenement_1
{shuffle:
- Tenement Row: high-density residential ward. Structural decay advisory in effect. #speaker:telescreen #line:bark_scene_tenement_001
- Civilian residents of Tenement Row have been cleared for security operations. #speaker:telescreen #line:bark_scene_tenement_002
- Upper walkways remain dark. Thermal optics active on all patrol lanes. #speaker:telescreen #line:bark_scene_tenement_003
- Watch footing in flooded alleys. Sump pumps operating at reduced capacity. #speaker:telescreen #line:bark_scene_tenement_004
}
-> DONE

= bark_scene_tenement_2
{shuffle:
- Those upper apartment windows are solid painted sheet-metal. Not even glass behind them. #speaker:k04 #line:bark_scene_tenement_005
- Clotheslines stretch across the alley bearing identical grey garments, none moving in the wind. #speaker:stage #line:bark_scene_tenement_006
- Tenement Row: sector facade stable. Patrol corridor cleared. #speaker:telescreen #line:bark_scene_tenement_007
- Walked three blocks north, took two left turns, and ended up facing the exact same rusted stairwell. #speaker:k04 #line:bark_scene_tenement_008
}
-> DONE

= bark_scene_tenement_3
{shuffle:
- A stairwell climbs to a sealed steel door. Knocking produces no echo, as if solid foam sits behind the frame. #speaker:stage #line:bark_scene_tenement_009
- Tenement Row, deployment cycle {deaths + 1}. #speaker:telescreen #line:bark_scene_tenement_010
- Faint chalk calibration crosses sit beneath the standing rainwater on every corner. #speaker:stage #line:bark_scene_tenement_011
- The insurgents here shout my unit designation before checking my visor beacon. #speaker:k04 #line:bark_scene_tenement_012
}
-> DONE

=== bark_scene_foundry
{ ambient_act():
- 1:
    -> bark_scene_foundry_1
- 2:
    -> bark_scene_foundry_2
- else:
    -> bark_scene_foundry_3
}

= bark_scene_foundry_1
{shuffle:
- Foundry Vaults: active smelting sector. Watch for molten runoff and pressurized steam. #speaker:telescreen #line:bark_scene_foundry_001
- Heavy ferrofluid refinement operating at full industrial load. #speaker:telescreen #line:bark_scene_foundry_002
- Slag discharge chutes open. Avoid open vats during combat engagement. #speaker:telescreen #line:bark_scene_foundry_003
- Keep limbs clear of automated crane tracks and press lanes. #speaker:telescreen #line:bark_scene_foundry_004
}
-> DONE

= bark_scene_foundry_2
{shuffle:
- The blast furnaces glow bright orange, yet the mist three inches from the grate is ice cold. #speaker:k04 #line:bark_scene_foundry_005
- An automated ore cart glides past carrying empty hollow polymer shells labeled RAW IRON. #speaker:stage #line:bark_scene_foundry_006
- Slag vents hiss with dense steam that carries zero sulfur odor. #speaker:stage #line:bark_scene_foundry_007
- Foundry Vaults: ambient light levels nominal. Thermal output regulated. #speaker:telescreen #line:bark_scene_foundry_008
}
-> DONE

= bark_scene_foundry_3
{shuffle:
- Painted composite forges, simulated sparks, hollow steel catwalks. #speaker:stage #line:bark_scene_foundry_009
- A stamping press cycles endlessly over an empty die, producing nothing. #speaker:stage #line:bark_scene_foundry_010
- Foundry Vaults, cycle {deaths + 1}. Condensation discharge routed to west flank. #speaker:telescreen #line:bark_scene_foundry_011
- Rhythmic hammer acoustics play from an overhead speaker inside an empty bay. #speaker:stage #line:bark_scene_foundry_012
}
-> DONE

=== bark_scene_stacks
{ ambient_act():
- 1:
    -> bark_scene_stacks_1
- 2:
    -> bark_scene_stacks_2
- else:
    -> bark_scene_stacks_3
}

= bark_scene_stacks_1
{shuffle:
- The Stacks: deep municipal archive strata. Current depth: {depth}. #speaker:telescreen #line:bark_scene_stacks_001
- Sub-level {depth}. Structural pressure sensors active. #speaker:telescreen #line:bark_scene_stacks_002
- Deeper archive vaults hold higher-tier salvaged hardware. #speaker:telescreen #line:bark_scene_stacks_003
- Watch descent angles on wet hex-decking. #speaker:telescreen #line:bark_scene_stacks_004
}
-> DONE

= bark_scene_stacks_2
{ depth >= 5:
    Sub-level {depth}. Coolant stains climb every wall to the exact one-point-one-metre mark. #speaker:stage #line:bark_scene_stacks_005
    -> DONE
}
{shuffle:
- Sub-level {depth}. My compass needle spins sluggishly when crossing the bulkhead threshold. #speaker:k04 #line:bark_scene_stacks_006
- Every floor down here is the same hex layout rotated ninety degrees with crates shifted. #speaker:k04 #line:bark_scene_stacks_007
- The Stacks do not descend into bedrock. The barometric pressure never increases. #speaker:k04 #line:bark_scene_stacks_008
- Sub-level {depth}. Someone swept the floor grates clean before your lift arrived. #speaker:stage #line:bark_scene_stacks_009
}
-> DONE

= bark_scene_stacks_3
{ depth >= 8:
    Sub-level {depth}. Nothing down here is buried anymore. It is only unlit. #speaker:stage #line:bark_scene_stacks_010
    -> DONE
}
{shuffle:
- Sub-level {depth}. Faint calibration vectors pulse beneath the dark standing coolant. #speaker:stage #line:bark_scene_stacks_011
- Sub-level {depth}. Every archive vault contains one empty steel chair facing an unpainted wall. #speaker:stage #line:bark_scene_stacks_012
- Far below the grate, a single condenser array hums in total darkness. #speaker:k04 #line:bark_scene_stacks_013
}
-> DONE

=== bark_scene_reference
Optical calibration test bed. Stand on the center floor coordinate. #speaker:telescreen #line:bark_scene_reference_001
-> DONE

// ---------------------------------------------------------------------------
// EXIT OPENING
// ---------------------------------------------------------------------------
=== bark_exit
{ ambient_act():
- 1:
    -> bark_exit_1
- 2:
    -> bark_exit_2
- else:
    -> bark_exit_3
}

= bark_exit_1
{shuffle:
- Sector perimeter secured. Transit bulkhead unlocked. #speaker:telescreen #line:bark_exit_001
- Threat cleared, Unit K-04. Proceed to extraction lock. #speaker:telescreen #line:bark_exit_002
- Transit hatch open. Airlock pressure equalized. #speaker:telescreen #line:bark_exit_003
- Sector stabilized. Advance to next deployment zone. #speaker:telescreen #line:bark_exit_004
}
-> DONE

= bark_exit_2
{shuffle:
- The bulkhead unlocks the exact millisecond the final hostile falls. Not a tenth of a second earlier. #speaker:k04 #line:bark_exit_005
- Transit hatch unlocked. Optical verification complete. #speaker:intercom #line:bark_exit_006
- Sector cleared. Please keep eyes forward; ceiling maintenance hatches are open. #speaker:telescreen #line:bark_exit_007
- A heavy blast door slides open in a wall that was seamless concrete ten seconds ago. #speaker:stage #line:bark_exit_008
}
-> DONE

= bark_exit_3
{shuffle:
- Transit lock open. Yet the corridor beyond looks identical to the one behind you. #speaker:stage #line:bark_exit_009
- De-allocate this sector tile. Wait, hold power, he has not stepped through the lock yet. #speaker:intercom #line:bark_exit_010
- [TRANSIT NODE: PROVISIONED] #speaker:telescreen #line:bark_exit_011
- The exit opens, and the hollow bulkheads wait patiently to be reset behind you. #speaker:stage #line:bark_exit_012
}
-> DONE

// ---------------------------------------------------------------------------
// VENDING MACHINE RESULTS
// ---------------------------------------------------------------------------
=== bark_vend_brick
{shuffle:
- Inert ballast brick dispensed. Zero combat utility. #speaker:telescreen #line:bark_vend_brick_001
- The dispenser drops a hollow polymer brick stamped BALLAST TEST. #speaker:telescreen #line:bark_vend_brick_002
- A dry mechanical rattle echoes inside the chute. #speaker:telescreen #line:bark_vend_brick_003
- Good news: heavy alloy casing. Bad news: filled with dry sand. #speaker:vending #line:bark_vend_brick_004
- You drew a dummy counterweight. Weight spec verified, combat value zero. #speaker:vending #line:bark_vend_brick_005
- The dispenser unit apologizes for the dud pull. Mostly for the noise. #speaker:vending #line:bark_vend_brick_006
- A hollow brick. Somebody loaded placeholders into the supply hopper. #speaker:k04 #line:bark_vend_brick_007
}
-> DONE

=== bark_vend_win
{ tier >= 5:
    -> bark_vend_big
}
{ tier >= 3:
    -> bark_vend_good
}
{shuffle:
- Standard-grade component dispensed. Functional within spec. #speaker:vending #line:bark_vend_win_001
- Salvage requisition cleared. Check housing seals before equipping. #speaker:vending #line:bark_vend_win_002
- Unstamped container. Contents match automated manifest. #speaker:vending #line:bark_vend_win_003
- Logistics acknowledges the scrip transfer. #speaker:vending #line:bark_vend_win_004
}
-> DONE

= bark_vend_good
{shuffle:
- Heavy-grade hardware cleared from lower hopper. #speaker:vending #line:bark_vend_win_005
- The solenoid clicks, and a reinforced housing drops softly into the tray. #speaker:stage #line:bark_vend_win_006
- High-tolerance assembly dispensed. Rare draw on this tier. #speaker:vending #line:bark_vend_win_007
- Optics bay flagged that voltage rating for your frame earlier. #speaker:telescreen #line:bark_vend_win_008
}
-> DONE

= bark_vend_big
{shuffle:
- That drop rate did not come from a random hopper. Someone seeded this slot. #speaker:k04 #line:bark_vend_win_009
- The pull lever glides back to neutral smoothly, as if powered from behind. #speaker:stage #line:bark_vend_win_010
- Supply algorithm override detected. High-tier prototype released. #speaker:vending #line:bark_vend_win_011
- Unscheduled prototype drop logged. Someone in Retention adjusted the odds. #speaker:telescreen #line:bark_vend_win_012
}
-> DONE

=== bark_vend_denied
{shuffle:
- Insufficient scrip balance. Transaction aborted. #speaker:vending #line:bark_vend_denied_001
- The lever locks in place. Try again after sector salvage. #speaker:vending #line:bark_vend_denied_002
- Credit deficit. Insert valid scrip tokens. #speaker:vending #line:bark_vend_denied_003
- Balance below minimum threshold. #speaker:vending #line:bark_vend_denied_004
}
-> DONE

// ---------------------------------------------------------------------------
// FIRST PICKUP OF EACH TIER (once per tier)
// ---------------------------------------------------------------------------
=== bark_tier_1
Standard-issue Ward hardware recovered. Serial plate intact. #speaker:telescreen #line:bark_tier_1_001
-> DONE

=== bark_tier_2
{ ambient_act() >= 2:
    Factory-fresh calibration stamp on supposedly scavenged street hardware. #speaker:k04 #line:bark_tier_2_001
    -> DONE
}
Field-modified equipment recovered. Solid weld tolerances. #speaker:telescreen #line:bark_tier_2_002
-> DONE

=== bark_tier_3
{ ambient_act() >= 2:
    The contraband crate carries an internal logistics tag: DROP FOR K-04 AT CORRIDOR B. #speaker:k04 #line:bark_tier_3_001
    -> DONE
}
Restricted Cell Seven contraband recovered. Handle with caution. #speaker:telescreen #line:bark_tier_3_002
-> DONE

=== bark_tier_4
{ ambient_act() >= 2:
    Custom-forged frame component. Fits my grip spec to the tenth of a millimetre. #speaker:k04 #line:bark_tier_4_001
    -> DONE
}
Experimental syndicate hardware recovered. Non-standard capacitor output. #speaker:telescreen #line:bark_tier_4_002
-> DONE

=== bark_tier_5
{ ambient_act() >= 3:
    Prototype-grade core. Everything from the socket geometry to the weight was built specifically for me. #speaker:k04 #line:bark_tier_5_001
    -> DONE
}
High-tier prototype hardware recovered. Three calibration sockets active. #speaker:telescreen #line:bark_tier_5_002
-> DONE

=== bark_tier_6
{ ambient_act() >= 3:
    Unindexed artifact. The casing flickers against my HUD scanner like uncompiled geometry. #speaker:k04 #line:bark_tier_6_001
    -> DONE
}
Unclassified hardware recovered. Absent from central Ward registry. #speaker:telescreen #line:bark_tier_6_002
-> DONE

// ---------------------------------------------------------------------------
// K-04'S OWN RARE OBSERVATIONS. Selected by ambient_act().
// ---------------------------------------------------------------------------
=== bark_k04
{ ambient_act():
- 1:
    -> bark_k04_1
- 2:
    -> bark_k04_2
- 3:
    -> bark_k04_3
- else:
    -> bark_k04_4
}

= bark_k04_1
{shuffle:
- Acid condensate again. Never lets up. #speaker:k04 #line:bark_k04_001
- Still no weather canopies anywhere in the lower wards. Strict ordinance. #speaker:k04 #line:bark_k04_002
- Seam on this coat has gone again. #speaker:k04 #line:bark_k04_003
- Every bulkhead hatch in this sector swings inward. Consistent design spec. #speaker:k04 #line:bark_k04_004
- Need to check the seals before the next shift. #speaker:k04 #line:bark_k04_005
}
-> DONE

= bark_k04_2
{shuffle:
- Three dead drones, three different alleys, exact same manufacturer batch hash. #speaker:k04 #line:bark_k04_006
- Look up at the sodium clouds. There is a faint rectilinear seam running west to east. #speaker:k04 #line:bark_k04_007
- Every vent shaft in this district is eighty centimetres wide. My pauldrons measure seventy-four. #speaker:k04 #line:bark_k04_008
- Bootprints in the corridor coolant lead toward the bulkhead, never away from it. #speaker:k04 #line:bark_k04_009
- Someone down here is tuning the supply drops to match my combat injuries. #speaker:k04 #line:bark_k04_010
}
-> DONE

= bark_k04_3
{shuffle:
- If I stop clearing rooms, the entire sector holds its breath waiting for an input. #speaker:k04 #line:bark_k04_011
- When I strike an insurgent, the spill looks less like blood and more like coolant foam. #speaker:k04 #line:bark_k04_012
- I am not hunting anyone. I am running a stress-test loop through painted corridors. #speaker:k04 #line:bark_k04_013
- My memories from before Block 4-K fail checksum when I try to recall a single face. #speaker:k04 #line:bark_k04_014
- Even my scars vanish when the hub restores my chassis. What am I actually fighting for. #speaker:k04 #line:bark_k04_015
}
-> DONE

= bark_k04_4
{shuffle:
- Shut down the condensers. #speaker:k04 #line:bark_k04_016
- Twelve yellow diagnostic boards waiting at the Spire gate. One of them bears my unit number. #speaker:k04 #line:bark_k04_017
- Whatever sits beyond the perimeter walls, it is time to step past them. #speaker:k04 #line:bark_k04_018
- I am tired of fighting inside a sealed box. #speaker:k04 #line:bark_k04_019
}
-> DONE

// ---------------------------------------------------------------------------
// SECTOR II (FOUNDRY & FERROFLUID) FIELD INTERCOM DISPATCHES
// ---------------------------------------------------------------------------
=== intercom_sector2_sodium
{shuffle:
- Intercom relay SN-04: Sodium Lightbox pressure vents cycling on automated schedule. Keep off the molten grates. #speaker:intercom #line:intercom_sector2_sodium_001
- Overhead flood-arrays at maximum sodium wattage—Monolith Arbiter holds the east crucible threshold. #speaker:intercom #line:intercom_sector2_sodium_002
- Thermal warning on channel two. Use heat-sink pylons before suit temperature crosses critical threshold. #speaker:intercom #line:intercom_sector2_sodium_003
- Open carrier leak from Lightbox rafters—emergency power loss at the infirmary. Switch to reserve cells. #speaker:intercom #line:intercom_sector2_sodium_004
}
-> DONE

=== intercom_sector2_ferrofluid
{shuffle:
- Intercom relay FF-05: Ferrofluid Forge magnetic surge tides rising along the lower sumps. Watch boot traction. #speaker:intercom #line:intercom_sector2_ferrofluid_001
- Twenty-eight-hertz coil resonance peaking across Bay Five. Copper-Oxide Prime draws loose alloy straight inward. #speaker:intercom #line:intercom_sector2_ferrofluid_002
- Ferrofluid Hound packs staging along the flooded catwalks. Break magnetic lock before the tide crests. #speaker:intercom #line:intercom_sector2_ferrofluid_003
- Carrier bleed on the Forge trunk—every armor plate sheared off Copper-Oxide Prime carries K-series pour stamps. #speaker:intercom #line:intercom_sector2_ferrofluid_004
}
-> DONE

=== intercom_sector2_amber
{shuffle:
- Intercom relay AD-06: Amber Dew condensate viscosity rising across floor plates. Expect heavy drag on evasive rolls. #speaker:intercom #line:intercom_sector2_amber_001
- Thermal-magnetic resonance spiking through the upper condenser manifolds. Hold near amber baffle pylons to bleed heat. #speaker:intercom #line:intercom_sector2_amber_002
- Acoustic sensors inside Amber Dew track bootstep cadence through the fog. Watch Amber Manifold along the high grate. #speaker:intercom #line:intercom_sector2_amber_003
- Unindexed relay whisper—all three Foundry wings pipe condensate back into the exact same central tank. #speaker:intercom #line:intercom_sector2_amber_004
}
-> DONE

=== intercom_sector2_leviathan
{shuffle:
- Priority Foundry alert: Cobalt Leviathan unlatched on the upper crucible rail. Expect twin phase-shift barriers at sixty-six and thirty-three percent integrity. #speaker:intercom #line:intercom_sector2_leviathan_001
- Magnetic vortex and sodium beam emitters spinning up across the capstone floor. Clear the arc sweep cones. #speaker:intercom #line:intercom_sector2_leviathan_002
- Retention telemetry locked onto the Cobalt Leviathan arena—do not stall inside the rail barrage lanes. #speaker:intercom #line:intercom_sector2_leviathan_003
}
-> DONE
