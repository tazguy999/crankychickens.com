import sherpa_onnx,subprocess,numpy as np,re,difflib
import os
A=os.environ.get('WHISPER_DIR','sherpa-onnx-whisper-base.en')+'/'   # from github.com/k2-fsa/sherpa-onnx releases (asr-models)
_rec=None
def rec():
    global _rec
    if _rec is None:_rec=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=A+'base.en-encoder.int8.onnx',decoder=A+'base.en-decoder.int8.onnx',tokens=A+'base.en-tokens.txt',num_threads=4)
    return _rec
def load16k(path):
    raw=subprocess.run(['ffmpeg','-loglevel','error','-i',path,'-f','f32le','-ac','1','-ar','16000','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,dtype=np.float32)
def hear(path=None,samples=None,sr=16000):
    x=load16k(path) if samples is None else samples
    x=np.concatenate([np.zeros(4000,dtype=np.float32),x,np.zeros(8000,dtype=np.float32)])
    s=rec().create_stream();s.accept_waveform(sr,x);rec().decode_stream(s);return s.result.text.strip()
NUM={'47':'forty seven','46':'forty six','7':'seven','2000':'two thousand','3':'three','1':'one','2':'two','8':'eight','9':'nine','10':'ten','100':'one hundred','11':'eleven','12':'twelve'}
def norm(t):
    t=t.lower().replace('-',' ');t=re.sub(r"[^a-z0-9' ]",' ',t)
    return [NUM.get(w,w) for w in t.split()]
def score(want,got):
    a=' '.join(norm(want)).split();b=' '.join(norm(got)).split()
    if not a:return 1.0
    return difflib.SequenceMatcher(None,a,b).ratio()
def spelled(got):
    return bool(re.search(r'(?:\b[A-Za-z]\b[ .,-]+){3,}',got+' '))
