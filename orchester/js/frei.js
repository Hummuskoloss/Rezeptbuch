// Frei: Das Orchester erfindet seine Melodie selbst. Ein Einfall besteht aus einem Bogen (wohin die Linie will) und einem Rhythmuskern (welche Töne
// wichtig sind). Daraus wächst eine Periode von acht Takten: Gedanke, Antwort, Steigerung, Schluss. Welche Töne wirklich klingen, entscheiden die
// Lampen, und zwar auf jedem Schlag neu. Darum verwandelt sich dieselbe Melodie unter der Hand, statt von vorn zu beginnen:
//   Glut       Umfang und Sprünge, von einer Quinte bis über zwei Oktaven
//   Wind       wie viele Töne: ruhige Halbe, punktierte Viertel, laufende Achtel, Anläufe in Sechzehnteln
//   Licht      Lage und Richtung: tief und fallend oder hoch und steigend
//   Dampf      lässt Töne weg, macht Pausen und legt Farbtöne auf die schweren Zeiten
//   Sehnsucht  streng mit wiederholten Tönen, schwärmend mit großem Aufschwung und Vorhalten, die sich erst spät lösen

import { SEC, PLATZ } from './besetzung.js';
import { leiter } from './stile.js';
import { FLINK } from './momente.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, wahl = (A, nicht) => { const B = A.filter(x => x !== nicht); return B[Math.floor(Math.random() * B.length)]; };
// Wohin die Linie in zwei Takten will, ein Wert je halbem Takt: -1 ist tief, 1 ist hoch
const BOEGEN = [[-.4, .3, .8, .1], [-.5, .9, .4, 0], [0, .5, -.3, .3], [.9, .5, .1, -.4], [-.8, -.2, .3, .7], [.1, -.25, .45, .1], [.4, -.5, .5, .9], [-.2, .6, .7, -.3]];
// Welche Achtel im Takt der Einfall betont, für beide Takte: punktiert, daktylisch, 3+3+2, synkopisch, gerade
const KERNE = [[[0, 3, 4, 7], [0, 3, 4]], [[0, 2, 3, 4, 6, 7], [0, 2, 4]], [[0, 3, 6], [0, 3, 6]], [[0, 1, 3, 4, 6], [0, 3, 4, 6]], [[0, 2, 4, 6], [0, 4, 6, 7]], [[0, 4, 5, 6, 7], [0, 2, 4]]];
const GEWICHT = [1.1, .15, .5, .2, .8, .15, .45, .24]; // so schwer wiegt jedes Achtel im Takt
const SEHNEN = [-.6, 1, .5, .05]; // der Aufschwung um eine Sexte oder Oktave, dann das lange Sinken
const FLINKE = new Set([...FLINK, 'fluegel', 'harfe', 'glocken', 'oboen']);

export class Frei {
  constructor() { Object.assign(this, { werk: null, nr: -1, thema: this._einfall(), gast: null, toene: [], letzter: null, danach: null, schlaege: [] }); this.jetzt = this.dann = this.thema; }
  _einfall(vor) { return { bogen: wahl(BOEGEN, vor?.bogen).map(x => x + (Math.random() - .5) * .16), kern: wahl(KERNE, vor?.kern), stufe: wahl([-.35, .3, .4]), dreht: Math.random() < .4, w: Array.from({ length: 128 }, Math.random) }; }
  // Die Form des Abends: Das Thema, noch einmal verziert, ein neuer Einfall, das Thema kehrt wieder. Nach zwei Runden übernimmt der letzte Einfall
  _form(nr) { if (nr % 4 === 2) return (this.gast = this._einfall(this.thema)); if (nr && nr % 8 === 0) this.thema = this.gast; return this.thema; }

  // Wird auf jedem Schlag gefragt und gibt den ganzen Takt zurück: was schon klang, bleibt, alles Kommende entsteht aus den Lampen von jetzt
  weiter(K) {
    const { takt, b, werk: N } = K, x0 = takt * 4 + b; if (this.werk !== N) { this.werk = N; this.toene = []; if (this.nr < 0) this.nr = 0; } else if (!x0) { this.letzter = this.toene.at(-1)?.m ?? this.letzter; this.toene = []; this.nr++; this.jetzt = this.dann; this.dann = this._form(this.nr + 1); }
    const id = this.singt = K.singt(), seite = (takt >> 2) * 16 + 16, da = this.toene.filter(q => q.x < x0 - 1e-6), plan = this._plane(K, id, x0, seite + 4, da.at(-1)?.m ?? this.letzter), l = da.at(-1), z = plan[0];
    if (l && z && z.x < x0 + 1 && z.x < l.x + l.d - .05) { const t = K.t + (z.x - x0) * 60 / N.tempo(K.f); for (const e of K.noten.slice(-40)) if (e.r && e.bis > t + .05 && e.bis !== Infinity) K._ende(e, t, .1); l.d = z.x - l.x; } // die Hand hat die Melodie geändert, der lange Ton macht Platz
    this.toene = [...da, ...plan.filter(q => q.x < seite)]; this.danach = plan.find(q => q.x >= takt * 4 + 4); return this.toene.filter(q => q.x >= takt * 4 && q.x < takt * 4 + 4).map(q => [q.x - takt * 4, q.d, q.m, q.tr]);
  }
  // Für das Bild: was auf jedem Schlag galt
  merke(t, d, x) { this.schlaege.push({ t, d, x, toene: this.toene }); if (this.schlaege.length > 60) this.schlaege.shift(); }

  // Höhe der Linie zu Beginn des halben Taktes i, 0 bis 15
  _hoehe(M, i, f, zier) {
    const Z = i >> 2, j = i % 4, A = M.bogen, q = clamp((f.sehn - .45) / .55) * .8; let h = Z === 0 ? A[j] : Z === 1 ? (zier && M.dreht ? -.8 : .85) * A[j] + M.stufe : Z === 2 ? .75 * A[(zier ? 2 : 0) + (j & 1)] + (j > 1 ? .6 : .15) : [.7, .25, -.1, -.35][j] + (zier ? .25 : 0);
    if (Z < 3) h = mix(h, SEHNEN[j] + [0, M.stufe * .7, .35][Z], q); return h + (f.licht - .5) * 1.2 * (j / 3 - .5);
  }
  // Erst der Rhythmus: Jeder Einfall gewichtet die Achtel seiner zwei Takte, die Lampen legen fest, ab welchem Gewicht ein Ton klingt
  _rhythmus(f, von, bis, flink) {
    const { glut: G, wind: W, dampf: D, sehn: S } = f, O = [], schwelle = clamp(.76 - .66 * W + .38 * D ** 1.3 + .05 * S - .05 * G, flink ? .08 : .17, .99);
    for (let T = Math.floor(von / 4); T * 4 < bis; T++) {
      const t = T % 8, M = T > 7 ? this.dann : this.jetzt, zier = (this.nr + (T > 7)) % 4 === 1, kern = M.kern[t & 1], ende = t % 4 === 3, lauf = Math.floor(M.w[70 + (t >> 1)] * 8), duenn = D > .42 + .5 * M.w[80 + t] && t & 1, breit = ende && M.w[90 + (t >> 2)] < .5;
      for (let s = 0; s < 16; s++) {
        const w = M.w[(t & 1) * 16 + s], renn = flink && lauf === (t & 1) * 4 + (s >> 2) ? .16 : 0, g = s % 2 ? renn || (flink && s % 4 === 3 ? .02 + .11 * w : 0) : Math.max(renn, GEWICHT[s / 2] + (kern.includes(s / 2) ? .27 : -.1) + (w - .5) * .12 + (zier ? .07 : 0) + (t >> 1 === 2 ? .06 : 0));
        if (g < schwelle || duenn && s > 7 || ende && (breit ? s > 0 : s > 8) && !(W > .72 && s >= (t === 7 ? 14 : 12) && !(s % 2))) continue; O.push({ x: T * 4 + s / 4, s, t, M, zier, ende, w: M.w[32 + (t & 3) * 8 + (s >> 1)] });
      }
    }
    O.forEach((q, n) => { q.d = Math.min((O[n + 1]?.x ?? 1e9) - q.x, 4 - q.s / 4, q.ende ? (q.s ? 1.5 : 3) - .6 * D : D > .5 ? 3.2 : 4); });
    // Schwärmend stehen die schweren Töne erst einen Schritt zu hoch und sinken spät in den Akkord
    return O.flatMap(q => { if (S < .45 || q.s % 8 || q.d < 1.4 || q.w > (S - .38) * 1.6) return [q]; const v = q.d >= 3 ? 1.5 : q.d >= 2 ? 1 : .5; return [{ ...q, d: v, vorhalt: 1 }, { ...q, x: q.x + v, s: q.s + v * 4, d: q.d - v, loest: 1 }]; }).filter(q => q.x >= von - 1e-6);
  }
  // Dann die Töne: Jeder sucht sich den besten Platz auf dem Bogen, auf schweren Zeiten im Akkord, dazwischen in Schritten
  _plane(K, id, von, bis, vor) {
    const N = this.werk, f = K.f, { glut: G, wind: W, licht: Li, dampf: D, sehn: S } = f, [lo, hi, mi] = SEC[PLATZ[id] || id].lage, flink = FLINKE.has(id), c = mi + (Li - .5) * 11, R = 2.4 + 9.1 * G + 2 * D, sprung = 4 + 8 * G + 5 * S * S + 4 * D, P = this._rhythmus(f, von, bis, flink); let m = vor;
    for (const q of P) { const i = Math.min(15, Math.floor(q.t * 2 + q.s / 8)), a = this._hoehe(q.M, i, f, q.zier), b = i < 15 ? this._hoehe(q.M, i + 1, f, q.zier) : this._hoehe(this.dann, 0, f, false); q.stark = q.s % 8 === 0 || q.d >= 1 && q.s % 4 === 0; q.zack = !q.stark && W > .55 && G > .45 ? (q.s % 4 ? 1 : -1) * (1.5 + 6 * G * (W - .5)) : 0; q.ziel = clamp(c + R * mix(a, b, q.s % 8 / 8) + q.zack, lo - 1, hi + 2); }
    return P.map((q, n) => {
      const H = N.h[q.t], ch = H[Math.floor(q.s / 16 * H.length)], L = leiter(ch.leiter, lo - 2, hi + 3), drin = x => ch.pcs.includes(x % 12), nochmal = !q.stark && S < .35 && q.w < .6 * (1 - S / .35), weiter = P[n + 1]?.ziel; let best = m ?? 74, kosten = 1e9;
      if (q.loest && m != null && !drin(m)) { const x = [m - 1, m - 2, m + 1].find(x => drin(x)); if (x) { m = x; return { x: q.x, d: q.d, m }; } }
      for (const x of L) {
        const da = drin(x), farbe = !da && !ch.pcs.includes((x + 11) % 12), weit = m == null ? 0 : Math.abs(x - m); let k = Math.abs(x - q.ziel) + (da ? 0 : q.stark ? (farbe ? 4.5 - 5 * D : 8) : q.zack ? 2.5 : .3) + (x === m ? (nochmal ? -6 : 3 + 1.5 * G) : 0) + Math.max(0, weit - sprung) * 1.5;
        if (!da && weiter != null && Math.abs(weiter - x) > 2.8) k += 4; if (weit === 6 || weit === 11 || weit === 10) k += 2.5; if (k < kosten) { kosten = k; best = x; }
      }
      const e = { x: q.x, d: q.d, m: best }, hoch = L.find(x => x > best); if (q.vorhalt && hoch && hoch - best < 3 && drin(best) && !drin(hoch)) e.m = hoch; else if (q.t === 7 && W > .45 && D < .5 && q.d >= 1.4 && flink && hoch) e.tr = hoch - best; m = e.m; return e;
    });
  }
}
