// ===== Foto-Prüfung: ein kleines Bild-Modell (TinyCLIP, MIT-Lizenz) läuft direkt auf dem Handy. Kein Foto verlässt das Gerät. =====
// Es vergleicht das Foto mit etwa 30 Motiven (siehe daten/foto_motive.json). Ob eine Aufgabe wirklich fertig ist, kann es nicht wissen.
const FotoKI = (() => {
  const SIEHT = { heft: 'ein beschriebenes Blatt oder Heft', karten: 'Karteikarten', planer: 'ein Plan oder Kalender', buch: 'ein Buch', tischleer: 'ein leerer Tisch', pc: 'ein Schreibtisch mit Computer', zimmer: 'ein aufgeräumtes Zimmer', chaos: 'ein ziemlich volles Zimmer', bett: 'ein Bett', waesche: 'Wäsche', kueche: 'die Küche', kochen: 'jemand kocht oder schneidet etwas', boden: 'ein freier Boden', einkauf: 'Einkäufe', bad: 'ein Bad', essen: 'ein Teller mit Essen', gemuese: 'Gemüse', obst: 'Obst', dose: 'eine Brotdose', pflanze: 'eine Pflanze', werkzeug: 'Werkzeug oder eine Reparatur', bauwerk: 'etwas Gebautes', rad: 'ein Fahrrad oder Motorrad', tisch: 'ein gedeckter Tisch', spiel: 'ein Spiel', person: 'eine Person', tier: 'ein Tier', draussen: 'etwas draußen', bildschirm: 'ein Bildschirm', nichts: 'nichts Genaues, das Bild ist zu dunkel oder zu nah' };
  // Was muss auf dem Foto zu sehen sein? Zweiter Wert: wie sicher das Modell sein muss
  const WILL = { hausaufgaben: [['heft'], 0.35], karteikarten: [['karten', 'heft'], 0.35], schreibtisch: [['tischleer', 'pc', 'heft', 'buch'], 0.35], plan: [['planer', 'heft'], 0.35], zimmer: [['zimmer', 'bett', 'boden'], 0.35], waesche: [['waesche'], 0.25], abwasch: [['kueche'], 0.3], bett: [['bett', 'zimmer'], 0.35], saugen: [['boden', 'zimmer'], 0.35], einkaufen: [['einkauf', 'gemuese', 'obst'], 0.35], bad: [['bad'], 0.35], kochen: [['essen', 'gemuese', 'kochen', 'tisch'], 0.35], obst: [['obst'], 0.25], gemuese: [['gemuese', 'essen'], 0.35], obstsnack: [['obst'], 0.25], brotdose: [['dose', 'essen'], 0.3], kochhilfe: [['kochen', 'kueche', 'essen', 'gemuese'], 0.35], pflanze: [['pflanze'], 0.25], reparieren: [['werkzeug', 'rad'], 0.3], basteln: [['bauwerk'], 0.25], fahrrad: [['rad'], 0.35], umdeko: [['zimmer', 'bett', 'pflanze'], 0.35], zusammenessen: [['tisch', 'essen'], 0.35], spieleabend: [['spiel'], 0.25], fotografieren: [null, 0] };

  // Läuft im Hintergrund (Worker), damit das Spiel nicht hängt. Rechnet das Modell in reinem JavaScript.
  function rechner() {
    let W = null, K = null;
    function lade(buf) {
      const n = new DataView(buf).getUint32(0, true); K = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); const b = 4 + n; W = {};
      K.t.forEach(e => { const g = e.s.reduce((a, x) => a * x, 1); if (e.c === undefined) { W[e.n] = new Float32Array(buf.slice(b + e.o, b + e.o + g * 4)); return; } const q = new Int8Array(buf, b + e.o, g), c = new Float32Array(buf.slice(b + e.c, b + e.c + e.s[0] * 4)), f = new Float32Array(g), z = e.s[1]; for (let i = 0; i < g; i++) f[i] = q[i] * c[(i / z) | 0]; W[e.n] = f; });
    }
    // y = x mal Gewichte: x hat n Zeilen mit a Werten, w hat b Zeilen mit a Werten
    function mal(x, n, a, w, b, bias) { // immer 4 Gewichtszeilen auf einmal, das ist deutlich schneller
      const y = new Float32Array(n * b), voll = b - b % 4;
      for (let i = 0; i < n; i++) { const xi = i * a, yi = i * b;
        for (let j = 0; j < voll; j += 4) { let p0 = j * a, p1 = p0 + a, p2 = p1 + a, p3 = p2 + a, s0 = 0, s1 = 0, s2 = 0, s3 = 0; for (let k = xi, e = xi + a; k < e; k++) { const v = x[k]; s0 += v * w[p0++]; s1 += v * w[p1++]; s2 += v * w[p2++]; s3 += v * w[p3++]; } y[yi + j] = s0; y[yi + j + 1] = s1; y[yi + j + 2] = s2; y[yi + j + 3] = s3; }
        for (let j = voll; j < b; j++) { let p = j * a, s = 0; for (let k = xi, e = xi + a; k < e; k++) s += x[k] * w[p++]; y[yi + j] = s; }
        if (bias) for (let j = 0; j < b; j++) y[yi + j] += bias[j];
      } return y; }
    function norm(x, n, d, w, b) { const y = new Float32Array(x.length); for (let i = 0; i < n; i++) { let m = 0, v = 0; const o = i * d; for (let k = 0; k < d; k++) m += x[o + k]; m /= d; for (let k = 0; k < d; k++) { const q = x[o + k] - m; v += q * q; } v = 1 / Math.sqrt(v / d + 1e-5); for (let k = 0; k < d; k++) y[o + k] = (x[o + k] - m) * v * w[k] + b[k]; } return y; }
    function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; }
    function vektor(rgba) { // 224 x 224
      const D = 256, N = 197, H = 4, h = 64, MI = [0.48145466, 0.4578275, 0.40821073], SD = [0.26862954, 0.26130258, 0.27577711], P = new Float32Array(196 * 768);
      for (let c = 0; c < 3; c++) for (let y = 0; y < 224; y++) for (let x = 0; x < 224; x++) P[((y >> 4) * 14 + (x >> 4)) * 768 + c * 256 + (y & 15) * 16 + (x & 15)] = (rgba[(y * 224 + x) * 4 + c] / 255 - MI[c]) / SD[c];
      const pe = mal(P, 196, 768, W.pat, D, null); let x = new Float32Array(N * D); x.set(W.cls, 0); x.set(pe, D); for (let i = 0; i < x.length; i++) x[i] += W.pos[i]; x = norm(x, N, D, W.prew, W.preb);
      for (let l = 0; l < 10; l++) {
        const a = norm(x, N, D, W['n1w' + l], W['n1b' + l]), q = mal(a, N, D, W['q' + l], D, W['qb' + l]), k = mal(a, N, D, W['k' + l], D, W['kb' + l]), v = mal(a, N, D, W['v' + l], D, W['vb' + l]), o = new Float32Array(N * D), r = new Float32Array(N);
        for (let g = 0; g < H; g++) { const s = g * h; for (let i = 0; i < N; i++) { let mx = -1e9; for (let j = 0; j < N; j++) { let t = 0; const qi = i * D + s, kj = j * D + s; for (let e = 0; e < h; e += 4) t += q[qi + e] * k[kj + e] + q[qi + e + 1] * k[kj + e + 1] + q[qi + e + 2] * k[kj + e + 2] + q[qi + e + 3] * k[kj + e + 3]; t /= 8; r[j] = t; if (t > mx) mx = t; } let su = 0; for (let j = 0; j < N; j++) su += r[j] = Math.exp(r[j] - mx); const oi = i * D + s; for (let j = 0; j < N; j++) { const f = r[j] / su, vj = j * D + s; for (let e = 0; e < h; e++) o[oi + e] += f * v[vj + e]; } } }
        const p = mal(o, N, D, W['o' + l], D, W['ob' + l]); for (let i = 0; i < x.length; i++) x[i] += p[i]; const f = mal(norm(x, N, D, W['n2w' + l], W['n2b' + l]), N, D, W['f' + l], 1024, W['fb' + l]); for (let i = 0; i < f.length; i++) f[i] = 0.5 * f[i] * (1 + erf(f[i] * 0.70710678)); const z = mal(f, N, 1024, W['g' + l], D, W['gb' + l]); for (let i = 0; i < x.length; i++) x[i] += z[i];
      }
      const e = mal(norm(x.subarray(0, D), 1, D, W.postw, W.postb), 1, D, W.proj, 512, null); let s = 0; for (let i = 0; i < 512; i++) s += e[i] * e[i]; s = 1 / Math.sqrt(s); for (let i = 0; i < 512; i++) e[i] *= s; return e;
    }
    function urteil(rgba) { const e = vektor(rgba), s = mal(e, 1, 512, W.text, K.idx.length, null); let mx = -1e9, su = 0; for (const x of s) if (x > mx) mx = x; const p = {}; K.motive.forEach(m => { p[m] = 0; }); s.forEach((x, i) => { const f = Math.exp((x - mx) * 80); su += f; p[K.motive[K.idx[i]]] += f; }); for (const m in p) p[m] /= su; return p; }
    return { lade, urteil };
  }
  function bewerten(id, p) { const [z, min] = WILL[id] || [null, 0], top = Object.keys(p).sort((a, b) => p[b] - p[a])[0]; if (!z) return { ok: top !== 'nichts' || p.nichts < 0.8, sieht: SIEHT[top], top }; const s = z.reduce((a, m) => a + p[m], 0), best = z.slice().sort((a, b) => p[b] - p[a])[0]; return { ok: s >= min, sieht: SIEHT[s >= min ? best : top], top, s }; }

  let w = null, laden = null, nr = 0; const offen = new Map();
  async function daten() { const url = new URL('foto.bin', location.href).href; try { const c = await caches.open('apo-foto-1'), t = await c.match(url); if (t) return await t.arrayBuffer(); const r = await fetch(url); if (!r.ok) throw new Error('Datei fehlt'); if (!window.Bruecke) c.put(url, r.clone()).catch(() => { }); return await r.arrayBuffer(); } catch (e) { const r = await fetch(url); if (!r.ok) throw new Error('Datei fehlt'); return r.arrayBuffer(); } }
  function start() {
    return laden || (laden = daten().then(buf => new Promise((ok, no) => {
      const code = 'const R=(' + rechner + ')();onmessage=e=>{const d=e.data;try{if(d.buf){R.lade(d.buf);postMessage({fertig:1})}else postMessage({nr:d.nr,p:R.urteil(d.px)})}catch(x){postMessage({nr:d.nr,fehler:String(x)})}}';
      w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); w.onerror = no; w.onmessage = e => { const d = e.data; if (d.fertig) return ok(); const o = offen.get(d.nr); if (o) { offen.delete(d.nr); d.fehler ? o.no(d.fehler) : o.ok(d.p); } else if (d.fehler) no(d.fehler); }; w.postMessage({ buf }, [buf]);
    })).catch(e => { laden = null; throw e; }));
  }
  function pixel(bild, ganz) { const c = document.createElement('canvas'); c.width = c.height = 224; const x = c.getContext('2d', { willReadFrequently: true }), b = bild.naturalWidth, h = bild.naturalHeight, k = Math.min(b, h); x.imageSmoothingQuality = 'high'; if (ganz) x.drawImage(bild, 0, 0, 224, 224); else x.drawImage(bild, (b - k) / 2, (h - k) / 2, k, k, 0, 0, 224, 224); return x.getImageData(0, 0, 224, 224).data; }
  const frage = px => new Promise((ok, no) => { const n = ++nr; offen.set(n, { ok, no }); w.postMessage({ nr: n, px }); });
  // Erst die Mitte vom Foto, passt die nicht, dann das ganze Bild
  async function pruefe(id, url) {
    const zeit = new Promise(ok => setTimeout(() => ok({ fehler: 'Zeit' }), 60000)), lauf = (async () => { try { await start(); const b = new Image(); b.src = url; await b.decode(); const u = bewerten(id, await frage(pixel(b, false))); return u.ok ? u : ((g) => g.ok ? g : u)(bewerten(id, await frage(pixel(b, true)))); } catch (e) { return { fehler: String(e) }; } })();
    return Promise.race([lauf, zeit]);
  }
  return { MB: 9, pruefe, start, rechner, bewerten, WILL, SIEHT, get bereit() { return !!w || !!window.Bruecke; }, hinweis: () => 'Dein Handy prüft das Foto selbst, es wird nirgends hochgeladen.' };
})();
