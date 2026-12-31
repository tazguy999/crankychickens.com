#!/usr/bin/env python3
"""Records the commercial's lines with the studio voices and writes timeline.json.
usage: KOKORO_DIR=... WHISPER_DIR=... python3 voices.py   (work files go to $FILM_WORK, default /tmp/gps-film)
Same recipe as scripts/hd-voices (cast.json picks, pitch by resampling). The Spirit is a new voice with an echo."""
import json,os,sys,subprocess,wave
import numpy as np,sherpa_onnx
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(HERE,'..','hd-voices'))
from asrlib import hear,score
WORK=os.environ.get('FILM_WORK','/tmp/gps-film');VO=os.path.join(WORK,'vo');os.makedirs(VO,exist_ok=True)
M=os.environ.get('KOKORO_DIR','kokoro-multi-lang-v1_0')+'/'
cast=json.load(open(os.path.join(HERE,'..','hd-voices','cast.json')))
cast['THE SPIRIT']={"sid":25,"rate":0.97,"semis":-2}
ENG={}
def engine(sid):
    k='gb' if 20<=sid<=27 else 'us'
    if k not in ENG:
        lex=M+('lexicon-gb-en.txt' if k=='gb' else 'lexicon-us-en.txt')
        cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=M+'model.onnx',voices=M+'voices.bin',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data',lexicon=lex),num_threads=2),max_num_sentences=10)
        ENG[k]=sherpa_onnx.OfflineTts(cfg)
    return ENG[k]
def synth(txt,sid,speed):
    a=engine(sid).generate(txt,sid=sid,speed=speed);x=np.array(a.samples,dtype=np.float32);sr=a.sample_rate
    idx=np.where(np.abs(x)>0.012)[0]
    if len(idx):x=x[max(0,idx[0]-int(sr*0.03)):min(len(x),idx[-1]+int(sr*0.14))]
    return x,sr
def resample(x,f):
    n=int(len(x)/f);return np.interp(np.arange(n)*f,np.arange(len(x)),x).astype(np.float32)
def level(x,db=-19.0):
    rms=np.sqrt(np.mean(x**2))+1e-9;x=x*(10**(db/20)/rms);pk=np.max(np.abs(x))
    if pk>0.89:x=np.tanh(x/pk*1.6)/np.tanh(1.6)*0.89
    return x.astype(np.float32)
beats=json.load(open(os.path.join(HERE,'script.json')));t=0.0;qa=[]
for i,b in enumerate(beats):
    b['i']=i;pre=b.get('pre',0.0);pad=b.get('pad',0.22)
    if 'who' in b and b['who'] in cast and not b.get('sfx'):
        c=cast[b['who']];f=2**(c['semis']/12.0);txt=b.get('say',b['text'])
        sp=c['rate']/f*(1.3 if b.get('fast') else 1.0)
        x,sr=synth(txt,c['sid'],sp);got=hear(samples=np.interp(np.arange(int(len(x)*16000/sr))*sr/16000,np.arange(len(x)),x).astype(np.float32));s=score(txt,got)
        if s<0.7:qa.append((round(s,2),b['who'],txt,got))
        y=level(resample(x,f));fx='highpass=f=70,aresample=44100'
        if b['who']=='THE SPIRIT':fx+=',aecho=0.8:0.7:70|140:0.28|0.16'+(',lowpass=f=520,volume=0.75' if b.get('muffled') else '')
        fp=os.path.join(VO,'%02d.wav'%i)
        p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af',fx+',apad=pad_dur=0.35',fp],stdin=subprocess.PIPE);p.communicate(y.tobytes())
        with wave.open(fp) as w:d=w.getnframes()/w.getframerate()-0.35
        b['vo']=fp;b['vd']=round(d,2);b['dur']=round(pre+d+pad,2)
    else:b['dur']=b.get('dur',2.0)+pre
    b['pre']=pre;b['t']=round(t,2);t+=b['dur']
json.dump({'beats':beats,'total':round(t,2)},open(os.path.join(WORK,'timeline.json'),'w'),indent=0)
print('total',round(t,1),'s');print('check these by ear:',*qa,sep='\n  ')
