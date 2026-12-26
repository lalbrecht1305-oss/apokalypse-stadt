// Brücke zur echten App (iPhone, Android). Wird mit esbuild zu dist/App/bruecke.js gebaut und nur dort geladen.
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { CapacitorPedometer as Pedometer } from '@capgo/capacitor-pedometer';
import { Health } from '@capgo/capacitor-health';
import { BackgroundGeolocation as Hinten } from '@capgo/background-geolocation';
import { registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';

const ios = Capacitor.getPlatform() === 'ios', android = Capacitor.getPlatform() === 'android', KEY = 'apokalypse-stadt-test-v1';
const Handyzeit = registerPlugin('Handyzeit'); // eigenes Android-Plugin: Bildschirmzeit und Sperre
const mitternacht = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const mitFrist = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error('Zeit')), ms))]);
let schritte = 0, basis = 0, watch = null, motion = false, healthJa = false;

async function schrittErlaubnis() { try { const p = await Pedometer.requestPermissions(); motion = !p || p.activityRecognition !== 'denied'; } catch (e) { motion = ios; } return motion; }

// Live-Standort mit echten Schritten für den Autofahr-Schutz.
// hinten = true: läuft auch bei gesperrtem Handy weiter (nur während eines Weges). Punkte, die das Spiel im Schlaf verpasst, liest es danach nach. Alles bleibt auf dem Gerät.
let kette = Promise.resolve(), zaehler = Promise.resolve(), hintenAn = false, letztT = 0, stopT = 0, melden = null, liest = false;
async function nachlesen() {
  if (!hintenAn || !melden || liest) return; liest = true;
  try {
    const r = await mitFrist(Hinten.getLocationLog({}), 5000), alt = (r.entries || []).filter(e => e.time && e.time > letztT + 1500), s0 = schritte, bis = Date.now(); let plus = 0;
    if (alt.length) { if (ios) try { const m = await mitFrist(Pedometer.getMeasurement({ start: letztT, end: bis }), 4000); plus = Math.max(0, (m.numberOfSteps || 0)); } catch (e) { } const von = letztT; alt.forEach(e => melden(e, ios ? s0 + Math.round(plus * (e.time - von) / Math.max(1, bis - von)) : undefined)); if (ios && plus) { basis += Math.max(0, s0 + plus - schritte); schritte = Math.max(schritte, s0 + plus); } }
    const l = (r.entries || []).slice(-1)[0]; if (l) await Hinten.clearLocationLog({ upToId: l.id });
  } catch (e) { } liest = false;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) nachlesen(); });
const quelle = {
  kannHinten: true,
  async erlauben() { await schrittErlaubnis(); },
  // Ein- und Ausschalten streng nacheinander, sonst stoppt ein altes Ausschalten den neuen Schrittzähler
  start(...a) { return kette = kette.then(() => quelle.an(...a)); },
  stop() { return kette = kette.then(() => quelle.aus()); },
  async an(punkt, fehler, hinten) {
    try {
      const r = await Geolocation.requestPermissions(); if (r.location === 'denied' && r.coarseLocation !== 'granted') return fehler({ code: 1 });
      // Schrittzähler nebenher starten: Der Standort soll nicht warten, bis die Frage nach „Bewegung und Fitness“ beantwortet ist
      let hat = false, kennt = false; zaehler = (async () => { try {
        await schrittErlaubnis(); if (motion) {
          await Pedometer.removeAllListeners(); // War der Zähler kurz aus, holt das iPhone die Schritte dazwischen nach. Android kann das nicht, dann entscheidet das Tempo.
          if (stopT && Date.now() - stopT < 72e5) { if (ios) try { const m = await mitFrist(Pedometer.getMeasurement({ start: stopT, end: Date.now() }), 4000); schritte += m.numberOfSteps || 0; kennt = true; } catch (e) { } } else kennt = true;
          basis = schritte; await Pedometer.addListener('measurement', e => { hat = true; schritte = basis + (e.numberOfSteps || 0); }); await Pedometer.startMeasurementUpdates();
        }
      } catch (e) { } })();
      const von = Date.now(); let erster = true; melden = (p, s) => { const q = { lat: p.latitude, lon: p.longitude, acc: p.accuracy, t: p.time || p.t || Date.now() }; if (q.t < letztT) return; letztT = q.t; if (hat || s !== undefined || (motion && ios && Date.now() - von > 20000)) { q.schritte = s === undefined ? schritte : s; q.nativ = !erster || kennt; } erster = false; punkt(q); };
      if (hinten) try {
        if (android) await LocalNotifications.requestPermissions().catch(() => { }); letztT = Date.now(); await Hinten.clearLocationLog({}).catch(() => { });
        await Hinten.start({ backgroundTitle: 'Apo-Stadt zählt deinen Weg', backgroundMessage: 'Läuft, bis du ankommst oder abbrichst.', requestPermissions: false, stale: false, distanceFilter: 0, locationLog: true, locationLogMaxEntries: 6000 }, (p, err) => { if (err || !p) return fehler({ code: /AUTHOR|denied/i.test(String(err && (err.code || err.message))) ? 1 : 2 }); if (!liest) melden(p); });
        hintenAn = true; return;
      } catch (e) { hintenAn = false; }
      watch = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 30000, maximumAge: 2000 }, (p, err) => {
        if (err || !p) return fehler({ code: /denied|not authorized/i.test(String(err && err.message)) ? 1 : 2 });
        melden({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy, time: p.timestamp });
      });
    } catch (e) { fehler({ code: /denied/i.test(String(e.message)) ? 1 : 2 }); }
  },
  async aus() { const w = watch, h = hintenAn; watch = null; hintenAn = false; stopT = Date.now(); try { await mitFrist(zaehler, 4000).catch(() => { }); if (h) { await Hinten.stop(); await Hinten.clearLocationLog({}); } if (w) await Geolocation.clearWatch({ id: w }); await Pedometer.stopMeasurementUpdates(); await Pedometer.removeAllListeners(); } catch (e) { } },
};

const summe = async (typ, von, bis) => { const r = await mitFrist(Health.queryAggregated({ dataType: typ, startDate: von.toISOString(), endDate: bis.toISOString(), bucket: 'day', aggregation: 'sum' }), 8000); return (r.samples || []).reduce((a, s) => a + (s.value || 0), 0); };
const LESEN = ['steps', 'distance', 'flightsClimbed', 'sleep', 'workouts'];
// Was hat das Handy heute gemessen? Fehlende Werte bleiben null, das Spiel fragt dann selbst nach.
async function werte() {
  const o = { schritte: null, meter: null, stock: null, schlaf: null, training: null, screen: null, quelle: '' }, von = mitternacht(), bis = new Date();
  if (ios) try { const m = await mitFrist(Pedometer.getMeasurement({ start: +von, end: +bis }), 6000); if (m.numberOfSteps !== undefined) { o.schritte = Math.round(m.numberOfSteps); o.meter = m.distance === undefined ? null : Math.round(m.distance); o.stock = m.floorsAscended === undefined ? null : m.floorsAscended; o.quelle = 'Schrittzähler vom iPhone'; } } catch (e) { }
  if (healthJa) {
    const v = async (k, f) => { try { const x = await f(); if (x !== null && x !== undefined && Number.isFinite(x) && (x > 0 || o[k] === null)) o[k] = Math.max(o[k] || 0, Math.round(x)); } catch (e) { } };
    await v('schritte', () => summe('steps', von, bis)); await v('meter', () => summe('distance', von, bis)); await v('stock', () => summe('flightsClimbed', von, bis));
    await v('schlaf', async () => { const r = await mitFrist(Health.readSamples({ dataType: 'sleep', startDate: new Date(+von - 6 * 36e5).toISOString(), endDate: bis.toISOString(), limit: 400 }), 8000), z = []; (r.samples || []).forEach(s => { const st = s.stages && s.stages.length ? s.stages.map(q => [q.startDate, q.endDate, q.stage]) : [[s.startDate, s.endDate, s.sleepState || 'asleep']]; st.forEach(q => { if (!['awake', 'inBed'].includes(q[2])) z.push([+new Date(q[0]), +new Date(q[1])]); }); }); z.sort((a, b) => a[0] - b[0]); if (z.length) o.schlafAb = z[0][0]; let m = 0, e = 0; z.forEach(([a, b]) => { a = Math.max(a, e); if (b > a) { m += b - a; e = b; } }); return z.length ? m / 6e4 : null; }); // überlappende Quellen nicht doppelt zählen
    try { const r = await mitFrist(Health.queryWorkouts({ startDate: von.toISOString(), endDate: bis.toISOString(), limit: 50 }), 8000); o.training = (r.workouts || []).map(w => ({ typ: w.workoutType || '', min: Math.round((w.duration || 0) / 60), m: Math.round(w.totalDistance || 0) })); } catch (e) { }
    o.quelle = ios ? 'Apple Health' : 'Health Connect';
  }
  if (android) try { const s = await Handyzeit.heute(); if (s && s.erlaubt) { o.screen = s.minuten; o.entsperrt = s.entsperrt; o.sozial = s.sozial; o.abend = s.abend; } } catch (e) { }
  return o;
}
async function gesundheit() { // fragt die Erlaubnis ab; false, wenn das Handy es nicht hergibt
  try { const a = await mitFrist(Health.isAvailable(), 5000); if (!a.available) return false; const r = await mitFrist(Health.requestAuthorization({ read: LESEN, write: [] }), 120000); healthJa = ios ? true : (r.readAuthorized || []).length > 0; if (healthJa && ios) { try { await summe('steps', new Date(Date.now() - 864e5), new Date()); } catch (e) { healthJa = false; } } } catch (e) { healthJa = false; } try { localStorage.setItem('apo-health', healthJa ? '1' : ''); } catch (e) { } return healthJa;
}
const Meldung = {
  async plane(id, titel, text, wann) { try { const p = await LocalNotifications.requestPermissions(); if (p.display !== 'granted') return; await LocalNotifications.schedule({ notifications: [{ id, title: titel, body: text, schedule: { at: new Date(wann), allowWhileIdle: true } }] }); } catch (e) { } },
  async weg(id) { try { await LocalNotifications.cancel({ notifications: [{ id }] }); } catch (e) { } },
};
// Sicherheitskopie außerhalb des Browser-Speichers, falls das System den mal leert
const Kopie = { t: 0, sichern(txt) { clearTimeout(Kopie.t); Kopie.t = setTimeout(() => { Preferences.set({ key: KEY, value: txt }).catch(() => { }); }, 1500); }, async holen() { try { if (localStorage.getItem(KEY)) return; const r = await mitFrist(Preferences.get({ key: KEY }), 3000); if (r.value) localStorage.setItem(KEY, r.value); } catch (e) { } } };
try { healthJa = localStorage.getItem('apo-health') === '1'; } catch (e) { }
// Einladungs-Links apostadt://e/CODE, auch wenn die App erst dadurch startet
const links = f => { let alt = ''; const n = u => { if (u && u !== alt && /^apostadt:/i.test(u)) { alt = u; setTimeout(() => { alt = ''; }, 5000); f(u); } }; App.addListener('appUrlOpen', e => n(e && e.url)); App.getLaunchUrl().then(r => { let schon = ''; try { schon = sessionStorage.getItem('apo-link') || ''; } catch (e) { } if (r && r.url && r.url !== schon) { try { sessionStorage.setItem('apo-link', r.url); } catch (e) { } n(r.url); } }).catch(() => { }); };
window.Bruecke = { links, teilen: d => Share.share({ title: d.title, text: d.text, url: d.url, dialogTitle: 'Link verschicken' }), ios, android, quelle, werte, gesundheit, Meldung, Kopie, Handyzeit, get health() { return healthJa; }, schrittErlaubnis };
