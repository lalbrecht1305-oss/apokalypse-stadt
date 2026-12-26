// ===== Extras: Sound, Fokus-Timer, Wochenrückblick, Saison-Pass =====
const Sound = (() => {
  let ctx = null;
  function c() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } } return ctx; }
  function tone(f, t0, dur, type, vol) {
    const a = c(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, a.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, a.currentTime + t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + 0.05);
  }
  const SFX = {
    tap: () => tone(520, 0, 0.08, 'triangle', 0.08),
    reward: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.25, 'triangle', 0.12)); },
    rescue: () => { [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, i * 0.11, 0.3, 'square', 0.06)); },
    day: () => { tone(220, 0, 0.5, 'sine', 0.12); tone(330, 0.15, 0.6, 'sine', 0.1); },
    fail: () => { tone(300, 0, 0.2, 'sawtooth', 0.06); tone(200, 0.18, 0.35, 'sawtooth', 0.06); },
    tick: () => tone(880, 0, 0.04, 'square', 0.03),
    build: () => { for (let i = 0; i < 7; i++) { tone(170 + (i % 2) * 40, i * 0.27, 0.07, 'square', 0.05); tone(900, i * 0.27, 0.03, 'triangle', 0.05); } },
    up: () => { for (let i = 0; i < 9; i++) tone(262 * Math.pow(2, i / 6), i * 0.06, 0.18, 'triangle', 0.08); },
    fanfare: () => { [[523, 0], [523, 0.13], [523, 0.26], [698, 0.39], [880, 0.62], [1047, 0.8]].forEach(([f, t]) => { tone(f, t, 0.32, 'triangle', 0.12); tone(f / 2, t, 0.32, 'sine', 0.08); }); },
  };
  function play(n) { if (G && G.muted) return; try { const a = c(); if (a && a.state === 'suspended') a.resume(); SFX[n] && SFX[n](); } catch (e) { } }
  return { play };
})();

// Echter Fokus-Timer. Läuft nach der Uhr weiter, auch wenn das Handy gesperrt wird oder der Browser die Seite wegwirft.
// Ob jemand nur gesperrt oder die App gewechselt hat, kann eine Web-App nicht sehen. Deshalb fragt sie am Ende nach.
const Focus = (() => {
  let offen = false, letzter = Date.now(), wach = null; const $ = id => document.getElementById(id);
  const fmtT = s => { s = Math.max(0, Math.ceil(s)); return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const left = () => (G.timer.end - Date.now()) / 1000, jetzt = () => Math.floor((Date.now() - G.timer.start - (G.timer.pause || 0)) / 6e4);
  function start(t, mins) {
    if (G.timer) return UI.toast('Es läuft schon ein Timer.'); G.timer = { t: t.id, menge: mins, start: Date.now(), end: Date.now() + mins * 6e4, weg: false }; letzter = Date.now(); save(); Sound.play('up'); zeigen(); wachhalten(); Geraet.melde(1, 'Zeit ist um!', t.name + ' geschafft. Hol dir deine Belohnung ab.', G.timer.end);
  }
  // Android: Ablenker (Videos, soziale Netzwerke, Spiele) sind zu, bis der Timer um ist. Alles andere bleibt immer offen.
  // Raus geht es immer: Code, Notausgang ohne Code (30 Sekunden), Timer um, Handy neu starten.
  async function sperre(t, mins) {
    if (G.timer) return UI.toast('Es läuft schon ein Timer.'); const H = Geraet.handy; let i; try { i = await H.sperreInfo(); } catch (e) { return UI.toast('Die Sperre geht auf diesem Handy nicht.'); }
    if (!i.nutzung || !i.anzeige) {
      UI.modal('<h2>Handysperre einrichten</h2><p class="t">Einmalig zwei Erlaubnisse, dann kann die Sperre Ablenker zuhalten. Tipp in der Liste jeweils auf „Apo-Stadt“.</p><button class="btn' + (i.nutzung ? ' sec2" disabled' : '"') + ' id="e1">' + (i.nutzung ? '✓ ' : '1. ') + 'Sehen, welche App offen ist</button><button class="btn' + (i.anzeige ? ' sec2" disabled' : '"') + ' id="e2">' + (i.anzeige ? '✓ ' : '2. ') + 'Über anderen Apps anzeigen</button><p class="sub" style="margin-top:10px">Ist ein Schalter grau? Einstellungen → Apps → Apo-Stadt → drei Punkte oben rechts → „Eingeschränkte Einstellungen zulassen“.</p><button class="btn sec2" id="cancel">Später</button>');
      const zurueck = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', zurueck); if ($('e1')) sperre(t, mins); }; document.addEventListener('visibilitychange', zurueck);
      $('cancel').onclick = () => { document.removeEventListener('visibilitychange', zurueck); UI.closeModal(); }; $('e1').onclick = () => H.erlauben(); $('e2').onclick = () => H.anzeigeErlauben(); return;
    }
    const n = i.apps.map(UI.esc), liste = n.length ? n.slice(0, 8).join(', ') + (n.length > 8 ? ' und ' + (n.length - 8) + ' weitere' : '') : 'Auf diesem Handy finde ich keine Ablenker';
    UI.modal('<h2>Handysperre, ' + mins + ' Minuten</h2><p class="t"><b>Zu:</b> ' + liste + '.</p><p class="t"><b>Immer offen:</b> Anrufe, Notruf, WhatsApp, SMS, Google, Kamera und alles andere.</p><input id="scode" class="scode" type="text" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Code, wenn du magst" aria-label="Code"><p class="sub" style="margin-top:8px">Mit Code kommst du sofort raus. Ohne oder vergessen: Der Notausgang öffnet alles nach 30 Sekunden.</p><button class="btn" id="sok">' + icon('schloss') + 'Sperren und starten</button><button class="btn sec2" id="cancel">Abbrechen</button>');
    $('cancel').onclick = UI.closeModal; $('sok').onclick = async () => { const c = $('scode').value.trim(); if (c && !/^\d{4,6}$/.test(c)) return UI.toast('Bitte 4 bis 6 Ziffern oder leer lassen.'); if (G.timer) return; $('sok').disabled = true; try { await H.sperren({ minuten: mins }); } catch (e) { $('sok') && ($('sok').disabled = false); return UI.toast('Die Sperre ging nicht an.'); } start(t, mins); G.timer.sperre = 1; G.timer.code = c; save(); zeigen(); };
  }
  function mitCode(weiter) { // Mit Sperre früher aufhören: Code oder Notausgang
    if (!G.timer || !G.timer.sperre) return weiter(); offen = false; const c = G.timer.code;
    UI.modal('<h2>Früher raus?</h2><p class="t">Halt durch, noch ' + fmtT(left()) + '.</p>' + (c ? '<input id="scode" class="scode" type="text" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Code" aria-label="Code"><button class="btn" id="sok">Entsperren</button>' : '') + '<button class="btn sec2" id="snot">Notausgang, 30 Sekunden warten</button><button class="btn sec2" id="cancel">Weiter durchhalten</button>'); $('cancel').onclick = zeigen;
    if (c) $('sok').onclick = () => { if (!G.timer || $('scode').value.trim() === G.timer.code) weiter(); else UI.toast('Falscher Code'); };
    $('snot').onclick = () => { $('snot').disabled = true; Geraet.handy.notausgang().catch(() => { }); };
  }
  // Läuft die Sperre noch? Endet sie über den Notausgang, endet auch der Timer. Ist sie anders weg (Neustart), läuft nur der Timer weiter.
  let schau = 0; async function pruefeSperre() {
    if (!G.timer || !G.timer.sperre || !Geraet.handy || document.hidden || Date.now() - schau < 900 || left() <= 0) return; schau = Date.now(); let s; try { s = await Geraet.handy.gesperrt(); } catch (e) { return; }
    if (!G.timer || !G.timer.sperre) return; if (s.an) { if (s.not && $('snot')) $('snot').textContent = 'Noch ' + s.not + ' Sekunden …'; return; }
    if (Date.now() - G.timer.start < 3000 || left() <= 1) return; if (s.grund === 'not') return beenden(); G.timer.sperre = 0; G.timer.code = ''; save(); if (offen) zeigen(); UI.toast('Die Sperre ist aus, der Timer läuft weiter.');
  }
  function wachhalten() { try { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(w => { wach = w; }, () => { }); } catch (e) { } }
  function schluss() { Geraet.meldeWeg(1); if (G.timer && G.timer.sperre && Geraet.handy) Geraet.handy.entsperren().catch(() => { }); G.timer = null; offen = false; try { wach && wach.release(); } catch (e) { } wach = null; }
  function zeigen() {
    const q = G.timer; if (!q) return; const t = T[q.t], ges = (q.end - q.start) / 1000; offen = true;
    UI.modal('<h2>' + t.name + '</h2><p class="sub">Timer über ' + Math.round(ges / 60) + ' Minuten</p><div class="big" id="ftime" style="font-size:84px;margin:22px 0 12px"></div><div class="meter" style="height:12px"><i id="fbar" style="background:var(--bl)"></i></div>' +
      '<p class="t" style="margin-top:12px">' + (G.timer.sperre ? 'Ablenker sind zu. Anrufe, WhatsApp und alles Wichtige gehen weiter.' : Alltag.an() ? 'Du kannst das Handy sperren und weglegen, der Timer läuft weiter. ' + (Geraet.handy && !t.offen ? 'In anderen Apps pausiert er. ' : '') + (Geraet.app ? 'Am Ende bekommst du eine Mitteilung.' : 'Klingeln kann er nur, solange das Spiel offen ist.') : 'Läuft wirklich. Zum Ausprobieren kannst du die Zeit überspringen.') + '</p>' +
      '<button class="btn sec2" id="mclose">Weiterlaufen lassen</button>' + (Alltag.an() ? '' : '<button class="btn sec2" id="fskip">Test: Zeit überspringen</button>') + '<button class="btn red" id="fstop">Aufhören</button>');
    $('mclose').onclick = () => { offen = false; UI.closeModal(); Alltag.chips(); }; if ($('fskip')) $('fskip').onclick = () => { G.timer.end = Date.now(); tick(); };
    $('fstop').onclick = () => mitCode(beenden); anzeige();
  }
  function beenden() { const id = G.timer.t, m = frueh(); schluss(); save(); Alltag.chips(); if (m) return UI.finishTaskPublic(id, m, 'timer'); UI.closeModal(); Sound.play('fail'); UI.toast('Timer beendet, zu kurz für eine Belohnung.'); }
  // Früher aufgehört: Zählt, was schon geschafft ist, wenn die Mindestzeit erreicht ist
  function frueh() { const t = T[G.timer.t], m = Math.min(jetzt(), G.timer.menge); return t.typ === 'mess' && m >= t.min ? Math.floor(m / t.step) * t.step : 0; }
  function anzeige() { if (!offen || !$('ftime') || !G.timer) return; const q = G.timer, l = left(); $('ftime').textContent = fmtT(l); $('fbar').style.width = Math.min(100, (1 - l * 1000 / (q.end - q.start)) * 100) + '%'; const m = frueh(), txt = m ? 'Aufhören, ' + m + ' Min. zählen' : 'Aufhören'; if ($('fstop').textContent !== txt) $('fstop').textContent = txt; }
  function tick() {
    const n = Date.now(); if (!G || !G.timer) { letzter = n; return; } if (n - letzter > 8000) G.timer.weg = true; letzter = n; if (left() > 0) { anzeige(); pruefeSperre(); return; }
    if (!document.hidden && (offen || !$('modal').classList.contains('open')) && !Tutorial.active && !MapView.walking) faellig();
  }
  // Abgelaufener Timer? Dann Belohnung oder ehrliche Nachfrage. Gibt true zurück, wenn etwas zu klären war.
  function faellig() {
    if (!G.timer || left() > 0 || fremd.laeuft) return false; const q = G.timer, t = T[q.t], art = !t || t.pruef === 'ehrlich' ? 'ehrlich' : q.sperre ? 'auto' : 'timer', fertig = () => { schluss(); save(); Alltag.chips(); UI.finishTaskPublic(q.t, t.typ === 'fest' ? 0 : q.menge, art); };
    if (!t) { schluss(); save(); return false; } if (!q.weg) { fertig(); return true; } offen = false; Sound.play('day');
    UI.modal(UI.hero(icon('uhr'), 'blue') + '<h2>Zeit ist um!</h2><p class="t">' + t.name + ', ' + Math.round((q.end - q.start) / 6e4) + ' Minuten. Hat es geklappt?</p><button class="btn" id="fja">' + icon('haken') + 'Ja, hab ich</button><button class="btn sec2" id="fnein">Nein, diesmal nicht</button>');
    $('fja').onclick = fertig; $('fnein').onclick = () => { schluss(); save(); UI.closeModal(); Alltag.chips(); UI.toast('Ehrlich, stark. Nächstes Mal.'); }; return true;
  }
  // Android sieht, ob man währenddessen in anderen Apps war. Bei Aufgaben wie Lernen oder Lesen pausiert der Timer so lange. Handy sperren ist immer ok.
  const fremd = { laeuft: false, async pruefen() {
    const q = G && G.timer; if (!q || q.sperre || (T[q.t] || {}).offen || !Alltag.an() || !Geraet.handy || !Geraet.handy.fremd || fremd.laeuft) return; fremd.laeuft = true; setTimeout(() => { fremd.laeuft = false; }, 3000);
    try { const jetztT = Date.now(), f = await Geraet.handy.fremd({ von: q.geprueft || q.start, bis: Math.min(jetztT, q.end) }); if (G.timer === q && f.erlaubt) { q.geprueft = jetztT; if (f.ms > 15000) { q.end += f.ms; q.pause = (q.pause || 0) + f.ms; Geraet.melde(1, 'Zeit ist um!', T[q.t].name + ' geschafft. Hol dir deine Belohnung ab.', q.end); UI.toast('Du warst ' + (f.ms < 9e4 ? 'kurz' : Math.round(f.ms / 6e4) + ' Minuten') + ' in anderen Apps. So lange hat der Timer pausiert.'); } save(); } } catch (e) { } fremd.laeuft = false; tick();
  } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && G && G.timer) { wachhalten(); fremd.pruefen(); tick(); } });
  return { start, sperre, zeigen, tick, faellig, rest: () => G && G.timer && !Tutorial.active ? fmtT(left()) : '', neuGeladen() { if (G.timer) G.timer.weg = true; }, get running() { return !!(G && G.timer); } };
})();

// Wochenrückblick: spielt die gespeicherten Tages-Schnappschüsse als Zeitraffer ab
const Timelapse = (() => {
  let running = false;
  const $ = id => document.getElementById(id);
  function play() {
    if (running) return;
    const frames = G.history.slice(-7).concat([snapshot()]);
    if (frames.length < 2) { UI.toast('Beende erst mindestens einen Tag, dann gibt es etwas zu sehen.'); return; }
    running = true; UI.setView('city'); UI.closeSheet();
    ['top', 'goal', 'nav', 'citytools'].forEach(id => $(id).style.visibility = 'hidden');
    City.home(); City.ctl.tr *= 0.88; const zeit = G.settings.zeit;
    const ov = document.createElement('div'); ov.id = 'tl'; ov.innerHTML = '<button id="tlx">Überspringen</button><div class="tlday" id="tlday"></div><div class="tlbar">' + frames.map(() => '<i></i>').join('') + '</div>'; $('app').appendChild(ov); City.spin(true); City.showLabels(false);
    let i = 0, tm = 0; const show = () => {
      if (i >= frames.length) return end(frames, zeit);
      const f = frames[i], real = G, prev = frames[i - 1]; G = Object.assign(JSON.parse(JSON.stringify(real)), { day: f.day, schutz: f.schutz, deko: f.deko || [], b: f.b, surv: f.surv, today: Object.assign(freshToday(), { buildings: f.done }) }); City.refresh(); City.showLabels(false); G = real;
      if (prev) BUILDINGS.forEach(d => { const a = prev.b[d.id], c = f.b[d.id]; if (c.built && !a.built) City.effect('bau', d.id); else if (c.level > a.level) City.effect('up', d.id); else if (c.level < a.level) City.effect('down', d.id); });
      $('tlday').innerHTML = 'Tag ' + f.day + '<small>' + (f.n ? UI.plural(f.n, 'Aufgabe', 'Aufgaben') + ', ' + UI.plural(f.done.length, 'Bereich', 'Bereiche') : 'Nichts gemacht, die Natur wächst') + '</small>'; ov.querySelectorAll('.tlbar i')[i].className = 'on'; Sound.play('tick'); i++; tm = setTimeout(show, 2300);
    }; $('tlx').onclick = () => { clearTimeout(tm); end(frames, zeit); }; show();
  }
  function end(frames) {
    City.spin(false); City.refresh(); City.showLabels(true); City.home();
    const ov = $('tl'); if (ov) ov.remove();
    ['top', 'goal', 'nav', 'citytools'].forEach(id => $(id).style.visibility = '');
    running = false;
    const first = frames[0], last = frames[frames.length - 1];
    let lv0 = 0, lv1 = 0; BUILDINGS.forEach(b => { if (first.b[b.id].built) lv0 += first.b[b.id].level; if (last.b[b.id].built) lv1 += last.b[b.id].level; });
    let n = 0; frames.forEach(f => n += f.n); const d = lv1 - lv0; UI.modal(UI.hero(icon('film'), 'gold') + '<h2>Deine Woche</h2><p class="sub">Tag ' + first.day + ' bis Tag ' + last.day + '</p><div class="card" style="background:var(--p2)"><div class="lb"><span class="nm">Aufgaben geschafft</span><span class="rw">' + n + '</span></div><div class="lb"><span class="nm">Gebäudestufen</span><span class="rw">' + (d > 0 ? '+' : '') + d + '</span></div><div class="lb"><span class="nm">Beste Serie gerade</span><span class="rw">' + UI.plural(G.streak, 'Tag', 'Tage') + '</span></div></div><p class="sub" style="margin-top:10px">In der echten App wird daraus ein Hochkant-Video, das du direkt posten kannst.</p><button class="btn" id="mclose">Fertig</button>');
    $('mclose').onclick = UI.closeModal;
  }
  return { play };
})();

// Saison-Pass: kostenlose Spur mit Belohnungen, Premium-Spur nur Kosmetik
const Pass = (() => {
  const STEP = 300, MAX = 20; // passt zu einer Saison: mit 3 Aufgaben am Tag schafft man Stufe 20 kurz vor Schluss
  const FREE = [{ holz: 80 }, { stein: 80 }, { schrott: 3 }, { holz: 60, stein: 60 }, { schrott: 5 }];
  const PREMIUM_ALT = ['Rostiges Blechdach', 'Graffiti-Mauer', 'Lichterkette', 'Neon-Schild „Moringen“', 'Schrott-Statue', 'Wachhund', 'Funkturm in Gold', 'Schnee-Skin', 'Lagerfeuer XL', 'Motorrad vor dem Haus', 'Kupferdach', 'Bunte Fensterläden', 'Fackeln am Tor', 'Fahne mit Stadtwappen', 'Alter Brunnen', 'Stadtkatze', 'Leuchtturm-Lampe', 'Polarlicht am Himmel', 'Badefass mit Dampf', 'Goldene Stadtmauer'], premium = i => PREMIUM_ALT[i % PREMIUM_ALT.length].replace('Moringen', G.heim ? G.heim.name : 'Deine Stadt');
  function xp() { return G.stats.tasks * 20 + G.verifiedPoints; }
  function level() { return Math.min(MAX, Math.floor(xp() / STEP)); }
  function reward(l) { return l === 20 ? { holz: 400, stein: 400, schrott: 25 } : l === 10 ? { holz: 150, stein: 150, schrott: 10 } : FREE[(l - 1) % FREE.length]; }
  function open() { let n = 0; for (let l = 1; l <= level(); l++) if (!G.pass.claimed.includes(l)) n++; return n; }
  function claim(l) {
    if (l > level() || G.pass.claimed.includes(l)) return null;
    const r = reward(l); G.res.holz += r.holz || 0; G.res.stein += r.stein || 0; G.res.schrott += r.schrott || 0;
    G.pass.claimed.push(l); save(); return r;
  }
  function html() {
    const L = level(), x = xp();
    let h = '<div class="card"><h3>Saison-Pass <span class="pill yellow">Stufe ' + L + ' von ' + MAX + '</span></h3><div class="meter"><i style="width:' + (L < MAX ? (x % STEP) / STEP * 100 : 100) + '%;background:var(--or)"></i></div><p class="sub" style="margin-top:6px">' + (L < MAX ? (STEP - x % STEP) + ' XP bis Stufe ' + (L + 1) + '. Jede Aufgabe bringt XP.' : 'Alles freigespielt!') + '</p><div class="pass">';
    for (let l = 1; l <= MAX; l++) { const r = reward(l), got = G.pass.claimed.includes(l), can = l <= L && !got; h += '<div class="ptile' + (l <= L ? ' on' : '') + '"><div class="pl">' + l + '</div><button class="pf0' + (can ? ' can' : got ? ' got' : '') + '" ' + (can ? 'data-claim="' + l + '" aria-label="Stufe ' + l + ' abholen"' : 'disabled') + '>' + (got ? icon('haken') : ['holz', 'stein', 'schrott'].filter(k => r[k]).map(k => '<span>' + r[k] + icon(k) + '</span>').join('')) + '</button><div class="pp">' + UI.esc(premium(l - 1)) + '</div></div>'; }
    h += '</div><p class="sub" style="margin-top:4px">Oben kostenlos für alle. Lila ist die Premium-Spur: nur Aussehen, nie Fortschritt (hier noch gesperrt).</p></div>';
    return h;
  }
  return { html, claim, level, open };
})();

// Freunde besuchen: zeigt die echte Stadt eines Freundes oder die erfundene eines Übungs-Mitspielers
const Visit = (() => {
  let on = false;
  const $ = id => document.getElementById(id);
  function fake(name) {
    const r = rng([...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + G.day);
    const b = {}, surv = {};
    BUILDINGS.forEach(d => {
      const built = d.start || r() < 0.65, level = built ? 1 + Math.floor(r() * Math.min(5, 1 + G.day / 2)) : 1;
      const wild = built && r() < 0.25;
      b[d.id] = { built, level, status: wild ? 'verwildert' : 'ok', lastDay: wild ? G.day - 4 : G.day };
    });
    SURVIVORS.forEach(s => { const res = r() < 0.5; surv[s.id] = { rescued: res, house: res && r() < 0.8, unhappy: 0 }; });
    return { b, surv, schutz: Math.round(20 + r() * 70), deko: DEKO.filter(() => r() < Math.min(0.6, G.day / 40)).map(d => d.id) };
  }
  // Echte Stadt vom Server, nur bekannte Gebäude und Leute übernehmen
  function echt(s) {
    const b = {}, surv = {}, zb = (s && s.b) || {}, zl = (s && s.l) || {};
    BUILDINGS.forEach(d => { const x = Array.isArray(zb[d.id]) ? zb[d.id] : [d.start ? 1 : 0, 1, 0]; b[d.id] = { built: !!x[0], level: Math.min(MAX_LEVEL, Math.max(1, Math.round(+x[1] || 1))), status: x[2] ? 'verwildert' : 'ok', lastDay: x[2] ? G.day - 4 : G.day }; });
    SURVIVORS.forEach(d => { const x = zl[d.id] === undefined && d.id === 'rosa' ? 1 : +zl[d.id] || 0; surv[d.id] = { rescued: x > 0, house: x > 1, unhappy: 0 }; });
    return { b, surv, schutz: Math.min(100, Math.max(0, Math.round(+(s && s.schutz) || 0))), deko: DEKO.map(d => d.id).filter(i => Array.isArray(s && s.deko) && s.deko.includes(i)) };
  }
  function show(name, freund) {
    if (on) return; on = true;
    UI.setView('city'); UI.closeSheet();
    const f = freund ? echt(freund.stadt) : fake(name), real = G;
    G = Object.assign(JSON.parse(JSON.stringify(real)), { b: f.b, surv: f.surv, heim: Object.assign({}, real.heim, { name: name, kreis: '' }), schutz: f.schutz, deko: f.deko, today: { done: [], buildings: [], ehrlich: 0, walked: 0, goalPaid: false } });
    City.refresh(); G = real;
    ['top', 'goal', 'nav', 'citytools'].forEach(id => $(id).style.visibility = 'hidden');
    const ov = document.createElement('div'); ov.id = 'visit';
    let lv = 0; BUILDINGS.forEach(d => { if (f.b[d.id].built) lv += f.b[d.id].level; });
    const wild = BUILDINGS.filter(d => f.b[d.id].built && f.b[d.id].status === 'verwildert').map(d => d.name);
    ov.innerHTML = '<div class="vbar"><b>Stadt von ' + UI.esc(name) + '</b><span>' + lv + ' Gebäudestufen, ' + (freund ? UI.fmt(freund.punkte) + ' Punkte, ' : '') + f.schutz + ' % Schutz' + (wild.length ? '. Verwildert: ' + wild.join(', ') : '') + '</span><button class="btn sec2" id="vback">Zurück zu deiner Stadt</button></div>';
    $('app').appendChild(ov); City.showLabels(false); City.spin(true); Sound.play('tap');
    $('vback').onclick = back;
  }
  function back() {
    on = false; City.spin(false); City.refresh(); City.showLabels(true);
    const ov = $('visit'); if (ov) ov.remove();
    ['top', 'goal', 'nav', 'citytools'].forEach(id => $(id).style.visibility = '');
  }
  return { show };
})();
