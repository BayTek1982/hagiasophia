// Einzelstücke des Museums-Zustands: Kanzel (Minbar), Gebetsnische (Mihrab) mit zwei Standleuchtern, Sultansloge,
// Sängerbühne (Müezzin-Mahfil), zwei Marmorkrüge und die tief hängenden Radleuchter. Maße nachempfunden (N), Plätze nach Fotos aus dem Gedächtnis.
import * as THREE from 'three';
import { M } from './masse.js';
import { kasten, drehkoerper, lage } from './bau.js';

const PI = Math.PI, GRAD = PI / 180;
const stab = (x, z, y0, y1, r, seiten = 10) => new THREE.CylinderGeometry(r, r, y1 - y0, seiten).translate(x, (y0 + y1) / 2, z);
const strang = (a, b, r = 0.009) => {   // dünner Stab von a nach b (Ketten der Leuchter)
  const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(), g = new THREE.CylinderGeometry(r, r, L, 5, 1, true);
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()), new THREE.Vector3(1, 1, 1)));
};
// Höhe des Gewölbes über einem Punkt des Hauptraums (für die Ketten)
export function decke(x, z) {
  const H = M.halb, r = Math.hypot(x, z), az = Math.abs(z);
  if (r < H - 0.3) return M.kuppel.mitte + Math.sqrt(H * H - r * r);
  const q = x * x + (az - H) ** 2; if (az > H && q < H * H) return M.bogen + Math.sqrt(H * H - q);
  return M.bogen;
}

export function stueckeBauen(bau) {
  // ---- Kanzel: Treppe nach Osten, Tor am Fuß, Standplatz mit spitzem Helm
  const Kz = M.kanzel, stufen = 16, tief = 0.42, hoch = 0.36, zFuss = Kz.z1 - 0.6, yOben = stufen * hoch, zOben = zFuss - stufen * tief;
  for (let i = 0; i < stufen; i++) {
    const z1 = zFuss - i * tief, z0 = z1 - tief, y = (i + 1) * hoch;
    bau.dazu('stueck', kasten(Kz.x0, Kz.x1, 0, y, z0, z1), kasten(Kz.x0, Kz.x0 + 0.08, y, y + 0.95, z0, z1), kasten(Kz.x1 - 0.08, Kz.x1, y, y + 0.95, z0, z1));
  }
  bau.dazu('stueck', kasten(Kz.x0, Kz.x1, 0, yOben, Kz.z0, zOben), kasten(Kz.x0 - 0.06, Kz.x1 + 0.06, yOben + 2.5, yOben + 2.85, Kz.z0 - 0.06, zOben + 0.06));
  for (const x of [Kz.x0 + 0.09, Kz.x1 - 0.09]) for (const z of [Kz.z0 + 0.09, zOben - 0.09]) bau.dazu('stueck', stab(x, z, yOben, yOben + 2.5, 0.075, 8));
  const xm = (Kz.x0 + Kz.x1) / 2, zm = (Kz.z0 + zOben) / 2;
  bau.dazu('stueck', new THREE.CylinderGeometry(0.62, 0.7, 0.7, 8).translate(xm, yOben + 3.2, zm));
  bau.dazu('goldglanz', new THREE.ConeGeometry(0.72, 3.4, 8).translate(xm, yOben + 5.25, zm), new THREE.SphereGeometry(0.16, 12, 8).translate(xm, yOben + 7.05, zm), stab(xm, zm, yOben + 7.1, yOben + 7.7, 0.03, 6));
  // Tor am Fuß der Treppe
  bau.dazu('stueck', kasten(Kz.x0 - 0.05, Kz.x0 + 0.17, 0, 3.7, Kz.z1 - 0.3, Kz.z1), kasten(Kz.x1 - 0.17, Kz.x1 + 0.05, 0, 3.7, Kz.z1 - 0.3, Kz.z1), kasten(Kz.x0 - 0.1, Kz.x1 + 0.1, 3.7, 4.3, Kz.z1 - 0.34, Kz.z1 + 0.04));
  bau.dazu('goldglanz', new THREE.ConeGeometry(0.8, 1.5, 4).rotateY(PI / 4).scale(1, 1, 0.3).translate(xm, 5.05, Kz.z1 - 0.15), kasten(Kz.x0 - 0.1, Kz.x1 + 0.1, 3.9, 4.1, Kz.z1 + 0.04, Kz.z1 + 0.06));

  // ---- Gebetsnische: steht in der Apsis, um 10 Grad nach Süden gedreht (Richtung Mekka). Gebaut mit der Vorderseite nach +z, dann gedreht.
  const Ni = M.nische, dreh = new THREE.Matrix4().makeRotationY(Ni.dreh * GRAD).setPosition(Ni.x, 0, Ni.z), setz = g => g.applyMatrix4(dreh);
  bau.dazu('stueck', setz(kasten(-2.3, 2.3, 0, 7.4, -0.55, 0)), setz(kasten(-2.5, 2.5, 7.4, 7.75, -0.6, 0.1)), setz(kasten(-2.5, 2.5, 0, 0.3, -0.55, 0.35)));
  bau.dazu('schild', setz(kasten(-1.0, 1.0, 0.3, 4.4, 0, 0.03)), setz(new THREE.BoxGeometry(1.414, 1.414, 0.03).rotateZ(PI / 4).translate(0, 4.4, 0.015)));
  bau.dazu('goldglanz', setz(kasten(-1.14, -1.0, 0.3, 4.4, 0, 0.07)), setz(kasten(1.0, 1.14, 0.3, 4.4, 0, 0.07)), setz(kasten(-1.9, 1.9, 5.75, 5.9, 0, 0.05)), setz(kasten(-1.9, 1.9, 6.85, 7.0, 0, 0.05)), setz(kasten(-1.9, -1.75, 0.3, 7.0, 0, 0.05)), setz(kasten(1.75, 1.9, 0.3, 7.0, 0, 0.05)),
    ...[-1, 1].map(v => setz(new THREE.BoxGeometry(1.5, 0.12, 0.07).rotateZ(v * PI / 4).translate(-v * 0.5, 4.93, 0.035))), setz(new THREE.SphereGeometry(0.22, 12, 8).translate(0, 8.0, -0.25)));
  // zwei große Standleuchter mit Kerze
  const fuss = drehkoerper([[0, 0], [0.42, 0], [0.42, 0.08], [0.2, 0.3], [0.12, 0.7], [0.2, 0.85], [0.1, 1.0], [0.16, 1.25], [0.3, 1.4], [0.3, 1.46], [0, 1.46]], 16), kerze = drehkoerper([[0, 1.46], [0.13, 1.46], [0.12, 3.5], [0, 3.52]], 12);
  bau.viele('Standleuchter', 'goldglanz', fuss, M.leuchter.map(([x, z]) => lage(x, 0, z))); bau.viele('Kerzen', 'weiss', kerze, M.leuchter.map(([x, z]) => lage(x, 0, z)));

  // ---- Sultansloge (Nordosten): Bühne auf Säulen mit vergoldetem Gitter
  const Lo = { x0: -7.2, x1: -3.7, z0: -33.7, z1: -29.6, y: 3.3 };
  bau.dazu('stueck', kasten(Lo.x0, Lo.x1, Lo.y, Lo.y + 0.4, Lo.z0, Lo.z1));
  const loSaeule = drehkoerper([[0, 0], [0.24, 0], [0.24, 0.12], [0.16, 0.2], [0.15, Lo.y - 0.35], [0.26, Lo.y - 0.05], [0.26, Lo.y], [0, Lo.y]], 12);
  bau.viele('Säulen Loge', 'weiss', loSaeule, [Lo.x0 + 0.3, (Lo.x0 + Lo.x1) / 2, Lo.x1 - 0.3].flatMap(x => [Lo.z0 + 0.3, Lo.z1 - 0.3].map(z => lage(x, 0, z))));
  const y0 = Lo.y + 0.4, y1 = y0 + 2.3;
  bau.dazu('gitterwerk', kasten(Lo.x1 - 0.06, Lo.x1, y0, y1, Lo.z0, Lo.z1), kasten(Lo.x0, Lo.x1, y0, y1, Lo.z1 - 0.06, Lo.z1), kasten(Lo.x0, Lo.x1, y0, y1, Lo.z0, Lo.z0 + 0.06), kasten(Lo.x0, Lo.x0 + 0.06, y0, y1, Lo.z0, Lo.z1));
  bau.dazu('goldglanz', kasten(Lo.x0 - 0.08, Lo.x1 + 0.08, y1, y1 + 0.22, Lo.z0 - 0.08, Lo.z1 + 0.08), kasten(Lo.x0 - 0.05, Lo.x1 + 0.05, y0 - 0.06, y0 + 0.06, Lo.z0 - 0.05, Lo.z1 + 0.05));

  // ---- Sängerbühne vor dem südöstlichen Hauptpfeiler: Marmorplatte auf acht Säulen mit Brüstung
  const Mb = { x0: 10.2, x1: 14.6, z0: -16.2, z1: -11.8, y: 2.75 };
  bau.dazu('stueck', kasten(Mb.x0, Mb.x1, Mb.y, Mb.y + 0.3, Mb.z0, Mb.z1));
  for (const [a, b, c, d] of [[Mb.x0, Mb.x1, Mb.z0, Mb.z0 + 0.09], [Mb.x0, Mb.x1, Mb.z1 - 0.09, Mb.z1], [Mb.x0, Mb.x0 + 0.09, Mb.z0 + 0.09, Mb.z1 - 0.09], [Mb.x1 - 0.09, Mb.x1, Mb.z0 + 0.09, Mb.z1 - 0.09]]) bau.dazu('stueck', kasten(a, b, Mb.y + 0.3, Mb.y + 1.2, c, d));
  const mbSaeule = drehkoerper([[0, 0], [0.2, 0], [0.2, 0.1], [0.13, 0.18], [0.12, Mb.y - 0.3], [0.22, Mb.y - 0.04], [0.22, Mb.y], [0, Mb.y]], 12);
  bau.viele('Säulen Bühne', 'porphyr', mbSaeule, [0, 1, 2].flatMap(i => [0, 1, 2].filter(j => i !== 1 || j !== 1).map(j => lage(Mb.x0 + 0.3 + i * (Mb.x1 - Mb.x0 - 0.6) / 2, 0, Mb.z0 + 0.3 + j * (Mb.z1 - Mb.z0 - 0.6) / 2))));

  // ---- Zwei große Marmorkrüge im Westen
  const krug = drehkoerper([[0, 0], [0.62, 0], [0.62, 0.35], [0.4, 0.42], [0.34, 0.6], [0.52, 0.85], [0.72, 1.25], [0.74, 1.55], [0.6, 1.85], [0.4, 2.0], [0.44, 2.1], [0.5, 2.14], [0, 2.14]], 28);
  bau.viele('Marmorkrüge', 'weiss', krug, M.kruege.map(([x, z]) => lage(x, 0, z)));

  // ---- Radleuchter: Eisenringe mit vielen kleinen Glaslampen, an langen Ketten vom Gewölbe
  const lampe = drehkoerper([[0, -0.15], [0.026, -0.14], [0.042, -0.09], [0.056, -0.015], [0.063, 0.0]], 8), orteLampen = [], eisen = [];
  const rad = (cx, cz, r, y, lampen, ketten = 6) => {
    eisen.push(new THREE.TorusGeometry(r, 0.022, 6, Math.max(24, Math.round(r * 14))).rotateX(PI / 2).translate(cx, y, cz));
    const yKnoten = y + Math.max(3, r * 1.7), yDecke = decke(cx, cz) - 0.05;
    for (let i = 0; i < ketten; i++) { const a = (i + 0.5) / ketten * 2 * PI; eisen.push(strang([cx + r * Math.cos(a), y, cz + r * Math.sin(a)], [cx, yKnoten, cz])); }
    eisen.push(strang([cx, yKnoten, cz], [cx, yDecke, cz], 0.012));
    for (let i = 0; i < lampen; i++) { const a = i / lampen * 2 * PI; orteLampen.push(lage(cx + r * Math.cos(a), y - 0.06, cz + r * Math.sin(a))); }
    // zweiter, kleinerer Reif darüber, Kugel am Knoten und Zapfen in der Mitte: die Leuchter sind gestufte Kronen
    const r2 = r * 0.55, y2 = y + (yKnoten - y) * 0.45 * 0.6, n2 = Math.max(6, Math.round(lampen * 0.5));
    eisen.push(new THREE.TorusGeometry(r2, 0.02, 6, Math.max(20, Math.round(r2 * 14))).rotateX(PI / 2).translate(cx, y2, cz), new THREE.SphereGeometry(0.16 + r * 0.03, 12, 8).translate(cx, yKnoten, cz), new THREE.SphereGeometry(0.1 + r * 0.02, 10, 8).scale(1, 1.6, 1).translate(cx, y2 - 0.5, cz), strang([cx, yKnoten, cz], [cx, y2 - 0.5, cz], 0.01));
    for (let i = 0; i < n2; i++) { const a = (i + 0.5) / n2 * 2 * PI; orteLampen.push(lage(cx + r2 * Math.cos(a), y2 - 0.06, cz + r2 * Math.sin(a))); }
  };
  rad(0, 0, 5.6, 4.6, 48, 8); rad(0, 0, 3.0, 4.6, 24, 6);
  for (const [x, z] of [[8.6, 8.6], [-8.6, 8.6], [8.6, -8.6], [-8.6, -8.6]]) rad(x, z, 2.1, 4.4, 18);
  for (const z of [-22.5, 22.5]) { rad(0, z, 3.4, 4.6, 30, 8); rad(8.2, z * 0.98, 1.5, 4.3, 12, 4); rad(-8.2, z * 0.98, 1.5, 4.3, 12, 4); }
  for (const [x, z] of [[12.8, 24.5], [-12.8, 24.5], [12.8, -24.5], [-12.8, -24.5]]) rad(x, z, 1.6, 4.2, 12, 4);
  bau.dazu('eisen', eisen); bau.viele('Lampen', 'lampe', lampe, orteLampen);
  return { lampen: orteLampen.length };
}
