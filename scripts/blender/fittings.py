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
    if kind=='chair':
        y=489 if low else 510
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
    elif kind=='vending':
        for s in [-1,1]:
            rail(coat,s*418,986,356,68,1811,85)
        mark(zinc,0,1928,0,826,688)
        for k in range(5):mark(ink,-280+101*k,1930,-39,61,423,26)
        if not low:
            for k in range(5):rail(rubber,-284+101*k,1940,-39,43,23,401)
            pin(iron,287,1942,122,91,36)
            pin(oxide,287,1962,122,65,16)
