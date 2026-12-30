"""Run from repository root with Python, NumPy, Csound, Pd and FFmpeg."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess as sp
import sys
import numpy as np

sys.path.insert(0,'scripts/sound')
from meter import RATE, loud, decode, peak

HERE=Path(__file__).resolve().parent
# group, seconds, ram Hz, steel Hz, air Hz, rise, metal, drop ratio, contact/body/shell/latch
scores={
 'swing_halberd':('swing',.39,88,664,1980,.092,.87,2.4,.09,.92,.78,.28),
 'swing_baton':('swing',.25,145,1240,3350,.052,.48,1.52,.21,.76,.35,.58),
 'swing_floodlight':('swing',.32,115,1710,6240,.031,.89,1.14,.47,.44,.74,.91),
 'swing_megaphone':('swing',.35,198,590,1290,.044,.76,1.8,.14,.95,.66,.42),
 'shot_shotgun':('shot',.48,65,338,2740,.004,.64,3.8,.91,1,.46,.74),
 'shot_rifle':('shot',.29,103,910,4860,.002,.88,2.8,1,.85,.67,.67),
 'passive_deflect':('guard',.33,155,1280,4180,.003,1,1.4,.82,.39,1,.78),
 'dodge':('guard',.36,74,485,1520,.08,.23,1.7,.12,1,.18,.27),
 'stagger':('guard',.31,86,422,1080,.012,.67,2.9,.45,.8,.69,.79),
 'explosion':('blast',.77,48,192,800,.017,.54,4.8,.84,1,.7,.32),
 'splat':('blast',.34,77,275,1470,.006,.42,3.1,.64,.78,.58,.85),
 'hit_shock':('hit',.23,182,2140,5140,.002,.68,1.3,1,.46,.54,.83),
}
for material,hz,ring,air,metal in [('armour',103,961,3750,.97),('flesh',74,277,1090,.14),('shield',158,1550,5520,.78)]:
    for weight,scale,duration,drop,click in [('light',1.18,.24,1.55,.47),('heavy',.76,.36,2.37,.68),('crit',1.06,.39,3.4,1)]:
        scores[f'hit_{material}_{weight}']=('hit',duration,hz*scale,ring*scale,air,.004,metal,drop,click,.85,metal,.53)

def render(name,score,take,tmp):
    group,dur,hz,ring,air,rise,metal,fall,*mix=score
    seed=1000+sum((i+1)*ord(c) for i,c in enumerate(name))+take*307
    rng=np.random.default_rng(seed)
    jitter=lambda: rng.uniform(.91,1.09)
    args=[dur*jitter(),hz*jitter(),ring*jitter(),air*jitter(),rise*jitter(),metal,seed,fall*jitter()]
    (tmp/'press.sco').write_text('i1 0 '+' '.join(map(str,args))+'\n')
    sp.run(['csound','-d','-m0','-W','-f','-o','press.wav',HERE/'press.orc','press.sco'],cwd=tmp,check=True,stderr=sp.PIPE)
    patch=(HERE/'latch.pd').read_text().replace('SEED',str(seed)).replace('FILTER',str(int(air*jitter()))).replace('DELAY',str(2000/ring*jitter()+2))
    (tmp/'latch.pd').write_text(patch)
    sp.run(['pd','-nogui','-batch','-noaudio','-r','48000','latch.pd'],cwd=tmp,timeout=5,check=True)
    stems=decode(tmp/'press.wav').reshape(-1,3).T
    latch=decode(tmp/'latch.wav')[:stems.shape[1]]
    assert max(abs(latch))>.01
    latch=np.roll(latch,int(RATE*(rise if group=='swing' else .008)*jitter()))
    x=sum(layer*gain*jitter()/max(abs(layer)) for layer,gain in zip([*stems,latch],mix))
    # Remove subsonic drift, soften crests before setting integrated level.
    f=np.fft.rfftfreq(len(x),1/RATE)
    x=np.fft.irfft(np.fft.rfft(x)*(1-np.exp(-(f/34)**4)),len(x))
    edge=np.ones(len(x))
    edge[:192]=np.sin(np.linspace(0,np.pi/2,192))**2
    edge[-1920:]=np.cos(np.linspace(0,np.pi/2,1920))**2
    path=Path(f'public/assets/sounds/{group}/{name}_{take}.ogg')
    path.parent.mkdir(parents=True,exist_ok=True)
    for drive in (1.7,2.6,4,6,9,13):
        y=np.tanh(x*drive)
        y=np.fft.irfft(np.fft.rfft(y*edge)*(1-np.exp(-(f/29)**4)),len(y))*edge
        y=np.pad(y,(720,3840))
        y*=10**((-18-loud(y))/20)
        if peak(y)>-2.2: continue
        sp.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar','48000','-ac','1','-i','-','-c:a','libopus','-b:a','80k','-application','audio',path],input=y.astype('<f4').tobytes(),check=True)
        a=decode(path)
        if peak(a)<=-1.5 and abs(loud(a)+18)<=1 and abs(a.mean())<=.001 and max(abs(a[[0,-1]]))<=.002:return
    raise ValueError((name,take,peak(y),loud(a),a.mean(),a[[0,-1]]))

with TemporaryDirectory() as work:
    for name,score in scores.items():
        if sys.argv[1:] and name not in sys.argv[1:]: continue
        for take in range(1,5): render(name,score,take,Path(work))
        print(name,flush=True)
