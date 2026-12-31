#!/usr/bin/env python3
"""
Cranky Chickens cast check.
The characters are etched in stone in brand/cast.js. Every page carries its own copy
of the drawing functions; this compares each copy to the canon.
Run: python3 scripts/cast-check.py            (strict for hd/ pages, report for the rest)
     python3 scripts/cast-check.py --strict   (fail on any page that differs)
A copy passes if the drawing is the same. Whitespace, the beak variable name and
Pearl's older no-walk version (same shapes) do not count as differences.
"""
import re, sys, glob, os

NAMES = ['dChicken', 'dHen', 'dJaguar', 'dBarb', 'dKevin', 'dIguana', 'dCrab', 'dCorn']
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

def body(src, name):
    m = re.search(r'function ' + name + r'\(', src)
    if not m: return None
    i = src.index('{', m.end()); depth = 0
    for j in range(i, len(src)):
        if src[j] == '{': depth += 1
        elif src[j] == '}':
            depth -= 1
            if depth == 0: return src[m.start():j + 1]
    return None

def norm(b, name):
    b = re.sub(r'\s+', '', b).replace('beakOpen', 'bo')
    if name == 'dHen':
        # older copies have no walk cycle; the shapes are identical
        b = b.replace('functiondHen(x,y,fr,fc=1,talk=false)', 'functiondHen(x,y,fr,fc=1,talk=false,walk=false)')
        b = b.replace('ctx.translate(0,-Math.sin(fr*0.07)*1.5);', 'constbob=walk?Math.abs(Math.sin(fr*0.22))*3:Math.sin(fr*0.07)*1.5;ctx.translate(0,-bob);')
        b = b.replace("ctx.fillStyle='#ffaa33';ctx.fillRect(-6,-2,3,3);ctx.fillRect(3,-2,3,3);", "constls=walk?Math.sin(fr*0.25)*3:0;ctx.fillStyle='#ffaa33';ctx.fillRect(-6+ls,-2,3,3);ctx.fillRect(3-ls,-2,3,3);")
    return b

canon_src = open(os.path.join(ROOT, 'brand', 'cast.js')).read()
CANON = {n: norm(body(canon_src, n), n) for n in NAMES}
strict_all = '--strict' in sys.argv
failed = 0; differs = []; checked = 0
os.chdir(ROOT)
for f in sorted(glob.glob('**/*.html', recursive=True)):
    if f.startswith('node_modules'): continue
    src = open(f, errors='ignore').read()
    bad = []
    for n in NAMES:
        b = body(src, n)
        if b is None: continue
        checked += 1
        if norm(b, n) != CANON[n]: bad.append(n)
    if bad:
        differs.append((f, bad))
        if strict_all or f.startswith('hd/'): failed += 1
# HD pages that wrap an original: the whole original script block (scenes, backgrounds, every character drawing)
# must be inside the HD page byte for byte.
WRAPPED = {'hd/movie-3.html': 'shows/movie-3.html'}
WRAPPED.update({'hd/episode-%d.html' % n: 'shows/episode-%d.html' % n for n in range(2, 11)})
WRAPPED['hd/special-eight.html'] = 'shows/special-eight.html'
for hd, orig in WRAPPED.items():
    if not os.path.exists(hd): continue
    o = open(orig, errors='ignore').read(); h = open(hd, errors='ignore').read()
    block = o[o.index("const C=document.getElementById('c'),ctx=C.getContext('2d');"):o.index('// ══ RENDER ══')]
    if block in h: print(f'  ✅ {hd} carries the original {orig} unchanged ({len(block)} characters)')
    else:
        print(f'  ❌ {hd} no longer matches {orig}: rebuild it with scripts/hd-build'); failed += 1
print(f'Cast check: {checked} character drawings compared to brand/cast.js')
for f, bad in differs:
    mark = '❌' if (strict_all or f.startswith('hd/')) else '⚠️ '
    print(f'  {mark} {f}: {", ".join(bad)} differ from the canon')
if not differs: print('  ✅ every copy matches')
if failed:
    print(f'❌ {failed} page(s) must be fixed'); sys.exit(1)
print('✅ Cast check passed' + ('' if not differs else ' (pages marked ⚠️ are older variants, not enforced yet)'))
