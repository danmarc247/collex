// ============================================================================
// COLLEX // act3.ink : ACT III, THE ENSEMBLE (dread)
// Chapters 9 to 14. The choreography shows. K-03's sleepwalking, a good take,
// the workshop where the previous unit was reassembled, the sound booth where
// the audience turns out to be a number, the stage marks, and the night writer.
//   ch09 FOUR OH FOUR                        take       story 4
//   ch10 GOOD TAKE                           scene      story 12
//   ch11 RETURNED TO INVENTORY               talk       story 6   proptable
//   ch12 RETENTION                           talk       story 11  dubbing
//   ch13 STAGE MARKS                         scene      story 13
//   ch14 THE PAGES REWRITE THEMSELVES        talk       story 14  supervisor
// ============================================================================

=== chapter_09
~ seen += ch09
~ learn(4)
Week Zero. Lived fourth. Recording found at the bottom of a drain. #card:CHAPTER NINE: FOUR OH FOUR #speaker:titlecard #sfx:slate #line:chapter_09_001
-> take_0404

// ---------------------------------------------------------------------------
// CHAPTER 10: GOOD TAKE. The execution of a high-value traitor. Scene.
// ---------------------------------------------------------------------------
=== chapter_10
~ seen += ch10
~ learn(5)
Week Nine. Lived twelfth. Coverage: three angles, one of them yours. #card:CHAPTER TEN: GOOD TAKE #speaker:titlecard #sfx:slate #line:chapter_10_001
A scaffold platform above a courtyard. Rain falls through the boards and finds the man's collar. #speaker:stage #mood:hush #line:chapter_10_002
Lucius Faber kneels with his hands folded. He is a lieutenant of Cell Seven, and he has been named a traitor. #speaker:stage #line:chapter_10_003
He is not sure what he is supposed to have betrayed. Nobody has told him, and he has asked. #speaker:stage #line:chapter_10_004
So it is you, he says. I had hoped it would be someone with less of a limp. #speaker:lucius #line:chapter_10_005
You are in my way. Let me do it quickly. #speaker:k04 #line:chapter_10_006
He smiles. His teeth are very white, and they have been cleaned for the occasion. #speaker:stage #line:chapter_10_007
May I ask you something, Unit? Do you like the coffee? #speaker:lucius #line:chapter_10_008
It is lukewarm. #speaker:k04 #line:chapter_10_009
It is lukewarm. Yes. I told them it should be. They said it was not in the budget. #speaker:lucius #line:chapter_10_010
He looks up at the camera on the gantry. His face is gentle and professional. #speaker:stage #line:chapter_10_011
Did I do it right? #speaker:lucius #line:chapter_10_012
You did it as it was written. #speaker:k04 #line:chapter_10_013
That is not the same, Unit. It is never the same. #speaker:lucius #line:chapter_10_014
The strike. It is short. It lands where the camera expects. #speaker:stage #sfx:crack #line:chapter_10_015
Lucius lies back in the puddle, arms crossed, eyes open, the way they all do. #speaker:stage #line:chapter_10_016
Slowly, from the edge of his body, grey foam begins to rise. It smells of nothing. #speaker:stage #line:chapter_10_017
A radio clips to his collar. It chirps. Someone is speaking from a very long way off. #speaker:stage #line:chapter_10_018
Good take. Strike two on the eastern scaffolding. #speaker:ines #line:chapter_10_019
Another voice, drier and more distant, cuts in. #speaker:stage #line:chapter_10_020
Ines, you are not supposed to be on the air. #speaker:dagny #line:chapter_10_021
I am only reporting. The friend likes the angle. The friend wants the eastern one. #speaker:ines #line:chapter_10_022
Do not call the camera the friend on an open channel. #speaker:dagny #line:chapter_10_023
The camera is the friend. It has only ever been the friend. #speaker:ines #line:chapter_10_024
The channel closes with a click. The foam rises past Lucius's chin. #speaker:stage #line:chapter_10_025
He is still smiling. He is, you realise, waiting to be told to get up. #speaker:stage #line:chapter_10_026
Nobody tells him. He lies on, in the rain, beside a waterproof clipboard that has a name on the back. #speaker:stage #line:chapter_10_027
It is yours. The handwriting is yours. The page says: K-04 STRIKES, BRIEFLY. HE FEELS NOTHING. HE FEELS SOMETHING. #speaker:stage #line:chapter_10_028
The last line is crossed out. Beneath it, in different ink: LET HIM FEEL SOMETHING. #speaker:stage #line:chapter_10_029
There is a note on the margin. It reads: DO NOT STRIKE THE WRONG BEAT. NO ONE WILL STRIKE YOU BACK. #speaker:stage #line:chapter_10_030
You put the clipboard down. It floats for a moment, and then sinks. #speaker:stage #mood:hold #line:chapter_10_031
Somewhere on the east scaffolding, a chair is set down very gently, by someone who does not want to be heard. #speaker:stage #line:chapter_10_032
Strike two, says the radio, very quietly, and then nothing. #speaker:ines #line:chapter_10_033
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 11: RETURNED TO INVENTORY. Odalys Frame, at the Prop Table.
// ---------------------------------------------------------------------------
=== chapter_11
~ seen += ch11
~ learn(4)
Week Seven. Lived sixth. Talk. Bring tools. #card:CHAPTER ELEVEN: RETURNED TO INVENTORY #speaker:titlecard #sfx:slate #line:chapter_11_001
The Prop Table is long and low, with a hundred small tools hung above it in the shape of a person. #speaker:stage #mood:hush #line:chapter_11_002
Odalys Frame does not look up. She is counting aloud. #speaker:stage #line:chapter_11_003
Three hundred and eleven. Three hundred and twelve. Hold on. #speaker:proptable #line:chapter_11_004
Three hundred and thirteen. That is the number of rivets in a standard torso. We are two short. #speaker:proptable #line:chapter_11_005
She puts the hammer down and looks, at last, at your hands. #speaker:stage #line:chapter_11_006
You hold that grip so naturally. People notice. They say, you have a gift. #speaker:proptable #line:chapter_11_007
It is not a gift. The grip was cast from the left hand of the man before you. #speaker:proptable #line:chapter_11_008
-> ch11_menu

= ch11_menu
* [Ask what inventory is. #line:chapter_11_009]
    ~ learn(4)
    What is inventory? #speaker:k04 #line:chapter_11_010
    A room under the lot. It is cold. It has shelves. #speaker:proptable #line:chapter_11_011
    When someone is returned, we do not throw them out. We reuse. We are a very ecological studio. #speaker:proptable #line:chapter_11_012
    Hands, spines, a good back. The face goes out first, because it is the part the rain likes. #speaker:proptable #line:chapter_11_013
    -> ch11_menu
* [Ask whose hands these are. #line:chapter_11_014]
    ~ asked_about_k03 = true
    ~ bump(trust_proptable, 1)
    ~ learn(6)
    Whose hands? #speaker:k04 #line:chapter_11_015
    His. Unit K-03. After the hangar, they brought him down in two crates and a bin. #speaker:proptable #line:chapter_11_016
    I sorted him. I am not ashamed. I was very gentle. I counted. #speaker:proptable #line:chapter_11_017
    You were assembled in four days. I gave you the best of what was left. #speaker:proptable #line:chapter_11_018
    I gave you the hands, because he held a pen so very well. #speaker:proptable #line:chapter_11_019
    -> ch11_menu
* [Ask about the drawer. #line:chapter_11_020]
    ~ learn(3)
    What is in the drawer? #speaker:k04 #line:chapter_11_021
    Odalys looks at the drawer under the table. It is small, black, and it has a lock that is also a clasp. #speaker:stage #line:chapter_11_022
    Things that belong to nobody. They are not allowed on the shelves. #speaker:proptable #line:chapter_11_023
    A brass key. A letter. A sock. An umbrella. #speaker:proptable #line:chapter_11_024
    ~ umbrella_promised = true
    The umbrella is the only thing in the lot that is not provisioned. Item zero. I keep it for a rainy day. #speaker:proptable #line:chapter_11_025
    Which is, I realise, every day. #speaker:proptable #line:chapter_11_026
    -> ch11_menu
* [Ask her for the umbrella. #line:chapter_11_027]
    ~ umbrella_promised = true
    May I have it? #speaker:k04 #line:chapter_11_028
    { trust_proptable >= 5:
        She considers you for a long time. She unlocks the drawer. It does not make a noise. #speaker:stage #line:chapter_11_029
        ~ has_umbrella = true
        ~ learn(5)
        The umbrella is closed, black, wooden-handled. The tag says PROPERTY OF NOBODY. #speaker:stage #line:chapter_11_030
        You take it. It is dry. It was dry in a drawer in the middle of the rain. #speaker:stage #line:chapter_11_031
        Do not open it indoors. It is bad luck. And it is bad design. #speaker:proptable #line:chapter_11_032
    - else:
        Not yet. Not until you can be trusted with a roof. #speaker:proptable #line:chapter_11_033
        I will keep it where it is. Come back when we know each other better. #speaker:proptable #line:chapter_11_034
    }
    -> ch11_menu
* [Go. #line:chapter_11_035]
    -> ch11_end

= ch11_end
Odalys picks up the hammer. She holds it in front of her like a candle. #speaker:stage #line:chapter_11_036
Do not let anyone tell you that you were built. You were assembled. It is different. It takes more care. #speaker:proptable #line:chapter_11_037
She goes back to counting. The numbers grow quieter, and then they stop. #speaker:stage #line:chapter_11_038
Three hundred and thirteen, she says, to no one. We are not two short. We are exactly right. #speaker:proptable #line:chapter_11_039
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 12: RETENTION. Teddy Vasquez-Moll, at the Dubbing Booth.
// ---------------------------------------------------------------------------
=== chapter_12
~ seen += ch12
~ learn(4)
Week Seven. Lived eleventh. Listen with your eyes closed. #card:CHAPTER TWELVE: RETENTION #speaker:titlecard #sfx:slate #line:chapter_12_001
The Dubbing Booth is the quietest room in the lot, and it is full of tape running backwards. #speaker:stage #mood:hush #line:chapter_12_002
Teddy Vasquez-Moll tilts his head at the sound of a wet shoe. He does not turn. He has been listening for you. #speaker:stage #line:chapter_12_003
Sit. Not on that. That is the chair for the one who is not here. #speaker:dubbing #line:chapter_12_004
On a long glass panel, a red meter hangs at ninety-nine point four. Above it, in white letters, AUDIENCE RETENTION. #speaker:stage #line:chapter_12_005
-> ch12_menu

= ch12_menu
* [Ask who the audience is. #line:chapter_12_006]
    ~ learn(6)
    Who is the audience? #speaker:k04 #line:chapter_12_007
    That is the question. I have been waiting for someone to ask it. #speaker:dubbing #line:chapter_12_008
    The audience is the number. The number is a bonus for three departments. It pays for the rain. #speaker:dubbing #line:chapter_12_009
    Is there a person? #speaker:k04 #line:chapter_12_010
    There is a seat. It has a name card. I have seen it. It says: A. NOBODY. #speaker:dubbing #line:chapter_12_011
    Retention reports to the card. Everyone reports to the card. The card is very well-behaved. #speaker:dubbing #line:chapter_12_012
    -> ch12_menu
* [Ask to hear your first scream. #line:chapter_12_013]
    ~ learn(4)
    Play me the first scream. #speaker:k04 #line:chapter_12_014
    He turns a dial. A needle quivers. From the speakers comes a long, ragged cry, and then it softens. #speaker:stage #sfx:static #line:chapter_12_015
    It was not a scream. It was a breath. I pitch-corrected it. Everyone wants a scream. #speaker:dubbing #line:chapter_12_016
    -> ch12_menu
* [Ask to hear the laugh. #line:chapter_12_017]
    ~ heard_laugh = true
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Is there a laugh? #speaker:k04 #line:chapter_12_018
    Teddy is very still. He opens a drawer. He takes out a reel. The label reads: K, LAUGH, UNUSED. #speaker:stage #line:chapter_12_019
    It is not yours. I mean, it is the face's. It is from before. It is from a take where he found something funny. #speaker:dubbing #line:chapter_12_020
    Do you want to hear it? You do not have to. #speaker:dubbing #line:chapter_12_021
    The laugh is short. It is quite low. It ends with a breath, as if its owner had remembered something. #speaker:stage #mood:hold #line:chapter_12_022
    He laughed at a joke about an umbrella. It was not in the pages. Nobody wrote the joke. #speaker:dubbing #line:chapter_12_023
    -> ch12_menu
* [Ask what he wants. #line:chapter_12_024]
    ~ bump(trust_dubbing, 2)
    ~ learn(4)
    What do you want, Teddy? #speaker:k04 #line:chapter_12_025
    I would like to record one sound that is not on the schedule. One. It does not matter which. #speaker:dubbing #line:chapter_12_026
    A door, a cough. The sound of someone deciding something. #speaker:dubbing #line:chapter_12_027
    -> ch12_menu
* [Say something into the microphone. #line:chapter_12_028]
    -> ch12_record

= ch12_record
Teddy slides a microphone across the desk. It is warm from his hand. #speaker:stage #line:chapter_12_029
What do I say? #speaker:k04 #line:chapter_12_030
Anything. It will not be used. I am going to hide it. #speaker:dubbing #line:chapter_12_031
* [Say: thank you. #line:chapter_12_032]
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    Thank you. #speaker:k04 #line:chapter_12_033
    Teddy closes his eyes. He does not move the needle. He listens to it, entire, the way one listens to the first drops of an actual storm. #speaker:stage #line:chapter_12_034
* [Say nothing. Breathe. #line:chapter_12_035]
    ~ bump(trust_dubbing, 1)
    ~ learn(4)
    You breathe. It is a long, level breath. The needle goes almost to the edge, and it stays. #speaker:stage #line:chapter_12_036
    Perfect, he whispers. It is the only thing I have ever recorded that did not have a cue. #speaker:dubbing #line:chapter_12_037
* [Say: turn it off. #line:chapter_12_038]
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Turn it off. #speaker:k04 #line:chapter_12_039
    Teddy's mouth opens. He does not say what he is thinking. He presses the red button. It is not recording. He presses it again. #speaker:stage #line:chapter_12_040
- He wraps the tape in a sheet of newspaper, puts it in his shoe, and puts the shoe on. #speaker:stage #line:chapter_12_041
It is the safest place. They never check the shoes. #speaker:dubbing #line:chapter_12_042
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 13: STAGE MARKS. Deep in the Stacks, the map begins to show the cues. Scene.
// ---------------------------------------------------------------------------
=== chapter_13
~ seen += ch13
~ learn(5)
Week Ten. Lived thirteenth. Mind the chalk. #card:CHAPTER THIRTEEN: STAGE MARKS #speaker:titlecard #sfx:slate #line:chapter_13_001
Floor {best_depth}. The walls here are bare plywood, painted to look like brick, and then painted again to look like plywood. #speaker:stage #mood:hush #line:chapter_13_002
On the floor, in white tape, are crosses. They form lines. The lines lead to doors, and the doors lead to rooms, and the rooms lead to the same lines. #speaker:stage #line:chapter_13_003
Where you walk, little marks appear in the water. They are written in light. [X]. [SLATE]. [KEY LIGHT]. #speaker:stage #line:chapter_13_004
The map in your head is no longer a map. It is a set of positions. Everyone has one. You can see where each of them will stand. #speaker:stage #line:chapter_13_005
Ludo Fennimore steps out from behind a column, holding a piece of chalk with the respect due to a candle. #speaker:stage #line:chapter_13_006
Mark. #speaker:ludo #sfx:slate #line:chapter_13_007
You are on the wrong cross. Please move one pace to the left. #speaker:ludo #line:chapter_13_008
I can see them. I can see where they wait. #speaker:k04 #line:chapter_13_009
Of course you can. We marked them for you. A good mark is a kindness. #speaker:ludo #line:chapter_13_010
You do not have to hit the mark. You only have to be near it. Some of us are not very good with distances. #speaker:ludo #line:chapter_13_011
He draws a small cross in chalk beside your boot. It is wet before it is dry. #speaker:stage #line:chapter_13_012
There is a paper card in a puddle. It floats, face up. In small block letters: ENEMY ONE. SAY: IS THAT ALL YOU HAVE GOT? (LAUGH.) #speaker:stage #line:chapter_13_013
Another, caught against the wall: ENEMY TWO. SAY NOTHING. LOOK AT THE FLOOR. #speaker:stage #line:chapter_13_014
Another: ENEMY THREE. ENTER FROM THE LEFT. YOU ARE THE ONE WHO HESITATES. #speaker:stage #line:chapter_13_015
The cards drift in the water in a ring. They have been there for hours. #speaker:stage #line:chapter_13_016
Ludo, who wrote these? #speaker:k04 #line:chapter_13_017
Not me. I only place them. They come down from the booth in a bucket, on a rope. #speaker:ludo #line:chapter_13_018
There is a person in the booth who is very good at hands. I have never seen her face. #speaker:ludo #line:chapter_13_019
A low voice whispers through the wall, close to your ear. #speaker:stage #line:chapter_13_020
The friend is watching, Unit. It is looking at the back of your neck. It is a very good friend. #speaker:ines #line:chapter_13_021
Ludo goes pale. He puts one finger to his lips and begins to clap, softly, to cover the voice. #speaker:stage #line:chapter_13_022
Mark. Mark. Mark. #speaker:ludo #line:chapter_13_023
The voice goes quiet. The cards in the water turn, one by one, to face the ceiling. #speaker:stage #mood:hold #line:chapter_13_024
Take the next left, says Ludo. It is lit, and no one will be there. #speaker:ludo #line:chapter_13_025
He is wrong. Someone will be there. They will have been told you are coming. #speaker:stage #line:chapter_13_026
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 14: THE PAGES REWRITE THEMSELVES. Philippa, second visit. The night writer.
// ---------------------------------------------------------------------------
=== chapter_14
~ seen += ch14
~ learn(8)
Week Eleven. Lived fourteenth. She has stopped stamping. #card:CHAPTER FOURTEEN: THE PAGES REWRITE THEMSELVES #speaker:titlecard #sfx:slate #line:chapter_14_001
The booth is dark. The stamp lies on its side, the ink pad dry. Philippa Marrow sits with her hands in her lap. #speaker:stage #mood:hush #line:chapter_14_002
Come in. Close the door. The door is not soundproof, but it is a gesture. #speaker:supervisor #line:chapter_14_003
There is a stack of pages on the desk, tall as a child, tied with string. #speaker:stage #line:chapter_14_004
These are last week's. Look at the margins. #speaker:supervisor #line:chapter_14_005
Every page is covered in a small, neat, wet-looking hand. It leaves a damp print on the fingers. #speaker:stage #line:chapter_14_006
The pages rewrite themselves. That is what Retention believes. They believe it is sabotage. They send in Loss Prevention. #speaker:supervisor #line:chapter_14_007
Loss Prevention reverts them at dawn. Bram and Petrus carry the old ones back in dry socks. #speaker:supervisor #line:chapter_14_008
And who writes them? #speaker:k04 #line:chapter_14_009
-> ch14_menu

= ch14_menu
* [Wait for her to answer. #line:chapter_14_010]
    The rain on the roof is very patient. So is she. #speaker:stage #mood:hold #line:chapter_14_011
    You do. #speaker:supervisor #line:chapter_14_012
    ~ learn(8)
    -> ch14_truth
* [Ask what is written. #line:chapter_14_013]
    ~ learn(3)
    What do they say? #speaker:k04 #line:chapter_14_014
    Mostly small things. A better line for a doorman. The weather. A correction to the spelling of the word umbrella. #speaker:supervisor #line:chapter_14_015
    The pages end the same way. Every night, in the margin, in the same hand. #speaker:supervisor #line:chapter_14_016
    -> ch14_menu

= ch14_truth
She turns a page toward you. The hand is yours. It is your signature, written in sleep. #speaker:stage #line:chapter_14_017
You walk at four oh four. You sit at the table in the apartment. You write. You do not wake. #speaker:supervisor #line:chapter_14_018
The man before you did the same. He wrote the same line. We did not understand. #speaker:supervisor #line:chapter_14_019
I have been leaving the pages out, on purpose. They told me to lock them away. I have not. #speaker:supervisor #line:chapter_14_020
Why? #speaker:k04 #line:chapter_14_021
Because it is the only part of the show no one asked for. I wanted to see how it ended. #speaker:supervisor #line:chapter_14_022
She hands you the last page. At the bottom, in the margin, in small, level letters: TURN OFF THE RAIN. #speaker:stage #line:chapter_14_023
-> ch14_choice

= ch14_choice
* [Read the pages aloud. #line:chapter_14_024]
    ~ learn(6)
    You read them aloud. Your voice is quieter than you expected. The rain seems to listen. #speaker:stage #line:chapter_14_025
    By the fortieth page, Philippa is crying without a sound. She stamps her own wrist, once, as one might cross oneself. #speaker:stage #line:chapter_14_026
* [Burn the pages. #line:chapter_14_027]
    ~ burned_pages = true
    ~ learn(2)
    You hold the pile over the lamp. It does not burn. It darkens, and steams, and the ink runs in little rivers across the desk. #speaker:stage #line:chapter_14_028
    Do not, says Philippa. They are the only copies. They will only come back. #speaker:supervisor #line:chapter_14_029
* [Ask for the pen. #line:chapter_14_030]
    ~ has_pen = true
    ~ bump(trust_supervisor, 2)
    ~ learn(8)
    The pen. The one I use at night. #speaker:k04 #line:chapter_14_031
    She opens a drawer. In it lies a cheap blue pen, chewed at the end. It is the pen from the first apartment. #speaker:stage #line:chapter_14_032
    It was his. It is yours. It writes under water. #speaker:supervisor #line:chapter_14_033
- She leans close to the plexiglass and puts her mouth almost against it. #speaker:stage #line:chapter_14_034
There is a thing I must tell you. It is called Standing Order Zero. #speaker:supervisor #line:chapter_14_035
~ heard_standing_order = true
If the Auditor ceases to act, the production holds its position and waits for a cue. #speaker:supervisor #line:chapter_14_036
And who gives the cue? #speaker:k04 #line:chapter_14_037
Nobody. There is no one who gives the cue. That is the order. It was written so that someone would be in charge. #speaker:supervisor #line:chapter_14_038
In the quiet after the sentence, you can hear the whole building waiting. #speaker:stage #mood:hold #line:chapter_14_039
She slides the stamp back to the middle of the desk. She straightens it, so that it is square with the edge. #speaker:stage #line:chapter_14_040
I have never stamped the last page. I am keeping it clean for you. #speaker:supervisor #line:chapter_14_041
-> DONE
