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
- They stepped out just as I came over the line. Just as my foot came down. #speaker:k04 #line:bark_wake_008
- Eleven of them. All eleven shouted the same thing, and it was the ward siren warning. #speaker:k04 #line:bark_wake_009
- Hostile threat index calibrated at four point zero. #speaker:telescreen #line:bark_wake_010
- Is this channel four? Get off it. Keep the squad back till he's round the corner. #speaker:intercom #line:bark_wake_011
- Wait. Not yet, he's looking the other way. All right. Let them go. #speaker:intercom #line:bark_wake_012
- They had been standing in the dark, quite still, until you came close. #speaker:stage #line:bark_wake_013
- Insurgent resistance window scheduled between junction lights two and three. #speaker:telescreen #line:bark_wake_014
}
-> DONE

= bark_wake_3
{shuffle:
- Mind your spacing. You at the front, stay where we can see you. #speaker:intercom #line:bark_wake_015
- Send the C lot. Not B, he's had a look at their numbers already. #speaker:intercom #line:bark_wake_016
- Hostile squad active. Delay charge by zero point four seconds. Now. #speaker:telescreen #line:bark_wake_017
- Same order as yesterday. The one on the left still limps. #speaker:k04 #line:bark_wake_018
- Cohort C, hostility parameters locked. Cohort C, maintain aggression baseline. #speaker:telescreen #line:bark_wake_019
- Encounter cycle {1 + deaths + kills % 7} initialized. #speaker:telescreen #line:bark_wake_020
- They come out like the figures on a clock. #speaker:k04 #line:bark_wake_021
}
-> DONE

= bark_wake_4
{shuffle:
- They raise their weapons, then glance down at the yellow boards clipped to their belts. #speaker:stage #line:bark_wake_022
- They look up. Nobody seems surprised, and they seem the least surprised of all. #speaker:stage #line:bark_wake_023
- [HOSTILE COHORT: PROVISIONED] #speaker:telescreen #line:bark_wake_024
- They're in place. Somebody tell the one at the back to do up his boot. #speaker:intercom #line:bark_wake_025
- Between two shouts it goes completely quiet. Somebody coughs, and they carry on. #speaker:stage #line:bark_wake_026
- Spread out a bit, please. We can't see the ones behind. #speaker:intercom #line:bark_wake_027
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
- Five the same. Not one of them tried to step aside. #speaker:k04 #line:bark_streak_010
- There he goes. I had the swing written down before he'd started it. #speaker:intercom #line:bark_streak_011
- Confirmed kills: {kills}. Total matches morning allocation estimate. #speaker:telescreen #line:bark_streak_012
- Strike rhythm within zero point two seconds of projection. #speaker:telescreen #line:bark_streak_013
- Positive feedback chime queued. #speaker:telescreen #line:bark_streak_014
- Three seconds, that took. So did the last one. So did the one before. #speaker:k04 #line:bark_streak_015
}
-> DONE

= bark_streak_3
{shuffle:
- That was a good one. Did you get it? #speaker:intercom #line:bark_streak_016
- That's fine. Give him a minute before the next lot. #speaker:intercom #line:bark_streak_017
- Engagement spike archived for Retention calibration. #speaker:telescreen #line:bark_streak_018
- [ENGAGEMENT TELEMETRY: NOMINAL] #speaker:telescreen #line:bark_streak_019
- They fell in a neat row. Somebody had spaced them out for me. #speaker:k04 #line:bark_streak_020
- Leave that one out. He wasn't supposed to manage that. #speaker:intercom #line:bark_streak_021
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
- He's still awake in there. Go back a bit, and don't talk so loud. #speaker:intercom #line:bark_player_death_007
- Merchant-09 notified of chassis reset. Supply inventory updating. #speaker:telescreen #line:bark_player_death_008
- Put it all back where it was. Mind his arm. #speaker:intercom #line:bark_player_death_009
- That's {deaths + 1} now. Everybody back to the start of the corridor, please. #speaker:intercom #line:bark_player_death_010
- The one who got me knew which side I don't see on. I hadn't told anybody that. #speaker:k04 #line:bark_player_death_011
- The lamps go down together, all along the street, as if somebody had asked them to. #speaker:stage #line:bark_player_death_012
}
-> DONE

= bark_death_3
{shuffle:
- Stop, stop. Everybody stop. What was the last thing he remembers? #speaker:intercom #line:bark_player_death_013
- Hose the floor down. And be quick, he comes round faster every time. #speaker:intercom #line:bark_player_death_014
- [CONTINUITY: SUBJECT STATE RESTORED] #speaker:telescreen #line:bark_player_death_015
- My seals are dry again. There isn't even mud on the boots. #speaker:k04 #line:bark_player_death_016
- Reboot complete. Neural memory continuity reports zero drift. #speaker:telescreen #line:bark_player_death_017
- From the first door again. And be a bit kinder with him this time. #speaker:intercom #line:bark_player_death_018
}
-> DONE

= bark_death_4
{shuffle:
- Nobody runs in with a stretcher. The corridor waits until you feel like getting up. #speaker:stage #line:bark_player_death_019
- The squads stand quite still until your visor clears. One of them has sat down. #speaker:stage #line:bark_player_death_020
- Termination {deaths}: buffered and discarded. #speaker:telescreen #line:bark_player_death_021
- Your eyes close, and somewhere below the deck a cold drawer slides open. #speaker:stage #line:bark_player_death_022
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
- That's gone dark. Try the one above. Which one's above? Does anybody know? #speaker:intercom #line:bark_camera_005
- Sensor post shattered. Identical replacement unit already queued in adjacent locker. #speaker:telescreen #line:bark_camera_006
- The red light goes out. Behind an intercom, somebody lets out a slow breath. #speaker:stage #line:bark_camera_007
- That broke easily. Funny, they're all hung just where my swing ends. #speaker:k04 #line:bark_camera_008
- We've lost him in four. No, I can't see him either. Ring upstairs. #speaker:intercom #line:bark_camera_009
}
-> DONE

= bark_camera_3
{shuffle:
- Friction anomaly logged. Subject actively breaking telemetry relays. #speaker:telescreen #line:bark_camera_010
- They hung that one to follow your shoulder. It took them all afternoon. #speaker:intercom #line:bark_camera_011
- Coverage gap in sector ceiling. Retention team flagging the blind spot. #speaker:telescreen #line:bark_camera_012
- When the glass has stopped falling you can hear a small fan, running behind the plaster. #speaker:stage #line:bark_camera_013
- Good. Do another one. I'd like to see what they do. #speaker:intercom #line:bark_camera_014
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
- Down the corridor, nobody comes any closer until you take a step. #speaker:stage #line:bark_still_006
- Why's he stopped? Is he all right? Somebody check he's all right. #speaker:intercom #line:bark_still_007
- Ten seconds go by. The rain falls exactly as it did ten seconds ago. #speaker:stage #line:bark_still_008
- Hold on. He's just standing there. Has anybody been told what we do if he just stands there? #speaker:intercom #line:bark_still_009
- Only your breath moves. Even the drip from the pipe seems to be waiting. #speaker:stage #line:bark_still_010
}
-> DONE

= bark_still_3
{shuffle:
- Behind the wall somebody is whispering, and somebody else says hush. #speaker:stage #line:bark_still_011
- He isn't moving. Leave him a minute. I'd stand still too. #speaker:intercom #line:bark_still_012
- [SUBJECT INERTIA DETECTED: SYSTEM HOLDING] #speaker:telescreen #line:bark_still_013
- Unscheduled stillness breaks the Retention curve. Resume patrol immediately. #speaker:telescreen #line:bark_still_014
- Come on, K. Please. There's a whole corridor of people with their arms up. #speaker:intercom #line:bark_still_015
- The water has gone quite still around your boots. #speaker:stage #line:bark_still_016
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
- They'd all turned round before I got the door open. #speaker:k04 #line:bark_scene_hub_005
- The linoleum is worn in the same place every four tiles. #speaker:stage #line:bark_scene_hub_006
- Staging Bay 04: all stations operational and awaiting your transit. #speaker:telescreen #line:bark_scene_hub_007
- Behind the locked door there is no sound at all, not even a pipe. #speaker:stage #line:bark_scene_hub_008
}
-> DONE

= bark_scene_hub_3
{shuffle:
- Nobody looks at you until you are close enough to touch. #speaker:stage #line:bark_scene_hub_009
- The vending machine hums one flat note. Nothing else in the building hums it. #speaker:stage #line:bark_scene_hub_010
- Staging Bay 04. Shift rotation begins in ten minutes. The clock has said ten minutes for three days. #speaker:telescreen #line:bark_scene_hub_011
- Nobody ever sits on the third seat. There isn't any dust on it, either. #speaker:k04 #line:bark_scene_hub_012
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
- Those upstairs windows are painted on. It's sheet metal. There's no glass. #speaker:k04 #line:bark_scene_tenement_005
- Washing hangs across the alley, all the same grey shirt. There is a wind, and none of it moves. #speaker:stage #line:bark_scene_tenement_006
- Tenement Row: sector facade stable. Patrol corridor cleared. #speaker:telescreen #line:bark_scene_tenement_007
- Three blocks north, two lefts, and here's the same rusty stairwell. I know that rust. #speaker:k04 #line:bark_scene_tenement_008
}
-> DONE

= bark_scene_tenement_3
{shuffle:
- A stairwell goes up to a steel door. You knock, and it sounds like knocking on a mattress. #speaker:stage #line:bark_scene_tenement_009
- Tenement Row, deployment cycle {deaths + 1}. #speaker:telescreen #line:bark_scene_tenement_010
- There are small chalk crosses under the puddles, one on every corner. #speaker:stage #line:bark_scene_tenement_011
- They shout my number before they've seen my face. #speaker:k04 #line:bark_scene_tenement_012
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
- The furnace is bright orange. I held my hand out to it, and it's cold. #speaker:k04 #line:bark_scene_foundry_005
- An ore cart goes past by itself. The ore is hollow, and somebody has written RAW IRON on it. #speaker:stage #line:bark_scene_foundry_006
- Steam comes off the slag. It doesn't smell of anything. #speaker:stage #line:bark_scene_foundry_007
- Foundry Vaults: ambient light levels nominal. Thermal output regulated. #speaker:telescreen #line:bark_scene_foundry_008
}
-> DONE

= bark_scene_foundry_3
{shuffle:
- The forge is painted, and so are the bricks. The catwalk rings hollow. #speaker:stage #line:bark_scene_foundry_009
- A press goes up and down on nothing. It has been doing that for a long time. #speaker:stage #line:bark_scene_foundry_010
- Foundry Vaults, cycle {deaths + 1}. Condensation discharge routed to west flank. #speaker:telescreen #line:bark_scene_foundry_011
- You can hear hammering. The bay is empty, and the hammering comes out of a speaker. #speaker:stage #line:bark_scene_foundry_012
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
- It opened as the last one fell. Not after. As. #speaker:k04 #line:bark_exit_005
- That's the hatch open. You can let him go, we've seen enough. #speaker:intercom #line:bark_exit_006
- Sector cleared. Please keep eyes forward; ceiling maintenance hatches are open. #speaker:telescreen #line:bark_exit_007
- A door slides open in a wall that had no door in it ten seconds ago. #speaker:stage #line:bark_exit_008
}
-> DONE

= bark_exit_3
{shuffle:
- The way out is open. The corridor behind it looks just like this one. #speaker:stage #line:bark_exit_009
- You can switch this bit off. No, wait, wait, he's still in the doorway. #speaker:intercom #line:bark_exit_010
- [TRANSIT NODE: PROVISIONED] #speaker:telescreen #line:bark_exit_011
- The door opens. Behind you, somebody has already started to sweep up. #speaker:stage #line:bark_exit_012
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
- It is a heavy one. We are sorry. It is mostly sand. #speaker:vending #line:bark_vend_brick_004
- You have drawn a weight. The weight is correct. It does not do anything else. #speaker:vending #line:bark_vend_brick_005
- This unit apologises for the brick, and for the noise. #speaker:vending #line:bark_vend_brick_006
- A brick. It's hollow. Somebody went to the trouble of loading that. #speaker:k04 #line:bark_vend_brick_007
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
- Your item is a standard one. It works. #speaker:vending #line:bark_vend_win_001
- That is yours now. Please look at the seals before you wear it. #speaker:vending #line:bark_vend_win_002
- There is no stamp on the box. What is inside is what it says. #speaker:vending #line:bark_vend_win_003
- Thank you. Your scrip has been received. #speaker:vending #line:bark_vend_win_004
}
-> DONE

= bark_vend_good
{shuffle:
- This is a heavy one. Please use both hands. #speaker:vending #line:bark_vend_win_005
- Something clicks, and a solid housing drops softly into the tray. #speaker:stage #line:bark_vend_win_006
- A good one. This slot does not often give those. #speaker:vending #line:bark_vend_win_007
- Optics bay flagged that voltage rating for your frame earlier. #speaker:telescreen #line:bark_vend_win_008
}
-> DONE

= bark_vend_big
{shuffle:
- That wasn't luck. Somebody put that in for me. #speaker:k04 #line:bark_vend_win_009
- The lever goes back up by itself, gently, as if somebody behind it had hold of the other end. #speaker:stage #line:bark_vend_win_010
- This item was not on the list. Please have it anyway. #speaker:vending #line:bark_vend_win_011
- Unscheduled prototype drop logged. Someone in Retention adjusted the odds. #speaker:telescreen #line:bark_vend_win_012
}
-> DONE

=== bark_vend_denied
{shuffle:
- That is not quite enough scrip. Nothing has been taken. #speaker:vending #line:bark_vend_denied_001
- The lever stays where it is. Please come back after your next shift. #speaker:vending #line:bark_vend_denied_002
- You are a little short. This slot takes scrip only. #speaker:vending #line:bark_vend_denied_003
- Not enough yet. Your place will be kept. #speaker:vending #line:bark_vend_denied_004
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
    They found this in a gutter, they said. It's still got the factory stamp on, and it's clean. #speaker:k04 #line:bark_tier_2_001
    -> DONE
}
Field-modified equipment recovered. Solid weld tolerances. #speaker:telescreen #line:bark_tier_2_002
-> DONE

=== bark_tier_3
{ ambient_act() >= 2:
    There's a tag on this crate. DROP FOR K-04 AT CORRIDOR B. This is corridor B. #speaker:k04 #line:bark_tier_3_001
    -> DONE
}
Restricted Cell Seven contraband recovered. Handle with caution. #speaker:telescreen #line:bark_tier_3_002
-> DONE

=== bark_tier_4
{ ambient_act() >= 2:
    Somebody made this by hand. It fits my grip. I've never been measured for a grip. #speaker:k04 #line:bark_tier_4_001
    -> DONE
}
Experimental syndicate hardware recovered. Non-standard capacitor output. #speaker:telescreen #line:bark_tier_4_002
-> DONE

=== bark_tier_5
{ ambient_act() >= 3:
    The weight's right. The balance is right. Somebody made this for me and nobody else. #speaker:k04 #line:bark_tier_5_001
    -> DONE
}
High-tier prototype hardware recovered. Three calibration sockets active. #speaker:telescreen #line:bark_tier_5_002
-> DONE

=== bark_tier_6
{ ambient_act() >= 3:
    I can't tell what this is. When I look straight at it, it isn't quite there. #speaker:k04 #line:bark_tier_6_001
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
- Still raining. It's got into my left glove. #speaker:k04 #line:bark_k04_001
- Not one awning in the whole ward. You'd think somebody would have put up an awning. #speaker:k04 #line:bark_k04_002
- The seam's gone again. I only sewed it on Tuesday. #speaker:k04 #line:bark_k04_003
- The doors down here all open inward. I keep walking into them. #speaker:k04 #line:bark_k04_004
- I ought to see to these seals. I said that last shift. #speaker:k04 #line:bark_k04_005
}
-> DONE

= bark_k04_2
{shuffle:
- Three dead drones, three alleys, and they've all got the same number on. #speaker:k04 #line:bark_k04_006
- There's a seam in the clouds. It's quite straight. It goes from west to east. #speaker:k04 #line:bark_k04_007
- The vents are all eighty wide. I'm seventy-four across the shoulders. That's kind of somebody. #speaker:k04 #line:bark_k04_008
- There are bootprints going up to the door. There aren't any coming back. #speaker:k04 #line:bark_k04_009
- I hurt my knee, and the next box had a knee brace in it. I hadn't told anyone. #speaker:k04 #line:bark_k04_010
}
-> DONE

= bark_k04_3
{shuffle:
- If I stop, they all stop. I can hear them waiting for me. #speaker:k04 #line:bark_k04_011
- That isn't blood. It's foam. It comes off with a thumb. #speaker:k04 #line:bark_k04_012
- I'm not hunting anybody. I'm just walking down a painted corridor, over and over. #speaker:k04 #line:bark_k04_013
- I try to think of one face from before 4-K. I get as far as the coat. #speaker:k04 #line:bark_k04_014
- I had a scar on this hand. It's gone again. I'd got used to it. #speaker:k04 #line:bark_k04_015
}
-> DONE

= bark_k04_4
{shuffle:
- Somebody turn the rain off. #speaker:k04 #line:bark_k04_016
- Twelve yellow boards by the Spire gate. One of them's got my number on it. #speaker:k04 #line:bark_k04_017
- I don't know what's outside the wall. I'd like to go and look. #speaker:k04 #line:bark_k04_018
- I'm tired. I'd like to be somewhere with a window. #speaker:k04 #line:bark_k04_019
}
-> DONE

// ---------------------------------------------------------------------------
// SECTOR II (FOUNDRY & FERROFLUID) FIELD INTERCOM DISPATCHES
// ---------------------------------------------------------------------------
=== intercom_sector2_sodium
{shuffle:
- Sodium Lightbox here. The vents go off on a timer, so count them. And keep off the grates, they'll have your soles. #speaker:intercom #line:intercom_sector2_sodium_001
- The lamps are all up full. If you're going by the east crucible, the Monolith Arbiter's standing in the doorway. #speaker:intercom #line:intercom_sector2_sodium_002
- You're running hot, whoever that is on two. Get behind a heat-sink pylon and stay there a minute. #speaker:intercom #line:intercom_sector2_sodium_003
- Is this still open? The infirmary's gone dark. Put them on the spare cells, quick, and don't tell me why. #speaker:intercom #line:intercom_sector2_sodium_004
}
-> DONE

=== intercom_sector2_ferrofluid
{shuffle:
- Ferrofluid Forge here. The tide's coming up in the lower sumps. Watch your feet, it pulls. #speaker:intercom #line:intercom_sector2_ferrofluid_001
- Can you feel that in your teeth? That's Bay Five. Copper-Oxide Prime drags in anything loose, so tie things down. #speaker:intercom #line:intercom_sector2_ferrofluid_002
- There are Hounds on the wet catwalks, a whole pack. If you're stuck to the floor, get loose before the tide's up. #speaker:intercom #line:intercom_sector2_ferrofluid_003
- Somebody sweep up after Copper-Oxide Prime. All that plate that came off it, it's got K stamped on the back. #speaker:intercom #line:intercom_sector2_ferrofluid_004
}
-> DONE

=== intercom_sector2_amber
{shuffle:
- Amber Dew here. It's thick on the floor today, like treacle. Don't count on a roll getting you far. #speaker:intercom #line:intercom_sector2_amber_001
- It's getting hot up by the condensers. If you start to cook, stand by an amber pylon till it passes. #speaker:intercom #line:intercom_sector2_amber_002
- It's listening for boots, in the fog. Walk softly. The Amber Manifold's up along the high grate. #speaker:intercom #line:intercom_sector2_amber_003
- I followed the pipes, on my break. All three wings run back into the one tank. Did you know that? #speaker:intercom #line:intercom_sector2_amber_004
}
-> DONE

=== intercom_sector2_leviathan
{shuffle:
- This is for whoever's upstairs. The Cobalt Leviathan's loose on the top rail. It puts a barrier up at sixty-six percent, and again at thirty-three. #speaker:intercom #line:intercom_sector2_leviathan_001
- It's pulling, and it's got the beams going. When they sweep round, don't be standing there. #speaker:intercom #line:intercom_sector2_leviathan_002
- They're all watching this one. Don't stop on the rails, whatever you do. It fires straight down them. #speaker:intercom #line:intercom_sector2_leviathan_003
}
-> DONE
