// ============================================================================
// COLLEX // outpost5.ink : OUTPOST V, COLLAPSE SANCTUARY
// hub5_* scenes, station greetings (greet_collapse_*) and field intercoms of
// Sector V and the Wet Room. The plan of Outpost-04, broken: the north arm is
// gone, the floor is under water, and nobody has the strength left to perform.
// People finish their sentences here. Nothing in these scenes settles the
// ending: that belongs to chapters 15 to 17.
// ============================================================================
=== hub5_solis_arrival ===
Dr. Maren Solis sits on an instrument case at the end of the south arm, wringing out a sock. She has walked down five sectors. #speaker:stage #mood:hush #line:hub5_solis_arrival_001
K-04. Before anything else. Are you hurt? #speaker:solis #line:hub5_solis_arrival_002
I have asked for your angles, your microns and your tolerances. I went through the logs on the stairs. I had never asked you that. #speaker:solis #line:hub5_solis_arrival_003
* [Tell her the truth #line:hub5_solis_arrival_004]
    Left shoulder. Since Sector One. #speaker:k04 #line:hub5_solis_arrival_005
    ~ bump(trust_solis, 2)
    ~ learn(3)
    Since Sector One. It is in every report. Shear, forty-five degrees. I wrote it down eleven times and called it a value. #speaker:solis #line:hub5_solis_arrival_006
* [Say that it is within tolerance #line:hub5_solis_arrival_007]
    Within tolerance. #speaker:k04 #line:hub5_solis_arrival_008
    ~ bump(trust_solis, 1)
    ~ learn(1)
    That is my word. I would like it back, please. Sit down. #speaker:solis #line:hub5_solis_arrival_009
* [Ask about the stairs #line:hub5_solis_arrival_010]
    There are no stairs between sectors. #speaker:k04 #line:hub5_solis_arrival_011
    ~ noticed_architecture = true
    ~ learn(4)
    Two hundred and twelve steps. Outpost-04 is behind that wall. You could have walked home every evening. #speaker:solis #line:hub5_solis_arrival_012
- -> DONE

=== hub5_pell_arrival ===
Water stands over the first shelf. Pell Hargreave has rolled up his trousers and gone on serving. #speaker:stage #line:hub5_pell_arrival_001
Good evening. It is evening, there is a crack in the wall, and it went orange and then it went dark. #speaker:merchant #line:hub5_pell_arrival_002
No delivery today. No list. I had to think what you might want, and I realised I have never had to. #speaker:merchant #line:hub5_pell_arrival_003
* [Ask what he came up with #line:hub5_pell_arrival_004]
    What did you decide? #speaker:k04 #line:hub5_pell_arrival_005
    ~ bump(trust_merchant, 2)
    ~ learn(2)
    He sets it on the counter with both hands. Seals, cells, a towel. #speaker:stage #line:hub5_pell_arrival_006
    The towel is me. #speaker:merchant #line:hub5_pell_arrival_007
* [Ask about the crack in the wall #line:hub5_pell_arrival_008]
    Orange, then dark. Which wall? #speaker:k04 #line:hub5_pell_arrival_009
    ~ asked_about_ceiling = true
    ~ learn(4)
    Behind the boiler. I put a crate in front of it. I am not hiding it. I am saving it. #speaker:merchant #line:hub5_pell_arrival_010
* [Buy supplies #line:hub5_pell_arrival_011]
    Cells and seals. #speaker:k04 #line:hub5_pell_arrival_012
    ~ bump(trust_merchant, 1)
    The till is under water. Pay me when it is over. I would like there to be somebody who owes me something, afterwards. #speaker:merchant #line:hub5_pell_arrival_013
- -> DONE

=== hub5_philippa_arrival ===
Philippa Marrow has carried her desk through the flood into the west arm. The stamp is not on it. The archive boxes are, stacked to keep dry. #speaker:stage #mood:hush #line:hub5_philippa_arrival_001
Outpost V. Splintered Web, Astrolabe Abyss, Synaptic Cortex. Below them is one room with a number and no name. #speaker:philippa #line:hub5_philippa_arrival_002
Continuity has stopped answering. For the first time since I was hired, today will simply be whatever happens today. I find I am quite nervous. #speaker:philippa #line:hub5_philippa_arrival_003
* [Ask what is in the last room #line:hub5_philippa_arrival_004]
    Sub-Level 00. #speaker:k04 #line:hub5_philippa_arrival_005
    ~ bump(trust_supervisor, 1)
    ~ learn(3)
    The pump that makes the rain. A chair. A man who chaired a meeting once and never got up again. And whatever they built to keep you interested. #speaker:philippa #line:hub5_philippa_arrival_006
* [Offer to move the boxes higher #line:hub5_philippa_arrival_007]
    Your paper is getting wet. #speaker:k04 #line:hub5_philippa_arrival_008
    ~ bump(trust_supervisor, 2)
    ~ learn(1)
    You lift the boxes, one after another, onto the broken arch. Each has your number on it. There are more than you remember living. #speaker:stage #line:hub5_philippa_arrival_009
    Thank you. Nobody has ever helped me with the filing. #speaker:philippa #line:hub5_philippa_arrival_010
* [Deploy to Splintered Web #line:hub5_philippa_arrival_011]
    Splintered Web first. #speaker:k04 #line:hub5_philippa_arrival_012
    The cables sing before they let go. If it goes quiet, you are standing on the wrong one. #speaker:philippa #line:hub5_philippa_arrival_013
- -> DONE

=== hub5_odalys_web_clear ===
Odalys Frame has the drawer itself on the bench. Not open. She has taken it out of the desk, because the desk was sinking. #speaker:stage #line:hub5_odalys_web_clear_001
Splintered Weaver, was it? You have a cable end in your shoulder. Hold still. One. There. #speaker:odalys #line:hub5_odalys_web_clear_002
The Weaver was mending the web. I looked at the splices. Small, neat, somebody's pride and joy. We sent you to break the only thing down here that was fixing anything. #speaker:odalys #line:hub5_odalys_web_clear_003
* [Say nothing #line:hub5_odalys_web_clear_004]
    You say nothing. She goes on holding the cable end, and after a while she puts it in the drawer with the other thing. #speaker:stage #mood:hold #line:hub5_odalys_web_clear_005
    ~ bump(trust_proptable, 2)
    ~ learn(3)
    That is right. That is about what there is to say. #speaker:odalys #line:hub5_odalys_web_clear_006
* [Ask what is in the drawer #line:hub5_odalys_web_clear_007]
    What do you keep in there? #speaker:k04 #line:hub5_odalys_web_clear_008
    ~ umbrella_promised = true
    ~ bump(trust_proptable, 1)
    ~ learn(4)
    {has_umbrella:Nothing you still need. Item Zero was the reason for the lock. Somebody made it by hand, before the rule. It opens and that is all it does. You have it now. I will not make a speech.|Item Zero. Somebody made it by hand, before the rule. It opens and that is all it does. When you go to the gate it will be there, leaning on something. I will not make a speech.} #speaker:odalys #line:hub5_odalys_web_clear_009
* [Have the shoulder reset #line:hub5_odalys_web_clear_010]
    Set the shoulder. #speaker:k04 #line:hub5_odalys_web_clear_011
    ~ bump(trust_proptable, 1)
    Breathe out. Three hundred and twelve. I left one off. That is yours, for your pocket. #speaker:odalys #line:hub5_odalys_web_clear_012
- -> DONE

=== hub5_teddy_web_clear ===
Half the Telemetry Wall is dark. Teddy Vasquez-Moll sits in front of the other half with his headphones round his neck. #speaker:stage #mood:hush #line:hub5_teddy_web_clear_001
You put out the first line. All those voices on the collar radios in Splintered Web, the squads calling to each other. It was one wheel of tape, and somebody called Ines with a button. #speaker:teddy #line:hub5_teddy_web_clear_002
She rang me. She said she had been watching you for so long, and could I ask whether you were eating. #speaker:teddy #line:hub5_teddy_web_clear_003
* [Answer the question #line:hub5_teddy_web_clear_004]
    Tell her yes. #speaker:k04 #line:hub5_teddy_web_clear_005
    ~ bump(trust_dubbing, 1)
    ~ learn(2)
    I will tell her soup. She will want detail. #speaker:teddy #line:hub5_teddy_web_clear_006
* [Ask where she is #line:hub5_teddy_web_clear_007]
    Where does she watch from? #speaker:k04 #line:hub5_teddy_web_clear_008
    ~ asked_about_ceiling = true
    ~ learn(4)
    Up. She says that from there it is very small and quite well made, and that you always look as if you had just remembered something. #speaker:teddy #line:hub5_teddy_web_clear_009
* [Ask him to switch off the other half #line:hub5_teddy_web_clear_010]
    Turn the rest off. #speaker:k04 #line:hub5_teddy_web_clear_011
    ~ refused_premise = true
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    I tried. It is not connected to anything I can reach. It is waiting for you to stop, I think. Then it will not know what to print. #speaker:teddy #line:hub5_teddy_web_clear_012
- -> DONE

=== hub5_philippa_web_clear ===
A box is ticked on the wall behind Philippa, in chalk. The paper form floated away in the morning. #speaker:stage #line:hub5_philippa_web_clear_001
Splintered Web. Next is Astrolabe Abyss. Rings inside rings, all turning. Celestial Parallax sits where they cross, and it is always a little to one side of where you see it. #speaker:philippa #line:hub5_philippa_web_clear_002
I ought to brief you on hazards. I would sooner tell you that you can say no. I looked it up. There is no form for it, which means there is no rule against it. #speaker:philippa #line:hub5_philippa_web_clear_003
* [Say no #line:hub5_philippa_web_clear_004]
    No. #speaker:k04 #line:hub5_philippa_web_clear_005
    ~ refused_premise = true
    ~ bump(trust_supervisor, 2)
    ~ learn(5)
    Nothing happens. Water drips. She writes the word down, with the time. #speaker:stage #mood:hold #line:hub5_philippa_web_clear_006
    Good. Now you know what it feels like. Go when you like, or do not. #speaker:philippa #line:hub5_philippa_web_clear_007
* [Go anyway #line:hub5_philippa_web_clear_008]
    I would like to see it. #speaker:k04 #line:hub5_philippa_web_clear_009
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    That is a much better reason than any of mine. #speaker:philippa #line:hub5_philippa_web_clear_010
* [Ask about Parallax #line:hub5_philippa_web_clear_011]
    How do I hit something that is not where it is? #speaker:k04 #line:hub5_philippa_web_clear_012
    ~ learn(1)
    Do what I do with Continuity. Ignore what it says, and look at where the floor is worn. #speaker:philippa #line:hub5_philippa_web_clear_013
- -> DONE

=== hub5_pell_abyss_clear ===
The orange light is back behind the boiler. Pell has moved the crate to one side and put two cups on it. #speaker:stage #line:hub5_pell_abyss_clear_001
I thought you would be longer. It lasts about four minutes. Come on. #speaker:merchant #line:hub5_pell_abyss_clear_002
When you broke the big ring, the whole wall shifted a finger's width. Look. That is not one of Marguerite's. #speaker:merchant #line:hub5_pell_abyss_clear_003
* [Look through the crack #line:hub5_pell_abyss_clear_004]
    You look. It is a colour, and it is changing, and no one is changing it. It is on your glove. #speaker:stage #mood:hold #line:hub5_pell_abyss_clear_005
    ~ asked_about_ceiling = true
    ~ bump(trust_merchant, 2)
    ~ learn(5)
    I have not got a price for that. I checked. #speaker:merchant #line:hub5_pell_abyss_clear_006
* [Drink the coffee #line:hub5_pell_abyss_clear_007]
    It is colder than usual. #speaker:k04 #line:hub5_pell_abyss_clear_008
    ~ bump(trust_merchant, 1)
    ~ learn(3)
    Fifty-eight degrees. The boiler has died. It is the best cup I ever made. #speaker:merchant #line:hub5_pell_abyss_clear_009
* [Tell him to get everyone out #line:hub5_pell_abyss_clear_010]
    Take the others and go through. #speaker:k04 #line:hub5_pell_abyss_clear_011
    ~ learn(3)
    It is a finger wide, and I am not. We will wait for you. We are very good at waiting for you, it was the whole job. #speaker:merchant #line:hub5_pell_abyss_clear_012
- -> DONE

=== hub5_solis_abyss_clear ===
Solis has your visor in one hand and a plain square of window glass in the other. She compares them for some time. #speaker:stage #line:hub5_solis_abyss_clear_001
Celestial Parallax was two images, a hand apart. Whoever built it had you aim at the space between them. You did it on the second try. #speaker:solis #line:hub5_solis_abyss_clear_002
So I thought, what else is a hand apart? I measured your eyes, K-04. Then I measured K-03's, from the record. Then I put the ruler away. #speaker:solis #line:hub5_solis_abyss_clear_003
* [Ask what the ruler said #line:hub5_solis_abyss_clear_004]
    The same. #speaker:k04 #line:hub5_solis_abyss_clear_005
    ~ k03_hash_matched = true
    ~ bump(trust_solis, 1)
    ~ learn(4)
    The same. And he liked the window seat, and he apologised to doors, and he was not you. That is also in the record. I should have opened with that. #speaker:solis #line:hub5_solis_abyss_clear_006
* [Ask for the plain glass #line:hub5_solis_abyss_clear_007]
    Fit the window glass. #speaker:k04 #line:hub5_solis_abyss_clear_008
    ~ bump(trust_solis, 2)
    ~ learn(3)
    It does nothing. No grid, no range, no marker. You will only see what is there. All right. Chin down. #speaker:solis #line:hub5_solis_abyss_clear_009
* [Have the optics tuned #line:hub5_solis_abyss_clear_010]
    Cortex next. Tune the visor. #speaker:k04 #line:hub5_solis_abyss_clear_011
    ~ bump(trust_solis, 1)
    Low gain. The ridges light up when you think. I am told that it is not a figure of speech. #speaker:solis #line:hub5_solis_abyss_clear_012
- -> DONE

=== hub5_sunil_abyss_clear ===
The Logistics Dispenser lies on its back in shallow water. Beside it, on an upturned crate, sits a small man in a very clean shirt. #speaker:stage #mood:hush #line:hub5_sunil_abyss_clear_001
Hello. The wall fell on us, and the door I was drawing turned out to be on the other side all along. #speaker:sunil #line:hub5_sunil_abyss_clear_002
You are taller than your hand. I have only ever seen your hand. #speaker:sunil #line:hub5_sunil_abyss_clear_003
* [Shake his hand #line:hub5_sunil_abyss_clear_004]
    You hold it out. He looks at it with great affection, counts the fingers, and shakes it. #speaker:stage #line:hub5_sunil_abyss_clear_005
    ~ learn(3)
    One, two, three, four, five. I never got past four in there. #speaker:sunil #line:hub5_sunil_abyss_clear_006
* [Ask what he will do now #line:hub5_sunil_abyss_clear_007]
    Where will you go? #speaker:k04 #line:hub5_sunil_abyss_clear_008
    ~ learn(2)
    I thought I would stand on this side of the machine and buy something. I have the coin ready. I am choosing. #speaker:sunil #line:hub5_sunil_abyss_clear_009
* [Set the machine upright #line:hub5_sunil_abyss_clear_010]
    Help me lift it. #speaker:k04 #line:hub5_sunil_abyss_clear_011
    ~ learn(2)
    Yes. Thank you. It is not its fault. We were in it together. #speaker:sunil #line:hub5_sunil_abyss_clear_012
- -> DONE

=== hub5_teddy_cortex_clear ===
Every needle on the Telemetry Wall points at the same number. Teddy has put his coat over it. #speaker:stage #line:hub5_teddy_cortex_clear_001
Cortex Node Zero is off. So that was the part that guessed what you would do. Now nobody is guessing. #speaker:teddy #line:hub5_teddy_cortex_clear_002
I have thirty-one hours of you on tape. I played a bit of it to the pump. The pump missed a beat. I did not know it could hear. #speaker:teddy #line:hub5_teddy_cortex_clear_003
* [Ask what he played it #line:hub5_teddy_cortex_clear_004]
    Which part? #speaker:k04 #line:hub5_teddy_cortex_clear_005
    ~ heard_laugh = true
    ~ bump(trust_dubbing, 2)
    ~ learn(4)
    The laugh. Four seconds. It is you, K. Week two, on your own, in the corridor by the machines. Something fell off a shelf, and you laughed. Nobody had asked you to. #speaker:teddy #line:hub5_teddy_cortex_clear_006
* [Ask what the Wraith was #line:hub5_teddy_cortex_clear_007]
    The Masked Wraith. Four arms, four rhythms. #speaker:k04 #line:hub5_teddy_cortex_clear_008
    ~ learn(3)
    Four of us, I think. Four ways of keeping you busy, all in one coat. I recognised mine. It was the one that came in late. #speaker:teddy #line:hub5_teddy_cortex_clear_009
* [Ask him to record the last part #line:hub5_teddy_cortex_clear_010]
    Record the pump. #speaker:k04 #line:hub5_teddy_cortex_clear_011
    ~ bump(trust_dubbing, 1)
    ~ learn(2)
    I have a microphone on it now. I only want the end of it. The bit just after. #speaker:teddy #line:hub5_teddy_cortex_clear_012
- -> DONE

=== hub5_solis_cortex_clear ===
There is nothing on Solis's bench. She has laid her tools out on a cloth in the order she was taught, and folded the cloth over. #speaker:stage #mood:hush #line:hub5_solis_cortex_clear_001
Nothing left to set. Your visor is glass, your shoulder is bad and your aim is your own. #speaker:solis #line:hub5_solis_cortex_clear_002
There is a pale thing standing in the Wet Room. Two and a half of you, porcelain, and beautifully made. I have been thinking who has hands steady enough to make it. I think it made itself. For you. The way one lays a table. #speaker:solis #line:hub5_solis_cortex_clear_003
* [Ask how to beat it #line:hub5_solis_cortex_clear_004]
    Where is it weak? #speaker:k04 #line:hub5_solis_cortex_clear_005
    ~ bump(trust_solis, 1)
    ~ learn(2)
    It jumps when the floor rings, so jump with it. It folds the room, so stay near something round. And at the very end it opens up. I do not know if that is a weakness. It might be a question. #speaker:solis #line:hub5_solis_cortex_clear_006
* [Ask what if you do not fight it #line:hub5_solis_cortex_clear_007]
    And if I put this down? #speaker:k04 #line:hub5_solis_cortex_clear_008
    ~ refused_premise = true
    ~ bump(trust_solis, 1)
    ~ learn(5)
    She takes a long time to answer, and does not reach for an instrument. #speaker:stage #mood:hold #line:hub5_solis_cortex_clear_009
    Then I would have no measurement for you at all. #speaker:solis #line:hub5_solis_cortex_clear_010
* [Thank her #line:hub5_solis_cortex_clear_011]
    Thank you, Doctor. #speaker:k04 #line:hub5_solis_cortex_clear_012
    ~ bump(trust_solis, 2)
    ~ learn(1)
    Maren. It has been five sectors. #speaker:solis #line:hub5_solis_cortex_clear_013
- -> DONE

=== hub5_ludo_all_zones_clear ===
Ludo Fennimore has taken the last gate off its hinges and stood it against the wall. Behind it a stair goes down into the sound of rain. #speaker:stage #sfx:clank #line:hub5_ludo_all_zones_clear_001
Splintered Web, Astrolabe Abyss, Synaptic Cortex, and the one with the arms. All done. So this is the last door. I did not think you should have to wait for it to open. #speaker:ludo #line:hub5_ludo_all_zones_clear_002
I counted them up once. I have let you through four hundred and six doors, and I never told you what was behind any of them. I did not know. I should have said that. #speaker:ludo #line:hub5_ludo_all_zones_clear_003
* [Ask what is behind this one #line:hub5_ludo_all_zones_clear_004]
    And this one? #speaker:k04 #line:hub5_ludo_all_zones_clear_005
    ~ learn(3)
    The rain. Not the falling part. The part where somebody decides it. #speaker:ludo #line:hub5_ludo_all_zones_clear_006
* [Ask him to come #line:hub5_ludo_all_zones_clear_007]
    Come with me. #speaker:k04 #line:hub5_ludo_all_zones_clear_008
    ~ learn(3)
    I am a door man, K. Somebody has to stand here so that there is a way back. I will be here. It is not on any sheet. I will just be here. #speaker:ludo #line:hub5_ludo_all_zones_clear_009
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
- No slip of the tongue today. I have run out. I just say things now, and there they are. #speaker:merchant #line:greet_collapse_merchant_001
- Retention rang. I let it ring. I had never heard how it ends. #speaker:merchant #line:greet_collapse_merchant_002
}
-> DONE

= collapse_merchant_deaths
{shuffle:
- {deaths}. The last time, two of us carried you. The lift was broken. You are very heavy, and you said thank you. #speaker:merchant #line:greet_collapse_merchant_003
- You need not go straight back. The water is only up to the second shelf. #speaker:merchant #line:greet_collapse_merchant_004
}
-> DONE

= g0
{shuffle:
- Counter is dry on the left. Say what you need. #speaker:merchant #line:greet_collapse_merchant_005
- We are still open. I do not know what else to be. #speaker:merchant #line:greet_collapse_merchant_006
- Careful. There is a step, and there was a floor. #speaker:merchant #line:greet_collapse_merchant_007
}
-> DONE

= g1
{shuffle:
- Everything is a bit damp. Stims work. Labels do not. I shake them and listen. #speaker:merchant #line:greet_collapse_merchant_008
- I stopped charging for wipes. There is nothing left that shines. #speaker:merchant #line:greet_collapse_merchant_009
- The gum is finished. I have been chewing on the idea. #speaker:merchant #line:greet_collapse_merchant_010
}
-> DONE

= g2
{shuffle:
- I kept the towel dry. Do not ask how, it is on my head when you are not here. #speaker:merchant #line:greet_collapse_merchant_011
- I keep finding things in the water that I sold you. You always looked after them. #speaker:merchant #line:greet_collapse_merchant_012
- When you go down, I will leave the lamp on the counter. You will see it from the stairs. #speaker:merchant #line:greet_collapse_merchant_013
}
-> DONE

= g3
{shuffle:
- My friend. I was given that word on a card, once. I threw it in the water on Tuesday. #speaker:merchant #line:greet_collapse_merchant_014
- I would like a small shop. Four thousand umbrellas. A door with a bell. You would come in, and I would not know what you wanted. #speaker:merchant #line:greet_collapse_merchant_015
- Whatever you do down there, I will have been glad it was you at the counter. #speaker:merchant #line:greet_collapse_merchant_016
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
- I took the serial plate off my bench. There were four older ones underneath. One had my handwriting on it. #speaker:solis #line:greet_collapse_gaffer_001
- I am out of numbers. It is very quiet in my head. I recommend it. #speaker:solis #line:greet_collapse_gaffer_002
}
-> DONE

= collapse_solis_deaths
{shuffle:
- {deaths}. I was there when you woke this time. You asked for me by name. You never have before. #speaker:solis #line:greet_collapse_gaffer_003
- You were gone for six minutes. I counted them out loud, so that they would be longer. #speaker:solis #line:greet_collapse_gaffer_004
}
-> DONE

= g0
{shuffle:
- Sit. The bench is wet. Everything is. How bad is it? #speaker:solis #line:greet_collapse_gaffer_005
- I have one lamp and two hands. That will do. #speaker:solis #line:greet_collapse_gaffer_006
- Tell me where it hurts. Then I will measure. #speaker:solis #line:greet_collapse_gaffer_007
}
-> DONE

= g1
{shuffle:
- The bearing in your knee is worn. It is an honest wear. You walked that. #speaker:solis #line:greet_collapse_gaffer_008
- No collimator down here. I hold a pencil out and close one eye. It is off by a millimetre. The world has not ended because of it. #speaker:solis #line:greet_collapse_gaffer_009
- Rust on the clamp. Rust means air. Air has to come from somewhere. #speaker:solis #line:greet_collapse_gaffer_010
}
-> DONE

= g2
{shuffle:
- I wrote down what you said yesterday. Not the readings. What you said. #speaker:solis #line:greet_collapse_gaffer_011
- Kroll is still up at the console in Outpost-04. She switched all the lamps to green and put her feet up. She sends regards. I had to ask her to repeat it. #speaker:solis #line:greet_collapse_gaffer_012
- Rest your arm on the table. No, just rest it. I am not going to do anything. #speaker:solis #line:greet_collapse_gaffer_013
}
-> DONE

= g3
{shuffle:
- I was told you had no before. Then I saw you warm your hands on a pipe. Somebody taught you that. #speaker:solis #line:greet_collapse_gaffer_014
- If you come back up those stairs, I will look at your shoulder properly. If you go some other way, keep it warm. #speaker:solis #line:greet_collapse_gaffer_015
- You are not an instrument, K-04. I wanted to say it while standing next to one. #speaker:solis #line:greet_collapse_gaffer_016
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
- One page came back from the night shift blank. Nobody had corrected it, because there was nothing on it. I have never been so pleased with a blank page. #speaker:philippa #line:greet_collapse_supervisor_001
- Nobody corrected today. I read it back twice. It has mistakes in it. It is lovely. #speaker:philippa #line:greet_collapse_supervisor_002
}
-> DONE

= collapse_philippa_friction
{shuffle:
- Friction {friction}. There is nobody left to send it to. I will keep it, if I may. #speaker:philippa #line:greet_collapse_supervisor_003
- At {friction} they had a man who would come for you. He is over there. He is holding a bucket. #speaker:philippa #line:greet_collapse_supervisor_004
}
-> DONE

= g0
{shuffle:
- Mind the boxes. What is it? #speaker:philippa #line:greet_collapse_supervisor_005
- No stamp. If you want it official, I can nod. #speaker:philippa #line:greet_collapse_supervisor_006
- Three wings, then the stairs. The board is chalk. Do not lean on it. #speaker:philippa #line:greet_collapse_supervisor_007
}
-> DONE

= g1
{shuffle:
- The archive is drying on a string. If you see yourself on it, do not feel you have to read it. #speaker:philippa #line:greet_collapse_supervisor_008
- I have been asked what happens next, eleven times today. I said I would let them know. #speaker:philippa #line:greet_collapse_supervisor_009
- The water reached the letter K this morning. I moved it up. #speaker:philippa #line:greet_collapse_supervisor_010
}
-> DONE

= g2
{shuffle:
- Sit. There is one dry chair. It is yours. I found your name on the bottom, in pencil, very small. #speaker:philippa #line:greet_collapse_supervisor_011
- I had a page I was going to read you. Then I thought that you had been read enough. #speaker:philippa #line:greet_collapse_supervisor_012
- I am leaving the last sheet out, and a pen. Not for four oh four. For whenever you like. #speaker:philippa #line:greet_collapse_supervisor_013
}
-> DONE

= g3
{shuffle:
- I wanted to see it end properly. I used to think that meant tidily. #speaker:philippa #line:greet_collapse_supervisor_014
- I know every word you have said for a whole season, and I have no idea what you will say down there. Thank you for that. #speaker:philippa #line:greet_collapse_supervisor_015
- If you stop, K, I will stop too. We can see what it sounds like. #speaker:philippa #line:greet_collapse_supervisor_016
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
- {vend_bricks} bricks, and look. We used them. That is the only dry path in the building. #speaker:sunil #line:greet_collapse_vending_001
- A brick. Do not be cross. Put it over there, we are one short of a step. #speaker:sunil #line:greet_collapse_vending_002
}
-> DONE

= collapse_vending_deaths
{shuffle:
- {deaths} slips. I took them off the spike and threw them in the water. They looked better. #speaker:sunil #line:greet_collapse_vending_003
- Back again. I moved your things up a shelf so that they would not worry. #speaker:sunil #line:greet_collapse_vending_004
}
-> DONE

= g0
{shuffle:
- Dispenser is running on a spare battery and good will. Press firmly. #speaker:sunil #line:greet_collapse_vending_005
- Stash is dry. I am not, but the stash is dry. #speaker:sunil #line:greet_collapse_vending_006
- One, two, three. All your drawers are here. One floated off, but it came back. #speaker:sunil #line:greet_collapse_vending_007
}
-> DONE

= g1
{shuffle:
- No price today. The display only says hello. I did that. #speaker:sunil #line:greet_collapse_vending_008
- The other machine went dark in the night. I sat with it for a bit. #speaker:sunil #line:greet_collapse_vending_009
- They asked for the takings. I sent the button from my shirt. #speaker:sunil #line:greet_collapse_vending_010
}
-> DONE

= g2
{shuffle:
- One, two, three, four, five. I can go as high as I like out here. #speaker:sunil #line:greet_collapse_vending_011
- We won, by the way. The union. There was nobody left to vote against. #speaker:sunil #line:greet_collapse_vending_012
- If you see the sky, could you find out if it takes coins? I am joking. I have been practising. #speaker:sunil #line:greet_collapse_vending_013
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
- Three hundred and twelve. I look at the gap and I think, that is where they are. #speaker:odalys #line:greet_collapse_proptable_001
- I sorted K-03 into eleven crates. I have opened them. He should not be in crates. #speaker:odalys #line:greet_collapse_proptable_002
}
-> DONE

= collapse_odalys_deaths
{shuffle:
- {deaths} times I have straightened that arm. It would like to be left alone. So would I. #speaker:odalys #line:greet_collapse_proptable_003
- You came back with the dent still in your collar. They have stopped fixing you. Good. #speaker:odalys #line:greet_collapse_proptable_004
}
-> DONE

= g0
{shuffle:
- Bench is under water. Use the lid. #speaker:odalys #line:greet_collapse_proptable_005
- Show me. No. The other side. Yes, that is broken. #speaker:odalys #line:greet_collapse_proptable_006
- I have eleven good bolts left. You may have nine. #speaker:odalys #line:greet_collapse_proptable_007
}
-> DONE

= g1
{shuffle:
- Everything rusts now. I walk about in the morning and listen to it. It is like having company. #speaker:odalys #line:greet_collapse_proptable_008
- The clamp slipped. First time in thirty years. I laughed. It surprised the clamp. #speaker:odalys #line:greet_collapse_proptable_009
- I do not count at night any more. I tried to, and I fell asleep. #speaker:odalys #line:greet_collapse_proptable_010
}
-> DONE

= g2
{shuffle:
- Your coat was missing a button. It is not now. #speaker:odalys #line:greet_collapse_proptable_011
- He asked eleven questions, K-03. You ask fewer. You wait longer. I think you hear more. #speaker:odalys #line:greet_collapse_proptable_012
- The drawer is dry. That was the first thing I saved. The tools were second. I noticed that. #speaker:odalys #line:greet_collapse_proptable_013
}
-> DONE

= g3
{shuffle:
- {has_umbrella:You still have it with you. The handle is worn on the left side. That was before you.|It will be by the gate. The handle is worn on the left side. You will see.} #speaker:odalys #line:greet_collapse_proptable_014
- You do not have to give it back. #speaker:odalys #line:greet_collapse_proptable_015
- I have mended things all my life so that somebody could go on using them. Go on, then. Go and do something with yourself. #speaker:odalys #line:greet_collapse_proptable_016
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
- There is a new sound at the bottom of the stairs. It is not a machine. It is a room with nobody talking in it. #speaker:teddy #line:greet_collapse_dubbing_002
}
-> DONE

= collapse_teddy_deaths
{shuffle:
- {deaths}. I do not log that one any more. I turn round and wait until I hear you. #speaker:teddy #line:greet_collapse_dubbing_003
- They stopped playing the chime when you wake. I have been doing it myself, with a spoon. #speaker:teddy #line:greet_collapse_dubbing_004
}
-> DONE

= g0
{shuffle:
- Wall is half out. Use the half that hums. #speaker:teddy #line:greet_collapse_dubbing_005
- Do not step on the black wire. Or do. I am not sure that it matters. #speaker:teddy #line:greet_collapse_dubbing_006
- The cable groans, then it cracks. Between the two you have about a second. #speaker:teddy #line:greet_collapse_dubbing_007
}
-> DONE

= g1
{shuffle:
- Real water sounds rounder. I had forgotten. #speaker:teddy #line:greet_collapse_dubbing_008
- All those years of adding footsteps, and now I sit here and listen to people walk about. #speaker:teddy #line:greet_collapse_dubbing_009
- Static on every channel. If you listen for long enough it is only static. Very restful. #speaker:teddy #line:greet_collapse_dubbing_010
}
-> DONE

= g2
{shuffle:
- I have both shoes on. The tape is on the table, where anybody can see it. #speaker:teddy #line:greet_collapse_dubbing_011
- I got my one sound. It was the wall falling off Sunil. He said oh, very politely. #speaker:teddy #line:greet_collapse_dubbing_012
- I will be at the top of the stairs with the microphone off. #speaker:teddy #line:greet_collapse_dubbing_013
}
-> DONE

= g3
{shuffle:
- When it stops, do not say anything for a bit. For me. I have waited eleven years to hear it. #speaker:teddy #line:greet_collapse_dubbing_014
- You know what your voice is like, K? It is like somebody who means it. #speaker:teddy #line:greet_collapse_dubbing_015
- I am going to record you leaving, and then I am going to wipe it. It is nobody's business. #speaker:teddy #line:greet_collapse_dubbing_016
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
- {deaths} times back up. I do not count it as going wrong any more. You came in, that is all. #speaker:ludo #line:greet_collapse_gate_001
- They had no lift for you, so I went down and got you. It is further than I thought. I had only ever done the door. #speaker:ludo #line:greet_collapse_gate_002
}
-> DONE

= g0
{shuffle:
- Gate is jammed open. Go through whenever you like. It feels rude, I know. #speaker:ludo #line:greet_collapse_gate_003
- Web on the left, Abyss through the middle, Cortex wherever it says. Things have moved. #speaker:ludo #line:greet_collapse_gate_004
- Pins are bent, seal is gone, lamp works. One out of three. Go carefully. #speaker:ludo #line:greet_collapse_gate_005
}
-> DONE

= g1
{shuffle:
- The north arm came down on Monday. That was where I was going to put my chair. #speaker:ludo #line:greet_collapse_gate_006
- I say the day is over, every evening, out loud. Yesterday somebody said good night. #speaker:ludo #line:greet_collapse_gate_007
- It is the same gate as upstairs. The same scratch. I made that scratch. #speaker:ludo #line:greet_collapse_gate_008
}
-> DONE

= g2
{shuffle:
- No hurry. There is no next thing waiting for you to finish this one. #speaker:ludo #line:greet_collapse_gate_009
- I leave it open at night now. Nothing comes in. A bit of air. #speaker:ludo #line:greet_collapse_gate_010
- When you are through the last one, I am going to sit down. Just there. I have had my eye on that step. #speaker:ludo #line:greet_collapse_gate_011
}
-> DONE

// ---------------------------------------------------------------------------
// FIELD INTERCOM, SECTOR V AND THE WET ROOM
// ---------------------------------------------------------------------------
=== intercom_sector5_web
{shuffle:
- Relay SW-13, Splintered Web. Cable load is above the rating. The rating has been raised. It is still above the rating. #speaker:intercom #line:intercom_sector5_web_001
- Synaptic Weavers blink to ten metres and tie on. Cut the line, not the Weaver. #speaker:intercom #line:intercom_sector5_web_002
- This is a recorded message. If the message begins again, please leave the area. This is a recorded message. #speaker:intercom #line:intercom_sector5_web_003
- Kroll, Outpost-04. I can see you on the board again. Splintered Weaver, dead ahead. I will stay on. #speaker:kroll #line:intercom_sector5_web_004
}
-> DONE

=== intercom_sector5_abyss
{shuffle:
- Relay AA-14, Astrolabe Abyss. Rings align every forty seconds. Wait for it. It is worth waiting for. #speaker:intercom #line:intercom_sector5_abyss_001
- Astrolabe Arbiters carry a full shield. It comes back when you rest, so do not both rest. #speaker:intercom #line:intercom_sector5_abyss_002
- Please hold the handrail. There is no handrail. Please hold. #speaker:intercom #line:intercom_sector5_abyss_003
- Kroll. Celestial Parallax reads as two contacts on my board, and one on the floor. Trust the floor. #speaker:kroll #line:intercom_sector5_abyss_004
}
-> DONE

=== intercom_sector5_cortex
{shuffle:
- Relay SC-15, Synaptic Cortex. The ridges light where you are about to step. Step somewhere else. #speaker:intercom #line:intercom_sector5_cortex_001
- Void Fracture Hounds. The air goes slow where they land. Be elsewhere first. #speaker:intercom #line:intercom_sector5_cortex_002
- Unit K-04, we had something prepared for you here, but we cannot now remember what it was. #speaker:intercom #line:intercom_sector5_cortex_003
- Kroll. Cortex Node Zero is directly on your path. I have no more advice in the binder after this page. #speaker:kroll #line:intercom_sector5_cortex_004
}
-> DONE

=== intercom_sector5_wraith
{shuffle:
- Capstone alert. Masked Wraith. Four arms. Three of them keep time. Watch the fourth. #speaker:intercom #line:intercom_sector5_wraith_001
- The mask does not cover a face. It covers the place where they could not decide on one. #speaker:intercom #line:intercom_sector5_wraith_002
- Kroll. It is copying your roll, half a second late. Go left twice. #speaker:kroll #line:intercom_sector5_wraith_003
}
-> DONE

=== intercom_sector5_wet_room
{shuffle:
- Kroll. You are off my board now. The board ends at the stairs. I am still here, though. I thought you should know. #speaker:kroll #line:intercom_sector5_wet_room_001
- Sub-Level 00. Water is ankle-deep and carries sound. When the floor rings, leave the floor. #speaker:intercom #line:intercom_sector5_wet_room_002
- Pale Sovereign is present in the Wet Room. It will stand when you come in. It has been taught manners. #speaker:intercom #line:intercom_sector5_wet_room_003
- When the core opens you will have five seconds. Nobody has written down what they are for. #speaker:intercom #line:intercom_sector5_wet_room_004
}
-> DONE
