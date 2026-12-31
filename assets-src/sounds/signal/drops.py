"""One found object hitting concrete. Render from the repository root with python3 -B."""
from kit import ROOT, RATE, room, tilt, chuck, csound, master, loudness, peak, unit
import numpy as np
from pathlib import Path
import sys

# Hard edge for weapons, a sprung plate followed by its latch for clothing.
# Higher grades excite progressively larger cavities. The short plate here feeds the live room sends in game.
def impact(tier, weapon):
    # Decoded lengths include the master’s 10 ms leader and 50 ms tail.
    duration = ([0,180,285,430,635,950,1580][tier] - 60) / 1000
    seed = 450 + 3*tier + int(weapon)
    x = np.zeros(round(RATE*duration))
    def add(stem, when, weight):
        i=round(when*RATE)
        s=unit(stem.mean(axis=0))[:len(x)-i]
        x[i:i+len(s)]+=s*weight
    if tier<6:
        add(chuck(duration,seed,1.2 if weapon else 3.8,1.17 if weapon else .91,
                  .46+tier*.21,'ice' if weapon else 'hull',63,.035),0,1)
        add(chuck(duration,seed+20,.7,1.46 if weapon else 1.18,.66,
                  'glass' if weapon else 'ice'),.014 if weapon else .049,.26 if weapon else .57)
        add(csound(1,duration, [0,642,489,581,448,587][tier]*(1 if weapon else .51),
                  duration*.73,3600 if weapon else 1360,.009,seed,1.08),.004,.29+.115*tier)
        if tier>=3:
            add(csound(2,duration,176,73 if weapon else 57,.074,1.3,.003),.013,.42)
        if tier>=4:
            add(csound(1,duration,879 if weapon else 438,duration,2300,.021,seed+6,.92),.081,.57)
        if tier==5:
            add(chuck(.5,seed+43,2,.81,2.1,'glass'),.137,.52)
            add(csound(3,.45,460,760,.17,2200,860,seed,.026),.089,.36)
    else:
        add(chuck(.94,seed,4.6,.72,2.3,'hull',105,.12),0,.87)
        add(csound(2,duration,183,43,.157,2.3,.007),0,.94)
        add(csound(1,duration,147,1.02,1320,.028,seed,.89),.003,1)
        add(csound(3,1,326,884,.32,2180,419,seed,.07),.045,.52)
        add(chuck(.94,seed+2,1.4,.86,2.8,'glass'),.152,.73)
        add(csound(1,1.05,587,.96,5300,.018,seed+3,1.05),.181,.55)
        add(csound(2,.76,83,49,.33,1.9,.024),.247,.58)
    # Glancing glass fragments. Keep the armour latch lower and later than the blade.
    pane = chuck(duration, seed+84, .48, 1.33 if weapon else .96, 1.12+tier*.12, 'glass')
    glint = tilt(pane, low=1100, high=7900)
    add(glint, .008 if weapon else .021, .37+.027*tier)
    if tier >= 2:
        add(glint[:, ::2], .036 if weapon else .067, .14)
    if tier >= 4:
        # Keep a first contact precisely on the drop, then sweep into a second strike.
        air = [.20,.29,.39][tier-4]
        add(csound(10,air,seed+301,1.06 if weapon else .79),.004,1.04 if tier==4 else 1.33)
        add(glint,.35*air,.31)
    if tier >= 5:
        hz = (932 if weapon else 702) if tier==5 else 466
        add(csound(9,duration,hz,duration*.93,3.8 if weapon else 5.2),
            .106 if tier==5 else .203,.94 if tier==5 else 1.16)
    if tier==6:
        add(csound(11,1.16,seed+610),.105,1.54)
        add(csound(2,1.1,127,45,.21,1.8,.002),.109,1.32)
        add(csound(11,.85,seed+922),.209,.64)
        add(glint,.30,.32)
        add(glint[:,::2],.371,.17)
    if tier>=3:
        # Keep the transient open. The diaphragm grows from a grunt to a long rolling aftershock.
        base, gain, delay = [(91,.36,.038),(71,.52,.049),(54,.72,.066),(39,1.34,.09)][tier-3]
        add(csound(12,duration-delay,seed+517,base),delay,gain)
    # Damped, diffuse reflections after the contact. No low-frequency wash on the blast.
    t=np.arange(len(x))/RATE
    wet=room(tilt(x[None,:],low=360,high=7200),duration,seed+9,loss=.0011,aspect=.737)
    add(wet,.013,.21+.027*tier)
    x *= np.clip((duration-t)/(.28*duration),0,1)**1.35
    return x[None,:]

if __name__=='__main__':
    dest=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'public/assets/sounds/loot'
    for tier in range(1,7):
        for kind in (['artifact'] if tier==6 else ['weapon','armor']):
            f=dest/f'drop_{kind}_{tier}_1.ogg'
            x=master(impact(tier,kind=='weapon'),f,bitrate=sys.argv[2] if len(sys.argv)>2 else ('16k' if tier<=5 else '18k'),frame_ms=20)
            print(f.name,f.stat().st_size,round(loudness(x),2),round(peak(x[0]),2),flush=True)
