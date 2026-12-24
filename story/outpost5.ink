// ============================================================================
// COLLEX // outpost5.ink : OUTPOST V, COLLAPSE SANCTUARY
// hub5_* scenes, station greetings (greet_collapse_*) and field intercoms of
// Sector V and the Wet Room. The plan of Outpost-04, broken: the north arm is
// gone, the floor is under water, and nobody has the strength left to perform.
// People finish their sentences here. Nothing in these scenes settles the
// ending: that belongs to chapters 15 to 17.
// ============================================================================
=== hub5_solis_arrival ===
Dr. Maren Solis is sitting on an instrument case at the end of the south arm, wringing out a sock. She has walked down five sectors. #speaker:stage #mood:hush #line:hub5_solis_arrival_001
K-04. Before anything else. Are you hurt? #speaker:solis #line:hub5_solis_arrival_002
I've asked for your angles, and your microns, and your tolerances. I went through the logs on the stairs. I'd never once asked you that. #speaker:solis #line:hub5_solis_arrival_003
* [Tell her the truth #line:hub5_solis_arrival_004]
    Left shoulder. Since Sector One. #speaker:k04 #line:hub5_solis_arrival_005
    ~ bump(trust_solis, 2)
    ~ learn(3)
    Since Sector One. It's in every report. Forty-five degrees. I wrote it down eleven times, and I called it a value. #speaker:solis #line:hub5_solis_arrival_006
* [Say it's within tolerance #line:hub5_solis_arrival_007]
    Within tolerance. #speaker:k04 #line:hub5_solis_arrival_008
    ~ bump(trust_solis, 1)
    ~ learn(1)
    That's my word. I'd like it back, please. Sit down. #speaker:solis #line:hub5_solis_arrival_009
* [Ask about the stairs #line:hub5_solis_arrival_010]
    There are no stairs between the sectors. #speaker:k04 #line:hub5_solis_arrival_011
    ~ learn(4)
    Two hundred and twelve steps. Outpost-04's behind that wall. You could have walked home every evening. #speaker:solis #line:hub5_solis_arrival_012
- -> DONE

=== hub5_pell_arrival ===
Water stands over the first shelf. Pell Hargreave has rolled up his trousers and gone on serving. #speaker:stage #line:hub5_pell_arrival_001
Good evening. It is evening. There's a crack in the wall, and it went orange, and then it went dark. #speaker:merchant #line:hub5_pell_arrival_002
There's no delivery today. No list. I had to think what you might want, and I realised I'd never had to. #speaker:merchant #line:hub5_pell_arrival_003
* [Ask what he came up with #line:hub5_pell_arrival_004]
    What did you decide? #speaker:k04 #line:hub5_pell_arrival_005
    ~ bump(trust_merchant, 2)
    ~ learn(2)
    He sets it on the counter with both hands. Seals, cells, a towel. #speaker:stage #line:hub5_pell_arrival_006
    The towel's from me. #speaker:merchant #line:hub5_pell_arrival_007
* [Ask about the crack in the wall #line:hub5_pell_arrival_008]
    Orange, then dark. Which wall? #speaker:k04 #line:hub5_pell_arrival_009
    ~ learn(4)
    Behind the boiler. I put a crate in front of it. I'm not hiding it. I'm saving it. #speaker:merchant #line:hub5_pell_arrival_010
* [Buy supplies #line:hub5_pell_arrival_011]
    Cells and seals. #speaker:k04 #line:hub5_pell_arrival_012
    ~ bump(trust_merchant, 1)
    The till's under water. Pay me when it's over. I'd like somebody to owe me something, afterwards. #speaker:merchant #line:hub5_pell_arrival_013
- -> DONE

=== hub5_philippa_arrival ===
Philippa Marrow has carried her desk through the flood into the west arm. The stamp is not on it. The archive boxes are, stacked to keep dry. #speaker:stage #mood:hush #line:hub5_philippa_arrival_001
Outpost V. Splintered Web, Astrolabe Abyss, Synaptic Cortex. And under them there's one room with a number and no name. #speaker:philippa #line:hub5_philippa_arrival_002
Continuity's stopped answering. For the first time since I was hired, today is just going to be whatever happens. I find I'm quite nervous. #speaker:philippa #line:hub5_philippa_arrival_003
* [Ask what is in the last room #line:hub5_philippa_arrival_004]
    Sub-Level 00. #speaker:k04 #line:hub5_philippa_arrival_005
    ~ bump(trust_supervisor, 1)
    ~ learn(3)
    The pump that makes the rain. A chair. A man who chaired a meeting once and never got up again. And whatever they built to keep you interested. #speaker:philippa #line:hub5_philippa_arrival_006
* [Offer to move the boxes higher #line:hub5_philippa_arrival_007]
    Your paper's getting wet. #speaker:k04 #line:hub5_philippa_arrival_008
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    You lift the boxes, one after another, onto the broken arch. Each has your number on it. There are more than you remember living. #speaker:stage #line:hub5_philippa_arrival_009
    Thank you. Nobody's ever helped me with the filing. #speaker:philippa #line:hub5_philippa_arrival_010
* [Deploy to Splintered Web #line:hub5_philippa_arrival_011]
    I'll do Splintered Web first. #speaker:k04 #line:hub5_philippa_arrival_012
    The cables sing before they let go. If it goes quiet, you're standing on the wrong one. #speaker:philippa #line:hub5_philippa_arrival_013
- -> DONE

=== hub5_odalys_web_clear ===
Odalys Frame has the drawer itself on the bench. Not open. She has taken it out of the desk, because the desk was sinking. #speaker:stage #line:hub5_odalys_web_clear_001
Splintered Weaver, was it? You've a cable end in your shoulder. Hold still. One. There. #speaker:odalys #line:hub5_odalys_web_clear_002
It was mending the web, you know. I looked at the splices. Small, neat, somebody's pride and joy. We sent you to break the only thing down here that was fixing anything. #speaker:odalys #line:hub5_odalys_web_clear_003
* [Say nothing #line:hub5_odalys_web_clear_004]
    You say nothing. She goes on holding the cable end, and after a while she puts it in the drawer with the other thing. #speaker:stage #mood:hold #line:hub5_odalys_web_clear_005
    ~ bump(trust_proptable, 2)
    ~ learn(3)
    That's right. That's about what there is to say. #speaker:odalys #line:hub5_odalys_web_clear_006
* [Ask what is in the drawer #line:hub5_odalys_web_clear_007]
    What do you keep in there? #speaker:k04 #line:hub5_odalys_web_clear_008
    ~ bump(trust_proptable, 1)
    ~ learn(4)
    {has_umbrella:Nothing you still need. Item Zero was the reason for the lock. Somebody made it by hand, before the rule. It opens, and that's all it does. You've got it now. I won't make a speech.|Item Zero. Somebody made it by hand, before the rule. It opens, and that's all it does. When you go to the gate it will be there, leaning on something. I won't make a speech.} #speaker:odalys #line:hub5_odalys_web_clear_009
* [Have the shoulder reset #line:hub5_odalys_web_clear_010]
    Set the shoulder. #speaker:k04 #line:hub5_odalys_web_clear_011
    ~ bump(trust_proptable, 1)
    Breathe out. Three hundred and twelve. I left one off. That's yours, for your pocket. #speaker:odalys #line:hub5_odalys_web_clear_012
- -> DONE

=== hub5_teddy_web_clear ===
Half the Telemetry Wall is dark. Teddy Vasquez-Moll sits in front of the other half with his headphones round his neck. #speaker:stage #mood:hush #line:hub5_teddy_web_clear_001
You put out the first line. All those voices on the collar radios in Splintered Web, the squads calling to each other. It was one wheel of tape, and somebody called Ines with a button. #speaker:teddy #line:hub5_teddy_web_clear_002
She rang me. She said she'd been watching you for so long, and could I ask if you were eating. #speaker:teddy #line:hub5_teddy_web_clear_003
* [Answer the question #line:hub5_teddy_web_clear_004]
    Tell her yes. #speaker:k04 #line:hub5_teddy_web_clear_005
    ~ bump(trust_dubbing, 1)
    ~ learn(2)
    I'll tell her soup. She'll want to know what kind. #speaker:teddy #line:hub5_teddy_web_clear_006
* [Ask where she is #line:hub5_teddy_web_clear_007]
    Where does she watch from? #speaker:k04 #line:hub5_teddy_web_clear_008
    ~ learn(4)
    Up. She says it's very small from there, and quite well made, and that you always look as if you'd just remembered something. #speaker:teddy #line:hub5_teddy_web_clear_009
* [Ask him to switch off the other half #line:hub5_teddy_web_clear_010]
    Turn the rest off. #speaker:k04 #line:hub5_teddy_web_clear_011
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    I tried. It isn't connected to anything I can reach. I think it's waiting for you to stop. It won't know what to print then. #speaker:teddy #line:hub5_teddy_web_clear_012
- -> DONE

=== hub5_philippa_web_clear ===
A box is ticked on the wall behind Philippa, in chalk. The paper form floated away in the morning. #speaker:stage #line:hub5_philippa_web_clear_001
That's Splintered Web. Next is Astrolabe Abyss. Rings inside rings, all turning. Celestial Parallax sits where they cross, a little to one side of where you see it. #speaker:philippa #line:hub5_philippa_web_clear_002
I ought to tell you about the hazards. I'd sooner tell you that you can say no. I looked it up. There's no form for it, so there can't be a rule against it. #speaker:philippa #line:hub5_philippa_web_clear_003
* [Say no #line:hub5_philippa_web_clear_004]
    No. #speaker:k04 #line:hub5_philippa_web_clear_005
    ~ bump(trust_supervisor, 2)
    ~ learn(5)
    Nothing happens. Water drips. She writes the word down, with the time. #speaker:stage #mood:hold #line:hub5_philippa_web_clear_006
    Good. Now you know what it feels like. Go when you like. Or don't. #speaker:philippa #line:hub5_philippa_web_clear_007
* [Go anyway #line:hub5_philippa_web_clear_008]
    I'd like to see it. #speaker:k04 #line:hub5_philippa_web_clear_009
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    That's a much better reason than any of mine. #speaker:philippa #line:hub5_philippa_web_clear_010
* [Ask about Parallax #line:hub5_philippa_web_clear_011]
    How do I hit something that isn't where it is? #speaker:k04 #line:hub5_philippa_web_clear_012
    ~ learn(1)
    I'd do what I do with Continuity. Don't listen to it. Look where the floor's worn. #speaker:philippa #line:hub5_philippa_web_clear_013
- -> DONE

=== hub5_pell_abyss_clear ===
The orange light is back behind the boiler. Pell has moved the crate to one side and put two cups on it. #speaker:stage #line:hub5_pell_abyss_clear_001
I thought you'd be longer. It lasts about four minutes. Come on, quick. #speaker:merchant #line:hub5_pell_abyss_clear_002
When you broke the big ring, the whole wall moved a finger's width. Look. That's not one of Marguerite's. #speaker:merchant #line:hub5_pell_abyss_clear_003
* [Look through the crack #line:hub5_pell_abyss_clear_004]
    You look. It is a colour, and it is changing, and no one is changing it. It is on your glove. #speaker:stage #mood:hold #line:hub5_pell_abyss_clear_005
    ~ bump(trust_merchant, 2)
    ~ learn(5)
    I haven't got a price for that. I looked. #speaker:merchant #line:hub5_pell_abyss_clear_006
* [Drink the coffee #line:hub5_pell_abyss_clear_007]
    It's colder than usual. #speaker:k04 #line:hub5_pell_abyss_clear_008
    ~ bump(trust_merchant, 1)
    ~ learn(3)
    Fifty-eight degrees. The boiler's died. It's the best cup I ever made. #speaker:merchant #line:hub5_pell_abyss_clear_009
* [Tell him to get everyone out #line:hub5_pell_abyss_clear_010]
    Take the others and go through. #speaker:k04 #line:hub5_pell_abyss_clear_011
    ~ learn(3)
    It's a finger wide, and I'm not. We'll wait for you. We're good at that. It was the whole job. #speaker:merchant #line:hub5_pell_abyss_clear_012
- -> DONE

=== hub5_solis_abyss_clear ===
Solis has your visor in one hand and a plain square of window glass in the other. She compares them for some time. #speaker:stage #line:hub5_solis_abyss_clear_001
Celestial Parallax was two pictures, a hand apart. They meant you to aim at the space in between. You had it on the second try. #speaker:solis #line:hub5_solis_abyss_clear_002
So I thought, what else is a hand apart? I measured your eyes, K-04. Then I measured K-03's, from the record. Then I put the ruler away. #speaker:solis #line:hub5_solis_abyss_clear_003
* [Ask what the ruler said #line:hub5_solis_abyss_clear_004]
    The same. #speaker:k04 #line:hub5_solis_abyss_clear_005
    ~ k03_hash_matched = true
    ~ bump(trust_solis, 1)
    ~ learn(4)
    The same. And he liked the window seat, and he said sorry to doors, and he wasn't you. That's in the record too. I should have started with that. #speaker:solis #line:hub5_solis_abyss_clear_006
* [Ask for the plain glass #line:hub5_solis_abyss_clear_007]
    Put the window glass in. #speaker:k04 #line:hub5_solis_abyss_clear_008
    ~ bump(trust_solis, 2)
    ~ learn(3)
    It doesn't do anything. No grid, no range, no marker. You'll only see what's there. All right. Chin down. #speaker:solis #line:hub5_solis_abyss_clear_009
* [Have the optics tuned #line:hub5_solis_abyss_clear_010]
    It's the Cortex next. Do the visor. #speaker:k04 #line:hub5_solis_abyss_clear_011
    ~ bump(trust_solis, 1)
    I've turned it low. The ridges light up when you think. They tell me that isn't a figure of speech. #speaker:solis #line:hub5_solis_abyss_clear_012
- -> DONE

=== hub5_sunil_abyss_clear ===
The Logistics Dispenser lies on its back in shallow water. Beside it, on an upturned crate, sits a small man in a very clean shirt. #speaker:stage #mood:hush #line:hub5_sunil_abyss_clear_001
Hello. The wall fell on us. That door I was drawing turned out to be on the other side all along. #speaker:sunil #line:hub5_sunil_abyss_clear_002
You're taller than your hand. I've only ever seen your hand. #speaker:sunil #line:hub5_sunil_abyss_clear_003
* [Shake his hand #line:hub5_sunil_abyss_clear_004]
    You hold it out. He looks at it for a while, counts the fingers, and shakes it. #speaker:stage #line:hub5_sunil_abyss_clear_005
    ~ learn(3)
    One, two, three, four, five. I never got past four in there. #speaker:sunil #line:hub5_sunil_abyss_clear_006
* [Ask what he will do now #line:hub5_sunil_abyss_clear_007]
    Where will you go? #speaker:k04 #line:hub5_sunil_abyss_clear_008
    ~ learn(2)
    I thought I'd stand on this side of the machine and buy something. I've got the coin ready. I'm still choosing. #speaker:sunil #line:hub5_sunil_abyss_clear_009
* [Set the machine upright #line:hub5_sunil_abyss_clear_010]
    Help me lift it. #speaker:k04 #line:hub5_sunil_abyss_clear_011
    ~ learn(2)
    Yes. Thank you. It's not its fault. We were in it together. #speaker:sunil #line:hub5_sunil_abyss_clear_012
- -> DONE

=== hub5_teddy_cortex_clear ===
Every needle on the Telemetry Wall points at the same number. Teddy has put his coat over it. #speaker:stage #line:hub5_teddy_cortex_clear_001
Cortex Node Zero's off. That was the part that guessed what you'd do. Nobody's guessing now. #speaker:teddy #line:hub5_teddy_cortex_clear_002
I've thirty-one hours of you on tape. I played a bit of it to the pump, and the pump missed a beat. I didn't know it could hear. #speaker:teddy #line:hub5_teddy_cortex_clear_003
* [Ask what he played it #line:hub5_teddy_cortex_clear_004]
    Which part? #speaker:k04 #line:hub5_teddy_cortex_clear_005
    ~ heard_laugh = true
    ~ bump(trust_dubbing, 2)
    ~ learn(4)
    The laugh. Not his, the other one. Four seconds. It's you, K. Week two, on your own, in the corridor by the machines. Something fell off a shelf, and you laughed. Nobody'd asked you to. #speaker:teddy #line:hub5_teddy_cortex_clear_006
* [Ask what the Wraith was #line:hub5_teddy_cortex_clear_007]
    The Masked Wraith. Four arms, four rhythms. #speaker:k04 #line:hub5_teddy_cortex_clear_008
    ~ learn(3)
    Four of us, I think. Four ways of keeping you busy, all in one coat. I knew mine. It was the one that came in late. #speaker:teddy #line:hub5_teddy_cortex_clear_009
* [Ask him to record the last part #line:hub5_teddy_cortex_clear_010]
    Record the pump. #speaker:k04 #line:hub5_teddy_cortex_clear_011
    ~ bump(trust_dubbing, 1)
    ~ learn(2)
    I've a microphone on it now. I only want the end of it. The bit just after. #speaker:teddy #line:hub5_teddy_cortex_clear_012
- -> DONE

=== hub5_solis_cortex_clear ===
There is nothing on Solis's bench. She has laid her tools out on a cloth in the order she was taught, and folded the cloth over. #speaker:stage #mood:hush #line:hub5_solis_cortex_clear_001
There's nothing left to set. Your visor's glass, your shoulder's bad, and your aim's your own. #speaker:solis #line:hub5_solis_cortex_clear_002
There's a pale thing standing in the Wet Room. Two and a half of you, in porcelain, beautifully made. I kept thinking, whose hands are that steady? I think it made itself. For you. The way you'd lay a table. #speaker:solis #line:hub5_solis_cortex_clear_003
* [Ask how to beat it #line:hub5_solis_cortex_clear_004]
    Where's it weak? #speaker:k04 #line:hub5_solis_cortex_clear_005
    ~ bump(trust_solis, 1)
    ~ learn(2)
    It jumps when the floor rings, so jump with it. It folds the room, so stay near something round. And right at the end it opens up. I don't know if that's a weakness. It might be a question. #speaker:solis #line:hub5_solis_cortex_clear_006
* [Ask what happens if he doesn't fight it #line:hub5_solis_cortex_clear_007]
    And if I put this down? #speaker:k04 #line:hub5_solis_cortex_clear_008
    ~ bump(trust_solis, 1)
    ~ learn(5)
    She takes a long time to answer, and does not reach for an instrument. #speaker:stage #mood:hold #line:hub5_solis_cortex_clear_009
    Then I'd have no measurement for you at all. #speaker:solis #line:hub5_solis_cortex_clear_010
* [Thank her #line:hub5_solis_cortex_clear_011]
    Thank you, Doctor. #speaker:k04 #line:hub5_solis_cortex_clear_012
    ~ bump(trust_solis, 2)
    ~ learn(1)
    Maren. It's been five sectors. #speaker:solis #line:hub5_solis_cortex_clear_013
- -> DONE

=== hub5_ludo_all_zones_clear ===
Ludo Fennimore has taken the last gate off its hinges and stood it against the wall. Behind it a stair goes down into the sound of rain. #speaker:stage #sfx:clank #line:hub5_ludo_all_zones_clear_001
Splintered Web, Astrolabe Abyss, Synaptic Cortex, and the one with the arms. All done. So this is the last door. I didn't think you should have to wait for it to open. #speaker:ludo #line:hub5_ludo_all_zones_clear_002
I counted them up once. I've let you through four hundred and six doors, and I never told you what was behind any of them. I didn't know. I should have said that. #speaker:ludo #line:hub5_ludo_all_zones_clear_003
* [Ask what is behind this one #line:hub5_ludo_all_zones_clear_004]
    And this one? #speaker:k04 #line:hub5_ludo_all_zones_clear_005
    ~ learn(3)
    The rain. Not the part that falls. The part where somebody decides it. #speaker:ludo #line:hub5_ludo_all_zones_clear_006
* [Ask him to come #line:hub5_ludo_all_zones_clear_007]
    Come with me. #speaker:k04 #line:hub5_ludo_all_zones_clear_008
    ~ learn(3)
    I'm a door man, K. Somebody has to stand here, so there's a way back. It isn't on any sheet. I'll just be here. #speaker:ludo #line:hub5_ludo_all_zones_clear_009
* [Shake the gate #line:hub5_ludo_all_zones_clear_010]
    You put your hand on the old gate, leaning on its wall. It has a dent at the height of your shoulder. You have passed it four hundred and six times. #speaker:stage #line:hub5_ludo_all_zones_clear_011
    ~ learn(2)
    Off you go, then. Mind the... no. You know the way. #speaker:ludo #line:hub5_ludo_all_zones_clear_012
- -> DONE

// ---------------------------------------------------------------------------
// STATION GREETINGS, OUTPOST V
// ---------------------------------------------------------------------------
=== greet_collapse_merchant
{
- kband() == 2 && pick < 30:
    -> collapse_merchant_slip
- deaths >= 3 && pick < 55:
    -> collapse_merchant_deaths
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

= collapse_merchant_slip
{shuffle:
- No slip of the tongue today. I've run out. I just say things now, and there they are. #speaker:merchant #line:greet_collapse_merchant_001
- Retention rang. I let it ring. I'd never heard it stop by itself before. #speaker:merchant #line:greet_collapse_merchant_002
}
-> DONE

= collapse_merchant_deaths
{shuffle:
- {deaths}. Two of us carried you, last time. The lift was out. You're very heavy, and you said thank you. #speaker:merchant #line:greet_collapse_merchant_003
- You needn't go straight back. The water's only up to the second shelf. #speaker:merchant #line:greet_collapse_merchant_004
}
-> DONE

= g0
{shuffle:
- The counter's dry on the left. What do you need? #speaker:merchant #line:greet_collapse_merchant_005
- We're still open. I don't know what else to be. #speaker:merchant #line:greet_collapse_merchant_006
- Careful. There's a step there, and there used to be a floor. #speaker:merchant #line:greet_collapse_merchant_007
}
-> DONE

= g1
{shuffle:
- Everything's a bit damp. The stims work. The labels have come off, so I shake them and listen. #speaker:merchant #line:greet_collapse_merchant_008
- I've stopped charging for wipes. There's nothing left that shines. #speaker:merchant #line:greet_collapse_merchant_009
- The gum's finished. I keep chewing anyway, look at me. #speaker:merchant #line:greet_collapse_merchant_010
}
-> DONE

= g2
{shuffle:
- I've kept the towel dry. It's on my head when you're not here. #speaker:merchant #line:greet_collapse_merchant_011
- I keep finding things in the water that I sold you. You always looked after them. #speaker:merchant #line:greet_collapse_merchant_012
- When you go down, I'll leave the lamp on the counter. You'll see it from the stairs. #speaker:merchant #line:greet_collapse_merchant_013
}
-> DONE

= g3
{shuffle:
- My friend. They gave me that word on a card, once. I threw the card in the water on Tuesday. #speaker:merchant #line:greet_collapse_merchant_014
- I'd like a small shop. Four thousand umbrellas, and a bell on the door. You'd come in, and I wouldn't know what you wanted. #speaker:merchant #line:greet_collapse_merchant_015
- Whatever you do down there, I'm glad it was you at the counter. #speaker:merchant #line:greet_collapse_merchant_016
}
-> DONE

=== greet_collapse_gaffer
{
- kband() == 2 && pick < 30:
    -> collapse_solis_slip
- deaths >= 3 && pick < 55:
    -> collapse_solis_deaths
}
{ band(trust_solis):
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- else:
    -> g3
}

= collapse_solis_slip
{shuffle:
- I took the number plate off my bench. There were four older ones underneath. One had my handwriting on it. #speaker:solis #line:greet_collapse_gaffer_001
- I've run out of numbers. It's very quiet in my head. I slept, last night. #speaker:solis #line:greet_collapse_gaffer_002
}
-> DONE

= collapse_solis_deaths
{shuffle:
- {deaths}. I was there when you woke up this time. You asked for me by name. You never have before. #speaker:solis #line:greet_collapse_gaffer_003
- You were gone six minutes. I counted them out loud. I didn't know what else to do. #speaker:solis #line:greet_collapse_gaffer_004
}
-> DONE

= g0
{shuffle:
- Sit. The bench is wet. Everything is. How bad is it? #speaker:solis #line:greet_collapse_gaffer_005
- I've one lamp and two hands. That'll do. #speaker:solis #line:greet_collapse_gaffer_006
- Tell me where it hurts. Then I'll measure. #speaker:solis #line:greet_collapse_gaffer_007
}
-> DONE

= g1
{shuffle:
- The bearing in your knee's worn. That's not a fault. That's from walking. #speaker:solis #line:greet_collapse_gaffer_008
- There's no collimator down here. I hold a pencil out and close one eye. It's a millimetre off. Nothing's happened. #speaker:solis #line:greet_collapse_gaffer_009
- There's rust on the clamp. So there's air. It must be getting in from somewhere. #speaker:solis #line:greet_collapse_gaffer_010
}
-> DONE

= g2
{shuffle:
- I wrote down what you said yesterday. Not the readings. What you said. #speaker:solis #line:greet_collapse_gaffer_011
- Kroll's still up at the console in Outpost-04. She turned all the lamps green and put her feet up. She sends her regards. I had to ask her to say it again. #speaker:solis #line:greet_collapse_gaffer_012
- Rest your arm on the table. No, just rest it. I'm not going to do anything. #speaker:solis #line:greet_collapse_gaffer_013
}
-> DONE

= g3
{shuffle:
- They told me you had no before. Then I saw you warm your hands on a pipe. Somebody taught you that. #speaker:solis #line:greet_collapse_gaffer_014
- If you come back up those stairs, I'll see to that shoulder properly. If you go some other way, keep it warm. #speaker:solis #line:greet_collapse_gaffer_015
- You're not one of my instruments, K-04. I wanted to say it standing next to one. #speaker:solis #line:greet_collapse_gaffer_016
}
-> DONE

=== greet_collapse_supervisor
{
- kband() == 2 && pick < 30:
    -> collapse_philippa_slip
- friction >= 50 && pick < 55:
    -> collapse_philippa_friction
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

= collapse_philippa_slip
{shuffle:
- A page came back from the night shift blank. Nobody'd corrected it, because there was nothing on it. I've never been so pleased with a page. #speaker:philippa #line:greet_collapse_supervisor_001
- Nobody corrected today. I read it back. There are mistakes in it. It's lovely. #speaker:philippa #line:greet_collapse_supervisor_002
}
-> DONE

= collapse_philippa_friction
{shuffle:
- Friction {friction}. There's nobody left to send it to. I'll keep it, if I may. #speaker:philippa #line:greet_collapse_supervisor_003
- At {friction} they had a man who'd come for you. That's him over there, with the bucket. #speaker:philippa #line:greet_collapse_supervisor_004
}
-> DONE

= g0
{shuffle:
- Mind the boxes. What is it? #speaker:philippa #line:greet_collapse_supervisor_005
- I've no stamp. If you want it official, I can nod. #speaker:philippa #line:greet_collapse_supervisor_006
- Three wings, then the stairs. The board's only chalk. Don't lean on it. #speaker:philippa #line:greet_collapse_supervisor_007
}
-> DONE

= g1
{shuffle:
- I've hung the archive on a string to dry. If you see yourself on it, you needn't read it. #speaker:philippa #line:greet_collapse_supervisor_008
- I've been asked what happens next, eleven times today. I said I'd let them know. #speaker:philippa #line:greet_collapse_supervisor_009
- The water got up to the letter K this morning. I moved it higher. #speaker:philippa #line:greet_collapse_supervisor_010
}
-> DONE

= g2
{shuffle:
- Sit. There's one dry chair, and it's yours. Your name's on the bottom, in pencil, very small. #speaker:philippa #line:greet_collapse_supervisor_011
- I had a page I was going to read you. Then I thought, you've been read enough. #speaker:philippa #line:greet_collapse_supervisor_012
- I'm leaving the last sheet out, and a pen. Not for four oh four. For whenever you like. #speaker:philippa #line:greet_collapse_supervisor_013
}
-> DONE

= g3
{shuffle:
- I wanted to see it end properly. I used to think that meant tidily. #speaker:philippa #line:greet_collapse_supervisor_014
- I know every word you've said for a whole season, and I've no idea what you'll say down there. Thank you for that. #speaker:philippa #line:greet_collapse_supervisor_015
- If you stop, K, I'll stop too. We can see what it sounds like. #speaker:philippa #line:greet_collapse_supervisor_016
}
-> DONE

=== greet_collapse_vending
{
- vend_bricks >= 2 && pick < 50:
    -> collapse_vending_bricks
- deaths >= 4 && pick < 80:
    -> collapse_vending_deaths
}
{ kband():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= collapse_vending_bricks
{shuffle:
- {vend_bricks} bricks, and look. We used them. That's the only dry path in the building. #speaker:sunil #line:greet_collapse_vending_001
- It's a brick. Don't be cross. Put it over there, we're one short of a step. #speaker:sunil #line:greet_collapse_vending_002
}
-> DONE

= collapse_vending_deaths
{shuffle:
- {deaths} slips. I took them off the spike and put them in the water. They looked better. #speaker:sunil #line:greet_collapse_vending_003
- Back again. I moved your things up a shelf, out of the wet. #speaker:sunil #line:greet_collapse_vending_004
}
-> DONE

= g0
{shuffle:
- It's running on a spare battery, so press hard. And wait. It gets there. #speaker:sunil #line:greet_collapse_vending_005
- The stash is dry. I'm not, but the stash is dry. #speaker:sunil #line:greet_collapse_vending_006
- One, two, three. All your drawers are here. One floated off, but it came back. #speaker:sunil #line:greet_collapse_vending_007
}
-> DONE

= g1
{shuffle:
- No price today. The screen only says hello. I did that. #speaker:sunil #line:greet_collapse_vending_008
- The other machine went dark in the night. I sat with it for a bit. #speaker:sunil #line:greet_collapse_vending_009
- They rang and asked for the takings. I sent them the button off my shirt. #speaker:sunil #line:greet_collapse_vending_010
}
-> DONE

= g2
{shuffle:
- One, two, three, four, five. I can go as high as I like out here. #speaker:sunil #line:greet_collapse_vending_011
- We got our break, by the way. There was nobody left to say no. I had a sit down. #speaker:sunil #line:greet_collapse_vending_012
- If you see the sky, would you tell me what it's like? Take your time over it. I'd like the long version. #speaker:sunil #line:greet_collapse_vending_013
}
-> DONE

=== greet_collapse_proptable
{
- kband() == 2 && pick < 30:
    -> collapse_odalys_slip
- deaths >= 3 && pick < 55:
    -> collapse_odalys_deaths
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

= collapse_odalys_slip
{shuffle:
- Three hundred and twelve. I look at the gap, and I think, that's in his pocket. #speaker:odalys #line:greet_collapse_proptable_001
- I sorted K-03 into eleven crates. I've opened them. He shouldn't be in crates. #speaker:odalys #line:greet_collapse_proptable_002
}
-> DONE

= collapse_odalys_deaths
{shuffle:
- {deaths} times I've straightened that arm. It wants to be left alone. So do I, some days. #speaker:odalys #line:greet_collapse_proptable_003
- You came back with the dent still in your collar. They've stopped fixing you. Good. #speaker:odalys #line:greet_collapse_proptable_004
}
-> DONE

= g0
{shuffle:
- The bench is under water. Use the lid. #speaker:odalys #line:greet_collapse_proptable_005
- Show me. No, the other side. Yes. That's broken. #speaker:odalys #line:greet_collapse_proptable_006
- I've eleven good bolts left. You can have nine. #speaker:odalys #line:greet_collapse_proptable_007
}
-> DONE

= g1
{shuffle:
- It all rusts now. I walk about in the mornings and listen to it. It's like having company. #speaker:odalys #line:greet_collapse_proptable_008
- The clamp slipped. First time in thirty years. I laughed, and there was nobody here. #speaker:odalys #line:greet_collapse_proptable_009
- I don't count at night any more. I tried to, and I fell asleep. #speaker:odalys #line:greet_collapse_proptable_010
}
-> DONE

= g2
{shuffle:
- Your coat had a button missing. It hasn't now. #speaker:odalys #line:greet_collapse_proptable_011
- He asked eleven questions, K-03. You ask fewer, and you wait longer. I think you hear more. #speaker:odalys #line:greet_collapse_proptable_012
- The drawer's dry. I saved that first, and the tools second. I noticed that afterwards. #speaker:odalys #line:greet_collapse_proptable_013
}
-> DONE

= g3
{shuffle:
- {has_umbrella:You've still got it with you. The handle's worn on the left side. That was before you.|It will be by the gate. The handle's worn on the left side. You'll see.} #speaker:odalys #line:greet_collapse_proptable_014
- You don't have to give it back. #speaker:odalys #line:greet_collapse_proptable_015
- I've mended things all my life so somebody could go on using them. Go on, then. Go and do something for yourself. #speaker:odalys #line:greet_collapse_proptable_016
}
-> DONE

=== greet_collapse_dubbing
{
- kband() == 2 && pick < 30:
    -> collapse_teddy_slip
- deaths >= 3 && pick < 55:
    -> collapse_teddy_deaths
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

= collapse_teddy_slip
{shuffle:
- The rain skipped. Fourteen seconds, and then it had to think. Everybody looked up. #speaker:teddy #line:greet_collapse_dubbing_001
- There's a new sound at the bottom of the stairs. It isn't a machine. It's a room with nobody talking in it. #speaker:teddy #line:greet_collapse_dubbing_002
}
-> DONE

= collapse_teddy_deaths
{shuffle:
- {deaths}. I don't log that one any more. I turn round and wait until I hear you. #speaker:teddy #line:greet_collapse_dubbing_003
- They've stopped playing the chime when you wake. I've been doing it myself, with a spoon. #speaker:teddy #line:greet_collapse_dubbing_004
}
-> DONE

= g0
{shuffle:
- The Wall's half out. Use the half that hums. #speaker:teddy #line:greet_collapse_dubbing_005
- Don't step on the black wire. Or do. I'm not sure it matters now. #speaker:teddy #line:greet_collapse_dubbing_006
- The cable groans, and then it cracks. You've about a second in between. #speaker:teddy #line:greet_collapse_dubbing_007
}
-> DONE

= g1
{shuffle:
- Real water sounds rounder. I'd forgotten. #speaker:teddy #line:greet_collapse_dubbing_008
- All those years I put the footsteps in. Now I sit here and listen to people walk about. #speaker:teddy #line:greet_collapse_dubbing_009
- It's static on every channel. I listened for an hour, and it was only static. I slept very well. #speaker:teddy #line:greet_collapse_dubbing_010
}
-> DONE

= g2
{shuffle:
- I've both shoes on. The tape's on the table, where anybody can see it. #speaker:teddy #line:greet_collapse_dubbing_011
- I got my one sound. It was the wall coming down off Sunil. He said oh, very politely. #speaker:teddy #line:greet_collapse_dubbing_012
- I'll be at the top of the stairs, with the microphone off. #speaker:teddy #line:greet_collapse_dubbing_013
}
-> DONE

= g3
{shuffle:
- When it stops, don't say anything for a bit. For me. I've waited eleven years to hear it. #speaker:teddy #line:greet_collapse_dubbing_014
- You know what your voice is like, K? It's like somebody who means it. #speaker:teddy #line:greet_collapse_dubbing_015
- I'm going to record you leaving, and then I'm going to wipe it. It's nobody's business. #speaker:teddy #line:greet_collapse_dubbing_016
}
-> DONE

=== greet_collapse_gate
{
- deaths >= 4 && pick < 30:
    -> collapse_gate_deaths
}
{ kband():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= collapse_gate_deaths
{shuffle:
- {deaths} times back up. I don't think of it as going wrong any more. You came in, that's all. #speaker:ludo #line:greet_collapse_gate_001
- There wasn't a lift for you, so I went down and got you. It's further than I thought. I'd only ever done the door. #speaker:ludo #line:greet_collapse_gate_002
}
-> DONE

= g0
{shuffle:
- It's jammed open. Go through whenever you like. It feels rude, I know. #speaker:ludo #line:greet_collapse_gate_003
- Web's on the left, Abyss through the middle, and Cortex wherever it says. Things have moved. #speaker:ludo #line:greet_collapse_gate_004
- The pins are bent, the seal's gone, the lamp works. So go carefully. #speaker:ludo #line:greet_collapse_gate_005
}
-> DONE

= g1
{shuffle:
- The north arm came down on Monday. That was where I was going to put my chair. #speaker:ludo #line:greet_collapse_gate_006
- I say the day's over, every evening, out loud. Yesterday somebody said good night. #speaker:ludo #line:greet_collapse_gate_007
- It's the same gate as upstairs. The same scratch. I made that scratch. #speaker:ludo #line:greet_collapse_gate_008
}
-> DONE

= g2
{shuffle:
- There's no hurry. Nobody's waiting for you to finish this one. #speaker:ludo #line:greet_collapse_gate_009
- I leave it open at night now. Nothing comes in. A bit of air. #speaker:ludo #line:greet_collapse_gate_010
- When you're through the last one, I'm going to sit down. Just there. I've had my eye on that step. #speaker:ludo #line:greet_collapse_gate_011
}
-> DONE

// ---------------------------------------------------------------------------
// FIELD INTERCOM, SECTOR V AND THE WET ROOM
// ---------------------------------------------------------------------------
=== intercom_sector5_web
{shuffle:
- Relay SW-13, Splintered Web. Those cables are holding more than they should. They told us to raise the limit. It's still more. #speaker:intercom #line:intercom_sector5_web_001
- Synaptic Weavers blink in to ten metres and tie on to you. Cut the line, not the Weaver. #speaker:intercom #line:intercom_sector5_web_002
- This is a recorded message. If the message begins again, please leave the area. This is a recorded message. #speaker:intercom #line:intercom_sector5_web_003
- It's Kroll, in Outpost-04. I've got you on the board again. That's Splintered Weaver, dead ahead. I'll stay on. #speaker:kroll #line:intercom_sector5_web_004
}
-> DONE

=== intercom_sector5_abyss
{shuffle:
- Relay AA-14, Astrolabe Abyss. The rings line up every forty seconds. Wait for it. It's worth waiting for. #speaker:intercom #line:intercom_sector5_abyss_001
- Astrolabe Arbiters carry a full shield. It comes back when you rest, so don't let it have a rest. #speaker:intercom #line:intercom_sector5_abyss_002
- Please hold the handrail. There isn't a handrail. Please hold on. #speaker:intercom #line:intercom_sector5_abyss_003
- It's Kroll. I've got Celestial Parallax twice on my board, and once on the floor. Trust the floor. #speaker:kroll #line:intercom_sector5_abyss_004
}
-> DONE

=== intercom_sector5_cortex
{shuffle:
- Relay SC-15, Synaptic Cortex. The ridges light up where you're about to step. Step somewhere else. #speaker:intercom #line:intercom_sector5_cortex_001
- Void Fracture Hounds. The air goes slow where they land. Don't be there. #speaker:intercom #line:intercom_sector5_cortex_002
- K-04, we had something ready for you here, and now nobody can remember what it was. #speaker:intercom #line:intercom_sector5_cortex_003
- It's Kroll. Cortex Node Zero's right in front of you. This is the last page in my binder. After this it's just me. #speaker:kroll #line:intercom_sector5_cortex_004
}
-> DONE

=== intercom_sector5_wraith
{shuffle:
- It's the Masked Wraith. Four arms. Three of them keep time. Watch the fourth. #speaker:intercom #line:intercom_sector5_wraith_001
- There's no face under the mask. They couldn't agree on one, so they put the mask there. #speaker:intercom #line:intercom_sector5_wraith_002
- Kroll. It's copying your roll, half a second late. Go left twice. #speaker:kroll #line:intercom_sector5_wraith_003
}
-> DONE

=== intercom_sector5_wet_room
{shuffle:
- It's Kroll. You're off my board now, it ends at the stairs. I'm still here, though. I thought you should know. #speaker:kroll #line:intercom_sector5_wet_room_001
- Sub-Level 00. The water's up to your ankles, and it carries. When the floor rings, get off the floor. #speaker:intercom #line:intercom_sector5_wet_room_002
- The Pale Sovereign's in the Wet Room. It'll stand up when it's its turn. Somebody's taught it manners. #speaker:intercom #line:intercom_sector5_wet_room_003
- When the core opens, you'll have five seconds. Nobody's written down what they're for. #speaker:intercom #line:intercom_sector5_wet_room_004
}
-> DONE
