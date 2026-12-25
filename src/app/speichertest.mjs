// Wirft die Seite immer wieder aus dem Speicher, sichtbar und im Hintergrund: Die App muss jedes Mal von selbst zurückkommen
import { execSync } from 'node:child_process'; import fs from 'node:fs';
const P = 'de.apokalypsestadt.app', w = ms => new Promise(r => setTimeout(r, ms)); let fehler = 0; fs.mkdirSync('b', { recursive: true });
const adb = c => { try { return execSync('adb ' + c, { encoding: 'utf8', timeout: 40000, maxBuffer: 3e8, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return String(e.stdout || ''); } }, sh = c => adb(`shell "${c}"`);
const ok = (n, v, x) => { if (!v) fehler++; console.log((v ? 'OK     ' : 'FEHLER ') + n, x === undefined ? '' : JSON.stringify(x)); };
const frist = (p, ms) => Promise.race([p, w(ms).then(() => { throw Error('Zeit'); })]), pid = () => sh('pidof ' + P).trim();
async function frage(c) { // jede Frage mit frischer Verbindung, damit eine alte nichts vortäuscht
  const p = pid(); if (!p) return 'KEIN PROZESS'; adb(`forward tcp:9333 localabstract:webview_devtools_remote_${p}`);
  try { const l = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(6000) })).json(); let letzte = 'KEINE SEITE ' + l.length;
    for (const z of l.filter(a => a.type === 'page' && a.webSocketDebuggerUrl)) { const s = new WebSocket(z.webSocketDebuggerUrl); try { await frist(new Promise((r, n) => { s.onopen = r; s.onerror = () => n(Error('ws')); }), 5000); const d = await frist(new Promise(r => { s.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) r(m); }; s.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(async()=>{${c}})()`, awaitPromise: true, returnByValue: true } })); }), 12000); letzte = d.result.exceptionDetails ? 'JSFEHLER' : d.result.result.value; if (letzte === true) return true; } catch (e) { letzte = e.message; } finally { s.close(); } } return letzte;
  } catch (e) { return 'NICHT ERREICHBAR ' + e.message; } }
const bereit = async s => { let x; const t = Date.now(); while (Date.now() - t < s * 1000) { x = await frage("return typeof G!=='undefined'&&!!G&&!document.getElementById('loading')"); if (x === true) return Math.round((Date.now() - t) / 1000); await w(1500); } return x; };
const seite = () => sh('ps -A -o PID,NAME').split('\n').filter(z => /sandboxed/i.test(z) && /webview/i.test(z)).map(z => z.trim().split(/\s+/)[0]);
adb('root'); await w(4000); adb('wait-for-device'); adb('logcat -c'); adb('logcat -G 16M'); sh('settings put system screen_off_timeout 1800000'); sh(`am start -n ${P}/.MainActivity`);
let b = await bereit(150); ok('Start', typeof b === 'number', b); let alt = pid();
for (let i = 1; i <= 12; i++) {
  const hinten = i % 3 === 0; if (hinten) { sh('input keyevent KEYCODE_HOME'); await w(2500); }
  const s = seite(); for (const z of s) sh('kill -9 ' + z); await w(2500); if (hinten) { sh(`am start -n ${P}/.MainActivity`); await w(1500); }
  b = await bereit(60); const p = pid(); ok(`Runde ${i} ${hinten ? 'Hintergrund' : 'sichtbar'}: Stadt wieder da`, typeof b === 'number' && p === alt && s.length > 0, { sekunden: b, seiten: s, app: [alt, p] });
  if (typeof b !== 'number') { try { fs.writeFileSync(`b/Runde ${i}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 5e7, timeout: 60000 })); } catch (e) { } console.log(sh('dumpsys activity activities').split('\n').filter(z => /apokalypse/.test(z)).slice(0, 8).join('\n')); sh('am force-stop ' + P); await w(1000); sh(`am start -n ${P}/.MainActivity`); await bereit(90); }
  alt = pid(); await w(i % 2 ? 500 : 4000); }
fs.writeFileSync('b/protokoll.txt', adb('logcat -d')); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK');
