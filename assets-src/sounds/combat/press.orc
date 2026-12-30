; Three independent stems: the contact, the pressure stroke and the ringing shell.
sr=48000
ksmps=16
nchnls=3
0dbfs=1
giSine ftgen 1,0,8192,10,1
giWindow ftgen 2,0,4096,20,2,1
; Short asymmetric reflections from two bent panels, in samples.
giBox ftgen 3,0,1024,-7,1,1,0,66,0,1,-.58,1,0,74,0,1,.41,1,0,183,0,1,-.23,1,0,694,0
instr 1
 iHz=p4
 iRing=p5
 iAir=p6
 iRise=p7
 iMetal=p8
 iSeed=p9
 iFall=p10
 aDust rand 1, iSeed/65536
 aEdge expseg 1,.022,.21,.08,.0001
 aClick butterhp aDust*aEdge, iAir*.65
 aDriver linseg 0,iRise,1,p3*.33,.38,p3*.67-iRise,0
 kPress expseg iHz*iFall,p3*.28,iHz,p3*.72,iHz*.61
 aPhase phasor kPress
 aBend pdhalf aPhase,.54,0
 aRam tablei aBend,giSine,1
 kCut expon iAir,p3,iAir*.19
 aAir reson aDust,kCut,kCut*.54,1
 aBody=(aRam*.57+aAir*.46)*aDriver
 aImpulse=aDust*aEdge
 aFirst mode aImpulse,iRing,95+iMetal*290
 aSecond mode aImpulse,iRing*2.731,68+iMetal*190
 aPipe wguide1 aImpulse,iRing*.506,5300,.74
 aSheet=(aFirst+.67*aSecond)*.11+aPipe*.42
 aTear grain2 iRing*1.6,iRing*.83,.009,5,giSine,giWindow,1,iSeed
 fShell pvsanal aSheet,512,128,512,1
 fTear pvsanal aTear*aDriver,512,128,512,1
 kMix linseg .09,p3,.75
 fDent pvsmorph fShell,fTear,kMix,.18
 aDent pvsynth fDent
 aBox ftconv aDent,giBox,64
 aTail=(aBox*.5+aSheet*.6)*iMetal+aAir*aDriver*.13
 outch 1,aClick,2,aBody,3,aTail
endin
