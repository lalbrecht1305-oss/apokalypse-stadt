# Baut aus den Quelldateien eine einzige HTML-Datei (offline spielbar) und eine Online-Variante (three.js vom CDN).
# Aufruf: python3 src/bauen.py   (im Projektordner; three.js 0.149 unter node_modules, siehe LIESMICH.txt)
import os, sys, base64
S = os.path.dirname(os.path.abspath(__file__)); P = os.path.dirname(S)
rd = lambda *a: open(os.path.join(*a), encoding='utf-8').read()
FILES = [f for f in rd(S, 'reihenfolge.txt').split() if f]
js = '\n'.join(rd(S, f) for f in FILES)
three = rd(P, 'node_modules/three/build/three.min.js')
data = 'const MAPDATA=' + rd(S, 'moringen.json') + ';'
if os.path.exists(os.path.join(S, 'welt.json')): data += 'const WORLD=' + rd(S, 'welt.json') + ';'
css = rd(S, 'style.css')
for name in ('barlow-condensed-latin-600-normal', 'barlow-condensed-latin-700-normal', 'barlow-latin-400-normal', 'barlow-latin-600-normal'):
    fam = 'barlow-condensed' if 'condensed' in name else 'barlow'
    f = os.path.join(P, 'node_modules/@fontsource', fam, 'files', name + '.woff2')
    if ('{{' + name + '}}') in css: css = css.replace('{{' + name + '}}', 'data:font/woff2;base64,' + base64.b64encode(open(f, 'rb').read()).decode())
def page(threetag, extra=''):
    return f'''<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>Apokalypse-Stadt – Testversion (Moringen)</title>
{extra}
<meta name="theme-color" content="#0f1a20"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Apokalypse-Stadt">
<style>{css}</style></head>
<body>{rd(S, 'body.html')}
{threetag}
<script>{data}</script>
<script>{js}</script>
</body></html>'''
os.makedirs(os.path.join(P, 'dist'), exist_ok=True)
def out(n, h):
    os.makedirs(os.path.dirname(os.path.join(P, 'dist', n)), exist_ok=True)
    open(os.path.join(P, 'dist', n), 'w', encoding='utf-8').write(h); print(n, len(h.encode()) // 1024, 'KB')
out('Apokalypse-Stadt Testversion.html', page(f'<script>{three}</script>'))
meta = '<meta name="claude:search" content="Spielbare Testversion eines Aufbauspiels: Man baut eine verwilderte Stadt nach der Apokalypse wieder auf, indem man echte Alltagsaufgaben wie Sport, Lernen oder Aufräumen erledigt. Mit Alltag-Modus (echte Tage, Timer, Kamera), 3D-Stadt, Karte von Moringen, Weltkarte. Motivations-App, Habit-Tracker als Spiel.">'
out('online.html', page('<script src="https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js"></script>', meta))
if os.path.exists(os.path.join(S, 'pwa')):
    out('PWA/index.html', page(f'<script>{three}</script>', '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">'))
    import shutil
    import hashlib
    ver = hashlib.sha1((js + css + data).encode()).hexdigest()[:10]
    for f in os.listdir(os.path.join(S, 'pwa')):
        shutil.copy(os.path.join(S, 'pwa', f), os.path.join(P, 'dist/PWA', f))
    q = os.path.join(P, 'dist/PWA/sw.js'); t = open(q, encoding='utf-8').read().replace('__VERSION__', ver); open(q, 'w', encoding='utf-8').write(t)
