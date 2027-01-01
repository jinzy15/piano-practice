import json,glob,subprocess,struct,os,base64,sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
P=glob.glob(os.path.expanduser('~/gt/dr/*jean*/package'))[0]+'/'
F={k:glob.glob(P+k+'.*')[0] for k in ['picked-bass','acoustic-bass','jazz-guitar','tine-electric-piano']}
d=json.load(open(P+'sounds.json'))
files=d['files']
def fidx(v): return v if isinstance(v,int) else v[0]
drum=P+files[fidx(d['drums']) if not isinstance(d['drums'],dict) else 0]['path']
clean=P+files[fidx(d['programs'][27])]['path'] if isinstance(d['programs'],list) else None
print(drum,clean,str(d['drums'])[:80])
J=[]
def add(name,sf,prog,ch,key,vel,sec,tail=.15): J.append((name,sf,prog,ch,key,vel,sec,tail))
for n,k,s in [('kick',36,.6),('snare',38,.7),('stick',37,.4),('hat',42,.3),('open',46,.9),('pedal',44,.4),('crash',49,2.6),('ride',51,1.6),('tomL',41,.9),('tomH',45,.9)]: add('d_'+n,drum,0,9,k,105,s)
for k in range(28,50,3): add('b_%d'%k,F['picked-bass'],34,0,k,95,1.8)
for k in range(33,54,3): add('u_%d'%k,F['acoustic-bass'],32,0,k,95,1.3)
for k in range(40,82,3): add('g_%d'%k,clean,27,0,k,95,2.8)
for k in range(40,74,3): add('j_%d'%k,F['jazz-guitar'],26,0,k,90,1.8)
for k in range(54,70,3): add('e_%d'%k,F['tine-electric-piano'],4,0,k,75,2.0)
def vl(n):
    b=[n&127]; n>>=7
    while n: b.insert(0,(n&127)|128); n>>=7
    return bytes(b)
def go(j):
    name,sf,prog,ch,key,vel,sec,tail=j
    t=vl(0)+bytes([0xC0|ch,prog])+vl(0)+bytes([0xB0|ch,91,0])+vl(0)+bytes([0x90|ch,key,vel])+vl(int(sec*960))+bytes([0x80|ch,key,0])+vl(200)+b'\xff\x2f\x00'
    open(f'snd/{name}.mid','wb').write(b'MThd'+struct.pack('>IHHH',6,0,1,480)+b'MTrk'+struct.pack('>I',len(t))+t)
    subprocess.run(['fluidsynth','-ni','-R0','-C0','-g','0.8','-r','44100','-F',f'snd/{name}.wav',sf,f'snd/{name}.mid'],check=True,capture_output=True)
    r=subprocess.run(['ffmpeg','-v','error','-i',f'snd/{name}.wav','-ac','1','-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(r,np.float32).copy(); pk=abs(x).max()
    if pk<1e-3: return name,'SILENT'
    s=int(np.argmax(abs(x)>pk*.02)); x=x[max(0,s-20):][:int((sec+tail)*44100)]
    n=int(tail*44100); x[-n:]*=np.linspace(1,0,n); x*= .8/pk
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','44100','-ac','1','-i','-','-b:a','80k',f'snd/{name}.mp3'],input=x.tobytes(),check=True)
    S=abs(np.fft.rfft(x[2000:2000+32768]*np.hanning(min(32768,len(x)-2000)) if len(x)>34768 else x,65536)); f0=440*2**((key-69)/12)
    pf=np.argmax(S)*44100/65536; r=pf/f0
    return name,round(r,2)
with ThreadPoolExecutor(6) as e: print(list(e.map(go,J)))
o={j[0]:base64.b64encode(open(f'snd/{j[0]}.mp3','rb').read()).decode() for j in J}
json.dump(o,open('sounds.json','w')); print(len(o),os.path.getsize('sounds.json'))
