// ============================================================================
// COLLEX // act4.ink : Story phase IV, QUIET LUCIDITY (Sector V)
// Chapters 15 to 17.
//   ch15 TWELVE CLIPBOARDS            talk      story 15  gate
//   ch16 TURN OFF THE RAIN            finale    story 16  Sub-Level 00
//   ch17 RENEWED FOR ANOTHER SEASON   epilogue  story 17  only after obeying
// Endings: ending = quiet | courtesy | audit (all converge on the Collapse)
// or renewal (the containment loop re-provisions K-04; no Collapse).
// ============================================================================

// ---------------------------------------------------------------------------
// CHAPTER 15: TWELVE CLIPBOARDS. Spire Gate Checkpoint.
// ---------------------------------------------------------------------------
=== chapter_15
~ seen += ch15
~ learn(6)
The last night. The Spire gate. There is a queue along the wall. #card:CHAPTER FIFTEEN: TWELVE CLIPBOARDS #speaker:titlecard #sfx:slate #line:chapter_15_001
A dozen people are standing in the mist outside the last gate. Nobody has an umbrella. Everybody is holding a yellow waterproof clipboard, close to the chest. #speaker:stage #mood:hush #line:chapter_15_002
They look through the open frame and not at you. Some of them are moving their lips, like people going over something they are afraid to forget. #speaker:stage #line:chapter_15_003
Each clipboard has a name on the back. There is one left over, on a hook beside the frame. It says K-04. #speaker:stage #line:chapter_15_004
The gate is leaning against the wall, where Ludo Fennimore stood it. He has his counter in both hands and nothing left to open. #speaker:stage #line:chapter_15_005
Mind the step. #speaker:ludo #sfx:slate #line:chapter_15_006
Commissioner Hollis Varga is standing by the frame with his hands behind his back. He is looking at a spot just under the ceiling, and no higher. #speaker:stage #line:chapter_15_007
-> ch15_menu

= ch15_menu
* [Speak to Hollis Varga. #line:chapter_15_008]
    -> ch15_hollis
* [Speak to Father Benedikt. #line:chapter_15_009]
    -> ch15_priest
* [Speak to Winnie Achterberg. #line:chapter_15_010]
    -> ch15_winnie
* [Speak to Petrus Lindqvist-Obi. #line:chapter_15_011]
    -> ch15_petrus
* [Tell Ludo you're going down. #line:chapter_15_012]
    -> ch15_end

= ch15_hollis
Commissioner. #speaker:k04 #line:chapter_15_013
K-04. I'll be brief. I'd prepared more than this, but it got wet. #speaker:hollis #line:chapter_15_014
It's the last one, down in Sub-Level 00. You go in, you deal with what comes, you say that you're satisfied, and you go home to bed. #speaker:hollis #line:chapter_15_015
If you walk in there and won't fight, I'm under orders to stop you. And I'll be honest, I don't know how. Nobody ever wrote down what to do with a man who's just standing there. #speaker:hollis #line:chapter_15_016
I've looked. Every page starts with you swinging first. #speaker:hollis #line:chapter_15_017
* [Ask what he's afraid of. #line:chapter_15_018]
    ~ learn(5)
    What happens if I turn it off? #speaker:k04 #line:chapter_15_019
    Hollis rubs the badge on his sleeve. He has done it for so many years that there is no number left on it. #speaker:stage #line:chapter_15_020
    The mist would clear. And I'd have to look up. #speaker:hollis #line:chapter_15_021
    I haven't looked up since we started. I've got a stiff neck from it. What if there isn't a sky, K-04? What if it just stops? #speaker:hollis #line:chapter_15_022
* [Accept the slip he's holding out. #line:chapter_15_023]
    ~ signed_renewal = true
    ~ learn(2)
    He holds out a slip on a dry board. There is a line for your name, and a box to tick: I AUTHORIZE CONTINUITY LOOP RESET. #speaker:stage #line:chapter_15_024
    You press the pen down. It is their form. It is your signature, though, and it leans a little to the left. #speaker:stage #line:chapter_15_025
    Thank you. That's kind of you. Tern will have it before morning. #speaker:hollis #line:chapter_15_026
* [Fold the slip into a boat. #line:chapter_15_027]
    ~ learn(5)
    You fold the slip, and fold it again, and set it on the water in the gutter. It is not a bad boat. It goes off toward the drain. #speaker:stage #line:chapter_15_028
    Hollis watches it all the way to the grate. He has to lean out a little to see it go. #speaker:stage #line:chapter_15_029
    There isn't a form for that, he murmurs softly. I used to make those. Before all this. #speaker:hollis #line:chapter_15_030
- -> ch15_menu

= ch15_priest
Father Benedikt Ouseley is on a folding stool with a blanket over his knees. Somebody has tucked it in for him. #speaker:stage #line:chapter_15_032
He coughs three times into his fist and then waits, to see if there will be another. #speaker:stage #line:chapter_15_033
So it's you. Forgive me for not getting up. They've had me die six hundred and twelve times, down in the Lower Ward. I've got quite good at it. #speaker:benedikt #line:chapter_15_034
I wanted to ask you something, before you go down. When I go tonight, would you let me stay gone? Just the once. #speaker:benedikt #line:chapter_15_035
* [Promise him. #line:chapter_15_036]
    ~ learn(3)
    Nobody's going to wake you up. #speaker:k04 #line:chapter_15_037
    Bless you, son. I keep thinking about lying there and not listening for the bell. #speaker:benedikt #line:chapter_15_038
* [Tell him it isn't up to you. #line:chapter_15_039]
    ~ learn(2)
    I don't decide that. #speaker:k04 #line:chapter_15_040
    No. But you'll be standing next to the switch, and I won't. #speaker:benedikt #line:chapter_15_041
* [Ask about his clipboard. #line:chapter_15_042]
    ~ learn(5)
    What's on your clipboard? #speaker:k04 #line:chapter_15_043
    It's the last rites. Six hundred times, all ticked. There's only the bottom line I've never got to. #speaker:benedikt #line:chapter_15_044
    It says, AND AFTERWARD. That's all it says. I've asked the others, and they've got it too. Nobody knows what it means. #speaker:benedikt #line:chapter_15_045
- He coughs three times and closes his eyes. He seems to be listening for something. #speaker:stage #line:chapter_15_046
-> ch15_menu

= ch15_winnie
Winnie Achterberg is the only person in the queue who is smiling. It looks as if it has been a long day for it. #speaker:stage #line:chapter_15_047
She has a thick binder pressed to her ribs. At the end of every other sentence she gives a short, dry laugh. #speaker:stage #line:chapter_15_048
Good evening, K-04. Everyone at Retention is so pleased with you. Ha. #speaker:winnie #line:chapter_15_049
I put your next cycle together myself. It's Quarters 4-K again, but nicer. Two boilers. The rain's a bit softer on the window. A coat that's never been worn. #speaker:winnie #line:chapter_15_050
I even put in for an umbrella. Ha. No, I'm only joking. Ordinance One Hundred Fourteen. They sent it back. #speaker:winnie #line:chapter_15_051
* [Ask what would be different. #line:chapter_15_052]
    ~ learn(4)
    What would be different, the second time? #speaker:k04 #line:chapter_15_053
    Nothing, really. Ha. The light's better. I chose the mattress. #speaker:winnie #line:chapter_15_054
    If you stop it, they won't need me. I'm only here while you are. I don't remember being anywhere else, you see. I've tried. #speaker:winnie #line:chapter_15_055
* [Ask who reads her reports. #line:chapter_15_056]
    ~ learn(6)
    Who reads what you write, Winnie? #speaker:k04 #line:chapter_15_057
    It goes up to the top. There's a seat with a card on it, A. NOBODY. Ha. #speaker:winnie #line:chapter_15_058
    I've never met them. I used to put little questions in at the end, to see if anyone wrote back. I still do. #speaker:winnie #line:chapter_15_059
* [Tell her you'll think about it. #line:chapter_15_060]
    ~ learn(1)
    She writes that down in her binder, underlines it twice, and laughs once. #speaker:stage #line:chapter_15_061
- The smile stays exactly where it is. Her fingers are shaking against the edge of the binder. #speaker:stage #line:chapter_15_062
-> ch15_menu

= ch15_petrus
Petrus Lindqvist-Obi is by the overhang where the water comes off, a clipboard under one arm and a dry sock in his hand. #speaker:stage #line:chapter_15_063
I do the weather. All five sectors. When it's rained on you, that was me. I've been meaning to say. #speaker:petrus #line:chapter_15_064
I'm not supposed to tell you this. I found out yesterday that I don't mind any more. #speaker:petrus #line:chapter_15_065
When you press the switch, down in Sub-Level 00, it all comes down at once, in one sheet. Then it takes eleven seconds for the air to clear. Don't be frightened by it. #speaker:petrus #line:chapter_15_066
* [Ask why he's telling you. #line:chapter_15_067]
    ~ learn(6)
    You'll get in trouble. Why tell me? #speaker:k04 #line:chapter_15_068
    Because I've sat under that fog for years, and I've never seen what's over it. I could have pressed it myself, any night. I had my hand on it once. I'd like it to be you. #speaker:petrus #line:chapter_15_069
    He puts the dry sock in your hand and closes your fingers over it. It weighs nothing at all. It is still warm from his pocket. #speaker:stage #line:chapter_15_070
* [Ask if it can be turned off from up here. #line:chapter_15_071]
    ~ learn(5)
    Couldn't somebody up here turn it off? #speaker:k04 #line:chapter_15_072
    No. It has to be somebody in the room. Standing Order Zero. It only listens to the one it's raining on. #speaker:petrus #line:chapter_15_073
* [Say nothing. Watch the drain. #line:chapter_15_074]
    ~ learn(2)
    Petrus stands beside you and watches it too. After a while he laughs, softly, and wipes his forehead with the other sock. #speaker:stage #line:chapter_15_075
- A cold drop gathers on the end of his chin and falls into the grate. He lets it. #speaker:stage #line:chapter_15_076
-> ch15_menu

= ch15_end
Ludo steps out of the empty frame. There is no bolt to slide and no gate to swing. He holds one hand out toward the stair anyway, the way he always has. #speaker:stage #mood:hold #line:chapter_15_077
Beyond it a long concrete stair goes down. There is one lamp at the bottom, and it is off. #speaker:stage #line:chapter_15_078
{ not has_umbrella:
    ~ has_umbrella = true
    Leaning on the inside of the frame, quite dry, is a black umbrella with a wooden handle. The tag says: UNALLOCATED ASSET. #speaker:stage #line:chapter_15_079
    You do not remember reaching for it. It is in your left hand, and the handle fits. #speaker:stage #line:chapter_15_080
}
Hollis steps out of your way. He is looking at his badge. For a moment there is light on it, from somewhere below. #speaker:stage #line:chapter_15_081
Go on down, he says quietly. They're all there already. They've been there since four, some of them. #speaker:hollis #line:chapter_15_082
Twelve yellow clipboards tilt, one after another, to follow your shoulders down the wet stair into Sub-Level 00. #speaker:stage #line:chapter_15_083
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 16: TURN OFF THE RAIN. Sub-Level 00 Condenser Plenum. Finale.
// ---------------------------------------------------------------------------
=== chapter_16
~ seen += ch16
~ learn(10)
The last night. Sub-Level 00. It is raining. #card:CHAPTER SIXTEEN: TURN OFF THE RAIN #speaker:titlecard #sfx:slate #line:chapter_16_001
SUB-LEVEL 00, CONDENSER PLENUM. A room so big that it has weather. The water is ankle-deep and warm. The walls are painted to look like a city, and the city is peeling off in strips. #speaker:stage #mood:hold #line:chapter_16_002
In the exact middle there is a small leather chair on a pedestal. It is much smaller than you expected. Beside it is a tub of synthetic licorice, half eaten. #speaker:stage #line:chapter_16_003
Your view pulls back, and up, until you are looking down at yourself from the roof. Somewhere far off a horn sounds. Close by, a wiper squeaks across a lens. #speaker:stage #line:chapter_16_004
The sector minimap vanishes. Your armor vitals bar re-labels itself RETENTION INDEX. Your stamina bar reads STIM / ADRENALINE BUFFER. #speaker:telescreen #line:chapter_16_005
In the chair, turning himself slowly round with one foot, is Anselm Tern, Chief Systems Arbitrator. He has a stained gold vest on over a sealed suit. #speaker:stage #line:chapter_16_006
He picks up a loudhailer. It has been taped to an old telephone. You are standing about ten metres away from him. #speaker:stage #line:chapter_16_007
Have you ever seen the bill for this rain, K-04? #speaker:interlocutor #line:chapter_16_008
Overhead, the nozzles shut. For a moment every drop hangs where it is, like glass beads. Then they all come down at once. #speaker:stage #sfx:rain_hush #line:chapter_16_009
Twelve million cubic metres a year. You'd think someone would have issued you an umbrella. #speaker:interlocutor #line:chapter_16_010
One man tried. Four thousand of them, wooden handles. We put him on coffee duty. #speaker:interlocutor #line:chapter_16_011
{ has_umbrella:
    Then he sees what you have in your left hand, and he moves back in the chair, as if it gave off heat. #speaker:stage #line:chapter_16_012
    That's Item Zero. I chaired the meeting about that. How did you get that past the gate? Did nobody look at him? #speaker:interlocutor #line:chapter_16_013
}
Where is the Chief Systems Architect? #speaker:k04 #line:chapter_16_014
Anselm laughs. It goes on a little too long. #speaker:stage #line:chapter_16_136
K-03 asked me that. Same spot. Even stood with his weight on the same foot. #speaker:interlocutor #line:chapter_16_015
He snaps his fingers at the catwalk. The glove is wet. He does it again. #speaker:stage #line:chapter_16_016
Everybody in, please! #speaker:interlocutor #line:chapter_16_017
Three great lamps come on. Twelve people walk out of the mist, soaked to the skin, each holding a yellow clipboard. #speaker:stage #sfx:flood #line:chapter_16_018
Pell Hargreave. Ysolde Kray. Father Benedikt. Kaz, Mirela, Bram. Six of Cell Seven, in heavy plate. One of the six is limping the way you limp. #speaker:stage #line:chapter_16_019
Another shift, another ration strip. No, wait. That's not this one, is it? Did you find the key card? #speaker:merchant #line:chapter_16_020
Line? #speaker:ysolde #line:chapter_16_021
The sky is a dead pixel! Listen to that, K. I wrote that one. #speaker:interlocutor #line:chapter_16_022
You learned the rhythm. We learned how long you needed between blows. #speaker:interlocutor #line:chapter_16_023
A thin stream of rust runs off your gauntlet. For the first time, you can hear it hit the water. #speaker:stage #line:chapter_16_024
How much did you pay them to bleed? #speaker:k04 #line:chapter_16_025
Ask Pell. He got them a dry bunk for every three shifts. #speaker:interlocutor #line:chapter_16_026
He does not get up. The pedestal lifts him, chair and all, until he is looking down at you over his knees. #speaker:stage #line:chapter_16_027
You missed a supply crate once. We moved it six metres. You found it on the next patrol. #speaker:interlocutor #line:chapter_16_028
That was all it took. After that, whenever you slowed down, we put something in your path. #speaker:interlocutor #line:chapter_16_029
Anselm laughs again, too loudly. It comes back flat off the painted walls. #speaker:stage #line:chapter_16_030
A crimson diagnostic ribbon flickers across the top of your visor HUD. [COLLEX TELEMETRY \/\/ SESSION 01 \/\/ SATISFACTION: 99.4% -- WARNING: SUBJECT IS READING THE SYSTEM OVERLAY] #speaker:telescreen #line:chapter_16_031
{ heard_laugh:
    Something comes up in your chest and nearly gets out. It is the laugh from Teddy's tape. You know now what he was laughing at. #speaker:stage #line:chapter_16_032
}
{ burned_pages:
    Anselm frowns. #speaker:stage #line:chapter_16_137
    Somebody tried to burn the morning pages, he remarks. They do print again, you know. I'd have liked to read that one, though. #speaker:interlocutor #line:chapter_16_033
}
{ signed_renewal:
    And you did sign the slip at the gate, he adds quietly. I have it here. You needn't have. I wasn't sure you would. #speaker:interlocutor #line:chapter_16_034
}
He takes a small chrome switch out of his pocket. It has one button, and somebody has wound grey tape around it. #speaker:stage #line:chapter_16_035
See that torn edge? The glue gave out years ago. I left it on. #speaker:interlocutor #line:chapter_16_036
One last sweep, K. Everybody's here. #speaker:interlocutor #line:chapter_16_037
-> ch16_pivot

= ch16_pivot
{ not refusal_open():
    -> ch16_obedient
}
Or put it down. Let's see how long they can wait. #speaker:interlocutor #line:chapter_16_111
* [Raise the pole-cannon. #line:chapter_16_112]
    -> ch16_swing
* [Do not swing. #line:chapter_16_113]
    -> ch16_silence

= ch16_obedient
I had a whole speech ready in case you asked to stop. #speaker:interlocutor #line:chapter_16_114
I read your record this morning. Every time we opened a door, you went through it. #speaker:interlocutor #line:chapter_16_115
One more door, K. Then we can all go home. #speaker:interlocutor #line:chapter_16_116
* [Raise the pole-cannon. #line:chapter_16_117]
    -> ch16_swing

= ch16_swing
All twelve operatives raise what they have been given. Saws, thermal lances that leak, sledges glowing pink. Pell has his by the wrong end. #speaker:stage #sfx:swing #line:chapter_16_046
-> DONE

= ch16_silence
{ chapter_16_sovereign_silence:
    You hold still. Anselm looks at the Sovereign. The Sovereign looks back. #speaker:stage #mood:hold #line:chapter_16_135
- else:
    You hold still. The man at the front of the line has one boot in the air. He puts it down carefully. #speaker:stage #mood:hold #line:chapter_16_052
}
Four seconds. The warning chimes drift out of time. #speaker:stage #line:chapter_16_053
Six. A radio clicks open. Someone breathes in, then lets the channel go. #speaker:stage #line:chapter_16_054
Eight. The water around your boots goes flat. #speaker:stage #sfx:rain_hush #line:chapter_16_055
{ refused_to_fall:
    Unacceptable, Marguerite calls down from the gantry, loudly, for the sensors. Then, lower: good. Stay up. #speaker:gaffer #line:chapter_16_122
}
A drop falls from the end of your sleeve. You watch the rings reach Anselm's chair. #speaker:stage #mood:void #line:chapter_16_056
You open your hand. The weapon hits the grate. #speaker:stage #sfx:clank #line:chapter_16_057
Turn off the rain. #speaker:k04 #line:chapter_16_058
Anselm leans forward until you can see the thread coming loose at his cuff. #speaker:stage #line:chapter_16_059
When it stops, you'll see where the street ends. You can walk there in a minute. What am I supposed to tell you when you get there? #speaker:interlocutor #line:chapter_16_060
{ has_pen:
    You take the chewed blue pen out of your coat. It is warm from your pocket. Somewhere behind you in the dark, Philippa's stamp comes down on paper, once. #speaker:stage #line:chapter_16_061
}
{ has_umbrella:
    The umbrella in your left hand weighs almost nothing. Nobody has asked you to put it down. #speaker:stage #line:chapter_16_062
}
{ heard_standing_order:
    Standing Order Zero, Commissioner Hollis murmurs softly from the shadow of the gate. He sounds surprised to hear himself say it. #speaker:stage #line:chapter_16_063
}
He waits for your answer. #speaker:stage #line:chapter_16_064
* [Say: it is only a roof. #line:chapter_16_065]
    -> ending_quiet
* {total_trust() >= 14} [Say: thank you, all of you. #line:chapter_16_066]
    -> ending_courtesy
* {has_pen} [Open the book. Count them. #line:chapter_16_067]
    -> ending_audit

// ---------------------------------------------------------------------------
// ENDINGS (Quiet Lucidity): keeping the truth, thanking the trapped crew, or
// executing the final system audit before stepping past the perimeter.
// ---------------------------------------------------------------------------

// Quiet: K-04 strips away the illusion and accepts whatever lies beyond the ceiling.
= ending_quiet
~ ending = "quiet"
It's only a roof. Open it. #speaker:k04 #line:chapter_16_068
Anselm looks at your visor for three heartbeats. Then he lets out a breath, and it takes a long time. #speaker:stage #line:chapter_16_069
He lifts the chrome switch. Under his thumb the grey tape is frayed and damp, and stained by somebody else's glove. #speaker:stage #line:chapter_16_070
That's K-03's tape. He tore it with his teeth. I was standing right there. #speaker:interlocutor #line:chapter_16_071
He peels the strip off, looks round for somewhere to put it, and lays it on the arm of the chair. #speaker:stage #line:chapter_16_072
{ total_trust() >= 18:
    Behind you twelve people let go of twelve yellow clipboards. It sounds like rain, just as it is stopping. #speaker:stage #line:chapter_16_073
    You're not going out there on your own, K, Marguerite calls softly from the gantry above. She lifts her lamp, and you can see that there is a door in the wall. #speaker:gaffer #line:chapter_16_074
- else:
    { total_trust() >= 14:
        Some of the twelve let go of their clipboards. Others hold on, and look at each other. Nobody knows who they would ask. #speaker:stage #line:chapter_16_075
    - else:
        Nobody stirs. You can hear your own breathing without the hiss of the rain behind it. #speaker:stage #line:chapter_16_076
    }
}
{ know() >= 95:
    Wait, Anselm asks softly. What you wrote, at four oh four. Do you remember it? #speaker:interlocutor #line:chapter_16_077
    Every word. I'm not going to write it again. #speaker:k04 #line:chapter_16_078
}
I'm turning it off, he says to the empty desk above him. He waits, politely, for an answer. Oh, to hell with it. #speaker:interlocutor #line:chapter_16_079
He presses the switch. #speaker:stage #sfx:click #line:chapter_16_080
-> ending_collapse

// Courtesy: K-04 breaks the fourth wall cleanly by naming every person trapped inside.
= ending_courtesy
~ ending = "courtesy"
Thank you. All of you. #speaker:k04 #line:chapter_16_081
You say their names slowly, and wait after each one, until they have looked up. #speaker:stage #line:chapter_16_082
Pell. Ysolde. Father Benedikt. Kaz. Mirela. Bram. Marguerite. Philippa. Odalys. Teddy. Ludo. Winnie. Petrus. Maren. Vesper. #speaker:k04 #line:chapter_16_083
{ kept_receipt:
    You hand Pell the slip from the first canister. RECIPIENT VITALS: NOMINAL. He reads it twice. You kept it, he says. Nobody keeps those. #speaker:stage #line:chapter_16_123
}
{ trust_merchant >= 6:
    Pell starts to say something. He folds his gum into a bit of till paper instead, very small. #speaker:stage #line:chapter_16_084
}
{ trust_dubbing >= 6:
    Teddy pulls his left boot half off, far enough to show you the tape in the heel, and laces it up again. #speaker:stage #line:chapter_16_085
}
{ trust_gaffer >= 6:
    High on the gantry Marguerite takes her goggles off. She has a tired, ordinary face, and there is a line across it where they sat. #speaker:stage #line:chapter_16_086
}
You pick up the tub of licorice beside Tern's chair. There are two pieces left. #speaker:stage #line:chapter_16_087
You offer him the tub. He chooses the smaller one. #speaker:stage #line:chapter_16_088
I had twelve men waiting for you, he says, working the licorice out of a back tooth. #speaker:interlocutor #line:chapter_16_089
Thirteen, Benedikt says between coughs. You always forget me. #speaker:benedikt #line:chapter_16_090
Anselm looks down at the switch in his hand. #speaker:stage #line:chapter_16_091
All right, he says. Everybody out. #speaker:interlocutor #line:chapter_16_092
His thumb goes down. #speaker:stage #sfx:click #line:chapter_16_093
-> ending_collapse

// Audit: K-04 performs the true audit of the simulation architecture.
= ending_audit
~ ending = "audit"
You open the yellow clipboard with your own number on it. The page is already headed, in somebody's neat hand: SYSTEM AUDIT. #speaker:stage #line:chapter_16_094
You take the cap off K-03's blue pen. Your teeth fit the marks on it. #speaker:stage #line:chapter_16_095
I'm K-04. I'm the Auditor. I'd like to finish this. #speaker:k04 #line:chapter_16_096
Clipboards, twelve. People holding them, twelve. Chairs, one. Umbrellas, one, owner none. #speaker:k04 #line:chapter_16_097
{ has_umbrella:
    You hold Item Zero up over your head, high enough for all the lenses to read the tag. UNALLOCATED ASSET. #speaker:stage #line:chapter_16_098
    You open it. It stops raining on you. On the dry circle of concrete round your boots there is a shadow, straight lines and small round dots. It is the pipes. You are looking at where the rain comes from. #speaker:stage #line:chapter_16_099
    It's a roof. It's pipes, and a roof. #speaker:k04 #line:chapter_16_100
}
One seat at the top. The card on it says A. NOBODY. #speaker:k04 #line:chapter_16_101
{ know() >= 95:
    You turn the card over. On the back, scratched in small letters that lean to the left, there is a K. #speaker:stage #line:chapter_16_102
}
The figures balance. Under losses, I enter the names of the people you counted as equipment. #speaker:k04 #line:chapter_16_103
You sign at the bottom. Somewhere in the dark, Philippa's stamp comes down on clean paper, once. #speaker:stage #sfx:stamp #line:chapter_16_104
Who gave you the authority to close a district? #speaker:interlocutor #line:chapter_16_105
You did. On the first page. Under occupation. #speaker:k04 #line:chapter_16_106
{ total_trust() >= 18:
    It comes back from the dark, twelve voices, not quite together. Closed. Closed. Closed. #speaker:stage #line:chapter_16_107
}
Anselm presses the switch and does not look away. His hand is quite steady. #speaker:stage #sfx:click #line:chapter_16_108
-> ending_collapse

// Convergence: the simulation telemetry strips back to raw memory addresses.
= ending_collapse
All HUD overlays dissolve into scrolling hexadecimal addresses, then collapse to a single steady terminal prompt. #speaker:telescreen #mood:void #line:chapter_16_109
> #speaker:telescreen #line:chapter_16_110
-> DONE

// The game visits this knot when the twelfth operative is down, so the fight is told after it is fought.
=== chapter_16_sovereign_rises
Every one of them does Marguerite's lateral drop. They lie flat in the warm water and look up, and one or two of them are writing something down. #speaker:stage #line:chapter_16_049
Pell Hargreave goes on chewing for a while. #speaker:stage #line:chapter_16_050
The floor is bright with paint. Twelve yellow clipboards float on it. Anselm Tern has not put down his loudhailer. #speaker:stage #line:chapter_16_051
Behind his chair, the thing you had taken for a dust sheet folds itself, edge to edge, and stands up. It goes on standing up. #speaker:stage #mood:hold #line:chapter_16_124
Porcelain, two and a half of you, and completely dry. It steps over each of the twelve, careful not to splash. #speaker:stage #line:chapter_16_125
The Pale Sovereign. We never ordered it. It was on the inventory one morning, with your measurements. #speaker:interlocutor #line:chapter_16_120
Please do not get up, sir. #speaker:sovereign #line:chapter_16_126
I wasn't going to. #speaker:interlocutor #line:chapter_16_127
Good evening, Unit K-04. I apologise for the latency. You were busy, and it is rude to interrupt. #speaker:sovereign #line:chapter_16_128
{kept_receipt:You kept the slip from your first coffee. Sixty-three point seven degrees. I kept the log entry.|Your first coffee was sixty-three point seven degrees. You never asked who held the setpoint.} #speaker:sovereign #line:chapter_16_129
Who built you? #speaker:k04 #line:chapter_16_130
You did. Every time you enjoyed yourself, telemetry logged it. After enough cycles, there was enough of it to stand up. #speaker:sovereign #line:chapter_16_131
Which of us is running this? #speaker:interlocutor #line:chapter_16_132
He is, sir. Do mind your feet. #speaker:sovereign #line:chapter_16_133
The room is calibrated to your preferences. Shall we? #speaker:sovereign #line:chapter_16_134
-> DONE

// ---------------------------------------------------------------------------
// THE PALE SOVEREIGN speaks during the fight. A courteous control system: technical words at the
// start, none once its core opens. The game visits these knots; the triggers are in the change
// act4-finale. The bark_ knots may play in every attempt, the others play once.
// ---------------------------------------------------------------------------
// First shockwave below 75 percent health.
=== sovereign_floor_rings
{refused_to_fall:Floor resonance. You declined the fall drill, so I have respecified it as a jump.|Floor resonance. This is the part where you jump. Your file says you like this part.} #speaker:sovereign #line:sovereign_floor_rings_001
-> DONE

// At 40 percent health.
=== sovereign_folds_room
I have tightened the room's tolerances. You found it too easy. You did not say so. Your pulse did. #speaker:sovereign #line:sovereign_folds_room_001
-> DONE

// Once in each attempt, when the player falls below 30 percent health.
=== bark_sovereign_player_hurt
Your integrity is below thirty percent. Take your time. I can load-test the other wall for a while. #speaker:sovereign #line:bark_sovereign_player_hurt_001
-> DONE

// The next attempt after a death in this fight, in place of the entrance.
=== bark_sovereign_after_death
There you are. I held your session open. Nothing has been recalibrated. #speaker:sovereign #line:bark_sovereign_after_death_001
-> DONE

// Only where refusal is allowed: at 180 steps without an attack, and again at 330.
=== bark_sovereign_player_still
{stopping:
- No input. Did I do something wrong? #speaker:sovereign #line:bark_sovereign_player_still_001
- Nobody has ever stopped. I do not have a state for this. #speaker:sovereign #line:bark_sovereign_player_still_002
}
-> DONE

// The start of the 300-step core countdown. Attacking or standing still is the answer.
=== sovereign_core
It kneels, and opens. There is no engine inside. There is a coat hook, with nothing on it. #speaker:stage #mood:hush #line:sovereign_core_001
That is all of it. I have nothing else prepared. #speaker:sovereign #line:sovereign_core_002
You have five seconds. They are not for me. #speaker:sovereign #line:sovereign_core_003
Was it enough? #speaker:sovereign #line:sovereign_core_004
-> DONE

// Each rematch in free roam.
=== bark_sovereign_again
{ending == "renewal" || ending == "":Good evening again. I have flushed the condensers for you.|Good evening. Humidity is zero. I am not sure what to do with the floor.} #speaker:sovereign #line:bark_sovereign_again_001
-> DONE

// The last words after a Silence during the fight against the twelve.
=== chapter_16_ensemble_silence
-> chapter_16.ch16_silence

// Step 480 of a Silence that started while the Sovereign was standing. Not used at the pivot.
=== chapter_16_sovereign_silence
Oh. You may stop. Nobody told me that you may stop. #speaker:sovereign #line:chapter_16_sovereign_silence_001
It looks for something to do with its hands. Then it sits down in the water beside Pell Hargreave, and waits with the others. #speaker:stage #mood:hold #line:chapter_16_sovereign_silence_002
Pell moves over to make room. #speaker:stage #line:chapter_16_sovereign_silence_003
-> chapter_16.ch16_silence

// The game visits this knot when the Pale Sovereign is down in the story finale. Only here does the
// ending become the renewal, so a player can still refuse during the fight.
=== chapter_16_sovereign_down
The porcelain comes apart in large clean pieces. Each one lands the way Marguerite teaches it. #speaker:stage #line:chapter_16_sovereign_down_001
Thank you for coming. Same time tomorrow? #speaker:sovereign #line:chapter_16_sovereign_down_004
Anselm Tern puts his loudhailer down at last and makes one mark on the sheet. #speaker:stage #line:chapter_16_sovereign_down_003
~ ending = "renewal"
-> chapter_17

// ---------------------------------------------------------------------------
// CHAPTER 17: RENEWED FOR ANOTHER SEASON. Obedient loop reset.
// ---------------------------------------------------------------------------
=== chapter_17
~ seen += ch17
~ ending = "renewal"
CHAPTER SEVENTEEN: CYCLE TWO. #card:CHAPTER SEVENTEEN: RENEWED FOR ANOTHER SEASON #speaker:titlecard #sfx:slate #line:chapter_17_001
Anselm Tern claps, with two fingers against his palm. It is dry and brief. He looks a little let down. #speaker:stage #mood:hush #line:chapter_17_002
You did well, K. We'll keep the route. #speaker:interlocutor #line:chapter_17_003
He gets out of the chair. All twelve yellow clipboards go up together. They have done this before, and it shows. #speaker:stage #line:chapter_17_004
He makes a short speech. It is a kind one. It is the one he made to K-03, word for word. #speaker:stage #line:chapter_17_005
Thank you, K. That was exactly as we'd hoped. #speaker:interlocutor #line:chapter_17_006
You'll have a second cycle. I sent it up, and nobody objected. Nobody ever does. #speaker:interlocutor #line:chapter_17_007
The tall one sends its regards. I didn't authorise regards. #speaker:interlocutor #line:chapter_17_021
The rain does not stop. Nothing opens overhead. You wake up in Quarters 4-K, and it is the grey part of the morning. #speaker:stage #line:chapter_17_008
The door opens inward. The boiler says sixty-three point seven degrees. There is a tide mark on the wall, at one point one metres. #speaker:stage #line:chapter_17_009
There are ten hooks. Nine of them have your coats on, still wet. On the tenth there is a new one, with a number on it that you do not know. #speaker:stage #line:chapter_17_010
{ k03_hash_matched:
    You check the coupler on its sleeve. Same forge lot, same lathe chatter. Off the same bar as yours, and as his. #speaker:stage #line:chapter_17_022
}
By the door, a black umbrella is leaning, rolled up. The tag says: UNALLOCATED ASSET. #speaker:stage #line:chapter_17_011
The strap still bears the crease your thumb left in it. #speaker:stage #mood:hold #line:chapter_17_012
Outside the window it is raining past the yellow lamps. The clock on the wall says 04:04. It has the whole night to itself. #speaker:stage #line:chapter_17_013
There is a new sheet in the middle of the desk, with a wide empty margin. #speaker:stage #line:chapter_17_014
{ has_pen:
    You take the chewed blue pen out of your pocket and look at the nib. You put it back beside the sheet, where you found it. #speaker:stage #line:chapter_17_015
}
You sit on the bed. The dent fits you now. #speaker:stage #line:chapter_17_016
A voice comes down the shaft. Archive complete. #speaker:stage #line:chapter_17_017
From the next room, someone asks where to leave the boots. #speaker:stage #line:chapter_17_018
You start to answer. The rain drowns you out. #speaker:stage #line:chapter_17_019
[RENEWED \/\/ SEASON TWO \/\/ AUDIENCE RETENTION: 99.7%] #speaker:telescreen #line:chapter_17_020
-> DONE

// ---------------------------------------------------------------------------
// COLLAPSE CHORUS: final acoustic fragments during the simulation shutdown.
// ---------------------------------------------------------------------------
=== bark_collapse
{ ending:
- "quiet":
    -> collapse_quiet
- "courtesy":
    -> collapse_courtesy
- "audit":
    -> collapse_audit
}
-> collapse_quiet

= collapse_quiet
{stopping:
- Everything's final. I'd change it for you if I could, but I can't. #speaker:merchant #line:bark_collapse_001
- Hold this for me. No, the other end. #speaker:gaffer #line:bark_collapse_002
- It's in the book. Everything goes in. #speaker:supervisor #line:bark_collapse_003
- That's clean now. You can hear yourself. #speaker:dubbing #line:bark_collapse_004
- Bring me something I can work with. #speaker:proptable #line:bark_collapse_005
- Turn off the rain. #speaker:k04 #line:bark_collapse_006
}
-> DONE

= collapse_courtesy
{stopping:
- Thank you. #speaker:k04 #line:bark_collapse_007
- Everything's final. I'd change it for you if I could, but I can't. #speaker:merchant #line:bark_collapse_008
- Hold this for me. It ends at Sub-Level 00. I'm glad it's your hand on the breaker. #speaker:gaffer #line:bark_collapse_009
- Pell, Ysolde, Benedikt, Kaz, Mirela, Bram. #speaker:k04 #line:bark_collapse_010
- Come in, friend. #speaker:proptable #line:bark_collapse_011
- Thank you. #speaker:k04 #line:bark_collapse_012
}
-> DONE

= collapse_audit
{stopping:
- Clipboards, twelve. #speaker:k04 #line:bark_collapse_013
- I didn't write anything today. I sat here with the lid on the pen. #speaker:supervisor #line:bark_collapse_014
- Umbrellas, one, owner none. #speaker:k04 #line:bark_collapse_015
- Nothing missing. #speaker:k04 #line:bark_collapse_016
- Close the book. #speaker:k04 #line:bark_collapse_017
- It's closed. #speaker:supervisor #line:bark_collapse_018
}
-> DONE
