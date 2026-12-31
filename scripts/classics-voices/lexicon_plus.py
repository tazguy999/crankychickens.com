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
    for w in sorted(words):
        if w in d:continue
        p=EXTRA[k].get(w) or build(w,d,k=='gb')
        (add if p else bad).append((w,p))
    with open(os.path.join(dst,name),'w',encoding='utf-8') as o:
        o.write(open(os.path.join(src,name),encoding='utf-8').read().rstrip('\n')+'\n')
        for w,p in add:o.write(w+' '+p+'\n')
    print(k,'added',len(add),[w for w,_ in add]);print(k,'STILL MISSING',[w for w,_ in bad])
