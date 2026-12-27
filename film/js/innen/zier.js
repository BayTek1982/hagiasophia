// Ausgeformter Steinschmuck: Kapitelle mit Blattkranz, Bogenleisten, Gesimsprofile und Zahnfriese (Formen nachempfunden)
import * as THREE from 'three';
import { schale, verbinden } from './bau.js';
const PI = Math.PI, glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Korb des Kapitells: unten rund, oben fast eckig, zwei Reihen Blätter mit gezacktem Rand und überhängender Spitze
export function blattkorb(r, y0, y1, nu = 96, nv = 30) {
  const pos = [], uv = [], idx = [], n = 8;
  const blatt = (a, t, t0, t1, versatz) => {
    const v = (t - t0) / (t1 - t0); if (v < 0 || v > 1) return 0;
    const q = a / (2 * PI) * n + versatz, quer = Math.abs(q - Math.floor(q) - 0.5) * 2, breit = Math.sqrt(Math.max(0, 1 - v ** 2.6)) * 0.96 * (1 - 0.16 * Math.abs(Math.sin(v * 15)));
    const rippe = 0.75 + 0.25 * Math.abs(Math.cos(quer * 9)) - 0.25 * glatt(0.12, 0, quer); return glatt(breit, breit - 0.14, quer) * rippe * (0.55 + 1.15 * v ** 3) * glatt(1, 0.93, v);
  };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const t = j / nv, a = i / nu * 2 * PI, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), eckig = 1 / (c ** 6 + s ** 6) ** (1 / 6), voll = r * (0.94 + 0.52 * t ** 1.7);
    const R = voll * (1 + (eckig - 1) * glatt(0.25, 1, t)) + r * 0.2 * Math.max(blatt(a, t, -0.05, 0.52, 0), blatt(a, t, 0.18, 0.9, 0.5) * 0.95);
    pos.push(R * Math.cos(a), y0 + (y1 - y0) * t, R * Math.sin(a)); uv.push(a * r, t * (y1 - y0));
    if (i < nu && j < nv) { const k = j * (nu + 1) + i, l = k + nu + 1; idx.push(k, l, k + 1, k + 1, l, l + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Schnecken an den vier Ecken unter der Deckplatte
export const schnecken = (r, y) => [0, 1, 2, 3].flatMap(k => { const a = (k + 0.5) * PI / 2, d = r * 1.78; return [new THREE.TorusGeometry(r * 0.17, r * 0.07, 6, 14), new THREE.SphereGeometry(r * 0.09, 8, 6)].map(g => g.rotateY(-a).translate(d * Math.cos(a), y, d * Math.sin(a))); });

const pt = (weg, s, y, d) => { const p = weg(s); return [p.x + p.nx * d, y, p.z + p.nz * d]; };
// Leiste um einen Bogen: Stufenprofil [Abstand vom Bogenrand, Vorsprung in den Raum]
const BOGEN = [[0, 0], [0, 0.09], [0.06, 0.09], [0.075, 0.055], [0.12, 0.055], [0.15, 0.03], [0.15, 0]];
export const bogenleiste = (weg, o, n = 24) => BOGEN.slice(1).map((q, i) => { const p = BOGEN[i]; return schale((u, v) => { const w = o.w + p[0] + (q[0] - p[0]) * v; return pt(weg, o.s - w * Math.cos(u * PI), o.yk + w * Math.sin(u * PI), -(p[1] + (q[1] - p[1]) * v)); }, n, 1); });
// Profil unter einem Gesims: Kehle und Stab, y von oben nach unten
const KEHLE = [[0.3, 0], [0.3, -0.04], [0.26, -0.07], [0.2, -0.09], [0.2, -0.13], [0.17, -0.13], [0.17, -0.3], [0.07, -0.3], [0.07, -0.34], [0.03, -0.39], [0, -0.4]];
export const kehle = (weg, y, zelle = 0.5) => KEHLE.slice(1).map((q, i) => { const p = KEHLE[i]; return schale((s, v) => pt(weg, s, y + p[1] + (q[1] - p[1]) * v, -(p[0] + (q[0] - p[0]) * v)), Math.max(1, Math.ceil(weg.L / zelle)), 1, null, [0, weg.L, 0, 1]); });
// Zahnschnitt: kleine Klötze in einer Reihe. Liefert Lagen für alle gespiegelten Seiten.
export const zahn = new THREE.BoxGeometry(0.1, 0.14, 0.13);   // x = Tiefe
export const drehung = (x, y, z, nx, nz) => new THREE.Matrix4().makeRotationY(Math.atan2(-nz, nx)).setPosition(x, y, z);
export const zaehne = (weg, y, seiten, abstand = 0.25) => { const n = Math.floor(weg.L / abstand); return Array.from({ length: n }, (_, i) => weg((i + 0.5) * weg.L / n)).flatMap(p => seiten.map(([a, b]) => drehung((p.x - p.nx * 0.21) * a, y - 0.21, (p.z - p.nz * 0.21) * b, p.nx * a, p.nz * b))); };
// Kämpferblock zwischen Deckplatte und Bogenfuß
export const kaempfer = tiefe => verbinden([new THREE.BoxGeometry(tiefe, 0.34, 0.56).translate(0, 0.17, 0), new THREE.BoxGeometry(tiefe + 0.1, 0.07, 0.66).translate(0, 0.375, 0)]);

// ---- Rankenwerk über den Bögen. Alle Formen haben Radius 1, liegen in der y-z-Ebene und stehen nach -x in den Raum.
const blattform = (l, b, h) => { const g = new THREE.SphereGeometry(1, 6, 4, 0, PI * 2, 0, PI / 2); g.rotateZ(PI / 2).scale(h, l / 2, b / 2); return g; };   // flache Kuppel, Wölbung nach -x
const stab = (punkte, r, n, geschlossen = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map(([y, z]) => new THREE.Vector3(-r * 0.6, y, z)), geschlossen), n, r, 4, geschlossen);
const kreis = (r, n) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * PI), r * Math.sin(i / n * 2 * PI)]);
const bluete = (n, innen, laenge, breite, h) => Array.from({ length: n }, (_, i) => blattform(laenge, breite, h).translate(0, innen + laenge / 2, 0).rotateX(i / n * 2 * PI));
export function rankenformen() {
  const spirale = Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = t * 2.6 * PI, r = 0.9 - 0.52 * t; return [r * Math.cos(a), r * Math.sin(a)]; });
  const blaetter = Array.from({ length: 9 }, (_, i) => { const t = (i + 0.5) / 10, a = t * 2.6 * PI, r = 0.9 - 0.52 * t; return blattform(0.36, 0.17, 0.75).rotateX(PI / 2 - 0.7).translate(0, r - 0.13, 0.05).rotateX(a); });
  return {
    ranke: verbinden([stab(kreis(0.94, 12), 0.055, 28, true), stab(spirale, 0.05, 30), ...blaetter, ...bluete(6, 0.05, 0.27, 0.2, 0.9), blattform(0.2, 0.2, 1.2)]),
    rosette: verbinden([stab(kreis(0.92, 12), 0.07, 22, true), ...bluete(8, 0.16, 0.62, 0.3, 0.8), blattform(0.34, 0.34, 1.1)]),
    knospe: verbinden([...bluete(5, 0.12, 0.8, 0.6, 0.8), blattform(0.42, 0.42, 1.1)]),
  };
}
// Füllt eine Wandfläche mit Kreisen: immer dort, wo am meisten Platz ist, spiegelgleich zur Wandmitte. abstand(s, y) = Platz bis zum nächsten Bogen
export function fuellen(L, y0, y1, abstand, rMax, rMin = 0.075, d = 0.06) {
  const ns = Math.round(L / d / 2) * 2, ny = Math.max(2, Math.round((y1 - y0) / d)), P = [], aus = [];
  for (let i = ns / 2; i <= ns; i++) for (let j = 0; j <= ny; j++) { const s = L * i / ns, y = y0 + (y1 - y0) * j / ny, r = Math.min(L - s, y - y0, y1 - y, abstand(s, y), abstand(L - s, y)); if (r > rMin) P.push([s, y, r]); }
  for (let n = 0; n < 900; n++) {
    let b = null, br = rMin; for (const p of P) { const r = Math.min(p[2], rMax, p[0] - L / 2 < 1e-6 ? 9 : p[0] - L / 2); if (r > br + 1e-6) { br = r; b = p; } }
    if (!b) break; const [s, y] = b; aus.push([s, y, br]); if (s - L / 2 > 1e-6) aus.push([L - s, y, br]);
    for (const p of P) p[2] = Math.min(p[2], Math.hypot(p[0] - s, p[1] - y) - br);
  }
  return aus;
}
// Brüstungsplatte mit Rautengitter: Leisten auf der Platte, b breit, h hoch, Unterkante bei y = 0
export function gitterplatte(b, h, schritt = 0.3) {
  const teile = [], leiste = (y, z, l, w, t, dreh = 0) => teile.push(new THREE.BoxGeometry(t, w, l).rotateX(dreh).translate(-t / 2, y, z));
  for (const y of [0.035, h - 0.035]) leiste(y, 0, b, 0.07, 0.05); for (const z of [-b / 2 + 0.03, b / 2 - 0.03]) leiste(h / 2, z, h, 0.0, 0.05), teile.pop(), teile.push(new THREE.BoxGeometry(0.05, h, 0.06).translate(-0.025, h / 2, z));
  const n = Math.max(2, Math.round(b / schritt)), p = b / n;   // Rauten gehen am Rand genau auf
  for (const vz of [1, -1]) for (let i = -Math.ceil(h / p) - n; i <= n * 2 + Math.ceil(h / p); i++) {
    const z0 = -b / 2 + i * p; let ya = 0, yb = h; const za = y => z0 + vz * y;   // Gerade unter 45 Grad, auf das Rechteck beschnitten
    if (vz > 0) { ya = Math.max(0, -b / 2 - z0); yb = Math.min(h, b / 2 - z0); } else { ya = Math.max(0, z0 - b / 2); yb = Math.min(h, z0 + b / 2); }
    if (yb - ya < 0.05) continue; leiste((ya + yb) / 2, (za(ya) + za(yb)) / 2, (yb - ya) * Math.SQRT2, 0.045, vz > 0 ? 0.034 : 0.03, vz > 0 ? -PI / 4 : PI / 4);
  }
  return verbinden(teile);
}
// Kleine Konsole, auf der eine Bogenleiste an der Wand endet
export const konsole = () => verbinden([new THREE.BoxGeometry(0.14, 0.07, 0.24).translate(-0.07, -0.035, 0), new THREE.CylinderGeometry(0.1, 0.03, 0.2, 10).scale(1, 1, 0.95).translate(-0.02, -0.17, 0), new THREE.SphereGeometry(0.035, 8, 6).translate(-0.02, -0.28, 0)]);
