// ===== Freunde: koppeln, Rangliste, Städte besuchen (Server: server/worker.js) =====
// Erst wer selbst einlädt oder einen Code eingibt, wird angelegt. Vorher geht nichts ins Netz.
const Netz = (() => {
  const URL0 = window.APO_SERVER || 'https://apokalypse-stadt.lalbrecht1305.workers.dev', KL = 'apo-freunde', KE = 'apo-einladung', $ = id => document.getElementById(id), esc = t => UI.esc(t);
  let liste = [], fehler = '', zuletzt = 0, laeuft = null, gesendet = '', timer = 0;
  const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, leg = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const da = () => !!(G && G.netz && G.netz.key), link = () => URL0 + '/e/' + G.netz.code;
  async function ruf(was, d) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try { const r = await fetch(URL0 + '/' + was, { method: 'POST', body: JSON.stringify(d), signal: c.signal }), o = await r.json(); return o && typeof o === 'object' ? o : { ok: false, grund: 'Der Server antwortet komisch.' }; }
    catch (e) { return { ok: false, netz: true, grund: 'Keine Verbindung. Bist du online?' }; } finally { clearTimeout(t); }
  }
  // Nur das Aussehen der Stadt, keine Orte, keine Messwerte
  function meineStadt() {
    const b = {}, l = {}; BUILDINGS.forEach(d => { const x = G.b[d.id]; b[d.id] = [x.built ? 1 : 0, x.level, x.status === 'verwildert' ? 1 : 0]; }); SURVIVORS.forEach(s => { const x = G.surv[s.id]; l[s.id] = !x.rescued ? 0 : x.house ? 2 : 1; });
    return { b, l, schutz: Math.round(G.schutz), deko: G.deko };
  }
  function nimm(r) { // Antwort vom Server übernehmen, nichts ungeprüft anzeigen
    if (r.unbekannt) { G.netz = null; liste = []; leg(KL, null); save(); return; } if (!r.ok || !Array.isArray(r.freunde)) return;
    if (G.netz && (G.netz.name !== r.name || G.netz.code !== r.code)) { G.netz.name = r.name; G.netz.code = r.code; save(); }
    const alt = new Set(liste.map(f => f.id)), kennt = zuletzt || liste.length;
    liste = r.freunde.filter(f => f && typeof f.id === 'string').map(f => ({ id: f.id, name: String(f.name || '?').slice(0, 16), punkte: Math.max(0, Math.round(+f.punkte || 0)), tag: Math.max(1, Math.round(+f.tag || 1)), ts: +f.ts || 0, stadt: f.stadt || {} })); leg(KL, liste);
    const neu = liste.filter(f => !alt.has(f.id)); if (kennt && neu.length && !r.neu) UI.toast(neu[0].name + (neu.length > 1 ? ' und ' + (neu.length - 1) + ' weitere sind' : ' ist') + ' jetzt mit dir gekoppelt!');
  }
  // Abgleich: eigene Stadt hochladen, Freunde holen. Höchstens alle paar Sekunden, nie zwei gleichzeitig.
  function abgleich(sofort) {
    if (!da() || Tutorial.active || $('visit') || laeuft) return laeuft || Promise.resolve(); if (!sofort && Date.now() - zuletzt < 12000) return Promise.resolve();
    const s = { punkte: score(), tag: G.day, stadt: meineStadt() }, txt = JSON.stringify(s), key = G.netz.key;
    return laeuft = ruf('abgleich', Object.assign({ key }, s)).then(r => { laeuft = null; if (!da() || G.netz.key !== key) return; fehler = r.ok ? '' : r.grund; if (r.ok) gesendet = txt; if (r.ok || r.unbekannt) nimm(r); zuletzt = Date.now(); neuZeigen(); });
  }
  function neuZeigen() { if (UI.view === 'rang' && !$('modal').classList.contains('open')) { const v = $('view'), y = v.scrollTop; UI.renderView(); v.scrollTop = y; } }
  // Nach Änderungen am Spielstand gesammelt hochladen
  function geaendert() { if (!da() || timer) return; timer = setTimeout(() => { timer = 0; if (!document.hidden && !Tutorial.active && JSON.stringify({ punkte: score(), tag: G.day, stadt: meineStadt() }) !== gesendet) abgleich(true); }, 15000); }

  // Name nur einmal fragen, dann anlegen
  function mitName(titel, weiter) {
    if (da()) return weiter();
    UI.modal(UI.hero(icon('bewohner'), 'blue') + '<h2>' + titel + '</h2><p class="t">Wie sollen dich deine Freunde sehen?</p><input id="nname" class="feld" maxlength="16" autocomplete="nickname" placeholder="Dein Name"><p class="sub" style="margin-top:10px">Deine Freunde sehen deinen Namen, deine Punkte und deine Stadt. Wohnort, Standort, Fotos und Messwerte bleiben auf deinem Handy.</p><button class="btn" id="nok">Weiter</button><button class="btn sec2" id="cancel">Abbrechen</button>');
    $('cancel').onclick = UI.closeModal; const los = async () => { const n = $('nname').value.trim(), b = $('nok'); if (!n) { UI.toast('Gib einen Namen ein.'); return; } if (b.disabled) return; b.disabled = true; b.textContent = 'Moment …'; const r = await ruf('neu', { name: n }); if (!$('nok')) return; if (!r.ok || !r.key) { b.disabled = false; b.textContent = 'Weiter'; return UI.toast(r.grund || 'Hat nicht geklappt.'); } G.netz = { key: r.key, id: r.id, name: r.name, code: r.code }; liste = []; save(); await abgleich(true); if ($('nok') || !$('modal').classList.contains('open')) weiter(); };
    $('nok').onclick = los; $('nname').onkeydown = e => { if (e.key === 'Enter') los(); };
  }
  const kopieren = (t, was) => { const alt = () => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } a.remove(); UI.toast(ok ? was + ' kopiert' : 'Kopieren ging nicht. Tipp lange auf den Text.'); }; navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(() => UI.toast(was + ' kopiert'), alt) : alt(); };
  function einladen() {
    mitName('Freund einladen', () => {
      const text = 'Ich baue gerade meine Stadt in Apokalypse-Stadt wieder auf. Mach mit, dann können wir uns besuchen: ', kann = Geraet.teilen || navigator.share;
      UI.modal(UI.hero(icon('brief'), 'green') + '<h2>Freund einladen</h2><p class="t">Schick deinen Link per WhatsApp oder wie du magst. Wer ihn öffnet und zustimmt, ist mit dir gekoppelt.</p><div class="linkf" id="nlink">' + esc(link()) + '</div>' + (kann ? '<button class="btn" id="nteil">' + icon('brief') + 'Link verschicken</button>' : '') + '<button class="btn' + (kann ? ' sec2' : '') + '" id="nkop">Link kopieren</button><p class="t" style="margin-top:14px;text-align:center">Oder dein Code zum Eintippen:</p><div class="codef" id="ncode">' + esc(G.netz.code) + '</div><button class="btn sec2" id="mclose">Fertig</button>');
      $('mclose').onclick = () => { UI.closeModal(); neuZeigen(); }; $('nkop').onclick = () => kopieren(link(), 'Link'); $('ncode').onclick = () => kopieren(G.netz.code, 'Code');
      if (kann) $('nteil').onclick = () => { const d = { title: 'Apokalypse-Stadt', text, url: link() }; (Geraet.teilen ? Geraet.teilen(d) : navigator.share(d)).catch(e => { if (!/abort|cancel/i.test(String(e && (e.name + e.message)))) kopieren(link(), 'Link'); }); };
    });
  }
  const saubererCode = t => { const m = String(t).match(/\/e\/([A-Za-z0-9]{6})/) || String(t).match(/[?&]e=([A-Za-z0-9]{6})/); return (m ? m[1] : String(t)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); };
  function codeEingeben(vor) {
    mitName('Code eingeben', () => {
      UI.modal('<h2>Code eingeben</h2><p class="t">Den Code oder Link bekommst du von deinem Freund.</p><input id="ncin" class="feld code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="z. B. K7M2PX" value="' + esc(vor || '') + '"><button class="btn" id="nok2">Koppeln</button><button class="btn sec2" id="cancel">Abbrechen</button>');
      $('cancel').onclick = UI.closeModal; $('nok2').onclick = async () => { const c = saubererCode($('ncin').value), b = $('nok2'); if (c.length !== 6) return UI.toast('Der Code hat 6 Zeichen.'); b.disabled = true; const r = await koppeln(c); if (!r.ok && $('nok2')) { $('nok2').disabled = false; UI.toast(r.grund); } };
    });
  }
  async function koppeln(code) {
    const r = await ruf('koppeln', { key: G.netz.key, code }); if (r.unbekannt) nimm(r); if (!r.ok) return r; nimm(r); zuletzt = Date.now(); leg(KE, null); const f = liste.find(x => x.name === r.neu);
    UI.modal(UI.hero(icon('bewohner'), 'green') + '<h2>' + (r.schon ? 'Ihr seid schon gekoppelt' : 'Gekoppelt mit ' + esc(r.neu) + '!') + '</h2><p class="t">' + (r.schon ? esc(r.neu) + ' steht schon in deiner Rangliste.' : 'Ihr seht euch jetzt beide in der Rangliste und könnt euch gegenseitig besuchen.') + '</p>' + (f ? '<button class="btn" id="nbes">Stadt ansehen</button>' : '') + '<button class="btn sec2" id="mclose">Zur Rangliste</button>'); if (!r.schon) Sound.play('rescue');
    $('mclose').onclick = () => { UI.closeModal(); UI.setView('rang'); }; if (f) $('nbes').onclick = () => { UI.closeModal(); besuchen(f.id); }; return r;
  }
  // Einladung aus einem Link: merken und erst zeigen, wenn Wohnort und Tutorial fertig sind
  function merken(t) { const c = saubererCode(t); if (c.length === 6) { leg(KE, { c, t: Date.now() }); setTimeout(einladungZeigen, 600); } }
  let zeigt = false;
  async function einladungZeigen() {
    const e = lies(KE, null); if (!e || zeigt || !G || !ruhig()) return; if (Date.now() - e.t > 14 * 864e5 || (G.netz && G.netz.code === e.c)) return leg(KE, null); zeigt = true;
    let n = ''; try { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000), r = await (await fetch(URL0 + '/wer/' + e.c, { signal: c.signal })).json(); clearTimeout(t); if (!r.ok) { leg(KE, null); zeigt = false; return UI.toast('Diese Einladung gilt nicht mehr.'); } n = String(r.name); } catch (x) { setTimeout(() => { zeigt = false; }, 60000); return; } // ohne Netz später nochmal
    if (!ruhig()) { zeigt = false; return; }
    UI.modal(UI.hero(icon('brief'), 'green') + '<h2>' + esc(n) + ' lädt dich ein</h2><p class="t">Koppelt eure Städte: gemeinsame Rangliste und gegenseitig besuchen.</p><button class="btn" id="nja">Koppeln</button><button class="btn sec2" id="mclose">Nein danke</button>');
    $('mclose').onclick = () => { leg(KE, null); zeigt = false; UI.closeModal(); }; $('nja').onclick = () => mitName('Koppeln mit ' + esc(n), async () => { const b = $('nja') || $('nok'); if (b) b.disabled = true; const r = await koppeln(e.c); zeigt = false; if (!r.ok) { UI.closeModal(); UI.toast(r.grund); if (!r.netz) leg(KE, null); } });
    const w = setInterval(() => { if (!$('modal').classList.contains('open')) { clearInterval(w); zeigt = false; } }, 1000);
  }
  const ruhig = () => !document.hidden && !$('loading') && G.tutorial.done && !Tutorial.active && !Ort.offen && !$('modal').classList.contains('open') && !$('visit') && !$('tl') && !MapView.walking && !Focus.running;

  function besuchen(id) { const f = liste.find(x => x.id === id); if (f) Visit.show(f.name, f); }
  const wann = ts => { const m = Math.max(0, (Date.now() - ts) / 6e4); return m < 60 ? 'gerade aktiv' : m < 1440 ? 'vor ' + UI.plural(Math.floor(m / 60), 'Stunde', 'Stunden') : 'vor ' + UI.plural(Math.floor(m / 1440), 'Tag', 'Tagen'); };
  function html(me) {
    if (!da()) return '<div class="card"><h3>Freunde</h3><p class="t">Spiel zusammen mit deinen Leuten: gemeinsame Rangliste und Städte besuchen.</p><button class="btn" id="nein">' + icon('brief') + 'Freund einladen</button><button class="btn sec2" id="ncod">Ich hab einen Code</button></div>';
    const r = liste.map(f => ({ n: f.name, s: f.punkte, id: f.id, u: 'Tag ' + f.tag + ', ' + wann(f.ts) })).concat({ n: G.netz.name + ' (du)', s: me, me: true, u: 'Tag ' + G.day }).sort((a, b) => b.s - a.s);
    return '<div class="card"><h3>Freunde <span class="pill ' + (liste.length ? 'green' : '') + '">' + liste.length + '</span></h3>' + (liste.length ? '' : '<p class="t">Noch niemand gekoppelt. Verschick deinen Link!</p>') + r.map((x, i) => '<div class="lb' + (x.me ? ' me' : '') + '"><span class="pos">' + (i + 1) + '</span><span class="nm">' + esc(x.n) + '<small>' + x.u + '</small></span><span class="rw">' + UI.fmt(x.s) + '</span>' + (x.me ? '' : '<button class="btn sec2 sm" data-besuch="' + esc(x.id) + '">Besuchen</button>') + '</div>').join('') + (fehler ? '<p class="sub" style="margin-top:8px">' + esc(fehler) + ' Du siehst den letzten Stand.</p>' : '') +
      '<button class="btn" id="nein">' + icon('brief') + 'Freund einladen</button><button class="btn sec2" id="ncod">Code eingeben</button><button class="btn sec2" id="nver">Name und Freunde verwalten</button></div>';
  }
  function verwalten() {
    UI.modal('<h2>Name und Freunde</h2><p class="sub">Dein Name</p><input id="nname" class="feld" maxlength="16" value="' + esc(G.netz.name) + '"><button class="btn sec2" id="num">Namen speichern</button>' + (liste.length ? '<p class="sub" style="margin-top:14px">Freunde</p>' + liste.map(f => '<div class="lb"><span class="nm">' + esc(f.name) + '</span><button class="btn sec2 sm" data-tr="' + esc(f.id) + '">Trennen</button></div>').join('') : '') + '<p class="sub" style="margin-top:14px">Hat jemand Fremdes deinen Link? Mit einem neuen Code gilt der alte nicht mehr.</p><button class="btn sec2" id="nneu">Neuen Code holen</button><button class="btn red" id="nweg">Mich vom Server löschen</button><button class="btn sec2" id="mclose">Fertig</button>');
    const tu = async (w, d, ok) => { const r = await ruf(w, Object.assign({ key: G.netz.key }, d)); if (!r.ok && !r.unbekannt) return UI.toast(r.grund); nimm(r); if (ok) UI.toast(ok); return true; }, sicher = (b, t, f) => { if (b.dataset.sure) return f(); b.dataset.sure = 1; b.textContent = t; };
    $('mclose').onclick = () => { UI.closeModal(); neuZeigen(); }; $('num').onclick = () => { const n = $('nname').value.trim(); if (n) tu('name', { name: n }, 'Gespeichert'); }; $('nneu').onclick = () => tu('neuercode', {}, 'Du hast einen neuen Code');
    $('modalbox').querySelectorAll('[data-tr]').forEach(b => b.onclick = () => sicher(b, 'Sicher?', async () => { if (await tu('trennen', { id: b.dataset.tr }, 'Getrennt')) verwalten(); }));
    $('nweg').onclick = () => sicher($('nweg'), 'Name, Punkte und Freunde löschen? Nochmal tippen', async () => { const r = await ruf('loeschen', { key: G.netz.key }); if (!r.ok && !r.unbekannt) return UI.toast(r.grund); G.netz = null; liste = []; leg(KL, null); save(); UI.closeModal(); neuZeigen(); UI.toast('Alles gelöscht. Deine Stadt auf dem Handy bleibt.'); });
  }
  function binden() { const on = (i, f) => { const e = $(i); if (e) e.onclick = f; }; on('nein', einladen); on('ncod', () => codeEingeben()); on('nver', verwalten); $('viewin').querySelectorAll('[data-besuch]').forEach(b => b.onclick = () => besuchen(b.dataset.besuch)); if (da()) abgleich(); }
  function init() {
    liste = da() ? lies(KL, []) : []; if (!Array.isArray(liste)) liste = [];
    const m = location.search.match(/[?&]e=([A-Za-z0-9]{6})/); if (m) { merken(m[1]); try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { } }
    Geraet.links(u => merken(u)); setTimeout(() => abgleich(true), 2500); document.addEventListener('visibilitychange', () => { if (!document.hidden) { abgleich(); setTimeout(einladungZeigen, 1500); } }); setInterval(einladungZeigen, 4000); setInterval(() => { if (!document.hidden && UI.view === 'rang') abgleich(); }, 30000);
  }
  return { init, html, binden, einladen, geaendert, abgleich, merken, ruhig, get da() { return da(); }, get liste() { return liste; } };
})();

// ===== Das Tutorial geht weiter: Rosa erklärt Neues genau dann, wenn es zum ersten Mal passiert =====
const Hinweis = (() => {
  const $ = id => document.getElementById(id); let offen = null, letzter = 0;
  const gerettet = () => SURVIVORS.filter(s => s.id !== 'rosa' && G.surv[s.id].rescued), gebaut = () => BUILDINGS.filter(b => !b.start && G.b[b.id].built), ohneHaus = () => SURVIVORS.filter(s => G.surv[s.id].rescued && !G.surv[s.id].house), kosten = c => UI.resStr(c), zurStadt = f => () => { UI.setView('city'); f && f(); };
  const EXTRA = { lazarett: 'Hier zählen Schlaf, Wasser und Pausen. Vieles davon machst du sowieso, also nimm es mit!', gewaechshaus: 'Selbst kochen und Obst essen bringt hier was. Es verwildert langsamer als die anderen, erst nach 3 Tagen Pause.', werkstatt: 'Hier passt alles rein, was du gern machst: Musik, Zeichnen, Reparieren. Es verwildert erst nach 3 Tagen Pause.', funkturm: 'Triff Freunde oder ruf deine Familie an. Außerdem fängt der Turm mehr Funksprüche auf: bis zu 4 gleichzeitig.' };
  // Reihenfolge = Wichtigkeit. sofort: kommt auch, wenn heute schon zwei Tipps dran waren
  const TIPPS = [
    { id: 'funk', sofort: 1, wenn: () => gerettet().length > 0, t: () => 'Dein erster Funkspruch, und <b>' + gerettet()[0].name + '</b> ist da! Jeder Funkspruch gilt nur ein paar Tage. Schaffst du einen nicht, meldet sich die Person später von woanders. Schau also öfter auf die Karte.', a: ['Zur Karte', () => UI.setView('map')] },
    { id: 'neubau', sofort: 1, wenn: () => BUILDINGS.some(b => b.survivor && G.surv[b.survivor].rescued && !G.b[b.id].built), t: () => { const b = BUILDINGS.find(b => b.survivor && G.surv[b.survivor].rescued && !G.b[b.id].built); return S[b.survivor].name + ' kann das Gebäude <b>' + b.name + '</b> wieder flott machen. Der Aufbau kostet ' + kosten(REBUILD_COST) + '. Danach gibt es dort neue Aufgaben: ' + b.bereich + '.'; }, a: ['Zeig mir', () => { const b = BUILDINGS.find(b => b.survivor && G.surv[b.survivor].rescued && !G.b[b.id].built); if (b) UI.openBuilding(b.id); }] },
    ...Object.keys(EXTRA).map(id => ({ id: 'bau_' + id, sofort: 1, wenn: () => G.b[id].built, t: () => 'Neues Gebäude: <b>' + B[id].name + '</b>! ' + EXTRA[id], a: ['Ansehen', () => UI.openBuilding(id)] })),
    { id: 'haus', wenn: () => ohneHaus().length > 0 && canPay(HOUSE_COST), t: () => '<b>' + ohneHaus()[0].name + '</b> schläft noch im Zelt. Ein Haus kostet ' + kosten(HOUSE_COST) + ' und bringt dir 100 Punkte. Der Bonus wirkt erst mit Haus.', a: ['Haus bauen', () => { const s = ohneHaus()[0]; if (s) UI.openSurvivor(s.id); }] },
    { id: 'verwildert', sofort: 1, wenn: () => BUILDINGS.some(b => G.b[b.id].built && G.b[b.id].status === 'verwildert'), t: () => 'Oh nein, <b>' + BUILDINGS.find(b => G.b[b.id].built && G.b[b.id].status === 'verwildert').name + '</b> ist verwildert. Keine Panik: Eine einzige Aufgabe dort holt es zurück. Wartest du länger, können Stufen verloren gehen.', a: ['Hinschauen', () => { const b = BUILDINGS.find(b => G.b[b.id].built && G.b[b.id].status === 'verwildert'); if (b) UI.openBuilding(b.id); }] },
    { id: 'ziel', wenn: () => G.today.goalPaid, t: 'Tagesziel geschafft! Ab jetzt zählt deine <b>Serie</b>: jeder Tag mit Tagesziel verlängert sie. Alles, was du heute noch machst, bringt trotzdem Material.' },
    { id: 'ausbau', wenn: () => G.day > 1 && BUILDINGS.some(b => G.b[b.id].built && G.b[b.id].level < 3 && canPay(upgradeCost(G.b[b.id].level, works('kurt')))), t: 'Du hast genug Material zum <b>Ausbauen</b>. Höhere Stufen bringen mehr Ertrag, mehr Aufgaben zur Auswahl und 50 Punkte pro Stufe. Tipp dafür auf ein Gebäude.' },
    { id: 'runde', wenn: () => G.day > 1 && G.echt.an && G.b.sportplatz.built && !taskDoneToday('spazieren') && Lauf.zustand !== 'gesperrt', t: 'Tipp: Bei <b>Runde um den Block</b> läuft die Karte mit. Kommst du an Fundorten oder Funksprüchen vorbei, sammelst du sie gleich mit ein.', a: ['Runde starten', () => Alltag.Runde.los()] },
    { id: 'schrott', wenn: () => G.res.schrott > 0, t: 'Du hast <b>Schrott</b> gefunden. Der ist selten: Du brauchst ihn für Deko und ab Stufe 4. Mehr davon gibt es an den Fundorten auf der Karte und einen für jedes geschaffte Tagesziel.' },
    { id: 'wunsch', wenn: () => G.day > 1 && !!openWish(), t: () => '<b>' + S[openWish().sid].name + '</b> hat heute einen Wunsch. Erfüllst du ihn, gibt es ' + kosten(WUNSCH) + ' extra. Er steht unter „Heute“.', a: ['Zeig mir', () => UI.setView('heute')] },
    { id: 'schutz', wenn: () => G.day > 1 && G.schutz < 50, t: () => 'Deine <b>Stadtmauer</b> hat ' + Math.round(G.schutz) + ' % Schutz. Ab 50 % verwildern alle Gebäude einen Tag später. Jeden Tag bröckeln 8 % weg, Handypausen bauen sie wieder auf.', a: ['Zur Mauer', () => UI.openBuilding('stadtmauer')] },
    { id: 'freunde', wenn: () => G.day > 1 && !Netz.da, t: 'Zu zweit macht Wiederaufbauen mehr Spaß. <b>Lade einen Freund ein</b>, dann seht ihr euch in der Rangliste und könnt euch besuchen.', a: ['Einladen', () => Netz.einladen()] },
    { id: 'exped', wenn: () => G.day > 2 && SURVIVORS.some(s => G.surv[s.id].rescued && G.surv[s.id].house && !G.surv[s.id].away), t: 'Bewohner mit Haus kannst du auf <b>Expedition</b> schicken. Nach 1 bis 4 Tagen kommen sie mit Material zurück. Tipp dafür auf einen Bewohner.', a: ['Bewohner', () => UI.setView('leute')] },
    { id: 'schild', wenn: () => G.day > 4 && G.urlaub.rest > 0 && !G.urlaub.an, t: 'Falls du mal krank bist, Klausuren hast oder wegfährst: Unter „Heute“ gibt es das <b>Urlaubsschild</b>. Damit verwildert nichts, 5 Tage pro Saison.' },
  ];
  const kannZeigen = () => G && G.heim && Netz.ruhig() && UI.view === 'city' && !UI.sheetOpen;
  function weg(gesehen) { if (!offen) return; const t = offen; offen = null; if (gesehen) { G.tipps[t.id] = G.day; letzter = Date.now(); save(); } if (!Tutorial.active) { $('tut').classList.remove('on'); $('tut').innerHTML = ''; } }
  function zeige(t) {
    offen = t; const el = $('tut'); el.classList.add('on'); el.innerHTML = '<div class="bub" id="tipp"><div class="ava">' + portrait('rosa') + '</div><div class="who">Rosa</div><div class="txt">' + (typeof t.t === 'function' ? t.t() : t.t) + '</div><div class="acts">' + (t.a ? '<button class="ghost" id="tpok">Alles klar</button><button id="tpa">' + t.a[0] + '</button>' : '<button id="tpok">Alles klar</button>') + '</div></div>';
    $('tpok').onclick = () => weg(true); if (t.a) $('tpa').onclick = () => { weg(true); t.a[1](); }; Sound.play('tap');
  }
  function tick() {
    if (!G) return; if (offen) { if (Tutorial.active) offen = null; else if (!kannZeigen()) weg(false); return; }
    if (!kannZeigen()) { letzter = Math.max(letzter, Date.now() - 23500); return; } if (Date.now() - letzter < 25000) return; // erst zur Ruhe kommen lassen
    if (!G.tipps) { G.tipps = {}; if (G.stats.tasks > 40) TIPPS.forEach(t => { if (t.wenn() && t.id !== 'freunde') G.tipps[t.id] = 1; }); save(); } // wer schon lange spielt, kennt das meiste
    const heute = Object.values(G.tipps).filter(d => d === G.day).length, t = TIPPS.find(x => !G.tipps[x.id] && (x.sofort || heute < 2) && x.wenn()); if (t) zeige(t);
  }
  setInterval(tick, 1000);
  return { TIPPS, tick, zeige, weg, get offen() { return offen && offen.id; }, jetzt() { letzter = 0; tick(); } };
})();
