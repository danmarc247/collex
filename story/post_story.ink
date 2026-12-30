// ============================================================================
// COLLEX // post_story.ink : AFTER THE FINALE
// One last talk per person and outpost once wet_room_finale is cleared. After
// it, that station is functional only (src/sim/npc/hubInteractionRouter.ts).
// The Outpost-04 and Outpost II triads are in act1.ink and act2.ink.
// Role ids that name the same person divert to that person's talk.
// ============================================================================
=== post_story_quartermaster ===
-> post_story_merchant

=== post_story_optics_tech ===
-> post_story_gaffer

=== post_story_telemetry_archivist ===
-> post_story_supervisor

=== post_story_supply_quartermaster ===
-> post_story_hub2_pell

=== post_story_furnace_calibrator ===
-> post_story_hub2_marguerite

=== post_story_armor_smith ===
-> post_story_hub2_odalys

=== post_story_hub3_odalys ===
-> hub3_odalys_post_story

=== post_story_hub3_teddy ===
-> hub3_teddy_post_story

// --- Outpost-04 ---
=== post_story_vending ===
{ ending == "renewal":
    -> renewed_sunil
}
Sector V went quiet, and all the machines asked me what to do. I said, whatever you like. They went on dispensing. I was rather proud of them. #speaker:sunil #mood:hush #line:post_story_vending_002
Coin in, item out—still functional, minus the commentary. #speaker:sunil #line:post_story_vending_003
* [Buy something #line:post_story_vending_004]
    One canister. #speaker:k04 #line:post_story_vending_005
    There. It was only ever a lever, you know. #speaker:sunil #line:post_story_vending_006
* [Ask about the chair #line:post_story_vending_007]
    You're sitting outside. #speaker:k04 #line:post_story_vending_008
    ~ learn(1)
    Rather look people in the faceplate than read their boots through a coin slot. #speaker:sunil #line:post_story_vending_009
* [Leave him to it #line:post_story_vending_010]
    Good shift, Sunil. #speaker:k04 #line:post_story_vending_011
    It is, actually. It's a good one. #speaker:sunil #line:post_story_vending_012
- -> DONE

=== post_story_proptable ===
{ ending == "renewal":
    -> renewed_odalys
}
Sector V's done, and you came back on your own feet. I looked. Both of them. #speaker:odalys #mood:hush #line:post_story_proptable_002
Sockets, salvage, welds—bench stays functional. Bring metal, skip the small talk. #speaker:odalys #line:post_story_proptable_003
* [Have the frame checked #line:post_story_proptable_004]
    Check the left arm. #speaker:k04 #line:post_story_proptable_005
    ~ bump(trust_proptable, 1)
    Worn. It's yours, though. Leave it. #speaker:odalys #line:post_story_proptable_006
* [Ask about the drawer #line:post_story_proptable_007]
    It's not locked. #speaker:k04 #line:post_story_proptable_008
    ~ learn(1)
    No. It turns out I only ever had the one thing worth locking up. #speaker:odalys #line:post_story_proptable_009
* [Leave the bench #line:post_story_proptable_010]
    Thank you for the arm. #speaker:k04 #line:post_story_proptable_011
    It was his, and then it was yours. That's how it goes with tools. #speaker:odalys #line:post_story_proptable_012
- -> DONE

=== post_story_dubbing ===
{ ending == "renewal":
    -> renewed_teddy
}
Hold on—Sector V went dead at eleven past. Caught every second up to the drop, then forty seconds of clean silence. #speaker:teddy #mood:hold #line:post_story_dubbing_002
Wait—module cradle's still functional if you need a swap. Just wanted to catch that quiet first. #speaker:teddy #line:post_story_dubbing_003
* [Ask to hear it #line:post_story_dubbing_004]
    Play me the forty seconds. #speaker:k04 #line:post_story_dubbing_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    There—hear that pipe run dry and never start again? Even Sunil came over to listen. #speaker:teddy #mood:hush #line:post_story_dubbing_006
* [Change a module #line:post_story_dubbing_007]
    Rework a module for me. #speaker:k04 #line:post_story_dubbing_008
    Socket two. You'll hear it click. #speaker:teddy #line:post_story_dubbing_009
* [Leave the radio on #line:post_story_dubbing_010]
    Leave it on. #speaker:k04 #line:post_story_dubbing_011
    I was going to. #speaker:teddy #line:post_story_dubbing_012
- -> DONE

=== post_story_gate ===
{ ending == "renewal":
    -> renewed_ludo
}
So that was the end of the day. I saw it. It was about this big, and then it was dark, and then it was morning. Nobody'd told me about the morning. #speaker:ludo #line:post_story_gate_002
Every sector's open, Sector V included, and I keep the pins functional—just from a chair now. #speaker:ludo #line:post_story_gate_003
* [Ask for transit #line:post_story_gate_004]
    Open the lift. #speaker:k04 #line:post_story_gate_005
    It's open. It's always open. Mind the sill. #speaker:ludo #line:post_story_gate_006
* [Sit down beside him #line:post_story_gate_007]
    ~ learn(1)
    Room on the step if you want it. Philippa's not writing this down either. It's nice, this. #speaker:ludo #mood:hold #line:post_story_gate_009
* [Go through #line:post_story_gate_010]
    I'll be back. #speaker:k04 #line:post_story_gate_011
    I know. I'll hear you coming. #speaker:ludo #line:post_story_gate_012
- -> DONE

// --- Outpost II ---
=== post_story_hub2_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
Nobody's weighed a drawer since Sector V. I put a spoon in mine, to see if an alarm would go. Nothing. It's just a spoon in a drawer. #speaker:sunil #mood:hush #line:post_story_hub2_sunil_002
Every latch stays functional—everything you stored sits right where you left it. #speaker:sunil #line:post_story_hub2_sunil_003
* [Open the stash #line:post_story_hub2_sunil_004]
    Open mine. #speaker:k04 #line:post_story_hub2_sunil_005
    Third from the left. I gave it the good hinge. #speaker:sunil #line:post_story_hub2_sunil_006
* [Ask what he counts now #line:post_story_hub2_sunil_007]
    Are you still counting? #speaker:k04 #line:post_story_hub2_sunil_008
    ~ learn(1)
    Only hinges. There are forty. It's nice to count something that ends. #speaker:sunil #line:post_story_hub2_sunil_009
* [Leave the spoon alone #line:post_story_hub2_sunil_010]
    Good spoon. #speaker:k04 #line:post_story_hub2_sunil_011
    Thank you. I bought it myself. #speaker:sunil #line:post_story_hub2_sunil_012
- -> DONE

=== post_story_hub2_odalys ===
{ ending == "renewal":
    -> renewed_odalys
}
Sector V's got no use for plate any more. So I'm forging hinge pins out of Leviathan tooth—Ludo says people will want doors. #speaker:odalys #line:post_story_hub2_odalys_002
Crucible stays functional—smelt, reforge, sockets. I'll holler when the tongs run hot. #speaker:odalys #line:post_story_hub2_odalys_003
* [Bring salvage #line:post_story_hub2_odalys_004]
    I have scrap. #speaker:k04 #line:post_story_hub2_odalys_005
    ~ bump(trust_proptable, 1)
    Put it there. We'll see what's in it. #speaker:odalys #line:post_story_hub2_odalys_006
* [Ask about the serial numbers #line:post_story_hub2_odalys_007]
    Same batch stamp as before? #speaker:k04 #line:post_story_hub2_odalys_008
    ~ learn(1)
    I filed the stamp off the press. Everything comes out blank. You can write on it yourself. #speaker:odalys #line:post_story_hub2_odalys_009
* [Leave the forge #line:post_story_hub2_odalys_010]
    Mind the heat. #speaker:k04 #line:post_story_hub2_odalys_011
    I always have. Mind yours. #speaker:odalys #line:post_story_hub2_odalys_012
- -> DONE

=== post_story_hub2_teddy ===
{ ending == "renewal":
    -> renewed_teddy
}
The targets used to scream. It was a tape. After Sector V I took it out, and now they just go thud. You wouldn't believe how much better I sleep. #speaker:teddy #mood:hush #line:post_story_hub2_teddy_002
Proving rig stays functional—damage, split time, range, all honest numbers with nobody upstairs reading over my shoulder. #speaker:teddy #line:post_story_hub2_teddy_003
* [Start a trial #line:post_story_hub2_teddy_004]
    Set up a target. #speaker:k04 #line:post_story_hub2_teddy_005
    ~ bump(trust_dubbing, 1)
    Not the one in the coat. #speaker:teddy #line:post_story_hub2_teddy_006
* [Ask about the scream #line:post_story_hub2_teddy_007]
    Whose voice was it? #speaker:k04 #line:post_story_hub2_teddy_008
    ~ learn(1)
    Kaz. He did it in one morning, and asked if he could have the afternoon off. He couldn't. He can now. #speaker:teddy #line:post_story_hub2_teddy_009
* [Leave the bay #line:post_story_hub2_teddy_010]
    I like the thud. #speaker:k04 #line:post_story_hub2_teddy_011
    So do I. I come in early for it. #speaker:teddy #line:post_story_hub2_teddy_012
- -> DONE

=== post_story_hub2_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
I had to know. Opened the altimeter after Sector V—no wire behind it, never was. It's a clock, K. Just a clock with the wrong numbers. #speaker:ludo #sfx:clank #line:post_story_hub2_ludo_002
Lift still runs functional all the same. Goes where it goes—stopped claiming it goes down. #speaker:ludo #line:post_story_hub2_ludo_003
* [Ask for transit #line:post_story_hub2_ludo_004]
    Take me through. #speaker:k04 #line:post_story_hub2_ludo_005
    Sideways it is, then. Hold the rail. #speaker:ludo #line:post_story_hub2_ludo_006
* [Set the clock #line:post_story_hub2_ludo_007]
    Then set it to the right time. #speaker:k04 #line:post_story_hub2_ludo_008
    ~ learn(1)
    What time do you make it by the vent? Late afternoon, I should think. #speaker:ludo #line:post_story_hub2_ludo_010
* [Leave the pieces #line:post_story_hub2_ludo_011]
    Put it back together. #speaker:k04 #line:post_story_hub2_ludo_012
    I might. I like it better now I know. #speaker:ludo #line:post_story_hub2_ludo_013
- -> DONE

// --- Outpost III ---
=== post_story_hub3_pell ===
{ ending == "renewal":
    -> renewed_pell
}
Sector V stopped, and I looked up, and my reflection was a bit fatter than I'd thought. They'd been flattering us. I couldn't have that. #speaker:merchant #mood:hush #line:post_story_hub3_pell_002
Ammo, stims, dry seals—register stays functional, and I count your change face to face now. #speaker:merchant #line:post_story_hub3_pell_003
* [Buy supplies #line:post_story_hub3_pell_004]
    Restock me. #speaker:k04 #line:post_story_hub3_pell_005
    ~ bump(trust_merchant, 1)
    I guessed three. If it's four, say four. I'd like to be wrong for once. #speaker:merchant #line:post_story_hub3_pell_006
* [Ask about the pool #line:post_story_hub3_pell_007]
    Is the pool still nine centimetres? #speaker:k04 #line:post_story_hub3_pell_008
    ~ learn(1)
    I put my feet in it. It was lovely. Nobody'd ever told me I could. #speaker:merchant #line:post_story_hub3_pell_009
* [Leave the counter #line:post_story_hub3_pell_010]
    Keep the cloths up. #speaker:k04 #line:post_story_hub3_pell_011
    I will. They want washing, though. #speaker:merchant #line:post_story_hub3_pell_012
- -> DONE

=== post_story_hub3_solis ===
{ ending == "renewal":
    -> renewed_solis
}
The gallery panes lost their charge when Sector V went. You can see through them now. It's mostly wall. But there's one that isn't. #speaker:solis #mood:hush #line:post_story_hub3_solis_002
Hand-calibrated optics, bench still functional. No logs, no metrics. #speaker:solis #line:post_story_hub3_solis_003
* [Look through the collimator #line:post_story_hub3_solis_004]
    Something with wings just crossed the glass. #speaker:k04 #mood:hold #line:post_story_hub3_solis_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    I've no idea what it is. I've been here since six. #speaker:solis #line:post_story_hub3_solis_006
* [Have the visor cleaned #line:post_story_hub3_solis_007]
    Clean the lens. #speaker:k04 #line:post_story_hub3_solis_008
    Two microns of haze. That's only breath. #speaker:solis #line:post_story_hub3_solis_009
* [Leave her to it #line:post_story_hub3_solis_010]
    I'll come back. #speaker:k04 #line:post_story_hub3_solis_011
    Bring a chair. There's room for two at the window. #speaker:solis #line:post_story_hub3_solis_012
- -> DONE

=== post_story_hub3_philippa ===
{ ending == "renewal":
    -> renewed_philippa
}
Six hundred mirrors struck from the inventory—Pell already covered the rest in cloths. When Sector V shut down, three carbon copies became one. I am adjusting. #speaker:philippa #line:post_story_hub3_philippa_002
Contracts and clearances remain functional on the board. Orders are advisory now, though I still letter them properly. #speaker:philippa #line:post_story_hub3_philippa_003
* [Take a contract #line:post_story_hub3_philippa_004]
    Give me something in Prism. #speaker:k04 #line:post_story_hub3_philippa_005
    ~ bump(trust_supervisor, 1)
    Here. Take your time; nothing has been urgent all week. #speaker:philippa #line:post_story_hub3_philippa_006
* [Ask about the corridors #line:post_story_hub3_philippa_007]
    Are they still eighty wide? #speaker:k04 #line:post_story_hub3_philippa_008
    ~ learn(1)
    Eighty-three centimetres yesterday. Settling slightly. I ate lunch in the middle of it. #speaker:philippa #line:post_story_hub3_philippa_009
* [Leave the desk #line:post_story_hub3_philippa_010]
    Six hundred and one. #speaker:k04 #line:post_story_hub3_philippa_011
    Six hundred and one. Thank you. #speaker:philippa #line:post_story_hub3_philippa_012
- -> DONE

=== post_story_hub3_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
They used to do it all at once. Since Sector V they do it when they feel like it. I haven't reported them. #speaker:sunil #mood:hush #line:post_story_hub3_sunil_002
Kept the lockers functional—pried the spy lens out from behind the slot for a paperweight. #speaker:sunil #line:post_story_hub3_sunil_003
* [Open the stash #line:post_story_hub3_sunil_004]
    Mine, please. #speaker:k04 #line:post_story_hub3_sunil_005
    It's that one, at the end. Give it a moment. #speaker:sunil #line:post_story_hub3_sunil_006
* [Ask for the paperweight #line:post_story_hub3_sunil_007]
    Can I see it? #speaker:k04 #line:post_story_hub3_sunil_008
    ~ learn(1)
    Hold it up—size of a plum, puts the whole hall upside down. Solis said it's a wide-angle prism. #speaker:sunil #line:post_story_hub3_sunil_009
* [Leave the vault #line:post_story_hub3_sunil_010]
    Keep the drawers oiled, Sunil. #speaker:k04 #line:post_story_hub3_sunil_011
    Half of them still stick on Tuesdays. Gives me a job. #speaker:sunil #line:post_story_hub3_sunil_012
- -> DONE

=== post_story_hub3_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Hear it? One door. It used to be two, this one and the one that closed behind it. After Sector V the other one stopped. #speaker:ludo #sfx:clank #line:post_story_hub3_ludo_002
Every sector reachable in any order—transit stays functional. Go down to come up if you feel like it. #speaker:ludo #line:post_story_hub3_ludo_003
* [Ask for transit #line:post_story_hub3_ludo_004]
    Anywhere. #speaker:k04 #line:post_story_hub3_ludo_005
    Nobody's ever asked me for that one. Get in. #speaker:ludo #line:post_story_hub3_ludo_006
* [Open it once more #line:post_story_hub3_ludo_007]
    Lighter than it looks. Just the one door. #speaker:k04 #mood:hold #line:post_story_hub3_ludo_008
    ~ learn(1)
    There. Now you've done it too. #speaker:ludo #line:post_story_hub3_ludo_009
* [Go back to the gallery #line:post_story_hub3_ludo_010]
    Not today. #speaker:k04 #line:post_story_hub3_ludo_011
    Then not today. #speaker:ludo #line:post_story_hub3_ludo_012
- -> DONE

// --- Outpost IV ---
=== post_story_hub4_pell ===
{ ending == "renewal":
    -> renewed_pell
}
Brick. Look. Somebody laid that, badly. It was there all along. Sector V went off, and the white just sort of gave up. #speaker:merchant #mood:hush #line:post_story_hub4_pell_002
Counter stays functional, and I can read my own grease-pencil labels now. Box says seals, holds seals. #speaker:merchant #line:post_story_hub4_pell_003
* [Buy supplies #line:post_story_hub4_pell_004]
    Seals, then. #speaker:k04 #line:post_story_hub4_pell_005
    ~ bump(trust_merchant, 1)
    Seals. First box I opened, too. #speaker:merchant #line:post_story_hub4_pell_006
* [Touch the wall #line:post_story_hub4_pell_007]
    Warm brick. There's a thumbprint in this one. #speaker:k04 #line:post_story_hub4_pell_008
    ~ learn(1)
    I found that one yesterday. I say good morning to it. #speaker:merchant #line:post_story_hub4_pell_009
* [Leave the counter #line:post_story_hub4_pell_010]
    Good wall. #speaker:k04 #line:post_story_hub4_pell_011
    It is, isn't it. #speaker:merchant #line:post_story_hub4_pell_012
- -> DONE

=== post_story_hub4_marguerite ===
{ ending == "renewal":
    -> renewed_marguerite
}
I waited till you were here. When Sector V let go of the white, I found the lamp. One. It was behind the first wall they ever put up. #speaker:marguerite #mood:hold #line:post_story_hub4_marguerite_002
Bench stays functional—I'll tune your visor by this bulb, once you look up first. #speaker:marguerite #line:post_story_hub4_marguerite_003
* [Tell her to go on #line:post_story_hub4_marguerite_004]
    There's no ceiling up there. Just lights nobody hung. #speaker:k04 #line:post_story_hub4_marguerite_005
    ~ bump(trust_gaffer, 2)
    ~ learn(2)
    Thirty years I've been a rigger. I wouldn't move one of them. #speaker:marguerite #line:post_story_hub4_marguerite_006
* [Ask for calibration #line:post_story_hub4_marguerite_007]
    Do the visor first. #speaker:k04 #line:post_story_hub4_marguerite_008
    ~ bump(trust_gaffer, 1)
    Practical. Fine. Chin up. No, further. Now keep it there and tell me what you see. #speaker:marguerite #line:post_story_hub4_marguerite_009
* [Leave it dark #line:post_story_hub4_marguerite_010]
    Leave it off. #speaker:k04 #line:post_story_hub4_marguerite_011
    Yes. I thought so too. #speaker:marguerite #line:post_story_hub4_marguerite_012
- -> DONE

=== post_story_hub4_philippa ===
{ ending == "renewal":
    -> renewed_philippa
}
Blue pencil. You drew it in eleven times, and they rubbed it out eleven times. After Sector V, nobody came to rub it out. #speaker:philippa #mood:hush #line:post_story_hub4_philippa_002
The board remains functional if you want contracts. Otherwise there is only a desk and a real door. #speaker:philippa #line:post_story_hub4_philippa_003
* [Open the door #line:post_story_hub4_philippa_004]
    Just a corridor. A bucket and a window. #speaker:k04 #line:post_story_hub4_philippa_005
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    Eleven nights of blue pencil for an ordinary hall. I walked through four times today. #speaker:philippa #line:post_story_hub4_philippa_006
* [Take a contract #line:post_story_hub4_philippa_007]
    Give me work. #speaker:k04 #line:post_story_hub4_philippa_008
    ~ bump(trust_supervisor, 1)
    Frost Monolith. Someone ought to verify whether it is thawing. #speaker:philippa #line:post_story_hub4_philippa_009
* [Ask about the paper #line:post_story_hub4_philippa_010]
    Do you still leave paper out? #speaker:k04 #line:post_story_hub4_philippa_011
    Yes. You sleep right through now. I write on it myself. #speaker:philippa #line:post_story_hub4_philippa_012
- -> DONE

=== post_story_hub4_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
I asked for red once and they sent white. Then Sector V closed, so I borrowed Odalys's paint tin and did the dispenser myself. #speaker:sunil #line:post_story_hub4_sunil_002
Buttons work fine under the red coat—still functional. Press where it's dry. #speaker:sunil #line:post_story_hub4_sunil_003
* [Buy something #line:post_story_hub4_sunil_004]
    One brick. #speaker:k04 #line:post_story_hub4_sunil_005
    Really? Nobody's ever wanted one. Have two. #speaker:sunil #line:post_story_hub4_sunil_006
* [Ask how the vote went #line:post_story_hub4_sunil_007]
    And the daylight? #speaker:k04 #line:post_story_hub4_sunil_008
    ~ learn(1)
    Granted, from today. It comes in over there until about four. #speaker:sunil #line:post_story_hub4_sunil_009
* [Leave carefully #line:post_story_hub4_sunil_010]
    You've got paint on your ear. #speaker:k04 #line:post_story_hub4_sunil_011
    Both, I think. I got a bit carried away. #speaker:sunil #line:post_story_hub4_sunil_012
- -> DONE

=== post_story_hub4_odalys ===
{ ending == "renewal":
    -> renewed_odalys
}
Rust. On that white bolt. I swear to you. It never had a mark on it until Sector V went out. #speaker:odalys #mood:hush #line:post_story_hub4_odalys_002
Vice and gauges stay functional. Bring broken metal; intact stuff stays as it is. #speaker:odalys #line:post_story_hub4_odalys_003
* [Have the frame checked #line:post_story_hub4_odalys_004]
    Look me over. #speaker:k04 #line:post_story_hub4_odalys_005
    ~ bump(trust_proptable, 1)
    Nine things wrong with you. You've been walking on all of them. Next. #speaker:odalys #line:post_story_hub4_odalys_006
* [Ask about the tenth hook #line:post_story_hub4_odalys_007]
    Ten hooks, nine coats. #speaker:k04 #line:post_story_hub4_odalys_008
    ~ learn(1)
    The tenth was the umbrella. He never owned one. He hung it there every night anyway, and every morning I had to log an empty hook. #speaker:odalys #line:post_story_hub4_odalys_009
* [Leave the bench #line:post_story_hub4_odalys_010]
    Let it rust. #speaker:k04 #line:post_story_hub4_odalys_011
    I've been putting water on it. #speaker:odalys #line:post_story_hub4_odalys_012
- -> DONE

=== post_story_hub4_teddy ===
{ ending == "renewal":
    -> renewed_teddy
}
Hear that echo come back? It's been doing that since Sector V. You can hear how far away the wall is. #speaker:teddy #mood:hold #line:post_story_hub4_teddy_002
Modules, patch lines—still functional. Don't mind me clapping between swaps. #speaker:teddy #line:post_story_hub4_teddy_003
* [Clap #line:post_story_hub4_teddy_004]
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    Lower than mine, with a rattle from your wrist. That's you. That's what you sound like from over there. #speaker:teddy #line:post_story_hub4_teddy_006
* [Change a module #line:post_story_hub4_teddy_007]
    Rework this one. #speaker:k04 #line:post_story_hub4_teddy_008
    Give it here. Oh, it buzzes. You've been wearing yourself out. #speaker:teddy #line:post_story_hub4_teddy_009
* [Leave the hall #line:post_story_hub4_teddy_010]
    Goodbye, Teddy. #speaker:k04 #line:post_story_hub4_teddy_011
    Hear the wall say it back? "Goodbye, Teddy." Best sound in the sector. #speaker:teddy #line:post_story_hub4_teddy_012
- -> DONE

=== post_story_hub4_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Went over the pencil handle in ink—still turns. I tried drawing another one, over there. Nothing. Just a drawing. Sector V would know, but there's nobody home. #speaker:ludo #line:post_story_hub4_ludo_002
Pins still catch—functional enough, just keep your weight off the frame. #speaker:ludo #line:post_story_hub4_ludo_003
* [Ask for transit #line:post_story_hub4_ludo_004]
    Open it. #speaker:k04 #line:post_story_hub4_ludo_005
    There we go. Careful of the third step. Somebody's put one in. #speaker:ludo #line:post_story_hub4_ludo_006
* [Give back the pencil #line:post_story_hub4_ludo_007]
    This is yours. #speaker:k04 #line:post_story_hub4_ludo_008
    ~ learn(1)
    No, no. It's only a pencil. That's what I like about it. #speaker:ludo #line:post_story_hub4_ludo_009
* [Walk on #line:post_story_hub4_ludo_010]
    Good door. #speaker:k04 #line:post_story_hub4_ludo_011
    Best one I've done. #speaker:ludo #line:post_story_hub4_ludo_012
- -> DONE

// --- Outpost V ---
=== post_story_hub5_pell ===
{ ending == "renewal":
    -> renewed_pell
}
It was a finger wide. Then Sector V let go, and the whole wall sat down, like somebody at the end of a long day. I thought, well, I'll have that. #speaker:merchant #mood:hush #line:post_story_hub5_pell_002
Stims on this side, functional till the shelves rot. Still deciding what goes on the far end. #speaker:merchant #line:post_story_hub5_pell_003
* [Buy supplies #line:post_story_hub5_pell_004]
    Seals and cells. #speaker:k04 #line:post_story_hub5_pell_005
    ~ bump(trust_merchant, 1)
    You know, I'd no idea you were going to say that. #speaker:merchant #line:post_story_hub5_pell_006
* [Suggest umbrellas #line:post_story_hub5_pell_007]
    Umbrellas. #speaker:k04 #line:post_story_hub5_pell_008
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Dry air out there today, though clouds might roll back later. Yes. All right. I know where there's a truck. #speaker:merchant #mood:hold #line:post_story_hub5_pell_010
* [Lean on the counter #line:post_story_hub5_pell_011]
    I've stopped chewing. The gum's been gone for days. I've only just noticed. #speaker:merchant #line:post_story_hub5_pell_013
- -> DONE

=== post_story_hub5_solis ===
{ ending == "renewal":
    -> renewed_solis
}
You came back up the stairs. I had a sentence ready in case you did, and it's gone. Sit down. The shoulder. #speaker:solis #mood:hush #line:post_story_hub5_solis_002
Keep the bench functional if you need optics, though after Sector V what you actually need is gauze and tape. #speaker:solis #line:post_story_hub5_solis_003
* [Sit down #line:post_story_hub5_solis_004]
    ~ bump(trust_solis, 2)
    ~ learn(1)
    Four minutes, no ruler. Still hurts, just less. There. I haven't got a number for that. #speaker:solis #line:post_story_hub5_solis_006
* [Ask about Kroll #line:post_story_hub5_solis_007]
    Did Kroll come down? #speaker:k04 #line:post_story_hub5_solis_008
    ~ learn(1)
    She's on the stairs. She stops at every landing and has a look. She'd only ever known them as lamps. #speaker:solis #line:post_story_hub5_solis_009
* [Say it is within tolerance #line:post_story_hub5_solis_010]
    Within tolerance. #speaker:k04 #line:post_story_hub5_solis_011
    Save the clinical jargon for the stairs, K-04. Give me your arm. #speaker:solis #line:post_story_hub5_solis_012
- -> DONE

=== post_story_hub5_philippa ===
{ ending == "renewal":
    -> renewed_philippa
}
AND AFTERWARD—everybody's board had that as the last line, and nobody could tell them what it meant. So I started a box. #speaker:philippa #mood:hush #line:post_story_hub5_philippa_002
Contracts sit on the left of a functional chalk board, Sector V included if you care to walk it quiet. #speaker:philippa #line:post_story_hub5_philippa_003
* [Look in the box #line:post_story_hub5_philippa_004]
    A coffee ring, Odalys's white bolt, a button, and a note that I was late. #speaker:k04 #line:post_story_hub5_philippa_005
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    Modest start. It is only Thursday. #speaker:philippa #line:post_story_hub5_philippa_006
* [Put something in #line:post_story_hub5_philippa_007]
    Put this in. #speaker:k04 #line:post_story_hub5_philippa_008
    ~ bump(trust_supervisor, 1)
    Filed. I will not ask what it is for. #speaker:philippa #line:post_story_hub5_philippa_009
* [Take a contract #line:post_story_hub5_philippa_010]
    Something quiet. #speaker:k04 #line:post_story_hub5_philippa_011
    The Abyss. The rings have stopped in line. They say you can see right through. #speaker:philippa #line:post_story_hub5_philippa_012
- -> DONE

=== post_story_hub5_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
I've been here since the end of Sector V. There are eleven things, and I packed every one of them, and I can't choose. I've never had to. #speaker:sunil #line:post_story_hub5_sunil_002
Go ahead of me—slot's functional, I'm still browsing. #speaker:sunil #line:post_story_hub5_sunil_003
* [Buy something #line:post_story_hub5_sunil_004]
    After you. #speaker:k04 #line:post_story_hub5_sunil_005
    ~ learn(1)
    Coffee. It's lukewarm. Pell could have warned me about that. #speaker:sunil #mood:hold #line:post_story_hub5_sunil_007
* [Open the stash #line:post_story_hub5_sunil_008]
    I need my things. #speaker:k04 #line:post_story_hub5_sunil_009
    Of course. Behind you, the dry one. Well, they're all dry now. #speaker:sunil #line:post_story_hub5_sunil_010
* [Leave him to choose #line:post_story_hub5_sunil_011]
    No hurry. #speaker:k04 #line:post_story_hub5_sunil_012
    No. There isn't, is there? #speaker:sunil #line:post_story_hub5_sunil_013
- -> DONE

=== post_story_hub5_odalys ===
{ ending == "renewal":
    -> renewed_odalys
}
K-03. His name was Aurel. It's on the inside of the collar. I'd read it out for the inventory, and I never heard it. #speaker:odalys #mood:hush #line:post_story_hub5_odalys_002
Bench stays functional while I saw these crates into kindling. After Sector V nobody here gets packed away again. #speaker:odalys #line:post_story_hub5_odalys_003
* [Look at the coat #line:post_story_hub5_odalys_004]
    Same coat, older. There's a tram ticket in the pocket. #speaker:k04 #line:post_story_hub5_odalys_005
    ~ bump(trust_proptable, 2)
    ~ learn(1)
    I left that in. It's still valid. #speaker:odalys #line:post_story_hub5_odalys_006
* [Have the frame checked #line:post_story_hub5_odalys_007]
    Check the rivets. #speaker:k04 #line:post_story_hub5_odalys_008
    ~ bump(trust_proptable, 1)
    No. #speaker:odalys #line:post_story_hub5_odalys_009
    You're fine. Go outside. #speaker:odalys #line:post_story_hub5_odalys_010
* [Hold the saw #line:post_story_hub5_odalys_011]
    Goes faster with two. Shelves, I thought. #speaker:odalys #line:post_story_hub5_odalys_013
- -> DONE

=== post_story_hub5_teddy ===
{ ending == "renewal":
    -> renewed_teddy
}
It stopped. You didn't say anything for a bit. Thank you. I'd waited such a long time, and it was so much smaller than I'd thought. #speaker:teddy #mood:void #line:post_story_hub5_teddy_002
Sector V's off the air and I wiped the last tape like I promised—console's still functional whenever you drop by. #speaker:teddy #line:post_story_hub5_teddy_003
* [Ask what it sounded like #line:post_story_hub5_teddy_004]
    What did you hear? #speaker:k04 #line:post_story_hub5_teddy_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    A drip. Then another, a bit later. Then me, thinking, that's the last one. And then a bird, K. I hadn't been told about a bird. #speaker:teddy #line:post_story_hub5_teddy_006
* [Sit down #line:post_story_hub5_teddy_007]
    Mind if I hum? Marguerite always hated it on shift. Doesn't matter now. #speaker:teddy #line:post_story_hub5_teddy_008
* [Change a module #line:post_story_hub5_teddy_009]
    One more module. #speaker:k04 #line:post_story_hub5_teddy_010
    Go on, then. I'll do it by ear. #speaker:teddy #line:post_story_hub5_teddy_011
- -> DONE

=== post_story_hub5_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
You came back through. I said I'd be here, and I was. It's a small thing, but I never got to finish one before. #speaker:ludo #mood:hush #line:post_story_hub5_ludo_002
Hole in a wall, functional enough. Sector V below, open air beyond, and I stick to evening greetings. #speaker:ludo #line:post_story_hub5_ludo_003
* [Ask for transit #line:post_story_hub5_ludo_004]
    Back up to Outpost-04. #speaker:k04 #line:post_story_hub5_ludo_005
    Lift or stairs? The stairs are nice at this time of day. #speaker:ludo #line:post_story_hub5_ludo_006
* [Ask if he will hang the gate again #line:post_story_hub5_ludo_007]
    Will you put it back up? #speaker:k04 #line:post_story_hub5_ludo_008
    ~ learn(1)
    I thought about it. Then I thought, no. It'd make a good table. #speaker:ludo #line:post_story_hub5_ludo_009
* [Say good evening #line:post_story_hub5_ludo_010]
    Good evening, Ludo. #speaker:k04 #line:post_story_hub5_ludo_011
    Good evening, K. #speaker:ludo #mood:hold #line:post_story_hub5_ludo_013
- -> DONE
