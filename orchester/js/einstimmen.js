// Einspielen und Einstimmen: Das Orchester trudelt ein, unter dem Laternenlicht hört man einzelne Musiker genauer.
// Dann gibt die Oboe das A, vier Gruppen werden auf den Ton gezogen, und fünf Lampen führen in die Musik.

import { SECTIONS, SEC, PLATZ } from './besetzung.js';
import { WERKE } from './stile.js';
import { goldlinie, schwebelinie } from './linien.js';

// c: so viele Cent zu tief beginnt die Gruppe. Von ganz unten steigt ihre Linie durch den Saal hinauf zur goldenen
export const GRUPPEN = [
  { name: 'the woodwinds', fertig: 'The woodwinds are in tune.', ids: ['floeten', 'oboen', 'klarinetten', 'fagotte'], toene: { floeten: [81], klarinetten: [69], fagotte: [57] }, c: 94 },
  { name: 'the brass', fertig: 'The brass is in tune.', ids: ['hoerner', 'trompeten', 'posaunen'], toene: { hoerner: [57], trompeten: [69], posaunen: [45, 57] }, c: 103 },
  { name: 'the low strings', fertig: 'Cellos and basses are in tune.', ids: ['celli', 'kontrabass', 'pauken', 'fluegel'], toene: { celli: [45, 57], kontrabass: [33] }, c: 112 },
  { name: 'the high strings', fertig: 'Now the whole orchestra is in tune.', ids: ['violinen', 'bratschen', 'harfe', 'glocken', 'chor'], toene: { violinen: [69, 81], bratschen: [57] }, c: 98 },
];
const TIEF = 124, HOCH = 56; // so weit lässt sich eine Gruppe verstimmen, in Cent
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = a => (Math.random() * 2 - 1) * a, wahl = a => a[Math.floor(Math.random() * a.length)];
// Wer beim Einspielen heimlich schon an wessen Stück übt, und welche Takte daraus
export const UEBT = { fluegel: 'chopin', violinen: 'vivaldi', celli: 'tschaikowski', hoerner: 'beethoven', floeten: 'debussy', klarinetten: 'glass' };
const STREUT = [1, -.62, .5, 1.24, -.3]; // So weit liegen die Stimmen einer Gruppe auseinander: manche zu hoch, manche zu tief. Die Hand führt sie alle zugleich zusammen
const VOLL = { pauken: [.95, 1.2], hoerner: [.85, 1.75], oboen: [.95, 1.15], klarinetten: [.92, 1.15], floeten: [.8, 1.15], fagotte: [.9, .7], bratschen: [.8, 1.1], glocken: [.85, 1.25], violinen: [.74, .76], harfe: [.85, .62], fluegel: [.74, .92], trompeten: [.66, .92], posaunen: [.75, 1.2], kontrabass: [.85, .95], chor: [.66, .72] }; // beim Vorspielen: Lautstärke und Anschlag, so abgestimmt, dass alle gleich nah klingen
// Lampenprobe: Phrasen der Solovioline und was Bratsche, Cello und Bass darauf antworten
const RUFE = [
  { ruf: [[74, .9], [77, .5], [76, .5], [74, 1.6]], bratschen: [[65, .9], [69, .5], [67, .5], [65, 1.7]], solocello: [[62, .9], [65, .5], [64, .5], [57, 1.8]] },
  { ruf: [[81, 1.3], [79, .5], [77, .5], [76, 1.5]], bratschen: [[69, .7], [67, .5], [65, .5], [64, .7], [62, 1.6]], solocello: [[57, 1.1], [55, .5], [53, .5], [52, .7], [50, 1.7]] },
  { ruf: [[69, .7], [74, .7], [81, 2]], bratschen: [[57, .7], [62, .7], [69, 1.9]], solocello: [[50, .7], [57, .7], [64, .6], [62, 1.8]] },
  { ruf: [[77, .8], [76, .4], [74, .4], [72, .8], [69, 1.8]], bratschen: [[65, .8], [64, .4], [62, .4], [60, .8], [57, 1.8]], solocello: [[53, .7], [57, .5], [60, .5], [62, 1.9]] },
];
// Der Chor singt „O Haupt voll Blut und Wunden“ vor, die erste Zeile vierstimmig: [Dauer, Töne von unten nach oben]
const CHORAL = [[1, 50, 57, 65, 69], [1, 46, 58, 65, 74], [1, 53, 57, 60, 72], [1, 46, 62, 67, 70], [1, 50, 62, 65, 69], [2, 46, 58, 62, 67], [1.3, 45, 57, 61, 64, 69], [1, 49, 57, 64, 69, 76], [1, 50, 57, 65, 69, 77], [1, 46, 58, 65, 70, 77], [1, 48, 55, 64, 67, 76], [1, 45, 57, 61, 64, 76], [3, 50, 57, 62, 66, 74]];
const STELLE = { chopin: ['nocturne', 0, 2], vivaldi: ['fruehling', 0, 3], tschaikowski: ['schwanensee', 1, 2], beethoven: ['fuenfte', 0, 2], debussy: ['clair', 0, 4] };

export class Einstimmung {
  constructor(klang, raum) { Object.assign(this, { klang, raum, schritt: 'dudeln', n: -1, c: 0, zeigC: 0, ruhe: 0, amp: 1, seit: 0, griffe: [], ereignisse: [], linie: 0, gelb: 0, naechst: 0, frei: {}, solist: null, licht: null, liegt: {} }); for (const id in klang.bus) { klang.bus[id].matt = 0; klang.level(id, .3); } }
  _note(id, art, m, t, o) { const h = this.klang.note(id, art, m, t, o); this.ereignisse.push({ t, id: PLATZ[id] || id, m, v: o.v ?? .6, bis: o.dur ? t + o.dur : o.lang ? Infinity : t + .8, art, r: o.r || 0, h }); return h; }

  // ---- Durcheinander vor dem Konzert. Wer unter der Laterne sitzt, übt eifriger
  dudeln(t) {
    if (t < this.naechst) return; const da = SECTIONS.filter(s => this.klang.has(s.id) && (this.anwesend?.(s.id) ?? true)); this.naechst = t + (.16 + Math.random() * .42) * (da.length < 5 ? 1.7 : 1) * (this.solist ? 2.4 : 1);
    const frei = da.filter(s => (this.frei[s.id] || 0) < t); if (!frei.length) return; const s = this.licht && Math.random() < .5 && frei.find(x => x.id === this.licht) || wahl(frei), k = this.klang, id = s.id, [lo, hi, c] = s.lage, t0 = t + .1, leise = this.solist && this.solist !== id ? .55 : 1; k.level(id, (.24 + Math.random() * .24) * leise, t, .06);
    const spiel = (art, folge, d, o = {}) => { let x = t0; for (const q of folge) { this._note(id, art, q, x, { v: .5, ...(art === 'sus' ? { dur: d * 1.05, leg: x > t0, a: .035, rel: .1 } : {}), cents: rnd(8), ...o }); x += d * (1 + rnd(.12)); } this.frei[id] = x + .15; }, w = Math.random(), g = Math.round(Math.min(hi - 9, Math.max(lo, c + rnd(7))));
    if (id === 'pauken') return spiel('hit', wahl([[45, 50], [45, 45, 50], [41, 45]]), .5, { v: .3 });
    if (id === 'glocken') return w < .5 ? spiel('glock', [86, 93, 98].slice(0, 1 + Math.floor(Math.random() * 3)), .3, { v: .22 }) : spiel('tri', [0], .6, { v: .16 });
    if (id === 'harfe') return w < .5 ? spiel('pluck', [0, 2, 4, 5, 7, 9, 11, 12, 14, 16].map(q => g - 6 + q), .1, { v: .35 }) : spiel('pluck', [0, 7, 12, 16, 19].map(q => g - 8 + q), .26, { v: .38 });
    if (id === 'fluegel') return w < .5 ? spiel('ton', [0, 4, 7, 12, 16, 12, 7, 4].map(q => g - 4 + q), .17, { v: .34 }) : spiel('ton', [0, 2, 4, 5, 7, 9, 11, 12].map(q => g + q), .13, { v: .32 });
    if (id === 'chor') { // singt sich ein, jedes Mal einen halben Ton höher
      const h = 60 + (this.hoeher = ((this.hoeher ?? -1) + 1) % 8), F = w < .45 ? [0, 2, 4, 5, 7, 5, 4, 2, 0] : w < .85 ? [0, 4, 7, 12, 7, 4, 0] : [0], d = F.length > 1 ? .27 : 1.8; for (const o of [0, -12]) spiel('sus', F.map(q => h + q + o), d, { v: o ? .34 : .42, a: .06, rel: .2, ...(F.length > 1 ? {} : { gliss: -7, gleit: .5 }) }); return;
    }
    const str = ['violinen', 'bratschen', 'celli', 'kontrabass'].includes(id); if (str && w < .3) { const L = { violinen: [55, 62, 69, 76], bratschen: [48, 55, 62, 69], celli: [36, 43, 50, 57], kontrabass: [28, 33, 38, 43] }[id], i = Math.floor(Math.random() * 3); for (const m of [L[i], L[i + 1]]) this._note(id, 'sus', m, t0, { dur: 1.7, v: .45, a: .16, rel: .4, cents: rnd(12) }); this.frei[id] = t0 + 1.8; return; } // leere Saiten
    if (str && w < .42) return spiel('pizz', [0, 7, 4, 12].map(q => g - 2 + q), .24, { v: .45 });
    if (w < .62) return spiel('sus', [0, 2, 4, 5, 7, 9, 11, 12], .13); if (w < .78) return spiel('sus', [0, 4, 7, 12, 7, 4, 0], .17); if (w < .88) return spiel('sus', [0, 1, 0, 1, 0, 1, 0, 1, 0], .09); return spiel('sus', [7, 0], 1.3);
  }
  // Laternenlicht: diese Gruppe rückt ans Ohr, die anderen treten einen Schritt zurück
  lausche(id) { if (id === this.licht) return; this.licht = id; for (const s of SECTIONS) this.klang.naehe(s.id, id ? (s.id === id ? 1 : -.5) : 0); for (const [a, b] of [['violinen', 'solovioline'], ['celli', 'solocello']]) if (this.klang.has(b)) this.klang.naehe(b, id === a ? 1 : 0); }

  // Angetippt spielt eine Gruppe etwas vor. Sechs von ihnen verraten dabei, wessen Stück sie im Kopf haben
  solo(id, t) {
    if (!this.klang.has(id) || this.schritt !== 'dudeln') return null; const k = this.klang, vor = this.solist; if (vor && this.solistBis > t) for (const e of this.ereignisse) if (e.id === vor && e.t > t) e.h.end(t, .1); this.ereignisse = this.ereignisse.filter(e => !(e.id === vor && e.t > t + .02)); for (const v of [...k.voices[id], ...(id === 'celli' ? k.voices.solocello : [])]) v.end(t, .12);
    this.solist = id; const st = UEBT[id], t0 = t + .14, L = SEC[id].lage, wer = id === 'celli' && k.has('solocello') ? 'solocello' : id, [laut, V] = VOLL[id] || [.72, .9]; k.level(wer, laut, t, .05); for (const s of SECTIONS) if (s.id !== id && k.bus[s.id].level > .16) k.level(s.id, .16, t, .25); let ende = t0;
    const STILLE = new Set(['nocturne', 'clair']); if (st) {
      let x = t0;
      if (st === 'glass') { for (const [a, b, c] of [[62, 65, 69], [62, 65, 69], [60, 65, 69], [58, 65, 70], [57, 64, 69]]) for (const m of [a, b, c, b, a, b, c, b]) { this._note(id, 'sus', m, x, { dur: .165, v: V, leg: x > t0, a: .02, rel: .1, r: 1 }); x += .15; } }
      else {
        const [was, von, zahl] = STELLE[st], W = WERKE[was], je0 = 60 / W.tempo({ wind: (STILLE.has(was) ? .5 : 1.5) / 3 }), M = W.m.slice(von, von + zahl), hoehe = M.flat().map(q => q[2]), o = [0, -12, 12, -24].find(o => Math.max(...hoehe) + o <= L[1] + 2 && Math.min(...hoehe) + o >= L[0] - 5) ?? 0;
        let vorig = 0; M.forEach((T, i) => { const D = W.dehn?.[von + i], zeit = p => { let z = 0; for (let b = 0; b < p; b++) z += je0 * (D?.[b] ?? 1) * Math.min(1, p - b); return z; }; // die Fermaten gehören dazu
          for (const [p, d, m0] of T) { const m = m0 + o, s = x + zeit(p), dur = zeit(Math.min(W.n, p + d)) - zeit(p), art = id === 'fluegel' ? 'ton' : id === 'violinen' && dur < .2 ? 'spic' : 'sus'; this._note(wer, art, m, s, art === 'sus' ? { dur: Math.max(.05, dur * (dur < .3 ? .86 : 1) + (dur > .3 ? .07 : 0)), v: V, leg: p > 0 && dur > .3, a: Math.min(.07, dur * .2), rel: .22, swell: dur > .5 ? .4 : 0, r: 1, gliss: wer === 'solocello' && vorig && dur > .4 && Math.abs(m - vorig) > 2 ? -Math.sign(m - vorig) * 1.1 : undefined, gleit: .05 } : { v: V, r: 1 }); vorig = m; }
          if (id === 'fluegel') for (const [p, d, , , ms] of W.p.l[von + i]) for (const m of ms) this._note(id, 'ton', m, x + zeit(p), { v: .3, dur: 1.1, choke: true, rel: .4 }); x += zeit(W.n); });
      }
      ende = x;
    } else {
      const s = (art, l, d, o = {}) => { let x = t0; for (const m of l) { this._note(id, art, m, x, { v: V, r: 1, ...(art === 'sus' || art === 'mute' ? { dur: d * 1.04, leg: x > t0, a: .04, rel: .14 } : {}), ...o }); x += d; } ende = x; };
      const lied = (art, L, je, o = {}) => { let x = t0; for (const [m, d] of L) { if (m) this._note(id, art, m, x, { v: V, r: 1, ...(art === 'sus' ? { dur: d * je + .05, leg: x > t0, a: .05, rel: .22, swell: d * je > .5 ? .35 : 0 } : {}), ...o }); x += d * je; } ende = Math.max(ende, x); };
      ({
        bratschen: () => lied('sus', [[62, 1], [60, 1], [58, 1], [57, 1.5], [55, .5], [57, 1], [50, 1], [53, 1], [57, 1], [62, 2.5]], .42), kontrabass: () => s('pizz', [26, 33, 38, 41, 40, 38, 33, 36, 34, 38, 33, 26], .3),
        oboen: () => lied('sus', [[74, 1], [76, 1], [77, 1.5], [76, .5], [74, 1], [73, 1], [74, 1], [69, 2], [70, 1], [72, 1], [70, .5], [69, .5], [67, 1], [69, 2.6]], .34),
        fagotte: () => { s('stac', [38, 45, 50, 45, 53, 50, 45, 38, 36, 43, 48, 43, 52, 48, 43, 36, 34, 41, 46, 41, 50, 46, 41, 34, 33, 45, 49, 45, 52, 49, 45, 40], .2); const e = ende; for (const [i, m] of [50, 45, 41].entries()) this._note(id, 'stac', m, e + i * .2, { v: V, r: 1 }); this._note(id, 'sus', 38, e + .62, { dur: 1.1, v: V, a: .03, rel: .3, r: 1 }); ende = e + 1.8; },
        trompeten: () => s('stac', [62, 62, 62, 69, 65, 69, 74], .19),
        pauken: () => { let x = t0; for (const [m, d] of [[45, .36], [45, .18], [45, .18], [50, .72], [45, .36], [45, .18], [45, .18], [50, .54]]) { this._note(id, 'hit', m, x, { v: V * (m === 50 ? 1 : .8), r: 1 }); x += d; } this._note(id, 'roll', 45, x, { dur: 1.7, v: V, a: .2, swell: .9, choke: true, rel: .2 }); this._note(id, 'hit', 50, x + 1.75, { v: V, r: 1 }); ende = x + 2.5; },
        glocken: () => lied('glock', [[86, 1], [89, 1], [93, 1], [98, 2], [96, 1], [93, 2], [94, 1], [93, 1], [91, 1], [89, 1], [91, 1], [89, 1], [88, 1], [81, 1], [85, 1], [88, 1], [86, 3]], .27),
        chor: () => { let x = t0; for (const [d, ...ms] of CHORAL) { ms.forEach((m, i) => this._note(id, 'sus', m, x, { dur: d * .54 + .06, v: V * (i === ms.length - 1 ? 1 : .8), leg: x > t0, a: .07, rel: .3, swell: d > 1 ? .3 : .1, r: i === ms.length - 1 ? 1 : 2 })); x += d * .54; } ende = x; },
        harfe: () => { const l = [2, 4, 5, 7, 9, 10, 0].flatMap(p => [48, 60, 72, 84].map(o => o + p)).sort((a, b) => a - b); s('pluck', [...l, ...l.slice(4).reverse()], .055); },
        posaunen: () => { const je = .5; this._note(id, 'sus', 50, t0, { dur: .95, v: V, a: .06, gliss: -5, gleit: .09, r: 1 }); let x = t0 + .9; for (const [i, [o, u, d]] of [[57, 53, 2], [58, 55, 1], [57, 53, 1], [55, 52, 1], [53, 50, 1], [52, 49, 2], [50, 45, 3]].entries()) { this._note(id, 'sus', o, x, { dur: d * je + .05, v: V, a: .05, gliss: i ? undefined : -7, gleit: .09, leg: true, rel: .28, swell: d > 1 ? .3 : 0, r: 1 }); this._note(id, 'sus', u, x, { dur: d * je + .05, v: V * .7, a: .06, leg: i > 0, rel: .28, r: 2 }); x += d * je; } ende = x; },
      })[id]?.();
    }
    this.frei[id] = ende + .4; this.solistBis = ende; return st || null;
  }

  stille(t) { this.lausche(null); this.solist = null; this.klang.stille(t + .25, .5); this.schritt = 'still'; this.seit = t; this.ereignisse = this.ereignisse.filter(e => e.t < t + .3); this.ereignisse.forEach(e => (e.bis = Math.min(e.bis, t + .5))); }
  oboe(t) { this.klang.level('oboen', .62, t, .1); this.a = this._note('oboen', 'stim', 69, t, { v: .95, a: .12, lang: true }); this.schritt = 'oboe'; this.seit = t; }
  gruppe(t) {
    const G = GRUPPEN[++this.n]; this.G = G; this.c = this.zeigC = -G.c - rnd(5); this.griff = null; this.schritt = 'ziehen'; this.seit = t; this.ruhe = 0; this.amp = 0; this.teile = [];
    for (const [id, tn] of Object.entries(G.toene)) { this.klang.level(id, .5, t, .1); tn.forEach(m => { const f = STREUT[this.teile.length % STREUT.length], c0 = this.c * f, h = this._note(id, 'sus', m, t + .05 + Math.random() * .25, { v: .62, a: .3, cents: c0, lang: true }); this.teile.push({ h, f, c0 }); this.griffe.push({ id, h }); }); }
    if (this.teile.length < 3) { const [id, [m]] = Object.entries(G.toene).at(-1), f = STREUT[2], c0 = this.c * f; const h = this._note(id, 'sus', m, t + .2, { v: .4, a: .3, cents: c0, lang: true }); this.teile.push({ h, f, c0 }); this.griffe.push({ id, h }); }
  }
  zieh(dc) { if (this.schritt === 'ziehen') { this.c = clamp(this.c + dc, -TIEF, HOCH); this.hand = 1; } }
  // Die Hand darf überall zufassen, die Linie geht mit. Wer dicht daneben greift, dem kommt sie beim Ziehen entgegen, und dicht an der goldenen hält sie von selbst
  fass(x, y) { if (this.schritt === 'ziehen') { this.hand = 1; this.griff = { x, y, ab: y - (this.hoehe() - this.c * this.jeCent()) }; } }
  fuehr(x, y) { const g = this.griff; if (!g || this.schritt !== 'ziehen') return; if (Math.abs(g.ab) < 70 && (y - g.y) * g.ab > 0) g.ab *= Math.exp(-Math.abs(y - g.y) / 45); g.x = x; g.y = y; const z = clamp((this.hoehe() - (y - g.ab)) / this.jeCent(), -TIEF, HOCH); this.c = Math.abs(z) < 9 ? z * .2 : z; }
  lass() { this.griff = null; }
  tick(t, dt) {
    this.t = t; if (this.solist && t > this.solistBis + .2) { this.solist = null; this.naechst = 0; }
    this.linie += ((this.schritt === 'oboe' || this.schritt === 'ziehen' || this.schritt === 'sitzt' || this.schritt === 'quinten' && t < this.seit + 2.5 ? 1 : 0) - this.linie) * Math.min(1, dt * 1.6); this.gelb *= Math.exp(-dt * 1.4); if (this.schritt === 'dudeln') this.dudeln(t);
    if (this.schritt === 'ziehen') {
      const tol = 5 + Math.max(0, t - this.seit - 10) * .7; for (const { h, f, c0 } of this.teile) for (const v of h.voices) v && v.cents(this.c * f - c0, t, .05); this.amp += (1 - this.amp) * Math.min(1, dt * 2); this.ruhe = Math.abs(this.c) < tol ? this.ruhe + dt : 0; if (this.ruhe > .1) this.c *= Math.exp(-dt * 5);
      if (this.ruhe > .5) { this.schritt = 'sitzt'; this.seit = t; this.gelb = 1; for (const { h, c0 } of this.teile) for (const v of h.voices) v && v.cents(-c0, t, .08); this.c = 0; for (const id of Object.keys(this.G.toene)) this.klang.level(id, .36, t + .8, .6); }
    }
    this.zeigC += (this.c - this.zeigC) * Math.min(1, dt * 14); return this.schritt;
  }
  // Der gemeinsame Ton: Erst atmet das ganze Orchester auf dem A, dann legen die Streicher ihre leeren Quinten darunter, Bässe und Hörner das D, und alles blüht auf, bevor es verklingt
  quinten(t) {
    this.schritt = 'quinten'; this.seit = t; const L = (id, p) => p.forEach(([dt, v]) => this.klang.level(id, v, t + dt, .7)), Q = { violinen: [[69, 76], [62, 69], [69, 74, 81]], bratschen: [[62, 69], [55, 62], [57, 62, 69]], celli: [[50, 57], [43, 50], [38, 45, 57]], kontrabass: [[33, 38], [38, 43], [26, 38]] };
    for (const id in Q) { L(id, [[0, .5], [1, .6], [5.2, .76], [7.6, .5], [9, .3]]); Q[id].forEach((p, i) => p.forEach(m => this._note(id, 'sus', m, t + 1.7 + i * 1.7 + Math.random() * .14, { dur: i === 2 ? 4.4 : 2, v: .55, a: i === 2 ? .5 : .3, rel: i === 2 ? 1.4 : .6, swell: i === 2 ? .3 : 0 }))); }
    for (const id of ['floeten', 'oboen', 'klarinetten', 'fagotte', 'hoerner', 'trompeten', 'posaunen']) L(id, [[0, .45], [1, .62], [2.6, .46], [5, .66], [7.4, .42], [8.8, .28]]); for (const [id, ms] of [['hoerner', [50, 62]], ['posaunen', [38, 45]], ['floeten', [86]], ['fagotte', [38, 50]]]) for (const m of ms) this._note(id, 'sus', Math.max(m, SEC[id].lage[0] - 5), t + 5.1 + Math.random() * .2, { dur: 4, v: .5, a: .7, rel: 1.3 });
    if (this.klang.has('chor')) { L('chor', [[5, .5], [7.6, .34], [9, .2]]); for (const m of [50, 57, 62, 69, 74]) this._note('chor', 'sus', m, t + 5.3 + Math.random() * .2, { dur: 3.9, v: .5, a: .9, rel: 1.5 }); } // jetzt summt auch der Chor mit
    this.klang.level('harfe', .55, t); for (let i = 0; i < 20; i++) this._note('harfe', 'pluck', 50 + [0, 7, 12, 14, 19, 24, 26, 31, 36, 38][i % 10] + (i > 9 ? 5 : 0), t + 5 + i * .06, { v: .34 }); this.klang.level('pauken', .5, t); this._note('pauken', 'roll', 38 + 7, t + 3.4, { dur: 2.3, v: .4, a: .8, swell: .9, choke: true, rel: .9 }); if (this.klang.has('glocken')) { this.klang.level('glocken', .4, t); this._note('glocken', 'swells', 0, t + 2.9, { v: .3 }); this._note('glocken', 'glock', 98, t + 5.6, { v: .4 }); }
    for (const { h } of this.griffe) h.end(t + 9, 1.8); this.a.end(t + 9, 1.8); for (const e of this.ereignisse) if (e.bis === Infinity) e.bis = t + 9; this.ende = t + 11;
  }

  // ---- Fünf Lampen: Aus dem Nachklang wächst ein ruhender Klang, jede Flamme gibt ihm eine Farbe
  lampen(t) {
    this.schritt = 'lampen'; this.seit = t; this.wert = { glut: 0, wind: 0, licht: 0, dampf: .2, sehn: 0 }; const L = this.liegt; for (const [id, art, ms, v] of [['kontrabass', 'sus', [38], .5], ['celli', 'sus', [45, 50], .5], ['bratschen', 'sus', [57, 62], .45], ['violinen', 'trem', [69, 74], .42], ['hoerner', 'sus', [50, 57], .6], ['posaunen', 'sus', [45, 50], .5], ['pauken', 'roll', [50], .5], ['floeten', 'sus', [81, 86], .5], ['klarinetten', 'sus', [69, 76], .5], ['chor', 'sus', [50, 57, 62, 69], .5]]) { this.klang.level(id, .02, t - .02, .02); (L[id] ||= []).push(...ms.map(m => { const h = this.klang.note(id, art, m, t + .05 + Math.random() * .3, { v, a: 1.2 }); return { id, m, h, n: 0 }; })); } this.phrase = t + 1; this.perle = t + 1;
  }
  klangbild(t, w) { // w: Flammenhöhen; ruft main in jedem Bild auf
    if (this.schritt !== 'lampen') return; const k = this.klang, W = this.wert, s = (id, v) => { if (Math.abs(k.bus[id].level - v) > .012) k.level(id, v, t, .3); }; for (const g in W) W[g] += ((w[g] ?? 0) - W[g]) * .06; const an = clamp((t - this.seit) / 2.5), { glut: G, wind: V, licht: H, dampf: D, sehn: Z } = W;
    s('kontrabass', an * (.3 + .4 * G)); s('celli', an * (.32 + .28 * G + .15 * Z)); s('bratschen', an * (.34 + .2 * G)); s('violinen', an * clamp(V * .8 + .1 * G)); s('hoerner', an * clamp(G * .85)); s('posaunen', an * clamp((G - .35) * 1.1)); s('pauken', an * clamp((G - .2) * .85)); s('chor', an * clamp((G - .3) * .8)); s('floeten', an * clamp(H * .62)); s('klarinetten', an * (.16 + .3 * H)); s('harfe', .3 + .2 * D); s('glocken', .3 + .3 * H); s('celesta', .3 + .3 * H); s('solovioline', .34 + .35 * Z); if (Math.abs((this._d ?? -1) - D) > .012) { this._d = D; k.dampf(D, t); }
    s('solocello', .4 + .35 * Z);
    // Die Violine ruft. Mal schweigen die anderen, mal nimmt Bratsche oder Cello ihren Gedanken auf, und selten singen beide zusammen
    if (Z > .14 && t > this.phrase) {
      const R = wahl(RUFE.filter(r => r !== this.ruf)); this.ruf = R; const sing = (id, P, x0, v, swell) => { let x = x0, vor = 0; for (const [m, d] of P) { this._note(id, 'sus', m, x, { dur: d + .06, v, leg: x > x0, a: .1, rel: .34, swell, gliss: vor && Math.abs(m - vor) > 1 ? -Math.sign(m - vor) * Z : 0, gleit: .05, r: 1 }); vor = m; x += d; } return x; };
      let x = sing('solovioline', R.ruf, t + .1, .75, .35); const nr = this.rufe = (this.rufe || 0) + 1, letzter = R.ruf.at(-1)[1], cello = k.has('solocello') ? 'solocello' : 'celli', ab = x - letzter * .42; if (nr % 2 === 0 || nr > 2 && Math.random() < .3) { const w = nr % 6 === 0 ? 2 : nr % 4 === 0 ? 1 : 0; if (w !== 1) x = Math.max(x, sing(cello, R.solocello, ab, .85, .4)); if (w !== 0) x = Math.max(x, sing('bratschen', R.bratschen, ab, w === 2 ? .8 : 1, .4)); if (nr % 4 === 0) [38, 45, 50].forEach((m, i) => this._note('kontrabass', 'pizz', m, ab + .1 + i * .5, { v: .8 })); } this.phrase = x + .5;
    }
    if (t > this.perle) { if (Math.random() < D * .9) { const o = wahl([50, 57, 62]); [0, 7, 12, 19].forEach((q, i) => this._note('harfe', 'pluck', o + q, t + .08 + i * .13, { v: .34 })); } if (Math.random() < H * .9 && k.has('celesta')) this._note('celesta', 'ton', wahl([81, 86, 88, 93]), t + .1, { v: .4 }); this.perle = t + .75 + Math.random() * .5; }
  }
  ausklingen(t) { for (const l of Object.values(this.liegt)) for (const { h } of l) h.end(t, 2.2); this.liegt = {}; for (const e of this.ereignisse) if (e.t > t) e.h.end(t, .2); this.schritt = 'fertig'; }

  // Goldene Linie des A, darüber die wackelnde Linie der Gruppe
  hoehe() { const R = this.raum; return R.bogen.o + (R.bogen.u - R.bogen.o) * .84; }
  jeCent() { return Math.min(this.raum.h * .0036, (this.hoehe() - 22) / (TIEF * .62)); } // auch die Stimme, die zu hoch steht, bleibt im Bild
  male(L, farben) {
    const t = this.t || 0, R = this.raum, a = this.linie, y0 = this.hoehe(); if (a < .02) return; goldlinie(L, R, y0, t, { a, gelb: this.gelb, bis: R.w * (.04 + .92 * Math.min(1, a * 1.15)) });
    if (this.schritt !== 'ziehen' && this.schritt !== 'sitzt') return; const c = this.zeigC, schweb = 440 * (2 ** (c / 1200) - 1); const ver = this.schritt === 'sitzt' ? Math.max(0, 1 - (t - this.seit) * 1.2) : 1, F = this.G.ids.map(id => farben[id]); this.teile.forEach(({ f }, i) => { if (i && Math.abs(c) > 3) schwebelinie(L, R, y0 - c * f * this.jeCent(), [F[i % F.length], F[(i + 1) % F.length]], { am: Math.min(12, Math.abs(c * f) * .3) * Math.sqrt(R.w * R.h) / 930 * this.amp, ph: t * (3 + i * 1.7) + i * 2, ver: .5 * ver, a: .62 * Math.min(1, Math.abs(c) / 14) }); }); schwebelinie(L, R, y0 - c * this.jeCent(), F, { am: Math.min(26, Math.abs(c) * .8) * Math.sqrt(R.w * R.h) / 930 * this.amp, ph: t * Math.min(16, Math.abs(schweb) * 2.4), ver });
    // Hier fasst man an: ein kleiner Lichtkranz auf der Linie, der auf die Hand wartet
    if (this.schritt === 'ziehen') { const g = this.griff, e = Math.sqrt(R.w * R.h) / 930, x = this.gx = (this.gx ?? R.w * .5) + ((g ? g.x : R.w * .5) - (this.gx ?? R.w * .5)) * (g ? .5 : .06), y = y0 - c * this.jeCent(), p = g ? 1 : .5 + .5 * Math.sin(t * 4), al = a * this.amp; for (let r = 0; r < 2; r++) { const n = r ? 14 : 8, Q = (r ? 17 + 5 * p : 8) * e; for (let i = 0; i < n; i++) { const w = i / n * 6.283 + t * (r ? -.8 : 1.4); L.strich(x + Math.cos(w) * Q, y + Math.sin(w) * Q, w + 1.571, 12 * e, (r ? 3.4 : 8) * e, .4, (i * .137) % 1, 1, 1, r ? .84 : .95, r ? .46 : .8, al * (r ? .55 + .4 * p : .95)); } }
      for (const s of [-1, 1]) for (const d of [-1, 1]) L.strich(x + d * 5.5 * e, y + s * (33 + 5 * p) * e, d * s * .75, 15 * e, 4 * e, 0, .4, 1, 1, .88, .56, al * (g ? .35 : .9)); }
  }
}
