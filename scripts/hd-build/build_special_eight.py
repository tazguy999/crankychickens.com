# Builds hd/special-eight.html: the birthday special "Eight", its original script block byte for byte,
# wrapped in the HD shell (episode_shell.js) with pieces shared from template.html and the HD sets in special_eight_sets.js.
# usage: python3 scripts/hd-build/build_special_eight.py
import re,os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
R=os.path.abspath(HERE+'../..')+'/'
NAME='special-eight'
T=open(HERE+'template.html').read();S=open(HERE+'episode_shell.js').read();M=open(R+f'shows/{NAME}.html').read()
def sl(a,b,src=T):
    i=src.index(a);j=src.index(b,i);return src[i:j]
a=M.index("const C=document.getElementById('c')");b=M.index('// ══ RENDER ══');block=M[a:b]
head=T[:T.index('<script>\nconst C=')]
def rep(x,y,c=1):
    global head
    assert head.count(x)==c,(x[:60],head.count(x));head=head.replace(x,y)
rep('<title>Cranky Chickens Remastered: Episode 1, The Corn Must Flow</title>','<title>Cranky Chickens Remastered: Birthday TV Special, Eight</title>\n<meta name="robots" content="noindex">')
rep('<meta property="og:title" content="Cranky Chickens Remastered: Episode 1, The Corn Must Flow">','<meta property="og:title" content="Cranky Chickens Remastered: Birthday TV Special, Eight">')
rep('<meta property="og:description" content="The corn is gone. All 47 pieces. Someone will answer for this. The pilot, remastered in widescreen HD.">','<meta property="og:description" content="Graydorn turns eight. The chickens go through the sky (politely) to get to the party. Remastered in widescreen HD.">')
rep('<div id="bigTxt">Episode One: "The Corn Must Flow"</div>','<div id="bigTxt">Birthday TV Special: "Eight"</div>')
rep('<div id="timeLbl">0:00 / 15:30</div>','<div id="timeLbl">0:00 / 6:07</div>')
rep('<div id="epTitle">Episode One: "The Corn Must Flow" &middot; Remastered &middot; 15 min</div>','<div id="epTitle">Birthday TV Special: "Eight" &middot; Remastered &middot; 6 min</div>')
i=head.index('<div id="chapters">');j=head.index('</div>',head.index('Credits</button>'))+6
head=head[:i]+'<div id="chapters"></div>'+head[j:]
rep('Same script, same timing, same voices and the same character drawings as the original pilot. New widescreen picture, backgrounds, camera work and music. <a href="/shows/adventures-pilot.html">Watch the original version</a>.',f'Same script, same timing and the same character drawings as the original special. New widescreen picture, backgrounds, camera work, sound mix and recorded voices. <a href="/shows/{NAME}.html">Watch the original version</a>.')
vo=sl('// ══ STUDIO VOICES ══','// ══ AUDIO (HD mix')
assert vo.count("const VO_DIR='/hd/audio/episode-1/';")==1
vo=vo.replace("const VO_DIR='/hd/audio/episode-1/';",f"const VO_DIR='/hd/audio/{NAME}/';")
mp=R+f'hd/audio/{NAME}/manifest.json'
vo=vo.replace('/*__VO__*/{}',open(mp).read() if os.path.exists(mp) else '{}');vo=re.sub(r"const VO_VER='\d+';","const VO_VER='1';",vo)
core=sl('let AC=null,master=null','function tone(f,d,v,tp,when)')
music=sl('function semis(','// ══ DRAWING HELPERS ══')
assert music.count("if(!m||m==='none'||!MOODS[m])return;")==1 and music.count('const mood=MOODS[m];')==1
music=music.replace("if(!m||m==='none'||!MOODS[m])return;","if(!HDM(m))return;").replace('const mood=MOODS[m];','const mood=HDM(m);')
helpers=sl("const OUT=",'// ══ SPRITES')
farm=sl('function par(p,fn)','const JTREES')
assert farm.count('drawPalm(566,GY,0.95);')==1
farm='let NOPALM=false;\n'+farm.replace('drawPalm(566,GY,0.95);','if(!NOPALM)drawPalm(566,GY,0.95);')
sets=open(HERE+'special_eight_sets.js').read()
bgs=open(HERE+'episode_bgs.js').read().replace('/*__FARM__*/',farm).replace('/*__SETS__*/',sets)
cap=sl('// ══ CAPTIONS (screen space) ══','// ══ RENDER ══');assert cap.count("NAMECOL[line.who]||'#ffcc02'")==2
cap=cap.replace("NAMECOL[line.who]||'#ffcc02'",'nameCol(line.who)')
tv=sl('// ══ TV MODE ══','//__VOICE__')
ctl=T[T.index('function fmtTime'):T.rindex('requestAnimationFrame(loop);')+len('requestAnimationFrame(loop);')]
assert S.count('measure(sc,lt);')==1 and S.count("const NAMECOL={")==1
S=S.replace('measure(sc,lt);','LT=lt;measure(sc,lt);')   # the special's jump code reads the scene clock from LT
S=S.replace("const NAMECOL={","const NAMECOL={'THE BARK LADY':'#f3c6e8',")
shell=S.replace('/*__TV__*/',tv).replace('/*__HELPERS__*/',helpers).replace('/*__BGS__*/\nconst EPN=/*__EPN__*/0,WHO2KEY=/*__WHO__*/{};',"const EPN='s8',WHO2KEY=WHO_KEY;\n"+bgs).replace('/*__VO__*/',vo).replace('/*__AUDIOCORE__*/',core).replace('/*__MUSIC__*/',music).replace('/*__CAPTION__*/',cap).replace('/*__CONTROLS__*/',ctl)
assert '/*__' not in shell,re.findall(r'/\*__\w+__\*/',shell)
out=head+'<script>\n'+block+shell+'\n</script>\n<script src="/support.js" defer></script>\n</body>\n</html>\n'
open(R+f'hd/{NAME}.html','w').write(out)
print('built',NAME,len(out))
