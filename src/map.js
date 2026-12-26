// ===== Karte: ganz Deutschland, Live-Standort, 3D-Häuser im Winter nach der Apokalypse =====
// Gelände, Straßen und Schrift zeichnet MapLibre. Häuser, Bäume, Nebel, Stadt und Figur zeichnet three.js in dieselbe Karte.
const MapView = (() => {
  const $ = id => document.getElementById(id);
  let map = null, bereit = false, scene, cam, hemi, sun, r3 = null, player, base, ground, marks = [], labels = [], labelLayer, target = null, walk = null, worldOn = false, aktiv = false, folgen = true, geladen = false, fehler = false, W = 1, H = 1, pr = 1, letzteOrte = null, wartet = [];
  const FN = 256, fogData = new Uint8Array(FN * FN * 4), fogTex = new THREE.DataTexture(fogData, FN, FN, THREE.RGBAFormat); fogTex.magFilter = fogTex.minFilter = THREE.LinearFilter; let fi = 0, fj = 0, fogNeu = true;
  const FU = { fogTex: { value: fogTex }, fogB: { value: new THREE.Vector4(0, 0, 1, 1) }, fogAll: { value: 0 }, uMist: { value: new THREE.Color() }, uMistA: { value: 0.9 } };
  const ME = { x: 0, z: 0, dreh: 0, gehen: 0 };

  // Material mit Nebel des Unbekannten, Schnee und Fassaden-Muster
  function fogMat(params, o) {
    o = o || {}; const m = new THREE.MeshLambertMaterial(params); m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, FU, { uNoise: Gfx.U.uNoise, uSnow: Gfx.U.uSnow, uNight: Gfx.U.uNight, uTime: Gfx.U.uTime });
      sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wpF = vec4(position, 1.0); vec3 wn = normal;
        #ifdef USE_INSTANCING
          wpF = instanceMatrix * wpF; wn = mat3(instanceMatrix) * wn;
        #endif
        vWP = (modelMatrix * wpF).xyz; vWN = normalize(mat3(modelMatrix) * wn);`);
      sh.fragmentShader = 'uniform sampler2D fogTex; uniform vec4 fogB; uniform float fogAll; uniform float uMistA; uniform vec3 uMist; uniform float uSnow; uniform float uNight; uniform float uTime; varying vec3 vWP; varying vec3 vWN;\n' + Gfx.NOISE + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float n1 = vn(vWP * 0.045), n2 = vn(vWP * 0.21); diffuseColor.rgb *= 0.86 + 0.28 * n2; float wlit = 0.0;
          ${o.house ? `if (abs(vWN.y) < 0.3) { float u = vWP.x * vWN.z - vWP.z * vWN.x; vec2 g = vec2(fract(u / 3.1), fract(vWP.y / 3.0)); vec2 id = floor(vec2(u / 3.1, vWP.y / 3.0)); float w = step(0.3, g.x) * step(g.x, 0.68) * step(0.32, g.y) * step(g.y, 0.76); float rr = h3(vec3(id, floor(vWP.x * 0.02) + floor(vWP.z * 0.02))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03,0.04,0.05), w * 0.85); wlit = w * step(0.965, rr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10,0.17,0.04), smoothstep(0.5, 0.8, n1 + (3.0 - vWP.y) * 0.06) * 0.7); }` : ''}
          ${o.water ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55,0.70,0.80), smoothstep(0.4, 0.7, n1 * 0.7 + uSnow * 0.4));' : `float up = smoothstep(0.35, 0.75, vWN.y); float sn = up * smoothstep(0.0, 0.3, uSnow * ${o.snow || '1.15'} - n1 * 0.45 - n2 * 0.22); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.69,0.77), sn * 0.9);`}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0,0.62,0.22) * wlit * uNight * 1.4;')
        .replace('#include <tonemapping_fragment>', `float seen = max(texture2D(fogTex, (vWP.xz - fogB.xy) / fogB.zw).r, fogAll);
          float cl = vn(vec3(vWP.x * 0.008 + uTime * 0.03, uTime * 0.02, vWP.z * 0.008)) * 0.6 + vn(vec3(vWP.x * 0.03 - uTime * 0.04, 3.0, vWP.z * 0.03)) * 0.4;
          vec2 fuv = (vWP.xz - fogB.xy) / fogB.zw; if (fogAll < 0.5 && (fuv.x < 0.0 || fuv.y < 0.0 || fuv.x > 1.0 || fuv.y > 1.0)) seen = 0.0; seen = smoothstep(0.12, 0.88, seen + (cl - 0.5) * 0.35 * (1.0 - abs(seen * 2.0 - 1.0)));
          gl_FragColor.rgb = mix(uMist * (0.72 + 0.55 * cl), gl_FragColor.rgb, max(1.0 - uMistA, 0.07) + min(uMistA, 0.93) * seen);
          #include <tonemapping_fragment>`);
    }; m.customProgramCacheKey = () => 'map' + JSON.stringify(o); return m;
  }
  function merge(geos) { let n = 0; geos.forEach(g => n += g.attributes.position.count); const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0; geos.forEach(g => { pos.set(g.attributes.position.array, o * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3); if (g.attributes.color) col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }); const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out; }
  function shapeOf(p) { const s = new THREE.Shape(); s.moveTo(p[0], -p[1]); for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], -p[i + 1]); return s; }
  function obb(p) { let best = null; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = p[j * 2] - p[i * 2], dz = p[j * 2 + 1] - p[i * 2 + 1], L = Math.hypot(dx, dz); if (L < 1) continue; const ux = dx / L, uz = dz / L; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let k = 0; k < n; k++) { const a = p[k * 2] * ux + p[k * 2 + 1] * uz, b = -p[k * 2] * uz + p[k * 2 + 1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } const A = (a1 - a0) * (b1 - b0); if (!best || A < best.A) best = { A, ux, uz, a0, a1, b0, b1 }; } return best; }
  function gableGeo(o, h, rise) { let { ux, uz, a0, a1, b0, b1 } = o; const P = (a, b, y) => [a * ux - b * uz, y, a * uz + b * ux], e = 0.5; a0 -= e; a1 += e; b0 -= e; b1 += e; const long = a1 - a0 >= b1 - b0; let q; if (long) { const m = (b0 + b1) / 2; q = [P(a0, b0, h), P(a1, b0, h), P(a1, b1, h), P(a0, b1, h), P(a0, m, h + rise), P(a1, m, h + rise)]; } else { const m = (a0 + a1) / 2; q = [P(a1, b0, h), P(a1, b1, h), P(a0, b1, h), P(a0, b0, h), P(m, b0, h + rise), P(m, b1, h + rise)]; } const [A, B2, C2, D, E, F] = q, t = [A, F, B2, A, E, F, C2, E, D, C2, F, E, A, D, E, B2, F, C2].flat(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); g.computeVertexNormals(); return g; }
  function inPoly(x, z, p) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }

  // ----- Grundkarte: eigener Stil in den Farben des Spiels -----
  function stil() {
    const f = 'openmaptiles', brei = (a, b, c, d) => ['interpolate', ['exponential', 1.7], ['zoom'], 8, a, 12, b, 15, c, 18, d], kl = (...k) => ['match', ['get', 'class'], k, true, false], name = ['coalesce', ['get', 'name:de'], ['get', 'name']], cap = { 'line-cap': 'round', 'line-join': 'round' };
    const text = (id, extra, layout, paint) => Object.assign({ id, type: 'symbol', source: 'o', metadata: { t: 1 }, layout: Object.assign({ 'text-field': name, 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-max-width': 7 }, layout), paint: Object.assign({ 'text-color': '#23343a', 'text-halo-color': 'rgba(233,238,236,.85)', 'text-halo-width': 1.6 }, paint) }, extra);
    return { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { o: { type: 'vector', url: Geo.TILEJSON } }, layers: [
      { id: 'boden', type: 'background', paint: { 'background-color': '#c3c6bb' } },
      { id: 'flur', type: 'fill', source: 'o', 'source-layer': 'landcover', filter: kl('farmland'), paint: { 'fill-color': '#c6bd9f', 'fill-opacity': 0.75 } },
      { id: 'gras', type: 'fill', source: 'o', 'source-layer': 'landcover', filter: kl('grass', 'wetland'), paint: { 'fill-color': '#aab489', 'fill-opacity': 0.8 } },
      { id: 'wald', type: 'fill', source: 'o', 'source-layer': 'landcover', filter: kl('wood'), paint: { 'fill-color': '#7d9272', 'fill-opacity': 0.9 } },
      { id: 'ort', type: 'fill', source: 'o', 'source-layer': 'landuse', filter: kl('residential', 'commercial', 'industrial', 'retail', 'suburb', 'quarter', 'neighbourhood'), paint: { 'fill-color': '#b9b3a4', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.9, 13, 0.6] } },
      { id: 'platz', type: 'fill', source: 'o', 'source-layer': 'landuse', minzoom: 12, filter: kl('pitch', 'playground', 'stadium', 'cemetery', 'track'), paint: { 'fill-color': '#a3ad7f', 'fill-opacity': 0.8 } },
      { id: 'wasser', type: 'fill', source: 'o', 'source-layer': 'water', paint: { 'fill-color': '#6d9cad' } },
      { id: 'bach', type: 'line', source: 'o', 'source-layer': 'waterway', layout: cap, paint: { 'line-color': '#6d9cad', 'line-width': brei(0.6, 1.2, 3, 9) } },
      { id: 'pfad', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 13, filter: ['all', ['==', ['geometry-type'], 'LineString'], kl('path', 'track')], layout: cap, paint: { 'line-color': '#8c7452', 'line-width': brei(0.3, 0.7, 1.8, 7), 'line-dasharray': [2.4, 1.5] } },
      { id: 'wegr', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 12, filter: ['all', ['==', ['geometry-type'], 'LineString'], kl('minor', 'service', 'busway')], layout: cap, paint: { 'line-color': '#5f5a50', 'line-width': brei(0.5, 1.1, 5, 26) } },
      { id: 'strr', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 7, filter: ['all', ['==', ['geometry-type'], 'LineString'], kl('tertiary', 'secondary', 'primary', 'trunk', 'motorway')], layout: cap, paint: { 'line-color': '#4d4a43', 'line-width': brei(1.2, 2.8, 8.5, 38) } },
      { id: 'weg', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 12, filter: ['all', ['==', ['geometry-type'], 'LineString'], kl('minor', 'service', 'busway')], layout: cap, paint: { 'line-color': '#958e80', 'line-width': brei(0.3, 0.7, 3.6, 21) } },
      { id: 'str', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 7, filter: ['all', ['==', ['geometry-type'], 'LineString'], kl('tertiary', 'secondary', 'primary')], layout: cap, paint: { 'line-color': '#a69a83', 'line-width': brei(0.7, 1.9, 6.4, 31) } },
      { id: 'bahnstr', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 5, filter: ['all', ['==', ['geometry-type'], 'LineString'], kl('motorway', 'trunk')], layout: cap, paint: { 'line-color': '#b98a4d', 'line-width': brei(1.1, 2.4, 7, 32) } },
      { id: 'bahn', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 10, filter: kl('rail'), paint: { 'line-color': '#55504a', 'line-width': brei(0.6, 1.2, 2.4, 6), 'line-dasharray': [1.4, 1] } },
      { id: 'haus', type: 'fill', source: 'o', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': '#857a69', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.4, 14.5, 0.85] } },
      { id: 'land', type: 'line', source: 'o', 'source-layer': 'boundary', maxzoom: 11, filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#5c4630', 'line-width': ['match', ['get', 'admin_level'], 2, 2, 0.9], 'line-opacity': 0.6 } },
      text('strname', { 'source-layer': 'transportation_name', minzoom: 15.2 }, { 'symbol-placement': 'line', 'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-letter-spacing': 0.03 }, { 'text-halo-width': 1.4 }),
      text('teil', { 'source-layer': 'place', minzoom: 12, maxzoom: 15.6, filter: kl('suburb', 'quarter', 'hamlet', 'isolated_dwelling', 'neighbourhood') }, { 'text-font': ['Noto Sans Regular'], 'text-size': 12 }),
      text('dorf', { 'source-layer': 'place', minzoom: 9.6, maxzoom: 15.6, filter: kl('village') }, { 'text-size': 13, 'symbol-sort-key': ['get', 'rank'] }),
      text('kstadt', { 'source-layer': 'place', minzoom: 7.4, maxzoom: 14.6, filter: kl('town') }, { 'text-size': 14.5, 'symbol-sort-key': ['get', 'rank'] }),
      text('gstadt', { 'source-layer': 'place', maxzoom: 13.5, filter: ['all', kl('city'), ['<=', ['get', 'rank'], ['step', ['zoom'], 5, 5.5, 8, 7, 20]]] }, { 'text-size': ['interpolate', ['linear'], ['zoom'], 5, 13, 11, 19], 'symbol-sort-key': ['get', 'rank'] }),
    ] };
  }

  // ----- 3D-Welt: Häuser, Bäume, Büsche und Wracks, in Stücken rund um die Bildmitte -----
  const stuecke = new Map(), bauliste = [], KN = 4; let MAT = null;
  function mats() { return MAT || (MAT = { wand: fogMat({ vertexColors: true }, { house: 1 }), dach: fogMat({ vertexColors: true, side: THREE.DoubleSide }, { snow: '1.0' }), baum: fogMat({ color: 0x4b7045 }, { snow: '1.0' }), busch: fogMat({ color: 0x66803a, flatShading: true }), wrack: fogMat({ color: 0x9a6248 }) }); }
  let baumG = null; const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);
  function inst(geo, mat, list, grp) { if (!list.length) return; const I = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((t, i) => { QQ.setFromAxisAngle(OBEN, t[3] || 0); M4.compose(P3.set(t[0], t[4] || 0, t[1]), QQ, S3.set(t[2], t[2] * (t[5] || 1), t[2])); I.setMatrixAt(i, M4); }); I.frustumCulled = false; grp.add(I); }
  const WC = [0xd3c3a0, 0xc4b494, 0xb9ab98, 0xa9614a, 0xcdbfae, 0xb7b9b0], DC = [0x8f4432, 0x7d3f33, 0x5a5f66, 0x4d5760, 0x9a5638], col = new THREE.Color();
  const paint = (g, c, top) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = top ? 1 : 0.72 + Math.min(0.28, g.attributes.position.getY(i) * 0.06); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const flaeche = p => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; };
  // Kachel einmal in Stücke aufteilen
  function zerlegen(t) {
    if (t.teile) return t.teile; const q = Geo.kachelXZ(t), T = t.teile = Array.from({ length: KN * KN }, () => ({ h: [], w: [], f: [], s: [] })), idx = (u, v) => Math.min(KN - 1, Math.floor(v * KN)) * KN + Math.min(KN - 1, Math.floor(u * KN));
    (t.building || []).forEach(f => f.g.forEach(g => { if (f.typ !== 3 || g.length < 6 || flaeche(g) <= 0) return; let u = 0, v = 0; for (let i = 0; i < g.length; i += 2) { u += g[i]; v += g[i + 1]; } u /= g.length / 2; v /= g.length / 2; if (u < 0 || v < 0 || u >= 1 || v >= 1) return; const o = []; for (let i = 0; i < g.length; i += 2) o.push(q.X(g[i]), q.Z(g[i + 1])); T[idx(u, v)].h.push({ p: o, h: f.p.render_height || 0, a: Math.abs(flaeche(o)) }); }));
    (t.landcover || []).filter(f => f.p.class === 'wood').forEach(f => f.g.forEach(g => { if (g.length < 6 || flaeche(g) <= 0) return; T.wald = T.wald || []; T.wald.push(g); }));
    (t.transportation || []).filter(f => f.typ === 2 && ['minor', 'tertiary', 'secondary', 'primary', 'track'].includes(f.p.class)).forEach(f => f.g.forEach(g => { for (let i = 0; i < g.length - 2; i += 2) { const u = g[i], v = g[i + 1]; if (u >= 0 && v >= 0 && u < 1 && v < 1) T[idx(u, v)].s.push([q.X(u), q.Z(v), q.X(g[i + 2]), q.Z(g[i + 3]), f.p.class]); } }));
    return T;
  }
  function baue(t, k) {
    const T = zerlegen(t), D = T[k], q = Geo.kachelXZ(t), m = mats(), g = new THREE.Group(), r = rng(t.x * 7919 + t.y * 104729 + k * 31), walls = [], roofs = [], b0 = basis(), fern = (x, z) => Math.hypot(x - b0.x, z - b0.z) > b0.r + 6;
    if (D.h.length > 900) D.h.sort((a, b) => b.a - a.a).length = 900;
    D.h.forEach(b => {
      if (b.p.length > 400 || !fern(b.p[0], b.p[1])) return; const o = obb(b.p), A = o && o.A, rect = o && b.a / A > 0.78 && b.a < 620, echt = b.h > 0 && b.h !== 5; let h = echt ? Math.min(60, b.h) : b.a < 45 ? 2.8 : 4.4 + r() * 2.6 + (b.a > 400 ? 2.4 : 0); const wreck = r() < 0.16; if (rect && echt) h *= 0.68; if (wreck) h *= 0.4 + r() * 0.3;
      let e; try { e = new THREE.ExtrudeGeometry(shapeOf(b.p), { depth: h, bevelEnabled: false }); if (e.index) e = e.toNonIndexed(); } catch (x) { return; } e.rotateX(-Math.PI / 2); e.computeVertexNormals(); col.set(WC[Math.floor(r() * WC.length)]); if (wreck) col.lerp(new THREE.Color(0x5b7040), 0.5); walls.push(paint(e, col)); if (rect && !wreck && h < 14) { col.set(DC[Math.floor(r() * DC.length)]); roofs.push(paint(gableGeo(o, h, Math.min(5, Math.min(o.a1 - o.a0, o.b1 - o.b0) * 0.42)), col, true)); }
    });
    if (walls.length) g.add(new THREE.Mesh(merge(walls), m.wand)); if (roofs.length) g.add(new THREE.Mesh(merge(roofs), m.dach)); walls.concat(roofs).forEach(x => x.dispose());
    if (!baumG) baumG = merge([new THREE.ConeGeometry(3.4, 6.5, 6).translate(0, 5, 0), new THREE.ConeGeometry(2.4, 5.5, 6).translate(0, 8.6, 0)].map(x => { x = x.toNonIndexed(); x.computeVertexNormals(); return x; })); if (!baue.bu) { baue.bu = new THREE.IcosahedronGeometry(1.6, 0); baue.wr = merge([new THREE.BoxGeometry(4.2, 1.0, 1.9).toNonIndexed().translate(0, 0.6, 0), new THREE.BoxGeometry(2.2, 0.8, 1.7).toNonIndexed().translate(-0.2, 1.5, 0)]); }
    const kx = k % KN, ky = Math.floor(k / KN), baum = [], busch = [], wrack = [], wald = T.wald || [];
    if (wald.length) for (let i = 0; i < 420; i++) { const u = (kx + r()) / KN, v = (ky + r()) / KN; if (wald.some(w => inPoly(u, v, w)) && fern(q.X(u), q.Z(v))) baum.push([q.X(u), q.Z(v), 0.7 + r() * 0.7, r() * 6, 0, 0.85 + r() * 0.5]); }
    D.s.forEach(s => { const L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, nx = -(s[3] - s[1]) / L, nz = (s[2] - s[0]) / L; for (let d = r() * 26; d < L; d += 24 + r() * 26) { const f = d / L, x = s[0] + (s[2] - s[0]) * f, z = s[1] + (s[3] - s[1]) * f, e = r() < 0.5 ? 1 : -1, w = 4.5 + r() * 4; if (!fern(x, z)) continue; if (r() < 0.62) busch.push([x + nx * w * e, z + nz * w * e, 0.45 + r() * 0.9, r() * 6, 0.4, 0.75]); else if (r() < 0.3) baum.push([x + nx * (w + 4) * e, z + nz * (w + 4) * e, 0.45 + r() * 0.4, r() * 6, 0, 1]); if (s[4] !== 'track' && r() < 0.05) wrack.push([x + nx * 1.5 * e, z + nz * 1.5 * e, 1, -Math.atan2(s[3] - s[1], s[2] - s[0]) + (r() - 0.5) * 0.9, 0.15]); } });
    inst(baumG, m.baum, baum.slice(0, 520), g); inst(baue.bu, m.busch, busch.slice(0, 260), g); inst(baue.wr, m.wrack, wrack.slice(0, 24), g); g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; }); g.userData.mitte = [q.X((kx + 0.5) / KN), q.Z((ky + 0.5) / KN), q.s / KN * 0.75 + 20]; return g;
  }
  const kugel = new THREE.Sphere(), kugelF = new THREE.Frustum(); let stT = 0; function stueckePflegen(now) {
    const z = map.getZoom(), an = z > 14.5; kugelF.setFromProjectionMatrix(cam.projectionMatrix); stuecke.forEach(s => { if (!s.g) return; const c = s.g.userData.mitte; kugel.center.set(c[0], 8, c[1]); kugel.radius = c[2]; s.g.visible = an && kugelF.intersectsSphere(kugel); }); if (!an) return;
    if (now - stT > 320) {
      stT = now; const c = map.getCenter(), p = Geo.zuXZ(c.lat, c.lng), r = Math.min(900, 330 + mpp() * Math.max(W, H) * 0.55), nah = new Set(); bauliste.length = 0;
      Geo.kachelnUm(p.x, p.z, r).forEach(([x, y]) => { const q = Geo.kachelXZ({ x, y }); for (let k = 0; k < KN * KN; k++) { const mx = q.X((k % KN + 0.5) / KN), mz = q.Z((Math.floor(k / KN) + 0.5) / KN), d = Math.hypot(mx - p.x, mz - p.z); if (d > r + 200) continue; const id = x + '/' + y + '/' + k; nah.add(id); if (!stuecke.has(id)) bauliste.push({ id, x, y, k, d }); } }); bauliste.sort((a, b) => a.d - b.d);
      stuecke.forEach((s, id) => { if (!nah.has(id) && stuecke.size > 40) { weg3d(s.g); stuecke.delete(id); } });
    }
    const n = bauliste.shift(); if (!n || stuecke.has(n.id)) return; const s = { g: null }; stuecke.set(n.id, s); const h = heimId(); Geo.kachel(n.x, n.y).then(t => { if (!stuecke.has(n.id) || h !== heimId()) return; if (t.fuer !== h) { t.teile = null; t.fuer = h; } s.g = baue(t, n.k); scene.add(s.g); }).catch(() => stuecke.delete(n.id));
  }
  const heimId = () => Geo.heim().lat + ',' + Geo.heim().lon;
  function weg3d(g) { if (!g) return; scene.remove(g); g.traverse(o => { if (o.geometry && o.geometry !== baumG && o.geometry !== baue.bu && o.geometry !== baue.wr) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }

  function init() {
    scene = new THREE.Scene(); cam = new THREE.Camera(); hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.6); scene.add(hemi); sun = new THREE.DirectionalLight(0xffffff, 1); scene.add(sun);
    // Boden: Schneeflecken, Nebel des Unbekannten und Nacht liegen als eine Schicht über der Grundkarte
    ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({ uNoise: Gfx.U.uNoise, uTime: Gfx.U.uTime, uNight: Gfx.U.uNight, uSnow: Gfx.U.uSnow, uNah: { value: 1 } }, FU), vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform sampler2D fogTex; uniform vec4 fogB; uniform float fogAll; uniform vec3 uMist; uniform float uMistA; uniform float uTime; uniform float uNight; uniform float uSnow; uniform float uNah; varying vec3 vWP;\n' + Gfx.NOISE + `
        void main(){ vec2 uv = (vWP.xz - fogB.xy) / fogB.zw; float seen = texture2D(fogTex, uv).r; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) seen = 0.0; seen = max(seen, fogAll);
          float cl = vn(vec3(vWP.x * 0.008 + uTime * 0.03, uTime * 0.02, vWP.z * 0.008)) * 0.6 + vn(vec3(vWP.x * 0.03 - uTime * 0.04, 3.0, vWP.z * 0.03)) * 0.4;
          seen = smoothstep(0.12, 0.88, seen + (cl - 0.5) * 0.35 * (1.0 - abs(seen * 2.0 - 1.0)));
          float n1 = vn(vWP * 0.045), n2 = vn(vWP * 0.21), sn = smoothstep(0.0, 0.3, uSnow * 0.95 - n1 * 0.55 - n2 * 0.3) * 0.62 * uNah;
          vec3 c = vec3(0.90, 0.93, 0.95); float a = sn; float na = uNight * 0.72; c = mix(c, vec3(0.035, 0.07, 0.12), na); a = a + na * (1.0 - a);
          float mi = uMistA * (1.0 - seen); c = mix(c, uMist * (1.0 + 0.7 * cl), a > 0.0 ? mi / max(mi + a * (1.0 - mi), 0.001) : 1.0); a = mi + a * (1.0 - mi); gl_FragColor = vec4(c, a); }` })); ground.renderOrder = -10; ground.frustumCulled = false; ground.position.y = 0.05; scene.add(ground);
    // Spielfigur
    player = new THREE.Group(); const b = new Gfx.Builder(); b.cyl('glatt', 0x2f8fc4, 0.9, 1.5, 2.6, 0, 1.6, 0, 10); b.ball('glatt', 0xeabf98, 0.95, 0, 5.1, 0, { fine: 1 }); b.dome('glatt', 0x5a3b22, 1.02, 0, 5.2, -0.08, { rx: -0.25 }); b.torus('glatt', 0xf0953a, 0.75, 0.32, 0, 4.2, 0, { rx: Math.PI / 2 }); b.box('glatt', 0x6d5a3c, 1.5, 1.9, 0.8, 0, 2.1, -1.2); const legs = [-0.5, 0.5].map(x => { const l = new Gfx.Builder(); l.box('glatt', 0x3a4148, 0.6, 1.8, 0.6, 0, -1.8, 0); const g = new THREE.Group(); g.add(l.bake(0)); g.position.set(x, 1.8, 0); return g; }); const body = new THREE.Group(); body.add(b.bake(0), ...legs); body.scale.setScalar(1.9); body.name = 'body'; player.add(body); player.userData.legs = legs;
    const ring = new THREE.Mesh(new THREE.RingGeometry(8, 10, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4fc3f0, transparent: true, opacity: 0.85, depthWrite: false })); ring.position.y = 0.6; ring.name = 'ring'; player.add(ring); scene.add(player);
    base = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CircleGeometry(51, 48).rotateX(-Math.PI / 2), fogMat({ color: 0x8a7a55 }, { snow: '0.85' })); base.add(disc); scene.add(base);
    labelLayer = $('maplabels'); loadFog(); Lauf.on(standort);
  }
  // Handys werfen die Grafik im Hintergrund manchmal weg: Karte an derselben Stelle neu aufbauen, statt alles neu zu laden
  let verlust = [], verlUhr = 0;
  function neustart(blick) {
    fehler = false; if (map) { try { map.remove(); } catch (e) { } map = null; bereit = geladen = false; r3 = null; stuecke.forEach(s => weg3d(s.g)); stuecke.clear(); bauliste.length = 0; MAT = null; }
    starten(); if (map && blick) map.jumpTo(blick); fogNeu = true; panel();
  }
  function verloren() {
    if (!map) return; const jetzt = Date.now(), c = map.getCenter(), blick = { center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }, alt = map; verlust = verlust.filter(t => jetzt - t < 60000).concat(jetzt);
    clearTimeout(verlUhr); const los = () => { if (map !== alt) return; if (document.hidden || !aktiv) { verlUhr = setTimeout(los, 700); return; } if (verlust.length > 3) { fehler = true; panel(); return; } neustart(blick); }; verlUhr = setTimeout(los, 900);
  }
  // Die Karte selbst erst laden, wenn sie gebraucht wird
  function starten() {
    if (map || !window.maplibregl) return; const p = Geo.zuLL(G.map.px, G.map.pz);
    try { map = new maplibregl.Map({ container: 'ml', style: stil(), center: [p.lon, p.lat], zoom: 16.3, pitch: 52, minZoom: 4.7, maxZoom: 18.4, maxPitch: 62, maxBounds: [[2.5, 45.8], [18.5, 56.4]], attributionControl: false, fadeDuration: 150, pixelRatio: pr, dragRotate: true, antialias: G.settings.grafik === 'hoch', localIdeographFontFamily: false }); } catch (e) { fehler = true; panel(); return; }
    map.on('style.load', () => { map.addLayer({ id: 'apo', type: 'custom', renderingMode: '3d', onAdd(m, gl) { r3 = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }); r3.autoClear = false; r3.outputEncoding = THREE.sRGBEncoding; r3.toneMapping = THREE.ACESFilmicToneMapping; r3.toneMappingExposure = 1.12; }, render: zeichne3d }, 'strname'); bereit = true; wartet.splice(0).forEach(f => f()); }); map.touchZoomRotate.enable(); map.on('load', () => { geladen = true; fehler = false; panel(); }); map.getCanvas().addEventListener('webglcontextlost', verloren); map.on('error', e => { if (window.KARTENFEHLER) console.log('KARTE', e.error && e.error.message); if (!geladen && !fehler) { fehler = true; panel(); } }); map.on('click', e => click(e.point.x, e.point.y)); map.on('dragstart', () => { folgen = false; }); ['mousedown', 'touchstart', 'wheel', 'move'].forEach(k => map.on(k, () => { angefasst = performance.now(); })); map.on('zoomstart', e => { if (e.originalEvent) { zoomHand = true; } });
    map.on('idle', () => { geladen = true; if (fehler) { fehler = false; panel(); } });
  }
  let zoomHand = false; const mpp = () => map ? 78271.517 * Math.cos(map.getCenter().lat * Math.PI / 180) / 2 ** map.getZoom() : 0.6;

  // ----- three.js in MapLibre zeichnen -----
  const LM = new THREE.Matrix4(), MM = new THREE.Matrix4();
  function zeichne3d(gl, matrix) {
    if (!r3 || !aktiv) return; const h = Geo.heim(), a = maplibregl.MercatorCoordinate.fromLngLat([h.lon, h.lat], 0), s = a.meterInMercatorCoordinateUnits(); LM.set(s, 0, 0, a.x, 0, 0, s, a.y, 0, s, 0, 0, 0, 0, 0, 1);
    cam.projectionMatrix.copy(MM.fromArray(matrix).multiply(LM)); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); r3.resetState(); r3.render(scene, cam);
  }

  // ----- Nebel -----
  function loadFog() { Nebel.bin.clear(); fogNeu = true; const b = basis(), p = Geo.zuLL(b.x, b.z); if (G.heim) { Nebel.kreis(p.lat, p.lon, 185); const q = Geo.zuLL(G.map.px, G.map.pz); Nebel.kreis(q.lat, q.lon, 90); if (!G.map.seen.length) G.map.seen = seenPois(); } }
  function nebelBild() {
    const c = map ? map.getCenter() : (() => { const p = Geo.zuLL(G.map.px, G.map.pz); return { lat: p.lat, lng: p.lon }; })(), i = Math.floor(c.lng * Nebel.L), j = Math.floor(c.lat * Nebel.B); if (!fogNeu && Math.abs(i - fi) < 60 && Math.abs(j - fj) < 60) return; fogNeu = false; fi = i; fj = j; const i0 = i - FN / 2, j1 = j + FN / 2, n = G.map.nebel;
    for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++) { const k = (y * FN + x) * 4, rand = x < 1 || y < 1 || x > FN - 2 || y > FN - 2; fogData[k] = !rand && Nebel.feld(i0 + x, j1 - 1 - y, n) ? 255 : 0; fogData[k + 3] = 255; }
    const a = Geo.zuXZ(j1 / Nebel.B, i0 / Nebel.L), b = Geo.zuXZ((j1 - FN) / Nebel.B, (i0 + FN) / Nebel.L); FU.fogB.value.set(a.x, a.z, b.x - a.x, b.z - a.z); fogTex.needsUpdate = true;
  }
  const seenAt = (x, z) => { const p = Geo.zuLL(x, z); return Nebel.da(p.lat, p.lon); };
  function seenPois() { return G.map.orte.filter(p => seenAt(p.x, p.z)).map(p => p.n); }
  function revealedPct() { const b = basis(), p = Geo.zuLL(b.x, b.z); return Nebel.prozent(p.lat, p.lon, laufRadius()); }
  function setShowAll(v) { FU.fogAll.value = v; }
  function aufdecken(lat, lon, r) { if (Nebel.kreis(lat, lon, r)) fogNeu = true; }

  // ----- Live-Standort -----
  function standort() { if (Lauf.frisch && !walk) { const p = Geo.zuXZ(Lauf.pos.lat, Lauf.pos.lon); if (Math.hypot(p.x - G.map.px, p.z - G.map.pz) > 400) { ME.x = p.x; ME.z = p.z; if (folgen && map && aktiv) map.jumpTo({ center: [Lauf.pos.lon, Lauf.pos.lat] }); } G.map.px = p.x; G.map.pz = p.z; } laufleiste(); }
  function gelaufen(p) { aufdecken(p.lat, p.lon, 75); }
  const naehe = () => 35 + Math.min(35, Lauf.pos ? Lauf.pos.acc : 35), noetig = t => { const q = G.map.letzt, nah = q && q.tag === G.day && Date.now() - q.t < 108e5 ? Math.hypot(t.x - q.x, t.z - q.z) : 1e9; return Math.round(Math.min(250, Math.min(zumStadtplatz(t), nah) * 0.5) / 10) * 10; } /* liegt es neben dem letzten Ziel, reicht der Weg von dort */, zuFuss = () => Math.round((G.lauf || {}).m || 0);
  const hier = r => G.map.funk.map(f => ({ type: 'funk', f })).concat(G.map.fund.filter(f => !f.taken).map(f => ({ type: 'fund', f }))).filter(q => Math.hypot(q.f.x - G.map.px, q.f.z - G.map.pz) < r);
  let hT = 0, abgelehnt = 0; function pruefeZiel(now) { if (now - hT < 1200 || !Alltag.an() || !Lauf.frisch || Lauf.zustand !== 'an' || $('modal').classList.contains('open')) return; hT = now; const l = hier(naehe()); if (!l.length || now < abgelehnt) return laufleiste(); if (zuFuss() >= noetig(l[0].f)) { einsammeln(); } else laufleiste(); }
  // Gelaufene Meter und erreichte Ziele auf einmal abholen
  function einsammeln() {
    // Ohne Schrittzähler und mit längerer Lücke weiß die Web-App nicht, wie du hergekommen bist. Dann fragt sie einmal.
    const L = G.lauf || {}; if ((L.uns || 0) >= 400 && !L.ja) { UI.modal(UI.hero(icon('schritte'), 'blue') + '<h2>Zu Fuß?</h2><p class="t">Dein Handy war zwischendurch aus. Bist du die letzten ' + UI.fmt(L.uns) + ' m gelaufen?</p><button class="btn" id="fja">' + icon('haken') + 'Ja, zu Fuß</button><button class="btn sec2" id="fnein">Nein, gefahren</button>'); $('fja').onclick = () => { L.ja = true; UI.closeModal(); einsammeln(); }; $('fnein').onclick = () => { L.m = Math.max(0, L.m - L.uns); L.uns = 0; save(); UI.closeModal(); laufleiste(); }; return; }
    const m = zuFuss(), l = Lauf.frisch ? hier(naehe()).filter(q => m >= noetig(q.f)) : []; G.lauf = { m: 0, roh: 0 }; if (l.length) G.map.letzt = { x: l[0].f.x, z: l[0].f.z, t: Date.now(), tag: G.day }; if (l.length || (G.gang && Math.hypot(G.gang.x - G.map.px, G.gang.z - G.map.pz) < naehe())) { G.gang = null; if (!G.runde) Lauf.schlafen(); } if (G.runde) G.runde.funde += l.length; fertig(m, l); Alltag.chips(); laufleiste(); }
  function fertig(m, found) { G.stats.walked += m; G.today.walked += m; const neu = discover(seenPois()), mile = milestones(revealedPct()); save(); target = null; route(null); UI.walkDone(m, found, neu, mile); }

  // Anzeige unten auf der Karte: Standort an? Wie weit gelaufen?
  function laufleiste() {
    const el = $('lauf'); if (!el) return; if (!aktiv || worldOn || walk || !G.heim || (Tutorial.active && !G.echt.gps) || (!G.echt.an && !G.echt.gps)) { if (el.innerHTML) el.innerHTML = ''; el.dataset.h = ''; return; }
    const z = Lauf.zustand, m = zuFuss(), l = Lauf.frisch ? hier(naehe()) : []; let h;
    if (!G.echt.gps || z === 'gesperrt') h = '<button class="lz" id="lan">' + icon('ziel') + '<span><b>' + (z === 'gesperrt' ? 'Standort ist gesperrt' : 'Live-Standort einschalten') + '</b><small>' + (z === 'gesperrt' ? 'Tipp hier, ich zeig dir, wie es geht' : 'Dann läuft deine Figur mit dir mit') + '</small></span></button>';
    else h = '<div class="lz ' + z + '">' + icon(z === 'auto' ? 'info' : 'schritte') + '<span><b>' + (z === 'an' ? UI.fmt(m) + ' m zu Fuß' : Lauf.text) + '</b><small>' + (z === 'auto' ? 'Auto, Bus und Bahn bringen nichts' : l.length && m < noetig(l[0].f) ? 'Ziel erreicht! Lauf noch ' + UI.fmt(noetig(l[0].f) - m) + ' m, dann zählt es' : z === 'an' ? (m < 100 ? 'ab 100 m gibt es Stein' : 'Hol dir deinen Stein ab') : 'Deine Meter: ' + UI.fmt(m)) + '</small></span>' + (m >= 100 ? '<button id="lhol">Abholen</button>' : '') + '</div>';
    if (el.dataset.h === h) return; el.dataset.h = h; el.innerHTML = h; if ($('lan')) $('lan').onclick = () => Lauf.zustand === 'gesperrt' ? Ort.hilfe() : (folgen = true, Lauf.erlauben()); if ($('lhol')) $('lhol').onclick = einsammeln;
  }

  // ----- Linie zum Ziel -----
  function route(t) {
    const tun = () => { const q = map.getSource('ziel'), d = { type: 'FeatureCollection', features: t ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[G.map.px, G.map.pz], [t.x, t.z]].map(p => { const l = Geo.zuLL(p[0], p[1]); return [l.lon, l.lat]; }) } }] : [] }; if (q) return q.setData(d); if (!t) return; map.addSource('ziel', { type: 'geojson', data: d }); map.addLayer({ id: 'ziel', type: 'line', source: 'ziel', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#f0953a', 'line-width': 5, 'line-dasharray': [0.1, 1.9] } }, 'strname'); };
    if (bereit) tun(); else if (t) wartet.push(tun);
  }
  const strecke = (a, b, c, d) => Math.round(Math.hypot(c - a, d - b) * 1.3 / 10) * 10; // echte Wege sind etwa 30 % länger als die Luftlinie
  function select(t) {
    if (walk) return; const wechsel = Alltag.an() && G.gang && ['funk', 'fund'].includes(t.kind) && !(G.gang.kind === t.kind && G.gang.id === t.id); target = t; t.luft = Math.round(Math.hypot(t.x - G.map.px, t.z - G.map.pz)); t.m = strecke(G.map.px, G.map.pz, t.x, t.z); route(t); folgen = false; if (wechsel) Alltag.Weg.wechsel(t); UI.targetCard(t);
    const tun = () => { const a = Geo.zuLL(Math.min(G.map.px, t.x), Math.max(G.map.pz, t.z)), b = Geo.zuLL(Math.max(G.map.px, t.x), Math.min(G.map.pz, t.z)), breit = W >= 900; map.fitBounds([[a.lon, a.lat], [b.lon, b.lat]], { padding: breit ? { left: 80, right: 480, top: 110, bottom: 110 } : { left: 50, right: 50, top: 120, bottom: Math.round(H * 0.52) }, maxZoom: 16.6, minZoom: 9, pitch: 46, duration: 700 }); }; if (bereit) tun(); else wartet.push(tun);
  }
  function deselect() { target = null; if (!walk && bereit) { if (G.gang) route(G.gang); else route(null); } }
  function go() { if (!target || walk) return; if (Alltag.an()) return Alltag.Weg.los(target); simuliert(target); }
  // Nur im Probier-Modus: Die Figur läuft von selbst
  function simuliert(t) { UI.closeSheet(); target = null; walk = { x0: G.map.px, z0: G.map.pz, x1: t.x, z1: t.z, len: Math.max(1, t.m || 1), k: 0, dauer: 7, name: t.name }; route(t); folgen = true; ziehe(16.4); UI.walkHud(true, walk.len, t.name); laufleiste(); }
  function stopWalk() { if (walk) finishWalk(); }
  function finishWalk() { const m = Math.round(walk.len * walk.k); walk = null; UI.walkHud(false); fertig(m, hier(45)); }

  // ----- Markierungen -----
  function refresh() {
    if (!scene) return; marks.forEach(m => scene.remove(m)); marks = []; labels.forEach(l => l.el.remove()); labels = [];
    const beam = (c, h, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.2, h, 14, 1, true).translate(0, h / 2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, h: { value: h } }, vertexShader: 'varying float y; uniform float h; void main(){ y = position.y / h; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying float y; uniform vec3 c; void main(){ gl_FragColor = vec4(c, pow(1.0 - y, 1.6) * 0.75); }' })); return m; };
    const pulse = c => { const m = new THREE.Mesh(new THREE.RingGeometry(9, 12, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false })); m.position.y = 0.8; m.userData.pulse = true; return m; };
    G.map.funk.forEach(f => { const g = new THREE.Group(); g.add(beam(0xff4a36, 130, 3), pulse(0xff5a48)); g.position.set(f.x, 0, f.z); g.userData = { t: { kind: 'funk', id: f.id, f, x: f.x, z: f.z, name: f.poi } }; scene.add(g); marks.push(g); const left = f.until - G.day; label(g, 34, S[f.surv].name + '<small>' + (left <= 0 ? 'nur noch heute' : 'noch ' + (left + 1) + ' Tage') + '</small>', 'funk'); });
    G.map.fund.forEach(f => { if (f.taken) return; const g = new THREE.Group(), b = new Gfx.Builder(); Models.crate(b, 0, 0, 6, 0.4); const c = b.bake(0); c.userData.bob = true; g.add(c, beam(0xffb030, 46, 2.2)); g.position.set(f.x, 0, f.z); g.userData = { t: { kind: 'fund', id: f.id, f, x: f.x, z: f.z, name: f.poi } }; scene.add(g); marks.push(g); label(g, 18, 'Fundort', 'fund'); });
    const busy = new Set(G.map.funk.map(f => f.poi).concat(G.map.fund.filter(f => !f.taken).map(f => f.poi))); G.map.orte.forEach(p => { if (busy.has(p.n)) return; const o = new THREE.Object3D(); o.position.set(p.x, 0, p.z); o.userData = { t: { kind: 'poi', x: p.x, z: p.z, name: p.n }, poi: p }; scene.add(o); marks.push(o); label(o, p.k === 'kirche' ? 36 : 10, UI.esc(p.n), 'poi'); labels[labels.length - 1].poi = p; }); wahrzeichen();
    const B = basis(); base.position.set(B.x, 0.35, B.z); if (base.userData.mini) base.remove(base.userData.mini); const mini = City.miniature(); mini.scale.setScalar(46 / TOWN_R); base.add(mini); base.userData.mini = mini; base.visible = !!G.heim; if (G.heim) label(base, 34, 'Deine Stadt<small>' + UI.plural(residents(), 'Einwohner', 'Einwohner') + '</small>', 'basis'); label(player, 17, 'Du', 'me'); ME.x = G.map.px; ME.z = G.map.pz; World.refresh(); fogNeu = true; laufleiste();
  }
  function label(obj, y, html, cls) { const el = document.createElement('div'); el.className = 'mlabel ' + cls; el.innerHTML = html; labelLayer.appendChild(el); labels.push({ el, obj, y, cls }); }
  // Kirchen, Rathäuser und Bäder als eigene Modelle, sobald entdeckt
  let lands = []; function wahrzeichen() {
    if (letzteOrte === G.map.orte) return; letzteOrte = G.map.orte; lands.forEach(g => scene.remove(g)); lands = [];
    const C = Models.C, mk = { kirche(b) { b.box('stein', 0xb8ab92, 9, 9, 17, 0, 0, 4); b.gable('dach', C.dach2, 9, 6, 17, 0, 9, 4, { wall: 'stein', wallColor: 0xb8ab92 }); b.box('stein', 0xc2b69d, 7, 21, 7, 0, 0, -8); b.hip('dach', C.dach2, 7, 13, 7, 0, 21, -8); [0, 1].forEach(i => b.cyl('fenster', 0xfff0c8, 1.5, 1.5, 0.3, i ? 3.6 : 0, 16, i ? -8 : -11.6, 16, { rx: Math.PI / 2, ry: i ? Math.PI / 2 : 0 })); [-1, 1].forEach(s => [0, 5, 10].forEach(z => b.box('fenster', C.fenster, 0.2, 4.5, 1.5, s * 4.55, 2.5, z - 1))); },
      turm(b) { b.cyl('blech', 0x9a6a50, 10, 10, 13, 0, 0, 0, 20); b.dome('blech', 0x86503c, 10, 0, 13, 0, { sy: 0.3 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; b.box('glatt', 0x59646a, 0.6, 17, 0.6, Math.cos(a) * 11, 0, Math.sin(a) * 11); } b.torus('glatt', 0x59646a, 11, 0.3, 0, 17, 0, { rx: Math.PI / 2 }); },
      freibad(b) { b.box('beton', 0xc9c4b6, 34, 0.5, 20, 0, 0, 0); b.box('frei', 0x4fb0cc, 26, 0.3, 12, 0, 0.4, 0); b.box('glatt', 0xece7da, 1, 6, 1, 15, 0, 0); b.beam('glatt', 0xc8402f, [15, 6, 0], [6, 1, 0], 1.2); }, rathaus(b) { b.box('stein', C.stein, 17, 1, 13, 0, 0, 0); b.box('ziegel', C.ziegel, 16, 6, 12, 0, 1, 0); b.gable('dach', C.dach, 16, 7, 12, 0, 7, 0, { wallColor: C.putz }); b.box('putz', C.putz, 3, 5, 3, 0, 12, 0); b.hip('dach', C.dach2, 3, 4, 3, 0, 17, 0); b.box('fenster', C.fenster, 2.2, 3.2, 0.3, 0, 1, 6.1); [-5, 5].forEach(x => [2.5].forEach(y => b.box('fenster', C.fenster, 1.8, 2.2, 0.3, x, y, 6.1))); } };
    G.map.orte.forEach(p => { const k = mk[p.k]; if (!k || lands.length > 9) return; const b = new Gfx.Builder(); k(b); const g = b.bake(p.k === 'rathaus' ? 0.35 : 0.42); g.position.set(p.x, 0, p.z); g.userData.poi = p; scene.add(g); lands.push(g); });
  }

  // ----- Liste oben links, Knöpfe rechts -----
  function panel() {
    const el = $('mapinfo'); if (!el) return; if (worldOn) { el.innerHTML = World.panel(); World.bindPanel(el); return; } const small = W < 900, dist = p => strecke(G.map.px, G.map.pz, p.x, p.z), funk = G.map.funk.slice().sort((a, b) => a.until - b.until), fund = G.map.fund.filter(f => !f.taken).sort((a, b) => dist(a) - dist(b)), km = m => m >= 10000 ? UI.fmt(m / 1000) + ' km' : 'ca. ' + UI.fmt(m) + ' m';
    let h = fehler ? '<button class="sig" id="mneu"><span class="av">' + icon('info') + '</span><span><b>Karte lädt nicht</b><small>Kein Internet? Tipp für neuen Versuch</small></span><span></span></button>' : '';
    if (!funk.length && !G.map.orte.length && G.heim) h += '<button class="sig" id="mfunk"><span class="av">' + icon('funk') + '</span><span><b>Noch kein Signal</b><small>Tipp, um den Funk abzuhören</small></span><span></span></button>';
    h += funk.slice(0, small ? 2 : 4).map(f => { const l = f.until - G.day; return '<button class="sig" data-f="' + f.id + '"><span class="av">' + portrait(f.surv) + '</span><span><b>' + S[f.surv].name + '</b><small>' + UI.esc(f.poi) + '</small></span><span class="d">' + (l <= 0 ? 'heute' : (l + 1) + ' Tage') + '<small style="font:400 12px/1.3 Ba">' + km(dist(f)) + '</small></span></button>'; }).join('');
    if (fund.length) h += '<button class="sig" data-g="' + fund[0].id + '"><span class="av">' + icon('kiste') + '</span><span><b>' + UI.plural(fund.length, 'Fundort', 'Fundorte') + '</b><small>Nächster: ' + UI.esc(fund[0].poi) + '</small></span><span class="d"><small style="font:400 12px/1.3 Ba">' + km(dist(fund[0])) + '</small></span></button>';
    if (!small) h += '<div class="sig" style="grid-template-columns:38px 1fr"><span class="av" style="color:var(--bl)">' + icon('karte') + '</span><span><b>Umkreis zu ' + revealedPct() + ' % erkundet</b><small>' + G.map.orte.filter(p => G.map.seen.includes(p.n)).length + ' von ' + G.map.orte.length + ' Orten entdeckt</small></span></div>'; el.innerHTML = h;
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => waehle('funk', +b.dataset.f)); el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => waehle('fund', +b.dataset.g)); if ($('mneu')) $('mneu').onclick = () => { neustart(); }; if ($('mfunk')) $('mfunk').onclick = () => Ort.nachladen(true);
  }
  function waehle(kind, id) { const m = marks.find(q => q.userData.t && q.userData.t.kind === kind && q.userData.t.id === id); if (m) select(Object.assign({}, m.userData.t)); }
  function tools() { const m = $('mapui'); m.innerHTML = '<button class="w ' + (worldOn ? 'on2' : '') + '" id="mw">' + icon(worldOn ? 'karte' : 'welt') + (worldOn ? 'Karte' : 'Reise') + '</button><button id="mz1" aria-label="Näher ran">' + icon('plus') + '</button><button id="mz2" aria-label="Weiter weg">' + icon('minus') + '</button><button id="mme" aria-label="' + (worldOn ? 'Zum Trupp' : 'Zu mir') + '">' + icon('ziel') + '</button>'; const o = (i, f) => $(i).onclick = f; o('mw', () => setWorld(!worldOn)); o('mz1', () => worldOn ? World.zoom(0.62) : zoom(0.7)); o('mz2', () => worldOn ? World.zoom(1.6) : zoom(1.4)); o('mme', () => worldOn ? World.center() : center()); }
  function setWorld(v) { if (walk) return UI.toast('Erst ankommen.'); worldOn = v; UI.closeSheet(); deselect(); $('wc').classList.toggle('on', v); labelLayer.style.display = v ? 'none' : ''; $('attr').style.visibility = v ? 'hidden' : ''; tools(); panel(); laufleiste(); if (v) World.enter(); Sound.play('tap'); }
  function enter() { worldOn = false; aktiv = true; $('wc').classList.remove('on'); $('ml').classList.add('on'); $('attr').style.visibility = ''; starten(); if (map) { map.resize(); center(true); } tools(); Lauf.passe(); laufleiste(); }
  function leave() { worldOn = false; aktiv = false; $('wc').classList.remove('on'); $('ml').classList.remove('on'); if ($('lauf')) { $('lauf').innerHTML = ''; $('lauf').dataset.h = ''; } deselect(); Lauf.passe(); }

  // ----- Jedes Bild -----
  let nacht = -1, takt = 0, letztZ = 0, angefasst = 0; function frame(t, dt, w, h) {
    const da = bereit && (geladen || stuecke.size > 2); $('ml').classList.toggle('laedt', !da && !fehler); labelLayer.style.visibility = da ? '' : 'hidden'; // Schilder erst zeigen, wenn die Karte darunter da ist
   
    City.tick(t, dt); const L = City.light; if (worldOn) { World.draw(t, dt); return false; } if (!map) return false;
    hemi.color.copy(L.hemi.color); hemi.groundColor.copy(L.hemi.groundColor); hemi.intensity = L.hemi.intensity * 1.1; sun.color.copy(L.sun.color); sun.intensity = L.sun.intensity; sun.position.copy(L.sun.position); FU.uMist.value.setRGB(0.17, 0.23, 0.28).multiplyScalar(1 - L.night * 0.78);
    const z = map.getZoom(); FU.uMistA.value = Math.max(0, Math.min(0.88, (z - 11.6) / 2.6)); ground.material.uniforms.uNah.value = Math.max(0, Math.min(1, (z - 12.5) / 2)); const n = L.night > 0.5 ? 1 : 0; if (n !== nacht && bereit) { nacht = n; ['strname', 'teil', 'dorf', 'kstadt', 'gstadt'].forEach(i => { map.setPaintProperty(i, 'text-color', n ? '#e6eeee' : '#23343a'); map.setPaintProperty(i, 'text-halo-color', n ? 'rgba(12,22,30,.85)' : 'rgba(233,238,236,.85)'); }); }
    if (walk) { walk.k = Math.min(1, walk.k + dt / walk.dauer); G.map.px = walk.x0 + (walk.x1 - walk.x0) * walk.k; G.map.pz = walk.z0 + (walk.z1 - walk.z0) * walk.k; const p = Geo.zuLL(G.map.px, G.map.pz); aufdecken(p.lat, p.lon, 75); UI.walkProgress(walk.len * walk.k, walk.len); if (walk.k >= 1) { finishWalk(); } }
    // Figur gleitet zum Live-Standort
    const dx = G.map.px - ME.x, dz = G.map.pz - ME.z, d = Math.hypot(dx, dz), e = walk ? 1 : 1 - Math.pow(0.08, dt); if (d > 0.6 && !walk || walk) { const b = player.getObjectByName('body'), want = walk ? Math.atan2(walk.x1 - walk.x0, walk.z1 - walk.z0) : Math.atan2(dx, dz); let da = want - b.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); b.rotation.y += da * Math.min(1, dt * 8); } ME.x += dx * e; ME.z += dz * e; ME.gehen += ((d > 1.2 || walk ? 1 : 0) - ME.gehen) * Math.min(1, dt * 6); const sw = Math.sin(t * 11) * ME.gehen; player.userData.legs[0].rotation.x = sw * 0.7; player.userData.legs[1].rotation.x = -sw * 0.7; player.position.set(ME.x, Math.abs(sw) * 0.6, ME.z);
    if (folgen && !target && !map.isMoving() && (walk || Lauf.frisch)) { const p = Geo.zuLL(ME.x, ME.z), c = map.getCenter(); if (Math.abs(c.lat - p.lat) + Math.abs(c.lng - p.lon) > 1e-6) map.jumpTo({ center: [p.lon, p.lat] }); }
    const m = mpp(), big = Math.max(1, m / 0.55), c = map.getCenter(), cp = Geo.zuXZ(c.lat, c.lng); ground.position.x = cp.x; ground.position.z = cp.z; const gs = Math.max(9000, m * Math.max(W, H) * 5); ground.scale.set(gs, 1, gs); player.scale.setScalar(big); player.getObjectByName('ring').scale.setScalar(1 + Math.sin(t * 3) * 0.12); base.scale.setScalar(Math.max(1, m / 1.5)); base.visible = !!G.heim && z > 13; const fernS = Math.max(1, m / 0.8);
    lands.forEach(g => { g.visible = z > 14.5 && (FU.fogAll.value > 0.5 || seenAt(g.userData.poi.x, g.userData.poi.z)); }); marks.forEach(q => { q.visible = z > 10.5; q.children.forEach(o => { if (o.userData.pulse) { const k = (t * 0.7) % 1; o.scale.setScalar((1 + k * 1.8) * fernS); o.material.opacity = 0.9 * (1 - k); } else if (o.userData.bob) { o.scale.setScalar(fernS); o.rotation.y = t * 0.8; o.position.y = (1 + Math.sin(t * 2) * 0.8) * fernS; } else o.scale.setScalar(fernS); }); });
    nebelBild(); stueckePflegen(performance.now()); pruefeZiel(performance.now()); const ruhig = !walk && !map.isMoving() && d < 1 && ME.gehen < 0.05 && Math.abs(z - letztZ) < 0.001 && performance.now() - angefasst > 900; letztZ = z; if (ruhig && ++takt % 3) return false; map.triggerRepaint(); schilder(z, m, big, fernS); return false;
  }
  function schilder(z, m, big, fernS) {
    const used = [], sp = Math.sin(map.getPitch() * Math.PI / 180); labels.forEach(l => {
      const p = Geo.zuLL(l.obj.position.x, l.obj.position.z), q = map.project([p.lon, p.lat]), hoehe = l.y * (l.cls === 'me' ? big : l.cls === 'basis' ? Math.max(1, m / 1.5) : l.cls === 'poi' ? 1 : fernS) / m * sp, X = q.x, Y = q.y - hoehe; let vis = X > -40 && Y > -10 && X < W + 40 && Y < H + 30; if (vis && l.poi) vis = z > 15.1 && (FU.fogAll.value > 0.5 || seenAt(l.poi.x, l.poi.z)); if (vis && !l.poi && l.cls !== 'basis' && l.cls !== 'me') vis = z > 11.5; if (vis && l.cls === 'fund') vis = z > 13.5; if (vis && l.cls === 'basis') vis = z > 11;
      if (vis && l.poi) { if (used.some(u => Math.abs(u[0] - X) < 84 && Math.abs(u[1] - Y) < 26)) vis = false; } if (vis) used.push([X, Y]); if (l.v !== vis) { l.el.style.display = vis ? '' : 'none'; l.v = vis; } if (vis) l.el.style.transform = 'translate(-50%,-100%) translate(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px)'; });
  }
  function resize(w, h) { W = w; H = h; World.resize(w, h); if (map) map.resize(); }
  function setPR(v) { if (map && map.setPixelRatio && Math.abs(v - pr) > 0.02) { pr = v; map.setPixelRatio(v); } pr = v; }
  function ziehe(z) { const p = Geo.zuLL(G.map.px, G.map.pz), tun = () => map.easeTo({ center: [p.lon, p.lat], zoom: z || 16.3, pitch: 52, duration: 700 }); if (bereit) tun(); else if (map) wartet.push(tun); }
  function center(sofort) { folgen = true; const p = Geo.zuLL(G.map.px, G.map.pz); if (sofort && map) map.jumpTo({ center: [p.lon, p.lat], zoom: Math.max(15.8, Math.min(17, map.getZoom())), pitch: 52 }); else if (map) ziehe(); }
  function pan(dx, dy) { if (worldOn) World.pan(dx, dy); }
  function zoom(f, x, y) { if (worldOn) return World.zoom(f, x, y); if (map) map.easeTo({ zoom: map.getZoom() - Math.log2(f) * 1.6, pitch: map.getZoom() < 12 ? 0 : map.getPitch(), duration: 260 }); }
  function rotate() { }
  function click(X, Y) {
    if (worldOn) return World.click(X, Y); if (walk || Tutorial.sperrt) return; const m = mpp(), px = (x, z) => { const l = Geo.zuLL(x, z); return map.project([l.lon, l.lat]); }; let best = null, bd = 36; marks.concat(G.heim ? [base] : []).forEach(q => { const t = q === base ? { kind: 'basis' } : q.userData.t; if (t.kind === 'poi' && (map.getZoom() < 15.1 || (!seenAt(q.position.x, q.position.z) && FU.fogAll.value < 0.5))) return; const p = px(q.position.x, q.position.z); [2, 24].forEach(y => { const d = Math.hypot(p.x - X, p.y - y / m * 0.75 - Y) - (t.kind === 'basis' ? Math.min(60, 40 / m) : t.kind === 'poi' ? 0 : 12); if (d < bd) { bd = d; best = q; } }); });
    if (best === base) return UI.targetCard({ kind: 'basis', name: 'Deine Stadt' }); if (best) return select(Object.assign({}, best.userData.t)); if (UI.sheetOpen) { UI.closeSheet(); deselect(); }
  }
  function focusPoi(name) { if (worldOn) setWorld(false); const m = marks.find(q => q.userData.t && q.userData.t.name === name); if (m) select(Object.assign({}, m.userData.t)); }
  // Tutorial: Stadt und Funkspruch zusammen zeigen
  function zeig(f) { folgen = false; const b = basis(), tun = () => { const p = Geo.zuLL(Math.min(b.x, f.x), Math.max(b.z, f.z)), q = Geo.zuLL(Math.max(b.x, f.x), Math.min(b.z, f.z)); route(f); map.fitBounds([[p.lon, p.lat], [q.lon, q.lat]], { padding: { left: 60, right: 60, top: 150, bottom: Math.round(H * 0.36) }, maxZoom: 16.4, pitch: 48, duration: 1600 }); }; if (bereit) tun(); else wartet.push(tun); }
  function neuerOrt() { stuecke.forEach(s => weg3d(s.g)); stuecke.clear(); bauliste.length = 0; letzteOrte = null; loadFog(); refresh(); if (map) center(true); }
  return { init, enter, leave, refresh, frame, resize, setPR, center, pan, zoom, rotate, click, go, stopWalk, deselect, setShowAll, setWorld, revealedPct, seenPois, focusPoi, loadFog, panel, neuerOrt, zeig, gelaufen, laufleiste, einsammeln, noetig, zuFuss, starten, simuliert, get bereit() { return bereit; }, get walking() { return !!walk; }, get world() { return worldOn; }, get map() { return map; }, get stuecke() { return stuecke; }, get r3() { return r3; } };
})();
