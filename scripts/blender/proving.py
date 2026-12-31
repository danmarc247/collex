"""Instrumented crash targets and the calibration rack in the proving bay."""
for i,preset in enumerate(['standard','cluster','elite']):
    begin('proving_'+preset+'_body')
    turned('Footing',iron,0,0,0,[(0,372),(38,378),(92,312)],'y',14)
    turned('Isolation mount',ink,0,0,0,[(88,294),(119,294),(144,239)],'y',14)
    pin(brass,0,94,0,316,10,'y',14)
    # A shock piston and a split rear brace carry each leg into the socket.
    for s in (-1, 1):
        block(slate,s*132,141,-66,164,92,198,21)
        hose(iron,[(s*145,142,-133),(s*154,324,-104),(s*114,532,-55)],31,6)
        turned('Knee actuator',iron,s*121,0,0,[(328,63),(374,89),(429,89),(469,57)],'y',10)
        pin(tin,s*121,489,0,47,94)
        pin(brass,s*121,524,0,71,22)
    for s in [-1,1]:
        pin(iron,121*s,257,0,61,256)
        pin(slate,121*s,629,0,66,182)
        pin(ink,121*s,389,0,91,19)
        block(ochre,121*s,273,66,33,133,19,4)
        if s==1:pin(iron,0,1311,0,64,637,'x')
        turned('Return damper',slate,s*302,0,0,[(929,55),(975,76),(1064,76),(1101,48),(1323,48)],'y',10)
        pin(ink,s*302,1150,0,60,54)
        pin(tin,s*302,1196,0,55,26)
        for j in range(3):pin(bronze,s*302,963+j*43,0,66,14)
        hose(grip,[(s*301,911,0),(s*303,776,0),(s*177,673,21),(s*112,819,0)],18)
    tailor('Pelvic yoke',ink,[(703,176,91,0,0),(756,215,132,0,-12),
                            (815,209,127,0,-9),(884,118,97,0,0)],10)
    panel('Latch',brass,0,796,113,[(-59,-39),(59,-39),(84,39),(-84,39)],32,6)
    block(ink,0,797,131,75,22,9)
    pin(iron,0,1192,0,104,647)
    for j in range(6):pin(tin if j==4 else iron,0,891+j*49,0,119,24)
    block(ochre,0,1191,-131,274,371,81,9)
    ribs(iron,-96,1154,-174,16,194,17,7,32)
    if i==0:pin(brass,0,1412,0,181,64)
    if i==1:
        for j in range(3):pin(iron,103+j*27,1617,-154,12,324+j*94)
    if i==2:
        for s in [-1,1]:block(ochre,103*s,1711,-47,53,382,121,6,s*.26)
    begin('proving_'+preset+'_armor')
    tailor('Pressure plate',bone,[(969,161,117,0,0),(1051,214,177,0,15),(1293,236,163,0,27),(1398,151,121,0,0)],12)
    tailor('Head form',tin,[(1447,86,88,0,27),(1526,136,127,0,9),(1621,148,142,0,-13),(1713,112,96,0,-17),(1742,57,79,0,-22)],12)
    for j in range(3):
        block(ink,0,1519-j*17,131-j*5,91,9,24)
        block(brass,0,1017+j*23,187,148+j*31,9,29)
    for s in [-1,1]:
        if i==0:
            pin(tin,297*s,1347,0,113,154,'x',9)
            pin(tin,297*s,1347,91,59,61,'z')
        if i==1:
            for j in range(3):block(iron,(253+41*j)*s,1399-j*31,0,34,358,268-j*47,8,-s*.26)
        if i==2:
            block(bone,334*s,1378,0,287,278,306,25,s*.18)
            block(bone,386*s,1053,49,81,466,267,19,s*.1)
            ribs(ink,255*s-51,1393,151,17,134,39,5,26,.17*s)
    pin(tin,0,1221,189,102,31,'z',14)
    pin(ink,0,1221,211,79,29,'z',14)
    pin(iron,0,1221,231,51,17,'z',14)
    # All three heads take the same clip-in lens assembly.
    block(ink,0,1587,136,224,70,30,9)
    # Paired shin guards, floating impact plates and a lacquered collar on the single target.
    if i == 0:
        for s in (-1, 1):
            tailor('Shin sleeve', bone, [
                (156, 66, 64, s*121, 2), (181, 82, 72, s*121, 9),
                (314, 88, 85, s*121, 14), (361, 68, 75, s*121, 8)], 10)
            block(red, s*121, 276, 95, 38, 125, 13, 4)
            pin(ink, s*121, 405, 69, 63, 53, 'z', 12)
            pin(brass, s*121, 405, 101, 34, 17, 'z', 10)
            tailor('Hip guard', slate, [
                (544, 77, 78, s*121, 0), (641, 106, 101, s*125, 0),
                (742, 92, 82, s*118, 0)], 10)
            tailor('Shoulder shell', bone if s == 1 else red, [
                (1128, 77, 98, s*306, -4), (1295, 122, 146, s*312, 0),
                (1380, 115, 145, s*295, 0), (1436, 66, 101, s*278, 0)], 12)
            pin(ink, s*311, 1316, 136, 69, 30, 'z', 14)
            pin(brass, s*311, 1316, 161, 41, 22, 'z', 12)
            hose(ink, [(s*346, 1198, -16), (s*385, 1026, -63),
                       (s*363, 891, -70), (s*150, 770, -65)], 30, 7)
            panel('Split bib', bone, s*127, 1226, 169,
                  [(-77,-86),(35,-136),(94,34),(68,120),(-83,126)], 62, 9, -s*.16)
            block(red, s*158, 1186, 203, 24, 96, 13, 4, -s*.2)
            pin(ink, s*137, 1581, -8, 67, 45, 'x', 12)
            pin(red, s*166, 1581, -8, 44, 21, 'x', 12)
        tailor('Jaw shield', bone, [(1444,75,105,0,13),(1495,125,144,0,17),
                                    (1544,141,148,0,7)], 14)
        tailor('Helmet crown', bone, [(1622,154,151,0,-12),(1684,143,145,0,-14),
                                       (1744,102,108,0,-18),(1762,58,66,0,-18)], 16)
        block(red,0,1748,0,48,42,165,8)
        pin(red,0,1221,246,85,23,'z',18)
        pin(bone,0,1221,263,58,18,'z',18)
        pin(red,0,1221,278,31,15,'z',14)
    elif i == 1:
        # Light spotting targets carry asymmetrical antennae and swept shoulder fins.
        tailor('Spotter cap',ochre,[(1619,164,157,0,-9),(1671,168,164,0,-8),
                                   (1737,97,113,0,-44)],10)
        for s in (-1, 1):
            tailor('Runner greave',tin,[(179,66,68,s*121,6),(275,87,86,s*121,17),
                                        (349,77,82,s*121,10)],8)
            block(ochre,s*121,283,104,33,102,13,4)
            panel('Swept fin',ochre,s*300,1300,146,
                  [(-83,-96),(83,-96),(122,116),(-122,116)],43,8,s*.28)
            pin(ink,s*298,1308,167,61,18,'z',10)
            pin(tin,s*298,1308,178,34,11,'z',10)
        pin(ochre,0,1221,246,87,23,'z',14)
        pin(ink,0,1221,261,53,14,'z',14)
    else:
        # Broad blast apron and a lipped helmet distinguish the heavy target.
        tailor('Siege helmet',bone,[(1622,187,172,0,-5),(1699,181,160,0,-22),
                                     (1761,115,116,0,-29)],12)
        tailor('Blast apron',slate,[(790,216,143,0,13),(923,247,153,0,12),
                                    (1085,212,137,0,10)],10)
        for s in (-1, 1):
            tailor('Piston shroud',bone,[(148,88,89,s*121,5),(279,107,115,s*121,12),
                                        (392,97,94,s*121,11)],10)
            pin(ink,s*121,403,92,76,45,'z',10)
            pin(red,s*121,403,118,44,17,'z',10)
            panel('Shoulder shield',red,s*337,1381,161,
                  [(-82,-133),(82,-133),(123,81),(64,135),(-123,135)],62,10,s*.18)
            block(bone,s*337,1394,193,118,27,10,3,s*.18)
            block(iron,s*103,935,159,89,138,33,10,s*.12)
        pin(red,0,1221,253,103,34,'z',16)
        pin(tin,0,1221,277,59,19,'z',16)
begin('proving_visor')
block(light,0,0,24,191,28,33,6)
for s in [-1,1]:block(light,s*101,-9,19,36,23,29,4,-s*.59)
begin('proving_telegraph_rings')
for r,d in [(921,55),(596,28)]:
    for j in range(4):hoop(amber,r,23,d,j*pi/2+.033,(j+1)*pi/2-.033,11)
