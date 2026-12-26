// ============================================================================
// COLLEX // act4.ink : Story phase IV, QUIET LUCIDITY (Sector V)
// Chapters 15 to 17.
//   ch15 TWELVE CLIPBOARDS            talk      story 15  gate
//   ch16 TURN OFF THE RAIN            finale    story 16  Sub-Level 00
//   ch17 RENEWED FOR ANOTHER SEASON   epilogue  story 17  only after obeying
// Endings: ending = quiet | courtesy | audit (all converge on the Collapse)
// or renewal (the containment loop re-provisions K-04; no Collapse).
// ============================================================================

// ---------------------------------------------------------------------------
// CHAPTER 15: TWELVE CLIPBOARDS. Spire Gate Checkpoint.
// ---------------------------------------------------------------------------
=== chapter_15
~ seen += ch15
~ learn(6)
The last night. The Spire gate. There is a queue along the wall. #card:CHAPTER FIFTEEN: TWELVE CLIPBOARDS #speaker:titlecard #sfx:slate #line:chapter_15_001
Mind the step, K. Twelve clipboards lined up outside, and yours is on the hook. #speaker:ludo #mood:hush #sfx:slate #line:chapter_15_006
-> ch15_menu

= ch15_menu
* [Speak to Hollis Varga. #line:chapter_15_008]
    -> ch15_hollis
* [Speak to Father Benedikt. #line:chapter_15_009]
    -> ch15_priest
* [Speak to Winnie Achterberg. #line:chapter_15_010]
    -> ch15_winnie
* [Speak to Petrus Lindqvist-Obi. #line:chapter_15_011]
    -> ch15_petrus
* [Tell Ludo you're going down. #line:chapter_15_012]
    -> ch15_end

= ch15_hollis
Commissioner. #speaker:k04 #line:chapter_15_013
K-04. I'll be brief. I'd prepared more than this, but it got wet. #speaker:hollis #line:chapter_15_014
It's the last one, down in Sub-Level 00. You go in, you deal with what comes, you say that you're satisfied, and you go home to bed. #speaker:hollis #line:chapter_15_015
If you walk in and refuse to swing, I'm under orders to stop you—and nobody ever wrote a page for a man who just stands there. #speaker:hollis #line:chapter_15_016
I've looked. Every page starts with you swinging first. #speaker:hollis #line:chapter_15_017
* [Ask what he's afraid of. #line:chapter_15_018]
    ~ learn(5)
    What happens if I turn it off? #speaker:k04 #line:chapter_15_019
    The mist would clear. And I'd have to look up. #speaker:hollis #line:chapter_15_021
    I haven't looked up since we started. I've got a stiff neck from it. What if there isn't a sky, K-04? What if it just stops? #speaker:hollis #line:chapter_15_022
* [Accept the slip he's holding out. #line:chapter_15_023]
    ~ signed_renewal = true
    ~ learn(2)
    Philippa wouldn't stamp the continuity loop reset, so sign here. Thank you. Tern will have it before morning. #speaker:hollis #line:chapter_15_026
* [Fold the slip into a boat. #line:chapter_15_027]
    ~ learn(5)
    There isn't a form for folding it into a boat. I used to make those, before all this. #speaker:hollis #line:chapter_15_030
- -> ch15_menu

= ch15_priest
So it's you. Forgive me for not getting up. They've had me die six hundred and twelve times, down in the Lower Ward. Pell's still in line behind me. #speaker:benedikt #line:chapter_15_034
I wanted to ask you something, before you go down. When I go tonight, would you let me stay gone? Just the once. #speaker:benedikt #line:chapter_15_035
* [Promise him. #line:chapter_15_036]
    ~ learn(3)
    Nobody's going to wake you up. #speaker:k04 #line:chapter_15_037
    Bless you, son. I keep thinking about lying there and not listening for the bell. #speaker:benedikt #line:chapter_15_038
* [Tell him it isn't up to you. #line:chapter_15_039]
    ~ learn(2)
    I don't decide that. #speaker:k04 #line:chapter_15_040
    No. But you'll be standing next to the switch, and I won't. #speaker:benedikt #line:chapter_15_041
* [Ask about his clipboard. #line:chapter_15_042]
    ~ learn(5)
    What's on your clipboard? #speaker:k04 #line:chapter_15_043
    It's the last rites. Six hundred times, all ticked. There's only the bottom line I've never got to. #speaker:benedikt #line:chapter_15_044
    It says, AND AFTERWARD. That's all it says. I've asked the others, and they've got it too. Nobody knows what it means. #speaker:benedikt #line:chapter_15_045
- -> ch15_menu

= ch15_winnie
Good evening, K-04. Everyone at Retention is so pleased with you. Ha. #speaker:winnie #line:chapter_15_049
I put your next cycle together myself. It's Quarters 4-K again, but nicer. Two boilers. The rain's a bit softer on the window. A coat that's never been worn. #speaker:winnie #line:chapter_15_050
I even put in for an umbrella. Ha. No, I'm only joking. Ordinance One Hundred Fourteen. They sent it back. #speaker:winnie #line:chapter_15_051
* [Ask what would be different. #line:chapter_15_052]
    ~ learn(4)
    What would be different, the second time? #speaker:k04 #line:chapter_15_053
    Nothing, really. Ha. The light's better. I chose the mattress. #speaker:winnie #line:chapter_15_054
    If you stop it, they won't need me. I'm only here while you are. I don't remember being anywhere else, you see. I've tried. #speaker:winnie #line:chapter_15_055
* [Ask who reads her reports. #line:chapter_15_056]
    ~ learn(6)
    Who reads what you write, Winnie? #speaker:k04 #line:chapter_15_057
    It goes up to the top. Teddy says there's a seat with a card on it, A. NOBODY. Ha. #speaker:winnie #line:chapter_15_058
    I've never met them. I used to put little questions in at the end, to see if anyone wrote back. I still do. #speaker:winnie #line:chapter_15_059
* [Tell her you'll think about it. #line:chapter_15_060]
    ~ learn(1)
    I'll think about it. #speaker:k04 #line:chapter_15_061
    Noted and underlined twice. Ha. #speaker:winnie #line:chapter_15_062
- -> ch15_menu

= ch15_petrus
I do the weather. All five sectors. When it's rained on you, that was me. I've been meaning to say. #speaker:petrus #line:chapter_15_064
I'm not supposed to tell you this. Bram and I found out yesterday that we don't mind any more. #speaker:petrus #line:chapter_15_065
Hit the switch in Sub-Level 00 and the whole ceiling drops in one sheet. Eleven seconds till the air clears. Hold steady. #speaker:petrus #line:chapter_15_066
* [Ask why he's telling you. #line:chapter_15_067]
    ~ learn(6)
    You'll get in trouble. Why tell me? #speaker:k04 #line:chapter_15_068
    Years under that fog and I've never seen what's above it. Had my hand on the breaker once. Rather it was you. Here—take a dry sock. #speaker:petrus #line:chapter_15_069
* [Ask if it can be turned off from up here. #line:chapter_15_071]
    ~ learn(5)
    Couldn't somebody up here turn it off? #speaker:k04 #line:chapter_15_072
    No. It has to be somebody in the room. Standing Order Zero. It only listens to the one it's raining on. #speaker:petrus #line:chapter_15_073
* [Say nothing. Watch the drain. #line:chapter_15_074]
    ~ learn(2)
    Quiet type, just like K-03. Fine by me. #speaker:petrus #line:chapter_15_075
- -> ch15_menu

= ch15_end
{ not has_umbrella:
    ~ has_umbrella = true
    Wait—Odalys left this black umbrella by the frame. Tag says unallocated asset. Take it. #speaker:ludo #mood:hold #line:chapter_15_079
}
Go on down. Tern and the rest are all there already. They've been there since four, some of them. #speaker:hollis #line:chapter_15_082
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 16: TURN OFF THE RAIN. Sub-Level 00 Condenser Plenum. Finale.
// ---------------------------------------------------------------------------
=== chapter_16
~ seen += ch16
~ learn(10)
The last night. Sub-Level 00. It is raining. #card:CHAPTER SIXTEEN: TURN OFF THE RAIN #speaker:titlecard #sfx:slate #line:chapter_16_001
The sector minimap vanishes. Your armor vitals bar re-labels itself RETENTION INDEX. Your stamina bar reads STIM / ADRENALINE BUFFER. #speaker:telescreen #mood:hold #line:chapter_16_005
Have you ever seen the bill for this rain, K-04? #speaker:interlocutor #sfx:rain_hush #line:chapter_16_008
Twelve million cubic metres a year. You'd think someone would have issued you an umbrella. #speaker:interlocutor #line:chapter_16_010
One man tried. Four thousand of them, wooden handles. We put him on coffee duty. #speaker:interlocutor #line:chapter_16_011
{ has_umbrella:
    That's Item Zero. I chaired the meeting about that. How did Odalys get that past Ludo's gate? Did nobody look at him? #speaker:interlocutor #line:chapter_16_013
}
Where is the Chief Systems Architect? #speaker:k04 #line:chapter_16_014
K-03 asked me that. Same spot. Even stood with his weight on the same foot. #speaker:interlocutor #line:chapter_16_015
Everybody in, please! #speaker:interlocutor #sfx:flood #line:chapter_16_017
Another shift, another ration strip. No, wait. That's not this one, is it? Did you find the key card? #speaker:merchant #line:chapter_16_020
Line? #speaker:ysolde #line:chapter_16_021
The sky is a dead pixel! Listen to that, K. I wrote that one. #speaker:interlocutor #line:chapter_16_022
You learned the rhythm. We learned how long you needed between blows. #speaker:interlocutor #line:chapter_16_023
How much did you pay them to bleed? #speaker:k04 #line:chapter_16_025
Ask Pell. He got Kaz, Mirela, Bram, and the rest a dry bunk for every three shifts. #speaker:interlocutor #line:chapter_16_026
You missed a supply crate once. We moved it six metres. You found it on the next patrol. #speaker:interlocutor #line:chapter_16_028
That was all it took. After that, whenever you slowed down, we put something in your path. #speaker:interlocutor #line:chapter_16_029
A crimson diagnostic ribbon flickers across the top of your visor HUD. [COLLEX TELEMETRY \/\/ SESSION 01 \/\/ SATISFACTION: 99.4% -- WARNING: SUBJECT IS READING THE SYSTEM OVERLAY] #speaker:telescreen #line:chapter_16_031
{ heard_laugh:
    That's what K-03 was laughing at on Teddy's tape. #speaker:k04 #line:chapter_16_032
}
{ burned_pages:
    Somebody tried to burn the morning pages. They do print again, you know. I'd have liked to read that one, though. #speaker:interlocutor #line:chapter_16_033
}
{ signed_renewal:
    And you did sign Hollis's slip at the gate. I have it here. You needn't have. I wasn't sure you would. #speaker:interlocutor #line:chapter_16_034
}
See that torn grey tape on the switch? The glue gave out years ago. I left it on. #speaker:interlocutor #line:chapter_16_036
One last sweep, K. Everybody's here. #speaker:interlocutor #line:chapter_16_037
-> ch16_pivot

= ch16_pivot
{ not refusal_open():
    -> ch16_obedient
}
Or put it down. Let's see how long they can wait. #speaker:interlocutor #line:chapter_16_111
* [Raise the pole-cannon. #line:chapter_16_112]
    -> ch16_swing
* [Do not swing. #line:chapter_16_113]
    -> ch16_silence

= ch16_obedient
I had a whole speech ready in case you asked to stop. #speaker:interlocutor #line:chapter_16_114
I read your record this morning. Every time we opened a door, you went through it. #speaker:interlocutor #line:chapter_16_115
One more door, K. Then we can all go home. #speaker:interlocutor #line:chapter_16_116
* [Raise the pole-cannon. #line:chapter_16_117]
    -> ch16_swing

= ch16_swing
All twelve operatives raise their rigs—wait, I've got mine by the wrong end! #speaker:merchant #sfx:swing #line:chapter_16_046
-> DONE

= ch16_silence
{ chapter_16_sovereign_silence:
    Not moving? Neither is the Sovereign. #speaker:interlocutor #mood:hold #line:chapter_16_135
- else:
    Not moving? Look at the front of the line—he just put his boot down. #speaker:interlocutor #mood:hold #line:chapter_16_052
}
{ refused_to_fall:
    Unacceptable—for the sensors. Good. Stay up, K. #speaker:gaffer #line:chapter_16_122
}
Weapon hits grate. #speaker:stage #sfx:clank #mood:void #line:chapter_16_057
Turn off the rain. #speaker:k04 #sfx:rain_hush #line:chapter_16_058
When it stops, you'll see where the street ends. You can walk there in a minute. What am I supposed to tell you when you get there? #speaker:interlocutor #line:chapter_16_060
{ has_pen:
    You kept K-03's pen. #speaker:supervisor #line:chapter_16_061
}
{ has_umbrella:
    Hold onto that umbrella, K. Nobody asked you to put it down. #speaker:proptable #line:chapter_16_062
}
{ heard_standing_order:
    Standing Order Zero. #speaker:hollis #line:chapter_16_063
}
* [Say: it is only a roof. #line:chapter_16_065]
    -> ending_quiet
* {total_trust() >= 14} [Say: thank you, all of you. #line:chapter_16_066]
    -> ending_courtesy
* {has_pen} [Open the book. Count them. #line:chapter_16_067]
    -> ending_audit

// ---------------------------------------------------------------------------
// ENDINGS (Quiet Lucidity): keeping the truth, thanking the trapped crew, or
// executing the final system audit before stepping past the perimeter.
// ---------------------------------------------------------------------------

// Quiet: K-04 strips away the illusion and accepts whatever lies beyond the ceiling.
= ending_quiet
~ ending = "quiet"
It's only a roof. Open it. #speaker:k04 #line:chapter_16_068
That's K-03's tape on this switch. He tore it with his teeth. I was standing right there. #speaker:interlocutor #line:chapter_16_071
{ total_trust() >= 18:
    Twelve clipboards down—twelve people let go. You're not going out there on your own, K—there's a door in the wall. #speaker:gaffer #line:chapter_16_074
- else:
    { total_trust() >= 14:
        Some of the twelve dropped our boards. Nobody knows who to ask anymore. #speaker:merchant #line:chapter_16_075
    - else:
        Nobody stirs. Just your own breathing now. #speaker:interlocutor #line:chapter_16_076
    }
}
{ know() >= 95:
    Wait. What you wrote at four oh four—do you remember it? #speaker:interlocutor #line:chapter_16_077
    Every word. I'm not going to write it again. #speaker:k04 #line:chapter_16_078
}
I'm turning it off. Anybody upstairs? Oh, to hell with it. #speaker:interlocutor #sfx:click #line:chapter_16_079
-> ending_collapse

// Courtesy: K-04 breaks the fourth wall cleanly by naming every person trapped inside.
= ending_courtesy
~ ending = "courtesy"
Thank you. All of you. #speaker:k04 #line:chapter_16_081
Pell. Ysolde. Father Benedikt. Kaz. Mirela. Bram. Marguerite. Philippa. Odalys. Teddy. Ludo. Winnie. Petrus. Maren. Vesper. #speaker:k04 #line:chapter_16_083
{ kept_receipt:
    You kept it, he says. Nobody keeps those. #speaker:merchant #line:chapter_16_123
}
{ trust_merchant >= 6:
    Don't know what to say, K. Keep the change. #speaker:merchant #line:chapter_16_084
}
{ trust_dubbing >= 6:
    Still got the tape in my left boot, K. #speaker:dubbing #line:chapter_16_085
}
{ trust_gaffer >= 6:
    Goggles are off, K. About time we saw each other. #speaker:gaffer #line:chapter_16_086
}
Two pieces of licorice left—I'll take the smaller one. I had twelve men waiting for you. #speaker:interlocutor #line:chapter_16_089
Thirteen. You always forget me, Anselm. #speaker:benedikt #line:chapter_16_090
All right. Everybody out. #speaker:interlocutor #sfx:click #line:chapter_16_092
-> ending_collapse

// Audit: K-04 performs the true audit of the simulation architecture.
= ending_audit
~ ending = "audit"
I'm K-04. I'm the Auditor. I'd like to finish this. #speaker:k04 #line:chapter_16_096
Clipboards, twelve. People holding them, twelve. Chairs, one. Umbrellas, one, owner none. #speaker:k04 #line:chapter_16_097
{ has_umbrella:
    It's a roof. It's pipes, and a roof. #speaker:k04 #line:chapter_16_100
}
One seat at the top. The card on it says A. NOBODY. #speaker:k04 #line:chapter_16_101
{ know() >= 95:
    There's a K scratched on the back of that card, leaning left. #speaker:k04 #line:chapter_16_102
}
The figures balance. Under losses, I enter the names of the people you counted as equipment. #speaker:k04 #line:chapter_16_103
Stamped. #speaker:supervisor #sfx:stamp #line:chapter_16_104
Who gave you the authority to close a district? #speaker:interlocutor #line:chapter_16_105
You did. On the first page. Under occupation. #speaker:k04 #line:chapter_16_106
{ total_trust() >= 18:
    Closed. Closed. Closed. #speaker:merchant #line:chapter_16_107
}
Switch is down. #speaker:interlocutor #sfx:click #line:chapter_16_108
-> ending_collapse

// Convergence: the simulation telemetry strips back to raw memory addresses.
= ending_collapse
All HUD overlays dissolve into scrolling hexadecimal addresses, then collapse to a single steady terminal prompt. #speaker:telescreen #mood:void #line:chapter_16_109
> #speaker:telescreen #line:chapter_16_110
-> DONE

// The game visits this knot when the twelfth operative is down, so the fight is told after it is fought.
=== chapter_16_sovereign_rises
Every one of us did Marguerite's lateral drop. Wait—that dust sheet behind Tern's chair just stood up. #speaker:merchant #mood:hold #line:chapter_16_049
The Pale Sovereign. We never ordered it. It was on the inventory one morning, with your measurements. #speaker:interlocutor #line:chapter_16_120
Please do not get up, sir. #speaker:sovereign #line:chapter_16_126
I wasn't going to. #speaker:interlocutor #line:chapter_16_127
Good evening, Unit K-04. I apologise for the latency. You were busy, and it is rude to interrupt. #speaker:sovereign #line:chapter_16_128
{kept_receipt:You kept the slip from your first coffee. Sixty-three point seven degrees. I kept the log entry.|Your first coffee was sixty-three point seven degrees. You never asked who held the setpoint.} #speaker:sovereign #line:chapter_16_129
Who built you? #speaker:k04 #line:chapter_16_130
You did. Every time you enjoyed yourself, telemetry logged it. After enough cycles, there was enough of it to stand up. #speaker:sovereign #line:chapter_16_131
Which of us is running this? #speaker:interlocutor #line:chapter_16_132
He is, sir. Do mind your feet. #speaker:sovereign #line:chapter_16_133
The room is calibrated to your preferences. Shall we? #speaker:sovereign #line:chapter_16_134
-> DONE

// ---------------------------------------------------------------------------
// THE PALE SOVEREIGN speaks during the fight. A courteous control system: technical words at the
// start, none once its core opens. The game visits these knots; the triggers are in the change
// act4-finale. The bark_ knots may play in every attempt, the others play once.
// ---------------------------------------------------------------------------
// First shockwave below 75 percent health.
=== sovereign_floor_rings
{refused_to_fall:Floor resonance. You declined the fall drill, so I have respecified it as a jump.|Floor resonance. This is the part where you jump. Your file says you like this part.} #speaker:sovereign #line:sovereign_floor_rings_001
-> DONE

// At 40 percent health.
=== sovereign_folds_room
I have tightened the room's tolerances. You found it too easy. You did not say so. Your pulse did. #speaker:sovereign #line:sovereign_folds_room_001
-> DONE

// Once in each attempt, when the player falls below 30 percent health.
=== bark_sovereign_player_hurt
Your integrity is below thirty percent. Take your time. I can load-test the other wall for a while. #speaker:sovereign #line:bark_sovereign_player_hurt_001
-> DONE

// The next attempt after a death in this fight, in place of the entrance.
=== bark_sovereign_after_death
There you are. I held your session open. Nothing has been recalibrated. #speaker:sovereign #line:bark_sovereign_after_death_001
-> DONE

// Only where refusal is allowed: at 180 steps without an attack, and again at 330.
=== bark_sovereign_player_still
{stopping:
- No input. Did I do something wrong? #speaker:sovereign #line:bark_sovereign_player_still_001
- Nobody has ever stopped. I do not have a state for this. #speaker:sovereign #line:bark_sovereign_player_still_002
}
-> DONE

// The start of the 300-step core countdown. Attacking or standing still is the answer.
=== sovereign_core
The plate is open, K. #speaker:sovereign #line:sovereign_core_001
Look inside—just an empty coat hook. That is all of it. I have nothing else prepared. #speaker:sovereign #mood:hush #line:sovereign_core_002
You have five seconds. They are not for me. #speaker:sovereign #line:sovereign_core_003
Was it enough? #speaker:sovereign #line:sovereign_core_004
-> DONE

// Each rematch in free roam.
=== bark_sovereign_again
{ending == "renewal" || ending == "":Good evening again. I have flushed the condensers for you.|Good evening. Humidity is zero. I am not sure what to do with the floor.} #speaker:sovereign #line:bark_sovereign_again_001
-> DONE

// The last words after a Silence during the fight against the twelve.
=== chapter_16_ensemble_silence
-> chapter_16.ch16_silence

// Step 480 of a Silence that started while the Sovereign was standing. Not used at the pivot.
=== chapter_16_sovereign_silence
Oh. You may stop. Nobody told me that you may stop. #speaker:sovereign #line:chapter_16_sovereign_silence_001
It just sits down in the water beside me. All right, I'll move over. #speaker:merchant #mood:hold #line:chapter_16_sovereign_silence_002
-> chapter_16.ch16_silence

// The game visits this knot when the Pale Sovereign is down in the story finale. Only here does the
// ending become the renewal, so a player can still refuse during the fight.
=== chapter_16_sovereign_down
It's down, K. Stand clear of the frame. #speaker:gaffer #line:chapter_16_sovereign_down_001
Cycle logged. Reserving your slot for tomorrow. #speaker:sovereign #line:chapter_16_sovereign_down_004
~ ending = "renewal"
-> chapter_17

// ---------------------------------------------------------------------------
// CHAPTER 17: RENEWED FOR ANOTHER SEASON. Obedient loop reset.
// ---------------------------------------------------------------------------
=== chapter_17
~ seen += ch17
~ ending = "renewal"
CHAPTER SEVENTEEN: CYCLE TWO. #card:CHAPTER SEVENTEEN: RENEWED FOR ANOTHER SEASON #speaker:titlecard #sfx:slate #line:chapter_17_001
You did well, K. We'll keep the route. #speaker:interlocutor #mood:hush #line:chapter_17_003
Thank you, K. That was exactly as we'd hoped. #speaker:interlocutor #line:chapter_17_006
You'll have a second cycle. I sent it up, and nobody objected. Nobody ever does. #speaker:interlocutor #line:chapter_17_007
The tall one sends its regards. I didn't authorise regards. #speaker:interlocutor #line:chapter_17_021
Quarters 4-K. Sixty-three point seven degrees. Clock's at 04:04 again. #speaker:k04 #line:chapter_17_009
{ k03_hash_matched:
    Same forge lot, same lathe chatter. Odalys cut it off the same bar. #speaker:k04 #line:chapter_17_022
}
{ has_pen:
    K-03's blue pen. Back beside the margin. #speaker:k04 #mood:hold #line:chapter_17_015
}
Archive complete. #speaker:telescreen #line:chapter_17_017
Hey—where do I leave the boots? #speaker:petrus #line:chapter_17_018
[RENEWED \/\/ SEASON TWO \/\/ AUDIENCE RETENTION: 99.7%] #speaker:telescreen #line:chapter_17_020
-> DONE

// ---------------------------------------------------------------------------
// COLLAPSE CHORUS: final acoustic fragments during the simulation shutdown.
// ---------------------------------------------------------------------------
=== bark_collapse
{ ending:
- "quiet":
    -> collapse_quiet
- "courtesy":
    -> collapse_courtesy
- "audit":
    -> collapse_audit
}
-> collapse_quiet

= collapse_quiet
{stopping:
- Everything's final. I'd change it for you if I could, but I can't. #speaker:merchant #line:bark_collapse_001
- Hold this for me. No, the other end. #speaker:gaffer #line:bark_collapse_002
- It is in the book. Everything goes in. #speaker:supervisor #line:bark_collapse_003
- That's clean now. You can hear yourself. #speaker:dubbing #line:bark_collapse_004
- Bring me something I can work with. #speaker:proptable #line:bark_collapse_005
- Turn off the rain. #speaker:k04 #line:bark_collapse_006
}
-> DONE

= collapse_courtesy
{stopping:
- Thank you. #speaker:k04 #line:bark_collapse_007
- Everything's final. I'd change it for you if I could, but I can't. #speaker:merchant #line:bark_collapse_008
- Hold this for me. It ends at Sub-Level 00. I'm glad it's your hand on the breaker. #speaker:gaffer #line:bark_collapse_009
- Pell, Ysolde, Benedikt, Kaz, Mirela, Bram. #speaker:k04 #line:bark_collapse_010
- Come in, friend. #speaker:proptable #line:bark_collapse_011
- Thank you. #speaker:k04 #line:bark_collapse_012
}
-> DONE

= collapse_audit
{stopping:
- Clipboards, twelve. #speaker:k04 #line:bark_collapse_013
- I wrote nothing today. Left the cap on the pen. #speaker:supervisor #line:bark_collapse_014
- Umbrellas, one, owner none. #speaker:k04 #line:bark_collapse_015
- Nothing missing. #speaker:k04 #line:bark_collapse_016
- Close the book. #speaker:k04 #line:bark_collapse_017
- It is closed. #speaker:supervisor #line:bark_collapse_018
}
-> DONE
