// Der Chor singt ohne Worte, wie in Debussys „Sirènes“ oder im Schneeflockenwalzer: leise summt er, laut öffnet sich das Ah (den Mund dazu macht der Filter in audio.js).
// Er gehört nicht in jedes Original. Deshalb hält er sich zurück, trägt, was in der Partitur steht, und tritt mit den Lampen hervor. In der „Ode an die Freude“ singt er, was Beethoven ihm geschrieben hat.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ab = (p, lo) => lo + (((p - lo) % 12) + 12) % 12, ueber = (x, von) => clamp((x - von) / (1 - von));

// Wie viel er in welchem Stück singt: immer, mit der Glut, mit der Sehnsucht, mit dem Dampf. wie: seine Art. wann: wo im Stück
const STILL = { g: 0, G: .4, S: .24, D: .35 }, SIRENEN = { g: .12, G: .3, S: .16, D: .35, wie: 'sirenen' }, SUMMT = { g: 0, G: .4, S: .16, D: .35, linie: false }, KREIS = { g: .2, G: .45, S: .15, D: .2, wie: 'kreis' };
const ROLLE = {
  siciliano: STILL, largo: STILL, winter: { g: 0, G: .5, S: .1, D: .3, wann: k => (k.takt >= 11 ? 1 : .4) }, fruehling: { g: .06, G: .6, S: .1, D: .2, wann: k => (k.takt >= 13 && k.takt < 27 ? .3 : 1) }, sommer: { g: .06, G: .7, S: 0, D: .2 }, jagd: { g: 0, G: .7, S: 0, D: .2, linie: false },
  mondschein: { ...STILL, g: .04 }, adagio: { ...STILL, g: .04, wann: k => (k.takt >= 8 || k.runde ? 1 : .6) }, allegretto: { g: .16, G: .55, S: .15, D: .15, wie: 'allegretto' }, fuenfte: { g: .06, G: .85, S: 0, D: 0, wie: 'traegt', aus: ['v1', 'v2', 'va', 'fg', 'hr'] }, pastorale: { g: 0, G: .7, S: .1, D: .15, wie: 'traegt', aus: ['v1', 'v2', 'va', 'vc', 'kl', 'fg', 'hr'] }, ode: { g: .3, G: .7, S: .1, D: .1, wie: 'ode' },
  nocturne: SUMMT, aeolsharfe: SUMMT, cismoll: SUMMT, walzer: SUMMT, minute: SUMMT, revolution: { ...SUMMT, G: .7 },
  schwanensee: { g: 0, G: .75, S: .2, D: .2, wie: 'lied', wann: k => (k.f.glut > .55 || k.runde % 2 ? 1 : .6), singt: k => k.f.glut > .55 || k.runde % 2 }, blumenwalzer: { g: .12, G: .55, S: .15, D: .15, wie: 'lied', wann: k => (k.takt >= 36 ? 1 : .35), singt: k => k.takt >= 36 }, herbstlied: STILL, andante: { ...STILL, g: .04, G: .5 }, romeo: { g: -.1, G: .95, S: 0, D: 0, linie: false }, trepak: { g: 0, G: .7, S: 0, D: 0, wie: 'stampft', wann: k => (k.takt >= 28 ? 1.2 : .7) },
  reverie: SIRENEN, passepied: SIRENEN, vent: SIRENEN, clair: SIRENEN, arabesque: SIRENEN, arabesque2: SIRENEN, glass_dn: KREIS, glass_moll: KREIS, glass_ds: KREIS, glass_hn: KREIS, glass_dur: KREIS, glass_hs: KREIS,
};

// Ein Chor singt keine Läufe. Von schnellen Tönen bleibt in jeder Zeile der, der sie trägt, und gleiche wachsen zusammen
export function singbar(W, takt, d) {
  const T = W.m[takt], n = W.n; if (T.every(q => q[1] * d > .24)) return T; const u = (n === 3 ? [1, 3] : [1, 2, 4]).find(x => x * d >= .44) || n, H = W.h[takt], o = [];
  for (let x = 0; x < n; x += u) {
    const q = T.filter(z => z[0] > x - .01 && z[0] < x + u - .01); if (!q.length) continue; const ch = H[Math.min(H.length - 1, Math.floor(x / (n / H.length) + 1e-6))], im = q.filter(z => ch.pcs.includes(z[2] % 12)), t = im.reduce((a, z) => (z[1] > a[1] + .01 ? z : a), im[0] || q[0]), von = q[0][0], bis = Math.max(von + .3 / d, Math.min(x + u, q.at(-1)[0] + q.at(-1)[1])), v = o.at(-1);
    if (v && v[2] === t[2] && v[0] + v[1] > von - .02 && v[1] < 3) v[1] = bis - v[0]; else o.push([von, bis - von, t[2]]);
  }
  return o;
}

export class Chor {
  constructor(K) { Object.assign(this, { K, x: 0, vorn: -1, linie: false }); }
  // Vor jedem Schlag: Wie viel singt er, und bekommt der Sopran seine eigene Linie?
  plan(k) {
    const K = this.K, f = k.f, R = this.R = ROLLE[K.werk.id] || STILL, vorn = this.vorn = k.begleitet ? -1 : K.vorn.indexOf('chor'), x = vorn >= 0 ? .8 : clamp((R.g + R.G * f.glut + R.S * ueber(f.sehn, .4) + R.D * ueber(f.dampf, .4)) * (R.wann ? R.wann(k) : 1)); this.x = K.an('chor') && x > .09 ? x : 0;
    this.linie = this.x > .3 && vorn < 0 && !R.wie && R.linie !== false && !k.begleitet; return this.linie ? K._stimme('chor')[k.takt] : [];
  }
  singt(k, mel) {
    const K = this.K, x = this.x; if (!x) { if (K.held.chor?.length) K.los('chor'); return; } const v = .24 + .7 * x; if (this.vorn >= 0) { this._vorn(k, mel); return; }
    if (this.R.wie && !k.begleitet) { this[this.R.wie](k, v, mel); return; } this.flaeche(k, v, this.linie ? 67 : 74); if (this.linie) K.eigenes('chor', k, { v: v * .9 });
  }
  // Steht in der Partitur gerade eine Pause, schweigt auch er
  _ruht(k) { return !this.K.werk.eigenes && !k.echt.some(e => e.von < .5 && e.bis > .1); }
  // Vierstimmig liegend: Bass, und darüber so viele Stimmen, wie bis hoch Platz haben. Jede geht den kürzesten Weg zum nächsten Akkord
  flaeche(k, v, hoch = 74, tief = 55) {
    const K = this.K; if (this._ruht(k)) { K.los('chor', k.t + .05, .5); return; } if (!k.neu) return; if (k.rest * k.d < .3 && k.b) { K.los('chor'); return; }
    K.halte('chor', 'sus', [ab(k.ch.bass, 43), ...K.lage('ch' + hoch, k.ch.pcs.slice(0, 4), tief, hoch, hoch < 70 ? 2 : 3)], { v, a: clamp(k.rest * k.d * .16, .1, .45), rel: .5, reibt: .09 });
  }
  // Die Melodie in seiner Lage, auf Wunsch von den Männern eine Oktave tiefer mitgesungen
  _melodie(k, v, { r = 2, maenner = 0, fuehrt = false, okt = this.K._oktave('chor') } = {}) {
    const K = this.K, alt = k.mel, S = k.f.sehn; k.mel = singbar(K.werk, k.takt, k.d).filter(q => q[0] >= k.b - 1e-6 && q[0] < k.b + 1 - 1e-6).map(q => ({ at: q[0] - k.b, d: q[1], m: q[2] })); const o = { still: r === 2, schwung: .3 + .6 * S, fuehrt };
    K.sing('chor', k, { ...o, okt, v }); if (maenner) for (const q of k.mel) { const m = q.m + okt - 12; if (m > 42) K.ton('chor', 'sus', m, { at: q.at, d: q.d, v: v * maenner, r, fuehrt, leg: true, a: .07, rel: .25, swell: q.d * k.d > .6 ? .2 + .3 * S : 0 }); } k.mel = alt;
  }
  // Angetippt tritt er vor: allein führt er die Melodie, Frauen und Männer in Oktaven, darunter summt der Rest. Als Zweiter antwortet er. Neben dem Flügel von Chopin und Debussy singt er seine eigene Stimme
  _vorn(k, mel) {
    const K = this.K; this.flaeche(k, .42, 64, 52); if (K.fluegelsingt || this.vorn) { K.eigenes('chor', k, { v: .95, fuehrt: true }); return; } this._melodie(k, .84, { r: 1, maenner: .66, fuehrt: true });
  }

  // ---- Seine Arten zu singen
  lied(k, v) { const s = this.R.singt(k); this.flaeche(k, v * (s ? .75 : 1), s ? 64 : 74); if (s) this._melodie(k, v * .95, { maenner: k.f.glut > .7 ? .6 : 0 }); }
  allegretto(k, v) { const s = k.takt >= 13; if (!s && k.takt) { if (k.f.glut < .5 && k.f.dampf < .6) { this.K.los('chor'); return; } } this.flaeche(k, v * (s ? .7 : .8), s ? 60 : 72, s ? 50 : 55); if (s) this._melodie(k, v * (k.takt < 25 ? .8 : 1), { maenner: k.takt >= 37 ? .7 : 0 }); }
  // Was in den genannten Stimmen lang ausgehalten wird, singt er mit. Kurze Schläge und Pausen gehören dem Orchester
  traegt(k, v) { const K = this.K, da = new Set(); for (const name of this.R.aus) for (const [p, d, , , ms] of k.teil(name)) for (const m0 of ms) { let m = m0; while (m > 81) m -= 12; while (m < 43) m += 12; if (d * k.d < .5 || da.size > 5 || da.has(m)) continue; da.add(m); K.ton('chor', 'sus', m, { at: p - k.b, d: d + .04, v, r: 2, a: .05, rel: .35, swell: .2 }); } }
  stampft(k, v) { if (this._ruht(k) || v < .42) return; const K = this.K; for (const m of [ab(k.ch.bass, 43), ...K.lage('chst', k.ch.pcs.slice(0, 3), 55, 74, 3)]) K.ton('chor', 'sus', m, { d: .5, v, a: .02, rel: .14 }); }
  // Beethovens Chorsatz: Zuerst haben die tiefen Streicher das Lied allein, dann stimmt der Chor leise ein und singt von Mal zu Mal voller, alle vier Stimmen, wie sie dastehen
  ode(k, v) {
    const K = this.K, f = k.f, stufe = f.glut > .55 ? 3 : Math.max(k.runde % 4, f.licht > .8 ? 2 : 0), kurz = f.wind > .75, lauter = [0, .7, .85, 1][stufe]; if (!stufe) return; K.sing('chor', k, { v: Math.min(1, v * lauter * 1.1), still: true, schwung: .2 + .4 * f.sehn, kurz });
    for (const name of ['a', 't', 'b']) for (const [p, d, , , ms] of k.teil(name)) for (const m of ms) if (m >= 41) K.ton('chor', 'sus', m, { at: p - k.b, d: d * (kurz ? .8 : .97), v: v * lauter * .8, r: 2, a: .05, rel: .22, leg: p > 0 });
  }
  // Debussys Sirenen: Zwei Frauenstimmen wiegen sich um einen Ton hinauf und zurück, die Männer summen darunter
  sirenen(k, v) {
    const K = this.K, ch = k.ch, lang = k.rest * k.d; if (this._ruht(k)) { K.los('chor', k.t + .05, .6); return; } if (!k.neu || lang < .3 && k.b) return; K.halte('chor', 'sus', [ab(ch.bass, 43), ...K.lage('chm', ch.pcs, 53, 64, 1)], { v: v * .8, a: .4, rel: .7, reibt: .09 }); const L = ch.leiter;
    const frei = (m, von, bis) => !k.echt.some(e => [1, 11].includes((((m - e.m) % 12) + 12) % 12) && (Math.min(e.bis, bis) - Math.max(e.von, von)) * k.d > .09), R = k.rest;
    for (const m of K.lage('chs', ch.pcs.filter(p => frei(p, 0, R)), 64, 77, 2)) { const o = { v, r: 2, a: .14, rel: .4 }; if (lang < 1.3) { K.ton('chor', 'sus', m, { ...o, d: k.rest + .08 }); continue; } let hin = m + 1; while (!L.includes(hin % 12) || hin === m + 1 && L.includes((m + 2) % 12)) hin++; if (!frei(hin, R * .44, R * .64)) { K.ton('chor', 'sus', m, { ...o, a: .3, d: R + .08, swell: .4 }); continue; } K.ton('chor', 'sus', m, { ...o, a: .3, d: R * .46, swell: .3 }); K.ton('chor', 'sus', hin, { ...o, at: R * .44, d: R * .2, leg: true, gliss: -.7, gleit: .06 }); K.ton('chor', 'sus', m, { ...o, at: R * .62, d: R * .4, leg: true, gliss: .7, gleit: .06, v: v * .85 }); }
  }
  // Glass: gehaltene Dreiklänge, die Akkord um Akkord nur eine Stimme bewegen. Später singen die Frauen den langen Gedanken
  kreis(k, v) { const s = k.takt > 7 || k.runde > 0 || k.f.sehn > .55; this.flaeche(k, v * (s ? .85 : 1), s ? 66 : 74); if (s) this._melodie(k, v * .95, { maenner: k.f.glut > .6 ? .6 : 0 }); }
}
