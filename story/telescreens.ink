// ============================================================================
// COLLEX // telescreens.ink
// Reactive one-liners: telescreen chyrons, intercom murmurs and K-04's own
// rare thoughts. Each trigger is a knot named bark_<trigger>; the game sets the
// mirrors (see globals.ink) and visits the knot. A bark knot prints one line
// (sometimes a pair) and ends in DONE. Lines are chosen by act(), so the same
// trigger gets stranger as the story goes on.
// ============================================================================

// ---------------------------------------------------------------------------
// PACK WAKE: a group of enemies notices K-04.
// ---------------------------------------------------------------------------
=== bark_wake
{ act():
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
- Approved uprising detected. Please remain calm and in frame. #speaker:telescreen #line:bark_wake_001
- Dissenters have assembled at their own expense. #speaker:telescreen #line:bark_wake_002
- The Needle is advised that resistance is scheduled. #speaker:telescreen #line:bark_wake_003
- A crowd forms. Crowds are good for the community. #speaker:telescreen #line:bark_wake_004
- Unscripted Dissenters report for duty. #speaker:telescreen #line:bark_wake_005
- Local unrest has been cleared with the relevant authorities. #speaker:telescreen #line:bark_wake_006
- Reminder: all hostilities carry a nominal fee. #speaker:telescreen #line:bark_wake_007
}
-> DONE

= bark_wake_2
{shuffle:
- They arrived exactly when the corridor ended. Funny. #speaker:k04 #line:bark_wake_008
- Eleven of them. The doorway holds twelve. #speaker:k04 #line:bark_wake_009
- Dissenters detected. Dissent was rated at four out of ten. #speaker:telescreen #line:bark_wake_010
- Please do not notice how rehearsed they are. #speaker:intercom #line:bark_wake_011
- Hold. Hold. Hold. And, go. #speaker:intercom #line:bark_wake_012
- The pack was already awake. It waited for you to look. #speaker:stage #line:bark_wake_013
- Resistance is scheduled between the second and third light. #speaker:telescreen #line:bark_wake_014
}
-> DONE

= bark_wake_3
{shuffle:
- Places. Places. Somebody mark the floor. #speaker:intercom #line:bark_wake_015
- Cue the extras. Cue the extras. Not those extras. #speaker:intercom #line:bark_wake_016
- Enter stage left, angry. Not yet. Now. #speaker:telescreen #line:bark_wake_017
- They wake in the same order as last time. Observe their hands. #speaker:k04 #line:bark_wake_018
- Group C, you are hostile. Group C, you have always been hostile. #speaker:telescreen #line:bark_wake_019
- Pack wake, take {1 + deaths + kills % 7}. #speaker:telescreen #line:bark_wake_020
- Everyone is paid to arrive angry. #speaker:k04 #line:bark_wake_021
}
-> DONE

= bark_wake_4
{shuffle:
- They look at you, and then at the clipboards in their hands. #speaker:stage #line:bark_wake_022
- The pack wakes. Nobody is surprised, least of all the pack. #speaker:stage #line:bark_wake_023
- [HOSTILE: PROVISIONED] #speaker:telescreen #line:bark_wake_024
- Hostile extras: standing by. #speaker:intercom #line:bark_wake_025
- A pause long enough to be called a beat. Then a second one. #speaker:stage #line:bark_wake_026
- Please be hostile in a way that is easy to cut. #speaker:intercom #line:bark_wake_027
}
-> DONE

// ---------------------------------------------------------------------------
// KILL STREAK: `streak` kills inside the streak window (director: 5 kills in 180 steps).
// ---------------------------------------------------------------------------
=== bark_streak
{ act():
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
- Rating up. The Needle is trending. #speaker:telescreen #line:bark_streak_001
- Efficiency noted. Efficiency is rewarded with more efficiency. #speaker:telescreen #line:bark_streak_002
- A stylish sequence. Viewers at home are pleased. #speaker:telescreen #line:bark_streak_003
- Excellent pacing, Unit. Please do it again immediately. #speaker:telescreen #line:bark_streak_004
- Compliance climbing. A small ham sandwich has been set aside for you. #speaker:telescreen #line:bark_streak_005
- Five in three. You are within the margin of delight. #speaker:telescreen #line:bark_streak_006
}
-> DONE

= bark_streak_big
{shuffle:
- Twelve in one breath. Legal has been told. #speaker:telescreen #line:bark_streak_007
- That is a record. It will be a record again tomorrow. #speaker:telescreen #line:bark_streak_008
- The floor is now a feature. Thank you for the feature. #speaker:telescreen #line:bark_streak_009
}
-> DONE

= bark_streak_2
{ streak >= 12:
    -> bark_streak_big
}
{shuffle:
- Nobody fell the wrong way. Nobody ever does. #speaker:k04 #line:bark_streak_010
- Good rhythm. It is your rhythm. They are using your rhythm. #speaker:intercom #line:bark_streak_011
- Kill count is {kills}. The count was agreed in advance. #speaker:telescreen #line:bark_streak_012
- You are exactly on the beat. Please do not look at the beat. #speaker:telescreen #line:bark_streak_013
- Applause is available. Applause has been provided. #speaker:telescreen #line:bark_streak_014
- That sequence took 3.1 seconds. It was budgeted for 3.1. #speaker:k04 #line:bark_streak_015
}
-> DONE

= bark_streak_3
{shuffle:
- Good take. #speaker:intercom #line:bark_streak_016
- Good take. Hold for the next. #speaker:intercom #line:bark_streak_017
- That streak is a gift to the editors. #speaker:telescreen #line:bark_streak_018
- [AUDIENCE RETENTION: HOLDING] #speaker:telescreen #line:bark_streak_019
- They fall in a nice line. Someone arranged them. #speaker:k04 #line:bark_streak_020
- Strike that. Print that. Strike that. #speaker:intercom #line:bark_streak_021
}
-> DONE

// ---------------------------------------------------------------------------
// PLAYER DEATH
// ---------------------------------------------------------------------------
=== bark_player_death
{ deaths <= 1:
    -> bark_death_first
}
{ act():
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
The Needle has been returned to inventory. Please wait. #speaker:telescreen #line:bark_player_death_001
-> DONE

= bark_death_1
{shuffle:
- The Needle has been returned to inventory. Please wait. #speaker:telescreen #line:bark_player_death_002
- Unit K-04 is unavailable. Please enjoy the rain. #speaker:telescreen #line:bark_player_death_003
- A short intermission. Concessions are open. #speaker:telescreen #line:bark_player_death_004
- This is not the end of the program. It is a pause for balance. #speaker:telescreen #line:bark_player_death_005
- Death number {deaths}. The count is for our records, not your comfort. #speaker:telescreen #line:bark_player_death_006
}
-> DONE

= bark_death_2
{shuffle:
- You did not die. You were cut. #speaker:intercom #line:bark_player_death_007
- Merchant-09 has been told. Merchant-09 is already restocking. #speaker:telescreen #line:bark_player_death_008
- Reloading the room. Please hold your position. #speaker:intercom #line:bark_player_death_009
- Take {deaths + 1}. Same blocking. Try to fall the other way. #speaker:intercom #line:bark_player_death_010
- The boss that beat you has been briefed on how. #speaker:k04 #line:bark_player_death_011
- Unit K-04 is unavailable, and so, briefly, is the sky. #speaker:stage #line:bark_player_death_012
}
-> DONE

= bark_death_3
{shuffle:
- Cut. Reset. Does anyone have the number of the last take? #speaker:intercom #line:bark_player_death_013
- Somebody wipe the floor. Somebody wipe him. #speaker:intercom #line:bark_player_death_014
- [CONTINUITY: SUBJECT RESETTING] #speaker:telescreen #line:bark_player_death_015
- The water in your lungs is reused water. #speaker:stage #line:bark_player_death_016
- He gets up. They always say he gets up. #speaker:telescreen #line:bark_player_death_017
- Again, from the doorway. We have it on the schedule. #speaker:intercom #line:bark_player_death_018
}
-> DONE

= bark_death_4
{shuffle:
- Nobody claps. It would be rude to clap. #speaker:stage #line:bark_player_death_019
- They wait for you to rise. They are very patient with you. #speaker:stage #line:bark_player_death_020
- Death {deaths}: tolerated. #speaker:telescreen #line:bark_player_death_021
- You close your eyes. Somewhere, a technician opens a drawer. #speaker:stage #line:bark_player_death_022
}
-> DONE

// ---------------------------------------------------------------------------
// OVERHEAD CAMERA DESTROYED (a propBreak of kind camera)
// ---------------------------------------------------------------------------
=== bark_camera
{ act():
- 1:
    -> bark_camera_1
- 2:
    -> bark_camera_2
- else:
    -> bark_camera_3
}

= bark_camera_1
{shuffle:
- Surveillance fixture damaged. Surveillance is a community service. #speaker:telescreen #line:bark_camera_001
- A security device has been lost. The device had a family. #speaker:telescreen #line:bark_camera_002
- Please do not shoot the lamps. The lamps are insured. #speaker:telescreen #line:bark_camera_003
- Thank you for reporting that. We were not looking. #speaker:telescreen #line:bark_camera_004
}
-> DONE

= bark_camera_2
{shuffle:
- Camera down. Cut to B-camera. Cut to B-camera. Where is B-camera. #speaker:intercom #line:bark_camera_005
- A friend has been lost. A friend will be replaced by lunch. #speaker:telescreen #line:bark_camera_006
- The little red light goes out. Someone in a booth sighs. #speaker:stage #line:bark_camera_007
- You hit it dead centre. They aim cameras high just for you. #speaker:k04 #line:bark_camera_008
- That one was not on my shot list. It will now be. #speaker:intercom #line:bark_camera_009
}
-> DONE

= bark_camera_3
{shuffle:
- Friction logged. Friction is a number we like. #speaker:telescreen #line:bark_camera_010
- The fixture was hung at your shoulder height. Thank you for noticing. #speaker:intercom #line:bark_camera_011
- A hole in the coverage. Someone is going to get a note about it. #speaker:telescreen #line:bark_camera_012
- There is a quiet after the glass falls. In it, you can hear the booth. #speaker:stage #line:bark_camera_013
- Good. Break another. #speaker:intercom #line:bark_camera_014
}
-> DONE

// ---------------------------------------------------------------------------
// STANDING STILL TOO LONG (still_secs >= 10)
// ---------------------------------------------------------------------------
=== bark_still
{ act():
- 1:
    -> bark_still_1
- 2:
    -> bark_still_2
- else:
    -> bark_still_3
}

= bark_still_1
{shuffle:
- Is something wrong, Unit? The rain is still on. #speaker:telescreen #line:bark_still_001
- Please proceed to the next marked area. #speaker:telescreen #line:bark_still_002
- Dissenters do not defeat themselves. #speaker:telescreen #line:bark_still_003
- Stillness detected. This is a free sample of stillness. #speaker:telescreen #line:bark_still_004
- Please do not stand under the sign. It is a very old sign. #speaker:telescreen #line:bark_still_005
}
-> DONE

= bark_still_2
{shuffle:
- They check their watches. Not their own. #speaker:stage #line:bark_still_006
- Why are you not moving, K. We have a window. #speaker:intercom #line:bark_still_007
- Nine seconds. Ten. The extras begin to shift their weight. #speaker:stage #line:bark_still_008
- Hold. Hold. He is holding. Is he supposed to hold? #speaker:intercom #line:bark_still_009
- Your breath is the only thing that moves. The rain goes on, but politely. #speaker:stage #line:bark_still_010
}
-> DONE

= bark_still_3
{shuffle:
- Nervous coughing from the walls. #speaker:stage #line:bark_still_011
- Somebody check the transmitter. He has stopped. #speaker:intercom #line:bark_still_012
- [SUBJECT IS NOT ACTING] #speaker:telescreen #line:bark_still_013
- Stillness is unscripted. Stillness is expensive. #speaker:telescreen #line:bark_still_014
- Whatever you do next, make it quick. We are over. #speaker:intercom #line:bark_still_015
- Water pools around your boots and no one comes to wipe it. #speaker:stage #line:bark_still_016
}
-> DONE

// ---------------------------------------------------------------------------
// ENTERING A SCENE
// ---------------------------------------------------------------------------
=== bark_scene_hub
{ act():
- 1:
    -> bark_scene_hub_1
- 2:
    -> bark_scene_hub_2
- else:
    -> bark_scene_hub_3
}

= bark_scene_hub_1
{shuffle:
- Welcome back to Greenroom-04. Please wipe your boots. #speaker:telescreen #line:bark_scene_hub_001
- Coffee is lukewarm. Coffee has always been lukewarm. #speaker:telescreen #line:bark_scene_hub_002
- The breakroom thanks you for your service. #speaker:telescreen #line:bark_scene_hub_003
- Actors between scenes are asked to keep their voices down. #speaker:telescreen #line:bark_scene_hub_004
}
-> DONE

= bark_scene_hub_2
{shuffle:
- Everyone in the room is very casual about seeing you. #speaker:k04 #line:bark_scene_hub_005
- The linoleum is wet in a pattern. You have walked this pattern before. #speaker:stage #line:bark_scene_hub_006
- Greenroom-04: a room where everyone waits to be needed. #speaker:telescreen #line:bark_scene_hub_007
- Somebody laughs a half second late. #speaker:stage #line:bark_scene_hub_008
}
-> DONE

= bark_scene_hub_3
{shuffle:
- They keep their backs to you. They know where you are. #speaker:stage #line:bark_scene_hub_009
- The vending machine hums a note that is exactly in tune with nothing. #speaker:stage #line:bark_scene_hub_010
- Greenroom-04. Lunch is served in ten minutes. Lunch has been served in ten minutes for a long time. #speaker:telescreen #line:bark_scene_hub_011
- Nobody here sits on the third chair. It has the least dust. #speaker:k04 #line:bark_scene_hub_012
}
-> DONE

=== bark_scene_tenement
{ act():
- 1:
    -> bark_scene_tenement_1
- 2:
    -> bark_scene_tenement_2
- else:
    -> bark_scene_tenement_3
}

= bark_scene_tenement_1
{shuffle:
- Tenement Row: a heritage district. Please do not touch the heritage. #speaker:telescreen #line:bark_scene_tenement_001
- Residents of Tenement Row have been relocated for their safety. #speaker:telescreen #line:bark_scene_tenement_002
- The slums are a beloved part of our city, especially from above. #speaker:telescreen #line:bark_scene_tenement_003
- Mind the puddles. Every puddle is at least ankle deep. #speaker:telescreen #line:bark_scene_tenement_004
}
-> DONE

= bark_scene_tenement_2
{shuffle:
- The windows here are painted on. Someone repainted this one last night. #speaker:k04 #line:bark_scene_tenement_005
- Washing lines hang over the alley with no washing on them. #speaker:stage #line:bark_scene_tenement_006
- Tenement Row: a place where the flats are real. The people are for the camera. #speaker:telescreen #line:bark_scene_tenement_007
- Count the doorways. Count them again. The number changed. #speaker:stage #line:bark_scene_tenement_008
}
-> DONE

= bark_scene_tenement_3
{shuffle:
- A painted staircase leads to a painted door. The door has a handle. The handle works. #speaker:stage #line:bark_scene_tenement_009
- Tenement Row, take {deaths + 1}. #speaker:telescreen #line:bark_scene_tenement_010
- Chalk marks on the cobbles are not graffiti. #speaker:stage #line:bark_scene_tenement_011
- The extras here know your name and will not say it. #speaker:k04 #line:bark_scene_tenement_012
}
-> DONE

=== bark_scene_foundry
{ act():
- 1:
    -> bark_scene_foundry_1
- 2:
    -> bark_scene_foundry_2
- else:
    -> bark_scene_foundry_3
}

= bark_scene_foundry_1
{shuffle:
- The Foundry Vaults are open for business. Business is hot. #speaker:telescreen #line:bark_scene_foundry_001
- Heavy industry has never looked so welcoming. #speaker:telescreen #line:bark_scene_foundry_002
- Slag is a renewable resource in this city. #speaker:telescreen #line:bark_scene_foundry_003
- Please keep your hands inside the forge at all times. #speaker:telescreen #line:bark_scene_foundry_004
}
-> DONE

= bark_scene_foundry_2
{shuffle:
- The furnaces are lit but not hot. You test one with the back of your hand. #speaker:k04 #line:bark_scene_foundry_005
- A cart rolls past with a sign: PROPS, DO NOT EAT. #speaker:stage #line:bark_scene_foundry_006
- Slag steams. It smells of nothing at all. #speaker:stage #line:bark_scene_foundry_007
- The Foundry: a heritage furnace, heated by a very small heater. #speaker:telescreen #line:bark_scene_foundry_008
}
-> DONE

= bark_scene_foundry_3
{shuffle:
- Cardboard forges, steel lies. #speaker:stage #line:bark_scene_foundry_009
- A moulding machine pours a gate in the shape of a gate. #speaker:stage #line:bark_scene_foundry_010
- The Foundry, take {deaths + 1}. Rain enters from the left. #speaker:telescreen #line:bark_scene_foundry_011
- Quiet hammer sounds from a room with no hammer. #speaker:stage #line:bark_scene_foundry_012
}
-> DONE

=== bark_scene_stacks
{ act():
- 1:
    -> bark_scene_stacks_1
- 2:
    -> bark_scene_stacks_2
- else:
    -> bark_scene_stacks_3
}

= bark_scene_stacks_1
{shuffle:
- The Stacks: the city's archive of itself. Depth {depth}. #speaker:telescreen #line:bark_scene_stacks_001
- Floor {depth}. Please mind the decline. #speaker:telescreen #line:bark_scene_stacks_002
- The deeper you go, the more it is worth. #speaker:telescreen #line:bark_scene_stacks_003
- Descend responsibly. #speaker:telescreen #line:bark_scene_stacks_004
}
-> DONE

= bark_scene_stacks_2
{ depth >= 5:
    Floor {depth}. The walls hold water the way a mouth holds a word. #speaker:stage #line:bark_scene_stacks_005
    -> DONE
}
{shuffle:
- Floor {depth}. The lifts are rated for one person and a rumour. #speaker:stage #line:bark_scene_stacks_006
- Each floor is a copy of the last one with something moved. #speaker:k04 #line:bark_scene_stacks_007
- The Stacks do not go down. They go back. #speaker:k04 #line:bark_scene_stacks_008
- Floor {depth}. Somebody has been here before you and tidied. #speaker:stage #line:bark_scene_stacks_009
}
-> DONE

= bark_scene_stacks_3
{ depth >= 8:
    Floor {depth}. Nothing is hidden anymore. It is only unlit. #speaker:stage #line:bark_scene_stacks_010
    -> DONE
}
{shuffle:
- Floor {depth}. Stage marks glow faintly in the water. #speaker:stage #line:bark_scene_stacks_011
- The Stacks, floor {depth}. There is a chair in every room. Nobody sits. #speaker:stage #line:bark_scene_stacks_012
- Below you a light is on, and has been on, and is waiting. #speaker:k04 #line:bark_scene_stacks_013
}
-> DONE

=== bark_scene_reference
Reference lighting set. Please stand on the cross. #speaker:telescreen #line:bark_scene_reference_001
-> DONE

// ---------------------------------------------------------------------------
// EXIT OPENING
// ---------------------------------------------------------------------------
=== bark_exit
{ act():
- 1:
    -> bark_exit_1
- 2:
    -> bark_exit_2
- else:
    -> bark_exit_3
}

= bark_exit_1
{shuffle:
- Sector clear. A door has been unlocked on your behalf. #speaker:telescreen #line:bark_exit_001
- Well done, Unit. The exit is open and approved. #speaker:telescreen #line:bark_exit_002
- Exit available. The door is shaped like a door. #speaker:telescreen #line:bark_exit_003
- Thank you for your service. Please leave in an orderly manner. #speaker:telescreen #line:bark_exit_004
}
-> DONE

= bark_exit_2
{shuffle:
- The exit opens as the last one falls. Same time as last week. #speaker:k04 #line:bark_exit_005
- Exit unlocked. Smile. The door has a camera. #speaker:intercom #line:bark_exit_006
- Sector clear. Please do not look at the ceiling. #speaker:telescreen #line:bark_exit_007
- A door appears. It was behind you the whole time. #speaker:stage #line:bark_exit_008
}
-> DONE

= bark_exit_3
{shuffle:
- Exit. The way out. The way on. They are not the same. #speaker:stage #line:bark_exit_009
- Strike the set. Strike the set. Not yet, he is still here. #speaker:intercom #line:bark_exit_010
- [EXIT: PROVISIONED] #speaker:telescreen #line:bark_exit_011
- You are free to go. The walls wait patiently for you to leave. #speaker:stage #line:bark_exit_012
}
-> DONE

// ---------------------------------------------------------------------------
// VENDING MACHINE RESULTS
// ---------------------------------------------------------------------------
=== bark_vend_brick
{shuffle:
- A prop brick. It is worth nothing, and it is very light. #speaker:telescreen #line:bark_vend_brick_001
- The machine dispenses a brick. The brick is a prop. Everyone knew. #speaker:telescreen #line:bark_vend_brick_002
- A tiny, sad little sound. It is somebody's job. #speaker:telescreen #line:bark_vend_brick_003
- Good news: it is a brick. Bad news: it is not a good brick. #speaker:vending #line:bark_vend_brick_004
- You win a brick. The brick wins nothing. #speaker:vending #line:bark_vend_brick_005
- The machine apologises. Not for the brick. For the sound. #speaker:vending #line:bark_vend_brick_006
- A brick is just a thing that does not move. Someone should try it. #speaker:k04 #line:bark_vend_brick_007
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
- Your surprise is a small one. Surprises come in sizes. #speaker:vending #line:bark_vend_win_001
- It is something. It was always going to be something. #speaker:vending #line:bark_vend_win_002
- The box is unlabelled. The contents are on the invoice. #speaker:vending #line:bark_vend_win_003
- Craft Services regrets nothing. #speaker:vending #line:bark_vend_win_004
}
-> DONE

= bark_vend_good
{shuffle:
- A box that heavy has been waiting for you. #speaker:vending #line:bark_vend_win_005
- The machine clanks, and something is placed in the slot with care. #speaker:stage #line:bark_vend_win_006
- Congratulations. The machine is as surprised as you are. #speaker:vending #line:bark_vend_win_007
- The Gaffer says that colour looks good on you. The Gaffer was not asked. #speaker:telescreen #line:bark_vend_win_008
}
-> DONE

= bark_vend_big
{shuffle:
- That is not a lucky pull. That is a scheduled one. #speaker:k04 #line:bark_vend_win_009
- The lever returns by itself, gently, like a hand withdrawn. #speaker:stage #line:bark_vend_win_010
- Craft Services would like to inform you that this was not in the budget. #speaker:vending #line:bark_vend_win_011
- A real one. A real one! Somebody check the books. #speaker:telescreen #line:bark_vend_win_012
}
-> DONE

=== bark_vend_denied
{shuffle:
- Insufficient scrip. Insufficient everything. #speaker:vending #line:bark_vend_denied_001
- The lever stays down. The machine looks away politely. #speaker:vending #line:bark_vend_denied_002
- Please insert more scrip. Please insert more of something. #speaker:vending #line:bark_vend_denied_003
- Not enough. Not nearly enough. #speaker:vending #line:bark_vend_denied_004
}
-> DONE

// ---------------------------------------------------------------------------
// FIRST PICKUP OF EACH TIER (once per tier, tracked by the director)
// ---------------------------------------------------------------------------
=== bark_tier_1
Issue gear: standardised, sensible, serial numbered. Serial numbers match the nearest drone. #speaker:telescreen #line:bark_tier_1_001
-> DONE

=== bark_tier_2
{ act() >= 2:
    Fresh QA sticker on the "scavenged" part. Good scavenging. #speaker:k04 #line:bark_tier_2_001
    -> DONE
}
Field-modified gear. Somebody improvised this very carefully. #speaker:telescreen #line:bark_tier_2_002
-> DONE

=== bark_tier_3
{ act() >= 2:
    Contraband. The tag says: "Wait for K-04 to clear the doorway before popping smoke." #speaker:k04 #line:bark_tier_3_001
    -> DONE
}
Contraband from a heretic. How brave of the heretic. #speaker:telescreen #line:bark_tier_3_002
-> DONE

=== bark_tier_4
{ act() >= 2:
    An auteur relic. The way merchants say your name has changed. #speaker:k04 #line:bark_tier_4_001
    -> DONE
}
A signature prop. It has a name and a backstory and a slot in the budget. #speaker:telescreen #line:bark_tier_4_002
-> DONE

=== bark_tier_5
{ act() >= 3:
    A director's cut. Someone has already decided what it means. #speaker:k04 #line:bark_tier_5_001
    -> DONE
}
A director's cut: three sockets and a handwritten note. #speaker:telescreen #line:bark_tier_5_002
-> DONE

=== bark_tier_6
{ act() >= 3:
    Unredacted. It jitters between a model and a cube. It does not want to be seen either. #speaker:k04 #line:bark_tier_6_001
    -> DONE
}
Unredacted gear. This is not in the catalogue. Please do not tell the catalogue. #speaker:telescreen #line:bark_tier_6_002
-> DONE

// ---------------------------------------------------------------------------
// K-04'S OWN RARE ONE-LINERS. Dry and short. Never more than one per hour of play;
// the director decides when. Selected by act and by the strongest "tell".
// ---------------------------------------------------------------------------
=== bark_k04
{ act():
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
- Rain again. #speaker:k04 #line:bark_k04_001
- Nobody here owns an umbrella. I should ask why. #speaker:k04 #line:bark_k04_002
- This coat knows my shoulders better than I do. #speaker:k04 #line:bark_k04_003
- Every door opens inward. Every time. #speaker:k04 #line:bark_k04_004
- I do not remember the first morning. I remember the second. #speaker:k04 #line:bark_k04_005
}
-> DONE

= bark_k04_2
{shuffle:
- The loot is the right size. The loot is always the right size. #speaker:k04 #line:bark_k04_006
- That exit was on my left because I am left-handed. #speaker:k04 #line:bark_k04_007
- I count the floodlights. There is always one too many. #speaker:k04 #line:bark_k04_008
- Wet footprints that match mine lead up to the door and not away. #speaker:k04 #line:bark_k04_009
- Somebody keeps a list of what I like. #speaker:k04 #line:bark_k04_010
}
-> DONE

= bark_k04_3
{shuffle:
- If I stand still long enough, someone will have to say something. #speaker:k04 #line:bark_k04_011
- Every corpse here is gentle when it lands. #speaker:k04 #line:bark_k04_012
- I am not the hunter. I am the weather. #speaker:k04 #line:bark_k04_013
- I was told this was a city. I think it is a rehearsal for one. #speaker:k04 #line:bark_k04_014
- The cue was a word. I do not know whose. #speaker:k04 #line:bark_k04_015
}
-> DONE

= bark_k04_4
{shuffle:
- Turn off the rain. #speaker:k04 #line:bark_k04_016
- Twelve clipboards. One of them is mine. #speaker:k04 #line:bark_k04_017
- When it ends, let it end quietly. #speaker:k04 #line:bark_k04_018
- I am very tired of being on time. #speaker:k04 #line:bark_k04_019
}
-> DONE
