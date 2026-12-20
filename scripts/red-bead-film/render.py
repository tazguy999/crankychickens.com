#!/usr/bin/env python3
"""Films film.html into an MP4. Usage: render.py OUT.mp4 [--stills] [--scene N ...]
Takes its four demo screenshots from the real page at hatch/consultancy/red-bead/index.html.
Needs: playwright (python), Chrome, ffmpeg, numpy."""
import asyncio, base64, os, subprocess, sys, wave
import numpy as np
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
PAGE = 'file://' + os.path.join(ROOT, 'hatch/consultancy/red-bead/index.html'); FILM = 'file://' + os.path.join(HERE, 'film.html')
WORK = os.environ.get('FILM_WORK', '/tmp/red-bead-film'); FPS = 30
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
ENC = ['-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', str(FPS)]

async def shots(b):
    """Play the real page and photograph four parts of it."""
    pg = await b.new_page(viewport={'width': 860, 'height': 1000}, device_scale_factor=1.5)
    await pg.goto(PAGE); await pg.add_style_tag(content='*{animation:none!important}')
    await pg.click('text=Take the job'); await pg.click('text=Clock in for day 1')
    await pg.click('text=Dip the paddle'); await pg.wait_for_timeout(1100); await pg.click('text=Clock in for day 2')
    await pg.click('text=Dip the paddle'); await pg.wait_for_timeout(1100)
    out = {'job': await pg.locator('.tool').screenshot(type='png')}
    await pg.click('text=Clock in for day 3'); await pg.click('text=Dip the paddle'); await pg.wait_for_timeout(1100)
    await pg.click('text=Report to the foreman')
    for _ in range(3): await pg.click('#stage .row button'); await pg.wait_for_timeout(1100)
    await pg.click('text=See what actually happened'); await pg.wait_for_timeout(700)
    out['chart'] = await pg.locator('#debrief .card').first.screenshot(type='png')
    await pg.click('#run1k'); out['lab'] = await pg.locator('#lab .card').first.screenshot(type='png')
    await pg.fill('#share', '5'); await pg.dispatch_event('#share', 'input'); await pg.click('#runBox')
    out['box'] = await pg.locator('#lab .card').nth(1).screenshot(type='png')
    await pg.close()
    return {k: 'data:image/png;base64,' + base64.b64encode(v).decode() for k, v in out.items()}

def music(path, total, scenes):
    """A calm corporate bed: slow pad, soft piano, a chime under each big word."""
    sr = 44100; n = int(total * sr); t = np.arange(n) / sr; L = np.zeros(n); R = np.zeros(n)
    def note(f, start, dur, amp, pan=0.5, kind='piano'):
        i0 = int(start * sr); m = min(int(dur * sr), n - i0)
        if m <= 0: return
        tt = np.arange(m) / sr
        if kind == 'piano': w = (np.sin(2*np.pi*f*tt) + .45*np.sin(4*np.pi*f*tt) + .18*np.sin(6*np.pi*f*tt)) * np.exp(-tt*2.2) * np.minimum(1, tt/.008)
        elif kind == 'bell': w = (np.sin(2*np.pi*f*tt) + .5*np.sin(2*np.pi*f*2.76*tt)*np.exp(-tt*3)) * np.exp(-tt*1.6) * np.minimum(1, tt/.004)
        else: w = (np.sin(2*np.pi*f*tt) + .3*np.sin(2*np.pi*f*1.003*tt) + .2*np.sin(4*np.pi*f*tt)) * np.minimum(1, tt/1.2) * np.minimum(1, (dur-tt)/1.2)
        L[i0:i0+m] += w*amp*(1-pan); R[i0:i0+m] += w*amp*pan
    hz = lambda mnum: 440 * 2 ** ((mnum - 69) / 12)
    beat = 60 / 76; bar = beat * 4
    prog = [[48, 55, 64, 67, 72], [45, 52, 60, 64, 69], [41, 53, 60, 65, 69], [43, 55, 59, 62, 67]]   # C, Am, F, G
    k = 0
    while k * bar < total - 9:
        ch = prog[k % 4]; s = k * bar
        for m in ch[:3]: note(hz(m), s, bar + 1.2, .035, .5, 'pad')
        for j, idx in enumerate([1, 2, 3, 4, 3, 2, 3, 2]): note(hz(ch[idx] + 12), s + j * beat / 2, 1.6, .05 if j % 2 else .07, .35 + .3 * (j % 2))
        k += 1
    end = total - 9
    for m in [48, 55, 64]: note(hz(m), end, 8.5, .05, .5, 'pad')
    for j, m in enumerate([60, 64, 67, 72, 76, 79, 84]): note(hz(m), end + j * .22, 5, .07, .3 + .06 * j, 'bell')
    for w in [2.2, 6.6, 29.2, 39.6, 63.1, 94.0]: note(hz(84), w, 3, .09, .5, 'bell'); note(hz(79), w + .12, 3, .06, .6, 'bell')
    fade = np.minimum(1, t / 1.5) * np.minimum(1, (total - t) / 1.2).clip(0, 1)
    st = np.stack([L, R], 1) * fade[:, None]; st = np.tanh(st * 1.6) * .7
    with wave.open(path, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(sr); f.writeframes((st * 32767).astype('<i2').tobytes())

async def main():
    args = sys.argv[1:]; out = args[0]; stills = '--stills' in args
    only = [int(a) for a in args[1:] if a.isdigit()]
    os.makedirs(WORK, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        sh = await shots(b)
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(FILM); await pg.wait_for_function('window.ready===true')
        await pg.evaluate('m => film.loadShots(m)', sh)
        scenes = await pg.evaluate('film.scenes'); total = await pg.evaluate('film.total')
        if stills:
            for t in [float(a) for a in args if a.replace('.', '').isdigit() and a != args[0]]:
                d = await pg.evaluate('t => film.jpeg(t)', t); open(os.path.join(WORK, 'still-%06.2f.jpg' % t), 'wb').write(base64.b64decode(d.split(',')[1]))
            print('errors', errs); await b.close(); return
        for i, (a, e) in enumerate(scenes):
            dst = os.path.join(WORK, 'scene%02d.mp4' % i)
            if only and i not in only and os.path.exists(dst): continue
            tmp = dst + '.part.mp4'
            ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-'] + ENC + [tmp], stdin=subprocess.PIPE)
            for f in range(round((e - a) * FPS)):
                d = await pg.evaluate('t => film.jpeg(t)', a + f / FPS); ff.stdin.write(base64.b64decode(d.split(',')[1]))
            ff.stdin.close()
            if ff.wait() != 0: raise SystemExit('ffmpeg failed on scene %d' % i)
            os.replace(tmp, dst); print('scene', i, 'done', flush=True)
        await b.close()
        if errs: raise SystemExit('page errors: %s' % errs)
    lst = os.path.join(WORK, 'list.txt'); open(lst, 'w').write(''.join("file '%s'\n" % os.path.join(WORK, 'scene%02d.mp4' % i) for i in range(len(scenes))))
    music(os.path.join(WORK, 'music.wav'), total, scenes)
    silent = os.path.join(WORK, 'silent.mp4')
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', silent])
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', silent, '-i', os.path.join(WORK, 'music.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out])
    print('wrote', out, total, 'seconds')
asyncio.run(main())
