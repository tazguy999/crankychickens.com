#!/usr/bin/env python3
"""Films film.html into an MP4 with voices, music and sound effects.
usage: python3 voices.py   (first: records the lines, writes $FILM_WORK/timeline.json)
       python3 render.py OUT.mp4            the whole film
       python3 render.py --stills 3 50 100  test frames at those seconds, into $FILM_WORK
Needs: playwright (python), Chrome, ffmpeg, numpy."""
import asyncio,base64,json,os,subprocess,sys,wave
import numpy as np
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));WORK=os.environ.get('FILM_WORK','/tmp/gps-film');FPS=30;SR=44100
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
TL=json.load(open(os.path.join(WORK,'timeline.json')));TOTAL=TL['total']

def wav_read(p):
    raw=subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,dtype=np.float32)
def sound(path):
    n=int(TOTAL*SR)+SR;L=np.zeros(n);R=np.zeros(n);rng=np.random.default_rng(7)
    def put(x,start,gl=1.0,gr=None):
        i0=int(start*SR);m=min(len(x),n-i0)
        if m>0:L[i0:i0+m]+=x[:m]*gl;R[i0:i0+m]+=x[:m]*(gl if gr is None else gr)
    hz=lambda m:440*2**((m-69)/12)
    def bell(f,dur,amp):   # music box / celesta
        t=np.arange(int(dur*SR))/SR;return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*3.01*t)*np.exp(-t*6)+.2*np.sin(2*np.pi*f*2*t))*np.exp(-t*3.2)*np.minimum(1,t/.004)*amp
    def pad(f,dur,amp):
        t=np.arange(int(dur*SR))/SR;return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*1.004*t)+.2*np.sin(4*np.pi*f*t))*np.minimum(1,t/.5)*np.minimum(1,(dur-t)/.6).clip(0,1)*amp
    # an original slow winter waltz in A minor, music-box on top
    beat=60/104;bar=beat*3
    prog=[(45,[57,60,64]),(41,[53,57,60]),(48,[55,60,64]),(40,[56,59,64])]
    tune=[[76,None,72],[77,76,72],[79,None,76],[76,74,71],[72,None,76],[69,72,77],[76,72,67],[71,None,None]]
    k=0;scene_at=lambda t:next((b['scene'] for b in TL['beats'] if b['t']<=t<b['t']+b['dur']),'end')
    while k*bar<TOTAL-1:
        s=k*bar;root,ch=prog[k%4];sc=scene_at(s);quiet=0.55 if sc in('drive','feat','school','testi') else 1.0
        put(pad(hz(root),bar+.3,.05*quiet),s)
        for j in (1,2):
            for m in ch:put(pad(hz(m),beat*.8,.018*quiet),s+j*beat)
        for j,m in enumerate(tune[k%8]):
            if m:put(bell(hz(m+ (12 if sc in('title','end') else 0)),1.8,.07*quiet),s+j*beat,.8,1.0)
        k+=1
    # effects
    def whoosh(d=.7):
        t=np.arange(int(d*SR))/SR;x=rng.standard_normal(len(t));y=np.zeros(len(t));a=0
        for i in range(len(t)):a+=0.08*(x[i]-a);y[i]=a
        return y*np.sin(np.pi*t/d)**2*1.4
    def chime(base=84):
        out=np.zeros(int(3*SR))
        for j,m in enumerate([base,base+4,base+7,base+12]):
            b=bell(hz(m),2.4,.12);i0=int(j*.09*SR);out[i0:i0+len(b)]+=b[:len(out)-i0]
        return out
    def bark():
        t=np.arange(int(.22*SR))/SR;f=520-900*t;return np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*np.exp(-t*14)*.22*np.minimum(1,t/.01)
    def thunk():
        t=np.arange(int(.3*SR))/SR;return np.sin(2*np.pi*(120-200*t)*t)*np.exp(-t*18)*.6
    def hum(d):
        t=np.arange(int(d*SR))/SR;return (np.sin(2*np.pi*58*t)+.5*np.sin(2*np.pi*87*t+np.sin(t*3)))*.022*np.minimum(1,t/.4)*np.minimum(1,(d-t)/.4).clip(0,1)
    seen=set()
    for b in TL['beats']:
        if b.get('vo'):put(wav_read(b['vo']),b['t']+b['pre'],1.0)
        if b['scene'] in('road','drive'):put(hum(b['dur']+.05),b['t'])
        if b['scene']=='title' and 'title' not in seen:put(chime(),b['t']+.2);seen.add('title')
        if b['scene']=='end' and 'end' not in seen:put(chime(79),b['t']+.2);seen.add('end')
        if b.get('k')=='missed':put(whoosh(),b['t']+.15,1.2,.5)
        if b['scene']=='feat' and b['pre']>0:put(bell(hz(91),1.2,.16),b['t']+.1);put(bell(hz(96),1.2,.12),b['t']+.22)
        if b.get('sfx')=='bark':put(bark(),b['t']+.1);put(bark(),b['t']+.45)
        if b.get('k')=='mute':put(thunk(),b['t']+1.5)
        if b.get('k')=='rise':
            if 'rise' not in seen:put(chime(88)*.6,b['t']);seen.add('rise')
    st=np.stack([L,R],1)[:int(TOTAL*SR)];fade=np.minimum(1,(TOTAL-np.arange(len(st))/SR)/.8).clip(0,1);st=np.tanh(st*1.5)*.82*fade[:,None]
    with wave.open(path,'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((st*32767).astype('<i2').tobytes())

async def main():
    args=sys.argv[1:];os.makedirs(WORK,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':1280,'height':720});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://'+os.path.join(HERE,'film.html'));await pg.wait_for_function('window.ready===true');await pg.evaluate('tl=>film.load(tl)',TL)
        if args and args[0]=='--stills':
            for t in [float(a) for a in args[1:]]:
                d=await pg.evaluate('t=>film.jpeg(t)',t);open(os.path.join(WORK,'still-%06.2f.jpg'%t),'wb').write(base64.b64decode(d.split(',')[1]))
            print('errors',errs);await b.close();return
        out=args[0];silent=os.path.join(WORK,'silent.mp4')
        ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-crf','21','-preset','medium','-pix_fmt','yuv420p','-r',str(FPS),silent],stdin=subprocess.PIPE)
        for f in range(round(TOTAL*FPS)):
            d=await pg.evaluate('t=>film.jpeg(t)',f/FPS);ff.stdin.write(base64.b64decode(d.split(',')[1]))
            if f%600==0:print('frame',f,flush=True)
        ff.stdin.close()
        if ff.wait()!=0:raise SystemExit('ffmpeg failed')
        await b.close()
        if errs:raise SystemExit('page errors: %s'%errs[:3])
    sound(os.path.join(WORK,'sound.wav'))
    subprocess.check_call(['ffmpeg','-v','error','-y','-i',silent,'-i',os.path.join(WORK,'sound.wav'),'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out])
    print('wrote',out,TOTAL,'seconds')
asyncio.run(main())
