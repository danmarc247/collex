// ============================================================================
// COLLEX // outpost3.ink : OUTPOST III, OPTIC SANCTUARY
// Station greetings (greet_gallery_*) and field intercoms of Sector III.
// The hub3_* scenes live in act3.ink. Speaker tags name the person, not the
// station, because the cast changes from outpost to outpost.
// ============================================================================
=== greet_gallery_merchant
{
- kband() == 2 && pick < 35:
    -> gallery_merchant_slip
- deaths >= 3 && pick < 60:
    -> gallery_merchant_deaths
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

= gallery_merchant_slip
{shuffle:
- I put out four mirrors this week. Three of them came with you already in. I've turned them round. #speaker:merchant #line:greet_gallery_merchant_001
- Your refill's on the left. It was there before you asked. I used to say sorry about that. #speaker:merchant #line:greet_gallery_merchant_002
- They sent me a note that says to look surprised when you come in. So. Oh. How was that? #speaker:merchant #line:greet_gallery_merchant_003
}
-> DONE

= gallery_merchant_deaths
{shuffle:
- {deaths} times now. You come up in that lift cleaner every time. I don't think I like it. #speaker:merchant #line:greet_gallery_merchant_004
- You went down in the glass again. Sit, I've put the thick wipes out. #speaker:merchant #line:greet_gallery_merchant_005
}
-> DONE

= g0
{shuffle:
- Your side of the rail, please. I've only just got the fingerprints off. #speaker:merchant #line:greet_gallery_merchant_006
- Cells, seals, visor wipes. Just point. And don't lean on it, it wobbles. #speaker:merchant #line:greet_gallery_merchant_007
- Scrip first, sorry. It's all mirrors, this counter. I can see you haven't got much. #speaker:merchant #line:greet_gallery_merchant_008
}
-> DONE

= g1
{shuffle:
- Do you want some gum? It helps. Otherwise you just watch yourself. #speaker:merchant #line:greet_gallery_merchant_009
- Mind the pool. It's only as deep as your hand, but I stood there ten minutes before I dared. #speaker:merchant #line:greet_gallery_merchant_010
- I got a crate of these wipes in. One side cleans. I've asked what the other side does. They said not to. #speaker:merchant #line:greet_gallery_merchant_011
}
-> DONE

= g2
{shuffle:
- I've turned the mirror on the counter to the wall. It was giving you your change before I did. #speaker:merchant #line:greet_gallery_merchant_012
- Sixty-three point seven, here as well. And I've never once seen who brings it. I got up early to look. #speaker:merchant #line:greet_gallery_merchant_013
- You look tired from three sides, K-04. Come round here, there's only two. #speaker:merchant #line:greet_gallery_merchant_014
}
-> DONE

= g3
{shuffle:
- Have anything off the rack. If somebody asks, I'll say I thought it was a reflection. #speaker:merchant #line:greet_gallery_merchant_015
- I had a desk once, with a window. I keep looking for it in here. It's always just a corridor, and somebody in it. #speaker:merchant #line:greet_gallery_merchant_016
- Go careful. I know your footsteps now. I don't want to have to learn somebody else's. #speaker:merchant #line:greet_gallery_merchant_017
}
-> DONE

=== greet_gallery_gaffer
{
- kband() == 2 && pick < 35:
    -> gallery_solis_slip
- deaths >= 3 && pick < 60:
    -> gallery_solis_deaths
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

= gallery_solis_slip
{shuffle:
- Your left lens is two microns out. So's mine. All these years, and I'd never thought to check mine. #speaker:solis #line:greet_gallery_gaffer_001
- I look after the thing that watches you. I never used to wonder what it wanted. I do now. #speaker:solis #line:greet_gallery_gaffer_002
- That ceiling's at four hundred nanometres. So is your visor. I've been round with the meter, and nothing else is. #speaker:solis #line:greet_gallery_gaffer_003
}
-> DONE

= gallery_solis_deaths
{shuffle:
- {deaths} times, and there's never a scratch on this visor. Glass doesn't heal, K-04. I keep turning it over. #speaker:solis #line:greet_gallery_gaffer_004
- Your shoulder again. Same angle. You turn left when you're tired, did you know that? #speaker:solis #line:greet_gallery_gaffer_005
}
-> DONE

= g0
{shuffle:
- Helmet on the cradle. Chin down. Don't talk while the arm's moving, please. #speaker:solis #line:greet_gallery_gaffer_006
- That's a week of rain on this glass. You've been here a day. Where have you been standing? #speaker:solis #line:greet_gallery_gaffer_007
- Hold still. If you breathe, it puts it down as a fault. I know. #speaker:solis #line:greet_gallery_gaffer_008
}
-> DONE

= g1
{shuffle:
- These panes are flatter than my best mirror. Nobody needs a wall that flat. Not to keep the weather out. #speaker:solis #line:greet_gallery_gaffer_009
- I walked down from Outpost-04 with one case. And here's a bench with my initials on it, worn half away. #speaker:solis #line:greet_gallery_gaffer_010
- Look at the green dot. Now look where you'd rather look. Good. That's what I need to correct. Sorry. #speaker:solis #line:greet_gallery_gaffer_011
}
-> DONE

= g2
{shuffle:
- Your reflection by the pool's a little behind you. Half a beat. I timed it. I haven't written it down. #speaker:solis #line:greet_gallery_gaffer_012
- I've opened your visor wider than they told me to. You'll see more. I'm sorry about that. #speaker:solis #line:greet_gallery_gaffer_013
- Sit down. The lamp takes a minute to warm up in the mornings, and so do I. #speaker:solis #line:greet_gallery_gaffer_014
}
-> DONE

= g3
{shuffle:
- I used to send off your angles before I'd asked if it hurt. Does it hurt? #speaker:solis #line:greet_gallery_gaffer_015
- If you ever see yourself standing still in there while you're walking, come back to me. Don't go and look. #speaker:solis #line:greet_gallery_gaffer_016
- I've stopped sending your readings up. It was never your eyes they were asking about. #speaker:solis #line:greet_gallery_gaffer_017
}
-> DONE

=== greet_gallery_supervisor
{
- kband() == 2 && pick < 35:
    -> gallery_philippa_slip
- friction >= 50 && pick < 60:
    -> gallery_philippa_friction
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

= gallery_philippa_slip
{shuffle:
- I've three copies of today's sheet. In one, you've already been and gone. I hid that one. #speaker:philippa #sfx:stamp #line:greet_gallery_supervisor_001
- The corridor's eighty wide. Your shoulders are seventy-four. I measure it every morning, and I'd so like to be wrong. #speaker:philippa #line:greet_gallery_supervisor_002
- A correction came in at four oh four. Blue ink, a neat hand. I've filed it under weather. #speaker:philippa #line:greet_gallery_supervisor_003
}
-> DONE

= gallery_philippa_friction
{shuffle:
- Friction {friction}. They asked me to describe your mood. I wrote that you were standing up. #speaker:philippa #line:greet_gallery_supervisor_004
- You're {friction} points off. There isn't a box for that on the form, so I've drawn you one. #speaker:philippa #line:greet_gallery_supervisor_005
}
-> DONE

= g0
{shuffle:
- Name, and what you're here for. I do know. I like to hear it. #speaker:philippa #sfx:stamp #line:greet_gallery_supervisor_006
- There are three wings and one gate. Do them in any order you like. I'll make it look right afterwards. #speaker:philippa #line:greet_gallery_supervisor_007
- Not behind the glass, please. That's where they stand to read. I don't like seeing you there. #speaker:philippa #line:greet_gallery_supervisor_008
}
-> DONE

= g1
{shuffle:
- Bloom, Triptych, Prism. The bounty sheet's from this morning, or from tomorrow. My clock isn't sure either. #speaker:philippa #line:greet_gallery_supervisor_009
- The ink's slow to dry in this light. Give it a moment before you fold it. You're not late. #speaker:philippa #line:greet_gallery_supervisor_010
- They wanted a list of every mirror. I got to nine hundred, and then I found I'd been counting myself. #speaker:philippa #line:greet_gallery_supervisor_011
}
-> DONE

= g2
{shuffle:
- Sit this side. The pane behind me's only glass. I scratched it with a key to be certain. #speaker:philippa #line:greet_gallery_supervisor_012
- I keep everything on paper here. The screens have started agreeing with each other. #speaker:philippa #line:greet_gallery_supervisor_013
- You've a very even hand, K-04. I notice handwriting. No, it's nothing. Sign here. #speaker:philippa #line:greet_gallery_supervisor_014
}
-> DONE

= g3
{shuffle:
- Every sheet I've kept on you is in this drawer. It opens from your side too. I had that done. #speaker:philippa #line:greet_gallery_supervisor_015
- I haven't stamped your orders. If you didn't go, nobody would have to correct anything. #speaker:philippa #line:greet_gallery_supervisor_016
- They measure a great deal in here. I don't think they've noticed you and me and a drawer. #speaker:philippa #line:greet_gallery_supervisor_017
}
-> DONE

=== greet_gallery_vending
{
- vend_bricks >= 2 && pick < 50:
    -> gallery_vending_bricks
- deaths >= 4 && pick < 80:
    -> gallery_vending_deaths
}
{ kband():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= gallery_vending_bricks
{shuffle:
- {vend_bricks} bricks so far. With all these mirrors it looks like a lot more. I'm sorry about that. #speaker:sunil #line:greet_gallery_vending_001
- It's a brick again. It's a real one, though. There's not much in here you can say that of. #speaker:sunil #line:greet_gallery_vending_002
}
-> DONE

= gallery_vending_deaths
{shuffle:
- {deaths} times back. I've put your things in the order you dropped them. I thought it might help. #speaker:sunil #line:greet_gallery_vending_003
- Slip number {deaths}. I fold them into little boats. The pool's right there, and it's a long shift. #speaker:sunil #line:greet_gallery_vending_004
}
-> DONE

= g0
{shuffle:
- Stash Vault, Optic Sanctuary. The drawers open when you come near. It gave me a fright too. #speaker:sunil #line:greet_gallery_vending_005
- One, two, three. Your shelf's all there. One, two, three. So's the lock. I do check. #speaker:sunil #line:greet_gallery_vending_006
- It helps if you've got it exact. The slot can see. I look away. #speaker:sunil #line:greet_gallery_vending_007
}
-> DONE

= g1
{shuffle:
- Somebody's polished the inside of the coin return. I live on this side. It wasn't me. #speaker:sunil #line:greet_gallery_vending_008
- These drawers are seventy-four wide. Your coat goes in first time. Mine doesn't. #speaker:sunil #line:greet_gallery_vending_009
- I asked for a curtain, and they sent me a mirror. There's only the one box to tick on the form. #speaker:sunil #line:greet_gallery_vending_010
}
-> DONE

= g2
{shuffle:
- One, two, three, four. Sorry, it's four now. Three stopped feeling like enough. #speaker:sunil #line:greet_gallery_vending_011
- There's a lens behind the refund slot. I hang my hat on it. #speaker:sunil #line:greet_gallery_vending_012
- I've been thinking of asking for a break, and a chair. And a door that opens from in here. Is that a lot? #speaker:sunil #line:greet_gallery_vending_013
}
-> DONE

=== greet_gallery_proptable
{
- kband() == 2 && pick < 35:
    -> gallery_odalys_slip
- deaths >= 3 && pick < 60:
    -> gallery_odalys_deaths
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

= gallery_odalys_slip
{shuffle:
- Three hundred and thirteen rivets. K-03 had three hundred and thirteen. I don't lose count. I wish I did. #speaker:odalys #line:greet_gallery_proptable_001
- This bolt's out of a sentinel, and this one's out of you. Go on. You tell me which. I've been at it all day. #speaker:odalys #line:greet_gallery_proptable_002
- Same bar, same lathe, same bad bearing. It's one shop making you and them. I know the man's work. #speaker:odalys #line:greet_gallery_proptable_003
}
-> DONE

= gallery_odalys_deaths
{shuffle:
- {deaths} rebuilds. I did two of them. I'd like to know who did the rest, and if they were careful. #speaker:odalys #line:greet_gallery_proptable_004
- Your shoulder's come back straight. I'd left it a bit bent, so I'd know. #speaker:odalys #line:greet_gallery_proptable_005
}
-> DONE

= g0
{shuffle:
- Plate on the bench. Hands off the vice. It's the only thing in here that's mine. #speaker:odalys #line:greet_gallery_proptable_006
- Forty-one, forty-two, forty-three. Wait. Forty-four. There. What is it, what have you done? #speaker:odalys #line:greet_gallery_proptable_007
- If it rattles, I'll fix it. If it shines, take it to Solis. #speaker:odalys #line:greet_gallery_proptable_008
}
-> DONE

= g1
{shuffle:
- It's good glass, this. Don't drop it. There are eight more of you in there. #speaker:odalys #line:greet_gallery_proptable_009
- Fourteen threads, left-hand. Only one shop turned them that way, and it closed before I was hired. Yet here's a new one. #speaker:odalys #line:greet_gallery_proptable_010
- Hold this. No, tighter. You'll want a socket there by tonight. I don't know how I know. #speaker:odalys #line:greet_gallery_proptable_011
}
-> DONE

= g2
{shuffle:
- There's a drawer I keep locked. You always look at it. Good. I'd rather you wondered. #speaker:odalys #line:greet_gallery_proptable_012
- Your left arm's better than your right at carrying. It's done it before. Not with you. #speaker:odalys #line:greet_gallery_proptable_013
- I ran a file across your number so that it catches the light. It's a small thing. It's just yours now. #speaker:odalys #line:greet_gallery_proptable_014
}
-> DONE

= g3
{shuffle:
- When you come in, I count the rivets first, and then I look at your face. I'm trying to do it the other way. #speaker:odalys #line:greet_gallery_proptable_015
- Thirty-one years at this bench. You're the second one I've been sorry to hand back. #speaker:odalys #line:greet_gallery_proptable_016
- There's something in that drawer for a day with no ceiling. Not today. #speaker:odalys #line:greet_gallery_proptable_017
}
-> DONE

=== greet_gallery_dubbing
{
- kband() == 2 && pick < 35:
    -> gallery_teddy_slip
- deaths >= 3 && pick < 60:
    -> gallery_teddy_deaths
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

= gallery_teddy_slip
{shuffle:
- Clap once. Hear that? It comes from behind the glass, and it isn't an echo. Somebody's back there, being polite. #speaker:teddy #line:greet_gallery_dubbing_001
- I've your footsteps on a tape from before you ever walked here. It's got the limp. You hadn't hurt your leg yet. #speaker:teddy #line:greet_gallery_dubbing_002
- There's a hum under every pane. If I switch one off, the others get louder. #speaker:teddy #line:greet_gallery_dubbing_003
}
-> DONE

= gallery_teddy_deaths
{shuffle:
- {deaths} times I've heard you hit that floor. You're getting quieter. I wish you weren't. #speaker:teddy #line:greet_gallery_dubbing_004
- The lift sounds different when it's you lying in it. I put my headphones on now. I can still tell. #speaker:teddy #line:greet_gallery_dubbing_005
}
-> DONE

= g0
{shuffle:
- This is the Telemetry Wall. If you touch a dial, somebody upstairs will know. #speaker:teddy #line:greet_gallery_dubbing_006
- Your boots are wet. Stay on the mat a minute, would you? #speaker:teddy #line:greet_gallery_dubbing_007
- Those needles are live. If one jumps while we're talking, that's you. #speaker:teddy #line:greet_gallery_dubbing_008
}
-> DONE

= g1
{shuffle:
- You can hear how big a room is. This one sounds exactly as big as you. #speaker:teddy #line:greet_gallery_dubbing_009
- Those beam splitters hum before they fire. When you hear it, move. Don't stand and listen. #speaker:teddy #line:greet_gallery_dubbing_010
- I've been trying to record the pool. It keeps coming out as rain. #speaker:teddy #line:greet_gallery_dubbing_011
}
-> DONE

= g2
{shuffle:
- There's a tape in my shoe. I'm only telling you so that somebody else knows it's there. #speaker:teddy #line:greet_gallery_dubbing_012
- Turn your collar radio down in Prism. It answers things you haven't asked it. #speaker:teddy #line:greet_gallery_dubbing_013
- You breathe in before you swing. They lean back, behind the glass, when they hear it. Try not to, once. #speaker:teddy #line:greet_gallery_dubbing_014
}
-> DONE

= g3
{shuffle:
- I took your breathing off their line. They're listening to a pump. I don't think anybody can tell. #speaker:teddy #line:greet_gallery_dubbing_015
- Somebody laughed on one of the channels last night. It wasn't on the list. I played it again, and then I hid it. #speaker:teddy #line:greet_gallery_dubbing_016
- Stay a minute. Everything else in here is a recording. I like to hear somebody shuffle their feet. #speaker:teddy #line:greet_gallery_dubbing_017
}
-> DONE

=== greet_gallery_gate
{
- deaths >= 4 && pick < 30:
    -> gallery_gate_deaths
}
{ kband():
- 0:
    -> g0
- 1:
    -> g1
- else:
    -> g2
}

= gallery_gate_deaths
{shuffle:
- {deaths} times, by my counter. I see you go out. I never see you come back in. #speaker:ludo #line:greet_gallery_gate_001
- You went out by the gate and came home by the drain. Are you all right? #speaker:ludo #line:greet_gallery_gate_002
}
-> DONE

= g0
{shuffle:
- Optic Sanctuary gate, three wings lit. Tell me which, and mind the sill. #speaker:ludo #line:greet_gallery_gate_003
- Pins, seal, lamp. In that order. If I rush it, it sticks. #speaker:ludo #line:greet_gallery_gate_004
- Bloom's bright, Triptych's narrow, Prism's both. I'd do Bloom first, while I was fresh. #speaker:ludo #line:greet_gallery_gate_005
}
-> DONE

= g1
{shuffle:
- The altimeter says we haven't moved since upstairs. I tapped it. It still says so. #speaker:ludo #line:greet_gallery_gate_006
- When I open this side, I hear the other side close. There's only meant to be the one door. #speaker:ludo #line:greet_gallery_gate_007
- My shift finished an hour ago. The clock here says it's got an hour to go. I've stopped arguing. I've got a sandwich. #speaker:ludo #line:greet_gallery_gate_008
}
-> DONE

= g2
{shuffle:
- It's a short way down, for a lift that takes so long. You've noticed. I can see you've noticed. #speaker:ludo #line:greet_gallery_gate_009
- I used to call out the sector before I opened up. Now I just look at who's going. #speaker:ludo #line:greet_gallery_gate_010
- When all this is done, I'd like to shut a door and have it stay shut. That's all. Off you go. #speaker:ludo #line:greet_gallery_gate_011
}
-> DONE

// ---------------------------------------------------------------------------
// FIELD INTERCOM, SECTOR III
// ---------------------------------------------------------------------------
=== intercom_sector3_bloom
{shuffle:
- Relay BG-07, Bloom Gallery. The lamps come round every nine seconds. Don't look for the lamp. Look for the bit of floor it misses. #speaker:intercom #line:intercom_sector3_bloom_001
- Refractive Sentinels ahead of you. Hit one from the front and you get it back. Walk round. Take your time. #speaker:intercom #line:intercom_sector3_bloom_002
- Bloom Gallery to K-04. Your reflection's got to the end of the hall already. We can see you both. #speaker:intercom #line:intercom_sector3_bloom_003
- That's the Ultraviolet Regulator, on the centre floor. It counts before it turns. Count with it. #speaker:intercom #line:intercom_sector3_bloom_004
}
-> DONE

=== intercom_sector3_triptych
{shuffle:
- Relay TM-08, Triptych Monolith. There are three panels, and one of them's the way out. It isn't always the same one. Sorry. #speaker:intercom #line:intercom_sector3_triptych_001
- The Monolith Wardens carry a wall about with them. Wherever you were going, that's where they'll put it. #speaker:intercom #line:intercom_sector3_triptych_002
- There's a room behind the middle panel. It isn't on your map. I'm not on this channel. Go and look. #speaker:intercom #line:intercom_sector3_triptych_003
- The Three-Panel Warden's turning. Two faces are armour. The third one just looks tired. #speaker:intercom #line:intercom_sector3_triptych_004
}
-> DONE

=== intercom_sector3_prism
{shuffle:
- Relay PP-09, Polarized Prism. The red beams split when they hit the glass. Stand where they've just been. #speaker:intercom #line:intercom_sector3_prism_001
- Prism Projectors above you. One bolt in, three bolts out. Get out from under the angle first, then worry about them. #speaker:intercom #line:intercom_sector3_prism_002
- There are Optic Stalkers in with you, and we can't see them either. Watch the wet floor. They forget about their feet. #speaker:intercom #line:intercom_sector3_prism_003
- Ruby Chevron Prime's at the last pane. It fires along its own edges. Stay off them. #speaker:intercom #line:intercom_sector3_prism_004
}
-> DONE

=== intercom_sector3_dreadnought
{shuffle:
- Listen, the Chrome Dreadnought's awake. It's so shiny that you'll see it coming twice. Go by the nearer one. #speaker:intercom #line:intercom_sector3_dreadnought_001
- The fins open before it sweeps. That's all the warning there is. I looked for another one. #speaker:intercom #line:intercom_sector3_dreadnought_002
- There's a red light on, inside the Dreadnought. It isn't aiming at you, K-04. I think it's taking notes. #speaker:intercom #line:intercom_sector3_dreadnought_003
}
-> DONE
