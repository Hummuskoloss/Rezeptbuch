// Notenbild im Modus „Frei“: Im Bogen über dem Orchester steht, was es gerade erfindet. Ein Licht läuft durch vier Takte. Bewegt die Hand eine
// Lampe, wandern die kommenden Töne an ihren neuen Platz.

import { SEC, PLATZ } from './besetzung.js';
import { misch } from './saal.js';
import { GOLD, WEISS } from './spuren.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), HOLZ = [.5, .36, .2];

export class Notenbild {
  constructor() { this.an = 0; this.noten = []; this.stand = null; this.seite = -1; }
  get aktiv() { const K = this.K; return !!(K?.werk?.frei && K.phase === 'spielt' && this.t >= K.werkSeit - .1); }

  tick(K, t, dt, raum, uhr) {
    Object.assign(this, { K, t, raum, uhr }); this.an = clamp(this.an + dt * (this.aktiv ? .9 : -1.6)); if (!K?.werk?.frei) { if (this.an <= 0) this.noten = []; return; }
    const S = K.frei.schlaege; while (S.length > 1 && S[1].t <= t) S.shift(); const s = S[0]; if (!s || s.t > t) return; this.x = s.x + clamp((t - s.t) / s.d); this.singt = K.frei.singt;
    const seite = Math.floor(s.x / 16); if (s.toene !== this.stand) { this.stand = s.toene; const alt = this.seite === seite ? new Map(this.noten.filter(q => q.soll).map(q => [q.x, q])) : new Map(), weg = this.noten.filter(q => q.a > .03); this.seite = seite; this.noten = []; for (const q of s.toene) if (Math.floor(q.x / 16) === seite) { const v = alt.get(q.x), y = this._y(q.m); if (v) weg.splice(weg.indexOf(v), 1); this.noten.push(v ? Object.assign(v, { d: q.d, ziel: y }) : { x: q.x, d: q.d, y: y + 10, ziel: y, a: 0, soll: 1 }); } for (const q of weg) if (q.a > 0) { q.soll = 0; this.noten.push(q); } }
    for (const q of this.noten) { q.y += (q.ziel - q.y) * Math.min(1, dt * 7); q.a += (q.soll - q.a) * Math.min(1, dt * (q.soll ? 5 : 7)); }
  }
  _feld() { const b = this.raum.bogen, u = b.u - 14, w = this.raum.w; return { o: Math.max(30, Math.min(b.o, u - 88)), u, x0: w * .05, x1: w * .95 }; }
  _x(x) { const F = this._feld(); return F.x0 + (F.x1 - F.x0) * (x % 16) / 16; }
  _y(m) { const F = this._feld(), c = SEC[PLATZ[this.singt] || this.singt].lage[2]; return F.u - (F.u - F.o) * (.5 + .44 * clamp((m - c) / 15, -1, 1)); }

  male(L, farben, spuren, ruhig) {
    const a = this.an; if (a < .02 || !this.raum || this.x == null) return; const R = this.raum, F = this._feld(), e = Math.sqrt(R.w * R.h) / 930, h = F.u - F.o, b = F.x1 - F.x0, jetzt = this.x, hier = this._x(jetzt), f = farben[PLATZ[this.singt] || this.singt] || GOLD, uhr = this.uhr;
    // Ein Schleier aus Dämmerung dahinter, damit die Töne leuchten
    const zufall = i => Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1; for (let i = 0; i < 70; i++) { const q = zufall(i), r = zufall(i + 300), s = zufall(i + 600); L.strich(F.x0 + b * ((i * .618034) % 1) + Math.sin(uhr * .13 + i) * 9 * e, F.o + h * (.02 + .94 * (i + .5) / 70), (r - .5) * .5, b * (.16 + .16 * s), h * (.16 + .12 * r), (s - .5) * .6, q, .55, ...misch([.17, .10, .13], [.30, .17, .12], q), .30 * a); }
    // Fünf feine Notenlinien und die Taktstriche, wie mit trockenem Pinsel gezogen
    const n = Math.round(b / (30 * e)); for (let l = 0; l < 5; l++) { const y = F.u - h * (.12 + .19 * l); for (let i = 0; i < n; i++) { const q = Math.sin(i * 12.9 + l * 7) * .5 + .5, x = F.x0 + b * (i + .5) / n; if (x > F.x0 + b * a * 1.1) break; L.strich(x, y + Math.sin(i * 2.7 + l + uhr * .6) * 1.4 * e, Math.sin(i * 1.9) * .05, (24 + 12 * q) * e, 2.2 * e, .05, q, .8, ...misch(GOLD, HOLZ, .25 + .3 * q), .42 * a); } }
    for (let t = 0; t <= 4; t++) for (let i = 0; i < 6; i++) L.strich(F.x0 + b * t / 4, F.u - h * (.12 + .76 * (i + .5) / 6), 1.571, h * .15, 2.4 * e, 0, (i * .37 + t * .2) % 1, .8, ...misch(GOLD, HOLZ, .3), .4 * a);
    for (let i = 0; i < 9; i++) { const u = (i + .5) / 9; L.strich(hier + Math.sin(uhr * 2 + i) * 1.6 * e, F.o + h * u, 1.571 + Math.sin(i * 3 + uhr) * .04, h * .17, (7 - 3 * Math.abs(u - .5)) * e, 0, (i * .31) % 1, .7, ...misch([1, .92, .7], WEISS, .3), .34 * a); } // das Licht, das durch die Takte läuft
    for (const q of this.noten) {
      const x0 = this._x(q.x + .06), l = b * Math.max(.14, q.d - .12) / 16, y = q.y, g = q.soll && jetzt >= q.x && jetzt < q.x + q.d ? 1 : 0, war = q.x < jetzt, A = a * q.a * (g ? 1 : war ? .82 : .46), m = Math.max(1, Math.round(l / (17 * e))); L.strich(x0 + l / 2, y + 2.5 * e, 0, l + 8 * e, (15 + 7 * g) * e, .05, .3, .6, ...misch([.30, .14, .08], f, .15), .75 * A);
      for (let i = 0; i < m; i++) { const r = Math.sin(i * 7.7 + q.x) * .5 + .5; L.strich(x0 + l * (i + .5) / m, y + Math.sin(uhr * 9 + i) * 1.6 * g * e, Math.sin(i * 3 + q.x) * .08, l / m + (10 + 5 * r) * e, (8 + 3 * r + 4 * g) * e, .1, r, 1, ...misch(misch(f, GOLD, .5 + .2 * r), WEISS, .2 + .3 * r + .4 * g), A); }
      if (g) { L.farbfleck(hier, y, 20 * e, .035 * a, [1, .82, .46]); if (!ruhig && Math.random() < .3) spuren.funke(hier, y, misch(misch(f, GOLD, .5), WEISS, Math.random() * .7), .8, 1.3, 46); }
    }
  }
}
