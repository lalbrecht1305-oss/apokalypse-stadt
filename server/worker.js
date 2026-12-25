// Server der Apokalypse-Stadt: Freunde koppeln, Rangliste, Städte besuchen.
// Gespeichert werden nur: selbst gewählter Name, Punkte, Spieltag, Aussehen der Stadt, wer mit wem gekoppelt ist.
// Nie: Standort, Wohnort, Fotos, Messwerte, Mail, Telefonnummer, IP-Adresse.
import { DurableObject } from 'cloudflare:workers';
const WEB = 'https://lalbrecht1305-oss.github.io/apokalypse-stadt/', APK = 'https://github.com/lalbrecht1305-oss/apokalypse-stadt/releases/download/test/Apokalypse-Stadt.apk';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX_SPIELER = 1000, MAX_FREUNDE = 60; // ohne I, L, O, 0, 1, die verwechselt man
const KOPF = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const json = (o, s = 200) => Response.json(o, { status: s, headers: KOPF });
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const zufall = (n, abc) => { let o = ''; while (o.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 256 - 256 % abc.length && o.length < n) o += abc[b % abc.length]; return o; };
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const zahl = (x, a, b) => { x = Math.round(Number(x)); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : a; };
const nameOk = n => typeof n === 'string' ? n.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '';
const codeOk = c => typeof c === 'string' ? c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : '';
const ID = /^[a-z]{2,16}$/;
// Nur bekannte Felder übernehmen, alles andere fällt weg
function stadtOk(s) {
  const o = { b: {}, l: {}, schutz: zahl(s && s.schutz, 0, 100), deko: [] }; if (!s || typeof s !== 'object') return o;
  for (const [k, v] of Object.entries(s.b || {}).slice(0, 20)) if (ID.test(k) && v) o.b[k] = [v[0] ? 1 : 0, zahl(v[1], 1, 5), v[2] ? 1 : 0]; // steht, Stufe, verwildert
  for (const [k, v] of Object.entries(s.l || {}).slice(0, 30)) if (ID.test(k)) o.l[k] = zahl(v, 0, 2); // 0 fehlt, 1 Zelt, 2 Haus
  if (Array.isArray(s.deko)) o.deko = s.deko.filter(d => typeof d === 'string' && ID.test(d)).slice(0, 20);
  return o;
}

export class Welt extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.versuche = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS spieler (id TEXT PRIMARY KEY, schluessel TEXT UNIQUE NOT NULL, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, punkte INTEGER NOT NULL DEFAULT 0, tag INTEGER NOT NULL DEFAULT 1, stadt TEXT NOT NULL DEFAULT '{}', ts INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS freunde (a TEXT NOT NULL, b TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (a, b)) WITHOUT ROWID;`);
  }
  // Bremse gegen Durchprobieren. Steht nur kurz im Arbeitsspeicher, wird nie gespeichert.
  bremse(wer, art, max) { const jetzt = Date.now(), k = art + wer; if (this.versuche.size > 5000) this.versuche.clear(); let v = this.versuche.get(k); if (!v || jetzt - v.t > 36e5) this.versuche.set(k, v = { t: jetzt, n: 0 }); return ++v.n > max; }
  eine(q, ...p) { return this.sql.exec(q, ...p).toArray()[0] || null; }
  async ich(key) { return typeof key === 'string' && key.length === 32 ? this.eine('SELECT * FROM spieler WHERE schluessel = ?', await hash(key)) : null; }
  liste(id) { return this.sql.exec('SELECT s.id, s.name, s.punkte, s.tag, s.stadt, s.ts FROM freunde f JOIN spieler s ON s.id = f.b WHERE f.a = ?', id).toArray().map(s => ({ ...s, stadt: JSON.parse(s.stadt) })); }
  antwort(s) { return { ok: true, id: s.id, name: s.name, code: s.code, freunde: this.liste(s.id) }; }
  async wer(code, von) { if (this.bremse(von, 'w', 120)) return null; const s = this.eine('SELECT name FROM spieler WHERE code = ?', codeOk(code)); return s && s.name; }
  async mach(was, d, von) {
    if (!d || typeof d !== 'object') return { ok: false, grund: 'Unbekannte Anfrage' };
    if (was === 'neu') {
      const name = nameOk(d.name); if (!name) return { ok: false, grund: 'Bitte gib einen Namen ein.' };
      if (this.bremse(von, 'n', 25)) return { ok: false, grund: 'Gerade zu viele neue Spieler. Versuch es in einer Stunde nochmal.' };
      if (this.eine('SELECT COUNT(*) AS n FROM spieler').n >= MAX_SPIELER) return { ok: false, grund: 'Der Test ist voll.' };
      const key = zufall(32, 'abcdefghijklmnopqrstuvwxyz234567'), h = await hash(key), id = zufall(10, 'abcdefghijkmnpqrstuvwxyz'); let code; do code = zufall(6, ABC); while (this.eine('SELECT 1 AS x FROM spieler WHERE code = ?', code));
      this.sql.exec('INSERT INTO spieler (id, schluessel, code, name, ts) VALUES (?, ?, ?, ?, ?)', id, h, code, name, Date.now());
      return { ...this.antwort(await this.ich(key)), key };
    }
    const s = await this.ich(d.key); if (!s) return { ok: false, unbekannt: true, grund: 'Dein Zugang ist nicht mehr da.' };
    if (this.bremse(s.id, 'a', 900)) return { ok: false, grund: 'Zu viele Anfragen. Kurz warten.' };
    if (was === 'abgleich') { if (d.stadt) { const st = JSON.stringify(stadtOk(d.stadt)), p = zahl(d.punkte, 0, 1e6), t = zahl(d.tag, 1, 9999); if (st !== s.stadt || p !== s.punkte || t !== s.tag || Date.now() - s.ts > 36e5) this.sql.exec('UPDATE spieler SET punkte = ?, tag = ?, stadt = ?, ts = ? WHERE id = ?', p, t, st, Date.now(), s.id); } return this.antwort(s); }
    if (was === 'name') { const name = nameOk(d.name); if (!name) return { ok: false, grund: 'Bitte gib einen Namen ein.' }; this.sql.exec('UPDATE spieler SET name = ? WHERE id = ?', name, s.id); return this.antwort({ ...s, name }); }
    if (was === 'koppeln') {
      if (this.bremse(s.id, 'k', 30) || this.bremse(von, 'k', 90)) return { ok: false, grund: 'Zu viele Versuche. Probier es in einer Stunde nochmal.' };
      const f = this.eine('SELECT id, name FROM spieler WHERE code = ?', codeOk(d.code)); if (!f) return { ok: false, grund: 'Diesen Code gibt es nicht. Schau nochmal genau hin.' };
      if (f.id === s.id) return { ok: false, grund: 'Das ist dein eigener Code. Schick ihn einem Freund.' };
      if (this.eine('SELECT 1 AS x FROM freunde WHERE a = ? AND b = ?', s.id, f.id)) return { ...this.antwort(s), neu: f.name, schon: true };
      for (const x of [s.id, f.id]) if (this.eine('SELECT COUNT(*) AS n FROM freunde WHERE a = ?', x).n >= MAX_FREUNDE) return { ok: false, grund: 'Mehr als ' + MAX_FREUNDE + ' Freunde gehen nicht.' };
      this.ctx.storage.transactionSync(() => { this.sql.exec('INSERT INTO freunde (a, b, ts) VALUES (?, ?, ?), (?, ?, ?)', s.id, f.id, Date.now(), f.id, s.id, Date.now()); });
      return { ...this.antwort(s), neu: f.name };
    }
    if (was === 'trennen') { const id = String(d.id || ''); this.sql.exec('DELETE FROM freunde WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', s.id, id, id, s.id); return this.antwort(s); }
    if (was === 'neuercode') { let code; do code = zufall(6, ABC); while (this.eine('SELECT 1 AS x FROM spieler WHERE code = ?', code)); this.sql.exec('UPDATE spieler SET code = ? WHERE id = ?', code, s.id); return this.antwort({ ...s, code }); }
    if (was === 'loeschen') { this.ctx.storage.transactionSync(() => { this.sql.exec('DELETE FROM freunde WHERE a = ? OR b = ?', s.id, s.id); this.sql.exec('DELETE FROM spieler WHERE id = ?', s.id); }); return { ok: true, geloescht: true }; }
    return { ok: false, grund: 'Unbekannte Anfrage' };
  }
}

function seite(name, code) {
  const da = !!name, titel = da ? esc(name) + ' lädt dich ein' : 'Einladung nicht gefunden', c = esc(code);
  const nonce = zufall(16, 'abcdefghijklmnopqrstuvwxyz234567');
  return new Response(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titel} – Apokalypse-Stadt</title><meta property="og:title" content="${titel}"><meta property="og:description" content="Baut eure Städte mit echten Aufgaben wieder auf und besucht euch gegenseitig."><meta property="og:image" content="${WEB}icon-512.png">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#0f1a20;color:#eef3f1;font:17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;justify-content:center;padding:28px 18px}main{width:100%;max-width:430px}img{width:84px;height:84px;border-radius:20px}h1{font-size:27px;line-height:1.2;margin:16px 0 8px}p{margin:0 0 14px;color:#b9c8c9}a.k,button{display:block;width:100%;min-height:54px;border:0;border-radius:14px;padding:14px;margin:10px 0;text-align:center;font:700 18px/1.3 inherit;font-family:inherit;text-decoration:none;cursor:pointer;background:#e8791e;color:#1b0f04}a.z{background:#21353f;color:#eef3f1}.code{background:#17262e;border-radius:14px;padding:16px;margin:22px 0;text-align:center}.code b{display:block;font-size:34px;letter-spacing:6px;color:#fff}.code button{background:#21353f;color:#eef3f1;margin-bottom:0}small{color:#8fa3a6}</style></head><body><main>
<img src="${WEB}icon-192.png" alt=""><h1>${titel}</h1>` + (da ? `<p>Apokalypse-Stadt: Echte Aufgaben erledigen, Stadt aufbauen, Freunde überholen.</p>
<a class="k" href="apostadt://e/${c}">Ich hab die App: öffnen</a><a class="k z" href="${WEB}?e=${c}">Im Browser spielen</a><a class="k z" id="apk" href="${APK}">App für Android laden</a>
<div class="code"><small>Klappt der Knopf nicht? Gib im Spiel unter „Rangliste“ diesen Code ein:</small><b>${c}</b><button id="kop">Code kopieren</button></div>
<p><small>Du spielst schon über ein Symbol auf dem Home-Bildschirm? Dann nimm den Code, sonst fängst du im Browser eine zweite Stadt an.</small></p>
<script nonce="${nonce}">var k=document.getElementById('kop');k.onclick=function(){navigator.clipboard.writeText('${c}').then(function(){k.textContent='Kopiert'})};if(/iPhone|iPad/.test(navigator.userAgent))document.getElementById('apk').remove()</script>` : `<p>Der Link ist falsch abgetippt oder wurde erneuert. Frag am besten nach einem neuen.</p><a class="k z" href="${WEB}">Trotzdem spielen</a>`) + '</main></body></html>',
    { status: da ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'content-security-policy': `default-src 'none'; img-src https://lalbrecht1305-oss.github.io; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'` } });
}

export default {
  async fetch(q, env) {
    const u = new URL(q.url), welt = env.WELT.get(env.WELT.idFromName('eine')), von = q.headers.get('cf-connecting-ip') || '-';
    if (q.method === 'OPTIONS') return new Response(null, { headers: KOPF });
    try {
      if (q.method === 'GET') {
        const e = u.pathname.match(/^\/e\/([A-Za-z0-9]{1,12})\/?$/); if (e) { const c = codeOk(e[1]); return seite(await welt.wer(c, von), c); }
        const w = u.pathname.match(/^\/wer\/([A-Za-z0-9]{1,12})$/); if (w) { const n = await welt.wer(w[1], von); return json(n ? { ok: true, name: n } : { ok: false, grund: 'Diesen Code gibt es nicht.' }); }
        return u.pathname === '/' ? json({ da: true, version: 1 }) : json({ ok: false }, 404);
      }
      if (q.method !== 'POST') return json({ ok: false }, 405);
      const t = await q.text(); if (t.length > 8000) return json({ ok: false, grund: 'Zu groß' }, 413);
      let d; try { d = JSON.parse(t); } catch (e) { return json({ ok: false, grund: 'Unlesbar' }, 400); }
      return json(await welt.mach(u.pathname.slice(1), d, von));
    } catch (e) { console.error(e && e.stack || e); return json({ ok: false, grund: 'Der Server hat gerade ein Problem.' }, 500); }
  }
};
