// ============================================================================
// COLLEX // vendors.ink
// Station greetings. greet_<station> is visited when a station panel opens and
// no chapter conversation is waiting there. The line index is
//     g = band(trust) * 3 + ambient_band()
// band: 0 cold, 1 neutral, 2 warm, 3 confidant (trust 0..2, 3..5, 6..8, 9..10)
// kband: 0 unaware, 1 uneasy, 2 certain (know() < 25, < 55, otherwise)
// kband == 0 is 100% grounded sci-fi with zero hints of unreality.
// ============================================================================

// ---------------------------------------------------------------------------
// MERCHANT-09 (Pell Hargreave, Supply & Rations).
// ---------------------------------------------------------------------------
=== greet_merchant
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> merchant_slip
- deaths >= 3 && pick >= 35 && pick < 60:
    -> merchant_restock
}
{ band(trust_merchant) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= merchant_slip
{shuffle:
- Resetting your cooldowns... sorry, restocking. #speaker:merchant #line:greet_merchant_002
- Resetting your cooldowns... sorry, restocking. Forget I said that. Did you eat? #speaker:merchant #line:greet_merchant_003
- Refreshing your loadout... the shelf. I'm refreshing the shelf. It's been a long day. #speaker:merchant #line:greet_merchant_004
- I had your file open just now. The box. I had the box open. Never mind. #speaker:merchant #line:greet_merchant_005
- Resetting your stim timers... sorry, filling the bin. I didn't sleep. #speaker:merchant #line:greet_merchant_006
}
-> DONE

= merchant_restock
{shuffle:
- Oh, you're back. They said you might not be. I put some plates aside, thicker ones. #speaker:merchant #line:greet_merchant_007
- They sent your old plates down. I could put my fist through the left one. I didn't like that. #speaker:merchant #line:greet_merchant_008
- You died {deaths} times. I've stopped asking the medics how. I just ask if you're up yet. #speaker:merchant #line:greet_merchant_009
- I put a spare seal in your pocket. Don't argue. #speaker:merchant #line:greet_merchant_010
}
-> DONE

= g0
{shuffle:
- Everything's final. I'd change it for you if I could, but I can't. #speaker:merchant #line:greet_merchant_011
- What do you need? And shut the hatch, there's a draught. #speaker:merchant #line:greet_merchant_012
- Rations and stims, left side. You're dripping on the counter. #speaker:merchant #line:greet_merchant_013
}
-> DONE

= g1
{shuffle:
- Everything's final. Three crates came today, and all three had the same number on. I counted twice. #speaker:merchant #line:greet_merchant_014
- You keep looking at my shelves as if the labels might come off. I've started doing it too. #speaker:merchant #line:greet_merchant_015
- What do you need? I'd put your size out before you came in. I don't know why I did that. #speaker:merchant #line:greet_merchant_016
}
-> DONE

= g2
{shuffle:
- Everything's final. And please don't look at the clock behind me. I've only just stopped. #speaker:merchant #line:greet_merchant_017
- You know what I'm going to say, and I know where you've been. Let's just trade. #speaker:merchant #line:greet_merchant_018
- Hardware on the left. If you've questions, write them down. They burn the paper at dawn. #speaker:merchant #line:greet_merchant_019
}
-> DONE

= g3
{shuffle:
- Long one? You look it. Have a ration strip. Are your seals keeping the wet out? #speaker:merchant #line:greet_merchant_020
- The coffee's hot. Well. It's sixty-three point seven degrees, and I've stopped complaining. #speaker:merchant #line:greet_merchant_021
- You're back early. That's good, isn't it? Find anything out there? #speaker:merchant #line:greet_merchant_022
}
-> DONE

= g4
{shuffle:
- Have a ration strip. The wall hummed just then and you didn't jump. I always do. #speaker:merchant #line:greet_merchant_023
- Lukewarm again. I turned the dial right up this morning, just to see. Sixty-three point seven. #speaker:merchant #line:greet_merchant_024
- You're early. This thing usually tells me when you're coming. I had my mouth full. #speaker:merchant #line:greet_merchant_025
}
-> DONE

= g5
{shuffle:
- Another shift, another ration strip. Watch the little light when I say that. There. It blinks every time. #speaker:merchant #line:greet_merchant_026
- It's lukewarm because that's how they want you. Not too awake. I wasn't meant to read that page. #speaker:merchant #line:greet_merchant_027
- You're not due for an hour. Good. Let them wonder where you are. #speaker:merchant #line:greet_merchant_028
}
-> DONE

= g6
{shuffle:
- There you are, in one piece. I kept the good ration strips back for you. #speaker:merchant #line:greet_merchant_029
- Sit down till your shoulders drop. Nobody else fits that bench anyway. #speaker:merchant #line:greet_merchant_030
- You're my best customer on Deck Four. There was another one, but he stopped coming. #speaker:merchant #line:greet_merchant_031
}
-> DONE

= g7
{shuffle:
- Good to see you. I got one canister to boil. Don't ask how, just drink it before it remembers. #speaker:merchant #line:greet_merchant_032
- Sit, if you want. That bench was welded to your height before anyone told me you were coming. #speaker:merchant #line:greet_merchant_033
- I'd knock something off the price. I've tried. The number goes back up when I look away. #speaker:merchant #line:greet_merchant_034
}
-> DONE

= g8
{shuffle:
- You can talk in here. I'll have to say the stock check afterwards, or the booth reports me. #speaker:merchant #line:greet_merchant_035
- I don't choose what's on the rack, you know. It's there in the morning. I only hand it over. #speaker:merchant #line:greet_merchant_036
- Have whatever keeps you standing. I'll write that it got wet. #speaker:merchant #line:greet_merchant_037
}
-> DONE

= g9
{shuffle:
- My friend. Sit, eat, and have what you need off the rack. In that order. #speaker:merchant #line:greet_merchant_038
- I kept a locker dry for you. It took three towels. There's a pair of socks in it. #speaker:merchant #line:greet_merchant_039
- Welcome back to Bay Four. I have to say that. I'd have said it anyway. #speaker:merchant #line:greet_merchant_040
}
-> DONE

= g10
{shuffle:
- My friend. I know your boots by now. I heard them on the stairs and put the coffee on. #speaker:merchant #line:greet_merchant_041
- The rack's yours, and so is the bench. And there's something I should have told you weeks ago. #speaker:merchant #line:greet_merchant_042
- They fill it, you buy it, they fill it again. At least let me ask you what you'd like. #speaker:merchant #line:greet_merchant_043
}
-> DONE

= g11
{shuffle:
- My friend. Whatever happens at Sub-Level 00, I'm glad I stopped saying it the way they wrote it. #speaker:merchant #line:greet_merchant_044
- Go on, empty the crate. I'd rather you had it than watch it fill up again. #speaker:merchant #line:greet_merchant_045
- Have some licorice. It isn't real, but it's the only thing in here nobody's counting. #speaker:merchant #line:greet_merchant_046
}
-> DONE

// ---------------------------------------------------------------------------
// OPTICS & RIGGING TECH (Dr. Maren Solis, arc-shield goggles indoors).
// ---------------------------------------------------------------------------
=== greet_gaffer
{
- not early_ward() && know() >= 40 && pick < 30:
    -> gaffer_goggles
}
{ band(trust_gaffer) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= gaffer_goggles
{shuffle:
- She lifts her goggles for one second to look at you properly. Her eyes are red. Then she drops them back into place. #speaker:stage #line:greet_gaffer_002
- Don't ask me what that big lamp's really for. I'd tell you, and then I'd lose my pass, and then who'd do your eyes? #speaker:gaffer #line:greet_gaffer_003
- I'm supposed to keep you nice and bright. That's all the note said. I didn't like the note. #speaker:gaffer #line:greet_gaffer_004
}
-> DONE

= g0
{shuffle:
- Hold this for me. No, the other end. That end's hot. #speaker:gaffer #line:greet_gaffer_005
- It's glass. Hold it like glass. That's all I ask of anyone. #speaker:gaffer #line:greet_gaffer_006
- Break one and it comes off your scrip. I don't make the rule. I do sweep it up, though. #speaker:gaffer #line:greet_gaffer_007
}
-> DONE

= g1
{shuffle:
- Hold this. Huh. Your left hand went straight to the balance point. Most people drop it first. #speaker:gaffer #line:greet_gaffer_008
- I've a box of lenses here from Sub-Level Four. Half of them have the same scratch. The very same one. #speaker:gaffer #line:greet_gaffer_009
- The lamps over Tenement Row are pulling power tonight. There's nobody living there. I went and knocked. #speaker:gaffer #line:greet_gaffer_010
}
-> DONE

= g2
{shuffle:
- Hold this lens. No, the other end. There's something in there that likes to know where you are. #speaker:gaffer #line:greet_gaffer_011
- I know every lamp you've ever stood under. I wish I didn't. It's on my board. #speaker:gaffer #line:greet_gaffer_012
- If they wanted you in the dark down there, it's breaker four. One switch. I think about that. #speaker:gaffer #line:greet_gaffer_013
}
-> DONE

= g3
{shuffle:
- Back again. Come here to the lamp, let me see that lens. And you. You look grey. #speaker:gaffer #line:greet_gaffer_014
- There's no crack in it. You're looking after this one. I notice, you know. #speaker:gaffer #line:greet_gaffer_015
- I've wiped these prisms since breakfast, and look at them. Same haze. My wrist's had enough. #speaker:gaffer #line:greet_gaffer_016
}
-> DONE

= g4
{shuffle:
- Back again. I went to hang a bracket on Tenement Wall 09, and the drill went right through. There was only air behind it. #speaker:gaffer #line:greet_gaffer_017
- Light's honest, if you let it be. They keep it so bright out there that nobody leans on the walls. #speaker:gaffer #line:greet_gaffer_018
- I've a lamp pointed down your corridor. It's my job. I turn it off for a minute when I can. #speaker:gaffer #line:greet_gaffer_019
}
-> DONE

= g5
{shuffle:
- Back again. They wanted you lit like a shop window. I turned it down. You were squinting. #speaker:gaffer #line:greet_gaffer_020
- The brighter it is, the less you look up. That's how I'd hide something, if it were me. #speaker:gaffer #line:greet_gaffer_021
- Come closer. When the rain stops, don't look straight up. Not yet. I'll say when. #speaker:gaffer #line:greet_gaffer_022
}
-> DONE

= g6
{shuffle:
- Good, it's you. I put a clean crystal by for you this morning. It's in the rag there. #speaker:gaffer #line:greet_gaffer_023
- They're for the glare, the goggles. Mostly. I've been up two nights and I'd rather not be asked. #speaker:gaffer #line:greet_gaffer_024
- Steady with the cart, my knee's bad today. Those prisms have been out more often than both of us. #speaker:gaffer #line:greet_gaffer_025
}
-> DONE

= g7
{shuffle:
- Good timing. I'm meant to write it down each time you come by. My pen's been dry for weeks. #speaker:gaffer #line:greet_gaffer_026
- Keep one spare lens on you. When the mist's thick, look through it at one thing, and walk to that. #speaker:gaffer #line:greet_gaffer_027
- Security asks me what you talk about. I say lamps. They've stopped writing that down. #speaker:gaffer #line:greet_gaffer_028
}
-> DONE

= g8
{shuffle:
- Listen. If the big lamps ever all go out at once, get to the edges. Not the middle. Promise me. #speaker:gaffer #line:greet_gaffer_029
- I stopped following the wiring sheets last month. I kept waiting for someone to come and shout. #speaker:gaffer #line:greet_gaffer_030
- Have this crystal. I found something behind the wall panels, and this is easier than telling you. #speaker:gaffer #line:greet_gaffer_031
}
-> DONE

= g9
{shuffle:
- Easy, K. I've put my coat over the lamp. Nobody can see you while you're at this bench. #speaker:gaffer #line:greet_gaffer_032
- There's an old lamp in my bottom crate that never ran off their power. I'm saving it for you. #speaker:gaffer #line:greet_gaffer_033
- They're not only for aiming, these. Look at things you like through them. There must be something. #speaker:gaffer #line:greet_gaffer_034
}
-> DONE

= g10
{shuffle:
- Easy, K. When these goggles come off, you'll see how we all look. We're tired. Don't mind it. #speaker:gaffer #line:greet_gaffer_035
- I'll keep the corridor lamps on as long as there's a breaker to hold. After that you'll need your own. #speaker:gaffer #line:greet_gaffer_036
- Hold this. No, the other end. Now look at the ceiling, where it joins. There. You see it too. #speaker:gaffer #line:greet_gaffer_037
}
-> DONE

= g11
{shuffle:
- The goggles are staying off today, K. My eyes hurt. I don't mind. #speaker:gaffer #line:greet_gaffer_038
- Forty shifts hanging lamps in a cave with a lid on. I'd like to stand in some proper dark with you. #speaker:gaffer #line:greet_gaffer_039
- Hold this for me. It ends at Sub-Level 00. I'm glad it's your hand on the breaker, not mine. #speaker:gaffer #line:greet_gaffer_040
}
-> DONE

// ---------------------------------------------------------------------------
// RECORDS & COMPLIANCE OFFICER (Vesper Kroll, Continuity archives).
// ---------------------------------------------------------------------------
=== greet_supervisor
{
- friction >= 50 && pick < 40:
    -> supervisor_friction
}
{ band(trust_supervisor) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- else:
    -> g10
}

= supervisor_friction
{shuffle:
- She stamps the sheet twice. Friction index: {friction}. She does not look up, but she moves the lamp so you can read it. #speaker:stage #line:greet_supervisor_002
- You're at {friction}. They start asking me about you above fifty. I say I haven't got to your page yet. #speaker:supervisor #line:greet_supervisor_003
- That's {friction} on your sheet now. I had a warning typed out. I used the back of it for a list. #speaker:supervisor #line:greet_supervisor_004
}
-> DONE

= g0
{shuffle:
- It's in the book. Everything goes in. Mind the ink. #speaker:supervisor #line:greet_supervisor_005
- One moment. If I stop mid-line, I have to start the page again. #speaker:supervisor #line:greet_supervisor_006
- Stamp. Stamp. Yes? I'm listening. #speaker:supervisor #line:greet_supervisor_007
}
-> DONE

= g1
{shuffle:
- It's in the book. Three reports came in from three sectors, all at the same second. I checked my watch. #speaker:supervisor #line:greet_supervisor_008
- One moment. This is a repair order for tomorrow's patrol. It was in my tray this morning, already dry. #speaker:supervisor #line:greet_supervisor_009
- Stamp. What did you need? It's odd, the form had filled itself in before you sat down. #speaker:supervisor #line:greet_supervisor_010
}
-> DONE

= g2
{shuffle:
- I put down that you'd noticed the times. In here, not on the terminal. #speaker:supervisor #line:greet_supervisor_011
- One moment. The book ends at page four hundred. I've asked what comes after. They said they'd ask. #speaker:supervisor #line:greet_supervisor_012
- Stamp. A little quieter, please. This glass doesn't keep anything in. #speaker:supervisor #line:greet_supervisor_013
}
-> DONE

= g3
{shuffle:
- You're back. It all adds up today, for once. I've been looking at it for ten minutes. #speaker:supervisor #line:greet_supervisor_014
- You're signed in. The lower alleys took you half the time. Did you stop to rest at all? #speaker:supervisor #line:greet_supervisor_015
- One moment, let me do your slip. There's a chair behind you. You could use it. #speaker:supervisor #line:greet_supervisor_016
}
-> DONE

= g4
{shuffle:
- You're back. What I wrote yesterday and what the terminal says I wrote have parted ways again. #speaker:supervisor #line:greet_supervisor_017
- It's in the book. Your injury report came through this morning, you know. Before you'd left. #speaker:supervisor #line:greet_supervisor_018
- One moment. I was looking for a pen and found another drawer of K-series folders. That's three drawers. #speaker:supervisor #line:greet_supervisor_019
}
-> DONE

= g5
{shuffle:
- You're back. They still send me your orders in an envelope. I've stopped opening it. I know where you're going. #speaker:supervisor #line:greet_supervisor_020
- It's in the book. I keep writing down what's wrong, and nobody writes back. It does get heavy. #speaker:supervisor #line:greet_supervisor_021
- Closer to the slot. This glass is thinner than they told me. Everything is. #speaker:supervisor #line:greet_supervisor_022
}
-> DONE

= g6
{shuffle:
- Come in, K-04. I've boiled some water. There's no tea to put in it, but it's hot. #speaker:supervisor #line:greet_supervisor_023
- I did your entry in the good ink. It doesn't wash out overnight. I've tried. #speaker:supervisor #line:greet_supervisor_024
- Come inside. Step over the strip by the door, it tells them how long people stay. #speaker:supervisor #line:greet_supervisor_025
}
-> DONE

= g7
{shuffle:
- Come in. I haven't touched the stamp for an hour. I'd forgotten the room had a sound of its own. #speaker:supervisor #line:greet_supervisor_026
- It's in the book. There wasn't a column for coming back when nobody expected it. I ruled one in. #speaker:supervisor #line:greet_supervisor_027
- Quietly. There's a microphone in the duct behind me. I hang my coat over it when I remember. #speaker:supervisor #line:greet_supervisor_028
}
-> DONE

= g8
{shuffle:
- You came. The pages they sent me for you stop after three more. I counted them again last night. #speaker:supervisor #line:greet_supervisor_029
- I've a second book. It lives in my coat. It's only for the things they ask me to leave out. #speaker:supervisor #line:greet_supervisor_030
- Come in. Hold this stamp a minute. It's half a kilo. It helps, when your hands do that. #speaker:supervisor #line:greet_supervisor_031
}
-> DONE

= g9
{shuffle:
- You came. I think this may be the last audit. I ought to mind more than I do. #speaker:supervisor #line:greet_supervisor_032
- I've put the pen down. I'd like to see what happens to a day if I don't write on it. #speaker:supervisor #line:greet_supervisor_033
- Come and sit. I sent them a blank report a week ago, and they thanked me for it. #speaker:supervisor #line:greet_supervisor_034
}
-> DONE

= g10
{shuffle:
- You came. This is the last sheet. I've left it empty, and I should like you to have it. #speaker:supervisor #line:greet_supervisor_035
- I didn't write anything today. I sat here with the lid on the pen. #speaker:supervisor #line:greet_supervisor_036
}
-> DONE

// ---------------------------------------------------------------------------
// THE VENDING MACHINE (Sunil Abernathy-Kowal, Logistics Dispenser intercom).
// ---------------------------------------------------------------------------
=== greet_vending
{
- vend_bricks >= 2 && pick < 50:
    -> vending_bricks
- not early_ward() && deaths >= 4 && pick >= 50:
    -> vending_deaths
}
{ ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= vending_bricks
{shuffle:
- By my count the hopper owes you something good. It doesn't listen to my count. I've told it. #speaker:vending #line:greet_vending_002
- Bricks so far, {vend_bricks}. It isn't jamming on purpose. I'd say so if it were. #speaker:vending #line:greet_vending_003
- The brick's there to keep the hopper level. That's what it's for. I'm sorry it was you. #speaker:vending #line:greet_vending_004
}
-> DONE

= vending_deaths
{shuffle:
- They've carried you in {deaths} times now. I put a ration in the slot every time. It's still warm. #speaker:vending #line:greet_vending_005
- You're back. The lever knows your hand, you know. It's worn down on that side. #speaker:vending #line:greet_vending_006
}
-> DONE

= g0
{shuffle:
- Scrip in the top, crate out the bottom. I can't see which one it'll be. Good luck. #speaker:vending #line:greet_vending_007
- Pull the lever, not too hard. No refunds, I'm afraid. I did ask. #speaker:vending #line:greet_vending_008
- Machine's on. It's scrip only, and it doesn't like the bent ones. #speaker:vending #line:greet_vending_009
- There's something in here that'd fit you. There's also a brick. I'm being straight with you. #speaker:vending #line:greet_vending_010
}
-> DONE

= g1
{shuffle:
- Scrip in the top. Funny, it always seems to drop the thing that got knocked off you that day. #speaker:vending #line:greet_vending_011
- Is that coins you can hear? One, two, three. That's only me, back here. Don't mind it. #speaker:vending #line:greet_vending_012
- These black boxes haven't got a maker's name on. I've turned them all over. #speaker:vending #line:greet_vending_013
- You wait two seconds, and then you pull. The one before you did that. Exactly that. #speaker:vending #line:greet_vending_014
}
-> DONE

= g2
{shuffle:
- Scrip in the top. I could tell you what's next in line, but it changes when you touch the lever. #speaker:vending #line:greet_vending_015
- Somebody ought to say it. It isn't luck. There's never been any luck in this machine. #speaker:vending #line:greet_vending_016
- I used to count the coins in threes. Tonight it's fours. It keeps me awake, and I'd like to be awake. #speaker:vending #line:greet_vending_017
- It's settled before you've got your glove off. I watch it happen. I'm sorry, I thought you'd want to know. #speaker:vending #line:greet_vending_018
}
-> DONE

// ---------------------------------------------------------------------------
// THE CALIBRATION BENCH (Odalys Frame, Ordnance & Chassis Fabricator).
// ---------------------------------------------------------------------------
=== greet_proptable
{ band(trust_proptable) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Bring me something I can work with. And rinse it first, that sludge gets in my cuts. #speaker:proptable #line:greet_proptable_001
- Eleven rivets, twelve, thirteen. Wait. Let me finish. Now, what is it? #speaker:proptable #line:greet_proptable_002
}
-> DONE

= g1
{shuffle:
- Let me see. This has been worn by somebody, and this hasn't. You can tell by the edges. #speaker:proptable #line:greet_proptable_003
- Eleven, twelve, thirteen. They gave you that grip new? Somebody's thumb has been there for years. #speaker:proptable #line:greet_proptable_004
}
-> DONE

= g2
{shuffle:
- Bring me metal nobody's got at first. Some of this was scored to break. #speaker:proptable #line:greet_proptable_005
- Forty, forty-one. If I'm counting, I'm not wondering whose arm this came off. #speaker:proptable #line:greet_proptable_006
}
-> DONE

= g3
{shuffle:
- Come up to the bench. Weight on both feet. No, both. Now I can measure. #speaker:proptable #line:greet_proptable_007
- Eleven rivets, and the one in your forearm. Twelve. Hold steady, this caliper's older than I am. #speaker:proptable #line:greet_proptable_008
}
-> DONE

= g4
{shuffle:
- Come up. You hold that thing as if you'd had another one before it, a bit longer. #speaker:proptable #line:greet_proptable_009
- Eleven rivets, twelve. Everything on this bench was something else once. Twice, some of it. #speaker:proptable #line:greet_proptable_010
}
-> DONE

= g5
{shuffle:
- Come up. There's a drawer under here I keep locked. Things that came back, and weren't on any list. #speaker:proptable #line:greet_proptable_011
- Whatever comes up from Sub-Level 00 comes to me. I sort it. Not all of it's metal. #speaker:proptable #line:greet_proptable_012
}
-> DONE

= g6
{shuffle:
- In one piece, good. I kept the heater going. Put your hands by it a minute first. #speaker:proptable #line:greet_proptable_013
- Put it on the anvil, whatever state it's in. I've straightened worse. #speaker:proptable #line:greet_proptable_014
}
-> DONE

= g7
{shuffle:
- Back again. Here, hold this hammer. It was my first one. They don't make them heavy now. #speaker:proptable #line:greet_proptable_015
- You tap it and you listen. It'll tell you where it hurt. Then you leave that bit alone for a while. #speaker:proptable #line:greet_proptable_016
}
-> DONE

= g8
{shuffle:
- Back again. I count you in these days, not the parts. One, two, three. Still on your feet. #speaker:proptable #line:greet_proptable_017
- If it isn't on a list, put it on my bench. If Loss Prevention asks, I never could count. #speaker:proptable #line:greet_proptable_018
}
-> DONE

= g9
{shuffle:
- Come in, friend. The bench is free. I moved everybody else to tomorrow. #speaker:proptable #line:greet_proptable_019
- Bring me the armour, or come without it. I'll find something to do with my hands while you sit. #speaker:proptable #line:greet_proptable_020
}
-> DONE

= g10
{shuffle:
- Friend. I counted the little rivets down your forearm. Thirteen. I set the same thirteen on K-03. #speaker:proptable #line:greet_proptable_021
- There's a black umbrella in the bottom drawer, for you. I check it every morning. It's still dry. #speaker:proptable #line:greet_proptable_022
}
-> DONE

= g11
{shuffle:
- Friend, let's make something. I'd like not to have a drawing for it, for once. #speaker:proptable #line:greet_proptable_023
- Break whatever you need to down in the Plenum. I've crossed it all off already. In pen. #speaker:proptable #line:greet_proptable_024
}
-> DONE

// ---------------------------------------------------------------------------
// THE ACOUSTIC RELAY BOOTH (Teddy Vasquez-Moll, Comms & Signal Engineer).
// ---------------------------------------------------------------------------
=== greet_dubbing
{ band(trust_dubbing) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Radio on the bench, please. I'll get the hiss out. It must be driving you up the wall. #speaker:dubbing #line:greet_dubbing_001
- Say your callsign for me. Now once more, the way you'd say it if you weren't tired. #speaker:dubbing #line:greet_dubbing_002
}
-> DONE

= g1
{shuffle:
- That's clean. It's funny, I have an old tape with your voice on it. It's not you, though. It can't be. #speaker:dubbing #line:greet_dubbing_003
- Say something else, anything. The channels down here go round every fourteen hours. I'd like something new. #speaker:dubbing #line:greet_dubbing_004
}
-> DONE

= g2
{shuffle:
- I can get noise off nearly anything. Even whatever you've got from before you woke up. If you'd sit still for it. #speaker:dubbing #line:greet_dubbing_005
- Once more, into this one. You end your words the way he did. The one before you. #speaker:dubbing #line:greet_dubbing_006
}
-> DONE

= g3
{shuffle:
- Pull up a stool. There's a hum in the north wall today. I had my ear to it when you came in. #speaker:dubbing #line:greet_dubbing_007
- Back again. Shh, listen. Rain, on something thin. I could sleep to that, if they let me. #speaker:dubbing #line:greet_dubbing_008
}
-> DONE

= g4
{shuffle:
- Pull up a stool. That rain isn't hitting a roof. It comes out of a speaker, just above my rack. #speaker:dubbing #line:greet_dubbing_009
- Back again. Say a word, any word. I want to see if it's in their table before you've said it. #speaker:dubbing #line:greet_dubbing_010
}
-> DONE

= g5
{shuffle:
- Pull up a stool. There's something between the rain and the fans that isn't on my list. I like it. #speaker:dubbing #line:greet_dubbing_011
- Back again. I laid what you said out there over what they'd written down. It fits. I didn't like that it fits. #speaker:dubbing #line:greet_dubbing_012
}
-> DONE

= g6
{shuffle:
- Come in, you're letting the noise in. I found a tape on the lower line. Somebody breathing. I kept it. #speaker:dubbing #line:greet_dubbing_013
- Watch the needles. They lean over when you walk in. They don't do that for me. #speaker:dubbing #line:greet_dubbing_014
}
-> DONE

= g7
{shuffle:
- Come in. If you play the corridor backwards, you can hear where they joined it. There. And there. #speaker:dubbing #line:greet_dubbing_015
- Look at the needles shake. They're waiting for you to go out again. I'd rather you sat down. #speaker:dubbing #line:greet_dubbing_016
}
-> DONE

= g8
{shuffle:
- Come in. I pulled the plug on the outside line. We've got about three minutes, so sit. #speaker:dubbing #line:greet_dubbing_017
- Say what you like. It isn't recording. I checked the pins twice, and then I checked them again. #speaker:dubbing #line:greet_dubbing_018
}
-> DONE

= g9
{shuffle:
- My friend. Tell me which channel and I'll wipe it. I've a clean cloth and all night. #speaker:dubbing #line:greet_dubbing_019
- Listen to that. Nothing on it. Nobody. I sat here an hour with it before you came. #speaker:dubbing #line:greet_dubbing_020
}
-> DONE

= g10
{shuffle:
- My friend. The laugh's still in the locked drawer, by the umbrella. I haven't played it to anyone. #speaker:dubbing #line:greet_dubbing_021
- Let's record one thing they haven't got already. Drop a cup. Anything. I'll start the tape. #speaker:dubbing #line:greet_dubbing_022
}
-> DONE

= g11
{shuffle:
- My friend. The tape's running. You don't have to say anything. I'd keep that too. #speaker:dubbing #line:greet_dubbing_023
- When the pumps stop, I'd like the last thing on here to be you. Not one of their voices. #speaker:dubbing #line:greet_dubbing_024
}
-> DONE

// ---------------------------------------------------------------------------
// THE TRANSIT GATE (Ludo Fennimore, Bulkhead & Lift Operator).
// ---------------------------------------------------------------------------
=== greet_gate
{ ambient_act():
- 1:
    -> g0
- 2:
    -> g1
- 3:
    -> g2
- else:
    -> g3
}

= g0
{shuffle:
- Tell me where, and I'll look up what's waiting there. Then you can get on the lift. #speaker:gate #line:greet_gate_001
- It's locked till you tell me where. Have a think, I'm sitting down. #speaker:gate #line:greet_gate_002
- I need your pass for the lift. And mind your toes on those seals, they don't stop for feet. #speaker:gate #line:greet_gate_003
}
-> DONE

= g1
{shuffle:
- Where to? Here's a strange thing. Three shafts, and my ears pop the same in all of them. #speaker:gate #line:greet_gate_004
- It's locked. I pulled the lever just now, before you'd said anything. My arm just did it. #speaker:gate #line:greet_gate_005
- Here's your ticket. Don't read the back. It's the same three places again, and it bothered me all lunch. #speaker:gate #line:greet_gate_006
}
-> DONE

= g2
{shuffle:
- Where to? I've chalked the floor so you can see where it changes. Step over the line, not on it. #speaker:gate #line:greet_gate_007
- It's locked. I ran out of chalk yesterday, so I've been scratching the lines with my heel. My boot's done for. #speaker:gate #line:greet_gate_008
- I've stood at this shaft for years, and I don't think it goes anywhere. I think the rooms come to us. #speaker:gate #line:greet_gate_009
}
-> DONE

= g3
{shuffle:
- You're cleared. Twelve people went out this morning with yellow boards. Not one of them asked me for a lift. #speaker:gate #line:greet_gate_010
- There's twelve of them out in the rain past the Spire gate. I said they could wait in here. They wouldn't. #speaker:gate #line:greet_gate_011
- I've never once locked this gate. People just stop when I tell them it is. You did too. #speaker:gate #line:greet_gate_012
}
-> DONE

// ---------------------------------------------------------------------------
// OPTICS & CALIBRATION TECH (Dr. Maren Solis, Outpost-04 Optics Bay).
// ---------------------------------------------------------------------------
=== greet_solis
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> solis_slip
}
{ band(trust_solis) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= solis_slip
{shuffle:
- Setting your hit-zones... sorry. Your visor. I'm setting your visor. Look up. #speaker:solis #line:greet_solis_001
- Turning you up a little... the lamp. I'm turning the lamp up. Forgive me. #speaker:solis #line:greet_solis_002
- Clearing you out... wiping the prism, I mean. It's wet. I should go to bed. #speaker:solis #line:greet_solis_003
}
-> DONE

= g0
{shuffle:
- Helmet on the cradle, please. And gloves off the glass. Everyone does it once. #speaker:solis #line:greet_solis_004
- This is Optics. Stand behind the yellow line, and tell me if you're seeing double. #speaker:solis #line:greet_solis_005
- Please don't touch the prism. You've grease on your fingers. Everybody has. #speaker:solis #line:greet_solis_006
}
-> DONE

= g1
{shuffle:
- Helmet on the cradle. I had three visors in today, all scratched. I laid them side by side, and it's one scratch. #speaker:solis #line:greet_solis_007
- I wrote your numbers down before I'd switched the lamp on. They were right. I don't know how I knew. #speaker:solis #line:greet_solis_008
- Behind the line, please. There's a lamp drawing power inside that wall. My drawing says it's rock. #speaker:solis #line:greet_solis_009
}
-> DONE

= g2
{shuffle:
- Helmet on the cradle. There was a small thing in the rim that followed you about. I've taken it out. #speaker:solis #line:greet_solis_010
- You keep looking at the ceiling. Good. Carry on doing that. I'll say you've a stiff neck. #speaker:solis #line:greet_solis_011
- You can ask me now. Turn the helmet round first, so it isn't listening to the duct. #speaker:solis #line:greet_solis_012
}
-> DONE

= g3
{shuffle:
- You're favouring that shoulder. Bring it under the lamp. The visor can wait. #speaker:solis #line:greet_solis_013
- The lamp's warm. Sit. These lenses mist over every forty minutes, so I've learned to be quick. #speaker:solis #line:greet_solis_014
- That's it, chin down. When did you last sleep? No, keep still, you can tell me without nodding. #speaker:solis #line:greet_solis_015
}
-> DONE

= g4
{shuffle:
- Back again. I put a bolt in Corridor Wall Nine yesterday, for a shelf. It went straight through. There's nothing there. #speaker:solis #line:greet_solis_016
- It's so bright out there that you never see how thin the walls are. I think that's what it's for. #speaker:solis #line:greet_solis_017
- Your left lens is fine. The number under the rim isn't yours, though. It's from an older lot. I looked twice. #speaker:solis #line:greet_solis_018
}
-> DONE

= g5
{shuffle:
- Back again. They want your sights as bright as they'll go. I turned them down. You were getting headaches. #speaker:solis #line:greet_solis_019
- When the condensers stop, don't look up. I did. The rafters aren't holding anything. #speaker:solis #line:greet_solis_020
- Come closer. I'll put my hand over the sensor while we talk. It looks odd, I know. #speaker:solis #line:greet_solis_021
}
-> DONE

= g6
{shuffle:
- There you are, K-04. I kept you a clean filter, and some grease for the shoulder. It squeaks. I heard you coming. #speaker:solis #line:greet_solis_022
- Easy with the caliper. That visor's been through more than most of us here. So have you. #speaker:solis #line:greet_solis_023
- Sit a minute, if it's got under your collar. The air's clean at this end. I made sure of that. #speaker:solis #line:greet_solis_024
}
-> DONE

= g7
{shuffle:
- There you are. Loss Prevention wanted a trace of everything you'd looked at. I sent them an empty one. #speaker:solis #line:greet_solis_025
- Keep a spare filter in your pocket. In thick fog, find one edge and hold on to it. It's what I do. #speaker:solis #line:greet_solis_026
- Security asked if you'd said anything about the lamps. I said you'd asked if I'd eaten. #speaker:solis #line:greet_solis_027
}
-> DONE

= g8
{shuffle:
- Listen to me. If all the lamps go out at once, keep to the walls. Not the middle. Say it back to me. #speaker:solis #line:greet_solis_028
- I haven't sent them anything for two shifts. I keep waiting for the phone. It hasn't rung. #speaker:solis #line:greet_solis_029
- Have this prism. I've seen what's bolted up behind those panels, and I can't make myself say it. #speaker:solis #line:greet_solis_030
}
-> DONE

= g9
{shuffle:
- It's all right, K-04. With the hood down, nobody can see in. You can let your face do what it likes. #speaker:solis #line:greet_solis_031
- There's a kit in the bottom drawer that I never told them about. I wanted one thing that was only for you. #speaker:solis #line:greet_solis_032
- Come when the rain's bad. I've two heaters going, and I'm not supposed to have one. #speaker:solis #line:greet_solis_033
}
-> DONE

= g10
{shuffle:
- Easy, K-04. Look through this, up there, at the seam. Tell me what you see. I need it not to be only me. #speaker:solis #line:greet_solis_034
- I'll keep the corridor lamps true as long as I can. Past the outer lock you'll have to trust your eyes. They're good. #speaker:solis #line:greet_solis_035
- Forty shifts I've been here. You're the first one who looked at the reflection and then looked at me. #speaker:solis #line:greet_solis_036
}
-> DONE

= g11
{shuffle:
- No forms today, K-04. There's nothing on this bench I'd mind them finding. Sit with me a minute. #speaker:solis #line:greet_solis_037
- At Sub-Level 00, break the big lamp first. Then stand in the dark until your eyes come back. They will. #speaker:solis #line:greet_solis_038
- Have this filter. It belonged to the one who never came for his appointments. He'd have liked you. #speaker:solis #line:greet_solis_039
}
-> DONE

// ---------------------------------------------------------------------------
// TELEMETRY ARCHIVIST / GATE CONTROL (Vesper Kroll, Outpost-04 Archive Bus).
// ---------------------------------------------------------------------------
=== greet_kroll
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> kroll_slip
}
{ band(trust_kroll) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= kroll_slip
{shuffle:
- Resetting your sector... sorry. The gate. I'm resetting the gate. What time is it? #speaker:kroll #line:greet_kroll_001
- Checking who's next for you... the lift. I'm checking the lift pressure. Ignore me. #speaker:kroll #line:greet_kroll_002
- Clearing you off the... sorry, yesterday's log. I'm clearing yesterday's log. #speaker:kroll #line:greet_kroll_003
}
-> DONE

= g0
{shuffle:
- Where are you headed? And stand back from the lift, it drops before it rings. #speaker:kroll #line:greet_kroll_004
- Say something, so I know your radio works. Then you can step on the grate. #speaker:kroll #line:greet_kroll_005
- It's sealed. Wait for the needle to go under the green. I know. Everybody hates the needle. #speaker:kroll #line:greet_kroll_006
}
-> DONE

= g1
{shuffle:
- Where are you headed? I had three calls at once today, same second, three sectors. I only have two ears. #speaker:kroll #line:greet_kroll_007
- Say something for me. Good. My sheet had you back before the lift got past Deck Two. #speaker:kroll #line:greet_kroll_008
- It's sealed. Three shafts, each one deeper, and the needle never moves. I've tapped it. I've changed it. #speaker:kroll #line:greet_kroll_009
}
-> DONE

= g2
{shuffle:
- I put down that you saw the times too. In pencil, for myself. I'm glad it's not just me. #speaker:kroll #line:greet_kroll_010
- Not so loud by the shaft. That grille goes up to somebody's desk. I've heard them put a cup down. #speaker:kroll #line:greet_kroll_011
- It's armed. If you ever mean to go somewhere else, tell me first. I'd want to leave the line open. #speaker:kroll #line:greet_kroll_012
}
-> DONE

= g3
{shuffle:
- You're back. I had you nearly the whole way. There was a minute by the runoff I didn't like. #speaker:kroll #line:greet_kroll_013
- Gate Four's fine, it's ready. You don't have to go this second, though. Nobody's timing you. #speaker:kroll #line:greet_kroll_014
- One second, I'm on the line. There. Signed in. I like writing that part. #speaker:kroll #line:greet_kroll_015
}
-> DONE

= g4
{shuffle:
- Back again. I write every trip down on paper, and in the morning the terminal has other ideas. #speaker:kroll #line:greet_kroll_016
- One second. It's started telling me how your trip went four minutes before you set off. I put tape over it. #speaker:kroll #line:greet_kroll_017
- There are a lot of K-numbers still in this console. I try them sometimes, at night. Nobody picks up. #speaker:kroll #line:greet_kroll_018
}
-> DONE

= g5
{shuffle:
- Back again. I don't open the briefing any more. I know which door it'll be. So do you, I think. #speaker:kroll #line:greet_kroll_019
- Come up to the glass. It's thinner than they say. The microphone behind me works, so mind your face. #speaker:kroll #line:greet_kroll_020
- The log's empty every morning. My notebook isn't. I check it before I take my coat off. #speaker:kroll #line:greet_kroll_021
}
-> DONE

= g6
{shuffle:
- There you are, K-04. I kept a line clear for you all shift. Somebody shouted at me about it. #speaker:kroll #line:greet_kroll_022
- Off the lift early again. That was good work in the alleys. I could hear you weren't rushing. #speaker:kroll #line:greet_kroll_023
- Mind the drain, your boots are bad enough. I'll have the valves done by the time you've sat down. #speaker:kroll #line:greet_kroll_024
}
-> DONE

= g7
{shuffle:
- Come round this side. You stopped for a while by the lower drain. I didn't write it down. #speaker:kroll #line:greet_kroll_025
- I've a notebook in my coat. It's got the calls in it that aren't on the system in the morning. #speaker:kroll #line:greet_kroll_026
- They print your routes ahead. There are three pages left, K-04. Perhaps they ran out of paper. #speaker:kroll #line:greet_kroll_027
}
-> DONE

= g8
{shuffle:
- I've pulled the line out. Ninety seconds, if nobody looks at the light. Is there something you want to say? #speaker:kroll #line:greet_kroll_028
- The lift doesn't go along, you know. I've listened to it for years. It's the rooms that move. #speaker:kroll #line:greet_kroll_029
- If you bring something up that isn't on a list, walk past me quickly. I'll be looking at my shoes. #speaker:kroll #line:greet_kroll_030
}
-> DONE

= g9
{shuffle:
- Welcome back, K-04. I heard you from the second landing, clear as anything. Go through whenever you like. #speaker:kroll #line:greet_kroll_031
- I boiled some water, if you're cold. It's behind the console. You'll have to share the cup. #speaker:kroll #line:greet_kroll_032
- Come in behind the tanks. They've never once looked back here. I eat my lunch here. #speaker:kroll #line:greet_kroll_033
}
-> DONE

= g10
{shuffle:
- I put the pen down an hour ago. I thought somebody would ring. I've been sitting here listening to nothing. #speaker:kroll #line:greet_kroll_034
- That latch was never bolted. I leaned on it by accident. All this time you've been waiting for me to say go. #speaker:kroll #line:greet_kroll_035
- At the bottom, if the map says there's no way on, push. The walls aren't as thick as they draw them. #speaker:kroll #line:greet_kroll_036
}
-> DONE

= g11
{shuffle:
- That's the end of the book, K-04. One page over. I didn't want to be the one to write on it. #speaker:kroll #line:greet_kroll_037
- The way's open. Whatever happens at Sub-Level 00, there's nothing with your number on it left up here. #speaker:kroll #line:greet_kroll_038
- Go on through. I'll keep the headset on. I'd like yours to be the last voice I hear on it. #speaker:kroll #line:greet_kroll_039
}
-> DONE

// ============================================================================
// OUTPOST II (hub_foundry / Sodium Sanctuary, hubDepth === 1) GREETINGS
// Cast:
//   merchant   -> Pell Hargreave (QM-02)
//   gaffer     -> Marguerite Okonkwo-Bell (OPT-02)
//   supervisor -> Philippa Marrow (ARC-02)
//   proptable  -> Odalys Frame (ARM-02)
//   dubbing    -> Teddy Vasquez-Moll (PRV-02)
//   vending    -> Sunil Abernathy-Kowal (LOG-02)
//   gate       -> Ludo Fennimore (GATE-02)
// ============================================================================

// ---------------------------------------------------------------------------
// OUTPOST II QUARTERMASTER (Pell Hargreave, QM-02).
// ---------------------------------------------------------------------------
=== greet_foundry_merchant
{
- ambient_act() >= 2 && know() >= 25 && pick < 35:
    -> foundry_merchant_slip
- not early_ward() && deaths >= 3 && pick >= 35 && pick < 60:
    -> foundry_merchant_restock
}
{ band(trust_merchant) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= foundry_merchant_slip
{shuffle:
- Loading your coolant allowance... sorry, filling the rack. I'm filling the rack. #speaker:merchant #line:greet_foundry_merchant_001
- Checking how much heat you can stand... your seal. I'm checking your seal. Turn round. #speaker:merchant #line:greet_foundry_merchant_002
- Setting what you'll find next... sorry, counting crates. Where was I? Six. #speaker:merchant #line:greet_foundry_merchant_003
}
-> DONE

= foundry_merchant_restock
{shuffle:
- They brought you up on the med-lift. I heard it stop. There's coolant here, it's cold, sit down. #speaker:merchant #line:greet_foundry_merchant_004
- That's a few times now they've carried you up. I'd laid your seals out already. I hated doing it. #speaker:merchant #line:greet_foundry_merchant_005
- Nobody told me you'd been hurt. The crate did. It came down full of gaskets in your size. #speaker:merchant #line:greet_foundry_merchant_006
}
-> DONE

= g0
{shuffle:
- Shake your sleeves out first, that grit gets in the food. Coolant and rations, what'll it be? #speaker:merchant #line:greet_foundry_merchant_007
- What do you need? Quickly, if you can, it's cooler round the back. #speaker:merchant #line:greet_foundry_merchant_008
- Check your seals before you go out on that grating. Go on, I'll wait. #speaker:merchant #line:greet_foundry_merchant_009
}
-> DONE

= g1
{shuffle:
- Three lots of coolant came this morning, and they've all got the same number on. I moved them apart. #speaker:merchant #line:greet_foundry_merchant_010
- You read my labels very carefully. I had a customer who did that. I didn't mind it. #speaker:merchant #line:greet_foundry_merchant_011
- What do you need? Act surprised, your size is already on the counter. I found it there too. #speaker:merchant #line:greet_foundry_merchant_012
}
-> DONE

= g2
{shuffle:
- We can skip the checking. Your order was written at five this morning. You weren't even on the lift. #speaker:merchant #line:greet_foundry_merchant_013
- Hardware's on the left. If it's about the dates on those sheets, not here. That thing on the wall listens. #speaker:merchant #line:greet_foundry_merchant_014
- Keep your scrip somewhere dry. The air in here eats the clips. I lost a week's money that way. #speaker:merchant #line:greet_foundry_merchant_015
}
-> DONE

= g3
{shuffle:
- Back from the furnaces. Look at the colour of you. Are the seals holding? #speaker:merchant #line:greet_foundry_merchant_016
- Sixty-three point seven, even here, right next to a smelter. I've given up. Drink it. #speaker:merchant #line:greet_foundry_merchant_017
- Coolant's in, and it's cold. Hold one on your neck first. #speaker:merchant #line:greet_foundry_merchant_018
}
-> DONE

= g4
{shuffle:
- Back again. My screen had you home four minutes ago. I went to the door and looked. #speaker:merchant #line:greet_foundry_merchant_019
- The whole floor shakes when those vents go, and the boiler doesn't move a tenth of a degree. Does that seem right to you? #speaker:merchant #line:greet_foundry_merchant_020
- You're ahead of their timetable. Good. I'll say I didn't see you till later. #speaker:merchant #line:greet_foundry_merchant_021
}
-> DONE

= g5
{shuffle:
- When that light over me goes amber, they're looking at my shelves. I just stand still till it stops. #speaker:merchant #line:greet_foundry_merchant_022
- Funny what's on the rack in the morning. It's always the thing you'd want for the next room. #speaker:merchant #line:greet_foundry_merchant_023
- Keep it down by the freight chute. I dropped a spoon there once, and they rang me about it. #speaker:merchant #line:greet_foundry_merchant_024
}
-> DONE

= g6
{shuffle:
- You're upright, K-04. That's all I look for now. There's cold coolant behind the baffle, I hid it. #speaker:merchant #line:greet_foundry_merchant_025
- Lean on the rail a minute. That magnetic muck gets into your knees, doesn't it? I can see it. #speaker:merchant #line:greet_foundry_merchant_026
- You're my best customer in Sodium Sanctuary. The others don't come back past the Lightbox. I still set out cups. #speaker:merchant #line:greet_foundry_merchant_027
}
-> DONE

= g7
{shuffle:
- I got one canister properly hot. I know, in here. But you were shivering when you came in. #speaker:merchant #line:greet_foundry_merchant_028
- I'd let you have the cleats for nothing. I've tried typing it in. It puts the price back. #speaker:merchant #line:greet_foundry_merchant_029
- Have what you need for those seals. I'll say it evaporated. Things do. #speaker:merchant #line:greet_foundry_merchant_030
}
-> DONE

= g8
{shuffle:
- We can talk while that fan's going. When it stops, ask me about gaskets. #speaker:merchant #line:greet_foundry_merchant_031
- It was all packed for you before we came down. I saw the box. It had your size on it, not your name. #speaker:merchant #line:greet_foundry_merchant_032
- Put the coolant in your pack. And the cleats. I don't want to be counting them tonight. #speaker:merchant #line:greet_foundry_merchant_033
}
-> DONE

= g9
{shuffle:
- My friend. Coolant, cleats, and clean water behind the counter. Have the water first. #speaker:merchant #line:greet_foundry_merchant_034
- There's a dry locker in Bay One. I scrubbed the salt out for you. My back's told me about it since. #speaker:merchant #line:greet_foundry_merchant_035
- Welcome back to Sodium Sanctuary, K-04. It says that on the card. I've put the card in the drawer. #speaker:merchant #line:greet_foundry_merchant_036
}
-> DONE

= g10
{shuffle:
- I can hear you all the way along the grate. When it stops, I stop too, till you start again. #speaker:merchant #line:greet_foundry_merchant_037
- The rack's yours. There's an empty page in my ledger, and that's yours too. #speaker:merchant #line:greet_foundry_merchant_038
- Pick what you like. I mean it, don't look at what's nearest. What would you like? #speaker:merchant #line:greet_foundry_merchant_039
}
-> DONE

= g11
{shuffle:
- Clear the shelf if you want, K-04. I'd sooner have it go out on your back than be sent up to them. #speaker:merchant #line:greet_foundry_merchant_040
- Keep those seals tight past Amber Dew. I've seen what comes back when they aren't. Please. #speaker:merchant #line:greet_foundry_merchant_041
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II FURNACE & OPTICS CALIBRATOR (Marguerite Okonkwo-Bell, OPT-02).
// ---------------------------------------------------------------------------
=== greet_foundry_gaffer
{
- not early_ward() && know() >= 40 && pick < 30:
    -> foundry_gaffer_goggles
}
{ band(trust_gaffer) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= foundry_gaffer_goggles
{shuffle:
- Marguerite pushes her goggles up for half a breath to see your face. The glare makes her eyes run. She pulls them down again. #speaker:stage #line:greet_foundry_gaffer_001
- Don't ask me why those Lightbox lamps run flat out at a bare wall. They read the breaker logs, and I'd like to keep my bench. #speaker:gaffer #line:greet_foundry_gaffer_002
- They told me to open your visor right up and leave the filter thin. You'd see everything. It'd hurt. So I haven't. #speaker:gaffer #line:greet_foundry_gaffer_003
}
-> DONE

= g0
{shuffle:
- Helmet in the jig. Gloves off the amber glass, it marks if you breathe on it. #speaker:gaffer #line:greet_foundry_gaffer_004
- That vapour in the Lightbox will blind you in six seconds. I've counted. Let me set you up first. #speaker:gaffer #line:greet_foundry_gaffer_005
- This is Bay Two, I do heat shields and glare. Tell me what your Chassis Profile is and hold still. #speaker:gaffer #line:greet_foundry_gaffer_006
}
-> DONE

= g1
{shuffle:
- I had three spare visor rims in today, all warped the same way. Same dent, even. You tell me. #speaker:gaffer #line:greet_foundry_gaffer_007
- Your helmet went straight into my clamp. I always have to turn the screw. I didn't have to turn it. #speaker:gaffer #line:greet_foundry_gaffer_008
- Those big lamps over the Lightbox are lighting rooms that are bricked up. Somebody's paying for that. #speaker:gaffer #line:greet_foundry_gaffer_009
}
-> DONE

= g2
{shuffle:
- There was something ticking in that filter. I've snipped the wire. Now give me the visor. #speaker:gaffer #line:greet_foundry_gaffer_010
- Half those furnace lamps have a little window behind them. Painted over. I put my hand on one, and it was warm. #speaker:gaffer #line:greet_foundry_gaffer_011
- Off the middle grates when the vents start to rattle. Go round the edge. It's cooler, and I can still see you. #speaker:gaffer #line:greet_foundry_gaffer_012
}
-> DONE

= g3
{shuffle:
- Back in Bay Two. Come here, you've got that yellow muck all over the lens. How did you find the door? #speaker:gaffer #line:greet_foundry_gaffer_013
- The baffle held. You land well. I heard you'd come down on both feet, and I was glad of it. #speaker:gaffer #line:greet_foundry_gaffer_014
- I've been at these shutters half the day. Hold the end for a second, would you? #speaker:gaffer #line:greet_foundry_gaffer_015
}
-> DONE

= g4
{shuffle:
- Back again. I put a bracket up on the west wall yesterday. Went through it like cake. There's only poles behind. #speaker:gaffer #line:greet_foundry_gaffer_016
- It looks like it'd take your face off from here. Then put your hand near the pit. It's hardly warm. I did it twice. #speaker:gaffer #line:greet_foundry_gaffer_017
- They keep it blinding so you won't go up and knock on anything. I'd knock on something, if I were you. #speaker:gaffer #line:greet_foundry_gaffer_018
}
-> DONE

= g5
{shuffle:
- They wanted your lane lit as hard as it goes. I took it down some. You've only the two eyes. #speaker:gaffer #line:greet_foundry_gaffer_019
- Don't follow the light, it's hiding the ceiling. Watch the shadows by the columns. They don't lie so easily. #speaker:gaffer #line:greet_foundry_gaffer_020
- Come in close, by the lamp. The furnace is loud there. That's better. #speaker:gaffer #line:greet_foundry_gaffer_021
}
-> DONE

= g6
{shuffle:
- Good, it's you, K-04. I put an MK-II lens filter by, and some grease. I told them it was cracked. #speaker:gaffer #line:greet_foundry_gaffer_022
- The goggles are good for hiding a bad night. They're not much use for the light, to be honest. #speaker:gaffer #line:greet_foundry_gaffer_023
- Steady hands today. Yours, I mean. Mine have been better. Your optics are the truest on this deck. #speaker:gaffer #line:greet_foundry_gaffer_024
}
-> DONE

= g7
{shuffle:
- Loss Prevention wanted to know how hot you got out there. I sent them the sheet. There was nothing on it. #speaker:gaffer #line:greet_foundry_gaffer_025
- Put this bit of amber in your pocket. In Amber Dew, look through it when it all goes to shine. #speaker:gaffer #line:greet_foundry_gaffer_026
- Security asked if you'd been knocking on the furnace walls. I said you'd asked about my knee. #speaker:gaffer #line:greet_foundry_gaffer_027
}
-> DONE

= g8
{shuffle:
- If these lamps ever all go off, get to the struts at the edge. Not the middle grate. Not for anything. #speaker:gaffer #line:greet_foundry_gaffer_028
- I stopped sending in the lamp figures two months ago. I keep a bag packed by the door. Nobody's come. #speaker:gaffer #line:greet_foundry_gaffer_029
- Have this lens ring. I know what's back there behind the furnace, and I'd rather give you something than say it. #speaker:gaffer #line:greet_foundry_gaffer_030
}
-> DONE

= g9
{shuffle:
- Easy, K-04. The hood's down. They can't see you in here. Have a proper sit, there's a crate. #speaker:gaffer #line:greet_foundry_gaffer_031
- There's an arc mantle in my bottom locker that they've never heard of. I tried it on you by eye. It'll fit. #speaker:gaffer #line:greet_foundry_gaffer_032
- These are for seeing past the glare, you know. Everyone just wants to hit things with them. #speaker:gaffer #line:greet_foundry_gaffer_033
}
-> DONE

= g10
{shuffle:
- Easy, K-04. One day the goggles come off, and you'll see we're all worn to the bone. I'd like you to be ready. #speaker:gaffer #line:greet_foundry_gaffer_034
- I'll hold these lamps on till the breakers melt. After the east gate, though, it's your eyes. I've done what I can. #speaker:gaffer #line:greet_foundry_gaffer_035
- Look through the edge of the amber, up at the truss. There's a walkway. There's a chair on it. You see it? #speaker:gaffer #line:greet_foundry_gaffer_036
}
-> DONE

= g11
{shuffle:
- No goggles today, K-04. There's nothing in this place I'm sparing my eyes from now. #speaker:gaffer #line:greet_foundry_gaffer_037
- Forty shifts, putting hot lamps up in an empty boiler. I'm glad it's you on the breaker. I'd have got it wrong. #speaker:gaffer #line:greet_foundry_gaffer_038
- Have the spare baffle. Go on, I won't need it. Stay on your feet all the way to Sub-Level 00. #speaker:gaffer #line:greet_foundry_gaffer_039
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II RECORDS & TELEMETRY SUPERVISOR (Philippa Marrow, ARC-02).
// ---------------------------------------------------------------------------
=== greet_foundry_supervisor
{
- friction >= 50 && pick < 40:
    -> foundry_supervisor_friction
}
{ band(trust_supervisor) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- else:
    -> g10
}

= foundry_supervisor_friction
{shuffle:
- Philippa stamps the sheet twice. Friction index: {friction}. She keeps her eyes on the yellow ledger and her foot against the door. #speaker:stage #line:greet_foundry_supervisor_001
- You're at {friction}. Loss Prevention reads anyone over fifty aloud in the mornings. I thought you should know. #speaker:supervisor #line:greet_foundry_supervisor_002
- That's {friction} on your sheet. I used to send a letter each time. I've kept them. They're all to you. #speaker:supervisor #line:greet_foundry_supervisor_003
}
-> DONE

= g0
{shuffle:
- Stamp. Good, you're here. Where in Sector Two do they want you? #speaker:supervisor #line:greet_foundry_supervisor_004
- This is Records, ARC-02. I'll check that the zone's clear before you pick a bounty. It isn't always. #speaker:supervisor #line:greet_foundry_supervisor_005
- Not on the tray, please, you're dripping. I've lost two pages to that black stuff already. #speaker:supervisor #line:greet_foundry_supervisor_006
}
-> DONE

= g1
{shuffle:
- Stamp. Three repair tickets came in, from three crews, at the same second. I've been trying to imagine it. #speaker:supervisor #line:greet_foundry_supervisor_007
- One moment. This is tomorrow's repair to the slag vent. It was on my desk at four this morning. The vent's fine. #speaker:supervisor #line:greet_foundry_supervisor_008
- Tell me what you're carrying, for the Chassis Profile. No, tell me anyway. The terminal thinks it knows. #speaker:supervisor #line:greet_foundry_supervisor_009
}
-> DONE

= g2
{shuffle:
- I put down that you spotted the batch numbers. On paper. I'd like one place where it stays put. #speaker:supervisor #line:greet_foundry_supervisor_010
- Lower, by the slot. The glass hums when we talk, and the microphone's fixed to the glass. #speaker:supervisor #line:greet_foundry_supervisor_011
- The ledger goes back to yesterday every morning at five. I asked why. They sent me a new ledger. #speaker:supervisor #line:greet_foundry_supervisor_012
}
-> DONE

= g3
{shuffle:
- You're back, and on your own legs. The signal held right through those magnets. I had it on low, for company. #speaker:supervisor #line:greet_foundry_supervisor_013
- There are new bounties up. Pass me your card and I'll stamp it. You can sit while the ink dries. #speaker:supervisor #line:greet_foundry_supervisor_014
- One moment. Form 11-B, for the next one. You sign there. Your hand's shaking. There's no hurry. #speaker:supervisor #line:greet_foundry_supervisor_015
}
-> DONE

= g4
{shuffle:
- You're back. I've had to start a third column. What I wrote, what they have, and what I remember. #speaker:supervisor #line:greet_foundry_supervisor_016
- The terminal gave me your injuries five minutes before you'd gone out. I nearly came to find you. #speaker:supervisor #line:greet_foundry_supervisor_017
- This cabinet's full of old K-series files. I had to kneel on it. Some of them had lovely handwriting. #speaker:supervisor #line:greet_foundry_supervisor_018
}
-> DONE

= g5
{shuffle:
- I've your orders here, still sealed. I could tell you what's in them. I'd so like to be wrong. #speaker:supervisor #line:greet_foundry_supervisor_019
- Ink stays where I put it. On bad days I stamp my wrist, to be sure about the hour. Look. That's today. #speaker:supervisor #line:greet_foundry_supervisor_020
- Come nearer the glass. It's meant to stop a bullet. I leaned on it, and it bent. #speaker:supervisor #line:greet_foundry_supervisor_021
}
-> DONE

= g6
{shuffle:
- Come in, K-04. There's hot water behind the terminal, just water. I've only the one cup, so you have it. #speaker:supervisor #line:greet_foundry_supervisor_022
- I did your clearance in the good ink. They'll have a job getting that out by morning. #speaker:supervisor #line:greet_foundry_supervisor_023
- Not on the strip, by the door. That's it. Now we're just two people looking at a list. #speaker:supervisor #line:greet_foundry_supervisor_024
}
-> DONE

= g7
{shuffle:
- Come in. The stamp's been on the shelf for an hour. I could hear the pipes. I could hear myself, rather. #speaker:supervisor #line:greet_foundry_supervisor_025
- There's a margin in my book now for people who came back when they weren't expected to. You have most of it. #speaker:supervisor #line:greet_foundry_supervisor_026
- Quietly. That grating behind me goes to Security. I've stuffed a scarf in it, but it's a thin scarf. #speaker:supervisor #line:greet_foundry_supervisor_027
}
-> DONE

= g8
{shuffle:
- You came back. They've only printed two more lines for you in Sector Two. I wasn't sure which this was. #speaker:supervisor #line:greet_foundry_supervisor_028
- I keep a second book now. It's what they rub out at dawn. It's filling up faster than the first. #speaker:supervisor #line:greet_foundry_supervisor_029
- Here, hold the stamp. It's those magnets, your hands will settle in a minute. It's heavier than it looks. #speaker:supervisor #line:greet_foundry_supervisor_030
}
-> DONE

= g9
{shuffle:
- You came. I put the pen down an hour ago. I wanted to see if the day would go on without me. It has. #speaker:supervisor #line:greet_foundry_supervisor_031
- Come in and sit. I've sent up three reports, and nobody's opened one. I put a hair across the last. #speaker:supervisor #line:greet_foundry_supervisor_032
}
-> DONE

= g10
{shuffle:
- That's the end of the Foundry book, K-04. There's one page over. I'd like it to stay as it is, for you. #speaker:supervisor #line:greet_foundry_supervisor_033
- I haven't written a line today. I sharpened all the pencils instead. #speaker:supervisor #line:greet_foundry_supervisor_034
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II ARMOR SMITH & STASH CONSOLE (Odalys Frame, ARM-02).
// ---------------------------------------------------------------------------
=== greet_foundry_proptable
{ band(trust_proptable) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Not on the anvil, it's sticky, that stuff. Eleven rivets, twelve, thirteen. There. Now I'm listening. #speaker:proptable #line:greet_foundry_proptable_001
- Lockers there, repairs here. Put the plates down on the rail before you put your back out. #speaker:proptable #line:greet_foundry_proptable_002
}
-> DONE

= g1
{shuffle:
- Eleven, twelve, thirteen. This seam was pressed years before you came to us. You'd not know by looking. #speaker:proptable #line:greet_foundry_proptable_003
- That's real burning, that is, not the kind they paint on. You were standing close. Does it still hurt? #speaker:proptable #line:greet_foundry_proptable_004
}
-> DONE

= g2
{shuffle:
- Bring me something that wasn't made to snap. They thin it at the elbow. I can feel it with my thumb. #speaker:proptable #line:greet_foundry_proptable_005
- Forty rivets, forty-one. If I stop counting, I start wondering who was in this when it was a coat. #speaker:proptable #line:greet_foundry_proptable_006
}
-> DONE

= g3
{shuffle:
- Up to Bay Five. Sit, and give me your knee. It's full of grit. How long have you been walking on that? #speaker:proptable #line:greet_foundry_proptable_007
- Eleven, and your collar makes twelve. Hold steady. This'll pinch, and then it'll be better. #speaker:proptable #line:greet_foundry_proptable_008
}
-> DONE

= g4
{shuffle:
- It's all been melted down before, this. Twice, some of it. It remembers. You bend it, and it goes back to an old shape. #speaker:proptable #line:greet_foundry_proptable_009
- You hold that pole as if you'd worn out two already. Look at your thumb. You didn't get that here. #speaker:proptable #line:greet_foundry_proptable_010
}
-> DONE

= g5
{shuffle:
- I've a locked drawer under the stash. It's tags, mostly. They wouldn't go through the machine, and I couldn't bin them. #speaker:proptable #line:greet_foundry_proptable_011
- They're melting old enforcers down to plate the things in the Forge. Same titanium. I sorted some of it myself. #speaker:proptable #line:greet_foundry_proptable_012
}
-> DONE

= g6
{shuffle:
- There you are, in one piece. I kept the heater on. Get your hands round it. #speaker:proptable #line:greet_foundry_proptable_013
- Put it on the anvil, bent or not. We'll have it straight before you've finished your water. #speaker:proptable #line:greet_foundry_proptable_014
}
-> DONE

= g7
{shuffle:
- Here, lift this mallet. That's what steel's meant to weigh. Now lift one of theirs. You see? #speaker:proptable #line:greet_foundry_proptable_015
- I just tap it and listen. It'll say where it started to go. It was never where you'd think. #speaker:proptable #line:greet_foundry_proptable_016
}
-> DONE

= g8
{shuffle:
- I'm counting for you today, not for them. Thirteen, and they're all holding. That's a good evening. #speaker:proptable #line:greet_foundry_proptable_017
- Whatever you put in that locker, I've never seen it. I'm getting very good at not having seen things. #speaker:proptable #line:greet_foundry_proptable_018
}
-> DONE

= g9
{shuffle:
- Come in, friend. If your plates are bad, it's open. If they're not, it's open. #speaker:proptable #line:greet_foundry_proptable_019
- Bring me the plates. Or just sit there, and I'll do the strap on your shoulder. It's been bothering me. #speaker:proptable #line:greet_foundry_proptable_020
}
-> DONE

= g10
{shuffle:
- I counted down your left arm. Thirteen, a finger apart. That's how I did K-03's. Nobody told me to do yours. #speaker:proptable #line:greet_foundry_proptable_021
- There's a bundle under the stash bench, in oilcloth. It's yours. It's just steel. Nobody's hidden anything in it. #speaker:proptable #line:greet_foundry_proptable_022
}
-> DONE

= g11
{shuffle:
- Let's make something they never drew, K-04. I've had an idea for years. #speaker:proptable #line:greet_foundry_proptable_023
- Break it all, past Amber Dew. I've crossed it out of the book already, so there's nothing to bring back. #speaker:proptable #line:greet_foundry_proptable_024
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II PROVING BAY & ACOUSTIC CONSOLE (Teddy Vasquez-Moll, PRV-02).
// ---------------------------------------------------------------------------
=== greet_foundry_dubbing
{ band(trust_dubbing) * 3 + ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- 2:
    -> g2
- 3:
    -> g3
- 4:
    -> g4
- 5:
    -> g5
- 6:
    -> g6
- 7:
    -> g7
- 8:
    -> g8
- 9:
    -> g9
- 10:
    -> g10
- else:
    -> g11
}

= g0
{shuffle:
- Proving Bay's this way, PRV-02. Stand on the mark and hit something, and I'll tell you how it went. #speaker:dubbing #line:greet_foundry_dubbing_001
- I've padded it, but those slag blasts come through. Say if it's too loud. How do you swing, fast or slow? #speaker:dubbing #line:greet_foundry_dubbing_002
}
-> DONE

= g1
{shuffle:
- Walk across the grate for me? There, see the needles. I've got an old recording that walks just like that. #speaker:dubbing #line:greet_foundry_dubbing_003
- Do you hear the hammering? I timed it, I had nothing else on. It comes round every fourteen seconds. To the breath. #speaker:dubbing #line:greet_foundry_dubbing_004
}
-> DONE

= g2
{shuffle:
- There's a very low note under the Forge. Twenty-eight hertz. You feel it in your teeth. It was under Outpost-04 too. #speaker:dubbing #line:greet_foundry_dubbing_005
- Say that again, into this? I'm only checking it against the last one who stood there. He was quieter. #speaker:dubbing #line:greet_foundry_dubbing_006
}
-> DONE

= g3
{shuffle:
- Pull up a crate. The targets are ready, they'll burn you or drag you, your choice. Get your breath first. #speaker:dubbing #line:greet_foundry_dubbing_007
- Listen to that pipe. It keeps time with the big transformer. I've been tapping my foot all day. #speaker:dubbing #line:greet_foundry_dubbing_008
}
-> DONE

= g4
{shuffle:
- That hammer isn't a hammer. It's a speaker, up in the roof. I went up a ladder. I wish I hadn't. #speaker:dubbing #line:greet_foundry_dubbing_009
- Say something into this, whatever comes. I want to know if it's on their list. I hope it isn't. #speaker:dubbing #line:greet_foundry_dubbing_010
}
-> DONE

= g5
{shuffle:
- There's a sound in Amber Dew nobody put there, between the hums. I play it to myself at night. #speaker:dubbing #line:greet_foundry_dubbing_011
- What you shout when you swing, it's on a sheet here. Word for word. The sheet's older than you are. #speaker:dubbing #line:greet_foundry_dubbing_012
}
-> DONE

= g6
{shuffle:
- Come in, K-04. I got a tape out of the south duct. It's mostly wind. Then somebody says good night. #speaker:dubbing #line:greet_foundry_dubbing_013
- The needles all tip when you come through the nave. Every one. I say hello to you before you're here. #speaker:dubbing #line:greet_foundry_dubbing_014
}
-> DONE

= g7
{shuffle:
- If you run the Foundry backwards you can hear the joins. It's neat work. I think I know whose it is. #speaker:dubbing #line:greet_foundry_dubbing_015
- Look at them shake. The targets do it too, before you've reached the line. Stay back here a while. #speaker:dubbing #line:greet_foundry_dubbing_016
}
-> DONE

= g8
{shuffle:
- You can talk. I pulled their plug out. Three minutes. I usually just sit and breathe. #speaker:dubbing #line:greet_foundry_dubbing_017
- It's off. It's properly off. I've got the fuse here in my shoe, if you want to see it. #speaker:dubbing #line:greet_foundry_dubbing_018
}
-> DONE

= g9
{shuffle:
- My friend. Say which channel, and I'll wipe you off it. It's no bother, I like the quiet it leaves. #speaker:dubbing #line:greet_foundry_dubbing_019
- Hear that? Just the low note, and nobody on top. I kept it on for you. #speaker:dubbing #line:greet_foundry_dubbing_020
}
-> DONE

= g10
{shuffle:
- That voice tape's inside the console now, behind the fan. They'd have to take the whole thing apart. #speaker:dubbing #line:greet_foundry_dubbing_021
- Let me record you swinging once, badly. Just swing it any old way. They won't have that one. #speaker:dubbing #line:greet_foundry_dubbing_022
}
-> DONE

= g11
{shuffle:
- The tape's going, my friend. Say something, or don't. I'll know it was you by the breathing. #speaker:dubbing #line:greet_foundry_dubbing_023
- When it all winds down in here, I'd like yours to be the last sound on the tape. #speaker:dubbing #line:greet_foundry_dubbing_024
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II LOGISTICS DISPENSER / STASH LOCKER (Sunil Abernathy-Kowal, LOG-02).
// ---------------------------------------------------------------------------
=== greet_foundry_vending
{
- vend_bricks >= 2 && pick < 50:
    -> foundry_vending_bricks
- not early_ward() && deaths >= 4 && pick >= 50:
    -> foundry_vending_deaths
}
{ ambient_band():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= foundry_vending_bricks
{shuffle:
- That's {vend_bricks} bricks you've had out of this hopper, LOG-02. I felt every one go past. I'm sorry. #speaker:vending #line:greet_foundry_vending_001
- Brick. I heard it go. It isn't the chute, honestly. It's the list they gave me to load it by. #speaker:vending #line:greet_foundry_vending_002
}
-> DONE

= foundry_vending_deaths
{shuffle:
- They've brought you up {deaths} times. I put cold strips in your locker. Top shelf, on the left. #speaker:vending #line:greet_foundry_vending_003
- {deaths} times back, and the handle's worn to your palm. I don't oil that side. It'd feel like somebody else's. #speaker:vending #line:greet_foundry_vending_004
}
-> DONE

= g0
{shuffle:
- LOG-02, stash and lockers for Outpost II. Yours is the third one along. I gave it a wipe. #speaker:vending #line:greet_foundry_vending_005
- Scrip in, or get your own things out, it's all the same door. Pull hard, the heat swells it. #speaker:vending #line:greet_foundry_vending_006
- Mind the keypad, it's melted a bit at the seven. It only wants Foundry scrip. #speaker:vending #line:greet_foundry_vending_007
}
-> DONE

= g1
{shuffle:
- Your heat plates were folded up in there before your lift came down. It wasn't me. I'd have left a note. #speaker:vending #line:greet_foundry_vending_008
- If you hear tapping behind the wall, that's a wrench. In threes. It's how I stay awake. #speaker:vending #line:greet_foundry_vending_009
- You put your left hand on that latch, wait, then pull. There was one before you who did the same. #speaker:vending #line:greet_foundry_vending_010
}
-> DONE

= g2
{shuffle:
- It isn't luck, what comes out of LOG-02. They weigh it before you touch it. I only found that out by looking. #speaker:vending #line:greet_foundry_vending_011
- These boxes never saw a forge. There's no mark on them anywhere. I'm the one stacking them, and I don't know where they're from. #speaker:vending #line:greet_foundry_vending_012
- I was counting in threes, back here. It's fours today. I keep losing my place and thinking about the door. #speaker:vending #line:greet_foundry_vending_013
}
-> DONE

// ---------------------------------------------------------------------------
// OUTPOST II TRANSIT GATE (Ludo Fennimore, GATE-02).
// ---------------------------------------------------------------------------
=== greet_foundry_gate
{ ambient_act():
- 1:
    -> g0
- 2:
    -> g1
- 3:
    -> g2
- else:
    -> g3
}

= g0
{shuffle:
- East gate's up to pressure. I can do you Sodium Lightbox, Ferrofluid Forge or Amber Dew. None of them's nice. #speaker:gate #line:greet_foundry_gate_001
- It's ready, K-04. Which way in Sector Two? I'll walk you to the line, my legs need it. #speaker:gate #line:greet_foundry_gate_002
- Mind your boots on those pins while it cycles. I lost a good pair there. #speaker:gate #line:greet_foundry_gate_003
}
-> DONE

= g1
{shuffle:
- My ears should pop on the way down to the Forge. They don't. The gauge says we haven't moved. #speaker:gate #line:greet_foundry_gate_004
- I'd pulled the lever before I heard you coming. I was thinking about my dinner, and there it was, open. #speaker:gate #line:greet_foundry_gate_005
- Here's your ticket. There's the same three places on the back, again. I fold it over so I don't see. #speaker:gate #line:greet_foundry_gate_006
}
-> DONE

= g2
{shuffle:
- I've marked the sill with soapstone. If the line doesn't meet up, the floor's been swapped. Wait for me then. #speaker:gate #line:greet_foundry_gate_007
- It doesn't go down, this lift. It goes round. I put a cup of water on the floor once and watched it. #speaker:gate #line:greet_foundry_gate_008
- Get your heat shield filled before Amber Dew. Cobalt Leviathan's past the upper manifold, and it's not in a hurry. #speaker:gate #line:greet_foundry_gate_009
}
-> DONE

= g3
{shuffle:
- You're cleared. The Outpost III lift's been standing there with its door open. I said you'd be along. #speaker:gate #line:greet_foundry_gate_010
- There are twelve of them waiting past the lower door. I took them some water. They said thank you and didn't drink it. #speaker:gate #line:greet_foundry_gate_011
- Nobody ever bolted the east gate. There's just a green lamp. I think about how long I've stood here watching it. #speaker:gate #line:greet_foundry_gate_012
}
-> DONE
