// Rohbau des Hauptraums. Gebaut wird ein Viertel (Süd-Ost: x > 0, z < 0) und gespiegelt; Apsis und Westwand sind einzeln.
import * as THREE from 'three';
import { M } from './masse.js';
import { kasten, schale, wand, band, gerade, bogenweg, drehkoerper, vierfach, zweifach, spiegel, verbinden, viereck } from './bau.js';
import { blattkorb, schnecken, bogenleiste, kehle, zahn, zaehne, drehung, kaempfer, rankenformen, fuellen, gitterplatte, konsole } from './zier.js';
import { stueckeBauen } from './stuecke.js';

const H = M.halb, B = M.bogen, G = M.empore, PI = Math.PI, GRAD = PI / 180;
const E = M.exedra, N = M.nebenpfeiler, P = M.pfeiler, A = M.arkade, K = M.kuppel;
const bogenAussen = (o, s, y) => { const ds = Math.abs(s - o.s); return y <= o.yk ? Math.max(ds - o.w, o.y0 - y) : Math.hypot(ds, y - o.yk) - o.w; };
const reihe = (n, mitte, abstand, rest) => Array.from({ length: n }, (_, i) => ({ s: mitte + (i - (n - 1) / 2) * abstand, ...rest }));

// Bogenreihe auf Säulen: Wand erst ab dem Bogenanfang, darunter nur die geschlossenen Endstücke
function arkade(weg, yUnten, yBogen, yOben, dicke, n, sA = 0, sB = weg.L, zelle = 0.4) {
  const p = (sB - sA) / n, teile = wand(weg, yBogen, yOben, dicke, reihe(n, (sA + sB) / 2, p, { w: p / 2 - 0.15, y0: yBogen, yk: yBogen }), { zelle });
  const pt = (s, y, d) => { const q = weg(s); return [q.x + q.nx * d, y, q.z + q.nz * d]; };
  for (const [a, b, rand, vz] of [[0, sA, sA, 1], [sB, weg.L, sB, -1]]) if (b - a > 0.05) { const q = pt(rand + vz, yUnten, dicke / 2), r = pt(rand, yUnten, dicke / 2); teile.push(...wand(weg, yUnten, yBogen, dicke, [], { s0: a, s1: b, zelle }), schale((u, v) => pt(rand, yUnten + (yBogen - yUnten) * u, v * dicke), 1, 1, null, [0, 1, 0, 1], () => [q[0] - r[0], 0, q[2] - r[2]])); }
  return teile;
}
// Säule in zwei Teilen: farbiger Schaft, heller Sockel mit Kapitell
function saeule(h, r) {
  const k = Math.min(1.2, h * 0.17), f = Math.min(0.55, h * 0.07);
  const schaft = drehkoerper([[r, f], [r * 0.99, h * 0.4], [r * 0.9, h - k]], 20);
  const fuss = drehkoerper([[0, 0], [r * 1.35, 0], [r * 1.35, f * 0.45], [r * 1.18, f * 0.55], [r * 1.22, f * 0.8], [r * 1.02, f]], 20);
  const kopf = verbinden([blattkorb(r, h - k, h - k * 0.18, r > 0.4 ? 96 : 64, r > 0.4 ? 30 : 20), ...schnecken(r, h - k * 0.36)]);
  const platte = new THREE.BoxGeometry(r * 3.5, k * 0.2, r * 3.5).translate(0, h - k * 0.1, 0);   // Kämpferplatte: trägt die Bogenfüße
  const reif = (y, rr) => drehkoerper([[rr, y - 0.09], [rr + 0.035, y - 0.07], [rr + 0.035, y + 0.07], [rr, y + 0.09]], 20);
  return { schaft, fuss, kopf: verbinden([kopf, platte]), ringe: verbinden([reif(f + 0.1, r), reif(h - k - 0.1, r * 0.91)]) };
}
const orte = (liste, vier = true) => liste.flatMap(([x, y, z]) => (vier ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 1], [-1, 1]]).map(([a, b]) => new THREE.Matrix4().makeTranslation(x * a, y, z * b)));

export function raumBauen(bau) {
  const viertel = { marmor: [], gold: [] }, seite = { marmor: [], gold: [], dunkel: [], fenster: [] }, glas = [];

  // ---- Boden
  bau.dazu('boden', schale((u, v) => [u, 0, v], 6, 7, null, [-36, 36, -44, 40], () => [0, 1, 0]));

  // ---- Hauptpfeiler und Nebenpfeiler (bis zum zweiten Gesims)
  viertel.marmor.push(kasten(P.x0, P.x1, 0, B, -P.z1, -P.z0), kasten(P.x0 - 0.35, P.x1, G - 0.35, G, -P.z1, -P.z0 + 0.35), kasten(P.x0 - 0.45, P.x1, B - 0.4, B, -P.z1, -P.z0 + 0.45));
  viertel.marmor.push(kasten(N.x0, N.x1, 0, B, -N.z1, -N.z0 - 0.8), kasten(N.x0, 9.76, 0, B, -N.z0 - 0.8, -N.z0));
  viertel.marmor.push(kasten(28.7, M.aussen.x, 0, B, -21.8, -10.8));
  viertel.marmor.push(kasten(P.x0 + 0.05, P.x1, B, K.mitte + 0.2, -18.2, -H - 0.05));   // Pfeilermasse hinter den Zwickeln (von innen nicht zu sehen, hält die Sonne ab)   // Strebepfeiler in den Seitenschiffen

  // ---- Säulenwände zwischen den Hauptpfeilern: unten 5 Bögen, oben 7
  const wArk = gerade(A.x, -P.z0, A.x, P.z0, 1, 0), obenB = 2 * P.z0 / 7, yEmp = G + M.emporeSaeulen.sockel + M.emporeSaeulen.h;
  seite.marmor.push(...arkade(wArk, 0, M.saeulen.h, G, A.dicke, 5), ...arkade(wArk, G, yEmp, B, A.dicke, 7), ...band(wArk, G - 0.35, 0.35, -0.4, 0), ...band(wArk, B - 0.4, 0.4, -0.45, 0), ...band(wArk, G, 1.05, 0.5, 0.68));
  // ---- Fensterwand (Tympanon) unter dem großen Seitenbogen, dazu die Bogenlaibung
  const wTym = gerade(A.x, -H, A.x, H, 1, 0), T = M.tympanon, fenster = [...reihe(T.unten.n, H, T.unten.abstand, { ...T.unten, glas: 1 }), ...reihe(T.oben.n, H, T.oben.abstand, { ...T.oben, glas: 1 })];
  seite.gold.push(...wand(wTym, B, B + H + 0.3, 0.9, fenster, { form: (s, y) => H + 0.25 - Math.hypot(s - H, y - B), zelle: 0.4, glas: seite.fenster }));
  seite.gold.push(schale((u, v) => [P.x0 - 0.2 + (A.x + 0.3 - P.x0 + 0.2) * v, B + H * Math.sin(u * PI), H * Math.cos(u * PI)], 64, 2, null, [0, 1, 0, 1], (x, y, z) => [0, B - y, -z]));

  // ---- Zwickel (Pendentifs): Kugel um die Raummitte in Höhe des Bogenanfangs
  viertel.gold.push(schale((u, v) => { const y = (H - 0.001) * v, rho = Math.sqrt(M.pendentif ** 2 - y * y), a = PI / 4 + u * (PI / 4 - Math.acos(Math.min(1, H / rho))); return [rho * Math.cos(a), B + y, -rho * Math.sin(a)]; }, 28, 36, null, [-1.03, 1.03, 0, 1], (x, y, z) => [-x, B - y, -z]));

  // ---- Kuppel: Ring, Laufgang, Fensterkranz mit 40 Fenstern, Schale
  const kreis = bogenweg(0, 0, H, 0, 360), kf = { s: 0, w: K.fensterB / 2, y0: K.fensterUnten, yk: K.fensterKaempfer };
  const kugel = (u, v) => { const e = v * PI / 2, t = u * 2 * PI; return [H * Math.cos(e) * Math.cos(t), K.mitte + H * Math.sin(e), H * Math.cos(e) * Math.sin(t)]; };
  const zurMitte = (x, y, z) => [-x, K.mitte - y, -z];
  const kranz = (u, v) => { const e = v * PI / 2, k = u * K.fenster; return bogenAussen(kf, (k - Math.floor(k) - 0.5) * (2 * PI * H / K.fenster) * Math.cos(e), K.mitte + H * Math.sin(e)); };
  bau.dazu('gold', schale(kugel, 480, 19, kranz, [0, 1, 0, 0.21], zurMitte), schale(kugel, 120, 44, null, [0, 1, 0.2, 1], zurMitte), schale((u, v) => [(H + 0.02) * Math.cos(u * 2 * PI), K.ring - 0.2 + (K.mitte - K.ring + 0.35) * v, (H + 0.02) * Math.sin(u * 2 * PI)], 120, 1, null, [0, 1, 0, 1], (x, y, z) => [-x, 0, -z]));
  bau.dazu('marmor', band(kreis, K.ring - 0.1, 0.35, -0.75, 0, { zelle: 0.8 }));

  // ---- Halbkuppeln (Ost und West) mit Ausschnitten für Konchen und Tonne, je 5 Fenster
  const hk = (u, v) => { const e = v * PI / 2, a = u * PI; return [H * Math.cos(e) * Math.cos(a), B + H * Math.sin(e), -H - H * Math.cos(e) * Math.sin(a)]; };
  const hkFenster = [-54, -27, 0, 27, 54].map(g => (90 + g) * GRAD), hf = { s: 0, w: 0.75, y0: H * 40 * GRAD, yk: H * 48 * GRAD };
  const hkLoch = (u, v) => { const [x, y, z] = hk(u, v), e = v * PI / 2, a = u * PI; let m = Math.min(Math.hypot(Math.abs(x) - E.x, y - B, z + E.z) - E.r + 0.12, Math.hypot(x, y - B) - N.x0 + 0.12); for (const f of hkFenster) m = Math.min(m, bogenAussen(hf, (a - f) * H * Math.cos(e), e * H)); return m; };
  const halbkuppel = schale(hk, 222, 85, hkLoch, [-0.006, 1.006, -0.012, 1],   // greift 0,3 m über ihre Ränder, damit an den Nähten kein Spalt bleibt
    (x, y, z) => [-x, B - y, -H - z]);
  bau.dazu('gold', halbkuppel, spiegel(halbkuppel, 1, -1));
  const gurt = [schale((u, v) => [(H - 0.15) * Math.cos(u * PI), B + (H - 0.15) * Math.sin(u * PI), -H + 0.35 - 0.9 * v], 72, 2, null, [0, 1, 0, 1], (x, y) => [-x, B - y, 0]), ...[0.35, -0.55].map(dz => schale((u, v) => [(H - 0.15 + 0.6 * v) * Math.cos(u * PI), B + (H - 0.15 + 0.6 * v) * Math.sin(u * PI), -H + dz], 72, 1, null, [0, 1, 0, 1], () => [0, 0, dz]))];
  bau.dazu('gold', gurt, gurt.map(g => spiegel(g, 1, -1)));
  // Konchen über den Exedren: nur der Teil außerhalb der Halbkuppel
  viertel.gold.push(schale((u, v) => { const e = v * PI / 2, a = u * 2 * PI; return [E.x + E.r * Math.cos(e) * Math.cos(a), B + E.r * Math.sin(e), -E.z + E.r * Math.cos(e) * Math.sin(a)]; }, 72, 20, (u, v) => { const e = v * PI / 2, a = u * 2 * PI; return Math.hypot(E.x + E.r * Math.cos(e) * Math.cos(a), E.r * Math.sin(e), -E.z + E.r * Math.cos(e) * Math.sin(a) + H) - H + 0.12; }, [0, 1, -0.03, 1], (x, y, z) => [E.x - x, B - y, -E.z - z]));
  // Tonnen über Altarraum und Westjoch
  const tonne = (zEnde, vz) => schale((u, v) => [N.x0 * Math.cos(u * PI), B + N.x0 * Math.sin(u * PI), vz * (28.4 + (zEnde - 28.4) * v)], 40, 24, (u, v) => Math.hypot(N.x0 * Math.cos(u * PI), N.x0 * Math.sin(u * PI), vz * (28.4 + (zEnde - 28.4) * v) - vz * H) - H + 0.12, [0, 1, 0, 1], (x, y) => [-x, B - y, 0]);
  bau.dazu('gold', tonne(M.apsis.z + 0.3, -1), tonne(M.west + 0.3, 1));   // enden 0,3 m in der Stirnwand
  // Abdeckung in Höhe des zweiten Gesimses rund um die Halbkuppeln (schließt die Fuge zwischen Wänden und Gewölben)
  const deckel = schale((u, v) => [u, B, v], 110, 58, (x, z) => 0.15 + Math.min(Math.hypot(x, z + H) - H, Math.hypot(Math.abs(x) - E.x, z + E.z) - E.r, Math.abs(x) - N.x0 + (z > -28 ? 99 : 0)), [-22, 22, -38.5, -H], () => [0, -1, 0]);
  bau.dazu('marmor', deckel, spiegel(deckel, 1, -1));

  // ---- Exedren: gebogene Wand mit 3 Bögen unten und 7 oben
  const wEx = bogenweg(E.x, -E.z, E.r, E.von, E.bis), sVon = E.r * (E.von - E.offenVon) * GRAD, sBis = E.r * (E.von - E.offenBis) * GRAD, exU = (sBis - sVon) / 3, exO = (sBis - sVon) / 7;
  viertel.marmor.push(...arkade(wEx, 0, E.saeuleH, G, 1, 3, sVon, sBis), ...arkade(wEx, G, yEmp, B, 1, 7, sVon, sBis, 0.3));
  viertel.marmor.push(...band(wEx, G - 0.35, 0.35, -0.4, 0), ...band(wEx, B - 0.4, 0.4, -0.45, 0), ...band(wEx, G, 1.05, 0.42, 0.58, { s0: sVon, s1: sBis }));

  // ---- Apsis (nur Osten): Rundwand mit 6 Fenstern, Halbkuppel, Stirnwand darüber
  const Ap = M.apsis, wAp = bogenweg(0, -Ap.z, Ap.r, 180, 360), apS = [235, 270, 305].map(g => Ap.r * (g - 180) * GRAD);
  bau.dazu('marmor', wand(wAp, 0, Ap.wand, 1.2, [...apS.map(s => ({ s, w: 0.8, y0: 6, yk: 10.5, glas: 1 })), ...apS.map(s => ({ s, w: 0.8, y0: 13, yk: 17, glas: 1 }))], { zelle: 0.4, glas }), band(wAp, Ap.wand - 0.3, 0.3, -0.3, 0));
  bau.dazu('gold', schale((u, v) => { const e = v * PI / 2, a = PI + u * PI; return [Ap.r * Math.cos(e) * Math.cos(a), Ap.wand + Ap.r * Math.sin(e), -Ap.z + Ap.r * Math.cos(e) * Math.sin(a)]; }, 58, 19, null, [-0.004, 1.004, -0.02, 1], (x, y, z) => [-x, Ap.wand - y, -Ap.z - z]));
  bau.dazu('gold', schale((u, v) => [u, v, -Ap.z], 44, 32, (x, y) => Math.min(Math.hypot(x, y - Ap.wand) - Ap.r + 0.05, y > B ? N.x0 + 0.25 - Math.hypot(x, y - B) : 99), [-N.x0, N.x0, Ap.wand, B + N.x0 + 0.3], () => [0, 0, 1]));

  // ---- Westwand (nur Westen): Kaisertür, zwei Nebentüren, Öffnungen der Empore, großes Fenster
  const wWest = gerade(-N.x0, M.west, N.x0, M.west, 0, 1), m = N.x0, Tu = M.tuer;
  bau.dazu('marmor', wand(wWest, 0, B + N.x0 + 0.3, 1.2, [{ s: m, w: Tu.b / 2, y0: 0, yk: Tu.h, eckig: true }, { s: m - 4.7, w: 1.2, y0: 0, yk: 5.2, eckig: true }, { s: m + 4.7, w: 1.2, y0: 0, yk: 5.2, eckig: true }, ...reihe(3, m, 4.4, { w: 1.7, y0: G, yk: 19 }), { s: m, w: 4.6, y0: B + 1.1, yk: B + 1.9, glas: 1 }], { form: (s, y) => y < B ? 99 : N.x0 + 0.25 - Math.hypot(s - m, y - B), zelle: 0.4, glas }), band(wWest, G - 0.35, 0.35, -0.4, 0), band(wWest, B - 0.4, 0.4, -0.45, 0), band(wWest, G, 1.05, 0.5, 0.68));
  bau.dazu('marmor', kasten(N.x0, N.x1, 0, B, N.z1, M.west + 1.2), kasten(-N.x1, -N.x0, 0, B, N.z1, M.west + 1.2));
  bau.dazu('tuer', kasten(-Tu.b / 2, Tu.b / 2, 0, Tu.h, M.west + 0.7, M.west + 0.85), kasten(-5.9, -3.5, 0, 5.2, M.west + 0.7, M.west + 0.85), kasten(3.5, 5.9, 0, 5.2, M.west + 0.7, M.west + 0.85));
  bau.dazu('dunkel', kasten(-N.x0, N.x0, G, B, M.west + 4, M.west + 4.2), kasten(-N.x0, N.x0, G - 0.5, G, M.west + 1.2, M.west + 4.2));

  // ---- Seitenschiffe und Emporen, nur als Hintergrund: Außenwand mit Fenstern, Decken, Stirnwände
  const Au = M.aussen, wAus = gerade(Au.x, -Au.ost, Au.x, M.west, 1, 0);
  seite.marmor.push(...wand(wAus, 0, B, Au.dicke, [...reihe(12, wAus.L / 2, 6.1, { w: 0.9, y0: 4, yk: 8.5, glas: 1 }), ...reihe(12, wAus.L / 2, 6.1, { w: 0.9, y0: 15.5, yk: 20, glas: 1 })], { zelle: 0.7, rueck: false, glas: seite.fenster }));
  seite.marmor.push(kasten(N.x1, Au.x + Au.dicke, 0, B, -Au.ost - 1.2, -Au.ost), kasten(N.x1, Au.x + Au.dicke, 0, B, M.west, M.west + 1.2));
  const schiff = (x, z) => { const ax = Math.abs(x), az = Math.abs(z); return Math.min(Math.hypot(ax - E.x, az - E.z) - E.r - 1, Math.max(ax - A.x - A.dicke, az - 21.8), az > H ? Math.hypot(x, az - H) - H - 1.1 : 99, Math.max(ax - N.x1, N.z0 - az)); };
  for (const [y, stoff, auf] of [[G - 0.5, 'dunkel', -1], [G, 'boden', 1], [B - 0.5, 'dunkel', -1]]) bau.dazu(stoff, schale((u, v) => [u, y, v], 90, 96, schiff, [-Au.x - Au.dicke, Au.x + Au.dicke, -Au.ost - 1.2, M.west + 1.2], () => [0, auf, 0]));

  // ---- Fensterscheiben in Kuppel und Halbkuppeln (liegen knapp außen auf der Schale)
  const kp = (t, ds, y) => { const e = Math.asin((y - K.mitte) / H), a = t + ds / (H * Math.cos(e)), r = H + 0.12; return [r * Math.cos(e) * Math.cos(a), K.mitte + r * Math.sin(e), r * Math.cos(e) * Math.sin(a)]; };
  for (let k = 0; k < K.fenster; k++) { const t = (k + 0.5) / K.fenster * 2 * PI, u = K.fensterUnten - 0.1, o = K.fensterKaempfer + K.fensterB / 2 + 0.1; glas.push(viereck(kp(t, -0.72, u), kp(t, 0.72, u), kp(t, 0.72, o), kp(t, -0.72, o))); }
  const hp = (a, da, e) => { const q = hk((a + da / (H * Math.cos(e))) / PI, e / (PI / 2)); return [q[0] * 1.008, B + (q[1] - B) * 1.008, -H + (q[2] + H) * 1.008]; };
  for (const f of hkFenster) { const u = 39.5 * GRAD, o = 51.3 * GRAD, g = viereck(hp(f, -0.85, u), hp(f, 0.85, u), hp(f, 0.85, o), hp(f, -0.85, o)); glas.push(g, spiegel(g, 1, -1)); }
  bau.dazu('fenster', glas);
  // ---- Schirme außen über den Nähten der Gewölbe: von innen nicht zu sehen, halten die Sonne ab, die sonst punktweise durch die Fugen fällt
  const ring = (r, y, z0, z1) => schale((u, v) => [r * Math.cos(u * PI), y + r * Math.sin(u * PI), z0 + (z1 - z0) * v], 48, 1, null, [-0.02, 1.02, 0, 1], (x, yy) => [-x, y - yy, 0]);
  const schirmOst = [ring(H + 0.45, B, -H - 0.7, -H + 0.3), ring(Ap.r + 0.35, Ap.wand, -Ap.z - 0.6, -Ap.z - 0.02), ring(N.x0 + 0.35, B, -Ap.z - 0.5, -Ap.z + 0.3)];
  bau.dazu('schirm', schirmOst, spiegel(schirmOst[0], 1, -1), ring(N.x0 + 0.35, B, M.west - 0.3, M.west + 0.5));
  seite.schirm = [schale((u, v) => [16.9 + 1.4 * v, B + (H + 0.45) * Math.sin(u * PI), (H + 0.45) * Math.cos(u * PI)], 48, 1, null, [-0.02, 1.02, 0, 1], (x, y, z) => [0, B - y, -z])];

  // Dach über den Emporen und Schale vor der Außenwand: ohne sie fielen Sonne und Himmel an den Nähten von Decke, Wand und Boden als helle Striche herein
  bau.dazu('schirm', schale((u, v) => [u, B - 0.15, v], 90, 96, schiff, [-Au.x - 1.6, Au.x + 1.6, -Au.ost - 1.6, M.west + 1.6]));
  { const xa = Au.x + 0.35, za = -Au.ost - 1, zb = M.west + 1, platte = (y0, y1, z0, z1) => kasten(xa, xa + 0.1, y0, y1, z0, z1); seite.schirm.push(platte(-0.6, 3.7, za, zb), platte(9.75, 15.2, za, zb), platte(21.2, B + 0.6, za, zb), platte(3.7, 21.2, za, za + 3), platte(3.7, 21.2, zb - 3, zb), kasten(Au.x - 0.2, xa + 0.1, -0.7, -0.6, za, zb)); }

  // ---- Ausgeformter Schmuck: Leisten um alle Bögen, Kehlen und Zahnfriese unter beiden Gesimsen
  const exW = [[exU, 3, E.saeuleH], [exO, 7, yEmp]].flatMap(([p, n, yk]) => reihe(n, (sVon + sBis) / 2, p, { w: p / 2 - 0.15, yk })), arkW = [[5, M.saeulen.h], [7, yEmp]].flatMap(([n, yk]) => reihe(n, wArk.L / 2, wArk.L / n, { w: wArk.L / n / 2 - 0.15, yk }));
  seite.leiste = arkW.flatMap(o => bogenleiste(wArk, o)); viertel.leiste = exW.flatMap(o => bogenleiste(wEx, o, 18));
  const wPf = gerade(P.x0, -P.z1, P.x0, -P.z0, 1, 0), wPs = gerade(P.x0, -P.z0, A.x, -P.z0, 0, -1), alle4 = [[1, 1], [-1, 1], [1, -1], [-1, -1]], zahnOrte = [];
  for (const y of [G - 0.35, B - 0.4]) { seite.leiste.push(...kehle(wArk, y, 0.5)); viertel.leiste.push(...kehle(wEx, y, 0.6), ...kehle(wPf, y, 0.5), ...kehle(wPs, y, 0.5)); zahnOrte.push(...zaehne(wArk, y, [[1, 1], [-1, 1]]), ...[wEx, wPf, wPs].flatMap(w => zaehne(w, y, alle4))); }
  bau.viele('Zahnfries', 'zier', zahn, zahnOrte);
  // Rankenwerk: Kreise in jeder Größe zwischen Bogenleisten und Gesims, dazu an Nebenpfeilern, Apsis und Westwand
  const beide = [[1, 1], [-1, 1]], ost = [[1, 1]], ranken = { ranke: [], rosette: [], knospe: [] }, an = (weg, s, y, vor, seiten, r, tief) => { const p = weg(s); return seiten.map(([a, b]) => { const q = drehung((p.x - p.nx * vor) * a, y, (p.z - p.nz * vor) * b, p.nx * a, p.nz * b); return r ? q.multiply(new THREE.Matrix4().makeScale(tief, r, r)) : q; }); };
  const fuelle = (weg, seiten, y0, y1, bogen, rMax, krumm = 0) => { for (const [s, y, r] of fuellen(weg.L, y0, y1, (s, y) => Math.min(99, ...bogen.map(o => bogenAussen({ y0: -99, ...o }, s, y) - 0.17)), rMax)) ranken[r > 0.27 ? 'ranke' : r > 0.14 ? 'rosette' : 'knospe'].push(...an(weg, s, y, krumm ? r * r / 2 / krumm : 0, seiten, r * 0.97, 0.045 + r * 0.06)); };
  const zonen = [[10.72, G - 0.77], [G + 6.42, B - 0.82]], wN = gerade(N.x0, -N.z1, N.x0, -N.z0, 1, 0), wNs = gerade(N.x0, -N.z0, 9.76, -N.z0, 0, -1);
  for (const [i, [y0, y1]] of zonen.entries()) {
    const rm = i ? 0.45 : 0.42; fuelle(wArk, beide, y0, y1, arkW.filter(o => (o.yk > G) === !!i), rm); fuelle(wEx, alle4, y0, y1, exW.filter(o => (o.yk > G) === !!i), rm, E.r);
    for (const w of [wPf, wPs, wN, wNs]) fuelle(w, alle4, y0, y1, [], rm);
  }
  fuelle(wAp, ost, zonen[0][0], G - 0.42, apS.map(s => ({ s, w: 0.8, yk: 10.5 })), 0.42, Ap.r); fuelle(wWest, ost, zonen[0][0], G - 0.42, [], 0.42);
  for (const [n, g] of Object.entries(rankenformen())) bau.viele('Rankenwerk ' + n, 'zier', g, ranken[n]);
  // Brüstungsplatten zwischen den Sockeln der Empore, Konsolen unter den äußeren Enden der Bogenleisten
  bau.viele('Brüstung', 'zier', gitterplatte(obenB - 0.95, 0.99), Array.from({ length: 7 }, (_, i) => an(wArk, (i + 0.5) * obenB, G + 0.05, -0.5, beide)).flat());
  bau.viele('Brüstung Exedra', 'zier', gitterplatte(exO - 0.95, 0.99, 0.26), Array.from({ length: 7 }, (_, i) => an(wEx, sVon + (i + 0.5) * exO, G + 0.05, -0.405, alle4)).flat());
  bau.viele('Gesimsenden', 'zier', new THREE.BoxGeometry(0.5, 0.79, 0.12).translate(-0.25, -0.39, 0), [G, B].flatMap(y => [0.05, wEx.L - 0.05].flatMap(s => an(wEx, s, y, 0, alle4))));   // schließen die offenen Enden der Nischengesimse
  const enden = (weg, seiten, liste) => [...new Set(liste.map(o => o.yk))].flatMap(yk => { const l = liste.filter(o => o.yk === yk), a = l[0], b = l.at(-1); return [a.s - a.w - 0.075, b.s + b.w + 0.075].flatMap(s => an(weg, s, yk, 0, seiten)); });
  bau.viele('Konsolen', 'zier', konsole(), [...enden(wArk, beide, arkW), ...enden(wEx, alle4, exW)]);

  // ---- Spiegeln und einfügen
  for (const [stoff, l] of Object.entries(viertel)) bau.dazu(stoff, vierfach(l));
  for (const [stoff, l] of Object.entries(seite)) bau.dazu(stoff, zweifach(l));

  // ---- Säulen
  const S = M.saeulen, ES = M.emporeSaeulen, gross = saeule(S.h, S.r), porphyr = saeule(E.saeuleH, E.saeuleR), klein = saeule(ES.h, ES.r), xs = A.x + A.dicke / 2;
  const hauptOrte = orte([0.5, 1.5].map(i => [xs, 0, i * 2 * P.z0 / 5])), emporeOrte = orte(Array.from({ length: 3 }, (_, i) => [xs, G + ES.sockel, (i + 0.5) * obenB]));
  const exOrt = s => { const p = wEx(s); return [p.x + p.nx * 0.5, 0, p.z + p.nz * 0.5]; }, exDreh = (s, y) => { const p = wEx(s), q = exOrt(s); return alle4.map(([a, b]) => drehung(q[0] * a, y, q[2] * b, p.nx * a, p.nz * b)); }, exKopfU = [1, 2].flatMap(i => exDreh(sVon + i * exU, 0)), exKopfO = [1, 2, 3, 4, 5, 6].flatMap(i => exDreh(sVon + i * exO, G + ES.sockel)), exUnten = orte([1, 2].map(i => exOrt(sVon + i * exU))), exOben = orte(Array.from({ length: 6 }, (_, i) => { const p = exOrt(sVon + (i + 1) * exO); return [p[0], G + ES.sockel, p[2]]; }));
  bau.viele('Säulen grün', 'gruen', gross.schaft, hauptOrte); bau.viele('Kapitelle groß', 'weiss', gross.kopf, hauptOrte); bau.viele('Basen groß', 'weiss', gross.fuss, hauptOrte); bau.viele('Kämpfer groß', 'weiss', kaempfer(A.dicke + 0.14).translate(0, S.h, 0), hauptOrte);
  bau.viele('Säulen Porphyr', 'porphyr', porphyr.schaft, exUnten); bau.viele('Kapitelle Porphyr', 'weiss', porphyr.kopf, exKopfU); bau.viele('Basen Porphyr', 'weiss', porphyr.fuss, exUnten); bau.viele('Kämpfer Porphyr', 'weiss', kaempfer(1.14).translate(0, E.saeuleH, 0), exKopfU);
  bau.viele('Säulen Empore', 'gruen', klein.schaft, [...emporeOrte, ...exOben]); bau.viele('Kapitelle Empore', 'weiss', klein.kopf, [...emporeOrte, ...exKopfO]); bau.viele('Basen Empore', 'weiss', klein.fuss, [...emporeOrte, ...exOben]);
  bau.viele('Ringe groß', 'goldglanz', gross.ringe, hauptOrte); bau.viele('Ringe Porphyr', 'goldglanz', porphyr.ringe, exUnten); bau.viele('Ringe Empore', 'goldglanz', klein.ringe, [...emporeOrte, ...exOben]);
  const sockel = new THREE.BoxGeometry(0.95, ES.sockel, 0.95).translate(0, -ES.sockel / 2, 0); sockel.setAttribute('uv', sockel.attributes.uv);
  bau.viele('Sockel Empore', 'weiss', sockel, [...emporeOrte, ...exKopfO]);

  // ---- Acht Rundschilde mit Fotos der echten Tafeln: vier an den Hauptpfeilern, je zwei neben Apsis und Westjoch. Plätze nachempfunden.
  // Reihenfolge (= Felder in bilder\schilde.jpg): Südwest Uthman, Hasan · Nordwest Ali, Husain · Südost Abu Bakr, Allah · Nordost Umar, Muhammad
  const scheibe = new THREE.CylinderGeometry(M.schild.r, M.schild.r, 0.14, 56), reif = new THREE.TorusGeometry(M.schild.r - 0.12, 0.13, 8, 56).rotateX(PI / 2);
  const haengt = (x, z, nx, nz) => new THREE.Matrix4().compose(new THREE.Vector3(x, M.schild.y, z), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(nx, nz))), new THREE.Vector3(1, 1, 1));   // um die eigene Achse gedreht: x am Bauteil = rechts, -z = oben (für das Foto)
  // Die vier großen hängen gerade vor dem Pfeiler, oben 4 Grad nach vorn geneigt (seitlich gedreht steckten sie in der Wand; prüfen: node werkzeug/schilde.mjs)
  const schildOrte = [[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([a, b]) => [haengt(a * (P.x0 - 0.44), b * 14.75, -a, 0).multiply(new THREE.Matrix4().makeRotationX(4 * GRAD)), haengt(a * 9.3, b * 29.2, -a * 0.45, -b)]);
  bau.viele('Rundschilde', 'schild', scheibe, schildOrte); bau.viele('Schildrahmen', 'goldglanz', reif, schildOrte.map(q => q.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.08, 0))));

  const stuecke = stueckeBauen(bau);
  return { ...stuecke, saeulen: { unten: hauptOrte.length + exUnten.length, oben: emporeOrte.length + exOben.length }, schilde: schildOrte.length, kuppelfenster: K.fenster };
}
