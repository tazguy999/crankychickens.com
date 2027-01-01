# Builds hd/movie-3.html: the original movie script block, byte for byte, wrapped in the HD shell (movie_shell.js) with pieces shared from template.html.
import re,json
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
R=os.path.abspath(HERE+'../..')+'/'
T=open(HERE+'template.html').read();M=open(R+'shows/movie-3.html').read();S=open(HERE+'movie_shell.js').read()
def sl(a,b,src=T):
    i=src.index(a);j=src.index(b,i);return src[i:j]
# --- page chrome from the HD template ---
head=T[:T.index('<script>\nconst C=')]
def rep(a,b,c=1):
    global head
    assert head.count(a)==c,(a[:60],head.count(a));head=head.replace(a,b)
rep('<title>Cranky Chickens Remastered: Episode 1, The Corn Must Flow</title>','<title>Cranky Chickens 3: The Movie, Remastered</title>\n<meta name="robots" content="noindex">')
rep('<meta property="og:title" content="Cranky Chickens Remastered: Episode 1, The Corn Must Flow">','<meta property="og:title" content="Cranky Chickens 3: The Movie, Remastered">')
rep('<meta property="og:description" content="The corn is gone. All 47 pieces. Someone will answer for this. The pilot, remastered in widescreen HD.">','<meta property="og:description" content="A whole movie, about one hour, with an intermission. There is no 1 or 2.">')
rep('<meta property="og:type" content="video.episode">','<meta property="og:type" content="video.movie">')
rep('<div id="bigTxt">Episode One: "The Corn Must Flow"</div>','<div id="bigTxt">Cranky Chickens 3: The Movie</div>')
rep('<button id="playBtn" aria-label="Play or pause">&#9654; PLAY</button>','<button id="playBtn" aria-label="Play or pause">&#9654; PLAY</button>\n    <button id="resumeBtn" style="display:none"></button>')
rep('<div id="timeLbl">0:00 / 15:30</div>','<div id="timeLbl">0:00 / 60:13</div>')
rep('<h1>THE ADVENTURES OF CRANKY CHICKENS</h1>','<h1>CRANKY CHICKENS 3: THE MOVIE</h1>')
rep('<div id="epTitle">Episode One: "The Corn Must Flow" &middot; Remastered &middot; 15 min</div>','<div id="epTitle">A whole movie &middot; about one hour &middot; with an intermission &middot; Remastered. There is no 1 or 2. Please do not look for them.</div>')
i=head.index('<div id="chapters">');j=head.index('</div>',head.index('Credits</button>'))+6
head=head[:i]+'<div id="chapters"></div>'+head[j:]
rep('Same script, same timing, same voices and the same character drawings as the original pilot. New widescreen picture, backgrounds, camera work and music. <a href="/shows/adventures-pilot.html">Watch the original version</a>.','Same script, same timing and the same drawings as the original movie. New widescreen picture, camera work, sound mix and recorded voices. <a href="/shows/movie-3.html">Watch the original version</a>.')
# --- the original movie, unchanged, up to its own player ---
a=M.index("const C=document.getElementById('c'),ctx=C.getContext('2d');");b=M.index('// ══ RENDER ══')
movie=M[a:b]
i=M.index('function tagOverlay(');j=M.index('function render(){',i);movie+=M[i:j]   # one overlay helper lived below the original player
# --- shell pieces shared with the Episode 1 player ---
vo=sl('// ══ STUDIO VOICES ══','// ══ AUDIO (HD mix')
assert vo.count("const VO_DIR='/hd/audio/episode-1/';")==1
vo=vo.replace("const VO_DIR='/hd/audio/episode-1/';","const VO_DIR='/hd/audio/movie-3/';")
man=open(R+'hd/audio/movie-3/manifest.json').read() if os.path.exists(R+'hd/audio/movie-3/manifest.json') else '{}'
vo=vo.replace('/*__VO__*/{}',man);vo=re.sub(r"const VO_VER='\d+';","const VO_VER='2';",vo)
core=sl('let AC=null,master=null','function tone(f,d,v,tp,when)')
music=sl('function semis(','// ══ DRAWING HELPERS ══')
assert music.count("if(!m||m==='none'||!MOODS[m])return;")==1 and music.count('const mood=MOODS[m];')==1
music=music.replace("if(!m||m==='none'||!MOODS[m])return;","if(!HDM(m))return;").replace('const mood=MOODS[m];','const mood=HDM(m);')
helpers=sl("const OUT=",'// ══ SPRITES')
farm=sl('function par(p,fn)','const JTREES')
assert farm.count('drawPalm(566,GY,0.95);')==1
farm='let NOPALM=false;\n'+farm.replace('drawPalm(566,GY,0.95);','if(!NOPALM)drawPalm(566,GY,0.95);')
bgs=open(HERE+'movie_bgs.js').read().replace('/*__FARM__*/',farm)
cap=sl('// ══ CAPTIONS (screen space) ══','// ══ RENDER ══');assert cap.count("NAMECOL[line.who]||'#ffcc02'")==2
cap=cap.replace("NAMECOL[line.who]||'#ffcc02'",'nameCol(line.who)')
tv=sl('// ══ TV MODE ══','//__VOICE__')
ctl=T[T.index('function fmtTime'):T.rindex('requestAnimationFrame(loop);')+len('requestAnimationFrame(loop);')]
shell=S.replace('/*__TV__*/',tv).replace('/*__HELPERS__*/',helpers).replace('/*__BGS__*/',bgs).replace('/*__VO__*/',vo).replace('/*__AUDIOCORE__*/',core).replace('/*__MUSIC__*/',music).replace('/*__CAPTION__*/',cap).replace('/*__CONTROLS__*/',ctl)
out=head+'<script>\n'+movie+shell+'\n</script>\n<script src="/support.js" defer></script>\n</body>\n</html>\n'
# A TV browser is sent to the video version of the movie (it cannot draw the live one smoothly). ?video=0 stays on the live page.
TVJUMP="<script>try{if(!/[?&]video=0/.test(location.search)&&!/[?&]tv=0/.test(location.search)&&(/[?&]tv=1/.test(location.search)||/SMART-TV|SmartTV|Tizen|Web0S|WebOS|NetCast|BRAVIA|HbbTV|VIDAA|AFT[A-Z]|Android TV|GoogleTV|CrKey|Viera|PhilipsTV|Hisense/i.test(navigator.userAgent)))location.replace('/hd/movie-3-video.html?tv=1');}catch(e){}</script>\n"
assert out.count('<head>\n')==1;out=out.replace('<head>\n','<head>\n'+TVJUMP)
open(R+'hd/movie-3.html','w').write(out)
print('built',len(out))
