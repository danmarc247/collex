; Stereo stems for the broken-signal cues. One note per run, table 1 is an optional input recording.
sr=48000
ksmps=16
nchnls=2
0dbfs=1
giSine ftgen 0,0,16384,10,1
giHann ftgen 0,0,4096,20,2,1
; Two exciters and four pickups for the plate: frequency, radius, phase.
giIn ftgen 0,0,8,-2,0.31,.6,0, .47,.35,1.4
giOut ftgen 0,0,16,-2,0.17,.7,.3, .23,.68,2.1

; Bent slab: eight inharmonic plate modes that beat between left and right. p4 Hz, p5 ring, p6 contact Hz, p7 contact s, p8 seed, p9 bend
instr 1
 iHz=p4
 seed p8
 aN rand 1,p8/65536
 aEdge expseg 1,p7,.12,p7*4,.0001,p3,.0001
 aHit butterbp aN*aEdge,p6,p6*.9
 aThump expseg 1,.004,.001,p3,.0001
 aHit=aHit+aThump*.6
 kBend expseg p9,.06,1,p3,.985
 aL=0
 aR=0
 iR[] fillarray 1,1.52,2.37,3.16,4.43,5.71,7.84,10.3
 iA[] fillarray 1,.86,.71,.78,.5,.42,.3,.22
 kI=0
 a1 mode aHit,iHz*iR[0]*kBend,p5*iHz*.9
 a2 mode aHit,iHz*iR[1]*kBend,p5*iHz
 a3 mode aHit,iHz*iR[2]*kBend,p5*iHz*1.1
 a4 mode aHit,iHz*iR[3]*kBend,p5*iHz*1.2
 a5 mode aHit,iHz*iR[4]*kBend,p5*iHz*1.2
 a6 mode aHit,iHz*iR[5]*kBend,p5*iHz*1.1
 a7 mode aHit,iHz*iR[6]*kBend,p5*iHz
 a8 mode aHit,iHz*iR[7]*kBend,p5*iHz*.8
 aX1 mode aHit,iHz*iR[1]*1.013*kBend,p5*iHz
 aX2 mode aHit,iHz*iR[3]*.991*kBend,p5*iHz*1.2
 aX3 mode aHit,iHz*iR[5]*1.009*kBend,p5*iHz*1.1
 aL=a1*iA[0]+a2*iA[1]+a3*iA[2]*.7+a4*iA[3]+a6*iA[5]+a8*iA[7]
 aR=a1*iA[0]+aX1*iA[1]+a3*iA[2]*.4+aX2*iA[3]+a5*iA[4]+aX3*iA[5]+a7*iA[6]
 outs tanh(aL*.05)+aHit*.25,tanh(aR*.05)+aHit*.25
endin

; Sub drop. p4 start Hz, p5 end Hz, p6 fall s, p7 drive, p8 attack
instr 2
 kF expseg p4,p6,p5,p3,p5*.8
 aP phasor kF
 aB pdhalf aP,-.12
 aS tablei aB,giSine,1,0,1
 aE linseg 0,p8,1,p3-p8,0
 aO=tanh(aS*p7)*aE*aE
 outs aO,aO
endin

; Pressure ring: noise in two short combs that move apart, then a phaser. p4 comb Hz start, p5 end, p6 ring s, p7 phaser Hz start, p8 end, p9 seed, p10 rise
instr 3
 aN rand .7,p9/65536
 aE linseg 0,p10,1,p3-p10,0
 aN=aN*aE*aE
 kC expseg p4,p3,p5
 aLoL=a(1/kC)
 aLoR=a(1/(kC*1.031))
 aL vcomb aN,p6,aLoL,.1
 aR vcomb aN,p6,aLoR,.1
 kP expseg p7,p3,p8
 aL phaser2 aL,kP,.7,8,2,1.7,.72
 aR phaser2 aR,kP*1.19,.7,8,2,1.7,.72
 kT expseg 9000,p3,900
 aL diode_ladder aL*.35,a(kT),6,1,1.6
 aR diode_ladder aR*.35,a(kT*.93),6,1,1.6
 outs aL,aR
endin

; Tear: noise ripped by a rate that runs, through a singing diode filter. p4 cut start, p5 cut end, p6 rips/s start, p7 end, p8 resonance, p9 seed, p10 smoothness 0..1
instr 4
 aN rand 1,p9/65536
 aM rand 1,(p9+991)/65536
 kR expseg p6,p3,p7
 kG randh 1,kR,p9/65536
 kH randh 1,kR*1.37,(p9+77)/65536
 aG=a(port(p10+(1-p10)*(kG>-.1?1:.04),.0006))
 aH=a(port(p10+(1-p10)*(kH>-.1?1:.04),.0006))
 kC expseg p4,p3,p5
 aL diode_ladder aN*aG,a(kC),p8,1,2.2
 aR diode_ladder aM*aH,a(kC*1.12),p8,1,2.2
 aL butterhp aL,kC*.32
 aR butterhp aR,kC*.32
 aE linseg 0,.004,1,p3-.004,0
 outs aL*aE,aR*aE
endin

; Lost carrier: a clipped, skewed wave that drifts and drops out. p4 Hz start, p5 end, p6 wander, p7 dropouts/s, p8 clip, p9 seed, p10 ring Hz
instr 5
 kJ randi p6,11,p9/65536
 kF expseg p4,p3,p5
 kF=kF*(1+kJ)
 aSync init 0
 aC=a(p8)
 kS lfo .7,5.3
 aW,aS squinewave a(kF),aC,a(kS),aSync
 aV,aX squinewave a(kF*1.007),aC,a(-kS),aSync
 kD randh 1,p7,(p9+5)/65536
 aG=a(port((kD>-.25?1:.03),.0015))
 aRing oscili 1,p10*(1+kJ*2),giSine
 aL=aW*(.55+.45*aRing)
 aR=aV*(.55-.45*aRing)
 aL K35_lpf aL,a(kF*14),5,1,1.4
 aR K35_lpf aR,a(kF*11),5,1,1.4
 aE linseg 0,.01,1,p3-.01,0
 outs aL*aG*aE,aR*aG*aE
endin

; Grain smear of table 1. p4 grains/s, p5 pitch start, p6 end, p7 grain s, p8 read rate, p9 seed
instr 6
 kPi expseg p5,p3,p6
 kJ randh .09,p4,p9/65536
 aL syncgrain .6,p4,kPi*(1+kJ),p7,p8,1,giHann,60
 aR syncgrain .6,p4*1.071,kPi*(1-kJ),p7*1.13,p8,1,giHann,60
 outs aL,aR
endin

; Steel plate, wet only. p4 decay s, p5 loss, p6 aspect
instr 7
 aI loscil 1,1,1,1,0
 aA,aB platerev giIn,giOut,0,p6,.74,p4,p5,aI,aI*.4
 aA dcblock2 aA
 aB dcblock2 aB
 outs aA,aB
endin

; Arc on the mains: gated chaos with a buzz below. p4 Hz, p5 miss 0..1, p6 body Hz, p7 body Q, p8 bright Hz, p9 seed
instr 8
 aG gendy .8,1,1,.7,.6,p4*2,p4*61,.5,.5,14,14
 kM randh 1,p4,p9/65536
 aSaw vco2 .8,p4,0
 aStrike=(aSaw*.5+.5)*(aSaw*.5+.5)
 aK=a(port(kM>(p5*2-1)?1:0,.0009))
 aX=aG*aStrike*aK
 aBo reson aX,p6,p6/p7,2
 aHi butterhp aX,p8
 aE expseg 1,p3*.45,.25,p3*.55,.001
 aL=(aBo*.6+aHi)*aE
 aR delay aL,.00041
 outs aL,aR*.94+aBo*.05*aE
endin

; Loot: a cast bell with a split waist mode, minor third and a fading rim.
; p4 strike frequency, p5 decay factor, p6 split in Hz.
instr 9
 aHit linseg 0,.0016,1,p3-.0016,1
 aHum oscili .36,p4*.5,giSine
 aWaist oscili .52,p4,giSine
 aTwin oscili .29,p4+p6,giSine
 aTierce oscili .32,p4*1.196,giSine
 aRim oscili .45,p4*2.013,giSine
 aLip oscili .16,p4*2.731,giSine
 aGlass oscili .13,p4*4.147,giSine
 aBody expseg 1,p5,.019,p3,.0001
 aEdge expseg 1,p5*.47,.019,p3,.0001
 aClink expseg 1,p5*.17,.01,p3,.0001
 aStrike = aHit*((aHum+aWaist+aTwin)*aBody+(aTierce+aRim)*aEdge+(aLip+aGlass)*aClink)
 outs aStrike,aStrike
endin

; A thin sheet of air passing the microphone, with a larger wake behind it.
; p4 noise seed, p5 spectral scale.
instr 10
 aWind rand 1,p4/65536
 kHz expseg 340,p3*.33,3940,p3*.17,2040,p3*.5,310
 aJet butterbp aWind,kHz*p5,kHz*.66
 aWake butterbp aWind,kHz*.23,kHz*.17
 aPass linseg 0,p3*.13,.09,p3*.21,1,p3*.24,.44,p3*.42,0
 aOut=(aJet+aWake*1.42)*aPass
 outs aOut,aOut
endin

; Artifact: the fast pressure front, splintering casing and a rolling low tail.
instr 11
 aDust rand 1,p4/65536
 aDebris rand 1,(p4+73)/65536
 kSweep expseg 6400,.022,1430,.16,280,p3,130
 aBlast butterlp aDust,kSweep
 aBass butterbp aDebris,102,107
 aSnap butterhp aDust,1700
 aTail expseg 1,.04,.74,.29,.17,p3,.0002
 aCrack expseg 1,.024,.01,.056,.0001,p3,.00001
 aRoll oscili .28,13,giSine
 aBody=(aBlast+2.7*aBass)*aTail*(1+aRoll)+.31*aSnap*aCrack
 outs aBody,aBody
endin

; Loot: a loose diaphragm under load. A falling fundamental and two moving
; noise bands share a rough, irregular pulse. p4 seed, p5 resting frequency.
instr 12
 aDust rand 1,p4/65536
 kThroat expseg p5*1.72,p3*.16,p5*1.2,p3*.51,p5,p3*.33,p5*.91
 kRoll oscili .071,6.7,giSine
 kRasp oscili .024,17.2,giSine
 kHz=kThroat*(1+kRoll+kRasp)
 aSub oscili .62,kHz,giSine
 aGrowl oscili .28,kHz*2.013,giSine
 aFlutter oscili .22,10.8,giSine
 aChest reson aDust,kHz*1.48,kHz*.83,1
 aTeeth reson aDust,kHz*3.4,kHz*1.72,1
 aBody=tanh((aSub+aGrowl+.53*aChest+.25*aTeeth)*(1.07+aFlutter))
 aEnv linseg 0,p3*.057,.55,p3*.12,1,p3*.26,.70,p3*.28,.49,p3*.283,0
 aOut=aBody*aEnv
 outs aOut,aOut
endin

; Short bubble rising through the return sump, narrow air cavity above it.
instr 13
 kHz expseg p4,p3*.55,p4*1.63,p3*.45,p4*1.8
 aBody oscili 1,kHz,giSine
 aSkin oscili .21,kHz*2.08,giSine
 aEnv linseg 0,.006,1,p3*.35,.46,p3*.65-.006,0
 aOut=(aBody+aSkin)*aEnv
 outs aOut,aOut
endin

; Furnace draft behind a steel lip, no pitched alarm-like partials.
instr 14
 aAir rand 1,p4/65536
 kGust oscili .27,1.3,giSine
 aHollow reson aAir,235+89*kGust,178,1
 aFibre reson aAir,810-310*kGust,530,1
 aEnv linseg 0,p3*.25,1,p3*.38,.7,p3*.37,0
 aOut=(aHollow+.38*aFibre)*aEnv*(.7+kGust)
 outs aOut,aOut
endin
