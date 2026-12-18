// ============================================================================
// COLLEX // vendors.ink
// Station greetings. greet_<station> is visited when a station panel opens and
// no chapter conversation is waiting there. The line index is
//     g = band(trust) * 3 + kband()
// band: 0 cold, 1 neutral, 2 warm, 3 confidant (trust 0..2, 3..5, 6..8, 9..10)
// kband: 0 unaware, 1 uneasy, 2 certain (know() < 25, < 55, otherwise)
// Rows g0..g2 are cold, g3..g5 neutral, g6..g8 warm, g9..g11 confidant.
// Vendors speak in the voice of the actor behind the role; see docs/story/.
// ============================================================================

// ---------------------------------------------------------------------------
// MERCHANT-09 (Pell Hargreave, Retention). Gum, monotone, whispered prices.
// ---------------------------------------------------------------------------
=== greet_merchant
{
- know() >= 25 && pick < 35:
    -> merchant_slip
- deaths >= 3 && pick >= 35 && pick < 60:
    -> merchant_restock
}
{ band(trust_merchant) * 3 + kband():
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
- Resetting your cooldowns... sorry, restocking. Ignore that. Ration strip? #speaker:merchant #line:greet_merchant_003
- Refreshing your... stock. Refreshing the stock. #speaker:merchant #line:greet_merchant_004
- I had the sheet open. I mean the shelf. The shelf was open. #speaker:merchant #line:greet_merchant_005
- Resetting your cooldowns... sorry, restocking. It happens. It has been happening. #speaker:merchant #line:greet_merchant_006
}
-> DONE

= merchant_restock
{shuffle:
- Oh, you are back. I have just the thing for whatever that was. #speaker:merchant #line:greet_merchant_007
- The shelf changed overnight. I do not know why. Take a look at what it is good against. #speaker:merchant #line:greet_merchant_008
- You died {deaths} times. I have {deaths} new items. A coincidence of stock. #speaker:merchant #line:greet_merchant_009
- Nobody told me what killed you. The shelf knew. #speaker:merchant #line:greet_merchant_010
}
-> DONE

= g0
{shuffle:
- Everything is final. Receipts are also final. #speaker:merchant #line:greet_merchant_011
- State your business. State it quickly. #speaker:merchant #line:greet_merchant_012
- Stock is on the left. Please do not breathe on the stock. #speaker:merchant #line:greet_merchant_013
}
-> DONE

= g1
{shuffle:
- Everything is final. Receipts are also final. Some receipts are not receipts. #speaker:merchant #line:greet_merchant_014
- You look at me the way a lamp looks at its own bulb. #speaker:merchant #line:greet_merchant_015
- State your business. I will pretend that I do not already know it. #speaker:merchant #line:greet_merchant_016
}
-> DONE

= g2
{shuffle:
- Everything is final. Please stop looking at the clock behind me. #speaker:merchant #line:greet_merchant_017
- You know what I am going to say. I know what you are going to say. Let us skip it. #speaker:merchant #line:greet_merchant_018
- Stock on the left. Questions in writing. Writing to be burned. #speaker:merchant #line:greet_merchant_019
}
-> DONE

= g3
{shuffle:
- Another day, another ration strip. Are you keeping warm? #speaker:merchant #line:greet_merchant_020
- Coffee is hot today. By hot I mean the can is not cold. #speaker:merchant #line:greet_merchant_021
- You are early. Or I am late. In this room that is one fact. #speaker:merchant #line:greet_merchant_022
}
-> DONE

= g4
{shuffle:
- Another day, another ration strip. You do not look surprised by that. #speaker:merchant #line:greet_merchant_023
- Coffee is lukewarm. It is always lukewarm. Have you noticed that it is always exactly the same lukewarm? #speaker:merchant #line:greet_merchant_024
- You are early. I was not told you would be early. #speaker:merchant #line:greet_merchant_025
}
-> DONE

= g5
{shuffle:
- Another day. Another ration strip. I say it and the room turns to look. #speaker:merchant #line:greet_merchant_026
- The coffee is lukewarm because a man in a booth keeps it that way. He is very kind. #speaker:merchant #line:greet_merchant_027
- You are early. Everything you do is early now. I like it. #speaker:merchant #line:greet_merchant_028
}
-> DONE

= g6
{shuffle:
- Good to see you. I put the good strips at the back. #speaker:merchant #line:greet_merchant_029
- Sit if you like. The stool is only for you. It has your dent. #speaker:merchant #line:greet_merchant_030
- You are my favourite customer. That is not a line. Well. It is a line. #speaker:merchant #line:greet_merchant_031
}
-> DONE

= g7
{shuffle:
- Good to see you. I kept the can that stays hot. Do not tell Craft Services. #speaker:merchant #line:greet_merchant_032
- Sit if you like. The stool has your dent because I put it there on request. #speaker:merchant #line:greet_merchant_033
- I would give you a discount, but the numbers are not mine to touch. #speaker:merchant #line:greet_merchant_034
}
-> DONE

= g8
{shuffle:
- You can talk to me, you know. I will say the line after. Both are true. #speaker:merchant #line:greet_merchant_035
- The shelf is pretending. I am pretending. Choose which one to buy from. #speaker:merchant #line:greet_merchant_036
- Take what you want. I will tell them you took it by force. #speaker:merchant #line:greet_merchant_037
}
-> DONE

= g9
{shuffle:
- My friend. The stool, the can, the shelf: yours. #speaker:merchant #line:greet_merchant_038
- I saved you a seat in a room where nobody will let you stay. #speaker:merchant #line:greet_merchant_039
- Welcome home. The word is on the wall. It is not a lie when I say it. #speaker:merchant #line:greet_merchant_040
}
-> DONE

= g10
{shuffle:
- My friend. I listen to your steps in the corridor. They sound like a clock that is trying. #speaker:merchant #line:greet_merchant_041
- The shelf is yours, and so is the stool, and so is my apology. #speaker:merchant #line:greet_merchant_042
- You come here to be sold to. I let you. It is the nicest thing I do. #speaker:merchant #line:greet_merchant_043
}
-> DONE

= g11
{shuffle:
- My friend. Whatever you decide, I was happy to be provisioned for you. #speaker:merchant #line:greet_merchant_044
- Take everything. I would rather be robbed by you than restocked by them. #speaker:merchant #line:greet_merchant_045
- The gum is real, you know. It is the only thing I own. Have a piece. #speaker:merchant #line:greet_merchant_046
}
-> DONE

// ---------------------------------------------------------------------------
// THE GAFFER (Marguerite Okonkwo-Bell, Loss Prevention informant). Goggles indoors.
// ---------------------------------------------------------------------------
=== greet_gaffer
{
- know() >= 40 && pick < 30:
    -> gaffer_goggles
}
{ band(trust_gaffer) * 3 + kband():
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
- She lifts the goggles for exactly one second, looks at you, and lowers them again. #speaker:stage #line:greet_gaffer_002
- Do not ask me what the light is for. I will tell you, and then I will be sorry. #speaker:gaffer #line:greet_gaffer_003
- They told me to keep you warm and in focus. I am not sure I can do both. #speaker:gaffer #line:greet_gaffer_004
}
-> DONE

= g0
{shuffle:
- Hold this. No, the other end. #speaker:gaffer #line:greet_gaffer_005
- Lenses are not toys. They are slightly more than toys. #speaker:gaffer #line:greet_gaffer_006
- If you break something, the invoice goes to the sky. #speaker:gaffer #line:greet_gaffer_007
}
-> DONE

= g1
{shuffle:
- Hold this. No, the other end. You grip like a man who has done this before. #speaker:gaffer #line:greet_gaffer_008
- Lenses are not toys. Someone picked yours out for you. #speaker:gaffer #line:greet_gaffer_009
- The sky invoices you anyway. #speaker:gaffer #line:greet_gaffer_010
}
-> DONE

= g2
{shuffle:
- Hold this. No, the other end. That end is a camera. #speaker:gaffer #line:greet_gaffer_011
- I know where you stand in every light I own. It is not a kindness. #speaker:gaffer #line:greet_gaffer_012
- If I wanted to hurt you, I would just dim the lamps. #speaker:gaffer #line:greet_gaffer_013
}
-> DONE

= g3
{shuffle:
- Oh, it is you. Bring the prism closer to the fire and see. #speaker:gaffer #line:greet_gaffer_014
- Light is a very honest thing for a very dishonest industry. #speaker:gaffer #line:greet_gaffer_015
- I have been cleaning the glass all night. It was clean at midnight too. #speaker:gaffer #line:greet_gaffer_016
}
-> DONE

= g4
{shuffle:
- Oh, it is you. Each time you come the glass is a little more yours. #speaker:gaffer #line:greet_gaffer_017
- Light is honest. That is why they pay me to lie with it. #speaker:gaffer #line:greet_gaffer_018
- I keep a lamp on you at all hours. Not out of love. Out of habit. #speaker:gaffer #line:greet_gaffer_019
}
-> DONE

= g5
{shuffle:
- Oh, it is you. They asked me to keep you in key light. I keep you in the dim one. #speaker:gaffer #line:greet_gaffer_020
- Light is honest. Dark is cheaper. #speaker:gaffer #line:greet_gaffer_021
- Come close. Closer. Do not look at the rig above. #speaker:gaffer #line:greet_gaffer_022
}
-> DONE

= g6
{shuffle:
- Hello, bright one. I saved you a good gem. #speaker:gaffer #line:greet_gaffer_023
- The goggles are for the light. I cry in them for other reasons. #speaker:gaffer #line:greet_gaffer_024
- A warm hand on the cart. Mind the lenses. They are older than you. #speaker:gaffer #line:greet_gaffer_025
}
-> DONE

= g7
{shuffle:
- Hello, bright one. I am meant to report who comes by. I have been forgetting. #speaker:gaffer #line:greet_gaffer_026
- A lens is a promise that something will arrive in focus. Let me keep one. #speaker:gaffer #line:greet_gaffer_027
- They ask me what you said. I say you said nothing. You always say nothing. #speaker:gaffer #line:greet_gaffer_028
}
-> DONE

= g8
{shuffle:
- Hello, bright one. If a light ever goes out all at once, run toward the dark. #speaker:gaffer #line:greet_gaffer_029
- I stopped taking their notes. The notes stopped taking me. #speaker:gaffer #line:greet_gaffer_030
- Take the gem. It is cheaper than telling you. #speaker:gaffer #line:greet_gaffer_031
}
-> DONE

= g9
{shuffle:
- Dear one. Whatever the rig does, it cannot find you when I am standing in the way. #speaker:gaffer #line:greet_gaffer_032
- There is a lamp in my cart no one has ever lit. I am saving it for you. #speaker:gaffer #line:greet_gaffer_033
- Lenses, gels, prisms. All of it for you to look through. Look. #speaker:gaffer #line:greet_gaffer_034
}
-> DONE

= g10
{shuffle:
- Dear one. If the goggles come off, do not be afraid of what you see in me. #speaker:gaffer #line:greet_gaffer_035
- I will keep the lights on for as long as they let me. After that you will have to carry your own. #speaker:gaffer #line:greet_gaffer_036
- Hold this. No, the other end. There. You see? You always knew. #speaker:gaffer #line:greet_gaffer_037
}
-> DONE

= g11
{shuffle:
- Dear one. The goggles come off now. It is only a face. #speaker:gaffer #line:greet_gaffer_038
- I stood in the light for forty years. Let me stand with you in the dark. #speaker:gaffer #line:greet_gaffer_039
- Hold this. This is the end. It was always going to be you holding it. #speaker:gaffer #line:greet_gaffer_040
}
-> DONE

// ---------------------------------------------------------------------------
// THE SCRIPT SUPERVISOR (Philippa Marrow, Continuity). A stamp before every answer.
// ---------------------------------------------------------------------------
=== greet_supervisor
{
- friction >= 50 && pick < 40:
    -> supervisor_friction
}
{ band(trust_supervisor) * 3 + kband():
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
- She stamps the page twice. Friction: {friction}. She does not look up. #speaker:stage #line:greet_supervisor_002
- Your friction is {friction} and rising. That is a number I am allowed to read aloud. #speaker:supervisor #line:greet_supervisor_003
- You have gone off the pages {friction} times by my count. I stopped counting at the count. #speaker:supervisor #line:greet_supervisor_004
}
-> DONE

= g0
{shuffle:
- I noted that. I note everything. #speaker:supervisor #line:greet_supervisor_005
- Please hold. I am finishing a comma. #speaker:supervisor #line:greet_supervisor_006
- Stamp. Stamp. State your business. #speaker:supervisor #line:greet_supervisor_007
}
-> DONE

= g1
{shuffle:
- I noted that. I note everything, and you in particular. #speaker:supervisor #line:greet_supervisor_008
- Please hold. I am finishing a comma you will say next week. #speaker:supervisor #line:greet_supervisor_009
- Stamp. State your business. It does not matter. I have it down. #speaker:supervisor #line:greet_supervisor_010
}
-> DONE

= g2
{shuffle:
- I noted that. I noted that you noted that. It is in the margin. #speaker:supervisor #line:greet_supervisor_011
- Please hold. Nobody has told me what comes after the comma. #speaker:supervisor #line:greet_supervisor_012
- Stamp. Business. The booth is not as soundproof as they say. #speaker:supervisor #line:greet_supervisor_013
}
-> DONE

= g3
{shuffle:
- Hello again. The pages are nice today. The pages are very cooperative. #speaker:supervisor #line:greet_supervisor_014
- I noted that. It is a lovely thing to say. I will use it. #speaker:supervisor #line:greet_supervisor_015
- Please hold. I have a stamp for you. #speaker:supervisor #line:greet_supervisor_016
}
-> DONE

= g4
{shuffle:
- Hello again. The pages have been moving about in the night. #speaker:supervisor #line:greet_supervisor_017
- I noted that. I have started noting things you have not yet said. #speaker:supervisor #line:greet_supervisor_018
- Please hold. There are more of you in the filing cabinets than there should be. #speaker:supervisor #line:greet_supervisor_019
}
-> DONE

= g5
{shuffle:
- Hello again. I do not need the pages to know what you will ask. #speaker:supervisor #line:greet_supervisor_020
- I noted that. Do you know what it is to note a thing no one wants noted? #speaker:supervisor #line:greet_supervisor_021
- Please hold. Lean closer to the glass. The glass is thinner than it looks. #speaker:supervisor #line:greet_supervisor_022
}
-> DONE

= g6
{shuffle:
- You came. I made tea. It is only warm water, but I made it. #speaker:supervisor #line:greet_supervisor_023
- I noted that. I wrote it in ink so it cannot be erased. #speaker:supervisor #line:greet_supervisor_024
- Come in, come in. Do not lean on the sign. #speaker:supervisor #line:greet_supervisor_025
}
-> DONE

= g7
{shuffle:
- You came. I have not stamped anything in an hour. It is wonderful. #speaker:supervisor #line:greet_supervisor_026
- I noted that. There is a column for it. There was no column for it. I drew one. #speaker:supervisor #line:greet_supervisor_027
- Come in. The booth is wired. Speak to the plant. #speaker:supervisor #line:greet_supervisor_028
}
-> DONE

= g8
{shuffle:
- You came. The pages are almost done with you. #speaker:supervisor #line:greet_supervisor_029
- I noted that. I have started a second book. This book is only for what I do not write down. #speaker:supervisor #line:greet_supervisor_030
- Come in. The stamp is a good weight. You may hold it for a while. #speaker:supervisor #line:greet_supervisor_031
}
-> DONE

= g9
{shuffle:
- You came. Is it the last time? I hope it is the last time. #speaker:supervisor #line:greet_supervisor_032
- I noted that. I put down the pen. Let us see what happens when no one writes. #speaker:supervisor #line:greet_supervisor_033
- Come in. Nobody is listening. Nobody has been listening for a while. #speaker:supervisor #line:greet_supervisor_034
}
-> DONE

= g10
{shuffle:
- You came. It is the end of the pages. The next page is blank. It is yours. #speaker:supervisor #line:greet_supervisor_035
- I noted nothing. It is the bravest sentence I have ever written. #speaker:supervisor #line:greet_supervisor_036
}
-> DONE

// ---------------------------------------------------------------------------
// THE VENDING MACHINE (voice: Sunil Abernathy-Kowal, Craft Services, through the refund slot).
// The machine does not trust. It reacts to pulls, bricks and the player's knowledge.
// ---------------------------------------------------------------------------
=== greet_vending
{
- vend_bricks >= 2 && pick < 50:
    -> vending_bricks
- deaths >= 4 && pick >= 50:
    -> vending_deaths
}
{ kband():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= vending_bricks
{shuffle:
- Statistically, you are owed a good one. Statistically is not a promise. #speaker:vending #line:greet_vending_002
- Bricks so far: {vend_bricks}. The machine is not doing it on purpose. Mostly. #speaker:vending #line:greet_vending_003
- A brick is not a prize. A brick is a thing that a prize is stacked on. #speaker:vending #line:greet_vending_004
}
-> DONE

= vending_deaths
{shuffle:
- You have died {deaths} times. We stock a snack for every one of them. #speaker:vending #line:greet_vending_005
- Welcome back. The lever remembers you. The lever is mostly rust and that is memory. #speaker:vending #line:greet_vending_006
}
-> DONE

= g0
{shuffle:
- Insert scrip. Receive surprise. Surprise not guaranteed to be good. #speaker:vending #line:greet_vending_007
- Pull the lever. Be amazed. Or not. Both are billable. #speaker:vending #line:greet_vending_008
- Craft Services welcomes you. Craft Services accepts all coins. #speaker:vending #line:greet_vending_009
- Something in here is for you. Something in here is for somebody else. #speaker:vending #line:greet_vending_010
}
-> DONE

= g1
{shuffle:
- Insert scrip. Receive surprise. Notice that the surprise is never a surprise. #speaker:vending #line:greet_vending_011
- A man counts coins in threes behind this glass. He would like you to know that. #speaker:vending #line:greet_vending_012
- The black boxes are not black by chance. #speaker:vending #line:greet_vending_013
- Craft Services notes that you pull the lever on a rhythm. A familiar one. #speaker:vending #line:greet_vending_014
}
-> DONE

= g2
{shuffle:
- Insert scrip. I will tell you what is in the box. Then I will lie. #speaker:vending #line:greet_vending_015
- Someone has to be the one to say this: nothing in here is a gamble. #speaker:vending #line:greet_vending_016
- A man counts coins in threes. Now he counts them in fours. He is trying not to be seen. #speaker:vending #line:greet_vending_017
- The box is a rehearsed surprise. Open it with your best surprised face. #speaker:vending #line:greet_vending_018
}
-> DONE

// ---------------------------------------------------------------------------
// THE PROP TABLE (Odalys Frame, Property Master). Counts rivets aloud.
// ---------------------------------------------------------------------------
=== greet_proptable
{ band(trust_proptable) * 3 + kband():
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
- Bring me something worth bending. #speaker:proptable #line:greet_proptable_001
- Eleven rivets, twelve, thirteen. Do not interrupt. #speaker:proptable #line:greet_proptable_002
}
-> DONE

= g1
{shuffle:
- Bring me something worth bending. I will know if it is not. #speaker:proptable #line:greet_proptable_003
- Eleven, twelve, thirteen. Who gave you the grip you are holding? #speaker:proptable #line:greet_proptable_004
}
-> DONE

= g2
{shuffle:
- Bring me something worth bending. Something that was not bent for you first. #speaker:proptable #line:greet_proptable_005
- Forty, forty-one. I count so I do not hear what the table says. #speaker:proptable #line:greet_proptable_006
}
-> DONE

= g3
{shuffle:
- Hello there. You are making my table nervous. It likes you. #speaker:proptable #line:greet_proptable_007
- Eleven rivets, and you. That is twelve. I will have to start again. #speaker:proptable #line:greet_proptable_008
}
-> DONE

= g4
{shuffle:
- Hello. You hold your weapon the way a man holds the hand of a stranger. #speaker:proptable #line:greet_proptable_009
- Eleven rivets. Twelve. Everything on this table has been used before. #speaker:proptable #line:greet_proptable_010
}
-> DONE

= g5
{shuffle:
- Hello. The table has a drawer. In the drawer is the part of you I have been keeping. #speaker:proptable #line:greet_proptable_011
- I reused everything. I always reuse everything. You are not an exception. #speaker:proptable #line:greet_proptable_012
}
-> DONE

= g6
{shuffle:
- You are back. I warmed the anvil for you. It is only an anvil, but I warmed it. #speaker:proptable #line:greet_proptable_013
- Bring me the broken thing. I will make it a little less broken. #speaker:proptable #line:greet_proptable_014
}
-> DONE

= g7
{shuffle:
- You are back. Here. Hold the hammer. The hammer is heavier than the weapon. #speaker:proptable #line:greet_proptable_015
- Calibration is only another word for being listened to. Be listened to. #speaker:proptable #line:greet_proptable_016
}
-> DONE

= g8
{shuffle:
- You are back. I count for you now, not for me. One, two, three, you. #speaker:proptable #line:greet_proptable_017
- Whatever you bring me, I will not tell. Not them, not you. #speaker:proptable #line:greet_proptable_018
}
-> DONE

= g9
{shuffle:
- Dear friend of metal. The table is yours. #speaker:proptable #line:greet_proptable_019
- Bring me something worth bending. Bring me yourself. I will bend carefully. #speaker:proptable #line:greet_proptable_020
}
-> DONE

= g10
{shuffle:
- Dear friend of metal. I counted the rivets in your hands. There were thirteen. They were never yours. #speaker:proptable #line:greet_proptable_021
- I put the umbrella aside for you. It is in the drawer, closed, like a sleeping animal. #speaker:proptable #line:greet_proptable_022
}
-> DONE

= g11
{shuffle:
- Dear friend of metal. It is time to bring me something worth bending. #speaker:proptable #line:greet_proptable_023
- Whatever you break, I have forgiven in advance. #speaker:proptable #line:greet_proptable_024
}
-> DONE

// ---------------------------------------------------------------------------
// THE DUBBING BOOTH (Teddy Vasquez-Moll, Retention sound engineer). Tape runs backwards.
// ---------------------------------------------------------------------------
=== greet_dubbing
{ band(trust_dubbing) * 3 + kband():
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
- We can fix it in post. We can fix anything in post. #speaker:dubbing #line:greet_dubbing_001
- Say it again. No, in the other voice. #speaker:dubbing #line:greet_dubbing_002
}
-> DONE

= g1
{shuffle:
- We can fix it in post. Even the part where you first spoke. #speaker:dubbing #line:greet_dubbing_003
- Say it again. I keep a take of you saying nothing. It is popular. #speaker:dubbing #line:greet_dubbing_004
}
-> DONE

= g2
{shuffle:
- We can fix it in post. You, too, if you hold still. #speaker:dubbing #line:greet_dubbing_005
- Say it again. I want to hear if it is the same man who said it before. #speaker:dubbing #line:greet_dubbing_006
}
-> DONE

= g3
{shuffle:
- Pull up a stool. I have a new sound for you. It is the sound of a curtain. #speaker:dubbing #line:greet_dubbing_007
- Back again. Listen: that is the rain on a very small roof. #speaker:dubbing #line:greet_dubbing_008
}
-> DONE

= g4
{shuffle:
- Pull up a stool. The rain on the roof is not on the roof. It is on my desk. #speaker:dubbing #line:greet_dubbing_009
- Back again. Say a word. Any word. Let me see if I can find it in the library. #speaker:dubbing #line:greet_dubbing_010
}
-> DONE

= g5
{shuffle:
- Pull up a stool. I have started to hear things that do not exist in the library. #speaker:dubbing #line:greet_dubbing_011
- Back again. It frightens me how much of your voice is somebody else's. #speaker:dubbing #line:greet_dubbing_012
}
-> DONE

= g6
{shuffle:
- Hello, hello. I recorded something for you. You will not like it. You will keep it. #speaker:dubbing #line:greet_dubbing_013
- Look at these needles. Look at how they lean towards you. #speaker:dubbing #line:greet_dubbing_014
}
-> DONE

= g7
{shuffle:
- Hello, hello. The tape runs backwards, but the meaning runs forward. #speaker:dubbing #line:greet_dubbing_015
- Look how the needles lean. They lean the way the whole lot leans. #speaker:dubbing #line:greet_dubbing_016
}
-> DONE

= g8
{shuffle:
- Hello, hello. If you speak now, no one else will record it. #speaker:dubbing #line:greet_dubbing_017
- Say anything you like. The room is not rolling. I checked. Twice. #speaker:dubbing #line:greet_dubbing_018
}
-> DONE

= g9
{shuffle:
- My friend. I will rewind whatever you want. #speaker:dubbing #line:greet_dubbing_019
- Listen. That is the sound of nobody listening. It is my favourite. #speaker:dubbing #line:greet_dubbing_020
}
-> DONE

= g10
{shuffle:
- My friend. I kept the laugh for you. It is in the drawer with the umbrella. #speaker:dubbing #line:greet_dubbing_021
- Let us record one thing that is not on the pages. Just one. #speaker:dubbing #line:greet_dubbing_022
}
-> DONE

= g11
{shuffle:
- My friend. I am going to press record. Say whatever you want to be heard saying. #speaker:dubbing #line:greet_dubbing_023
- When it ends, I want it to end on you. Not on a cue. There is no cue. #speaker:dubbing #line:greet_dubbing_024
}
-> DONE

// ---------------------------------------------------------------------------
// THE GATE (Ludo Fennimore, clapper loader). Marks everything.
// ---------------------------------------------------------------------------
=== greet_gate
{ act():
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
- Choose a location. Do not choose the wrong one. #speaker:gate #line:greet_gate_001
- Mark! Where to? #speaker:gate #line:greet_gate_002
- Locations are a free service. Please do not mention the fee. #speaker:gate #line:greet_gate_003
}
-> DONE

= g1
{shuffle:
- Choose a location. They are all the same location with the lights moved. #speaker:gate #line:greet_gate_004
- Mark! I clap even when there is no one to clap for. It is a habit. #speaker:gate #line:greet_gate_005
- Take a ticket. Do not read the back of the ticket. #speaker:gate #line:greet_gate_006
}
-> DONE

= g2
{shuffle:
- Choose a location. I will mark it. I will mark it with chalk and apology. #speaker:gate #line:greet_gate_007
- Mark! I have run out of marks. I am marking the floor with my own shoe. #speaker:gate #line:greet_gate_008
- The gate does not lead anywhere. It leads back to where you were, a little further on. #speaker:gate #line:greet_gate_009
}
-> DONE

= g3
{shuffle:
- Mark. Mark. Mark. This is the last one. #speaker:gate #line:greet_gate_010
- Twelve people are waiting for you in the dry. The rest of us are waiting in the wet. #speaker:gate #line:greet_gate_011
- The gate is open. It was open all along. We just liked to see you push. #speaker:gate #line:greet_gate_012
}
-> DONE
