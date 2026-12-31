#!/usr/bin/env python3
"""After recording (see README.md here), this adds the echo to the Spirit's clips and writes the list of
recorded lines into shows/classics.html between the STUDIO-VO markers. Bumps VO_VER so phones fetch new clips."""
import json,os,re,subprocess,sys
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));AUD=os.path.join(ROOT,'shows/classics/audio');PAGE=os.path.join(ROOT,'shows/classics.html')
VO={}
for k in sorted(os.listdir(AUD)):
    d=os.path.join(AUD,k);mp=os.path.join(d,'manifest.json')
    if os.path.exists(mp):VO[k]=json.load(open(mp))
# the Spirit speaks with an echo. Done once per clip; echo.json remembers which clips have it.
g=os.path.join(AUD,'gps');done_p=os.path.join(g,'echo.json');done=json.load(open(done_p)) if os.path.exists(done_p) else []
for L in json.load(open(os.path.join(ROOT,'scripts/classics-voices/gps-lines.json'))):
    name='s%02d-%d.mp3'%(L['s'],L['l']);fp=os.path.join(g,name)
    if L['who']=='THE SPIRIT' and os.path.exists(fp) and name not in done:
        tmp=fp+'.tmp.mp3';subprocess.check_call(['ffmpeg','-y','-loglevel','error','-i',fp,'-af','apad=pad_dur=0.3,aecho=0.8:0.7:70|140:0.28|0.16','-ac','1','-ar','44100','-b:a','64k',tmp]);os.replace(tmp,fp);done.append(name)
json.dump(sorted(done),open(done_p,'w'))
s=open(PAGE).read();m=re.search(r'const VO_VER=(\d+);',s);ver=int(m.group(1))+1 if m else 1
block='// STUDIO-VO-START  (made by scripts/classics-voices/install.py: which lines have a studio recording, and how long each runs)\nconst VO_VER=%d;\nconst VO=%s;\n// STUDIO-VO-END\n'%(ver,json.dumps(VO,separators=(',',':')))
if '// STUDIO-VO-START' in s:
    i=s.index('// STUDIO-VO-START');j=s.index('// STUDIO-VO-END')+len('// STUDIO-VO-END\n');s=s[:i]+block+s[j:]
else:
    i=s.index('const SHOWS={');s=s[:i]+block+s[i:]
open(PAGE,'w').write(s);print('VO_VER',ver,{k:len(v) for k,v in VO.items()})
