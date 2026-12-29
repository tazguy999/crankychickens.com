# Records an HD episode's lines to mp3 so TVs with no speech engine still talk.
# Usage: KOKORO_DIR=... python3 scripts/hd-voices/render.py hd/audio/episode-N all lines.json
# lines.json: [{s:scene,l:line,who,text,t,d,slot}] taken from the episode's SC list. Voices per character: cast.json
import json,re,sys,os,subprocess
import numpy as np,soundfile as sf,sherpa_onnx
M=os.environ.get('KOKORO_DIR','kokoro-en-v0_19')+'/'   # unpacked kokoro-en-v0_19 from github.com/k2-fsa/sherpa-onnx releases (tts-models); needs sherpa-onnx==1.10.46, soundfile, numpy, ffmpeg
cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=M+'model.onnx',voices=M+'voices.bin',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data'),num_threads=2,provider='cpu'),max_num_sentences=2)
tts=sherpa_onnx.OfflineTts(cfg)
# speaker ids: 0 af 1 af_bella 2 af_nicole 3 af_sarah 4 af_sky 5 am_adam 6 am_michael 7 bf_emma 8 bf_isabella 9 bm_george 10 bm_lewis
CASTV=json.load(open(''+os.path.dirname(os.path.abspath(__file__))+'/cast.json'))
def clean(t):
    t=re.sub(r'\([^)]*\)','',t);t=re.sub(r'\*[^*]*\*','',t).strip()
    if not t or t=='...':return ''
    t=t.replace('—',', ').replace('"','')
    t=re.sub(r'\b[A-Z]{2,}\b',lambda m:m.group(0).lower(),t)   # shouted words: say the word, do not spell it
    t=re.sub(r'^\.\.\.\s*','',t).replace('...',', ')
    t=t.replace('7-B','seven B').replace('looooong','long')
    return t[0].upper()+t[1:] if t else ''
lines=json.load(open(sys.argv[3]))
only=set(sys.argv[2].split(',')) if len(sys.argv)>2 and sys.argv[2]!='all' else None
out=sys.argv[1];os.makedirs(out,exist_ok=True);man={}
for L in lines:
    if L['who'] not in CASTV:continue
    if only and L['who'] not in only:continue
    txt=clean(L['text'])
    if not txt:continue
    c=CASTV[L['who']]
    a=tts.generate(txt,sid=c['sid'],speed=c['rate'])
    x=np.array(a.samples,dtype=np.float32);sr=a.sample_rate
    # trim silence at both ends
    idx=np.where(np.abs(x)>0.012)[0]
    if len(idx):x=x[max(0,idx[0]-int(sr*0.03)):min(len(x),idx[-1]+int(sr*0.12))]
    f=2**(c['semis']/12.0);dur=len(x)/sr
    slot=L['slot']-0.12;tempo=1.0
    if dur>slot:tempo=min(1.3,dur/slot)
    wav=f"/tmp/vo.wav";sf.write(wav,x,sr)
    name=f"s{L['s']:02d}-{L['l']}.mp3"
    flt=f"asetrate={sr}*{f:.5f},aresample=44100,atempo={tempo/f:.5f},loudnorm=I=-17:TP=-1.5:LRA=11,afade=t=in:d=0.01"
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-af',flt,'-ac','1','-ar','44100','-b:a','64k',os.path.join(out,name)],check=True)
    man[f"{L['s']}-{L['l']}"]=round(dur/tempo,2)
json.dump(man,open(os.path.join(out,'manifest.json'),'w'),separators=(',',':'))
print(len(man),'clips')
