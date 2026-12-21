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
- I stocked four mirrors this week. Three came back with you already in them. #speaker:merchant #line:greet_gallery_merchant_001
- Your refill is on the left. It was on the left before you asked. I have stopped apologising for that. #speaker:merchant #line:greet_gallery_merchant_002
- Retention sent a note. It says to act surprised when you walk in. So. Oh. #speaker:merchant #line:greet_gallery_merchant_003
}
-> DONE

= gallery_merchant_deaths
{shuffle:
- {deaths} recoveries. The lift brings you up cleaner every time. I am not sure that is a compliment. #speaker:merchant #line:greet_gallery_merchant_004
- You went down in the glass again. I have put the thick wipes out. #speaker:merchant #line:greet_gallery_merchant_005
}
-> DONE

= g0
{shuffle:
- Fingerprints stay on your side of the rail. Glass shows everything. #speaker:merchant #line:greet_gallery_merchant_006
- Cells, seals, visor wipes. Point at it. Do not lean on it. #speaker:merchant #line:greet_gallery_merchant_007
- Scrip first. The counter is mirrored, so I can see what you are holding. #speaker:merchant #line:greet_gallery_merchant_008
}
-> DONE

= g1
{shuffle:
- Gum helps in here. Gives the reflections something to copy. #speaker:merchant #line:greet_gallery_merchant_009
- Mind the pool. It is nine centimetres deep and looks like forty metres. #speaker:merchant #line:greet_gallery_merchant_010
- A crate of polarised wipes came in. One side cleans. Nobody will tell me what the other side does. #speaker:merchant #line:greet_gallery_merchant_011
}
-> DONE

= g2
{shuffle:
- I turned the counter mirror to the wall for you. It was giving me your change before I did. #speaker:merchant #line:greet_gallery_merchant_012
- Sixty-three point seven degrees, same as upstairs. I have never seen anyone bring the coffee. #speaker:merchant #line:greet_gallery_merchant_013
- You look tired from three angles, K-04. Sit down where there are only two. #speaker:merchant #line:greet_gallery_merchant_014
}
-> DONE

= g3
{shuffle:
- Anything on the rack. If the ledger complains, I will tell it the shelf was a reflection. #speaker:merchant #line:greet_gallery_merchant_015
- I had a buyer's desk once, with a window. I keep looking for it in here. Every pane is somebody watching a corridor. #speaker:merchant #line:greet_gallery_merchant_016
- Go careful. I have learned what your footsteps sound like, and I would rather not learn another set. #speaker:merchant #line:greet_gallery_merchant_017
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
- Your left lens is two microns off. So is mine. I had never thought to check mine. #speaker:solis #line:greet_gallery_gaffer_001
- I calibrate the thing that looks. Lately I ask what it is looking for. #speaker:solis #line:greet_gallery_gaffer_002
- The ceiling is tuned to four hundred nanometres. So is your visor. Nothing else in this building is. #speaker:solis #line:greet_gallery_gaffer_003
}
-> DONE

= gallery_solis_deaths
{shuffle:
- {deaths} recoveries, and your visor arrives without one scratch. Glass does not heal, K-04. #speaker:solis #line:greet_gallery_gaffer_004
- Shear at forty-five degrees again. You turn left when you are tired. #speaker:solis #line:greet_gallery_gaffer_005
}
-> DONE

= g0
{shuffle:
- Helmet on the cradle. Chin down. Do not talk while the arm is moving. #speaker:solis #line:greet_gallery_gaffer_006
- Eighteen microns of haze. That is a week of rain. You have been here one day. #speaker:solis #line:greet_gallery_gaffer_007
- Hold still. The bench measures motion and calls it error. #speaker:solis #line:greet_gallery_gaffer_008
}
-> DONE

= g1
{shuffle:
- The gallery panes are flat to a tenth of a wavelength. Nobody needs a wall that flat. #speaker:solis #line:greet_gallery_gaffer_009
- I walked down from Outpost-04 with one case of instruments. The bench here already had my initials on it. #speaker:solis #line:greet_gallery_gaffer_010
- Look at the green dot. Now look where you wanted to look instead. Good. That is your drift. #speaker:solis #line:greet_gallery_gaffer_011
}
-> DONE

= g2
{shuffle:
- The reflection by the pool lags you by half a beat. I timed it. I did not write it down. #speaker:solis #line:greet_gallery_gaffer_012
- I set your aperture wider than the order says. You will see more. I am sorry about that. #speaker:solis #line:greet_gallery_gaffer_013
- Sit. The collimator needs a minute to warm up. So do I. #speaker:solis #line:greet_gallery_gaffer_014
}
-> DONE

= g3
{shuffle:
- I used to report your angles before I asked if it hurt. Does it hurt? #speaker:solis #line:greet_gallery_gaffer_015
- If the panes ever show you standing still while you walk, come back here. Do not go and check. #speaker:solis #line:greet_gallery_gaffer_016
- I have stopped sending the raw curves up. They were not asking about your eyes. #speaker:solis #line:greet_gallery_gaffer_017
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
- Three copies of today's sheet. In one of them you have already been and gone. #speaker:philippa #sfx:stamp #line:greet_gallery_supervisor_001
- Corridor width, eighty. Your shoulders, seventy-four. I check it every morning. I hope one day it will be wrong. #speaker:philippa #line:greet_gallery_supervisor_002
- A correction came in at four oh four. Blue ink. Neat hand. I filed it under weather. #speaker:philippa #line:greet_gallery_supervisor_003
}
-> DONE

= gallery_philippa_friction
{shuffle:
- Friction {friction}. Loss Prevention asked me to describe your mood. I wrote, vertical. #speaker:philippa #line:greet_gallery_supervisor_004
- You are {friction} points off protocol. The form has no box for that, so I drew one. #speaker:philippa #line:greet_gallery_supervisor_005
}
-> DONE

= g0
{shuffle:
- Name. Purpose. I know both. Say them for the sheet. #speaker:philippa #sfx:stamp #line:greet_gallery_supervisor_006
- Three wings, one gate. Take the wings in any order. The report will list them in mine. #speaker:philippa #line:greet_gallery_supervisor_007
- Do not stand behind the glass, please. That is where the readers stand. #speaker:philippa #line:greet_gallery_supervisor_008
}
-> DONE

= g1
{shuffle:
- Bloom, Triptych, Prism. The bounty sheet is current as of this morning, or as of tomorrow. The clock and I disagree. #speaker:philippa #line:greet_gallery_supervisor_009
- The ink dries slowly in this light. Give your orders a moment before you fold them. #speaker:philippa #line:greet_gallery_supervisor_010
- Someone asked for a list of every mirror. I got to nine hundred and began counting myself. #speaker:philippa #line:greet_gallery_supervisor_011
}
-> DONE

= g2
{shuffle:
- Sit on this side. The pane behind me is only a pane. I scratched it to be certain. #speaker:philippa #line:greet_gallery_supervisor_012
- I keep the paper copies. Screens in here have a habit of agreeing with each other. #speaker:philippa #line:greet_gallery_supervisor_013
- Your handwriting is very even, K-04. I notice handwriting. It is nothing. Sign here. #speaker:philippa #line:greet_gallery_supervisor_014
}
-> DONE

= g3
{shuffle:
- Every sheet I have ever kept for you is in this drawer. It opens from your side as well. #speaker:philippa #line:greet_gallery_supervisor_015
- I have not stamped today's order. If you do not go, there is nothing to correct. #speaker:philippa #line:greet_gallery_supervisor_016
- Whatever they are measuring, they do not measure this. Two people and a drawer. #speaker:philippa #line:greet_gallery_supervisor_017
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
- {vend_bricks} bricks so far. In this room each of them looks like six. You are welcome. #speaker:sunil #line:greet_gallery_vending_001
- Another brick. It is an honest brick. Everything else in here is a picture of something. #speaker:sunil #line:greet_gallery_vending_002
}
-> DONE

= gallery_vending_deaths
{shuffle:
- {deaths} times back. The vault keeps your things in the order you dropped them. #speaker:sunil #line:greet_gallery_vending_003
- Recovery slip number {deaths}. I fold them into boats. The pool is right there. #speaker:sunil #line:greet_gallery_vending_004
}
-> DONE

= g0
{shuffle:
- Stash Vault, Optic Sanctuary. Drawers open when you are near. That is a feature. #speaker:sunil #line:greet_gallery_vending_005
- One, two, three. Your shelf is intact. One, two, three. So is the lock. #speaker:sunil #line:greet_gallery_vending_006
- Exact change is preferred. The slot can see how much you have. #speaker:sunil #line:greet_gallery_vending_007
}
-> DONE

= g1
{shuffle:
- Somebody polished the inside of the coin return. I live on this side. It was not me. #speaker:sunil #line:greet_gallery_vending_008
- Every drawer is seventy-four wide. Your coat fits on the first try. Mine does not. #speaker:sunil #line:greet_gallery_vending_009
- I asked for a curtain. They sent a mirror. The request form only has the one tick box. #speaker:sunil #line:greet_gallery_vending_010
}
-> DONE

= g2
{shuffle:
- One, two, three, four. Sorry. I count to four now. Three stopped feeling like enough. #speaker:sunil #line:greet_gallery_vending_011
- There is a lens behind the refund slot. I hang my hat on it. #speaker:sunil #line:greet_gallery_vending_012
- The machines and I have been talking. We would like a break, a chair and a door that opens from here. #speaker:sunil #line:greet_gallery_vending_013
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
- Three hundred and thirteen rivets. K-03 had three hundred and thirteen. I do not lose count. I wish I did. #speaker:odalys #line:greet_gallery_proptable_001
- This bolt came out of a sentinel. This one came out of you. Go on. Tell me which is which. #speaker:odalys #line:greet_gallery_proptable_002
- Same bar stock, same lathe, same bad bearing. Somebody makes both sides of the argument. #speaker:odalys #line:greet_gallery_proptable_003
}
-> DONE

= gallery_odalys_deaths
{shuffle:
- {deaths} rebuilds. I did two of them. I would like to know who did the rest. #speaker:odalys #line:greet_gallery_proptable_004
- Shoulder came back straight. I left it bent on purpose, so I would know. #speaker:odalys #line:greet_gallery_proptable_005
}
-> DONE

= g0
{shuffle:
- Plate on the bench. Hands off the vice. The vice is the only thing here that is mine. #speaker:odalys #line:greet_gallery_proptable_006
- Forty-one, forty-two, forty-three. Wait. Forty-four. What do you want? #speaker:odalys #line:greet_gallery_proptable_007
- If it rattles, I fix it. If it reflects, take it to Solis. #speaker:odalys #line:greet_gallery_proptable_008
}
-> DONE

= g1
{shuffle:
- Good glass, that. Prism housing. Do not drop it, there are eight more of you in it. #speaker:odalys #line:greet_gallery_proptable_009
- Fourteen threads to the centimetre, left-hand. Only one shop turns them that way. It closed before I was hired. #speaker:odalys #line:greet_gallery_proptable_010
- Hold this. No, tighter. You will need a socket there by tonight. Call it a feeling. #speaker:odalys #line:greet_gallery_proptable_011
}
-> DONE

= g2
{shuffle:
- I have a locked drawer. You keep looking at it. Good. Keep looking. #speaker:odalys #line:greet_gallery_proptable_012
- Your left arm carries better than your right. It has done the job before. #speaker:odalys #line:greet_gallery_proptable_013
- I ran a file across your serial so it catches the light differently. Small thing. Yours now. #speaker:odalys #line:greet_gallery_proptable_014
}
-> DONE

= g3
{shuffle:
- When you come back I count the rivets before I look at your face. I am trying to turn that around. #speaker:odalys #line:greet_gallery_proptable_015
- Thirty-one years on the bench. You are the second one I have been sorry to hand back. #speaker:odalys #line:greet_gallery_proptable_016
- There is something in that drawer for a day without a ceiling. Not today. #speaker:odalys #line:greet_gallery_proptable_017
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
- Clap once. Hear that? The answer comes from behind the glass, and it is not an echo. It is a person being polite. #speaker:teddy #line:greet_gallery_dubbing_001
- I have your footsteps on file from before you walked here. Same limp. You did not have the limp then. #speaker:teddy #line:greet_gallery_dubbing_002
- Twenty-eight hertz under every pane. Switch one off and the others lean in. #speaker:teddy #line:greet_gallery_dubbing_003
}
-> DONE

= gallery_teddy_deaths
{shuffle:
- {deaths} times I have logged the sound of you hitting the floor. You are getting quieter. #speaker:teddy #line:greet_gallery_dubbing_004
- The lift makes a different noise when it carries you up. I have asked it to stop. #speaker:teddy #line:greet_gallery_dubbing_005
}
-> DONE

= g0
{shuffle:
- Telemetry Wall. Touch the dials and they will tell somebody. #speaker:teddy #line:greet_gallery_dubbing_006
- Wet boots. Dry floor. Stay on the mat. #speaker:teddy #line:greet_gallery_dubbing_007
- The needles are live. If one jumps while you are talking, it was you. #speaker:teddy #line:greet_gallery_dubbing_008
}
-> DONE

= g1
{shuffle:
- Glass rooms ring at the size they are. This one rings at the size of you. #speaker:teddy #line:greet_gallery_dubbing_009
- The beam splitters hum before they fire. A flat. Then get out of the way. #speaker:teddy #line:greet_gallery_dubbing_010
- I have been trying to record the pool. It keeps coming out as rain. #speaker:teddy #line:greet_gallery_dubbing_011
}
-> DONE

= g2
{shuffle:
- There is a tape in my shoe. I am telling you so that one other person knows. #speaker:teddy #line:greet_gallery_dubbing_012
- Turn your collar radio down in Prism. It answers questions you did not ask. #speaker:teddy #line:greet_gallery_dubbing_013
- You breathe in before you swing. Everyone behind the glass has learned to lean back. #speaker:teddy #line:greet_gallery_dubbing_014
}
-> DONE

= g3
{shuffle:
- I took your breathing off the uplink. They are getting a pump. It seems happier. #speaker:teddy #line:greet_gallery_dubbing_015
- Someone laughed on a channel last night. Not a scheduled one. I played it twice and hid it. #speaker:teddy #line:greet_gallery_dubbing_016
- Stay a minute. You are the only thing in this room that makes its own noise. #speaker:teddy #line:greet_gallery_dubbing_017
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
- {deaths} recoveries on the counter. The gate books you out, and the floor brings you back. #speaker:ludo #line:greet_gallery_gate_001
- You left by the gate and came home by the drain. I have to log that as one trip. #speaker:ludo #line:greet_gallery_gate_002
}
-> DONE

= g0
{shuffle:
- Optic Sanctuary gate. Three wings lit. Say the word and mind the sill. #speaker:ludo #line:greet_gallery_gate_003
- Pins, seal, lamp. In that order. The gate likes to be asked properly. #speaker:ludo #line:greet_gallery_gate_004
- Bloom is bright, Triptych is narrow, Prism is both. Pick a coat to suit. #speaker:ludo #line:greet_gallery_gate_005
}
-> DONE

= g1
{shuffle:
- The altimeter reads the same as upstairs. I tapped it. Now it reads the same, slightly faster. #speaker:ludo #line:greet_gallery_gate_006
- I open this side and hear the other side close. There is only supposed to be one door. #speaker:ludo #line:greet_gallery_gate_007
- My shift ended an hour ago. The clock on the gate says it will end in an hour. We are both patient. #speaker:ludo #line:greet_gallery_gate_008
}
-> DONE

= g2
{shuffle:
- It is a short way down for such a long lift. You have noticed. I can see you noticing. #speaker:ludo #line:greet_gallery_gate_009
- I used to call the sector before I opened it. Now I look at who is going through. #speaker:ludo #line:greet_gallery_gate_010
- When this is over I would like to close a door and have it stay closed. That is all. Off you go. #speaker:ludo #line:greet_gallery_gate_011
}
-> DONE

// ---------------------------------------------------------------------------
// FIELD INTERCOM, SECTOR III
// ---------------------------------------------------------------------------
=== intercom_sector3_bloom
{shuffle:
- Relay BG-07, Bloom Gallery. Ultraviolet lamps on a nine-second sweep. Do not look for the lamp. Look for the floor it misses. #speaker:intercom #line:intercom_sector3_bloom_001
- Refractive Sentinels ahead. The front plate returns what you give it. Walk round and give it from behind. #speaker:intercom #line:intercom_sector3_bloom_002
- Bloom Gallery to Unit K-04. Your reflection has reached the end of the hall. Please catch up. #speaker:intercom #line:intercom_sector3_bloom_003
- Ultraviolet Choreographer active on the centre floor. It counts before it turns. Count with it. #speaker:intercom #line:intercom_sector3_bloom_004
}
-> DONE

=== intercom_sector3_triptych
{shuffle:
- Relay TM-08, Triptych Monolith. Three panels, one of them is the way out. It is not always the same one. #speaker:intercom #line:intercom_sector3_triptych_001
- Monolith Wardens carry a wall and will put it between you and wherever you were going. #speaker:intercom #line:intercom_sector3_triptych_002
- Unlisted room behind the centre panel. It is not on this map. This message is not on this channel. #speaker:intercom #line:intercom_sector3_triptych_003
- Three-Panel Warden rotating. Two faces are armour. The third one is only tired. #speaker:intercom #line:intercom_sector3_triptych_004
}
-> DONE

=== intercom_sector3_prism
{shuffle:
- Relay PP-09, Polarized Prism. Red beams split at the glass. Stand where they have already been. #speaker:intercom #line:intercom_sector3_prism_001
- Prism Projectors overhead. One bolt in, three bolts out. Break the angle before you break the unit. #speaker:intercom #line:intercom_sector3_prism_002
- Optic Stalkers are present and would rather not say where. Watch the wet floor. It is worse at lying. #speaker:intercom #line:intercom_sector3_prism_003
- Ruby Chevron Prime holds the last pane. It fires along its own edges. Stay off them. #speaker:intercom #line:intercom_sector3_prism_004
}
-> DONE

=== intercom_sector3_dreadnought
{shuffle:
- Capstone alert. Chrome Dreadnought is under power. Every surface is polished so that you can see it coming twice. #speaker:intercom #line:intercom_sector3_dreadnought_001
- Dreadnought fins open before the sweep. That is the only warning it was built with. #speaker:intercom #line:intercom_sector3_dreadnought_002
- Recorder light confirmed inside the Dreadnought core. It is not aiming at you, Unit. It is taking notes. #speaker:intercom #line:intercom_sector3_dreadnought_003
}
-> DONE
