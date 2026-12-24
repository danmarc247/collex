// ============================================================================
// COLLEX // renewal.ink : AFTER THE RENEWAL
// Closing talks for the ending "renewal": it still rains, and the staff barely
// remember. One talk per person. Every post_story knot of that person opens it
// when the ending is the renewal, so it is word for word the same in every
// outpost, on purpose. Wording awaits the owner's approval.
// ============================================================================

=== renewed_pell ===
Pell Hargreave pushes a canister across the counter before you have reached it. Rain ticks on the pipe above the shelf. #speaker:stage #mood:hush #line:renewed_pell_001
K-04. New here, are you? You look like somebody who has the coffee. #speaker:merchant #line:renewed_pell_002
The counter's functional. The rain's on time. I've a feeling I owe you something, and it isn't in the ledger. #speaker:merchant #line:renewed_pell_003
* [Say they've met #line:renewed_pell_004]
    We've met. #speaker:k04 #line:renewed_pell_005
    ~ bump(trust_merchant, 1)
    Have we? I had you down for next week. Sixty-three point seven degrees. I don't know why I know that you count. #speaker:merchant #line:renewed_pell_006
* [Ask about the ledger #line:renewed_pell_007]
    What does it say about me? #speaker:k04 #line:renewed_pell_008
    Opening balance, nothing. It's very old ink, for a book I started this morning. #speaker:merchant #line:renewed_pell_009
* [Take the coffee #line:renewed_pell_010]
    Thank you. #speaker:k04 #line:renewed_pell_011
    The first one's free. It says here the last one was, too. #speaker:merchant #line:renewed_pell_012
- -> DONE

=== renewed_marguerite ===
Marguerite is changing a lamp that works. Rain runs down the outside of her goggles. #speaker:stage #mood:hush #line:renewed_marguerite_001
Stand in the light. No, you already are. I usually have to tell people. #speaker:marguerite #line:renewed_marguerite_002
The bench is functional. I've got your lenses written up here, and I've signed it. I don't remember signing it. #speaker:marguerite #line:renewed_marguerite_003
* [Show her the lateral drop #line:renewed_marguerite_004]
    I know the drop. #speaker:k04 #line:renewed_marguerite_005
    ~ bump(trust_gaffer, 1)
    So you do. Left knee first. Somebody taught you well. She must have been tired. #speaker:marguerite #line:renewed_marguerite_006
* [Ask about the rain #line:renewed_marguerite_007]
    Does it ever stop? #speaker:k04 #line:renewed_marguerite_008
    I had a dream like that. I could see a wall. I got up and changed a lamp. #speaker:marguerite #line:renewed_marguerite_009
* [Leave her to it #line:renewed_marguerite_010]
    I'll leave you to it. #speaker:k04 #line:renewed_marguerite_011
    All right. Mind the wet patch. It's always there. #speaker:marguerite #line:renewed_marguerite_012
- -> DONE

=== renewed_philippa ===
Philippa Marrow stamps a sheet, looks at it, and turns it over to see whether it has been stamped before. It has. #speaker:stage #mood:hush #line:renewed_philippa_001
You're signed in, K-04. First cycle. It says second, here. I'll correct that. No. I'll leave it. #speaker:philippa #line:renewed_philippa_002
The board's functional. Everything you did is down as due. #speaker:philippa #line:renewed_philippa_003
* [Ask who stamped the back #line:renewed_philippa_004]
    Whose stamp's that? #speaker:k04 #line:renewed_philippa_005
    ~ bump(trust_supervisor, 1)
    Mine. It's got tomorrow's date. I must have been in a hurry. #speaker:philippa #line:renewed_philippa_006
* [Ask about four oh four #line:renewed_philippa_007]
    Did anybody write in the margins last night? #speaker:k04 #line:renewed_philippa_008
    Nobody writes in the margins. That's why they're so clean. I went over them this morning, and I couldn't tell you why. #speaker:philippa #line:renewed_philippa_009
* [Take the sheet #line:renewed_philippa_010]
    I'll have it. #speaker:k04 #line:renewed_philippa_011
    Sign anywhere. I know how you hold a pen. I don't see how I would. #speaker:philippa #line:renewed_philippa_012
- -> DONE

=== renewed_sunil ===
The dispenser hums. Sunil has his ear against it. Beside him is an umbrella stand with nothing in it. #speaker:stage #mood:hush #line:renewed_sunil_001
Good shift? The machine said you'd come. It's only a machine. It says that to everybody. #speaker:sunil #line:renewed_sunil_002
It's functional. Coin in, item out. It rained all night, the way it does. #speaker:sunil #line:renewed_sunil_003
* [Ask about the empty stand #line:renewed_sunil_004]
    What's that for? #speaker:k04 #line:renewed_sunil_005
    I don't know. It was here, and I didn't like to throw it out. It looked as if it was waiting for something. #speaker:sunil #line:renewed_sunil_006
* [Buy something #line:renewed_sunil_007]
    One canister. #speaker:k04 #line:renewed_sunil_008
    There. It dropped before I'd pulled. It's never done that before. I don't think it has. #speaker:sunil #line:renewed_sunil_009
* [Say good night #line:renewed_sunil_010]
    Good night, Sunil. #speaker:k04 #line:renewed_sunil_011
    Did I tell you my name? I must have. It's kind of you to have kept it. #speaker:sunil #line:renewed_sunil_012
- -> DONE

=== renewed_odalys ===
Odalys Frame counts rivets on an arm that is not attached to anybody. She stops at three hundred and twelve and looks at your shoulder. #speaker:stage #mood:hush #line:renewed_odalys_001
You're missing one. I don't know how I know that. #speaker:odalys #line:renewed_odalys_002
The bench is functional. The drawer's locked, and I seem to have lost what I locked it for. #speaker:odalys #line:renewed_odalys_003
* [Ask what is in the drawer #line:renewed_odalys_004]
    What's in it? #speaker:k04 #line:renewed_odalys_005
    ~ bump(trust_proptable, 1)
    A key, a letter and one sock. And a long narrow space with no dust in it. #speaker:odalys #line:renewed_odalys_006
* [Have the shoulder checked #line:renewed_odalys_007]
    Look at the shoulder. #speaker:k04 #line:renewed_odalys_008
    That's good work. That's careful. It's mine, and I've never seen you before. #speaker:odalys #line:renewed_odalys_009
* [Leave the bench #line:renewed_odalys_010]
    Later. #speaker:k04 #line:renewed_odalys_011
    You say that the way he did. I don't know who I mean. #speaker:odalys #line:renewed_odalys_012
- -> DONE

=== renewed_teddy ===
Teddy Vasquez-Moll has a spool on the machine with no label. He keeps his hand over it, as if it might be cold. #speaker:stage #mood:hush #line:renewed_teddy_001
K-04, is it? Say something, so I can set the level. No, that's fine. I seem to have you already. #speaker:teddy #line:renewed_teddy_002
The Wall's functional. It's rain on every channel. I turned it down, and it was still there. #speaker:teddy #line:renewed_teddy_003
* [Ask what is on the spool #line:renewed_teddy_004]
    What's on the tape? #speaker:k04 #line:renewed_teddy_005
    ~ bump(trust_dubbing, 1)
    Two people laughing, years apart. I wouldn't wipe that. I couldn't tell you who they are. #speaker:teddy #line:renewed_teddy_006
* [Say something for level #line:renewed_teddy_007]
    Turn off the rain. #speaker:k04 #line:renewed_teddy_008
    That's a good level. It's a strange thing to say. I'll write it on the box. #speaker:teddy #line:renewed_teddy_009
* [Leave him to it #line:renewed_teddy_010]
    I'll let you get on. #speaker:k04 #line:renewed_teddy_011
    Mind the cable. You always step over it. Do you? You did just then. #speaker:teddy #line:renewed_teddy_012
- -> DONE

=== renewed_ludo ===
Ludo Fennimore stands by the gate with his counter. It reads four hundred and six. He sets it to zero, and then he looks sorry about it. #speaker:stage #mood:hush #line:renewed_ludo_001
K-04. It's your first time through, so I'm to say welcome. Welcome. #speaker:ludo #line:renewed_ludo_002
The gate's functional. It's wet on the other side. It was wet last time. I haven't been here a last time. #speaker:ludo #line:renewed_ludo_003
* [Ask about the counter #line:renewed_ludo_004]
    What were you counting? #speaker:k04 #line:renewed_ludo_005
    Doors, I think. It's a lot, for a first morning. #speaker:ludo #line:renewed_ludo_006
* [Ask him to come along #line:renewed_ludo_007]
    Come with me. #speaker:k04 #line:renewed_ludo_008
    I'm a door man. Somebody has to stand here, so there's a way back. Have you asked me that before? #speaker:ludo #line:renewed_ludo_009
* [Go through #line:renewed_ludo_010]
    Open it. #speaker:k04 #line:renewed_ludo_011
    One. There. We've started. #speaker:ludo #line:renewed_ludo_012
- -> DONE

=== renewed_solis ===
Dr. Maren Solis has your chart open at the first page. It is the only page, and it is worn at the corner. #speaker:stage #mood:hush #line:renewed_solis_001
I'll just get a baseline, K-04. Tell me if anything hurts. I've already written that the shoulder does. #speaker:solis #line:renewed_solis_002
The bench is functional. Your readings are perfect. I've been looking at them for an hour, and I don't like them. #speaker:solis #line:renewed_solis_003
* [Say the shoulder hurts #line:renewed_solis_004]
    The shoulder does. #speaker:k04 #line:renewed_solis_005
    ~ bump(trust_solis, 1)
    Left side, below the seam. I had my hand there before you'd said it. Forgive me. #speaker:solis #line:renewed_solis_006
* [Use her first name #line:renewed_solis_007]
    Thank you, Maren. #speaker:k04 #line:renewed_solis_008
    It's Doctor, on the first day. No. Leave it as it is. #speaker:solis #line:renewed_solis_009
* [Close the chart #line:renewed_solis_010]
    Is that it? #speaker:k04 #line:renewed_solis_011
    We've only just started. That's what it says at the top. #speaker:solis #line:renewed_solis_012
- -> DONE

=== renewed_kroll ===
Vesper Kroll reads your orders aloud, one word ahead of the page. #speaker:stage #mood:hush #line:renewed_kroll_001
K-04, you're cleared to go. You were cleared before you came in. I don't care for that. #speaker:kroll #line:renewed_kroll_002
The board's functional, and so's the gate. The clock says four oh four. Somebody's looking at it. #speaker:kroll #line:renewed_kroll_003
* [Ask about the clock #line:renewed_kroll_004]
    How long has it been stopped? #speaker:k04 #line:renewed_kroll_005
    ~ bump(trust_kroll, 1)
    Since this morning. The dust on it's older than that. I've made a note. #speaker:kroll #line:renewed_kroll_006
* [Ask where to go #line:renewed_kroll_007]
    Where do you want me? #speaker:k04 #line:renewed_kroll_008
    Corroded Noir. Clear it, come back, tell me. You could say it along with me. Please don't. #speaker:kroll #line:renewed_kroll_009
* [Go #line:renewed_kroll_010]
    Understood. #speaker:k04 #line:renewed_kroll_011
    Off you go, then. And, K-04. Well done. I don't know what for. #speaker:kroll #line:renewed_kroll_012
- -> DONE
