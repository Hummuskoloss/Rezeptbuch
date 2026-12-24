// Schriftzug: baut ein Wort aus Pinselstrichen, die dem Verlauf der Buchstaben folgen.

import { hex, misch, wuerfel } from './saal.js';

export class Schriftzug {
  constructor(text, breite, schrift, saat = 5) {
    const k = 3, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let g = 200; x.font = `700 ${g}px ${schrift}`; g *= breite * k / x.measureText(text).width; const W = c.width = Math.ceil(breite * k + 20), H = c.height = Math.ceil(g * 1.25); x.font = `700 ${g}px ${schrift}`; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(text, 10, g * .86);
    const D = x.getImageData(0, 0, W, H).data, r = wuerfel(saat), in_ = (a, b) => a >= 0 && b >= 0 && a < W && b < H && D[((b | 0) * W + (a | 0)) * 4 + 3] > 110, lauf = (a, b, w, max) => { const dx = Math.cos(w), dy = Math.sin(w); let n = 0; while (n < max && in_(a + dx * n, b + dy * n)) n += 2; return n; };
    this.s = []; this.h = H / k; this.w = breite; let n = 0; const ziel = text.length * 92, max = g * .30;
    for (let i = 0; i < ziel * 40 && n < ziel; i++) {
      const a = r() * W, b = r() * H; if (!in_(a, b)) continue; let best = 0, w0 = 0; for (let q = 0; q < 12; q++) { const w = q / 12 * Math.PI, l = Math.min(lauf(a, b, w, max), lauf(a, b, w + Math.PI, max)); if (l > best) { best = l; w0 = w; } }
      const v = lauf(a, b, w0, max), z = lauf(a, b, w0 + Math.PI, max), o = lauf(a, b, w0 + 1.571, max), u = lauf(a, b, w0 - 1.571, max), l = Math.min(v + z, max * 1.1), br = o + u, m = (v - z) / 2, q = (o - u) / 2 * .8; if (l < g * .03) continue;
      this.s.push({ x: (a + Math.cos(w0) * m * .8 + Math.cos(w0 + 1.571) * q) / k, y: (b + Math.sin(w0) * m * .8 + Math.sin(w0 + 1.571) * q) / k, w: w0, l: Math.max(l, g * .07) / k * 1.02, b: Math.max(Math.min(br * .8, g * .075), g * .026) / k, q: r(), r: r(), z: r() }); n++;
    }
    this.s.sort((a, b) => b.b * b.l - a.b * a.l);
  }
  // an 0..1: Striche fliegen herein; f(q) wählt die Farbe
  male(L, x, y, an, t, ruhig) {
    const D = [.13, .075, .15], m = Math.min(1, this.w / 760), hell = ['#fff4d0', '#ffe2a0', '#ffd070', '#fbeecb', '#f7b85a', '#ffe9c4', '#f3a49a', '#d7e4f0'].map(hex), T = ruhig ? 0 : Math.floor(t * 5);
    for (let lage = 0; lage < 2; lage++) for (const s of this.s) {
      const v = Math.min(1, Math.max(0, an * 1.9 - s.x / this.w * .7 - s.r * .2)), e = 1 - (1 - v) ** 3; if (v <= 0) continue; const j = Math.sin(s.r * 90 + T * 2.1) * .35, fx = (1 - e) * (s.q - .5) * 260, fy = (1 - e) * (80 + s.r * 160); const c = lage ? hell[Math.floor(s.z * 7.99)] : D, h = lage ? .93 + .12 * s.r - .16 * (s.y / this.h) * s.q : 1;
      L.strich(x + s.x + fx + j + (lage ? 0 : 1.5 * m), y + s.y + fy + j + (lage ? 0 : 2.4 * m), s.w + (1 - e) * (s.q - .5) * 3, s.l * (lage ? 1 : 1.12) * (.4 + .6 * e), s.b * (lage ? 1.14 : 1.75), 0, s.q, lage ? 1 : .4, c[0] * h, c[1] * h, c[2] * h, lage ? .97 : .5);
    }
  }
}
