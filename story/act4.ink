// ============================================================================
// COLLEX // act4.ink : ACT IV, THE FOURTH WALL COLLAPSE (devastation)
// Chapters 15 to 17.
//   ch15 TWELVE CLIPBOARDS            talk      story 15  gate
//   ch16 TURN OFF THE RAIN            finale    story 16  Hangar-00 (three refusal endings, one obedient)
//   ch17 RENEWED FOR ANOTHER SEASON   epilogue  story 17  only after obeying
// Endings: ending = quiet | courtesy | audit (all converge on the Collapse, each colours its
// last lines) or renewal (the production renews him; there is no Collapse).
// ============================================================================

// ---------------------------------------------------------------------------
// CHAPTER 15: TWELVE CLIPBOARDS. The checkpoint at the foot of the Ministry Spire.
// ---------------------------------------------------------------------------
=== chapter_15
~ seen += ch15
~ learn(6)
The last night. Lived fifteenth. Queue to the left. #card:CHAPTER FIFTEEN: TWELVE CLIPBOARDS #speaker:titlecard #sfx:slate #line:chapter_15_001
The checkpoint is a long line of people standing in the rain. Nobody carries an umbrella. Everybody carries a clipboard. #speaker:stage #mood:hush #line:chapter_15_002
They face the gate. They do not face you. They speak softly to themselves, as if learning lines on a tram. #speaker:stage #line:chapter_15_003
The clipboards are waterproof, yellow, with a name on the back. You can see yours among them. It is the only one that is not held. #speaker:stage #line:chapter_15_004
Ludo Fennimore stands at the gate, one hand on the latch, the other on the slate. #speaker:stage #line:chapter_15_005
Mark. #speaker:ludo #sfx:slate #line:chapter_15_006
Hollis Varga stands beside him, hands behind his back, looking at a point just above the roof. He has never looked at the sky. #speaker:stage #line:chapter_15_007
-> ch15_menu

= ch15_menu
* [Speak to Hollis Varga. #line:chapter_15_008]
    -> ch15_hollis
* [Speak to the priest in the queue. #line:chapter_15_009]
    -> ch15_priest
* [Speak to the woman with the folder. #line:chapter_15_010]
    -> ch15_winnie
* [Speak to the man with the dry sock. #line:chapter_15_011]
    -> ch15_petrus
* [Ask Ludo to open the gate. #line:chapter_15_012]
    -> ch15_end

= ch15_hollis
Commissioner. #speaker:k04 #line:chapter_15_013
Unit. I will be brief. I am always brief. It is how I keep things dry. #speaker:hollis #line:chapter_15_014
Tomorrow's take is the last one of the season. It is a straightforward take. You walk in. You swing. We all go home. #speaker:hollis #line:chapter_15_015
If you walk in and do not swing, I have a document that says I must stop you. I do not know what stopping you would look like. #speaker:hollis #line:chapter_15_016
No one has ever done it. We have a drill for everything except you. #speaker:hollis #line:chapter_15_017
* [Ask what he is afraid of. #line:chapter_15_018]
    ~ learn(5)
    What are you afraid of? #speaker:k04 #line:chapter_15_019
    Hollis polishes his badge on his sleeve. He has polished it so often that the number is gone. #speaker:stage #line:chapter_15_020
    I am afraid that the rain will stop and I will have to look up. #speaker:hollis #line:chapter_15_021
    I have not looked up since the first season. I am told it is a very large sky. #speaker:hollis #line:chapter_15_022
* [Take the renewal contract he offers. #line:chapter_15_023]
    ~ signed_renewal = true
    ~ learn(2)
    He hands you a clipboard with a form. It is very short. It has one line for a signature, and a box that says: I AGREE TO BE HAPPY. #speaker:stage #line:chapter_15_024
    You sign. The pen is not yours. The signature is still your own. #speaker:stage #line:chapter_15_025
    Thank you. I will tell the Interlocutor. He will want to bake you a cake. #speaker:hollis #line:chapter_15_026
* [Fold the form into a boat. #line:chapter_15_027]
    ~ learn(5)
    You fold the contract once, twice, three times, until it floats. You put it in the gutter. It sails away, carrying a very small promise. #speaker:stage #line:chapter_15_028
    Hollis watches it go, all the way to the drain. It is the nearest he has come to looking at something distant. #speaker:stage #line:chapter_15_029
    That was not in the pages, he says. It was very well done. #speaker:hollis #line:chapter_15_030
- -> ch15_menu

= ch15_priest
Father Benedikt Ouseley sits on a folding stool, a blanket over his knees, a clipboard under one arm. #speaker:stage #line:chapter_15_032
He coughs three times. He does not cough a fourth. #speaker:stage #line:chapter_15_033
You are the lad who finishes the sermon. I have been dying for six hundred and twelve takes. #speaker:benedikt #line:chapter_15_034
I would like to ask for a favour. I would like to be allowed to stay dead. Just once. #speaker:benedikt #line:chapter_15_035
* [Promise him. #line:chapter_15_036]
    ~ learn(3)
    You will not have to get up. #speaker:k04 #line:chapter_15_037
    Thank you. I will lie very still. It is the only thing I have ever been good at. #speaker:benedikt #line:chapter_15_038
* [Tell him it is not your decision. #line:chapter_15_039]
    ~ learn(2)
    It is not up to me. #speaker:k04 #line:chapter_15_040
    It is up to someone. We are all waiting for someone. I understand. #speaker:benedikt #line:chapter_15_041
* [Ask what the checklist is for. #line:chapter_15_042]
    ~ learn(5)
    What is on the clipboard? #speaker:k04 #line:chapter_15_043
    A list of the last rites. I have ticked everything. I have never been able to tick the last box. #speaker:benedikt #line:chapter_15_044
    The last box says: AND THEN. I do not know what the then is. #speaker:benedikt #line:chapter_15_045
- He coughs three times, and sleeps, with his eyes open. #speaker:stage #line:chapter_15_046
-> ch15_menu

= ch15_winnie
Winnie Achterberg is the only person in the queue who is smiling. It is a very reliable smile. #speaker:stage #line:chapter_15_047
She has a folder thicker than her arm. She laughs at the end of every second sentence, so the ends of the sentences are the best part. #speaker:stage #line:chapter_15_048
Hello, Unit. I am from Retention. We love you. Ha. #speaker:winnie #line:chapter_15_049
I have prepared a Season Two package. It includes a larger apartment, a second kettle, a first-class rain, and a brand-new coat. #speaker:winnie #line:chapter_15_050
It also includes an umbrella. A real one. Ha. I am joking. There are no umbrellas. #speaker:winnie #line:chapter_15_051
* [Ask what is in Season Two. #line:chapter_15_052]
    ~ learn(4)
    What happens in Season Two? #speaker:k04 #line:chapter_15_053
    The same. Ha. With a better title sequence. You wake in the apartment. You find the dent. You like the dent. #speaker:winnie #line:chapter_15_054
    If you do not swing, there will be no Season Two. I will be out of work. I have a cat. I mean, I have the idea of a cat. #speaker:winnie #line:chapter_15_055
* [Ask who she really works for. #line:chapter_15_056]
    ~ learn(6)
    Who do you work for, Winnie? #speaker:k04 #line:chapter_15_057
    I work for you. Ha. I work for the number that pays for you. I work for the seat with the name card. #speaker:winnie #line:chapter_15_058
    I have never met a person who sat in it. I have been told they are very tall. #speaker:winnie #line:chapter_15_059
* [Tell her you will think about it. #line:chapter_15_060]
    ~ learn(1)
    She writes this down, and underlines it, and laughs. #speaker:stage #line:chapter_15_061
- The smile does not change. Underneath it, her hand is trembling, very slightly, in the cold. #speaker:stage #line:chapter_15_062
-> ch15_menu

= ch15_petrus
Petrus Lindqvist-Obi stands a little apart, at the edge of the overhang. He holds a clipboard under one arm and a dry sock in the other hand. #speaker:stage #line:chapter_15_063
I run the weather. I am Weather. It is a small department. #speaker:petrus #line:chapter_15_064
I wanted to tell you the schedule. It is against the rules. I am also bad at rules. #speaker:petrus #line:chapter_15_065
At the hangar tomorrow, at the second after the silence, the rain will fall off in one sheet. It takes eleven seconds to clear. #speaker:petrus #line:chapter_15_066
* [Ask him why he is telling you. #line:chapter_15_067]
    ~ learn(6)
    Why are you telling me? #speaker:k04 #line:chapter_15_068
    I have never seen what the sky looks like with the rain off. I would like to. I am a coward. I want you to do it. #speaker:petrus #line:chapter_15_069
    He hands you the sock. It is dry. It is the driest thing you have ever held. #speaker:stage #line:chapter_15_070
* [Ask if the rain can be stopped from outside. #line:chapter_15_071]
    ~ learn(5)
    Can the rain be stopped? #speaker:k04 #line:chapter_15_072
    Only by the one who is standing in it. It is the oldest rule of weather. It rains on whoever is wet. #speaker:petrus #line:chapter_15_073
* [Say nothing. #line:chapter_15_074]
    ~ learn(2)
    Petrus waits, as you wait. Eventually, he laughs, once, and wipes his eyes with the sock. #speaker:stage #line:chapter_15_075
- A raindrop runs down the bridge of his nose and falls off the end. He does not wipe it. #speaker:stage #line:chapter_15_076
-> ch15_menu

= ch15_end
Ludo lifts the latch. The gate is not heavy. It opens as a gate opens in a dream, with no sound. #speaker:stage #mood:hold #line:chapter_15_077
Beyond it is a long, wet stair, and at the top of it a light that is not turned on. #speaker:stage #line:chapter_15_078
{ not has_umbrella:
    ~ has_umbrella = true
    Leaning against the gatepost is a black umbrella, closed, wooden-handled, tagged: PROPERTY OF NOBODY. #speaker:stage #line:chapter_15_079
    It is dry. It was dry in the rain. You are not sure you picked it up. You are holding it. #speaker:stage #line:chapter_15_080
}
Hollis steps aside. He does not look at you. He looks at his badge, and the badge, for a moment, gleams. #speaker:stage #line:chapter_15_081
Go on, he says. You have a great deal of company. #speaker:hollis #line:chapter_15_082
Twelve clipboards turn, all together, to follow your back as you go up the stair. #speaker:stage #line:chapter_15_083
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 16: TURN OFF THE RAIN. Hangar-00. The finale. Conversation with choices.
// The first half is a fixed scene (the owner's script, expanded); the second half is
// branching. The game starts the Collapse when this knot sets `ending` to quiet, courtesy or audit.
// ---------------------------------------------------------------------------
=== chapter_16
~ seen += ch16
~ learn(10)
The last take. Lived last. Continuous drizzle, no ceiling. #card:CHAPTER SIXTEEN: TURN OFF THE RAIN #speaker:titlecard #sfx:slate #line:chapter_16_001
HANGAR-00. A cavernous, ankle-deep flood of warm hydraulic fluid and rain. Gantries hang overhead, dripping neon slurry onto plywood flats painted to look like concrete. #speaker:stage #mood:hold #line:chapter_16_002
In the middle sits a pristine, absurdly small leather office chair on a rotating hydraulic pedestal. Beside it, a half-eaten tub of synthetic licorice. #speaker:stage #line:chapter_16_003
The camera slowly flattens into a lingering, deadpan wide shot. Far away, a foghorn. Close, the wet thwock of a failing wiper. #speaker:stage #line:chapter_16_004
The minimap is gone. The health bar is called AUDIENCE RETENTION. The energy bar is called CAFFEINE / ADRENALINE. #speaker:telescreen #line:chapter_16_005
In the chair, spinning lazily, sits Anselm Tern, the Interlocutor, in a stained gold puffer vest over a hazmat tuxedo. #speaker:stage #line:chapter_16_006
He holds a megaphone taped to a vintage rotary phone. #speaker:stage #line:chapter_16_007
You know what the funniest thing about the rain is? #speaker:interlocutor #line:chapter_16_008
The rain stops, and hangs in the air like glass beads, and drops in one thick sheet. #speaker:stage #sfx:rain_hush #line:chapter_16_009
Nobody here actually owns an umbrella. Think about that. Twelve million cubic metres of atmospheric dampening, zero retail umbrella margins. #speaker:interlocutor #line:chapter_16_010
Complete oversight. Somebody got fired for that in Q2. #speaker:interlocutor #line:chapter_16_011
{ has_umbrella:
    His eyes go to the thing in your hand, and then away, as if it were hot. #speaker:stage #line:chapter_16_012
    That is not a prop. Is that a prop? Somebody tell me that is a prop. #speaker:interlocutor #line:chapter_16_013
}
Where is the Architect. #speaker:k04 #line:chapter_16_014
Oh, man. The Architect. What a line. Did we write that? Tell me we did not write that. #speaker:interlocutor #line:chapter_16_015
He snaps his fingers. #speaker:stage #line:chapter_16_016
Roll the tape! #speaker:interlocutor #line:chapter_16_017
Three floodlights slam on. Out of the murk step twelve actors, soaked to the bone, holding waterproof clipboards. #speaker:stage #sfx:flood #line:chapter_16_018
Pell Hargreave. Ysolde Kray. Father Benedikt. Kaz, Mirela, Bram. Six slum dogs, one of them practising your walk. #speaker:stage #line:chapter_16_019
Another day, another ration strip. Wait, did you find the encrypted keycard? #speaker:merchant #line:chapter_16_020
Line? #speaker:ysolde #line:chapter_16_021
The sky is a dead pixel! Boom! Nailed it. Listen to that cadence. You love that cadence. #speaker:interlocutor #line:chapter_16_022
You built your whole dodge-roll rhythm around that cadence. #speaker:interlocutor #line:chapter_16_023
You raise the halberd. Its tip drips magenta and rust-orange slurry into the water, in wild, jagged arcs. #speaker:stage #line:chapter_16_024
Everyone here is paid to bleed when I swing. #speaker:k04 #line:chapter_16_025
Paid? No, buddy. Provisioned. #speaker:interlocutor #line:chapter_16_026
He stands. He is suddenly deadly serious. Because of his platform hydraulics, he towers. #speaker:stage #line:chapter_16_027
Every dumpster you ever kicked open: tailored to your serotonin curve. Every vent: six inches wider than code, for your pauldrons. #speaker:interlocutor #line:chapter_16_028
We put a giant red barrel next to a man with a flare gun, and you screamed, I am a tactical genius. #speaker:interlocutor #line:chapter_16_029
He laughs, a sharp, barking laugh that goes on a little too long. #speaker:stage #line:chapter_16_030
A banner flickers across the top of the screen. [COLLEX TELEMETRY \/\/ SESSION 01 \/\/ SATISFACTION: 99.4% -- WARNING: SUBJECT IS READING THE CHYRON] #speaker:telescreen #line:chapter_16_031
{ heard_laugh:
    You almost laugh. It is the laugh from the tape, and for the first time you understand the joke. #speaker:stage #line:chapter_16_032
}
{ burned_pages:
    He frowns. Somebody burned my pages, he says. That is so funny. They came back. They always come back. #speaker:interlocutor #line:chapter_16_033
}
{ signed_renewal:
    You signed the renewal, he says, almost shyly. I have it right here. I put it in a nice folder. #speaker:interlocutor #line:chapter_16_034
}
He draws a gleaming chrome remote from his tuxedo. It has one button. The button is wrapped in grubby masking tape. #speaker:stage #line:chapter_16_035
Somebody taped this, he says. I do not remember who. I just do not press it. #speaker:interlocutor #line:chapter_16_036
Okay. Here is the pivot. Big third-act spectacle. We are going to throw everyone at you at once. #speaker:interlocutor #line:chapter_16_037
No cooldowns. Infinite splash damage. Pure, uncut kinetic soup. #speaker:interlocutor #line:chapter_16_038
-> ch16_pivot

= ch16_pivot
{ not refusal_open():
    -> ch16_obedient
}
Or do not swing. Do the funny little quiet thing. Let us see if you have the guts to bore yourself to death. #speaker:interlocutor #line:chapter_16_111
* [Raise the halberd. #line:chapter_16_112]
    -> ch16_swing
* [Do not swing. #line:chapter_16_113]
    -> ch16_silence

= ch16_obedient
I was going to offer you the other thing. The quiet thing. #speaker:interlocutor #line:chapter_16_114
But I have your numbers. Compliance {compliance}. Friction {friction}. You could not be quiet if you tried. #speaker:interlocutor #line:chapter_16_115
So we will not do the quiet thing. We will do the loud thing, and everyone will be so happy. #speaker:interlocutor #line:chapter_16_116
* [Raise the halberd. #line:chapter_16_117]
    -> ch16_swing

= ch16_swing
All twelve actors draw absurdly large props: cardboard-and-steel chainsaws, leaking flamethrowers, a sledgehammer wrapped in neon. #speaker:stage #sfx:swing #line:chapter_16_046
You swing. The first ribbon of paint, cyan, hangs in the air. The second, crimson, joins it. The third, ochre, falls on both. #speaker:stage #line:chapter_16_047
A polite pattern of taps, smashed by sub-bass. Overlapping chatter on a dozen small radios. #speaker:stage #line:chapter_16_048
Every actor falls the correct way. They lie flat. They stare at the ceiling. They write quietly on their clipboards. #speaker:stage #line:chapter_16_049
Pell Hargreave's gum stays in his mouth until the last. #speaker:stage #line:chapter_16_050
When the floor is bright and the room is quiet, the Interlocutor sets down the megaphone and begins to applaud. #speaker:stage #line:chapter_16_051
~ ending = "renewal"
-> chapter_17

= ch16_silence
You do not swing. The first actor looks at you, and then at the Interlocutor. Nobody has been told what to do. #speaker:stage #mood:hold #line:chapter_16_052
Four seconds. The polite taps stumble, and apologise, and continue. #speaker:stage #line:chapter_16_053
Six. Someone cues a second wave of chatter. It is thin and nervous. #speaker:stage #line:chapter_16_054
Eight. The taps cut out. The water stops rippling. #speaker:stage #sfx:rain_hush #line:chapter_16_055
The splatters of paint peel slowly from the floor and hang in the air like suspended neon clouds. #speaker:stage #mood:void #line:chapter_16_056
You lower the halberd into the shallow water, and let go. It lands with one crisp, loud clank. #speaker:stage #sfx:clank #line:chapter_16_057
Turn off the rain. #speaker:k04 #line:chapter_16_058
The Interlocutor's voice cracks. He is suddenly small. #speaker:stage #line:chapter_16_059
If I turn off the rain, there is no wet sheen. Without the wet sheen, it is just drywall and dirt, K. It is nothing. #speaker:interlocutor #line:chapter_16_060
{ has_pen:
    You take the chewed blue pen from your coat. It is warm. Behind you, Philippa's stamp falls, once, in the dark. #speaker:stage #line:chapter_16_061
}
{ has_umbrella:
    The umbrella in your hand weighs nothing, as the most honest things do. #speaker:stage #line:chapter_16_062
}
{ heard_standing_order:
    Standing Order Zero, says Hollis, from somewhere in the dark, very softly. It is the only time he has said it out loud. #speaker:stage #line:chapter_16_063
}
What do you say? #speaker:stage #line:chapter_16_064
* [Say: it is only a roof. #line:chapter_16_065]
    -> ending_quiet
* {total_trust() >= 14} [Say: thank you, all of you. #line:chapter_16_066]
    -> ending_courtesy
* {has_pen} [Open the book. Count them. #line:chapter_16_067]
    -> ending_audit

// ---------------------------------------------------------------------------
// ENDINGS. Each ends in DONE after setting `ending`. The game plays the Collapse
// after the last line of any of these three.
// ---------------------------------------------------------------------------

// Quiet: the shortest road. K-04 says only what the pages said.
= ending_quiet
~ ending = "quiet"
It is only a roof. Whatever is on it, I would like to hear it fall. #speaker:k04 #line:chapter_16_068
The Interlocutor stares at you. Then he laughs, the laugh of a man who has read the last line of a long book. #speaker:stage #line:chapter_16_069
He lifts the remote. His thumb finds the button. The masking tape is old, and soft, and stained. #speaker:stage #line:chapter_16_070
That is a K-03 tape. I knew I had seen that tape. #speaker:interlocutor #line:chapter_16_071
He pulls the strip off, and leaves it on the arm of the chair. It curls. #speaker:stage #line:chapter_16_072
{ total_trust() >= 18:
    Behind you, all twelve clipboards go down, one after the other, with a sound like a very small applause. #speaker:stage #line:chapter_16_073
    You are not alone, K, says the Gaffer, somewhere above. She has lit a lamp. It is the one she was saving. #speaker:gaffer #line:chapter_16_074
- else:
    { total_trust() >= 9:
        A few clipboards lower. A few do not. The room holds its breath, evenly, like a crowd that is not sure it has permission. #speaker:stage #line:chapter_16_075
    - else:
        Nobody moves. You are alone, in a room of people who were paid to be near you. It is exactly as you feared, and it is fine. #speaker:stage #line:chapter_16_076
    }
}
{ know() >= 95:
    Wait, says the Interlocutor. Do you remember what you wrote on the margin? #speaker:interlocutor #line:chapter_16_077
    I remember all of it. I remember everything. #speaker:k04 #line:chapter_16_078
}
Okay, he says. Okay. Roll the, he says. And he stops, because there is nothing to roll. #speaker:interlocutor #line:chapter_16_079
His thumb presses the button. #speaker:stage #sfx:click #line:chapter_16_080
-> ending_collapse

// Courtesy: K-04 thanks each actor by name.
= ending_courtesy
~ ending = "courtesy"
Thank you. All of you. #speaker:k04 #line:chapter_16_081
You say each name, in turn, and every one of them looks up from the clipboard as if you had struck a bell. #speaker:stage #line:chapter_16_082
Pell. Ysolde. Father Benedikt. Kaz. Mirela. Bram. Marguerite. Philippa. Odalys. Teddy. Ludo. Winnie. Petrus. #speaker:k04 #line:chapter_16_083
{ trust_merchant >= 6:
    Pell Hargreave takes the gum out of his mouth, for the first time, and puts it in his pocket. His lip trembles. #speaker:stage #line:chapter_16_084
}
{ trust_dubbing >= 6:
    Teddy takes off one shoe, and shows you the tape. He puts it back. It is the whole of his speech. #speaker:stage #line:chapter_16_085
}
{ trust_gaffer >= 6:
    In the rafters, the Gaffer pushes her goggles up and her face comes out, and it is only a face. #speaker:stage #line:chapter_16_086
}
You pick up the tub of synthetic licorice from beside the chair. It tastes of nothing. It is sincerely nothing. #speaker:stage #line:chapter_16_087
~ took_licorice = true
You offer it to the Interlocutor. He takes a piece, because he is a polite man. #speaker:stage #line:chapter_16_088
That is not what the scene is about, he says. His mouth is full. The scene is about the pivot. #speaker:interlocutor #line:chapter_16_089
It is not a scene, says Father Benedikt, from where he stands. He coughs three times, and then, to everyone's surprise, a fourth. #speaker:benedikt #line:chapter_16_090
The Interlocutor looks at the remote. The remote looks at him. #speaker:stage #line:chapter_16_091
All right, he says. All right. Let me say a few words. #speaker:interlocutor #line:chapter_16_092
He does not say them. His thumb finds the button. #speaker:stage #sfx:click #line:chapter_16_093
-> ending_collapse

// Audit: K-04 does what the Auditor was named for.
= ending_audit
~ ending = "audit"
You open the waterproof clipboard that has been yours all along. It is already open, to a page headed LEDGER. #speaker:stage #line:chapter_16_094
You uncap the pen. The ink is blue, and writes under water. #speaker:stage #line:chapter_16_095
I am Unit K-04, the Auditor. I will now conduct an audit. #speaker:k04 #line:chapter_16_096
Clipboards: twelve. Actors: twelve. Chairs: one. Umbrellas: one, owner none. Rain: continuous. #speaker:k04 #line:chapter_16_097
{ has_umbrella:
    You hold the umbrella up, tag toward the lens. In the floodlights, it is a very plain thing. It is a black circle, from above. #speaker:stage #line:chapter_16_098
    ~ opened_umbrella = true
    You open it. The rain does not touch you. In the water around you, a perfect circle is dry, and in the circle lies the shadow of a gantry, and in the gantry, a row of nozzles. #speaker:stage #line:chapter_16_099
    There. That is where it comes from. That is where all of it comes from. #speaker:k04 #line:chapter_16_100
}
Board member: one seat. The name card reads A. NOBODY. #speaker:k04 #line:chapter_16_101
{ know() >= 95:
    You turn the card over. On the back, in your own hand, written in sleep, is a single word: K. #speaker:stage #line:chapter_16_102
}
I find no irregularities. Everything in this building is exactly what it says it is. That is the irregularity. #speaker:k04 #line:chapter_16_103
You sign the last page. Philippa's stamp, somewhere in the dark, comes down once. #speaker:stage #sfx:stamp #line:chapter_16_104
Who signs off on that, says the Interlocutor, very small. Who can sign off on that? #speaker:interlocutor #line:chapter_16_105
The auditor. Close the books. #speaker:k04 #line:chapter_16_106
{ total_trust() >= 18:
    From all around the room, twelve voices, quiet, one after the other: closed. Closed. Closed. #speaker:stage #line:chapter_16_107
}
He presses the button. He does not look away. He is, in his way, brave. #speaker:stage #sfx:click #line:chapter_16_108
-> ending_collapse

// All three refusal endings arrive here. The Collapse itself is the game's job.
= ending_collapse
All text melts into hexadecimal strings, then into a single flashing cursor. #speaker:telescreen #mood:void #line:chapter_16_109
> #speaker:telescreen #line:chapter_16_110
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 17: RENEWED FOR ANOTHER SEASON. The non-ending of an obedient Auditor.
// ---------------------------------------------------------------------------
=== chapter_17
~ seen += ch17
~ ending = "renewal"
Season Two. Lived after everything. No credits. #card:CHAPTER SEVENTEEN: RENEWED FOR ANOTHER SEASON #speaker:titlecard #sfx:slate #line:chapter_17_001
The Interlocutor applauds with only his fingertips. The sound is dry, and polite, and a little hurt. #speaker:stage #mood:hush #line:chapter_17_002
Beautiful. A beautiful take. We will use all of it. We will use it twice. #speaker:interlocutor #line:chapter_17_003
He stands. The clipboards rise, one after the other, with the unhurried air of people who have all agreed to stand up at once. #speaker:stage #line:chapter_17_004
It is not a long speech. It is a very short speech, and he has given it before. #speaker:stage #line:chapter_17_005
You did everything we asked, K. You were so good that we could not find anything to complain about. #speaker:interlocutor #line:chapter_17_006
We have renewed you. The Board is thrilled. The Board has no notes. #speaker:interlocutor #line:chapter_17_007
There is no Collapse. There is no light. There is the apartment, in the first grey of morning. #speaker:stage #line:chapter_17_008
The door opens inward. The kettle is warm. The tide mark is at one point one metres. #speaker:stage #line:chapter_17_009
There are ten hooks. Nine hold your coats. On the tenth, a new coat, with a tag you cannot read, and it is not for you. #speaker:stage #line:chapter_17_010
In the corridor, by the door, stands a black umbrella, closed. Its tag reads: PROPERTY OF NOBODY. #speaker:stage #line:chapter_17_011
It looks, for a moment, a very little bit like it is waiting. #speaker:stage #mood:hold #line:chapter_17_012
The window loops its fourteen frames of rain. The clock above the door says 4:04. It is a good hour. It is a quiet hour. #speaker:stage #line:chapter_17_013
On the table lies a page. It is a new page. It has a fresh margin. It is blank. #speaker:stage #line:chapter_17_014
{ has_pen:
    You pick up the pen from your coat. You look at it. You put it back down, very carefully, where you found it. #speaker:stage #line:chapter_17_015
}
You sit on the edge of the bed. The dent gives. The whole room breathes out, and then it breathes in. #speaker:stage #line:chapter_17_016
Somewhere, a very long way off, a man in a gold vest says into a rotary phone: that is a wrap on Season One. #speaker:stage #line:chapter_17_017
Another voice, a little nearer, says: and we are rolling on Season Two. #speaker:stage #line:chapter_17_018
The rain continues. It has always been very good at that. #speaker:stage #line:chapter_17_019
[RENEWED \/\/ SEASON TWO \/\/ AUDIENCE RETENTION: 99.7%] #speaker:telescreen #line:chapter_17_020
-> DONE

// ---------------------------------------------------------------------------
// COLLAPSE CHORUS: snippets of the player's own world, for the Collapse audio layer
// (and its subtitles). Played, one per second or so, between 0:12 and 0:48.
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
- Everything is final. Receipts are also final. #speaker:merchant #line:bark_collapse_001
- Hold this. No, the other end. #speaker:gaffer #line:bark_collapse_002
- I noted that. I note everything. #speaker:supervisor #line:bark_collapse_003
- We can fix it in post. #speaker:dubbing #line:bark_collapse_004
- Bring me something worth bending. #speaker:proptable #line:bark_collapse_005
- Turn off the rain. #speaker:k04 #line:bark_collapse_006
}
-> DONE

= collapse_courtesy
{stopping:
- Thank you. #speaker:k04 #line:bark_collapse_007
- Everything is final. Receipts are also final. #speaker:merchant #line:bark_collapse_008
- Hold this. This is the end. It was always going to be you holding it. #speaker:gaffer #line:bark_collapse_009
- Pell, Ysolde, Benedikt, Kaz, Mirela, Bram. #speaker:k04 #line:bark_collapse_010
- Dear friend of metal. #speaker:proptable #line:bark_collapse_011
- Thank you. #speaker:k04 #line:bark_collapse_012
}
-> DONE

= collapse_audit
{stopping:
- Clipboards: twelve. #speaker:k04 #line:bark_collapse_013
- I noted nothing. It is the bravest sentence I have ever written. #speaker:supervisor #line:bark_collapse_014
- Umbrellas: one, owner none. #speaker:k04 #line:bark_collapse_015
- I find no irregularities. #speaker:k04 #line:bark_collapse_016
- Close the books. #speaker:k04 #line:bark_collapse_017
- Closed. #speaker:supervisor #line:bark_collapse_018
}
-> DONE
