// Bedient die fertige Android-App im Emulator wie ein Nutzer und prüft die Handysperre mit echten Fällen
import { execSync } from 'node:child_process'; import fs from 'node:fs';
const P = 'de.apokalypsestadt.app', w = ms => new Promise(r => setTimeout(r, ms)); let fehler = 0; const zeilen = [];
const adb = (c, still) => { try { return execSync('adb ' + c, { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { if (!still) console.log('adb', c, String(e.stderr || e.message).slice(0, 200)); return String(e.stdout || ''); } };
const sh = (c, s) => adb(`shell "${c}"`, s), ok = (n, v, x) => { if (!v) fehler++; const z = (v ? 'OK     ' : 'FEHLER ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x)); zeilen.push(z); console.log(z); };
fs.mkdirSync('b', { recursive: true }); let nr = 0; const bild = n => { try { fs.writeFileSync(`b/${String(++nr).padStart(2, '0')} ${n}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 5e7, timeout: 60000 })); } catch (e) { } };
const wand = () => /Window\{[^}]*ApoSperre\}/.test(sh('dumpsys window windows', 1)); // liegt der Hinweis gerade auf dem Bildschirm?
const warteWand = async (soll, s = 12) => { for (let i = 0; i < s * 2; i++) { if (wand() === soll) return true; await w(500); } return false; };
const auf = p => sh(`monkey -p ${p} -c android.intent.category.LAUNCHER 1`, 1), heim = () => sh('input keyevent KEYCODE_HOME');
const vorn = () => (sh('dumpsys activity activities', 1).match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*?\s([\w.]+)\//) || [])[1];
const tippe = async text => { for (let i = 0; i < 4; i++) { sh('uiautomator dump --windows /sdcard/u.xml', 1); const x = sh('cat /sdcard/u.xml', 1), m = x.match(new RegExp(`text=.${text}.[^>]*?bounds=.\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]`)); if (m) { sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`); return true; } await w(1500); } return false; };
let ws, id = 0; const offen = new Map();
const frist = (p, ms) => Promise.race([p, w(ms).then(() => { throw Error('Zeit'); })]);
async function verbinde() { // echte App über die Entwickler-Schnittstelle der WebView steuern; tote Seiten antworten nicht und werden übersprungen
  for (let i = 0; i < 40; i++) { try { const pid = sh('pidof ' + P, 1).trim(); if (pid) { adb(`forward tcp:9333 localabstract:webview_devtools_remote_${pid}`, 1); const l = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(6000) })).json();
    for (const z of l.filter(a => a.type === 'page' && a.webSocketDebuggerUrl)) { const s = new WebSocket(z.webSocketDebuggerUrl); try { await frist(new Promise((r, n) => { s.onopen = r; s.onerror = () => n(Error('ws')); }), 5000); s.onmessage = e => { const d = JSON.parse(e.data), f = offen.get(d.id); if (f) { offen.delete(d.id); f(d); } }; const n = ++id; await frist(new Promise(r => { offen.set(n, r); s.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: '1' } })); }), 8000); ws = s; return true; } catch (e) { s.close(); } } } } catch (e) { } await w(2000); } return false; }
let pidAlt = ''; const wache = wo => { const p = sh('pidof ' + P, 1).trim(); if (p !== pidAlt) console.log('PROZESS', wo, pidAlt, '->', p); pidAlt = p; };
process.on('uncaughtException', e => { console.log('ABBRUCH', e.stack); ok('Test bis zum Ende', false); try { fertig(); } catch (x) { } process.exit(1); });
const js = async (c, frist = 60000) => { if (!ws || ws.readyState !== 1) { console.log('Verbindung neu'); ws = null; await verbinde(); if (!ws) return 'KEINE APP'; await w(1500); } const n = ++id; const d = await Promise.race([new Promise(r => { offen.set(n, r); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: `(async()=>{${c}})()`, awaitPromise: true, returnByValue: true } })); }), w(frist).then(() => ({ zeit: 1 }))]); if (d.zeit) return 'ZEIT'; if (d.result.exceptionDetails) return 'JSFEHLER ' + (d.result.exceptionDetails.exception || {}).description; return d.result.result.value; };
const spiel = async () => { sh(`am start -n ${P}/.MainActivity`, 1); await w(2500); };
const status = () => js('return await Geraet.handy.gesperrt()');
const sperre = async (min, code) => { await spiel(); await js(`Focus.running&&(G.timer.sperre=0,G.timer=null);UI.closeModal();await new Promise(r=>setTimeout(r,500));await Focus.sperre(BUILDINGS.flatMap(b=>TASKS?TASKS.filter(t=>t.b==='stadtmauer'):[]).find(t=>t.typ==='fest'),${min})`); await w(600); const t = await js("return document.getElementById('modalbox').innerText"); await js(`document.getElementById('scode').value='${code || ''}';document.getElementById('sok').click()`); await w(3500); return t; };

adb('root', 1); await w(4000); adb('wait-for-device'); sh('settings put global hide_error_dialogs 1'); sh('settings put system screen_off_timeout 1800000'); adb('logcat -c');
console.log(sh('pm list packages', 1).split('\n').filter(l => /youtube|dialer|messaging|chrome|camera/.test(l)).join(' '));
auf(P); ok('App startet', await verbinde()); if (!ws) { fertig(); }
for (let i = 0; i < 60; i++) { if (await js("return typeof Ort!=='undefined'&&typeof G!=='undefined'&&!!G&&!document.getElementById('loading')") === true) break; await w(2000); }
bild('Start'); console.log('WebView', await js('return navigator.userAgent'));
const r = await js("for(let k=0;k<3&&!G.heim;k++){const s=document.getElementById('osuch');if(s){s.value='Moringen';s.dispatchEvent(new Event('input'));}for(let i=0;i<60&&!document.querySelector('[data-o=\"0\"]');i++)await new Promise(r=>setTimeout(r,500));document.querySelector('[data-o=\"0\"]').click();await new Promise(r=>setTimeout(r,600));await new Promise(r=>setTimeout(r,300));document.getElementById('ook').click();for(let i=0;i<220&&Ort.offen&&!document.getElementById('onoch');i++)await new Promise(r=>setTimeout(r,500));const n=document.getElementById('onoch');if(n){n.click();for(let i=0;i<220&&Ort.offen;i++)await new Promise(r=>setTimeout(r,500));}}if(Tutorial.active)document.getElementById('tskip').click();await new Promise(r=>setTimeout(r,1500));UI.closeModal();await new Promise(r=>setTimeout(r,2500));UI.closeModal();await new Promise(r=>setTimeout(r,3500));UI.closeModal();return G.heim&&G.heim.name", 400000);
ok('Wohnort gewählt, Stadt läuft', r === 'Moringen', r); bild('Stadt');
const sicht = await js("const n=document.querySelector('#nav [data-v=heute]').getBoundingClientRect(),c=document.getElementById('c').getBoundingClientRect(),e=document.elementFromPoint(n.x+n.width/2,n.y+n.height/2);return{h:innerHeight,b:innerWidth,knopf:[n.x,n.y,n.width,n.height].map(Math.round),stadt:[c.width,c.height].map(Math.round),treffer:!!(e&&e.closest('#nav'))}");
ok('Man sieht wirklich etwas: Stadt füllt den Bildschirm, Knöpfe sind antippbar', sicht.treffer && sicht.stadt[1] > sicht.h * 0.9 && sicht.knopf[1] > 0 && sicht.knopf[1] + sicht.knopf[3] <= sicht.h + 1, sicht);

// 1. Ohne Erlaubnisse: erklärt, was fehlt, und sperrt nichts
sh(`appops set ${P} GET_USAGE_STATS ignore`); sh(`appops set ${P} SYSTEM_ALERT_WINDOW ignore`);
await js("Focus.sperre(TASKS.find(t=>t.b==='stadtmauer'&&t.typ==='fest'),5)"); await w(1500); for (let i = 0; i < 20 && !(await js("return document.getElementById('modalbox').innerText")); i++) await w(500); let t = await js("return document.getElementById('modalbox').innerText"); ok('Ohne Erlaubnis: Anleitung statt Sperre', /einrichten/.test(t) && !(await status()).an, t.slice(0, 90)); bild('Einrichten'); await js("document.getElementById('cancel').click()");
sh(`appops set ${P} GET_USAGE_STATS allow`); sh(`appops set ${P} SYSTEM_ALERT_WINDOW allow`); await w(1500);

// 2. Sperre an: Ablenker zu, Wichtiges offen
t = await sperre(30, '1234'); ok('Zeigt vorher, was zu ist und was offen bleibt', /TikTok/.test(t) && /Testspiel/.test(t) && !/WhatsApp.*Immer/s.test(t.split('Immer')[0]) && !/Testbank/.test(t), t.slice(0, 200)); bild('Sperre laeuft');
ok('Bleibt beim Start im Spiel, springt nirgends hin', vorn() === P, vorn()); ok('Sperre ist an', (await status()).an, await status());
heim(); await w(1500); ok('Startbildschirm frei', !wand());
for (const [p, n] of [['com.zhiliaoapp.musically', 'TikTok'], ['com.test.spiel', 'Spiel']]) { auf(p); ok(n + ' ist zu', await warteWand(true)); bild(n); heim(); ok('  danach Startbildschirm frei', await warteWand(false)); }
if (/com.google.android.youtube/.test(sh('pm list packages', 1))) { auf('com.google.android.youtube'); ok('YouTube ist zu', await warteWand(true)); heim(); await warteWand(false); }
for (const [c, n] of [['monkey -p com.whatsapp -c android.intent.category.LAUNCHER 1', 'WhatsApp'], ['monkey -p com.test.bank -c android.intent.category.LAUNCHER 1', 'Bank-App'], ['am start -a android.intent.action.DIAL -d tel:112', 'Telefon, Notruf wählbar'], ['am start -a android.intent.action.SENDTO -d sms:5551234', 'SMS'], ['am start -a android.settings.SETTINGS', 'Einstellungen'], ['am start -a android.intent.action.VIEW -d https://www.google.com', 'Browser'], ['am start -a android.media.action.STILL_IMAGE_CAMERA', 'Kamera']]) { heim(); await w(800); sh(c, 1); await w(4500); ok(n + ' offen', !wand(), vorn()); if (/WhatsApp|Telefon/.test(n)) bild(n); }

wache('vor 3.');
// 3. Anruf, während ein gesperrter Ablenker offen ist
auf('com.zhiliaoapp.musically'); await warteWand(true); adb('emu gsm call 5551234'); await w(3000); ok('Es klingelt: Sperre macht Platz', await warteWand(false), sh('dumpsys audio', 1).match(/mode[^\n]*(RING|CALL|COMM)[^\n]*/i)?.[0]); bild('Anruf klingelt');
sh('input keyevent KEYCODE_CALL'); await w(4000); const tel = sh('dumpsys telephony.registry', 1).match(/mCallState=(\d)/); ok('Anruf angenommen, Sperre bleibt weg', !wand() && tel && tel[1] === '2', tel && tel[1]); bild('Im Gespraech'); adb('emu gsm cancel 5551234'); await w(3000); ok('Nach dem Auflegen ist TikTok wieder zu', vorn() !== 'com.zhiliaoapp.musically' || await warteWand(true), vorn());

wache('vor 4.');
// 4. Knöpfe im Hinweis
heim(); await w(1000); auf('com.zhiliaoapp.musically'); await warteWand(true); ok('Knopf „Zum Startbildschirm“', await tippe('Zum Startbildschirm') && await warteWand(false) && vorn() !== 'com.zhiliaoapp.musically', vorn());
auf('com.zhiliaoapp.musically'); await warteWand(true); await w(500); ok('Knopf „Zu meiner Stadt“', await tippe('Zu meiner Stadt') && (await w(3000), vorn() === P), vorn());

wache('vor 5.');
// 5. Code im Spiel
await js("Focus.zeigen();document.getElementById('fstop').click()"); await w(500); await js("document.getElementById('scode').value='9999';document.getElementById('sok').click()"); await w(800); ok('Falscher Code: bleibt zu', (await status()).an); bild('Code'); await js("document.getElementById('scode').value='1234';document.getElementById('sok').click()"); await w(1500); ok('Richtiger Code: sofort offen', !(await status()).an && !(await js('return Focus.running')));
auf('com.zhiliaoapp.musically'); await w(4000); ok('  TikTok wieder offen', !wand());

wache('vor 6.');
// 6. Notausgang ohne Code, direkt im Hinweis
await sperre(30, '1234'); auf('com.zhiliaoapp.musically'); await warteWand(true); await w(500); ok('Notausgang antippen', await tippe('Notausgang')); bild('Notausgang laeuft'); await w(10000); ok('  nach 10 s noch zu', wand()); await w(24000); ok('  nach 34 s ist alles offen', !wand()); await spiel(); await w(2500); ok('  Spiel weiß Bescheid, Timer beendet', !(await js('return Focus.running')), await status());

wache('vor 7.');
// 7. Notausgang im Spiel, Code vergessen
await sperre(30, '4321'); await js("document.getElementById('fstop').click()"); await w(400); await js("document.getElementById('snot').click()"); await w(4000); bild('Notausgang im Spiel'); await w(31000); ok('Code vergessen: Notausgang im Spiel öffnet', !(await status()).an && !(await js('return Focus.running')));

wache('vor 8.');
// 8. Timer läuft ab, während TikTok offen ist
await sperre(1, ''); auf('com.zhiliaoapp.musically'); ok('Ohne Code: sperrt auch', await warteWand(true)); await w(58000); ok('Timer um: von selbst offen', await warteWand(false, 8)); await w(4000); ok('  Mitteilung „Zeit ist um“ kommt', /Zeit ist um/.test(sh('dumpsys notification --noredact', 1))); await spiel(); await w(2500); ok('  Spiel fragt nach oder belohnt', /geklappt|erledigt|geschafft/i.test(await js("return document.getElementById('modalbox').innerText"))); bild('Timer um'); await js("const b=document.getElementById('fja')||document.getElementById('mclose');b&&b.click()"); await w(800); await js('UI.closeModal()');

wache('vor 9.');
// 9. Bildschirm aus und an
await sperre(30, ''); auf('com.zhiliaoapp.musically'); await warteWand(true); sh('input keyevent KEYCODE_SLEEP'); await w(5000); sh('input keyevent KEYCODE_WAKEUP'); sh('wm dismiss-keyguard'); await w(3000); ok('Nach Bildschirm aus/an weiter zu', await warteWand(true)); heim(); ok('  und Startbildschirm frei', await warteWand(false));

wache('vor 10.');
// 9b. Android räumt die Seite aus dem Speicher: die Sperre muss weiterlaufen, das Spiel danach normal öffnen
const seite = () => sh('ps -A -o PID,NAME', 1).split('\n').filter(z => /webview.*sandboxed|sandboxed.*webview/i.test(z)).map(z => z.trim().split(/\s+/)[0]);
const neuLaden = async () => { ws = null; for (let i = 0; i < 40; i++) { await verbinde(); if (ws && await js("return typeof G!=='undefined'&&!!G&&!document.getElementById('loading')", 15000) === true) return true; ws = null; await w(2000); } return false; };
await sperre(30, '1234'); auf('com.zhiliaoapp.musically'); await warteWand(true); const pv = sh('pidof ' + P, 1).trim(), sv = seite(); console.log('Seiten-Prozess', sv); for (const z of sv) sh('kill -9 ' + z); await w(5000);
ok('Seite aus dem Speicher geworfen: App lebt noch', sv.length > 0 && sh('pidof ' + P, 1).trim() === pv, [pv, sh('pidof ' + P, 1).trim()]); heim(); await warteWand(false); auf('com.zhiliaoapp.musically'); ok('  Sperre läuft weiter', await warteWand(true));
await spiel(); ok('  Stadt lädt von selbst neu', await neuLaden()); await w(3000); ok('  Timer und Sperre noch da', (await status()).an && await js("return !!G.timer&&!!G.timer.sperre&&G.heim.name==='Moringen'"), await status()); bild('Nach Speicher weg');
for (const z of seite()) sh('kill -9 ' + z); await w(4000); ok('  Auch mitten im Spiel: lädt neu', await neuLaden()); ok('  Code geht danach noch', (await js("Focus.zeigen();document.getElementById('fstop').click();await new Promise(r=>setTimeout(r,500));document.getElementById('scode').value='1234';document.getElementById('sok').click();await new Promise(r=>setTimeout(r,1500));return Focus.running")) === false && !(await status()).an);

// 10. App abgeschossen, Handy neu gestartet
sh('am force-stop ' + P); auf('com.zhiliaoapp.musically'); await w(4000); ok('App beendet: nichts gesperrt', !wand());
auf(P); ws = null; await verbinde(); await w(12000); await sperre(30, '1234'); ok('Sperre vor Neustart an', (await status()).an); adb('reboot'); await w(15000); adb('wait-for-device'); for (let i = 0; i < 90 && sh('getprop sys.boot_completed', 1).trim() !== '1'; i++) await w(2000); await w(15000); sh('wm dismiss-keyguard'); sh('input keyevent 82'); heim(); await w(3000); auf('com.zhiliaoapp.musically'); await w(6000); ok('Nach Neustart ist alles offen', !wand(), vorn()); auf(P); ws = null; ok('App startet nach Neustart', await verbinde()); for (let i = 0; i < 40; i++) { if (await js("return typeof G!=='undefined'&&!!G&&!document.getElementById('loading')") === true) break; await w(2000); } await w(6000); ok('  Spielstand noch da, Timer läuft ohne Sperre', await js("return G.heim.name==='Moringen'&&!!G.timer&&!G.timer.sperre"), await js('return G.timer')); bild('Nach Neustart');
await js("G.timer=null;save();UI.closeModal()");

// Foto-Aufgabe mit der echten Kamera
const pt = await js("const t=TASKS.find(t=>t.pruef==='foto');UI.openTask(t.id);await new Promise(r=>setTimeout(r,900));const f=document.getElementById('foto');if(!f)return null;const e=f.closest('label')||document.querySelector('label[for=foto]')||f,q=e.getBoundingClientRect(),d=devicePixelRatio;return [(q.left+q.width/2)*d,(q.top+q.height/2)*d]");
if (pt) { for (const o of [63, 100, 140]) { if (vorn() !== P) break; sh(`input tap ${Math.round(pt[0])} ${Math.round(pt[1] + o)}`); await w(6000); } bild('Kamera'); const k = vorn(); ok('Foto-Aufgabe öffnet die Kamera', /camera/i.test(k || ''), k); for (let i = 0; i < 3; i++) await tippe('(NEXT|Next|While using the app|Allow|OK)'); sh('input keyevent 27'); await w(5000); bild('Kamera fertig'); sh('uiautomator dump /sdcard/u.xml', 1); const m = sh('cat /sdcard/u.xml', 1).match(/content-desc=.(?:Done|Fertig|OK).[^>]*?bounds=.\[(\d+),(\d+)\]\[(\d+),(\d+)\]/); if (m) sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`); await w(5000); ok('  Foto kommt im Spiel an', vorn() === P && await js("return !!document.getElementById('fok')"), vorn()); bild('Foto im Spiel'); if (vorn() !== P) { sh('input keyevent KEYCODE_BACK'); await w(1500); } await spiel(); await js('UI.closeModal()'); }
else ok('Foto-Aufgabe gefunden', false);

// 11. Rest der App: Bildschirmzeit, Zurück-Taste, Drehen, alle Seiten
const hz = await js('return await Geraet.handy.heute()'); ok('Bildschirmzeit wird gelesen', hz.erlaubt && typeof hz.minuten === 'number', hz);
for (const v of ['map', 'heute', 'leute', 'rang', 'mehr', 'city']) { await js(`document.querySelector('#nav [data-v=${v}]').click()`); await w(v === 'map' ? 15000 : 1800); bild('Seite ' + v); }
await js("window.__lebt=1;document.querySelector('#nav [data-v=heute]').click()"); await w(900); sh('input keyevent KEYCODE_BACK'); await w(1500); ok('Zurück-Taste: von der Seite zur Stadt', vorn() === P && await js("return UI.view") === 'city', vorn()); sh('input keyevent KEYCODE_BACK'); await w(2500); const bv = vorn(); await spiel(); ok('Nochmal Zurück: Hintergrund, Stadt läuft weiter', bv !== P && await js('return window.__lebt') === 1, bv);

// 12. Freunde: echter Server, Einladungs-Link öffnet die App, erst laufend, dann beendet
const API = 'https://apokalypse-stadt.lalbrecht1305.workers.dev/', post = async (q, d) => (await fetch(API + q, { method: 'POST', body: JSON.stringify(d) })).json(), oeffne = c => sh(`am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d apostadt://e/${c}`);
const f1 = await post('neu', { name: 'TestA' }), f2 = await post('neu', { name: 'TestB' }); await js("UI.closeModal();UI.setView('city')"); heim(); await w(2000); oeffne(f1.code); await w(3000);
const da = async s => { for (let i = 0; i < s; i++) { if (await js("return !!document.getElementById('nja')") === true) return true; await w(1000); } return false; };
ok('Link öffnet die App', vorn() === P, vorn()); ok('  Einladung erscheint', await da(40)); bild('Einladung'); await js("document.getElementById('nja').click();await new Promise(r=>setTimeout(r,500));document.getElementById('nname').value='Handytest';document.getElementById('nok').click()"); await w(6000);
ok('  Gekoppelt über den echten Server', await js("return Netz.liste.map(f=>f.name).join()") === 'TestA', await js("return [Netz.liste,document.getElementById('modalbox').innerText]")); bild('Gekoppelt'); await js("UI.closeModal();save()"); await w(2500);
sh('am force-stop ' + P); await w(1500); oeffne(f2.code); ws = null; await neuLaden(); ok('Link startet die beendete App, Einladung erscheint', await da(60)); await js("document.getElementById('nja').click()"); await w(5000); ok('  Zweiter Freund dazu', await js("return Netz.liste.length") === 2, await js("return Netz.liste.map(f=>f.name)")); await js("UI.closeModal()");
await js("UI.setView('rang');Netz.einladen()"); await w(1500); bild('Einladen'); await js("document.getElementById('nteil').click()", 5000); await w(4000); const tv = sh('dumpsys activity activities', 1).match(/(topResumedActivity|mResumedActivity|ResumedActivity).*/); ok('Teilen-Fenster geht auf', /[Cc]hooser|[Rr]esolver/.test(tv ? tv[0] : ''), tv && tv[0]); bild('Teilen'); sh('input keyevent KEYCODE_BACK'); await w(1500);
await spiel(); await js("await fetch('" + API + "loeschen',{method:'POST',body:JSON.stringify({key:G.netz.key})})"); await post('loeschen', { key: f1.key }); await post('loeschen', { key: f2.key });

fertig();
function fertig() { const l = execSync('adb logcat -d', { encoding: 'utf8', maxBuffer: 3e8 }).split('\n'); fs.writeFileSync('b/protokoll.txt', l.filter(z => /lowmemorykiller|lmkd|Killing|has died|Render|render process|sandboxed|ApoSperre|Apo +:|\.Sperre|FATAL|ANR|apokalypse/.test(z)).slice(-6000).join('\n')); const ab = l.filter(z => /FATAL EXCEPTION|AndroidRuntime: (java|kotlin|Process: de\.apo)|ANR in de\.apo/.test(z) && !/monkey/.test(z)), eigen = ab.filter(z => /apokalypse/.test(z)); ok('Kein Absturz der App im ganzen Lauf', !eigen.length, eigen.slice(0, 4)); const kf = l.filter(z => /Capacitor\/Console.*(Error|Uncaught)/.test(z)).slice(0, 12); fs.writeFileSync('ergebnis.txt', zeilen.join('\n') + '\n\n' + (fehler ? fehler + ' FEHLER' : 'ALLES OK') + '\n\n' + ab.slice(0, 30).join('\n') + '\n' + kf.join('\n')); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(0); }
