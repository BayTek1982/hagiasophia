// Oberflächen aller Bauten: Fotos plus gerechnete Fugen, Putzschäden, Regenspuren, Bleibahnen, Fenstergitter, Schnee. Jeder Bauabschnitt hat eigene Regler (wie hoch gebaut, wo eingestürzt, wie weit verbrannt).
import * as THREE from 'three';
import { vec2, vec3, float, uniform, uv, texture, positionWorld, positionLocal, positionView, normalWorld, normalWorldGeometry, normalMap, cameraViewMatrix, mix, smoothstep, abs, fract, floor, max, min, step, fwidth, dot, cross, sign, pow, sqrt, select, sin, cos, length, hash, faceDirection } from 'three/tsl';
import { U, T, GROESSE, farbe, rau, zufallsPunkt, spiegelLicht, himmelFarbe } from './grund.js';

export const putz = uniform(new THREE.Vector4(0.8, 0.6, 0.5, 0)), streif = uniform(0), offen = uniform(0), rot = uniform(0), alter = uniform(0);   // Außenputz: Farbe und Anteil; Streifen der Brüder Fossati; Fenster schon verglast?; roter Putz im Schildbogen; Alter
export const reglerNeu = () => ({ p: uniform(999), vor: uniform(0), loch: uniform(new THREE.Vector2(0, 99)), brenn: uniform(0), deck: uniform(1) });
const w = positionWorld, N = normalWorldGeometry, u = uv();
export const foto = (n, p) => { const q = p.div(GROESSE[n]); return { f: texture(T[n + 'F'], q).rgb.div(vec3(...T.mittel[n])), n: texture(T[n + 'N'], q), r: texture(T[n + 'F'], q).rgb }; };
export const neig = (b, k = 1) => { const n = b.xy.mul(2).sub(1); return normalMap(vec3(b.xy, sqrt(max(float(1).sub(dot(n, n)), 0.05)).mul(0.5).add(0.5)), vec2(k, k)); };
// Neigung aus einer Höhe in Metern (für Kanten, die erst im Bild entstehen, z. B. abgeplatzter Putz)
const buckel = (N0, h) => { const px = positionView.dFdx(), py = positionView.dFdy(), r1 = cross(py, N0), r2 = cross(N0, px), det = dot(px, r1).mul(faceDirection); return abs(det).mul(N0).sub(r1.mul(h.dFdx()).add(r2.mul(h.dFdy())).mul(sign(det))).normalize(); };
const quader = (p, l, h, breit = 0.02) => { const r = floor(p.y.div(h)), x = p.x.div(l).add(fract(r.mul(0.5))).add(zufallsPunkt(vec2(r, 3.1)).mul(0.3)), a = vec2(fract(x).mul(l), fract(p.y.div(h)).mul(h)), rand = min(min(a.x, float(l).sub(a.x)), min(a.y, float(h).sub(a.y))), b = max(fwidth(p.x).add(fwidth(p.y)), breit); return { fuge: mix(1, smoothstep(b.mul(0.2), b, rand), float(breit).div(b).clamp(0, 1)), stein: zufallsPunkt(vec2(floor(x), r)) }; };
const steil = smoothstep(0.75, 0.4, abs(N.y)), laeufer = () => rau(vec2(w.x.add(w.z).mul(0.09), w.y.mul(0.011))), fleck = s => rau(select(abs(N.y).greaterThan(0.55), w.xz, vec2(w.x.add(w.z.mul(0.7)), w.y.add(w.z.mul(0.25)))).div(s));
// Was schon gebaut ist: alles unter der Bauhöhe p; "vor" neigt die Baugrenze entlang der Kirche (Osten höher als Westen), die Oberkante ist gezahnt wie eine Mauerkrone im Bau
export function maske(R) { if (!R) return null; const zk = rau(w.xz.mul(0.021).add(w.y.mul(0.002))).x, zahn = floor(zk.mul(9).sub(4)).mul(0.42).mul(smoothstep(0.75, 0.3, abs(N.y))); return w.y.greaterThan(R.p.add(w.x.mul(R.vor)).add(zahn)).and(R.p.lessThan(900)).not(); }
const brandstelle = () => smoothstep(0.25, 0.75, rau(vec2(w.x.add(w.z.mul(0.4)), w.y.add(w.z)).mul(0.009)).x.mul(0.8).add(rau(w.xz.mul(0.05)).y.mul(0.2)));
// Schnee auf allem, was nach oben zeigt
export const schneeAnteil = (extra = 0) => smoothstep(float(1.02).sub(U.schnee.mul(0.66)), float(1.16).sub(U.schnee.mul(0.66)), N.y.add(rau(w.xz.mul(0.045)).x.sub(0.5).mul(0.42)).add(rau(w.xz.mul(0.3)).y.sub(0.5).mul(0.25)).add(extra)).mul(smoothstep(0, 0.3, U.schnee));
function fertig(m, f, r, { spiegel = 0, schnee = true, R = null, innen = null } = {}) {
  let c = f, ro = float(r); if (innen) c = select(faceDirection.greaterThan(0), c, innen);
  if (schnee) { const s = schneeAnteil().toVar(); c = mix(c, vec3(0.86, 0.89, 0.94), s); ro = mix(ro, 0.85, s); if (spiegel) m.spiegelNode = spiegelLicht(normalWorld, 0.55).mul(spiegel).mul(s.oneMinus()); } else if (spiegel) m.spiegelNode = spiegelLicht(N, 0.55).mul(spiegel);
  if (R) m.maskNode = maske(R); m.colorNode = c; m.roughnessNode = ro; return m;
}
export const BAU = {
  // Backstein außen: Klosterformat mit Kalkfugen, Gerüstlöchern, Regenspuren; frisch leuchtend rot, im Alter dunkler
  A(R) { const m = new THREE.MeshStandardNodeMaterial(), z = foto('backstein', u), g = fleck(26).toVar(), k = fleck(5.5).toVar(), f2 = fleck(1.3).toVar(), l = laeufer().toVar();
    const gx = u.x.div(1.9), gy = u.y.div(1.5).add(0.3), zid = zufallsPunkt(vec2(floor(gx), floor(gy))), lw = max(fwidth(u.x).add(fwidth(u.y)), 0.01), lo = max(abs(fract(gx).sub(0.5)).mul(1.9), abs(fract(gy).sub(0.5)).mul(1.5)), loch = smoothstep(float(0.075).add(lw), float(0.075).sub(lw), lo).mul(step(0.3, zid)).mul(steil).mul(float(0.05).div(lw).clamp(0, 1));
    let c = z.r.mul(mix(vec3(1.10, 1.0, 0.95), vec3(0.84, 0.79, 0.77), alter)).mul(g.x.mul(0.5).add(0.74)).mul(k.x.mul(0.36).add(0.82)).mul(f2.y.mul(0.2).add(0.9));
    c = mix(c, c.mul(vec3(0.58, 0.56, 0.55)), smoothstep(0.52, 0.80, l.y).mul(steil).mul(alter.mul(0.55).add(0.1)));
    c = mix(c, vec3(dot(c, vec3(0.34))).mul(vec3(1.0, 0.95, 0.86)), smoothstep(0.50, 0.78, g.y.mul(0.6).add(k.z.mul(0.4))).mul(0.42).mul(alter));   // ausgeblichene, verwitterte Stellen
    c = mix(c, c.mul(0.14), loch).mul(z.n.z.mul(0.7).add(0.62)).mul(vec3(0.82, 0.79, 0.80));
    m.normalNode = neig(z.n, 1.0); m.schmutz = z.n.z.mul(0.8).add(0.5).min(1.1); return fertig(m, c, 0.9, { R, innen: vec3(0.33, 0.17, 0.12) }); },
  // Haustein: helle Quader an Portalen, Gesimsen, Maßwerk
  S(R) { const m = new THREE.MeshStandardNodeMaterial(), s = foto('quader', u), l = laeufer(), g = fleck(9), k = fleck(2.3), c = s.r.mul(vec3(0.78, 0.75, 0.70)).mul(g.x.mul(0.46).add(0.72)).mul(k.x.mul(0.24).add(0.88)).mul(mix(vec3(1), vec3(0.52, 0.485, 0.45), smoothstep(0.46, 0.82, l.x).mul(alter.mul(0.5).add(0.2)))).mul(mix(vec3(1), vec3(0.86, 0.74, 0.60), smoothstep(0.55, 0.75, g.z).mul(0.6))).mul(s.n.z.mul(0.7).add(0.6)); m.schmutz = s.n.z.mul(0.8).add(0.5).min(1.1); m.normalNode = neig(s.n, 1.1); return fertig(m, c, 0.9, { R }); },
  // Weißer Kalkputz: Blenden am Turm, Burg
  W(R) { const m = new THREE.MeshStandardNodeMaterial(), P = foto('kalkputz', u), l = laeufer(), g = fleck(9); let c = vec3(0.78, 0.75, 0.68).mul(mix(vec3(1), P.f, 0.7)).mul(g.x.mul(0.3).add(0.82)); c = mix(c, c.mul(vec3(0.55, 0.53, 0.50)), smoothstep(0.5, 0.82, l.x).mul(steil).mul(alter.mul(0.7).add(0.1))); m.normalNode = neig(P.n, 0.8); m.schmutz = P.n.z.mul(0.6).add(0.6).min(1.1); return fertig(m, c, 0.93, { R }); },
  // Innenputz: hell und ruhig
  I(R) { const m = new THREE.MeshStandardNodeMaterial(), P = foto('kalkputz', u.mul(0.7)), g = fleck(11), k = fleck(2.1), c = vec3(0.86, 0.85, 0.80).mul(mix(vec3(1), P.f, 0.16)).mul(g.x.mul(0.14).add(0.92)).mul(k.y.mul(0.08).add(0.95)); m.normalNode = neig(P.n, 0.25); return fertig(m, c, 0.95, { R, schnee: false }); },
  // Pfeiler und Rippen: warmer, gelblicher Stein
  K(R) { const m = new THREE.MeshStandardNodeMaterial(), s = foto('kalk', u.mul(2.4)), g = fleck(6), c = vec3(0.64, 0.58, 0.46).mul(s.f.mul(0.5).add(0.5)).mul(g.x.mul(0.2).add(0.88)); m.normalNode = neig(s.n, 0.6); return fertig(m, c, 0.8, { R, schnee: false }); },
  // Fußboden: Rauten aus hellem Kalkstein und rotem Marmor
  T(R) { const m = new THREE.MeshStandardNodeMaterial(), p = foto('platte', u.mul(2.1)), q = vec2(u.x.add(u.y), u.x.sub(u.y)).div(0.62), ze = floor(q), fq = abs(fract(q).sub(0.5)), wb = max(fwidth(q.x).add(fwidth(q.y)), 0.02), fuge = smoothstep(float(0.5).sub(wb), float(0.5).sub(wb.mul(0.3)), max(fq.x, fq.y)).mul(float(0.03).div(wb).clamp(0, 1)), id = zufallsPunkt(ze), rotS = step(0.5, fract(ze.x.add(ze.y).mul(0.5))), c = mix(vec3(0.58, 0.55, 0.48), vec3(0.46, 0.36, 0.30), rotS).mul(p.f.mul(0.5).add(0.5)).mul(id.mul(0.24).add(0.86)).mul(fuge.mul(0.5).oneMinus()); m.normalNode = neig(p.n, 0.35); return fertig(m, c, 0.42, { R, schnee: false }); },
  // Ziegeldach: Mönch und Nonne
  D(R) { const m = new THREE.MeshStandardNodeMaterial(), d = foto('pfanne', u), g = rau(w.xz.div(17)), k = fleck(2.7), c = d.r.mul(mix(mix(vec3(1.10, 0.92, 0.82), vec3(0.80, 0.74, 0.70), alter), vec3(0.66, 0.68, 0.64), g.x.mul(alter))).mul(k.x.mul(0.5).add(0.75)); m.normalNode = neig(d.n, 1); m.schmutz = d.n.z.mul(0.9).add(0.2); return fertig(m, c, 0.88, { R, innen: vec3(0.2, 0.12, 0.07) }); },
  // Glas: Rauten in Blei. Von außen dunkel und spiegelnd, von innen hell vom Himmel dahinter; nachts schimmert Kerzenlicht.
  F(R) { const m = new THREE.MeshStandardNodeMaterial(), q = vec2(u.x.add(u.y.mul(0.62)), u.x.sub(u.y.mul(0.62))).div(0.12), ze = floor(q), fq = abs(fract(q).sub(0.5)), id = zufallsPunkt(ze), bw = max(fwidth(q.x).add(fwidth(q.y)), 0.02), blei = smoothstep(float(0.5).sub(bw.mul(0.6).add(0.06)), float(0.5).sub(0.02), max(fq.x, fq.y)).mul(float(0.16).div(bw).clamp(0.3, 1)), eisen = smoothstep(0.035, 0.015, abs(fract(u.y.div(0.9)).sub(0.5)).mul(0.9)).mul(float(0.03).div(fwidth(u.y).max(0.001)).clamp(0, 1)), dunkel = max(blei, eisen);
    const ton = mix(vec3(0.96, 0.97, 0.94), vec3(1.0, 0.97, 0.90), fract(id.mul(7.3))).mul(id.mul(0.14).add(0.88)), bunt = step(0.975, fract(id.mul(3.7))), farbig = mix(ton, mix(vec3(0.25, 0.38, 0.85), vec3(0.85, 0.22, 0.16), step(0.5, fract(id.mul(11.1)))), bunt.mul(0.75)), drin = faceDirection.lessThan(0);
    const hf = himmelFarbe(vec3(N.x, 0.5, N.z).normalize()), hell = mix(vec3(dot(hf, vec3(0.33))), hf, 0.2).mul(0.62).add(U.sonnenfarbe.mul(max(dot(N, U.sonne), 0)).mul(0.012)).mul(farbig).mul(dunkel.oneMinus());
    m.colorNode = select(drin, vec3(0.02), mix(mix(vec3(0.030, 0.036, 0.040), vec3(0.050, 0.056, 0.055), pow(id, 2)), vec3(0.03), dunkel)); m.roughnessNode = mix(mix(0.12, 0.3, id), 0.7, dunkel);
    m.spiegelNode = select(drin, vec3(0), spiegelLicht(N.add(vec3(id.sub(0.5), fract(id.mul(7.3)).sub(0.5), fract(id.mul(3.1)).sub(0.5)).mul(0.16)).normalize(), 0.2).mul(dunkel.oneMinus()).mul(id.mul(0.16).add(0.05)));
    m.glutNode = select(drin, hell, vec3(1, 0.55, 0.2).mul(U.nacht).mul(0.35).mul(dunkel.oneMinus()).mul(id.mul(0.6).add(0.5))); m.ohneSicht = true; const M = maske(R); m.maskNode = M ? M.and(R.deck.greaterThan(0.5)) : null; return m; },
  G(R) { const m = new THREE.MeshStandardNodeMaterial({ metalness: 0.85 }); return fertig(m, vec3(0.78, 0.47, 0.13), 0.32, { spiegel: 0.3, schnee: false, R }); },
  H(R) { const m = new THREE.MeshStandardNodeMaterial(), h = foto('holz', u); return fertig(m, farbe('#7d6348').mul(h.f), 0.9, { R }); },
  E(R) { const m = new THREE.MeshStandardNodeMaterial(); return fertig(m, farbe('#3b3d3f'), 0.55, { spiegel: 0.05, R }); },
  // Kupfer mit grüner Patina (Turmknauf, Dachreiter)
  B(R) { const m = new THREE.MeshStandardNodeMaterial(), g = fleck(3), c = mix(vec3(0.20, 0.36, 0.30), vec3(0.30, 0.44, 0.37), g.x); return fertig(m, c, 0.7, { R }); },
};
const speicher = new Map();
export const stoff = (k, R) => { const id = R; let s = speicher.get(id); if (!s) speicher.set(id, s = {}); return s[k] ??= Object.assign(BAU[k](R), { side: R || k === 'D' || k === 'F' ? THREE.DoubleSide : THREE.FrontSide, name: k }); };
