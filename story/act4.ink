// ============================================================================
// COLLEX // act4.ink : ACT IV, QUIET LUCIDITY (Sector V)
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
Final Shift Cycle. Spire Gate threshold. Queue along the bulkhead rail. #card:CHAPTER FIFTEEN: TWELVE CLIPBOARDS #speaker:titlecard #sfx:slate #line:chapter_15_001
A dozen Sector Zero personnel stand motionless in the condensate mist outside the last gate. Nobody holds a canopy; everybody clutches a yellow waterproof diagnostic board. #speaker:stage #mood:hush #line:chapter_15_002
They stare straight ahead through the open frame rather than at you, murmuring patrol codes under their breath like exhausted shift workers reciting checklists. #speaker:stage #line:chapter_15_003
Each board carries an operator code stamped across the back. One unassigned board hangs from a hook beside the frame—stamped K-04. #speaker:stage #line:chapter_15_004
The gate leaf leans against the wall where Ludo Fennimore stood it. He holds his diagnostic counter in both hands, with nothing left to unlatch. #speaker:stage #line:chapter_15_005
Frame clear. #speaker:ludo #sfx:slate #line:chapter_15_006
Commissioner Hollis Varga stands beside the jamb, hands clasped rigidly behind his spine, staring at a point just short of the ceiling louvers. He refuses to look upward. #speaker:stage #line:chapter_15_007
-> ch15_menu

= ch15_menu
* [Speak to Hollis Varga. #line:chapter_15_008]
    -> ch15_hollis
* [Speak to Father Benedikt in the queue. #line:chapter_15_009]
    -> ch15_priest
* [Speak to Winnie Achterberg with the binder. #line:chapter_15_010]
    -> ch15_winnie
* [Speak to Petrus Lindqvist-Obi by the overhang. #line:chapter_15_011]
    -> ch15_petrus
* [Tell Ludo you are going down. #line:chapter_15_012]
    -> ch15_end

= ch15_hollis
Commissioner. #speaker:k04 #line:chapter_15_013
Unit K-04. I will keep this concise. Brevity keeps containment dry. #speaker:hollis #line:chapter_15_014
Down in Sub-Level 00 awaits the final validation sweep of Cycle One. Standard protocol: breach the vault, neutralize the surge, confirm compliance, return to quarters. #speaker:hollis #line:chapter_15_015
If you walk past the threshold and refuse to engage, Loss Prevention standing orders compel me to halt you. Truthfully, I have no tactical manual for stopping an Audit Unit who refuses to fight. #speaker:hollis #line:chapter_15_016
Every security drill in my archive assumes you swing first. #speaker:hollis #line:chapter_15_017
* [Ask what he is actually afraid of. #line:chapter_15_018]
    ~ learn(5)
    What happens if I shut down the condensers? #speaker:k04 #line:chapter_15_019
    Hollis polishes his tarnished brass badge across his sleeve. Decades of rubbing have worn the serial number smooth. #speaker:stage #line:chapter_15_020
    I am afraid the mist will clear and force me to look past the ceiling louvers. #speaker:hollis #line:chapter_15_021
    I have not looked above the sodium grid since Cycle One initialized. What if there is no sky—only bare structural void? #speaker:hollis #line:chapter_15_022
* [Accept the Cycle Two authorization slip he extends. #line:chapter_15_023]
    ~ signed_renewal = true
    ~ learn(2)
    He extends a short directive clipped to a dry board. One signature line sits beside a printed checkbox: I AUTHORIZE CONTINUITY LOOP RESET. #speaker:stage #line:chapter_15_024
    You press the stylus down. The authorization form is Central's, though the signature remains unmistakably yours. #speaker:stage #line:chapter_15_025
    Appreciated, Unit. Arbitrator Tern will log full compliance before morning reset. #speaker:hollis #line:chapter_15_026
* [Fold the directive into a gutter boat. #line:chapter_15_027]
    ~ learn(5)
    You crease the stiff authorization sheet into a narrow triangle and set it in the storm runoff. It drifts cleanly toward the floor drain. #speaker:stage #line:chapter_15_028
    Hollis tracks the paper vessel until it vanishes down the grate—the closest he has come to watching anything outside containment. #speaker:stage #line:chapter_15_029
    Unscheduled disposal, he murmurs softly. Almost wish I had thought of it myself. #speaker:hollis #line:chapter_15_030
- -> ch15_menu

= ch15_priest
Father Benedikt Ouseley rests on a folding metal stool, wool blanket draped over his knees, diagnostic board tucked tightly under one arm. #speaker:stage #line:chapter_15_032
He coughs three dry bursts into his fist, then forces his chest still. #speaker:stage #line:chapter_15_033
So you are the enforcer who carries out the final sweep. My neural template has been terminated and rebooted six hundred and twelve times down in the Lower Ward. #speaker:benedikt #line:chapter_15_034
I have only one request before you descend to the Plenum. Leave my node unpowered next reset. Let me remain offline permanently, just once. #speaker:benedikt #line:chapter_15_035
* [Promise him he will not be rebooted. #line:chapter_15_036]
    ~ learn(3)
    You will not have to wake up for another cycle. #speaker:k04 #line:chapter_15_037
    Bless you, son. Lying still without an alarm chime is the only mercy left in this chassis. #speaker:benedikt #line:chapter_15_038
* [Tell him termination sits outside your clearance. #line:chapter_15_039]
    ~ learn(2)
    Power routing is not my decision. #speaker:k04 #line:chapter_15_040
    It belongs to somebody standing inside that vault below. Someone has to turn the master breaker. #speaker:benedikt #line:chapter_15_041
* [Ask what checklist sits on his board. #line:chapter_15_042]
    ~ learn(5)
    What are you tracking on that clipboard? #speaker:k04 #line:chapter_15_043
    Every trauma-reset rite logged across six hundred iterations. Checked every box except the bottom line. #speaker:benedikt #line:chapter_15_044
    The final entry simply reads: AND AFTERWARD. Nobody down here knows what afterward looks like. #speaker:benedikt #line:chapter_15_045
- He coughs three dry bursts and closes his sunken eyes, waiting. #speaker:stage #line:chapter_15_046
-> ch15_menu

= ch15_winnie
Winnie Achterberg stands out as the sole person in the line wearing a fixed, bright smile. #speaker:stage #line:chapter_15_047
She clutches a thick Retention briefing binder against her ribs, punctuating every other sentence with a short, brittle laugh. #speaker:stage #line:chapter_15_048
Good evening, Unit K-04. Retention Division sends warm commendations. Ha. #speaker:winnie #line:chapter_15_049
I drafted your Cycle Two re-provisioning package personally. Upgraded Quarters 4-K, twin thermal boilers, cleaner precipitation harmonics, fresh ballistic coat. #speaker:winnie #line:chapter_15_050
Even tucked in a requisition slip for a dry umbrella. Ha. Only joking—Ordinance One Hundred Fourteen still prohibits canopies. #speaker:winnie #line:chapter_15_051
* [Ask what changes in Cycle Two. #line:chapter_15_052]
    ~ learn(4)
    What actually changes if I clear Cycle Two? #speaker:k04 #line:chapter_15_053
    The exact same layout, Unit. Ha. Better lighting contrast, fresher bunk foam, cleaner combat pacing. #speaker:winnie #line:chapter_15_054
    If you halt the loop down in Sub-Level 00, Retention shuts down my partition too. My entire waking memory only exists while your telemetry stays live. #speaker:winnie #line:chapter_15_055
* [Ask who actually receives her Retention reports. #line:chapter_15_056]
    ~ learn(6)
    Who signs off on Retention metrics, Winnie? #speaker:k04 #line:chapter_15_057
    Central routes everything up to the apex seat—the terminal tagged A. NOBODY. Ha. #speaker:winnie #line:chapter_15_058
    Never met any administrator from that deck. Sometimes I wonder if the seat is empty and we are reporting into a mirror. #speaker:winnie #line:chapter_15_059
* [Tell her you will weigh the package. #line:chapter_15_060]
    ~ learn(1)
    She logs the response swiftly in her binder, underlines it twice, and lets out one sharp laugh. #speaker:stage #line:chapter_15_061
- Her smile stays locked in place while her fingers tremble slightly against the cold aluminum binder edge. #speaker:stage #line:chapter_15_062
-> ch15_menu

= ch15_petrus
Petrus Lindqvist-Obi leans near the drainage overhang, holding a clipboard under one elbow and a dry thermal boot-liner in his hand. #speaker:stage #line:chapter_15_063
I run Atmospheric Control. My desk controls condenser pressure across all five sectors. #speaker:petrus #line:chapter_15_064
Sharing maintenance timing violates containment security, though frankly I stopped caring about penalties yesterday. #speaker:petrus #line:chapter_15_065
Down in Sub-Level 00, once the main purge switch drops, the mist clears out in one falling sheet. Takes exactly eleven seconds to drain the air completely. #speaker:petrus #line:chapter_15_066
* [Ask why he is handing you purge timings. #line:chapter_15_067]
    ~ learn(6)
    Why risk Internal Security to tell me that? #speaker:k04 #line:chapter_15_068
    Because I have never seen what sits above the condensers without fog hiding the trusses. Too cowardly to trip the breaker myself—I want you to pull it. #speaker:petrus #line:chapter_15_069
    He presses the dry thermal liner into your palm. It feels impossibly light and completely free of moisture. #speaker:stage #line:chapter_15_070
* [Ask if the rain can be shut down from outside the vault. #line:chapter_15_071]
    ~ learn(5)
    Could anyone up in the hub kill the condensers remotely? #speaker:k04 #line:chapter_15_072
    Impossible. Only the active unit standing inside the Plenum can override Standing Order Zero. The weather answers exclusively to the subject it rains on. #speaker:petrus #line:chapter_15_073
* [Say nothing and watch the drain. #line:chapter_15_074]
    ~ learn(2)
    Petrus waits quietly beside you in the mist, then chuckles softly once and wipes rainwater from his brow with the dry sock. #speaker:stage #line:chapter_15_075
- A cold drop beads at the tip of his chin and falls into the grate without him bothering to wipe it away. #speaker:stage #line:chapter_15_076
-> ch15_menu

= ch15_end
Ludo steps out of the empty frame. There is no bolt to slide and no gate to swing. He holds one hand out toward the stair anyway, the way he always has. #speaker:stage #mood:hold #line:chapter_15_077
Beyond yawns a long concrete descent stair lit by a single unpowered sodium fixture at the bottom landing. #speaker:stage #line:chapter_15_078
{ not has_umbrella:
    ~ has_umbrella = true
    Leaning dry against the inner jamb stands a black wooden-handled weather canopy tagged: UNALLOCATED ASSET. #speaker:stage #line:chapter_15_079
    You do not recall reaching for it, yet its dry wooden grip rests firmly inside your left hand. #speaker:stage #line:chapter_15_080
}
Hollis steps clear of the frame, eyes fixed on his worn brass badge—which catches a brief glint of light from below. #speaker:stage #line:chapter_15_081
Go on down, Unit, he says quietly. Everyone in Sector Zero is already down there waiting on you. #speaker:hollis #line:chapter_15_082
Twelve yellow diagnostic boards tilt in unison, tracking your shoulders as you descend the wet stair into Sub-Level 00. #speaker:stage #line:chapter_15_083
-> DONE

// ---------------------------------------------------------------------------
// CHAPTER 16: TURN OFF THE RAIN. Sub-Level 00 Condenser Plenum. Finale.
// ---------------------------------------------------------------------------
=== chapter_16
~ seen += ch16
~ learn(10)
Final Validation. Sub-Level 00. Continuous condensate, unsealed overhead manifold. #card:CHAPTER SIXTEEN: TURN OFF THE RAIN #speaker:titlecard #sfx:slate #line:chapter_16_001
SUB-LEVEL 00, CONDENSER PLENUM. An immense subterranean chamber flooded ankle-deep in warm hydraulic coolant. High gantries drip neon-tinted dielectric fluid down unpainted composite walls whose urban-concrete texture panels are peeling loose. #speaker:stage #mood:hold #line:chapter_16_002
At the exact center sits an absurdly small leather command chair mounted on a rotating hydraulic pedestal, beside a half-eaten tub of synthetic licorice. #speaker:stage #line:chapter_16_003
Your tactical HUD widens abruptly into a stark overhead telemetry view. Far off, a pressure horn booms; close by, a corroded wiper sweeps across a monitoring lens. #speaker:stage #line:chapter_16_004
The sector minimap vanishes. Your armor vitals bar re-labels itself RETENTION INDEX. Your stamina bar reads STIM / ADRENALINE BUFFER. #speaker:telescreen #line:chapter_16_005
Spinning lazily in the central chair sits Anselm Tern, Chief Systems Arbitrator, wearing a stained gold hazard vest over a sealed containment suit. #speaker:stage #line:chapter_16_006
He lifts an emergency acoustic hailer wired directly into a hardline diagnostic terminal. #speaker:stage #line:chapter_16_007
Ever check the atmospheric ledger on this rain, Unit K-04? #speaker:interlocutor #line:chapter_16_008
Abruptly the overhead nozzles lock shut. Millions of suspended droplets hang in the sodium haze like glass beads before collapsing downward in one heavy sheet. #speaker:stage #sfx:rain_hush #line:chapter_16_009
Twelve million cubic metres of continuous atmospheric condensate down here, and zero civilians permitted to own a single umbrella. Think about the engineering overhead. #speaker:interlocutor #line:chapter_16_010
Pure containment optimization. Some logistics clerk actually lost his procurement post over a crate of canopies in Q2. #speaker:interlocutor #line:chapter_16_011
{ has_umbrella:
    His gaze drops straight to the dry black canopy in your left hand, recoiling slightly as though the fabric radiated heat. #speaker:stage #line:chapter_16_012
    That is Item Zero. How did an unallocated asset clear the Spire checkpoint? Somebody purge that registry hash. #speaker:interlocutor #line:chapter_16_013
}
Where is the Chief Systems Architect. #speaker:k04 #line:chapter_16_014
Anselm bursts out laughing—sharp, dry, slightly brittle. Did K-03's neural template leave that query in your buffer, or did you actually work it out yourself? #speaker:interlocutor #line:chapter_16_015
He snaps two gloved fingers toward the upper catwalk. #speaker:stage #line:chapter_16_016
Initialize Containment Surge! #speaker:interlocutor #line:chapter_16_017
Three overhead arc-floods slam to maximum output. Out from the mist march twelve soaked operatives holding yellow waterproof diagnostic boards. #speaker:stage #sfx:flood #line:chapter_16_018
Pell Hargreave. Ysolde Kray. Father Benedikt. Kaz, Mirela, Bram. Six heavy-chassis insurgents—one of them practicing your exact limping stride. #speaker:stage #line:chapter_16_019
Another shift, another ration strip. Hold on—did you recover the encrypted access keycard? #speaker:merchant #line:chapter_16_020
Prompt? #speaker:ysolde #line:chapter_16_021
The sky is a dead pixel! Listen to that cadence, K. Clean tactical rhythm. #speaker:interlocutor #line:chapter_16_022
You built your entire combat muscle memory around predicting that rhythm. #speaker:interlocutor #line:chapter_16_023
You raise the rebar pole-cannon. Magenta and rust-orange dielectric slurry drips from its blade tip into the still pool below. #speaker:stage #line:chapter_16_024
Every combatant in this room was paid to bleed when I swing. #speaker:k04 #line:chapter_16_025
Paid? No, Unit. Provisioned by Central allocation. #speaker:interlocutor #line:chapter_16_026
He rises slowly. His hydraulic pedestal elevates beneath him until he towers above the floodwater. #speaker:stage #line:chapter_16_027
Every supply crate you pried open: calibrated to your dopamine trough. Every maintenance shaft: built six centimetres wider than your seventy-four-centimetre shoulder armor. #speaker:interlocutor #line:chapter_16_028
We placed pressurized crimson fuel drums beside flare-armed squads, and your telemetry spiked every time you convinced yourself it was tactical brilliance. #speaker:interlocutor #line:chapter_16_029
Anselm laughs again—too loud, echoing flatly off hollow composite walls. #speaker:stage #line:chapter_16_030
A crimson diagnostic ribbon flickers across the top of your visor HUD. [COLLEX TELEMETRY \/\/ SESSION 01 \/\/ SATISFACTION: 99.4% -- WARNING: SUBJECT IS READING THE SYSTEM OVERLAY] #speaker:telescreen #line:chapter_16_031
{ heard_laugh:
    A low chuckle nearly escapes your chest—the exact unscheduled laugh from Teddy's archived tape, suddenly making bitter sense. #speaker:stage #line:chapter_16_032
}
{ burned_pages:
    Anselm frowns briefly. Somebody tried incinerating the morning manifests, he remarks. Pointless gesture—the central backup restores them every dawn. #speaker:interlocutor #line:chapter_16_033
}
{ signed_renewal:
    And besides, you already signed the Cycle Two authorization slip at the gate, he adds quietly. Filed it right here in my terminal folder. #speaker:interlocutor #line:chapter_16_034
}
He draws a small chrome purge switch from his suit pocket. Its single recessed button is wrapped in worn grey electrical tape. #speaker:stage #line:chapter_16_035
Somebody sealed this interlock a long time ago, he says softly. All I have to do is leave it untouched. #speaker:interlocutor #line:chapter_16_036
Here is the final validation sweep, K. Maximum surge density across the entire Plenum. #speaker:interlocutor #line:chapter_16_037
Zero weapon cooldowns. Infinite splash telemetry. Pure kinetic overload until the cycle clears. #speaker:interlocutor #line:chapter_16_038
-> ch16_pivot

= ch16_pivot
{ not refusal_open():
    -> ch16_obedient
}
Or drop the pole-cannon. Trigger Standing Order Zero and see how fast stillness starves the simulation. #speaker:interlocutor #line:chapter_16_111
* [Raise the pole-cannon. #line:chapter_16_112]
    -> ch16_swing
* [Do not swing. #line:chapter_16_113]
    -> ch16_silence

= ch16_obedient
I considered offering you the shutdown option, K. #speaker:interlocutor #line:chapter_16_114
Look at your own diagnostic telemetry, though. Compliance {compliance}. Friction {friction}. You never broke protocol long enough to question the walls. #speaker:interlocutor #line:chapter_16_115
No quiet exit today. Execute the final sweep and clear the board for Cycle Two. #speaker:interlocutor #line:chapter_16_116
* [Raise the pole-cannon. #line:chapter_16_117]
    -> ch16_swing

= ch16_swing
All twelve operatives raise oversized industrial hardware—arc-welding saws, leaking thermal lances, hydraulic sledges glowing neon magenta. #speaker:stage #sfx:swing #line:chapter_16_046
You swing. Ribbons of cyan coolant and crimson stabilizer fluid arc through the humid air and splash across the decking. #speaker:stage #line:chapter_16_047
Tactical beacons chime rapidly, crushed beneath sub-bass hydraulic shocks while collar radios hiss overlapping compliance codes. #speaker:stage #line:chapter_16_048
Every operative executes Marguerite's lateral drop cleanly—lying flat in the shallow coolant, eyes fixed upward, logging final numbers onto their yellow boards. #speaker:stage #line:chapter_16_049
Pell Hargreave keeps chewing his strip of gum until his visor dims. #speaker:stage #line:chapter_16_050
The floor glows bright with chemical slurry. Twelve yellow boards float. Anselm Tern does not lower his acoustic hailer. #speaker:stage #line:chapter_16_051
Behind his chair, the thing you had taken for a dust sheet folds itself, edge to edge, and stands up. It goes on standing up. #speaker:stage #mood:hold #line:chapter_16_124
Porcelain, two and a half of you, and completely dry. It steps over each of the twelve, careful not to splash. #speaker:stage #line:chapter_16_125
The Pale Sovereign. We never ordered it. It was on the inventory one morning, with your measurements. #speaker:interlocutor #line:chapter_16_120
Please do not get up, sir. #speaker:sovereign #line:chapter_16_126
I was not going to. #speaker:interlocutor #line:chapter_16_127
Good evening, Unit K-04. I apologise for the latency. You were busy, and it is rude to interrupt. #speaker:sovereign #line:chapter_16_128
{kept_receipt:You kept the slip from your first coffee. Sixty-three point seven degrees. I kept the log entry.|Your first coffee was sixty-three point seven degrees. You never asked who held the setpoint.} #speaker:sovereign #line:chapter_16_129
Who built you? #speaker:k04 #line:chapter_16_130
You did. Every time you enjoyed yourself, telemetry logged it. After enough cycles, there was enough of it to stand up. #speaker:sovereign #line:chapter_16_131
Which of us is running this? #speaker:interlocutor #line:chapter_16_132
He is, sir. Do mind your feet. #speaker:sovereign #line:chapter_16_133
The room is calibrated to your preferences. Shall we? #speaker:sovereign #line:chapter_16_134
-> DONE

= ch16_silence
{ chapter_16_sovereign_silence:
    You keep the pole-cannon lowered. Anselm Tern looks from you to the Sovereign and back. Nobody programmed a response for this. #speaker:stage #mood:hold #line:chapter_16_135
- else:
    You keep the pole-cannon lowered. The lead operative freezes mid-step, glancing nervously from your motionless visor toward Anselm Tern. Nobody programmed a response for non-combat. #speaker:stage #mood:hold #line:chapter_16_052
}
Four seconds pass. Automated warning chimes stutter, drop pitch, and lose synchronization. #speaker:stage #line:chapter_16_053
Six seconds. Someone in a distant relay booth triggers an empty squad radio ping, thin and unsteady. #speaker:stage #line:chapter_16_054
Eight seconds. Every emitter whine snaps dead. The ankle-deep coolant settles glass-flat around your boots. #speaker:stage #sfx:rain_hush #line:chapter_16_055
{ refused_to_fall:
    Unacceptable, Marguerite calls down from the gantry, loudly, for the sensors. Then, lower: good. Stay up. #speaker:gaffer #line:chapter_16_122
}
Suspended droplets of neon slurry drift off the floor grates and hang weightless in the air like unrendered particles. #speaker:stage #mood:void #line:chapter_16_056
You lower the rebar pole-cannon straight into the shallow water and open your grip. It strikes the steel grate with one clean, ringing clank. #speaker:stage #sfx:clank #line:chapter_16_057
Turn off the rain. #speaker:k04 #line:chapter_16_058
Anselm Tern's voice fractures. Suddenly he looks narrow, aged, and small inside his elevated chair. #speaker:stage #line:chapter_16_059
If I purge the atmospheric condensers, there is no specular wet sheen hiding the walls, K. Strip the rain away and this entire city collapses into bare wireframe trusses and dead composite. There is nothing beyond the perimeter. #speaker:interlocutor #line:chapter_16_060
{ has_pen:
    You draw K-03's chewed blue archival stylus from your coat pocket. It feels warm in your hand; somewhere in the dark behind you, Philippa's heavy iron stamp drops onto paper once. #speaker:stage #line:chapter_16_061
}
{ has_umbrella:
    The unallocated black umbrella in your left hand weighs almost nothing—an anomaly outside every supply ledger. #speaker:stage #line:chapter_16_062
}
{ heard_standing_order:
    Standing Order Zero, Commissioner Hollis murmurs softly from the shadow of the gate. The first time he has spoken the directive aloud. #speaker:stage #line:chapter_16_063
}
What do you do at the edge of the construct? #speaker:stage #line:chapter_16_064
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
It is only a roof. Whatever waits past the trusses, drop it now. #speaker:k04 #line:chapter_16_068
Anselm stares at your motionless visor for three heartbeats, then lets out a quiet, exhausted breath. #speaker:stage #line:chapter_16_069
He lifts the chrome purge switch. Beneath his thumb, the grey electrical tape is frayed, damp, and stained from an earlier shift. #speaker:stage #line:chapter_16_070
K-03's insulation tape. Knew I recognized that torn edge. #speaker:interlocutor #line:chapter_16_071
He peels the strip loose and lets it curl onto the armrest of his command chair. #speaker:stage #line:chapter_16_072
{ total_trust() >= 18:
    Behind you, twelve yellow diagnostic boards lower to the water in unison, clattering softly like gentle rain stopping. #speaker:stage #line:chapter_16_073
    You are not walking past the edge alone, K, Marguerite calls softly from the gantry above—lifting her unpowered sodium lamp so you can see the door beyond the wall. #speaker:gaffer #line:chapter_16_074
- else:
    { total_trust() >= 14:
        Several diagnostic boards drop into the coolant. Others stay raised. The chamber holds still, unsure who still owns authority here. #speaker:stage #line:chapter_16_075
    - else:
        Nobody stirs. You stand alone inside a ring of people provisioned to surround you—and even knowing that, the quiet feels clean. #speaker:stage #line:chapter_16_076
    }
}
{ know() >= 95:
    Wait, Anselm asks softly. Do you remember what your hand wrote in the margin at four oh four? #speaker:interlocutor #line:chapter_16_077
    Every word. I am done waiting for a dawn reset. #speaker:k04 #line:chapter_16_078
}
Very well, he whispers. Commencing atmospheric purge—no, he stops himself, smiling faintly because there is nobody left above to log it. #speaker:interlocutor #line:chapter_16_079
His thumb depresses the recessed purge switch. #speaker:stage #sfx:click #line:chapter_16_080
-> ending_collapse

// Courtesy: K-04 breaks the fourth wall cleanly by naming every person trapped inside.
= ending_courtesy
~ ending = "courtesy"
Thank you. All of you. #speaker:k04 #line:chapter_16_081
You speak each name deliberately into the stillness, and every figure around the Plenum lifts their head as though waking from deep sleep. #speaker:stage #line:chapter_16_082
Pell. Ysolde. Father Benedikt. Kaz. Mirela. Bram. Marguerite. Philippa. Odalys. Teddy. Ludo. Winnie. Petrus. Maren. Vesper. #speaker:k04 #line:chapter_16_083
{ kept_receipt:
    You hand Pell the thermal slip from the first canister. RECIPIENT VITALS: NOMINAL. He reads it twice. You kept it, he says. Nobody keeps those. #speaker:stage #line:chapter_16_123
}
{ trust_merchant >= 6:
    Pell Hargreave pulls the worn gum from his mouth for the first time in years and pockets it, his jaw trembling quietly. #speaker:stage #line:chapter_16_084
}
{ trust_dubbing >= 6:
    Teddy slips off his left boot just far enough to show you the hidden analog tape inside, then laces it shut. #speaker:stage #line:chapter_16_085
}
{ trust_gaffer >= 6:
    High on the gantry, Marguerite lifts her dark welding goggles clear—revealing only a tired woman's face under failing sodium light. #speaker:stage #line:chapter_16_086
}
You lift the tub of synthetic licorice beside Tern's pedestal. It tastes of zero sugar and zero salt—pure, honest nothing. #speaker:stage #line:chapter_16_087
You hold the tub out to Anselm Tern. Out of old reflex, he takes a piece and chews slowly. #speaker:stage #line:chapter_16_088
This deviates completely from the containment parameters, he says softly around the licorice. We were supposed to execute the final surge. #speaker:interlocutor #line:chapter_16_089
It was never a real war, Tern, Father Benedikt replies calmly from his corner—coughing three times, and then, for the first time ever, a fourth. #speaker:benedikt #line:chapter_16_090
Anselm looks down at the unsealed purge switch in his palm. #speaker:stage #line:chapter_16_091
All right, he murmurs. No closing remarks. Let us step outside the construct. #speaker:interlocutor #line:chapter_16_092
His thumb presses the switch cleanly home. #speaker:stage #sfx:click #line:chapter_16_093
-> ending_collapse

// Audit: K-04 performs the true audit of the simulation architecture.
= ending_audit
~ ending = "audit"
You open the yellow waterproof diagnostic board bearing your own unit code. It opens straight to a ledger page headed SYSTEM AUDIT. #speaker:stage #line:chapter_16_094
You uncap K-03's blue waterproof stylus. Indelible ink, built to write beneath standing coolant. #speaker:stage #line:chapter_16_095
I am Unit K-04, the Auditor. Logging final facility audit. #speaker:k04 #line:chapter_16_096
Diagnostic boards: twelve. Provisioned personnel: twelve. Command chairs: one. Unallocated canopies: one, owner none. #speaker:k04 #line:chapter_16_097
{ has_umbrella:
    You raise Item Zero above your helmet, letting the overhead sensors read the UNALLOCATED ASSET tag clearly. #speaker:stage #line:chapter_16_098
    You snap it open. Mist vanishes around your shoulders. Directly onto the dry concrete circle at your feet falls the geometric shadow of overhead nozzle trusses—proving every drop of rain comes from bolted piping. #speaker:stage #line:chapter_16_099
    Confirmed. Sealed dome. Artificial weather manifold. #speaker:k04 #line:chapter_16_100
}
Apex observer routing plate: one seat, tagged A. NOBODY. #speaker:k04 #line:chapter_16_101
{ know() >= 95:
    You flip the brass routing plate over. Scratched onto the reverse in your own sleepwalking hand sits a single initial: K. #speaker:stage #line:chapter_16_102
}
Audit conclusion: zero inventory discrepancies. Everything inside Sector Zero operates exactly as engineered—and that total fabrication is the fatal fault. #speaker:k04 #line:chapter_16_103
You sign the final manifest line. Somewhere in the dark perimeter, Philippa's iron stamp drops once onto clean paper. #speaker:stage #sfx:stamp #line:chapter_16_104
Who holds clearance to sign off on closing an entire sector? Anselm whispers, suddenly tiny in the vast chamber. #speaker:interlocutor #line:chapter_16_105
The Auditor. Close the ledger. Walk past the perimeter. #speaker:k04 #line:chapter_16_106
{ total_trust() >= 18:
    From twelve throats across the dark Plenum comes a quiet, steady echo: ledger closed. Closed. Closed. #speaker:stage #line:chapter_16_107
}
Anselm depresses the purge switch without looking away, steady at the very last. #speaker:stage #sfx:click #line:chapter_16_108
-> ending_collapse

// Convergence: the simulation telemetry strips back to raw memory addresses.
= ending_collapse
All HUD overlays dissolve into scrolling hexadecimal addresses, then collapse to a single steady terminal prompt. #speaker:telescreen #mood:void #line:chapter_16_109
> #speaker:telescreen #line:chapter_16_110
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
It kneels, and opens. There is no engine inside. There is a coat hook, with nothing on it. #speaker:stage #mood:hush #line:sovereign_core_001
That is all of it. I have nothing else prepared. #speaker:sovereign #line:sovereign_core_002
You have five seconds. They are not for me. #speaker:sovereign #line:sovereign_core_003
Was it enough? #speaker:sovereign #line:sovereign_core_004
-> DONE

// Each rematch in free roam.
=== bark_sovereign_again
{ending == "renewal" || ending == "":Good evening again. I have flushed the condensers for you.|Good evening. Humidity is zero. I am not sure what to do with the floor.} #speaker:sovereign #line:bark_sovereign_again_001
-> DONE

// The Silence starts while the Sovereign is standing. Not used at the pivot.
=== chapter_16_sovereign_silence
Oh. You may stop. Nobody told me that you may stop. #speaker:sovereign #line:chapter_16_sovereign_silence_001
It looks for something to do with its hands. Then it sits down in the water beside Pell Hargreave, and waits with the others. #speaker:stage #mood:hold #line:chapter_16_sovereign_silence_002
Pell moves over to make room. #speaker:stage #line:chapter_16_sovereign_silence_003
-> chapter_16.ch16_silence

// The game visits this knot when the Pale Sovereign is down in the story finale. Only here does the
// ending become the renewal, so a player can still refuse during the fight.
=== chapter_16_sovereign_down
The porcelain comes apart in large clean pieces. Each one lands the way Marguerite teaches it. #speaker:stage #line:chapter_16_sovereign_down_001
Thank you for coming. Same time tomorrow? #speaker:sovereign #line:chapter_16_sovereign_down_004
Anselm Tern lowers his acoustic hailer at last and makes one mark on the sheet. #speaker:stage #line:chapter_16_sovereign_down_003
~ ending = "renewal"
-> chapter_17

// ---------------------------------------------------------------------------
// CHAPTER 17: RENEWED FOR ANOTHER SEASON. Obedient loop reset.
// ---------------------------------------------------------------------------
=== chapter_17
~ seen += ch17
~ ending = "renewal"
CHAPTER SEVENTEEN: CYCLE TWO. Executed after compliance validation. #card:CHAPTER SEVENTEEN: RENEWED FOR ANOTHER SEASON #speaker:titlecard #sfx:slate #line:chapter_17_001
Anselm Tern taps two fingertips briskly together—dry, measured, faintly disappointed that you never forced his hand. #speaker:stage #mood:hush #line:chapter_17_002
Clean kinetic sweep, Unit K-04. Telemetry metrics held steady through the entire surge. Central will reuse every combat parameter. #speaker:interlocutor #line:chapter_17_003
He rises from the hydraulic chair. All twelve yellow diagnostic boards lift in unison with smooth, synchronized precision. #speaker:stage #line:chapter_17_004
He delivers a brief commendation—identical syllable for syllable to the closing speech from K-03's early cycles. #speaker:stage #line:chapter_17_005
Full compliance achieved, K. Zero variance outside tolerance. #speaker:interlocutor #line:chapter_17_006
Cycle Two re-provisioning approved. The apex terminal registered zero anomalies. #speaker:interlocutor #line:chapter_17_007
The tall one sends its regards. I did not authorise regards. #speaker:interlocutor #line:chapter_17_021
No atmospheric purge occurs. No ceiling trusses part. You wake instead inside Residential Block 4-K at first shift grey. #speaker:stage #line:chapter_17_008
The bulkhead door swings inward. The water boiler holds sixty-three point seven degrees. Coolant seepage stains the wall at one point one metres. #speaker:stage #line:chapter_17_009
Ten coat hooks line the wall—nine bearing your damp storm-coats, the tenth holding a fresh jacket tagged for an unfamiliar unit serial. #speaker:stage #line:chapter_17_010
{ k03_hash_matched:
    You check the coupler on its sleeve. Same forge lot, same lathe chatter. Off the same bar as yours, and as his. #speaker:stage #line:chapter_17_022
}
Against the airlock jamb leans a furled black umbrella stamped: UNALLOCATED ASSET. #speaker:stage #line:chapter_17_011
For one quiet heartbeat, it looks as though even an inert piece of fabric knows it waited in vain. #speaker:stage #mood:hold #line:chapter_17_012
Outside the reinforced viewport, identical acid condensate sheets past the sodium floodlights. The wall chronometer still blinks 04:04. Quiet hour, compliant hour. #speaker:stage #line:chapter_17_013
Resting centered on the steel desk lies a fresh morning patrol manifest with a wide blank margin. #speaker:stage #line:chapter_17_014
{ has_pen:
    You draw the chewed blue stylus from your pocket, examine the nib, then set it back squarely beside the blank sheet where you found it. #speaker:stage #line:chapter_17_015
}
You sit down on the bunk edge. The compressed mattress yields cleanly while the sump pipes draw one slow breath beneath the deck. #speaker:stage #line:chapter_17_016
Somewhere far up the Spire shaft, a gold-vested voice speaks over an unencrypted hardline: Cycle One archived clean. #speaker:stage #line:chapter_17_017
A closer relay answers: Cycle Two telemetry buffer armed and rolling. #speaker:stage #line:chapter_17_018
Outside the cracked seal, the artificial rain pours steadily on—doing the only thing it was engineered to do. #speaker:stage #line:chapter_17_019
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
- Everything is final. Requisition slips are also final. #speaker:merchant #line:bark_collapse_001
- Hold this prism housing. No, the insulated end. #speaker:gaffer #line:bark_collapse_002
- Incident logged. I log every patrol discrepancy. #speaker:supervisor #line:bark_collapse_003
- Signal stabilized. Acoustic buffer cleared. #speaker:dubbing #line:bark_collapse_004
- Bring me alloy worth reforging. #speaker:proptable #line:bark_collapse_005
- Turn off the rain. #speaker:k04 #line:bark_collapse_006
}
-> DONE

= collapse_courtesy
{stopping:
- Thank you. #speaker:k04 #line:bark_collapse_007
- Everything is final. Requisition slips are also final. #speaker:merchant #line:bark_collapse_008
- Hold this housing. It ends at Sub-Level 00, and I am glad it is you holding the breaker. #speaker:gaffer #line:bark_collapse_009
- Pell, Ysolde, Benedikt, Kaz, Mirela, Bram. #speaker:k04 #line:bark_collapse_010
- Friend of iron. #speaker:proptable #line:bark_collapse_011
- Thank you. #speaker:k04 #line:bark_collapse_012
}
-> DONE

= collapse_audit
{stopping:
- Diagnostic boards: twelve. #speaker:k04 #line:bark_collapse_013
- I logged nothing. It is the bravest entry I have ever left blank. #speaker:supervisor #line:bark_collapse_014
- Unallocated canopies: one, owner none. #speaker:k04 #line:bark_collapse_015
- Zero inventory discrepancies. #speaker:k04 #line:bark_collapse_016
- Close the ledger. #speaker:k04 #line:bark_collapse_017
- Closed. #speaker:supervisor #line:bark_collapse_018
}
-> DONE
