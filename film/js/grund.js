// Grundlagen: Rechenhilfen, gemeinsame Regler (U), Foto-Oberflächen, Himmel und Licht.
// Maße in Metern. x = Osten (Apsis), z = Süden, y = hoch; 0 = Kirchenboden, Meer bei -30.
import * as THREE from 'three';
import { himmelAnteil, abglanz } from './sicht.js';
import { Fn, Loop, vec2, vec3, vec4, float, uniform, texture, dot, mix, smoothstep, max, min, abs, exp, pow, sqrt, atan, asin, fract, sin, floor, positionWorld, cameraPosition, normalWorldGeometry, normalWorld, screenCoordinate, interleavedGradientNoise, fog, If, step, uv, cos } from 'three/tsl';

export const { sin: s_, cos: c_, PI, hypot } = Math;
export const MEER = -30, klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { x = klemm((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const zufallsreihe = (saat = 7) => () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };
export const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export function rausch(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return misch(misch(hash(i, j), hash(i + 1, j), u), misch(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
export const fbm = (x, y) => rausch(x, y) * 0.55 + rausch(x * 2.1 + 7, y * 2.1) * 0.29 + rausch(x * 4.3, y * 4.3 + 3) * 0.16;

// ---- Regler, die die Regie in jedem Bild setzt
export const U = { zeit: uniform(0), saison: uniform(new THREE.Vector4(0, 1, 0, 0)), schnee: uniform(0), laub: uniform(1), nacht: uniform(0), dunst: uniform(0.00012), wolken: uniform(0.4), sonne: uniform(new THREE.Vector3(0.5, 0.6, 0.5)), sonnenfarbe: uniform(new THREE.Color(10, 9, 8)), umgebung: uniform(new THREE.Color(1, 1, 1)), himmelFaktor: uniform(new THREE.Color(1, 1, 1)), garten: uniform(0), brand: uniform(0), bild: uniform(0) };
export const farbe = h => { const c = new THREE.Color(h); return vec3(c.r, c.g, c.b); };

// ---- Oberflächen (Poly Haven, CC0; siehe QUELLEN.md)
export const T = {}, GROESSE = { pflaster: 3.0, holz: 1.1, kalk: 2.0, gras: 4, kies: 3, mauer: 4, quader: 4.2, blei: 4.96, pfanne: 3.2, platte: 6, kalkputz: 5 };
export let RAUSCH;
export async function texturenLaden(melde = () => {}) {
  T.mittel = await (await fetch('texturen/mittel.json')).json(); let n = 0; const auf = [];
  const hol = async (datei, srgb) => { const a = await fetch('texturen/' + datei); if (!a.ok) throw new Error('Oberfläche fehlt: ' + datei); const wie = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let bm = await createImageBitmap(await a.blob(), wie);
    if (bm.width > 1024 && matchMedia('(pointer: coarse)').matches) { const k = await createImageBitmap(bm, { ...wie, resizeWidth: bm.width / 2, resizeHeight: bm.height / 2, resizeQuality: 'high' }); bm.close(); bm = k; }   // Handy: halbe Kantenlänge, sonst reicht der Grafikspeicher nicht
    const t = new THREE.Texture(bm); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; melde(++n, auf.length); return t; };
  for (const k of Object.keys(GROESSE)) { const jpg = k === 'gras' || k === 'kies'; auf.push(hol(k + (jpg ? '.jpg' : '-f.webp'), true).then(t => T[k + 'F'] = t), hol(k + (jpg ? '_n.jpg' : '-n.webp')).then(t => T[k + 'N'] = t)); }
  auf.push(hol('zweige-f.webp', true).then(t => T.zweigF = t), hol('zweige-n.webp').then(t => T.zweigN = t));
  auf.push(hol('zweig-abstand.png').then(t => T.zweigA = t), hol('schnee-n.webp').then(t => T.schneeN = t)); await Promise.all(auf); RAUSCH = rauschbild();
}
function rauschbild(n = 512) {   // weiches, kachelbares Rauschen in vier Kanälen
  const rz = zufallsreihe(12345), d = new Uint8Array(n * n * 4);
  for (let k = 0; k < 4; k++) { const f = new Float32Array(n * n);
    for (const [g, kraft] of [[8, 0.5], [16, 0.27], [32, 0.14], [64, 0.07], [128, 0.04]]) { const w = Float32Array.from({ length: g * g }, rz);
      for (let y = 0; y < n; y++) { const fy = y * g / n, y0 = Math.floor(fy), b = fy - y0, sb = b * b * (3 - 2 * b), r0 = y0 % g * g, r1 = (y0 + 1) % g * g; for (let x = 0; x < n; x++) { const fx = x * g / n, x0 = Math.floor(fx), a = fx - x0, sa = a * a * (3 - 2 * a), x1 = (x0 + 1) % g; f[y * n + x] += kraft * ((w[r0 + x0] * (1 - sa) + w[r0 + x1] * sa) * (1 - sb) + (w[r1 + x0] * (1 - sa) + w[r1 + x1] * sa) * sb); } } }
    let lo = 1, hi = 0; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n * n; i++) d[i * 4 + k] = (f[i] - lo) / (hi - lo) * 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const rau = p => texture(RAUSCH, p);
export const zufallsPunkt = p => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));

// ---- Himmel: Streuung des Sonnenlichts in der Luft, auf dem Prozessor für jeden Sonnenstand gerechnet (kleines Bild, alle Richtungen).
// Daraus kommen auch die Farbe der Sonne, das Himmelslicht (Kugelfunktionen) und die Farbe des Dunstes. So passt alles zusammen.
const HB = 96, HH = 48, daten = new Uint16Array(HB * HH * 4), halb = THREE.DataUtils.toHalfFloat, RE = 6371e3, RA = 6451e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], BO3 = [0.65e-6, 1.88e-6, 0.085e-6], E0 = 21;
export const himmelBild = new THREE.DataTexture(daten, HB, HH, THREE.RGBAFormat, THREE.HalfFloatType); himmelBild.wrapS = THREE.RepeatWrapping; himmelBild.minFilter = himmelBild.magFilter = THREE.LinearFilter;
const NT = 64, tiefeR = new Float32Array(NT * NT), tiefeM = new Float32Array(NT * NT), tiefeO = new Float32Array(NT * NT);
{ for (let i = 0; i < NT; i++) for (let j = 0; j < NT; j++) { const h = (i / (NT - 1)) ** 2 * 80e3, mu = j / (NT - 1) * 1.3 - 0.3, r = RE + h, b = r * mu, dsc = b * b - r * r + RE * RE; let R = 0, M = 0, O = 0; const s = -b + Math.sqrt(Math.max(0, b * b - r * r + RA * RA)), n = 40;
  for (let k = 0; k < n; k++) { const t0 = (k / n) ** 2 * s, t1 = ((k + 1) / n) ** 2 * s, t = (t0 + t1) / 2, hh = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * t * mu) - RE), dt = t1 - t0; R += Math.exp(-hh / 8000) * dt; M += Math.exp(-hh / 1200) * dt; O += Math.max(0, 1 - Math.abs(hh - 25e3) / 15e3) * dt; }
  if (mu < 0 && dsc > 0) R = M = O = 1e9; tiefeR[i * NT + j] = R; tiefeM[i * NT + j] = M; tiefeO[i * NT + j] = O; } }
const lies = (h, mu, aus) => { const i = Math.sqrt(klemm(h / 80e3)) * (NT - 1), j = klemm((mu + 0.3) / 1.3) * (NT - 1), i0 = Math.min(NT - 2, i | 0), j0 = Math.min(NT - 2, j | 0), a = i - i0, b = j - j0, p = i0 * NT + j0, w0 = (1 - a) * (1 - b), w1 = (1 - a) * b, w2 = a * (1 - b), w3 = a * b; aus[0] = tiefeR[p] * w0 + tiefeR[p + 1] * w1 + tiefeR[p + NT] * w2 + tiefeR[p + NT + 1] * w3; aus[1] = tiefeM[p] * w0 + tiefeM[p + 1] * w1 + tiefeM[p + NT] * w2 + tiefeM[p + NT + 1] * w3; aus[2] = tiefeO[p] * w0 + tiefeO[p + 1] * w1 + tiefeO[p + NT] * w2 + tiefeO[p + NT + 1] * w3; };
const alt = { x: 9, y: 9, z: 9, d: -1 }, td = [0, 0, 0];
export const SH = Array.from({ length: 9 }, () => uniform(new THREE.Vector3()));
// Himmelslicht (Kugelfunktionen) auf eine Fläche mit Richtung n; ergibt die Einstrahlung
const einstrahlung = n => { const x = n.x, y = n.y, z = n.z; return SH[0].mul(0.886227).add(SH[1].mul(y).add(SH[2].mul(z)).add(SH[3].mul(x)).mul(1.023328)).add(SH[4].mul(x.mul(y)).add(SH[5].mul(y.mul(z))).add(SH[7].mul(x.mul(z))).mul(0.858086)).add(SH[6].mul(z.mul(z).mul(0.743125).sub(0.247708))).add(SH[8].mul(x.mul(x).sub(y.mul(y))).mul(0.429043)).max(0); };
export function himmelslichtAn(szene) { const da = new Set(); szene.traverse(o => { const m = o.material; if (!m || da.has(m) || !m.isMeshStandardNodeMaterial) return; da.add(m); const c = m.colorNode ?? vec3(m.color.r, m.color.g, m.color.b), n = m.himmelNormale ?? normalWorld, offen = m.ohneSicht ? float(1) : himmelAnteil(n), e = einstrahlung(n).mul(offen).add(abglanz.mul(offen.oneMinus())).mul(m.schmutz ?? 1).mul(c.rgb ?? c).div(PI).mul(m.metalness > 0.5 ? 0.3 : 1); if (m.spiegelNode) m.emissiveNode = m.spiegelNode.mul(offen); if (m.glutNode) m.emissiveNode = m.emissiveNode ? m.emissiveNode.add(m.glutNode) : m.glutNode; m.emissiveNode = m.emissiveNode ? m.emissiveNode.add(e) : e; }); }
export function himmelRechnen(S, trueb = 1) {   // S = Richtung zur Sonne; gibt true zurück, wenn neu gerechnet wurde
  if (Math.hypot(S.x - alt.x, S.y - alt.y, S.z - alt.z) < 0.006 && Math.abs(trueb - alt.d) < 0.02) return false; alt.x = S.x; alt.y = S.y; alt.z = S.z; alt.d = trueb;
  const bM = 5e-6 * trueb, g = 0.76, sh = Array.from({ length: 9 }, () => [0, 0, 0]);
  lies(80, S.y, td); const T0 = [0, 1, 2].map(k => Math.exp(-(BR[k] * td[0] + bM * 1.1 * td[1] + BO3[k] * td[2])));
  for (let j = 0; j < HH; j++) { const el = (j / (HH - 1)) ** 2 * PI / 2, y = Math.sin(el + 0.002), c = Math.cos(el), dOmega = (PI / HH * (j / (HH - 1) || 0.02)) * c * 2 * PI / HB;
    for (let i = 0; i < HB; i++) { const az = (i + 0.5) / HB * 2 * PI, x = Math.sin(az) * c, z = Math.cos(az) * c, mu = x * S.x + y * S.y + z * S.z, pR = 3 / (16 * PI) * (1 + mu * mu), pM = 3 / (8 * PI) * (1 - g * g) * (1 + mu * mu) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
      const r = RE + 80, b = r * y, s = Math.min(-b + Math.sqrt(b * b - r * r + RA * RA), 4e5), n = 14; let L0 = 0, L1 = 0, L2 = 0, oR = 0, oM = 0, oO = 0;
      for (let k = 0; k < n; k++) { const t0 = (k / n) ** 2 * s, t1 = ((k + 1) / n) ** 2 * s, t = (t0 + t1) / 2, dt = t1 - t0, rr = Math.sqrt(r * r + t * t + 2 * r * t * y), h = rr - RE, dR = Math.exp(-h / 8000) * dt, dM = Math.exp(-h / 1200) * dt; oR += dR; oM += dM; oO += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * dt; lies(h, (r * S.y + t * mu) / rr, td);
        for (let q = 0; q < 3; q++) { const v = Math.exp(-(BR[q] * (oR - dR / 2) + bM * 1.1 * (oM - dM / 2) + BO3[q] * oO)), l = Math.exp(-(BR[q] * td[0] + bM * 1.1 * td[1] + BO3[q] * td[2])), w = v * (l * (BR[q] * dR * pR + bM * dM * pM) + Math.pow(l, 0.35) * 0.05 * (BR[q] * dR + bM * dM)); if (q === 0) L0 += w; else if (q === 1) L1 += w; else L2 += w; } }
      const L = [L0 * E0, L1 * E0, L2 * E0], p = (j * HB + i) * 4; daten[p] = halb(L[0]); daten[p + 1] = halb(L[1]); daten[p + 2] = halb(L[2]); daten[p + 3] = 15360;
      const Y = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)]; for (let q = 0; q < 9; q++) for (let k = 0; k < 3; k++) sh[q][k] += L[k] * Y[q] * dOmega; } }
  himmelBild.needsUpdate = true; himmelStand.sonne = T0.map(v => v * E0); himmelStand.sh = sh; return true;
}
export const himmelStand = { sonne: [10, 9, 8], sh: null };
// Himmelslicht samt Rückstrahlung vom Boden setzen; decke = Anteil Wolken
export function umgebungSetzen(faktor, decke, boden) { const { sh, sonne } = himmelStand, hell = sh[0].map(v => v * 0.8862 * 2), c = SH, grau = (hell[0] + hell[1] + hell[2]) / 3;
  const G = [0, 1, 2].map(k => boden[k] * (sonne[k] * Math.max(0, U.sonne.value.y) * (1 - decke * 0.7) + hell[k] * 1.3) / PI), YU = [0.282095, -0.244, 0, 0, 0, 0, 0, 0, 0];   // untere Halbkugel gleichmäßig in Bodenfarbe
  for (let q = 0; q < 9; q++) { const v = [0, 1, 2].map(k => ((sh[q][k] * (1 - decke * 0.55) + (q === 0 ? grau * 0.32 * decke * 1.5 : q === 1 ? grau * 0.18 * decke * 1.5 : 0)) + G[k] * YU[q] * 2 * PI) * faktor[k]); const g = (v[0] + v[1] + v[2]) / 3; c[q].value.set(...v.map((x, k) => (x * 0.58 + g * 0.42) * [1.05, 1, 0.95][k])); } }

const nachUV = d => vec2(atan(d.x, d.z).div(2 * PI), sqrt(asin(d.y.clamp(0, 1)).div(PI / 2)).mul((HH - 1) / HH).add(0.5 / HH));
export const himmelFarbe = d => texture(himmelBild, nachUV(d)).level(0).rgb.mul(U.himmelFaktor);
// Wolken: flache Haufenwolken, in Schichten durchlaufen, von der Sonne beleuchtet
const wolkenDichte = (p, h) => { const w = p.add(U.zeit.mul(vec2(7, 3))), a = rau(w.div(15000)).level(0), b = rau(w.add(h.mul(vec2(520, -380))).div(4100).add(0.37)).level(0), c = rau(w.add(h.mul(vec2(-610, 540))).div(1300)).level(0).y, e = rau(w.add(h.mul(vec2(430, 690))).div(520)).level(0).z, form = a.x.mul(0.55).add(b.x.mul(0.33)).add(c.mul(0.13)).add(e.mul(0.05)), kuppe = smoothstep(0, 0.18, h).mul(smoothstep(1, 0.35, h)); return form.sub(float(0.86).sub(U.wolken.mul(0.52))).sub(float(1).sub(kuppe).mul(0.2)).mul(7).clamp(0, 1); };
const wolkenOrt = uniform(new THREE.Vector2());
const wolkenFarbe = Fn(([d]) => {
  const summe = vec3(0).toVar(), durch = float(1).toVar(), hoch = max(d.y, 0.012), start = float(1300).div(hoch), ende = float(2100).div(hoch), n = 40, sprung = interleavedGradientNoise(screenCoordinate).toVar(), mu = dot(d, U.sonne);
  const phase = pow(mu.mul(0.5).add(0.5), 6).mul(1.3).add(0.62), oben = himmelFarbe(vec3(0, 1, 0)).mul(2.6), unten = himmelFarbe(vec3(d.x, 0.12, d.z).normalize());
  Loop(n, ({ i }) => { const h = float(i).add(sprung).div(n), p = wolkenOrt.add(d.xz.mul(mix(start, ende, h))), q = wolkenDichte(p, h).toVar();
    If(q.greaterThan(0.01), () => { const licht = wolkenDichte(p.add(U.sonne.xz.mul(260)), h.add(0.22)).add(wolkenDichte(p.add(U.sonne.xz.mul(620)), h.add(0.5))).mul(-1.25).exp(), l = U.sonnenfarbe.mul(licht).mul(phase).mul(0.27).add(mix(unten, oben, h).mul(0.62)), a = float(1).sub(exp(q.mul(-0.22))); summe.addAssign(l.mul(a).mul(durch)); durch.mulAssign(a.oneMinus()); }); });
  const fern = smoothstep(0.015, 0.13, d.y); return vec4(summe.mul(fern), mix(1, durch, fern)); });
// Die Wolken werden in ein Rundbild gerechnet, in jedem Bild ein Streifen; das fertige Bild wird weich eingeblendet. So sind viele feine Schritte möglich.
const WB = 6144, WH = 960, STREIFEN = 32, wz = [0, 1, 2].map(() => { const r = new THREE.RenderTarget(WB, WH, { type: THREE.HalfFloatType, depthBuffer: false }); r.texture.wrapS = THREE.RepeatWrapping; r.texture.minFilter = r.texture.magFilter = THREE.LinearFilter; return r; }), wAlt = texture(wz[0].texture), wNeu = texture(wz[1].texture), wMisch = uniform(1); let wQuad = null, wSchritt = 0, wReihe = [0, 1, 2], wZeit = -99, wGleich = false;
const wolkenLesen = d => { const e = asin(d.y.clamp(0, 1)).div(PI / 2), q = vec2(atan(d.x, d.z).div(2 * PI).add(0.5), sqrt(e)), f = rau(vec2(q.x.mul(46), q.y.mul(9))).level(0).xy.sub(0.5).mul(vec2(0.0005, 0.0012)), p = q.add(f), eins = (t, x, y) => t.sample(vec2(p.x.add(x / 6144), p.y.add(y / 960).clamp(0.002, 0.998))).level(0), hol = t => eins(t, -1.3, -0.5).add(eins(t, 0.5, -1.3)).add(eins(t, 1.3, 0.5)).add(eins(t, -0.5, 1.3)).mul(0.25); const c = mix(hol(wAlt), hol(wNeu), wMisch).toVar(), a = c.w.oneMinus(), g = vec2(q.x.mul(64), q.y.mul(13)), fr = rau(g).level(0).z.mul(.6).add(rau(g.mul(2.7)).level(0).x.mul(.4)).sub(.5), a2 = smoothstep(.06, .92, a.add(fr.mul(a.mul(a.oneMinus())).mul(2.0))); return vec4(c.xyz.mul(a2.div(a.max(.02)).min(1.6)), a2.oneMinus()); };
export function wolkenRechnen(renderer, kamera, t) {
  if (!wQuad) { const m = new THREE.NodeMaterial(), a = uv().x.sub(0.5).mul(2 * PI), v = uv().y, e = v.mul(v).mul(PI / 2); m.fragmentNode = wolkenFarbe(vec3(sin(a).mul(cos(e)), sin(e), cos(a).mul(cos(e)))); m.depthTest = m.depthWrite = false; wQuad = new THREE.QuadMesh(m); }
  const alles = Math.abs(t - wZeit) > 1.5; wZeit = t; if (alles || wSchritt === 0) wolkenOrt.value.set(kamera.position.x, kamera.position.z); const ac = renderer.autoClear, rt = renderer.getRenderTarget(); renderer.autoClear = false;
  const male = (z, x0, b) => { z.scissorTest = true; z.scissor.set(x0, 0, b, WH); z.viewport.set(0, 0, WB, WH); renderer.setRenderTarget(z); wQuad.render(renderer); };
  if (alles) { male(wz[wReihe[1]], 0, WB); wSchritt = 0; wMisch.value = 1; wGleich = true; } else { male(wz[wReihe[2]], wSchritt * WB / STREIFEN, WB / STREIFEN); wMisch.value = Math.min(1, (wSchritt + 1) / STREIFEN); if (++wSchritt >= STREIFEN) { wSchritt = 0; wReihe = [wReihe[1], wReihe[2], wReihe[0]]; wMisch.value = 0; wGleich = false; } }
  wAlt.value = wz[wReihe[wGleich ? 1 : 0]].texture; wNeu.value = wz[wReihe[1]].texture; renderer.setRenderTarget(rt); renderer.autoClear = ac; }
export const himmelGanz = Fn(([d]) => { const h = himmelFarbe(d).toVar(), mu = dot(d, U.sonne), w = wolkenLesen(d).toVar(), scheibe = smoothstep(0.99994, 0.99997, mu).mul(60).add(pow(max(mu, 0), 900).mul(0.35)).add(pow(max(mu, 0), 120).mul(0.05));
  const g = d.xz.div(d.y.max(0.02).add(0.4)).mul(70), stern = step(0.982, zufallsPunkt(floor(g))).mul(smoothstep(0.16, 0.02, fract(g).sub(0.5).length())).mul(U.nacht).mul(0.05).mul(smoothstep(0.05, 0.3, d.y));
  return h.add(U.sonnenfarbe.mul(scheibe)).add(stern).mul(w.w).add(w.xyz); });
export function himmelAnlegen(szene) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }); m.colorNode = himmelGanz(positionWorld.sub(cameraPosition).normalize()); const o = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), m); o.frustumCulled = false; o.renderOrder = -10; o.name = 'himmel'; szene.add(o);
  szene.fogNode = fog(dunstFarbe(), dunstAnteil()); return o;
}
export const dunstAnteil = () => { const v = positionWorld.sub(cameraPosition), h = positionWorld.y.add(cameraPosition.y).mul(0.5).add(30).max(0); return float(1).sub(exp(pow(v.length().mul(U.dunst).mul(exp(h.mul(-0.006)).add(0.25)), 1.15).negate())); };
export const dunstFarbe = () => { const v = positionWorld.sub(cameraPosition).normalize(), mu = max(dot(v, U.sonne), 0), h = himmelFarbe(vec3(v.x, 0.05, v.z).normalize()); return mix(h, himmelFarbe(vec3(v.x, 0.5, v.z).normalize()), 0.25).mul(0.88).add(U.sonnenfarbe.mul(pow(mu, 8)).mul(0.03)); };
export const spiegelLicht = (n, rauheit = 0.3) => { const r = positionWorld.sub(cameraPosition).normalize().reflect(n); return mix(himmelFarbe(vec3(r.x, abs(r.y).add(0.02), r.z).normalize()), himmelFarbe(vec3(r.x, 0.6, r.z).normalize()), rauheit).mul(smoothstep(-0.35, 0.25, r.y).mul(0.8).add(0.2)); };
