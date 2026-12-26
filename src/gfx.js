// ===== Grafik-Baukasten: Texturen, Materialien (Schnee, Moos, Licht), Geometrie-Builder =====
if (THREE.ColorManagement) { THREE.ColorManagement.legacyMode = false; THREE.ColorManagement.enabled = true; }
const Gfx = (() => {
  // Gemeinsame Werte für alle Materialien
  // Rauschen kommt aus einer kleinen Textur statt aus Rechnerei pro Pixel (spart auf schwacher Grafik viel Zeit)
  const noiseTex = (() => { const n = 256, r = rng(1234), a = new Uint8Array(n * n), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) a[i] = Math.floor(r() * 256);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = a[y * n + x]; d[i + 1] = a[((y + 17) % n) * n + (x + 37) % n]; d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();
  // Weicher Schatten mit 4 statt rund 25 Abfragen pro Pixel
  { const k = 'shadowmap_pars_fragment', c = THREE.ShaderChunk[k], a = c.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), e = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
    if (a > 0 && e > a) THREE.ShaderChunk[k] = c.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
      vec2 suv = shadowCoord.xy * shadowMapSize - 0.5, sf = fract(suv); suv = (floor(suv) + 0.5) / shadowMapSize; vec2 st = 1.0 / shadowMapSize; sf = sf * sf * (3.0 - 2.0 * sf);
      shadow = mix(mix(texture2DCompare(shadowMap, suv, shadowCoord.z), texture2DCompare(shadowMap, suv + vec2(st.x, 0.0), shadowCoord.z), sf.x), mix(texture2DCompare(shadowMap, suv + vec2(0.0, st.y), shadowCoord.z), texture2DCompare(shadowMap, suv + st, shadowCoord.z), sf.x), sf.y);
      ` + c.slice(e); }
  const U = { uNoise: { value: noiseTex }, uSnow: { value: 0.6 }, uNight: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.3 } };

  // ----- Texturen (hell, werden mit der Farbe multipliziert) -----
  const texCache = {};
  // iPhones leeren gemalte Bilder manchmal, wenn die Grafik neu startet, dann wäre alles damit schwarz. Darum die Bildpunkte fest behalten und bei leerem Bild nochmal malen.
  function behalten(c) {
    try { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let voll = 0; for (let k = 3; k < d.length; k += 4 * 97) if (d[k]) voll++; if (!voll) return null; const t = new THREE.CanvasTexture(c); t.image = { data: new Uint8Array(d.buffer), width: w, height: h }; t.isDataTexture = true; return t; } catch (e) { return new THREE.CanvasTexture(c); }
  }
  function canvasTex(size, draw, repeat) {
    let c, t = null; for (let i = 0; i < 4 && !t; i++) { c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); t = behalten(c); } if (!t) t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (repeat) t.repeat.set(repeat, repeat); return t;
  }
  const g = v => { v = Math.max(0, Math.min(255, Math.round(v))); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
  function speckle(x, s, n, r, lo, hi, a) { for (let i = 0; i < n; i++) { x.globalAlpha = a; x.fillStyle = g(lo + r() * (hi - lo)); const q = 1 + r() * s / 40; x.fillRect(r() * s, r() * s, q, q); } x.globalAlpha = 1; }
  const DRAW = {
    putz(x, s, r) { x.fillStyle = g(240); x.fillRect(0, 0, s, s); speckle(x, s, 500, r, 205, 255, 0.35); for (let i = 0; i < 5; i++) { x.strokeStyle = g(165); x.globalAlpha = 0.5; x.lineWidth = 1; x.beginPath(); let a = r() * s, b = r() * s; x.moveTo(a, b); for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 24; b += r() * 16; x.lineTo(a, b); } x.stroke(); } x.globalAlpha = 1; },
    ziegel(x, s, r) { x.fillStyle = g(150); x.fillRect(0, 0, s, s); const rows = 8, h = s / rows, w = s / 4; for (let j = 0; j < rows; j++) for (let i = -1; i < 5; i++) { x.fillStyle = g(205 + r() * 50); x.fillRect(i * w + (j % 2 ? w / 2 : 0) + 1.5, j * h + 1.5, w - 3, h - 3); } speckle(x, s, 300, r, 160, 255, 0.25); },
    stein(x, s, r) { x.fillStyle = g(135); x.fillRect(0, 0, s, s); const rows = 5, h = s / rows; for (let j = 0; j < rows; j++) { let px = -r() * 30; while (px < s) { const w = s * (0.18 + r() * 0.2); x.fillStyle = g(195 + r() * 55); x.beginPath(); x.moveTo(px + 5, j * h + 2); x.lineTo(px + w - 5, j * h + 2 + r() * 3); x.lineTo(px + w - 2, j * h + h - 5); x.lineTo(px + 3, j * h + h - 2); x.fill(); px += w; } } speckle(x, s, 400, r, 140, 255, 0.25); },
    dach(x, s, r) { x.fillStyle = g(120); x.fillRect(0, 0, s, s); const rows = 6, h = s / rows, n = 6, w = s / n; for (let j = 0; j < rows; j++) for (let i = -1; i <= n; i++) { const X = i * w + (j % 2 ? w / 2 : 0), v = 190 + r() * 60; const gr = x.createLinearGradient(0, j * h, 0, j * h + h); gr.addColorStop(0, g(v - 50)); gr.addColorStop(0.6, g(v)); gr.addColorStop(1, g(v + 8)); x.fillStyle = gr; x.beginPath(); x.moveTo(X + 1, j * h); x.lineTo(X + w - 1, j * h); x.lineTo(X + w - 1, j * h + h * 0.65); x.quadraticCurveTo(X + w / 2, j * h + h * 1.12, X + 1, j * h + h * 0.65); x.fill(); } },
    holz(x, s, r) { const n = 5, w = s / n; for (let i = 0; i < n; i++) { const v = 200 + r() * 50; x.fillStyle = g(v); x.fillRect(i * w, 0, w, s); x.fillStyle = g(95); x.fillRect(i * w, 0, 1.6, s); for (let k = 0; k < 7; k++) { x.strokeStyle = g(v - 28); x.globalAlpha = 0.6; x.beginPath(); const a = i * w + r() * w; x.moveTo(a, 0); x.bezierCurveTo(a + 3, s * 0.3, a - 3, s * 0.6, a, s); x.stroke(); } x.globalAlpha = 1; } },
    beton(x, s, r) { x.fillStyle = g(232); x.fillRect(0, 0, s, s); speckle(x, s, 900, r, 185, 255, 0.3); x.strokeStyle = g(170); x.strokeRect(0, 0, s, s); for (let i = 0; i < 4; i++) { x.globalAlpha = 0.12; x.fillStyle = g(90); x.fillRect(r() * s, 0, 5 + r() * 12, s * (0.3 + r() * 0.6)); } x.globalAlpha = 1; },
    blech(x, s, r) { const n = 8, w = s / n; for (let i = 0; i < n; i++) { const gr = x.createLinearGradient(i * w, 0, i * w + w, 0); gr.addColorStop(0, g(150)); gr.addColorStop(0.45, g(250)); gr.addColorStop(1, g(165)); x.fillStyle = gr; x.fillRect(i * w, 0, w + 1, s); } for (let i = 0; i < 14; i++) { x.globalAlpha = 0.35; x.fillStyle = 'rgb(150,85,45)'; x.beginPath(); x.ellipse(r() * s, r() * s, 3 + r() * 10, 5 + r() * 20, 0, 0, 7); x.fill(); } x.globalAlpha = 1; },
  };
  const SCALE = { putz: 0.45, ziegel: 1.1, stein: 0.62, dach: 0.95, holz: 1.0, beton: 0.5, blech: 0.9 };
  function tex(k) { if (!texCache[k]) texCache[k] = canvasTex(128, (x, s) => DRAW[k](x, s, rng(k.length * 77 + k.charCodeAt(0)))); return texCache[k]; }
  function softDot() { if (!texCache.dot) texCache.dot = canvasTex(64, (x, s) => { const gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.clearRect(0, 0, s, s); x.fillStyle = gr; x.fillRect(0, 0, s, s); }); return texCache.dot; }

  // ----- Shader-Zusatz: Bodenschatten, Moos, Schnee, Fensterlicht -----
  const NOISE = `
    uniform sampler2D uNoise;
    float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); vec2 t=texture2D(uNoise,(i.xy+vec2(37.0,17.0)*i.z+f.xy+0.5)/256.0).rg; return mix(t.x,t.y,f.z); }\n`;
  function patch(m, o) {
    o = o || {};
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute float aMoss; varying float vMoss; varying vec3 vWP; varying vec3 vWN; varying float vLY; uniform float uTime; uniform float uWind;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vMoss = ${o.inst ? '0.0' : 'aMoss'}; vLY = position.y;
          #ifdef USE_INSTANCING
            vec4 wp0 = modelMatrix * instanceMatrix * vec4(position,1.0); vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #else
            vec4 wp0 = modelMatrix * vec4(position,1.0); vWN = normalize(mat3(modelMatrix) * normal);
          #endif
          vWP = wp0.xyz;
          ${o.sway ? 'float sw = max(0.0, position.y - 0.3) * (0.012 + 0.03 * uWind); transformed.x += sin(uTime * 1.6 + wp0.x * 0.7 + wp0.z) * sw; transformed.z += cos(uTime * 1.3 + wp0.z) * sw * 0.6;' : ''}`);
      sh.fragmentShader = 'uniform float uSnow; uniform float uNight; uniform float uTime; varying float vMoss; varying vec3 vWP; varying vec3 vWN; varying float vLY;\n' + NOISE + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float nz = vn(vWP * 2.3), nf = vn(vWP * 9.0);
          diffuseColor.rgb *= 0.9 + 0.2 * nz;
          ${o.noAO ? '' : 'diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(-0.05, 0.75, vLY));'}
          if (vMoss > 0.01) {
            float mm = smoothstep(0.0, 0.22, vMoss * 1.75 - 0.2 - max(0.0, vLY) * 0.24 - nz * 0.62 - nf * 0.12);
            vec3 mc = mix(vec3(0.045,0.105,0.022), vec3(0.17,0.25,0.05), nf);
            diffuseColor.rgb = mix(diffuseColor.rgb, mc, mm * 0.93);
          }
          ${o.noSnow ? '' : `float up = smoothstep(${o.snowLo || '0.42'}, ${o.snowHi || '0.72'}, vWN.y + (nz - 0.5) * 0.35);
          float sn = up * smoothstep(0.0, 0.26, uSnow * 1.3 - 0.12 - nf * 0.3 - (1.0 - nz) * 0.62);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.69,0.77), sn * 0.94);`}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          ${o.lit ? 'float fl = 0.92 + 0.08 * sin(uTime * 3.0 + vWP.x * 9.0 + vWP.z * 5.0); totalEmissiveRadiance += vColor.rgb * (0.10 + 1.7 * uNight) * fl;' : ''}
          ${o.glow ? 'totalEmissiveRadiance += vColor.rgb * (0.55 + 1.4 * uNight);' : ''}`);
    };
    m.customProgramCacheKey = () => JSON.stringify(o); return m;
  }
  const mats = {};
  function mat(kind) {
    if (mats[kind]) return mats[kind];
    let m;
    if (kind === 'glas') m = patch(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), { noAO: 1, snowLo: '0.75', snowHi: '1.0' });
    else if (kind === 'fenster') m = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { lit: 1, noSnow: 1, noAO: 1 });
    else if (kind === 'licht') m = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { glow: 1, noSnow: 1, noAO: 1 });
    else if (kind === 'blatt') m = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { sway: 1, noAO: 1, snowLo: '0.55', snowHi: '0.95' });
    else if (kind === 'glatt') m = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {});
    else if (kind === 'frei') m = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { noSnow: 1 }); // nie Schnee (Spielfeld, Fahnen)
    else m = patch(new THREE.MeshLambertMaterial({ vertexColors: true, map: tex(kind) }), {});
    return mats[kind] = m;
  }

  // ----- Builder: sammelt Teile, backt pro Material ein Netz -----
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(1, 1, 1), N3 = new THREE.Matrix3(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), nn = new THREE.Vector3(), col = new THREE.Color();
  const geoCache = {};
  function chamfer(w, h, d, b) { // Quader mit abgeschrägten Kanten
    if (b < 0.0121) { const g = new THREE.BoxGeometry(w, h, d); return tris(g); } // so schmale Kanten sieht man nicht
    const X = w / 2, Y = h / 2, Z = d / 2, x = X - b, y = Y - b, z = Z - b, t = [];
    const q = (a, b2, c, e) => t.push(...a, ...b2, ...c, ...a, ...c, ...e);
    [1, -1].forEach(s => {
      const f = (a, b2, c, e) => s > 0 ? q(a, b2, c, e) : q(e, c, b2, a);
      f([s * X, -y, z], [s * X, -y, -z], [s * X, y, -z], [s * X, y, z]);
      f([-x, s * Y, z], [x, s * Y, z], [x, s * Y, -z], [-x, s * Y, -z]);
      f([-x, -y, s * Z], [x, -y, s * Z], [x, y, s * Z], [-x, y, s * Z]);
    });
    [1, -1].forEach(a => [1, -1].forEach(c => {
      const p = a * c > 0, f = (i, j, k, l) => p ? q(i, j, k, l) : q(l, k, j, i);
      f([a * X, c * y, z], [a * X, c * y, -z], [a * x, c * Y, -z], [a * x, c * Y, z]);
      f([x, a * Y, c * z], [-x, a * Y, c * z].map((v, i) => v), [-x, a * y, c * Z], [x, a * y, c * Z]);
      f([a * x, y, c * Z], [a * x, -y, c * Z], [a * X, -y, c * z], [a * X, y, c * z]);
    }));
    [1, -1].forEach(a => [1, -1].forEach(c => [1, -1].forEach(e => {
      const A = [a * X, c * y, e * z], B2 = [a * x, c * Y, e * z], C = [a * x, c * y, e * Z];
      a * c * e > 0 ? t.push(...A, ...B2, ...C) : t.push(...C, ...B2, ...A);
    })));
    return t;
  }
  function tris(geo) { const n = geo.index ? geo.toNonIndexed() : geo; const p = n.attributes.position.array, o = []; // Dreiecke ohne Fläche (Kegelspitzen) weglassen
    for (let i = 0; i < p.length; i += 9) { va.set(p[i], p[i + 1], p[i + 2]); vb.set(p[i + 3], p[i + 4], p[i + 5]).sub(va); vc.set(p[i + 6], p[i + 7], p[i + 8]).sub(va); if (vb.cross(vc).lengthSq() > 1e-14) for (let k = 0; k < 9; k++) o.push(p[i + k]); } return o; }
  class Builder {
    constructor() { this.k = {}; this.lights = []; this.smoke = []; this.dyn = []; }
    add(kind, color, t, x, y, z, o) {
      o = o || {}; E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); Q.setFromEuler(E); S3.set(o.sx || 1, o.sy || 1, o.sz || 1); M4.compose(P3.set(x, y, z), Q, S3);
      const K = this.k[kind] = this.k[kind] || { p: [], n: [], c: [], u: [] }; col.set(color); const sc = SCALE[kind] || 1;
      for (let i = 0; i < t.length; i += 9) {
        va.set(t[i], t[i + 1], t[i + 2]); vb.set(t[i + 3], t[i + 4], t[i + 5]); vc.set(t[i + 6], t[i + 7], t[i + 8]);
        // UV aus der Lage auf der Fläche (vor dem Drehen, damit Muster mitdreht)
        nn.copy(vb).sub(va).cross(S3.copy(vc).sub(va)).normalize();
        const flat = Math.abs(nn.y) > 0.95; let tx = 1, tz = 0; if (!flat) { const l = Math.hypot(nn.x, nn.z) || 1; tx = nn.z / l; tz = -nn.x / l; }
        const bx = flat ? 0 : -nn.y * tz * 0 + (nn.y * tz * 0), sl = flat ? 1 : 1 / Math.max(0.25, Math.sqrt(1 - nn.y * nn.y));
        for (const v of [va, vb, vc]) { K.u.push((v.x * tx + v.z * tz) * sc, (flat ? v.z : v.y * sl) * sc + bx); }
        va.applyMatrix4(M4); vb.applyMatrix4(M4); vc.applyMatrix4(M4);
        nn.copy(vb).sub(va).cross(S3.copy(vc).sub(va)).normalize();
        for (const v of [va, vb, vc]) { K.p.push(v.x, v.y, v.z); K.n.push(nn.x, nn.y, nn.z); K.c.push(col.r, col.g, col.b); }
      }
      return this;
    }
    // y = Unterkante
    box(kind, color, w, h, d, x, y, z, o) {
      const b = Math.min(o && o.bev !== undefined ? o.bev : 0.035, w * 0.3, h * 0.3, d * 0.3), key = 'b' + [w, h, d, b].map(v => v.toFixed(3)).join();
      const t = geoCache[key] || (geoCache[key] = chamfer(w, h, d, b)); return this.add(kind, color, t, x, y + h / 2, z, o);
    }
    cyl(kind, color, rt, rb, h, x, y, z, seg, o) { const key = 'c' + [rt, rb, h, seg || 10].join(); const t = geoCache[key] || (geoCache[key] = tris(new THREE.CylinderGeometry(rt, rb, h, seg || 10))); return this.add(kind, color, t, x, y + h / 2, z, o); }
    ball(kind, color, r, x, y, z, o) { const key = 's' + r.toFixed(2) + (o && o.fine ? 'f' : ''); const t = geoCache[key] || (geoCache[key] = tris(new THREE.IcosahedronGeometry(r, o && o.fine ? 2 : 1))); return this.add(kind, color, t, x, y, z, o); }
    dome(kind, color, r, x, y, z, o) { const key = 'd' + r; const t = geoCache[key] || (geoCache[key] = tris(new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2))); return this.add(kind, color, t, x, y, z, o); }
    torus(kind, color, R, r, x, y, z, o) { const key = 't' + R + ',' + r; const t = geoCache[key] || (geoCache[key] = tris(new THREE.TorusGeometry(R, r, 6, 14))); return this.add(kind, color, t, x, y, z, o); }
    beam(kind, color, a, b, w) { // Balken zwischen zwei Punkten
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), hor = Math.hypot(dx, dz);
      return this.add(kind, color, chamfer(w, w, L, w * 0.15), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { ry: Math.atan2(dx, dz), rx: -Math.atan2(dy, hor) });
    }
    // Satteldach mit Überstand; First läuft entlang z (dir='z') oder x
    gable(kind, color, w, h, d, x, y, z, o) {
      o = o || {}; const ov = o.over === undefined ? 0.16 : o.over, th = 0.09, L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), len = d + ov * 2, L2 = L + ov, ry = o.ry || 0, c = Math.cos(ry), s = Math.sin(ry);
      [1, -1].forEach(sd => { const mx = sd * (w / 2 + ov * Math.cos(a)) / 2, my = (h - ov * Math.sin(a)) / 2 + th * 0.55; const t = chamfer(L2 + 0.04, th, len, 0.02); // Dachfläche
        const e = new THREE.Matrix4().makeRotationZ(-sd * a), r = []; for (let i = 0; i < t.length; i += 3) { va.set(t[i], t[i + 1], t[i + 2]).applyMatrix4(e); r.push(va.x + mx, va.y + my, va.z); } this.add(kind, color, r, x, y, z, { ry }); });
      const tri = []; [1, -1].forEach(e => { const q = e * d / 2; e > 0 ? tri.push(-w / 2, 0, q, w / 2, 0, q, 0, h, q) : tri.push(w / 2, 0, q, -w / 2, 0, q, 0, h, q); });
      this.add(o.wall || 'putz', o.wallColor || 0xd9c7a0, tri, x, y, z, { ry });
      if (!o.noRidge) this.box('glatt', o.ridge || 0x5a3428, 0.12, 0.08, len, x, y + h + 0.05, z, { ry }); return this;
    }
    hip(kind, color, w, h, d, x, y, z, o) { const ov = 0.14, W = w / 2 + ov, D = d / 2 + ov, r = Math.max(0, (d - w) / 2), t = [-W, 0, D, W, 0, D, 0, h, r, W, 0, -D, -W, 0, -D, 0, h, -r, W, 0, D, W, 0, -D, 0, h, -r, W, 0, D, 0, h, -r, 0, h, r, -W, 0, -D, -W, 0, D, 0, h, r, -W, 0, -D, 0, h, r, 0, h, -r]; return this.add(kind, color, t, x, y, z, o); }
    light(x, y, z, color, size) { this.lights.push({ x, y, z, color: color || 0xffb45a, size: size || 1.6 }); return this; }
    bake(moss) {
      const grp = new THREE.Group();
      for (const kind in this.k) {
        const K = this.k[kind], ge = new THREE.BufferGeometry();
        ge.setAttribute('position', new THREE.Float32BufferAttribute(K.p, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(K.n, 3));
        ge.setAttribute('color', new THREE.Float32BufferAttribute(K.c, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(K.u, 2));
        ge.setAttribute('aMoss', new THREE.BufferAttribute(new Float32Array(K.p.length / 3).fill(moss || 0), 1));
        const m = new THREE.Mesh(ge, mat(kind)); m.castShadow = kind !== 'glas' && kind !== 'licht'; m.receiveShadow = true; m.userData.kind = kind; grp.add(m);
      }
      grp.userData.lights = this.lights; grp.userData.smoke = this.smoke; this.dyn.forEach(d => grp.add(d)); return grp;
    }
  }
  return { U, mat, patch, Builder, canvasTex, behalten, softDot, NOISE };
})();
