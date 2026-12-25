// ===== Geo: Wohnort, Umrechnung, Kartenkacheln lesen, echte Orte in Laufnähe finden =====
// Kacheln: OpenFreeMap (kostenlos, ohne Schlüssel), Daten © OpenStreetMap-Mitwirkende (ODbL), Schema OpenMapTiles
const Geo = (() => {
  const TILEJSON = 'https://tiles.openfreemap.org/planet', RAD = Math.PI / 180, R = 6378137;
  const mercY = lat => Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2));
  const heim = () => G.heim || ALT_HEIM, cosH = () => Math.cos(heim().lat * RAD);
  // Meter rund um den Wohnort: x nach Osten, z nach Süden. Passt genau zur Karte (Mercator).
  const zuXZ = (lat, lon) => { const h = heim(), c = cosH(); return { x: (lon - h.lon) * RAD * R * c, z: -(mercY(lat) - mercY(h.lat)) * R * c }; };
  const zuLL = (x, z) => { const h = heim(), c = cosH(); return { lon: h.lon + x / (RAD * R * c), lat: (2 * Math.atan(Math.exp(mercY(h.lat) - z / (R * c))) - Math.PI / 2) / RAD }; };
  function meter(a, b) { const q = Math.sin((b.lat - a.lat) * RAD / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((b.lon - a.lon) * RAD / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(q))); }

  // ----- Vektorkacheln entpacken (nur, was wir brauchen) -----
  function pbf(b) {
    let i = 0; const u = () => { let r = 0, s = 0, c; do { c = b[i++]; r += (c & 127) * 2 ** s; s += 7; } while (c > 127); return r; };
    return { get i() { return i; }, set i(v) { i = v; }, u, end: b.length, each(end, f) { while (i < end) { const t = u(), w = t & 7; let v = null; if (w === 0) v = u(); else if (w === 2) { const n = u(); v = [i, i + n]; i += n; } else if (w === 5) { v = [i, i + 4]; i += 4; } else if (w === 1) { v = [i, i + 8]; i += 8; } else throw new Error('Kachel kaputt'); const m = i; f(t >> 3, v); i = m; } } };
  }
  const TD = new TextDecoder();
  function lesen(buf, wanted) {
    const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.length), p = pbf(b), out = {};
    p.each(b.length, (t, v) => {
      if (t !== 3) return; const keys = [], vals = [], fe = []; let name = '', ext = 4096; p.i = v[0];
      p.each(v[1], (t, v) => {
        if (t === 1) name = TD.decode(b.subarray(v[0], v[1])); else if (t === 2) fe.push(v); else if (t === 3) keys.push(TD.decode(b.subarray(v[0], v[1]))); else if (t === 5) ext = v;
        else if (t === 4) { let x = null; p.i = v[0]; p.each(v[1], (t, v) => { if (t === 1) x = TD.decode(b.subarray(v[0], v[1])); else if (t === 2) x = dv.getFloat32(v[0], true); else if (t === 3) x = dv.getFloat64(v[0], true); else if (t === 6) x = v % 2 ? -(v + 1) / 2 : v / 2; else x = v; }); vals.push(x); }
      });
      if (!wanted.includes(name)) return;
      out[name] = fe.map(v => {
        const f = { typ: 0, p: {}, g: [] }; let tags = null, geo = null; p.i = v[0]; p.each(v[1], (t, v) => { if (t === 2) tags = v; else if (t === 3) f.typ = v; else if (t === 4) geo = v; });
        if (tags) { p.i = tags[0]; while (p.i < tags[1]) { const k = keys[p.u()]; f.p[k] = vals[p.u()]; } }
        if (geo) { p.i = geo[0]; let x = 0, y = 0, l = null; while (p.i < geo[1]) { const c = p.u(), id = c & 7, n = c >> 3; if (id === 7) continue; for (let k = 0; k < n; k++) { const a = p.u(), c2 = p.u(); x += a % 2 ? -(a + 1) / 2 : a / 2; y += c2 % 2 ? -(c2 + 1) / 2 : c2 / 2; if (id === 1) f.g.push(l = []); l.push(x / ext, y / ext); } } }
        return f;
      });
    });
    return out;
  }
  let tpl = null; const kacheln = new Map();
  // Schlechtes Netz: bis zu 4 Versuche mit kurzer Pause, jeder höchstens 20 Sekunden
  async function holen(url) {
    for (let v = 0; ; v++) {
      const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 20000);
      try { const r = await fetch(url, { signal: ab.signal }); if (r.status >= 500 && v < 3) throw new Error('Server ' + r.status); const b = r.status === 204 || !r.ok ? null : await r.arrayBuffer(); return { status: r.status, ok: r.ok, b }; }
      catch (e) { if (v >= 3) throw e; await new Promise(f => setTimeout(f, [600, 1800, 4000][v])); }
      finally { clearTimeout(uhr); }
    }
  }
  const alsJson = r => JSON.parse(new TextDecoder().decode(r.b));
  async function vorlage() { if (tpl) return tpl; const r = await holen(TILEJSON); if (!r.ok) throw new Error('Karte ' + r.status); tpl = alsJson(r).tiles[0]; return tpl; }
  const LAYER = ['poi', 'transportation', 'transportation_name', 'building', 'landcover', 'landuse', 'water', 'park'];
  function kachel(x, y) { // immer Zoom 14
    const k = x + '/' + y; if (kacheln.has(k)) return kacheln.get(k);
    const p = vorlage().then(t => holen(t.replace('{z}', 14).replace('{x}', x).replace('{y}', y))).then(r => { if (r.status === 204 || r.status === 404) return new ArrayBuffer(0); if (!r.ok) throw new Error('Kachel ' + r.status); return r.b; }).then(b => Object.assign(lesen(b, LAYER), { x, y }));
    kacheln.set(k, p); p.catch(() => kacheln.delete(k)); if (kacheln.size > 24) kacheln.delete(kacheln.keys().next().value); return p;
  }
  const N14 = 2 ** 14, tx = lon => (lon + 180) / 360 * N14, ty = lat => (1 - mercY(lat) / Math.PI) / 2 * N14;
  // Kachel-Koordinate (0..1) in Meter rund um den Wohnort
  const kachelXZ = t => { const h = heim(), s = 2 * Math.PI * R * cosH() / N14, ox = (t.x - tx(h.lon)) * s, oz = (t.y - ty(h.lat)) * s; return { s, X: u => ox + u * s, Z: v => oz + v * s }; };
  function kachelnUm(x, z, r) { const a = zuLL(x - r, z - r), b = zuLL(x + r, z + r), l = []; for (let i = Math.floor(tx(a.lon)); i <= Math.floor(tx(b.lon)); i++) for (let j = Math.floor(ty(a.lat)); j <= Math.floor(ty(b.lat)); j++) l.push([i, j]); return l; }

  // ----- Welche echten Orte taugen als Ziel? Nur öffentliche, zu Fuß erreichbare -----
  const ART = { townhall: ['rathaus', 'Rathaus', 9], museum: ['museum', 'Museum', 9], christian: ['kirche', 'Kirche', 9], castle: ['burg', 'Burg', 10], monument: ['denkmal', 'Denkmal', 9], memorial: ['denkmal', 'Denkmal', 6], ruins: ['burg', 'Ruine', 10], viewpoint: ['blick', 'Aussichtspunkt', 9], swimming_pool: ['freibad', 'Schwimmbad', 7], water_park: ['freibad', 'Freibad', 8], library: ['museum', 'Bücherei', 8], theatre: ['halle', 'Theater', 8], cinema: ['halle', 'Kino', 8], community_centre: ['halle', 'Gemeindehaus', 7], arts_centre: ['halle', 'Kulturhaus', 7], fire_station: ['feuerwehr', 'Feuerwehr', 7], park: ['park', 'Park', 8], stadium: ['sport', 'Stadion', 7], sports_centre: ['sport', 'Sportanlage', 5], station: ['bahn', 'Bahnhof', 8], halt: ['bahn', 'Haltepunkt', 7], bus_station: ['bus', 'Busbahnhof', 6], bus_stop: ['bus', 'Bushaltestelle', 4], tram_stop: ['bus', 'Haltestelle', 4], shelter: ['wald', 'Schutzhütte', 6], picnic_site: ['wald', 'Rastplatz', 6], artwork: ['denkmal', 'Kunstwerk', 5], post_office: ['laden', 'Post', 5], pharmacy: ['apotheke', 'Apotheke', 5], bakery: ['laden', 'Bäckerei', 5], supermarket: ['laden', 'Supermarkt', 5], restaurant: ['laden', 'Restaurant', 3], cafe: ['laden', 'Café', 4], fuel: ['tanke', 'Tankstelle', 4], guidepost: ['wald', 'Wegweiser', 3], garden_centre: ['garten', 'Gärtnerei', 4] };
  const FUSS = { minor: 1, service: 1, track: 1, path: 1, tertiary: 1, secondary: 1, primary: 1, busway: 1 }, RICHTUNG = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'];
  const zuStrecke = (x, z, l) => { let b = 1e9; for (let i = 0; i < l.length - 2; i += 2) { const ax = l[i], az = l[i + 1], dx = l[i + 2] - ax, dz = l[i + 3] - az, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0; b = Math.min(b, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return b; };
  async function orteSuchen(radius) {
    const r = Math.max(1100, radius * 1.35), name = heim().name, B = basis(), T = await Promise.all(kachelnUm(B.x, B.z, r).map(k => kachel(...k))), wege = [], schnell = [], strassen = [], roh = [];
    T.forEach(t => {
      const q = kachelXZ(t), L = l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push(q.X(l[i]), q.Z(l[i + 1])); return o; };
      (t.transportation || []).forEach(f => { if (f.typ !== 2) return; const c = f.p.class; if (c === 'motorway' || c === 'trunk') f.g.forEach(l => schnell.push(L(l))); else if (FUSS[c] && f.p.access !== 'no' && f.p.foot !== 'no') f.g.forEach(l => wege.push({ c, l: L(l) })); });
      (t.transportation_name || []).forEach(f => { if (f.typ === 2 && f.p.name) f.g.forEach(l => strassen.push({ n: f.p.name, l: L(l) })); });
      (t.poi || []).forEach(f => { const a = ART[f.p.subclass]; if (!a || f.typ !== 1 || !f.g[0]) return; const u = f.g[0][0], v = f.g[0][1]; if (u < 0 || v < 0 || u >= 1 || v >= 1) return; const n = f.p.name; if (!n && ['bus_stop', 'restaurant', 'cafe', 'supermarket', 'bakery', 'sports_centre', 'artwork', 'guidepost', 'fuel', 'memorial', 'swimming_pool', 'park'].includes(f.p.subclass)) return; if (f.p.subclass === 'christian' && n && !/kirche|kapelle|dom\b|kloster|münster|^st\.|^sankt/i.test(n)) return; if (/zeugen jehovas|königreichssaal/i.test(n || '') || TABU.test(n || '')) return; roh.push({ n: n || a[1], sub: f.p.subclass, k: a[0], g: a[2], x: q.X(u), z: q.Z(v), eigen: !!n }); });
    });
    const putz = s => s.replace(/^(Stadt|Gemeinde) [^:]{2,30}: /, '').replace(/\s+/g, ' ').trim(), rx = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[ ,:/-]+', 'i'), D = p => Math.hypot(p.x - B.x, p.z - B.z);
    const fertig = [], namen = new Set();
    roh.sort((a, b) => b.g - a.g || D(a) - D(b)).forEach(p => {
      const d = D(p); if (d < 120 || d > r) return; let n = putz(p.n);
      if (p.sub === 'bus_stop' || p.sub === 'tram_stop') { n = n.replace(rx, ''); n = /haltestelle|bahnhof/i.test(n) ? n : 'Haltestelle ' + n; } else if (!p.eigen) n = p.n + ' im ' + RICHTUNG[Math.round((Math.atan2(p.z - B.z, p.x - B.x) / (Math.PI / 4)) + 8) % 8];
      else if (['bakery', 'cafe', 'restaurant', 'pharmacy', 'supermarket', 'fuel', 'garden_centre', 'artwork'].includes(p.sub) && !/bäck|café|cafe|kaffee|gasth|restaurant|wirt|apotheke|markt|tank|gärtn|pizz|grill/i.test(n)) n = ART[p.sub][1] + ' ' + n; if (n.length > 44) n = n.slice(0, 42).replace(/[ ,-]+\S*$/, '') + ' …'; if (namen.has(n) || /privat|parkplatz/i.test(n)) return;
      if (fertig.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 45)) return; if (schnell.some(l => zuStrecke(p.x, p.z, l) < 70)) return; if (!wege.some(w => zuStrecke(p.x, p.z, w.l) < 55)) return;
      if (fertig.filter(q => q.k === p.k).length >= (p.g > 6 ? 8 : 6)) return; namen.add(n); fertig.push({ n, k: p.k, x: Math.round(p.x), z: Math.round(p.z) });
    });
    // Kleine Dörfer haben kaum Orte: Punkte an Wegen und Straßen ergänzen
    const nah = fertig.filter(p => D(p) < radius).length; if (nah < 14) {
      const pts = []; wege.filter(w => ['minor', 'track', 'path', 'tertiary'].includes(w.c)).forEach(w => { for (let i = 0; i < w.l.length; i += 2) pts.push({ c: w.c, x: w.l[i], z: w.l[i + 1] }); });
      shuffle(pts, rng(Math.round(heim().lat * 1e4) + Math.round(heim().lon * 1e4))).forEach(p => {
        if (fertig.length >= 26) return; const d = D(p); if (d < 160 || d > radius * 1.1 || fertig.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 170) || schnell.some(l => zuStrecke(p.x, p.z, l) < 90)) return;
        const s = strassen.find(s => zuStrecke(p.x, p.z, s.l) < 15), ri = RICHTUNG[Math.round((Math.atan2(p.z - B.z, p.x - B.x) / (Math.PI / 4)) + 8) % 8]; let n = s ? s.n : (p.c === 'track' ? 'Feldweg' : p.c === 'path' ? 'Pfad' : 'Straße') + ' im ' + ri; if (namen.has(n)) return; namen.add(n); fertig.push({ n, k: s ? 'bus' : 'wald', x: Math.round(p.x), z: Math.round(p.z) });
      });
    }
    return fertig.sort((a, b) => D(a) - D(b)).slice(0, 60);
  }

  // ----- Ortsliste für die Suche (GeoNames), wird nur bei Bedarf geladen -----
  let liste = null; const norm = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
  async function ortsliste() { if (liste) return liste; const r = await holen('orte.json'); if (!r.ok) throw new Error('Ortsliste'); const j = alsJson(r); liste = j.o.map(o => ({ n: o[0], plz: o[1], kreis: j.k[o[2]] || '', lat: o[3] / 1000, lon: o[4] / 1000, pop: o[5], q: norm(o[0]) })); return liste; }
  async function suchen(t) { const l = await ortsliste(), z = t.trim(); if (/^\d{3,5}$/.test(z)) return l.filter(o => o.plz.startsWith(z)).slice(0, 12); const q = norm(z.replace(/^\d{5}\s+/, '')); if (q.length < 2) return []; const a = [], b = [], c = []; for (const o of l) { if (o.q === q) a.push(o); else if (o.q.startsWith(q)) b.push(o); else if (o.q.includes(' ' + q)) c.push(o); if (a.length + b.length > 60) break; } return a.concat(b, c).slice(0, 12); }
  async function naechster(lat, lon) { const l = await ortsliste(); let b = null, bd = 1e9; for (const o of l) { if (Math.abs(o.lat - lat) > 0.15) continue; const d = meter(o, { lat, lon }) - Math.min(1500, o.pop / 20); if (d < bd) { bd = d; b = o; } } return b; }
  // Zehn Ziele fürs „Umland“ der Fernreise, in alle Richtungen verteilt
  async function umland(lat, lon) { const l = await ortsliste(), h = { lat, lon }, c = l.filter(o => o.pop > 2500 && Math.abs(o.lat - lat) < 0.6).map(o => Object.assign({ d: meter(h, o) / 1000 }, o)).filter(o => o.d > 4 && o.d < 45).sort((a, b) => b.pop / (8 + b.d) - a.pop / (8 + a.d)), w = []; for (const o of c) { if (w.length >= 10) break; const a = Math.atan2(o.lat - lat, (o.lon - lon) * 0.63); if (w.some(q => meter(q, o) < 5000) || w.filter(q => { const e = Math.abs(Math.atan2(Math.sin(q.a - a), Math.cos(q.a - a))); return e < 0.6; }).length > 2) continue; w.push(Object.assign({ a }, o)); } return w.map((o, i) => ({ id: 'u' + i + norm(o.n).replace(/ /g, ''), n: o.n, e: 1, c: [o.lon, o.lat] })); }

  return { TILEJSON, heim, zuXZ, zuLL, meter, kachel, kachelXZ, kachelnUm, orteSuchen, suchen, naechster, umland, ortsliste, lesen, zuStrecke, mercY };
})();
