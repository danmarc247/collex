"""Decode shipped Opus, test limits, compare with browser renders and export review material."""
import sys
sys.dont_write_bytecode=True
import csv
import json
import re
from pathlib import Path
import subprocess as sp
from tempfile import TemporaryDirectory
import wave
import numpy as np
from meter import BANDS, RATE, bands, db, decode, loud, peak

OUT=Path('review/2026-12-30/media-sound')
OUT.mkdir(parents=True,exist_ok=True)
WORLD={'enemy','machine','weather','room'}
ROOT=Path('public/assets/sounds')

def snake(name):
    return re.sub('[A-Z]',lambda m:'_'+m[0].lower(),name)

def wav(name,x):
    with wave.open(str(OUT/(name+'.wav')),'wb') as out:
        out.setparams((1,2,RATE,0,'NONE','NONE'))
        out.writeframes((x*30000/max(abs(x))).astype('<i2').tobytes())

def plot(x,length):
    # Equal time axes per pair. 1024-point Hann windows and a logarithmic frequency scale.
    offsets=np.linspace(0,length,420,dtype=int)
    frames=np.lib.stride_tricks.sliding_window_view(np.pad(x,(512,length-len(x)+512)),1024)[offsets]
    spec=db(abs(np.fft.rfft(frames*np.hanning(1024),axis=1)/256)**2)
    u=np.clip((spec[:,np.geomspace(400,1,126).astype(int)].T+78)/72,0,1)
    rgb=np.stack([12+235*u**2,19+205*u,33+155*np.sqrt(u)],axis=2)
    level=np.zeros((48,420,3))+[17,25,39]
    y=np.clip(-db((frames**2).mean(axis=1))*47/70,0,47).astype(int)
    level[y,np.arange(420)]=[255,183,77]
    return np.vstack([rgb,level]).astype('u1')

def sheet(group,rows,index):
    img=np.zeros((54+208*len(rows),900,3),dtype='u1')
    img[:]=[9,15,26]
    cmd=['convert','-size',f'900x{len(img)}','-depth','8','rgb:-','-font','DejaVu-Sans-Mono','-pointsize','14','-fill','white',
         '-annotate','+14+20',f'{group.upper()}   OLD / NEW    18.8 kHz to 47 Hz   |   amber RMS 0 to -70 dBFS',
         '-annotate','+14+42','Matched loudness    |    seconds per panel shown beside each cue']
    for i,(name,old,new) in enumerate(rows):
        offset=80+i*208
        n=max(len(old),len(new))
        cmd+=['-annotate',f'+14+{offset-7}',f'{name}    {n/RATE:.3f} s']
        for left,x in [(14,old),(466,new)]:
            img[offset:offset+174,left:left+420]=plot(x,n)
    sp.run([*cmd,str(OUT/f'{group}-{index}.png')],input=img.tobytes(),check=True)

def crowd(tmp,stats):
    # Scenario: Crowded fight. Full 130 ms runner cue, 2 kHz centre, 500 Hz bandwidth.
    fight,bed=[np.fromfile(tmp/(n+'.f32'),'<f4')[3*RATE:] for n in ('fight','bed')]
    def energy(x):
        a=x[43200:49440]
        f=np.fft.rfftfreq(len(a),1/RATE)
        return db((abs(np.fft.rfft(a))**2)[(f>=1750)&(f<=2250)].sum())
    margin=energy(fight-bed)-energy(bed)
    delta=energy(fight)-energy(bed)
    report=f'Warning over bed {margin:.2f} dB, mix over bed {delta:.2f} dB, {stats}'
    if (tmp/'fight-runner.f32').exists():
        trial,base=[np.fromfile(tmp/(n+'-runner.f32'),'<f4')[3*RATE:] for n in ('fight','bed')]
        # The world score can change tuning. Centre a third octave on its strongest partial.
        cue=(trial-base)[43200:67440]
        f=np.fft.rfftfreq(len(cue),1/RATE)
        centre=f[np.argmax(abs(np.fft.rfft(cue)))]
        lo,hi=centre/2**(1/6),centre*2**(1/6)
        def runner(x):
            a=x[43200:67440]
            return db((abs(np.fft.rfft(a))**2)[(f>=lo)&(f<=hi)].sum())
        report+=f'\nReview candidate, {lo:.0f}–{hi:.0f} Hz, {runner(trial-base)-runner(base):.2f} dB over bed'
        wav('fight-runner',trial)
    print(report)
    (OUT/'fight.txt').write_text(report+'\n')
    wav('fight',fight)
    if not min(margin,delta)>=3: raise ValueError(report)

def run(tmp):
    table=json.loads(sp.check_output(['node','--input-type=module','-e',
        "import {SAMPLES} from './src/engine/audio/samples/manifest.ts';console.log(JSON.stringify(SAMPLES))"]))
    combat='--combat' in sys.argv
    if combat:table={k:v for k,v in table.items() if v['group'] not in WORLD}
    stats=sp.check_output(['node','scripts/sound/offline.mjs',tmp],text=True).strip().splitlines()[-1]
    crowd(tmp,stats)
    rows=[['cue','group','bytes','seconds','dBTP','LUFS','DC','start','end',*[f'{b:g}Hz dB share' for b in BANDS]]]
    errors=[]
    totals={f'sector-{i}':0 for i in range(1,6)}
    sheets={}
    demos={}
    paths=set()
    for name,d in table.items():
        group=d['group']
        old=np.fromfile(tmp/(name+'.f32'),'<f4').astype(float)
        def record(key,x,size):
            # The worst side counts for every limit but loudness.
            sides=x.reshape(len(x),-1).T
            worst=lambda f:max((f(s) for s in sides),key=abs)
            metrics=[len(x)/RATE,max(map(peak,sides)),loud(*sides),worst(np.mean),worst(lambda s:s[0]),worst(lambda s:s[-1])]
            rows.append([key,group,size,*[f'{v:.7g}' for v in [*metrics,*bands(sides.mean(axis=0))]]])
            return metrics
        record(name+' (old)',old,0)
        old*=10**((-18-loud(old))/20)
        for i in range(1,d['variants']+1):
            p=ROOT/group/f'{snake(name)}_{i}.ogg'
            paths.add(p)
            size=p.stat().st_size
            header=p.read_bytes()[:128]
            sides=2 if d.get('stereo') else 1
            if not header.startswith(b'OggS') or b'OpusHead\x01'+bytes([sides]) not in header:errors.append(str(p))
            for sector in totals:
                # Match sampleFiles(): review-only takes are measured but omitted from production packs.
                if not d.get('reviewOnly') and d['scope'] in ('core',sector):totals[sector]+=size
            x=decode(p).reshape(-1,sides)
            duration,tp,lu,dc,first,last=record(p.stem,x,size)
            x=x.mean(axis=1)
            if group=='loot':
                tier=int(name.rsplit('_',1)[1])
                expected=[0,180,285,430,635,950,1580][tier]
                if len(x)!=RATE*expected//1000:errors.append(f'{p}: expected {expected} ms')
            # Scenario: Measured recording
            if not (size<=60000 and .04<=duration<=(6 if group in WORLD else 3.1 if group=='entrance' else 2) and
                    tp<=-1.5 and abs(lu+18)<=1 and abs(dc)<=.001 and max(abs(first),abs(last))<=.002):
                errors.append(str(p))
            sheets.setdefault(group,[]).append((p.stem,old,x))
            if i==1:demos.setdefault(group,[]).extend([old,np.zeros(14400),x,np.zeros(24000)])
    with (OUT/('combat.csv' if combat else 'measurements.csv')).open('w') as stream:
        csv.writer(stream,lineterminator='\n').writerows(rows)
    for row in rows: print('\t'.join(map(str,row)))
    for group,plots in sheets.items():
        for i in range(0,len(plots),8):sheet(group,plots[i:i+8],1+i//8)
        wav(group,np.concatenate(demos[group]))
    print('Core + Sector bytes',totals)
    errors.extend(str(p) for p in set(ROOT.rglob('*.ogg'))-paths if not combat or p.parent.name not in WORLD)
    if max(totals.values())>1500000 or errors:raise SystemExit(f'Failed {errors} {totals}')

if __name__=='__main__':
    with TemporaryDirectory() as work:run(Path(work))
