// Maße von St. Martin in Metern. x = Osten (Chor), z = Süden, y = hoch; 0 = Kirchenboden. Quellen: QUELLEN.md
export const JO = 6, NJ = 9, XW = -32, XO = XW + NJ * JO;             // Langhaus: neun Joche, innen rund 54 m
export const ZP = 5.75, ZW = 11.8, WD = 1.3, ZA = ZW + WD, KT = 2.2;   // Pfeilerachse, Hochwand innen, Wanddicke, Hochwand außen, Tiefe der Kapellen (innen 28,65 m breit)
export const GW = 22, GS = 28.8, TR = 30.2, FI = 54;                  // Kämpfer, Gewölbescheitel 28,80 m, Traufe, First (First geschätzt)
export const JC = 5.4, NC = 4, XC = XO + NC * JC, CZ = 5.75, CA = CZ + 1.3, RA = CZ / 0.9239, XA = XC + RA * 0.3827;   // Chor: vier Joche und 5/8-Schluss
export const CGW = 21.5, CGS = 28.8, CTR = 30.2, CFI = 41.5;          // Chor: Kämpfer, Scheitel, Traufe, First
export const TB = 7, TX = XW - TB - 0.3, TS = [0, 12, 25, 34, 43.5], T8 = [43.5, 56, 68, 79, 90, 100], TH = 127.9, TK = 130.08;   // Turm: halbe Breite, Mitte, Geschosse im Quadrat, im Achteck, Helmspitze, Kreuz
