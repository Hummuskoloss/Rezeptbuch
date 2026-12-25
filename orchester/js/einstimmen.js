// Einspielen und Einstimmen: Das Orchester trudelt ein, unter dem Laternenlicht hört man einzelne Musiker genauer.
// Dann gibt die Oboe das A, vier Gruppen werden auf den Ton gezogen, und fünf Lampen führen in die Musik.

import { SECTIONS, SEC } from './besetzung.js';
import { STILE, NOTEN } from './stile.js';
import { misch } from './saal.js';
import { GOLD, WEISS } from './spuren.js';

export const GRUPPEN = [
  { name: 'das Holz', fertig: 'Das Holz stimmt.', ids: ['floeten', 'oboen', 'klarinetten', 'fagotte'], toene: { floeten: [81], klarinetten: [69], fagotte: [57] }, c: -36 },
  { name: 'das Blech', fertig: 'Das Blech stimmt.', ids: ['hoerner', 'trompeten', 'posaunen'], toene: { hoerner: [57], trompeten: [69], posaunen: [45, 57] }, c: 31 },
  { name: 'die tiefen Streicher', fertig: 'Celli und Bässe stimmen.', ids: ['celli', 'kontrabass', 'pauken', 'fluegel'], toene: { celli: [45, 57], kontrabass: [33] }, c: -42 },
  { name: 'die hohen Streicher', fertig: 'Jetzt stimmt das ganze Orchester.', ids: ['violinen', 'bratschen', 'harfe', 'glocken'], toene: { violinen: [69, 81], bratschen: [57] }, c: 27 },
];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = a => (Math.random() * 2 - 1) * a, wahl = a => a[Math.floor(Math.random() * a.length)];
// Wer beim Einspielen heimlich schon an wessen Stück übt
export const UEBT = { fluegel: 'chopin', violinen: 'vivaldi', celli: 'tschaikowski', hoerner: 'beethoven', floeten: 'debussy', klarinetten: 'glass' };

export class Einstimmung {
  constructor(klang, raum) { Object.assign(this, { klang, raum, schritt: 'dudeln', n: -1, c: 0, zeigC: 0, ruhe: 0, amp: 1, seit: 0, griffe: [], ereignisse: [], linie: 0, gelb: 0, naechst: 0, frei: {}, solist: null, licht: null, liegt: {} }); for (const id in klang.bus) klang.level(id, .3); }
  _note(id, art, m, t, o) { const h = this.klang.note(id, art, m, t, o); this.ereignisse.push({ t, id: id === 'solovioline' ? 'violinen' : id === 'celesta' ? 'glocken' : id, m, v: o.v ?? .6, bis: o.dur ? t + o.dur : o.lang ? Infinity : t + .8, art, r: o.r || 0, h }); return h; }

  // ---- Durcheinander vor dem Konzert. Wer unter der Laterne sitzt, übt eifriger
  dudeln(t) {
    if (t < this.naechst) return; const da = SECTIONS.filter(s => this.klang.has(s.id) && (this.anwesend?.(s.id) ?? true)); this.naechst = t + (.16 + Math.random() * .42) * (da.length < 5 ? 1.7 : 1) * (this.solist ? 2.4 : 1);
    const frei = da.filter(s => (this.frei[s.id] || 0) < t); if (!frei.length) return; const s = this.licht && Math.random() < .5 && frei.find(x => x.id === this.licht) || wahl(frei), k = this.klang, id = s.id, [lo, hi, c] = s.lage, t0 = t + .1, leise = this.solist && this.solist !== id ? .55 : 1; k.level(id, (.24 + Math.random() * .24) * leise, t, .06);
    const spiel = (art, folge, d, o = {}) => { let x = t0; for (const q of folge) { this._note(id, art, q, x, { v: .5, ...(art === 'sus' ? { dur: d * 1.05, leg: x > t0, a: .035, rel: .1 } : {}), cents: rnd(8), ...o }); x += d * (1 + rnd(.12)); } this.frei[id] = x + .15; }, w = Math.random(), g = Math.round(Math.min(hi - 9, Math.max(lo, c + rnd(7))));
    if (id === 'pauken') return spiel('hit', wahl([[45, 50], [45, 45, 50], [41, 45]]), .5, { v: .3 });
    if (id === 'glocken') return w < .5 ? spiel('glock', [86, 93, 98].slice(0, 1 + Math.floor(Math.random() * 3)), .3, { v: .22 }) : spiel('tri', [0], .6, { v: .16 });
    if (id === 'harfe') return w < .5 ? spiel('pluck', [0, 2, 4, 5, 7, 9, 11, 12, 14, 16].map(q => g - 6 + q), .1, { v: .35 }) : spiel('pluck', [0, 7, 12, 16, 19].map(q => g - 8 + q), .26, { v: .38 });
    if (id === 'fluegel') return w < .5 ? spiel('ton', [0, 4, 7, 12, 16, 12, 7, 4].map(q => g - 4 + q), .17, { v: .34 }) : spiel('ton', [0, 2, 4, 5, 7, 9, 11, 12].map(q => g + q), .13, { v: .32 });
    const str = ['violinen', 'bratschen', 'celli', 'kontrabass'].includes(id); if (str && w < .3) { const L = { violinen: [55, 62, 69, 76], bratschen: [48, 55, 62, 69], celli: [36, 43, 50, 57], kontrabass: [28, 33, 38, 43] }[id], i = Math.floor(Math.random() * 3); for (const m of [L[i], L[i + 1]]) this._note(id, 'sus', m, t0, { dur: 1.7, v: .45, a: .16, rel: .4, cents: rnd(12) }); this.frei[id] = t0 + 1.8; return; } // leere Saiten
    if (str && w < .42) return spiel('pizz', [0, 7, 4, 12].map(q => g - 2 + q), .24, { v: .45 });
    if (w < .62) return spiel('sus', [0, 2, 4, 5, 7, 9, 11, 12], .13); if (w < .78) return spiel('sus', [0, 4, 7, 12, 7, 4, 0], .17); if (w < .88) return spiel('sus', [0, 1, 0, 1, 0, 1, 0, 1, 0], .09); return spiel('sus', [7, 0], 1.3);
  }
  // Laternenlicht: diese Gruppe rückt ans Ohr, die anderen treten einen Schritt zurück
  lausche(id) { if (id === this.licht) return; this.licht = id; for (const s of SECTIONS) this.klang.naehe(s.id, id ? (s.id === id ? 1 : -.5) : 0); if (id) this.klang.naehe(id === 'violinen' ? 'solovioline' : id, 1); }

  // Angetippt spielt eine Gruppe etwas vor. Sechs von ihnen verraten dabei, wessen Stück sie im Kopf haben
  solo(id, t) {
    if (!this.klang.has(id) || this.schritt !== 'dudeln') return null; const k = this.klang, vor = this.solist; if (vor && this.solistBis > t) for (const e of this.ereignisse) if (e.id === vor && e.t > t) e.h.end(t, .1); this.ereignisse = this.ereignisse.filter(e => !(e.id === vor && e.t > t + .02)); for (const v of k.voices[id]) v.end(t, .12);
    this.solist = id; const st = UEBT[id], t0 = t + .14, L = SEC[id].lage; k.level(id, .62, t, .05); for (const s of SECTIONS) if (s.id !== id && k.bus[s.id].level > .16) k.level(s.id, .16, t, .25); let ende = t0;
    if (st) {
      const N = NOTEN[st], S = STILE[st], f = { glut: .5, wind: .6, licht: .4, dampf: .4, sehn: .6 }, je = 60 / S.tempo(f), M = N.moll.m, takte = N.n === 3 ? 4 : 2; let x = t0;
      if (st === 'glass') { for (const [a, b, c] of [[62, 65, 69], [62, 65, 69], [60, 65, 69], [60, 65, 69]]) for (const m of [a, b, c, b, a, b, c, b]) { this._note(id, 'sus', m, x, { dur: .15, v: .7, leg: x > t0, a: .02, rel: .08, r: 1 }); x += .145; } }
      else for (let i = 0; i < takte; i++) { for (const [p, d, m0] of M[i]) { let m = m0; while (m > L[1]) m -= 12; while (m < L[0]) m += 12; if (id === 'celli' && m > 65) m -= 12; const kurz = d * je < .24, art = id === 'fluegel' ? 'ton' : id === 'violinen' && kurz ? 'spic' : 'sus'; this._note(id, art, m, x + p * je, art === 'sus' ? { dur: d * je + .04, v: .8, leg: p > 0, a: .05, rel: .16, swell: d * je > .7 ? .3 : 0, r: 1 } : { v: .75, r: 1 }); } if (id === 'fluegel') { const w = [[38, 57, 62, 65], [43, 55, 58, 62]][i % 2]; w.forEach((m, j) => this._note(id, 'ton', m, x + j * je, { v: .34 })); } x += N.n * je; }
      ende = x;
    } else {
      const s = (art, l, d, o = {}) => { let x = t0; for (const m of l) { this._note(id, art, m, x, { v: .75, r: 1, ...(art === 'sus' || art === 'mute' ? { dur: d * 1.04, leg: x > t0, a: .04, rel: .14 } : {}), ...o }); x += d; } ende = x; };
      ({ bratschen: () => s('sus', [62, 60, 58, 57, 55, 57, 50], .42), kontrabass: () => s('pizz', [26, 33, 38, 41, 40, 38, 33, 26], .3), oboen: () => s('sus', [74, 76, 77, 76, 74, 73, 74, 69], .3), fagotte: () => s('stac', [38, 45, 50, 45, 53, 50, 45, 38, 38], .2), trompeten: () => s('stac', [62, 62, 62, 69, 65, 69, 74], .19), pauken: () => { this._note(id, 'roll', 45, t0, { dur: 1.9, v: .7, a: .2, swell: .9, choke: true, rel: .2 }); this._note(id, 'hit', 50, t0 + 1.95, { v: .8, r: 1 }); ende = t0 + 2.6; }, glocken: () => s('glock', [86, 93, 98, 90, 93, 86], .22, { v: .5 }), harfe: () => { const l = [2, 4, 5, 7, 9, 10, 0].flatMap(p => [48, 60, 72, 84].map(o => o + p)).sort((a, b) => a - b); s('pluck', [...l, ...l.slice(4).reverse()], .05, { v: .5 }); }, posaunen: () => { this._note(id, 'sus', 50, t0, { dur: .9, v: .75, a: .06, gliss: -5, r: 1 }); this._note(id, 'sus', 57, t0 + .8, { dur: 1.3, v: .8, a: .05, gliss: -7, leg: true, rel: .3, r: 1 }); ende = t0 + 2.2; } })[id]?.();
    }
    this.frei[id] = ende + .4; this.solistBis = ende; return st || null;
  }

  stille(t) { this.lausche(null); this.solist = null; this.klang.stille(t + .25, .5); this.schritt = 'still'; this.seit = t; this.ereignisse = this.ereignisse.filter(e => e.t < t + .3); this.ereignisse.forEach(e => (e.bis = Math.min(e.bis, t + .5))); }
  oboe(t) { this.klang.level('oboen', .62, t, .1); this.a = this._note('oboen', 'stim', 69, t, { v: .95, a: .12, lang: true }); this.schritt = 'oboe'; this.seit = t; }
  gruppe(t) {
    const G = GRUPPEN[++this.n]; this.G = G; this.c = this.zeigC = G.c * (Math.random() < .5 ? 1 : -1); this.schritt = 'ziehen'; this.seit = t; this.ruhe = 0; this.amp = 0; this.teile = [];
    for (const [id, tn] of Object.entries(G.toene)) { this.klang.level(id, .5, t, .1); tn.forEach(m => { const h = this._note(id, 'sus', m, t + .05 + Math.random() * .25, { v: .62, a: .3, cents: this.c, lang: true }), f = .85 + Math.random() * .3; h.voices.forEach(v => v && v.cents(this.c * (f - 1), t)); this.teile.push({ h, f, c0: this.c }); this.griffe.push({ id, h }); }); }
  }
  zieh(dc) { if (this.schritt === 'ziehen') { this.c = Math.max(-58, Math.min(58, this.c + dc)); this.hand = 1; } }
  tick(t, dt) {
    this.t = t; if (this.solist && t > this.solistBis + .2) { this.solist = null; this.naechst = 0; }
    this.linie += ((this.schritt === 'oboe' || this.schritt === 'ziehen' || this.schritt === 'sitzt' || this.schritt === 'quinten' && t < this.seit + 2.5 ? 1 : 0) - this.linie) * Math.min(1, dt * 1.6); this.gelb *= Math.exp(-dt * 1.4); if (this.schritt === 'dudeln') this.dudeln(t);
    if (this.schritt === 'ziehen') {
      const tol = 5 + Math.max(0, t - this.seit - 10) * .7; for (const { h, f, c0 } of this.teile) for (const v of h.voices) v && v.cents(this.c * f - c0, t, .05); this.amp += (1 - this.amp) * Math.min(1, dt * 2); this.ruhe = Math.abs(this.c) < tol ? this.ruhe + dt : 0; if (this.ruhe > .1) this.c *= Math.exp(-dt * 5);
      if (this.ruhe > .5) { this.schritt = 'sitzt'; this.seit = t; this.gelb = 1; for (const { h, c0 } of this.teile) for (const v of h.voices) v && v.cents(-c0, t, .08); this.c = 0; for (const id of Object.keys(this.G.toene)) this.klang.level(id, .36, t + .8, .6); }
    }
    this.zeigC += (this.c - this.zeigC) * Math.min(1, dt * 14); return this.schritt;
  }
  // Leere Quinten der Streicher, das ganze Orchester schwillt an und verklingt
  quinten(t) {
    this.schritt = 'quinten'; this.seit = t; const L = (id, p) => p.forEach(([dt, v]) => this.klang.level(id, v, t + dt, .5)); const Q = { violinen: [[69, 76], [62, 69], [55, 62]], bratschen: [[62, 69], [55, 62], [48, 55]], celli: [[50, 57], [43, 50], [36, 43]], kontrabass: [[33, 38], [38, 43], [28, 33]] };
    for (const id in Q) { L(id, [[0, .5], [1.2, .72], [3.6, .5]]); Q[id].forEach((p, i) => p.forEach(m => this._note(id, 'sus', m, t + i * 1.5 + Math.random() * .12, { dur: 1.75 + (i === 2 ? 1.1 : 0), v: .55, a: .18, rel: .5 }))); } for (const id of ['floeten', 'klarinetten', 'fagotte', 'hoerner', 'trompeten', 'posaunen']) L(id, [[0, .45], [1.2, .6], [3.4, .36]]);
    this.klang.level('harfe', .5, t); for (let i = 0; i < 20; i++) this._note('harfe', 'pluck', 50 + [0, 7, 12, 14, 19, 24, 26, 31, 36, 38][i % 10] + (i > 9 ? 5 : 0), t + 1.6 + i * .05, { v: .3 }); this.klang.level('pauken', .5, t); this._note('pauken', 'roll', 45, t + .6, { dur: 3.2, v: .4, a: .4, swell: .8, choke: true, rel: .5 });
    for (const { h } of this.griffe) h.end(t + 4.6, 1.1); this.a.end(t + 4.7, 1.2); for (const e of this.ereignisse) if (e.bis === Infinity) e.bis = t + 4.6; this.ende = t + 6.3;
  }

  // ---- Fünf Lampen: Aus dem Nachklang wächst ein ruhender Klang, jede Flamme gibt ihm eine Farbe
  lampen(t) {
    this.schritt = 'lampen'; this.seit = t; this.wert = { glut: 0, wind: 0, licht: 0, dampf: .2, sehn: 0 }; const L = this.liegt; for (const [id, art, ms, v] of [['kontrabass', 'sus', [38], .5], ['celli', 'sus', [45, 50], .5], ['bratschen', 'sus', [57, 62], .45], ['violinen', 'trem', [69, 74], .42], ['hoerner', 'sus', [50, 57], .6], ['posaunen', 'sus', [45, 50], .5], ['pauken', 'roll', [50], .5], ['floeten', 'sus', [81, 86], .5], ['klarinetten', 'sus', [69, 76], .5]]) { this.klang.level(id, .02, t - .02, .02); (L[id] ||= []).push(...ms.map(m => { const h = this.klang.note(id, art, m, t + .05 + Math.random() * .3, { v, a: 1.2 }); return { id, m, h, n: 0 }; })); } this.phrase = t + 1; this.perle = t + 1;
  }
  klangbild(t, w) { // w: Flammenhöhen; ruft main in jedem Bild auf
    if (this.schritt !== 'lampen') return; const k = this.klang, W = this.wert, s = (id, v) => { if (Math.abs(k.bus[id].level - v) > .012) k.level(id, v, t, .3); }; for (const g in W) W[g] += ((w[g] ?? 0) - W[g]) * .06; const an = clamp((t - this.seit) / 2.5), { glut: G, wind: V, licht: H, dampf: D, sehn: Z } = W;
    s('kontrabass', an * (.3 + .4 * G)); s('celli', an * (.32 + .28 * G + .15 * Z)); s('bratschen', an * (.34 + .2 * G)); s('violinen', an * clamp(V * .8 + .1 * G)); s('hoerner', an * clamp(G * .85)); s('posaunen', an * clamp((G - .35) * 1.1)); s('pauken', an * clamp((G - .2) * .85)); s('floeten', an * clamp(H * .62)); s('klarinetten', an * (.16 + .3 * H)); s('harfe', .3 + .2 * D); s('glocken', .3 + .3 * H); s('celesta', .3 + .3 * H); s('solovioline', .34 + .35 * Z); if (Math.abs((this._d ?? -1) - D) > .012) { this._d = D; k.dampf(D, t); }
    if (Z > .14 && t > this.phrase) { const P = wahl([[[74, .9], [77, .5], [76, .5], [74, 1.6]], [[81, 1.3], [79, .5], [77, .5], [76, 1.5]], [[69, .7], [74, .7], [81, 2]]]); let x = t + .1; for (const [m, d] of P) { this._note('solovioline', 'sus', m, x, { dur: d * 1.02, v: .75, leg: x > t + .2, a: .1, rel: .3, swell: .35, gliss: x > t + .2 ? -.8 * Z : 0, r: 1 }); x += d; } this.phrase = x + .6; }
    if (t > this.perle) { if (Math.random() < D * .9) { const o = wahl([50, 57, 62]); [0, 7, 12, 19].forEach((q, i) => this._note('harfe', 'pluck', o + q, t + .08 + i * .13, { v: .34 })); } if (Math.random() < H * .9 && k.has('celesta')) this._note('celesta', 'ton', wahl([81, 86, 88, 93]), t + .1, { v: .4 }); this.perle = t + .75 + Math.random() * .5; }
  }
  ausklingen(t) { for (const l of Object.values(this.liegt)) for (const { h } of l) h.end(t, 2.2); this.liegt = {}; for (const e of this.ereignisse) if (e.t > t) e.h.end(t, .2); this.schritt = 'fertig'; }

  // Goldene Linie des A, darüber die wackelnde Linie der Gruppe
  hoehe() { const R = this.raum; return R.bogen.o + (R.bogen.u - R.bogen.o) * .56; }
  jeCent() { return this.raum.h * .0027; }
  male(L, farben) {
    const t = this.t || 0;
    const R = this.raum, { w } = R, e = Math.sqrt(w * R.h) / 930, y0 = this.hoehe(), n = Math.round(w / (15 * e)), a = this.linie; if (a < .02) return; const bis = w * (.04 + .92 * Math.min(1, a * 1.15));
    for (let lage = 0; lage < 2; lage++) for (let i = 0; i < n; i++) { // breiter warmer Schein, darauf das helle Licht
      const q = Math.sin(i * 12.9 + lage * 4) * .5 + .5, x = w * .04 + (bis - w * .04) * (i + .5) / n, y = y0 + Math.sin(i * 2.7 + t * 1.3) * (lage ? 1.6 : 3.4) * e; if (lage) L.strich(x, y, Math.sin(i * 1.9) * .07, (20 + 12 * q) * e, (4.6 + 3 * q + this.gelb * 5) * e, .1, (i * .37) % 1, 1, ...misch(GOLD, WEISS, clamp(.2 + .5 * q + .2 * Math.sin(i * 5.3 + t) + this.gelb * .3)), .97 * Math.min(1, a * 1.4)); else L.strich(x, y, Math.sin(i * 1.3) * .12, (26 + 14 * q) * e, (10 + 7 * q + this.gelb * 14) * e, .15, (i * .61) % 1, .7, ...misch([.86, .46, .14], GOLD, .2 + .5 * q), (.6 + .3 * this.gelb) * a); }
    if (this.gelb > .08) for (let i = 0; i < 46; i++) { const q = (Math.sin(i * 78.23) * 43758.5) % 1, p = Math.abs(q), z = Math.sin(i * 3.7), x = w * (.04 + .92 * p), y = y0 + z * 46 * e * (1.15 - this.gelb); L.strich(x, y, i * 1.7, 11 * e, 4.5 * e * this.gelb, 0, p, 1, ...misch(GOLD, WEISS, p), .95 * this.gelb); }
    if (this.schritt !== 'ziehen' && this.schritt !== 'sitzt') return; const c = this.zeigC, s = Math.abs(c), schweb = 440 * (2 ** (c / 1200) - 1), am = Math.min(26, s * .8) * e * this.amp, yy = y0 - c * this.jeCent(), F = this.G.ids.map(id => farben[id]), m = Math.round(w / (10 * e)), ph = t * Math.min(16, Math.abs(schweb) * 2.4); const ver = this.schritt === 'sitzt' ? Math.max(0, 1 - (t - this.seit) * 1.2) : 1; if (ver <= 0) return;
    const f = x => Math.sin(x * .021 / e + ph) * am + Math.sin(x * .034 / e - ph * .7) * am * .45; for (let lage = 0; lage < 2; lage++) for (let i = 0; i < m; i++) { const q = Math.sin(i * 7.77 + lage * 2) * .5 + .5, x = w * .05 + w * .90 * (i + .5) / m, y = yy + f(x) + (lage ? 0 : 5 * e), wi = Math.atan2(f(x + 6) - f(x - 6), 12) + Math.sin(i * 3.3) * .1, g = (i / m * F.length * 2.2) % F.length, fa = misch(F[Math.floor(g)], F[(Math.floor(g) + 1) % F.length], clamp((g % 1 + .35 * (q - .5) - .6) * 4)); if (lage) L.strich(x, y, wi, (17 + 9 * q) * e, (6.5 + 5 * q) * e * ver, .15, (i * .29) % 1, 1, ...misch(fa, WEISS, .08 + .4 * q * q), .97); else L.strich(x, y, wi, 24 * e, 13 * e * ver, .15, (i * .53) % 1, .5, ...misch(fa, [.1, .06, .14], .55), .5); }
  }
}
