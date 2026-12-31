#!/usr/bin/env python3
"""Puts the commercial into shows/classics.html as a LIVE entry (drawn in the page, spoken by the device's own voices).
The drawing code is taken from film.html and the lines from script.json, so edit those and run this again:
    python3 scripts/gps-film/embed.py
It rewrites only the part of classics.html between the GPS-FILM markers."""
import json,os,re
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(os.path.dirname(HERE));PAGE=os.path.join(ROOT,'shows/classics.html')
film=open(os.path.join(HERE,'film.html')).read()
code=film[film.rindex('<script>')+8:film.rindex('</script>')]
a=code.index("var FF=");b=code.index("window.film=")
code=code[a:b]
beats=json.load(open(os.path.join(HERE,'script.json')))
for x in beats:x.pop('say',None);x.pop('fast',None);x.pop('muffled',None)
block='''// GPS-FILM-START  (made by scripts/gps-film/embed.py from film.html and script.json; do not edit here)
// The G.P.S. commercial, played live: the same drawing code as the film, timed here and spoken by the device's voices.
VOICE_PROFILES['THE GHOST']={pitch:0.8,rate:0.84};   // the Spirit. Named THE GHOST for the voice table so the shared accent pinning gives it a British voice.
const GPS=(function(){
var W=1280,H=720;
'''+code+'''
var BEATS='''+json.dumps(beats,separators=(',',':'))+''';
var RATE={'THE SPIRIT':0.84,'EL JAGUAR':0.85,'NARRATOR':0.92,'SCRATCHY':0.95,'PEARL':1.15};
(function(){var t=0;BEATS.forEach(function(b,i){b.i=i;b.pre=b.pre||0;var pad=b.pad===undefined?0.3:b.pad;
  if(b.who&&b.who!=='KEVIN'){b.vd=Math.max(0.9,b.text.length/14.5/(RATE[b.who]||1)+0.45);b.dur=b.pre+b.vd+pad;}else{b.vd=b.who?0.8:0;b.dur=(b.dur||2)+b.pre;}
  b.t=t;t+=b.dur;});TL={beats:BEATS,total:t};})();
// what to play besides the voices: [seconds into the beat, sound]
function sounds(b,first){var s=[];if(b.scene==='title'&&!b.k)s.push([0.2,'fanfare']);if(b.k==='rise'&&b.who==='THE SPIRIT')s.push([0,'sparkle']);if(b.k==='missed')s.push([0.15,'whoosh']);
  if(b.scene==='feat'&&b.pre>0)s.push([0.1,'ding']);if(b.sfx==='bark')s.push([0.1,'bark'],[0.5,'bark']);if(b.k==='mute')s.push([1.5,'thunk']);if(b.k==='logo')s.push([0.2,'sparkle']);return s;}
var spoken=-1,fired={},lastT=0;
function beatAt(t){for(var i=0;i<BEATS.length;i++)if(t<BEATS[i].t+BEATS[i].dur)return BEATS[i];return BEATS[BEATS.length-1];}
function play(t){   // called every frame by the stage
  if(t<lastT-0.3||t>lastT+1.5){spoken=-1;fired={};}lastT=t;
  var b=beatAt(t),lt=t-b.t;
  if(playing){
    if(b.who&&b.who!=='KEVIN'&&spoken!==b.i&&lt>=b.pre){spoken=b.i;speakLine(b.who==='THE SPIRIT'?'THE GHOST':b.who,b.text);}
    sounds(b).forEach(function(s,k){var id=b.i+'-'+k;if(!fired[id]&&lt>=s[0]&&lt<s[0]+0.5){fired[id]=1;sfx(s[1]);}});
  }
  draw(t);ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.textBaseline='alphabetic';
}
// one stage scene per part of the commercial, so the chapter buttons work
var PARTS=[['Start',['road','title']],['The Drive',['drive']],['Features',['pitch','feat']],['The School',['school']],['Reviews',['testi']],['The End',['end']]];
var scenes=PARTS.map(function(p){var bs=BEATS.filter(function(b){return p[1].indexOf(b.scene)>=0;});var a=bs[0].t,e=bs[bs.length-1].t+bs[bs.length-1].dur;
  return {dur:e-a,ch:p[0],music:'waltz',fx:function(lt){play(a+lt);}};});
return {scenes:scenes,total:TL.total,beats:BEATS};
})();
// GPS-FILM-END
'''
s=open(PAGE).read()
if '// GPS-FILM-START' in s:
    i=s.index('// GPS-FILM-START');j=s.index('// GPS-FILM-END')+len('// GPS-FILM-END\n');s=s[:i]+block+s[j:]
else:
    i=s.index('const SHOWS={');s=s[:i]+block+s[i:]
open(PAGE,'w').write(s);print('embedded',len(block),'characters,',len(beats),'beats')
