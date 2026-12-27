// Vorberechnetes Licht: Lichtkarte für große Flächen, Lichtgitter für alles andere, dazu der Himmel hinter den Fenstern.
import * as THREE from 'three';
import { Fn, attribute, clamp, vec3, float, uniform, texture, texture3D, uv, positionWorld, normalWorld, normalWorldGeometry, select, pow, max, dot, mix, abs, length, smoothstep } from 'three/tsl';
import { M } from './masse.js';
import { LICHT, GITTER, LICHTKARTE, WEIHE } from './stoffe.js';

export const zurSonne = new THREE.Vector3(M.sonne.x, M.sonne.y, M.sonne.z).normalize();
export const himmel = Fn(([d]) => {   // genau wie in werkzeug/licht_blender.py
  const hoch = pow(max(d.y, 0), 0.5), s = max(dot(d, vec3(...zurSonne.toArray())), 0);
  return vec3(...LICHT.zenit).mul(hoch).add(vec3(...LICHT.horizont).mul(hoch.oneMinus())).mul(LICHT.himmel).add(vec3(...LICHT.schein).mul(pow(s, 6)).mul(LICHT.scheinStaerke));
});
export async function lichtLaden() {
  const hol = async n => { const a = await fetch('licht/' + n); if (!a.ok) throw new Error('Licht fehlt: ' + n + ' (werkzeug\\licht.bat starten)'); return a; };
  const [info, uvs, karte, gitter] = await Promise.all([hol('licht.json').then(a => a.json()), ...['karte-uv.bin', 'karte.bin', 'gitter.bin'].map(n => hol(n + '.gz').then(a => new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))]);
  const k = new THREE.DataTexture(new Uint32Array(karte), info.groesse, info.groesse, THREE.RGBFormat, THREE.UnsignedInt5999Type); k.minFilter = k.magFilter = THREE.LinearFilter; k.channel = 1; k.needsUpdate = true;
  const [nx, ny, nz] = info.gitter.zahl, g = new THREE.Data3DTexture(new Uint16Array(gitter), nx, ny, nz * 6); g.format = THREE.RGBAFormat; g.type = THREE.HalfFloatType; g.minFilter = g.magFilter = THREE.LinearFilter; g.needsUpdate = true;
  return { info, uv: new Float32Array(uvs), karte: k, gitter: g };
}
const PI = Math.PI;
export const indirekt = uniform(1);
const gitterLicht = (l, n = normalWorld, vor = 0.3) => Fn(() => {
  const [nx, ny, nz] = GITTER.zahl, von = vec3(...GITTER.von), weite = vec3(...GITTER.bis.map((b, i) => b - GITTER.von[i]));
  const p = positionWorld.add(normalWorldGeometry.mul(vor)).sub(von).div(weite).clamp(0, 1).mul(vec3(nx - 1, ny - 1, nz - 1)).add(0.5).toVar();
  const lies = seite => texture3D(l.gitter, vec3(p.x.div(nx), p.y.div(ny), p.z.add(seite.mul(nz)).div(nz * 6))).level(0).rgb, q = n.mul(n);
  return lies(select(n.x.greaterThan(0), float(0), float(1))).mul(q.x).add(lies(select(n.y.greaterThan(0), float(2), float(3))).mul(q.y)).add(lies(select(n.z.greaterThan(0), float(4), float(5))).mul(q.z)).mul(PI).mul(indirekt);
})();
// Im Jahr 537 hängen die Rundschilde noch nicht. Ihr Schatten steckt aber in der Lichtkarte: dort zählt das Licht 1,6 m vor der Wand.
const schildSchatten = () => { const p = vec3(abs(positionWorld.x), positionWorld.y, abs(positionWorld.z)), nah = (x, z) => smoothstep(6.2, 4.4, length(p.sub(vec3(x, M.schild.y - 0.4, z)))); return max(nah(M.pfeiler.x0 - 0.44, 14.75), nah(9.3, 29.2)).mul(WEIHE); };
const ohneSchild = (l, c) => mix(c, max(c, gitterLicht(l, normalWorldGeometry, 1.6).mul(0.8)), schildSchatten());
const karteLicht = l => ohneSchild(l, texture(l.karte, uv(1)).rgb.mul(PI).mul(indirekt));
// Schmuck an den Wänden: so hell wie die Wand an dieser Stelle; das Gitter liefert nur, wie sich das Licht über die Rundungen verteilt
export const AN_DER_WAND = ['zier', 'leiste'];
const wandLicht = l => { const hell = c => dot(c, vec3(1 / 3)), an = attribute('wandlicht', 'vec3'), nw = attribute('wandrichtung', 'vec3'); return ohneSchild(l, an.mul(PI).mul(indirekt)).mul(clamp(hell(gitterLicht(l)).add(0.02).div(hell(gitterLicht(l, nw)).add(0.02)), 0.45, 1.5)); };
// Sucht zu jedem Schmuckteil den Punkt der Marmorwand dahinter und liest dort die Lichtkarte. Gibt zurück, wie viele Stellen ohne Wand blieben.
export function wandlichtLesen(halle, l) {
  const wand = halle.children.find(m => m.name === 'marmor').geometry, P = wand.attributes.position.array, U = wand.attributes.uv1.array, Z = 0.6, netz = new Map(), gr = l.info.groesse, bild = l.karte.image.data;
  const key = (a, b, c) => (a + 200) * 1e6 + (b + 200) * 1e3 + c + 200, zelle = v => Math.floor(v / Z), nT = P.length / 9, N = new Float32Array(nT * 3), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < nT; t++) {
    A.fromArray(P, t * 9); B.fromArray(P, t * 9 + 3).sub(A); C.fromArray(P, t * 9 + 6).sub(A); B.cross(C).normalize(); if (!(Math.abs(B.y) < 0.3)) continue; B.toArray(N, t * 3);
    const lo = [0, 1, 2].map(k => zelle(Math.min(P[t * 9 + k], P[t * 9 + 3 + k], P[t * 9 + 6 + k]) - 0.01)), hi = [0, 1, 2].map(k => zelle(Math.max(P[t * 9 + k], P[t * 9 + 3 + k], P[t * 9 + 6 + k]) + 0.01));
    for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const k = key(a, b, c); if (!netz.has(k)) netz.set(k, []); netz.get(k).push(t); }
  }
  const lies = (u, v) => { const x = Math.floor(u * gr), y = Math.floor(v * gr), s = [0, 0, 0]; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const w = bild[Math.min(gr - 1, Math.max(0, y + j)) * gr + Math.min(gr - 1, Math.max(0, x + i))], f = 2 ** ((w >>> 27) - 24) / 9; s[0] += (w & 511) * f; s[1] += (w >>> 9 & 511) * f; s[2] += (w >>> 18 & 511) * f; } return s; };
  const suche = (x, y, z, nw, tief = -0.12) => {   // nächste Wandfläche, vor der der Punkt liegt (höchstens 0,6 m)
    let best = 0.6, erg = null; const a = zelle(x), b = zelle(y), c = zelle(z), fertig = new Set();
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (let k = c - 1; k <= c + 1; k++) for (const t of netz.get(key(i, j, k)) ?? []) {
      if (fertig.has(t)) continue; fertig.add(t); const nx = N[t * 3], ny = N[t * 3 + 1], nz = N[t * 3 + 2]; if (nw && nx * nw.x + nz * nw.z < 0.6) continue;
      const q = t * 9, d = (x - P[q]) * nx + (y - P[q + 1]) * ny + (z - P[q + 2]) * nz; if (d < tief || Math.abs(d) >= best) continue;
      A.set(x - nx * d - P[q], y - ny * d - P[q + 1], z - nz * d - P[q + 2]); B.set(P[q + 3] - P[q], P[q + 4] - P[q + 1], P[q + 5] - P[q + 2]); C.set(P[q + 6] - P[q], P[q + 7] - P[q + 1], P[q + 8] - P[q + 2]);
      const bb = B.dot(B), bc = B.dot(C), cc = C.dot(C), ab = A.dot(B), ac = A.dot(C), D = bb * cc - bc * bc, v = (cc * ab - bc * ac) / D, w = (bb * ac - bc * ab) / D; if (!(v > -0.03 && w > -0.03 && v + w < 1.03)) continue;
      best = Math.abs(d); erg = { t, v, w, n: [nx, ny, nz] };
    }
    if (!erg) return null; const o = erg.t * 6, e = 1 - erg.v - erg.w; return { farbe: lies(U[o] * e + U[o + 2] * erg.v + U[o + 4] * erg.w, U[o + 1] * e + U[o + 3] * erg.v + U[o + 5] * erg.w), n: erg.n };
  };
  let ohne = 0, stellen = 0;
  for (const m of halle.children) if (AN_DER_WAND.includes(m.userData.stoff)) {
    const inst = m.isInstancedMesh, zahl = inst ? m.count : m.geometry.attributes.position.count, F = new Float32Array(zahl * 3), R = new Float32Array(zahl * 3), Q = new THREE.Matrix4(), p = new THREE.Vector3(), nw = new THREE.Vector3(), leer = []; stellen += zahl;
    for (let i = 0; i < zahl; i++) {
      let gut = []; const verdeckt = !m.name.startsWith('Ranken') && !m.name.startsWith('Br');
      if (inst) { m.getMatrixAt(i, Q); p.setFromMatrixPosition(Q); nw.setFromMatrixColumn(Q, 0).normalize().negate(); } else { p.fromBufferAttribute(m.geometry.attributes.position, i); const e = suche(p.x, p.y, p.z, null); if (e) nw.set(...e.n).setY(0).normalize(); else { leer.push(i); continue; } }
      const r = m.name.startsWith('Ranken') ? Q.getMaxScaleOnAxis() * 0.5 : 0.12, rund = verdeckt ? [[0, -0.32], [0, -0.55], [0, 0.35], [0.35, 0], [-0.35, 0], [0.8, -0.3], [-0.8, -0.3], [1.7, -0.35], [-1.7, -0.35]] : [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]];
      for (const [a, b] of rund) { const e = suche(p.x - nw.z * a, p.y + b, p.z + nw.x * a, nw, -0.3); if (e) gut.push(e); }
      if (verdeckt && gut.length) { const h = e => e.farbe[0] + e.farbe[1] + e.farbe[2]; gut = gut.sort((a, b) => h(b) - h(a)).slice(0, 2); }   // Leisten und Zähne verdecken die Wand hinter sich: die hellsten freien Stellen daneben zählen
      if (!gut.length) { leer.push(i); continue; } for (let k = 0; k < 3; k++) { F[i * 3 + k] = gut.reduce((s, e) => s + e.farbe[k], 0) / gut.length; R[i * 3 + k] = gut[0].n[k]; }
    }
    ohne += leer.length; const voll = i => R[i * 3] || R[i * 3 + 2];
    for (const i of leer) { let v = i, h = i; while (v > 0 && !voll(v)) v--; while (h < zahl - 1 && !voll(h)) h++; const q = voll(v) && (!voll(h) || i - v < h - i) ? v : h; for (let k = 0; k < 3; k++) { F[i * 3 + k] = F[q * 3 + k]; R[i * 3 + k] = R[q * 3 + k]; } }   // sonst wie der nächste Nachbar in der Reihe
    const Art = inst ? THREE.InstancedBufferAttribute : THREE.BufferAttribute; m.geometry.setAttribute('wandlicht', new Art(F, 3)); m.geometry.setAttribute('wandrichtung', new Art(R, 3));
  }
  return { ohne, stellen };
}
export function lichtAnlegen(materialien, l, karte = true) { for (const [n, m] of Object.entries(materialien)) if (!m.isMeshBasicNodeMaterial) m.lightMapNode = karte && LICHTKARTE.includes(n) ? karteLicht(l) : karte && AN_DER_WAND.includes(n) ? wandLicht(l) : gitterLicht(l); }
