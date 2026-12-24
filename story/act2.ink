// ============================================================================
// COLLEX // act2.ink : Story phase II, STRUCTURAL SEAMS (Sector II -> III)
// Chapters 5 to 8. Pre-lockdown surveillance archive, biometric screening,
// kinetic impact training, and a rebel bunker holding K-04's own schematics.
//   ch05 UMBRELLA MARGINS                    broadcast  story 1
//   ch06 CANDIDATE SCREENING                        talk       story 2   supervisor
//   ch07 THE CORRECT WAY TO FALL DOWN        talk       story 9   gaffer
//   ch08 BLUEPRINTS OF A BEDROOM             scene      story 10
// ============================================================================

=== function comply(n)
~ compliance = clamp(compliance + n, 0, 100)
~ return compliance

=== function resist(n)
~ friction = clamp(friction + n, 0, 100)
~ return friction

// ---------------------------------------------------------------------------
// CHAPTER 5: UMBRELLA MARGINS. Archived Directorate Policy Reel.
// ---------------------------------------------------------------------------
=== chapter_05
~ seen += ch05
~ learn(5)
From before the lockdown. Security Committee, session 14. Sound only. #card:CHAPTER FIVE: UMBRELLA MARGINS #speaker:titlecard #sfx:static #line:chapter_05_001
A conference room without windows, four steel chairs. Outside, the first mist is coming down on the plating. #speaker:stage #mood:hush #line:chapter_05_002
Four people sit round a pot of coffee that has gone cold at the bottom. Nobody has offered to make more. #speaker:stage #line:chapter_05_003
Shall we start? I've got the coffee down as item one. I'm sorry, somebody has to decide it. #speaker:anselm #line:chapter_05_004
Anselm Tern is decades younger than in his broadcasts from the Spire. He wears a plain work jacket with a pen mark on the pocket. #speaker:stage #line:chapter_05_005
The machine downstairs keeps it at sixty-three point seven degrees. I'd like it to be that in every ward, please. Exactly that. #speaker:dagny #line:chapter_05_006
Sixty-three point seven. Their hands stay steady, and nobody burns their mouth. Any hotter and we pay for the mouths. #speaker:octavia #line:chapter_05_007
Good. That's that. Item two is the mist. #speaker:anselm #line:chapter_05_008
I'd leave it on. A warm person shows up beautifully against cold wet concrete. And if it's always on, nothing has to change. #speaker:dagny #line:chapter_05_009
When it's dry, everything looks so clean. You can see all the way down a street. I didn't care for it. #speaker:dagny #line:chapter_05_010
I'm for it. In this rain nobody stops between one checkpoint and the next. #speaker:octavia #line:chapter_05_011
I've got a problem with it. #speaker:hollis #line:chapter_05_012
Hollis Varga does not look up. He is rubbing his badge with his thumb, round and round the same number. #speaker:stage #line:chapter_05_013
Go on, Hollis. #speaker:anselm #line:chapter_05_014
Umbrellas. #speaker:hollis #line:chapter_05_015
Nobody smiles. The word just lies there on the table. #speaker:stage #line:chapter_05_016
Twelve million cubic metres of rain a year. Eleven per cent margin on umbrellas. I checked twice. #speaker:hollis #line:chapter_05_017
Logistics wants to sell one to everybody in the sector. They say it'd pay for the pumps. #speaker:hollis #line:chapter_05_018
Eleven percent is a lot of money, Hollis. And people would be dry. What's wrong with that? #speaker:octavia #line:chapter_05_019
Because an umbrella is a roof you can carry. Give a man a roof and he can stand still. #speaker:hollis #line:chapter_05_020
And the drones? #speaker:dagny #line:chapter_05_021
From up there it's a black circle. You don't get the face. You don't get how they walk, or if they're frightened. You get a circle. #speaker:hollis #line:chapter_05_022
And if we can't see him, we can't keep him. That's all I'm saying. #speaker:hollis #line:chapter_05_023
So you'd like us to forbid umbrellas. In the whole of Sector Zero. #speaker:anselm #line:chapter_05_024
Forbid it and they'll want one. I mean off the lists, out of the stores. So that nobody remembers there was such a thing. #speaker:hollis #line:chapter_05_025
Are we allowed to do that? Leave something out altogether? #speaker:octavia #line:chapter_05_026
We wrote the charter, Octavia. And it's our rain. #speaker:hollis #line:chapter_05_027
For eleven minutes they discuss whether to say "ban" or "de-allocate". #speaker:stage #line:chapter_05_028
Nobody raises their voice. Somebody's stomach rumbles, and everyone is polite about it. #speaker:stage #line:chapter_05_029
Item three, then. Ordinance One Hundred Fourteen. All in favour of de-allocating umbrellas from Sector Zero. #speaker:anselm #line:chapter_05_030
Three hands go up. Octavia's is the second, and it is not quite straight. #speaker:stage #line:chapter_05_031
It is quiet. The glass pot ticks as it cools. #speaker:stage #mood:hold #line:chapter_05_032
There's one left over, on the main list. I found it this morning, and I haven't settled since. #speaker:dagny #line:chapter_05_033
Dagny slides a printout across the table. It reads: ITEM ZERO. WEATHER CANOPY, BLACK, WOODEN HANDLE. CUSTODIAN: NONE. #speaker:stage #line:chapter_05_034
Whose is it? Who ordered it? #speaker:anselm #line:chapter_05_035
None of us. There's no invoice. The day we first switched the pumps on, it was standing by the main lock. As if somebody had just come in. #speaker:dagny #line:chapter_05_036
Burn it. #speaker:hollis #line:chapter_05_037
We did. Furnace Four, yesterday, I watched it go in. This morning it was leaning by the airlock, dry. #speaker:dagny #line:chapter_05_038
It's the only thing in Sector Zero that isn't down to anybody. The system can't throw it away, because we never had it. #speaker:dagny #line:chapter_05_039
Hollis gets up slowly and lifts the glass coffee pot by its handle. #speaker:stage #line:chapter_05_040
He lets it drop. It does not break. It rolls across the steel with a low bell note and comes to rest against Anselm's elbow. #speaker:stage #sfx:clank #line:chapter_05_041
Hollis sweeps it onto the floor and puts his heel through it. He looks a little out of breath. #speaker:stage #sfx:crack #line:chapter_05_042
There. That's what I mean. A thing nobody owns, that won't break when it's told. Find it and lock it up. #speaker:hollis #line:chapter_05_043
Hollis goes out. Anselm looks at the glass on the floor for a long time, and then up at the sensor in the ceiling. #speaker:stage #line:chapter_05_044
I think we'll leave it there. Next time it's what the field units do when they're shot at. Mind the glass. #speaker:anselm #line:chapter_05_045
The recording goes to static. There is the hum of a vent, and dark water collecting in the corner. #speaker:stage #mood:hold #line:chapter_05_046
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 6: CANDIDATE SCREENING. Philippa Marrow at the Records Terminal.
// ---------------------------------------------------------------------------
=== chapter_06
~ seen += ch06
~ learn(3)
From before deployment. Screening records, Continuity file 02. #card:CHAPTER SIX: CANDIDATE SCREENING #speaker:titlecard #sfx:slate #line:chapter_06_001
The booth smells of dry paper and wet coats. Philippa Marrow does not look up from her ledger, but she pushes the other stool out with her foot. #speaker:stage #mood:hush #line:chapter_06_002
Sit down, K-04. I'm going to show you something I shouldn't. Let me stamp the slip first, so that it looks like an ordinary afternoon. #speaker:supervisor #line:chapter_06_003
Stamp. #speaker:supervisor #sfx:stamp #line:chapter_06_004
There were four hundred. We put them out in the wet and waited to see whose links would fail. #speaker:supervisor #line:chapter_06_005
Seventy hours, give or take. Salt gets under the contacts. First you lose a fingertip. Then you lose the hand. #speaker:supervisor #line:chapter_06_006
By the third patrol they'd all told us something had gone numb. I wrote it down for each of them. Except him. #speaker:supervisor #line:chapter_06_007
Him? #speaker:k04 #line:chapter_06_008
K-03. And you. The same socket, the same nerves behind the eyes. When they find one that lasts, they use it again. I'm sorry. #speaker:supervisor #line:chapter_06_009
-> ch06_menu

= ch06_menu
* [Ask who K-03 was. #line:chapter_06_010]
    ~ bump(trust_supervisor, 1)
    ~ resist(3)
    ~ learn(5)
    Who was he? Before. #speaker:k04 #line:chapter_06_011
    Quiet. Tidy. He folded his coat over the chair. He asked eleven questions while they were putting the link in, and his pulse never moved. #speaker:supervisor #line:chapter_06_012
    I stamped all eleven. It was the last one that made them pass him. I've never understood why. #speaker:supervisor #line:chapter_06_013
    What did he ask? #speaker:k04 #line:chapter_06_014
    He looked up at the vent and he said, "If the pumps fail, who pays the families?" #speaker:supervisor #line:chapter_06_015
    -> ch06_menu
* [Ask about the serial numbers. #line:chapter_06_016]
    ~ resist(4)
    ~ learn(4)
    I took down three drones, in three districts. They all had the same number on them. #speaker:k04 #line:chapter_06_017
    Philippa stops with her thumb on the ink pad. When she lifts it, it is blue. #speaker:stage #line:chapter_06_018
    You turned them over and looked? Nobody does. They tell me what it weighed, and they go. #speaker:supervisor #line:chapter_06_019
    It's on three invoices, that number. Three districts. All paid out of the hospital reserve. #speaker:supervisor #line:chapter_06_020
    One delivery, paid for three times. I keep asking who has the difference. I ask very politely. #speaker:supervisor #line:chapter_06_021
    -> ch06_menu
* [Ask why she still uses a stamp. #line:chapter_06_022]
    ~ bump(trust_supervisor, 1)
    ~ resist(2)
    ~ learn(2)
    Why the stamp? You've got a terminal right there. #speaker:k04 #line:chapter_06_023
    Because at five in the morning Continuity tidies up. And when I come in, the terminal remembers the day differently from me. #speaker:supervisor #line:chapter_06_024
    Ink stays where I press it. Some days I stamp my own wrist, just to be sure I was here. #speaker:supervisor #line:chapter_06_025
    -> ch06_menu
* [Ask why she's showing him this. #line:chapter_06_026]
    ~ bump(trust_supervisor, 1)
    ~ comply(2)
    ~ learn(5)
    Why are you showing me this? #speaker:k04 #line:chapter_06_027
    Because one day someone from Loss Prevention will tell you about him, and they'll be very nice about it. I wanted you to have read it first. #speaker:supervisor #line:chapter_06_028
    -> ch06_menu
* { friction >= 10 } [Tell her about the overnight changes. Quietly. #line:chapter_06_041]
    ~ bump(trust_supervisor, 1)
    ~ resist(5)
    ~ learn(3)
    Keep my sheet off their line, Philippa. Somebody's changing it at night. #speaker:k04 #line:chapter_06_042
    It's on the back leaf already, in the old ink. They can't rub out what I never typed. #speaker:supervisor #line:chapter_06_043
    -> ch06_menu
* { compliance >= 10 } [Countersign the screening audit. #line:chapter_06_044]
    ~ comply(5)
    ~ learn(1)
    Put my name under it. The usual way, for Ward retention. #speaker:k04 #line:chapter_06_045
    There, signed and stamped. They'll like that. They do like it when somebody signs without reading. #speaker:supervisor #line:chapter_06_046
    -> ch06_menu
* [Thank her and get up. #line:chapter_06_029]
    ~ comply(2)
    -> ch06_end

= ch06_end
She passes a new card through the tray. FORM 11-B, CONTINUED ASSET AUTHORIZATION. Stamped already, and signed already. #speaker:stage #line:chapter_06_030
Keep that somewhere dry. If anyone stops you, it says you were looked at and you were fine. #speaker:supervisor #line:chapter_06_031
Down the corridor the lights flicker. A tall shadow stops on the other side of the glass. #speaker:stage #mood:hold #line:chapter_06_032
Mirela Quint of Internal Security comes up to the booth, a shock-baton in her hand. She is keeping her weight off one knee. #speaker:stage #line:chapter_06_033
I'm truly sorry about this. #speaker:mirela #line:chapter_06_034
She swings the baton at the glass. A silver star opens in it, and runs out slowly to the edges. #speaker:stage #sfx:crack #line:chapter_06_035
Sorry. It's to see if it holds. We've to do every booth once a quarter, and I'm behind. #speaker:mirela #line:chapter_06_036
She hits it again. The glass bows in by the width of a finger, and holds. #speaker:stage #line:chapter_06_037
Philippa has not flinched. Her hand is on the stamp, and the knuckles are white. #speaker:stage #line:chapter_06_038
They always say sorry first. It's in their handbook. I think she means it, though. #speaker:supervisor #line:chapter_06_039
Mirela wipes her visor with the back of her wrist and goes back down the corridor, quietly, as if someone were asleep. #speaker:stage #line:chapter_06_040
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 7: THE CORRECT WAY TO FALL DOWN. Optics & Rigging Tech.
// ---------------------------------------------------------------------------
=== chapter_07
~ seen += ch07
~ learn(3)
Third week. Marguerite's cart. Loosen your knees before you go down. #card:CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN #speaker:titlecard #sfx:slate #line:chapter_07_001
The cart is packed with prisms, bulbs and filters, each one wrapped in a bit of old shirt. The mist shines on all of it. #speaker:stage #mood:hush #line:chapter_07_002
Marguerite Okonkwo-Bell pushes her goggles up, squints at you in the poor light, and snaps them down again. #speaker:stage #line:chapter_07_003
How many ways can you hit wet concrete and still walk home? #speaker:gaffer #line:chapter_07_004
Fourteen, if you go by the handbook. Nine, if you'd like to get up again without somebody's arm. #speaker:gaffer #line:chapter_07_005
One, the forward tuck. Chin in, breathe out as you land, elbows close. Everybody forgets to breathe out. #speaker:gaffer #line:chapter_07_006
Two, the slide. Go along the floor, not into it. You've only got the two knees, and I've had mine done. #speaker:gaffer #line:chapter_07_007
Three, the drop. That's for when something blows up and you don't fancy keeping your legs straight. #speaker:gaffer #line:chapter_07_008
Four, the collapse. Just go, all at once, like the lights went out. It looks awful. It'll save your back when the armour quits. #speaker:gaffer #line:chapter_07_009
Five, the brace roll. That's if they shoot you from the front and you still want your arm for the pole-cannon. #speaker:gaffer #line:chapter_07_010
It's all the one thing, really. Know where the floor is before you leave it. #speaker:gaffer #line:chapter_07_011
-> ch07_menu

= ch07_menu
* [Ask why there are lamps over every corner. #line:chapter_07_012]
    ~ resist(2)
    ~ learn(4)
    Why is there always a big lamp, right where the fighting is? #speaker:k04 #line:chapter_07_013
    So they can see you through the wet. If you go down outside the light, there's a hole in their picture. #speaker:gaffer #line:chapter_07_014
    And if there's a hole in their picture, somebody comes down here and asks me why my lamp moved. #speaker:gaffer #line:chapter_07_015
    -> ch07_menu
* [Ask how K-03 fell. #line:chapter_07_016]
    ~ resist(3)
    ~ learn(5)
    The one before me. Did he learn these? #speaker:k04 #line:chapter_07_017
    He did them all, very nicely. Then once, in the Foundry Vaults, a long drop, he went backwards. Rolled into a cupboard where there wasn't any light. #speaker:gaffer #line:chapter_07_018
    Twelve seconds they couldn't find him. You should have heard them. I've never seen anything so neat in my life. #speaker:gaffer #line:chapter_07_019
    -> ch07_menu
* [Ask her to show him. #line:chapter_07_020]
    ~ learn(2)
    Show me the slide. #speaker:k04 #line:chapter_07_021
    Marguerite looks at the wet floor, bends her left knee, and goes down across the linoleum without a sound. #speaker:stage #line:chapter_07_022
    She stays there for three heartbeats. Then she gets up, one hand on the cart, and brushes off her coveralls. #speaker:stage #line:chapter_07_023
    Your turn. Go on, I'll watch your knees. #speaker:gaffer #line:chapter_07_024
    * * [Do the forward tuck. #line:chapter_07_025]
        ~ bump(trust_gaffer, 1)
        ~ comply(4)
        You go down and roll. The floor gives a little under you, more than a floor should, and you come up in the yellow light. #speaker:stage #line:chapter_07_026
        That's the one, she says quietly. Keep your eyes level when you get up. No need to look as if you've practised. #speaker:gaffer #line:chapter_07_027
        -> ch07_menu
    * * [Say no. #line:chapter_07_028]
        ~ refused_to_fall = true
        ~ bump(trust_gaffer, 2)
        ~ resist(6)
        ~ learn(3)
        I don't fall because someone tells me to. #speaker:k04 #line:chapter_07_029
        She lifts her goggles. Her eyes are red from the lamps, and wet at the corners. #speaker:stage #line:chapter_07_030
        Not good enough, she says loudly for the hall sensors—then drops her voice: good. You stay up as long as you can. #speaker:gaffer #line:chapter_07_031
        -> ch07_menu
* [Ask about the cracks in Block Six. #line:chapter_07_032]
    ~ resist(4)
    ~ learn(4)
    The stairs in Six moved when I stood on them. How long have they been like that? #speaker:k04 #line:chapter_07_033
    Marguerite is holding a brass ring from one of the lenses. She has stopped turning it. #speaker:stage #line:chapter_07_034
    Since the last flood. I went to hang a lamp there, and the bolt came out with a fistful of rust. #speaker:gaffer #line:chapter_07_035
    They closed the repair order. There are families still using those stairs, K. #speaker:gaffer #line:chapter_07_036
    -> ch07_menu
* [Thank her and go. #line:chapter_07_037]
    -> ch07_end

= ch07_end
Marguerite holds an amber filter up to the light, to check it, and for a moment her whole face is gold. #speaker:stage #line:chapter_07_038
Look after your knees on the way down. Those corridors bring you round again, and it's worse each time. #speaker:gaffer #line:chapter_07_039
The bay door slides open. Three people from Internal Security come in, one after the other, not hurrying. #speaker:stage #mood:hold #line:chapter_07_040
Kaz Dedrick touches his earpiece. Mirela Quint is carrying her baton low, by her leg. Bram Tolliver looks at his watch. #speaker:stage #line:chapter_07_041
That's an infraction. Your lamp's been off its mark. #speaker:kaz #line:chapter_07_042
Mirela puts her gloved hand on the rail of Marguerite's cart. She says sorry, under her breath, twice. #speaker:stage #line:chapter_07_043
Then she shoves. The cart goes over, and hundreds of prisms and bulbs go out across the concrete with a long bright noise. #speaker:stage #sfx:glass #line:chapter_07_044
Bits of yellow light run about on the pipes overhead, and slowly stop. #speaker:stage #line:chapter_07_045
Bram looks from his watch to the clock on the wall. They are four minutes apart. He seems to be choosing. #speaker:stage #line:chapter_07_046
Kaz bends down, picks out the one lens that has not broken, reads the number on it, and puts it in his pocket. #speaker:stage #line:chapter_07_047
Marguerite is lying flat beside the cart, knees soft, back straight. It was the slide. She did it perfectly. #speaker:stage #line:chapter_07_048
She is looking up at the last of the light on the ceiling. She does not blink. #speaker:stage #line:chapter_07_049
Nine ways to fall, she says. Only one way to get the glass out of my coat. #speaker:gaffer #line:chapter_07_050
Mirela helps her up and brushes the glass from her shoulders, very carefully, still saying sorry. #speaker:stage #line:chapter_07_051
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 8: BLUEPRINTS OF A BEDROOM. Cell Seven bunker (Sector III).
// ---------------------------------------------------------------------------
=== chapter_08
~ seen += ch08
~ learn(6)
Sixth week. Cell Seven's command post, one service shaft below your patrol route. #card:CHAPTER EIGHT: BLUEPRINTS OF A BEDROOM #speaker:titlecard #sfx:slate #line:chapter_08_001
The blast door has been left open. Stencilled over it: CELL SEVEN COMMAND. AUTHORIZED ENTRY ONLY. #speaker:stage #mood:hush #line:chapter_08_002
Inside is a long room full of drawing tables, with a hundred green desk lamps. All of them are off. One is still warm. #speaker:stage #line:chapter_08_003
The walls are covered in laminated sheets of figures. Every column is about the same person. #speaker:stage #line:chapter_08_004
DODGE-THRUST COOLDOWN: 0.85 S, PLUS OR MINUS 0.04. TARGET SOURCE: UNIT K-04. #speaker:telescreen #line:chapter_08_005
EVASION VECTOR BIAS: LEFT-FLANK ROLL. PREDICTIVE CONFIDENCE: 0.91. #speaker:telescreen #line:chapter_08_006
SEROTONIN / CORTISOL CURVE: PEAK POST-STIM, SHARP TROUGH POST-CANISTER. #speaker:telescreen #line:chapter_08_007
SHOULDER SPAN: 0.62 M. PAULDRON ARMOR: 0.74 M. STANDARDIZED VENT DUCT WIDTH: 0.80 M. #speaker:telescreen #line:chapter_08_008
Somebody has underlined that last one twice, in pencil, and put a small tick beside it. #speaker:stage #line:chapter_08_009
On the middle table there is a building plan in white lines on blue paper, held flat with four mugs. #speaker:stage #line:chapter_08_010
It shows one room. A bunk, a cracked window, a boiler, ten hooks on the wall, and a door that opens inward. #speaker:stage #line:chapter_08_011
Along the bottom it says: COOLANT TIDE MARK AT 1.1 M. DO NOT CORRECT SEEPAGE. #speaker:stage #line:chapter_08_012
It is Quarters 4-K. It is your room, to scale. They have even drawn the hollow in the mattress, in dotted line. #speaker:stage #mood:hold #line:chapter_08_013
A floor grate shifts. A woman comes out from behind the racks in a wet trench coat and a grey wool scarf. #speaker:stage #line:chapter_08_014
Ysolde Kray, who commands Cell Seven. She stands very straight. Her voice is rough, as if she has had a cold since autumn. #speaker:stage #line:chapter_08_015
So you found the shaft. We've been expecting you since the ninth. I'd nearly stopped listening for you. #speaker:ysolde #line:chapter_08_016
Put that down or shoot me, Enforcer. I've a report to write in the morning either way. #speaker:ysolde #line:chapter_08_017
Where is the Chief Systems Architect? #speaker:k04 #line:chapter_08_018
Ysolde stops halfway to you. She looks down at the big watch strapped over her sleeve. It ticks loudly in the quiet. #speaker:stage #line:chapter_08_019
Did you hear that? #speaker:ysolde #line:chapter_08_020
...What did you say? #speaker:k04 #line:chapter_08_021
A second pair of boots. They walked when you walked. Now they've stopped. #speaker:ysolde #line:chapter_08_022
Ludo Fennimore, who works the transit gate, comes out from behind some ammunition crates. He is holding a counter and looks embarrassed. #speaker:stage #line:chapter_08_023
Sync check! #speaker:ludo #sfx:slate #line:chapter_08_024
Ludo. Not down here. Please. #speaker:ysolde #line:chapter_08_025
It said you'd both been standing still for five seconds. I came down to see if you were all right. #speaker:ludo #line:chapter_08_026
Ysolde sits down slowly on the edge of the table. She looks as if she has been on her feet for years. #speaker:stage #line:chapter_08_027
You were meant to come through the courtyard. I'd put a chair there. Who gave you the code for this door? #speaker:ysolde #line:chapter_08_028
Why have you got a drawing of my bedroom? #speaker:k04 #line:chapter_08_029
See the red stamp? That's the office we pay our rent to. It's the same one as yours. #speaker:ysolde #line:chapter_08_030
Last week there were three of your patrol routes in with our wages. Mine had a time written on it. Yours was blank. #speaker:ysolde #line:chapter_08_031
She folds the plan of Quarters 4-K along its old crease and tucks it into your forearm rig, the way you would give a child bus fare. #speaker:stage #line:chapter_08_032
Keep it. Measure the room, see if they got it right. And don't let them find it on you. #speaker:ysolde #line:chapter_08_033
A clipped voice comes over the intercom in the hall. Anomaly Two is unconfirmed. Keep the command post sealed. #speaker:dagny #line:chapter_08_034
Ysolde reaches behind the desk and pulls the intercom's plug out of the wall. #speaker:stage #line:chapter_08_035
Go by the north shaft, and get to the next junction thirty seconds late. It'll muddle them, and it'll give me time to lose this paperwork. #speaker:ysolde #line:chapter_08_036
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II (SODIUM SANCTUARY) REACTIVE KNOTS:
// Pell Hargreave (QM-02), Marguerite Okonkwo-Bell (OPT-02),
// Philippa Marrow (ARC-02), Odalys Frame (ARM-02),
// Teddy Vasquez-Moll (PRV-02), Ludo Fennimore (GATE-02).
// ---------------------------------------------------------------------------
=== hub2_pell_arrival ===
Hot air comes up through the grating. Pell Hargreave has his sleeves rolled up and a cold coolant vial against the back of his neck. He slides you another. #speaker:stage #mood:hush #line:hub2_pell_arrival_001
It's Outpost II, K-04, and it's forty degrees worse than upstairs. They sent me down the freight spur ahead of you. I brought the good cups. #speaker:merchant #line:hub2_pell_arrival_002
I've got a drawer full of seals here. Half of them split when you bend them. Check yours. #speaker:merchant #line:hub2_pell_arrival_003
* [Draw sodium coolant vial #line:hub2_pell_arrival_004]
    I'll have the coolant. And look at my seals. #speaker:k04 #line:hub2_pell_arrival_005
    ~ bump(trust_merchant, 1)
    ~ comply(3)
    ~ learn(1)
    They're good, those. If you start to feel sick in the Sodium Lightbox, that's the heat. Crack it then. Don't wait. #speaker:merchant #line:hub2_pell_arrival_006
* [Ask about the seals #line:hub2_pell_arrival_007]
    Who said that batch was fit to give out? #speaker:k04 #line:hub2_pell_arrival_008
    ~ resist(4)
    ~ learn(2)
    Purchasing. The same man who signed off on the hospital stock. He gets a bonus for every crate we keep. #speaker:merchant #line:hub2_pell_arrival_009
* [Clear the counter #line:hub2_pell_arrival_010]
    They'll hold. I'm going to get my visor done. #speaker:k04 #line:hub2_pell_arrival_011
    ~ comply(1)
    Tuck your scrip away somewhere, that mist makes the clips snap. And drink. You never drink enough. #speaker:merchant #line:hub2_pell_arrival_012
- -> DONE

=== hub2_marguerite_arrival ===
Marguerite Okonkwo-Bell pushes her goggles up and clamps an amber filter by the furnace bench. She looks you over slowly, starting with the boots. #speaker:stage #mood:hush #line:hub2_marguerite_arrival_001
So you're the one. Welcome to Sodium Sanctuary. It's not like Outpost-04 here, all cool and blue. These lamps'll blind you in six seconds. #speaker:gaffer #line:hub2_marguerite_arrival_002
Helmet in the jig. I want that heat shield set before you put a foot in the Sodium Lightbox. #speaker:gaffer #line:hub2_marguerite_arrival_003
* [Lock heat-shield aperture #line:hub2_marguerite_arrival_004]
    Go on. Set it. #speaker:k04 #line:hub2_marguerite_arrival_005
    ~ bump(trust_gaffer, 1)
    ~ comply(3)
    ~ learn(1)
    There, that's tight. You'll see your own hands in there now. You'd be surprised how many can't. #speaker:gaffer #line:hub2_marguerite_arrival_006
* [Ask what the heat does to the glass #line:hub2_marguerite_arrival_007]
    Is it worse for the glass than Sector One? #speaker:k04 #line:hub2_marguerite_arrival_008
    ~ resist(3)
    ~ learn(2)
    It won't pit, there's no acid. It'll swell, though. Let the helmet cool between trips, or it'll jam, and I'll be cutting you out of it. #speaker:gaffer #line:hub2_marguerite_arrival_009
* [Step clear of the bench #line:hub2_marguerite_arrival_010]
    I can see. I'm off. #speaker:k04 #line:hub2_marguerite_arrival_011
    ~ comply(1)
    Watch the floor vents in the Sodium Lightbox, K-04. They don't go off because they've seen you. They just go off. #speaker:gaffer #line:hub2_marguerite_arrival_012
- -> DONE

=== hub2_philippa_arrival ===
Behind the thick glass, Philippa Marrow stamps a yellow sheet, blows on the ink, and only then passes it through the tray. #speaker:stage #sfx:stamp #line:hub2_philippa_arrival_001
You're signed in to Outpost II, K-04. I keep Sector Two on paper. If it's on paper, it's still there in the morning. #speaker:supervisor #line:hub2_philippa_arrival_002
There are three zones under the furnaces, all shut. Sodium Lightbox, Ferrofluid Forge, Amber Dew. I've sent you the way to the Lightbox. #speaker:supervisor #line:hub2_philippa_arrival_003
* [Accept stamped sheet #line:hub2_philippa_arrival_004]
    I have the sheet. Send me to the Lightbox. #speaker:k04 #line:hub2_philippa_arrival_005
    ~ bump(trust_supervisor, 1)
    ~ comply(3)
    ~ learn(1)
    It's on your visor. If you find any tags off the drones, down in the slag, bring them to me whole. I'm keeping them. #speaker:supervisor #line:hub2_philippa_arrival_006
* [Ask why she trusts paper #line:hub2_philippa_arrival_007]
    What's wrong with the terminal? #speaker:k04 #line:hub2_philippa_arrival_008
    ~ resist(4)
    ~ learn(2)
    Six men went into a pressure lock on Monday. By Tuesday the shift log said five. I have all six signatures. #speaker:supervisor #line:hub2_philippa_arrival_009
* [Go to the grate #line:hub2_philippa_arrival_010]
    Understood. I'm going down. #speaker:k04 #line:hub2_philippa_arrival_011
    ~ comply(1)
    I've put down the time. Keep your radio on past the Lightbox door. I'd like to put down another one. #speaker:supervisor #line:hub2_philippa_arrival_012
- -> DONE

=== hub2_pell_sodium_clear ===
Pell Hargreave has three scorched plates in a row under the lamp. He taps the number on each of them, then goes back and taps them again. #speaker:stage #line:hub2_pell_sodium_clear_001
Monolith Arbiter's scrap, and the Sodium Lightbox is clear. Well done, K-04. Now come and look at this, because I don't like it on my own. #speaker:merchant #line:hub2_pell_sodium_clear_002
Three squads, three different shifts. And it's the one number on all of them. Down to the little dash at the end. #speaker:merchant #line:hub2_pell_sodium_clear_003
* [Look at the numbers #line:hub2_pell_sodium_clear_004]
    ~ bump(trust_merchant, 1)
    ~ resist(4)
    ~ learn(2)
    Keep those plates. I want to know how many times the ward paid for them. #speaker:k04 #line:hub2_pell_sodium_clear_005
    Shh, the light's on. There. I've got Ferro-Traction Cleats on the rack for you, for the Ferrofluid Forge. You'll want them. #speaker:merchant #line:hub2_pell_sodium_clear_006
* [Check restock tier #line:hub2_pell_sodium_clear_007]
    What have you got in for me? #speaker:k04 #line:hub2_pell_sodium_clear_008
    ~ comply(3)
    ~ learn(1)
    Cleats that grip, and a better heat shield. You'll need both in the Forge. That black stuff comes up like a tide. #speaker:merchant #line:hub2_pell_sodium_clear_009
* [Go back to the nave #line:hub2_pell_sodium_clear_010]
    Bag those up. I'm going on. #speaker:k04 #line:hub2_pell_sodium_clear_011
    ~ comply(1)
    Keep your boots dry on the grates. It gets in at the seams, and then it's in there all day. #speaker:merchant #line:hub2_pell_sodium_clear_012
- -> DONE

=== hub2_marguerite_sodium_clear ===
Marguerite holds a smoked prism over your visor and squints up through it at the lamps. Her free hand is on your shoulder, to keep you still. #speaker:stage #mood:hush #line:hub2_marguerite_sodium_clear_001
That's the Sodium Lightbox dark. And not a mark on this glass, after Monolith Arbiter. I was sure I'd be picking bits out. #speaker:gaffer #line:hub2_marguerite_sodium_clear_002
Only it's not dark. I pulled the breaker, and they're still drawing. Feel the heat on that cable. #speaker:gaffer #line:hub2_marguerite_sodium_clear_003
* [Calibrate for Ferrofluid Forge #line:hub2_marguerite_sodium_clear_004]
    Tighten it up for the coils in the Forge. #speaker:k04 #line:hub2_marguerite_sodium_clear_005
    ~ bump(trust_gaffer, 1)
    ~ comply(3)
    ~ learn(1)
    Done. Those coils flash before they go. If you hear one hum, chin down. Don't be curious about it. #speaker:gaffer #line:hub2_marguerite_sodium_clear_006
* [Ask what's feeding the lamps #line:hub2_marguerite_sodium_clear_007]
    What's feeding them if the breaker is open? #speaker:k04 #line:hub2_marguerite_sodium_clear_008
    ~ resist(4)
    ~ learn(2)
    The infirmary line. Somebody tapped the emergency supply. If the furnaces trip, the lamps stay on and the ventilators stop. #speaker:gaffer #line:hub2_marguerite_sodium_clear_009
* [Leave the bench #line:hub2_marguerite_sodium_clear_010]
    It'll hold. I'm going. #speaker:k04 #line:hub2_marguerite_sodium_clear_011
    ~ comply(1)
    Not down the middle, K-04. Go by the edges, where it's dark. It's cooler. And they've a job following you there. #speaker:gaffer #line:hub2_marguerite_sodium_clear_012
- -> DONE

=== hub2_philippa_sodium_clear ===
Philippa turns the first pin on her board from amber to green. Then she passes an old bulletin through the tray, face down. #speaker:stage #sfx:click #line:hub2_philippa_sodium_clear_001
The Sodium Lightbox is clear, K-04. I was going through the power logs and found something I wasn't looking for. Ordinance One Hundred Fourteen. #speaker:supervisor #line:hub2_philippa_sodium_clear_002
It's the umbrellas. I'd always been told it was to save on the pumps. It wasn't. The drones can't tell how you walk if there's a roof over you. #speaker:supervisor #line:hub2_philippa_sodium_clear_003
* [Keep a copy of the ordinance #line:hub2_philippa_sodium_clear_004]
    ~ bump(trust_supervisor, 2)
    ~ resist(5)
    ~ learn(3)
    Put Ordinance One Hundred Fourteen with the other things that don't add up. #speaker:k04 #line:hub2_philippa_sodium_clear_005
    It's in my own book, stamped. That page is getting full. I've sent you the way to the Ferrofluid Forge. #speaker:supervisor #line:hub2_philippa_sodium_clear_006
* [Ask how the drones see him #line:hub2_philippa_sodium_clear_007]
    How do they see me, in all that mist? #speaker:k04 #line:hub2_philippa_sodium_clear_008
    ~ resist(2)
    ~ learn(2)
    You're warm, and the concrete's cold and wet. That's all it is. It rains so that you'll show up. I read that twice. #speaker:supervisor #line:hub2_philippa_sodium_clear_009
* [Go to Ferrofluid Forge #line:hub2_philippa_sodium_clear_010]
    I'll remember that. I'm going to the Forge. #speaker:k04 #line:hub2_philippa_sodium_clear_011
    ~ comply(3)
    Stay out of the channels in the Ferrofluid Forge. Copper-Oxide Prime pulls at anything metal, and there's a good deal of metal in you. #speaker:supervisor #line:hub2_philippa_sodium_clear_012
- -> DONE

=== hub2_odalys_ferrofluid_clear ===
Odalys Frame has your foot in her lap and is getting black sludge out of your knee with a wire brush. She counts the shin rivets under her breath. #speaker:stage #line:hub2_odalys_ferrofluid_clear_001
Eleven rivets, twelve, thirteen. All there. So Copper-Oxide Prime's done, and you've still got both legs. Good. Don't wriggle. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_002
Now this. It came off Copper-Oxide Prime. See the stamp in the seam? Look at your shoulder. That's the same stamp. That should bother you, K-04. It bothers me. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_003
* [Compare the metal #line:hub2_odalys_ferrofluid_clear_004]
    Hold it against my left forearm. #speaker:k04 #line:hub2_odalys_ferrofluid_clear_005
    ~ bump(trust_proptable, 1)
    ~ resist(4)
    ~ learn(2)
    Same pour. Same spacing. They're melting down old enforcers and hanging them on the things in the Forge. Somebody wore this. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_006
* [Ask her to do the ankles #line:hub2_odalys_ferrofluid_clear_007]
    There's grit in my ankles. Can you get it out before Amber Dew? #speaker:k04 #line:hub2_odalys_ferrofluid_clear_008
    ~ bump(trust_proptable, 1)
    ~ comply(3)
    ~ learn(1)
    Give me the other foot. There. They're clean, and they're oiled. It's sticky in there, so pick your feet up. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_009
* [Get down from the bench #line:hub2_odalys_ferrofluid_clear_010]
    It'll hold. I'm going back. #speaker:k04 #line:hub2_odalys_ferrofluid_clear_011
    ~ comply(1)
    Count your rivets when you come out of it, every time. I'd do it for you, but you won't let me come. #speaker:proptable #line:hub2_odalys_ferrofluid_clear_012
- -> DONE

=== hub2_teddy_ferrofluid_clear ===
Teddy Vasquez-Moll tilts his head at your wet boots on the grate. He listens until you have stopped, and only then looks up. #speaker:stage #mood:hush #line:hub2_teddy_ferrofluid_clear_001
That was the Ferrofluid Forge, wasn't it? I had a line open. I got the last of Copper-Oxide Prime before the coils went cold. It sort of sighed. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_002
Now listen under it. Right down there. Twenty-eight hertz, going in and out. That was under Outpost-04 as well. I used to think it was my ears. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_003
* [Keep the 28 Hz recording #line:hub2_teddy_ferrofluid_clear_004]
    Put that on a tape. One they can't get at. #speaker:k04 #line:hub2_teddy_ferrofluid_clear_005
    ~ bump(trust_dubbing, 1)
    ~ resist(4)
    ~ learn(2)
    It's on one. It's coming from below us, forty metres or so. All of it is, the Forge as well. I don't know what's down there. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_006
* [Test it in the bay #line:hub2_teddy_ferrofluid_clear_007]
    Let me hit something. See how the pole sounds. #speaker:k04 #line:hub2_teddy_ferrofluid_clear_008
    ~ bump(trust_dubbing, 1)
    ~ comply(3)
    ~ learn(1)
    That's good, that's clean. Amber Dew's thick, it swallows sound. Get in close and use the shock cone, or nothing will feel it. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_009
* [Step off the console #line:hub2_teddy_ferrofluid_clear_010]
    I heard it. I'm moving on. #speaker:k04 #line:hub2_teddy_ferrofluid_clear_011
    ~ comply(1)
    In Amber Dew, walk unevenly, K-04. The walls listen for a rhythm. They don't mind how loud you are. #speaker:dubbing #line:hub2_teddy_ferrofluid_clear_012
- -> DONE

=== hub2_philippa_ferrofluid_clear ===
Philippa Marrow taps her stamp twice on the edge of the desk without using it. There is a work order for Amber Dew under her hand. #speaker:stage #sfx:stamp #line:hub2_philippa_ferrofluid_clear_001
That's two of three, K-04. The Ferrofluid Forge is green. You've a burn on your sleeve, did you know? #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_002
Look at this. They billed the ward for repairs four hours before your team even got inside. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_003
{
- friction >= 15:
    They have a light upstairs for people like you, and it's come on, K-04. Be dull for a day or two, if you can manage it. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_013
- compliance >= 15:
    You're very well thought of just now. Loss Prevention expects you to sign for Amber Dew without asking me anything. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_014
}
* [Keep the early invoice #line:hub2_philippa_ferrofluid_clear_004]
    Stamp the times, both of them. Put it with the ordinance. #speaker:k04 #line:hub2_philippa_ferrofluid_clear_005
    ~ bump(trust_supervisor, 2)
    ~ resist(5)
    ~ learn(3)
    It's filed. Clear Amber Dew, and I'll have the last invoice I need to put a name to this. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_006
* [Ask about Amber Dew #line:hub2_philippa_ferrofluid_clear_007]
    What's in there? #speaker:k04 #line:hub2_philippa_ferrofluid_clear_008
    ~ comply(3)
    ~ learn(1)
    Amber mist, thick as syrup. Amber Manifold opens cracks in the floor, and there are hot shields round the condensers at the top. You go in slowly. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_009
* [Go to Amber Dew #line:hub2_philippa_ferrofluid_clear_010]
    One left. I'll do Amber Dew. #speaker:k04 #line:hub2_philippa_ferrofluid_clear_011
    ~ comply(2)
    When it's clear, go to Ludo Fennimore at the east gate. He has the lift to Outpost III. But come past my window first. #speaker:supervisor #line:hub2_philippa_ferrofluid_clear_012
- -> DONE

=== hub2_marguerite_amber_clear ===
Marguerite wipes the amber off your shoulder with an oiled rag. Her goggles are pushed up, and she has a clean stripe across her face where they sat. #speaker:stage #mood:hush #line:hub2_marguerite_amber_clear_001
That's Amber Dew, and Amber Manifold with it. And your seals are cleaner than last time, K-04. You listened to somebody. #speaker:gaffer #line:hub2_marguerite_amber_clear_002
If Ludo sends you down to Outpost III, it's called the Optic Sanctuary. It's hard light, all of it. I've read the sheet. It's made for your visor. #speaker:gaffer #line:hub2_marguerite_amber_clear_003
* [Apply polarized visor shield #line:hub2_marguerite_amber_clear_004]
    Put something on it, then. For Sector Three. #speaker:k04 #line:hub2_marguerite_amber_clear_005
    ~ bump(trust_gaffer, 2)
    ~ comply(3)
    ~ learn(2)
    It's dry. Leave it down until your eyes have got used to it. Those gallery lamps can burn a hole in your sight. #speaker:gaffer #line:hub2_marguerite_amber_clear_006
* [Ask why it's made for his visor #line:hub2_marguerite_amber_clear_007]
    Why would they build a whole place around my visor? #speaker:k04 #line:hub2_marguerite_amber_clear_008
    ~ resist(4)
    ~ learn(2)
    To look at you, K-04. There's no other reason for that much glass. They want to see how fast you turn round. #speaker:gaffer #line:hub2_marguerite_amber_clear_009
* [Go to the east gate #line:hub2_marguerite_amber_clear_010]
    The seals are good. I'm going to Fennimore. #speaker:k04 #line:hub2_marguerite_amber_clear_011
    ~ comply(1)
    Look straight ahead when you get off that lift. And keep an eye on how wide the corridors are, down in Sector Three. Then tell me. #speaker:gaffer #line:hub2_marguerite_amber_clear_012
- -> DONE

=== hub2_ludo_all_zones_clear ===
Three green lamps are lit over the east door. Ludo Fennimore holds a brass counter against the lift frame, shakes it, and holds it there again. #speaker:stage #sfx:clank #line:hub2_ludo_all_zones_clear_001
Sodium Lightbox, Ferrofluid Forge, Amber Dew. And Cobalt Leviathan as well, they say. You must be dead on your feet, K-04. #speaker:gate #line:hub2_ludo_all_zones_clear_002
The pressure gauge hasn't moved since last shift. If your ears start to hurt, pull the red cord. #speaker:gate #line:hub2_ludo_all_zones_clear_003
{
- friction >= 20:
    They're not pleased with you upstairs. They'll have extra eyes out for you in Sector Three. Go where it's dark. #speaker:gate #line:hub2_ludo_all_zones_clear_013
- compliance >= 20:
    Your papers went through without a murmur. They've put all the lights on for you in the Optic Sanctuary. I'd have asked for fewer. #speaker:gate #line:hub2_ludo_all_zones_clear_014
}
* [Accept Outpost III transit manifest #line:hub2_ludo_all_zones_clear_004]
    Write down what the gauge says. Then open the Optic Sanctuary shaft. #speaker:k04 #line:hub2_ludo_all_zones_clear_005
    ~ comply(4)
    ~ learn(2)
    Pins are out. That's Outpost III, the Optic Sanctuary, and they know you're coming, K-04. #speaker:gate #line:hub2_ludo_all_zones_clear_006
* [Ask about the gauge #line:hub2_ludo_all_zones_clear_007]
    We've come down two sectors. Why hasn't it moved? #speaker:k04 #line:hub2_ludo_all_zones_clear_008
    ~ resist(5)
    ~ learn(3)
    The intake's clogged with furnace dust. I asked for a new gauge in March. They sent me a brush. #speaker:gate #line:hub2_ludo_all_zones_clear_009
* [Step onto the furnace lift #line:hub2_ludo_all_zones_clear_010]
    It's all green up here. I'm going down to Sector Three. #speaker:k04 #line:hub2_ludo_all_zones_clear_011
    ~ comply(2)
    She's clear. It's all mirrors in Outpost III, so give yourself a minute before you believe any of it. #speaker:gate #line:hub2_ludo_all_zones_clear_012
- -> DONE

// ---------------------------------------------------------------------------
// POST-STORY (POST-SECTOR V FINALE) EPILOGUE KNOTS: Outpost II Triad.
// ---------------------------------------------------------------------------
=== post_story_hub2_pell ===
{ ending == "renewal":
    -> renewed_pell
}
The heat still comes up through the Foundry grating. Pell Hargreave latches a crate of coolant, and unlatches it, and has a look inside. #speaker:stage #mood:hush #line:post_story_hub2_pell_001
Nothing's come down the spur from Sector V since the Spire went dark, K-04. I put things on a shelf at night, and in the morning they're still there. #speaker:merchant #line:post_story_hub2_pell_002
So the Foundry counter's purely functional now. Coolant, cleats, whatever's in. Stop by if you're going through. #speaker:merchant #line:post_story_hub2_pell_003
* [Confirm Foundry stock #line:post_story_hub2_pell_004]
    Keep the coolant in. And the seals, the good ones. #speaker:k04 #line:post_story_hub2_pell_005
    ~ bump(trust_merchant, 1)
    It's full, and I packed it myself. I threw the split ones out. That was a nice afternoon. #speaker:merchant #line:post_story_hub2_pell_006
* [Ask if they still change his orders #line:post_story_hub2_pell_007]
    Do they still rewrite your sheet at five? #speaker:k04 #line:post_story_hub2_pell_008
    Not once since Sector V. I got up at five to look. Then I couldn't get back to sleep, so I had breakfast. #speaker:merchant #line:post_story_hub2_pell_009
* [Clear the counter #line:post_story_hub2_pell_010]
    Good. Keep it open. #speaker:k04 #line:post_story_hub2_pell_011
    It's open. You don't have to buy anything, you know. Bring scrip if you do. #speaker:merchant #line:post_story_hub2_pell_012
- -> DONE

=== post_story_hub2_marguerite ===
{ ending == "renewal":
    -> renewed_marguerite
}
Marguerite Okonkwo-Bell pushes her goggles up onto her head and leaves them there. She is setting the amber jig by the ordinary light of one lamp. #speaker:stage #mood:hush #line:post_story_hub2_marguerite_001
They all went off when you'd finished in Sector V, K-04. Every lamp that was only there to look at you. I've kept the ones people can read by. #speaker:gaffer #line:post_story_hub2_marguerite_002
The bench is purely functional now. Heat shields, visors, chassis. You come, I fix it, you go. Nobody writes it down. #speaker:gaffer #line:post_story_hub2_marguerite_003
* [Confirm furnace bench #line:post_story_hub2_marguerite_004]
    Keep that jig set for me. #speaker:k04 #line:post_story_hub2_marguerite_005
    ~ bump(trust_gaffer, 1)
    It's set. My eyes are better too, since you didn't ask. #speaker:gaffer #line:post_story_hub2_marguerite_006
* [Ask about the big lamps #line:post_story_hub2_marguerite_007]
    Are they off everywhere? In all the bays? #speaker:k04 #line:post_story_hub2_marguerite_008
    Cold, every one, since Sector V. I went round and put my hand on them. Took me all day. I didn't mind. #speaker:gaffer #line:post_story_hub2_marguerite_009
* [Step off the bench #line:post_story_hub2_marguerite_010]
    I can see fine. Going back to the nave. #speaker:k04 #line:post_story_hub2_marguerite_011
    Wipe that visor now and then, K-04. The bench is here whenever you're through. #speaker:gaffer #line:post_story_hub2_marguerite_012
- -> DONE

=== post_story_hub2_philippa ===
{ ending == "renewal":
    -> renewed_philippa
}
Philippa Marrow has closed the big binder and set the stamp down beside it, on its side. She looks at it as if it might get up. #speaker:stage #sfx:stamp #line:post_story_hub2_philippa_001
They stopped at the minute Sector V went dark, K-04. The terminal and my ledger agree. I've checked every morning, and I still can't quite sit back. #speaker:supervisor #line:post_story_hub2_philippa_002
The booth is purely functional now. Foundry contracts, clearances. You won't have to hear about my files again. #speaker:supervisor #line:post_story_hub2_philippa_003
* [Confirm contract board #line:post_story_hub2_philippa_004]
    Keep the bounties up. And the stamp wet. #speaker:k04 #line:post_story_hub2_philippa_005
    ~ bump(trust_supervisor, 1)
    It's a fresh pad. The board's in order. I've even straightened the pins. #speaker:supervisor #line:post_story_hub2_philippa_006
* [Ask if anything still changes overnight #line:post_story_hub2_philippa_007]
    Has anyone changed a page since Sector V? #speaker:k04 #line:post_story_hub2_philippa_008
    No one. What I write about you in the Foundry stays written. I've begun taking more care over the wording. #speaker:supervisor #line:post_story_hub2_philippa_009
* [Clear the terminal #line:post_story_hub2_philippa_010]
    That's all I needed. Going back. #speaker:k04 #line:post_story_hub2_philippa_011
    The board's there when you want work, K-04. And there are two stools in here now. #speaker:supervisor #line:post_story_hub2_philippa_012
- -> DONE
