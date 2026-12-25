// Freies Spiel: Die Hand malt eine Melodie in den Bogen über dem Orchester. Von links nach rechts sind es vier Takte, ein Licht läuft hindurch,
// und wer vorn steht, singt, was da steht. Jede Höhe wird zu einem Ton, der zur Harmonie gerade passt: Falsch malen kann man nicht.

import { SEC, PLATZ } from './besetzung.js';
import { leiter } from './stile.js';
import { misch } from './saal.js';
import { GOLD, WEISS } from './spuren.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), SCHRITTE = 32, JE = 8; // vier Takte zu acht Achteln
const naechster = (L, m) => L.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a), L[0]);

export class Frei {
  constructor() { this.leeren(); this.an = 0; this.hand = null; this.schlaege = []; this.werk = null; this.uhr = 0; }
  leeren() { this.q = Array(SCHRITTE).fill(null); this.neu = Array(SCHRITTE).fill(false); this.toene = []; this.stand = (this.stand || 0) + 1; }
  get leer() { return this.q.every(x => x == null); }
  get aktiv() { const K = this.K; return !!(K?.werk?.frei && K.phase === 'spielt' && !K.m.vamp && this.t >= K.werkSeit - .1); }

  tick(K, t, dt, raum, uhr) {
    Object.assign(this, { K, t, raum, uhr }); this.an = clamp(this.an + dt * (this.aktiv ? .9 : -1.6)); if (!K?.werk?.frei) { if (this.werk) { this.werk = null; this.schlaege = []; } if (K && K.malt === this._malt) K.malt = null; return; }
    K.malt = this._malt ||= o => this._schlag(o); const s = K.singt(); if (this.werk !== K.werk || this.singt !== s) { this.werk = K.werk; this.singt = s; this._rechne(); }
    while (this.schlaege.length > 1 && this.schlaege[1].t <= t) this.schlaege.shift();
  }
  // Der Raum für die Melodie: zwei Oktaven dort, wo die Stimme am schönsten klingt
  _lage() { const L = SEC[PLATZ[this.singt] || this.singt].lage; return [Math.max(L[0] - 3, L[2] - 10), Math.min(L[1] + 2, L[2] + 13)]; }
  _ton(i, takt) { // welcher Ton aus einer Höhe wird: auf den schweren Zeiten einer aus dem Akkord, dazwischen einer aus der Leiter
    const N = this.werk, H = N.h[takt], ch = H[Math.floor(i % JE / JE * H.length)], [lo, hi] = this._lage(), m = lo + (hi - lo) * this.q[i], A = naechster(leiter(ch.pcs.slice(0, 4), lo - 2, hi + 2), m), S = naechster(leiter(ch.leiter, lo - 2, hi + 2), m); return i % 4 === 0 || this.neu[i] || Math.abs(A - m) < .8 ? (Math.abs(A - m) < 2.6 ? A : S) : S;
  }
  _rechne() { // gleiche Nachbarn werden ein langer Ton
    const N = this.werk; if (!N) return; this.toene = Array.from({ length: N.takte }, () => []); let vor = null;
    for (let x = 0; x < N.takte * JE; x++) { const i = x % SCHRITTE, takt = Math.floor(x / JE); if (this.q[i] == null) { vor = null; continue; } const m = this._ton(i, takt); if (vor && vor.m === m && !this.neu[i] && vor.d < 4) { vor.d += .5; continue; } if (vor) vor.danach = m; vor = { p: x % JE / 2, d: .5, m, i }; this.toene[takt].push(vor); }
  }
  _schlag({ takt, b, t, d }) { this.schlaege.push({ t, d, b, takt }); if (this.schlaege.length > 40) this.schlaege.shift(); return (this.toene[takt] || []).filter(q => q.p >= b && q.p < b + 1).map(q => ({ at: q.p - b, d: q.d, m: q.m, danach: q.danach })); }
  get ort() { const s = this.schlaege[0]; return s && s.t <= this.t ? { takt: s.takt, x: s.takt % 4 * JE + (s.b + clamp((this.t - s.t) / s.d)) * 2 } : null; } // wo das Licht gerade steht

  // ---- Hand
  _feld() { const b = this.raum.bogen, u = b.u - 14, o = Math.max(this.raum.w < 480 ? 122 : 30, Math.min(b.o, u - 88)), w = this.raum.w; return { o, u, x0: w * .05, x1: w * .95 }; }
  _x(i) { const F = this._feld(); return F.x0 + (F.x1 - F.x0) * i / SCHRITTE; }
  _y(m) { const F = this._feld(), [lo, hi] = this._lage(); return F.u - (F.u - F.o) * (.06 + .88 * clamp((m - lo) / (hi - lo))); }
  _ab(x, y) { const F = this._feld(); return [clamp(Math.floor((x - F.x0) / (F.x1 - F.x0) * SCHRITTE), 0, SCHRITTE - 1), clamp(((F.u - y) / (F.u - F.o) - .06) / .88)]; }
  packe(x, y) { if (!this.aktiv || y > this.raum.fries.y - 4) return false; const [i, q] = this._ab(x, y); this.hand = { i, q, x, y, alt: { q: this.q.slice(), neu: this.neu.slice() }, von: i }; this._setze(i, q, true); this._hoere(i); return true; }
  _setze(i, q, neu) { this.q[i] = q; this.neu[i] = neu; if (i + 1 < SCHRITTE && this.q[i + 1] != null && !this.hand?.bis) this.neu[i + 1] = true; this.stand++; }
  zieh(x, y) {
    const H = this.hand; if (!H) return; const [i, q] = this._ab(x, y), r = Math.sign(i - H.i); Object.assign(H, { x, y }); if (!r) { this.q[i] = q; this._rechne(); this._hoere(i); return; }
    for (let k = H.i + r; ; k += r) { const u = (k - H.i) / (i - H.i); this.q[k] = H.q + (q - H.q) * u; this.neu[k] = false; if (r < 0) { this.neu[k] = true; this.neu[k + 1] = false; } if (k === i) break; } H.i = i; H.q = q; this._rechne(); this._hoere(i);
  }
  los(kurz) { // ein Tipp auf einen Ton nimmt ihn weg, ein Tipp daneben setzt einen neuen
    const H = this.hand; if (!H) return; this.hand = null; if (kurz) { const alt = H.alt, i = H.von; this.q = alt.q; this.neu = alt.neu; if (alt.q[i] != null && Math.abs(alt.q[i] - H.q) < .16) { let a = i, b = i; while (a > 0 && !this.neu[a] && this.q[a - 1] != null) a--; while (b < SCHRITTE - 1 && this.q[b + 1] != null && !this.neu[b + 1]) b++; if (b - a > 7) { a = Math.max(a, i - 1); b = Math.min(b, i + 1); } for (let k = a; k <= b; k++) this.q[k] = null; if (b + 1 < SCHRITTE) this.neu[b + 1] = true; } else { this.q[i] = H.q; this.neu[i] = true; if (i + 1 < SCHRITTE && this.q[i + 1] == null) { this.q[i + 1] = H.q; this.neu[i + 1] = false; } else if (i + 1 < SCHRITTE) this.neu[i + 1] = true; } }
    this.stand++; this._rechne();
  }
  _hoere(i) { this._rechne(); const K = this.K, z = this.ort, takt = (z && z.takt > 3 ? 4 : 0) + Math.floor(i / JE), m = this._ton(i, takt); if (m === this.gehoert && this.hand?.gehoert) return; this.gehoert = m; if (this.hand) this.hand.gehoert = 1; const s = this.singt, art = s === 'fluegel' ? 'ton' : s === 'harfe' ? 'pluck' : s === 'glocken' ? 'glock' : 'sus'; K.ton(s, art, K._in(s, m), { t0: K.klang.ctx.currentTime + .01, je: 1, d: .2, v: .4, r: 2, a: .02, rel: .16, choke: true }); }

  // ---- Bild
  male(L, farben, spuren, ruhig) {
    const a = this.an * (this.werk ? 1 : 0); if (a < .02 || !this.raum) return; const R = this.raum, F = this._feld(), e = Math.sqrt(R.w * R.h) / 930, h = F.u - F.o, z = this.ort, jetzt = z?.x ?? -9, halb = z && z.takt > 3 ? 4 : 0, f = farben[PLATZ[this.singt] || this.singt] || GOLD, uhr = this.uhr;
    // Ein Schleier aus Dämmerung dahinter, damit die Töne leuchten
    const m = 70, zufall = i => Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1; for (let i = 0; i < m; i++) { const q = zufall(i), r = zufall(i + 300), s = zufall(i + 600), v = (i + .5) / m; L.strich(F.x0 + (F.x1 - F.x0) * ((i * .618034) % 1) + Math.sin(uhr * .13 + i) * 9 * e, F.o + h * (.02 + .94 * v), (r - .5) * .5, (F.x1 - F.x0) * (.16 + .16 * s), h * (.16 + .12 * r), (s - .5) * .6, q, .55, ...misch([.17, .10, .13], [.30, .17, .12], q), .30 * a); }
    // Fünf feine Notenlinien und vier Taktstriche, wie mit trockenem Pinsel gezogen
    const n = Math.round((F.x1 - F.x0) / (30 * e)); for (let l = 0; l < 5; l++) { const y = F.u - h * (.12 + .19 * l); for (let i = 0; i < n; i++) { const q = Math.sin(i * 12.9 + l * 7) * .5 + .5, x = F.x0 + (F.x1 - F.x0) * (i + .5) / n; if (x > F.x0 + (F.x1 - F.x0) * a * 1.1) break; L.strich(x, y + Math.sin(i * 2.7 + l + uhr * .6) * 1.4 * e, Math.sin(i * 1.9) * .05, (24 + 12 * q) * e, 2.2 * e, .05, q, .8, ...misch(GOLD, [.5, .36, .2], .25 + .3 * q), .42 * a); } }
    for (let t = 0; t <= 4; t++) for (let i = 0; i < 6; i++) L.strich(this._x(t * JE), F.u - h * (.12 + .76 * (i + .5) / 6), 1.571, h * .15, 2.4 * e, 0, (i * .37 + t * .2) % 1, .8, ...misch(GOLD, [.5, .36, .2], .3), .4 * a);
    // Das Licht, das durch die Takte läuft
    if (z) { const x = this._x(jetzt); for (let i = 0; i < 9; i++) { const u = (i + .5) / 9; L.strich(x + Math.sin(uhr * 2 + i) * 1.6 * e, F.o + h * u, 1.571 + Math.sin(i * 3 + uhr) * .04, h * .17, (7 - 3 * Math.abs(u - .5)) * e, 0, (i * .31) % 1, .7, ...misch([1, .92, .7], WEISS, .3), .34 * a); } }
    for (let takt = halb; takt < halb + 4; takt++) for (const q of this.toene[takt] || []) {
      const x0 = this._x(q.i + .12), x1 = this._x(Math.min(SCHRITTE, q.i + q.d * 2) - .12), y = this._y(q.m), spielt = jetzt >= q.i && jetzt < q.i + q.d * 2, g = spielt ? 1 : 0, l = x1 - x0, m = Math.max(1, Math.round(l / (17 * e))); L.strich((x0 + x1) / 2, y + 2.5 * e, 0, l + 8 * e, (15 + 7 * g) * e, .05, .3, .6, ...misch([.30, .14, .08], f, .15), .75 * a);
      for (let i = 0; i < m; i++) { const r = Math.sin(i * 7.7 + q.i) * .5 + .5; L.strich(x0 + l * (i + .5) / m, y + Math.sin(uhr * 9 + i) * 1.6 * g * e, Math.sin(i * 3 + q.i) * .08, l / m + (10 + 5 * r) * e, (8 + 3 * r + 4 * g) * e, .1, r, 1, ...misch(misch(f, GOLD, .5 + .2 * r), WEISS, .2 + .3 * r + .4 * g), a); }
      if (spielt) { L.farbfleck(this._x(jetzt), y, 20 * e, .035 * a, [1, .82, .46]); if (!ruhig && Math.random() < .3) spuren.funke(this._x(jetzt), y, misch(misch(f, GOLD, .5), WEISS, Math.random() * .7), .8, 1.3, 46); }
    }
    if (this.hand) { const H = this.hand; for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const w = i / 9 * 6.283 + uhr * (r ? -1.6 : 2.2), Q = (r ? 15 : 7) * e; L.strich(H.x + Math.cos(w) * Q, H.y + Math.sin(w) * Q, w + 1.57, 11 * e, (r ? 3.4 : 6) * e, .4, (i * .137) % 1, 1, ...misch(GOLD, WEISS, r ? .2 : .7), .9 * a); } }
  }
}
