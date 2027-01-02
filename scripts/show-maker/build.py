#!/usr/bin/env python3
"""Builds maker.html (the Show Maker) from the episode engine and this folder's page code.

  python3 scripts/show-maker/build.py

The cast drawings, voices, music and scene builder are lifted unchanged from shows/movie-3.html, and the city
from shows/s2-episode-1.html, so a fix to either is picked up by building again. head.html is the page and its
styles; tail.js is everything the maker adds. Do not edit maker.html by hand.
"""
import os
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(os.path.dirname(HERE))
rd=lambda *p: open(os.path.join(*p),encoding='utf-8').read()
m=rd(ROOT,'shows','movie-3.html'); s2=rd(ROOT,'shows','s2-episode-1.html')
def cut(src,a,b,inc_b=False):
    i=src.index(a); j=src.index(b,i)
    return src[i:j+(len(b) if inc_b else 0)]
eng=cut(m,"const C=document.getElementById('c')","const OPEN=[")
eng=eng.replace(cut(eng,"// ══ CC WATCH BEACON ══","let voicesOn=true"),'')      # this page is not an episode
assert eng.count("function drawActors(")==1
eng=eng.replace("function drawActors(","function drawActorsMovie(")                # the maker draws actors itself (sizes)
fxs=cut(m,"function oRing(","const PAPER=")
rend=cut(m,"function bubbleRect(","function fmtTime(")
assert rend.count("function render(){")==1 and rend.count("stateAt(sc,lt);")==1
rend=rend.replace("function render(){","function renderShow(){").replace("stateAt(sc,lt);","stateAt(sc,lt);applySizes(sc,lt);")
city="const PI=Math.PI;\n"+cut(s2,"function rr(x,y,w,h,r,col,stroke)","\n",True)+cut(s2,"const CITY=[","function cityFx(")
tail=rd(HERE,'tail.js'); assert tail.count('/*RENDER*/')==1
js="let SC=[],TOTAL=1,curSceneIdx=0;\n"+eng+"\n// ── big moments (from the movie) ──\n"+fxs+"\n// ── the city (from Season 2, Episode 1) ──\n"+city+tail.replace('/*RENDER*/',rend)
assert '</script' not in js.lower()
out=rd(HERE,'head.html')+js+"\n</script>\n</body>\n</html>\n"
open(os.path.join(ROOT,'maker.html'),'w',encoding='utf-8').write(out)
print('maker.html',len(out),'bytes')
