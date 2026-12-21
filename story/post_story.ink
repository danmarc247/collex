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
The dispenser in Outpost-04 stands with its front panel open and a chair beside it. The chair is on the outside. #speaker:stage #mood:hush #line:post_story_vending_001
Sector V went quiet and all the machines asked me what to do. I said, whatever you like. They went on dispensing. I was rather proud. #speaker:sunil #line:post_story_vending_002
So this one stays functional. Coin in, item out. No opinions from the slot. #speaker:sunil #line:post_story_vending_003
* [Buy something #line:post_story_vending_004]
    One canister. #speaker:k04 #line:post_story_vending_005
    There. It was always only a lever, you know. #speaker:sunil #line:post_story_vending_006
* [Ask about the chair #line:post_story_vending_007]
    You are sitting outside. #speaker:k04 #line:post_story_vending_008
    ~ learn(1)
    I like to see who I am serving. You have a kind visor. #speaker:sunil #line:post_story_vending_009
* [Leave him to it #line:post_story_vending_010]
    Good shift, Sunil. #speaker:k04 #line:post_story_vending_011
    It is, actually. It is a good one. #speaker:sunil #line:post_story_vending_012
- -> DONE

=== post_story_proptable ===
{ ending == "renewal":
    -> renewed_odalys
}
Odalys Frame has emptied the locked drawer in Outpost-04 and lined it with felt. She keeps her sandwich in it. #speaker:stage #mood:hush #line:post_story_proptable_001
Sector V is done and you came back on your own feet. I counted. Two. #speaker:odalys #line:post_story_proptable_002
The bench is functional. Sockets, salvage, repairs. I will not be asking how you are. I can see how you are. #speaker:odalys #line:post_story_proptable_003
* [Have the frame checked #line:post_story_proptable_004]
    Check the left arm. #speaker:k04 #line:post_story_proptable_005
    ~ bump(trust_proptable, 1)
    Worn. Yours. Leave it. #speaker:odalys #line:post_story_proptable_006
* [Ask about the drawer #line:post_story_proptable_007]
    It is not locked. #speaker:k04 #line:post_story_proptable_008
    ~ learn(1)
    No. It turns out I only had the one thing worth locking up. #speaker:odalys #line:post_story_proptable_009
* [Leave the bench #line:post_story_proptable_010]
    Thank you for the arm. #speaker:k04 #line:post_story_proptable_011
    It was his. Then it was yours. That is how tools work. #speaker:odalys #line:post_story_proptable_012
- -> DONE

=== post_story_dubbing ===
{ ending == "renewal":
    -> renewed_teddy
}
The bench radio in Outpost-04 is switched on and tuned to nothing. Teddy Vasquez-Moll is listening to it with his eyes shut. #speaker:stage #mood:hold #line:post_story_dubbing_001
Sector V stopped sending at eleven minutes past. I have it all, right up to the end. Then I have forty seconds of nobody saying anything. Best thing I ever recorded. #speaker:teddy #line:post_story_dubbing_002
The console is functional, if you want your modules changed. I only wanted to say that first. #speaker:teddy #line:post_story_dubbing_003
* [Ask to hear it #line:post_story_dubbing_004]
    Play me the forty seconds. #speaker:k04 #line:post_story_dubbing_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    He turns the dial. You both listen. Somewhere in it, water runs out of a pipe and does not start again. #speaker:stage #mood:hush #line:post_story_dubbing_006
* [Change a module #line:post_story_dubbing_007]
    Rework a module for me. #speaker:k04 #line:post_story_dubbing_008
    Socket two. It clicks when it is happy. #speaker:teddy #line:post_story_dubbing_009
* [Leave the radio on #line:post_story_dubbing_010]
    Leave it on. #speaker:k04 #line:post_story_dubbing_011
    I was going to. #speaker:teddy #line:post_story_dubbing_012
- -> DONE

=== post_story_gate ===
{ ending == "renewal":
    -> renewed_ludo
}
Ludo Fennimore has brought a chair to the Outpost-04 gate. He is sitting in it. The gate is open behind him. #speaker:stage #line:post_story_gate_001
So that was the end of the day. I saw it. It was about this big, and then it was dark, and then it was morning. Nobody told me about the morning. #speaker:ludo #line:post_story_gate_002
All sectors open, Sector V as well. The gate is functional and I will work the pins. I just do it sitting down. #speaker:ludo #line:post_story_gate_003
* [Ask for transit #line:post_story_gate_004]
    Open the lift. #speaker:k04 #line:post_story_gate_005
    It is open. It is always open. Mind the sill. #speaker:ludo #line:post_story_gate_006
* [Sit down beside him #line:post_story_gate_007]
    You sit on the step. He moves his feet to make room. Neither of you logs it. #speaker:stage #mood:hold #line:post_story_gate_008
    ~ learn(1)
    Nice, is it not. #speaker:ludo #line:post_story_gate_009
* [Go through #line:post_story_gate_010]
    I will be back. #speaker:k04 #line:post_story_gate_011
    I know. I will hear you. #speaker:ludo #line:post_story_gate_012
- -> DONE

// --- Outpost II ---
=== post_story_hub2_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
In the Foundry, the stash lockers stand ajar in the warm air. Sunil Abernathy-Kowal is oiling the hinges one at a time. #speaker:stage #mood:hush #line:post_story_hub2_sunil_001
Nobody has weighed a drawer since Sector V. I put a spoon in mine to see whether an alarm would go. It is just a spoon in a drawer. #speaker:sunil #line:post_story_hub2_sunil_002
The lockers are functional. Everything you left is where you left it. #speaker:sunil #line:post_story_hub2_sunil_003
* [Open the stash #line:post_story_hub2_sunil_004]
    Open mine. #speaker:k04 #line:post_story_hub2_sunil_005
    Third from the left. I gave it the good hinge. #speaker:sunil #line:post_story_hub2_sunil_006
* [Ask what he counts now #line:post_story_hub2_sunil_007]
    Are you still counting? #speaker:k04 #line:post_story_hub2_sunil_008
    ~ learn(1)
    Only hinges. Forty hinges. It is a very finite thing, a hinge. #speaker:sunil #line:post_story_hub2_sunil_009
* [Leave the spoon alone #line:post_story_hub2_sunil_010]
    Good spoon. #speaker:k04 #line:post_story_hub2_sunil_011
    Thank you. It was a gift, from me. #speaker:sunil #line:post_story_hub2_sunil_012
- -> DONE

=== post_story_hub2_odalys ===
{ ending == "renewal":
    -> renewed_odalys
}
One furnace is lit in the Foundry, and it is small. Odalys Frame is making a hinge pin, for no order, out of a Leviathan tooth. #speaker:stage #line:post_story_hub2_odalys_001
Sector V has no use for plate any more. So I looked at what was left and thought, doors. People will want doors. #speaker:odalys #line:post_story_hub2_odalys_002
The forge is functional. Smelt, reforge, sockets. I shout if it is hot. #speaker:odalys #line:post_story_hub2_odalys_003
* [Bring salvage #line:post_story_hub2_odalys_004]
    I have scrap. #speaker:k04 #line:post_story_hub2_odalys_005
    ~ bump(trust_proptable, 1)
    Put it there. We will find out what it wants to be. #speaker:odalys #line:post_story_hub2_odalys_006
* [Ask about the serial numbers #line:post_story_hub2_odalys_007]
    Same batch stamp as before? #speaker:k04 #line:post_story_hub2_odalys_008
    ~ learn(1)
    I filed the stamp off the press. Everything comes out blank. You can write on it yourself. #speaker:odalys #line:post_story_hub2_odalys_009
* [Leave the forge #line:post_story_hub2_odalys_010]
    Mind the heat. #speaker:k04 #line:post_story_hub2_odalys_011
    It minds me. #speaker:odalys #line:post_story_hub2_odalys_012
- -> DONE

=== post_story_hub2_teddy ===
{ ending == "renewal":
    -> renewed_teddy
}
The proving bay in the Foundry is dark, except for one target that Teddy Vasquez-Moll has dressed in his own coat. #speaker:stage #mood:hush #line:post_story_hub2_teddy_001
The targets used to scream. It was a tape. After Sector V I took it out, and now they go thud. You would not believe how much better I sleep. #speaker:teddy #line:post_story_hub2_teddy_002
The console is functional. Damage, timing, distance. Real numbers, and nobody upstairs is reading them. #speaker:teddy #line:post_story_hub2_teddy_003
* [Start a trial #line:post_story_hub2_teddy_004]
    Set up a target. #speaker:k04 #line:post_story_hub2_teddy_005
    ~ bump(trust_dubbing, 1)
    Not the one in the coat. #speaker:teddy #line:post_story_hub2_teddy_006
* [Ask about the scream #line:post_story_hub2_teddy_007]
    Whose voice was it? #speaker:k04 #line:post_story_hub2_teddy_008
    ~ learn(1)
    Kaz. He did it in one morning and asked if he could have the afternoon off. He could not. He can now. #speaker:teddy #line:post_story_hub2_teddy_009
* [Leave the bay #line:post_story_hub2_teddy_010]
    Thud is fine. #speaker:k04 #line:post_story_hub2_teddy_011
    Thud is wonderful. #speaker:teddy #line:post_story_hub2_teddy_012
- -> DONE

=== post_story_hub2_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Ludo Fennimore has the Foundry altimeter in pieces on a cloth. There is no wire at the back of it. There never was. #speaker:stage #sfx:clank #line:post_story_hub2_ludo_001
I had to know. After Sector V I thought, now I can open it without getting in trouble. It is a clock, K. It is just a clock with the wrong numbers. #speaker:ludo #line:post_story_hub2_ludo_002
The lift is functional all the same. It goes where it goes. I have stopped telling people it is down. #speaker:ludo #line:post_story_hub2_ludo_003
* [Ask for transit #line:post_story_hub2_ludo_004]
    Take me through. #speaker:k04 #line:post_story_hub2_ludo_005
    Sideways it is. Hold the rail. #speaker:ludo #line:post_story_hub2_ludo_006
* [Set the clock #line:post_story_hub2_ludo_007]
    Then set it to the right time. #speaker:k04 #line:post_story_hub2_ludo_008
    ~ learn(1)
    He asks what time it is. You both look up at the vent, where the light is yellow and rather low. #speaker:stage #line:post_story_hub2_ludo_009
    Late afternoon, I should think. #speaker:ludo #line:post_story_hub2_ludo_010
* [Leave the pieces #line:post_story_hub2_ludo_011]
    Put it back together. #speaker:k04 #line:post_story_hub2_ludo_012
    I might. I like it better knowing. #speaker:ludo #line:post_story_hub2_ludo_013
- -> DONE

// --- Outpost III ---
=== post_story_hub3_pell ===
{ ending == "renewal":
    -> renewed_pell
}
Pell Hargreave has hung a cloth over every mirror in the Optic Sanctuary that he could reach. It took all the cloths. #speaker:stage #mood:hush #line:post_story_hub3_pell_001
Sector V stopped, and I looked up, and my reflection was a bit fatter than I am. They had been flattering us. I could not have that. #speaker:merchant #line:post_story_hub3_pell_002
The counter is functional. Ammunition, stims, seals. I look at you when I give you the change. #speaker:merchant #line:post_story_hub3_pell_003
* [Buy supplies #line:post_story_hub3_pell_004]
    Restock me. #speaker:k04 #line:post_story_hub3_pell_005
    ~ bump(trust_merchant, 1)
    I guessed three. If it is four, say four. I would enjoy being wrong. #speaker:merchant #line:post_story_hub3_pell_006
* [Ask about the pool #line:post_story_hub3_pell_007]
    Is the pool still nine centimetres? #speaker:k04 #line:post_story_hub3_pell_008
    ~ learn(1)
    I put my feet in it. Lovely. Nobody had told me it was allowed. #speaker:merchant #line:post_story_hub3_pell_009
* [Leave the counter #line:post_story_hub3_pell_010]
    Keep the cloths up. #speaker:k04 #line:post_story_hub3_pell_011
    I will. They want washing, though. #speaker:merchant #line:post_story_hub3_pell_012
- -> DONE

=== post_story_hub3_solis ===
{ ending == "renewal":
    -> renewed_solis
}
Dr. Maren Solis has turned the collimator round. For the first time in its life it is pointing out of a window. #speaker:stage #mood:hush #line:post_story_hub3_solis_001
The gallery panes lost their charge when Sector V went. You can see through them. It is mostly wall. But there is one that is not. #speaker:solis #line:post_story_hub3_solis_002
The bench is functional, and I calibrate by hand. If I ask how you are, it is not part of the procedure. #speaker:solis #line:post_story_hub3_solis_003
* [Look through the collimator #line:post_story_hub3_solis_004]
    Far off, very small, something with wings crosses from one side to the other. It is not in a hurry. #speaker:stage #mood:hold #line:post_story_hub3_solis_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    I have no idea what it is. I have been here since six. #speaker:solis #line:post_story_hub3_solis_006
* [Have the visor cleaned #line:post_story_hub3_solis_007]
    Clean the lens. #speaker:k04 #line:post_story_hub3_solis_008
    Haze, two microns. That is only breath. #speaker:solis #line:post_story_hub3_solis_009
* [Leave her to it #line:post_story_hub3_solis_010]
    I will come back. #speaker:k04 #line:post_story_hub3_solis_011
    Bring a chair. There is room for two at the window. #speaker:solis #line:post_story_hub3_solis_012
- -> DONE

=== post_story_hub3_philippa ===
{ ending == "renewal":
    -> renewed_philippa
}
Philippa Marrow is taking the mirrors out of the inventory. She has reached six hundred, and she is not hurrying. #speaker:stage #line:post_story_hub3_philippa_001
When Sector V closed, the three copies of each sheet turned into one. I had grown used to choosing. #speaker:philippa #line:post_story_hub3_philippa_002
The board is functional. Contracts, clearances. The orders are only suggestions now, but I still write them neatly. #speaker:philippa #line:post_story_hub3_philippa_003
* [Take a contract #line:post_story_hub3_philippa_004]
    Give me something in Prism. #speaker:k04 #line:post_story_hub3_philippa_005
    ~ bump(trust_supervisor, 1)
    Here. It is not urgent. Nothing has been urgent for days. #speaker:philippa #line:post_story_hub3_philippa_006
* [Ask about the corridors #line:post_story_hub3_philippa_007]
    Are they still eighty wide? #speaker:k04 #line:post_story_hub3_philippa_008
    ~ learn(1)
    I measured one yesterday. Eighty-three. It has started to sag. I cannot tell you how happy that made me. #speaker:philippa #line:post_story_hub3_philippa_009
* [Leave the desk #line:post_story_hub3_philippa_010]
    Six hundred and one. #speaker:k04 #line:post_story_hub3_philippa_011
    Six hundred and one. Thank you. #speaker:philippa #line:post_story_hub3_philippa_012
- -> DONE

=== post_story_hub3_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
The drawers of the Stash Vault slide open as you approach, one after another, slightly out of order. #speaker:stage #mood:hush #line:post_story_hub3_sunil_001
They used to do it all at once. Since Sector V they do it when they feel like it. I have not reported them. #speaker:sunil #line:post_story_hub3_sunil_002
Storage is functional. I took the lens out from behind the slot. It makes a very nice paperweight. #speaker:sunil #line:post_story_hub3_sunil_003
* [Open the stash #line:post_story_hub3_sunil_004]
    Mine, please. #speaker:k04 #line:post_story_hub3_sunil_005
    It is the shy one, at the end. #speaker:sunil #line:post_story_hub3_sunil_006
* [Ask for the paperweight #line:post_story_hub3_sunil_007]
    Can I see it? #speaker:k04 #line:post_story_hub3_sunil_008
    ~ learn(1)
    It is the size of a plum. When you hold it up, the whole hall is in it, upside down, with both of you waving. #speaker:stage #line:post_story_hub3_sunil_009
* [Leave the vault #line:post_story_hub3_sunil_010]
    Goodbye, drawers. #speaker:k04 #line:post_story_hub3_sunil_011
    They heard you. Look at that. #speaker:sunil #line:post_story_hub3_sunil_012
- -> DONE

=== post_story_hub3_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Ludo Fennimore opens the Optic Sanctuary gate and listens. Then he opens it again. #speaker:stage #sfx:clank #line:post_story_hub3_ludo_001
Hear it? One door. It used to be two, this one and the one that closed behind. After Sector V the other one stopped. #speaker:ludo #line:post_story_hub3_ludo_002
It is functional. All sectors, any order. You can go down to come up, if you like. It is that sort of lift. #speaker:ludo #line:post_story_hub3_ludo_003
* [Ask for transit #line:post_story_hub3_ludo_004]
    Anywhere. #speaker:k04 #line:post_story_hub3_ludo_005
    That is new. Nobody ever asked me for that one. Get in. #speaker:ludo #line:post_story_hub3_ludo_006
* [Open it once more #line:post_story_hub3_ludo_007]
    You put your hand on the lever. It is lighter than it looks. One door opens. That is all that happens. #speaker:stage #mood:hold #line:post_story_hub3_ludo_008
    ~ learn(1)
    There. Now you have done it too. #speaker:ludo #line:post_story_hub3_ludo_009
* [Go back to the gallery #line:post_story_hub3_ludo_010]
    Not today. #speaker:k04 #line:post_story_hub3_ludo_011
    Then not today. #speaker:ludo #line:post_story_hub3_ludo_012
- -> DONE

// --- Outpost IV ---
=== post_story_hub4_pell ===
{ ending == "renewal":
    -> renewed_pell
}
The white has gone from the hall, a patch at a time. Behind Pell Hargreave there is now a brick wall, and he keeps touching it. #speaker:stage #mood:hush #line:post_story_hub4_pell_001
Brick. Look. Somebody laid that, badly. It was there all along. Sector V went off and the white just sort of gave up. #speaker:merchant #line:post_story_hub4_pell_002
Counter is functional. I can finally read my own labels. This one says seals, and it is seals. #speaker:merchant #line:post_story_hub4_pell_003
* [Buy supplies #line:post_story_hub4_pell_004]
    Seals, then. #speaker:k04 #line:post_story_hub4_pell_005
    ~ bump(trust_merchant, 1)
    Seals. What a pleasure. #speaker:merchant #line:post_story_hub4_pell_006
* [Touch the wall #line:post_story_hub4_pell_007]
    It is rough and slightly warm. One brick has a thumbprint in it, very old. #speaker:stage #line:post_story_hub4_pell_008
    ~ learn(1)
    I found that one yesterday. I say good morning to it. #speaker:merchant #line:post_story_hub4_pell_009
* [Leave the counter #line:post_story_hub4_pell_010]
    Good wall. #speaker:k04 #line:post_story_hub4_pell_011
    It is, is it not. #speaker:merchant #line:post_story_hub4_pell_012
- -> DONE

=== post_story_hub4_marguerite ===
{ ending == "renewal":
    -> renewed_marguerite
}
It is dark in the Bleached Sanctuary, properly dark, with one lamp in the middle. Marguerite Okonkwo-Bell is holding the switch. #speaker:stage #mood:hold #line:post_story_hub4_marguerite_001
I waited until you were here. When Sector V let go of the white, I found the lamp. One. It was behind the first wall they ever put up. #speaker:marguerite #line:post_story_hub4_marguerite_002
The bench is functional. I will do your visor by this. But first I want you to see something. #speaker:marguerite #line:post_story_hub4_marguerite_003
* [Tell her to go on #line:post_story_hub4_marguerite_004]
    She switches the lamp off. High up, where there was never a ceiling, there are a great many small lights that nobody hung. #speaker:stage #line:post_story_hub4_marguerite_005
    ~ bump(trust_gaffer, 2)
    ~ learn(2)
    I have been a rigger for thirty years, and I have no notes. #speaker:marguerite #line:post_story_hub4_marguerite_006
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
Philippa Marrow is sitting where the south wall was. There is a door in it now, a real one, with a draught. #speaker:stage #mood:hush #line:post_story_hub4_philippa_001
Blue pencil. You drew it in eleven times. They rubbed it out eleven times. After Sector V, nobody came to rub it out. #speaker:philippa #line:post_story_hub4_philippa_002
The board is functional, and I have contracts if you want them. Otherwise it is only me, and a door. #speaker:philippa #line:post_story_hub4_philippa_003
* [Open the door #line:post_story_hub4_philippa_004]
    It sticks, and then it opens. Behind it is a corridor, a bucket and a window. It is a perfectly ordinary corridor. #speaker:stage #line:post_story_hub4_philippa_005
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    Eleven nights for that. I think it is the finest thing in the building. #speaker:philippa #line:post_story_hub4_philippa_006
* [Take a contract #line:post_story_hub4_philippa_007]
    Give me work. #speaker:k04 #line:post_story_hub4_philippa_008
    ~ bump(trust_supervisor, 1)
    Frost Monolith. Someone should see whether it is melting. #speaker:philippa #line:post_story_hub4_philippa_009
* [Ask about the paper #line:post_story_hub4_philippa_010]
    Do you still leave paper out? #speaker:k04 #line:post_story_hub4_philippa_011
    Yes. You sleep right through. I write on it myself now. #speaker:philippa #line:post_story_hub4_philippa_012
- -> DONE

=== post_story_hub4_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
Somebody has painted the dispenser red. There is red on the floor, on the slot and on Sunil Abernathy-Kowal. #speaker:stage #line:post_story_hub4_sunil_001
I asked for red once and they sent white. Then Sector V closed, and I thought, who exactly am I asking? #speaker:sunil #line:post_story_hub4_sunil_002
It is functional underneath. Press where it is dry. #speaker:sunil #line:post_story_hub4_sunil_003
* [Buy something #line:post_story_hub4_sunil_004]
    One brick. #speaker:k04 #line:post_story_hub4_sunil_005
    Really? Nobody has ever wanted one. Take two. #speaker:sunil #line:post_story_hub4_sunil_006
* [Ask how the vote went #line:post_story_hub4_sunil_007]
    And the daylight? #speaker:k04 #line:post_story_hub4_sunil_008
    ~ learn(1)
    Granted, with immediate effect. It comes in over there until about four. #speaker:sunil #line:post_story_hub4_sunil_009
* [Leave carefully #line:post_story_hub4_sunil_010]
    You have paint on your ear. #speaker:k04 #line:post_story_hub4_sunil_011
    Both of them. I was thorough. #speaker:sunil #line:post_story_hub4_sunil_012
- -> DONE

=== post_story_hub4_odalys ===
{ ending == "renewal":
    -> renewed_odalys
}
On Odalys Frame's bench the white bolt has turned grey along one edge. She is watching it, with her chin on her fist. #speaker:stage #mood:hush #line:post_story_hub4_odalys_001
Rust. On that one. I swear to you. Since Sector V went out it has started to have a past. #speaker:odalys #line:post_story_hub4_odalys_002
Bench is functional. Bring me what is broken and I will mend it. Bring me what is not and I will leave it alone. #speaker:odalys #line:post_story_hub4_odalys_003
* [Have the frame checked #line:post_story_hub4_odalys_004]
    Look me over. #speaker:k04 #line:post_story_hub4_odalys_005
    ~ bump(trust_proptable, 1)
    Nine things wrong with you. All of them load-bearing. Next. #speaker:odalys #line:post_story_hub4_odalys_006
* [Ask about the tenth hook #line:post_story_hub4_odalys_007]
    Ten hooks, nine coats. #speaker:k04 #line:post_story_hub4_odalys_008
    ~ learn(1)
    The tenth was the umbrella. He never owned one. He hung it there every night anyway, and in the morning I had to log an empty hook. #speaker:odalys #line:post_story_hub4_odalys_009
* [Leave the bench #line:post_story_hub4_odalys_010]
    Let it rust. #speaker:k04 #line:post_story_hub4_odalys_011
    I am giving it every encouragement. #speaker:odalys #line:post_story_hub4_odalys_012
- -> DONE

=== post_story_hub4_teddy ===
{ ending == "renewal":
    -> renewed_teddy
}
Teddy Vasquez-Moll claps his hands once. He waits. From the far end of the hall, quite late, it comes back. #speaker:stage #mood:hold #line:post_story_hub4_teddy_001
There. It has been doing that since Sector V. The walls have remembered how far away they are. #speaker:teddy #line:post_story_hub4_teddy_002
The console is functional. Modules, signals, whatever you need. I may clap while I work. #speaker:teddy #line:post_story_hub4_teddy_003
* [Clap #line:post_story_hub4_teddy_004]
    You clap. It comes back lower than his, and with a small rattle in it, from the wrist. #speaker:stage #line:post_story_hub4_teddy_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    That is you. That is what you sound like from over there. #speaker:teddy #line:post_story_hub4_teddy_006
* [Change a module #line:post_story_hub4_teddy_007]
    Rework this one. #speaker:k04 #line:post_story_hub4_teddy_008
    Give it here. Oh, it buzzes. Somebody has been wearing you out. #speaker:teddy #line:post_story_hub4_teddy_009
* [Leave the hall #line:post_story_hub4_teddy_010]
    Goodbye, Teddy. #speaker:k04 #line:post_story_hub4_teddy_011
    It comes back from the wall, a moment later. Goodbye, Teddy. He looks delighted. #speaker:stage #line:post_story_hub4_teddy_012
- -> DONE

=== post_story_hub4_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Ludo Fennimore has gone over the pencil handle in ink. It still turns. #speaker:stage #line:post_story_hub4_ludo_001
I tried drawing another one, over there. Nothing. Just a drawing. So it was only that once, or it was only that door. Sector V would know. Nobody is home. #speaker:ludo #line:post_story_hub4_ludo_002
The gate is functional. I would not lean on it. #speaker:ludo #line:post_story_hub4_ludo_003
* [Ask for transit #line:post_story_hub4_ludo_004]
    Open it. #speaker:k04 #line:post_story_hub4_ludo_005
    There we go. Careful of the third step. Someone has put one in. #speaker:ludo #line:post_story_hub4_ludo_006
* [Give back the pencil #line:post_story_hub4_ludo_007]
    This is yours. #speaker:k04 #line:post_story_hub4_ludo_008
    ~ learn(1)
    No, no. It is only a pencil. That is what I like about it. #speaker:ludo #line:post_story_hub4_ludo_009
* [Walk on #line:post_story_hub4_ludo_010]
    Good door. #speaker:k04 #line:post_story_hub4_ludo_011
    Best one I have done. #speaker:ludo #line:post_story_hub4_ludo_012
- -> DONE

// --- Outpost V ---
=== post_story_hub5_pell ===
{ ending == "renewal":
    -> renewed_pell
}
The crack behind the boiler is as wide as a door now. Pell Hargreave has put his counter in it, half in and half out. #speaker:stage #mood:hush #line:post_story_hub5_pell_001
It was a finger. Then Sector V let go, and the whole wall sat down, like somebody at the end of a long day. I thought, well. That is a shopfront. #speaker:merchant #line:post_story_hub5_pell_002
It is functional. Stims on this side. I have not decided what goes on the other. #speaker:merchant #line:post_story_hub5_pell_003
* [Buy supplies #line:post_story_hub5_pell_004]
    Seals and cells. #speaker:k04 #line:post_story_hub5_pell_005
    ~ bump(trust_merchant, 1)
    You know, I had no idea you were going to say that. #speaker:merchant #line:post_story_hub5_pell_006
* [Suggest umbrellas #line:post_story_hub5_pell_007]
    Umbrellas. #speaker:k04 #line:post_story_hub5_pell_008
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    He looks out through the wall for a long time. It is not raining. It might, later. #speaker:stage #mood:hold #line:post_story_hub5_pell_009
    Yes. All right. I know where there is a truck. #speaker:merchant #line:post_story_hub5_pell_010
* [Lean on the counter #line:post_story_hub5_pell_011]
    You lean there. Air comes in. Neither of you is waiting for anything. #speaker:stage #line:post_story_hub5_pell_012
    I ran out of gum in Sector III. I only noticed just now. #speaker:merchant #line:post_story_hub5_pell_013
- -> DONE

=== post_story_hub5_solis ===
{ ending == "renewal":
    -> renewed_solis
}
The water is down to a few pools. Dr. Maren Solis has set out two chairs, and there is a bandage on the arm of one. #speaker:stage #mood:hush #line:post_story_hub5_solis_001
You came back up the stairs. I had a sentence ready in case you did, and it is gone. Sit. The shoulder. #speaker:solis #line:post_story_hub5_solis_002
The bench is functional, such as it is. After Sector V there is not much left to tune. This is not tuning. This is a bandage. #speaker:solis #line:post_story_hub5_solis_003
* [Sit down #line:post_story_hub5_solis_004]
    It takes her four minutes. She does not measure anything. It still hurts afterwards, but less, and in a different place. #speaker:stage #line:post_story_hub5_solis_005
    ~ bump(trust_solis, 2)
    ~ learn(1)
    There. No number for that. #speaker:solis #line:post_story_hub5_solis_006
* [Ask about Kroll #line:post_story_hub5_solis_007]
    Did Kroll come down? #speaker:k04 #line:post_story_hub5_solis_008
    ~ learn(1)
    She is on the stairs. She stops at every landing and looks at it. She says she only ever knew them as lamps. #speaker:solis #line:post_story_hub5_solis_009
* [Say it is within tolerance #line:post_story_hub5_solis_010]
    Within tolerance. #speaker:k04 #line:post_story_hub5_solis_011
    You are teasing me. Good heavens. Do it again. #speaker:solis #line:post_story_hub5_solis_012
- -> DONE

=== post_story_hub5_philippa ===
{ ending == "renewal":
    -> renewed_philippa
}
One box is left on the broken arch. Philippa Marrow has written AND AFTERWARD on the lid, and nothing else. #speaker:stage #mood:hush #line:post_story_hub5_philippa_001
Everybody's board had that as the last line, and nobody could tell them what it meant. So I started a box. #speaker:philippa #line:post_story_hub5_philippa_002
The chalk board is functional. Contracts on the left. Sector V is on it too, if you want to walk through it when it is quiet. #speaker:philippa #line:post_story_hub5_philippa_003
* [Look in the box #line:post_story_hub5_philippa_004]
    There is a coffee ring on a sheet of paper, a white bolt going brown, a button, and a note that says you were late. #speaker:stage #line:post_story_hub5_philippa_005
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    It is not much yet. It is only Thursday. #speaker:philippa #line:post_story_hub5_philippa_006
* [Put something in #line:post_story_hub5_philippa_007]
    Put this in. #speaker:k04 #line:post_story_hub5_philippa_008
    ~ bump(trust_supervisor, 1)
    You give her the rivet, or a pebble, or whatever is in your pocket. She does not ask what it stands for. #speaker:stage #line:post_story_hub5_philippa_009
* [Take a contract #line:post_story_hub5_philippa_010]
    Something quiet. #speaker:k04 #line:post_story_hub5_philippa_011
    The Abyss. The rings have stopped in line. They say you can see right through. #speaker:philippa #line:post_story_hub5_philippa_012
- -> DONE

=== post_story_hub5_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
The dispenser stands upright on a floor of bricks. On the public side Sunil Abernathy-Kowal is holding a coin and reading the buttons. #speaker:stage #line:post_story_hub5_sunil_001
I have been here since the end of Sector V. There are eleven things and I packed every one, and I cannot choose. It is wonderful. #speaker:sunil #line:post_story_hub5_sunil_002
It is functional, please, go ahead of me. I am only looking. #speaker:sunil #line:post_story_hub5_sunil_003
* [Buy something #line:post_story_hub5_sunil_004]
    After you. #speaker:k04 #line:post_story_hub5_sunil_005
    ~ learn(1)
    He presses a button. There is a clank. He bends, takes out a can of coffee, and turns it round to read what it says. #speaker:stage #mood:hold #line:post_story_hub5_sunil_006
    It is lukewarm! I am going to write a letter! #speaker:sunil #line:post_story_hub5_sunil_007
* [Open the stash #line:post_story_hub5_sunil_008]
    I need my things. #speaker:k04 #line:post_story_hub5_sunil_009
    Of course. Behind you, it is the dry one. They are all the dry one, now. #speaker:sunil #line:post_story_hub5_sunil_010
* [Leave him to choose #line:post_story_hub5_sunil_011]
    No hurry. #speaker:k04 #line:post_story_hub5_sunil_012
    None at all. Isn't that something? #speaker:sunil #line:post_story_hub5_sunil_013
- -> DONE

=== post_story_hub5_odalys ===
{ ending == "renewal":
    -> renewed_odalys
}
Eleven crates stand open and empty by Odalys Frame's bench. On the wall she has hung a coat, on a hook, by itself. #speaker:stage #mood:hush #line:post_story_hub5_odalys_001
K-03. His name was Aurel. It was on the inside of the collar. I had read it out for the inventory and not heard it. #speaker:odalys #line:post_story_hub5_odalys_002
The bench is functional. I am sawing up the crates. After Sector V, nobody here goes back in one. #speaker:odalys #line:post_story_hub5_odalys_003
* [Look at the coat #line:post_story_hub5_odalys_004]
    It is your coat, a little older. One pocket is sewn shut. The other has a ticket in it, for a tram. #speaker:stage #line:post_story_hub5_odalys_005
    ~ bump(trust_proptable, 2)
    ~ learn(1)
    I left that in. It is still valid. #speaker:odalys #line:post_story_hub5_odalys_006
* [Have the frame checked #line:post_story_hub5_odalys_007]
    Check the rivets. #speaker:k04 #line:post_story_hub5_odalys_008
    ~ bump(trust_proptable, 1)
    No. #speaker:odalys #line:post_story_hub5_odalys_009
    You are fine. Go outside. #speaker:odalys #line:post_story_hub5_odalys_010
* [Hold the saw #line:post_story_hub5_odalys_011]
    You hold the other end. It goes faster with two. The wood smells of wood. #speaker:stage #line:post_story_hub5_odalys_012
    Shelves, I thought. #speaker:odalys #line:post_story_hub5_odalys_013
- -> DONE

=== post_story_hub5_teddy ===
{ ending == "renewal":
    -> renewed_teddy
}
There is no sound in the Collapse Sanctuary that you do not know the reason for. Teddy Vasquez-Moll is sitting on the top step with his shoes beside him. #speaker:stage #mood:void #line:post_story_hub5_teddy_001
It stopped. You did not say anything for a bit. Thank you. I had waited such a long time, and it was so much smaller than I thought. #speaker:teddy #line:post_story_hub5_teddy_002
The console is functional, whenever you like. Sector V is off the air. I wiped the last tape, as I said I would. #speaker:teddy #line:post_story_hub5_teddy_003
* [Ask what it sounded like #line:post_story_hub5_teddy_004]
    What did you hear? #speaker:k04 #line:post_story_hub5_teddy_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    A drip. Then one that was a bit later. Then me, thinking, that is the last one. And then a bird, K. A completely unscheduled bird. #speaker:teddy #line:post_story_hub5_teddy_006
* [Sit down #line:post_story_hub5_teddy_007]
    You sit on the step. After a while he starts to hum, notices, and does not stop. #speaker:stage #line:post_story_hub5_teddy_008
* [Change a module #line:post_story_hub5_teddy_009]
    One more module. #speaker:k04 #line:post_story_hub5_teddy_010
    Go on, then. I will do it by ear. #speaker:teddy #line:post_story_hub5_teddy_011
- -> DONE

=== post_story_hub5_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Ludo Fennimore is sitting on the step he had his eye on. The last gate is where he left it, against the wall. #speaker:stage #mood:hush #line:post_story_hub5_ludo_001
You came back through. I said I would be here, and I was. It is a small thing, but I never got to finish one before. #speaker:ludo #line:post_story_hub5_ludo_002
It is functional, more or less. It is a hole in a wall. Sector V is down there, and out there is out there, and I just say good evening. #speaker:ludo #line:post_story_hub5_ludo_003
* [Ask for transit #line:post_story_hub5_ludo_004]
    Back up to Outpost-04. #speaker:k04 #line:post_story_hub5_ludo_005
    Lift or stairs? The stairs are nice at this time of day. #speaker:ludo #line:post_story_hub5_ludo_006
* [Ask if he will hang the gate again #line:post_story_hub5_ludo_007]
    Will you put it back up? #speaker:k04 #line:post_story_hub5_ludo_008
    ~ learn(1)
    I thought about it. Then I thought, no. Table. #speaker:ludo #line:post_story_hub5_ludo_009
* [Say good evening #line:post_story_hub5_ludo_010]
    Good evening, Ludo. #speaker:k04 #line:post_story_hub5_ludo_011
    He takes out his counter, looks at it, and puts it away without pressing it. #speaker:stage #mood:hold #line:post_story_hub5_ludo_012
    Good evening, K. #speaker:ludo #line:post_story_hub5_ludo_013
- -> DONE
