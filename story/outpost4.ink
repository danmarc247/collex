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
Outpost IV. Shut the lift behind you, would you? It lets the dark in. #speaker:marguerite #line:hub4_marguerite_arrival_002
They gave me a hundred and forty lamp brackets for this hall. I've been here nine days, and I haven't found a lamp. #speaker:marguerite #line:hub4_marguerite_arrival_003
* [Ask where the light comes from #line:hub4_marguerite_arrival_004]
    Something's lighting the room. #speaker:k04 #line:hub4_marguerite_arrival_005
    ~ bump(trust_gaffer, 1)
    ~ learn(2)
    It's the walls. Put your hand near one. It isn't warm. It's just not finished being white. #speaker:marguerite #line:hub4_marguerite_arrival_006
* [Ask why she took the goggles off #line:hub4_marguerite_arrival_007]
    You're not wearing your goggles. #speaker:k04 #line:hub4_marguerite_arrival_008
    ~ bump(trust_gaffer, 2)
    ~ learn(1)
    I wore them so nobody'd see my face when I lied about the lamps. There's no lamps here. Sit down, I'll do your visor. #speaker:marguerite #line:hub4_marguerite_arrival_009
* [Fit the white baffles #line:hub4_marguerite_arrival_010]
    Do something about the glare. #speaker:k04 #line:hub4_marguerite_arrival_011
    That's two stops down. You'll lose the corners of the room. It's all right, nobody's drawn them yet. #speaker:marguerite #line:hub4_marguerite_arrival_012
- -> DONE

=== hub4_pell_arrival ===
Every crate behind Pell Hargreave is white. So are the labels. He has written on them in grease pencil, large, so that he can find them again. #speaker:stage #line:hub4_pell_arrival_001
Morning. If it is. I had a clock, but the hands went. #speaker:merchant #line:hub4_pell_arrival_002
Eleven crates came down, and no list. I opened one to see, and it was what you're about to ask me for. #speaker:merchant #line:hub4_pell_arrival_003
* [Ask for the usual #line:hub4_pell_arrival_004]
    Seals. Cells. Stims. #speaker:k04 #line:hub4_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    Crate four. I'm not clever, K-04. I've just read crate four. #speaker:merchant #line:hub4_pell_arrival_006
* [Ask who labelled the first crate #line:hub4_pell_arrival_007]
    That label isn't in your writing. #speaker:k04 #line:hub4_pell_arrival_008
    ~ learn(3)
    No. Small letters, blue, leans a bit to the left. I thought it was you. I was going to say thank you. #speaker:merchant #line:hub4_pell_arrival_009
* [Leave the crates closed #line:hub4_pell_arrival_010]
    Later. #speaker:k04 #line:hub4_pell_arrival_011
    That's crate seven, later. I wouldn't worry about it. I'll be here. #speaker:merchant #line:hub4_pell_arrival_012
- -> DONE

=== hub4_philippa_arrival ===
Philippa Marrow has pinned a sheet of vellum over her window. Through it, the hall is a pencil drawing of a hall. She seems to prefer it. #speaker:stage #mood:hush #line:hub4_philippa_arrival_001
Outpost IV. White Void, Schematic Vellum, Frost Monolith. Sign anywhere you like. It's all margin. #speaker:philippa #line:hub4_philippa_arrival_002
One thing, before you go reading the walls. They're plans. There's a line on them that walks the way you walk. Please don't follow it. #speaker:philippa #line:hub4_philippa_arrival_003
* [Ask who drew the plans #line:hub4_philippa_arrival_004]
    Who drew them? #speaker:k04 #line:hub4_philippa_arrival_005
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    A department. And every night at four oh four, somebody corrects the department. I'm afraid his are better. #speaker:philippa #line:hub4_philippa_arrival_006
* [Ask what the line is for #line:hub4_philippa_arrival_007]
    Why am I on a wall? #speaker:k04 #line:hub4_philippa_arrival_008
    ~ learn(3)
    I hoped they'd drawn it after you had walked it. But the paper's eleven years old, and you aren't. #speaker:philippa #line:hub4_philippa_arrival_009
* [Sign and deploy #line:hub4_philippa_arrival_010]
    I'll sign. White Void. #speaker:k04 #line:hub4_philippa_arrival_011
    There. Bring back anything with a date on it. And yourself. #speaker:philippa #sfx:stamp #line:hub4_philippa_arrival_012
- -> DONE

=== hub4_marguerite_void_clear ===
Marguerite turns a piece of Alabaster Coral over in her palm. It weighs less than the glove holding it. #speaker:stage #line:hub4_marguerite_void_clear_001
It grew in there. No water, no light, no floor I'd put my name to. And look at it. #speaker:marguerite #line:hub4_marguerite_void_clear_002
I ran your visor back. There's six minutes with nothing on it. No wall, no edge, no you. Then this. As if it was the first thing anybody'd bothered to finish. #speaker:marguerite #line:hub4_marguerite_void_clear_003
* [Ask what was there before #line:hub4_marguerite_void_clear_004]
    What was it, before the coral? #speaker:k04 #line:hub4_marguerite_void_clear_005
    ~ learn(4)
    Somewhere they hadn't got to yet. You walked over it, so now there's a floor. I wish I hadn't worked that out. #speaker:marguerite #line:hub4_marguerite_void_clear_006
* [Tell her about the six minutes #line:hub4_marguerite_void_clear_007]
    I didn't notice six minutes. #speaker:k04 #line:hub4_marguerite_void_clear_008
    ~ bump(trust_gaffer, 1)
    ~ learn(3)
    She waits to see whether you will say anything else. You do not. #speaker:stage #mood:hold #line:hub4_marguerite_void_clear_009
    No. I'd write that down, if I still wrote things down. #speaker:marguerite #line:hub4_marguerite_void_clear_010
* [Recalibrate for drawn lines #line:hub4_marguerite_void_clear_011]
    It's Schematic Vellum next. I need to see lines. #speaker:k04 #line:hub4_marguerite_void_clear_012
    ~ bump(trust_gaffer, 1)
    Thin ones, then. If it's red, step over it. If it's blue, somebody was looking out for you. #speaker:marguerite #line:hub4_marguerite_void_clear_013
- -> DONE

=== hub4_odalys_void_clear ===
Odalys Frame has a white bolt in the vice and is filing one face of it, to see what is underneath. #speaker:stage #line:hub4_odalys_void_clear_001
One, two, three strokes. Still white. Four, five. Still white. It's white all the way through. #speaker:odalys #line:hub4_odalys_void_clear_002
There's no forge mark, no grain. Nobody made this and painted it. Somebody just thought, bolt, and there it was. #speaker:odalys #line:hub4_odalys_void_clear_003
* [Ask if it'll hold #line:hub4_odalys_void_clear_004]
    Does it hold torque? #speaker:k04 #line:hub4_odalys_void_clear_005
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    Perfectly. That's what I don't like. I want a bolt that groans at me a bit. #speaker:odalys #line:hub4_odalys_void_clear_006
* [Ask her to file one of his #line:hub4_odalys_void_clear_007]
    File one of mine. #speaker:k04 #line:hub4_odalys_void_clear_008
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 2)
    ~ learn(4)
    She picks a rivet from your left wrist and draws the file across it, once. Grey. Then brown. Then a little rust. #speaker:stage #mood:hold #line:hub4_odalys_void_clear_009
    There. That one had a life before you got it. I'm very glad to see that rust. #speaker:odalys #line:hub4_odalys_void_clear_010
* [Take the bolt #line:hub4_odalys_void_clear_011]
    I'll keep it. #speaker:k04 #line:hub4_odalys_void_clear_012
    Keep it in a different pocket. It makes the others look tired. #speaker:odalys #line:hub4_odalys_void_clear_013
- -> DONE

=== hub4_philippa_void_clear ===
Philippa stamps the first box. The stamp leaves the only black mark in the hall, and both of you look at it. #speaker:stage #sfx:stamp #line:hub4_philippa_void_clear_001
That's White Void. Next is Compass Vector, in Schematic Vellum. It draws the line you're about to run along, and then it comes down it. #speaker:philippa #line:hub4_philippa_void_clear_002
I've been comparing the blue handwriting with everybody in the building. Forty staff. Pell twice, he was so nervous. #speaker:philippa #line:hub4_philippa_void_clear_003
* [Ask whether anyone matched #line:hub4_philippa_void_clear_004]
    Who matched? #speaker:k04 #line:hub4_philippa_void_clear_005
    ~ learn(3)
    {
    - seen ? ch14:
    You know who. I just wanted to be able to say that I'd looked at everybody else first. #speaker:philippa #line:hub4_philippa_void_clear_006
    - else:
    Nobody on the staff. I'd like you to notice how carefully I said that. #speaker:philippa #line:hub4_philippa_void_clear_007
    }
* [Ask what the corrections say #line:hub4_philippa_void_clear_008]
    What does he change? #speaker:k04 #line:hub4_philippa_void_clear_009
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    Doors. He keeps adding doors. In the morning they're walls again, and that night he puts them back. #speaker:philippa #line:hub4_philippa_void_clear_010
* [Deploy to Schematic Vellum #line:hub4_philippa_void_clear_011]
    Send me to Schematic Vellum. #speaker:k04 #line:hub4_philippa_void_clear_012
    It's on your visor. Don't run in a straight line, will you? It does so like a straight line. #speaker:philippa #line:hub4_philippa_void_clear_013
- -> DONE

=== hub4_teddy_vellum_clear ===
Teddy Vasquez-Moll has taken off one shoe and is holding it to his ear. #speaker:stage #mood:hush #line:hub4_teddy_vellum_clear_001
Sorry. There's no sound in this hall, none. I was checking it wasn't me. #speaker:teddy #line:hub4_teddy_vellum_clear_002
I put your Vellum recording next to the plan on the wall. Footsteps, breathing, every swing. They're all written there. It's forty milliseconds ahead of you. #speaker:teddy #line:hub4_teddy_vellum_clear_003
* [Ask what happens if you stop #line:hub4_teddy_vellum_clear_004]
    And when I stood still? #speaker:k04 #line:hub4_teddy_vellum_clear_005
    ~ bump(trust_dubbing, 1)
    ~ learn(4)
    You stood by the north door for eleven seconds. The line goes on a bit without you, and then it stops. I think it was waiting. I felt a bit sorry for it. #speaker:teddy #line:hub4_teddy_vellum_clear_006
* [Ask for the recording #line:hub4_teddy_vellum_clear_007]
    Take it off their line. #speaker:k04 #line:hub4_teddy_vellum_clear_008
    ~ bump(trust_dubbing, 2)
    ~ learn(2)
    It's off. They've got forty minutes of a tap dripping. Nobody's rung up about it yet. #speaker:teddy #line:hub4_teddy_vellum_clear_009
* [Tell him about his shoe #line:hub4_teddy_vellum_clear_010]
    Your shoe. #speaker:k04 #line:hub4_teddy_vellum_clear_011
    He looks at it, then at you, and puts it on. The first step he takes is loud, and he smiles at it. #speaker:stage #line:hub4_teddy_vellum_clear_012
    Well, nobody drew that one. #speaker:teddy #line:hub4_teddy_vellum_clear_013
- -> DONE

=== hub4_pell_vellum_clear ===
Pell has a sheet of vellum spread on the counter, weighted down with four tins of coffee. #speaker:stage #line:hub4_pell_vellum_clear_001
This came off a wall when you put Compass Vector through it. I thought it was a stock list. #speaker:merchant #line:hub4_pell_vellum_clear_002
It's a graph. Up the side, how bored you are. Along the bottom, minutes. And where the line dips, there's a little drawing of a crate. #speaker:merchant #line:hub4_pell_vellum_clear_003
* [Look at the crates #line:hub4_pell_vellum_clear_004]
    I know those. I found those. #speaker:k04 #line:hub4_pell_vellum_clear_005
    ~ learn(4)
    You did find them. You were meant to, right there, where it's lowest. I packed the third one. They told me it was urgent. #speaker:merchant #line:hub4_pell_vellum_clear_006
* [Say it out loud #line:hub4_pell_vellum_clear_007]
    You packed them. #speaker:k04 #line:hub4_pell_vellum_clear_008
    ~ bump(trust_merchant, 2)
    ~ learn(2)
    He chews for a while in a slow circle. #speaker:stage #line:hub4_pell_vellum_clear_009
    I ordered four thousand umbrellas once, because it was raining. I looked out of the window, and I did something about it. I don't think I have since. #speaker:merchant #line:hub4_pell_vellum_clear_010
* [Fold the sheet #line:hub4_pell_vellum_clear_011]
    Put it under the counter. #speaker:k04 #line:hub4_pell_vellum_clear_012
    ~ bump(trust_merchant, 1)
    With the others, then. There's a few. #speaker:merchant #line:hub4_pell_vellum_clear_013
- -> DONE

=== hub4_philippa_vellum_clear ===
Philippa has moved the stamp to the far side of the desk, where she would have to stand up to reach it. #speaker:stage #mood:hush #line:hub4_philippa_vellum_clear_001
That's two. Frost Monolith's the last. There's the Gold-Veined Monolith in the middle, and somebody saw Ink Colossus behind it, drying. #speaker:philippa #line:hub4_philippa_vellum_clear_002
{
- seen ? ch14:
    I went and found that order I told you about, Standing Order Zero. It's on the wall in Vellum, full size. They built the whole place round it, and then somebody hung a coat rack in front. #speaker:philippa #line:hub4_philippa_vellum_clear_003
- else:
    I've found an order in the drawings. Number zero. It's the first thing anybody wrote here, and it's about what happens if you stop. I'd rather tell you sitting down, when you've time. #speaker:philippa #line:hub4_philippa_vellum_clear_004
}
* [Ask for the number again #line:hub4_philippa_vellum_clear_005]
    Standing Order Zero. #speaker:k04 #line:hub4_philippa_vellum_clear_006
    ~ heard_standing_order = true
    ~ bump(trust_supervisor, 1)
    ~ learn(4)
    If you stop, everything stops, and waits to be told what to do. There's a line for the name of whoever tells it. It's blank. It's always been blank. #speaker:philippa #line:hub4_philippa_vellum_clear_007
* [Ask why she moved the stamp #line:hub4_philippa_vellum_clear_008]
    You've moved the stamp. #speaker:k04 #line:hub4_philippa_vellum_clear_009
    ~ bump(trust_supervisor, 2)
    ~ learn(2)
    I stamp before I think. I wanted to see what I'd say if I had to walk round the desk first. #speaker:philippa #line:hub4_philippa_vellum_clear_010
* [Deploy to Frost Monolith #line:hub4_philippa_vellum_clear_011]
    Frost Monolith. Open it. #speaker:k04 #line:hub4_philippa_vellum_clear_012
    Put something warm on. It's real cold in there. I'd swear to that, and I wouldn't to much else in Sector IV. #speaker:philippa #line:hub4_philippa_vellum_clear_013
- -> DONE

=== hub4_sunil_frost_clear ===
The refund slot of the Logistics Dispenser opens from the inside. Two fingers put a paper cup on the ledge and go back in. #speaker:stage #line:hub4_sunil_frost_clear_001
It's hot water. No charge. You were in that ice nineteen minutes, and nobody'd written a word about it on the wall. #speaker:sunil #line:hub4_sunil_frost_clear_002
One, two, three. That's how I know it was real. If they've planned a thing, I get a slip first. I didn't get a slip for the cold. #speaker:sunil #line:hub4_sunil_frost_clear_003
* [Drink the water #line:hub4_sunil_frost_clear_004]
    It's good. #speaker:k04 #line:hub4_sunil_frost_clear_005
    ~ learn(2)
    It's only water. I heated it on the back of the machine. I've never given anybody anything that was my own idea before. #speaker:sunil #line:hub4_sunil_frost_clear_006
* [Ask him to open the hatch #line:hub4_sunil_frost_clear_007]
    You could come out. #speaker:k04 #line:hub4_sunil_frost_clear_008
    ~ learn(3)
    Behind the steel somebody counts to three, starts on four, and does not finish it. #speaker:stage #mood:hold #line:hub4_sunil_frost_clear_009
    I've got a spanner in here, and a door that's only drawn on. I'm working on the door. #speaker:sunil #line:hub4_sunil_frost_clear_010
* [Leave a coin #line:hub4_sunil_frost_clear_011]
    That's for the cup. #speaker:k04 #line:hub4_sunil_frost_clear_012
    No, no. If you pay for it, it's stock. #speaker:sunil #line:hub4_sunil_frost_clear_013
- -> DONE

=== hub4_marguerite_frost_clear ===
Ink has dried on your forearms in long black runs. Marguerite wipes it off with her sleeve. There is a cloth right beside her. #speaker:stage #mood:hush #line:hub4_marguerite_frost_clear_001
So that's Ink Colossus down. Half the lines in this hall went when it fell. Look. There was a door there this morning. #speaker:marguerite #line:hub4_marguerite_frost_clear_002
Thirty years I've hung lamps so people would look here and not there. There's nothing to hide it with in here. I think they just hoped you wouldn't ask. #speaker:marguerite #line:hub4_marguerite_frost_clear_003
* [Ask what is below #line:hub4_marguerite_frost_clear_004]
    What's under us? #speaker:k04 #line:hub4_marguerite_frost_clear_005
    ~ bump(trust_gaffer, 1)
    ~ learn(4)
    Outpost V. It's Outpost-04 over again, desk for desk. They said it was a spare. It's been falling down since the day you woke up. #speaker:marguerite #line:hub4_marguerite_frost_clear_006
* [Ask her to come along #line:hub4_marguerite_frost_clear_007]
    Come down with me. #speaker:k04 #line:hub4_marguerite_frost_clear_008
    ~ bump(trust_gaffer, 2)
    ~ learn(2)
    Somebody ought to be here when the white goes off. I'd like to see what's behind it. Solis is walking down to you. Be nice to her, she hates stairs. #speaker:marguerite #line:hub4_marguerite_frost_clear_009
* [Keep the ink #line:hub4_marguerite_frost_clear_010]
    Leave some of it on. #speaker:k04 #line:hub4_marguerite_frost_clear_011
    All right. That bit looks like a coat sleeve anyway. #speaker:marguerite #line:hub4_marguerite_frost_clear_012
- -> DONE

=== hub4_ludo_all_zones_clear ===
Ludo Fennimore stands at the Transit Gate with a pencil behind his ear. The gate is a very good drawing of a gate. #speaker:stage #sfx:clank #line:hub4_ludo_all_zones_clear_001
White Void, Schematic Vellum, Frost Monolith, Ink Colossus. All crossed off. So I went to open up for you, and there wasn't a handle. #speaker:ludo #line:hub4_ludo_all_zones_clear_002
Twenty-two years I've done doors. I stood and looked at it for a good while. Then I drew one. #speaker:ludo #line:hub4_ludo_all_zones_clear_003
* [Try the handle #line:hub4_ludo_all_zones_clear_004]
    Does it turn? #speaker:k04 #line:hub4_ludo_all_zones_clear_005
    ~ learn(3)
    It turns. On the far side something heavy that was never there slides back, and the smell of wet concrete comes through. #speaker:stage #mood:hold #line:hub4_ludo_all_zones_clear_006
    That's Outpost V. Watch the third step. There isn't one. #speaker:ludo #line:hub4_ludo_all_zones_clear_007
* [Ask who else could draw a door #line:hub4_ludo_all_zones_clear_008]
    Then anybody could have done that. #speaker:k04 #line:hub4_ludo_all_zones_clear_009
    ~ learn(5)
    I thought about that all through lunch. Twenty-two years, and I'd never had a pencil on me. #speaker:ludo #line:hub4_ludo_all_zones_clear_010
* [Take the pencil #line:hub4_ludo_all_zones_clear_011]
    Lend me that. #speaker:k04 #line:hub4_ludo_all_zones_clear_012
    ~ learn(2)
    Keep it. If you get stuck somewhere with no way out, well. You know what a door looks like. #speaker:ludo #line:hub4_ludo_all_zones_clear_013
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
- I've run out of everything you don't need. That's never happened before. I think somebody's stopped trying. #speaker:merchant #line:greet_bleach_merchant_001
- The price is on the wall behind you. So's what you're about to say about it. #speaker:merchant #line:greet_bleach_merchant_002
- Resetting your... no. I'm not doing that today. What would you like? #speaker:merchant #line:greet_bleach_merchant_003
}
-> DONE

= bleach_merchant_deaths
{shuffle:
- {deaths} now. You leave a mark on the white when you go down. They've painted it over before you're back. I still know where. #speaker:merchant #line:greet_bleach_merchant_004
- That one looked cold. I've moved the coffee to the front, by you. #speaker:merchant #line:greet_bleach_merchant_005
}
-> DONE

= g0
{shuffle:
- Stay where I can see you, would you? You're the only dark thing in here. It's nice to have something to look at. #speaker:merchant #line:greet_bleach_merchant_006
- It's all white. Pick it up, and tell me if that's it. #speaker:merchant #line:greet_bleach_merchant_007
- Don't put the tin down. I mean it. I'll never find it again. #speaker:merchant #line:greet_bleach_merchant_008
}
-> DONE

= g1
{shuffle:
- I drew a line round the counter so I'd stop walking into it. This morning somebody had measured the line. #speaker:merchant #line:greet_bleach_merchant_009
- Sixty-three point seven. I left it out all night this time, with the lid off. Sixty-three point seven. #speaker:merchant #line:greet_bleach_merchant_010
- It's a steady trade. It's only you. But you do come in. #speaker:merchant #line:greet_bleach_merchant_011
}
-> DONE

= g2
{shuffle:
- Sit on crate nine, it's empty. I keep it empty. It's the one thing down here with nothing planned for it. #speaker:merchant #line:greet_bleach_merchant_012
- I found the truck on one of the wall plans. Four thousand umbrellas, parked. It never got lost. Somebody drew it there. #speaker:merchant #line:greet_bleach_merchant_013
- You could rob me, you know. I'd say stop, and then I'd hold the door. #speaker:merchant #line:greet_bleach_merchant_014
}
-> DONE

= g3
{shuffle:
- Have what you like, and if anybody asks, you were very rude to me. #speaker:merchant #line:greet_bleach_merchant_015
- I dreamt it was raining and I was selling umbrellas. That's all that happened. I gave people their change. #speaker:merchant #line:greet_bleach_merchant_016
- Come back when it's over. Not to buy anything. I'd just like to see you walk in and not know why. #speaker:merchant #line:greet_bleach_merchant_017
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
- Nothing in here has a shadow but you, me and the kettle. I've started keeping close to the kettle. #speaker:marguerite #line:greet_bleach_gaffer_001
- I had a proper look at that ceiling this morning. It stops, about a hand above the door. After that it's only bright. #speaker:marguerite #line:greet_bleach_gaffer_002
- I'm to keep you evenly lit. They told me that before there was a you. I found the date on the sheet. #speaker:marguerite #line:greet_bleach_gaffer_003
}
-> DONE

= bleach_marguerite_deaths
{shuffle:
- {deaths} falls. You go down on the left now, like I showed you. It's a good fall. I'm sorry I taught it to you. #speaker:marguerite #line:greet_bleach_gaffer_004
- You're back. The visor still had the last thing you saw on it. I've wiped it. You didn't need that. #speaker:marguerite #line:greet_bleach_gaffer_005
}
-> DONE

= g0
{shuffle:
- The bench is the grey thing. Sit on it before you lose it. #speaker:marguerite #line:greet_bleach_gaffer_006
- Visor down two stops, or you'll have a head on you by lunch. I learned that the hard way. #speaker:marguerite #line:greet_bleach_gaffer_007
- Don't lean on that wall. We're not sure about that wall. #speaker:marguerite #line:greet_bleach_gaffer_008
}
-> DONE

= g1
{shuffle:
- Thirty years I've made dark places look deep, and they put me in a white one. I've been polishing the bench. It didn't need it. #speaker:marguerite #line:greet_bleach_gaffer_009
- If you lose the floor, look at your own feet, and walk back to them. #speaker:marguerite #line:greet_bleach_gaffer_010
- The columns are real. I kicked one. I wouldn't swear to anything else. #speaker:marguerite #line:greet_bleach_gaffer_011
}
-> DONE

= g2
{shuffle:
- The goggles are in the drawer. I keep putting my hand up to lift them off, and there's only my face. #speaker:marguerite #line:greet_bleach_gaffer_012
- I kept you a filter with a scratch on it. If the scratch moves when you do, it's a wall. If it doesn't, it's a picture. #speaker:marguerite #line:greet_bleach_gaffer_013
- They wanted your light readings. I sent them a page with nothing on it. They wrote back and said thank you, very clear. #speaker:marguerite #line:greet_bleach_gaffer_014
}
-> DONE

= g3
{shuffle:
- I always wanted to put all the lights on, just once, and see how big it was. Well, here we are. It isn't very big. #speaker:marguerite #line:greet_bleach_gaffer_015
- You look better in plain light, K-04. Most people do. #speaker:marguerite #line:greet_bleach_gaffer_016
- When it goes dark, that'll be me. I'll do it slowly, so you've time to look at everything. #speaker:marguerite #line:greet_bleach_gaffer_017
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
- Today's plan says that you come in, we talk, and you go. It doesn't say about what. I was so pleased, I put the kettle on. #speaker:philippa #line:greet_bleach_supervisor_002
- Four oh four. The desk lamp went on by itself again. I don't look round any more. I just leave the good paper out. #speaker:philippa #line:greet_bleach_supervisor_003
}
-> DONE

= bleach_philippa_friction
{shuffle:
- Friction {friction}. On this plan they've drawn it as a crack. It goes right through the building. I rather admired it. #speaker:philippa #line:greet_bleach_supervisor_004
- At {friction} I ought to report you. But the form's white on white, and I can't find where it starts. #speaker:philippa #line:greet_bleach_supervisor_005
}
-> DONE

= g0
{shuffle:
- Next. Oh, I'm sorry, that's habit. There's never anybody behind you. #speaker:philippa #sfx:stamp #line:greet_bleach_supervisor_006
- If you can't see the sheet, use your thumb. The part that stands up is the orders. #speaker:philippa #line:greet_bleach_supervisor_007
- Please don't write on the walls. I'm told it counts. #speaker:philippa #line:greet_bleach_supervisor_008
}
-> DONE

= g1
{shuffle:
- White Void, Vellum, Frost. I used to file them by how dangerous they were. Now it's by how finished. #speaker:philippa #line:greet_bleach_supervisor_009
- I've two copies of this conversation, and they don't agree on who speaks first. Shall it be me? #speaker:philippa #line:greet_bleach_supervisor_010
- Mind that end of the desk. They haven't drawn it all the way yet. I lost a pen there. #speaker:philippa #line:greet_bleach_supervisor_011
}
-> DONE

= g2
{shuffle:
- Sit down. I'm making a list of the things in here that nobody planned. There's a coffee ring, and there's you being late. #speaker:philippa #line:greet_bleach_supervisor_012
- I used to straighten your margins for you. I shouldn't have. I'm sorry. #speaker:philippa #line:greet_bleach_supervisor_013
- Continuity rang to ask what colour the hall is. I said it was waiting. #speaker:philippa #line:greet_bleach_supervisor_014
}
-> DONE

= g3
{shuffle:
- I've left the last box empty on every sheet since you came. They only look at the total. Nobody's ever asked. #speaker:philippa #line:greet_bleach_supervisor_015
- If you forget all this, it's in the drawer. If you forget about the drawer, I'll be sitting behind it. #speaker:philippa #line:greet_bleach_supervisor_016
- You can just sit here. I've an hour, and I haven't told anyone about it. #speaker:philippa #line:greet_bleach_supervisor_017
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
- {vend_bricks} bricks. People have started putting them down to see where the floor is. So thank you, from them. #speaker:sunil #line:greet_bleach_vending_001
- It's a brick. A white one. I did ask for red. #speaker:sunil #line:greet_bleach_vending_002
}
-> DONE

= bleach_vending_deaths
{shuffle:
- {deaths} slips on the spike. I've been drawing flowers on them. I'm not good at it, but it's something to do for you. #speaker:sunil #line:greet_bleach_vending_003
- Your locker had come open by the time you got back. I sat by it. #speaker:sunil #line:greet_bleach_vending_004
}
-> DONE

= g0
{shuffle:
- Logistics Dispenser, Outpost IV. The buttons are on the left. My left. Sorry. Your right. #speaker:sunil #line:greet_bleach_vending_005
- One, two, three. It's all here. If you can't see the slot, wave, and I'll rattle it. #speaker:sunil #line:greet_bleach_vending_006
- Your stash came down with you. I gave it a dust. It was the only thing in here with any on. #speaker:sunil #line:greet_bleach_vending_007
}
-> DONE

= g1
{shuffle:
- They painted the machine white with me in it. Nobody knocked. #speaker:sunil #line:greet_bleach_vending_008
- I pushed a coin out to see where it'd roll. It got to a line on the floor and turned right. #speaker:sunil #line:greet_bleach_vending_009
- On the plan there's a box that says vending. And inside the box it says, one voice. It could've said whose. #speaker:sunil #line:greet_bleach_vending_010
}
-> DONE

= g2
{shuffle:
- One, two, three, four. I've been counting the kettle as one of us. It's company, at night. #speaker:sunil #line:greet_bleach_vending_011
- We're asking for daylight. I don't suppose we'll get it. I wanted it written down that somebody asked. #speaker:sunil #line:greet_bleach_vending_012
- If you find a real door, prop it open for me. I won't need long. I'd just like to see the other side of something. #speaker:sunil #line:greet_bleach_vending_013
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
- Nine coats, and ten hooks. I packed K-03's things. I know what was on the tenth. Don't ask me today. #speaker:odalys #line:greet_bleach_proptable_001
- I've put a rusty nail in the vice. I just wanted something to look at. #speaker:odalys #line:greet_bleach_proptable_002
- Three hundred and thirteen. I did yours with my eyes shut this time. Same number. It didn't feel like the same man. #speaker:odalys #line:greet_bleach_proptable_003
}
-> DONE

= bleach_odalys_deaths
{shuffle:
- {deaths} times. The dent I'd left in your collar was gone again. I've put it back. Hold still. #speaker:odalys #line:greet_bleach_proptable_004
- They send you back like new. I've never trusted anything that was like new. #speaker:odalys #line:greet_bleach_proptable_005
}
-> DONE

= g0
{shuffle:
- That's the bench, that's the vice, that's me. Put it down gently. #speaker:odalys #line:greet_bleach_proptable_006
- Put it down where it'll leave a mark, would you? Or we'll both be on our knees looking for it. #speaker:odalys #line:greet_bleach_proptable_007
- Seventeen, eighteen. You're standing on nineteen. #speaker:odalys #line:greet_bleach_proptable_008
}
-> DONE

= g1
{shuffle:
- You've frost in that elbow. Good. That's a proper fault. I know what to do about ice. Give it here. #speaker:odalys #line:greet_bleach_proptable_009
- It's light, this white plate, and it's strong. I wouldn't trust it to hold a door. #speaker:odalys #line:greet_bleach_proptable_010
- I asked Stores for rust remover. They wanted to know what rust was. #speaker:odalys #line:greet_bleach_proptable_011
}
-> DONE

= g2
{shuffle:
- Your left hand closes a bit early. K-03's did that. I never fixed his either. It seemed private. #speaker:odalys #line:greet_bleach_proptable_012
- I oiled the drawer today, the locked one. I don't want it squeaking when the time comes. #speaker:odalys #line:greet_bleach_proptable_013
- Stand there a minute. No, nothing's wrong. You're the right colour for a workshop. #speaker:odalys #line:greet_bleach_proptable_014
}
-> DONE

= g3
{shuffle:
- {has_umbrella:Wooden handle. Nobody ordered it, nobody signed. I dusted it every week for four years. Now you've got it, and on Fridays I dust the drawer.|One umbrella. Wooden handle. Nobody ordered it, nobody signed. I've dusted it every week for four years. There. Now you know what's in the drawer.} #speaker:odalys #line:greet_bleach_proptable_015
- {has_umbrella:I didn't give it to you to fight with. It's to stand under.|I won't give it to you to fight with. I will give it to you to stand under.} #speaker:odalys #line:greet_bleach_proptable_016
- I used to count so I wouldn't have to think. When you're here I lose my place. I don't mind it. #speaker:odalys #line:greet_bleach_proptable_017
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
- I found where they keep the rain. It's a wheel of tape, as big as a table. There's a scratch every fourteen seconds. You know the one. #speaker:teddy #line:greet_bleach_dubbing_001
- Nobody drew any sound in here. So anything you can hear, we brought with us. That's your sleeve. #speaker:teddy #line:greet_bleach_dubbing_002
- I slowed the hiss down to half. It's somebody breathing in, as if they're about to speak. I waited. They don't. #speaker:teddy #line:greet_bleach_dubbing_003
}
-> DONE

= bleach_teddy_deaths
{shuffle:
- {deaths} times. There's a gap on the tape each time, as long as a blink. I've listened inside it. There's nothing there. I keep checking. #speaker:teddy #line:greet_bleach_dubbing_004
- You came back humming. You don't hum. I've kept it. #speaker:teddy #line:greet_bleach_dubbing_005
}
-> DONE

= g0
{shuffle:
- Speak up a bit. These walls just drink it. #speaker:teddy #line:greet_bleach_dubbing_006
- There's a wire on the floor. It's white, of course. Lift your feet. #speaker:teddy #line:greet_bleach_dubbing_007
- It's all flat in here. If you hear anything at all, turn round. #speaker:teddy #line:greet_bleach_dubbing_008
}
-> DONE

= g1
{shuffle:
- I clapped, when I got here, to hear the room. I'm still waiting. #speaker:teddy #line:greet_bleach_dubbing_009
- The drafting drones click three times, and then they draw. If you've only heard two, you've still got one. #speaker:teddy #line:greet_bleach_dubbing_010
- Everybody whispers in here. Nobody asked us to. #speaker:teddy #line:greet_bleach_dubbing_011
}
-> DONE

= g2
{shuffle:
- I brought a jar of gravel down. Some days I walk on it. You can have a go. #speaker:teddy #line:greet_bleach_dubbing_012
- I'm making a tape of things nobody asked for. So far there's a spoon, and Odalys swearing, and your coat. #speaker:teddy #line:greet_bleach_dubbing_013
- That's a very ordinary cough you've got. I can't tell you how nice it is. #speaker:teddy #line:greet_bleach_dubbing_014
}
-> DONE

= g3
{shuffle:
- There's a second laugh on my tapes. The first one was his. I think this one's yours. I don't know when it's from. #speaker:teddy #line:greet_bleach_dubbing_015
- When you go down, leave your radio on, if you can stand it. Not for them. I'd like to know when it stops raining. #speaker:teddy #line:greet_bleach_dubbing_016
- Say something they wouldn't have written. Go on, there's no rush. No, that's it. That's already it. #speaker:teddy #line:greet_bleach_dubbing_017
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
- {deaths} times out, {deaths} times back, and I've only ever opened this for you the once. I lie awake with that. #speaker:ludo #line:greet_bleach_gate_001
- They brought you up through a wall this time. I had the door open and everything. #speaker:ludo #line:greet_bleach_gate_002
}
-> DONE

= g0
{shuffle:
- The gate's the tall white one. No, that's a wall. Give me your sleeve. This one. #speaker:ludo #line:greet_bleach_gate_003
- Three zones. All the lamps are white, so I've put stickers on. #speaker:ludo #line:greet_bleach_gate_004
- Pins, seal, lamp. I say it out loud down here. It seems to help it happen. #speaker:ludo #line:greet_bleach_gate_005
}
-> DONE

= g1
{shuffle:
- The hinge is on the left in the drawing, and on the right on the door. I open it in the middle and hope. #speaker:ludo #line:greet_bleach_gate_006
- There's a plan by the lift with me on it. It's got my coat right. I've my hand on the lever already. #speaker:ludo #line:greet_bleach_gate_007
- When you've gone I shut the gate and draw a line under it. Then at least one of us knows it's shut. #speaker:ludo #line:greet_bleach_gate_008
}
-> DONE

= g2
{shuffle:
- I used to think I was letting you out. Then I thought I was letting you in. Now I just hold the door. #speaker:ludo #line:greet_bleach_gate_009
- Twenty-two years, and I'd never asked where the lift goes. It goes sideways. Only a bit. #speaker:ludo #line:greet_bleach_gate_010
- End of the day, they always say. Nobody's ever shown me one. I'd like to see it. I'd bring a chair. #speaker:ludo #line:greet_bleach_gate_011
}
-> DONE

// ---------------------------------------------------------------------------
// FIELD INTERCOM, SECTOR IV
// ---------------------------------------------------------------------------
=== intercom_sector4_void
{shuffle:
- Relay WV-10, White Void. There's a floor. We can't see it either, but there's a floor. Keep walking. #speaker:intercom #line:intercom_sector4_void_001
- The glare's building up. Your visor'll ask you to look down. Do look down. #speaker:intercom #line:intercom_sector4_void_002
- Drafting Drones near you. The three clicks are the drawing. The shots go where the drawing went. #speaker:intercom #line:intercom_sector4_void_003
- There's Alabaster Coral growing in the middle. Nobody planned it. Nobody up here wants to talk about it. #speaker:intercom #line:intercom_sector4_void_004
}
-> DONE

=== intercom_sector4_vellum
{shuffle:
- Relay SV-11, Schematic Vellum. The red lines are live. The blue ones aren't ours. #speaker:intercom #line:intercom_sector4_vellum_001
- There are Vellum Phantoms in the paper. If a wall flutters, get away from it. #speaker:intercom #line:intercom_sector4_vellum_002
- K-04, you're four centimetres to the left of your line. K-04. No. Never mind. You go where you like. #speaker:intercom #line:intercom_sector4_vellum_003
- Compass Vector keeps one foot planted. It can only reach as far as the other one goes. Stand where it stood. #speaker:intercom #line:intercom_sector4_vellum_004
}
-> DONE

=== intercom_sector4_frost
{shuffle:
- Relay FM-12, Frost Monolith. This cold isn't one of ours. We're sorry. We don't know whose it is. Keep moving. #speaker:intercom #line:intercom_sector4_frost_001
- The Cryo-Lock Wardens pulse when they breathe out. If your joints start to go slow, don't fight it. Roll. #speaker:intercom #line:intercom_sector4_frost_002
- The Monochrome Auditors draw power off anyone near them. They'll hand you a receipt. #speaker:intercom #line:intercom_sector4_frost_003
- The Gold-Veined Monolith's moving. The gold's where it broke last time. It'll break there again. #speaker:intercom #line:intercom_sector4_frost_004
}
-> DONE

=== intercom_sector4_colossus
{shuffle:
- Ink Colossus is up, and it's still wet. It runs downhill. I'm sorry, K-04, you're downhill. #speaker:intercom #line:intercom_sector4_colossus_001
- The charge is climbing. When the whole room goes white, be behind something black. Pick it now. #speaker:intercom #line:intercom_sector4_colossus_002
- They made the Colossus out of all the lines they'd crossed out. Some were yours. #speaker:intercom #line:intercom_sector4_colossus_003
}
-> DONE
