// Prüft den Server: node server/test.mjs [Adresse]. Ohne Adresse gegen "npx wrangler dev --port 8799". Räumt hinterher auf.
const A = process.argv[2] || 'http://127.0.0.1:8799'; let f = 0; const ok = (n, v, x) => { if (!v) f++; console.log((v ? 'OK     ' : 'FEHLER ') + n, v ? '' : JSON.stringify(x)); };
const p = async (w, d) => (await fetch(A + '/' + w, { method: 'POST', body: JSON.stringify(d) })).json();
const st = { b: { zuhause: [1, 9, 0], bibliothek: [1, 2, 1], '<img>': [1, 1, 0] }, l: { rosa: 2, helga: 1 }, schutz: 400, deko: ['tanne', '<x>'], heim: 'geheim', lat: 51.7 };
const a = await p('neu', { name: '  Louis <b>  ' }), b = await p('neu', { name: 'Max' }), c = await p('neu', { name: 'Eva' });
ok('Anlegen', a.ok && a.name === 'Louis b' && a.key.length === 32 && /^[A-Z2-9]{6}$/.test(a.code), a); ok('Ohne Namen abgelehnt', !(await p('neu', { name: ' ' })).ok);
ok('Falscher Zugang', (await p('abgleich', { key: 'x'.repeat(32) })).unbekannt === true); ok('Eigener Code', !(await p('koppeln', { key: a.key, code: a.code })).ok); ok('Unbekannter Code', !(await p('koppeln', { key: a.key, code: 'AAAAAA' })).ok);
await p('abgleich', { key: a.key, punkte: 777, tag: 5, stadt: st }); const k = await p('koppeln', { key: b.key, code: ' ' + a.code.toLowerCase().replace(/(...)/, '$1-') });
ok('Koppeln, Code klein und mit Strich', k.ok && k.neu === 'Louis b' && k.freunde.length === 1, k); const s = k.freunde[0];
ok('Punkte und Stadt kommen an, nur Erlaubtes', s.punkte === 777 && s.tag === 5 && s.stadt.b.zuhause[1] === 5 && s.stadt.schutz === 100 && !JSON.stringify(s).match(/geheim|lat|img|<x>/), s);
ok('Kein Schlüssel und kein Code von Freunden verraten', !('schluessel' in s) && !('code' in s) && !('key' in s)); ok('Gilt für beide', (await p('abgleich', { key: a.key })).freunde.map(x => x.name).join() === 'Max');
ok('Doppelt koppeln schadet nicht', (await p('koppeln', { key: a.key, code: b.code })).freunde.length === 1); ok('Eva sieht niemanden', (await p('abgleich', { key: c.key })).freunde.length === 0);
let r = await fetch(A + '/e/' + a.code), t = await r.text(); ok('Einladungsseite', r.status === 200 && t.includes('Louis b lädt dich ein') && t.includes('apostadt://e/' + a.code) && t.includes('?e=' + a.code)); ok('Falsche Einladung', (await fetch(A + '/e/ZZZZZZ')).status === 404);
ok('Wer-Abfrage', (await (await fetch(A + '/wer/' + a.code)).json()).name === 'Louis b'); const n = await p('neuercode', { key: a.key }); ok('Neuer Code, alter ungültig', n.code !== a.code && !(await p('koppeln', { key: c.key, code: a.code })).ok);
ok('Umbenennen', (await p('name', { key: b.key, name: 'Maxi' })).name === 'Maxi' && (await p('abgleich', { key: a.key })).freunde[0].name === 'Maxi'); ok('Kaputte Anfrage', (await fetch(A + '/neu', { method: 'POST', body: '{' })).status === 400 && !(await p('gibtsnicht', { key: a.key })).ok && (await fetch(A + '/neu', { method: 'POST', body: 'x'.repeat(9000) })).status === 413);
ok('Trennen', (await p('trennen', { key: a.key, id: b.id })).freunde.length === 0 && (await p('abgleich', { key: b.key })).freunde.length === 0);
await p('koppeln', { key: b.key, code: n.code }); await p('loeschen', { key: a.key }); ok('Löschen räumt überall auf', (await p('abgleich', { key: b.key })).freunde.length === 0 && (await p('abgleich', { key: a.key })).unbekannt); await p('loeschen', { key: b.key }); await p('loeschen', { key: c.key });
console.log(f ? f + ' FEHLER' : 'ALLES OK'); process.exitCode = f ? 1 : 0;
