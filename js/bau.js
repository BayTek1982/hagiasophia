// Baukasten: Flächen aus einer Formel (mit sauber ausgeschnittenen Öffnungen), Wände mit Bögen, Drehkörper, Spiegeln.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const oben = new THREE.Vector3(0, 1, 0);
export const lage = (x, y, z, dreh = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(oben, dreh), new THREE.Vector3(sx, sy, sz));
const uvMeter = g => {   // Oberflächen-Koordinaten in Metern, nach der Richtung der Fläche
  const p = g.attributes.position, n = g.attributes.normal, t = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); if (b >= a && b >= c) { t[i * 2] = p.getX(i); t[i * 2 + 1] = -p.getZ(i); } else { t[i * 2] = a > c ? -p.getZ(i) : p.getX(i); t[i * 2 + 1] = p.getY(i); } }
  g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); return g;
};
const rein = g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };
export const verbinden = liste => { const g = mergeGeometries(liste.map(rein), false); if (!g) throw new Error('Zusammenfügen misslungen'); return g; };
export const kasten = (x0, x1, y0, y1, z0, z1) => uvMeter(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
export const drehkoerper = (punkte, seiten = 20) => { const g = new THREE.LatheGeometry(punkte.map(p => new THREE.Vector2(...p)), seiten); g.computeVertexNormals(); return g; };

// Ein Dreieck im (u,v)-Feld beschneiden: behalten wird, wo f > 0. Die Schnittkante wird durch Halbieren genau gesucht.
const kante = (a, b, f) => { let p = a, q = b; for (let k = 0; k < 8; k++) { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (f(m[0], m[1]) > 0) p = m; else q = m; } return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
function beschneiden(t, f, aus) {
  const d = t.map(p => f(p[0], p[1]) > 0), n = d[0] + d[1] + d[2];
  if (n === 3) { aus.push(t[0], t[1], t[2]); return; } if (n === 0) return;
  const v = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if (d[i]) v.push(a); if (d[i] !== d[(i + 1) % 3]) v.push(d[i] ? kante(a, b, f) : kante(b, a, f)); }
  for (let i = 1; i + 1 < v.length; i++) aus.push(v[0], v[i], v[i + 1]);
}
// Fläche aus einer Formel fn(u, v) -> [x, y, z]; u und v laufen über „bereich“. behalten(u, v) > 0 bleibt stehen.
// soll(x, y, z) -> Richtung, in die die Vorderseite zeigen soll (in den Raum). Blender rechnet das Licht nur für die Vorderseite.
export function schale(fn, nu, nv, behalten = null, bereich = [0, 1, 0, 1], soll = null, eigen = false) {   // eigen: Oberflächen-Koordinaten sind (u, v) selbst (bei Wänden: Strecke und Höhe in Metern)
  const [u0, u1, v0, v1] = bereich, uv = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, c = v0 + (v1 - v0) * j / nv, d = v0 + (v1 - v0) * (j + 1) / nv;
    for (const t of [[[a, c], [b, c], [b, d]], [[a, c], [b, d], [a, d]]]) { if (behalten) beschneiden(t, behalten, uv); else uv.push(...t); }
  }
  const p = new Float32Array(uv.length * 3); uv.forEach((q, i) => p.set(fn(q[0], q[1]), i * 3));
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  if (eigen) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv.flat()), 2));
  g = mergeVertices(g, 1e-4);
  if (soll && g.index.count >= 3) {   // die Fläche ist überall gleich herum: ein Dreieck in der Mitte entscheidet
    const i = g.index.array, q = g.attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let k = Math.floor(i.length / 6) * 3, n = null;
    for (let v = 0; v < i.length; v += 3) { const t = (k + v) % i.length; A.fromBufferAttribute(q, i[t]); B.fromBufferAttribute(q, i[t + 1]); C.fromBufferAttribute(q, i[t + 2]); n = B.clone().sub(A).cross(C.clone().sub(A)); if (n.length() > 1e-6) break; }
    const m = A.add(B).add(C).divideScalar(3), d = soll(m.x, m.y, m.z);
    if (n.dot(new THREE.Vector3(...d)) < 0) for (let v = 0; v < i.length; v += 3) { const t = i[v + 1]; i[v + 1] = i[v + 2]; i[v + 2] = t; }
  }
  g.computeVertexNormals(); if (eigen) { g.userData.eigen = true; return g; } return uvMeter(g);
}
// Flaches Viereck (a unten links, b unten rechts, c oben rechts, d oben links), Koordinaten in Metern ab der Mitte unten
export function viereck(a, b, c, d) {
  const g = new THREE.BufferGeometry(), w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...d]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([-w, 0, w, 0, w, h, -w, h]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); g.userData.eigen = true; return g;
}

// Wege im Grundriss: liefern zu einer Strecke s (Meter) den Punkt und die Richtung „nach hinten“ (weg vom Raum)
export const gerade = (x0, z0, x1, z1, nx, nz) => { const L = Math.hypot(x1 - x0, z1 - z0), w = s => ({ x: x0 + (x1 - x0) * s / L, z: z0 + (z1 - z0) * s / L, nx, nz }); w.L = L; return w; };
export const bogenweg = (cx, cz, r, grad0, grad1) => { const a0 = grad0 * Math.PI / 180, a1 = grad1 * Math.PI / 180, L = r * Math.abs(a1 - a0), w = s => { const a = a0 + (a1 - a0) * s / L; return { x: cx + r * Math.cos(a), z: cz + r * Math.sin(a), nx: Math.cos(a), nz: Math.sin(a) }; }; w.L = L; return w; };
// Abstand zur Öffnung: > 0 außerhalb. o = { s, w (halbe Breite), y0 (Unterkante), yk (Bogenanfang), eckig }
const ausserhalb = (o, s, y) => { const ds = Math.abs(s - o.s); return o.eckig ? Math.max(ds - o.w, o.y0 - y, y - o.yk) : y <= o.yk ? Math.max(ds - o.w, o.y0 - y) : Math.hypot(ds, y - o.yk) - o.w; };
// Wand entlang eines Weges mit Bogenöffnungen: Vorderseite, Rückseite und Laibungen. form(s, y) > 0 begrenzt den Umriss.
export function wand(weg, y0, y1, dicke, oeffnungen = [], { form = null, zelle = 0.45, rueck = true, s0 = 0, s1 = weg.L, glas = null } = {}) {   // glas: Liste, in die für jede Öffnung mit glas: 1 eine Fensterscheibe gelegt wird
  const pt = (s, y, d) => { const p = weg(s); return [p.x + p.nx * d, y, p.z + p.nz * d]; };
  const f = (s, y) => { let m = form ? form(s, y) : 1e9; for (const o of oeffnungen) m = Math.min(m, ausserhalb(o, s, y)); return m; };
  const nu = Math.max(2, Math.ceil((s1 - s0) / zelle)), nv = Math.max(2, Math.ceil((y1 - y0) / zelle)), teile = [];
  const nach = (s, vz) => { const p = weg(s); return [p.nx * vz, 0, p.nz * vz]; }, zu = (s, y, d) => { const z = pt(s, y, d); return (x, yy, zz) => [z[0] - x, z[1] - yy, z[2] - zz]; };
  for (const d of rueck ? [0, dicke] : [0]) teile.push(schale((s, y) => pt(s, y, d), nu, nv, f, [s0, s1, y0, y1], () => nach((s0 + s1) / 2, d ? 1 : -1), true));
  if (glas) for (const o of oeffnungen) if (o.glas) { const d = rueck ? dicke * 0.6 : 0.15, yo = o.eckig ? o.yk : o.yk + o.w; glas.push(viereck(pt(o.s + o.w, o.y0, d), pt(o.s - o.w, o.y0, d), pt(o.s - o.w, yo, d), pt(o.s + o.w, yo, d))); }
  for (const o of oeffnungen) {
    const mitte = zu(o.s, o.eckig ? (o.y0 + o.yk) / 2 : Math.max(o.yk, (o.y0 + o.yk) / 2), dicke / 2), str = (a, b, n = 1) => teile.push(schale((u, v) => pt(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, v * dicke), n, 1, null, [0, 1, 0, 1], mitte));
    str([o.s - o.w, o.y0], [o.s - o.w, o.yk]); str([o.s + o.w, o.y0], [o.s + o.w, o.yk]);
    if (o.eckig) str([o.s - o.w, o.yk], [o.s + o.w, o.yk]); else teile.push(schale((u, v) => pt(o.s - o.w * Math.cos(u * Math.PI), o.yk + o.w * Math.sin(u * Math.PI), v * dicke), 14, 1, null, [0, 1, 0, 1], zu(o.s, o.yk, dicke / 2)));
    if (o.y0 > y0 + 0.01) str([o.s - o.w, o.y0], [o.s + o.w, o.y0]);
  }
  return teile;
}
// Gesims oder Brüstung: Kastenprofil entlang eines Weges, von d0 bis d1 (negativ = in den Raum hinein)
export function band(weg, y, h, d0, d1, { s0 = 0, s1 = weg.L, zelle = 0.5 } = {}) {
  const pt = (s, yy, d) => { const p = weg(s); return [p.x + p.nx * d, yy, p.z + p.nz * d]; }, n = Math.max(2, Math.ceil((s1 - s0) / zelle)), b = [s0, s1, 0, 1];
  const q = weg((s0 + s1) / 2), vz = Math.sign(d1 - d0) || 1;
  return [schale((s, v) => pt(s, y, d0 + (d1 - d0) * v), n, 1, null, b, () => [0, -1, 0]), schale((s, v) => pt(s, y + h, d0 + (d1 - d0) * v), n, 1, null, b, () => [0, 1, 0]), schale((s, v) => pt(s, y + h * v, d0), n, 1, null, b, () => [-q.nx * vz, 0, -q.nz * vz]), schale((s, v) => pt(s, y + h * v, d1), n, 1, null, b, () => [q.nx * vz, 0, q.nz * vz])];
}
// Spiegeln an den Achsen; bei ungerader Spiegelung die Dreiecke umdrehen, damit vorn vorn bleibt
export function spiegel(g, sx, sz) {
  if (sx === 1 && sz === 1) return g;
  const h = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(sx, 1, sz));
  if (sx * sz < 0) { if (!h.index) h.setIndex([...Array(h.attributes.position.count).keys()]); const i = h.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } }
  return h.userData.eigen ? h : uvMeter(h);
}
export const vierfach = liste => liste.flatMap(g => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => spiegel(g, a, b)));
export const zweifach = liste => liste.flatMap(g => [spiegel(g, 1, 1), spiegel(g, -1, 1)]);   // links und rechts

export class Bau {
  constructor() { this.teile = new Map(); this.instanzen = []; }
  dazu(mat, ...g) { if (!this.teile.has(mat)) this.teile.set(mat, []); this.teile.get(mat).push(...g.flat()); }
  viele(name, mat, geo, matrizen) { this.instanzen.push({ name, mat, geo: rein(geo), matrizen }); }
  netze(materialien, karten = [], uvs = null) {   // karten: diese Materialien bekommen die Lichtkarten-Koordinaten, in dieser Reihenfolge
    const gruppe = new THREE.Group(), stoff = n => { if (!materialien[n]) throw new Error('Material fehlt: ' + n); return materialien[n]; }, ab = {}; let summe = 0;
    for (const n of karten) { ab[n] = summe; for (const g of this.teile.get(n) ?? []) summe += rein(g).index.count; }
    if (uvs && uvs.length !== summe * 2) { console.warn('Das vorberechnete Licht passt nicht mehr zum Raum (werkzeug\\licht.bat neu starten). Bis dahin nur grobes Licht.'); uvs = null; }
    gruppe.userData.karte = !!uvs;
    for (const [n, l] of this.teile) {
      let g = verbinden(l); if (uvs && n in ab) { g = g.toNonIndexed(); g.setAttribute('uv1', new THREE.BufferAttribute(uvs.slice(ab[n] * 2, (ab[n] + g.attributes.position.count) * 2), 2)); }
      const m = new THREE.Mesh(g, stoff(n)); m.name = n; m.userData.stoff = n; gruppe.add(m);
    }
    for (const t of this.instanzen) { const m = new THREE.InstancedMesh(t.geo, stoff(t.mat), t.matrizen.length); m.name = t.name; m.userData.stoff = t.mat; t.matrizen.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); gruppe.add(m); }
    return gruppe;
  }
}
