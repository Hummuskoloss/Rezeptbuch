// Kapelle: spielt Schlag für Schlag in der Handschrift des gewählten Komponisten. Die fünf Gefühle bestimmen nur, wie er klingt.

import { SECTIONS, SEC, PLATZ, GEFUEHLE, ANFANG } from './besetzung.js';
import { STILE, NOTEN, AKK, leiter } from './stile.js';
import { Momente, ANLAUF, BEGLEITET } from './momente.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mod = (a, n) => ((a % n) + n) % n, rnd = a => (Math.random() * 2 - 1) * a, ab = (p, lo) => lo + mod(p - lo, 12);
const BRAUCHT = { chopin: ['fluegel'], glass: ['fluegel'], vivaldi: ['solovioline', 'cembalo'] }, AUFTAKT = { chopin: 'fluegel', tschaikowski: 'violinen', debussy: 'floeten' }, STREICHER = new Set(['violinen', 'bratschen', 'celli', 'solovioline']);
const GIPFEL = 1.05; // so lange schwillt das kurze Beckenrollen an

// Akkordlage mit wenig Bewegung zur vorigen; Terz und Septime sind wichtiger als der Grundton
const GEWICHT = [1.2, 0, 1, .3, .6, 1.1];
function lage(prev, pcs, lo, hi, n, neben = []) {
  const p = leiter(pcs, lo, hi), mitte = (lo + hi) / 2; let best = null, cost = 1e9; const c = [];
  const go = (i, k, s) => {
    if (s >= cost) return;
    if (k === n) {
      let q = s, sum = 0; for (let j = 0; j < n; j++) { sum += c[j]; if (prev && prev.length === n) { const d = Math.abs(c[j] - prev[j]); q += d * .55 + (d > 5 ? 2 : 0); } }
      q += Math.abs(sum / n - mitte) * .16; if (q < cost) { cost = q; best = c.slice(); } return;
    }
    for (let j = i; j < p.length; j++) {
      const m = p[j], gap = k ? m - c[k - 1] : 9; let e = GEWICHT[pcs.indexOf(m % 12)] ?? 1; for (const x of neben) { const w = Math.abs(m - x); if (w === 1 || w === 13) e += 4; }
      if (k) { if (gap < 2) e += 5; if (gap === 2) e += .5; if (gap > 12) e += 3; if (c[k - 1] < 53 && gap < 5) e += 3; for (let q = 0; q < k; q++) { if (c[q] % 12 === m % 12) e += 3; if (m - c[q] === 13) e += 4; } }
      c[k] = m; go(j + 1, k + 1, s + e);
    }
  };
  go(0, 0, 0); return best || p.slice(0, n);
}

export class Kapelle {
  constructor(klang, { onStil = () => {} } = {}) {
    Object.assign(this, { klang, onStil, phase: 'aus', stil: null, naechst: null, takt: 0, b: 0, runde: 0, seit: 0, modus: 'moll', t: 0, uhr: null, welle_: 0, stimme: 'floeten', ereignisse: [], noten: [], takte: [], held: {}, lagen: {}, zuletztBei: {}, extra: {}, gegenTon: {}, besucht: [], schlaege: [], wellen: 0 });
    this.soll = { ...ANFANG }; this.f = { ...this.soll }; this.g = {}; for (const s of SECTIONS) this.g[s.id] = { id: s.id, eff: 0, motion: .3, bis: -1 }; this.wuerfel = Math.random; this.m = new Momente(this);
  }
  fuehle(id, v) { this.soll[id] = clamp(v); }
  // Der Komponist wird gewählt, nicht erfühlt: er bleibt, bis ein anderer an der Reihe ist
  waehle(id) { this.wunsch = id; }
  spielbar(id) { return (BRAUCHT[id] || []).every(x => this.klang.has(x)); }
  naechster() { return this.wunsch && this.spielbar(this.wunsch) ? this.wunsch : this.stil || 'debussy'; }

  beginne(t, stil = this.naechster()) { this.phase = 'spielt'; this.beginn = t; this.t = t; this.f = { ...this.soll }; this.uhr = null; this.m.frei = t + 24; this._pegel(t, .1); this._uebergang(stil); }

  // Der Fahrplan: alles planen, was bis zum Zeitpunkt bis beginnt
  advance(bis) {
    const jetzt = this.klang.ctx.currentTime, dt = this.uhr == null ? 0 : jetzt - this.uhr; this.uhr = jetzt; const q = 1 - Math.exp(-dt / .45); for (const g of GEFUEHLE) this.f[g.id] += (this.soll[g.id] - this.f[g.id]) * q; this.welle_ *= Math.exp(-dt / 1.6); for (const k in this.extra) this.extra[k] *= Math.exp(-dt / 1.8);
    if (this.phase === 'aus') return; this._pegel(jetzt, .16); const w = this.phase === 'spielt' ? this.naechster() : this.stil; if (w === this.stil) this.naechst = null; else if (this.naechst?.id !== w) this.naechst = { id: w, seit: jetzt }; this.m.tick(jetzt, dt);
    let n = 0; while ((this.phase === 'spielt' || this.phase === 'schluss') && !this.m.halt && this.t < bis && n++ < 40) this._schlag();
  }

  _schlag() {
    const X = this.m; if (X.vamp?.noch === 0) { X.frei = Math.max(X.frei, this.t + 26); X.vamp = null; this.b = 0; this.losAlle(this.t + .05, .3); }
    const tempo = STILE[this.stil].tempo(this.f), halb = this.b > 0 && NOTEN[this.stil].n === 4 && (tempo < 96 || this.b === 2 && tempo < 140); // langsame Musik darf auch mitten im Takt weiterwandern
    if (this.b === 0 || halb) { if (this.phase === 'schluss') { this._schluss(); return; } if (this.naechst && this.takte.length > this.seit) { this._uebergang(this.naechst.id); return; } if (!halb) { if (X.solo && X.solo.rest-- <= 0) X.endeSolo(this.t); if (X.faellig()) { X.beginneHalt(this.t); return; } this._taktbeginn(); } }
    const S = STILE[this.stil], N = NOTEN[this.stil], f = this.f, M = N[this.modus], takt = this.takt, b = this.b, n = N.n, d = this._dauer(S, n), V = X.vamp, H = V ? [M.h[0][0]] : M.h[takt], je = n / H.length, hi = Math.min(H.length - 1, Math.floor(b / je + 1e-6)), ch = H[hi], T = b === 0 ? (this.T = V ? [] : X.solo ? X._linie(takt) : S.linie ? S.linie(M.m[takt], f, takt) : M.m[takt]) : this.T;
    const mel = T.filter(q => q[0] >= b - 1e-6 && q[0] < b + 1 - 1e-6).map(q => { const i = T.indexOf(q), z = T[i + 1] || M.m[(takt + 1) % N.takte][0]; return { at: q[0] - b, d: q[1], m: q[2], danach: z?.[2] }; }), basis = V ? (ANLAUF[this.stil] ?? 2) + V.zahl % 2 : X.solo && BEGLEITET[this.stil] ? BEGLEITET[this.stil](takt) : takt;
    const k = { K: this, t: this.t, d, b, n, takt: basis, f, ch, begleitet: !!(V || X.solo), runde: this.runde, vor: hi ? H[hi - 1] : M.h[mod(takt - 1, N.takte)].at(-1), nach: H[hi + 1] || (V ? H[0] : M.h[(takt + 1) % N.takte][0]), neu: Math.abs(b - hi * je) < 1e-6 || !!V?.frisch, rest: (hi + 1) * je - b, mel: V || X.solo ? [] : mel, fremd: [], fremdLang: [], pause: !T.some(q => q[0] < b + 1 && q[0] + q[1] > b + .01), stimme: this.stimme, zuletzt: this.zuletzt };
    for (const q of T) if (!ch.pcs.includes(q[2] % 12)) { const von = q[0] - b, bis = von + q[1]; if (von < 1 && bis > 0 && q[1] > .3) k.fremd.push({ m: q[2], von, bis }); if (q[1] >= .9 && bis > 0 && von < k.rest) k.fremdLang.push(q[2]); }
    if (k.neu) this.neben = {}; this.schlaege.push({ t: this.t, d, b, n }); this.k = k; if (V) { V.frisch = false; this.sperre = V.sperre; } S.spiele(this, k); this.sperre = null; if (X.solo) X.singe(k, mel); if (mel.length) this.zuletzt = mel.at(-1).m;
    this.t += d; if (V && V.noch != null) V.noch--; if (++this.b >= n) { this.b = 0; if (V) V.zahl++; else if (++this.takt >= N.takte) { this.takt = 0; this.runde++; } }
  }
  _dauer(S, n) { // Zeitmaß mit Atem: Phrasen drängen in der Mitte und lassen sich am Ende Zeit
    const f = this.f, r = S.rubato * f.sehn * (1 - .55 * f.wind), p = (this.takt % 8 + this.b / n) / 8, q = (this.takt % 4 + this.b / n) / 4; let x = 1 + r * (.05 - .11 * Math.sin(Math.PI * p)); if (p > .955) x += r * .24; else if (q > .93) x += r * .1; if (n === 3) x *= 1 + r * [-.07, .08, -.01][this.b]; if (this.m.bremst(this.takt, (n - this.b) * 60 / S.tempo(f))) x *= 1.04 + .2 * ((this.b + 1) / n) ** 2; return 60 / S.tempo(f) * x;
  }
  _taktbeginn() {
    const fest = this.m.modus; if (fest && (Math.abs(this.soll.licht - fest.licht) > .06 || !this.m.solo)) this.m.modus = null; const will = this.m.modus ? this.modus : this.f.licht > (this.modus === 'moll' ? .53 : .47) ? 'dur' : 'moll'; if (will !== this.modus && this.takt % 2 === 0) this.modus = will;
    this.takte.push({ t: this.t, stil: this.stil, modus: this.modus, takt: this.takt, f: { ...this.f } });
  }

  // Lautstärken: Glut gibt den Grund, Sehnsucht lässt die Phrasen schwellen, Berührungen schlagen Wellen
  _pegel(t, tau) {
    const f = this.f, mx = this.stil ? STILE[this.stil].mix : {}, n = this.stil ? NOTEN[this.stil].n : 4, p = (this.takt % 8 + this.b / n) / 8, bogen = this.phase === 'fermate' ? 0 : f.sehn * .11 * (Math.sin(Math.PI * p) - .35), P = this.pegel_ = .37 + .42 * f.glut ** .9 - (this.stil ? STILE[this.stil].dick || 0 : 0) * f.glut * f.wind + bogen + this.welle_ * .13;
    for (const id in this.klang.bus) { const v = clamp(P + (mx[id] || 0) + (this.extra[PLATZ[id] || id] || 0) * .2 + this.m.pegel(id), .05, 1), b = this.klang.bus[id]; if (Math.abs(b.level - v) > .008) this.klang.level(id, v, t, tau); }
    const d = f.dampf; if (this._d == null || Math.abs(this._d - d) > .01) { this._d = d; this.klang.dampf(d, t); }
    for (const s of SECTIONS) { const g = this.g[s.id]; g.eff = g.bis > t - .12 ? this.klang.bus[s.id].level : 0; g.motion = f.wind; }
  }
  welle(id, stark = 1) { this.wellen += stark; if (id) { this.extra[id] = Math.min(1.2, (this.extra[id] || 0) + .7 * stark); this.welle_ = Math.min(1, this.welle_ + .25 * stark); } else this.welle_ = Math.min(1.2, this.welle_ + .7 * stark); }

  // ---- Bausteine für die Handschriften
  // Ton im laufenden Schlag: at und d in Schlägen, ohne d klingt er natürlich aus
  ton(id, art, m, { at = 0, d = 0, v = .6, r = 0, t0 = this.k.t, je = this.k.d, ...o } = {}) {
    if (!Number.isFinite(m) || !this.klang.has(id) || this.sperre?.has(PLATZ[id] || id)) return null; if (!r && !o.lang) m = this._rein(m, at, d); if (!d && (id === 'harfe' || id === 'celesta' || id === 'cembalo') && this.k.rest) { d = Math.max(.3, this.k.rest - at) + .08; o = { rel: id === 'cembalo' ? .2 : .45, ...o, choke: true }; } // wechselt der Akkord, dämpft die Hand die Saiten
    const t = Math.max(at < 0 ? this.klang.ctx.currentTime : t0, t0 + at * je + rnd(d && d < .4 ? .004 : .009)), dur = d ? d * je : 0, vv = Math.max(.02, v * (1 + rnd(.06))), h = this.klang.note(id, art, m, t, { ...o, v: vv, dur: dur || undefined });
    return this._melde({ t, id: PLATZ[id] || id, m, v: vv, bis: dur ? t + dur : o.lang ? Infinity : t + .8, art, r, h, solo: id === 'solovioline' });
  }
  _melde(e) { this.ereignisse.push(e); if (e.m) this.noten.push(e); const g = this.g[e.id]; if (g) g.bis = Math.max(g.bis, e.bis); return e; }
  // Liegt in der Melodie ein Durchgang oder Vorhalt, weicht die Begleitung dem Halbton daneben aus
  _rein(m, at, d) {
    const k = this.k; if (!k.fremd?.length || m < 50) return m; const bis = at + clamp(d || .5, .12, 1), nah = k.fremd.filter(n => at < n.bis - .05 && bis > n.von + .05), beisst = x => nah.some(n => { const q = mod(x - n.m, 12); return q === 1 || q === 11; }); if (!beisst(m)) return m;
    for (const w of [-2, 2, -3, 3, -4, 4, -5, 5]) if (k.ch.pcs.includes(mod(m + w, 12)) && !beisst(m + w)) return m + w; return m;
  }
  lage(name, pcs, lo, hi, n) { const q = name + n; return (this.neben[q] = this.lagen[q] = lage(this.lagen[q], pcs, lo, hi, n, Object.entries(this.neben).flatMap(([x, y]) => (x === q ? [] : y)))); }
  halte(id, art, ms, { v = .5, a = .3, rel = .42 } = {}) { // liegender Klang: gleiche Töne bleiben, nur was sich ändert, wird neu angestrichen
    const k = this.k, sauber = ms.filter(m => m < 50 || !k.fremdLang?.some(n => [1, 11].includes(mod(m - n, 12)))); if (sauber.length) ms = sauber; const alt = this.held[id] || [], treu = h => h.art === art && ms.includes(h.m) && h.alter < 3, bleibt = alt.filter(treu); for (const h of alt) if (treu(h)) h.alter++; else this._ende(h, k.t + (ms.includes(h.m) ? .25 : .06), rel);
    for (const m of ms) if (!bleibt.some(h => h.m === m)) { const h = this.ton(id, art, m, { v, a, lang: true, leg: a < .2 }); if (h) { h.alter = 1; bleibt.push(h); } } this.held[id] = bleibt;
  }
  los(id, t = this.k.t, rel = .5) { for (const h of this.held[id] || []) this._ende(h, t, rel); this.held[id] = []; }
  _ende(e, t, rel) { e.bis = Math.min(e.bis, t + rel * .5); e.h.end(t, rel); const g = this.g[e.id]; if (g && g.bis === Infinity) g.bis = Math.max(t, ...this.noten.slice(-60).filter(x => x.id === e.id && x.bis !== Infinity).map(x => x.bis), ...Object.values(this.held).flat().filter(x => x !== e && x.id === e.id).map(x => x.bis)); }
  losAlle(t, rel) { for (const id in this.held) this.los(id, t, rel); }
  // Eine Gruppe singt die Melodie
  sing(id, k, { okt = 0, v = .8, schwung = 0, still = false, art, kurz = false } = {}) {
    if (!this.klang.has(id)) { if (still) return; id = ['violinen', 'floeten', 'oboen'].find(x => this.klang.has(x)); if (!id) return; okt = 0; }
    const Z = this.zuletztBei[id + okt] ||= { t: 0, m: 0 }, lagen = SEC[PLATZ[id] || id].lage; for (const n of k.mel) {
      let m = n.m + okt; while (m > lagen[1] + 3) m -= 12; while (m < lagen[0] - 5) m += 12; const t = k.t + n.at * k.d, lang = n.d * k.d, bindet = !art && Math.abs(t - Z.t) < .09, sprung = m - Z.m, hoehe = clamp((m - lagen[2]) / 24, -.5, .5) * .16, a = art || 'sus', gl = schwung > .5 && bindet && STREICHER.has(id) && lang > .7 && Math.abs(sprung) > 2 ? -Math.sign(sprung) * Math.min(.8, Math.abs(sprung) * .2) * schwung : 0;
      this.ton(id, a, m, { at: n.at, d: a === 'spic' ? 0 : n.d * (kurz && n.d < .6 ? .7 : 1) + (kurz ? 0 : .07), v: v * (1 + hoehe) * (n.at === 0 && k.b === 0 ? 1.05 : 1), r: still ? 0 : 1, leg: bindet, a: bindet ? .045 : .07, rel: kurz ? .1 : .2, swell: lang > .9 ? .12 + .42 * schwung : 0, gliss: gl || undefined }); Z.t = t + lang; Z.m = m;
    }
  }
  // Eine Gegenstimme aus Leittönen, möglichst gegen die Richtung der Melodie
  gegen(id, k, lo, hi, { d = 2, v = .5, swell = .35 } = {}) {
    const z = this.gegenTon[id] ?? (lo + hi) / 2, mm = k.mel[0]?.m ?? k.zuletzt ?? 74, richt = Math.sign((k.zuletzt ?? mm) - mm), L = leiter(k.ch.pcs, lo, hi); let b = L[0], c = 1e9; for (const m of L) { const i = k.ch.pcs.indexOf(m % 12), q = Math.abs(m - z) * .8 + (m === z ? 2.2 : 0) + (m % 12 === mm % 12 ? 2.5 : 0) + [1.4, 0, 1.2, .1, .4, .8][i] - (Math.sign(m - z) === richt ? .8 : 0); if (q < c) { c = q; b = m; } }
    this.gegenTon[id] = b; this.los(id); this.ton(id, 'sus', b, { d, v, r: 2, leg: true, a: .12, rel: .35, swell });
  }
  harfe(k, v = .45) { leiter(k.ch.pcs, 45, 88).forEach((m, i) => this.ton('harfe', 'pluck', m, { at: i * .09, v })); }

  // Zeitpunkt außerhalb der Schläge, für alles, was die Hand auslöst
  _k(t) { this.k = { t, d: 1 }; this.neben = {}; }
  _in(id, m) { const l = SEC[PLATZ[id] || id].lage; while (m > l[1] + 3) m -= 12; while (m < l[0] - 5) m += 12; return m; }
  _auftakt(neu, t) { const auf = AUFTAKT[neu]; if (auf) this.ton(auf, auf === 'fluegel' ? 'ton' : 'sus', 69 + (auf === 'floeten' && this.f.licht > .7 ? 12 : 0), { t0: t, je: 1, at: -.52, d: .56, v: .8, r: 1, a: .06, choke: true, rel: .2 }); }
  // Zu Beginn sammelt sich alles auf dem A und die Harfe rauscht hinauf. Später stimmt die Hand das Orchester in die neue Handschrift
  _uebergang(neu) {
    const erst = !this.stil, t = this.t, T = erst ? this._anfang(neu, t) : this.m.uebergang(neu, t);
    Object.assign(this, { stil: neu, naechst: null, takt: 0, b: 0, runde: 0, seit: this.takte.length, t: t + T, zuletzt: 69 }); if (!this.besucht.includes(neu)) this.besucht.push(neu); this.zuletztBei = {}; this.gegenTon = {}; this.onStil(neu, t + T);
  }
  _anfang(neu, t) {
    const f = this.f, T = 1.9, G = f.glut, beb = f.wind > .5 ? 'trem' : 'sus', O = { t0: t, je: 1 }, s = (id, art, m, o) => this.ton(id, art, m, { ...O, ...o }); this._k(t);
    for (const [m, v] of [[57, .5], [69, .45]]) s(m === 57 ? 'bratschen' : 'violinen', beb, m, { d: T - .06, v, a: .5, swell: .5, rel: .3 }); s('celli', 'sus', 45, { d: T - .06, v: .55, a: .4, swell: .5, rel: .3 }); s('kontrabass', 'sus', 33, { d: T - .06, v: .5, a: .4, swell: .5, rel: .3 }); s('violinen', beb, 73, { at: T * .45, d: T * .55 - .06, v: .42, a: .3, swell: .5, rel: .25 }); s('klarinetten', 'sus', 64, { at: T * .3, d: T * .7 - .08, v: .45, a: .4, rel: .25 });
    if (G > .3) { s('pauken', 'roll', 45, { d: T - .04, v: .3 + .4 * G, a: .3, swell: .9, choke: true, rel: .25 }); s('hoerner', 'sus', 57, { d: T - .05, v: .5, a: .5, swell: .5, rel: .3 }); s('glocken', 'swells', 0, { at: Math.max(0, T - GIPFEL), v: .22 + .45 * G }); }
    const L = leiter([9, 11, 1, 2, 4, 7], 45, 93); L.forEach((m, i) => s('harfe', 'pluck', m, { at: T - 1.15 + 1.1 * i / L.length, v: .25 + .3 * i / L.length })); this._auftakt(neu, t + T); return T;
  }

  // ---- Schluss: Kadenz, Fermate, Abschlag
  schliesse() { if (this.phase !== 'spielt') return; this.phase = 'schluss'; const X = this.m, j = this.klang.ctx.currentTime; if (X.halt) { this.t = Math.max(j + .15, X.halt.t + .3); this.b = 0; } else if (X.vamp) this.b = 0; X.schluss(Math.max(j, Math.min(this.t, j + .5))); }
  _schluss() {
    const f = this.f, G = f.glut, dur = f.licht > .42, t0 = this.t, md = dur ? 'dur' : 'moll', je = .72 + .3 * f.sehn, C = [AKK(dur ? 'Em7/G' : 'Gm6', md), AKK('A7', md)], O = { t0, je }; this.k = { t: t0, d: je }; this.losAlle(t0 + .08, .8);
    const s = (id, art, m, o) => this.ton(id, art, m, { ...O, ...o }), hell = dur ? 6 : 5, mel = [[0, 1, 79], [1, 1, 72 + hell], [2, 1.5, 76], [3.5, .75, 73]], T = 4.3; C.forEach((ch, i) => { const at = i * 2, d = i ? 2.26 : 2.04, v = .55; for (const [id, lo, hi, n] of [['violinen', 62, 76, 2], ['bratschen', 53, 67, 2], ['celli', 43, 57, 2], ['klarinetten', 57, 70, 2], ['fagotte', 41, 55, 1], ...(G > .35 ? [['hoerner', 50, 66, 3]] : []), ...(G > .7 ? [['posaunen', 45, 60, 3], ['trompeten', 62, 74, 2]] : [])]) for (const m of this.lage('schl' + id, ch.pcs, lo, hi, n)) s(id, 'sus', m, { at, d, v, a: .12, swell: .3 }); s('kontrabass', 'sus', ab(ch.bass, 28), { at, d, v: .6, a: .1 }); });
    for (const [at, d, m] of mel) { s('violinen', 'sus', m, { at, d: d + .06, v: .9, r: 1, leg: at > 0, a: .06, swell: .3 }); if (f.licht > .4) s('floeten', 'sus', m + 12, { at, d: d + .05, v: .6, leg: at > 0 }); if (this.stil === 'chopin' || this.stil === 'glass') s('fluegel', 'ton', m, { at, d: d + .3, v: .7, choke: true }); } if (G > .3) s('pauken', 'roll', 45, { at: 2, d: 2.28, v: .3 + .4 * G, a: .2, swell: .9, choke: true, rel: .2 }); if (G > .25) s('glocken', 'swells', 0, { at: T - GIPFEL / je, v: .25 + .5 * G });
    // Der letzte Akkord liegt, bis der Taktstock sinkt
    const t = this.schlussZeit = t0 + T * je, z = dur ? 6 : 5, F = (id, art, ms, v, o) => ms.forEach(m => { const h = this.ton(id, art, m, { t0: t, je: 1, v, lang: true, a: .1, ...o }); if (h) { h.alter = 1; (this.held[id] ||= []).push(h); } }); this.held = {};
    F('kontrabass', 'sus', [38, 26], .7); F('celli', 'sus', [45, 50], .65); F('bratschen', 'sus', [57, 60 + z], .6); F('violinen', 'sus', [69, 74, 72 + z, ...(f.licht > .5 ? [86] : [])], .6); F('klarinetten', 'sus', [62, 60 + z], .55); F('fagotte', 'sus', [38, 50], .55); F('floeten', 'sus', [81, 84 + z], .5); F('oboen', 'sus', [74], .5); if (G > .22) F('hoerner', 'sus', [50, 57, 48 + z], .6); if (G > .55) { F('trompeten', 'sus', [62, 69, 60 + z], .55); F('posaunen', 'sus', [45, 50, 57], .6); F('orgel', 'sus', [38, 50, 57, 62], .5); }
    if (G > .3) F('pauken', 'roll', [50], .4 + .3 * G, { swell: 0 }); if (G > .6) this.ton('glocken', 'crash', 0, { t0: t, v: .5 + .4 * G }); this.ton('fluegel', 'ton', 38, { t0: t, v: .6 }); this.ton('fluegel', 'ton', 26, { t0: t, v: .6 }); leiter([2, 9, z], 45, 93).forEach((m, i) => this.ton('harfe', 'pluck', m, { t0: t, je: 1, at: i * .055, v: .5 })); if (f.licht > .5) [86, 84 + z, 93, 98].forEach((m, i) => this.ton('celesta', 'ton', m, { t0: t, je: 1, at: .3 + i * .16, v: .5 }));
    this.takte.push({ t: t0, stil: this.stil, modus: md, takt: 0, f: { ...f } }); this.modus = md; this.phase = 'fermate'; this.ende_ = t; this.t = t;
  }
  abschlag(t) { this.phase = 'aus'; this.abschlagZeit = t; this.losAlle(t, .34); for (const id in this.klang.voices) for (const v of this.klang.voices[id]) if (v.ende === Infinity || v.ende > t + 1) v.end(t, .34); }
}
