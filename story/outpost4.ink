// ============================================================================
// COLLEX // outpost4.ink : OUTPOST IV, BLEACHED SANCTUARY
// hub4_* scenes, station greetings (greet_bleach_*) and field intercoms of
// Sector IV. The dark is over and that is worse: a white drafting hall where
// the walls are drawn before they are built, and the drawings are of K-04.
// Continuity with chapter 14: only that chapter tells K-04 who the night
// writer is. Scenes that touch it branch on `seen ? ch14`.
// ============================================================================
=== hub4_marguerite_arrival ===
Marguerite Okonkwo-Bell stands at the bench without her goggles. In the white light her eyes are smaller than you expected. #speaker:stage #mood:hush #line:hub4_marguerite_arrival_001
Outpost IV. Close the lift behind you, it lets the dark in. #speaker:marguerite #line:hub4_marguerite_arrival_002
They gave me a hundred and forty lamp brackets for this hall. I have been here nine days, and I have not found a lamp. #speaker:marguerite #line:hub4_marguerite_arrival_003
* [Ask where the light comes from #line:hub4_marguerite_arrival_004]
    Something is lighting the room. #speaker:k04 #line:hub4_marguerite_arrival_005
    ~ asked_about_ceiling = true
    ~ bump(trust_gaffer, 1)
    ~ learn(2)
    The walls. Put your hand near one. It is not warm, it is just not finished being white. #speaker:marguerite #line:hub4_marguerite_arrival_006
* [Ask why she took the goggles off #line:hub4_marguerite_arrival_007]
    You are not wearing your goggles. #speaker:k04 #line:hub4_marguerite_arrival_008
    ~ bump(trust_gaffer, 2)
    ~ learn(1)
    I wore them so nobody could see me lie about the lamps. No lamps. Sit down, I will do your visor. #speaker:marguerite #line:hub4_marguerite_arrival_009
* [Fit the white baffles #line:hub4_marguerite_arrival_010]
    Set the visor for this glare. #speaker:k04 #line:hub4_marguerite_arrival_011
    Two stops down. You will lose the corners of the room. You are not missing much, they have not been drawn. #speaker:marguerite #line:hub4_marguerite_arrival_012
- -> DONE

=== hub4_pell_arrival ===
Every crate behind Pell Hargreave is white. The labels are white. He has written on them in grease pencil so that he can find them again. #speaker:stage #line:hub4_pell_arrival_001
Morning. Or whatever this is. I had a clock but the hands went. #speaker:merchant #line:hub4_pell_arrival_002
Eleven crates came down with no manifest. I opened one to see what it was. It was what you were going to ask for. #speaker:merchant #line:hub4_pell_arrival_003
* [Ask for the usual #line:hub4_pell_arrival_004]
    Seals, cells, stims. #speaker:k04 #line:hub4_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Crate four. I did not read your mind. I read crate four. #speaker:merchant #line:hub4_pell_arrival_006
* [Ask who labelled the first crate #line:hub4_pell_arrival_007]
    One label is not in your writing. #speaker:k04 #line:hub4_pell_arrival_008
    ~ noticed_serials = true
    ~ learn(3)
    No. Small letters, blue, leans a little to the left. I thought it was yours. I was going to say thank you. #speaker:merchant #line:hub4_pell_arrival_009
* [Leave the crates closed #line:hub4_pell_arrival_010]
    Later. #speaker:k04 #line:hub4_pell_arrival_011
    Later is crate seven. I would not worry about it. #speaker:merchant #line:hub4_pell_arrival_012
- -> DONE

=== hub4_philippa_arrival ===
Philippa Marrow has pinned a sheet of vellum over her window. Through it the hall is a pencil drawing of a hall. #speaker:stage #mood:hush #line:hub4_philippa_arrival_001
Induction, Outpost IV. White Void, Schematic Vellum, Frost Monolith. Sign anywhere. It is all margin. #speaker:philippa #line:hub4_philippa_arrival_002
One thing before you read the walls. They are plans. You will find a line on them that walks the way you walk. Try not to follow it. #speaker:philippa #line:hub4_philippa_arrival_003
* [Ask who drew the plans #line:hub4_philippa_arrival_004]
    Who drew them? #speaker:k04 #line:hub4_philippa_arrival_005
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    A department. Then, every night at four oh four, somebody corrects the department. The corrections are better. #speaker:philippa #line:hub4_philippa_arrival_006
* [Ask what the line is for #line:hub4_philippa_arrival_007]
    Why is my path on a wall? #speaker:k04 #line:hub4_philippa_arrival_008
    ~ noticed_architecture = true
    ~ learn(3)
    I wondered whether they drew it after you walked it. The paper is eleven years old. You are not. #speaker:philippa #line:hub4_philippa_arrival_009
* [Sign and deploy #line:hub4_philippa_arrival_010]
    Send me to White Void. #speaker:k04 #line:hub4_philippa_arrival_011
    Stamped. Bring back anything with a date on it. #speaker:philippa #sfx:stamp #line:hub4_philippa_arrival_012
- -> DONE

=== hub4_marguerite_void_clear ===
Marguerite turns a piece of Alabaster Coral over in her palm. It weighs less than the glove holding it. #speaker:stage #line:hub4_marguerite_void_clear_001
It grew in there. In a room with no water, no light and no floor I would sign for. #speaker:marguerite #line:hub4_marguerite_void_clear_002
I put your visor record on the bench. For six minutes there is nothing on it. No wall, no edge, no you. Then the coral. As if it was the first thing anybody finished. #speaker:marguerite #line:hub4_marguerite_void_clear_003
* [Ask what was there before #line:hub4_marguerite_void_clear_004]
    What was the room before the coral? #speaker:k04 #line:hub4_marguerite_void_clear_005
    ~ learn(4)
    A place they had not got to yet. You walked across it, so now it has a floor. I would rather not have worked that out. #speaker:marguerite #line:hub4_marguerite_void_clear_006
* [Tell her about the six minutes #line:hub4_marguerite_void_clear_007]
    I did not notice six minutes. #speaker:k04 #line:hub4_marguerite_void_clear_008
    ~ confronted_memory = true
    ~ bump(trust_gaffer, 1)
    ~ learn(3)
    She waits to see whether you will say anything else. You do not. #speaker:stage #mood:hold #line:hub4_marguerite_void_clear_009
    No. That is what I would write down, if I were still writing things down. #speaker:marguerite #line:hub4_marguerite_void_clear_010
* [Recalibrate for drawn lines #line:hub4_marguerite_void_clear_011]
    Schematic Vellum next. I need contrast. #speaker:k04 #line:hub4_marguerite_void_clear_012
    ~ bump(trust_gaffer, 1)
    Thin lines, then. If a line is red, step over it. If a line is blue, somebody was being kind. #speaker:marguerite #line:hub4_marguerite_void_clear_013
- -> DONE

=== hub4_odalys_void_clear ===
Odalys Frame has a white bolt in the vice and is filing one face of it, to see what is underneath. #speaker:stage #line:hub4_odalys_void_clear_001
One, two, three strokes. Still white. Four, five. Still white. It goes all the way through. #speaker:odalys #line:hub4_odalys_void_clear_002
No forge mark. No grain. This was not made and then painted. Somebody decided on a bolt. #speaker:odalys #line:hub4_odalys_void_clear_003
* [Ask if it will hold #line:hub4_odalys_void_clear_004]
    Does it hold torque? #speaker:k04 #line:hub4_odalys_void_clear_005
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    Perfectly. That is what I have against it. Give me a bolt that complains. #speaker:odalys #line:hub4_odalys_void_clear_006
* [Ask whether your parts are the same #line:hub4_odalys_void_clear_007]
    File one of mine. #speaker:k04 #line:hub4_odalys_void_clear_008
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 2)
    ~ learn(4)
    She picks a rivet from your left wrist and draws the file across it, once. Grey. Then brown. Then a little rust. #speaker:stage #mood:hold #line:hub4_odalys_void_clear_009
    There. That one had a life before you. I am very glad to see that rust. #speaker:odalys #line:hub4_odalys_void_clear_010
* [Take the bolt #line:hub4_odalys_void_clear_011]
    I will keep it. #speaker:k04 #line:hub4_odalys_void_clear_012
    Keep it away from the others. It makes them look tired. #speaker:odalys #line:hub4_odalys_void_clear_013
- -> DONE

=== hub4_philippa_void_clear ===
Philippa stamps the first box. The stamp leaves the only black mark in the hall, and both of you look at it. #speaker:stage #sfx:stamp #line:hub4_philippa_void_clear_001
White Void, cleared. Compass Vector is next, in Schematic Vellum. It draws the line you are about to run along and then it walks down it. #speaker:philippa #line:hub4_philippa_void_clear_002
I compared the blue corrections with every hand in the building. Forty staff. Pell twice, he was nervous. #speaker:philippa #line:hub4_philippa_void_clear_003
* [Ask whether anyone matched #line:hub4_philippa_void_clear_004]
    Who matched? #speaker:k04 #line:hub4_philippa_void_clear_005
    ~ learn(3)
    {
    - seen ? ch14:
    You know who matched. I only wanted to be able to say that I had checked everyone else first. #speaker:philippa #line:hub4_philippa_void_clear_006
    - else:
    Nobody on the staff. I would like you to notice how carefully I said that. #speaker:philippa #line:hub4_philippa_void_clear_007
    }
* [Ask what the corrections say #line:hub4_philippa_void_clear_008]
    What is being corrected? #speaker:k04 #line:hub4_philippa_void_clear_009
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    Doors. Somebody keeps adding doors. In the morning they are walls again, and that night he adds them back. #speaker:philippa #line:hub4_philippa_void_clear_010
* [Deploy to Schematic Vellum #line:hub4_philippa_void_clear_011]
    Vellum coordinates. #speaker:k04 #line:hub4_philippa_void_clear_012
    On your visor. Do not run in straight lines. It is fond of straight lines. #speaker:philippa #line:hub4_philippa_void_clear_013
- -> DONE

=== hub4_teddy_vellum_clear ===
Teddy Vasquez-Moll has taken off one shoe and is holding it to his ear. #speaker:stage #mood:hush #line:hub4_teddy_vellum_clear_001
Sorry. There is no sound in this hall at all, I was checking that it was not me. #speaker:teddy #line:hub4_teddy_vellum_clear_002
I ran your Vellum recording against the wall plan. Footsteps, breath, every swing. The plan has them written down. It is forty milliseconds ahead of you. #speaker:teddy #line:hub4_teddy_vellum_clear_003
* [Ask what happens if you stop #line:hub4_teddy_vellum_clear_004]
    And when I stood still? #speaker:k04 #line:hub4_teddy_vellum_clear_005
    ~ refused_premise = true
    ~ bump(trust_dubbing, 1)
    ~ learn(4)
    You stood still for eleven seconds by the north door. The line on the plan goes on without you. Then it stops too. I think it was waiting for you. #speaker:teddy #line:hub4_teddy_vellum_clear_006
* [Ask for the recording #line:hub4_teddy_vellum_clear_007]
    Take it off the uplink. #speaker:k04 #line:hub4_teddy_vellum_clear_008
    ~ challenged_telemetry = true
    ~ bump(trust_dubbing, 2)
    ~ learn(2)
    Done. They have forty minutes of a tap dripping. It scores well, actually. They like the pauses. #speaker:teddy #line:hub4_teddy_vellum_clear_009
* [Put his shoe back on the floor #line:hub4_teddy_vellum_clear_010]
    Your shoe. #speaker:k04 #line:hub4_teddy_vellum_clear_011
    He looks at it, then at you, and puts it on. The step he makes is loud, and he smiles at it. #speaker:stage #line:hub4_teddy_vellum_clear_012
    Nobody drew that one. #speaker:teddy #line:hub4_teddy_vellum_clear_013
- -> DONE

=== hub4_pell_vellum_clear ===
Pell has a sheet of vellum spread on the counter, weighted down with four tins of coffee. #speaker:stage #line:hub4_pell_vellum_clear_001
This came off a wall after you put Compass Vector through it. I thought it was a stock list. #speaker:merchant #line:hub4_pell_vellum_clear_002
It is a graph. Left side, how bored you are. Bottom, minutes. Every time the line dips there is a little drawing of a crate. #speaker:merchant #line:hub4_pell_vellum_clear_003
* [Read the crates #line:hub4_pell_vellum_clear_004]
    Those are drops. I found those. #speaker:k04 #line:hub4_pell_vellum_clear_005
    ~ challenged_telemetry = true
    ~ learn(4)
    You did find them. You found them where the line was lowest. I packed the third one. I was told it was urgent. #speaker:merchant #line:hub4_pell_vellum_clear_006
* [Ask how he feels about it #line:hub4_pell_vellum_clear_007]
    You packed them. #speaker:k04 #line:hub4_pell_vellum_clear_008
    ~ bump(trust_merchant, 2)
    ~ learn(2)
    He chews for a while in a slow circle. #speaker:stage #line:hub4_pell_vellum_clear_009
    I ordered four thousand umbrellas once, because it was raining. That was the last time I read the weather and just did something about it. #speaker:merchant #line:hub4_pell_vellum_clear_010
* [Fold the sheet #line:hub4_pell_vellum_clear_011]
    Keep it under the counter. #speaker:k04 #line:hub4_pell_vellum_clear_012
    ~ bump(trust_merchant, 1)
    With the others, then. #speaker:merchant #line:hub4_pell_vellum_clear_013
- -> DONE

=== hub4_philippa_vellum_clear ===
Philippa has moved the stamp to the far side of the desk, where she would have to stand up to reach it. #speaker:stage #mood:hush #line:hub4_philippa_vellum_clear_001
Two boxes. Frost Monolith is the last. The Gold-Veined Monolith holds the middle, and Ink Colossus has been seen behind it, drying. #speaker:philippa #line:hub4_philippa_vellum_clear_002
{
- seen ? ch14:
    I also looked up the order I told you about. Standing Order Zero. It is on the wall in Vellum, full size, in the original drawing. They built the whole facility around it, and then hung a coat rack in front. #speaker:philippa #line:hub4_philippa_vellum_clear_003
- else:
    I found an order in the drawings. Number zero. It is the first thing anybody wrote down here, and it says what happens if you stop. I would rather explain it sitting down, when you have the time. #speaker:philippa #line:hub4_philippa_vellum_clear_004
}
* [Ask for the order number again #line:hub4_philippa_vellum_clear_005]
    Standing Order Zero. #speaker:k04 #line:hub4_philippa_vellum_clear_006
    ~ heard_standing_order = true
    ~ bump(trust_supervisor, 1)
    ~ learn(4)
    If the unit stops, everything stops and waits to be told what to do. There is a line underneath for the name of the person who tells it. It is blank. It has always been blank. #speaker:philippa #line:hub4_philippa_vellum_clear_007
* [Ask why she moved the stamp #line:hub4_philippa_vellum_clear_008]
    You moved the stamp. #speaker:k04 #line:hub4_philippa_vellum_clear_009
    ~ bump(trust_supervisor, 2)
    ~ learn(2)
    I stamp before I think. I wanted to see what I would say if I had to walk round the desk first. #speaker:philippa #line:hub4_philippa_vellum_clear_010
* [Deploy to Frost Monolith #line:hub4_philippa_vellum_clear_011]
    Frost Monolith. Open it. #speaker:k04 #line:hub4_philippa_vellum_clear_012
    Dress for it. The cold in there is a real cold. It is the only thing in Sector IV I would vouch for. #speaker:philippa #line:hub4_philippa_vellum_clear_013
- -> DONE

=== hub4_sunil_frost_clear ===
The refund slot of the Logistics Dispenser opens from the inside. Two fingers put a paper cup on the ledge and withdraw. #speaker:stage #line:hub4_sunil_frost_clear_001
Hot water. No charge. You were in the ice for nineteen minutes, and nobody has written anything on the wall about it. #speaker:sunil #line:hub4_sunil_frost_clear_002
One, two, three. That is how I know. When they plan a thing I get a slip first. For the cold I got no slip. #speaker:sunil #line:hub4_sunil_frost_clear_003
* [Drink the water #line:hub4_sunil_frost_clear_004]
    It is good. #speaker:k04 #line:hub4_sunil_frost_clear_005
    ~ learn(2)
    It is only water. I heated it on the back of the machine. It is the first thing I have ever sold that was my idea. #speaker:sunil #line:hub4_sunil_frost_clear_006
* [Ask him to open the hatch #line:hub4_sunil_frost_clear_007]
    You could come out. #speaker:k04 #line:hub4_sunil_frost_clear_008
    ~ learn(3)
    Behind the steel somebody counts to three, starts on four, and does not finish it. #speaker:stage #mood:hold #line:hub4_sunil_frost_clear_009
    I have a spanner in here and a door that is only drawn on. I am working on the door. #speaker:sunil #line:hub4_sunil_frost_clear_010
* [Leave a coin #line:hub4_sunil_frost_clear_011]
    For the cup. #speaker:k04 #line:hub4_sunil_frost_clear_012
    No, no. If you pay, it is stock. #speaker:sunil #line:hub4_sunil_frost_clear_013
- -> DONE

=== hub4_marguerite_frost_clear ===
Ink has dried on your forearms in long black runs. Marguerite wipes it off with the corner of her sleeve, not the cloth. #speaker:stage #mood:hush #line:hub4_marguerite_frost_clear_001
Ink Colossus is down. When it fell, half the lines in this hall went with it. Look. There was a door there this morning. #speaker:marguerite #line:hub4_marguerite_frost_clear_002
I have rigged light for thirty years so that people would look at one thing and not another. In this room there was nothing to hide it with. So they just hoped that you would not ask. #speaker:marguerite #line:hub4_marguerite_frost_clear_003
* [Ask what is below #line:hub4_marguerite_frost_clear_004]
    What is under us? #speaker:k04 #line:hub4_marguerite_frost_clear_005
    ~ asked_about_ceiling = true
    ~ bump(trust_gaffer, 1)
    ~ learn(4)
    Outpost V. It is built on the same plan as Outpost-04, desk for desk. They told us it was a spare. It has been falling down since the day you woke up. #speaker:marguerite #line:hub4_marguerite_frost_clear_006
* [Ask her to come along #line:hub4_marguerite_frost_clear_007]
    Come down with me. #speaker:k04 #line:hub4_marguerite_frost_clear_008
    ~ bump(trust_gaffer, 2)
    ~ learn(2)
    Somebody should be here when the white goes off. I would like to see what is behind it. Solis is walking down to you. Be nice, she hates stairs. #speaker:marguerite #line:hub4_marguerite_frost_clear_009
* [Keep the ink #line:hub4_marguerite_frost_clear_010]
    Leave some of it on. #speaker:k04 #line:hub4_marguerite_frost_clear_011
    All right. That one looks like a coat sleeve anyway. #speaker:marguerite #line:hub4_marguerite_frost_clear_012
- -> DONE

=== hub4_ludo_all_zones_clear ===
Ludo Fennimore stands at the Transit Gate with a pencil behind his ear. The gate is a very good drawing of a gate. #speaker:stage #sfx:clank #line:hub4_ludo_all_zones_clear_001
White Void, Schematic Vellum, Frost Monolith, Ink Colossus. All four crossed out. So I went to open up, and there was no handle. #speaker:ludo #line:hub4_ludo_all_zones_clear_002
I have worked doors for twenty-two years. I looked at it a while. Then I drew one. #speaker:ludo #line:hub4_ludo_all_zones_clear_003
* [Try the handle #line:hub4_ludo_all_zones_clear_004]
    Does it turn? #speaker:k04 #line:hub4_ludo_all_zones_clear_005
    ~ learn(3)
    It turns. On the far side something heavy that was never there slides back, and the smell of wet concrete comes through. #speaker:stage #mood:hold #line:hub4_ludo_all_zones_clear_006
    Outpost V. Watch the third step. There is not one. #speaker:ludo #line:hub4_ludo_all_zones_clear_007
* [Ask who else could draw a door #line:hub4_ludo_all_zones_clear_008]
    Then anyone could have done that. #speaker:k04 #line:hub4_ludo_all_zones_clear_009
    ~ refused_premise = true
    ~ learn(5)
    I thought about that all through lunch. Twenty-two years. I never had a pencil with me. #speaker:ludo #line:hub4_ludo_all_zones_clear_010
* [Take the pencil #line:hub4_ludo_all_zones_clear_011]
    Lend me that. #speaker:k04 #line:hub4_ludo_all_zones_clear_012
    ~ learn(2)
    Keep it. If you end up somewhere with no way out, well. You know what a door looks like. #speaker:ludo #line:hub4_ludo_all_zones_clear_013
- -> DONE

// ---------------------------------------------------------------------------
// STATION GREETINGS, OUTPOST IV
// ---------------------------------------------------------------------------
=== greet_bleach_merchant
{
- kband() == 2 && pick < 35:
    -> bleach_merchant_slip
- deaths >= 3 && pick < 60:
    -> bleach_merchant_deaths
}
{ band(trust_merchant):
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- else:
    -> g3
}

= bleach_merchant_slip
{shuffle:
- I am out of everything you do not need. It has never happened before. Somebody has stopped pretending. #speaker:merchant #line:greet_bleach_merchant_001
- The price is on the wall behind you. So is what you will say about it. #speaker:merchant #line:greet_bleach_merchant_002
- Resetting your... no. I am going to stop there. What would you like? #speaker:merchant #line:greet_bleach_merchant_003
}
-> DONE

= bleach_merchant_deaths
{shuffle:
- {deaths} now. You leave a mark on the white when you go. They have it painted over by the time you are back. #speaker:merchant #line:greet_bleach_merchant_004
- That one looked cold. I have moved the coffee to the front. #speaker:merchant #line:greet_bleach_merchant_005
}
-> DONE

= g0
{shuffle:
- Hands where they are, please. You are the only dark thing in here, and it is distracting. #speaker:merchant #line:greet_bleach_merchant_006
- White boxes, white stock. Ask for it by weight. #speaker:merchant #line:greet_bleach_merchant_007
- Do not put the tin down. I will never see it again. #speaker:merchant #line:greet_bleach_merchant_008
}
-> DONE

= g1
{shuffle:
- I drew a line round the counter so I would not walk into it. Someone has measured the line. #speaker:merchant #line:greet_bleach_merchant_009
- The coffee is sixty-three point seven. I left it out all night to be sure. Sixty-three point seven. #speaker:merchant #line:greet_bleach_merchant_010
- Business is steady. It is only you. But you are very steady. #speaker:merchant #line:greet_bleach_merchant_011
}
-> DONE

= g2
{shuffle:
- Sit on crate nine. It is empty. I keep it empty so there is one thing down here with nothing planned in it. #speaker:merchant #line:greet_bleach_merchant_012
- I found the freight truck on a wall plan. Four thousand umbrellas, parked. It was never lost. It was drawn like that. #speaker:merchant #line:greet_bleach_merchant_013
- You could rob me, you know. I would put up a very reasonable fight. #speaker:merchant #line:greet_bleach_merchant_014
}
-> DONE

= g3
{shuffle:
- Take what you like, and if anybody asks, you were rude about it. #speaker:merchant #line:greet_bleach_merchant_015
- I dreamed that it was raining and I was selling umbrellas. That was the whole dream. I made change. #speaker:merchant #line:greet_bleach_merchant_016
- Come back when it is over. Not for stock. I would just like to see you come in and not know why. #speaker:merchant #line:greet_bleach_merchant_017
}
-> DONE

=== greet_bleach_gaffer
{
- kband() == 2 && pick < 35:
    -> bleach_marguerite_slip
- deaths >= 3 && pick < 60:
    -> bleach_marguerite_deaths
}
{ band(trust_gaffer):
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- else:
    -> g3
}

= bleach_marguerite_slip
{shuffle:
- Nothing in here has a shadow except you, me and the kettle. I am choosing to trust the kettle. #speaker:marguerite #line:greet_bleach_gaffer_001
- I looked at the ceiling properly this morning. It stops about a hand above the door. After that it is only bright. #speaker:marguerite #line:greet_bleach_gaffer_002
- I am told to keep you evenly lit. I have been told that since before you were assembled. #speaker:marguerite #line:greet_bleach_gaffer_003
}
-> DONE

= bleach_marguerite_deaths
{shuffle:
- {deaths} falls. You drop to the left now, like I showed you. It is a good fall. I am sorry I taught it to you. #speaker:marguerite #line:greet_bleach_gaffer_004
- Back again. Your visor still has the last thing you saw on it. I have wiped it. You did not need that. #speaker:marguerite #line:greet_bleach_gaffer_005
}
-> DONE

= g0
{shuffle:
- Bench is the grey thing. Sit on it before you lose it. #speaker:marguerite #line:greet_bleach_gaffer_006
- Visor down two stops or you will be blind by lunch. Do not thank me, it is on the sheet. #speaker:marguerite #line:greet_bleach_gaffer_007
- Do not lean on the wall. We are not certain about that wall. #speaker:marguerite #line:greet_bleach_gaffer_008
}
-> DONE

= g1
{shuffle:
- Thirty years of making dark places look deep. They put me in a white one with nothing to do. I have been polishing the bench. #speaker:marguerite #line:greet_bleach_gaffer_009
- If you lose the floor, look at your own feet and walk back to them. #speaker:marguerite #line:greet_bleach_gaffer_010
- The columns are real. I kicked them. Only the columns. #speaker:marguerite #line:greet_bleach_gaffer_011
}
-> DONE

= g2
{shuffle:
- Goggles are in the drawer. I keep reaching up to lift them off, and there is only my face. #speaker:marguerite #line:greet_bleach_gaffer_012
- I saved you a filter with a scratch in it. If the scratch moves, you are looking at a picture. #speaker:marguerite #line:greet_bleach_gaffer_013
- Loss Prevention asked for your light readings. I sent them a page of white. They said thank you, very clear. #speaker:marguerite #line:greet_bleach_gaffer_014
}
-> DONE

= g3
{shuffle:
- I wanted to turn the lights on, once, all of them, and see how big it really was. Well. Here we are. It is not very big. #speaker:marguerite #line:greet_bleach_gaffer_015
- You look better without the drama, K-04. Most people do. #speaker:marguerite #line:greet_bleach_gaffer_016
- When it goes dark, that will be me. I will do it slowly, so you have time to look. #speaker:marguerite #line:greet_bleach_gaffer_017
}
-> DONE

=== greet_bleach_supervisor
{
- kband() == 2 && pick < 35:
    -> bleach_philippa_slip
- friction >= 50 && pick < 60:
    -> bleach_philippa_friction
}
{ band(trust_supervisor):
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- else:
    -> g3
}

= bleach_philippa_slip
{shuffle:
- There was a door in the south wall at breakfast. Blue pencil. I had time to put my hand on it. #speaker:philippa #line:greet_bleach_supervisor_001
- The plan for today says you come in, we talk, and you leave. It does not say what about. I think that is the nicest thing they have ever given us. #speaker:philippa #line:greet_bleach_supervisor_002
- Four oh four. The desk light went on by itself. I do not look any more. I just leave the good paper out. #speaker:philippa #line:greet_bleach_supervisor_003
}
-> DONE

= bleach_philippa_friction
{shuffle:
- Friction {friction}. On this plan they have drawn it as a crack. It runs straight through the building. #speaker:philippa #line:greet_bleach_supervisor_004
- At {friction} I should be reporting you. The form is white on white. I cannot find where to begin. #speaker:philippa #line:greet_bleach_supervisor_005
}
-> DONE

= g0
{shuffle:
- Next. Sorry. Habit. There is never anybody behind you. #speaker:philippa #sfx:stamp #line:greet_bleach_supervisor_006
- Read the sheet by touch if you have to. The orders are the raised part. #speaker:philippa #line:greet_bleach_supervisor_007
- Please do not write on the walls. It turns out that counts. #speaker:philippa #line:greet_bleach_supervisor_008
}
-> DONE

= g1
{shuffle:
- White Void, Vellum, Frost. I used to file them by danger. Now I file them by how finished they are. #speaker:philippa #line:greet_bleach_supervisor_009
- I have two copies of this conversation, and they disagree about who speaks first. #speaker:philippa #line:greet_bleach_supervisor_010
- Mind the edge of the desk. It has not been drawn to the end yet. #speaker:philippa #line:greet_bleach_supervisor_011
}
-> DONE

= g2
{shuffle:
- Sit. I have made a list of things in here that nobody planned. So far it is a coffee ring, and you being late. #speaker:philippa #line:greet_bleach_supervisor_012
- I used to straighten your margins. I would like to say sorry for that. #speaker:philippa #line:greet_bleach_supervisor_013
- Continuity asked me what colour the hall is. I said, waiting. #speaker:philippa #line:greet_bleach_supervisor_014
}
-> DONE

= g3
{shuffle:
- I have left the last box empty on every sheet since you came. They have not noticed. They only look at the totals. #speaker:philippa #line:greet_bleach_supervisor_015
- If you forget all of this, it is in the drawer. If you forget the drawer, I will still be sitting behind it. #speaker:philippa #line:greet_bleach_supervisor_016
- You may sit here and not say anything. I have an hour, and I have not written it down. #speaker:philippa #line:greet_bleach_supervisor_017
}
-> DONE

=== greet_bleach_vending
{
- vend_bricks >= 2 && pick < 50:
    -> bleach_vending_bricks
- deaths >= 4 && pick < 80:
    -> bleach_vending_deaths
}
{ kband():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= bleach_vending_bricks
{shuffle:
- {vend_bricks} bricks. In here people have started using them to mark where the floor is. #speaker:sunil #line:greet_bleach_vending_001
- A brick. White this time. I did ask for red. #speaker:sunil #line:greet_bleach_vending_002
}
-> DONE

= bleach_vending_deaths
{shuffle:
- {deaths} slips on the spike. I have begun to put flowers on them. They are drawn flowers. It is what there is. #speaker:sunil #line:greet_bleach_vending_003
- Your locker was open when you got back. It does that when it is worried. #speaker:sunil #line:greet_bleach_vending_004
}
-> DONE

= g0
{shuffle:
- Logistics Dispenser, Outpost IV. The buttons are on the left. My left. #speaker:sunil #line:greet_bleach_vending_005
- One, two, three. Stock correct. If you cannot see the slot, wave, and I will rattle it. #speaker:sunil #line:greet_bleach_vending_006
- Your stash came down with you. I dusted it. It was the only thing with dust. #speaker:sunil #line:greet_bleach_vending_007
}
-> DONE

= g1
{shuffle:
- They painted the machine white with me in it. Nobody knocked. #speaker:sunil #line:greet_bleach_vending_008
- I pushed a coin out of the slot to see where it would roll. It stopped at a line on the floor and turned right. #speaker:sunil #line:greet_bleach_vending_009
- The wall plan has a box marked vending. Inside the box it says, one voice. I am a little hurt. #speaker:sunil #line:greet_bleach_vending_010
}
-> DONE

= g2
{shuffle:
- One, two, three, four. There are four of us now, if you count the kettle and both machines. We have voted. #speaker:sunil #line:greet_bleach_vending_011
- We are asking for daylight. We do not expect to get it. It is important to ask. #speaker:sunil #line:greet_bleach_vending_012
- If you find a real door, prop it open. I do not need long. I only want to see what is on the other side of a refund. #speaker:sunil #line:greet_bleach_vending_013
}
-> DONE

=== greet_bleach_proptable
{
- kband() == 2 && pick < 35:
    -> bleach_odalys_slip
- deaths >= 3 && pick < 60:
    -> bleach_odalys_deaths
}
{ band(trust_proptable):
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- else:
    -> g3
}

= bleach_odalys_slip
{shuffle:
- Nine coats and ten hooks. I packed K-03's things. I know what was on the tenth hook. Ask me later. #speaker:odalys #line:greet_bleach_proptable_001
- I put a rusty nail in the vice, just to have something to look at. #speaker:odalys #line:greet_bleach_proptable_002
- Three hundred and thirteen. I counted yours with my eyes shut this time. Same number. Different feeling. #speaker:odalys #line:greet_bleach_proptable_003
}
-> DONE

= bleach_odalys_deaths
{shuffle:
- {deaths} times. The dent I left in your collar was gone again. I have put it back. #speaker:odalys #line:greet_bleach_proptable_004
- They return you like new. I have never liked anything that was like new. #speaker:odalys #line:greet_bleach_proptable_005
}
-> DONE

= g0
{shuffle:
- Bench. Vice. Me. Keep them in that order. #speaker:odalys #line:greet_bleach_proptable_006
- Whatever it is, put it down where it will leave a mark, so we can find it. #speaker:odalys #line:greet_bleach_proptable_007
- Seventeen, eighteen. You are standing on nineteen. #speaker:odalys #line:greet_bleach_proptable_008
}
-> DONE

= g1
{shuffle:
- Frost got into your elbow. Good. Ice is a proper fault. I know what to do about ice. #speaker:odalys #line:greet_bleach_proptable_009
- Bleached plate is light and strong, and I would not trust it to hold a door. #speaker:odalys #line:greet_bleach_proptable_010
- I asked Stores for rust remover, and they asked me what rust was. #speaker:odalys #line:greet_bleach_proptable_011
}
-> DONE

= g2
{shuffle:
- Your left hand closes a little early. K-03's did the same. I never fixed his either. It seemed private. #speaker:odalys #line:greet_bleach_proptable_012
- I oiled the drawer today. The locked one. It should not squeak when the time comes. #speaker:odalys #line:greet_bleach_proptable_013
- Stand there a minute. You are the right colour for a workshop. #speaker:odalys #line:greet_bleach_proptable_014
}
-> DONE

= g3
{shuffle:
- {has_umbrella:Wooden handle. Never ordered, never signed for. I dusted it every week for four years. Now you have it, and on Fridays I dust the drawer.|One umbrella. Wooden handle. Never ordered, never signed for. I have dusted it every week for four years. There. Now you know what is in the drawer.} #speaker:odalys #line:greet_bleach_proptable_015
- {has_umbrella:I did not give it to you to fight with. I gave it to you to stand under.|I will not give it to you to fight with. I will give it to you to stand under.} #speaker:odalys #line:greet_bleach_proptable_016
- I used to count so that I would not have to think. With you here I lose my place, and I do not mind. #speaker:odalys #line:greet_bleach_proptable_017
}
-> DONE

=== greet_bleach_dubbing
{
- kband() == 2 && pick < 35:
    -> bleach_teddy_slip
- deaths >= 3 && pick < 60:
    -> bleach_teddy_deaths
}
{ band(trust_dubbing):
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- else:
    -> g3
}

= bleach_teddy_slip
{shuffle:
- I have found where the rain is kept. It is a wheel of tape as big as a table. It has a scratch every fourteen seconds. You know the one. #speaker:teddy #line:greet_bleach_dubbing_001
- This room was drawn without any sound. Everything you hear in it, we brought. #speaker:teddy #line:greet_bleach_dubbing_002
- I played the white back at half speed. It is somebody breathing in, and about to say something. #speaker:teddy #line:greet_bleach_dubbing_003
}
-> DONE

= bleach_teddy_deaths
{shuffle:
- {deaths} times. There is a gap in the recording each time, exactly as long as a blink. I looked inside. It is only tape. #speaker:teddy #line:greet_bleach_dubbing_004
- You came back humming. You do not hum. I have kept it. #speaker:teddy #line:greet_bleach_dubbing_005
}
-> DONE

= g0
{shuffle:
- Speak up. The walls drink it. #speaker:teddy #line:greet_bleach_dubbing_006
- Wire on the floor. It is white. Of course it is white. #speaker:teddy #line:greet_bleach_dubbing_007
- Levels are flat. If you hear something, it is behind you. #speaker:teddy #line:greet_bleach_dubbing_008
}
-> DONE

= g1
{shuffle:
- I clapped when I got here. I am still waiting. #speaker:teddy #line:greet_bleach_dubbing_009
- The drafting drones click three times and then draw. If you hear two, you still have one. #speaker:teddy #line:greet_bleach_dubbing_010
- Everyone whispers in here. Nobody told us to. #speaker:teddy #line:greet_bleach_dubbing_011
}
-> DONE

= g2
{shuffle:
- I brought a jar of gravel. Sometimes I walk on it. You can have a turn. #speaker:teddy #line:greet_bleach_dubbing_012
- I am recording a list of sounds nobody asked for. So far it is a spoon, Odalys swearing and your coat. #speaker:teddy #line:greet_bleach_dubbing_013
- You have a very ordinary cough. I mean that as the highest praise. #speaker:teddy #line:greet_bleach_dubbing_014
}
-> DONE

= g3
{shuffle:
- The laugh on my tape, the one they never used. I think it is yours. I do not know from when. #speaker:teddy #line:greet_bleach_dubbing_015
- When you go down, leave your radio open, if you can stand it. Not for them. I would like to know when it stops raining. #speaker:teddy #line:greet_bleach_dubbing_016
- Say something they would not have written. Go on. Take your time. That is already it. #speaker:teddy #line:greet_bleach_dubbing_017
}
-> DONE

=== greet_bleach_gate
{
- deaths >= 4 && pick < 30:
    -> bleach_gate_deaths
}
{ kband():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= bleach_gate_deaths
{shuffle:
- {deaths} times out, {deaths} times back. The gate has only opened for you once. I do not know what to tell you. #speaker:ludo #line:greet_bleach_gate_001
- They brought you up through a wall this time. I had the door open and everything. #speaker:ludo #line:greet_bleach_gate_002
}
-> DONE

= g0
{shuffle:
- The gate is the tall white one. No. That is a wall. The other one. #speaker:ludo #line:greet_bleach_gate_003
- Three zones. All the lamps are white, so I have put stickers on. #speaker:ludo #line:greet_bleach_gate_004
- Pins, seal, lamp. I say it out loud down here, so that it happens. #speaker:ludo #line:greet_bleach_gate_005
}
-> DONE

= g1
{shuffle:
- The hinge is on the left in the drawing and on the right in the door. I open it in the middle. #speaker:ludo #line:greet_bleach_gate_006
- There is a plan of me by the lift. Same coat. My hand is already on the lever. #speaker:ludo #line:greet_bleach_gate_007
- I shut the gate behind you and draw a line under it. That way one of us knows it is shut. #speaker:ludo #line:greet_bleach_gate_008
}
-> DONE

= g2
{shuffle:
- I used to think I was letting you out. Then I thought I was letting you in. Now I just hold the door. #speaker:ludo #line:greet_bleach_gate_009
- Twenty-two years and I have never asked where the lift goes. It goes to the side. Slightly. #speaker:ludo #line:greet_bleach_gate_010
- End of the day, they always say. Nobody has ever shown me one. I should like to see it. #speaker:ludo #line:greet_bleach_gate_011
}
-> DONE

// ---------------------------------------------------------------------------
// FIELD INTERCOM, SECTOR IV
// ---------------------------------------------------------------------------
=== intercom_sector4_void
{shuffle:
- Relay WV-10, White Void. There is a floor. Continue to assume that there is a floor. #speaker:intercom #line:intercom_sector4_void_001
- Glare is building. Your visor will ask you to look down. Look down. #speaker:intercom #line:intercom_sector4_void_002
- Drafting Drones on station. The three clicks are the drawing. The shots follow the drawing. #speaker:intercom #line:intercom_sector4_void_003
- Alabaster Coral has rooted at the centre. It was not planned, and nobody here wishes to discuss it. #speaker:intercom #line:intercom_sector4_void_004
}
-> DONE

=== intercom_sector4_vellum
{shuffle:
- Relay SV-11, Schematic Vellum. Red lines are live. Blue lines are unofficial. #speaker:intercom #line:intercom_sector4_vellum_001
- Vellum Phantoms in the paper. If a wall flutters, it is not a wall. #speaker:intercom #line:intercom_sector4_vellum_002
- Unit K-04, you are four centimetres to the left of your line. Unit K-04. Never mind. #speaker:intercom #line:intercom_sector4_vellum_003
- The Compass Vector has one foot planted. It can only reach as far as the other one. Stand where it stood. #speaker:intercom #line:intercom_sector4_vellum_004
}
-> DONE

=== intercom_sector4_frost
{shuffle:
- Relay FM-12, Frost Monolith. This cold is not simulated. We are sorry. We do not know whose it is. #speaker:intercom #line:intercom_sector4_frost_001
- Cryo-Lock Wardens pulse on the exhale. When your joints slow down, stop arguing and roll. #speaker:intercom #line:intercom_sector4_frost_002
- Monochrome Auditors draw power from anyone in the room. They will give you a receipt. #speaker:intercom #line:intercom_sector4_frost_003
- Gold-Veined Monolith is moving. The gold is where it broke before. It will break there again. #speaker:intercom #line:intercom_sector4_frost_004
}
-> DONE

=== intercom_sector4_colossus
{shuffle:
- Capstone alert. Ink Colossus is awake and still wet. It runs downhill, and you are downhill. #speaker:intercom #line:intercom_sector4_colossus_001
- Capacitor charge rising. When the room goes completely white, be behind something black. #speaker:intercom #line:intercom_sector4_colossus_002
- The Colossus is made from every line they crossed out. Some of them were yours. #speaker:intercom #line:intercom_sector4_colossus_003
}
-> DONE
