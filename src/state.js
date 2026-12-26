// ===== Spiellogik und Speicherstand =====
const SAVE_KEY = 'apokalypse-stadt-test-v1';
let G = null; // aktueller Spielstand
// Spielstände bis Version 3 spielten fest in Moringen. Damit sie weiterlaufen: Mittelpunkt, Stadtplatz und die damaligen Ziele.
const ALT_HEIM = { name: 'Moringen', kreis: 'Northeim', lat: 51.69769, lon: 9.86963, bx: 240, bz: 50, r: 1000 };
const ALT_ORTE = [["Eisdiele Laubinger","laden",-127,-129],["Freiwillige Feuerwehr Moringen","feuerwehr",18,-84],["Heimatmuseum Moringen","museum",20,33],["Postfiliale 515","laden",-56,500],["Baumschule Rohde","garten",1129,-718],["Landgasthaus Drei Kronen","laden",107,-414],["Stadthalle","halle",212,-522],["Eichen Apotheke","apotheke",107,-318],["Grillhütte an der Specke","wald",-597,-203],["Stadtpark","park",-29,148],["Tennishalle","sport",-456,185],["Liebfrauenkirche","kirche",88,-83],["Freibad Moringen","freibad",721,-31],["Gasometer Moringen","turm",540,-584],["St.-Ulrich-Kirche","kirche",351,-735],["Aral","tanke",400,-624],["RWG Moringen","tanke",94,175],["Sporthalle KGS","sport",-402,12],["Dirttrail Moringen (Mountainbike, BMX)","sport",-520,273],["Boule-Platz","park",-4,-24],["Bushaltestelle Kirchberg","bus",1383,-455],["Bushaltestelle Buchenweg","bus",675,-623],["Bushaltestelle Northeimer Straße","bus",261,-585],["Bushaltestelle Amtsfreiheit","bus",21,-56],["Bushaltestelle Am Stadtpark","bus",-35,345],["Bushaltestelle Schule","bus",-418,196]].map(([n, k, x, z]) => ({ n, k, x, z }));
const ALT_NEBEL = { x0: -1009.4, z0: -1360.7, x1: 1612.5, z1: 850.1, c: 20 };

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function newState() {
  const s = {
    v: 1, day: 1, res: { holz: 150, stein: 150, schrott: 0 }, schutz: 40,
    b: {}, surv: {}, today: null, streak: 0, verifiedPoints: 0,
    heim: null, umland: null,
    map: { px: 0, pz: 0, nebel: {}, orte: [], funk: [], fund: [], fundWeek: -1, funkSeq: 0, seen: [], stufe: 0, v6: 1 }, travel: newTravel(), deko: [], urlaub: { an: false, rest: 5 },
    tutorial: { done: false }, netz: null, tipps: {}, log: [], stats: { tasks: 0, walked: 0 },
    echt: { an: false, datum: null }, kal: {}, timer: null, gang: null, runde: null, notizen: [], ts: 0, history: [], pass: { claimed: [] }, muted: false, settings: { zeit: 'echt', grafik: 'auto' },
  };
  BUILDINGS.forEach(b => { s.b[b.id] = { built: !!b.start, level: 1, lastDay: 1, status: 'ok' }; });
  SURVIVORS.forEach(v => { s.surv[v.id] = { rescued: false, house: false, unhappy: 0 }; });
  s.today = freshToday();
  return s;
}
function newTravel() { return { at: null, to: null, done: 0, visited: [], km: 0 }; }
function freshToday() { return { done: [], buildings: [], ehrlich: 0, walked: 0, goalPaid: false }; }

function exportSave() { return 'APO1:' + btoa(unescape(encodeURIComponent(JSON.stringify(G)))); }
function importSave(t) { try { t = t.trim(); if (!t.startsWith('APO1:')) return false; const s = JSON.parse(decodeURIComponent(escape(atob(t.slice(5).replace(/\s/g, ''))))); if (!s || s.v !== 1 || !s.b || !s.res || !s.surv || !s.map) return false; if (!s.netz && G && G.netz) s.netz = G.netz; localStorage.setItem(SAVE_KEY, JSON.stringify(s)); const l = load(); if (!l) return false; G = l; Nebel.bin.clear(); return true; } catch (e) { return false; } }
const goalAreasOf = h => Math.min(3, (h.done || []).length);
function save() { G.ts = Date.now(); if (typeof Cloud !== 'undefined') Cloud.geaendert(); if (typeof Netz !== 'undefined') Netz.geaendert(); const txt = JSON.stringify(G); try { localStorage.setItem(SAVE_KEY, txt); } catch (e) { /* kein Speicher verfügbar */ } if (typeof Geraet !== 'undefined') Geraet.sichern(txt); }
function load() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) { s.history = s.history || []; s.pass = s.pass || { claimed: [] }; s.settings = Object.assign({ zeit: 'echt', grafik: 'auto' }, s.settings); s.today = Object.assign(freshToday(), s.today); s.map.seen = s.map.seen || []; s.map.stufe = s.map.stufe || 0; s.travel = Object.assign(newTravel(), s.travel); s.deko = s.deko || []; s.urlaub = s.urlaub || { an: false, rest: 5 }; s.echt = s.echt || { an: false, datum: null }; if (!s.kal) { s.kal = {}; s.history.forEach(h => { s.kal[h.day] = goalAreasOf(h); }); } s.timer = s.timer || null; s.gang = s.gang || null; s.notizen = s.notizen || []; s.ts = s.ts || 1; umziehen(s); ohneTabu(s.map); s.runde = s.runde || null; if (!s.map.v6) { s.map.v6 = 1; (s.map.fund || []).forEach(f => { if (!f.taken) { f.holz = Math.round(f.holz / 2); f.stein = Math.round(f.stein / 2); f.schrott = Math.ceil(f.schrott / 2); } }); } umlandSetzen(s.umland); return s; } } } catch (e) { }
  return null;
}
// Alter Stand aus Version 1 bis 3: Moringen als Wohnort eintragen, Ziele und aufgedeckte Karte übernehmen
function umziehen(s) {
  if (s.heim || !s.map || s.map.orte) { s.map.orte = s.map.orte || []; s.map.nebel = s.map.nebel || {}; return; }
  const m = s.map; m.orte = ALT_ORTE.slice(); m.nebel = {}; if (!s.tutorial.done && !s.stats.tasks) { m.orte = []; m.funk = []; m.fund = []; return; }
  s.heim = Object.assign({}, ALT_HEIM); m.pz *= 1.00706; const dazu = f => { const p = ALT_ORTE.find(o => o.n === f.poi); if (p) { f.x = p.x; f.z = p.z; } return !!p; }; m.funk = (m.funk || []).filter(dazu); m.fund = (m.fund || []).filter(dazu); if (s.gang) s.gang = null;
  if (m.revealed) try { const a = ALT_NEBEL, W = Math.ceil((a.x1 - a.x0) / a.c), H = Math.ceil((a.z1 - a.z0) / a.c), bin = atob(m.revealed), c = Math.cos(ALT_HEIM.lat * Math.PI / 180); for (let i = 0; i < W * H; i++) if (bin.charCodeAt(i >> 3) & (1 << (i & 7))) Nebel.setzen(ALT_HEIM.lat - (a.z0 + ((i / W | 0) + 0.5) * a.c) / 110540, ALT_HEIM.lon + (a.x0 + (i % W + 0.5) * a.c) / (111320 * c), m.nebel); } catch (e) { }
  delete m.revealed;
}
// Aufgedeckte Karte: ein Bit pro Feld von etwa 28 mal 28 Metern, in Blöcken zu 32 mal 32. Gilt überall in Deutschland.
const Nebel = {
  B: 4000, L: 2500, // Felder pro Grad
  bin: new Map(),
  block(k, n) { if (n !== G?.map?.nebel) { const u = new Uint8Array(128), s = n[k]; if (s) { const b = atob(s); for (let i = 0; i < 128; i++) u[i] = b.charCodeAt(i); } return u; } let u = Nebel.bin.get(k); if (!u) { u = new Uint8Array(128); const s = n[k]; if (s) { const b = atob(s); for (let i = 0; i < 128; i++) u[i] = b.charCodeAt(i); } Nebel.bin.set(k, u); } return u; },
  feld(i, j, n) { const u = Nebel.block((i >> 5) + ',' + (j >> 5), n), b = (j & 31) * 32 + (i & 31); return !!(u[b >> 3] & (1 << (b & 7))); },
  setzeFeld(i, j, n) { const k = (i >> 5) + ',' + (j >> 5), u = Nebel.block(k, n), b = (j & 31) * 32 + (i & 31); if (u[b >> 3] & (1 << (b & 7))) return false; u[b >> 3] |= 1 << (b & 7); n[k] = btoa(String.fromCharCode(...u)); return true; },
  setzen(lat, lon, n) { return Nebel.setzeFeld(Math.floor(lon * Nebel.L), Math.floor(lat * Nebel.B), n || G.map.nebel); },
  da(lat, lon) { return Nebel.feld(Math.floor(lon * Nebel.L), Math.floor(lat * Nebel.B), G.map.nebel); },
  // Kreis aufdecken, Radius in Metern
  kreis(lat, lon, r) { const dy = r / 111195, dx = dy / Math.cos(lat * Math.PI / 180), n = G.map.nebel; let ch = false; for (let j = Math.floor((lat - dy) * Nebel.B); j <= (lat + dy) * Nebel.B; j++) for (let i = Math.floor((lon - dx) * Nebel.L); i <= (lon + dx) * Nebel.L; i++) { const a = ((j + 0.5) / Nebel.B - lat) / dy, b = ((i + 0.5) / Nebel.L - lon) / dx; if (a * a + b * b <= 1 && Nebel.setzeFeld(i, j, n)) ch = true; } return ch; },
  // Wie viel vom Umkreis ist aufgedeckt?
  prozent(lat, lon, r) { const dy = r / 111195, dx = dy / Math.cos(lat * Math.PI / 180); let a = 0, b = 0; for (let j = Math.floor((lat - dy) * Nebel.B); j <= (lat + dy) * Nebel.B; j++) for (let i = Math.floor((lon - dx) * Nebel.L); i <= (lon + dx) * Nebel.L; i++) { const p = ((j + 0.5) / Nebel.B - lat) / dy, q = ((i + 0.5) / Nebel.L - lon) / dx; if (p * p + q * q > 1) continue; a++; if (Nebel.feld(i, j, G.map.nebel)) b++; } return a ? Math.round(b / a * 100) : 0; },
};
function resetGame() { const n = (G && G.notizen) || [], netz = (G && G.netz) || null; try { localStorage.removeItem(SAVE_KEY); } catch (e) { } const h = G && G.heim, o = h && !h.bx ? G.map.orte : [], u = G && G.umland, gps = G && G.echt && G.echt.gps; G = newState(); G.notizen = n; G.netz = netz; if (h && o.length) { G.heim = h; G.map.orte = o; G.umland = u; G.echt.gps = gps; } Nebel.bin.clear(); initMapState(); save(); }

// ----- Wetter (Saison Eiszeit) -----
function weather(day) {
  const r = rng(day * 7919)();
  if (r < 0.3) return { id: 'schnee', name: 'Schneefall', icon: 'schnee', drinnen: true, text: 'Schneetag: Du bekommst vor allem Aufgaben für drinnen. Draußen geht trotzdem.' };
  if (r < 0.4) return { id: 'sturm', name: 'Schneesturm', icon: 'sturm', drinnen: true, text: 'Im Spiel tobt ein Schneesturm: Heute gibt es nur Aufgaben ohne langes Draußensein.' };
  if (r < 0.62) return { id: 'frost', name: 'Frost', icon: 'frost', bonus: 20, text: 'Kalt, aber trocken. Draußen-Aufgaben bringen +20 %.' };
  if (r < 0.8) return { id: 'klar', name: 'Wintersonne', icon: 'sonne', bonus: 30, text: 'Klarer Himmel, bester Tag für draußen: +30 % auf Draußen-Aufgaben.' };
  return { id: 'grau', name: 'Bewölkt', icon: 'wolke', bonus: 10, text: 'Grau, aber trocken. Draußen-Aufgaben bringen +10 %.' };
}

// ----- Aufgaben-Angebot des Tages: abhängig von Stufe, Wetter und Tag -----
// Immer dabei: mindestens eine leichte und mindestens eine, die auch ohne Health mehr als ehrlich ist (Foto, Timer oder Runde mit GPS). „Erste halbe Stunde ohne Handy“ zählt dafür nicht, die geht nur morgens.
const sicher = t => t.id === 'morgenfrei' ? false : t.pruef === 'foto' || t.pruef === 'timer' || !!t.tm || t.id === 'spazieren';
// Welche Prüfstufe ist für diese Aufgabe gerade drin? Im Probier-Modus wird alles nachgestellt.
function stufeJetzt(t) {
  if (t.pruef !== 'auto' || !(G.echt && G.echt.an)) return t.pruef;
  if (typeof Geraet !== 'undefined' && Geraet.wert(t.id)) return 'auto';
  if (t.id === 'mitteilungen') return typeof Geraet !== 'undefined' && Geraet.handy ? 'auto' : 'ehrlich'; // nur Android darf wirklich stummschalten
  if (t.id === 'spazieren') return typeof Lauf !== 'undefined' && Lauf.zustand === 'gesperrt' ? 'timer' : 'auto';
  return t.tm ? 'timer' : 'ehrlich';
}
function offers(bId) {
  const n = OFFER_COUNT[G.b[bId].level] || 3, w = weather(G.day), swaps = (G.today.swaps || {})[bId] || [];
  let pool = shuffle(TASKS.filter(t => t.b === bId), rng(G.day * 131 + bId.length * 977 + bId.charCodeAt(0)));
  if (w.id === 'sturm') pool = pool.filter(t => !t.draussen); else if (w.drinnen) pool = pool.filter(t => !t.draussen).concat(pool.filter(t => t.draussen));
  const list = pool.slice(0, n), rest = pool.slice(n);
  const ensure = test => {
    if (list.some(test)) return;
    const i = rest.findIndex(test); if (i < 0) return;
    for (let k = list.length - 1; k >= 0; k--) { // ersetzt die letzte Aufgabe, ohne die andere Regel zu brechen
      const cand = list.slice(); cand[k] = rest[i];
      if (cand.some(t => t.leicht) >= list.some(t => t.leicht) && cand.some(t => sicher(t)) >= list.some(t => sicher(t))) { rest.push(list[k]); list[k] = rest.splice(i, 1)[0]; return; }
    }
  };
  ensure(t => sicher(t)); ensure(t => t.leicht);
  swaps.forEach(([from, to]) => { const i = list.findIndex(t => t.id === from); if (i >= 0 && T[to] && !list.includes(T[to])) list[i] = T[to]; });
  return list;
}
// Einmal pro Tag und Gebäude eine Aufgabe gegen eine andere tauschen
function canSwap(bId) { return !((G.today.swaps || {})[bId]) && TASKS.filter(t => t.b === bId).length > offers(bId).length; }
function swapTask(bId, taskId) {
  if (!canSwap(bId) || taskDoneToday(taskId)) return null;
  const cur = offers(bId), others = TASKS.filter(t => t.b === bId && !cur.includes(t));
  const old = T[taskId], checked = others.filter(sicher);
  // die einzige geprüfte Aufgabe nicht gegen eine Ehrlich-Aufgabe tauschen
  const pool = sicher(old) && cur.filter(sicher).length === 1 && checked.length ? checked : others;
  const easy = pool.filter(t => t.leicht), pick = shuffle(easy.length ? easy : pool, rng(G.day * 577 + taskId.length * 31))[0];
  G.today.swaps = G.today.swaps || {}; G.today.swaps[bId] = [[taskId, pick.id]]; save(); return pick;
}

// ----- Tagesziel: 3 Bereiche, davon höchstens 1 nur durch eine Ehrlich-Aufgabe -----
function goalAreas(today) {
  const t = today || G.today, checked = new Set(), honest = [];
  t.done.forEach(d => { if (d.pruef !== 'ehrlich') checked.add(d.b); });
  t.done.forEach(d => { if (d.pruef === 'ehrlich' && !checked.has(d.b) && !honest.includes(d.b)) honest.push(d.b); });
  return { checked: [...checked], honest, counted: [...checked, ...honest.slice(0, MAX_EHRLICH_ZIEL)], extra: honest.slice(MAX_EHRLICH_ZIEL) };
}
function goalReward() { return 50 + Math.min(10, G.streak) * 5; } // Serie macht das Tagesziel wertvoller, bis 100
function goalCount(today) { return goalAreas(today).counted.length; }

function bLevel(id) { return G.b[id].level; }
function isActive(id) { return G.day - G.b[id].lastDay <= activeWindow(id); }
// Gedenkorte und Trauerorte sind kein Spielplatz
const TABU = /\bKZ\b|KZ-|gedenk|mahnmal|ehrenmal|kriegsgr|gefallen|stolperstein|holocaust|friedhof|friedwald|bestatt|krematori|hospiz|synagoge|jüdisch|\bopfer/i;
function ohneTabu(m) { ['orte', 'funk', 'fund'].forEach(k => { if (m[k]) m[k] = m[k].filter(p => !TABU.test(p.n || p.poi || '')); }); }
function graceDays(id) { return graceBase(id, G.b[id].level) + (G.schutz >= 50 ? 1 : 0); }
function daysSince(id) { return G.day - G.b[id].lastDay; }
function hasSurv(id) { return G.surv[id] && G.surv[id].rescued; }
function works(id) { const v = G.surv[id]; return !!(v && v.rescued && v.house && !v.away); } // Fähigkeit aktiv?

function survivorFor(bId) { return SURVIVORS.find(s => s.b === bId && hasSurv(s.id)); }

function artVon(task, art, amount) { // Stufe, mit der eine Aufgabe zählt
  let a = art === 'uebung' || !STUFE[art] ? task.pruef : art; if (task.pruef === 'ehrlich') a = 'ehrlich';
  if (a === 'timer' && task.typ === 'mess' && task.unit === 'Min.' && amount < TIMER_MIN) a = 'ehrlich'; return a;
}
function calcReward(task, amount, art) {
  const bs = G.b[task.b];
  let base;
  if (task.typ === 'mess') { const f = a => Math.min(a, task.soft || 1e9) * task.rate + Math.max(0, a - (task.soft || 1e9)) * task.rate * 0.4, w = task.id === 'karte_lauf' ? G.today.kl || 0 : 0; base = f(Math.min(w + Math.max(amount, task.min), task.max)) - f(Math.min(w, task.max)); } // ab „soft“ zählt mehr nur noch zu 40 %
  else if (task.typ === 'screen') base = Math.max(0, 6 - amount) * 12;
  else base = task.reward;
  const parts = [], a = artVon(task, art, amount);
  let mult = task.id === 'karte_lauf' ? 1 : AUFGABEN_PLUS;
  if (task.pruef !== 'ehrlich' && STUFE[a].f < 1) { mult *= STUFE[a].f; parts.push(a === 'timer' ? 'Timer: ' + STUFE.timer.f * 100 + ' %' : 'Ehrlich: ' + STUFE.ehrlich.f * 100 + ' %'); }
  if (isActive(task.b) && bs.level > 1) { mult *= LEVEL_MULT[bs.level]; parts.push('Stufe ' + bs.level + ': ×' + LEVEL_MULT[bs.level]); }
  else if (bs.level > 1) parts.push('Stufen-Bonus aus (Gebäude war nicht aktiv)');
  const sv = survivorFor(task.b);
  if (sv && isActive(task.b) && works(sv.id)) { mult *= 1.1; parts.push(sv.name + ': +10 %'); }
  const w = weather(G.day);
  if (task.draussen && w.bonus) { mult *= 1 + w.bonus / 100; parts.push('Draußen, ' + w.name + ': +' + w.bonus + ' %'); }
  if (G.deko.length && task.typ !== 'screen') { mult *= 1 + G.deko.length * 0.02; parts.push('Schöne Stadt: +' + G.deko.length * 2 + ' %'); }
  const v = Math.round(base * mult);
  const def = B[task.b];
  const out = { holz: 0, stein: 0, schutz: 0, total: v, parts };
  if (def.res === 'holz') out.holz = v;
  else if (def.res === 'stein') out.stein = v;
  else if (def.res === 'beides') { out.holz = Math.round(v / 2); out.stein = Math.round(v / 2); }
  else if (def.res === 'schutz') out.schutz = Math.min(40, Math.round(v / 2));
  return out;
}

function taskDoneToday(id) { return G.today.done.some(d => d.t === id); }

function zielPruefen() { // Tagesziel gerade geschafft? Dann einmal am Tag die Belohnung
  if (G.today.goalPaid || goalCount() < GOAL_AREAS) return null;
  G.today.goalPaid = true; const z = goalReward(); G.res.holz += z; G.res.stein += z; G.res.schrott += 1; return { holz: z, stein: z, schrott: 1 };
}
function completeTask(taskId, amount, art) { // art: Prüfstufe (auto, foto, timer, ehrlich) oder 'uebung' = Tutorial, ohne Ranglisten-Punkte
  const task = T[taskId] || (taskId === 'karte_lauf' ? KARTE_LAUF : null);
  if (!task) return null;
  if (taskId !== 'karte_lauf' && taskDoneToday(taskId)) return { err: 'Diese Aufgabe hast du heute schon erledigt.' };
  const st = artVon(task, art, amount);
  if (st === 'ehrlich' && G.today.ehrlich >= MAX_EHRLICH) return { err: 'Heute schon ' + MAX_EHRLICH + ' Ehrlich-Aufgaben. Mehr gibt es erst morgen. Mit Timer oder Foto geht noch was.' };
  const before = goalCount();
  const r = calcReward(task, amount, st);
  if (taskId === 'karte_lauf') G.today.kl = (G.today.kl || 0) + amount;
  G.res.holz += r.holz; G.res.stein += r.stein; G.schutz = Math.min(100, G.schutz + r.schutz);
  const bs = G.b[task.b];
  bs.lastDay = G.day; bs.status = 'ok';
  if (st === 'ehrlich') G.today.ehrlich++;
  const pts = art === 'uebung' ? 0 : punkteFuer(task, amount, st);
  G.verifiedPoints += pts;
  G.today.done.push({ t: taskId, name: task.name, amount, b: task.b, pruef: st, r, pts });
  if (!G.today.buildings.includes(task.b)) G.today.buildings.push(task.b);
  G.stats.tasks++;
  // Wunsch eines Bewohners erfüllt?
  let wish = null; const wq = openWish();
  if (wq && wq.b === task.b) { G.today.wish.done = true; G.res.holz += WUNSCH.holz; G.res.stein += WUNSCH.stein; G.surv[wq.sid].unhappy = 0; wish = 'Wunsch von ' + S[wq.sid].name + ' erfüllt: ' + WUNSCH.holz + ' Holz und ' + WUNSCH.stein + ' Stein extra.'; }
  // Gelaufene und gefahrene Meter schieben auch die Fernreise an. Bei der gemessenen Runde zählen die Meter schon über die Karte.
  const meter = { laufen: 1, karte_lauf: 1, rad: 0.5, schritte: 0.7, spazieren: st === 'auto' && G.echt.an ? 0 : 80 }[taskId]; const reise = meter ? travelAdd(amount * meter) : null;
  const after = goalCount(), goal = zielPruefen();
  SURVIVORS.forEach(s => { if (s.b === task.b && G.surv[s.id].rescued) G.surv[s.id].unhappy = 0; });
  save();
  return { r, pts, goal, task, art: art === 'uebung' ? art : st, counted: after > before, goalNow: after, wish, reise, extraEhrlich: st === 'ehrlich' && goalAreas().extra.includes(task.b) };
}
// Volle Punkte gibt es für Gemessenes und Fotos, halbe für den Timer, keine fürs Abhaken
function punkteFuer(task, amount, st) { const voll = task.pruef === 'ehrlich' ? 0 : calcReward(task, amount, 'auto').total; return Math.round(voll / 4 * STUFE[st].p); }
// Health hat das Training nachträglich gefunden: Aus Timer oder Ehrlich wird Gemessen, der Rest der Belohnung kommt dazu
function aufwerten(d, wert) {
  const task = T[d.t]; if (!task || task.pruef === 'ehrlich' || !['timer', 'ehrlich'].includes(d.pruef) || d.uebung) return null;
  if (!(d.amount ? wert.wert >= d.amount * 0.6 && wert.wert >= task.min : wert.min ? wert.wert >= wert.min : wert.max ? wert.wert < wert.max : false)) return null;
  const neu = calcReward(task, d.amount, 'auto'), plus = {}; ['holz', 'stein', 'schutz'].forEach(k => { plus[k] = Math.max(0, neu[k] - (d.r[k] || 0)); });
  G.res.holz += plus.holz; G.res.stein += plus.stein; G.schutz = Math.min(100, G.schutz + plus.schutz); const p = punkteFuer(task, d.amount, 'auto'); G.verifiedPoints += Math.max(0, p - d.pts);
  if (d.pruef === 'ehrlich') G.today.ehrlich = Math.max(0, G.today.ehrlich - 1); d.pruef = 'auto'; d.pts = Math.max(p, d.pts); d.r = Object.assign({}, neu); const goal = zielPruefen(); save(); return { task, plus, pts: p, goal };
}

const KARTE_LAUF = { id: 'karte_lauf', b: 'sportplatz', name: 'Spaziergang (Karte)', typ: 'mess', pruef: 'auto', unit: 'm', min: 0, max: 10000, step: 1, soft: 2500, rate: 0.08, via: 'GPS' };

function canPay(c) { return G.res.holz >= c.holz && G.res.stein >= c.stein && G.res.schrott >= (c.schrott || 0); }
function pay(c) { G.res.holz -= c.holz; G.res.stein -= c.stein; G.res.schrott -= (c.schrott || 0); }

function upgrade(id) {
  const bs = G.b[id]; if (bs.level >= MAX_LEVEL) return { err: 'Schon auf Maximalstufe.' };
  const c = upgradeCost(bs.level, works('kurt'));
  if (!canPay(c)) return { err: 'Nicht genug Ressourcen.' };
  pay(c); bs.level++; bs.lastDay = G.day; bs.status = 'ok'; save(); return { ok: true };
}
function rebuild(id) {
  const def = B[id]; if (def.survivor && !hasSurv(def.survivor)) return { err: 'Zuerst ' + S[def.survivor].name + ' retten (Funkspruch auf der Karte).' };
  if (!canPay(REBUILD_COST)) return { err: 'Nicht genug Ressourcen.' };
  pay(REBUILD_COST); Object.assign(G.b[id], { built: true, level: 1, lastDay: G.day, status: 'ok' }); save(); return { ok: true };
}
function buildHouse(sid) {
  if (G.surv[sid].house) return { err: 'Hat schon ein Haus.' };
  if (!canPay(HOUSE_COST)) return { err: 'Nicht genug Ressourcen.' };
  pay(HOUSE_COST); G.surv[sid].house = true; save(); return { ok: true };
}

const WEGZUG = 4; // so viele Tage hintereinander verwildert, dann zieht jemand weg (Rosa bleibt immer)
function buildDeko(id) { const d = D_[id]; if (G.deko.includes(id)) return { err: 'Steht schon.' }; if (!canPay(d.cost)) return { err: 'Nicht genug Material.' }; pay(d.cost); G.deko.push(id); save(); return { ok: true }; }
function trade(von, menge) { const zu = von === 'holz' ? 'stein' : 'holz'; if (!G.deko.includes('markt') || menge <= 0 || G.res[von] < menge) return null; const g = Math.floor(menge / 2); G.res[von] -= menge; G.res[zu] += g; save(); return { [zu]: g }; }
function residents() { return SURVIVORS.filter(s => G.surv[s.id].rescued && G.surv[s.id].house).length; }
function score() {
  let lv = 0; BUILDINGS.forEach(b => { if (G.b[b.id].built) lv += G.b[b.id].level; });
  return residents() * 100 + lv * 50 + G.verifiedPoints;
}

// ----- Tag beenden (in der echten App passiert das um Mitternacht) -----
function snapshot() {
  const b = {}, sv = {};
  BUILDINGS.forEach(d => { const x = G.b[d.id]; b[d.id] = { built: x.built, level: x.level, status: x.status, lastDay: x.lastDay }; });
  SURVIVORS.forEach(d => { sv[d.id] = { rescued: G.surv[d.id].rescued, house: G.surv[d.id].house, unhappy: 0 }; });
  return { day: G.day, schutz: G.schutz, deko: G.deko.slice(), b, surv: sv, done: G.today.buildings.slice(), n: G.today.done.length };
}
function advanceDay() {
  const ev = [];
  G.history.push(snapshot()); if (G.history.length > 14) G.history.shift();
  const goalN = goalCount(), goalOk = goalN >= GOAL_AREAS;
  const frei = G.urlaub.an && !goalOk; if (!frei) G.streak = goalOk ? G.streak + 1 : 0;
  if (frei) ev.push({ k: 'info', ic: 'schutz', t: 'Urlaubsschild: Nichts verfällt, deine Serie bleibt.' }); else ev.push(goalOk ? { g: 'ziel', k: 'good', t: 'Tagesziel geschafft. Serie: ' + G.streak + (G.streak === 1 ? ' Tag' : ' Tage') } : { g: 'ziel', k: 'bad', t: 'Tagesziel verpasst (' + goalN + '/3 Bereiche). Serie zurück auf 0.' });
  G.kal[G.day] = goalN; G.day++;
  returnExpeditions(ev); const heutePflege = G.today.buildings.slice();
  if (frei) { BUILDINGS.forEach(d => { G.b[d.id].lastDay++; }); if (--G.urlaub.rest <= 0) { G.urlaub.an = false; ev.push({ k: 'warn', t: 'Dein Urlaubsschild ist für diese Saison aufgebraucht.' }); } } else G.schutz = Math.max(0, G.schutz - 8);
  if (works('nora')) { G.res.holz += 20; G.res.stein += 20; ev.push({ k: 'good', t: 'Nora hat 20 Holz und 20 Stein gesammelt.' }); }
  BUILDINGS.forEach(def => {
    const bs = G.b[def.id]; if (!bs.built) return;
    // Tagesziel geschafft: Was heute verwildert wäre, hält einmalig einen Tag länger. Sonst müsste man am Anfang 4 Gebäude pflegen, obwohl 3 Bereiche als guter Tag gelten.
    if (heutePflege.includes(def.id)) bs.puffer = false; else if (goalOk && !bs.puffer && bs.status !== 'verwildert' && G.day - bs.lastDay === graceDays(def.id) + 1) { bs.lastDay++; bs.puffer = true; }
    const ds = G.day - bs.lastDay, g = graceBase(def.id, bs.level) + (G.schutz >= 50 ? 1 : 0);
    if (ds > g + 1) {
      if (bs.level > 1) { bs.level--; ev.push({ b: def.id, g: 'ab', k: 'bad', t: def.name + ' ist eine Stufe abgerutscht (jetzt Stufe ' + bs.level + ').' }); }
      bs.lastDay = G.day - g; bs.status = 'verwildert';
    } else if (ds > g) {
      if (bs.status !== 'verwildert') ev.push({ g: 'wild', n: def.name, k: 'warn', t: def.name + ' verwildert! ' + (bs.level > 1 ? 'Kein Ertrags-Bonus mehr. Morgen rutscht es eine Stufe ab.' : 'Eine Aufgabe dort holt es zurück.'), l: bs.level });
      bs.status = 'verwildert';
    } else if (ds === g && ds > 0) {
      ev.push({ g: 'bald', n: def.name, k: 'warn', t: def.name + ' verwildert morgen, wenn du dort nichts machst.' });
    }
  });
  SURVIVORS.forEach(sv => {
    const st = G.surv[sv.id]; if (!st.rescued || !sv.b || st.away) return;
    if (G.b[sv.b].built && G.b[sv.b].status === 'verwildert') {
      st.unhappy++;
      if (st.unhappy >= WEGZUG && sv.id !== 'rosa') { st.rescued = false; st.house = false; st.unhappy = 0; ev.push({ g: 'weg', k: 'bad', t: sv.name + ' hat die Stadt verlassen, weil ' + B[sv.b].name + ' verwildert ist.' }); }
      else if (st.unhappy < WEGZUG) ev.push({ g: 'laune', k: 'warn', t: sv.name + ' ist unzufrieden (' + B[sv.b].name + ' ist verwildert).' });
    }
  });
  G.map.kennt = [...new Set((G.map.kennt || []).concat(G.map.funk.map(f => f.surv)))]; mapNewDay(ev);
  G.today = freshToday(); rollWish();
  const w = weather(G.day);
  ev.push({ k: 'info', t: 'Wetter heute: ' + w.name + '. ' + w.text });
  save();
  return ev;
}

// ----- Karte: Funksprüche und Fundorte -----
// Der Stadtplatz liegt am Wohnort. x und z sind Meter ab dem Wohnort (Osten, Süden).
const basis = () => { const h = (G && G.heim) || ALT_HEIM; return { x: h.bx || 0, z: h.bz || 0, r: 46 }; };
const laufRadius = () => (G.heim && G.heim.r) || 1000;
const zumStadtplatz = p => Math.hypot(p.x - basis().x, p.z - basis().z);
function initMapState() { const b = basis(); G.map.px = b.x; G.map.pz = b.z + 50; G.map.funk = []; G.map.fund = []; G.map.fundWeek = -1; G.map.funkSeq = 0; G.map.seen = []; G.map.stufe = 0; if ((G.map.orte || []).length) ersteSignale(); }
// Wohnort festlegen: neue Ziele in Laufnähe. Stadt, Material und Leute bleiben.
function setHeim(h, orte, umland) { const seen = G.map.seen, stufe = G.map.stufe; G.heim = h; G.umland = umland || null; umlandSetzen(G.umland); G.map.orte = orte; G.gang = null; initMapState(); if (G.tutorial.done) { G.map.seen = seen; G.map.stufe = stufe; } save(); }
function ersteSignale() {
  const R = laufRadius(), o = G.map.orte.map(p => ({ p, d: zumStadtplatz(p) })).filter(q => q.d < R * 1.25).sort((a, b) => a.d - b.d), offen = ['helga', 'emma', 'mats', 'jule', 'ben', 'kurt', 'nora'].filter(id => !G.surv[id].rescued);
  // Das erste Signal ist bewusst nah, das zweite darf weiter weg sein
  const a = o.find(q => q.d >= 250 && q.d <= R * 0.8) || o[0], b = o.filter(q => q !== a && q.d >= Math.min(450, R * 0.5) && Math.hypot(q.p.x - a.p.x, q.p.z - a.p.z) > 180)[0] || o.find(q => q !== a);
  G.map.funk = []; [a, b].forEach((q, i) => { if (q && offen[i]) G.map.funk.push({ id: ++G.map.funkSeq, poi: q.p.n, x: q.p.x, z: q.p.z, surv: offen[i], until: G.day + 2 + i }); }); rollFund();
}
function poiByName(n) { return G.map.orte.find(p => p.n === n) || G.map.funk.concat(G.map.fund).filter(f => f.poi === n).map(f => ({ n, x: f.x, z: f.z }))[0]; }
const fundInhalt = r => ({ schrott: 2 + Math.floor(r() * 3), holz: 15 + Math.floor(r() * 4) * 5, stein: 15 + Math.floor(r() * 4) * 5 }); // bewusst weniger als eine gute Aufgabe
function rollFund() {
  const week = Math.floor((G.day - 1) / 7);
  if (G.map.fundWeek === week || !G.map.orte.length) return;
  // Neue Woche: Was noch da liegt, wechselt den Ort. Leere Plätze füllt fundNach() nach und nach auf.
  const erste = G.map.fundWeek < 0, offen = erste ? FUND_MAX : G.map.fund.filter(f => !f.taken).length; G.map.fundWeek = week;
  const used = new Set(G.map.funk.map(f => f.poi)), r = rng(week * 4513 + 17);
  const cand = shuffle(G.map.orte.filter(p => !used.has(p.n) && zumStadtplatz(p) < laufRadius() * 1.25), r).slice(0, offen);
  G.map.fund = cand.map(p => Object.assign({ id: fundId(), poi: p.n, x: p.x, z: p.z, taken: false }, fundInhalt(r)));
}
function fundId() { return G.map.fundSeq = Math.max(G.map.fundSeq || 0, ...(G.map.fund || []).map(f => f.id), 0) + 1; }
// Jeden Tag taucht höchstens ein neuer Fundort auf, bis wieder alle Plätze belegt sind
function fundNach(ev) {
  G.map.fund = G.map.fund.filter(f => !f.taken || f.taken >= G.day - 7 || f.taken === true); const offen = G.map.fund.filter(f => !f.taken); if (offen.length >= FUND_MAX || !G.map.orte.length) return;
  const r = rng(G.day * 2711 + 3), zu = new Set(G.map.funk.map(f => f.poi).concat(G.map.fund.map(f => f.poi))), o = shuffle(G.map.orte.filter(p => zumStadtplatz(p) < laufRadius() * 1.25), r), frei = o.filter(p => !zu.has(p.n)), nimm = (frei.length ? frei : o.filter(p => !offen.some(f => f.poi === p.n) && !G.map.funk.some(f => f.poi === p.n))).slice(0, FUND_NACH);
  nimm.forEach(p => { G.map.fund = G.map.fund.filter(f => f.poi !== p.n); G.map.fund.push(Object.assign({ id: fundId(), poi: p.n, x: p.x, z: p.z, taken: false }, fundInhalt(r))); ev.push({ k: 'info', ic: 'kiste', t: 'Neuer Fundort auf der Karte: ' + p.n + '.' }); });
}
function mapNewDay(ev) {
  const before = G.map.funk.length;
  G.map.funk = G.map.funk.filter(f => {
    if (f.until < G.day) { ev.push({ k: 'warn', t: 'Funkspruch von ' + S[f.surv].name + ' (' + f.poi + ') ist verstummt. ' + (G.surv[f.surv] ? 'Bestimmt meldet sich das Signal bald von woanders.' : '') }); return false; }
    return true;
  });
  const r = rng(G.day * 3301);
  const maxFunk = hasSurv('ben') && G.b.funkturm.built ? 4 : 2;
  if (G.map.funk.length < maxFunk && r() < (G.map.funk.length === 0 ? 1 : 0.6)) {
    const open = ['helga', 'mats', 'emma', 'jule', 'ben', 'kurt', 'nora'].filter(id => !G.surv[id].rescued && !G.map.funk.some(f => f.surv === id)).map(id => S[id]);
    if (!open.length && !G.map.funk.length) { const g = ['wanda', 'piet', 'ida']; open.push(S[g[Math.floor(r() * 3)]]); }
    if (open.length) {
      const sv = open[Math.floor(r() * Math.min(2, open.length))];
      const used = new Set(G.map.funk.map(f => f.poi).concat(G.map.fund.filter(f => !f.taken).map(f => f.poi)));
      const R = laufRadius(), pois = G.map.orte.filter(p => !used.has(p.n)).map(p => ({ p, d: zumStadtplatz(p) })).filter(q => q.d > 180 && q.d < R * 1.1);
      if (pois.length) {
      const q = pois[Math.floor(r() * pois.length)], p = q.p, frist = q.d > 650 ? 2 : 1;
      G.map.funk.push({ id: ++G.map.funkSeq, poi: p.n, x: p.x, z: p.z, surv: sv.id, until: G.day + frist + Math.floor(r() * 2) });
      ev.push({ g: 'funk', k: 'info', t: ((G.map.kennt || []).includes(sv.id) ? 'Neuer Ort: ' : 'Neuer Funkspruch: ') + sv.name + ' (' + sv.rolle + ') sendet von hier: ' + p.n + '.', ic: 'funk' });
      }
    }
  }
  const wk = G.map.fundWeek; rollFund(); fundNach(ev);
  if (G.map.fundWeek !== wk) ev.push({ k: 'info', t: 'Neue Woche: Die Fundorte auf der Karte haben gewechselt.' });
}
function rescue(funkId) {
  const f = G.map.funk.find(x => x.id === funkId); if (!f) return null;
  if (S[f.surv].gast) { const g = S[f.surv].gast; ['holz', 'stein', 'schrott'].forEach(k => G.res[k] += g[k]); } else { G.surv[f.surv].rescued = true; G.surv[f.surv].unhappy = 0; }
  G.map.funk = G.map.funk.filter(x => x.id !== funkId);
  save(); return S[f.surv];
}
function collectFund(id) {
  const f = G.map.fund.find(x => x.id === id); if (!f || f.taken) return null;
  f.taken = G.day; G.res.schrott += f.schrott; G.res.holz += f.holz; G.res.stein += f.stein; save(); return f;
}

// ----- Entdecken: neue Orte und Meilensteine -----
function discover(names) { const neu = names.filter(n => !G.map.seen.includes(n)); G.map.seen.push(...neu); G.res.holz += neu.length * 10; G.res.stein += neu.length * 10; return neu; }
const MEILEN = [[5, 4], [10, 6], [20, 8], [35, 10], [50, 14], [75, 18], [100, 30]];
function milestones(pct) { let sch = 0, last = null; while (G.map.stufe < MEILEN.length && pct >= MEILEN[G.map.stufe][0]) { last = MEILEN[G.map.stufe][0]; sch += MEILEN[G.map.stufe][1]; G.map.stufe++; } G.res.schrott += sch; return sch ? { pct: last, schrott: sch } : null; }

// ----- Wünsche: jeden Tag hat ein Bewohner einen -----
const WUNSCH = { holz: 25, stein: 25 };
const WUNSCH_TEXT = { sportplatz: 'Beweg dich heute mal. Danach sieht die Welt anders aus.', bibliothek: 'Ich würde so gern mal wieder Licht in der Bibliothek sehen.', zuhause: 'Bei dir daheim könnte mal wer aufräumen, oder?', stadtmauer: 'Leg das Handy heute mal weg. Die Mauer braucht dich.', lazarett: 'Pass heute auf dich auf. Schlaf, Wasser, frische Luft.', gewaechshaus: 'Iss heute was Ordentliches. Mir zuliebe.', werkstatt: 'Bau oder bastel heute was. Egal was.', funkturm: 'Meld dich heute bei jemandem, der dir wichtig ist.' };
function rollWish() {
  const who = SURVIVORS.filter(s => hasSurv(s.id) && !G.surv[s.id].away), r = rng(G.day * 911 + 5), alt = G.wunschAlt; if (!who.length || r() < 0.15) { G.today.wish = null; return; }
  const sv = who[Math.floor(r() * who.length)], bs = BUILDINGS.filter(b => G.b[b.id].built && b.id !== sv.b && b.id !== alt), b = bs[Math.floor(r() * bs.length)]; if (!b) { G.today.wish = null; return; } G.wunschAlt = b.id; G.today.wish = { sid: sv.id, b: b.id, done: false };
}
function openWish() { const w = G.today.wish; return w && !w.done && hasSurv(w.sid) && !G.surv[w.sid].away ? w : null; }

// ----- Expeditionen: Bewohner ins Umland schicken -----
const EXPED = [{ tage: 1, name: 'Kurzer Streifzug', holz: 30, stein: 30, schrott: 1 }, { tage: 2, name: 'Ins Nachbardorf', holz: 70, stein: 70, schrott: 4 }, { tage: 4, name: 'Bis zum Solling', holz: 150, stein: 150, schrott: 10 }];
const MAX_EXPED = 2;
function expedLoot(sid, i) { const e = EXPED[i], f = sid === 'nora' ? 1.5 : sid === 'emma' ? 1.25 : 1; return { holz: Math.round(e.holz * f), stein: Math.round(e.stein * f), schrott: Math.round(e.schrott * f) }; }
function onExped() { return SURVIVORS.filter(s => hasSurv(s.id) && G.surv[s.id].away); }
function sendExpedition(sid, i) {
  const st = G.surv[sid]; if (!st.house) return { err: S[sid].name + ' braucht erst ein Haus.' }; if (st.away) return { err: S[sid].name + ' ist schon unterwegs.' }; if (onExped().length >= MAX_EXPED) return { err: 'Mehr als ' + MAX_EXPED + ' Leute können nicht gleichzeitig weg sein.' };
  st.away = { back: G.day + EXPED[i].tage, i }; if (G.today.wish && G.today.wish.sid === sid) G.today.wish = null; save(); return { ok: true };
}
function returnExpeditions(ev) { onExped().forEach(s => { const st = G.surv[s.id]; if (G.day < st.away.back) return; const l = expedLoot(s.id, st.away.i); ['holz', 'stein', 'schrott'].forEach(k => G.res[k] += l[k]); st.away = null; ev.push({ k: 'good', ic: 'rucksack', t: s.name + ' ist zurück und bringt ' + l.holz + ' Holz, ' + l.stein + ' Stein und ' + l.schrott + ' Schrott mit.' }); }); }

// ----- Fernreise: deine echten Meter bewegen den Trupp über die Weltkarte -----
const FAHRZEUG = [null, { name: 'dem Fahrrad', x: 3, icon: 'fahrrad' }, { name: 'Draisine', x: 25, icon: 'reise' }, { name: 'Zeppelin', x: 400, icon: 'zeppelin' }];
const EBENE = [null, 'Umland', 'Deutschland', 'Welt'], EBENE_BRAUCHT = [0, 0, 3, 4]; // so viele Ziele der Ebene davor
const O = Object.fromEntries(WORLD.orte.map(o => [o.id, o])), WELT_ALLE = WORLD.orte.slice();
// Umland und Startpunkt der Fernreise hängen am Wohnort
function umlandSetzen(u) { const alt = WELT_ALLE.filter(o => o.e === 1), rest = WELT_ALLE.filter(o => o.e > 1); WORLD.orte = (u && u.length > 3 ? u : alt).concat(rest); WORLD.orte.forEach(o => { O[o.id] = o; }); }
const reiseStart = () => G && G.heim && !(G.heim.bx) ? [G.heim.lon, G.heim.lat] : WORLD.home;
function kmBetween(a, b) { const R = 6371, q = Math.PI / 180, d = (b[1] - a[1]) * q, e = (b[0] - a[0]) * q, h = Math.sin(d / 2) ** 2 + Math.cos(a[1] * q) * Math.cos(b[1] * q) * Math.sin(e / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
function travelPos() { return G.travel.at && O[G.travel.at] ? O[G.travel.at].c : reiseStart(); }
function levelOpen(e) { return e === 1 || G.travel.visited.filter(v => O[v] && O[v].e === e - 1).length >= EBENE_BRAUCHT[e]; }
function travelInfo(id) { const o = O[id], km = kmBetween(travelPos(), o.c), f = FAHRZEUG[o.e]; return { o, km, f, real: km / f.x, open: levelOpen(o.e), visited: G.travel.visited.includes(id), loot: { schrott: [0, 4, 9, 18][o.e] + Math.round(km / f.x / 3), holz: [0, 60, 140, 300][o.e], stein: [0, 60, 140, 300][o.e] } }; }
function startTravel(id) { const i = travelInfo(id); if (!i.open || i.visited) return { err: 'Dahin geht es noch nicht.' }; G.travel.to = id; G.travel.done = 0; G.travel.loot = i.loot; save(); return { ok: true }; }
function travelAdd(m) {
  const t = G.travel; if (!t.to) return null; const i = travelInfo(t.to), add = m / 1000 * i.f.x; t.done += add; t.km += Math.min(add, Math.max(0, i.km - t.done + add));
  if (t.done >= i.km) { const l = t.loot || i.loot; ['holz', 'stein', 'schrott'].forEach(k => G.res[k] += l[k]); t.visited.push(t.to); t.at = t.to; t.to = null; t.done = 0; return { arrived: i.o, loot: l, unlocked: [2, 3].find(e => levelOpen(e) && G.travel.visited.filter(v => O[v].e === e - 1).length === EBENE_BRAUCHT[e] && i.o.e === e - 1) }; }
  return { add, left: i.km - t.done, o: i.o };
}
