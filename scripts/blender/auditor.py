"""The turntable of the character screen. K-04 stands on it (hero.py)."""
white=paint('Enamel','e1e2e0',.18,.09)
obsidian=paint('Carbon glass','090d12',.074,.68)
vinyl=paint('Gasket','161820',.62,.21)
begin('suit_plinth')
turned('Plinth',iron,0,0,0,[(-48,498),(-26,504),(-9,486),(0,471)],'y',56)
begin('suit_inlay')
for j in range(4):
    a=j*pi/2
    hose(ice,[(466*sin(t),1,466*cos(t)) for t in [a+.044+.109*i for i in range(14)]],4)
