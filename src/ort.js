// ===== Wohnort wählen: kommt ganz am Anfang, noch vor dem Tutorial. Später unter „Mehr“ änderbar =====
const Ort = (() => {
  const $ = id => document.getElementById(id), esc = s => UI.esc(s); let fertig = null, wahl = null, radius = 1000, zurueck = false, nr = 0;
  const RADIEN = [[500, 'Kurz', 'bis etwa 500 m'], [1000, 'Normal', 'bis etwa 1 km'], [2000, 'Weit', 'bis etwa 2 km']];
  const hinten = an => [...$('ort').parentNode.children].forEach(e => { if (e.id !== 'ort') e.inert = an; }); // Knöpfe hinter der Ortswahl sperren
  const huelle = h => { hinten(true); $('ort').classList.add('on'); $('ort').innerHTML = '<div class="oin">' + h + '</div>'; };
  function waehlen(cb, darfZurueck) { fertig = cb; zurueck = !!darfZurueck; wahl = null; radius = G.heim ? laufRadius() : 1000; start(); Geo.ortsliste().catch(() => { }); }
  function start(meldung) {
    huelle('<div class="oic">' + icon('karte') + '</div><h1>Wo wohnst du?</h1><p class="t">Hier entsteht deine Stadt. Die Funksprüche kommen dann aus deiner Nähe, sodass du wirklich hinlaufen kannst.</p>' + (meldung ? UI.ev('warn', meldung, 'info') : '') +
      '<button class="btn" id="ogps">' + icon('ziel') + 'Meinen Standort benutzen</button><p class="sub oder">oder such deinen Ort</p><input id="osuch" type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="Ort oder Postleitzahl" aria-label="Ort oder Postleitzahl"><div id="oliste"></div>' +
      (zurueck ? '<button class="btn sec2" id="onur">' + icon('schritte') + 'Nur die Laufweite ändern</button><button class="btn sec2" id="ozu">Doch nichts ändern</button>' : '<button class="olink" id="ocode">Ich hab schon eine Stadt (Code einfügen)</button>') + '<p class="sub">Dein Wohnort bleibt auf deinem Gerät und wird nur grob gespeichert.</p>');
    $('ogps').onclick = gps; let t = 0; $('osuch').oninput = () => { clearTimeout(t); t = setTimeout(suche, 160); }; if ($('onur')) $('onur').onclick = () => { wahl = { name: G.heim.name, kreis: G.heim.kreis, lat: G.heim.lat, lon: G.heim.lon, bx: G.heim.bx, bz: G.heim.bz }; weite(); }; if ($('ozu')) $('ozu').onclick = schluss; if ($('ocode')) $('ocode').onclick = code;
  }
  async function suche() {
    const v = $('osuch').value, n = ++nr; if (v.trim().length < 2) { $('oliste').innerHTML = ''; return; } let l; try { l = await Geo.suchen(v); } catch (e) { $('oliste').innerHTML = UI.ev('warn', 'Die Ortsliste lädt nicht. Bist du online?', 'info'); return; } if (n !== nr || !$('oliste')) return;
    $('oliste').innerHTML = l.length ? l.map((o, i) => '<button class="task" data-o="' + i + '">' + icon('stadt') + '<span class="n">' + esc(o.n) + '<small>' + esc([o.plz, o.kreis].filter(Boolean).join(', ')) + '</small></span>' + icon('vor') + '</button>').join('') : '<p class="t">Nichts gefunden. Versuch es mit der Postleitzahl.</p>';
    $('oliste').querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const o = l[+b.dataset.o]; wahl = { name: o.n, kreis: o.kreis, lat: o.lat, lon: o.lon }; weite(); });
  }
  function gps() {
    const b = $('ogps'); if (!navigator.geolocation) return start('Dein Browser kennt keinen Standort. Such deinen Ort einfach unten.'); b.disabled = true; b.textContent = 'Ich suche dich …';
    navigator.geolocation.getCurrentPosition(async p => { const lat = Math.round(p.coords.latitude * 1000) / 1000, lon = Math.round(p.coords.longitude * 1000) / 1000; if (lat < 47 || lat > 55.2 || lon < 5.7 || lon > 15.2) return start('Du bist gerade nicht in Deutschland. Such deinen Wohnort unten.'); let n = null; try { n = await Geo.naechster(lat, lon); } catch (e) { } G.echt.gps = true; wahl = { name: n ? n.n : 'Dein Ort', kreis: n && n.kreis, lat, lon }; weite(); },
      () => start('Das Handy gibt deinen Standort nicht frei. Such deinen Ort einfach unten.'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  function weite() {
    huelle('<div class="oic">' + icon('schritte') + '</div><h1>' + esc(wahl.name) + '</h1><p class="t">Wie weit läufst du gern bis zu einem Funkspruch? Gemeint ist nur der Hinweg.</p>' + RADIEN.map(([m, n, s]) => '<button class="task owahl ' + (m === radius ? 'on' : '') + '" data-r="' + m + '">' + icon('schritte') + '<span class="n">' + n + '<small>' + s + '</small></span>' + icon('haken') + '</button>').join('') + '<button class="btn" id="ook">Hier baue ich auf</button><button class="btn sec2" id="oback">Anderer Ort</button>');
    $('ort').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { radius = +b.dataset.r; weite(); }); $('oback').onclick = () => start(); $('ook').onclick = laden;
  }
  async function laden() {
    huelle('<div class="oic puls">' + icon('funk') + '</div><h1>Ich höre den Funk ab …</h1><p class="t">Gleich weißt du, wer rund um ' + esc(wahl.name) + ' noch da draußen ist.</p><div class="loader"><i></i></div>'); const alt = [G.heim, G.umland];
    const frist = new Promise((_, n) => setTimeout(() => n(new Error('Zeit')), 100000)); frist.catch(() => { });
    const geduld = setTimeout(() => { const p = $('ort').querySelector('.puls ~ p.t'); if (p) p.textContent = 'Das Netz ist gerade langsam. Ich bleib dran, das kann noch einen Moment dauern.'; }, 9000);
    try { G.heim = { name: wahl.name, lat: wahl.lat, lon: wahl.lon, r: radius, kreis: wahl.kreis }; if (wahl.bx) { G.heim.bx = wahl.bx; G.heim.bz = wahl.bz; } const o = await Promise.race([Geo.orteSuchen(radius), frist]); if (o.length < 2) throw new Error('leer'); let u = null; try { u = await Geo.umland(wahl.lat, wahl.lon); } catch (e) { } if (G.travel.to && /^u\d/.test(G.travel.to)) { G.travel.to = null; G.travel.done = 0; } setHeim(G.heim, o, u); if (G.travel.at && !O[G.travel.at]) G.travel.at = null; save(); MapView.neuerOrt(); schluss(); }
    catch (e) { console.error('Kartendaten', e && e.message); [G.heim, G.umland] = alt; huelle('<div class="oic">' + icon('funk') + '</div><h1>Nur Rauschen</h1><p class="t">' + (e.message === 'leer' ? 'Rund um diesen Punkt finde ich keine passenden Ziele. Nimm den nächsten Ort oder eine größere Entfernung.' : 'Die Kartendaten laden gerade nicht. Schau, ob du online bist, und versuch es nochmal.') + '</p><button class="btn" id="onoch">Nochmal versuchen</button><button class="btn sec2" id="oback">Anderer Ort</button>'); $('onoch').onclick = laden; $('oback').onclick = () => start(); }
    finally { clearTimeout(geduld); }
  }
  function code() { huelle('<h1>Deine Stadt übernehmen</h1><p class="t">In der alten App unter „Mehr“ auf „Code kopieren“ tippen und hier einfügen.</p><textarea id="svt" placeholder="Code hier einfügen"></textarea><button class="btn" id="svok">Übernehmen</button><button class="btn sec2" id="oback">Zurück</button>'); $('oback').onclick = () => start(); $('svok').onclick = () => { if (!importSave($('svt').value)) return UI.toast('Der Code stimmt nicht. Hast du ihn komplett kopiert?'); G.friendsLinked = false; if (!G.heim) return start('Stadt übernommen. Jetzt fehlt nur noch dein Wohnort.'); MapView.neuerOrt(); UI.refreshAll(); schluss(); UI.toast('Willkommen zurück, Tag ' + G.day); setTimeout(Alltag.pruefen, 900); }; }
  function schluss() { hinten(false); $('ort').classList.remove('on'); $('ort').innerHTML = ''; const f = fertig; fertig = null; UI.refreshAll(); if (f) f(); }
  // Ziele nachholen, wenn sie beim letzten Mal nicht geladen werden konnten
  async function nachladen(laut) { if (!G.heim || G.map.orte.length) return; try { const o = await Geo.orteSuchen(laufRadius()); if (!o.length) throw 0; G.map.orte = o; ersteSignale(); save(); UI.refreshAll(); } catch (e) { if (laut) UI.toast('Nur Rauschen. Bist du online?'); } }
  function hilfe() {
    const ios = /iPhone|iPad/.test(navigator.userAgent); UI.modal(UI.hero(icon('ziel'), 'blue') + '<h2>Standort freigeben</h2><p class="t">Ohne Standort kann deine Figur nicht mitlaufen.</p><ol class="schritte">' + (window.Capacitor ? '<li>Öffne die Einstellungen am Handy.</li><li>Such „Apokalypse-Stadt“ und tipp auf Standort.</li><li>Wähl „Beim Verwenden der App“ und lass „Genauer Standort“ an.</li>' : ios ? '<li>Einstellungen, „Datenschutz &amp; Sicherheit“, „Ortungsdienste“ einschalten.</li><li>Dort „Safari-Websites“ antippen und „Beim Verwenden der App“ wählen.</li><li>„Genauer Standort“ anlassen, dann hierher zurück.</li>' : '<li>Tipp im Browser links neben der Adresse auf das Symbol.</li><li>Stell „Standort“ auf „Zulassen“.</li><li>Lade die Seite neu.</li>') + '</ol><button class="btn" id="hneu">Nochmal versuchen</button><button class="btn sec2" id="mclose">Später</button>');
    $('mclose').onclick = UI.closeModal; $('hneu').onclick = () => { UI.closeModal(); Lauf.erlauben(); };
  }
  return { waehlen, nachladen, hilfe, RADIEN, get offen() { return $('ort').classList.contains('on'); } };
})();
