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
Sector V went quiet, and all the machines asked me what to do. I said, whatever you like. They went on dispensing. I was rather proud of them. #speaker:sunil #line:post_story_vending_002
So this one stays functional. Coin in, item out. It won't tell you what it thinks any more. #speaker:sunil #line:post_story_vending_003
* [Buy something #line:post_story_vending_004]
    One canister. #speaker:k04 #line:post_story_vending_005
    There. It was only ever a lever, you know. #speaker:sunil #line:post_story_vending_006
* [Ask about the chair #line:post_story_vending_007]
    You're sitting outside. #speaker:k04 #line:post_story_vending_008
    ~ learn(1)
    I like to see who I'm serving. You've got a kind visor. #speaker:sunil #line:post_story_vending_009
* [Leave him to it #line:post_story_vending_010]
    Good shift, Sunil. #speaker:k04 #line:post_story_vending_011
    It is, actually. It's a good one. #speaker:sunil #line:post_story_vending_012
- -> DONE

=== post_story_proptable ===
{ ending == "renewal":
    -> renewed_odalys
}
Odalys Frame has emptied the locked drawer in Outpost-04 and lined it with felt. She keeps her sandwich in it. #speaker:stage #mood:hush #line:post_story_proptable_001
Sector V's done, and you came back on your own feet. I looked. Both of them. #speaker:odalys #line:post_story_proptable_002
The bench is functional. Sockets, salvage, repairs. I won't ask how you are. I can see how you are. #speaker:odalys #line:post_story_proptable_003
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
The bench radio in Outpost-04 is switched on and tuned to nothing. Teddy Vasquez-Moll is listening to it with his eyes shut. #speaker:stage #mood:hold #line:post_story_dubbing_001
Sector V stopped sending at eleven minutes past. I've got it all, right up to the end. Then I've got forty seconds of nobody saying anything. It's the best thing I ever recorded. #speaker:teddy #line:post_story_dubbing_002
The console's functional, if you want your modules changed. I just wanted to say that first. #speaker:teddy #line:post_story_dubbing_003
* [Ask to hear it #line:post_story_dubbing_004]
    Play me the forty seconds. #speaker:k04 #line:post_story_dubbing_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    He turns the dial. You both listen. Somewhere in it, water runs out of a pipe and does not start again. #speaker:stage #mood:hush #line:post_story_dubbing_006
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
Ludo Fennimore has brought a chair to the Outpost-04 gate. He is sitting in it. The gate is open behind him. #speaker:stage #line:post_story_gate_001
So that was the end of the day. I saw it. It was about this big, and then it was dark, and then it was morning. Nobody'd told me about the morning. #speaker:ludo #line:post_story_gate_002
All the sectors are open, Sector V as well. The gate's functional and I'll work the pins. I just do it sitting down now. #speaker:ludo #line:post_story_gate_003
* [Ask for transit #line:post_story_gate_004]
    Open the lift. #speaker:k04 #line:post_story_gate_005
    It's open. It's always open. Mind the sill. #speaker:ludo #line:post_story_gate_006
* [Sit down beside him #line:post_story_gate_007]
    You sit on the step. He moves his feet to make room. Neither of you writes it down. #speaker:stage #mood:hold #line:post_story_gate_008
    ~ learn(1)
    It's nice, this. #speaker:ludo #line:post_story_gate_009
* [Go through #line:post_story_gate_010]
    I'll be back. #speaker:k04 #line:post_story_gate_011
    I know. I'll hear you coming. #speaker:ludo #line:post_story_gate_012
- -> DONE

// --- Outpost II ---
=== post_story_hub2_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
In the Foundry, the stash lockers stand ajar in the warm air. Sunil Abernathy-Kowal is oiling the hinges one at a time. #speaker:stage #mood:hush #line:post_story_hub2_sunil_001
Nobody's weighed a drawer since Sector V. I put a spoon in mine, to see if an alarm would go. Nothing. It's just a spoon in a drawer. #speaker:sunil #line:post_story_hub2_sunil_002
The lockers are functional. Everything you left is where you left it. #speaker:sunil #line:post_story_hub2_sunil_003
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
One furnace is lit in the Foundry, and it is small. Odalys Frame is making a hinge pin, for no order, out of a Leviathan tooth. #speaker:stage #line:post_story_hub2_odalys_001
Sector V's got no use for plate any more. So I looked at what was left and thought, doors. People will want doors. #speaker:odalys #line:post_story_hub2_odalys_002
The forge is functional. Smelt, reforge, sockets. I'll shout if it's hot. #speaker:odalys #line:post_story_hub2_odalys_003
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
The proving bay in the Foundry is dark, except for one target that Teddy Vasquez-Moll has dressed in his own coat. #speaker:stage #mood:hush #line:post_story_hub2_teddy_001
The targets used to scream. It was a tape. After Sector V I took it out, and now they just go thud. You wouldn't believe how much better I sleep. #speaker:teddy #line:post_story_hub2_teddy_002
The console's functional. Damage, timing, distance. They're real numbers, and nobody upstairs is reading them. #speaker:teddy #line:post_story_hub2_teddy_003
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
Ludo Fennimore has the Foundry altimeter in pieces on a cloth. There is no wire at the back of it. There never was. #speaker:stage #sfx:clank #line:post_story_hub2_ludo_001
I had to know. After Sector V I thought, now I can open it and nobody will shout. It's a clock, K. It's just a clock with the wrong numbers. #speaker:ludo #line:post_story_hub2_ludo_002
The lift's functional all the same. It goes where it goes. I've stopped telling people it's down. #speaker:ludo #line:post_story_hub2_ludo_003
* [Ask for transit #line:post_story_hub2_ludo_004]
    Take me through. #speaker:k04 #line:post_story_hub2_ludo_005
    Sideways it is, then. Hold the rail. #speaker:ludo #line:post_story_hub2_ludo_006
* [Set the clock #line:post_story_hub2_ludo_007]
    Then set it to the right time. #speaker:k04 #line:post_story_hub2_ludo_008
    ~ learn(1)
    He asks what time it is. You both look up at the vent, where the light is yellow and rather low. #speaker:stage #line:post_story_hub2_ludo_009
    Late afternoon, I should think. #speaker:ludo #line:post_story_hub2_ludo_010
* [Leave the pieces #line:post_story_hub2_ludo_011]
    Put it back together. #speaker:k04 #line:post_story_hub2_ludo_012
    I might. I like it better now I know. #speaker:ludo #line:post_story_hub2_ludo_013
- -> DONE

// --- Outpost III ---
=== post_story_hub3_pell ===
{ ending == "renewal":
    -> renewed_pell
}
Pell Hargreave has hung a cloth over every mirror in the Optic Sanctuary that he could reach. It took all the cloths. #speaker:stage #mood:hush #line:post_story_hub3_pell_001
Sector V stopped, and I looked up, and my reflection was a bit fatter than I'd thought. They'd been flattering us. I couldn't have that. #speaker:merchant #line:post_story_hub3_pell_002
The counter's functional. Ammunition, stims, seals. I look at you now, when I give you your change. #speaker:merchant #line:post_story_hub3_pell_003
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
Dr. Maren Solis has turned the collimator round. For the first time in its life it is pointing out of a window. #speaker:stage #mood:hush #line:post_story_hub3_solis_001
The gallery panes lost their charge when Sector V went. You can see through them now. It's mostly wall. But there's one that isn't. #speaker:solis #line:post_story_hub3_solis_002
The bench is functional, and I calibrate by hand. If I ask how you are, it's because I want to know. #speaker:solis #line:post_story_hub3_solis_003
* [Look through the collimator #line:post_story_hub3_solis_004]
    Far off, very small, something with wings crosses from one side to the other. It is not in a hurry. #speaker:stage #mood:hold #line:post_story_hub3_solis_005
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
Philippa Marrow is taking the mirrors out of the inventory. She has reached six hundred, and she is not hurrying. #speaker:stage #line:post_story_hub3_philippa_001
When Sector V closed, the three copies of each sheet turned into one. I'd got used to choosing. #speaker:philippa #line:post_story_hub3_philippa_002
The board's functional. Contracts, clearances. The orders are only suggestions now, but I still write them neatly. #speaker:philippa #line:post_story_hub3_philippa_003
* [Take a contract #line:post_story_hub3_philippa_004]
    Give me something in Prism. #speaker:k04 #line:post_story_hub3_philippa_005
    ~ bump(trust_supervisor, 1)
    Here. It isn't urgent. Nothing's been urgent for days. #speaker:philippa #line:post_story_hub3_philippa_006
* [Ask about the corridors #line:post_story_hub3_philippa_007]
    Are they still eighty wide? #speaker:k04 #line:post_story_hub3_philippa_008
    ~ learn(1)
    I measured one yesterday. Eighty-three. It's started to sag. I went and had my lunch in it. #speaker:philippa #line:post_story_hub3_philippa_009
* [Leave the desk #line:post_story_hub3_philippa_010]
    Six hundred and one. #speaker:k04 #line:post_story_hub3_philippa_011
    Six hundred and one. Thank you. #speaker:philippa #line:post_story_hub3_philippa_012
- -> DONE

=== post_story_hub3_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
The drawers of the Stash Vault slide open as you approach, one after another, slightly out of order. #speaker:stage #mood:hush #line:post_story_hub3_sunil_001
They used to do it all at once. Since Sector V they do it when they feel like it. I haven't reported them. #speaker:sunil #line:post_story_hub3_sunil_002
Storage is functional. I took the lens out from behind the slot. It makes a very nice paperweight. #speaker:sunil #line:post_story_hub3_sunil_003
* [Open the stash #line:post_story_hub3_sunil_004]
    Mine, please. #speaker:k04 #line:post_story_hub3_sunil_005
    It's that one, at the end. Give it a moment. #speaker:sunil #line:post_story_hub3_sunil_006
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
Hear it? One door. It used to be two, this one and the one that closed behind it. After Sector V the other one stopped. #speaker:ludo #line:post_story_hub3_ludo_002
It's functional. All sectors, any order. You can go down to come up, if you like. #speaker:ludo #line:post_story_hub3_ludo_003
* [Ask for transit #line:post_story_hub3_ludo_004]
    Anywhere. #speaker:k04 #line:post_story_hub3_ludo_005
    Nobody's ever asked me for that one. Get in. #speaker:ludo #line:post_story_hub3_ludo_006
* [Open it once more #line:post_story_hub3_ludo_007]
    You put your hand on the lever. It is lighter than it looks. One door opens. That is all that happens. #speaker:stage #mood:hold #line:post_story_hub3_ludo_008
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
The white has gone from the hall, a patch at a time. Behind Pell Hargreave there is now a brick wall, and he keeps touching it. #speaker:stage #mood:hush #line:post_story_hub4_pell_001
Brick. Look. Somebody laid that, badly. It was there all along. Sector V went off, and the white just sort of gave up. #speaker:merchant #line:post_story_hub4_pell_002
The counter's functional. I can read my own labels at last. This one says seals, and it is seals. #speaker:merchant #line:post_story_hub4_pell_003
* [Buy supplies #line:post_story_hub4_pell_004]
    Seals, then. #speaker:k04 #line:post_story_hub4_pell_005
    ~ bump(trust_merchant, 1)
    Seals. First box I opened, too. #speaker:merchant #line:post_story_hub4_pell_006
* [Touch the wall #line:post_story_hub4_pell_007]
    It is rough and slightly warm. One brick has a thumbprint in it, very old. #speaker:stage #line:post_story_hub4_pell_008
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
It is dark in the Bleached Sanctuary, properly dark, with one lamp in the middle. Marguerite Okonkwo-Bell is holding the switch. #speaker:stage #mood:hold #line:post_story_hub4_marguerite_001
I waited till you were here. When Sector V let go of the white, I found the lamp. One. It was behind the first wall they ever put up. #speaker:marguerite #line:post_story_hub4_marguerite_002
The bench is functional. I'll do your visor by this. But there's something I want you to see first. #speaker:marguerite #line:post_story_hub4_marguerite_003
* [Tell her to go on #line:post_story_hub4_marguerite_004]
    She switches the lamp off. High up, where there was never a ceiling, there are a great many small lights that nobody hung. #speaker:stage #line:post_story_hub4_marguerite_005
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
Philippa Marrow is sitting where the south wall was. There is a door in it now, a real one, with a draught. #speaker:stage #mood:hush #line:post_story_hub4_philippa_001
Blue pencil. You drew it in eleven times, and they rubbed it out eleven times. After Sector V, nobody came to rub it out. #speaker:philippa #line:post_story_hub4_philippa_002
The board's functional, and I've got contracts if you want them. Otherwise it's only me, and a door. #speaker:philippa #line:post_story_hub4_philippa_003
* [Open the door #line:post_story_hub4_philippa_004]
    It sticks, and then it opens. Behind it is a corridor, a bucket and a window. It is a perfectly ordinary corridor. #speaker:stage #line:post_story_hub4_philippa_005
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    Eleven nights for that. I've been through it four times today. #speaker:philippa #line:post_story_hub4_philippa_006
* [Take a contract #line:post_story_hub4_philippa_007]
    Give me work. #speaker:k04 #line:post_story_hub4_philippa_008
    ~ bump(trust_supervisor, 1)
    Frost Monolith. Somebody should go and see if it's melting. #speaker:philippa #line:post_story_hub4_philippa_009
* [Ask about the paper #line:post_story_hub4_philippa_010]
    Do you still leave paper out? #speaker:k04 #line:post_story_hub4_philippa_011
    Yes. You sleep right through now. I write on it myself. #speaker:philippa #line:post_story_hub4_philippa_012
- -> DONE

=== post_story_hub4_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
Somebody has painted the dispenser red. There is red on the floor, on the slot and on Sunil Abernathy-Kowal. #speaker:stage #line:post_story_hub4_sunil_001
I asked for red once and they sent white. Then Sector V closed, and I thought, who exactly am I asking? #speaker:sunil #line:post_story_hub4_sunil_002
It's functional underneath. Press where it's dry. #speaker:sunil #line:post_story_hub4_sunil_003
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
On Odalys Frame's bench the white bolt has turned grey along one edge. She is watching it, with her chin on her fist. #speaker:stage #mood:hush #line:post_story_hub4_odalys_001
Rust. On that one. I swear to you. It never had a mark on it until Sector V went out. #speaker:odalys #line:post_story_hub4_odalys_002
The bench is functional. Bring me what's broken and I'll mend it. Bring me what isn't, and I'll leave it alone. #speaker:odalys #line:post_story_hub4_odalys_003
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
Teddy Vasquez-Moll claps his hands once. He waits. From the far end of the hall, quite late, it comes back. #speaker:stage #mood:hold #line:post_story_hub4_teddy_001
There. It's been doing that since Sector V. You can hear how far away the wall is. #speaker:teddy #line:post_story_hub4_teddy_002
The console's functional. Modules, signals, whatever you need. I may clap while I work. #speaker:teddy #line:post_story_hub4_teddy_003
* [Clap #line:post_story_hub4_teddy_004]
    You clap. It comes back lower than his, and with a small rattle in it, from the wrist. #speaker:stage #line:post_story_hub4_teddy_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    That's you. That's what you sound like from over there. #speaker:teddy #line:post_story_hub4_teddy_006
* [Change a module #line:post_story_hub4_teddy_007]
    Rework this one. #speaker:k04 #line:post_story_hub4_teddy_008
    Give it here. Oh, it buzzes. You've been wearing yourself out. #speaker:teddy #line:post_story_hub4_teddy_009
* [Leave the hall #line:post_story_hub4_teddy_010]
    Goodbye, Teddy. #speaker:k04 #line:post_story_hub4_teddy_011
    It comes back from the wall, a moment later. Goodbye, Teddy. He looks delighted. #speaker:stage #line:post_story_hub4_teddy_012
- -> DONE

=== post_story_hub4_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Ludo Fennimore has gone over the pencil handle in ink. It still turns. #speaker:stage #line:post_story_hub4_ludo_001
I tried drawing another one, over there. Nothing. Just a drawing. So it was only that once, or only that door. Sector V would know, but there's nobody home. #speaker:ludo #line:post_story_hub4_ludo_002
The gate's functional. I wouldn't lean on it. #speaker:ludo #line:post_story_hub4_ludo_003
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
The crack behind the boiler is as wide as a door now. Pell Hargreave has put his counter in it, half in and half out. #speaker:stage #mood:hush #line:post_story_hub5_pell_001
It was a finger wide. Then Sector V let go, and the whole wall sat down, like somebody at the end of a long day. I thought, well, I'll have that. #speaker:merchant #line:post_story_hub5_pell_002
It's functional. Stims on this side. I haven't decided what goes on the other. #speaker:merchant #line:post_story_hub5_pell_003
* [Buy supplies #line:post_story_hub5_pell_004]
    Seals and cells. #speaker:k04 #line:post_story_hub5_pell_005
    ~ bump(trust_merchant, 1)
    You know, I'd no idea you were going to say that. #speaker:merchant #line:post_story_hub5_pell_006
* [Suggest umbrellas #line:post_story_hub5_pell_007]
    Umbrellas. #speaker:k04 #line:post_story_hub5_pell_008
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    He looks out through the wall for a long time. It is not raining. It might, later. #speaker:stage #mood:hold #line:post_story_hub5_pell_009
    Yes. All right. I know where there's a truck. #speaker:merchant #line:post_story_hub5_pell_010
* [Lean on the counter #line:post_story_hub5_pell_011]
    You lean there. Air comes in. Neither of you is waiting for anything. #speaker:stage #line:post_story_hub5_pell_012
    I ran out of gum in Sector III. I've only just noticed. #speaker:merchant #line:post_story_hub5_pell_013
- -> DONE

=== post_story_hub5_solis ===
{ ending == "renewal":
    -> renewed_solis
}
The water is down to a few pools. Dr. Maren Solis has set out two chairs, and there is a bandage on the arm of one. #speaker:stage #mood:hush #line:post_story_hub5_solis_001
You came back up the stairs. I had a sentence ready in case you did, and it's gone. Sit down. The shoulder. #speaker:solis #line:post_story_hub5_solis_002
The bench is functional, such as it is. After Sector V there's not much left to tune. This isn't tuning. This is a bandage. #speaker:solis #line:post_story_hub5_solis_003
* [Sit down #line:post_story_hub5_solis_004]
    It takes her four minutes. She does not measure anything. It still hurts afterwards, but less, and in a different place. #speaker:stage #line:post_story_hub5_solis_005
    ~ bump(trust_solis, 2)
    ~ learn(1)
    There. I haven't got a number for that. #speaker:solis #line:post_story_hub5_solis_006
* [Ask about Kroll #line:post_story_hub5_solis_007]
    Did Kroll come down? #speaker:k04 #line:post_story_hub5_solis_008
    ~ learn(1)
    She's on the stairs. She stops at every landing and has a look. She'd only ever known them as lamps. #speaker:solis #line:post_story_hub5_solis_009
* [Say it is within tolerance #line:post_story_hub5_solis_010]
    Within tolerance. #speaker:k04 #line:post_story_hub5_solis_011
    You're teasing me. Good heavens. Do it again. #speaker:solis #line:post_story_hub5_solis_012
- -> DONE

=== post_story_hub5_philippa ===
{ ending == "renewal":
    -> renewed_philippa
}
One box is left on the broken arch. Philippa Marrow has written AND AFTERWARD on the lid, and nothing else. #speaker:stage #mood:hush #line:post_story_hub5_philippa_001
Everybody's board had that as the last line, and nobody could tell them what it meant. So I started a box. #speaker:philippa #line:post_story_hub5_philippa_002
The chalk board's functional. Contracts on the left. Sector V's on it too, if you want to walk through it when it's quiet. #speaker:philippa #line:post_story_hub5_philippa_003
* [Look in the box #line:post_story_hub5_philippa_004]
    There is a coffee ring on a sheet of paper, a white bolt going brown, a button, and a note that says you were late. #speaker:stage #line:post_story_hub5_philippa_005
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    It isn't much yet. It's only Thursday. #speaker:philippa #line:post_story_hub5_philippa_006
* [Put something in #line:post_story_hub5_philippa_007]
    Put this in. #speaker:k04 #line:post_story_hub5_philippa_008
    ~ bump(trust_supervisor, 1)
    You give her the rivet, or a pebble, or whatever is in your pocket. She does not ask what it is for. #speaker:stage #line:post_story_hub5_philippa_009
* [Take a contract #line:post_story_hub5_philippa_010]
    Something quiet. #speaker:k04 #line:post_story_hub5_philippa_011
    The Abyss. The rings have stopped in line. They say you can see right through. #speaker:philippa #line:post_story_hub5_philippa_012
- -> DONE

=== post_story_hub5_sunil ===
{ ending == "renewal":
    -> renewed_sunil
}
The dispenser stands upright on a floor of bricks. On the public side Sunil Abernathy-Kowal is holding a coin and reading the buttons. #speaker:stage #line:post_story_hub5_sunil_001
I've been here since the end of Sector V. There are eleven things, and I packed every one of them, and I can't choose. I've never had to. #speaker:sunil #line:post_story_hub5_sunil_002
It's functional. Please, go ahead of me. I'm only looking. #speaker:sunil #line:post_story_hub5_sunil_003
* [Buy something #line:post_story_hub5_sunil_004]
    After you. #speaker:k04 #line:post_story_hub5_sunil_005
    ~ learn(1)
    He presses a button. There is a clank. He bends, takes out a can of coffee, and turns it round to read what it says. #speaker:stage #mood:hold #line:post_story_hub5_sunil_006
    It's lukewarm. Somebody could have written to me about that. #speaker:sunil #line:post_story_hub5_sunil_007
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
Eleven crates stand open and empty by Odalys Frame's bench. On the wall she has hung a coat, on a hook, by itself. #speaker:stage #mood:hush #line:post_story_hub5_odalys_001
K-03. His name was Aurel. It's on the inside of the collar. I'd read it out for the inventory, and I never heard it. #speaker:odalys #line:post_story_hub5_odalys_002
The bench is functional. I'm sawing up the crates. After Sector V, nobody here goes back in one. #speaker:odalys #line:post_story_hub5_odalys_003
* [Look at the coat #line:post_story_hub5_odalys_004]
    It is your coat, a little older. One pocket is sewn shut. The other has a ticket in it, for a tram. #speaker:stage #line:post_story_hub5_odalys_005
    ~ bump(trust_proptable, 2)
    ~ learn(1)
    I left that in. It's still valid. #speaker:odalys #line:post_story_hub5_odalys_006
* [Have the frame checked #line:post_story_hub5_odalys_007]
    Check the rivets. #speaker:k04 #line:post_story_hub5_odalys_008
    ~ bump(trust_proptable, 1)
    No. #speaker:odalys #line:post_story_hub5_odalys_009
    You're fine. Go outside. #speaker:odalys #line:post_story_hub5_odalys_010
* [Hold the saw #line:post_story_hub5_odalys_011]
    You hold the other end. It goes faster with two. The wood smells of wood. #speaker:stage #line:post_story_hub5_odalys_012
    Shelves, I thought. #speaker:odalys #line:post_story_hub5_odalys_013
- -> DONE

=== post_story_hub5_teddy ===
{ ending == "renewal":
    -> renewed_teddy
}
There is no sound in the Collapse Sanctuary that you do not know the reason for. Teddy Vasquez-Moll is sitting on the top step with his shoes beside him. #speaker:stage #mood:void #line:post_story_hub5_teddy_001
It stopped. You didn't say anything for a bit. Thank you. I'd waited such a long time, and it was so much smaller than I'd thought. #speaker:teddy #line:post_story_hub5_teddy_002
The console's functional, whenever you like. Sector V's off the air. I wiped the last tape, like I said I would. #speaker:teddy #line:post_story_hub5_teddy_003
* [Ask what it sounded like #line:post_story_hub5_teddy_004]
    What did you hear? #speaker:k04 #line:post_story_hub5_teddy_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    A drip. Then another, a bit later. Then me, thinking, that's the last one. And then a bird, K. I hadn't been told about a bird. #speaker:teddy #line:post_story_hub5_teddy_006
* [Sit down #line:post_story_hub5_teddy_007]
    You sit on the step. After a while he starts to hum, notices, and does not stop. #speaker:stage #line:post_story_hub5_teddy_008
* [Change a module #line:post_story_hub5_teddy_009]
    One more module. #speaker:k04 #line:post_story_hub5_teddy_010
    Go on, then. I'll do it by ear. #speaker:teddy #line:post_story_hub5_teddy_011
- -> DONE

=== post_story_hub5_ludo ===
{ ending == "renewal":
    -> renewed_ludo
}
Ludo Fennimore is sitting on the step he had his eye on. The last gate is where he left it, against the wall. #speaker:stage #mood:hush #line:post_story_hub5_ludo_001
You came back through. I said I'd be here, and I was. It's a small thing, but I never got to finish one before. #speaker:ludo #line:post_story_hub5_ludo_002
It's functional, more or less. It's a hole in a wall. Sector V's down there, and out there is out there, and I just say good evening. #speaker:ludo #line:post_story_hub5_ludo_003
* [Ask for transit #line:post_story_hub5_ludo_004]
    Back up to Outpost-04. #speaker:k04 #line:post_story_hub5_ludo_005
    Lift or stairs? The stairs are nice at this time of day. #speaker:ludo #line:post_story_hub5_ludo_006
* [Ask if he will hang the gate again #line:post_story_hub5_ludo_007]
    Will you put it back up? #speaker:k04 #line:post_story_hub5_ludo_008
    ~ learn(1)
    I thought about it. Then I thought, no. It'd make a good table. #speaker:ludo #line:post_story_hub5_ludo_009
* [Say good evening #line:post_story_hub5_ludo_010]
    Good evening, Ludo. #speaker:k04 #line:post_story_hub5_ludo_011
    He takes out his counter, looks at it, and puts it away without pressing it. #speaker:stage #mood:hold #line:post_story_hub5_ludo_012
    Good evening, K. #speaker:ludo #line:post_story_hub5_ludo_013
- -> DONE
