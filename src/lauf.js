// ===== Lauf: Live-Standort, Schritte und Schutz gegen Autofahren =====
// Regeln: Zu schnell zählt nicht. Meldet das Handy Schritte, müssen sie zur Strecke passen (500 m mit 20 Schritten zählen nicht).
// War das Handy gesperrt, zählt die Luftlinie zwischen zwei Standorten, wenn das Tempo zu Fuß passt.
// Als Auto gilt nur, was durchgehend schnell ist. Ein einzelner GPS-Sprung ist keine Fahrt.
const Lauf = (() => {
  const GEHEN = 2.6, RENNEN = 5.5, AUTO = 7, SCHRITT = 1.45, SPRUNG = 45; // m/s, m/s, m/s, Meter pro Schritt (großzügig), m/s
  let watch = null, pos = null, anker = null, zustand = 'aus', autoBis = 0, puffer = [], gut = [], quelle = null, hoerer = [], sensor = 'aus', schritteGes = 0, wach = null;
  const melde = () => hoerer.forEach(f => f());

  // ----- Schrittzähler aus dem Bewegungssensor (Web-App); die echte App liefert Schritte vom Betriebssystem -----
  const Schritte = (() => {
    let g = 9.8, oben = false, letzte = 0, reihe = [];
    function sample(m, t) { // m = Beschleunigung mit Erdanziehung in m/s², t in ms
      g += (m - g) * 0.06; const a = m - g; let neu = 0;
      if (!oben && a > 1.05) { oben = true; const dt = t - letzte; if (dt > 260) { if (dt < 1100) { reihe.push(t); if (reihe.length === 5) neu = 5; else if (reihe.length > 5) neu = 1; } else reihe = [t]; letzte = t; } } else if (oben && a < 0.35) oben = false; // erst ab 5 Schritten in Folge, damit Wackeln nicht zählt
      if (neu) { schritteGes += neu; } return neu;
    }
    const ereignis = e => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; sensor = 'an'; sample(Math.hypot(a.x, a.y, a.z), e.timeStamp || performance.now()); };
    async function an() { if (sensor === 'an' || typeof DeviceMotionEvent === 'undefined') return; try { if (DeviceMotionEvent.requestPermission) { const r = await DeviceMotionEvent.requestPermission(); if (r !== 'granted') { sensor = 'nein'; return; } } window.addEventListener('devicemotion', ereignis); } catch (e) { sensor = 'nein'; } }
    return { an, sample, aus() { window.removeEventListener('devicemotion', ereignis); } };
  })();

  // ----- Ein neuer Standort. Gibt zurück, wie viele Meter davon zählen -----
  function punkt(p) { // { lat, lon, acc, t, schritte? }
    if (p.schritte !== undefined) { schritteGes = p.schritte; sensor = 'an'; }
    pos = p; if (p.acc > 65) { if (zustand === 'aus' || zustand === 'suche') zustand = 'ungenau'; melde(); return 0; }
    if (zustand !== 'auto') zustand = 'an';
    if (!anker && G.gang && G.gang.a && p.t - G.gang.a.t < 7200e3) anker = Object.assign({ s: schritteGes, sensor: false }, G.gang.a); // Browser hat die Seite unterwegs weggeworfen
    if (!anker) { anker = { lat: p.lat, lon: p.lon, t: p.t, s: schritteGes, sensor: sensor === 'an' }; melde(); return 0; }
    // Unmögliches Tempo zwischen zwei Messungen ist ein GPS-Sprung, keine Fahrt: von der neuen Stelle aus weiterzählen, nichts abziehen
    const vor = puffer[puffer.length - 1], vd = vor ? Geo.meter(vor, p) : 0, vt = vor ? Math.max(0.5, (p.t - vor.t) / 1000) : 1;
    if (vor && vt < 25 && vd / vt > SPRUNG && vd > 30) { puffer = [{ t: p.t, lat: p.lat, lon: p.lon, s: schritteGes, v: 0 }]; anker = { lat: p.lat, lon: p.lon, t: p.t, s: schritteGes, sensor: sensor === 'an' }; if (G.gang) G.gang.a = { lat: p.lat, lon: p.lon, t: p.t }; melde(); return 0; }
    puffer.push({ t: p.t, lat: p.lat, lon: p.lon, s: schritteGes, v: vd / vt }); puffer = puffer.filter(q => p.t - q.t < 30000);
    const roh = p, nah = puffer.filter(q => p.t - q.t < 6500); if (nah.length > 2) p = Object.assign({}, p, { lat: nah.reduce((a, q) => a + q.lat, 0) / nah.length, lon: nah.reduce((a, q) => a + q.lon, 0) / nah.length }); // glättet das Zittern
    const d = Geo.meter(anker, p), dt = Math.max(0.5, (p.t - anker.t) / 1000), v = d / dt, luecke = dt > 25;
    // Tempo = mittlerer Wert der einzelnen Schritte. Ein Ausreißer macht daraus keine Autofahrt, eine echte Fahrt ist durchgehend schnell.
    const fen = puffer.filter(q => p.t - q.t <= 12000), alt = fen[0], weit = Geo.meter(alt, roh), dauer = (p.t - alt.t) / 1000, vs = fen.slice(1).map(q => q.v).sort((a, b) => a - b), mitte = vs.length ? vs[vs.length >> 1] : 0;
    const tempo = dauer > 4 ? Math.min(weit / dauer, vs.length > 2 ? mitte * 1.3 : 99) : 0, geht = sensor === 'an' && dauer > 4 && (schritteGes - alt.s) / dauer > 1; // über 1 Schritt pro Sekunde: da läuft jemand
    if (tempo > AUTO && weit > 40 && !geht) autofahrt(p.t); else if (zustand === 'auto' && (geht || p.t > autoBis) && tempo < GEHEN) zustand = 'an';
    if (d < Math.max(10, p.acc * (sensor === 'an' ? 0.6 : 0.9)) && dt < 600) { melde(); return 0; } // GPS zittert im Stand, das zählt nicht
    let m = 0; const s = schritteGes - anker.s;
    if (zustand !== 'auto') {
      if (luecke && p.nativ && anker.sensor) m = Math.min(s * 0.75, dt * RENNEN); // echter Schrittzähler hat auch bei gesperrtem Handy mitgezählt
      else if (luecke) m = v <= GEHEN && dt < 7200 ? Math.min(d, 2500) : 0; // Handy war in der Tasche: Die Luftlinie zählt, wenn das Tempo zu Fuß passt
      else if (sensor === 'an' && anker.sensor) m = v > RENNEN ? 0 : v <= GEHEN && s / d > 0.4 ? d : Math.min(d, s * SCHRITT); // der Sensor im Browser übersieht oft Schritte
      else m = v <= GEHEN + 0.6 ? d : 0;
    }
    // Schritte und Strecke passen nicht zusammen: lieber weniger zählen als eine Autofahrt
    if (!luecke && sensor === 'an' && anker.sensor && d > 60 && s * SCHRITT < d * 0.35) { m = 0; if (tempo > 3.3) autofahrt(p.t); }
    anker = { lat: p.lat, lon: p.lon, t: p.t, s: schritteGes, sensor: sensor === 'an' }; if (G.gang) G.gang.a = { lat: p.lat, lon: p.lon, t: p.t }; m = Math.round(m * 10) / 10;
    const L = G.lauf = Object.assign({ m: 0, roh: 0 }, G.lauf); L.m += m; L.roh += d; if (G.gang) { G.gang.fuss = (G.gang.fuss || 0) + m; G.gang.roh = (G.gang.roh || 0) + d; }
    if (m > 0 && G.runde) { G.runde.m += m; G.runde.sek += Math.min(dt, m / 0.7); } if (m > 0 && luecke && !p.nativ) L.uns = (L.uns || 0) + m; if (m > 0) { gut.push({ t: p.t, m }); gut = gut.filter(q => p.t - q.t < 40000); MapView.gelaufen(p); } speichern(); melde(); return m;
  }
  // Auto erkannt: Auch die letzten Meter vorher waren wohl schon Fahrt, die nehmen wir zurück
  function autofahrt(t) { if (zustand !== 'auto') { const w = gut.reduce((a, q) => a + q.m, 0); gut = []; if (G.lauf) G.lauf.m = Math.max(0, G.lauf.m - w); if (G.gang) G.gang.fuss = Math.max(0, (G.gang.fuss || 0) - w); if (G.runde) { G.runde.m = Math.max(0, G.runde.m - w); G.runde.sek = Math.max(0, G.runde.sek - w / 1.3); } } zustand = 'auto'; autoBis = t + 60000; }
  let st = 0; function speichern() { if (Date.now() - st > 4000) { st = Date.now(); save(); } }

  // ----- Standort einschalten -----
  function start() {
    if (watch !== null) return; if (zustand === 'aus' || zustand === 'gesperrt') zustand = 'suche'; melde();
    if (quelle) { watch = 'app'; const h = hinten(); modus = h ? 'h' : 'v'; quelle.start(punkt, fehler, h); return; }
    if (!navigator.geolocation) { zustand = 'gesperrt'; melde(); return; }
    watch = navigator.geolocation.watchPosition(p => { punkt({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: p.timestamp || Date.now() }); }, fehler, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
  }
  function fehler(e) { if (e && e.code === 1) { stop(); zustand = 'gesperrt'; if (G.echt) G.echt.gps = false; } else if (!pos) zustand = 'ungenau'; melde(); }
  function stop(wechsel) { if (watch === null) return; if (quelle) quelle.stop(); else navigator.geolocation.clearWatch(watch); watch = null; if (wechsel) return; puffer = []; if (zustand !== 'gesperrt') zustand = 'aus'; }
  // Muss aus einem Tippen heraus kommen, sonst fragt das iPhone nicht nach dem Bewegungssensor
  async function erlauben() { const a = quelle && quelle.erlauben ? quelle.erlauben() : Schritte.an(); G.echt.gps = true; save(); start(); try { await a; } catch (e) { } melde(); }
  // Nur messen, wenn es gebraucht wird: Karte offen oder Weg gestartet
  // In der App läuft der Standort auch bei gesperrtem Handy weiter, aber nur während eines Weges oder einer Runde
  const hinten = () => !!(quelle && quelle.kannHinten && G.settings.hinten !== false && (G.gang || G.runde)); let modus = '';
  function passe() { if (Tutorial.active && !G.echt.gps) return; const h = hinten(), soll = !!(G.echt && G.echt.gps) && (h || !document.hidden) && (UI.view === 'map' || !!G.gang || !!G.runde); if (soll && watch !== null && quelle && modus !== (h ? 'h' : 'v') && !document.hidden) stop(true); if (soll) start(); else if (watch !== null) stop(); if (soll && (G.gang || G.runde) && !h) wachhalten(); else if (h) schlafen(); }
  function wachhalten() { try { if (navigator.wakeLock && !document.hidden && !wach) navigator.wakeLock.request('screen').then(w => { wach = w; w.addEventListener('release', () => { wach = null; }); }, () => { }); } catch (e) { } }
  function schlafen() { try { wach && wach.release(); } catch (e) { } wach = null; }
  const TEXT = { aus: 'Standort ist aus', suche: 'Ich suche dich …', ungenau: 'GPS noch ungenau, geh kurz ins Freie', gesperrt: 'Standort ist gesperrt', an: 'Live-Standort an', auto: 'Zu schnell, das zählt nicht' };
  return { punkt, start, stop, erlauben, passe, schlafen, Schritte, on(f) { hoerer.push(f); }, setzeQuelle(q) { quelle = q; }, get pos() { return pos; }, get frisch() { return pos && Date.now() - pos.t < 45000; }, get zustand() { return zustand; }, get text() { return TEXT[zustand]; }, get sensor() { return sensor; }, get laeuft() { return watch !== null; }, get kannHinten() { return !!(quelle && quelle.kannHinten); }, get schritte() { return schritteGes; }, _neu() { anker = pos = null; puffer = []; gut = []; zustand = 'aus'; sensor = 'aus'; schritteGes = 0; } };
})();
