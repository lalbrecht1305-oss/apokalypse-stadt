# Baut aus den Quelldateien eine einzige HTML-Datei (offline spielbar) und eine Online-Variante (three.js vom CDN).
# Aufruf: python3 src/bauen.py   (im Projektordner; three.js 0.149 unter node_modules, siehe LIESMICH.txt)
import os, sys, base64, re
S = os.path.dirname(os.path.abspath(__file__)); P = os.path.dirname(S)
rd = lambda *a: open(os.path.join(*a), encoding='utf-8').read()
FILES = [f for f in rd(S, 'reihenfolge.txt').split() if f]
js = '\n'.join(rd(S, f) for f in FILES)
three = rd(P, 'node_modules/three/build/three.min.js')
karte = rd(P, 'node_modules/maplibre-gl/dist/maplibre-gl.js')
data = 'const WORLD=' + rd(S, 'welt.json') + ';'
css = '.maplibregl-canvas-container,.maplibregl-canvas{position:absolute;left:0;top:0}.maplibregl-canvas-container.maplibregl-interactive{cursor:grab;user-select:none}.maplibregl-canvas-container.maplibregl-touch-zoom-rotate.maplibregl-touch-drag-pan,.maplibregl-canvas-container.maplibregl-touch-zoom-rotate.maplibregl-touch-drag-pan .maplibregl-canvas{touch-action:none}.maplibregl-canvas-container.maplibregl-interactive:active{cursor:grabbing}' + rd(S, 'style.css')
for name in ('barlow-condensed-latin-600-normal', 'barlow-condensed-latin-700-normal', 'barlow-latin-400-normal', 'barlow-latin-600-normal'):
    fam = 'barlow-condensed' if 'condensed' in name else 'barlow'
    f = os.path.join(P, 'node_modules/@fontsource', fam, 'files', name + '.woff2')
    if ('{{' + name + '}}') in css: css = css.replace('{{' + name + '}}', 'data:font/woff2;base64,' + base64.b64encode(open(f, 'rb').read()).decode())
# Browser vor 2021 (Android-Handys ohne aktuelle WebView) kennen inset: nicht, die Seite bliebe dunkel. Deshalb ausschreiben.
def inset(m):
    v = m.group(2).split(); o = v[0]; r = v[1] if len(v) > 1 else o; u = v[2] if len(v) > 2 else o; l = v[3] if len(v) > 3 else r
    return f'{m.group(1)}top:{o};right:{r};bottom:{u};left:{l}'
css = re.sub(r'([{;])\s*inset:([^;}]+)', inset, css)
ALT = "<script>try{new Function('a','return a?.b??1')}catch(e){var s=document.getElementById('loadtxt');if(s)s.innerHTML='Dein Handy braucht erst ein Update: Bitte im Play Store <b>Android System WebView</b> und <b>Chrome</b> aktualisieren, dann neu starten.'}</script>"
def page(threetag, extra=''):
    return f'''<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>Apokalypse-Stadt</title>
{extra}
<meta name="theme-color" content="#0f1a20"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Apokalypse-Stadt">
<style>{css}</style></head>
<body>{rd(S, 'body.html')}
{ALT}
{threetag}
<script>{data}</script>
<script>{js}</script>
</body></html>'''
os.makedirs(os.path.join(P, 'dist'), exist_ok=True)
def out(n, h):
    os.makedirs(os.path.dirname(os.path.join(P, 'dist', n)), exist_ok=True)
    open(os.path.join(P, 'dist', n), 'w', encoding='utf-8').write(h); print(n, len(h.encode()) // 1024, 'KB')
if os.path.exists(os.path.join(S, 'pwa')):
    out('PWA/index.html', page('<script src="three.js"></script><script src="karte.js"></script>', '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">'))
    import shutil
    import hashlib
    ver = hashlib.sha1((js + css + data).encode()).hexdigest()[:10]
    for f in os.listdir(os.path.join(S, 'pwa')):
        shutil.copy(os.path.join(S, 'pwa', f), os.path.join(P, 'dist/PWA', f))
    out('PWA/three.js', three); out('PWA/karte.js', karte.replace('//# sourceMappingURL=maplibre-gl.js.map', '')); shutil.copy(os.path.join(S, 'daten/orte.json'), os.path.join(P, 'dist/PWA/orte.json')); shutil.copy(os.path.join(S, 'daten/foto.bin'), os.path.join(P, 'dist/PWA/foto.bin'))
    q = os.path.join(P, 'dist/PWA/sw.js'); t = open(q, encoding='utf-8').read().replace('__VERSION__', ver); open(q, 'w', encoding='utf-8').write(t)

# Fassung für die echte App: gleiche Dateien, dazu die Brücke zu den Handy-Funktionen, ohne Service Worker
import subprocess
if os.path.exists(os.path.join(P, 'node_modules/@capacitor/core')):
    out('App/index.html', page('<script src="three.js"></script><script src="karte.js"></script><script src="bruecke.js"></script>'))
    for f in ('three.js', 'karte.js', 'orte.json', 'foto.bin'): shutil.copy(os.path.join(P, 'dist/PWA', f), os.path.join(P, 'dist/App', f))
    shutil.copy(os.path.join(S, 'app/privacypolicy.html'), os.path.join(P, 'dist/App/privacypolicy.html'))
    subprocess.run([os.path.join(P, 'node_modules/.bin/esbuild'), os.path.join(S, 'app/bruecke.js'), '--bundle', '--minify', '--format=iife', '--target=safari15', '--outfile=' + os.path.join(P, 'dist/App/bruecke.js'), '--log-level=warning'], check=True)
