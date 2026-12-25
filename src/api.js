// ===== Schnittstellen zur Außenwelt =====
// Testversion: alles nachgestellt („simuliert“). Später tauscht man hier nur die Umsetzung aus:
//   Api.setze('messung', { modus: 'echt', pruefen: async (aufgabe, menge) => ({ ok: true, menge: 3200, quelle: 'Health Connect' }) })
// Das Spiel selbst (ui.js, state.js) bleibt unverändert. Alle Verträge stehen in Schnittstellen.md.
const Api = (() => {
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const mix = (names, f, me) => { const rows = names.map((n, i) => ({ n, s: f(n, i) })); rows.push({ n: 'Du', s: me, me: true }); return rows.sort((a, b) => b.s - a.s); };
  const VERTRAG = { messung: ['pruefen'], foto: ['pruefen'], freunde: ['koppeln', 'rangliste', 'siedlung'], server: ['melden'] };
  const teile = {
    messung: { modus: 'simuliert', pruefen: async (t, menge) => { await warte(1300); return { ok: true, menge, quelle: t.via }; } },
    foto: { modus: 'simuliert', pruefen: async (t, menge) => { await warte(1700); return { ok: true, menge, sicherheit: 0.9 }; } },
    freunde: {
      modus: 'simuliert', koppeln: async () => { G.friendsLinked = true; save(); return { ok: true }; },
      rangliste(me) { const r = rng(77); return mix(FRIENDS.map(f => f.name), (n, i) => Math.round((FRIENDS[i].base + FRIENDS[i].perDay * (G.day - 1)) * (0.95 + r() * 0.1)), me); },
      siedlung(me) { const r = rng(78); return mix(SIEDLUNG.members, () => Math.round((240 + r() * 130 + (G.day - 1) * (22 + r() * 60) + (G.day - 1) ** 2 * (1.6 + r() * 2.6)) * (0.95 + r() * 0.1)), me); },
    },
    server: { modus: 'aus', melden: async () => ({ ok: false, grund: 'kein Server' }) }, // sendet später erledigte, geprüfte Aufgaben; der Server rechnet die Punkte selbst
  };
  // Echte Umsetzung einhängen; prüft, dass nichts fehlt
  function setze(name, neu) { if (!VERTRAG[name]) throw new Error('Unbekannte Schnittstelle: ' + name); const fehlt = VERTRAG[name].filter(f => typeof neu[f] !== 'function'); if (fehlt.length) throw new Error(name + ': es fehlt ' + fehlt.join(', ')); teile[name] = neu; }
  // Prüfungen laufen immer über diese Hülle: nie hängen bleiben, nie unsinnige Werte durchlassen
  async function sicher(name, t, menge) {
    try {
      const frist = teile[name].modus === 'simuliert' ? 8000 : 30000, r = await Promise.race([teile[name].pruefen(t, menge), warte(frist).then(() => ({ ok: false, grund: 'Das hat zu lange gedauert. Versuch es nochmal.' }))]);
      if (!r || !r.ok) return { ok: false, grund: (r && r.grund) || 'Das ließ sich nicht prüfen.' };
      if (t.typ === 'fest') return { ok: true, menge: 0 };
      const m = Number(r.menge); if (!Number.isFinite(m) || m < 0) return { ok: false, grund: 'Der Messwert ist ungültig.' };
      if (t.typ === 'mess' && m < t.min) return { ok: false, grund: 'Noch zu wenig: ' + Math.round(m) + ' von mindestens ' + t.min + ' ' + t.unit + '.' };
      return Object.assign({}, r, { menge: m });
    } catch (e) { return { ok: false, grund: 'Die Prüfung hat gerade nicht geklappt.' }; }
  }
  return { setze, messung: { pruefen: (t, m) => sicher('messung', t, m) }, foto: { pruefen: (t, m) => sicher('foto', t, m) }, freunde: { koppeln: () => teile.freunde.koppeln(), rangliste: me => teile.freunde.rangliste(me), siedlung: me => teile.freunde.siedlung(me) }, melden: d => teile.server.melden(d).catch(() => ({ ok: false })), get modi() { return Object.fromEntries(Object.entries(teile).map(([k, v]) => [k, v.modus])); } };
})();
