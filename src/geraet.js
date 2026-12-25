// ===== Gerät: Was das Handy selbst misst (nur in der echten App, siehe app/bruecke.js) =====
const Geraet = (() => {
  const B = window.Bruecke || null; let w = null, stand = 0;
  async function lesen(neu) { if (!B) return null; if (!neu && w && Date.now() - stand < 20000) return w; w = await B.werte(); stand = Date.now(); return w; }
  const kilo = x => x.toLocaleString('de-DE');
  const summe = (typ, k) => (w.training || []).filter(t => typ.test(t.typ)).reduce((a, t) => a + t[k], 0);
  // Messwert für eine Aufgabe: { wert, text } oder null, wenn das Handy dazu nichts weiß
  function wert(id) {
    if (!w) return null; const T1 = w.training, geld = v => v === null || v === undefined ? null : v;
    if (id === 'schritte' && geld(w.schritte) !== null) return { wert: w.schritte, text: kilo(w.schritte) + ' Schritte heute' };
    if (id === 'laufen' && geld(w.meter) !== null) { const m = Math.max(0, w.meter - (G.today.kl || 0)); return { wert: m, text: kilo(m) + ' m zu Fuß heute' + (G.today.kl ? ', ohne den Weg von der Karte' : '') }; }
    if (id === 'treppe' && geld(w.stock) !== null) return { wert: w.stock, min: 5, text: kilo(w.stock) + ' Stockwerke heute' };
    if (id === 'schlaf' && geld(w.schlaf) !== null) return { wert: w.schlaf, min: 420, text: Math.floor(w.schlaf / 60) + ' Std. ' + w.schlaf % 60 + ' Min. geschlafen' };
    if (id === 'rad' && T1 && T1.length) { const m = summe(/cycl|bik/i, 'm'); return m ? { wert: m, text: kilo(m) + ' m Rad heute' } : null; }
    if (['verein', 'workout'].includes(id) && T1 && T1.length) { const m = summe(/^(?!.*(walk|cycl|bik)).*$/i, 'min'); return m ? { wert: m, text: kilo(m) + ' Min. Training heute' } : null; }
    if (id === 'screen' && geld(w.screen) !== null) return { wert: Math.max(0.5, Math.ceil(w.screen / 30) / 2), text: Math.floor(w.screen / 60) + ' Std. ' + w.screen % 60 + ' Min. am Handy' };
    if (id === 'unlock' && w.entsperrt !== undefined) return { wert: w.entsperrt, max: 60, text: kilo(w.entsperrt) + '-mal entsperrt' };
    return null;
  }
  return { teilen: B && B.teilen ? d => B.teilen(d) : null, links(f) { if (B && B.links) B.links(f); }, app: !!B, ios: !!(B && B.ios), android: !!(B && B.android), lesen, wert, get werte() { return w; }, get health() { return !!(B && B.health); }, gesundheit: () => B.gesundheit().then(r => { stand = 0; return r; }), schrittErlaubnis: () => B && B.schrittErlaubnis(), melde(id, t, x, z) { if (B) B.Meldung.plane(id, t, x, z); }, meldeWeg(id) { if (B) B.Meldung.weg(id); }, sichern(t) { if (B) B.Kopie.sichern(t); }, holen: () => B ? B.Kopie.holen() : Promise.resolve(), get handy() { return B && B.android ? B.Handyzeit : null; }, start() { if (B) Lauf.setzeQuelle(B.quelle); } };
})();
