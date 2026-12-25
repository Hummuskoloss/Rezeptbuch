// Momente: Die Geste des Einstimmens kehrt im Konzert wieder. Das Orchester hält inne und fragt nach einer Farbe,
// ein Musiker tritt vor und lässt sich führen, und beim Wechsel des Komponisten steigt jede eingestimmte Gruppe in den neuen Stil ein.
// Hier steht, was dabei klingt. Was man sieht und zieht, steht in linien.js. Ohne Hand am Pult geht alles nach kurzer Zeit von selbst weiter.

import { SEC, PLATZ } from './besetzung.js';
import { waehleWerk, leiter, gesang } from './stile.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mod = (a, n) => ((a % n) + n) % n, ab = (p, lo) => lo + mod(p - lo, 12);

// Drei Wege aus dem Halt, vom dunkelsten zum hellsten. Alle stehen über dem tiefen A und führen zurück nach D
const DUNKEL = { name: 'Dunkel', stufe: 0, pcs: [9, 0, 4], modus: 'moll' }, HELL = { name: 'Hell', stufe: 13, pcs: [9, 1, 4], modus: 'dur' };
const MITTE = [{ name: 'Offen', stufe: 2, pcs: [9, 2, 4] }, { name: 'Drängend', stufe: 7, pcs: [9, 1, 7, 4] }, { name: 'Weich', stufe: 5, pcs: [9, 5, 0] }];
const ZIEHT = { violinen: 72, klarinetten: 60, celli: 48, oboen: 72, hoerner: 48, trompeten: 60 }; // wer auf der Linie liegt, und wie hoch
const WEG = [[['solocello', 'klarinetten', 'solovioline'], ['hoerner', 'oboen', 'floeten'], ['fagotte', 'klarinetten', 'solovioline']], [['solocello', 'hoerner', 'trompeten'], ['posaunen', 'klarinetten', 'violinen'], ['solocello', 'trompeten', 'floeten']]]; // wer danach vortritt, leise und laut
export const SOLO = Object.fromEntries(Object.entries({ solovioline: 'die Solovioline', violinen: 'die Violinen', floeten: 'die Flöte', oboen: 'die Oboe', klarinetten: 'die Klarinette', fagotte: 'das Fagott', hoerner: 'das Horn', trompeten: 'die Trompete', posaunen: 'die Posaune', celli: 'die Celli', solocello: 'das Cello' }).map(([id, x]) => [id, { eine: x, n: x.slice(4), viele: id === 'violinen' || id === 'celli' }]));
const PAAR = { solovioline: 'oboen', violinen: 'celli', floeten: 'klarinetten', oboen: 'klarinetten', klarinetten: 'fagotte', fagotte: 'klarinetten', hoerner: 'klarinetten', trompeten: 'hoerner', posaunen: 'hoerner', celli: 'fagotte', solocello: 'fagotte' };
export const FLINK = new Set(['solovioline', 'violinen', 'floeten', 'klarinetten']);

// Drei Stimmen zwischen zwei Komponisten. Rastet eine ein, spielen ihre Gruppen schon im neuen Stil
const STIMMEN = [
  { name: 'Tiefe Streicher', zieht: 'celli', toene: [45, 57], q: -.82, ids: ['celli', 'kontrabass', 'fagotte', 'posaunen', 'pauken'] },
  { name: 'Bläser', zieht: 'klarinetten', toene: [57, 69], q: .42, ids: ['floeten', 'oboen', 'klarinetten', 'hoerner', 'trompeten', 'harfe', 'glocken'] },
  { name: 'Hohe Streicher', zieht: 'violinen', toene: [69, 81], q: .88, ids: ['violinen', 'bratschen'] },
];
const KEIM = { tschaikowski: ['harfe', 'kontrabass'], debussy: ['harfe'], beethoven: ['bratschen'] }; // was vom neuen Stil sofort zu hören ist; Flügel und Cembalo sind es immer
const taktzeit = K => K.werk.n * 60 / K.werk.tempo(K.f), LANGSAM = 2.7;

export class Momente {
  constructor(K) { Object.assign(this, { K, halt: null, vamp: null, solo: null, nr: 0, frei: Infinity, wunsch: false, sperre: null, buch: [] }); }
  get beschaeftigt() { return !!(this.halt || this.vamp || this.solo); }
  pegel(id) { const s = this.solo, h = this.halt; if (s) { const G = this.K.f.glut; const x = s.naeh - .22; return id === s.id ? .03 + (x > 0 ? .13 : .24) * x + .15 * G : -.03 - .13 * Math.max(0, x) - .11 * G; } const v = this.vamp; if (v) return v.stimmen.some(q => q.zieht === id && !q.fest) ? .2 : v.sperre.size ? -.06 : 0; return h && id === h.zieht ? .12 : 0; }

  // Jeden 45-ms-Takt: was ohne Hand von selbst weitergeht, und wie nah der Solist am Ohr steht
  tick(jetzt, dt) {
    const K = this.K, h = this.halt, v = this.vamp, s = this.solo;
    if (h && jetzt > h.t && !h.fest) { if (K.naechst) { this._haltWeg(jetzt); K.t = Math.max(jetzt + .1, h.t + .2); K.b = 0; } else if (jetzt > h.t + (h.hand ? 9 : 6) && jetzt > h.hand + 3) this.haltFest(jetzt); else if (jetzt > h.atem) this._atmen(h, jetzt); }
    if (v && jetzt > v.t) v.stimmen.forEach((q, i) => { if (!q.fest && jetzt > v.t + 7 + i * 1.7 && jetzt > v.hand + 3.4) this.einrasten(i, jetzt, true); });
    if (s && jetzt > s.t) { const nah = s.hand ? s.wert : .22; s.naeh += (nah - s.naeh) * Math.min(1, dt / .4); s.neben += ((s.hand ? s.ab : 0) - s.neben) * Math.min(1, dt / .14);
      const x = s.neben, c = Math.abs(x) < .02 ? 0 : x * 85 + Math.sin(jetzt * 34) * 16 * Math.abs(x); if (c || s.schief) { for (const v of K.klang.voices[s.id]) v.cents?.(c, jetzt, .05); s.schief = c; } // neben der Linie kommt der Ton ins Rutschen, der Hand hinterher
       s.eng = s.naeh > .7 ? s.eng + dt : Math.max(0, s.eng - dt * 2); if (s.hand) { s.summe += s.wert * dt; s.zeit += dt; } K.klang.naehe(s.id, s.hand ? -.45 + 1.45 * s.naeh : 0, jetzt, .3); }
  }

  // ---- Akkorde formen
  _raster() { return taktzeit(this.K) > LANGSAM ? 4 : 8; }
  faellig() { // wird am Taktanfang gefragt
    const K = this.K, z = K.takt - K.werk?.lied; if (K.phase !== 'spielt' || K.werk.frei || K.naechst || this.beschaeftigt || K.takte.length - K.seit < 3) return false;
    if (this.wunsch) return taktzeit(K) > LANGSAM || z % 2 === 0; return K.t >= this.frei && z > 0 && z % this._raster() === 0;
  }
  bremst(takt, rest) { const K = this.K, r = this.wunsch ? (taktzeit(K) > LANGSAM ? 1 : 2) : this._raster(); return !this.beschaeftigt && !K.werk.frei && !K.naechst && K.phase === 'spielt' && K.takte.length - K.seit >= 3 && takt + 1 > K.werk.lied && (takt + 1 - K.werk.lied) % r === 0 && (this.wunsch || K.t + rest >= this.frei); }
  innehalten() { const t = this.K.klang.ctx.currentTime; if (this.K.werk?.frei || this.halt || this.vamp || this.wunsch || this.K.phase !== 'spielt' || this.solo && t < this.solo.t + 5) return false; this.wunsch = true; if (this.solo) this.solo.rest = 0; return true; }

  beginneHalt(t) {
    const K = this.K, f = K.f, G = f.glut, nr = this.nr++, laut = G > .58 ? 1 : 0, da = id => K.an(id), W = WEG[laut][nr % 3], z = ['violinen', laut ? 'hoerner' : 'klarinetten', laut ? 'trompeten' : 'oboen', 'celli'][nr % 4], zieht = da(z) ? z : 'violinen';
    this.wunsch = false; K._k(t); K.losAlle(t + .05, .5); const wege = [DUNKEL, MITTE[nr % 3], HELL].map((F, i) => ({ ...F, wer: da(W[i]) ? W[i] : 'violinen', m: ZIEHT[zieht] + F.stufe }));
    const i = f.licht > .5 ? 2 : 0; this.halt = { t, zieht, wege, i: -1, stimme: [], saiten: [], hand: 0, fest: 0, atem: t + 1.4 }; const O = { v: .5, a: .45, rel: .7 };
    K.halte('kontrabass', 'sus', [33], { ...O, v: .58 }); K.halte(zieht === 'celli' ? 'fagotte' : 'celli', 'sus', [45], O); if (zieht !== 'hoerner') K.halte('hoerner', 'sus', laut ? [57, 52] : [57], { ...O, v: .4 }); if (G > .35) K.halte('pauken', 'roll', [45], { v: .2 + .25 * G, a: 1.2 });
    if (laut) K.ton('glocken', 'swells', 0, { t0: t, je: 1, v: .2 + .3 * G }); this.haltZu(1, t); this.start = i; return this.halt;
  }
  // Die Hand erreicht eine andere Linie: der ganze Akkord wechselt die Farbe, immer von Akkordton zu Akkordton
  haltZu(i, jetzt = this.K.klang.ctx.currentTime) {
    const K = this.K, h = this.halt; if (!h || h.i === i || h.fest) return; const t = Math.max(jetzt + .02, h.t), W = h.wege[i], vor = h.wege[h.i]; K._k(t);
    for (const e of h.stimme) K._ende(e, t + .05, .3); const o = { t0: t, je: 1, lang: true, a: vor ? .09 : .5, leg: !!vor, gliss: vor ? -Math.sign(W.m - vor.m) * Math.min(.7, Math.abs(W.m - vor.m) * .15) : undefined }; h.stimme = [1, 0].map(r => K.ton(h.zieht, 'sus', W.m, { ...o, v: r ? .85 : .6, r })).filter(Boolean); h.i = i;
    const beb = K.f.wind > .6 ? 'trem' : 'sus', br = K.lage('halt_br', W.pcs, 53, 67, 2); h.atem = Math.max(h.atem, t + 1.9); K.halte('bratschen', beb, br, { v: .5, a: .25, rel: .5 }); const hoch = h.zieht === 'violinen' ? 'klarinetten' : 'violinen'; K.halte(hoch, hoch === 'violinen' ? beb : 'sus', K.lage('halt_h', W.pcs, 64, 77, 2), { v: .42, a: .25, rel: .5 });
    if (vor) { this._stumm(h, t); leiter(W.pcs, 57, 88).forEach((m, j) => this._saiten(m, .03 + j * .055, { t0: t, v: .4 })); if (i === 2) K.ton('celesta', 'ton', 93, { t0: t, je: 1, at: .35, d: 2, v: .35 }); }
  }
  // Solange die Hand sucht, atmet der Akkord: leise Harfenwellen, damit nichts stehen bleibt
  _atmen(h, jetzt) { const K = this.K, L = leiter(h.wege[h.i].pcs, 45 + 12 * (h.welle = (h.welle || 0) + 1 & 1), 82); K._k(jetzt + .08); L.slice(0, 6).forEach((m, j) => this._saiten(m, j * .17, { v: .26 })); h.atem = jetzt + 2.3; }
  // x: Abstand zur Linie, -.5 bis .5. Die beiden Hälften der Gruppe reiben sich dann hörbar und schweben gegeneinander
  schwebe(x, hand = true) { const h = this.halt; if (!h || h.fest) return; const c = Math.min(26, Math.abs(x) * 60); h.stimme.forEach((e, j) => e.h.voices.forEach(v => v && v.cents(j ? -c : c))); if (hand) h.hand = this.K.klang.ctx.currentTime; }
  haltFest(jetzt = this.K.klang.ctx.currentTime, hand = false) {
    const K = this.K, h = this.halt; if (!h || h.fest) return; for (const e of h.stimme) for (const v of e.h.voices) v && v.cents(0, jetzt, .06); h.fest = jetzt; h.vonHand = hand; K.extra[h.zieht] = 1; K.welle_ = Math.min(1, K.welle_ + .35);
    // Dunkel und Hell rufen auch das passende Stück auf
    const W = h.wege[h.i], st = Math.max(jetzt + 1.5, h.t + 2.2), G = K.f.glut, O = { t0: st, je: 1 }; K._k(jetzt); this.buch.push({ art: 'halt', wie: W.name, wer: W.wer, hand });
    const L = leiter([...new Set([...W.pcs, 9, 2])], 50, 91); this._anlauf(L, st, G);
    const alt = K.werk, z = alt.lied + Math.ceil(Math.max(0, K.takt - alt.lied) / 4) * 4; if (W.modus && (W.modus === 'dur') !== K.soll.licht > .5) { const L = W.modus === 'dur' ? .76 : .24; K.soll = { ...K.soll, licht: L }; K.onLicht(L); } const neu = waehleWerk(K.stil, K.soll, alt); K.losAlle(st + .04, .6); for (const e of h.stimme) K._ende(e, st + .04, .6); this._stumm(h, st); if (neu !== alt) K._nimm(neu, st, neu.lied); else { K.takt = z < alt.takte - 1 ? z : alt.lied; K.b = 0; K.t = st; } this.halt = null; this.zuletzt = h; this.beginneSolo(st, W.wer);
    const auf = 69; K.ton(W.wer, 'sus', K._in(W.wer, auf), { ...O, at: -.5, d: .55, v: .75, r: 1, a: .06, rel: .2 });
  }
  // Die Harfe rauscht hinauf, das Becken schwillt an. Auf dem neuen Schlag dämpft die Hand die Saiten
  _anlauf(L, st, G) { const K = this.K; L.forEach((m, i) => { const at = -.95 + .9 * i / L.length; K.ton('harfe', 'pluck', m, { t0: st, je: 1, at, d: .06 - at, v: .22 + .27 * i / L.length, choke: true, rel: .22 }); }); if (G > .3) K.ton('glocken', 'swells', 0, { t0: st, je: 1, at: -1.05, v: .19 + .43 * G }); }
  _saiten(m, at, o) { const e = this.K.ton('harfe', 'pluck', m, { je: 1, at, lang: true, ...o }); if (e) { e.bis = e.t + 1.4; this.halt.saiten.push(e); } }
  _stumm(h, t) { for (const e of h.saiten) if (e.bis > t) this.K._ende(e, Math.max(e.t + .02, t), .35); h.saiten = []; }
  _haltWeg(t) { const h = this.halt; if (!h) return; for (const e of h.stimme) this.K._ende(e, Math.max(t, h.t) + .12, .7); this._stumm(h, Math.max(t, h.t) + .1); this.halt = null; }

  // ---- Solo führen: Der Stil begleitet, einer singt. Ohne Hand spielt er brav vom Blatt. Auf der goldenen Linie blüht er auf und das Orchester trägt ihn, daneben gerät er ins Wanken
  beginneSolo(t, id) {
    const K = this.K, takt = taktzeit(K), z = clamp(Math.round(17 / takt / 4) * 4, 4, 16); if (!K.klang.has(id)) id = id === 'solocello' ? 'celli' : 'violinen';
    const s = this.solo = { id, platz: PLATZ[id] || id, t, takte: z, rest: z, naeh: .22, wert: .22, ab: 0, neben: 0, schief: 0, eng: 0, summe: 0, zeit: 0, hand: false, okt: 0, toene: [], n: 0 }; const M = []; for (let i = 0, x = K.takt; i < z; i++, x = K.werk.folge(x)) M.push(...this._linie(x).map(q => q[2])); let lo = Math.min(...M), hi = Math.max(...M); const L = SEC[s.platz].lage;
    let best = 1e9; for (const o of [0, 12, -12, -24]) { const q = Math.max(0, hi + o - L[1] - 2) * 2 + Math.max(0, L[0] - 3 - lo - o) * 2 + Math.abs((lo + hi) / 2 + o - L[2] - 3) * .4; if (q < best) { best = q; s.okt = o; } } s.von = lo + s.okt; s.bis = hi + s.okt; K.klang.naehe(id, .45, t, .6);
  }
  _linie(takt) { // Vorschläge und Läufe, die ein Instrument nicht singen kann, werden zu dem Ton, der sie trägt
    const K = this.K, W = K.werk, je = 60 / W.tempo(K.f), flink = FLINK.has(this.solo.id), T = W.m[takt].filter(q => q[1] * je > .06 || W.m[takt].length < 2).map(q => (flink ? q : [q[0], q[1], q[2]])), zart = T.filter(q => q[1] * je < (flink ? .085 : .17)).length; return T.length > 4 && zart > T.length * .3 ? gesang(T, W.n) : T;
  }
  singe(k, mel) { // ein Schlag Melodie für den Solisten, bei großer Nähe mit einer zweiten Stimme
    const K = this.K, s = this.solo, f = K.f, kurz = mel.some(q => q.d * k.d < .2), alt = k.mel; k.mel = mel; K.sing(s.id, k, { okt: s.okt, v: .62 + .28 * s.naeh, schwung: clamp(f.sehn * .3 + s.naeh * .9 - .1), kurz }); if (s.eng > 2.5 && k.b === 0 && k.neu) K.harfe(k, .3); k.mel = alt;
    for (const q of mel) s.toene.push({ t: k.t + q.at * k.d, d: q.d * k.d, m: q.m + s.okt }); if (s.toene.length > 60) s.toene.splice(0, 20); const zwei = PAAR[s.id];
    if (s.eng > 1.2 && K.klang.has(zwei)) for (const q of mel) if (q.d * k.d > .28) { const U = SEC[zwei].lage, L = leiter(k.ch.pcs, U[0], U[1]).filter(m => ![0, 1, 2, 10, 11].includes(mod(m - q.m, 12))); let m = null; for (const x of L) if (x < q.m + s.okt + (s.okt < 0 ? 12 : 0) && (m == null || Math.abs(x - q.m - s.okt + 5) < Math.abs(m - q.m - s.okt + 5))) m = x; if (m != null) K.ton(zwei, 'sus', m, { at: q.at, d: q.d + .05, v: .55, r: 2, leg: true, a: .08, rel: .25 }); }
  }
  // Schon gespielte und kommende Töne, damit die goldene Linie vorauslaufen kann
  vorschau(bis) {
    const K = this.K, s = this.solo; if (!s) return []; const o = s.toene.slice(), N = K.werk, je = 60 / N.tempo(K.f); let { t, b, takt } = K, rest = s.rest, T = null; if (b > 0) T = K.T;
    while (t < bis && (rest > 0 || b > 0)) { if (b === 0) { T = this._linie(takt); rest--; } for (const q of T) if (q[0] >= b - 1e-6 && q[0] < b + 1 - 1e-6) o.push({ t: t + (q[0] - b) * je, d: q[1] * je, m: q[2] + s.okt }); t += je; if (++b >= N.n) { b = 0; takt = N.folge(takt); } } return o;
  }
  // hand: Ist sie überhaupt da? wert: wie nah an der Linie. ab: wie weit darüber oder darunter, -1 bis 1
  fuehre(wert, hand, ab = 0) { const s = this.solo; if (s) { s.wert = wert; s.hand = hand; s.ab = ab; } }
  endeSolo(t) {
    const K = this.K, s = this.solo; if (!s) return; const schnitt = s.zeit > 2 ? s.summe / s.zeit : 0; this.solo = null; K.klang.naehe(s.id, 0, t, .8); if (s.schief) for (const v of K.klang.voices[s.id]) v.cents?.(0, t, .1); this.buch.push({ art: 'solo', wer: s.id, stil: K.stil, schnitt, hand: s.zeit > 2 }); this.frei = t + 42 + 16 * Math.random();
    if (schnitt > .55) { K.welle_ = 1.1; for (const id of ['violinen', 'hoerner', s.platz]) K.extra[id] = 1; this.gelungen = { t, wer: s.platz }; if (K.f.glut > .25) K.ton('glocken', 'crash', 0, { t0: t, je: 1, v: .22 + .4 * K.f.glut }); }
  }

  // ---- Übergänge stimmen: Alles sammelt sich auf dem A. Der neue Stil läuft schon an, aber erst eingestimmte Gruppen spielen mit
  uebergang(neu, W, t) {
    const K = this.K, f = K.f, T = 1.15 + .3 * f.sehn; if (this.solo) this.endeSolo(t); this._haltWeg(t); this._vampWeg(t); this.wunsch = false; K._k(t); K.losAlle(t + .06, .7);
    const O = { t0: t, je: 1 }, V = { t: t + T * .55, neu, hand: 0, noch: null, zahl: 0, sperre: new Set(STIMMEN.flatMap(s => s.ids)) }; for (const id of KEIM[neu] || []) V.sperre.delete(id); V.stimmen = STIMMEN.map((s, i) => ({ ...s, q: s.q * (Math.random() < .5 && i === 1 ? -1 : 1), fest: 0, toene: s.toene.map((m, j) => { const e = K.ton(s.zieht, 'sus', m, { ...O, at: i * .18, v: .8, a: .4, lang: true }); if (e) e.streu = [1, .58][j]; return e; }).filter(Boolean) }));
    if (f.glut > .3) K.ton('pauken', 'roll', 45, { ...O, d: T, v: .2 + .3 * f.glut, a: .4, choke: true, rel: .5 }); K.ton('kontrabass', 'sus', 33, { ...O, d: T + .1, v: .5, a: .4, rel: .6 }); leiter([9, 4, 2], 45, 86).forEach((m, i) => K.ton('harfe', 'pluck', m, { ...O, at: .25 + i * .075, d: 1.2, v: .34, choke: true, rel: .4 })); this.vamp = V; V.stimmen.forEach((q, i) => this.schwebeVamp(i, q.q, t, true)); return T;
  }
  schwebeVamp(i, q, t = this.K.klang.ctx.currentTime, still = false) { const V = this.vamp, s = V?.stimmen[i]; if (!s || s.fest) return; s.q = q; if (!still) V.hand = t; const c = clamp(q * 88, -84, 84); for (const e of s.toene) e.h.voices.forEach(v => v && v.cents(c * e.streu, t, .05)); }
  einrasten(i, t = this.K.klang.ctx.currentTime, selbst = false) {
    const K = this.K, V = this.vamp, s = V?.stimmen[i]; if (!s || s.fest) return; s.fest = t; s.selbst = selbst; if (!selbst) V.hand = t; for (const id of s.ids) V.sperre.delete(id); V.frisch = true; K.extra[s.zieht] = .9; K.welle_ = Math.min(1, K.welle_ + .3); const bis = Math.max(t + 1.5, K.t + .12); K._k(t + .02); // Es rastet ein: Der Ton steht einen Moment lang ganz rein im Raum, darüber blitzt eine Quinte auf
    [[62, 69, 74, 81], [69, 74, 81, 86], [74, 81, 86, 93]][i].forEach((m, j) => K.ton('harfe', 'pluck', m, { je: 1, at: j * .07, d: 1.4, v: .42, choke: true, rel: .5 })); K.ton('celesta', 'ton', [81, 86, 93][i], { je: 1, at: .22, d: 1.6, v: .5 }); K.klang.level(s.zieht, .8, t, .12); for (const e of s.toene) { e.h.voices.forEach(v => v && v.cents(0, t, .06)); K._ende(e, bis, .9); }
    if (V.stimmen.every(q => q.fest)) this._oeffnen(t);
  }
  _oeffnen(t) { // alle stimmen: Anlauf der Harfe, ein Auftakt, dann beginnt das Stück
    const K = this.K, V = this.vamp, G = K.f.glut, d = K._dauer(); V.noch = Math.max(0, Math.ceil((t + 1.05 - K.t) / d)); const st = K.t + V.noch * d; K._k(t); this._anlauf(leiter([9, 11, 1, 2, 4, 7], 45, 93), st, G); K._auftakt(K.werk, st); const hand = V.stimmen.filter(s => !s.selbst).length; if (hand > 1) { K.welle_ = 1.1; for (const id of ['violinen', 'celli', 'hoerner']) K.extra[id] = 1; this.gelungen = { t: st, wer: 'violinen' }; K.ton('glocken', 'crash', 0, { t0: st, je: 1, v: .2 + .35 * G }); } this.buch.push({ art: 'uebergang', neu: K.stil, hand });
  }
  _vampWeg(t) { const V = this.vamp; if (!V) return; for (const s of V.stimmen) if (!s.fest) for (const e of s.toene) this.K._ende(e, t + .1, .6); this.vamp = null; }
  schluss(t) { this._haltWeg(t); this._vampWeg(t); if (this.solo) { this.solo.zeit = 0; this.endeSolo(t); } this.wunsch = false; }
}
