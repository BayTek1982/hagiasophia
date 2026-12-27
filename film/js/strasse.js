// Verlauf der Küstenstraße (innen an der Seemauer) mit Höhen
import * as THREE from 'three';
import { hoehe } from './landschaft.js';
const { sin, hypot, max } = Math;
const rand = []; for (let z = -392; z <= 330; z += 12) rand.push([318 + 34 * sin(z * .012) - 17, z]); for (const [x, z] of [[262, 352], [250, 366], [234, 375]]) rand.push([x, z]); for (let x = 214; x >= -815; x -= 12) rand.push([x, 397 + 28 * sin(x * .011) - 17]);
export const WEG = []; { let s = 0; const kurve = new THREE.CatmullRomCurve3(rand.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = 420, P = kurve.getSpacedPoints(n); P.forEach((p, i) => { const a = P[max(0, i - 1)], b = P[Math.min(n, i + 1)], l = hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; if (i) s += hypot(p.x - a.x, p.z - a.z); let y = -99; for (const q of [-7, -3.5, 0, 3.5, 7]) y = max(y, hoehe(p.x - dz * q, p.z + dx * q)); WEG.push({ x: p.x, z: p.z, dx, dz, s, y }); }); for (let k = 0; k < 6; k++) { const y = WEG.map(w => w.y); WEG.forEach((w, i) => { w.y = max(y[i], (y[max(0, i - 1)] + y[Math.min(n, i + 1)]) / 2); }); } WEG.forEach(w => { w.y += .25; }); }
export const strassenNaehe = (x, z) => { let m = 1e9; for (let i = 0; i < WEG.length; i += 2) m = Math.min(m, hypot(WEG[i].x - x, WEG[i].z - z)); return m; };
