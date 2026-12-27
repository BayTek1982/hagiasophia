// Stoffe. Oben die Grundfarben je Material [Farbe, Rauheit, Metall]: mit ihnen rechnet Blender das Licht (werkzeug\licht.bat).
// Darunter die Oberflächen (Schritt 5): gerechnet, kein KI-Bild. Marmorplatten, Goldmosaik, Bodenplatten, Säulenstein, Fenstergitter.
// Schrift und Figuren (Rundschilde, Kuppelrund, Apsis-Mosaik, Engel) stammen aus echten freien Fotos: bilder\, Quellen in QUELLEN.md, zugeschnitten mit werkzeug\fotos.py.
import * as THREE from 'three';
import { uniform, vec2, vec3, float, uv, positionWorld, positionGeometry, normalWorldGeometry, instanceIndex, texture, mod, floor, fract, abs, sin, cos, smoothstep, mix, step, min, max, length, atan, fwidth, select, dot, pow, clamp, pmremTexture, reflectVector, normalView, normalViewGeometry, positionView, positionViewDirection, dFdx, dFdy, cross, sign, normalize } from 'three/tsl';
import { M } from './masse.js';

export const STOFFE = {
  marmor: [0xa9a196, 0.7, 0], boden: [0xbdb8ae, 0.4, 0], gold: [0xb98f45, 0.7, 0], dunkel: [0x6a6052, 0.9, 0],
  goldglanz: [0xc9a24a, 0.4, 0.8], gruen: [0x2c4638, 0.45, 0], porphyr: [0x5b2630, 0.45, 0], weiss: [0xd9d4c8, 0.7, 0], zier: [0xc9c2b2, 0.6, 0], leiste: [0xd9d4c8, 0.7, 0], stueck: [0xd9d4c8, 0.7, 0], schild: [0x13281c, 0.8, 0], tuer: [0x3b2d1c, 0.6, 0.3],
  schirm: [0x4a4238, 0.9, 0], gitterwerk: [0x9a7a34, 0.5, 0.6], fenster: [0xffffff, 1, 0], eisen: [0x6a5428, 0.4, 0.8], lampe: [0xfff0d0, 0.3, 0],
};
// Große Flächen bekommen eine eigene Lichtkarte, alles andere (Säulen, Schilde, Türen) fragt das Lichtgitter im Raum ab.
export const LICHTKARTE = ['marmor', 'gold', 'boden', 'dunkel', 'stueck'];
// Diese Teile nimmt die Lichtrechnung nicht mit (Glas lässt das Licht durch, Leuchter sind zu fein); sie werfen auch keinen Schatten
export const OHNE_LICHT = ['fenster', 'eisen', 'lampe'];
// Lichtgitter: an jedem Punkt Licht aus sechs Richtungen, alle 2 m
export const GITTER = { von: [-36, 0.6, -42.6], bis: [36, 54.6, 38.4], zahl: [37, 28, 41] };
// Licht: Sonne (three.js = Blender), Himmel als Leuchtdichte.
export const LICHT = { sonneFarbe: [1, 0.87, 0.68], sonne: 11, zenit: [0.36, 0.50, 0.78], horizont: [0.95, 0.92, 0.85], schein: [1.0, 0.85, 0.6], himmel: 3.5, scheinStaerke: 4 };

// ---- Rauschbild (kachelbar): R = grobe Wolken, G = feine Wolken, B = Zellen (Abstand zum nächsten Korn), A = Zufall je Punkt
function rauschbild(n = 512) {
  const d = new Uint8Array(n * n * 4), zufall = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const wert = (x, y, P, s) => { const fx = x * P, fy = y * P, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), a = zufall(ix % P, iy % P, s), b = zufall((ix + 1) % P, iy % P, s), c = zufall(ix % P, (iy + 1) % P, s), e = zufall((ix + 1) % P, (iy + 1) % P, s); return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy; };
  const wolke = (x, y, P, s) => { let v = 0, a = 0.5, su = 0; for (let o = 0; o < 5; o++) { v += a * wert(x, y, P << o, s + o); su += a; a *= 0.5; } return v / su; };
  const C = 20, korn = Array.from({ length: C * C }, (_, i) => [zufall(i % C, Math.floor(i / C), 91), zufall(i % C, Math.floor(i / C), 92)]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n, y = j / n, cx = Math.floor(x * C), cy = Math.floor(y * C); let nah = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = korn[((cx + a + C) % C) + ((cy + b + C) % C) * C]; nah = Math.min(nah, Math.hypot(x * C - (cx + a + k[0]), y * C - (cy + b + k[1]))); }
    const o = (j * n + i) * 4; d[o] = 255 * Math.min(1, Math.max(0, (wolke(x, y, 4, 1) - 0.5) * 1.9 + 0.5)); d[o + 1] = 255 * Math.min(1, Math.max(0, (wolke(x, y, 16, 20) - 0.5) * 1.9 + 0.5)); d[o + 2] = 255 * Math.min(1, nah / 1.1); d[o + 3] = 255 * zufall(i, j, 55);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const farbe = hex => { const c = new THREE.Color(hex); return vec3(c.r, c.g, c.b); };
const zahl2 = (a, b) => fract(sin(a.mul(127.1).add(b.mul(311.7))).mul(43758.5453));   // Zufallszahl 0..1 je Feld
const PI = Math.PI, H = M.halb, B = M.bogen, G = M.empore, K = M.kuppel;
// Relief: h = Höhe der Oberfläche in Metern. Die Fläche bleibt glatt, nur Licht und Spiegelung folgen dem Relief (Fugen, Mosaiksteinchen, Bohrwerk).
const relief = (hoehe, weit = 10) => {
  const h = hoehe.mul(clamp(float(weit).div(length(positionView)), 0, 1));   // in der Ferne flacher, sonst blitzen einzelne Bildpunkte
  const dx = dFdx(positionView), dy = dFdy(positionView), n = normalViewGeometry, r1 = cross(dy, n), r2 = cross(n, dx), det = dot(dx, r1);
  const steil = sign(det).mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2))).div(max(abs(det), 1e-9));
  return normalize(n.sub(steil.mul(min(float(0.55).div(max(length(steil), 1e-5)), 1))));   // höchstens etwa 29 Grad geneigt: harte Musterkanten geben sonst helle Striche
};

export const WEIHE = uniform(0);   // 1 = Zustand von 537 (nur Gold, keine Schrift, keine Engel)
export const fotosBereit = [];   // main.js wartet darauf, bevor der Raum für die Spiegelung aufgenommen wird
export function stoffeBauen() {
  const m = {}; for (const [n, [f, rau, metall]] of Object.entries(STOFFE)) m[n] = n === 'fenster' ? new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) : new THREE.MeshStandardNodeMaterial({ color: f, roughness: rau, metalness: metall, side: THREE.DoubleSide });
  const bild = rauschbild(), R = p => texture(bild, p), w = positionWorld;
  const foto = n => { let t; fotosBereit.push(new Promise((ja, nein) => { t = new THREE.TextureLoader().load('bilder/' + n + '.jpg', ja, undefined, () => nein(new Error('Bild fehlt: bilder/' + n + '.jpg'))); })); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const fotos = { schilde: foto('schilde'), kuppel: foto('kuppelrund'), apsis: foto('apsis'), engelG: foto('engel-gesicht'), engelS: foto('engel-stern') };

  const marmorBild = foto('marmor'), MB = p => texture(marmorBild, p); marmorBild.colorSpace = THREE.NoColorSpace; marmorBild.wrapS = marmorBild.wrapT = THREE.RepeatWrapping;   // gerechnet mit werkzeug\marmor.py

  // ---- Marmorwände: Platten in Feldern, je Feld ein Stein, je zwei Nachbarn gespiegelt (wie aufgeschnittene Blöcke; innerhalb einer Platte gespiegelt entstanden Gesichter), darüber Fries; über dem zweiten Gesims Putz
  {
    const p = uv(), y = w.y, feldH = 5.9, feldB = 1.9, yy = select(y.lessThan(G), y.sub(0.3), y.sub(G + 1.1)), t = yy.div(feldH), iy = floor(t), fy = fract(t).mul(feldH), s = p.x.div(feldB), ix = floor(s), fx = fract(s);
    const z = zahl2(floor(ix.div(2)), iy.add(select(y.lessThan(G), 0, 7))), paar = mod(ix, 2), q = vec2(mix(fx, fx.oneMinus(), paar).mul(feldB), fy).add(vec2(z.mul(37.1), z.mul(11.7)));
    const mb = MB(q.mul(vec2(0.3, 0.2))), mf = MB(q.mul(1.1).add(0.37)), wolke = R(q.mul(0.09)).r, band = mb.r, fein = mb.b.mul(0.6).add(mf.b.mul(0.4));
    const wahl = (a, b, c, e) => mix(mix(mix(a, b, step(0.5, z)), c, step(0.62, z)), e, step(0.88, z));
    const hell = wahl(farbe(0xc9c2b4), farbe(0x93a396), farbe(0xcdb48a), farbe(0xb08f84)), dunkel = wahl(farbe(0xa6a39c), farbe(0x5b7263), farbe(0xa98a5c), farbe(0x85605a));
    const stein = mix(mix(mix(dunkel.mul(0.8), hell, band.mul(0.75).add(wolke.mul(0.25))), farbe(0xb5ada0), 0.12).mul(fein.sub(0.5).mul(0.9).add(1)), farbe(0xe9e3d6), mb.g.mul(0.62)).mul(mf.g.mul(0.3).oneMinus());
    const innen = smoothstep(0.035, 0.045, fx).mul(smoothstep(0.035, 0.045, fx.oneMinus())).mul(smoothstep(0.07, 0.09, fy)).mul(smoothstep(5.2, 5.18, fy));
    const rahmen = farbe(0xcbc6bb).mul(R(p.mul(0.4).add(y.mul(0.3))).g.mul(0.25).add(0.82)), fries = mix(farbe(0x44594c), farbe(0x6e4a4a), step(0.5, fract(iy.mul(0.5).add(0.25)))).mul(R(p.mul(0.7)).b.mul(0.6).add(0.6));
    const feld = mix(rahmen, mix(stein, fries, step(5.32, fy)), max(innen, step(5.32, fy).mul(step(fy, 5.82))));
    const gesims = max(step(abs(y.sub(G - 0.17)), 0.19), step(abs(y.sub(B - 0.2)), 0.21)), putz = smoothstep(B + 0.02, B + 0.06, y), sockel = step(y, 0.3);
    const putzFarbe = farbe(0xb99b62).mul(R(w.xz.mul(0.05).add(y.mul(0.04))).r.mul(0.35).add(0.8));
    const nahSicht = clamp(float(0.03).div(fwidth(p.x).add(fwidth(y))), 0, 1);   // feine Muster in der Ferne ausblenden
    // Grund hinter dem ausgeformten Rankenwerk (js\zier.js): dunkler, gebohrter Stein; an Laibungen und Unterseiten glatt
    const zwischen = (a, b) => step(a, y).mul(step(y, b)), zierZone = max(zwischen(10.45, G - 0.36), zwischen(G + 6.15, B - 0.41)), steht = smoothstep(0.35, 0.2, abs(normalWorldGeometry.y)), loch = smoothstep(0.3, 0.12, R(vec2(p.x, y).mul(1.3)).b);
    const grundLoch = mix(float(0.22), loch, nahSicht).mul(steht), spitze = farbe(0xc2bbac).mul(fein.mul(0.2).add(0.85)).mul(mix(float(0.92), float(0.62), steht)).mul(grundLoch.mul(0.5).oneMinus()), leiste = max(step(abs(y.sub(10.6)), 0.07), step(abs(y.sub(G + 6.3)), 0.07));
    const bruest = zwischen(G + 0.01, G + 1.08);
    const bruestung = farbe(0xd0cabd).mul(fein.mul(0.2).add(0.85)).mul(0.72);
    const wandFarbe = mix(mix(mix(feld, mix(spitze, rahmen.mul(0.8), leiste), zierZone), bruestung, bruest), farbe(0x5c5f5d), sockel);
    m.marmor.colorNode = mix(mix(wandFarbe, rahmen, gesims), putzFarbe, putz);
    m.marmor.roughnessNode = mix(mix(fein.mul(0.14).add(0.16), float(0.6), max(zierZone, bruest)), float(0.9), putz);
    const hPlatte = innen.mul(-0.004).add(fein.mul(0.0012)).add(wolke.mul(0.003)), hZier = grundLoch.mul(-0.012), hBruest = fein.mul(0.0015);
    m.marmor.normalNode = relief(mix(mix(mix(hPlatte, hZier, zierZone), hBruest, bruest), R(w.xz.mul(0.3).add(y.mul(0.37))).g.mul(0.012), putz), 7);
  }

  // ---- Gold: Mosaikgrund mit Wolken und Putzstellen, Kuppel mit 40 Rippen und Scheitelrund, bemalte Bänder an den großen Bögen, verputzte Fensterwände
  {
    const RUND = 6.0, y = w.y, rho = length(w.xz), wolke = R(w.xz.mul(0.07).add(y.mul(0.045))).r, fein = R(vec2(w.x.add(y.mul(0.7)), w.z.sub(y.mul(0.5))).mul(0.8)).g, stein = R(vec2(w.x.add(y.mul(0.7)), w.z.sub(y.mul(0.5))).mul(6)).a;
    const gold = mix(farbe(0xa87a26), farbe(0xf0c45a), wolke.mul(0.65).add(fein.mul(0.45))).mul(stein.mul(0.3).add(0.85));
    const fleck = smoothstep(0.6, 0.66, R(w.xz.mul(0.023).add(y.mul(0.019)).add(0.37)).r).mul(WEIHE.oneMinus()), ocker = farbe(0xc2a468).mul(fein.mul(0.3).add(0.82));
    // Kuppel
    const inKuppel = step(B + H + 0.25, y), phi = atan(w.z, w.x), k = phi.div(2 * PI).mul(K.fenster), zurRippe = float(0.5).sub(abs(fract(k).sub(0.5))).mul(rho.mul(2 * PI / K.fenster));
    const rippe = smoothstep(0.42, 0.34, zurRippe).mul(step(K.mitte + 3.45, y)).mul(step(RUND, rho)).mul(inKuppel), rippeKante = smoothstep(0.05, 0.0, abs(zurRippe.sub(0.36))).mul(step(K.mitte + 3.45, y)).mul(step(RUND, rho)).mul(inKuppel), rippeStrich = step(zurRippe, 0.13).mul(step(0.5, fract(y.mul(0.85)))).mul(rippe);
    const rund = step(rho, RUND).mul(inKuppel).mul(WEIHE.oneMinus()), rundBild = texture(fotos.kuppel, w.xz.div(RUND * 2).add(0.5)).rgb;   // Foto von unten: rechts = Süden, oben = Westen
    // Apsis-Mosaik (Maria mit Kind) in der Halbkuppel der Apsis: quer nach x, in der Höhe nach dem Bogen
    const Ap = M.apsis, ae = y.sub(Ap.wand).div(Ap.r).clamp(-1, 1).asin(), aU = w.x.div(5.2).add(0.5), aV = ae.sub(0.1).div(0.97), inApsis = step(w.z, -Ap.z - 0.5).mul(step(Ap.wand, y)).mul(step(length(vec3(w.x, y.sub(Ap.wand), w.z.add(Ap.z))), Ap.r + 0.4));
    const aRand = smoothstep(0.0, 0.14, aU).mul(smoothstep(1.0, 0.86, aU)).mul(smoothstep(0.0, 0.1, aV)).mul(smoothstep(1.0, 0.88, aV)).mul(inApsis).mul(0), apsisBild = texture(fotos.apsis, vec2(aU, aV)).rgb;
    // Engel (Seraphim) in den vier Zwickeln: Nordost mit Gesicht, die anderen mit Stern (so war es 2010 bis 2019)
    const sx = w.x.sign(), sz = w.z.sign(), eT = abs(w.x).sub(abs(w.z)).mul(Math.SQRT1_2), eU = eT.mul(sx).mul(sz).negate().div(8.4).add(0.5), eV = y.sub(B + 6.6).div(8.4);
    const inZwickel = step(abs(w.x), H - 0.3).mul(step(abs(w.z), H - 0.3)).mul(step(H + 0.15, rho)).mul(step(B, y)).mul(step(y, B + H));
    const eRand = smoothstep(1.0, 0.72, length(vec2(eU, eV).sub(0.5).mul(2))).mul(inZwickel).mul(WEIHE.oneMinus()), nordost = float(0), engelBild = mix(texture(fotos.engelS, vec2(eU, eV)).rgb, texture(fotos.engelG, vec2(eU, eV)).rgb, nordost);
    const tambour = inKuppel.mul(step(y, K.mitte + 0.36)).mul(step(H - 0.05, rho));
    // Bänder an den Bögen: s = Strecke am Bogen, t = quer
    const muster = (s, t, halb) => { const a = abs(fract(s.div(0.95)).sub(0.5)).mul(2), b = abs(t).div(halb), raute = step(a.add(b), 0.78), kern = step(a.add(b), 0.34), rand = step(0.84, b); return mix(mix(mix(farbe(0x1e3d46), farbe(0xd9ae4c), raute), farbe(0x7a2a24), kern), farbe(0xe4dcc8), rand); };
    const rG = length(vec2(w.x, y.sub(B))), tG = abs(w.z).sub(H + 0.1), gurt = step(rG, H - 0.08).mul(step(abs(tG), 0.46)).mul(step(B, y));
    const rS = length(vec2(w.z, y.sub(B))), tS = abs(w.x).sub(16.2), laibung = step(abs(rS.sub(H)), 0.07).mul(step(abs(tS), 0.9)).mul(step(B, y));
    const band = mix(muster(atan(y.sub(B), w.x).mul(H), tG, 0.46), muster(atan(y.sub(B), w.z).mul(H), tS, 0.9), laibung), bandMaske = max(gurt, laibung);
    const wandOben = step(17.0, abs(w.x)).mul(step(abs(w.x), 18.4)).mul(step(B - 0.1, y));   // Fensterwände: heller Putz
    const putz = max(max(fleck.mul(inKuppel.oneMinus()), wandOben), max(tambour, rippe));
    let c = mix(gold, ocker, max(max(fleck.mul(inKuppel.oneMinus()).mul(0.45), wandOben), max(tambour, rippe))); c = mix(c, farbe(0x8d6c30), rippe.mul(0.8)); c = mix(c, farbe(0xe8c468), rippeKante.mul(0.6)); c = mix(c, farbe(0x2e3a34), rippeStrich);
    c = mix(c, rundBild, rund); c = mix(c, farbe(0xd8d0bd), tambour); c = mix(c, apsisBild, aRand); c = mix(c, engelBild, eRand); c = mix(c, band, bandMaske);
    const metall = max(max(putz.mul(0.6), max(aRand, eRand).mul(0.8)), max(bandMaske.mul(0.7), rund)).oneMinus().mul(0.55);
    m.gold.normalNode = relief(stein.mul(0.0012).add(R(vec2(w.x.add(y.mul(0.7)), w.z.sub(y.mul(0.5))).mul(1.7)).g.mul(0.005)).add(wolke.mul(0.03)).add(rippe.mul(0.03)));   // Steinchen stehen leicht schief: das Gold flimmert
    m.gold.colorNode = c; m.gold.metalnessNode = metall; m.gold.roughnessNode = mix(float(0.85), wolke.mul(0.16).add(0.3), metall.div(0.55));
  }

  // ---- Boden: große helle Marmorplatten mit Fugen, vier grüne Bänder quer durch den Raum, Omphalion (Krönungsplatz) im Südosten
  {
    const x = w.x, z = w.z, pb = 1.4, pl = 2.8, sp = floor(x.div(pb)), zz = z.div(pl).add(fract(sp.mul(0.5))), lx = fract(x.div(pb)).mul(pb), lz = fract(zz).mul(pl), zf = zahl2(sp, floor(zz));
    const fuge = min(min(lx, float(pb).sub(lx)), min(lz, float(pl).sub(lz))), fugeMaske = smoothstep(fwidth(fuge).add(0.011), 0.004, fuge).mul(clamp(float(0.02).div(fwidth(fuge).add(0.02)), 0.25, 1));
    const mb = MB(vec2(x.add(zf.mul(5)), z.mul(0.42).add(zf.mul(9))).mul(0.34)), wolke = mb.r, fein = R(vec2(x, z).mul(0.45).add(zf)).g, platte = mix(mix(farbe(0xc9c4b8), farbe(0xe2dccf), zf), farbe(0x8b9198), wolke.mul(0.3)).mul(mb.b.sub(0.5).mul(0.5).add(1.08)).mul(mb.g.mul(0.34).oneMinus());
    const gp = vec2(x, z).mul(0.5), gruenStein = mix(farbe(0x2f4a3a), farbe(0x7f9a86), smoothstep(0.36, 0.14, R(gp.add(R(gp.mul(0.6)).rg.mul(0.3))).b.add(R(gp.mul(1.7)).g.mul(0.25)).sub(0.12)));
    const baender = step(abs(abs(z).sub(3.4)), 0.24).add(step(abs(abs(z).sub(10.2)), 0.24)).mul(step(abs(x), 15.9)).mul(step(w.y, 1));
    // Omphalion
    const o = vec2(x.sub(7.6), z.add(6.2)), a = abs(o), mm = max(a.x, a.y), im = step(mm, 2.9).mul(step(w.y, 1)), r0 = length(o);
    const kreis = (mitte, r) => length(a.sub(mitte)).sub(r), dEcke = kreis(vec2(2.0, 2.0), 0.55), dMitte = min(kreis(vec2(2.15, 0), 0.45), kreis(vec2(0, 2.15), 0.45)), dKlein = min(kreis(vec2(1.2, 2.3), 0.24), kreis(vec2(2.3, 1.2), 0.24)), dGross = r0.sub(1.5);
    const korn = R(vec2(x, z).mul(2.2)).a, feld = farbe(0xc9b78f).mul(fein.mul(0.25).add(0.85));
    let om = feld; om = mix(om, farbe(0x7c868f).mul(korn.mul(0.35).add(0.8)), step(dGross, 0)); om = mix(om, farbe(0x6c2632).mul(korn.mul(0.4).add(0.8)), step(dEcke, 0)); om = mix(om, gruenStein, step(dMitte, 0)); om = mix(om, farbe(0x2c2c34), step(dKlein, 0));
    const linie = step(abs(min(min(dGross, dEcke), min(dMitte, dKlein))), 0.022); om = mix(om, farbe(0x1c1a18), linie); om = mix(om, gruenStein, step(2.66, mm)); om = mix(om, farbe(0xe2dccb), step(abs(mm.sub(2.62)), 0.035));
    let c = mix(platte, farbe(0x4a4640), fugeMaske.mul(0.75)); c = mix(c, gruenStein, baender); c = mix(c, om, im);
    m.boden.normalNode = relief(fugeMaske.mul(-0.003).add(R(vec2(x, z).mul(0.11)).r.mul(0.009)).add(fein.mul(0.0006)));   // alter Boden: leicht wellig, die Spiegelung verzieht sich
    m.boden.colorNode = c; m.boden.roughnessNode = fein.mul(0.1).add(0.07).add(fugeMaske.mul(0.5).mul(im.oneMinus()));
  }

  // ---- Säulen: grüner Brekzienstein (Thessalien) und roter Porphyr. Muster läuft um den Schaft, jede Säule sieht anders aus.
  {
    const pl = positionGeometry, versatz = w.x.sub(pl.x).mul(0.37).add(w.z.sub(pl.z).mul(0.61)),   // positionGeometry: Lage im Bauteil selbst, vor dem Aufstellen
      q = vec2(atan(pl.z, pl.x).mul(0.7).add(versatz), pl.y.add(versatz.mul(1.7)));
    const zelle = R(q.mul(0.33).add(R(q.mul(0.21)).rg.mul(0.3))).b.add(R(q.mul(1.1)).g.mul(0.22)).sub(0.11), zelle2 = R(q.mul(0.8).add(0.31).add(R(q.mul(0.5)).rg.mul(0.2))).b, brocken = smoothstep(0.34, 0.14, zelle), weissStueck = smoothstep(0.16, 0.06, zelle2).mul(0.6);
    m.gruen.colorNode = mix(mix(farbe(0x26352b), farbe(0x5f7566), brocken), farbe(0xaeb3a8), weissStueck).mul(R(q.mul(0.2)).r.mul(0.4).add(0.75)); m.gruen.roughnessNode = float(0.2);
    const punkt = R(q.mul(2.6)).a, punkt2 = R(q.mul(1.1).add(0.5)).b;
    m.porphyr.colorNode = mix(farbe(0x4a1b26), farbe(0xb79a9c), step(0.86, punkt).mul(0.8).add(smoothstep(0.12, 0.05, punkt2).mul(0.5))).mul(R(q.mul(0.25)).r.mul(0.35).add(0.8)); m.porphyr.roughnessNode = float(0.22);
  }
  // ---- Weißer Marmor (Kapitelle, Sockel, Kanzel, Krüge): leichte Adern, in den Vertiefungen der Kapitelle dunkler
  {
    const q = vec2(w.x.add(w.z.mul(0.6)), w.y.add(w.z.mul(0.3))), fein = R(q.mul(0.6)).g, ader = smoothstep(0.03, 0.0, abs(R(q.mul(0.23)).r.sub(0.5))).mul(0.2), bohr = R(q.mul(3.5)).b;
    m.weiss.colorNode = farbe(0xd9d4c8).mul(fein.mul(0.22).add(0.84)).mul(ader.oneMinus()).mul(smoothstep(0.0, 0.25, bohr).mul(0.3).add(0.7)); m.weiss.roughnessNode = fein.mul(0.2).add(0.4); m.weiss.normalNode = relief(smoothstep(0.0, 0.25, bohr).mul(0.012).add(fein.mul(0.002)));
    for (const n of ['leiste', 'stueck']) for (const k of ['colorNode', 'roughnessNode', 'normalNode']) m[n][k] = m.weiss[k];   // gleicher Stein, anderes Licht (licht.js)
    m.zier.colorNode = farbe(0xc9c2b2).mul(0.86).mul(fein.mul(0.3).add(0.8)).mul(smoothstep(0.0, 0.5, positionGeometry.x.negate()).mul(0.12).add(0.88)); m.zier.roughnessNode = fein.mul(0.2).add(0.45);
  }
  // ---- Rundschilde: Fotos der echten Tafeln (acht Felder in bilder\schilde.jpg, Reihenfolge wie in raum.js). Die Schrift ist nicht gemalt, nur entzerrt.
  {
    const r = length(positionGeometry.xz), vorn = step(0.06, positionGeometry.y).mul(step(r, M.schild.r)), i = float(instanceIndex), q = positionGeometry.xz.div(M.schild.r).mul(0.49);
    const st = vec2(mod(i, 4).add(0.5).add(q.x).div(4), floor(i.div(4)).add(0.5).add(q.y).div(2).oneMinus());   // q.y = z am Bauteil: nach unten
    m.schild.colorNode = mix(farbe(0x10241a), texture(fotos.schilde, st).rgb.mul(1.7), vorn); m.schild.metalnessNode = float(0); m.schild.roughnessNode = float(0.7);
  }
  // ---- Vergoldetes Gitter der Sultansloge, Bronzetüren, Decken der Seitenschiffe
  {
    const p = uv(), a = abs(fract(p.x.add(p.y).div(0.17)).sub(0.5)), b = abs(fract(p.x.sub(p.y).div(0.17)).sub(0.5)), stab = max(step(a, 0.13), step(b, 0.13));
    m.gitterwerk.colorNode = mix(farbe(0x0d0a06), farbe(0xc9a24a), stab); m.gitterwerk.metalnessNode = stab.mul(0.8);
    const fx = abs(fract(p.x.div(0.9)).sub(0.5)), fy = abs(fract(p.y.div(1.4)).sub(0.5)), feld = step(fx, 0.4).mul(step(fy, 0.42)), knopf = step(length(vec2(fract(p.x.div(0.9)).sub(0.5).mul(0.9), fract(p.y.div(1.4)).sub(0.5).mul(1.4))), 0.06);
    m.tuer.colorNode = mix(mix(farbe(0x5a4526), farbe(0x2c2114), feld), farbe(0x8a6a34), knopf).mul(R(p.mul(0.5)).g.mul(0.4).add(0.75)); m.tuer.metalnessNode = float(0.7); m.tuer.roughnessNode = float(0.45);
    m.dunkel.colorNode = mix(farbe(0x6e5c3c), farbe(0x9a7e48), R(w.xz.mul(0.08)).r).mul(R(w.xz.mul(0.7)).g.mul(0.3).add(0.8));
  }
  // ---- Fenster: helles Glas in kleinen Scheiben, dunkles Gitter davor. In der Apsis farbiges Glas.
  {
    const p = uv(), bx = 0.42, by = 0.5, gx = p.x.div(bx).add(0.5), gy = p.y.div(by), dx = float(0.5).sub(abs(fract(gx).sub(0.5))).mul(bx), dy = float(0.5).sub(abs(fract(gy).sub(0.5))).mul(by), d = min(dx, dy), breite = fwidth(d).add(0.001);
    const stab = smoothstep(breite.add(0.028), 0.028, d).mul(clamp(float(0.06).div(breite.add(0.03)), 0.35, 1)), zf = zahl2(floor(gx), floor(gy)), glas = vec3(2.5, 2.62, 2.85).mul(zf.mul(0.5).add(0.75));
    const bunt = mix(mix(vec3(2.6, 0.5, 0.35), vec3(0.4, 0.9, 2.6), step(0.3, zf)), mix(vec3(2.6, 2.0, 0.5), vec3(0.5, 2.2, 0.9), step(0.8, zf)), step(0.55, zf)), apsis = step(w.z, -36).mul(step(abs(w.x), 9));
    m.fenster.colorNode = mix(mix(glas, bunt, apsis.mul(0.7)), vec3(0.03, 0.028, 0.025), stab);
  }
  { // Öllampe: warmes Glas, in der Mitte die helle Flamme
    const nv = clamp(dot(normalView, positionViewDirection), 0, 1), hoch = positionGeometry.y.div(0.15).add(1), flamme = pow(nv, 5).mul(smoothstep(0.15, 0.5, hoch)).mul(smoothstep(1.05, 0.6, hoch)); m.lampe.colorNode = vec3(0.12, 0.07, 0.03);
    m.lampe.emissiveNode = mix(vec3(0.62, 0.24, 0.06).mul(hoch.mul(0.5).add(0.45)), vec3(3.4, 2.1, 0.95), flamme); }
   m.goldglanz.roughnessNode = R(w.xy.mul(0.9).add(w.z.mul(0.7))).g.mul(0.2).add(0.28);
  return m;
}

// Spiegelung: der Raum, einmal von der Mitte aus rundum aufgenommen, spiegelt sich in Gold, Marmor und Boden. Dunkle Ecken spiegeln schwächer.
export function spiegelAnlegen(materialien, rundbild, staerke, ort = [0, 9, 0]) {
  // Am Boden: Spiegelstrahl bis zur Raumhülle verfolgen (Kasten des Mittelschiffs), dann stimmt die Lage der Spiegelbilder beim Gehen
  const kasten = r => { const P = positionWorld, rd = r.add(vec3(1e-4)), a = vec3(15.6, 55.6, 38).sub(P).div(rd), b = vec3(-15.6, 0, -42).sub(P).div(rd), t = max(a, b), weit = min(min(t.x, t.y), t.z); return P.add(rd.mul(weit)).sub(vec3(...ort)).normalize(); };
  for (const [n, m] of Object.entries(materialien)) {
    if (!m.isMeshStandardNodeMaterial || n === 'lampe' || n === 'schirm') continue;
    const rau = m.roughnessNode ?? float(m.roughness), metall = m.metalnessNode ?? float(m.metalness), grund = m.colorNode ?? vec3(m.color.r, m.color.g, m.color.b);
    const f0 = mix(vec3(0.04), grund, metall), nv = clamp(dot(normalView, positionViewDirection), 0, 1), fresnel = f0.add(max(vec3(rau.oneMinus()), f0).sub(f0).mul(pow(nv.oneMinus(), 5)));
    const hell = m.lightMapNode ? clamp(dot(m.lightMapNode, vec3(0.9)), 0.08, 1) : float(1);
    const richtung = n === 'boden' ? kasten(reflectVector) : reflectVector;
    const spiegel = pmremTexture(rundbild, richtung, rau).rgb.mul(fresnel).mul(hell).mul(staerke).mul(n === 'boden' ? 2 : 1);
    m.emissiveNode = m.emissiveNode ? m.emissiveNode.add(spiegel) : spiegel; m.needsUpdate = true;
  }
}
