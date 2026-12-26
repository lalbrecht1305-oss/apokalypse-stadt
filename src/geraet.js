// ===== Gerät: Was das Handy selbst misst (nur in der echten App, siehe app/bruecke.js) =====
const Geraet = (() => {
  const B = window.Bruecke || null; let w = null, stand = 0;
  async function lesen(neu) { if (!B) return null; if (!neu && w && Date.now() - stand < 20000) return w; w = await B.werte(); stand = Date.now(); return w; }
  const kilo = x => x.toLocaleString('de-DE');
  const summe = (typ, k) => (w.training || []).filter(t => typ.test(t.typ)).reduce((a, t) => a + t[k], 0);
  // Messwert für eine Aufgabe: { wert, text } oder null, wenn das Handy dazu nichts weiß
  function wert(id) {
    if (!w) return null; const T1 = w.training, weg = ids => G.today.done.filter(d => d.pruef === 'auto' && d.t !== id && ids.includes(d.t)).reduce((a, d) => a + (d.amount || 0), 0), TR = ['workout', 'verein', 'seil', 'dehnen'], geld = v => v === null || v === undefined ? null : v;
    if (id === 'schritte' && geld(w.schritte) !== null) return { wert: w.schritte, text: kilo(w.schritte) + ' Schritte heute' };
    if (id === 'laufen' && geld(w.meter) !== null) { const m = Math.max(0, w.meter - (G.today.kl || 0)); return { wert: m, text: kilo(m) + ' m zu Fuß heute' + (G.today.kl ? ', ohne den Weg von der Karte' : '') }; }
    if (id === 'treppe' && geld(w.stock) !== null) return { wert: w.stock, min: 5, text: kilo(w.stock) + ' Stockwerke heute' };
    if (id === 'schlaf' && geld(w.schlaf) !== null) return { wert: w.schlaf, min: 420, text: Math.floor(w.schlaf / 60) + ' Std. ' + w.schlaf % 60 + ' Min. geschlafen' };
    if (id === 'rad' && T1 && T1.length) { const m = summe(/cycl|bik/i, 'm'); return m ? { wert: m, text: kilo(m) + ' m Rad heute' } : null; }
    // Jede Trainingsminute zählt nur für eine Aufgabe
    if (TR.includes(id) && T1 && T1.length) { const art = { seil: /jump|rope/i, dehnen: /flex|stretch|yoga|pilates|cooldown|mind/i }[id] || /^(?!.*(walk|cycl|bik|flex|stretch|cooldown)).*$/i, m = Math.min(summe(art, 'min'), summe(/^(?!.*(walk|cycl|bik)).*$/i, 'min') - weg(TR)); return m > 0 ? { wert: m, text: kilo(m) + ' Min. Training heute' } : null; }
    if (id === 'vor23' && geld(w.schlafAb) !== null && w.schlafAb !== undefined) { const d = new Date(w.schlafAb), h = d.getHours(); return { wert: h >= 12 && h < 23 ? 1 : 0, min: 1, text: 'eingeschlafen um ' + h + ':' + String(d.getMinutes()).padStart(2, '0') + ' Uhr' }; }
    if (id === 'tiktokfrei' && w.abend !== undefined) return { wert: w.abend, max: 2, text: kilo(w.abend) + ' Min. TikTok und Co. seit 20 Uhr' };
    if (id === 'screen' && geld(w.screen) !== null) return { wert: Math.max(0.5, Math.ceil(w.screen / 30) / 2), text: Math.floor(w.screen / 60) + ' Std. ' + w.screen % 60 + ' Min. am Handy' };
    if (id === 'unlock' && w.entsperrt !== undefined) return { wert: w.entsperrt, max: 60, text: kilo(w.entsperrt) + '-mal entsperrt' };
    return null;
  }
  // Hat Health ein Training erst später gemeldet? Dann gibt es den Rest der Belohnung nach.
  async function nachtrag() {
    if (!B || !G.echt.an || !G.today.done.some(d => ['timer', 'ehrlich'].includes(d.pruef) && T[d.t] && T[d.t].pruef === 'auto' || d.t === 'dehnen' && d.pruef === 'timer')) return; await lesen(); if (!w) return;
    for (const d of G.today.done) { const x = wert(d.t), r = x && aufwerten(d, x); if (r) { UI.refreshAll(); UI.toast(r.task.name + ' ist jetzt gemessen, der Rest der Belohnung ist da: ' + UI.resTxt(r.plus)); return; } }
  }
  const nein = () => { try { return localStorage.getItem('apo-health-nein') === '1'; } catch (e) { return false; } };
  return { nachtrag, get healthNein() { return nein(); }, get healthName() { return B && B.ios ? 'Apple Health' : 'Samsung Health oder Google Fit'; }, teilen: B && B.teilen ? d => B.teilen(d) : null, links(f) { if (B && B.links) B.links(f); }, app: !!B, ios: !!(B && B.ios), android: !!(B && B.android), lesen, wert, get werte() { return w; }, get health() { return !!(B && B.health); }, gesundheit: () => B.gesundheit().then(r => { stand = 0; try { if (B.ios && !r) localStorage.setItem('apo-health-nein', '1'); } catch (e) { } return r; }), schrittErlaubnis: () => B && B.schrittErlaubnis(), melde(id, t, x, z) { if (B) B.Meldung.plane(id, t, x, z); }, meldeWeg(id) { if (B) B.Meldung.weg(id); }, sichern(t) { if (B) B.Kopie.sichern(t); }, holen: () => B ? B.Kopie.holen() : Promise.resolve(), get handy() { return B && B.android ? B.Handyzeit : null; }, _setze(x) { w = x; stand = Date.now(); }, start() { if (B) Lauf.setzeQuelle(B.quelle); } };
})();
