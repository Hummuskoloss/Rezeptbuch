// Einstimmen: Gewusel vor dem Konzert, die Oboe gibt das A, dann zieht man vier Gruppen auf den Ton, bis die Schwebung verschwindet.

import { SECTIONS, SCENES } from './score.js';
import { hex, misch } from './saal.js';
import { GOLD, WEISS } from './spuren.js';

export const GRUPPEN = [
  { name: 'das Holz', fertig: 'Das Holz stimmt.', ids: ['floeten', 'oboen', 'klarinetten', 'fagotte'], toene: { floeten: [81], klarinetten: [69], fagotte: [57] }, c: -36 },
  { name: 'das Blech', fertig: 'Das Blech stimmt.', ids: ['hoerner', 'trompeten', 'posaunen'], toene: { hoerner: [57], trompeten: [69], posaunen: [45, 57] }, c: 31 },
  { name: 'die tiefen Streicher', fertig: 'Celli und Bässe stimmen.', ids: ['celli', 'kontrabass', 'pauken'], toene: { celli: [45, 57], kontrabass: [33] }, c: -42 },
  { name: 'die hohen Streicher', fertig: 'Jetzt stimmt das ganze Orchester.', ids: ['violinen', 'bratschen', 'harfe', 'glocken'], toene: { violinen: [69, 81], bratschen: [57] }, c: 27 },
];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = a => (Math.random() * 2 - 1) * a, wahl = a => a[Math.floor(Math.random() * a.length)];

export class Einstimmung {
  constructor(klang, raum) { Object.assign(this, { klang, raum, schritt: 'dudeln', n: -1, c: 0, zeigC: 0, amp: 1, ruhe: 0, seit: 0, griffe: [], ereignisse: [], linie: 0, gelb: 0, naechst: 0 }); }
  _note(id, art, m, t, o) { const h = this.klang.note(id, art, m, t, o); this.ereignisse.push({ t, id, m, v: o.v ?? .6, bis: o.dur ? t + o.dur : t + .8, art, r: 0, h }); return h; }

  // Durcheinander vor dem Konzert: Läufe, Dreiklänge, lange Töne und Fetzen aus dem Stück
  dudeln(t) {
    if (t < this.naechst) return; this.naechst = t + .22 + Math.random() * .5; const s = wahl(SECTIONS), k = this.klang; if (!k.has(s.id) || s.id === 'glocken') return; k.level(s.id, .22 + Math.random() * .3, t, .05); const [lo, hi, c] = s.mel, t0 = t + .12;
    if (s.id === 'pauken') { this._note(s.id, 'hit', wahl([45, 50]), t0, { v: .35 }); this._note(s.id, 'hit', wahl([45, 50]), t0 + .5, { v: .3 }); return; }
    const art = s.id === 'harfe' ? 'pluck' : 'sus', w = Math.random(), g = Math.min(hi - 8, Math.max(lo, c + Math.round(rnd(7)))), folge = w < .28 ? [0, 2, 4, 5, 7, 9, 11, 12] : w < .5 ? [0, 4, 7, 12, 7, 4, 0] : w < .66 ? [0, 1, 0, 1, 0, 1, 0, 1, 0] : w < .82 ? [7, 0] : null, d = w < .28 ? .13 : w < .5 ? .17 : w < .66 ? .09 : 1.4; let x = t0;
    if (folge) for (const q of folge) { this._note(s.id, art, g + q, x, { dur: d * 1.05, v: .55, leg: x > t0, a: .03, rel: .1, cents: rnd(9) }); x += d * (1 + rnd(.12)); }
    else { const M = wahl([SCENES.nebel, SCENES.garten, SCENES.nacht]).mel[wahl([0, 2, 8])], o = Math.round((c - M[0][2]) / 12) * 12; for (const [b, l, m] of M) this._note(s.id, art, m + o, x + b * .34, { dur: l * .34, v: .6, leg: b > 0, a: .04, rel: .12, cents: rnd(8) }); }
  }
  stille(t) { this.klang.stille(t + .25, .5); this.schritt = 'still'; this.seit = t; this.ereignisse = this.ereignisse.filter(e => e.t < t + .3); this.ereignisse.forEach(e => (e.bis = Math.min(e.bis, t + .5))); }
  oboe(t) { this.klang.level('oboen', .62, t, .1); this.a = this._note('oboen', 'stim', 69, t, { v: .95, a: .12 }); this.ereignisse.at(-1).bis = Infinity; this.schritt = 'oboe'; this.seit = t; }
  gruppe(t) {
    const G = GRUPPEN[++this.n]; this.G = G; this.c = this.zeigC = G.c * (Math.random() < .5 ? 1 : -1); this.schritt = 'ziehen'; this.seit = t; this.ruhe = 0; this.amp = 0; this.teile = [];
    for (const [id, tn] of Object.entries(G.toene)) { this.klang.level(id, .5, t, .1); tn.forEach((m, i) => { const h = this.klang.note(id, 'sus', m, t + .05 + Math.random() * .25, { v: .62, a: .3, pult: 1, cents: this.c }), f = .85 + Math.random() * .3; h.voices.forEach(v => v && v.cents(this.c * (f - 1), t)); this.teile.push({ h, f, c0: this.c }); this.griffe.push({ id, h }); this.ereignisse.push({ t, id, m, v: .5, bis: Infinity, art: 'sus', r: 0, h, g: this.n }); }); }
  }
  zieh(dc) { if (this.schritt === 'ziehen') { this.c = Math.max(-75, Math.min(75, this.c + dc)); this.hand = 1; } }
  tick(t, dt) {
    this.t = t;
    this.linie += ((this.schritt === 'dudeln' || this.schritt === 'still' || this.schritt === 'fertig' ? 0 : 1) - this.linie) * Math.min(1, dt * 1.6); this.gelb *= Math.exp(-dt * 1.4); if (this.schritt === 'dudeln') this.dudeln(t);
    if (this.schritt === 'ziehen') {
      const tol = 5 + Math.max(0, t - this.seit - 10) * .7; for (const { h, f, c0 } of this.teile) for (const v of h.voices) v && v.cents(this.c * f - c0, t, .05); this.amp += (1 - this.amp) * Math.min(1, dt * 2); this.ruhe = Math.abs(this.c) < tol ? this.ruhe + dt : 0; if (this.ruhe > .1) this.c *= Math.exp(-dt * 5);
      if (this.ruhe > .5) { this.schritt = 'sitzt'; this.seit = t; this.gelb = 1; for (const { h, c0 } of this.teile) for (const v of h.voices) v && v.cents(-c0, t, .08); this.c = 0; for (const id of Object.keys(this.G.toene)) this.klang.level(id, .36, t + .8, .6); }
    }
    this.zeigC += (this.c - this.zeigC) * Math.min(1, dt * 14); return this.schritt;
  }
  // Leere Quinten der Streicher, das ganze Orchester schwillt an und verklingt
  quinten(t) {
    this.schritt = 'quinten'; this.seit = t; const L = (id, p) => p.forEach(([dt, v]) => this.klang.level(id, v, t + dt, .5)); const Q = { violinen: [[69, 76], [62, 69], [55, 62]], bratschen: [[62, 69], [55, 62], [48, 55]], celli: [[50, 57], [43, 50], [36, 43]], kontrabass: [[33, 38], [38, 43], [28, 33]] };
    for (const id in Q) { L(id, [[0, .5], [1.2, .75], [3.6, .55], [4.6, .2]]); Q[id].forEach((p, i) => p.forEach(m => this._note(id, 'sus', m, t + i * 1.5 + Math.random() * .12, { dur: 1.75 + (i === 2 ? 1.1 : 0), v: .55, a: .18, rel: .5, pult: 2 }))); } for (const id of ['floeten', 'klarinetten', 'fagotte', 'hoerner', 'trompeten', 'posaunen']) L(id, [[0, .45], [1.2, .62], [3.8, .4], [4.8, .1]]);
    this.klang.level('harfe', .5, t); for (let i = 0; i < 20; i++) this._note('harfe', 'pluck', 50 + [0, 7, 12, 14, 19, 24, 26, 31, 36, 38][i % 10] + (i > 9 ? 5 : 0), t + 1.6 + i * .05, { v: .3 }); this.klang.level('pauken', .5, t); this._note('pauken', 'roll', 45, t + .6, { dur: 3.2, v: .4, a: .4, swell: .8, choke: true, rel: .5 });
    for (const { h } of this.griffe) h.end(t + 4.9, .7); this.a.end(t + 5.1, .8); for (const e of this.ereignisse) if (e.bis === Infinity) e.bis = t + 4.9; this.ende = t + 6.3;
  }

  // Goldene Linie des A, darüber die wackelnde Linie der Gruppe
  hoehe() { const R = this.raum; return R.bogen.o + (R.horizont - R.bogen.o) * .62; }
  jeCent() { return this.raum.h * .0030; }
  male(L, farben) {
    const t = this.t || 0;
    const R = this.raum, { w } = R, e = Math.sqrt(w * R.h) / 930, y0 = this.hoehe(), n = Math.round(w / (15 * e)), a = this.linie; if (a < .02) return; const bis = w * (.04 + .92 * Math.min(1, a * 1.15));
    for (let lage = 0; lage < 2; lage++) for (let i = 0; i < n; i++) { // breiter warmer Schein, darauf das helle Licht
      const q = Math.sin(i * 12.9 + lage * 4) * .5 + .5, x = w * .04 + (bis - w * .04) * (i + .5) / n, y = y0 + Math.sin(i * 2.7 + t * 1.3) * (lage ? 1.6 : 3.4) * e; if (lage) L.strich(x, y, Math.sin(i * 1.9) * .07, (20 + 12 * q) * e, (4.6 + 3 * q + this.gelb * 5) * e, .1, (i * .37) % 1, 1, ...misch(GOLD, WEISS, clamp(.2 + .5 * q + .2 * Math.sin(i * 5.3 + t) + this.gelb * .3)), .97); else L.strich(x, y, Math.sin(i * 1.3) * .12, (26 + 14 * q) * e, (10 + 7 * q + this.gelb * 14) * e, .15, (i * .61) % 1, .7, ...misch([.86, .46, .14], GOLD, .2 + .5 * q), .6 + .3 * this.gelb); }
    if (this.gelb > .08) for (let i = 0; i < 46; i++) { const q = (Math.sin(i * 78.23) * 43758.5) % 1, p = Math.abs(q), z = Math.sin(i * 3.7), x = w * (.04 + .92 * p), y = y0 + z * 46 * e * (1.15 - this.gelb); L.strich(x, y, i * 1.7, 11 * e, 4.5 * e * this.gelb, 0, p, 1, ...misch(GOLD, WEISS, p), .95 * this.gelb); }
    if (this.schritt !== 'ziehen' && this.schritt !== 'sitzt') return; const c = this.zeigC, s = Math.abs(c), schweb = 440 * (2 ** (c / 1200) - 1), am = Math.min(26, s * .8) * e * this.amp, yy = y0 - c * this.jeCent(), F = this.G.ids.map(id => farben[id]), m = Math.round(w / (10 * e)), ph = t * Math.min(16, Math.abs(schweb) * 2.4); const ver = this.schritt === 'sitzt' ? Math.max(0, 1 - (t - this.seit) * 1.2) : 1; if (ver <= 0) return;
    const f = x => Math.sin(x * .021 / e + ph) * am + Math.sin(x * .034 / e - ph * .7) * am * .45; for (let lage = 0; lage < 2; lage++) for (let i = 0; i < m; i++) { const q = Math.sin(i * 7.77 + lage * 2) * .5 + .5, x = w * .05 + w * .90 * (i + .5) / m, y = yy + f(x) + (lage ? 0 : 5 * e), wi = Math.atan2(f(x + 6) - f(x - 6), 12) + Math.sin(i * 3.3) * .1, g = (i / m * F.length * 2.2) % F.length, fa = misch(F[Math.floor(g)], F[(Math.floor(g) + 1) % F.length], clamp((g % 1 + .35 * (q - .5) - .6) * 4)); if (lage) L.strich(x, y, wi, (17 + 9 * q) * e, (6.5 + 5 * q) * e * ver, .15, (i * .29) % 1, 1, ...misch(fa, WEISS, .08 + .4 * q * q), .97); else L.strich(x, y, wi, 24 * e, 13 * e * ver, .15, (i * .53) % 1, .5, ...misch(fa, [.1, .06, .14], .55), .5); }
  }
}
