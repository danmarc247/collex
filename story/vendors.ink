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
- Everything's final. Three crates came today, all stamped with the same lot number. Counted twice. #speaker:merchant #line:greet_merchant_014
- You check my shelf labels twice every visit. Started checking them myself. #speaker:merchant #line:greet_merchant_015
- What do you need? Pulled your boot size before you knocked. Force of habit, I hope. #speaker:merchant #line:greet_merchant_016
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
- Lukewarm by design—keeps you calm, keeps you dull. Never meant to see that memo. #speaker:merchant #line:greet_merchant_027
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
- Sit down first, K-04. Eat, then grab what you need off the rack. In that order. #speaker:merchant #line:greet_merchant_038
- Kept a locker dry behind the boiler. Three towels, one pair of thick wool socks. Yours. #speaker:merchant #line:greet_merchant_039
- Welcome back to Bay Four. Required wording, though I mean it today. #speaker:merchant #line:greet_merchant_040
}
-> DONE

= g10
{shuffle:
- Knew your boots on the third stair. Put a fresh canister on before the hatch clicked. #speaker:merchant #line:greet_merchant_041
- Rack's yours, bench is yours. Ask me what you actually want—I'll tell you what's in the crate. #speaker:merchant #line:greet_merchant_042
- They stock it, you buy it, they stock it again. At least tell me what you'd pick yourself. #speaker:merchant #line:greet_merchant_043
}
-> DONE

= g11
{shuffle:
- Whatever waits down in Sub-Level 00, K, I'm glad I ditched the index cards last week. #speaker:merchant #line:greet_merchant_044
- Empty the crate if you like. Rather you carry it than watch it refill overnight. #speaker:merchant #line:greet_merchant_045
- Grab some licorice. Synthetic wax, zero sugar—only item in this bay nobody audits. #speaker:merchant #line:greet_merchant_046
}
-> DONE

// ---------------------------------------------------------------------------
// OPTICS & RIGGING TECH (Marguerite Okonkwo-Bell, arc-shield goggles indoors).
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
- Come closer. When the rain stops, keep your eyes on the concrete till I say. #speaker:gaffer #line:greet_gaffer_022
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
- Listen. If the overhead rigs ever drop dead at once, scramble for the walls—stay off center floor. #speaker:gaffer #line:greet_gaffer_029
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
// RECORDS & COMPLIANCE OFFICER (Philippa Marrow, Continuity archives).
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
- Friction stands at {friction}. Inquiries begin above fifty. I tell them I have not reached your leaf. #speaker:supervisor #line:greet_supervisor_003
- {friction} on your record. I typed the formal warning, then used its back for supply notes. #speaker:supervisor #line:greet_supervisor_004
}
-> DONE

= g0
{shuffle:
- Entered in the ledger. Mind the wet ink. #speaker:supervisor #line:greet_supervisor_005
- One moment. An interrupted line forces a fresh page. #speaker:supervisor #line:greet_supervisor_006
- Stamp. Stamp. State your business. #speaker:supervisor #line:greet_supervisor_007
}
-> DONE

= g1
{shuffle:
- Logged. Three incident reports arrived from three sectors on the exact same second. I checked my watch. #speaker:supervisor #line:greet_supervisor_008
- One moment. A repair order for tomorrow's patrol sat dry in my tray at dawn. #speaker:supervisor #line:greet_supervisor_009
- Stamp. State what you need; the form filled itself out before you sat down. #speaker:supervisor #line:greet_supervisor_010
}
-> DONE

= g2
{shuffle:
- I noted that you caught the timestamps—in the paper ledger, off the terminal. #speaker:supervisor #line:greet_supervisor_011
- One moment. The bound ledger ends at page four hundred. Nobody upstairs knows what follows. #speaker:supervisor #line:greet_supervisor_012
- Stamp. Lower your voice. Thin glass carries. #speaker:supervisor #line:greet_supervisor_013
}
-> DONE

= g3
{shuffle:
- You are back. Every column balances today for once. #speaker:supervisor #line:greet_supervisor_014
- Signed in. You cleared the lower alleys in half the projected time. #speaker:supervisor #line:greet_supervisor_015
- One moment while I stamp your slip. There is a chair behind you. #speaker:supervisor #line:greet_supervisor_016
}
-> DONE

= g4
{shuffle:
- You are back. My paper entry and the terminal archive parted ways overnight again. #speaker:supervisor #line:greet_supervisor_017
- Logged. Your injury report arrived before you cleared the gate this morning. #speaker:supervisor #line:greet_supervisor_018
- One moment. Looking for a nib turned up a third cabinet drawer of K-series dossiers. #speaker:supervisor #line:greet_supervisor_019
}
-> DONE

= g5
{shuffle:
- You are back. Your orders still arrive sealed; I leave them unopened now. #speaker:supervisor #line:greet_supervisor_020
- Entered in the ledger. I file discrepancies every week and receive silence back. #speaker:supervisor #line:greet_supervisor_021
- Closer to the tray. This glazing is thinner than specified. #speaker:supervisor #line:greet_supervisor_022
}
-> DONE

= g6
{shuffle:
- Step inside, K-04. Hot water on the shelf—no tea leaves, only steam. #speaker:supervisor #line:greet_supervisor_023
- Recorded in iron-gall ink. It resists overnight erasures. #speaker:supervisor #line:greet_supervisor_024
- Step clear of the threshold strip; it logs dwell time. #speaker:supervisor #line:greet_supervisor_025
}
-> DONE

= g7
{shuffle:
- Step in. I left the stamp dry for an hour just to hear the room. #speaker:supervisor #line:greet_supervisor_026
- Logged. No column existed for unscheduled returns, so I ruled one in. #speaker:supervisor #line:greet_supervisor_027
- Quietly. A pickup sits in the rear duct; my coat muffles most of it. #speaker:supervisor #line:greet_supervisor_028
}
-> DONE

= g8
{shuffle:
- You arrived. The pre-printed sheets under your number stop three pages from now. #speaker:supervisor #line:greet_supervisor_029
- I keep a pocket ledger inside my coat for everything ordered omitted. #speaker:supervisor #line:greet_supervisor_030
- Hold this brass stamp a moment. Half a kilo steadies a trembling wrist. #speaker:supervisor #line:greet_supervisor_031
}
-> DONE

= g9
{shuffle:
- You arrived. This looks like the final audit. #speaker:supervisor #line:greet_supervisor_032
- I set the pen aside to see what a shift looks like unrecorded. #speaker:supervisor #line:greet_supervisor_033
- Sit down. I submitted a blank quarterly report last week and received a commendation. #speaker:supervisor #line:greet_supervisor_034
}
-> DONE

= g10
{shuffle:
- You arrived. The final sheet stands blank; take it. #speaker:supervisor #line:greet_supervisor_035
- I wrote nothing today. Kept the cap on the pen. #speaker:supervisor #line:greet_supervisor_036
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
- By my count the hopper owes you something decent. Machine ignores my count. #speaker:vending #line:greet_vending_002
- {vend_bricks} bricks dropped so far. Bad hopper springs—I'd warn you if it were rigged. #speaker:vending #line:greet_vending_003
- Ballast brick keeps the counterweight level. Bad luck catching it. #speaker:vending #line:greet_vending_004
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
- Zero luck inside this chassis—every drop gets weighed and sorted up top. #speaker:vending #line:greet_vending_016
- I used to count the coins in threes. Tonight it's fours. Keeps me awake. #speaker:vending #line:greet_vending_017
- Drop gets picked before your fingers touch the lever. Figured you'd want the straight version. #speaker:vending #line:greet_vending_018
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
- Come up. Your thumb sits in that grip wear like you've broken in two poles already. #speaker:proptable #line:greet_proptable_009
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
- Come in. Unplugged the booth monitor—three minutes before the relay trips. Sit. #speaker:dubbing #line:greet_dubbing_017
- Speak free. Recorder pins are pulled—checked both contacts twice. #speaker:dubbing #line:greet_dubbing_018
}
-> DONE

= g9
{shuffle:
- Hold on—name the channel and I'll wipe the track clean. Got bulk eraser oil and all night. #speaker:dubbing #line:greet_dubbing_019
- Hear that? Dead line. Zero carrier tone. Sat an hour with it before you knocked. #speaker:dubbing #line:greet_dubbing_020
}
-> DONE

= g10
{shuffle:
- That laugh spool's still locked in Odalys's drawer beside the umbrella. Nobody's heard a second of it. #speaker:dubbing #line:greet_dubbing_021
- Give me one sound off their sheet—drop a mug, scrape a boot. Rolling tape now. #speaker:dubbing #line:greet_dubbing_022
}
-> DONE

= g11
{shuffle:
- Wait—tape's rolling. Say a word, or just breathe. Keeping it either way. #speaker:dubbing #line:greet_dubbing_023
- When the pumps cut out, yours stays last on the master spool. #speaker:dubbing #line:greet_dubbing_024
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
- Visor in the cradle, K-04. Gloves off the quartz; oil clouds the focus ring. #speaker:solis #line:greet_solis_004
- Optics Bay. Hold behind the brass strip while the 400nm beam zeroes. #speaker:solis #line:greet_solis_005
- Leave the prism housing alone. Rust grit scores coated glass on contact. #speaker:solis #line:greet_solis_006
}
-> DONE

= g1
{shuffle:
- Pulled three returned visors off the rack today. Identical micro-fracture at forty-five degrees on all three. #speaker:solis #line:greet_solis_007
- Logged your focal drift before powering the collimator. Matched to half a milliradian. #speaker:solis #line:greet_solis_008
- My spectral meter caught a 400nm bleed coming straight through solid concrete on the east wall. #speaker:solis #line:greet_solis_009
}
-> DONE

= g2
{shuffle:
- Found a passive optical tap glued inside your brow rim. Removed it. #speaker:solis #line:greet_solis_010
- Keep checking the ceiling seams, K-04. Anyone asks, I'll log cervical stiffness. #speaker:solis #line:greet_solis_011
- Turn the helmet face-down on the rubber mat before speaking. The brow mic picks up duct resonance. #speaker:solis #line:greet_solis_012
}
-> DONE

= g3
{shuffle:
- Left shoulder's riding half a centimetre high. Step under the cyan ring; optics wait. #speaker:solis #line:greet_solis_013
- Collimator's at working temp. Sit—acid mist fogs uncoated glass every forty minutes. #speaker:solis #line:greet_solis_014
- Chin on the rest. Eyes level. Answer without nodding when I check your tracking. #speaker:solis #line:greet_solis_015
}
-> DONE

= g4
{shuffle:
- Ran an ultrasonic thickness scan on Corridor Nine after your sweep. Hollow drywall behind painted concrete. #speaker:solis #line:greet_solis_016
- Sodium glare kills edge acuity on purpose—keeps your pupils contracted past the wall seams. #speaker:solis #line:greet_solis_017
- Left reticle sits square, though the batch etched under the bezel predates your activation by three years. #speaker:solis #line:greet_solis_018
}
-> DONE

= g5
{shuffle:
- Central ordered peak reticle luminance. Dropped you two stops; migraines ruin aim. #speaker:solis #line:greet_solis_019
- When the overhead condensers cycle off, keep your eyes level. Those upper trusses carry zero load. #speaker:solis #line:greet_solis_020
- Step closer while I cap the diagnostic lens. Looks strange; buys thirty seconds of blind feed. #speaker:solis #line:greet_solis_021
}
-> DONE

= g6
{shuffle:
- Good timing, K-04. Set aside a fresh anti-halide wafer and dry lube for that squeaking shoulder hinge. #speaker:solis #line:greet_solis_022
- Mind the micrometer. That polycarbonate shell has outlasted three lab benches. #speaker:solis #line:greet_solis_023
- Rest your elbows on the steel mat. Filtered air runs cleanest at this end of the bay. #speaker:solis #line:greet_solis_024
}
-> DONE

= g7
{shuffle:
- Loss Prevention requested your full gaze-vector trace. Uploaded a blank calibration sweep instead. #speaker:solis #line:greet_solis_025
- Pocket this spare blue wafer. In heavy brine mist, lock onto one true vertical and walk straight to it. #speaker:solis #line:greet_solis_026
- Security asked whether you questioned the overhead arrays. Told them you complained about dry eyes. #speaker:solis #line:greet_solis_027
}
-> DONE

= g8
{shuffle:
- Hear me clearly: if every array kills at once, hug the concrete perimeter and stay off the center floor. #speaker:solis #line:greet_solis_028
- Held back your biometric uploads for two full shifts. Nobody upstairs even noticed the gap. #speaker:solis #line:greet_solis_029
- Keep this split prism. Look at the ceiling corners through the beveled edge—easier than explaining. #speaker:solis #line:greet_solis_030
}
-> DONE

= g9
{shuffle:
- Calibration hood's lowered, K-04. Zero lens coverage inside this booth—drop your shoulders. #speaker:solis #line:greet_solis_031
- Kept an unlisted optical seal kit in the bottom drawer. Built to your exact brow radius. #speaker:solis #line:greet_solis_032
- Stop in whenever the brine gets under your collar. Running two bench heaters off-book. #speaker:solis #line:greet_solis_033
}
-> DONE

= g10
{shuffle:
- Sight through this loupe at the upper duct weld. Confirm I'm not hallucinating that seam. #speaker:solis #line:greet_solis_034
- I'll keep Outpost-04's collimator square as long as power holds. Past the outer lock, trust your own eyes. #speaker:solis #line:greet_solis_035
- Forty shifts behind this glass. First operator to check the mirror and then actually meet my eyes. #speaker:solis #line:greet_solis_036
}
-> DONE

= g11
{shuffle:
- Forms are locked away, K-04. Nothing on this bench goes upstairs tonight. #speaker:solis #line:greet_solis_037
- Down in Sub-Level 00, shatter the main flood lamp first. Let your eyes adjust in real dark. #speaker:solis #line:greet_solis_038
- Ground this clear wafer from K-03's old file specs. Zero reticle overlay—just plain sight. #speaker:solis #line:greet_solis_039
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
- Resetting your sector... gate. Resetting the gate. Long shift. #speaker:kroll #line:greet_kroll_001
- Checking next wave... lift pressure. Checking lift pressure. Ignore me. #speaker:kroll #line:greet_kroll_002
- Purging unit... yesterday's shift buffer. Moving on. #speaker:kroll #line:greet_kroll_003
}
-> DONE

= g0
{shuffle:
- Call your zone. Stay clear of the grate till the pins drop. #speaker:kroll #line:greet_kroll_004
- Key your mic once. Radio checks clean, then you deploy. #speaker:kroll #line:greet_kroll_005
- Shaft's locked till the gauge hits green. Wait for the click. #speaker:kroll #line:greet_kroll_006
}
-> DONE

= g1
{shuffle:
- Three distress pings on one second from three sealed zones. Bad bus or bad joke. #speaker:kroll #line:greet_kroll_007
- Key up. Good—my board logged your return before you cleared Deck Two. #speaker:kroll #line:greet_kroll_008
- Depth needle's glued at zero across three shafts. Swapped the sensor twice. #speaker:kroll #line:greet_kroll_009
}
-> DONE

= g2
{shuffle:
- Logged those timestamp gaps in pencil. Off-terminal. #speaker:kroll #line:greet_kroll_010
- Keep it low near the vent shaft. Acoustic carry runs straight upstairs. #speaker:kroll #line:greet_kroll_011
- Pins are armed. Going off-route, warn me first so I leave comms live. #speaker:kroll #line:greet_kroll_012
}
-> DONE

= g3
{shuffle:
- Back in one piece. Signal dipped by the east sump—stay clear of wet junction boxes. #speaker:kroll #line:greet_kroll_013
- Gate Four's green. Catch your breath first; shift clock's dead anyway. #speaker:kroll #line:greet_kroll_014
- Hold on—clearing Corroded Noir telemetry. Done. You're logged in. #speaker:kroll #line:greet_kroll_015
}
-> DONE

= g4
{shuffle:
- Morning board wiped my sump-pressure flags again. Paper strip stays in my drawer. #speaker:kroll #line:greet_kroll_016
- Relay printer spat your debrief four minutes before you left. Taped over the slot. #speaker:kroll #line:greet_kroll_017
- Pinged the older K-channels on nights. Dead carrier on all of them. #speaker:kroll #line:greet_kroll_018
}
-> DONE

= g5
{shuffle:
- Stopped opening Central's dispatches. Same corridor, fresh timestamp. #speaker:kroll #line:greet_kroll_019
- Step up to the panel. Overhead pickup sits left of the clock—stay under my elbow. #speaker:kroll #line:greet_kroll_020
- Digital bus resets clean at 05:00. Grease pencil on the glass doesn't. #speaker:kroll #line:greet_kroll_021
}
-> DONE

= g6
{shuffle:
- Held Channel Two open all night for you, K-04. Worth the write-up. #speaker:kroll #line:greet_kroll_022
- Clean sweep in the wet alleys. Steady pacing on radar—no panic spikes. #speaker:kroll #line:greet_kroll_023
- Keep wet mud off my floor grates. Valves will be green in ten seconds. #speaker:kroll #line:greet_kroll_024
}
-> DONE

= g7
{shuffle:
- Caught that long pause by the lower drain. Left it off the shift log. #speaker:kroll #line:greet_kroll_025
- Carry my own logbook on nights—every dropped call Central erases by dawn. #speaker:kroll #line:greet_kroll_026
- Pre-printed dispatch stack has three sheets left under your number. #speaker:kroll #line:greet_kroll_027
}
-> DONE

= g8
{shuffle:
- Pulled the uplink jack. Ninety seconds before Central notices. Speak quick. #speaker:kroll #line:greet_kroll_028
- Listened to the shaft winches on nights. Lift sits still; the walls cycle around it. #speaker:kroll #line:greet_kroll_029
- Hauling unlisted salvage? Walk past fast while I check my boots. #speaker:kroll #line:greet_kroll_030
}
-> DONE

= g9
{shuffle:
- Heard your transponder from Landing Two, crisp signal. Gate's yours. #speaker:kroll #line:greet_kroll_031
- Hot water behind the rack—tin mug's clean. Drink before the next drop. #speaker:kroll #line:greet_kroll_032
- Step behind the ballast tanks if you need five minutes off-sensor. #speaker:kroll #line:greet_kroll_033
}
-> DONE

= g10
{shuffle:
- Dropped my headset an hour ago. Zero calls from Central. Best silence all year. #speaker:kroll #line:greet_kroll_034
- Gate bolt was never wired to Central. Pulled it by hand ten minutes ago. #speaker:kroll #line:greet_kroll_035
- Hit a dead end on the schematic down low? Lean on it—half those walls aren't concrete. #speaker:kroll #line:greet_kroll_036
}
-> DONE

= g11
{shuffle:
- Final page in my logbook, K-04. Leaving it blank. #speaker:kroll #line:greet_kroll_037
- Shaft's green. Whatever breaks in Sub-Level 00, your folder's gone from this desk. #speaker:kroll #line:greet_kroll_038
- Move out. Headset stays on—call in when you reach the bottom. #speaker:kroll #line:greet_kroll_039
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
- Shake slag dust off your cuffs before you lean on the food rack. Coolant, salt tablets, seals—pick. #speaker:merchant #line:greet_foundry_merchant_007
- Call it fast—vents under this grate kick up forty-two degrees every nine minutes. #speaker:merchant #line:greet_foundry_merchant_008
- Pinch your rubber seals before hitting the Lightbox. Heat cracks cheap stock clean in half. #speaker:merchant #line:greet_foundry_merchant_009
}
-> DONE

= g1
{shuffle:
- Uncrated twelve tins of coolant labeled FOUNDRY WEST—every last tin poured from the same serial mould. #speaker:merchant #line:greet_foundry_merchant_010
- You check every expiry stamp before paying. Good habit down here; Purchasing dumps expired stock on the smelters. #speaker:merchant #line:greet_foundry_merchant_011
- Cleats and heat liners were already stacked in your gauge when I unlocked Bay Two. Left them on the slat board. #speaker:merchant #line:greet_foundry_merchant_012
}
-> DONE

= g2
{shuffle:
- Requisition slip for your shift printed at 05:00 while the hoist was still empty. Let's just trade. #speaker:merchant #line:greet_foundry_merchant_013
- Hardware left, coolant right. Save questions about Foundry manifests for outside the mic cone. #speaker:merchant #line:greet_foundry_merchant_014
- Keep scrip clips inside your chest pouch. Acid vapour in the nave chews spring steel overnight. #speaker:merchant #line:greet_foundry_merchant_015
}
-> DONE

= g3
{shuffle:
- Back off the furnace grates. Faceplate's red with slag glare—seals still holding? #speaker:merchant #line:greet_foundry_merchant_016
- Boiler sits ten feet from an active smelter and still holds sixty-three point seven. Stopped fighting it. #speaker:merchant #line:greet_foundry_merchant_017
- Fresh coolant off the ice tray. Press one canister to your collar before you pop the lid. #speaker:merchant #line:greet_foundry_merchant_018
}
-> DONE

= g4
{shuffle:
- Back early. Foundry terminal clocked you through the airlock four minutes before the cage hit bottom. #speaker:merchant #line:greet_foundry_merchant_019
- Slag chutes rattle every rivet on this counter, yet my coffee gauge hasn't twitched a tenth of a degree. #speaker:merchant #line:greet_foundry_merchant_020
- Beat Central's schedule again. Good—I'll log your draw ten minutes late just to scramble the sheet. #speaker:merchant #line:greet_foundry_merchant_021
}
-> DONE

= g5
{shuffle:
- Amber lamp above the shutter flickers whenever Purchasing audits stock. I freeze till it drops green. #speaker:merchant #line:greet_foundry_merchant_022
- Morning freight chute dropped ferrofluid cleats ten minutes before your Forge orders came through. #speaker:merchant #line:greet_foundry_merchant_023
- Watch your voice by the dumbwaiter. Dropped a tin cup down there Tuesday; Security rang in nine seconds. #speaker:merchant #line:greet_foundry_merchant_024
}
-> DONE

= g6
{shuffle:
- Still upright after the Forge, K-04. Stashed two chilled vials behind the insulation baffle for you. #speaker:merchant #line:greet_foundry_merchant_025
- Rest a boot on the pipe rail. Magnetic sludge packs straight into knee bearings—I can hear it grinding. #speaker:merchant #line:greet_foundry_merchant_026
- Half the shifts never come back past the Lightbox. Still wash two extra cups every morning anyway. #speaker:merchant #line:greet_foundry_merchant_027
}
-> DONE

= g7
{shuffle:
- Kept one ration canister scalding behind the exhaust manifold. Saw your hands shaking on the grate. #speaker:merchant #line:greet_foundry_merchant_028
- Tried ringing up those cleats at zero scrip. Terminal bounced the price straight back to forty. #speaker:merchant #line:greet_foundry_merchant_029
- Grab extra heat gaskets. I'll log them lost to steam rupture—happens twice a week anyway. #speaker:merchant #line:greet_foundry_merchant_030
}
-> DONE

= g8
{shuffle:
- Talk while the crucible exhaust roars. Fan cuts out, switch straight back to asking about rubber rings. #speaker:merchant #line:greet_foundry_merchant_031
- Shipping manifest listed your exact chest gauge instead of a name. Packed before we ever left upstairs. #speaker:merchant #line:greet_foundry_merchant_032
- Take the spare coolant and cleats. Rather clear the shelf than inventory them at 04:00. #speaker:merchant #line:greet_foundry_merchant_033
}
-> DONE

= g9
{shuffle:
- Sit a second, K-04. Cold water under the counter, salt tabs beside it, cleats on the peg. Water first. #speaker:merchant #line:greet_foundry_merchant_034
- Claimed a dry footlocker behind Bay One's steam shield. Took two wire brushes to clear the slag crust. #speaker:merchant #line:greet_foundry_merchant_035
- Welcome to Sodium Sanctuary—printed right on the depot card. Shoved the card under a loose floor plate. #speaker:merchant #line:greet_foundry_merchant_036
}
-> DONE

= g10
{shuffle:
- Hear your cleats ringing clear down the nave catwalk. Breathe easier the second that clatter starts up again. #speaker:merchant #line:greet_foundry_merchant_037
- Counter's open, shelf's open, and I tore two blank pages out of the depot ledger for whatever you're tracking. #speaker:merchant #line:greet_foundry_merchant_038
- Ignore the highlighted kit on the front tray. Point at what you actually want. #speaker:merchant #line:greet_foundry_merchant_039
}
-> DONE

= g11
{shuffle:
- Strip the rack bare if you need it, K-04. Better on your back than returned to Purchasing. #speaker:merchant #line:greet_foundry_merchant_040
- Double-check those collar rings past Amber Dew. Saw what came back from the condensers last month. #speaker:merchant #line:greet_foundry_merchant_041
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
- Stop asking why the Lightbox floods aim full-blast at bricked alleys. Central audits breaker load, and I need this bench. #speaker:gaffer #line:greet_foundry_gaffer_002
- Work order demanded zero tint on your furnace visor. Would've cooked your retinas in ten minutes—ignored it. #speaker:gaffer #line:greet_foundry_gaffer_003
}
-> DONE

= g0
{shuffle:
- Helmet in the iron clamp. Keep sweaty gloves off the amber quartz; salt burns right into hot glass. #speaker:gaffer #line:greet_foundry_gaffer_004
- Sodium vapour in the Lightbox blinds bare optics in six seconds. Stand still and let me set the baffle. #speaker:gaffer #line:greet_foundry_gaffer_005
- Bay Two—heat mantles, shutter torque, Chassis Profiles. Call your build and keep your shoulders square. #speaker:gaffer #line:greet_foundry_gaffer_006
}
-> DONE

= g1
{shuffle:
- Pulled three scorched furnace rims out of salvage today—same warped latch, same slag pock on the left cheek. #speaker:gaffer #line:greet_foundry_gaffer_007
- Your visor dropped straight into my jig without touching the thumbscrew. Somebody pre-set my bench. #speaker:gaffer #line:greet_foundry_gaffer_008
- Kilowatts burning over bricked-up Foundry bays all shift. Somebody upstairs pays the coal bill just for shadows. #speaker:gaffer #line:greet_foundry_gaffer_009
}
-> DONE

= g2
{shuffle:
- Snipped a hair-thin telemetry lead tucked inside your thermal gasket. Hand over the helmet. #speaker:gaffer #line:greet_foundry_gaffer_010
- Touched a painted-over inspection port behind Lamp Six—glass was hot from breath on the other side, not the bulb. #speaker:gaffer #line:greet_foundry_gaffer_011
- Steam vents rattle two seconds before blowing. Hug the outer girders; cooler floor, thinner sensor line. #speaker:gaffer #line:greet_foundry_gaffer_012
}
-> DONE

= g3
{shuffle:
- Back in Bay Two with yellow residue baked right across your brow. Stand under the air jet. #speaker:gaffer #line:greet_foundry_gaffer_013
- Heat baffle held clean through the grates. Heard you cleared the drop on both boots—good form. #speaker:gaffer #line:greet_foundry_gaffer_014
- Fighting seized shutter hinges since dawn. Grab that brass bar and pull left when I nod. #speaker:gaffer #line:greet_foundry_gaffer_015
}
-> DONE

= g4
{shuffle:
- Hammered an anchor bolt into the west smelter bulkhead yesterday—punched straight into hollow sheet tin. #speaker:gaffer #line:greet_foundry_gaffer_016
- Slag pit glows bright orange from the catwalk. Held a wrench six inches over it—barely lukewarm. #speaker:gaffer #line:greet_foundry_gaffer_017
- Blinding floodlights keep boots off the bulkheads so nobody knocks and hears the hollow ring. Knock anyway. #speaker:gaffer #line:greet_foundry_gaffer_018
}
-> DONE

= g5
{shuffle:
- Central pushed for peak sodium output over your patrol lane. Choked the ballast back thirty percent. #speaker:gaffer #line:greet_foundry_gaffer_019
- Ignore the flood cones; read the girder shadows on the floor. Shadows tell you where the real beams sit. #speaker:gaffer #line:greet_foundry_gaffer_020
- Step right up beside the blower fan. Smelter roar drowns out the overhead mics. #speaker:gaffer #line:greet_foundry_gaffer_021
}
-> DONE

= g6
{shuffle:
- Good, K-04. Stashed a fresh MK-II heat filter and lithium grease under the rag—logged the box cracked. #speaker:gaffer #line:greet_foundry_gaffer_022
- Heavy weld goggles cover a sleepless shift fine. Mostly keep slag sparks out of my lashes. #speaker:gaffer #line:greet_foundry_gaffer_023
- Clean visor housing, zero pits on the hinge. You actually cool the shell down between runs. #speaker:gaffer #line:greet_foundry_gaffer_024
}
-> DONE

= g7
{shuffle:
- Loss Prevention asked for your core-temp curve inside the Forge. Sent up a clean clipboard. #speaker:gaffer #line:greet_foundry_gaffer_025
- Slip this amber offcut in your belt pouch. Holds sharp contrast when Amber Dew fogs the grates. #speaker:gaffer #line:greet_foundry_gaffer_026
- Internal Security asked whether you tapped the west furnace plating. Told them you came in for visor rivets. #speaker:gaffer #line:greet_foundry_gaffer_027
}
-> DONE

= g8
{shuffle:
- Furnace banks ever drop black all at once, grab the outer iron struts and stay clear of center grates. #speaker:gaffer #line:greet_foundry_gaffer_028
- Quit uploading ballast wattage logs two months back. Kept a duffel packed by the hoist—nobody even called. #speaker:gaffer #line:greet_foundry_gaffer_029
- Take this spare brass lens ring. Look past the west smelter shutter with it instead of asking me. #speaker:gaffer #line:greet_foundry_gaffer_030
}
-> DONE

= g9
{shuffle:
- Smelter baffle's dropped, K-04. Blind spot straight to the wall—park yourself on that iron crate. #speaker:gaffer #line:greet_foundry_gaffer_031
- Built an off-book arc mantle from salvaged furnace foil. Sized it to your shoulders by eye. #speaker:gaffer #line:greet_foundry_gaffer_032
- Amber glass cuts through the haze so you see the girders underneath, not just the heat shimmer. #speaker:gaffer #line:greet_foundry_gaffer_033
}
-> DONE

= g10
{shuffle:
- Drop the blast goggles when the lights kill, K-04. Every face down here's gray with furnace ash. #speaker:gaffer #line:greet_foundry_gaffer_034
- Holding these Foundry ballasts steady till the copper melts. Past the east bulkhead, trust your boots. #speaker:gaffer #line:greet_foundry_gaffer_035
- Sight up the crane truss through that dark tint. Spot the observation catwalk and the folding chair? #speaker:gaffer #line:greet_foundry_gaffer_036
}
-> DONE

= g11
{shuffle:
- Goggles stay on the hook today, K-04. Done shielding my eyes from a fake furnace. #speaker:gaffer #line:greet_foundry_gaffer_037
- Years rigging hot lamps over cold slag vats. Glad your hand's heading for the main breaker. #speaker:gaffer #line:greet_foundry_gaffer_038
- Take the spare mantle. Keep your knees bent and stay upright till Sub-Level 00. #speaker:gaffer #line:greet_foundry_gaffer_039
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
- Friction stands at {friction}. Loss Prevention reads any number above fifty aloud at morning roll. #speaker:supervisor #line:greet_foundry_supervisor_002
- {friction} entered on your Foundry dossier. I drafted each warning letter, then locked them in my desk. #speaker:supervisor #line:greet_foundry_supervisor_003
}
-> DONE

= g0
{shuffle:
- Stamp. State your Sector Two deployment. #speaker:supervisor #line:greet_foundry_supervisor_004
- Records, ARC-02. I verify furnace clearance before issuing bounties; central status lags behind reality. #speaker:supervisor #line:greet_foundry_supervisor_005
- Keep ferrofluid off the counter tray. Two carbon manifests are already ruined. #speaker:supervisor #line:greet_foundry_supervisor_006
}
-> DONE

= g1
{shuffle:
- Stamp. Identical crucible failure notices arrived from three bays on the same second. #speaker:supervisor #line:greet_foundry_supervisor_007
- One moment. A slag-vent repair voucher for tomorrow's shift arrived dry in my inbox at 04:00. #speaker:supervisor #line:greet_foundry_supervisor_008
- State your Chassis Profile aloud. The Foundry console already printed a guess; I prefer verification. #speaker:supervisor #line:greet_foundry_supervisor_009
}
-> DONE

= g2
{shuffle:
- I entered your duplicate batch numbers in permanent ink. Paper holds what databases discard. #speaker:supervisor #line:greet_foundry_supervisor_010
- Speak low by the pass-through tray. Vibration along the pane feeds the wall pickup. #speaker:supervisor #line:greet_foundry_supervisor_011
- Every morning at 05:00 the Foundry shift ledger reverts to yesterday's totals. #speaker:supervisor #line:greet_foundry_supervisor_012
}
-> DONE

= g3
{shuffle:
- Returned upright. Your transponder signal held clear through the Forge magnets. #speaker:supervisor #line:greet_foundry_supervisor_013
- Fresh Foundry contracts are posted. Pass your card under the glass; sit while the stamp dries. #speaker:supervisor #line:greet_foundry_supervisor_014
- Form 11-B for the next drop. Sign on the lower line; take a second if your fingers are stiff. #speaker:supervisor #line:greet_foundry_supervisor_015
}
-> DONE

= g4
{shuffle:
- Returned. I added a third ledger column: my count, Central's revision, and what actually entered the bay. #speaker:supervisor #line:greet_foundry_supervisor_016
- The Foundry console queued your med-bay trauma slip five minutes before you deployed. #speaker:supervisor #line:greet_foundry_supervisor_017
- These lower drawers hold archived K-series Foundry vouchers. Several share your exact signature slant. #speaker:supervisor #line:greet_foundry_supervisor_018
}
-> DONE

= g5
{shuffle:
- Your Foundry orders wait sealed on the blotter. I already know which zone they name. #speaker:supervisor #line:greet_foundry_supervisor_019
- Iron-gall ink stays put. On bad mornings I stamp my own cuff to verify the date. #speaker:supervisor #line:greet_foundry_supervisor_020
- Lean closer to the slot. Ballistic glazing does not flex under an elbow—this pane did. #speaker:supervisor #line:greet_foundry_supervisor_021
}
-> DONE

= g6
{shuffle:
- Step inside, K-04. Boiled water sits behind the register—one clean tin mug, yours. #speaker:supervisor #line:greet_foundry_supervisor_022
- I recorded your Amber Dew clearance in iron-gall ink. Overnight sweeps cannot bleach it. #speaker:supervisor #line:greet_foundry_supervisor_023
- Stand clear of the rubber mat by the sill. Pressure contacts log every minute we talk. #speaker:supervisor #line:greet_foundry_supervisor_024
}
-> DONE

= g7
{shuffle:
- Step in. Left the brass stamp shelved for an hour to hear the furnace ducts settle. #speaker:supervisor #line:greet_foundry_supervisor_025
- I ruled an extra column in the Foundry ledger for unscheduled survivals. Yours fills half the page. #speaker:supervisor #line:greet_foundry_supervisor_026
- Quietly. That rear louver vents straight toward Security; my wool scarf only dampens highs. #speaker:supervisor #line:greet_foundry_supervisor_027
}
-> DONE

= g8
{shuffle:
- You returned. Central pre-printed only two remaining Foundry vouchers under your designation. #speaker:supervisor #line:greet_foundry_supervisor_028
- My second binder records solely what disappears at 05:00. It outweighs the official register. #speaker:supervisor #line:greet_foundry_supervisor_029
- Rest your hand on the brass stamp until the Forge tremor leaves your fingers. #speaker:supervisor #line:greet_foundry_supervisor_030
}
-> DONE

= g9
{shuffle:
- You arrived. I capped my pen an hour ago to verify whether the Foundry continues unlogged. It does. #speaker:supervisor #line:greet_foundry_supervisor_031
- Sit. Three weekly summaries went upstairs with a single hair laid across each fold; none returned broken. #speaker:supervisor #line:greet_foundry_supervisor_032
}
-> DONE

= g10
{shuffle:
- Final leaf of the Sector Two ledger, K-04. Left unmarked. #speaker:supervisor #line:greet_foundry_supervisor_033
- Not a line entered all shift. Sharpened twelve pencils instead. #speaker:supervisor #line:greet_foundry_supervisor_034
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
- Wipe that ferrofluid off before setting steel on my horn—gummed oil ruins a quench. #speaker:proptable #line:greet_foundry_proptable_001
- Crucible left, salvage rack right. Drop heavy scrap on the iron rail, not my toes. #speaker:proptable #line:greet_foundry_proptable_002
}
-> DONE

= g1
{shuffle:
- Checked the grain on this Foundry salvage. Rolled and quenched years before Bay Two opened. #speaker:proptable #line:greet_foundry_proptable_003
- Genuine arc-scorch along your left vambrace—slag spatter, not painted wear. Let me dress the seam. #speaker:proptable #line:greet_foundry_proptable_004
}
-> DONE

= g2
{shuffle:
- Bring thick alloy. Standard-issue Foundry elbow plates are milled half a millimetre thin right at the stress line. #speaker:proptable #line:greet_foundry_proptable_005
- Forty-one welds checked along the quench tank. Counting joints keeps my mind off where the titanium came from. #speaker:proptable #line:greet_foundry_proptable_006
}
-> DONE

= g3
{shuffle:
- Up on the stool, Bay Five. Black iron grit's packed inside your knee pin—hold still while I flush it. #speaker:proptable #line:greet_foundry_proptable_007
- Collar clamp's sprung two millimetres from the heat. Hold steady while the tongs bite. #speaker:proptable #line:greet_foundry_proptable_008
}
-> DONE

= g4
{shuffle:
- Re-melted Foundry alloy remembers old bends. Hammer it flat, walk away, it creeps right back. #speaker:proptable #line:greet_foundry_proptable_009
- Look at that callous across your left thumb—matched to a worn rebar shaft older than this deployment. #speaker:proptable #line:greet_foundry_proptable_010
}
-> DONE

= g5
{shuffle:
- Padlocked tin under the quench bench holds serial tags pulled from the crucible hopper. Won't melt, won't scrap. #speaker:proptable #line:greet_foundry_proptable_011
- Foundry smelters recycle retired enforcer chassis straight into Forge plating. Recognized my own bead welds. #speaker:proptable #line:greet_foundry_proptable_012
}
-> DONE

= g6
{shuffle:
- Back in one piece. Crucible's banked low—drop your boots on the brick lip while I check your sockets. #speaker:proptable #line:greet_foundry_proptable_013
- Warped plating goes flat on the horn. Five minutes with the cross-peen and it'll seat flush. #speaker:proptable #line:greet_foundry_proptable_014
}
-> DONE

= g7
{shuffle:
- Heft this three-kilo forging mallet against a standard ward wrench. Real iron balances honest. #speaker:proptable #line:greet_foundry_proptable_015
- Tap a cracked Foundry plate with a drift pin—the ring drops flat right where fatigue starts. #speaker:proptable #line:greet_foundry_proptable_016
}
-> DONE

= g8
{shuffle:
- Thirteen shin rivets, zero shear cracks after the Forge. Clean mechanical run. #speaker:proptable #line:greet_foundry_proptable_017
- Whatever salvage goes into Locker Three stays off my melt sheet. #speaker:proptable #line:greet_foundry_proptable_018
}
-> DONE

= g9
{shuffle:
- Furnace is hot, K-04. Cracked plate or clean armor, vice is open either way. #speaker:proptable #line:greet_foundry_proptable_019
- Set the shoulder guard down—your left harness buckle has been chewing the leather since Monday. #speaker:proptable #line:greet_foundry_proptable_020
}
-> DONE

= g10
{shuffle:
- Set thirteen rivets a finger apart down K-03's left brace. Same spacing sits on your forearm. #speaker:proptable #line:greet_foundry_proptable_021
- Oilcloth roll behind the slag bin holds raw forged tool steel—unmarked, zero alloy cuts. Yours. #speaker:proptable #line:greet_foundry_proptable_022
}
-> DONE

= g11
{shuffle:
- Hand me unworked billet, K-04. Done hammering parts off Central's templates. #speaker:proptable #line:greet_foundry_proptable_023
- Smash whatever stands past Amber Dew. Already struck every repair quota off my Foundry tally. #speaker:proptable #line:greet_foundry_proptable_024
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
- Proving Bay PRV-02. Step onto the painted stripe, put two hits into the dummy, let me read the impulse. #speaker:dubbing #line:greet_foundry_dubbing_001
- Hold on—lined the baffles thick, though slag vents still rattle the floor mics. Swing hard or light? #speaker:dubbing #line:greet_foundry_dubbing_002
}
-> DONE

= g1
{shuffle:
- Wait—take three steps across the iron grate. Look at the VU bounce. Exact match to a spool from two years back. #speaker:dubbing #line:greet_foundry_dubbing_003
- Hear that Foundry hammer? Timed it on a stopwatch—strikes every fourteen point zero seconds, zero drift. #speaker:dubbing #line:greet_foundry_dubbing_004
}
-> DONE

= g2
{shuffle:
- Hold on—feel your back teeth buzzing? Twenty-eight hertz under the Foundry floor. Same carrier ran upstairs. #speaker:dubbing #line:greet_foundry_dubbing_005
- Give me one test strike on the dummy. Checking your impact ring against the last unit's trace. #speaker:dubbing #line:greet_foundry_dubbing_006
}
-> DONE

= g3
{shuffle:
- Targets are wired—thermal dummy on the left, shock baffle on the right. Catch your breath before you swing. #speaker:dubbing #line:greet_foundry_dubbing_007
- Hear that steam manifold? Locks straight in phase with the main transformer hum. #speaker:dubbing #line:greet_foundry_dubbing_008
}
-> DONE

= g4
{shuffle:
- Climbed a service ladder to check the overhead hammering—found a weatherproof horn speaker bolted to a cold beam. #speaker:dubbing #line:greet_foundry_dubbing_009
- Hold on—say any stray word into the proving mic. Checking whether the auto-logger already has it indexed. #speaker:dubbing #line:greet_foundry_dubbing_010
}
-> DONE

= g5
{shuffle:
- Pulled a clean acoustic pocket out of Amber Dew between condenser hums. Only real room tone in Sector Two. #speaker:dubbing #line:greet_foundry_dubbing_011
- Your combat exhale timing sits printed on a proving chart dated before your induction. #speaker:dubbing #line:greet_foundry_dubbing_012
}
-> DONE

= g6
{shuffle:
- Wait—step inside. Pulled an unindexed loop off the south smelter duct: five seconds of fan noise, then someone whispering good night. #speaker:dubbing #line:greet_foundry_dubbing_013
- Every calibration needle leans left the second your cleats hit the nave grating. #speaker:dubbing #line:greet_foundry_dubbing_014
}
-> DONE

= g7
{shuffle:
- Reversed the Foundry ambient track at half speed—clean splice marks every forty minutes. #speaker:dubbing #line:greet_foundry_dubbing_015
- Target servos twitch half a second before you even step to the stripe. Stay back by the console. #speaker:dubbing #line:greet_foundry_dubbing_016
}
-> DONE

= g8
{shuffle:
- Pulled the proving bay's return jack. Three quiet minutes before the fuse alarm chirps. #speaker:dubbing #line:greet_foundry_dubbing_017
- Console's dead clean—tucked the jumper fuse inside my left boot heel. #speaker:dubbing #line:greet_foundry_dubbing_018
}
-> DONE

= g9
{shuffle:
- Hear that line hiss? Name which telemetry track you want zeroed—magnet's warmed up. #speaker:dubbing #line:greet_foundry_dubbing_019
- Just the twenty-eight hertz floor hum now, zero voice track over it. Left it live for you. #speaker:dubbing #line:greet_foundry_dubbing_020
}
-> DONE

= g10
{shuffle:
- Hid that voice spool behind the proving console's cooling fan. Nobody unscrews a hot cage. #speaker:dubbing #line:greet_foundry_dubbing_021
- Give me one sloppy off-balance swing on the dummy—something missing from their calibration curve. #speaker:dubbing #line:greet_foundry_dubbing_022
}
-> DONE

= g11
{shuffle:
- Hold on—spools are turning, K-04. Talk or stay silent; I know your breathing rhythm either way. #speaker:dubbing #line:greet_foundry_dubbing_023
- When these furnaces finally spin down, your footsteps stay last on my tape. #speaker:dubbing #line:greet_foundry_dubbing_024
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
- {vend_bricks} ballast blocks dropped down LOG-02's chute. Felt every single one clatter past my elbow. #speaker:vending #line:greet_foundry_vending_001
- Another sand block—chute mechanics are fine, it's the morning load sheet they hand me. #speaker:vending #line:greet_foundry_vending_002
}
-> DONE

= foundry_vending_deaths
{shuffle:
- {deaths} med-lift runs. Kept cold ration strips on the top left shelf of your Foundry locker. #speaker:vending #line:greet_foundry_vending_003
- {deaths} trips back—locker pull's worn smooth to your exact palm. Left the grease off that side. #speaker:vending #line:greet_foundry_vending_004
}
-> DONE

= g0
{shuffle:
- LOG-02, Foundry stash and hopper. Third bay along—wiped the slag soot off your latch. #speaker:vending #line:greet_foundry_vending_005
- Drop scrip or pull stored gear, same steel panel. Tug hard; furnace heat swells the frame. #speaker:vending #line:greet_foundry_vending_006
- Seven key's warped from radiant heat—press firm, Foundry scrip only. #speaker:vending #line:greet_foundry_vending_007
}
-> DONE

= g1
{shuffle:
- Found fresh heat plates already folded inside your locker before the hoist dropped. Someone beat my shift. #speaker:vending #line:greet_foundry_vending_008
- Clinking behind the steel panel is just my wrench against the frame—three taps keeps the heat drowsiness off. #speaker:vending #line:greet_foundry_vending_009
- Left hand on the latch, pause a beat, sharp pull. Exact sequence the previous unit used. #speaker:vending #line:greet_foundry_vending_010
}
-> DONE

= g2
{shuffle:
- Every Foundry crate gets pre-weighed upstairs before hitting LOG-02. Zero chance involved. #speaker:vending #line:greet_foundry_vending_011
- Unmarked black casings straight off the Foundry chute—zero smelter stamps, zero forge scale. #speaker:vending #line:greet_foundry_vending_012
- Shifted from counting wrench taps in threes to fours tonight. Keeps my eyes on the exit bolt. #speaker:vending #line:greet_foundry_vending_013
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
- East bulkhead's at pressure. Sodium Lightbox, Ferrofluid Forge, or Amber Dew—all hot, pick one. #speaker:gate #line:greet_foundry_gate_001
- Pins are free, K-04. Call your Foundry floor and watch the lip; steam slicks the sill plate. #speaker:gate #line:greet_foundry_gate_002
- Keep toes back while the blast clamps cycle. Lost a heel wedge to that piston last winter. #speaker:gate #line:greet_foundry_gate_003
}
-> DONE

= g1
{shuffle:
- Hoist chains rattle three full minutes between decks, yet the barometric gauge stays pinned flat. #speaker:gate #line:greet_foundry_gate_004
- Hand threw the Foundry lever before your boots even cleared the nave arch. Muscle memory's getting ahead of me. #speaker:gate #line:greet_foundry_gate_005
- Transit chit lists the same three Foundry zones on the reverse in faded ink. Folded it shut. #speaker:gate #line:greet_foundry_gate_006
}
-> DONE

= g2
{shuffle:
- Marked the east threshold in white soapstone. If the chalk marks sit misaligned, hold back till I check the lock. #speaker:gate #line:greet_foundry_gate_007
- Set a tin cup of water on the hoist deck during descent—rippled sideways, never dropped. #speaker:gate #line:greet_foundry_gate_008
- Top off your heat shield before Amber Dew. Cobalt Leviathan holds the upper rail and never rushes. #speaker:gate #line:greet_foundry_gate_009
}
-> DONE

= g3
{shuffle:
- Cleared through. Outpost III hoist has been idling open with its yellow lamp steady since dawn. #speaker:gate #line:greet_foundry_gate_010
- Twelve figures stood along the lower Foundry rail in dry coats. Handed them water; nobody drank. #speaker:gate #line:greet_foundry_gate_011
- Checked the east bulkhead bolts this morning—never even threaded. Only the green lamp held anyone back. #speaker:gate #line:greet_foundry_gate_012
}
-> DONE
