"""離線合成雙聲道潮聲、玻璃鐘與長音。執行遊戲不需要安裝音訊套件。"""
import numpy as np
from scipy import signal
from scipy.io.wavfile import write

rate = 48000
t = np.arange(int(rate*10.5))/rate
rng = np.random.default_rng(71)
mix = np.zeros((len(t),2))
for k in range(2):
    # 海浪的高頻隨浪峰浮起，兩側相位略有時間差。
    for freq, level in [(440, .028), (3400, .012)]:
        surf=signal.sosfilt(signal.butter(2,[80,freq],fs=rate,btype='band',output='sos'),rng.normal(size=t.shape))
        mix[:,k]+=surf/surf.std()*level*(.58+.42*np.cos(1.56*t+.16*k+.4))
def bell(start,freq,gain,pan,decay=1.55):
    u=np.maximum(t-start,0)
    env=(1-np.exp(-u*95))*np.exp(-u/decay)
    for harmonic, level in [(1,1),(2.003,.28),(3.01,.093),(5.06,.045)]:
        voice=gain*level*env*np.sin(2*np.pi*freq*harmonic*u)*np.exp(-u*(harmonic-1)*.22)
        mix[:]+=voice[:,None]*np.sqrt([1-pan,pan])
# 六聲對應六盞，預期的第七聲留白，直到海面開始發亮。
for i,hz in enumerate([293.66,440,587.33,493.88,659.25,880]):
    bell(.82+i*.345,hz,.125,.2+i*.12)
for i,hz in enumerate([146.83,220,293.66,369.99,554.37,739.99]):
    bell(4.32+i*.133,hz,.077,.38+i*.05,2.15)
for i,hz in enumerate([1174.66,1479.98,1760,2217.46]):
    bell(6.22+.28*i,hz,.048,.7-.14*i)
mix+=.2*np.roll(mix[:,::-1],int(.32*rate),axis=0)
mix*=np.clip(np.minimum(t*3,(10.5-t)/1.3),0,1)[:,None]
write('/tmp/tide.wav',rate,(mix*30000).clip(-32767,32767).astype('int16'))
