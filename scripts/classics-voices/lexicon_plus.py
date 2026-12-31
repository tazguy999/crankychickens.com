#!/usr/bin/env python3
"""The voice model silently SKIPS any word its dictionary lacks (asked, passed, exits, directions...).
This makes a copy of the model folder whose two English dictionaries also hold the missing words found in
the given line files, built from the word they come from (ask + ed, exit + s). Anything it cannot build is printed:
reword that line or add the word to EXTRA below.
usage: python3 lexicon_plus.py <kokoro dir> <new dir> lines.json [lines.json ...]"""
import json,os,re,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','hd-voices'))
from prep import prep
src,dst=sys.argv[1],sys.argv[2];files=sys.argv[3:]
EXTRA={   # word -> phonemes, for anything the rules below cannot build (names, cut-off words)
 'gb':{'kevin':'k ˈ ɛ v ɪ n','gerald':'ʤ ˈ ɛ ɹ ə l d','camilla':'k ə m ˈ ɪ l ə','cassilda':'k ə s ˈ ɪ l d ə','carcosa':'k ɑ ː k ˈ Q s ə','rea':'ɹ ˈ i ː'},
 'us':{'kevin':'k ˈ ɛ v ɪ n','gerald':'ʤ ˈ ɛ ɹ ə l d','camilla':'k ə m ˈ ɪ l ə','cassilda':'k ə s ˈ ɪ l d ə','carcosa':'k ɑ ɹ k ˈ O s ə','rea':'ɹ ˈ i'}}
# Words built from other words or from sounds. A plain token is a dictionary word; a token starting with = is
# raw phonemes (written the British way; the long mark is dropped for the US dictionary); a dict gives each its own.
# Every entry here is always added, whether or not a line file uses it (the recorder respells Tulum and Plié).
COMPOSE={
 'aaa':['ah'],'aah':['ah'],'arr':['are'],'awoo':['=ə w ˈ u ː'],'bawk':['=b ˈ ɔ ː k'],'beatingu':['beating','you'],
 'blech':['=b l ˈ ɛ k'],'bloomington':['bloom','=ɪ ŋ t ə n'],'butterburger':['butter','burger'],'cady':['=k ˈ A d i'],
 'charliescope':['charlie','scope'],'choo':['chew'],"culver's":[{'us':'k ˈ ʌ l v ə ɹ z','gb':'k ˈ ʌ l v ə z'}],
 'de':['=d ə'],'deux':['duh'],'diretor':[{'us':'d ɪ ɹ ˈ ɛ t ə ɹ','gb':'d ɪ ɹ ˈ ɛ t ə'}],'dmv':['d','m','v'],'dmz':['d','m','z'],
 'druh':['=d ɹ ˈ ʌ'],'guh':['=ɡ ˈ ʌ'],'ruh':['=ɹ ˈ ʌ'],'un':['=ˈ ʌ n'],
 'ernesto':[{'us':'ɜ ɹ n ˈ ɛ s t O','gb':'ɜ ː n ˈ ɛ s t Q'}],'fernando':[{'us':'f ɜ ɹ n ˈ æ n d O','gb':'f ə n ˈ a n d Q'}],
 'graydorn':['gray',{'us':'d ɔ ɹ n','gb':'d ɔ ː n'}],"graydorn's":['gray',{'us':'d ɔ ɹ n z','gb':'d ɔ ː n z'}],
 'helloo':['hello'],'hellooo':['hello'],'hmph':['=h ˈ ʌ m f'],'hollowbeak':['hollow','beak'],'hoo':['=h ˈ u ː'],
 'hypno':[{'us':'h ˈ ɪ p n O','gb':'h ˈ ɪ p n Q'}],'katseye':['cat','=s','eye'],'le':['=l ə'],'lou':['=l ˈ u ː'],
 'mmhmm':['=ə m h ˈ ʌ m'],'mmph':['=ˈ ʌ m f'],'pli':['=p l i ː ˈ A'],'pleeay':['=p l i ː ˈ A'],
 'pointington':['point','=ɪ ŋ t ə n'],'rawr':[{'us':'ɹ ˈ ɔ ɹ','gb':'ɹ ˈ ɔ ː'}],'reginald':['=ɹ ˈ ɛ ʤ ɪ n ə l d'],
 'rollercoaster':['roller','coaster'],'sheboygan':['=ʃ ɪ b ˈ Y ɡ ə n'],'shh':['=ʃ'],'smartest':['smart','=ɪ s t'],
 'ssera':['=s ˈ ɛ ɹ ə'],'sserafim':['=s ˈ ɛ ɹ ə f ɪ m'],'stra':['=s t ɹ ə'],'tegic':['=t ˈ i ː ʤ ɪ k'],'supa':['=s ˈ u ː p ə'],
 'batdorn':['bat',{'us':'d ɔ ɹ n','gb':'d ɔ ː n'}],'cecily':['=s ˈ ɛ s ɪ l i'],'croissant':[{'us':'k ɹ w ˌ ɑ s ˈ ɑ n t','gb':'k ɹ w ˈ a s Q n t'}],
 'donuts':[{'us':'d ˈ O n ə t s','gb':'d ˈ Q n ʌ t s'}],'donut':[{'us':'d ˈ O n ə t','gb':'d ˈ Q n ʌ t'}],
 'tulum':['=t u ː l ˈ u ː m'],'tuloom':['=t u ː l ˈ u ː m'],'unrattle':['=ʌ n','rattle'],'whirlyball':['whirly','ball']}
def compose(w,d,k):
    out=[]
    for i,t in enumerate(COMPOSE[w]):
        if isinstance(t,dict):p=t[k]
        elif t.startswith('='):p=t[1:] if k=='gb' else t[1:].replace(' ː','')
        else:
            p=d.get(t)
            if not p:return None
        if i and any('ˈ' in x for x in out):p=p.replace('ˈ','ˌ')
        out.append(p)
    return ' '.join(out)
VOICELESS=set('ptkfθ');SIB=('s','z','ʃ','ʒ','ʧ','ʤ')
def load(p):
    d={}
    for ln in open(p,encoding='utf-8'):
        a=ln.rstrip('\n').split(' ',1)
        if len(a)==2:d.setdefault(a[0].lower(),a[1])
    return d
def build(w,d,gb):
    def ph(b):return d.get(b)
    c=[]
    if w.endswith('ies'):c.append((w[:-3]+'y','z'))
    if w.endswith('es'):c.append((w[:-2],'ɪ z'))
    if w.endswith('s'):c.append((w[:-1],None))
    if w.endswith('ied'):c.append((w[:-3]+'y','d'))
    if w.endswith('ed'):c+= [(w[:-2],'ED'),(w[:-1],'ED')]+([(w[:-3],'ED')] if len(w)>4 and w[-3]==w[-4] else [])
    if w.endswith('ing'):c+= [(w[:-3],'ɪ ŋ'),(w[:-3]+'e','ɪ ŋ')]+([(w[:-4],'ɪ ŋ')] if len(w)>5 and w[-4]==w[-5] else [])
    if w.endswith('ier'):c.append((w[:-3]+'y','ə' if gb else 'ɚ'))
    if w.endswith('iest'):c.append((w[:-4]+'y','ɪ s t'))
    if w.endswith('er'):c+= [(w[:-2],'ə' if gb else 'ɚ'),(w[:-1],'ə' if gb else 'ɚ')]
    if w.endswith('ly'):c.append((w[:-2],'l i'))
    if w.endswith("'s"):c.append((w[:-2],None))
    for base,suf in c:
        p=ph(base)
        if not p:continue
        last=p.split()[-1]
        if suf is None:suf='ɪ z' if last in SIB else ('s' if last in VOICELESS else 'z')
        if suf=='ED':suf='ɪ d' if last in('t','d') else ('t' if (last in VOICELESS or last in('s','ʃ','ʧ')) else 'd')
        return p+' '+suf
    return None
words=set()
for f in files:
    for L in json.load(open(f)):
        for w in re.findall(r"[a-z]+(?:'[a-z]+)?",prep(L['text']).lower()):words.add(w)
os.makedirs(dst,exist_ok=True)
for n in os.listdir(src):
    if n.startswith('lexicon-') and n.endswith('-en.txt'):continue
    t=os.path.join(dst,n)
    if not os.path.lexists(t):os.symlink(os.path.abspath(os.path.join(src,n)),t)
for k in ('gb','us'):
    name='lexicon-%s-en.txt'%k;d=load(os.path.join(src,name));add=[];bad=[]
    for w in sorted(words|set(COMPOSE)):
        if w in d:continue
        p=EXTRA[k].get(w) or (compose(w,d,k) if w in COMPOSE else None) or build(w,d,k=='gb')
        (add if p else bad).append((w,p))
    with open(os.path.join(dst,name),'w',encoding='utf-8') as o:
        o.write(open(os.path.join(src,name),encoding='utf-8').read().rstrip('\n')+'\n')
        for w,p in add:o.write(w+' '+p+'\n')
    print(k,'added',len(add),[w for w,_ in add]);print(k,'STILL MISSING',[w for w,_ in bad])
