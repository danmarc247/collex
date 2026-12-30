"""48 kHz mono BS.1770 K weighting, gated blocks and fourfold peak interpolation."""
import subprocess
from functools import lru_cache
import numpy as np

RATE = 48000
BANDS = 31.25 * 2 ** np.arange(10)

def decode(path):
    raw = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(path),'-f','f32le','-'])
    return np.frombuffer(raw,'<f4').astype(float)

@lru_cache(maxsize=8)
def weighting(n):
    z = np.exp(-2j*np.pi*np.fft.rfftfreq(n))
    shelf = (1.53512485958697-2.69169618940638*z+1.19839281085285*z*z)/(1-1.69065929318241*z+.73248077421585*z*z)
    return shelf*(1-z)**2/(1-1.99004745483398*z+.99007225036621*z*z)

def db(power):
    return 10*np.log10(np.maximum(1e-16,power))

def loud(*sides):
    """The power of all sides adds up before the gate, as BS.1770 asks."""
    length=max(19200,len(sides[0]))
    n=1<<(length+8191).bit_length()
    y=[np.fft.irfft(np.fft.rfft(x,n)*weighting(n),n)[:length] for x in sides]
    sums=np.r_[0,np.cumsum(sum(s*s for s in y))]
    blocks=(sums[19200::4800]-sums[:-19200:4800])/19200
    blocks=blocks[db(blocks)-.691 > -70]
    if not len(blocks): return -np.inf
    return db(blocks[blocks>=blocks.mean()*.1].mean())-.691

def peak(x):
    n=1<<(len(x)+127).bit_length()
    spectrum=np.fft.rfft(x,n)
    spectrum[-1]*=.5
    return db(np.max(np.abs(4*np.fft.irfft(spectrum,4*n)))**2)

def bands(x):
    f=np.fft.rfftfreq(len(x),1/RATE)
    p=abs(np.fft.rfft(x))**2
    return db(np.histogram(f,np.r_[BANDS,32000]/np.sqrt(2),weights=p)[0]/max(p.sum(),1e-16))
