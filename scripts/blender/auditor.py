"""The preview makes the steel disc in turntable.ts. Only the light ring is baked."""
begin('suit_inlay')
for j in range(4):
    a=j*pi/2
    hose(ice,[(466*sin(t),1,466*cos(t)) for t in [a+.044+.109*i for i in range(14)]],4)
