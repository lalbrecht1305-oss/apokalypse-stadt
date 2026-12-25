// ===== Alltag-Modus: Tage wechseln echt um Mitternacht, Aufgaben macht man wirklich =====
// Probier-Modus (G.echt.an = false): alles nachgestellt, Tage per Knopf. Alltag-Modus: Timer, Kamera, echte Wege, eigene Eingaben.
const Alltag = (() => {
  const $ = id => document.getElementById(id);
  const heute = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const tagNr = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  const an = () => !!(G && G.echt && G.echt.an) && !Tutorial.active;
  // Manche Aufgaben stehen erst abends fest
  const AB = { screen: 20, unlock: 20, tiktokfrei: 21 };
  const zuFrueh = id => an() && AB[id] && new Date().getHours() < AB[id] ? AB[id] : 0;
  const FRUEH = ['morgenfrei', 'fruehstueck', 'bett', 'brotdose'];
  // Feste Aufgaben, die man mit einem echten Timer machen kann (Minuten)
  const TIMER_FEST = { andererraum: 60, frischluft: 10, mitteilungen: 120 };
  const timerMin = t => t.typ === 'mess' && t.unit === 'Min.' && t.id !== 'verein' ? t.min : TIMER_FEST[t.id] || 0;

  function starten(neu) {
    G.echt = { an: true, datum: heute(), seit: heute() }; G.gang = null; G.timer = null;
    if (neu) { G.today = freshToday(); rollWish(); }
    save(); UI.refreshAll();
    UI.modal(UI.hero(icon('sonne'), 'gold') + '<h2>Ab jetzt zählt es in echt</h2><p class="t">Ein neuer Tag beginnt von selbst um Mitternacht. Fang klein an, eine leichte Aufgabe reicht für den Start.</p>' + (Geraet.app ? '<button class="btn sec2" id="stsch">' + icon('schritte') + 'Schritte vom Handy zählen lassen</button>' : '') + '<button class="btn" id="mclose">Zeig mir, was heute ansteht</button>');
    if ($('stsch')) $('stsch').onclick = () => Geraet.schrittErlaubnis().then(() => Geraet.lesen(true)).then(w => { if ($('stsch')) { $('stsch').disabled = true; $('stsch').textContent = w && w.schritte !== null ? 'Läuft: ' + UI.fmt(w.schritte) + ' Schritte heute' : 'Alles klar'; } });
    $('mclose').onclick = () => { UI.closeModal(); if (UI.view !== 'heute') UI.setView('heute'); setTimeout(pruefen, 500); };
  }
  // Alter Spielstand aus dem Probier-Modus: einmal fragen
  function angebot() {
    UI.modal(UI.hero(icon('sonne'), 'gold') + '<h2>Neu: der Alltag-Modus</h2><p class="t">Echte Tage, echter Timer, echte Kamera. Womit willst du starten?</p>' +
      '<button class="btn" id="am1">' + icon('stadt') + 'Mit meiner Stadt weiter (Tag ' + G.day + ')</button><button class="btn sec2" id="am2">Frisch bei Tag 1 anfangen</button><button class="btn sec2" id="mclose">Erstmal weiter ausprobieren</button><p class="sub" style="margin-top:10px">Umschalten geht auch später unter „Mehr“.</p>');
    $('am1').onclick = () => { UI.closeModal(); starten(false); };
    $('am2').onclick = () => { const b = $('am2'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Alte Stadt wird gelöscht. Nochmal tippen'; return; } resetGame(); UI.closeModal(); Main.neu(); };
    $('mclose').onclick = () => { G.echt.gefragt = true; save(); UI.closeModal(); };
  }

  // Läuft jede Minute und immer, wenn die App wieder nach vorne kommt
  const frei = () => !$('modal').classList.contains('open') && !$('tl') && !$('visit') && !MapView.walking && !Tutorial.active && !Ort.offen;
  function pruefen() {
    if (!an() || document.hidden || !frei()) return;
    if (Focus.faellig()) return; // erst den alten Timer klären, der zählt noch für den alten Tag
    const h = heute(), n = tagNr(h) - tagNr(G.echt.datum);
    if (n > 0) {
      let ev = []; const k = Math.min(n, 30); for (let i = 0; i < k; i++) ev = ev.concat(advanceDay());
      G.echt.datum = h; save(); UI.refreshAll(); UI.showDaySummary(kurz(ev, k), k); return;
    }
    if (n < 0) { G.echt.datum = h; save(); } // Uhr wurde zurückgestellt
    geschenk();
  }
  // Nach mehreren Tagen Pause: gleiche Meldungen zusammenfassen
  function kurz(ev, k) { if (k < 2) return ev; const o = new Map(); ev.forEach(e => { if (/^Wetter heute|^Tagesziel verpasst|^Neue Woche/.test(e.t)) return; const key = e.t.replace(/ \(jetzt Stufe \d\)/, ''); o.delete(key); o.set(key, e); }); return [{ k: 'bad', t: k + ' Tage ohne dich. Deine Serie startet neu.' }].concat([...o.values()].slice(-7)); }
  function geschenk() {
    const d = new Date(), y = d.getFullYear(); if (d.getMonth() !== 11 || d.getDate() < 24 || d.getDate() > 26 || G.echt.xmas === y) return; G.echt.xmas = y;
    const neu = !G.deko.includes('tanne'); if (neu) G.deko.push('tanne'); G.res.holz += 60; G.res.stein += 60; save();
    UI.modal('<div class="hero"><div class="em" style="width:96px;height:96px">' + portrait('rosa') + '</div></div><h2>Frohe Weihnachten!</h2><p class="sub" style="margin-bottom:12px">„Heute muss hier niemand schuften. Na gut, vielleicht ein bisschen.“</p>' + (neu ? UI.ev('good', 'Rosa hat eine Lichtertanne aufgestellt. Sie bringt 2 % mehr Ertrag und leuchtet nachts.', 'geschenk') : '') + UI.ev('good', '60 Holz und 60 Stein von den Bewohnern', 'herz') + '<button class="btn" id="mclose">Danke, Rosa</button>');
    $('mclose').onclick = () => { UI.closeModal(); UI.setView('city'); UI.refreshAll(); if (neu) setTimeout(() => City.effect('up', 'tanne'), 400); Sound.play('fanfare'); };
  }
  const bisMorgen = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), s = Math.floor((m - n) / 6e4); return (s >= 60 ? Math.floor(s / 60) + ' Std. ' : '') + s % 60 + ' Min.'; };

  // ----- Vorschläge: was heute am meisten bringt und am wenigsten Überwindung kostet -----
  function vorschlaege() {
    const w = openWish(), g = goalAreas(), h = new Date().getHours(); let ehr = g.honest.length;
    const l = BUILDINGS.filter(b => G.b[b.id].built && !G.today.buildings.includes(b.id)).map(b => {
      const st = G.b[b.id], left = graceDays(b.id) - daysSince(b.id), wild = st.status === 'verwildert';
      const ts = offers(b.id).filter(t => !taskDoneToday(t.id) && !zuFrueh(t.id) && !(t.pruef === 'ehrlich' && G.today.ehrlich >= MAX_EHRLICH)).map(t => ({ t, p: (t.leicht ? 2 : 0) + (t.pruef !== 'ehrlich' ? 1.5 : 0) - (t.draussen && h > 19 ? 2 : 0) - (FRUEH.includes(t.id) && h > 11 ? 9 : 0) })).sort((x, y) => y.p - x.p);
      return ts.length && { b, ts, p: (wild ? 8 : left <= 0 ? st.puffer ? 8 : 5 : left === 1 ? 1 : 0) + (w && w.b === b.id ? 3 : 0), grund: wild ? st.level > 1 ? 'rettet die Stufe' : 'holt das Gebäude zurück' : left <= 0 && st.puffer ? 'sonst verwildert es morgen' : w && w.b === b.id ? 'Wunsch von ' + S[w.sid].name : left <= 0 ? 'heute dran' : '' };
    }).filter(Boolean).sort((x, y) => y.p + y.ts[0].p - x.p - x.ts[0].p), aus = [];
    // Fürs Tagesziel zählt nur eine Ehrlich-Aufgabe: also höchstens eine vorschlagen, sonst reicht die Liste nicht fürs Ziel
    l.forEach(x => { if (aus.length > 2) return; const c = ehr ? x.ts.find(q => q.t.pruef !== 'ehrlich') : x.ts[0]; if (!c) return; if (c.t.pruef === 'ehrlich') ehr++; aus.push({ b: x.b, t: c.t, grund: x.grund }); });
    if (G.today.goalPaid) l.forEach(x => { if (aus.length < 3 && !aus.some(a => a.b === x.b)) aus.push({ b: x.b, t: x.ts[0].t, grund: x.grund }); });
    return aus;
  }
  function vorschlagHtml() { const v = vorschlaege(); if (!v.length) return ''; return '<div class="card"><h3>' + (G.today.goalPaid ? 'Noch Lust auf mehr?' : 'Am besten jetzt') + '</h3>' + v.map(x => '<button class="task" data-vor="' + x.t.id + '">' + icon(x.b.id) + '<span class="n">' + x.t.name + '<small>' + x.b.name + (x.grund ? ', ' + x.grund : x.t.leicht ? ', <span class="easy">leicht</span>' : '') + '</small></span><span class="rw">' + (x.t.typ === 'fest' ? '' : '<small>ab</small>') + UI.resStr(calcReward(x.t, x.t.typ === 'screen' ? 2 : x.t.min)) + '</span></button>').join('') + '</div>'; }

  // ----- Kalender der Saison -----
  function kalenderHtml() {
    const n = Math.max(SEASON.tage, Math.ceil(G.day / 7) * 7), ab = n > SEASON.tage ? n - SEASON.tage + 1 : 1; let h = '', ok = 0;
    for (let d = ab; d <= n; d++) { const k = d === G.day ? goalCount() : (G.kal || {})[d]; if (k >= 3 && d <= G.day) ok++; h += '<i class="' + (d > G.day || (d === G.day && !k) ? 'zu' : k === undefined ? 'leer' : k >= 3 ? 'ok' : k > 0 ? 'tl' : 'no') + (d === G.day ? ' jetzt' : '') + '">' + d + '</i>'; }
    return '<div class="card"><h3>Deine Saison <span class="pill green">' + UI.plural(ok, 'Tagesziel', 'Tagesziele') + '</span></h3><div class="kal">' + h + '</div><p class="sub kalz"><i class="ok"></i>Ziel geschafft <i class="tl"></i>etwas gemacht <i class="no"></i>nichts</p></div>';
  }

  // ----- Echte Fotos: verkleinert, bleiben nur auf diesem Gerät -----
  const Fotos = {
    alle() { try { return JSON.parse(localStorage.getItem('apo-fotos')) || []; } catch (e) { return []; } },
    dazu(f) { let a = Fotos.alle().concat([f]).slice(-40); while (a.length) { try { localStorage.setItem('apo-fotos', JSON.stringify(a)); return; } catch (e) { a = a.slice(Math.ceil(a.length / 3)); } } },
    lade(file) { return new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { const mk = (s, q) => { const f = Math.min(1, s / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * f)); c.height = Math.max(1, Math.round(i.naturalHeight * f)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }; const r = { gross: mk(900, 0.8), klein: mk(260, 0.6) }; URL.revokeObjectURL(u); ok(r); }; i.onerror = () => { URL.revokeObjectURL(u); no(); }; i.src = u; }); },
  };
  function albumHtml() { const a = Fotos.alle(); return a.length ? '<div class="card"><h3>Deine Beweise <span class="pill">' + a.length + '</span></h3><div class="album">' + a.slice().reverse().map(f => '<figure><img alt="" src="' + f.img + '"><figcaption>Tag ' + (+f.d || 0) + '<br>' + ((T[f.t] || {}).name || '') + '</figcaption></figure>').join('') + '</div><p class="sub" style="margin-top:6px">Nur auf diesem Gerät gespeichert, die letzten 40.</p></div>' : ''; }

  // ----- Aufgabe in echt erledigen (Knöpfe im Aufgaben-Fenster) -----
  function aufgabe(t, head, holMenge) {
    const mins = timerMin(t), fr = zuFrueh(t.id), g = Geraet.wert(t.id), iosHandy = t.b === 'stadtmauer' && !mins && /iPhone|iPad/.test(navigator.userAgent); let b = '';
    if (t.typ === 'screen' && Geraet.handy && !g && !fr) return { html: '<button class="btn" id="hzeit">' + icon('uhr') + 'Bildschirmzeit freigeben</button><p class="sub" style="margin-top:10px">Tipp in der Liste auf „Apo-Stadt“ und erlaub den Zugriff. Danach liest die App die Zeit selbst.</p><button class="btn sec2" id="hand">Lieber selbst eintragen</button>', bind() { $('hzeit').onclick = () => Geraet.handy.erlauben(); $('hand').onclick = () => UI.finishTaskPublic(t.id, holMenge(), 'selbst'); } };
    if (fr) return { html: UI.ev('warn', 'Geht erst ab ' + fr + ' Uhr, vorher steht dein Ergebnis noch nicht fest.', 'uhr'), bind() { } };
    if (g) { const gut = g.min ? g.wert >= g.min : g.max ? g.wert < g.max : t.typ === 'mess' ? g.wert >= t.min : true, fehlt = t.typ === 'mess' && !gut ? 'Noch ' + UI.fmt(t.min - g.wert) + ' ' + t.unit + ' bis zur Belohnung.' : g.min && !gut ? 'Das reicht noch nicht ganz.' : g.max && !gut ? 'Heute war es zu oft.' : ''; return { html: UI.ev(gut ? 'good' : 'info', 'Gemessen: ' + g.text + (fehlt ? '. ' + fehlt : ''), 'schritte') + '<button class="btn" id="hand" ' + (gut ? '' : 'disabled') + '>' + icon('haken') + 'Abholen</button>' + (t.typ === 'mess' && gut ? '<p class="sub" style="margin-top:10px">Geht einmal am Tag. Willst du noch mehr laufen, hol es später ab.</p>' : ''), bind() { if ($('hand')) $('hand').onclick = () => UI.finishTaskPublic(t.id, holMenge()); } }; }
    if (t.pruef === 'foto') b = '<label class="btn" id="fotol">' + icon('kamera') + 'Foto machen<input type="file" id="foto" accept="image/*" capture="environment"></label><p class="sub" style="margin-top:10px">Zeig: ' + t.foto + '. Noch prüft keine KI, das Foto ist dein eigener Beweis.</p>';
    else if (mins) b = '<button class="btn" id="tstart">' + icon('uhr') + 'Timer starten</button>' + (Geraet.handy && t.b === 'stadtmauer' ? '<button class="btn sec2" id="tsperr">' + icon('schloss') + 'Mit Handysperre starten</button>' : '') + '<button class="btn sec2" id="hand">' + icon('haken') + 'Schon gemacht, eintragen</button>';
    else b = '<button class="btn" id="hand">' + icon('haken') + (t.typ === 'fest' ? 'Hab ich gemacht' : 'Eintragen') + '</button><p class="sub" style="margin-top:10px">' + (iosHandy ? 'Trag es ehrlich selbst ein, zu finden unter Einstellungen, Bildschirmzeit. Automatisch geht das auf dem iPhone wegen Apples Regeln noch nicht.' : t.typ === 'screen' ? 'Schau in den Einstellungen unter Bildschirmzeit oder Digitales Wohlbefinden.' : /Schritt|Health|Training/.test(t.via || '') ? 'Schau in deiner Health- oder Fitness-App nach.' : 'Trag ehrlich ein, was stimmt. Zählt fürs Tagesziel, bringt aber keine Ranglisten-Punkte.') + '</p>';
    return { html: b, bind() {
      if ($('tstart')) $('tstart').onclick = () => Focus.start(t, t.typ === 'fest' ? mins : Math.max(t.min, holMenge()));
      if ($('tsperr')) $('tsperr').onclick = () => Focus.sperre(t, t.typ === 'fest' ? mins : Math.max(t.min, holMenge()));
      if ($('hand')) $('hand').onclick = () => UI.finishTaskPublic(t.id, holMenge(), t.pruef === 'auto' ? 'selbst' : undefined);
      if ($('foto')) $('foto').onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; Fotos.lade(f).then(r => {
        UI.modal(head + '<div class="camera echt"><img alt="Dein Foto" src="' + r.gross + '"></div><button class="btn" id="fok">' + icon('haken') + 'Passt, zählt</button><button class="btn sec2" id="cancel">Nochmal</button>');
        $('fok').onclick = () => { Fotos.dazu({ d: G.day, t: t.id, img: r.klein }); UI.finishTaskPublic(t.id, holMenge()); }; $('cancel').onclick = () => UI.openTask(t.id);
      }, () => UI.toast('Das Bild ließ sich nicht öffnen. Versuch es nochmal.')); };
    } };
  }

  // ----- Echte Wege: losgehen, die Figur läuft mit, am Ziel zählt es von selbst -----
  const Weg = {
    los(t) {
      G.gang = { kind: t.kind, id: t.id, name: t.name, x: t.x, z: t.z, m: t.m, start: Date.now(), fuss: 0, roh: 0 }; save(); Lauf.erlauben(); UI.closeSheet(); MapView.deselect(); MapView.center(); chips(); MapView.laufleiste(); Sound.play('up'); UI.toast('Los geht’s! Deine Figur läuft mit.');
      if (!G.echt.wegtipp) { G.echt.wegtipp = true; save(); UI.modal(UI.hero(icon('schritte'), 'blue') + '<h2>So zählt dein Weg</h2>' + UI.ev('info', 'Am besten bleibt das Spiel offen. Ist das Handy gesperrt, zählt nur die Luftlinie, und das erst, wenn du wieder reinschaust.', 'uhr') + UI.ev('info', 'Zu Fuß zählt. Bei Auto, Bus oder Rad stoppt die Zählung von selbst.', 'schritte') + UI.ev('warn', 'Schau auf die Straße, nicht aufs Handy. Betritt keine Privatgrundstücke, das Ziel zählt auch von der Straße aus.', 'info') + '<button class="btn" id="mclose">Alles klar</button>'); $('mclose').onclick = UI.closeModal; }
    },
    rest() { const g = G.gang; return Math.round(Math.hypot(g.x - G.map.px, g.z - G.map.pz) / 10) * 10; },
    karte() { const p = Geo.zuLL(G.gang.x, G.gang.z), q = p.lat.toFixed(5) + ',' + p.lon.toFixed(5); return /iPhone|iPad|Mac/.test(navigator.userAgent) ? 'https://maps.apple.com/?daddr=' + q + '&dirflg=w' : 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + q; },
    zeigen() {
      const g = G.gang; if (!g) return; const min = Math.floor((Date.now() - g.start) / 6e4);
      UI.modal(UI.hero(icon('schritte'), 'blue') + '<h2>' + esc(g.name) + '</h2><div class="cmp" style="grid-template-columns:1fr 1fr;margin:12px 0"><span><b>' + (Lauf.pos ? UI.fmt(Weg.rest()) + ' m' : '–') + '</b>noch Luftlinie</span><span><b>' + UI.fmt(g.fuss || 0) + ' m</b>zu Fuß gezählt</span></div><p class="sub">Unterwegs seit ' + UI.plural(min, 'Minute', 'Minuten') + '</p><p class="t" id="wegt" style="margin-top:10px">' + Lauf.text + '</p><button class="btn" id="wda">' + icon('ziel') + 'Bin da, prüfen</button><a class="btn sec2" href="' + Weg.karte() + '" target="_blank" rel="noopener">Weg in der Karten-App zeigen</a><button class="btn sec2" id="mclose">Weiterlaufen</button><button class="btn red" id="wab">Abbrechen</button>');
      $('mclose').onclick = UI.closeModal; $('wab').onclick = () => { G.gang = null; Lauf.schlafen(); save(); UI.closeModal(); chips(); MapView.deselect(); Lauf.passe(); MapView.laufleiste(); }; $('wda').onclick = () => Weg.da();
    },
    async da() {
      const g = G.gang, knopf = $('wda'); if (!g || !knopf) return; knopf.disabled = true; $('wegt').textContent = 'Ich schau kurz, ob das passt …'; const bis = Date.now() + 9000; Lauf.erlauben(); while (Date.now() < bis && !(Lauf.frisch && Lauf.pos.acc < 66 && Date.now() - Lauf.pos.t < 12000)) await new Promise(r => setTimeout(r, 400));
      if (!$('wegt') || G.gang !== g) return; const sagen = s => { $('wegt').textContent = s; knopf.disabled = false; };
      if (Lauf.zustand === 'gesperrt') return sagen('Dein Standort ist gesperrt. Gib ihn in den Einstellungen frei.'); if (!Lauf.frisch) return sagen('Ich finde dich gerade nicht. Geh kurz ins Freie und versuch es nochmal.');
      const r = Weg.rest(); if (r > 35 + Math.min(35, Lauf.pos.acc)) return sagen('Noch nicht ganz: Es sind noch etwa ' + UI.fmt(r) + ' m Luftlinie.'); const f = MapView.noetig(g) - MapView.zuFuss(); if (f > 0) return sagen('Du bist da, aber davon waren zu wenig Meter zu Fuß. Lauf noch ' + UI.fmt(f) + ' m, dann zählt es.');
      UI.closeModal(); UI.setView('map'); MapView.einsammeln();
    },
  };
  const esc = s => UI.esc(s);

  // ----- Kleine Anzeigen über der Leiste: laufender Timer, laufender Weg -----
  function chips() {
    const el = $('chips'); if (!el) return; let h = ''; const zeit = Focus.rest();
    if (zeit) h += '<button id="ch1">' + icon('uhr') + '<b>' + zeit + '</b>' + (T[G.timer.t] || {}).name + '</button>'; if (G.gang && !Tutorial.active) h += '<button id="ch2">' + icon('schritte') + '<b>' + (Lauf.frisch ? UI.fmt(Weg.rest()) + ' m' : 'Unterwegs') + '</b>' + esc(G.gang.name) + '</button>';
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; if ($('ch1')) $('ch1').onclick = () => Focus.zeigen(); if ($('ch2')) $('ch2').onclick = () => Weg.zeigen(); }
  }

  // ----- Notizen: Was beim Testen auffällt, direkt für Claude aufschreiben -----
  function notizHtml() { const a = G.notizen || []; return '<div class="card"><h3>Notiz für Claude</h3><p class="t">Was nervt, was fehlt, was ist cool? ' + (Cloud.an ? 'Claude liest das beim nächsten Weiterbauen.' : 'Gespeicherte Notizen kannst du kopieren und Claude schicken.') + '</p><textarea id="ntxt" style="height:86px;font-family:inherit" placeholder="z. B. Der Timer war zu leise">' + esc(entwurf()) + '</textarea><button class="btn" id="nsave">Speichern</button>' + (a.length ? '<div style="margin-top:12px">' + a.slice(-5).reverse().map(n => '<div class="lb"><span class="nm">' + esc(n.text) + '<small>Tag ' + (+n.tag || 0) + (n.da ? ', ist bei Claude' : '') + '</small></span></div>').join('') + '</div><button class="btn sec2" id="ncopy">Alle kopieren (' + a.length + ')</button>' : '') + '</div>'; }
  const entwurf = v => { try { if (v === undefined) return localStorage.getItem('apo-entwurf') || ''; localStorage.setItem('apo-entwurf', v); } catch (e) { } return ''; };
  function bindNotiz() {
    if (!$('ntxt')) return; $('ntxt').oninput = () => entwurf($('ntxt').value);
    $('nsave').onclick = () => { const x = $('ntxt').value.trim().slice(0, 2000); if (!x) return UI.toast('Schreib erst etwas rein.'); G.notizen = (G.notizen || []).concat([{ id: Date.now().toString(36), text: x, tag: G.day, zeit: new Date().toISOString(), da: false }]).slice(-100); entwurf(''); save(); UI.renderView(); UI.toast('Notiz gespeichert'); Cloud.notizen(); };
    if ($('ncopy')) $('ncopy').onclick = () => { const c = G.notizen.map(n => 'Tag ' + n.tag + ': ' + n.text).join('\n'), zeig = () => { UI.modal('<h2>Deine Notizen</h2><textarea id="svt" readonly></textarea><button class="btn" id="mclose">Fertig</button>'); $('svt').value = c; $('svt').select(); $('mclose').onclick = UI.closeModal; }; navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(c).then(() => UI.toast('Notizen kopiert'), zeig) : zeig(); };
  }

  function init() {
    setInterval(() => { Focus.tick(); chips(); }, 500); setInterval(pruefen, 5000); setInterval(() => Lauf.passe(), 3000); Ort.nachladen();
    document.addEventListener('visibilitychange', () => { Lauf.passe(); if (!document.hidden) setTimeout(pruefen, 400); }); window.addEventListener('pageshow', () => setTimeout(pruefen, 400));
    if (G.tutorial.done && !G.echt.an && !G.echt.gefragt && G.stats.tasks > 0) setTimeout(() => { if (frei()) angebot(); }, 1200); else setTimeout(pruefen, 1200);
  }
  return { vorschlaege, init, an, starten, angebot, aufgabe, zuFrueh, pruefen, bisMorgen, vorschlagHtml, kalenderHtml, albumHtml, notizHtml, bindNotiz, chips, Weg, heute };
})();

// ===== Spielstand online sichern (nur in der Online-Fassung auf claude.ai) =====
// Jedes Gerät behält seinen Stand auch lokal. Neuer gewinnt; haben beide etwas Neues, entscheidet der Spieler.
const Cloud = (() => {
  const $ = id => document.getElementById(id), META = 'apo-sync'; let db = null, ref = null, tm = 0, laeuft = false, nochmal = false, zuletzt = 0, fehler = false, frage = false;
  const meta = v => { try { if (v) localStorage.setItem(META, JSON.stringify(v)); return JSON.parse(localStorage.getItem(META)) || { rev: 0, ts: 0 }; } catch (e) { return { rev: 0, ts: 0 }; } };
  const geraet = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Handy' : 'Laptop';
  async function init() {
    if (!window.claude || !window.claude.use) return;
    try { const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!d || !u) return; const id = await u.id(); if (!id) return; db = d; ref = d.doc('data/users/' + id + '/stand'); } catch (e) { return; }
    await abgleich(); notizen(); if (UI.view === 'mehr') UI.renderView();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(tm); if (G.ts > meta().ts) abgleich(); } else abgleich(); });
  }
  const text = () => JSON.stringify(G);
  async function abgleich() {
    if (!ref || frage) return; if (laeuft) { nochmal = true; return; } laeuft = true;
    try {
      const s = await ref.get(), m = meta(); fehler = false;
      if (s.exists && (s.data().rev || 0) > m.rev) {
        const c = s.data(), eigen = G.tutorial.done && G.stats.tasks > 0 && (G.echt.an ? G.ts > m.ts : m.rev === 0); // auch eine Probier-Stadt nie ungefragt ersetzen
        if (!eigen) nehmen(c); else if (!s.metadata.fromCache) fragen(c);
      } else if (G.echt.an && G.ts > m.ts && (s.exists || !s.metadata.fromCache)) {
        const rev = Math.max(m.rev, s.exists ? s.data().rev || 0 : 0) + 1, ts = G.ts; await ref.set({ rev, ts, tag: G.day, aufgaben: G.stats.tasks, geraet: geraet(), stand: text() }); meta({ rev, ts }); zuletzt = Date.now();
      } else if (G.echt.an) zuletzt = Date.now();
    } catch (e) { fehler = true; clearTimeout(tm); if (!e || e.code !== 'revoked') tm = setTimeout(abgleich, 30000); }
    laeuft = false; if (nochmal) { nochmal = false; geaendert(); }
  }
  function nehmen(c) { let s; try { s = JSON.parse(c.stand); } catch (e) { return; } if (!s || s.v !== 1 || !s.b || !s.res) return; try { localStorage.setItem(SAVE_KEY, c.stand); } catch (e) { return; } meta({ rev: c.rev, ts: s.ts || c.ts }); G = load(); Tutorial.weg(); MapView.loadFog(); UI.closeModal(); UI.refreshAll(); UI.setView('city'); UI.toast('Dein Spielstand vom ' + (['iPhone', 'iPad', 'Handy', 'Laptop'].includes(c.geraet) ? c.geraet : 'anderen Gerät') + ' ist da'); setTimeout(Alltag.pruefen, 900); }
  function fragen(c) {
    if ($('modal').classList.contains('open') || Tutorial.active) { setTimeout(abgleich, 5000); return; } frage = true;
    UI.modal('<h2>Zwei Spielstände</h2><p class="t">Du hast auf zwei Geräten gespielt. Welcher soll gelten? Der andere wird ersetzt.</p><button class="btn" id="c1">Dieses Gerät: Tag ' + G.day + ', ' + G.stats.tasks + ' Aufgaben</button><button class="btn sec2" id="c2">Anderes Gerät: Tag ' + (+c.tag || '?') + ', ' + (+c.aufgaben || 0) + ' Aufgaben</button>');
    $('c1').onclick = () => { frage = false; UI.closeModal(); const m = meta(); meta({ rev: c.rev, ts: Math.min(m.ts, G.ts - 1) }); abgleich(); }; $('c2').onclick = () => { frage = false; nehmen(c); };
  }
  function geaendert() { if (!ref || !G.echt.an) return; clearTimeout(tm); tm = setTimeout(abgleich, 2500); }
  // Notizen liegen einzeln in der Datenbank, damit Claude sie lesen kann
  async function notizen() { if (!db) return; for (const n of (G.notizen || []).filter(n => !n.da)) { try { await db.doc('notizen/' + n.id).set({ text: n.text, tag: n.tag, zeit: n.zeit, geraet: geraet() }); const x = (G.notizen || []).find(q => q.id === n.id); if (x) { x.da = true; save(); } } catch (e) { return; } } if (UI.view === 'mehr' && document.activeElement !== $('ntxt')) UI.renderView(); }
  const status = () => !ref ? (window.claude && window.claude.use ? 'Der Spielstand liegt gerade nur auf diesem Gerät.' : 'Der Spielstand liegt nur auf diesem Gerät. Zur Sicherheit ab und zu den Code kopieren.') : !G.echt.an ? 'Im Probier-Modus wird nichts online gesichert.' : fehler ? 'Gerade keine Verbindung. Wird später nachgeholt, hier ist alles gespeichert.' : 'Online gesichert' + (zuletzt ? ', zuletzt um ' + new Date(zuletzt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '') + '. Handy und Laptop haben denselben Stand.';
  return { init, geaendert, notizen, status, abgleich, get an() { return !!ref; } };
})();
