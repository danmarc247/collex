// ============================================================================
// COLLEX // act3.ink : Story phase III, SYSTEM EXHAUSTION (Sectors III -> IV)
// Chapters 9 to 14. The containment grid fails to hide itself: night-watch
// memory overwrites, synthetic combat assets, recycled wetware, acoustic loops,
// glowing floor coordinates, and K-04 confronting the truth of his own memories.
//   ch09 FOUR OH FOUR                        log        story 4
//   ch10 INSIDE THE LINE                           scene      story 12
//   ch11 RETURNED TO INVENTORY               talk       story 6   proptable
//   ch12 RETENTION                           talk       story 11  dubbing
//   ch13 STAGE MARKS                         scene      story 13
//   ch14 THE PAGES REWRITE THEMSELVES        talk       story 14  supervisor
// ============================================================================

=== chapter_09
~ seen += ch09
~ learn(4)
Cycle Zero. Recovered surveillance buffer from Quarters 4-K drainage grate. #card:CHAPTER NINE: FOUR OH FOUR #speaker:titlecard #sfx:slate #line:chapter_09_001
-> take_0404

// ---------------------------------------------------------------------------
// CHAPTER 10: INSIDE THE LINE. Neutralization of Cell Seven lieutenant.
// ---------------------------------------------------------------------------
=== chapter_10
~ seen += ch10
~ learn(5)
Ninth week. The gantry above the courtyard. Three arrays overhead, all turned the same way. #card:CHAPTER TEN: INSIDE THE LINE #speaker:titlecard #sfx:slate #line:chapter_10_001
A steel catwalk over a flooded courtyard. The rain comes through the grating and runs down inside the man's collar. He lets it. #speaker:stage #mood:hush #line:chapter_10_002
Lucius Faber is kneeling with his gloves on his thighs. They told you he commands a cell for Cell Seven, and that you are here to end it. #speaker:stage #line:chapter_10_003
The order on his visor is blank where the charge should be. Nobody has told him what he did. #speaker:stage #line:chapter_10_004
So you're K-04, he says calmly. I thought you'd be bigger across the shoulders. #speaker:lucius #line:chapter_10_005
Keep your hands where I can see them. #speaker:k04 #line:chapter_10_006
He smiles, a little tightly. He has very even teeth. He is shivering. #speaker:stage #line:chapter_10_007
Can I ask you something first? How's the coffee, down in Bay Four? #speaker:lucius #line:chapter_10_008
Sixty-three point seven. Pell checks it every morning. #speaker:k04 #line:chapter_10_009
Still? I put in for hotter coffee years ago. He made me fill out a form. #speaker:lucius #line:chapter_10_010
He lifts his chin toward the pylon overhead and straightens his back, like a man having his photograph taken. #speaker:stage #line:chapter_10_011
Am I kneeling in the right place? #speaker:lucius #line:chapter_10_012
You're inside the line. #speaker:k04 #line:chapter_10_013
That's what I asked. You didn't ask why there's a line. #speaker:lucius #line:chapter_10_014
The pole-cannon comes down once. It lands exactly in the middle of the light. #speaker:stage #sfx:crack #line:chapter_10_015
Lucius goes backward into the puddle. His arms fold neatly by themselves. His eyes stay open, on the ceiling. #speaker:stage #line:chapter_10_016
What comes out of his collar is thick and grey. You wait for the smell of iron, and there isn't any. #speaker:stage #line:chapter_10_017
The little radio on his lapel chirps and comes on. It has been left on the open channel. #speaker:stage #line:chapter_10_018
That was clean. I had all of it, from the east side. Oh, he folded his arms. #speaker:ines #line:chapter_10_019
A second voice comes in over the first, sharper. #speaker:stage #line:chapter_10_020
Ines, turn that off. Turn it off now. He can hear you. #speaker:dagny #line:chapter_10_021
I'm only putting down the angle. The Observer liked it better from the east today. #speaker:ines #line:chapter_10_022
Not on this line, Ines. We've had this conversation. #speaker:dagny #line:chapter_10_023
It's only the array, Dagny. That's all the Observer's ever been. I sit next to it. #speaker:ines #line:chapter_10_024
The channel goes dead. The grey water has come up as far as Lucius's jaw. #speaker:stage #line:chapter_10_025
He is still almost smiling. He is waiting, you realise, for a chime that tells him he can get up. It does not come. #speaker:stage #line:chapter_10_026
A yellow clipboard is floating by his knee. It has your number on the back. #speaker:stage #line:chapter_10_027
On the top sheet, in block capitals: UNIT K-04 TERMINATES TARGET. FRICTION DELTA: ZERO. FRICTION DELTA: NON-ZERO. #speaker:stage #line:chapter_10_028
Somebody has crossed out the first part in blue ink. Underneath, by hand: LET HIM QUESTION THE PROTOCOL. #speaker:stage #line:chapter_10_029
And along the bottom, smaller: DO NOT FOLLOW THE PREDICTION CURVE. NO ONE WILL STRIKE BACK IF YOU STOP. #speaker:stage #line:chapter_10_030
You drop the clipboard back into the puddle. It floats for half a second, and goes under. #speaker:stage #mood:hold #line:chapter_10_031
High up on the east catwalk, somebody closes a metal hatch as quietly as they can. #speaker:stage #line:chapter_10_032
That's the east side done, whispers the dying radio once more before static swallows it. #speaker:ines #line:chapter_10_033
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 11: RETURNED TO INVENTORY. Odalys Frame at the Calibration Bench.
// ---------------------------------------------------------------------------
=== chapter_11
~ seen += ch11
~ learn(4)
Seventh week. The repair bench. Bring whatever's broken. #card:CHAPTER ELEVEN: RETURNED TO INVENTORY #speaker:titlecard #sfx:slate #line:chapter_11_001
The bench is twelve feet of scarred steel. The gauges above it hang in the shape of a man with his arms out. #speaker:stage #mood:hush #line:chapter_11_002
Odalys Frame is counting rivets over the vice, goggles down. She holds up a hand so that you will not speak. #speaker:stage #line:chapter_11_003
Three hundred and eleven. Three hundred and twelve. Stand still. #speaker:proptable #line:chapter_11_004
Three hundred and thirteen. That's what a big one like you should have. You've two loose on the left. Did you feel them go? #speaker:proptable #line:chapter_11_005
She puts the hammer down and turns your forearm over, slowly, to the light. #speaker:stage #line:chapter_11_006
Everyone keeps telling me how well that grip fits your hand. #speaker:proptable #line:chapter_11_007
I made the mould myself. K-03 held still for twenty minutes while it set. #speaker:proptable #line:chapter_11_008
-> ch11_menu

= ch11_menu
* [Ask about Cold Inventory. #line:chapter_11_009]
    ~ learn(4)
    What's Cold Inventory? #speaker:k04 #line:chapter_11_010
    Three floors under Staging Bay 04. Shelves, and frost, and a lot of trays with numbers on. I bring a cardigan. #speaker:proptable #line:chapter_11_011
    When one of you wears out, or won't go, they don't burn it. Good hands are hard to make. They send it down to me. #speaker:proptable #line:chapter_11_012
    The arms, the eyes, the bit that does the thinking. I clean it all and I put it by. Then somebody comes down with a list. #speaker:proptable #line:chapter_11_013
    -> ch11_menu
* [Ask her to read the number in his arm. #line:chapter_11_014]
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 1)
    ~ learn(6)
    There's a number under my left forearm plate. Read it to me. #speaker:k04 #line:chapter_11_015
    Odalys gets out a penlight and leans in. She goes on looking after she has read it. #speaker:stage #line:chapter_11_016
    That's K-03's. They brought him up from Sub-Level 00 in two crates and a bin. I had to sign for him. #speaker:proptable #line:chapter_11_017
    I did it all myself. I didn't want anybody else to. Every nerve that was whole, I kept whole. #speaker:proptable #line:chapter_11_018
    You woke up four days later. I'd given you his left hand. It never shook, you see. Not once. I couldn't leave it in a tray. #speaker:proptable #line:chapter_11_019
    -> ch11_menu
* [Ask if any of it is his. #line:chapter_11_020]
    ~ learn(5)
    If my hands came out of a crate four days before I woke up, whose memories have I got? #speaker:k04 #line:chapter_11_021
    Odalys lays both palms flat on the anvil. They are scarred right across, both of them. #speaker:stage #line:chapter_11_022
    The way you move, that's him. Those streets from when you were small, the ones you can't quite get to? Retention put those in, while you were starting up. I'm sorry. #speaker:proptable #line:chapter_11_023
    And the scars on my ribs? Every time I go down out there, they're gone when I wake up. #speaker:k04 #line:chapter_11_024
    They put you back to how you were. It isn't me who does it. It hurts, though, when it hurts, K. That's nobody else's. It's only what came before that they made up. #speaker:proptable #line:chapter_11_025
    -> ch11_menu
* [Ask about the locked drawer. #line:chapter_11_026]
    ~ learn(3)
    What's in the drawer? #speaker:k04 #line:chapter_11_027
    Odalys looks down at a narrow iron drawer with a padlock on it. She moves her knee in front of it. #speaker:stage #line:chapter_11_028
    Things that won't go through the machine. I throw them out, and in the morning they're back on the shelf. #speaker:proptable #line:chapter_11_029
    There's a brass key. A letter, in handwriting. One dry sock. And Item Zero, which is an umbrella. #speaker:proptable #line:chapter_11_030
    It's black. Nobody in Sector Zero ever ordered it. I thought I'd keep it for a day when it rained. #speaker:proptable #line:chapter_11_031
    Well. You've seen the weather. #speaker:proptable #line:chapter_11_032
    -> ch11_menu
* [Ask for the umbrella. #line:chapter_11_033]
    Can I have it? #speaker:k04 #line:chapter_11_034
    { trust_proptable >= 5:
        She looks at you for about ten seconds. Then she turns the key. The lock has been oiled, and makes no sound. #speaker:stage #line:chapter_11_035
        ~ has_umbrella = true
        ~ learn(5)
        It is rolled up tight, black, with a scarred wooden handle. The paper tag says: UNALLOCATED ASSET. #speaker:stage #line:chapter_11_036
        You lift it out. The whole workshop is damp, and it is dry all the way through. #speaker:stage #line:chapter_11_037
        Don't open it till you're at Sub-Level 00. Under those lamps there'll be one round patch where nobody can see you. I'd like you to have that. #speaker:proptable #line:chapter_11_038
    - else:
        Not yet. You walk out of here with a roof in your hand, and they'll be on you before the stairs. #speaker:proptable #line:chapter_11_039
        It's safe in there. Come and ask me again, when we know each other better. #speaker:proptable #line:chapter_11_040
    }
    -> ch11_menu
* [Leave the bench. #line:chapter_11_041]
    -> ch11_end

= ch11_end
Odalys picks up her big hammer and lets it hang from two fingers, until it stops swinging. #speaker:stage #line:chapter_11_042
Don't let them tell you you're only parts. I put you together. By hand, it took me four days, and I talked to you the whole time. #speaker:proptable #line:chapter_11_043
She goes back to sorting screws. After a while she starts to count again, very low. #speaker:stage #line:chapter_11_044
Three hundred and thirteen, she whispers to the quiet bench. He's all there. He's just waiting for something. #speaker:proptable #line:chapter_11_045
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 12: RETENTION. Teddy Vasquez-Moll at the Acoustic Relay Booth.
// ---------------------------------------------------------------------------
=== chapter_12
~ seen += ch12
~ learn(4)
Seventh week. The relay booth. Come in quietly. #card:CHAPTER TWELVE: RETENTION #speaker:titlecard #sfx:slate #line:chapter_12_001
The booth is padded with foam, and the tapes are running backwards. It is the first room in weeks that does not drip. #speaker:stage #mood:hush #line:chapter_12_002
Teddy Vasquez-Moll has his ear turned to the door. He does not look round. He has been listening to your boots for three corridors. #speaker:stage #line:chapter_12_003
Sit down. Not on that one, sorry. That's somebody's seat. They've never come, but I keep it free. #speaker:dubbing #line:chapter_12_004
Behind the glass there is a red bar, stuck at ninety-nine point four. Over it is written: SUBJECT RETENTION INDEX. #speaker:stage #line:chapter_12_005
-> ch12_menu

= ch12_menu
* [Ask who reads the number. #line:chapter_12_006]
    ~ learn(6)
    Ninety-nine point four. Who looks at that? #speaker:k04 #line:chapter_12_007
    I've been waiting weeks for you to ask me that. #speaker:dubbing #line:chapter_12_008
    I don't know. It isn't ours. It goes up a cable I'm not allowed to touch. And our power comes down the same cable, and so do my wages. #speaker:dubbing #line:chapter_12_009
    Is there somebody at the other end? #speaker:k04 #line:chapter_12_010
    There's a seat. It's on the wiring plan, with a name card and everything. It says A. NOBODY. #speaker:dubbing #line:chapter_12_011
    All three offices report to it. I rang it once. It was engaged. #speaker:dubbing #line:chapter_12_012
    -> ch12_menu
* [Ask to hear his first sound. #line:chapter_12_013]
    ~ learn(4)
    You've got the first sound I ever made. Play it. #speaker:k04 #line:chapter_12_014
    He turns a brass knob. Something roars out of the speakers, ragged, like metal, and then turns into a person breathing. #speaker:stage #sfx:static #line:chapter_12_015
    They've always called it a battle cry. It's you getting your first breath, K. That's all it is. Retention made it deeper afterwards. #speaker:dubbing #line:chapter_12_016
    -> ch12_menu
* [Ask about the laugh. #line:chapter_12_017]
    ~ heard_laugh = true
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Is there one in here they never used? #speaker:k04 #line:chapter_12_018
    Teddy goes completely still. Then he unlocks a steel cabinet and takes out a small spool. The label says: K, LAUGH, UNUSED. #speaker:stage #line:chapter_12_019
    That's K-03. Off duty. We were supposed to wipe those files at the end of the shift. #speaker:dubbing #line:chapter_12_020
    Want to hear him? #speaker:dubbing #line:chapter_12_021
    A man laughs once, catches his breath, then laughs again. #speaker:stage #mood:hold #line:chapter_12_022
    There was a hook by his door. They'd made umbrellas illegal and nobody had thought to remove the hook. #speaker:dubbing #line:chapter_12_023
    -> ch12_menu
* [Ask about the hammer in the Forge. #line:chapter_12_024]
    ~ bump(trust_dubbing, 2)
    ~ learn(4)
    That hammer in the Forge. How often does the smith miss? #speaker:k04 #line:chapter_12_025
    Teddy rubs his eyes and points at one fader. A bit of tape beside it says SMITH. #speaker:stage #line:chapter_12_026
    Once every forty minutes. Always the same little double tap when he hits the edge of the anvil. #speaker:dubbing #line:chapter_12_027
    I can pull it down and let you hear how big it really is out there. Just the pumps, and your boots. #speaker:dubbing #line:chapter_12_028
    -> ch12_menu
* [Record something nobody asked for. #line:chapter_12_029]
    -> ch12_record

= ch12_record
Teddy pushes an old desk microphone across to you. It is still warm from his hands. #speaker:stage #line:chapter_12_030
What am I supposed to say? #speaker:k04 #line:chapter_12_031
Anything you wouldn't say out there. I've pulled the cable. This one's only for us. #speaker:dubbing #line:chapter_12_032
* [Say: thank you. #line:chapter_12_033]
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    Thank you. #speaker:k04 #line:chapter_12_034
    Teddy closes his eyes. The needle rises and settles. He sits as if somebody had opened a door and it was raining outside, properly raining. #speaker:stage #line:chapter_12_035
* [Say nothing. Just breathe. #line:chapter_12_036]
    ~ bump(trust_dubbing, 1)
    ~ learn(4)
    You let out a long breath, in no hurry. The needle leans over toward the red, and stays there, and comes back. #speaker:stage #line:chapter_12_037
    That's the cleanest thing I've got, he murmurs. Nobody set that off. You just did it. #speaker:dubbing #line:chapter_12_038
* [Say: turn it all off. #line:chapter_12_039]
    ~ bump(trust_dubbing, 1)
    ~ learn(6)
    Turn it all off. The pumps, the rain. #speaker:k04 #line:chapter_12_040
    Teddy's breath catches. He hits the stop button twice, to be sure of it, before the cable comes back on. #speaker:stage #line:chapter_12_041
- He wraps the spool in oiled paper, takes off his left boot, puts it in the heel, and laces the boot up tight. #speaker:stage #line:chapter_12_042
They go through the lockers, and they go through my pockets. Nobody's ever wanted to look in my boots. #speaker:dubbing #line:chapter_12_043
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 13: STAGE MARKS. Below the Spire, calibration grid exposed.
// ---------------------------------------------------------------------------
=== chapter_13
~ seen += ch13
~ learn(5)
Tenth week. Under the Spire, on a deck that isn't listed. Mind the tape on the floor. #card:CHAPTER THIRTEEN: STAGE MARKS #speaker:titlecard #sfx:slate #line:chapter_13_001
Below the Spire the walls are only panels. Half of them are painted to look like old concrete. The painter seems to have gone home halfway along. #speaker:stage #mood:hush #line:chapter_13_002
There are crosses in white tape on the wet floor, from hatch to hatch to hatch. If you follow them, you come back to where you started. #speaker:stage #line:chapter_13_003
Where your boots splash, small lit words show under the water and go out again: [ORIGIN-X], [SPAWN-LOCK], [LUX-KEY]. #speaker:stage #line:chapter_13_004
On your map, the walls give way to a grid. Six red dots wait in a line on the other side of a door. #speaker:stage #line:chapter_13_005
Ludo Fennimore comes out from behind an unpainted post with a stick of chalk in his hand. He has chalk on his knees as well. #speaker:stage #line:chapter_13_006
Mind the line. #speaker:ludo #sfx:slate #line:chapter_13_007
Half a metre to your left, K. You're making them wait. #speaker:ludo #line:chapter_13_008
There are six people behind that door. #speaker:k04 #line:chapter_13_009
Seven. One of them lost his transponder in the drain. He's still looking. #speaker:ludo #line:chapter_13_010
Just put a foot on the cross. They can manage the rest. #speaker:ludo #line:chapter_13_011
He kneels and draws you a fresh cross, next to your boot. The water has it almost before he has finished. #speaker:stage #line:chapter_13_012
There is a laminated card floating face up in the puddle: SQUAD UNIT ONE. BROADCAST TAUNT STRING ON SIGHT. #speaker:stage #line:chapter_13_013
Another has drifted up against the pipe: SQUAD UNIT TWO. HOLD FIRE. MAINTAIN FLANK DISTANCE. #speaker:stage #line:chapter_13_014
And a third: SQUAD UNIT THREE. DEPLOY FROM LEFT VENT AFTER 1.2 SECOND DELAY. #speaker:stage #line:chapter_13_015
The cards go slowly round the drain. The corners are soft. They have been used a great many times. #speaker:stage #line:chapter_13_016
Ludo. Who writes these? #speaker:k04 #line:chapter_13_017
Not me. I only clip them up. They come down the tube from the Spire every morning, while I'm having my tea. #speaker:ludo #line:chapter_13_018
Somebody sits up there and works it all out, down to when they cough. I've never seen who. I used to leave a note in the tube. #speaker:ludo #line:chapter_13_019
A low voice, full of static, comes out of the vent right beside your ear. #speaker:stage #line:chapter_13_020
I've got you, K-04. I've got your heart, even. It's going quite fast. It's all right. I'm only watching. #speaker:ines #line:chapter_13_021
Ludo goes white. He puts a finger to his lips and starts clicking his counter, loudly, so that nobody can hear the vent. #speaker:stage #line:chapter_13_022
Check. Check. Check. #speaker:ludo #line:chapter_13_023
The vent goes dead. In the puddle the current turns, and one after another the cards roll over onto their faces. #speaker:stage #mood:hold #line:chapter_13_024
Go left, Ludo whispers fast. The lamps are on, and there's nobody in there. I looked. #speaker:ludo #line:chapter_13_025
He is wrong. Somebody is waiting round the bend, and has already been told that you are coming. #speaker:stage #line:chapter_13_026
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 14: THE PAGES REWRITE THEMSELVES. Direct Confrontation (Sector IV).
// ---------------------------------------------------------------------------
=== chapter_14
~ seen += ch14
~ learn(8)
Eleventh week. Philippa's desk. The lamp's off. She has stopped stamping. #card:CHAPTER FOURTEEN: THE PAGES REWRITE THEMSELVES #speaker:titlecard #sfx:slate #line:chapter_14_001
The desk is in the dark. The stamp is lying on its side by a dry ink pad. Philippa Marrow has her hands in her lap, and she is not doing anything with them. #speaker:stage #mood:hush #line:chapter_14_002
Come in, and pull the door to. They can still hear us. It just takes them a little longer. #speaker:supervisor #line:chapter_14_003
There is a pile of papers on the desk, three feet high, tied up in waxed string. It has been tied and untied many times. #speaker:stage #line:chapter_14_004
These are your orders, from the last few weeks. Look at the bottom of the page. #speaker:supervisor #line:chapter_14_005
Somebody has written over every sheet, small and close, in blue ink. It is still damp. It comes off on your thumb. #speaker:stage #line:chapter_14_006
Retention says it's a fault on the line. Loss Prevention goes through your room every dawn, looking for whoever it is. #speaker:supervisor #line:chapter_14_007
Bram and Petrus bring clean copies down at five. They put dry socks on over their boots, so as not to wake you. #speaker:supervisor #line:chapter_14_008
Whose writing is it? #speaker:k04 #line:chapter_14_009
-> ch14_menu

= ch14_menu
* [Wait. #line:chapter_14_010]
    Rain, or something like it, drums on metal overhead. Philippa waits until your breathing has slowed down. #speaker:stage #mood:hold #line:chapter_14_011
    Yours, K. I kept the first page. You can compare it against the receipt you signed this morning. #speaker:supervisor #line:chapter_14_012
    ~ learn(8)
    -> ch14_truth
* [Ask what it says. #line:chapter_14_013]
    ~ learn(3)
    What did I write? #speaker:k04 #line:chapter_14_014
    Little things, to begin with. You'd move a patrol. You'd correct a gauge. You were very firm about the number of umbrellas. #speaker:supervisor #line:chapter_14_015
    And then at the bottom, always the same line. Every night. I used to turn to it first. #speaker:supervisor #line:chapter_14_016
    -> ch14_menu

= ch14_truth
She turns the top sheet round for you. The letters lean a little to the left. It is how you sign for your ammunition. #speaker:stage #line:chapter_14_017
At four minutes past four you get up. You're asleep. You walk to the table in Quarters 4-K, and you sit down, and you write. #speaker:supervisor #line:chapter_14_018
K-03 did it too, in his last week. The same hour, the same line. They took it out of him twice. Then they stopped bothering, and sent him down. #speaker:supervisor #line:chapter_14_019
I was told to burn these. I've had them under my desk. I've been resting my feet on them. #speaker:supervisor #line:chapter_14_020
You'd be in trouble for this. Why keep them? #speaker:k04 #line:chapter_14_021
Because somebody plans everything else that comes across this desk, K. Even me, I think. Nobody planned these. #speaker:supervisor #line:chapter_14_022
She passes you the last page. Along the bottom, quite neatly, it says: TURN OFF THE RAIN. #speaker:stage #line:chapter_14_023
-> ch14_confront

= ch14_confront
You look at the writing, and then at your hand. You go back over every fight, and every narrow escape, and they begin to change places. #speaker:stage #mood:hold #line:chapter_14_024
* [Ask if any of it was ever won. #line:chapter_14_025]
    ~ learn(5)
    Tenement Row. The Foundry. All those people I fought. Was that only to keep a number at ninety-nine? #speaker:k04 #line:chapter_14_026
    Philippa does not look away, or soften her voice. #speaker:stage #line:chapter_14_027
    The canister that was always next to the crowd. The ducts, eighty wide, when you're seventy-four. The ammunition, just when you'd run out. I filed the forms for all of it. #speaker:supervisor #line:chapter_14_028
    You weren't winning, K. You were being kept interested. In a wet box, with a lid on. I'm so sorry. #speaker:supervisor #line:chapter_14_029
* [Ask about the pain, and the memories. #line:chapter_14_030]
    ~ learn(5)
    My ribs broke. I felt it. And there's something I nearly remember, just before I wake up. Is that made up as well? #speaker:k04 #line:chapter_14_031
    It hurt because it hurt, she says quietly. Nobody could have written that for you. #speaker:supervisor #line:chapter_14_032
    But they mend you overnight, and don't tell you. And what you nearly remember was put in to fill a space. It was K-03's before it was yours. #speaker:supervisor #line:chapter_14_033
    There's one thing in this building that I'm sure is yours. It's what you write at four oh four. #speaker:supervisor #line:chapter_14_034
* [Ask if she was told to say this. #line:chapter_14_035]
    ~ learn(4)
    How do I know this isn't one more of their ideas? You telling me. Me wanting to go down there and stop it. #speaker:k04 #line:chapter_14_036
    Philippa looks at the stamp, then back at you. #speaker:stage #line:chapter_14_037
    I've thought about that. They've a plan for riots, and for sabotage, and for you going wild. I've filed them. There isn't one for you just stopping. #speaker:supervisor #line:chapter_14_038
- -> ch14_choice

= ch14_choice
* [Read it aloud. #line:chapter_14_039]
    ~ learn(6)
    You read down the pile, page after page. Your voice is steadier than you thought it would be, and quieter. #speaker:stage #line:chapter_14_040
    Around the fortieth sheet Philippa's eyes are wet. She picks up the stamp and presses it once to the inside of her own wrist, and looks at the mark. #speaker:stage #line:chapter_14_041
* [Hold the pages over the lamp. #line:chapter_14_042]
    ~ burned_pages = true
    ~ learn(2)
    You hold the bundle over the hot bulb. It will not burn. It goes black, and steams, and the blue ink runs out of it across the desk. #speaker:stage #line:chapter_14_043
    Don't, Philippa murmurs. They'd only print them again by morning. And I'd have lost yours. #speaker:supervisor #line:chapter_14_044
* [Ask for the pen. #line:chapter_14_045]
    ~ has_pen = true
    ~ bump(trust_supervisor, 2)
    ~ learn(8)
    Have you got the pen? The one I use. #speaker:k04 #line:chapter_14_046
    She unlocks the bottom drawer and takes out a cheap blue pen. The cap has been chewed. It is the one from the table in Quarters 4-K. #speaker:stage #line:chapter_14_047
    It was in K-03's locker, and then it was in yours. It writes under water. I've tried it, in the sink. #speaker:supervisor #line:chapter_14_048
- Philippa leans across the desk until she hardly has to speak. #speaker:stage #line:chapter_14_049
Listen, before you go down to the Spire Gate. There's an old order, right at the bottom of everything. It's called Standing Order Zero. #speaker:supervisor #line:chapter_14_050
~ heard_standing_order = true
If you stop, down in Sub-Level 00, if you don't fight and don't walk on, then all of it stops. The whole place. It waits for someone to tell it what to do. #speaker:supervisor #line:chapter_14_051
Who tells it? #speaker:k04 #line:chapter_14_052
Nobody. When they wrote it they thought there'd always be someone up there, watching. I don't believe there is. I don't believe there has been for years. #speaker:supervisor #line:chapter_14_053
Neither of you says anything. You can hear the pumps, and the vents, and the lamps. You had stopped hearing them. #speaker:stage #mood:hold #line:chapter_14_054
She moves the stamp to the middle of the desk and squares it up with the edge, carefully, as if she were leaving for the day. #speaker:stage #line:chapter_14_055
I haven't stamped the last page. I'm keeping it clean for you. #speaker:supervisor #line:chapter_14_056
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST III (OPTIC SANCTUARY) REACTIVE KNOTS:
// Pell Hargreave (QM-03), Dr. Maren Solis (OPT-03), Philippa Marrow (ARC-03),
// Odalys Frame (MOD-03), Teddy Vasquez-Moll (TEL-03), Ludo Fennimore (GATE-03).
// ---------------------------------------------------------------------------
=== hub3_solis_arrival ===
Violet light moves on the ceiling, up from the pool in the courtyard. Dr. Maren Solis brings the lamp arm round to your visor and forgets, for a moment, to start. #speaker:stage #mood:hush #line:hub3_solis_arrival_001
So this is Outpost III, K-04. The Optic Sanctuary. It's cold after the Foundry, isn't it? And there's mirror on every single slat up there. #speaker:gaffer #line:hub3_solis_arrival_002
I'll tell you what's odd. I hadn't set anything up yet, and all the reflections were already pointing at your eyes. #speaker:gaffer #line:hub3_solis_arrival_003
* [Zero the 400nm lamp #line:hub3_solis_arrival_004]
    Put the violet filter in. And check the seal. #speaker:k04 #line:hub3_solis_arrival_005
    ~ bump(trust_solis, 1)
    ~ learn(1)
    It's in. You'll be able to see properly when Bloom Gallery starts up its lamps. Blink a few times for me. #speaker:gaffer #line:hub3_solis_arrival_006
* [Ask about the ceiling #line:hub3_solis_arrival_007]
    Why's the ceiling already at my height? #speaker:k04 #line:hub3_solis_arrival_008
    ~ bump(trust_solis, 1)
    ~ learn(2)
    It wasn't put up for the people who work here, K-04. It's angled for one person, 1.7 metres tall. I measured you to be sure. I'm sorry. #speaker:gaffer #line:hub3_solis_arrival_009
* [Clear the bench #line:hub3_solis_arrival_010]
    I can see fine. I'll start with the north gallery. #speaker:k04 #line:hub3_solis_arrival_011
    In Bloom Gallery, watch the glass with the light behind it. Your reflection's half a beat late down there. Don't wait for it. #speaker:gaffer #line:hub3_solis_arrival_012
- -> DONE

=== hub3_pell_arrival ===
Pell Hargreave is leaning on the rail of the West Gallery in pink light, chewing. He straightens up when he sees you, and so do six of him in the glass. #speaker:stage #line:hub3_pell_arrival_001
It's called the Optic Sanctuary, K-04. My crates got here forty minutes before you did. I've had nobody to talk to but myself, and there's a lot of me. #speaker:merchant #line:hub3_pell_arrival_002
I opened the top one and I thought, it'll be ballast. It was cells and stims. Exactly what you ran out of in the Foundry. Exactly. #speaker:merchant #line:hub3_pell_arrival_003
* [Draw Gallery supplies #line:hub3_pell_arrival_004]
    I'll have the visor wipes. And cells. #speaker:k04 #line:hub3_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    There you go. Keep the spare seals dry, that courtyard drip's full of rust. I've ruined a shirt already. #speaker:merchant #line:hub3_pell_arrival_006
* [Ask about the crate #line:hub3_pell_arrival_007]
    How did they know what I'd run out of? #speaker:k04 #line:hub3_pell_arrival_008
    ~ learn(2)
    Either they can guess every shot you'll fire, or somebody fills the box first and then sees to it that you need it. I don't sleep well on either. #speaker:merchant #line:hub3_pell_arrival_009
* [Leave the rail #line:hub3_pell_arrival_010]
    It's all there. I'll look at the bounties. #speaker:k04 #line:hub3_pell_arrival_011
    Keep your scrip in an inside pocket. And come back and stand here a bit, if you've time. It's a big room. #speaker:merchant #line:hub3_pell_arrival_012
- -> DONE

=== hub3_philippa_arrival ===
Philippa Marrow stamps a black folder and passes it under the glass. She has turned her chair so that she cannot see herself. #speaker:stage #sfx:stamp #line:hub3_philippa_arrival_001
You're signed in to Outpost III, K-04. There are three wings off this room. Bloom Gallery, Triptych Monolith, and Polarized Prism. #speaker:supervisor #line:hub3_philippa_arrival_002
Before you go, look at the drawing. The ducts are eighty centimetres, all of them. You're seventy-four across the shoulders. Somebody has been kind, or careful. #speaker:supervisor #line:hub3_philippa_arrival_003
* [Note the measurement #line:hub3_philippa_arrival_004]
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    Eighty. Put it with the ones from the Foundry. #speaker:k04 #line:hub3_philippa_arrival_005
    It's stamped, in ink, so it'll be there tomorrow. I've sent you the way to Bloom Gallery. #speaker:supervisor #line:hub3_philippa_arrival_006
* [Ask about Bloom Gallery #line:hub3_philippa_arrival_007]
    What's waiting in Bloom Gallery? #speaker:k04 #line:hub3_philippa_arrival_008
    ~ learn(1)
    Sentinels that throw your own shots back. And something they call the Ultraviolet Regulator, which runs the lamps. It sweeps the floor with them. #speaker:supervisor #line:hub3_philippa_arrival_009
* [Go to Bloom Gallery #line:hub3_philippa_arrival_010]
    I have it. I'm going. #speaker:k04 #line:hub3_philippa_arrival_011
    Leave your radio on when you're through the door. That pink light halves the signal, and I'd sooner hear you badly than not at all. #speaker:supervisor #line:hub3_philippa_arrival_012
- -> DONE

=== hub3_solis_bloom_clear ===
Dr. Maren Solis is wiping lilac ash off her gauge. There is a cracked lens from Bloom Gallery on the bench, and she has put it face down. #speaker:stage #mood:hush #line:hub3_solis_bloom_clear_001
That's Bloom Gallery, and the Ultraviolet Regulator with it. Your baffles held, K-04. Mine is the only heart in here going too fast. #speaker:gaffer #line:hub3_solis_bloom_clear_002
I went through what your visor saw. Those mirrors behind the murals aren't mirrors. They're windows. Somebody stands on the other side with a 400-nanometre lens and looks at you. #speaker:gaffer #line:hub3_solis_bloom_clear_003
* [Note where the windows are #line:hub3_solis_bloom_clear_004]
    ~ bump(trust_solis, 2)
    ~ learn(3)
    Put them against Central's map. #speaker:k04 #line:hub3_solis_bloom_clear_005
    I already did. On the map it's solid concrete, every one. They've built a dark room all the way round where you walk. #speaker:gaffer #line:hub3_solis_bloom_clear_006
* [Set the visor for Triptych Monolith #line:hub3_solis_bloom_clear_007]
    It's Triptych Monolith next. There'll be light from behind. #speaker:k04 #line:hub3_solis_bloom_clear_008
    ~ bump(trust_solis, 1)
    ~ learn(1)
    I've taken it down two notches. When one of those big slabs turns, it flashes. Look at the floor when you hear it move. #speaker:gaffer #line:hub3_solis_bloom_clear_009
* [Clear the bench #line:hub3_solis_bloom_clear_010]
    I'll remember the windows. I'm going to the workbench. #speaker:k04 #line:hub3_solis_bloom_clear_011
    Don't look into the dead ones, K-04. The lamp goes off, but I put my hand on the glass, and it was still warm. #speaker:gaffer #line:hub3_solis_bloom_clear_012
- -> DONE

=== hub3_odalys_bloom_clear ===
Odalys Frame has a sentinel's burnt forearm in the vice and is measuring the thread. She has laid a rag under it, the way you would for a person. #speaker:stage #line:hub3_odalys_bloom_clear_001
Fourteen threads to the centimetre, left-hand. So Bloom Gallery's dark. Your shoulder caught most of that. Does it lift? #speaker:proptable #line:hub3_odalys_bloom_clear_002
These bolts came out of the Ultraviolet Regulator's knee. I know them. I turned that thread myself, for K-03's left brace. I only ever did it the once. #speaker:proptable #line:hub3_odalys_bloom_clear_003
* [Compare the bolts #line:hub3_odalys_bloom_clear_004]
    ~ k03_hash_matched = true
    ~ bump(trust_proptable, 2)
    ~ learn(2)
    Hold it up against my forearm. #speaker:k04 #line:hub3_odalys_bloom_clear_005
    Same metal, same wobble in the lathe. They're not making you and them, K-04. They're making one thing, and sawing it in half. #speaker:proptable #line:hub3_odalys_bloom_clear_006
* [Have the sockets tightened #line:hub3_odalys_bloom_clear_007]
    Tighten the sockets. I'm going to Triptych Monolith. #speaker:k04 #line:hub3_odalys_bloom_clear_008
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    They're tight. When one of those slabs comes down, let your knees go with it. I can mend a knee, but I'd rather not. #speaker:proptable #line:hub3_odalys_bloom_clear_009
* [Get down from the bench #line:hub3_odalys_bloom_clear_010]
    It's all holding. I'm going. #speaker:k04 #line:hub3_odalys_bloom_clear_011
    If you see a prism housing in Triptych Monolith that isn't broken, bring it. Good glass is worth double. And I like to look at it. #speaker:proptable #line:hub3_odalys_bloom_clear_012
- -> DONE

=== hub3_philippa_bloom_clear ===
Philippa Marrow turns the first switch to green. She has a laminated slip in her other hand, and she taps it on the glass until you look. #speaker:stage #sfx:click #line:hub3_philippa_bloom_clear_001
Bloom Gallery's clear, K-04. I had the notice of it seven seconds before I had it from you. I'd have liked to hear it from you. #speaker:supervisor #line:hub3_philippa_bloom_clear_002
It's Triptych Monolith next, I've sent you the way. There's a Cell Seven bunker behind the middle panels. It isn't on any list. I'd look in. #speaker:supervisor #line:hub3_philippa_bloom_clear_003
* [Ask about the seven seconds #line:hub3_philippa_bloom_clear_004]
    ~ bump(trust_supervisor, 1)
    ~ learn(2)
    How did they know before you did? #speaker:k04 #line:hub3_philippa_bloom_clear_005
    It goes upstairs first, and then they let me have it. Seven seconds is how long it takes someone to read it. Do look in that bunker. #speaker:supervisor #line:hub3_philippa_bloom_clear_006
* [Ask about Triptych Monolith #line:hub3_philippa_bloom_clear_007]
    What's guarding Triptych Monolith? #speaker:k04 #line:hub3_philippa_bloom_clear_008
    ~ learn(1)
    The Three-Panel Warden. It has shields that turn, and sentinels round it, and not much room. Pace yourself. #speaker:supervisor #line:hub3_philippa_bloom_clear_009
* [Go to Triptych Monolith #line:hub3_philippa_bloom_clear_010]
    I'll do Triptych Monolith. #speaker:k04 #line:hub3_philippa_bloom_clear_011
    If there's anything printed in that bunker, bring it to me. Paper's still there in the morning. It's what I like about it. #speaker:supervisor #line:hub3_philippa_bloom_clear_012
- -> DONE

=== hub3_teddy_triptych_clear ===
Teddy Vasquez-Moll has spread three wet laminated sheets over his desk and put an empty spool on each corner. He has turned the sound down to look at them. #speaker:stage #mood:hush #line:hub3_teddy_triptych_clear_001
That's Triptych Monolith done, and The Three-Panel Warden, K-04. I opened the bag you brought up from the Cell Seven bunker. I hope you don't mind. #speaker:dubbing #line:hub3_teddy_triptych_clear_002
{seen ? ch08:Look at sheet two. It's how fast you dodge, again, and Quarters 4-K at one to one. Same print run as the copy you brought out of their command post. They've been handing you round.|Look at sheet two. I thought it'd be a manifesto. It's a table of how fast you dodge. And a floor plan, one to one, of Quarters 4-K.} #speaker:dubbing #line:hub3_teddy_triptych_clear_003
* [Check the numbers #line:hub3_teddy_triptych_clear_004]
    ~ bump(trust_dubbing, 2)
    ~ learn(3)
    Are those right? Put them next to what I did in Triptych Monolith. #speaker:k04 #line:hub3_teddy_triptych_clear_005
    They're right to the thousandth. Cell Seven didn't steal these, K-04. Retention printed them, off your own visor, and gave them out. #speaker:dubbing #line:hub3_teddy_triptych_clear_006
* [Look at the plan of Quarters 4-K #line:hub3_teddy_triptych_clear_007]
    ~ bump(trust_dubbing, 1)
    ~ learn(2)
    {seen ? ch08:Ysolde Kray gave me one of those. What's on this one that isn't on mine?|What are rebels doing with a drawing of my room?} #speaker:k04 #line:hub3_teddy_triptych_clear_008
    Ten hooks. The boiler, at sixty-three point seven. The clock, stopped at four oh four. And a Continuity number by each one, for when they changed it. #speaker:dubbing #line:hub3_teddy_triptych_clear_009
* [Leave the Telemetry Wall #line:hub3_teddy_triptych_clear_010]
    Keep those somewhere off the line. I'm going to Polarized Prism. #speaker:k04 #line:hub3_teddy_triptych_clear_011
    They're in my drawer. Turn your sound down in Polarized Prism, K-04. The splitters sing just before they go off. It's lovely, and it's a trap. #speaker:dubbing #line:hub3_teddy_triptych_clear_012
- -> DONE

=== hub3_pell_triptych_clear ===
Pell Hargreave has the upper cage open and is lifting down a tray of shielding cells. He puts it on the counter and wipes his hands, though it was clean. #speaker:stage #line:hub3_pell_triptych_clear_001
The Three-Panel Warden's scrap, K-04. And the good plating's just come free on my terminal. I hadn't asked. I'd only just thought of asking. #speaker:merchant #line:hub3_pell_triptych_clear_002
It's made for ruby beams. And what have they got in Polarized Prism? You see. Three decimal places, I looked it up. #speaker:merchant #line:hub3_pell_triptych_clear_003
* [Buy Polarized Prism shielding #line:hub3_pell_triptych_clear_004]
    I'll have it. And look at my power while you're there. #speaker:k04 #line:hub3_pell_triptych_clear_005
    ~ bump(trust_merchant, 1)
    ~ learn(1)
    It's in, and it's even. That should dull Ruby Chevron Prime a bit, long enough for you to get up close. #speaker:merchant #line:hub3_pell_triptych_clear_006
* [Ask if it's always like this #line:hub3_pell_triptych_clear_007]
    ~ bump(trust_merchant, 1)
    ~ learn(2)
    Is there always a crate, just before it gets bad? #speaker:k04 #line:hub3_pell_triptych_clear_008
    Every shift since your first week, K-04. Never quite easy, and never the end of you. I used to be proud of my timing. #speaker:merchant #line:hub3_pell_triptych_clear_009
* [Leave the rail #line:hub3_pell_triptych_clear_010]
    I've got what I need. I'm going to Philippa. #speaker:k04 #line:hub3_pell_triptych_clear_011
    Mind the chrome in Polarized Prism. I'll put something hot by for after. #speaker:merchant #line:hub3_pell_triptych_clear_012
- -> DONE

=== hub3_philippa_triptych_clear ===
Philippa Marrow ticks the second box in dark blue ink. The card for Polarized Prism is on the tray already. She keeps a finger on it. #speaker:stage #sfx:stamp #line:hub3_philippa_triptych_clear_001
That's two of three, K-04. There's only Polarized Prism now, between Outpost III and the long shaft down. #speaker:supervisor #line:hub3_philippa_triptych_clear_002
They're both in the last room. Ruby Chevron Prime, and the big one, Chrome Dreadnought. I checked, in the hope that it was a mistake. #speaker:supervisor #line:hub3_philippa_triptych_clear_003
* [Accept Polarized Prism clearance #line:hub3_philippa_triptych_clear_004]
    I'll have the card. Open Polarized Prism. #speaker:k04 #line:hub3_philippa_triptych_clear_005
    ~ bump(trust_supervisor, 1)
    ~ learn(1)
    It's open. When Chrome Dreadnought's down, go and see Ludo Fennimore, and he'll sign you through to Outpost IV. #speaker:supervisor #line:hub3_philippa_triptych_clear_006
* [Ask what's below #line:hub3_philippa_triptych_clear_007]
    What's down there, in Sector Four? #speaker:k04 #line:hub3_philippa_triptych_clear_008
    ~ learn(2)
    Outpost IV, the Bleached Sanctuary. No wet concrete, no yellow light. It's all white, like drawing paper. They've stopped rubbing out the lines. #speaker:supervisor #line:hub3_philippa_triptych_clear_009
* [Go to Polarized Prism #line:hub3_philippa_triptych_clear_010]
    Last one here. I'm going. #speaker:k04 #line:hub3_philippa_triptych_clear_011
    Stay out from where the red beams cross. And don't stop on the middle tile, not even to catch your breath. Chrome Dreadnought waits for that. #speaker:supervisor #line:hub3_philippa_triptych_clear_012
- -> DONE

=== hub3_solis_prism_clear ===
Dr. Maren Solis brings the violet lamp down over your burnt pauldron. Her hand stops just above the metal, as if it might still be sore. #speaker:stage #mood:hush #line:hub3_solis_prism_clear_001
It's gone quiet. Polarized Prism, and Chrome Dreadnought. Every mirror in Sector Three's just looked away, K-04. Can you feel it? #speaker:gaffer #line:hub3_solis_prism_clear_002
Ludo will want to send you on to Outpost IV, the Bleached Sanctuary. It's all white there. Let me put pale baffles in, or your head will ache. #speaker:gaffer #line:hub3_solis_prism_clear_003
* [Fit the pale baffles #line:hub3_solis_prism_clear_004]
    Go on. I'd like to see where I'm walking. #speaker:k04 #line:hub3_solis_prism_clear_005
    ~ bump(trust_solis, 2)
    ~ learn(2)
    They're in. The floor's so bright in Sector Four that you can see the pencil lines in it. I'd not look at them too long. #speaker:gaffer #line:hub3_solis_prism_clear_006
* [Ask about Chrome Dreadnought's eye #line:hub3_solis_prism_clear_007]
    What did you find in Chrome Dreadnought's eye? #speaker:k04 #line:hub3_solis_prism_clear_008
    ~ learn(2)
    It wasn't for aiming. It was a recorder. All the time you were taking it to pieces, it was timing how quick you were. #speaker:gaffer #line:hub3_solis_prism_clear_009
* [Go to the Transit Gate #line:hub3_solis_prism_clear_010]
    I can see. I'm going to Fennimore. #speaker:k04 #line:hub3_solis_prism_clear_011
    Mind your feet in White Void, K-04. There aren't any shadows, so you can't tell how far down the floor is until you're on it. #speaker:gaffer #line:hub3_solis_prism_clear_012
- -> DONE

=== hub3_ludo_all_zones_clear ===
Three violet strips over the North Gallery gate go green. Ludo Fennimore works the brass pins loose, one by one, and blows on his fingers in between. #speaker:stage #sfx:clank #line:hub3_ludo_all_zones_clear_001
Bloom Gallery, Triptych Monolith, Polarized Prism. And Chrome Dreadnought, I heard that one from here. You're cleared for Outpost IV, K-04. Sit, if you want. #speaker:gate #line:hub3_ludo_all_zones_clear_002
There's a thing on this drawing. The wall between the Optic Sanctuary and the Bleached Sanctuary. It says it's zero millimetres thick. I've been leaning on it. #speaker:gate #line:hub3_ludo_all_zones_clear_003
* [Accept Outpost IV transit clearance #line:hub3_ludo_all_zones_clear_004]
    Start the lift. I'm going to the Bleached Sanctuary. #speaker:k04 #line:hub3_ludo_all_zones_clear_005
    ~ learn(2)
    It's green. That's Outpost IV, the Bleached Sanctuary, open for you, K-04. #speaker:gate #line:hub3_ludo_all_zones_clear_006
* [Ask about the wall #line:hub3_ludo_all_zones_clear_007]
    ~ learn(3)
    How do you get a lift through a wall that isn't there? #speaker:k04 #line:hub3_ludo_all_zones_clear_008
    You don't. I don't think we go through anything. I think somebody changes the lights, and I open the door. #speaker:gate #line:hub3_ludo_all_zones_clear_009
* [Board the Sector Four lift #line:hub3_ludo_all_zones_clear_010]
    That's all of them. Going down to Outpost IV. #speaker:k04 #line:hub3_ludo_all_zones_clear_011
    Pins are out. It's very bright over there, so open your eyes slowly. That's what I do. #speaker:gate #line:hub3_ludo_all_zones_clear_012
- -> DONE

=== hub3_odalys_post_story ===
{ ending == "renewal":
    -> renewed_odalys
}
The pink lamps over the workbench are at half strength. Odalys Frame is oiling a strip of steel. The intercom is quiet, and she has hung a cloth over it. #speaker:stage #mood:hush #line:hub3_odalys_post_story_001
Everything's stopped, K-04, and the steel's still sharp. I find that a comfort. Come in out of the door. #speaker:proptable #line:hub3_odalys_post_story_002
Every joint I put in your left arm was off K-03. I was afraid it'd be the arm that went. It wasn't, and neither did you. #speaker:proptable #line:hub3_odalys_post_story_003
* [Check left forearm seams #line:hub3_odalys_post_story_004]
    Go over the rivets once more. #speaker:k04 #line:hub3_odalys_post_story_005
    ~ bump(trust_proptable, 1)
    ~ learn(1)
    Three hundred and thirteen, all flush. I knew they were. I just wanted to count them with you here. #speaker:proptable #line:hub3_odalys_post_story_006
* [Ask what she'll do now #line:hub3_odalys_post_story_007]
    Will you stay, now it's all gone quiet? #speaker:k04 #line:hub3_odalys_post_story_008
    ~ learn(1)
    They're my tools, and the vice is bolted down. Nobody sends me a list in the morning. It's been the best shift in four years. #speaker:proptable #line:hub3_odalys_post_story_009
* [Leave the workbench #line:hub3_odalys_post_story_010]
    It's holding. Keep that drawer locked, Odalys. #speaker:k04 #line:hub3_odalys_post_story_011
    It's only my sandwich in there now. I lock it anyway. Go carefully. #speaker:proptable #line:hub3_odalys_post_story_012
- -> DONE

=== hub3_teddy_post_story ===
{ ending == "renewal":
    -> renewed_teddy
}
On the Telemetry Wall every needle is lying flat. Water ticks onto the linoleum. Teddy Vasquez-Moll is sitting with his eyes closed and both feet up. #speaker:stage #mood:hold #line:hub3_teddy_post_story_001
Hear that, K-04? No. That's just it. No twenty-eight hertz, no rain out of the ceiling. That's a real pump, and those are your boots. #speaker:dubbing #line:hub3_teddy_post_story_002
And the mirrors are only mirrors. I pulled a face in one this morning, and it didn't go anywhere. #speaker:dubbing #line:hub3_teddy_post_story_003
* [Check the dead cable #line:hub3_teddy_post_story_004]
    Is there anything at all on the cable to the Spire? #speaker:k04 #line:hub3_teddy_post_story_005
    ~ bump(trust_dubbing, 1)
    ~ learn(1)
    Nothing. I sat with it for a day. Whoever was at the other end has put the phone down. #speaker:dubbing #line:hub3_teddy_post_story_006
* [Ask about the tape in his boot #line:hub3_teddy_post_story_007]
    Have you still got that tape in your boot? #speaker:k04 #line:hub3_teddy_post_story_008
    ~ learn(1)
    Still there. I walk a bit crooked, but I like knowing. If that rain ever starts up again, I've got one thing that's real. #speaker:dubbing #line:hub3_teddy_post_story_009
* [Go back to the gallery #line:hub3_teddy_post_story_010]
    That's all I wanted to know. Enjoy the quiet, Teddy. #speaker:k04 #line:hub3_teddy_post_story_011
    I am. I didn't know it had so much in it. #speaker:dubbing #line:hub3_teddy_post_story_012
- -> DONE
