// ===== Tutorial mit Rosa =====
const Tutorial = (() => {
  const $ = id => document.getElementById(id);
  let step = -1, waitFor = null;
  // Kurz halten: eine Sache pro Schritt, und das Wichtigste macht man gleich selbst
  const naechster = () => G.map.funk.slice().sort((a, b) => zumStadtplatz(a) - zumStadtplatz(b))[0];
  const STEPS = [
    { t: () => 'Hey, ich bin <b>Rosa</b>. Das hier war mal ' + (G.heim ? UI.esc(G.heim.name) : 'eine Stadt') + ', jetzt holt sich die Natur alles zurück. Hilfst du mir beim Wiederaufbau?', a: [['Klar, los geht’s', 1]], enter: () => { City.home(); City.spin(true); } },
    { t: 'Hier zählt nur, was du <b>im echten Leben</b> machst: Lernen bringt Holz, Sport bringt Stein, Handy weglegen stärkt die Mauer. Was ein Gebäude bringt, steht immer hinter dem <b>i</b>.', a: [['Probier ich aus', 2]], enter: () => { City.spin(false); City.home(); } },
    { t: 'Tipp auf die <b>Bibliothek</b> und such dir eine Aufgabe aus. Nur zum Üben, du musst sie jetzt nicht wirklich machen.', a: [], wait: 'task', enter: () => { UI.setView('city'); City.focus('bibliothek'); City.ctl.tox = City.ctl.toy = 0; } },
    { t: 'Stark! Hier oben steht dein <b>Tagesziel</b>: Aufgaben aus 3 verschiedenen Bereichen. Das reicht für einen guten Tag.', a: [['Weiter', 4]], hl: '#goal', enter: () => { UI.setView('city'); City.home(); } },
    { t: 'Je besser geprüft, desto mehr gibt es: <span class="badge auto">GEMESSEN</span> und <span class="badge foto">FOTO</span> bringen am meisten, <span class="badge timer">TIMER</span> etwas weniger. <span class="badge ehrlich">EHRLICH</span> hakst du selbst ab, davon zählt nur <b>eine</b> fürs Tagesziel.', a: [['Verstanden', 5]] },
    { t: () => { const f = naechster(); return f ? 'Pst, ein Funkspruch! <b>' + S[f.surv].name + '</b> sitzt hier fest: ' + UI.esc(f.poi) + ', etwa ' + UI.fmt(Math.round(Math.hypot(f.x - G.map.px, f.z - G.map.pz) * 1.3 / 10) * 10) + ' m von hier. Geh in den nächsten Tagen wirklich hin, dann kommt ' + (['mats', 'ben', 'kurt'].includes(f.surv) ? 'er' : 'sie') + ' mit.' : 'Auf der <b>Karte</b> tauchen Funksprüche auf. Geh wirklich hin, dann kommen neue Leute in deine Stadt.'; }, a: [['Alles klar', 6]], low: 1, frei: 1, enter: () => { UI.setView('map'); const f = naechster(); if (f) MapView.zeig(f); } },
    { t: 'Ein letzter Rat: Schau überall mindestens jeden zweiten Tag vorbei, sonst <b>verwildert</b> das Gebäude. Ich warne dich vorher, und eine Aufgabe holt es zurück. Auf gute Nachbarschaft!', a: [['Ich pass auf', 'end']], enter: () => { UI.setView('city'); City.home(); } },
  ];
  function start() { step = -1; G.tutorial.done = false; UI.closeModal(); UI.closeSheet(); UI.setView('city'); go(0); }
  function go(i) {
    step = i; const s = STEPS[i]; waitFor = s.wait || null;
    if (s.enter) s.enter();
    const el = $('tut'); el.classList.add('on');
    el.innerHTML = (s.wait || s.hl || s.frei ? '' : '<div class="dim"></div>') + '<div class="bub"><div class="ava">' + portrait('rosa') + '</div><div class="who">Rosa</div><div class="txt">' + (typeof s.t === 'function' ? s.t() : s.t) + '</div>' + (s.a.length ? '<div class="acts">' + s.a.map((a, k) => '<button data-k="' + k + '" class="' + (a[2] || '') + '">' + a[0] + '</button>').join('') + '</div>' : '') + '<div class="foot"><span class="dots">' + STEPS.map((_, k) => '<i class="' + (k <= i ? 'on' : '') + '"></i>').join('') + '</span><button id="tskip">Überspringen</button></div></div>';
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const a = s.a[+b.dataset.k][1];
      if (a === 'end') finish();
      else go(a);
    });
    $('tskip').onclick = finish;
    if (s.wait) el.querySelector('.bub').classList.add('waiting'); if (s.low) el.querySelector('.bub').classList.add('low');
    if (s.hl) { const ts = [...document.querySelectorAll(s.hl)]; if (ts.length) { const rs = ts.map(e => e.getBoundingClientRect()), r = { left: Math.min(...rs.map(x => x.left)), top: Math.min(...rs.map(x => x.top)), width: Math.max(...rs.map(x => x.right)) - Math.min(...rs.map(x => x.left)), height: Math.max(...rs.map(x => x.bottom)) - Math.min(...rs.map(x => x.top)) }, h = document.createElement('div'); h.className = 'hl'; Object.assign(h.style, { left: (r.left - 6) + 'px', top: (r.top - 6) + 'px', width: (r.width + 12) + 'px', height: (r.height + 12) + 'px' }); el.appendChild(h); } }
  }
  function finish() {
    City.spin(false);
    $('tut').classList.remove('on'); $('tut').innerHTML = ''; step = -1; waitFor = null;
    G.tutorial.done = true; G.surv.rosa.rescued = true; G.surv.rosa.house = true; MapView.setShowAll(0);
    save(); UI.refreshAll(); if (UI.view !== 'city') UI.setView('city');
    if (!G.echt.an && !G.echt.gefragt) Alltag.starten(true);
  }
  function weg() { if (step < 0) return; City.spin(false); $('tut').classList.remove('on'); $('tut').innerHTML = ''; step = -1; waitFor = null; MapView.setShowAll(0); }
  function notify(kind) {
    if (step >= 0 && waitFor === kind) {
      waitFor = null; const next = step + 1;
      const iv = setInterval(() => { if (!document.getElementById('modal').classList.contains('open')) { clearInterval(iv); UI.closeSheet(); go(next); } }, 300);
    }
  }
  return { start, notify, weg, get active() { return step >= 0; }, get sperrt() { return step >= 0; } };
})();

// ===== Start, Render-Schleife, Eingabe =====
const Main = (() => {
  let renderer, sceneName = 'city', W = 1, H = 1;
  function setScene(n) { sceneName = n; }
  function resize(keep) {
    W = window.innerWidth; H = window.innerHeight; renderer.setSize(W, H, false); if (keep === true) return; City.resize(W, H); MapView.resize(W, H);
  }
  // ----- Bildqualität: passt sich an, damit es auch auf schwachen Geräten flüssig läuft -----
  // Erst wird die Schärfe gesenkt, danach Kleinkram und Schatten. Der gefundene Wert wird gemerkt.
  let pr = 1, slow = 0, fast = 0, avg = 16, warm = 0, det = 2, cap = 9, lastIn = 0, skip = false; const ZIEL = 22.5, TOUCH = matchMedia('(pointer:coarse)').matches;
  function setPR(v) { pr = v; renderer.setPixelRatio(v); resize(true); MapView.setPR(Math.max(0.6, v)); }
  function setDet(v) { det = v; City.setQuality(v); }
  const maxPR = () => { const q = G.settings.grafik, d = window.devicePixelRatio || 1; return q === 'hoch' ? Math.min(2, d) : q === 'niedrig' ? Math.min(1, d) * 0.75 : Math.min(1.75, d); };
  function quality(neu) {
    const q = G.settings.grafik; let m = null; if (q === 'auto' && neu !== true) try { m = JSON.parse(localStorage.getItem('apo-grafik')); } catch (e) { }
    setDet(q === 'hoch' ? 2 : q === 'niedrig' ? 0 : m && m.d >= 0 ? m.d : 2); setPR(m && m.p > 0.4 ? Math.min(maxPR(), m.p) : maxPR()); cap = 9; warm = slow = fast = 0; avg = 16;
  }
  function adapt(ms) {
    if (document.hidden || skip || ms > 400) { warm = Math.min(warm, 30); return; } if (++warm < 50) return; avg += (Math.min(ms, 120) - avg) * 0.06; if (G.settings.grafik !== 'auto') return;
    const merk = () => { try { localStorage.setItem('apo-grafik', JSON.stringify({ p: pr, d: det })); } catch (e) { } slow = fast = 0; warm = 15; avg = ZIEL - 3; };
    if (avg > ZIEL + 1.5) { fast = 0; if (++slow > 35) { cap = pr; if (pr > 0.8 || (pr > 0.62 && det === 0)) setPR(Math.max(0.6, pr * Math.max(0.72, Math.sqrt(ZIEL / avg)))); else if (det > 0) setDet(det - 1); merk(); } }
    else { slow = Math.max(0, slow - 1); if (avg < 18.2 && pr < maxPR() - 0.01 && pr * 1.12 < cap) { if (++fast > 400) { setPR(Math.min(maxPR(), pr * 1.12)); merk(); } } else fast = 0; }
  }
  function start() {
    const canvas = document.getElementById('c');
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { throw Error('Die 3D-Grafik startet gerade nicht. Schließ andere Apps oder starte das Handy neu.'); } // starten() versucht es von selbst nochmal
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    G = load();
    const fresh = !G;
    if (fresh) { G = newState(); initMapState(); save(); }
    if (!G.today.wish && !('wish' in G.today)) rollWish(); City.init(renderer); World.init(); MapView.init(); UI.init();
    City.refresh(); MapView.refresh();
    resize(); window.addEventListener('resize', resize);
    UI.setView('city');
    bindInput(canvas); bindInput(document.getElementById('wc'));
    document.getElementById('loading').classList.add('bye'); setTimeout(() => document.getElementById('loading').remove(), 700); quality();
    if (!G.heim) Ort.waehlen(() => { if (!G.tutorial.done) Tutorial.start(); }); else if (!G.tutorial.done) Tutorial.start(); if (location.hash === '#fps') fps(true); /* Messanzeige direkt beim Start */ Focus.neuGeladen(); Alltag.init(); Cloud.init(); Netz.init();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = setTimeout(() => location.reload(), 2500); }); // iPhone wirft die Grafik im Hintergrund manchmal weg
    canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lost); City.touchShadow(); });
    ['pointerdown', 'pointermove', 'touchstart', 'keydown'].forEach(k => window.addEventListener(k, () => { lastIn = performance.now(); }, { passive: true }));
    const page = document.getElementById('view'); let last = performance.now(), n = 0, lost = 0;
    function loop(now) {
      requestAnimationFrame(loop); n++;
      // Akku sparen: hinter einer offenen Seite gar nicht zeichnen, am Handy nach 8 Sekunden Ruhe nur jedes zweite Bild
      if (page.classList.contains('open') || (Ort.offen && n % 40)) { skip = true; last = now; return; } const ruhe = TOUCH && now - lastIn > 8000 && !MapView.walking && !City.busy && !(sceneName === 'map' && MapView.map && MapView.map.isMoving()); if (ruhe && n % 2) { skip = true; return; } if (ruhe) skip = true; else if (skip) { skip = false; last = now - 16; warm = 0; }
      adapt(now - last); const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; const t = now / 1000;
      if (sceneName === 'city') { City.frame(t, dt, W, H, renderer); renderer.render(City.scene, City.cam); }
      else MapView.frame(t, dt, W, H);
      if (fpsEl) { fpsN++; if (now - fpsT > 1000) { fpsEl.textContent = Math.round(fpsN * 1000 / (now - fpsT)) + ' Bilder/s, Schärfe ' + pr.toFixed(2) + ', Details ' + det; fpsN = 0; fpsT = now; } }
    }
    requestAnimationFrame(loop);
  }
  let fpsEl = null, fpsN = 0, fpsT = 0; function fps(on) { if (on && !fpsEl) { fpsEl = document.createElement('div'); fpsEl.id = 'fps'; document.getElementById('app').appendChild(fpsEl); } else if (!on && fpsEl) { fpsEl.remove(); fpsEl = null; } }
  function bindInput(cv) {
    const ptrs = new Map(); let moved = 0, pinch = 0, btn = 0;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; btn = e.button; if (ptrs.size === 2) pinch = dist(); });
    cv.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 2) { const d = dist(); if (pinch) { const f = pinch / d; sceneName === 'city' ? City.zoom(f) : MapView.zoom(f); } pinch = d; return; }
      if (sceneName === 'city') City.rotate(dx, dy);
      else if (btn === 2 || e.shiftKey) MapView.rotate(dx); else MapView.pan(dx, dy);
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0 && moved < 7 && btn === 0) {
        const nx = e.clientX / W * 2 - 1, ny = -(e.clientY / H) * 2 + 1;
        if (sceneName === 'city') { const u = City.pick(nx, ny); if (u && u.bid) UI.openBuilding(u.bid); else if (u && u.sid) UI.openSurvivor(u.sid); else if (u && u.deko) UI.openDeko(); else if (sceneName === 'city') UI.closeSheet(); }
        else MapView.click(nx, ny);
      }
      if (ptrs.size < 2) pinch = 0;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); const f = Math.exp(e.deltaY * 0.0012); sceneName === 'city' ? City.zoom(f) : MapView.zoom(f, e.clientX, e.clientY); }, { passive: false });
    function dist() { const a = [...ptrs.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }
  }
  // Von vorn anfangen: Wohnort behalten, wenn es schon einen gibt
  function neu() { MapView.neuerOrt(); UI.refreshAll(); UI.setView('city'); if (!G.heim) Ort.waehlen(() => Tutorial.start()); else Tutorial.start(); }
  return { neu, start, setScene, quality, fps, get fpsOn() { return !!fpsEl; }, get info() { return { pr, avg, det, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }, get renderer() { return renderer; } };
})();
// Zurück-Taste (Android): schließt erst Fenster, dann Seiten. false = nichts mehr offen, App geht in den Hintergrund
window.zurueck = () => {
  const d = id => document.getElementById(id); if (!G || d('loading') || Tutorial.active) return false;
  if (Ort.offen) { const o = d('oback') || d('onur') || d('ozu'); if (o) { o.click(); return true; } return false; }
  if (d('modal').classList.contains('open')) { const c = d('cancel') || d('mclose'); if (c) c.click(); return true; }
  if (UI.sheetOpen) { UI.closeSheet(); return true; } if (UI.view !== 'city') { UI.setView('city'); return true; } return false;
};
// Klemmt der Start, einmal von selbst neu laden, danach zeigen, was los ist, statt ewig zu laden
function starten() {
  try { Main.start(); try { sessionStorage.removeItem('apo-start'); } catch (e) { } }
  catch (e) {
    console.error('Start', e && e.stack || e); let schon = false; try { const n = +sessionStorage.getItem('apo-start') || 0; schon = n >= 3; sessionStorage.setItem('apo-start', schon ? 0 : n + 1); } catch (x) { schon = true; }
    if (!schon) return setTimeout(() => location.reload(), 1500);
    const l = document.getElementById('loading'); if (!l) return; l.innerHTML = '<b>Der Start hat geklemmt</b><span>Deine Stadt ist sicher gespeichert.</span><button class="btn" id="lneu" style="max-width:260px">Nochmal versuchen</button><span style="font-size:12px;opacity:.7"></span>'; l.lastChild.textContent = String(e && e.message || e).slice(0, 160); document.getElementById('lneu').onclick = () => location.reload();
  }
}
window.addEventListener('load', () => { const go = () => Geraet.holen().then(() => { Geraet.start(); setTimeout(starten, 30); }); document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('700 20px BC'), document.fonts.load('600 20px BC')]), new Promise(r => setTimeout(r, 1500))]).then(go, go) : go(); });

// App-Installation und Offline-Betrieb (nur in der PWA-Fassung über https oder localhost)
const Pwa = (() => { let ask = null; const on = !!document.querySelector('link[rel=manifest]'); if (on) { window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; if (UI.view === 'mehr') UI.renderView(); }); if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { }); }
  const ios = /iPhone|iPad/.test(navigator.userAgent), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return { get show() { return on && !installed; }, get can() { return !!ask; }, ios, install() { if (ask) { ask.prompt(); ask = null; } } }; })();
