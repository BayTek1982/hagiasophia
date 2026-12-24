// Alle Maße der Hagia Sophia in Metern. Bild, Berührung und Prüfskript rechnen mit denselben Zahlen.
// x: quer (positiv = Süden, rechts beim Blick zur Apsis), y: hoch (0 = Marmorboden), z: längs (negativ = Osten mit Apsis, positiv = Westen mit Kaisertür)
// B = belegt (Quelle in PLAN.md), G = am Grundriss oder Längsschnitt gemessen (STAND.md), N = nachempfunden
export const M = {
  halb: 15.5,                                 // G/B: halbes Kuppelquadrat (31 m)
  kuppel: { scheitel: 55.6, fenster: 40, fensterB: 1.3, fensterUnten: 40.6, fensterKaempfer: 42.6, ring: 39.0 },   // B: Scheitel, 40 Fenster; Fenstermaße N
  bogen: 23.5,                                // G: zweites Gesims, Anfang der großen Bögen und Halbkuppeln
  empore: 13.2,                               // G: Emporenboden, erstes Gesims
  pfeiler: { x0: 15.5, x1: 21.1, z0: 10.8, z1: 18.7 },   // G (z1: bis zum Ansatz der Exedra)
  arkade: { x: 17.1, dicke: 1.2 },            // G: Säulenlinie 1,6 m hinter der Pfeilerkante
  saeulen: { z: [2.15, 6.5], h: 10.4, r: 0.55 },   // G: Lage; B: Höhe 10,4 m; Dicke N
  emporeSaeulen: { n: 6, h: 4.9, sockel: 1.2, r: 0.33 },   // B: Höhe; Anzahl aus dem Gedächtnis, Sockel N
  exedra: { x: 12.8, z: 24.54, r: 6.25, von: 66.5, bis: -119, offenVon: 25, offenBis: -85, saeuleH: 9.4, saeuleR: 0.47 },   // G; B: Porphyrsäulen 9,4 m, unten 0,94 m dick
  nebenpfeiler: { x0: 7.48, x1: 13.8, z0: 30, z1: 34.8 },   // G
  apsis: { z: 34.8, r: 7.48, wand: 20 },      // G: Lage und Radius; Wandhöhe N
  west: 37.3,                                 // G: Innenseite der Westwand
  aussen: { x: 34.6, ost: 36.45, dicke: 1.2 },   // G
  tympanon: { unten: { n: 7, abstand: 3.3, w: 0.95, y0: 25.5, yk: 29 }, oben: { n: 5, abstand: 3.4, w: 1.1, y0: 31.5, yk: 34.3 } },   // 7 + 5 Fenster aus dem Gedächtnis, Maße G (grob)
  schild: { r: 3.75, y: 17.5 },               // B: 7,5 m Durchmesser (nur einmal belegt); Höhe N
  tuer: { b: 3.6, h: 7 },                     // B: 7 m; Breite N
  sonne: { x: 0.571, y: 0.788, z: 0.231 },     // N: Richtung zur Sonne, 52° hoch, von Süden und etwas von Westen
  // N: Einzelstücke, an denen man nicht vorbeikommt (Kanzel, Gebetsnische, zwei Standleuchter, zwei Marmorkrüge)
  kanzel: { x0: 5.6, x1: 6.9, z0: -34.7, z1: -26.2 }, nische: { x: 0.5, z: -41.1, dreh: -10 }, kruege: [[11.6, 21], [-11.6, 21]], leuchter: [[4.3, -39.6], [-3.3, -40.2]],
  start: { x: 0, z: 33, gier: 0, nick: 0.12 },
  auge: 1.7, augeGeduckt: 1.0, radius: 0.35,
};
M.kuppel.r = M.halb; M.kuppel.mitte = M.kuppel.scheitel - M.halb;   // Halbkugel: Mittelpunkt 40,1 m über dem Boden
M.pendentif = Math.SQRT2 * M.halb;                                  // Kugelradius der Zwickel
M.bogenScheitel = M.bogen + M.halb;                                 // 39,0 m

// Begehbar in Fassung 1: nur der Hauptraum (Kuppelquadrat, beide Halbkuppeln, vier Exedren, Altarraum, Apsis, Westjoch)
const sperren = () => [[M.kanzel.x0, M.kanzel.x1, M.kanzel.z0, M.kanzel.z1], [M.nische.x - 2.9, M.nische.x + 2.9, -43, M.nische.z + 0.75], ...M.kruege.map(([x, z]) => [x - 0.85, x + 0.85, z - 0.85, z + 0.85]), ...M.leuchter.map(([x, z]) => [x - 0.4, x + 0.4, z - 0.4, z + 0.4])];
export function aufFlaeche(x, z, rand = M.radius) {
  for (const [x0, x1, z0, z1] of sperren()) if (x > x0 - rand && x < x1 + rand && z > z0 - rand && z < z1 + rand) return false;
  const ax = Math.abs(x), az = Math.abs(z), E = M.exedra, N = M.nebenpfeiler, P = M.pfeiler;
  if (az <= P.z0 - rand && ax < M.arkade.x - 0.75 - rand) return true;                       // zwischen den Säulenreihen
  if (ax < M.halb - rand && az < P.z1) return true;                                           // zwischen den Hauptpfeilern
  if (az >= M.halb && Math.hypot(x, az - M.halb) < M.halb - rand) return true;                // unter den Halbkuppeln
  if (Math.hypot(ax - E.x, az - E.z) < E.r - rand) return true;                               // Exedren
  if (ax < N.x0 - rand && az >= 28 && (z < 0 ? az <= M.apsis.z : az < M.west - rand)) return true;   // Altarraum und Westjoch
  if (z < 0 && Math.hypot(x, z + M.apsis.z) < M.apsis.r - rand) return true;                   // Apsis
  return false;
}
export const bodenhoehe = () => 0;
