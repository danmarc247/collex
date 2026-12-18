// ============================================================================
// COLLEX // act1.ink : ACT I, THE AUTHORIZED HUNT (denial and routine)
// Chapters 1 to 4. Told first, lived in the middle: K-04's first week, plus
// two glimpses of the man before him.
//   ch01 TAKE FORTY-ONE            take       story 5
//   ch02 THE FOURTH COFFEE         talk       story 7   merchant
//   ch03 APPROVED UPRISING         broadcast  story 8
//   ch04 RESIDENTIAL UNIT 4-K      take       story 3
// ============================================================================

=== chapter_01
~ seen += ch01
~ learn(2)
Told first. Lived fifth. Recording found in the wet. #card:CHAPTER ONE: TAKE FORTY-ONE #speaker:titlecard #sfx:slate #line:chapter_01_001
-> take_41

// ---------------------------------------------------------------------------
// CHAPTER 2: THE FOURTH COFFEE. A conversation with Merchant-09 at the hub.
// Small talk about vending machine coffee that turns into an interview, and
// then into a beating nobody asked for.
// ---------------------------------------------------------------------------
=== chapter_02
~ seen += ch02
~ learn(2)
Week One. Lived seventh. Rain: moderate. #card:CHAPTER TWO: THE FOURTH COFFEE #speaker:titlecard #sfx:slate #line:chapter_02_001
Greenroom-04, 14:40. The vending machine finishes making something and does not announce it. #speaker:stage #mood:hush #line:chapter_02_002
Quick question. How many coffees have you had today? #speaker:merchant #line:chapter_02_003
* [Three. #line:chapter_02_004]
    Three. #speaker:k04 #line:chapter_02_005
    Three. And the fourth is the one that counts. #speaker:merchant #line:chapter_02_006
* [Why does that matter? #line:chapter_02_007]
    Why does that matter? #speaker:k04 #line:chapter_02_008
    It matters a great deal. We are speaking of the cumulative caffeine curve. #speaker:merchant #line:chapter_02_009
* [I do not drink coffee. #line:chapter_02_010]
    I do not drink coffee. #speaker:k04 #line:chapter_02_011
    You drink what is put in your hand. That is the same as coffee, and it is also coffee. #speaker:merchant #line:chapter_02_012
- The fourth coffee has a different personality. It is the coffee that lies about the first three. #speaker:merchant #line:chapter_02_013
Pell Hargreave chews his gum in a slow circle, and his eyes do not follow it. #speaker:stage #line:chapter_02_014
Do you know the temperature of the can? Sixty-three point seven degrees. Exactly lukewarm. #speaker:merchant #line:chapter_02_015
It is neither too hot to hold nor too cool to bother. It is so you cannot be irritated in either direction. #speaker:merchant #line:chapter_02_016
I ran the numbers. I run all the numbers. I love numbers, because they are the same in every room. #speaker:merchant #line:chapter_02_017
-> ch02_menu

= ch02_menu
* [Ask about the umbrellas. #line:chapter_02_018]
    Do you sell umbrellas? #speaker:k04 #line:chapter_02_019
    Ha. Nobody sells umbrellas. Not since Q2. #speaker:merchant #line:chapter_02_020
    I was the buyer, you know. I bought four thousand of them, black, wooden handle, very classy. #speaker:merchant #line:chapter_02_021
    Do you know where they went? #speaker:merchant #line:chapter_02_022
    Where? #speaker:k04 #line:chapter_02_023
    Nowhere. They were never delivered. A truck got lost in the rain. That is how I was fired. #speaker:merchant #line:chapter_02_024
    I was fired, and I was rehired within the hour as Merchant-09, with a better dental plan. #speaker:merchant #line:chapter_02_025
    ~ learn(3)
    -> ch02_menu
* [Ask what the cans are made of. #line:chapter_02_026]
    What is in the can? #speaker:k04 #line:chapter_02_027
    Espresso, glucose, and a trace of something the lab calls good manners. #speaker:merchant #line:chapter_02_028
    Is it healing? #speaker:k04 #line:chapter_02_029
    It heals the same way a pause heals. It does not. It makes you wait. #speaker:merchant #line:chapter_02_030
    ~ learn(1)
    -> ch02_menu
* [Say nothing. Wait. #line:chapter_02_031]
    The rain drums on the roof of the breakroom for a long time. #speaker:stage #mood:hold #line:chapter_02_032
    Pell looks at the machine. The machine looks at Pell. Neither says anything. #speaker:stage #line:chapter_02_033
    You are very good at that. Do you know how much silence costs per minute? #speaker:merchant #line:chapter_02_034
    I would say it costs more than the coffee. But the coffee is free. #speaker:merchant #line:chapter_02_035
    ~ learn(2)
    -> ch02_menu
* [Let him go on. #line:chapter_02_036]
    -> ch02_turn

= ch02_turn
Pell leans in. He does not whisper like the others. He lowers the volume of his voice, like a man turning down a light. #speaker:stage #line:chapter_02_037
Loss Prevention asked me to ask you something. It is not my question. I have only memorised it. #speaker:merchant #line:chapter_02_038
What do you remember from before the apartment? #speaker:merchant #line:chapter_02_039
* [Nothing. Honestly. #line:chapter_02_040]
    Nothing. Honestly. #speaker:k04 #line:chapter_02_041
    ~ told_coffee_truth = true
    ~ bump(trust_merchant, 1)
    ~ learn(4)
    Honest. That is a rare thing. They will be disappointed, and they will be relieved. #speaker:merchant #line:chapter_02_042
* [Who is asking? #line:chapter_02_043]
    Who is asking? #speaker:k04 #line:chapter_02_044
    ~ learn(5)
    Departments. Three of them. Continuity keeps the world the same. Retention keeps you interested. #speaker:merchant #line:chapter_02_045
    Loss Prevention keeps things from leaving. I am Retention. I am the nice one. #speaker:merchant #line:chapter_02_046
    I would not say I am nice. I would say I am billed as nice. #speaker:merchant #line:chapter_02_047
* [Take the can. Leave. #line:chapter_02_048]
    ~ took_the_can = true
    ~ bump(trust_merchant, -1)
    ~ learn(1)
    You take the can. It is exactly the temperature he said. #speaker:stage #line:chapter_02_049
    You did not answer. They will count that as an answer. #speaker:merchant #line:chapter_02_050
- The machine clanks once, as if clearing its throat. #speaker:stage #sfx:clank #line:chapter_02_051
The door opens. Kaz Dedrick walks in without wiping his boots, and the linoleum registers it. #speaker:stage #line:chapter_02_052
Pell. Clipboard. #speaker:kaz #line:chapter_02_053
Pell hands it over. It is a waterproof clipboard, yellow, and it has a name on the back that is not Pell's. #speaker:stage #line:chapter_02_054
Kaz adjusts his earpiece. He listens for a second. Then he hits Pell across the mouth with the clipboard. #speaker:stage #sfx:crack #line:chapter_02_055
It is a short, tidy blow. It sounds like someone closing a book. #speaker:stage #line:chapter_02_056
Pell sits down on the floor. The gum stays in his mouth. He does not seem surprised. #speaker:stage #line:chapter_02_057
That was not in the pages either. #speaker:merchant #line:chapter_02_058
Kaz kicks the vending machine. It slides four feet, and a can rolls out and stops against your boot. #speaker:stage #line:chapter_02_059
Nobody saw that. Nobody is going to see that. #speaker:kaz #line:chapter_02_060
-> ch02_after

= ch02_after
* [Step between them. #line:chapter_02_061]
    You step between them. Kaz looks at your chest, then at your face, and then at his own hands. #speaker:stage #line:chapter_02_062
    Unit. It is not your take. Please. #speaker:kaz #line:chapter_02_063
    ~ bump(trust_merchant, 2)
    ~ learn(4)
    Kaz steps back. He rubs one knuckle with the other thumb. It is the only thing about him that is not rehearsed. #speaker:stage #line:chapter_02_064
* [Stay where you are. #line:chapter_02_065]
    You stay where you are. It takes more effort than it should. #speaker:stage #line:chapter_02_066
    ~ bump(trust_merchant, -1)
    ~ learn(2)
    Kaz nods to you as if you had passed an exam. #speaker:stage #line:chapter_02_067
* [Pick up the can that rolled out. #line:chapter_02_068]
    ~ kept_receipt = true
    ~ learn(5)
    You pick up the can. Under it is a receipt. It is very small and typed. #speaker:stage #line:chapter_02_069
    RECEIPT 0004. ONE (1) COFFEE, FOURTH. TIME: 14:40. SUBJECT REACTION: ADEQUATE. #speaker:telescreen #line:chapter_02_070
    Adequate. #speaker:k04 #line:chapter_02_071
- Kaz leaves. The door swings back and forth for a long time, as if it had not decided. #speaker:stage #mood:hush #line:chapter_02_072
Pell wipes his mouth. There is no blood. There is a smear of something grey, like foam. #speaker:stage #line:chapter_02_073
Please do not tell Retention that I said the word nice. #speaker:merchant #line:chapter_02_074
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 3: APPROVED UPRISING. A telescreen broadcast. All lines at once.
// ---------------------------------------------------------------------------
=== chapter_03
~ seen += ch03
~ learn(2)
Week One. Lived eighth. Broadcast on all channels. #card:CHAPTER THREE: APPROVED UPRISING #speaker:titlecard #sfx:static #line:chapter_03_001
Good evening, Sector Zero. This is the nine o'clock nine o'clock news. #speaker:telescreen #line:chapter_03_002
Our top story: the people of Tenement Row have risen. The uprising was approved this afternoon. #speaker:telescreen #line:chapter_03_003
Cell Seven, a local resistance, has taken possession of three rooftops and a single wardrobe. #speaker:telescreen #line:chapter_03_004
A spokesperson from the Department of Continuity addressed the nation. #speaker:telescreen #line:chapter_03_005
All uprisings are approved at least seventy-two hours in advance. We take freedom very seriously. #speaker:dagny #line:chapter_03_006
We ask only that freedom be exercised during daylight hours, in a clean shirt, and in no more than four takes. #speaker:dagny #line:chapter_03_007
In other news, a solitary figure known as The Needle has been seen walking toward the trouble. #speaker:telescreen #line:chapter_03_008
Witnesses describe the Needle as tall, quiet, and wet. #speaker:telescreen #line:chapter_03_009
He is thought to be Unit K-04, an enforcer. He is thought to be on our side. #speaker:telescreen #line:chapter_03_010
Please remember: the Needle is not a person. The Needle is a feeling about order. #speaker:telescreen #line:chapter_03_011
A word from our weather desk. #speaker:telescreen #line:chapter_03_012
Tonight: rain. Tomorrow: rain, with intervals of what we call, in the industry, more rain. #speaker:telescreen #line:chapter_03_013
The umbrella advisory has not changed. There is no umbrella advisory. #speaker:telescreen #line:chapter_03_014
Our poll this evening asks: do you feel safe? Please tick one. #speaker:telescreen #line:chapter_03_015
Option one: yes. Option two: yes. Option three is currently being drawn. #speaker:telescreen #line:chapter_03_016
Ninety-nine point four percent of respondents tick option one. The remaining percent tick it twice. #speaker:telescreen #line:chapter_03_017
And a note for residents of the third floor of the Foundry Vaults: please stop tapping on the walls. #speaker:telescreen #line:chapter_03_018
It is a bad habit. It disturbs the people who are paid to be disturbed. #speaker:telescreen #line:chapter_03_019
This is the Authorised Hunt, and you are watching it live, at your own expense. #speaker:telescreen #line:chapter_03_020
Good night, Sector Zero. May your rain be steady. #speaker:telescreen #line:chapter_03_021
A cut. The screen shows an empty corridor, lit by sodium, and a puddle that is not moving. #speaker:stage #mood:hold #line:chapter_03_022
In the puddle there is a reflection of a man who is not in the corridor. #speaker:stage #line:chapter_03_023
He is wearing the same coat. He raises one hand, and then lowers it. #speaker:stage #line:chapter_03_024
The screen goes back to the anchor, who has not blinked. #speaker:stage #line:chapter_03_025
-> DONE

=== chapter_04
~ seen += ch04
~ learn(4)
Week Zero. Lived third. Recording found in a drawer. #card:CHAPTER FOUR: RESIDENTIAL UNIT 4-K #speaker:titlecard #sfx:slate #line:chapter_04_001
-> take_apartment
