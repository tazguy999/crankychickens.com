# Builds hd/episode-1.html from template.html + the pilot's unchanged scene list and voice code + the recorded-voice lengths.
import json
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
R=os.path.abspath(HERE+'../..')+'/'
s=open(HERE+'template.html').read()
man=open(R+'hd/audio/episode-1/manifest.json').read()
t=s.replace('//__VOICE__',open(HERE+'episode-1-voice.js').read()).replace('//__SC__',open(HERE+'episode-1-scenes.js').read()).replace('/*__VO__*/{}',man)
open(R+'hd/episode-1.html','w').write(t)
print('built',len(t),'clips',len(json.loads(man)))
