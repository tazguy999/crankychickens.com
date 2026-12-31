# Builds hd/episode-N.html for the older episodes (2 to 10): the original episode's script block, byte for byte,
# wrapped in the HD shell (episode_shell.js) with pieces shared from template.html and the HD sets in episode_bgs.js + sets/*.js.
# usage: python3 scripts/hd-build/build_episodes.py [N ...]
import re,json,os,sys,glob
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
R=os.path.abspath(HERE+'../..')+'/'
EPS={2:'Invasion of the Corn Snatchers',3:'The Pointy-Eared Situation',4:'The War of the Roses',5:'A Knight to Remember',6:'Ball of America',7:'The Longest Wait',8:'The Longest Line',9:'Eleven',10:'Pas de Cluck'}
T=open(HERE+'template.html').read();S=open(HERE+'episode_shell.js').read()
def sl(a,b,src=T):
    i=src.index(a);j=src.index(b,i);return src[i:j]
def build(n):
    M=open(R+f'shows/episode-{n}.html').read();title=EPS[n]
    a=M.index("const C=document.getElementById('c')");b=M.index('// ══ RENDER ══');block=M[a:b]
    rend=M[b:M.index('function fmtTime',b)]
    m=re.search(r"\?\((\{[^}]*\})\[line\.who\]",rend)
    who=m.group(1) if m else 'WHO_KEY'
    total=0
    mm=re.search(r'<div id="timeLbl">([^<]*)</div>',M);tl=mm.group(1) if mm else '0:00'
    ch=re.search(r'<div id="chapters">.*?</div>',M,re.S)
    chapters=ch.group(0) if ch else '<div id="chapters"></div>'
    head=T[:T.index('<script>\nconst C=')]
    def rep(x,y,c=1):
        nonlocal head
        assert head.count(x)==c,(x[:60],head.count(x));head=head.replace(x,y)
    rep('<title>Cranky Chickens Remastered: Episode 1, The Corn Must Flow</title>',f'<title>Cranky Chickens Remastered: Episode {n}, {title}</title>')
    rep('<meta property="og:title" content="Cranky Chickens Remastered: Episode 1, The Corn Must Flow">',f'<meta property="og:title" content="Cranky Chickens Remastered: Episode {n}, {title}">')
    rep('<meta property="og:description" content="The corn is gone. All 47 pieces. Someone will answer for this. The pilot, remastered in widescreen HD.">',f'<meta property="og:description" content="The Adventures of Cranky Chickens, Episode {n}: {title}. Remastered in widescreen HD.">')
    rep('<div id="bigTxt">Episode One: "The Corn Must Flow"</div>',f'<div id="bigTxt">Episode {n}: "{title}"</div>')
    rep('<div id="timeLbl">0:00 / 15:30</div>',f'<div id="timeLbl">{tl}</div>')
    rep('<div id="epTitle">Episode One: "The Corn Must Flow" &middot; Remastered &middot; 15 min</div>',f'<div id="epTitle">Episode {n}: "{title}" &middot; Remastered</div>')
    i=head.index('<div id="chapters">');j=head.index('</div>',head.index('Credits</button>'))+6
    head=head[:i]+chapters+head[j:]
    rep('Same script, same timing, same voices and the same character drawings as the original pilot. New widescreen picture, backgrounds, camera work and music. <a href="/shows/adventures-pilot.html">Watch the original version</a>.',f'Same script, same timing and the same character drawings as the original episode. New widescreen picture, backgrounds, camera work, sound mix and recorded voices. <a href="/shows/episode-{n}.html">Watch the original version</a>.')
    vo=sl('// ══ STUDIO VOICES ══','// ══ AUDIO (HD mix')
    assert vo.count("const VO_DIR='/hd/audio/episode-1/';")==1
    vo=vo.replace("const VO_DIR='/hd/audio/episode-1/';",f"const VO_DIR='/hd/audio/episode-{n}/';")
    mp=R+f'hd/audio/episode-{n}/manifest.json'
    vo=vo.replace('/*__VO__*/{}',open(mp).read() if os.path.exists(mp) else '{}');vo=re.sub(r"const VO_VER='\d+';","const VO_VER='2';",vo)
    core=sl('let AC=null,master=null','function tone(f,d,v,tp,when)')
    music=sl('function semis(','// ══ DRAWING HELPERS ══')
    music=music.replace("if(!m||m==='none'||!MOODS[m])return;","if(!HDM(m))return;").replace('const mood=MOODS[m];','const mood=HDM(m);')
    helpers=sl("const OUT=",'// ══ SPRITES')
    farm=sl('function par(p,fn)','const JTREES')
    farm='let NOPALM=false;\n'+farm.replace('drawPalm(566,GY,0.95);','if(!NOPALM)drawPalm(566,GY,0.95);')
    sets=''.join(open(f).read() for f in sorted(glob.glob(HERE+'sets/*.js')))
    bgs=open(HERE+'episode_bgs.js').read().replace('/*__FARM__*/',farm).replace('/*__SETS__*/',sets).replace('/*__EPN__*/0',str(n)).replace('/*__WHO__*/{}',who)
    cap=sl('// ══ CAPTIONS (screen space) ══','// ══ RENDER ══').replace("NAMECOL[line.who]||'#ffcc02'",'nameCol(line.who)')
    tv=sl('// ══ TV MODE ══','//__VOICE__')
    ctl=T[T.index('function fmtTime'):T.rindex('requestAnimationFrame(loop);')+len('requestAnimationFrame(loop);')]
    shell=S.replace('/*__TV__*/',tv).replace('/*__HELPERS__*/',helpers).replace('/*__BGS__*/\nconst EPN=/*__EPN__*/0,WHO2KEY=/*__WHO__*/{};',f'const EPN={n},WHO2KEY={who};\n'+bgs).replace('/*__VO__*/',vo).replace('/*__AUDIOCORE__*/',core).replace('/*__MUSIC__*/',music).replace('/*__CAPTION__*/',cap).replace('/*__CONTROLS__*/',ctl)
    assert '/*__' not in shell,re.findall(r'/\*__\w+__\*/',shell)
    out=head+'<script>\n'+block+shell+'\n</script>\n<script src="/support.js" defer></script>\n</body>\n</html>\n'
    open(R+f'hd/episode-{n}.html','w').write(out)
    print('built episode',n,len(out),'who-map:',who[:40])
for n in ([int(x) for x in sys.argv[1:]] or sorted(EPS)):build(n)
