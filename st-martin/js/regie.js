// Regie: Kapitel, Bauzustände, Jahreszeiten, Sonnenstand, Kamera. Idee, Kapitel und Texte: Vorlage „St. Martin in Landshut in 3D“; Zeiten richten sich nach der Sprecherstimme (ton/zeit.json).
import * as THREE from 'three';
import { U, glatt, klemm, misch, himmelRechnen, himmelStand, umgebungSetzen } from './grund.js';
import { alter } from './stoffe.js';
import { AB } from './kirche.js'; import { abglanz } from './sicht.js';
import { STADT } from './stadt.js';
import { BURG } from './landschaft.js';
import { XW, XO, XC, XA, ZP, TX, TR, CTR, FI, CFI, TK } from './mass.js';
const { sin, cos, abs, max, min, PI, exp, floor } = Math;
export const ZEIT = await (await fetch('ton/zeit.json')).json(), KAP = ZEIT.kapitel, ENDE = ZEIT.dauer, kap = Object.fromEntries(KAP.map(k => [k.id, k]));
const satz = (id, i) => kap[id].text[min(i, kap[id].text.length - 1)];
export const am = (id, f) => kap[id].t0 + (kap[id].t1 - kap[id].t0) * f, S0 = (id, i, d = 0) => satz(id, i)[0] + d, S1 = (id, i, d = 0) => satz(id, i)[1] + d;
const verlauf = weich => (...p) => t => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) { const [a, v] = p[i - 1], [b, w] = p[i]; return v + (w - v) * (weich ? glatt(a, b, t) : (t - a) / (b - a)); } return p[p.length - 1][1]; }, spur = verlauf(true), linear = verlauf(false), wechsel = (n, id) => [[kap[id].t0 - 1.4, n - 1], [kap[id].t0 + 2.6, n]];
const HB = misch(S0('heute', 0), S1('heute', 0), .5), FERTIG = 999, ZUG0 = S0('hochzeit', 0, -2), ZUG1 = am('hochzeit', 1), H0 = S0('heute', 1, -1), H1 = S1('heute', 1, 3);
// Jahreszeit: 0 Frühling, 1 Sommer, 2 Herbst, 3 Winter (fortlaufend gezählt)
export const V = {
  saison: spur([0, 1], [kap.chor.t0 - 1.4, 1], [kap.chor.t0 + 2.6, 4], ...wechsel(5, 'halle'), ...wechsel(6, 'dach'), ...wechsel(7, 'turm'), [S0('turm', 1, 3), 7], [am('turm', 1) - 1.5, 8], [kap.hochzeit.t0 + 2.6, 10], [kap.innen.t0 - 1.4, 10], [kap.innen.t0 + 1, 12], ...wechsel(13, 'spitze'), [kap.zeiten.t0 - 1.4, 13], [kap.zeiten.t0 + 2.6, 15], [kap.heute.t0 - 1.4, 15], [kap.heute.t0 + 1, 17], [S0('heute', 2, 0), 17], [S0('heute', 2, 2.2), 18], [S0('heute', 2, 3.2), 18], [S0('heute', 2, 5.4), 19], [S0('heute', 2, 6.6), 19], [S0('heute', 2, 9), 20]),
  alt: linear([am('chor', .9), 34], [am('halle', .45), -2]),
  pfahl: linear([S0('chor', 0, 4), -5], [S0('chor', 1, 1), 1.2]),
  chor: linear([S1('chor', 1, 0), -1.5], [am('chor', 1) + 1, CTR + 1.5], [am('chor', 1) + 1.01, FERTIG]),
  chorH: linear([am('halle', 0) + 1, CTR - 1], [am('halle', .25), CFI + 4], [am('halle', .25) + .01, FERTIG]),
  chorD: linear([am('halle', .2), CTR - 1], [am('halle', .5), CFI + 5], [am('halle', .5) + .01, FERTIG]),
  halle: linear([am('halle', .04), -12], [am('halle', 1), 34], [S1('dach', 0, 0), 68], [S1('dach', 0, .01), FERTIG]), vor: linear([am('halle', .04), .5], [am('halle', 1), .5], [S1('dach', 0, 0), 0]),
  halleH: linear([S1('dach', 0, -2), TR - 1], [S0('dach', 1, 4), FI + 4], [S0('dach', 1, 4.01), FERTIG]),
  halleD: linear([S0('dach', 1, 2), TR - 1], [S1('dach', 1, 0), FI + 2], [S1('dach', 1, .01), FERTIG]),
  turm: linear([S0('dach', 1, 0), -1], [am('dach', 1), 14], [am('turm', 1), 46], [kap.innen.t0, 50], [kap.spitze.t0, 84], [S1('spitze', 0, -.6), TK + 2], [S1('spitze', 0, -.59), FERTIG]),
  arbeit: spur([am('chor', .06), 0], [am('chor', .2), 1], [am('turm', .2), 1], [am('turm', .36), .25], [S0('turm', 1, 5), .25], [am('turm', 1), .9], [kap.hochzeit.t0, .9], [kap.hochzeit.t0 + 1, 0], [kap.spitze.t0, 0], [kap.spitze.t0 + .5, .8], [S1('spitze', 0, 0), .8], [S1('spitze', 0, 3), 0]),
  volk: spur([0, .7], [am('chor', .1), .35], [kap.hochzeit.t0, .4], [kap.hochzeit.t0 + 1, 1], [kap.spitze.t0, .6], [kap.heute.t0, .7], [kap.heute.t0 + 2, 1]),
  zug: t => max(glatt(ZUG0, ZUG0 + 1, t) * (1 - glatt(ZUG1 - .5, ZUG1 + .5, t)), glatt(H0, H0 + 1, t) * (1 - glatt(H1 - .5, H1 + 1, t))),
  zugpos: t => t < kap.heute.t0 ? 86 + (t - ZUG0) * 1.02 : 60 + (t - H0) * 1.02,
  geruest: spur([am('chor', .5), 0], [am('chor', .7), 1], [S1('spitze', 0, 0), 1], [S1('spitze', 0, 3), 0]),
  kran: spur([am('chor', .55), 0], [am('chor', .75), 1], [S1('spitze', 0, -2), 1], [S1('spitze', 0, 2), 0]),
  alter: spur([am('dach', 0), 0], [am('spitze', 1), .2], [am('zeiten', .5), .6], [am('heute', .1), 1]) };
export const jahr = t => { const k = KAP.find(k => t < k.t1) ?? KAP[KAP.length - 1]; return k.id === 'heute' ? 'Heute' : k.id === 'hochzeit' ? 'Nov. 1475' : '' + Math.round(misch(k.von, k.bis, klemm((t - k.t0) / (k.t1 - k.t0 - 1)))); };
// Licht: Zeit, Sonne Azimut (0 = Süden, + = Osten), Höhe, Wolken, Trübung, Nacht, Dunst, Belichtung
const L = [[0, 70, 20, .45, 1.4, 0, 1, 1], [am('stadt', .9), 40, 38, .4, 1, 0, .8, 1], [am('chor', .15), 78, 16, .5, 1.5, 0, 1.3, 1], [am('chor', .9), 50, 34, .42, 1.1, 0, .9, 1], [am('halle', .3), 20, 52, .4, 1, 0, .7, 1], [am('halle', .95), -40, 40, .4, 1, 0, .8, 1], [am('dach', .2), -60, 22, .55, 1.6, 0, 1.2, 1], [am('dach', .95), -72, 12, .5, 1.9, 0, 1.3, 1], [am('turm', .15), 30, 15, .72, 1.4, 0, 1.6, 1], [am('turm', .9), 10, 21, .6, 1.3, 0, 1.3, 1], [am('hochzeit', .1), -30, 26, .45, 1.3, 0, 1.1, 1], [am('hochzeit', .95), -52, 18, .45, 1.5, 0, 1.1, 1], [kap.innen.t0 + .2, 40, 36, .35, 1, 0, .8, 2.6], [kap.innen.t1 - .2, 30, 40, .35, 1, 0, .8, 2.6], [am('spitze', .1), 55, 34, .4, 1, 0, .8, 1], [am('spitze', .9), 20, 54, .38, 1, 0, .7, 1], [am('zeiten', .15), -40, 15, .7, 1.5, 0, 1.6, 1], [am('zeiten', .9), -62, 9, .55, 1.9, 0, 1.4, 1.1], [am('heute', .06), 60, 30, .42, 1, 0, .8, 1], [S1('heute', 1, 0), 20, 52, .4, 1, 0, .7, 1], [S0('heute', 2, 2), -30, 34, .5, 1.3, 0, 1, 1], [S0('heute', 2, 5), -20, 20, .7, 1.4, 0, 1.5, 1], [S0('heute', 2, 9), -55, 26, .45, 1.2, 0, .9, 1], [ENDE, -76, 8, .5, 1.8, 0, 1, 1.4]];
const SZENEN = [[[0, -430, 150, -250, -20, 20, 60], [S1('stadt', 0), -40, 60, -200, -8, 18, 60], [am('stadt', 1), -96, 30, -72, -8, 9, 0], [S0('chor', 0, 3), 118, 34, 62, 36, 1, 0], [S1('chor', 1), 62, 8, 20, 38, 0, 0], [S1('chor', 2), 124, 40, 66, 34, 13, 0], [am('chor', 1), 132, 52, -58, 30, 16, 0], [S1('halle', 0), 66, 62, 112, -4, 14, 0], [S1('halle', 1), -52, 54, 104, -6, 15, 0], [S1('halle', 2), -92, 40, 26, -8, 17, 0], [S1('dach', 0), -112, 62, -84, -5, 24, 0], [am('dach', 1), 86, 82, -112, 0, 34, 0], [S0('turm', 0, 3), -150, 50, 72, TX, 14, 0], [am('turm', 1), -128, 36, -52, TX, 20, 0]],
  [[kap.hochzeit.t0, -65, 15, 168, -61, 16, 30], [S0('hochzeit', 0, 3), -66.5, 3.4, 118, -61, 7, 40], [S1('hochzeit', 0), -69, 8, 74, -56, 12, -10], [S1('hochzeit', 1), -71, 30, 58, -42, 24, 0], [kap.innen.t0, -73, 42, 52, -40, 26, 0]],
  [[kap.innen.t0, XW + 3, 1.8, .4, XO, 8, 0], [S1('innen', 0), XW + 18, 3, -.6, XO, 13, 0], [S0('innen', 1, 2), XO - 30, 4, .6, XO + 4, 13, 0], [kap.innen.t1, XO - 20, 5, .4, XO + 4, 15, 0]],
  [[kap.innen.t1, -128, 70, 92, TX, 72, 0], [S1('spitze', 0), -104, 118, 64, TX, 108, 0], [am('spitze', 1), -196, 62, 134, TX, 62, 0], [am('zeiten', .4), -250, 34, -150, TX, 50, 0], [kap.zeiten.t1, -120, 22, -210, TX, 48, 0]],
  [[kap.heute.t0, -330, 30, -350, TX, 50, 0], [HB, -300, 40, -250, TX, 56, 0]],
  [[HB, BURG.x + 46, BURG.y + 74, BURG.z + 120, TX, 50, 0], [S1('heute', 0, .5), BURG.x - 30, BURG.y + 44, BURG.z - 100, TX, 58, 0], [S1('heute', 1, 0), -70, 5, 150, -56, 30, 30], [S1('heute', 1, 1.2), -68, 32, 166, -52, 38, 10], [S0('heute', 2, 2), -190, 80, 190, -30, 48, 0], [S0('heute', 3, 0), -260, 110, 60, -30, 50, 0], [ENDE, -400, 170, 310, -20, 44, 0]]];
export const SCHNITTE = SZENEN.slice(1).map(s => s[0][0]);
export function kameraBei(t) { let n = 0; while (n < SCHNITTE.length && t >= SCHNITTE[n]) n++; const K = SZENEN[n]; let i = 0; while (i < K.length - 2 && K[i + 1][0] < t) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = klemm((t - a[0]) / h), p = K[i - 1], q = K[i + 2], o = [], u2 = u * u, u3 = u2 * u; for (let k = 1; k < 7; k++) { const m0 = p ? (b[k] - p[k]) / (b[0] - p[0]) * h : (b[k] - a[k]) * .6, m1 = q ? (q[k] - a[k]) / (q[0] - a[0]) * h : (b[k] - a[k]) * .5; o.push((2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * m1); } o.innen = n === 2; o.szene = n; return o; }
export const MARKEN = [[S0('stadt', 0, 5), S1('stadt', 0, 0), 'Burg Trausnitz', BURG.x - 12, BURG.y + 30, BURG.z - 30], [S0('stadt', 1, 1), S1('stadt', 1, 0), 'Erste Martinskirche', -10, 18, 0], [S0('chor', 1, .4), S1('chor', 1, .4), 'Pfähle aus Nadelholz', XC, 1.5, 0], [S0('chor', 2, 2.5), S1('chor', 2, .6), 'Chor', XC - 6, CTR + 2, 0], [S0('halle', 2, .5), S1('halle', 2, .6), 'Pfeiler, 22 m hoch', 0, 23.5, ZP], [S0('dach', 1, 4.5), S1('dach', 1, .6), 'Dachfirst, rund 54 m', 0, FI + 1, 0], [S0('turm', 0, 2), S1('turm', 0, .4), 'Turm', TX, 16, 0], [S0('innen', 1, 1), S1('innen', 1, .5), 'Chorbogenkreuz, 1495', XO + .4, 21.5, 0], [S0('spitze', 1, .2), S1('spitze', 1, 1.5), '130 m', TX, TK + 1, 0], [HB + .8, S1('heute', 0, .4), 'Burg Trausnitz', BURG.x - 12, BURG.y + 44, BURG.z - 30]];
// Ein Zeitpunkt des Films → alle Regler
export const Z = {};
export function zustand(t, uhr) {
  for (const k in V) Z[k] = V[k](t); const s = Z.saison, w = [0, 0, 0, 0], i = floor(s) % 4, f = s - floor(s); w[i] = 1 - f; w[(i + 1) % 4] += f; U.saison.value.set(...w); U.schnee.value = glatt(.25, 1, w[3]); U.laub.value = 1 - glatt(.3, .9, w[3]); U.zeit.value = uhr; U.brand.value = 0;
  const setze = (n, h, an = true, ab = -4.5) => { AB[n].p.value = h; const v = an && h > ab; for (const m of AB[n].netze) m.visible = v; };
  setze('alt', t < am('chor', .9) ? FERTIG : Z.alt, t < am('halle', .46)); setze('pfahl', Z.pfahl > 1.15 ? FERTIG : Z.pfahl, t > S0('chor', 0, 4) && t < am('halle', .3));
  setze('chor', Z.chor, t > S1('chor', 1, 0)); setze('chorH', Z.chorH, t > am('halle', 0) + 1); setze('chorD', Z.chorD, t > am('halle', .2)); setze('chorG', FERTIG, t > am('halle', .5)); AB.chor.deck.value = t > am('halle', .5) ? 1 : 0;
  setze('halle', Z.halle, t > am('halle', .04), -16); AB.halle.vor.value = Z.vor; setze('halleH', Z.halleH, t > S1('dach', 0, -2)); setze('halleD', Z.halleD, t > S0('dach', 1, 2)); setze('halleG', FERTIG, t > S1('dach', 1, 0)); AB.halle.deck.value = t > S1('dach', 1, 0) ? 1 : 0;
  setze('turm', Z.turm, t > S0('dach', 1, 0)); setze('innen', FERTIG, t > kap.hochzeit.t0);
  const heute = t >= kap.heute.t0; Z.neuzeit = heute; U.garten.value = heute ? 1 : 0; for (const m of STADT.heute) m.visible = heute; for (const m of STADT.frueher) m.visible = !heute; alter.value = Z.alter;
  let a = 0; while (a < L.length - 2 && L[a + 1][0] < t) a++; const p = L[a], q = L[a + 1], g = glatt(p[0], q[0], t), v = p.map((x, k) => misch(x, q[k], g)), az = v[1] * PI / 180, ho = v[2] * PI / 180; U.sonne.value.set(sin(az) * cos(ho), sin(ho), cos(az) * cos(ho)).normalize(); himmelRechnen(U.sonne.value, v[4]);
  const n = v[5], decke = klemm((v[3] - .42) * 2.2), W = v[3] + w[3] * .05, faktor = [misch(1, .016, n), misch(1, .024, n), misch(1, .042, n)]; U.nacht.value = n; U.wolken.value = W; U.dunst.value = .00015 * v[6]; const so = himmelStand.sonne, sf = (1 - decke * .45); U.sonnenfarbe.value.setRGB(so[0] * faktor[0] * sf, so[1] * faktor[1] * sf, so[2] * faktor[2] * sf); U.himmelFaktor.value.setRGB(...faktor); const sn = U.schnee.value; umgebungSetzen(faktor, decke, [misch(.2, .62, sn), misch(.18, .65, sn), misch(.13, .7, sn)]); { const y = max(0, U.sonne.value.y) * .5 + .12, h = himmelStand.sh[0], q = [.62, .50, .39]; abglanz.value.setRGB(...[0, 1, 2].map(k => (so[k] * faktor[k] * sf * y * .30 + h[k] * 1.77 * faktor[k] * .26) * misch(q[k], .7, sn * .6))); } Z.belichtung = v[7]; return Z;
}
export const beben = t => 0;
