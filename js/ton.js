// Ton: alles im Browser erzeugt, keine Aufnahmen. Raumton, Schritte auf Marmor, selten ein fernes Geräusch, dazu ein sehr langer Nachhall
// (die Hagia Sophia hallt rund zehn Sekunden nach). Taste M schaltet den Ton aus und ein.
export class Ton {
  constructor() { this.an = true; this.k = null; this.weg = 0; this.fuss = 1; this.naechstes = 6; this.inLuft = false; }
  start() {
    if (this.k) { this.k.resume(); return; }
    const k = this.k = new AudioContext(), sr = k.sampleRate;
    this.haupt = k.createGain(); this.haupt.gain.value = this.an ? 1 : 0; this.haupt.connect(k.destination);
    // Nachhall: Rauschen, das über neun Sekunden ausklingt; die Höhen verklingen schneller als die Tiefen
    const dauer = 9, n = Math.floor(sr * dauer), hall = k.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = hall.getChannelData(c); let tief = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = Math.min(0.5, 0.02 + 0.5 * Math.exp(-t * 1.4)); tief += a * ((Math.random() * 2 - 1) - tief); d[i] = tief * Math.exp(-t * 0.62) * Math.min(1, t * 60) * 1.6; } }
    this.hall = k.createConvolver(); this.hall.buffer = hall; const hallLaut = k.createGain(); hallLaut.gain.value = 0.55; this.hall.connect(hallLaut); hallLaut.connect(this.haupt);
    // Rauschen als Vorrat für Schritte und ferne Geräusche
    this.rausch = k.createBuffer(1, sr * 2, sr); const r = this.rausch.getChannelData(0); for (let i = 0; i < r.length; i++) r[i] = Math.random() * 2 - 1;
    // Raumton: sehr leises, dunkles Rauschen, das langsam atmet
    const lang = k.createBuffer(1, sr * 6, sr), l = lang.getChannelData(0); let v = 0; for (let i = 0; i < l.length; i++) { v += 0.02 * ((Math.random() * 2 - 1) - v); l[i] = v * 6; }
    for (let i = 0; i < 2000; i++) { const f = i / 2000; l[i] = l[i] * f + l[l.length - 2000 + i] * (1 - f); }   // Naht der Schleife glätten
    const q = k.createBufferSource(); q.buffer = lang; q.loop = true; q.loopEnd = (l.length - 2000) / sr; const f = k.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = k.createGain(); g.gain.value = 0.05;
    const atem = k.createOscillator(); atem.frequency.value = 0.07; const tiefe = k.createGain(); tiefe.gain.value = 0.02; atem.connect(tiefe); tiefe.connect(g.gain); atem.start();
    q.connect(f); f.connect(g); g.connect(this.haupt); g.connect(this.hall); q.start();
  }
  schalten() { this.an = !this.an; if (this.haupt) this.haupt.gain.setTargetAtTime(this.an ? 1 : 0, this.k.currentTime, 0.05); return this.an; }
  // Kurzer Rauschstoß durch einen Filter: laut, Frequenz, Dauer, Anteil direkt / Hall, links-rechts
  stoss(laut, freq, dauer, direkt = 1, hall = 0.6, seite = 0, art = 'bandpass', guete = 1.2) {
    const k = this.k, t = k.currentTime, q = k.createBufferSource(); q.buffer = this.rausch; const f = k.createBiquadFilter(); f.type = art; f.frequency.value = freq; f.Q.value = guete;
    const g = k.createGain(); g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer); const p = k.createStereoPanner(); p.pan.value = seite;
    q.connect(f); f.connect(g); g.connect(p); const a = k.createGain(); a.gain.value = direkt; p.connect(a); a.connect(this.haupt); const b = k.createGain(); b.gain.value = hall; p.connect(b); b.connect(this.hall);
    q.start(t, Math.random() * 1.5, dauer + 0.05);
  }
  tritt(staerke) {
    this.fuss = -this.fuss; const v = 0.9 + Math.random() * 0.25;
    this.stoss(0.16 * staerke, 1500 * v, 0.045, 1, 0.5, this.fuss * 0.12); this.stoss(0.2 * staerke, 170 * v, 0.09, 1, 0.35, this.fuss * 0.12, 'lowpass', 0.7);
  }
  // Wird in jedem Bild gerufen: Schritte nach zurückgelegtem Weg, Landung nach einem Sprung, ab und zu ein fernes Geräusch
  schritt(l, dt, laeuft) {
    if (!this.k || !laeuft) return;
    if (l.amBoden) { if (this.inLuft) { this.tritt(1.6); this.weg = l.weg; } else if (l.weg - this.weg > (Math.hypot(l.vx, l.vz) > 2.6 ? 1.05 : 0.75)) { this.weg = l.weg; this.tritt(Math.hypot(l.vx, l.vz) > 2.6 ? 1.35 : l.auge < 1.4 ? 0.45 : 1); } }
    this.inLuft = !l.amBoden; this.naechstes -= dt;
    if (this.naechstes < 0) {
      this.naechstes = 14 + Math.random() * 22; const s = Math.random() * 2 - 1;
      if (Math.random() < 0.55) this.stoss(0.5, 90 + Math.random() * 60, 0.25, 0, 0.5, s, 'lowpass', 0.7);   // ferne Tür, dumpfer Schlag
      else for (let i = 0; i < 9; i++) setTimeout(() => this.k && this.stoss(0.05, 2600 + Math.random() * 900, 0.035, 0, 0.5, s), i * (70 + Math.random() * 25));   // Flügelschlag einer Taube hoch oben
    }
  }
}
