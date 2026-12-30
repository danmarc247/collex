"""Refit the occupied decks. Thin screen prints share the high detail model's layout."""
ceramic=paint('Chipped porcelain','bbb6a2',.34,.14)
oxide=paint('Red lead','99422c',.66,.25)
rubber=paint('Sintered rubber','282a29',.84,.03)
zinc=paint('Galvanized rim','939589',.29,.85)

def refit(kind,v,low=False):
    coat=oxide if v else ceramic
    def mark(m,x,y,z,w,d,skew=0):
        part('Transfer',m,(x,y,z),[(a*w/2+b*skew,0,b*d/2) for a,b in
             [(-1,-1),(-1,1),(1,1),(1,-1)]],[(0,1,2,3)])
    def rail(m,x,y,z,w,h,d):
        block(m,x,y,z,w,h,d,0 if low else min(6,h*.2))
    if kind in ('chair','office_chair'):
        office=kind=='office_chair'
        y=(508 if office else 489) if low else (532 if office else 510)
        # Bucket with split lumbar pad and inclined rails.
        for s in [-1,1]:
            block(coat,s*194,y+17,21,48,69,355,0 if low else 12,-s*.2)
            if not low:
                pin(zinc,s*214,y+6,133,18,23,'x')
                block(coat,s*183,768,-128,44,204,108,11,.09*s)
                for k in range(3):block(rubber,79*s,y+6,-66+k*98,154,19,88,6)
        if low:
            for k in range(3):mark(rubber,0,y+1,-66+k*98,309,83)
        mark(ochre,0,y+2,170,143,25)
        if office:rail(coat,0,894+v*64 if low else 827+v*105,-117,304,45,33)
    elif kind=='table':
        # Recessed drafting mat, numbered registration edge and side-mounted invoice reader.
        mark(rubber,0,781,0,1331,722)
        mark(zinc,0,783,335,1320,21)
        mark(coat,554,784,-187,170,249)
        for k in range(3):mark(ink,509+k*44,785,-182,18,169,16)
        if not low:
            for k in range(14):block(zinc,-572+k*42,786,314,7,5,39 if k%4==0 else 17)
            block(iron,541,797,137,231,32,214,6)
            block(ceramic,541,818,174,183,12,108)
            for k in range(4):block(ink,534,826,146+k*17,122-k*13,3,7)
            pin(zinc,541,826,71,22,187,'x')
    elif kind=='locker':
        for x in [-482,0,482]:
            mark(coat if x else iron,x,1842,0,452,442)
            mark(rubber,x,1844,-51,328,168)
            if not low:
                for k in range(5):block(zinc,x,1848,-120+34*k,298,15,12)
                for s in [-1,1]:rail(coat,x+s*206,963,278,34,1700,38)
                block(coat,x,1250,278,442,97,16)
                for k in range(4):block(ink,x-164+k*42,1250,288,18,89,5,0,-.32)
    elif kind in ('crate','cart'):
        cart=kind=='cart'
        y=(896 if v else 646) if cart else 763
        x=-183 if cart else 0
        w=280 if cart and v else 374 if cart else 476
        d=398 if cart and v else 516 if cart else 731
        for s in [-1,1]:
            rail(coat,x+s*w*.46,y+11,0,34,32,d)
        if not cart:
            for s in [-1,1]:rail(zinc,s*388,391,428,69,732,42)
        mark(rubber,x,y+2,d*.28,w*.77,d*.27)
        for k in range(4):mark(ochre,x+(k-1.5)*w*.17,y+4,d*.28,w*.08,d*.21,24)
        if not low:
            for z in [-d*.37,d*.35]:
                for s in [-1,1]:block(iron,x+s*w*.26,y+22,z,46,54,67,6)
                pin(zinc,x,y+43,z,16,w*.55,'x')
    elif kind in ('vending','terminal'):
        vend=kind=='vending'
        for s in [-1,1]:
            rail(coat,s*(418 if vend else 242),986 if vend else 473,356 if vend else 113,68,1811 if vend else 783,85)
        if vend:
            mark(zinc,0,1928,0,826,688)
            for k in range(5):mark(ink,-280+101*k,1930,-39,61,423,26)
            if not low:
                for k in range(5):rail(rubber,-284+101*k,1940,-39,43,23,401)
                pin(iron,287,1942,122,91,36)
                pin(oxide,287,1962,122,65,16)
        else:
            rail(coat,0,1390 if low else 1426,-11,702,38,227)
            if not low:
                for k in range(6):rail(zinc,-197+k*78,1450,-49,42,19,122)
    elif kind=='dumpster':
        for s in [-1,1]:
            rail(coat,s*684,1169 if low or v else 1214,0,91,44,1013)
            if not low:
                pin(iron,s*684,1217,421,44,269,'x')
                for k in range(6):block(zinc,s*684,1240,-382+k*110,74,15,29)
