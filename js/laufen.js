// Zu Fuß durch den Hauptraum: reine Rechnung ohne Bild, damit das Prüfskript sie direkt testen kann.
import { M, aufFlaeche, bodenhoehe } from './masse.js';

export class Laeufer {
  constructor() {
    Object.assign(this, { x: M.start.x, z: M.start.z, vy: 0, vx: 0, vz: 0, gier: M.start.gier, nick: M.start.nick, auge: M.auge, weg: 0, amBoden: true, beruehrt: '' });
    this.y = bodenhoehe(this.x, this.z);
  }
  // e: { vor, seite (je -1..1), rennen, ducken, springen }
  schritt(dt, e) { while (dt > 1e-6) { const d = Math.min(dt, 1 / 60); this.teil(d, e); dt -= d; } }
  teil(dt, e) {
    const tempo = e.ducken ? 0.9 : e.rennen ? 4.2 : 1.7, n = Math.hypot(e.vor, e.seite) || 1, k = Math.min(1, n) / n;
    const s = Math.sin(this.gier), c = Math.cos(this.gier);
    const zx = (-s * e.vor + c * e.seite) * k * tempo, zz = (-c * e.vor - s * e.seite) * k * tempo;
    const f = 1 - Math.exp(-dt * (this.amBoden ? 10 : 2));
    this.vx += (zx - this.vx) * f; this.vz += (zz - this.vz) * f;
    const ax = this.x, az = this.z, nx = ax + this.vx * dt, nz = az + this.vz * dt;
    this.beruehrt = '';
    if (aufFlaeche(nx, nz)) { this.x = nx; this.z = nz; }
    else {   // an der Wand entlanggleiten
      this.beruehrt = 'Wand';
      if (aufFlaeche(nx, az)) { this.x = nx; this.vz = 0; } else if (aufFlaeche(ax, nz)) { this.z = nz; this.vx = 0; } else { this.vx = this.vz = 0; }
    }
    this.weg += Math.hypot(this.x - ax, this.z - az);
    const boden = bodenhoehe(this.x, this.z);
    if (this.amBoden && e.springen) { this.vy = 3.1; this.amBoden = false; }
    if (this.amBoden) { this.y = boden; this.vy = 0; }
    else { this.vy -= 9.81 * dt; this.y += this.vy * dt; if (this.y <= boden) { this.y = boden; this.vy = 0; this.amBoden = true; } }
    this.auge += ((e.ducken ? M.augeGeduckt : M.auge) - this.auge) * (1 - Math.exp(-dt * 9));
  }
}
