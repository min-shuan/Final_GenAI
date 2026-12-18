"""重製光潮祭配樂。僅重製時需要 NumPy、SciPy、FFmpeg。"""
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io.wavfile import write
from tempfile import TemporaryDirectory
from pathlib import Path
import subprocess

# 每小節六拍，尾音回捲到開頭，避免循環時截斷。
rate = 44100
unit = .375
size = int(rate * 96 * unit)
mix = np.zeros((size, 2))
rng = np.random.default_rng(77)
tau = 2 * np.pi
def add(start, wave, pan=0, echo=True):
    ix = (int(start*rate)+np.arange(len(wave))) % size
    mix[ix] += wave[:,None] * np.sqrt([(1-pan)/2,(1+pan)/2])
    if echo:
        for sec, weight, side in ((.26,.17,-.62),(.44,.11,.51),(.69,.064,-.17)):
            add(start+sec,wave*weight,side,False)

def note(start,key,length,level,kind,pan=0):
    t = np.arange(int(rate*length))/rate
    freq = 440 * 2**((key-69)/12)
    phi = tau*freq*t
    if kind == '笛':
        phi += .095*np.sin(tau*5.1*t)*np.minimum(t*3,1)
        y = np.sin(phi)+.16*np.sin(2*phi)+.056*np.sin(3*phi)
        y *= (1-np.exp(-t*22))*np.minimum(1,(length-t)*4)**2*(.86+.14*np.cos(t*10))
    elif kind == '鼓':
        y = np.sin(tau*(66*t+2.8*(1-np.exp(-36*t))))*np.exp(-10*t)
    else:
        # 撥弦與晶體鐘使用不同的泛音比例與衰減時間。
        bell = kind == '鈴'
        y = np.sin(phi)+.33*np.sin(phi*(2.008 if bell else 2))*np.exp(-3*t)+.14*np.sin(phi*(4.12 if bell else 3))*np.exp(-6*t)
        y *= np.exp(-t*(1.75 if bell else 3.6))
    add(start,level*y*np.minimum(1,t*155)*np.minimum(1,(length-t)*12),pan)

chords = [(50,57,64,66),(47,54,62,66),(43,50,59,62),(45,52,59,64),
          (47,54,62,66),(42,49,57,64),(43,50,59,62),(45,52,59,64)]*2
# 原創旋律以短句呼應，讓浪聲在句尾浮出。
tune = [[(0,74,2),(2,76,1),(3,78,2)],[(0,81,3),(4,78,1.5)],
        [(0,76,2),(2,74,2),(4,71,1.5)],[(0,69,3.5)],
        [(1,71,1.5),(3,74,2),(5,76,1)],[(0,78,4)],
        [(0,74,2),(2,71,1),(3,69,2)],[(0,76,3)],
        [(0,78,2),(2,81,1),(3,83,2)],[(0,81,2),(2,78,1),(3,74,2)],
        [(1,71,1),(2,74,1),(3,76,2)],[(0,81,3),(4,76,2)],
        [(0,78,2),(2,76,1),(3,74,2)],[(0,69,3),(4,71,1.5)],
        [(0,74,4)],[]]
for j,(ch,melody) in enumerate(zip(chords,tune)):
    start = j*6*unit
    for k,idx in enumerate([0,1,2,3,2,1]):
        note(start+k*unit,ch[idx],2.1,.124 if k==0 else .062,'弦',-.33)
    for beat,pitch,dur in melody:
        note(start+unit*beat,pitch,unit*dur+.09,.115,'笛',.19)
    for beat in (0,3):
        note(start+unit*beat,40,.7,.109 if beat==0 else .067,'鼓')
    if j%2 or j==0:
        note(start+unit*(4.5 if j else 0),ch[2]+24,3,.048,'鈴',.42)
music = mix.copy()
# 不同距離的浪頭交錯，低頻湧水先到，高頻泡沫稍晚。
for j,start in enumerate([0,5.4,12.2,17.8,24.1,29.9]):
    for lo,hi,delay,vol in [(70,430,0,.034),(430,1700,.66,.017),(1800,7100,1.24,.006)]:
        t = np.arange(rate*10)/rate
        env = (1-np.exp(-1.6*t))**3*np.exp(-.36*t)*np.minimum(1,10-t)
        for side in [-.8,.8]:
            surf = sosfilt(butter(2,[lo,hi],fs=rate,btype='band',output='sos'),rng.normal(size=len(t)))
            add(start+delay+side*.24,surf/surf.std()*env*vol*(1+.14*np.sin(4*t+j)),side,False)
# 沿用原版的配樂增益，只提高海浪聲 5 dB，保留峰值餘裕。
original_gain = .77 / abs(mix).max()
surf_gain = 10 ** (5 / 20)
mix = (music + (mix - music) * surf_gain) * original_gain
assert abs(mix).max() < .98
print('peak',abs(mix).max())
with TemporaryDirectory() as d:
    f=Path(d)/'sea.wav'
    write(f,rate,(mix*32767).astype('int16'))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(f),'-b:a','160k','dist/festival.mp3'],check=True)
