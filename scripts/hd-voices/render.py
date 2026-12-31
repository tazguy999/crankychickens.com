# Studio voices v2: newer model, whole-line delivery, no time-stretching, machine-checked.
# usage: KOKORO_DIR=... WHISPER_DIR=... [RESUME=1] python3 scripts/hd-voices/render.py <lines.json> scripts/hd-voices/cast.json hd/audio/<name> [WHO,WHO]
# needs: pip install sherpa-onnx numpy, ffmpeg; kokoro-multi-lang-v1_0 (tts-models) and whisper base.en (asr-models) from github.com/k2-fsa/sherpa-onnx releases
import json,re,sys,os,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,sherpa_onnx
from prep import prep
from asrlib import hear,score
M=os.environ.get('KOKORO_DIR','kokoro-multi-lang-v1_0')+'/'
def mk(lex):
    cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=M+'model.onnx',voices=M+'voices.bin',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data',lexicon=M+lex,dict_dir=M+'dict'),num_threads=int(os.environ.get('TTS_THREADS','2')),provider='cpu'),max_num_sentences=20)
    return sherpa_onnx.OfflineTts(cfg)
ENG={}
def engine(sid):
    k='gb' if 20<=sid<=27 else 'us'
    if k not in ENG:ENG[k]=mk('lexicon-gb-en.txt' if k=='gb' else 'lexicon-us-en.txt')
    return ENG[k]
def synth(txt,sid,speed):
    a=engine(sid).generate(txt,sid=sid,speed=speed);x=np.array(a.samples,dtype=np.float32);sr=a.sample_rate
    idx=np.where(np.abs(x)>0.012)[0]
    if len(idx):x=x[max(0,idx[0]-int(sr*0.03)):min(len(x),idx[-1]+int(sr*0.14))]
    return x,sr
def resample(x,sr,f):
    # pitch character by resampling only (changes length by 1/f); no time-stretch filter, so no warble
    n=int(len(x)/f);return np.interp(np.arange(n)*f,np.arange(len(x)),x).astype(np.float32)
def level(x,shout):
    rms=np.sqrt(np.mean(x**2))+1e-9;x=x*(10**((-19.0+(1.5 if shout else 0))/20)/rms)
    pk=np.max(np.abs(x));lim=0.89
    if pk>lim:x=np.tanh(x/pk*1.6)/np.tanh(1.6)*lim
    n=min(len(x),int(0.006*24000));x[:n]*=np.linspace(0,1,n);m=min(len(x),int(0.03*24000));x[-m:]*=np.linspace(1,0,m)
    return x
PRON=[('Tulum','Tuloom'),('Plié','Pleeay')]   # names the voice model stumbles on, spelled the way they sound
def main():
    lines=json.load(open(sys.argv[1]))
    if os.environ.get('PART'):k,n=map(int,os.environ['PART'].split('/'));lines=[L for i,L in enumerate(lines) if i%n==k]   # split a long job across processes
    cast=json.load(open(sys.argv[2]));out=sys.argv[3];os.makedirs(out,exist_ok=True)
    only=set(sys.argv[4].split(',')) if len(sys.argv)>4 else None
    man={};mp=os.path.join(out,'manifest'+(os.environ.get('PART','').replace('/','of'))+'.json')
    resume=os.environ.get('RESUME')=='1'
    if os.path.exists(mp) and (only or resume):man=json.load(open(mp))
    report=[];t0=time.time()
    for L in lines:
        if L['who'] not in cast or (only and L['who'] not in only):continue
        txt=prep(L['text'])
        if not txt:continue
        key=f"{L['s']}-{L['l']}"
        fp=os.path.join(out,f"s{L['s']:02d}-{L['l']}.mp3")
        if resume and key in man and os.path.exists(fp) and os.path.getsize(fp)>1500:continue
        for a_,b_ in PRON:txt=txt.replace(a_,b_)
        c=cast[L['who']];f=2**(c['semis']/12.0);slot=max(0.6,L['slot']-0.12)
        best=None
        for attempt,(spd_k,t2) in enumerate([(1.0,txt),(0.94,txt)]):
            sp=c['rate']/f*spd_k
            x,sr=synth(t2,c['sid'],sp);y=resample(x,sr,f);dur=len(y)/sr
            if len(y)<sr*0.08:continue
            if dur>slot:                       # too long for its slot: say it faster, do not stretch it
                sp2=min(sp*dur/slot*1.03,sp*1.4);x,sr=synth(t2,c['sid'],sp2);y=resample(x,sr,f);dur=len(y)/sr
            y16=np.interp(np.arange(int(len(x)*16000/sr))*sr/16000,np.arange(len(x)),x).astype(np.float32)   # listen to the take before its pitch is changed: the recognizer hears natural voices best
            got=hear(samples=y16);s=score(txt,got)
            if best is None or s>best[0]:best=(s,y,sr,dur,got)
            if s>=0.6 or len(txt.split())<3:break
        if best is None:
            report.append([0.0,L['who'],txt,'(no sound made)']);continue
        s,y,sr,dur,got=best
        y=np.nan_to_num(y)
        if len(y)<sr*0.08 or float(np.max(np.abs(y)))<1e-4:
            report.append([0.0,L['who'],txt,'(no sound made)']);continue
        tempo=1.0
        if dur>slot:tempo=min(1.25,dur/slot)
        y=level(y,'!' in txt).astype(np.float32)   # must be 32-bit: the encoder reads raw 32-bit samples
        name=f"s{L['s']:02d}-{L['l']}.mp3"
        p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af',f"highpass=f=70,aresample=44100"+(f",atempo={tempo:.4f}" if tempo>1.001 else ''),'-ac','1','-ar','44100','-b:a','64k',os.path.join(out,name)],stdin=subprocess.PIPE)
        p.communicate(y.tobytes())
        if p.returncode!=0 or os.path.getsize(os.path.join(out,name))<1500:
            report.append([0.0,L['who'],txt,'(encoder failed)']);continue
        man[f"{L['s']}-{L['l']}"]=round(dur/tempo,2)
        if s<0.7:report.append([round(s,2),L['who'],txt,got])
        if len(man)%25==0:
            json.dump(man,open(mp,'w'),separators=(',',':'));print(len(man),'clips',round(time.time()-t0),'s',flush=True)
    json.dump(man,open(mp,'w'),separators=(',',':'));json.dump(sorted(report),open(os.path.join(out,'qa'+(os.environ.get('PART','').replace('/','of'))+'.json'),'w'),indent=0)
    print('done',len(man),'clips;',len(report),'to review',flush=True)
main()
