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
const wand = () => /Window\{[^}]*ApoSperre\}/.test(sh('dumpsys window windows')), warteWand = async (soll, s) => { for (let i = 0; i < s * 2; i++) { if (wand() === soll) return Math.round(i / 2); await w(500); } return false; }, tik = () => sh('monkey -p com.zhiliaoapp.musically -c android.intent.category.LAUNCHER 1');
sh(`appops set ${P} GET_USAGE_STATS allow`); sh(`appops set ${P} SYSTEM_ALERT_WINDOW allow`);
await frage("G.tutorial.done=true;Tutorial.weg&&Tutorial.weg();UI.closeModal();save();return true");
const an = async min => { sh(`am start -n ${P}/.MainActivity`); await w(2000); for (let i = 0; i < 5; i++) { const x = await frage(`return await Geraet.handy.sperren({minuten:${min}}).then(()=>true)`); if (x === true) return true; await w(2000); } return false; };
ok('Sperre an', await an(120)); tik(); ok('TikTok zu', (await warteWand(true, 15)) !== false);
// Teil 1: viele Anrufe hintereinander
for (let i = 1; i <= 12; i++) { const p0 = pid(), m0 = (sh('cat /proc/meminfo').match(/MemAvailable:\s+(\d+)/) || [])[1]; adb('emu gsm call 5551234'); const r = await warteWand(false, 15); await w(1500); sh('input keyevent KEYCODE_CALL'); await w(3000); adb('emu gsm cancel 5551234'); const z = await warteWand(true, 40), p1 = pid(); ok(`Anruf ${i}: Sperre macht Platz und kommt zurück`, r !== false && z !== false, { nach: z, app: [p0, p1], freiMB: Math.round(m0 / 1024) }); if (z === false) { try { fs.writeFileSync(`b/Anruf ${i}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 5e7, timeout: 60000 })); } catch (e) { } console.log(sh('dumpsys activity services ' + P).slice(0, 1500), sh('dumpsys audio').match(/mode[^\n]*/i)?.[0]); await an(120); tik(); await warteWand(true, 15); } }
// Teil 2: ganze App im Hintergrund beendet, wie bei Speichermangel
for (let i = 1; i <= 3; i++) { const p0 = pid(); sh('kill -9 ' + p0); await w(1500); sh('input keyevent KEYCODE_HOME'); await w(1000); tik(); const z = await warteWand(true, 60); ok(`App abgeschossen ${i}: Sperre kommt von selbst wieder`, z !== false && pid() !== p0, { nach: z, app: [p0, pid()] }); if (z === false) { await an(120); tik(); await warteWand(true, 15); } }
sh('am force-stop ' + P); ok('Beenden erzwingen: offen und bleibt offen', (await warteWand(false, 10)) !== false && (await warteWand(true, 25)) === false);
fs.writeFileSync('b/protokoll.txt', adb('logcat -d')); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK');
