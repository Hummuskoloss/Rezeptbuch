// Bildgüte: so fein, wie die Grafikkarte flüssig malen kann. Gemessen wird die Zeit von Bild zu Bild, geändert wird in Stufen.
// Punkte des Gemäldes, Dichte der Striche, feinste Pinsellage, mager (ohne den letzten Wisch, für Rechner ohne Grafikkarte)
export const STUFEN = [[5.2e6, 1, 1, 0], [3.6e6, 1, 1, 0], [2.5e6, 1, 1, 0], [1.75e6, 1, 1, 0], [1.2e6, 1, 0, 0], [8e5, .95, 0, 0], [5e5, .85, 0, 0], [3e5, .7, 0, 0], [1.7e5, .5, 0, 1]];
const LANGSAM = .021, SCHNELL = .0176, ORT = 'klangfarben-bild';

// Womit anfangen? Mit dem, was beim letzten Mal lief, sonst nach dem Namen der Karte
function anfang(gl) {
  try { const v = localStorage.getItem(ORT); if (v != null && STUFEN[+v]) return +v; } catch {}
  const E = gl.getExtension('WEBGL_debug_renderer_info'), n = String(E ? gl.getParameter(E.UNMASKED_RENDERER_WEBGL) : ''); return /swiftshader|llvmpipe|software|basic render/i.test(n) ? 8 : /intel/i.test(n) && !/arc/i.test(n) ? 3 : /radeon(\(tm\))? (graphics|vega)/i.test(n) ? 2 : 0;
}

export class Guete {
  // voll(): so viele Punkte hätte das Bild ohne Grenze. setze(): eine Stufe einrichten
  constructor(gl, voll, setze) { this.voll = voll; this.setze = setze; this.n = gl ? anfang(gl) : 0; this.decke = 0; this.z = []; this.t = 0; this.warte = 0; this.umsonst = 0; this.gut = 0; this.vor = null; this.fertig = false; }
  _punkte(i) { return Math.min(STUFEN[i][0], this.voll()); }
  _gleich(i, j) { const a = STUFEN[i], b = STUFEN[j]; return this._punkte(i) === this._punkte(j) && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]; }
  _geh(n) { this.n = n; this.setze(STUFEN[n]); this.z = []; this.t = 0; this.warte = .5; }
  bild(dt) {
    if (this.fertig || dt > 1.5) return; if (this.warte > 0) { this.warte -= dt; return; } this.z.push(dt); this.t += dt; if (this.z.length < 45 && (this.t < 1.4 || this.z.length < 4)) return;
    const z = this.z.sort((a, b) => a - b), k = Math.max(1, Math.floor(z.length * .85)); let m = 0; for (let i = 0; i < k; i++) m += z[i] / k; this.z = []; this.t = 0; const L = STUFEN.length - 1;
    if (m > LANGSAM) {
      this.gut = 0; const v = this.vor; if (v?.hoch) { this.vor = null; this.decke = this.n + 1; this._geh(this.n + 1); return; } // eine Stufe höher war zu viel: zurück, und dort bleiben
      if (v && m > v.m * .88 && m < .045) { if (++this.umsonst >= 2) { this.fertig = true; this._geh(v.von); return; } } else if (v) { this.umsonst = 0; v.von = this.n; } // bringt weniger nichts, bremst nicht die Grafik, sondern etwa der Stromsparmodus
      if (this.n >= L) return; const ziel = this._punkte(this.n) * .016 / m * 1.15; let i = this.n + 1; while (i < L && (this._gleich(i, this.n) || this._punkte(i) > ziel)) i++; this.vor = { m, von: v?.von ?? this.n }; this._geh(i); return;
    }
    if (this.vor?.hoch && ++this.gut < 3) return; this.vor = null; this.umsonst = 0; this._merke();
    if (m < SCHNELL && this.n > this.decke && ++this.gut > 7) { this.gut = 0; let i = this.n - 1; while (i > this.decke && this._gleich(i, this.n)) i--; this.vor = { hoch: true, m }; this._geh(i); }
  }
  _merke() { if (this.n !== this.fest) { this.fest = this.n; try { localStorage.setItem(ORT, this.n); } catch {} } }
}
