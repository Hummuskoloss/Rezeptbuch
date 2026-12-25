// Kapelle: spielt Schlag für Schlag, was der gewählte Komponist geschrieben hat. Die fünf Gefühle färben es und rufen in seiner Mappe das passende Stück auf.

import { SECTIONS, SEC, PLATZ, GEFUEHLE, ANFANG } from './besetzung.js';
import { WERKE, waehleWerk, triller, AKK, leiter, gesang } from './stile.js';
import { Momente, FLINK } from './momente.js';
import { gegenstimme } from './gegenstimme.js';
import { Chor } from './chor.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mod = (a, n) => ((a % n) + n) % n, rnd = a => (Math.random() * 2 - 1) * a, ab = (p, lo) => lo + mod(p - lo, 12);
const BRAUCHT = { chopin: ['fluegel'], glass: ['fluegel'], vivaldi: ['solovioline', 'cembalo'] }, STREICHER = new Set(['violinen', 'bratschen', 'celli', 'solovioline', 'solocello']);
const ZUPFT = new Set(['fluegel', 'harfe', 'cembalo', 'celesta']), BEBT = { solovioline: 5, solocello: 5, floeten: 9, oboen: 8, fagotte: 8, trompeten: 5 }; // Vibrato in Cent, wenn die Sehnsucht schwärmt
const VERTRITT = ['violinen', 'celli', 'klarinetten', 'floeten', 'oboen', 'bratschen', 'hoerner', 'fagotte', 'trompeten', 'fluegel', 'chor', 'posaunen', 'harfe', 'kontrabass']; // wer die Melodie übernimmt, wenn die eigentliche Stimme schweigt
const BLAESER = ['klarinetten', 'floeten', 'oboen', 'hoerner', 'fagotte', ...VERTRITT]; // schweigt der Flügel von Chopin oder Debussy, singen die Bläser für ihn, denn die Streicher haben ihre eigene Stimme
// Unter dem Flügel von Chopin und Debussy singen die Streicher nicht mit, sondern etwas Eigenes, und der Chor in vielen Stücken auch: tiefster und höchster Ton, Mitte, wie ruhig es geht
const EIGEN = { violinen: [59, 82, 69, 1], celli: [45, 65, 55, 1.5], bratschen: [50, 72, 61, 1.2], kontrabass: [28, 48, 38, 2.4], chor: [60, 79, 69, 1.6] };
// Die eigenen Stimmen zu suchen kostet ein paar tausendstel Sekunden je Stück. Das geschieht vorab, in den Pausen beim Einspielen, damit später kein Takt darauf wartet
const amFluegel = W => W.stil === 'chopin' || W.stil === 'debussy';
function eigeneStimme(W, id) { const A = W.eigene ||= {}, [von, bis, mitte, ruhig] = EIGEN[id]; return (A[id] ||= gegenstimme(W, { von, bis, mitte, ruhig, dazu: (amFluegel(W) ? ['violinen', 'celli'] : []).filter(x => x !== id && (A[x] || id !== 'violinen')).map(x => eigeneStimme(W, x)) })); }
export function bereiteVor() {
  const L = Object.values(WERKE).flatMap(W => (amFluegel(W) ? ['violinen', 'celli', 'chor'] : ['chor']).map(id => [W, id])), ruhe = window.requestIdleCallback || (f => setTimeout(f, 60)), weiter = () => { const q = L.shift(); if (!q) return; eigeneStimme(...q); ruhe(weiter); }; ruhe(weiter);
}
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

// Die Lautstärke, die in der Partitur steht: zwischen den Marken wächst sie gleichmäßig
const dynamik = (L, x) => { if (!L) return 1; let i = 0; while (i < L.length - 1 && L[i + 1][0] <= x) i++; const [a, u] = L[i], z = L[i + 1]; return z ? u + (z[1] - u) * clamp((x - a) / (z[0] - a)) : u; };

export class Kapelle {
  constructor(klang, { onStil = () => {}, onLicht = () => {} } = {}) {
    Object.assign(this, { klang, onStil, onLicht, aus: new Set(), vorn: [], phase: 'aus', stil: null, werk: null, dyn: 1, naechst: null, takt: 0, b: 0, runde: 0, seit: 0, modus: 'moll', t: 0, uhr: null, welle_: 0, stimme: 'floeten', ereignisse: [], noten: [], takte: [], held: {}, lagen: {}, zuletztBei: {}, extra: {}, gegenTon: {}, schlaege: [] });
    this.soll = { ...ANFANG }; this.f = { ...this.soll }; this.g = {}; for (const s of SECTIONS) this.g[s.id] = { id: s.id, eff: 0, motion: .3, bis: -1 }; this.wuerfel = Math.random; this.m = new Momente(this); this.chor = new Chor(this);
  }
  fuehle(id, v) { this.soll[id] = clamp(v); }
  // Der Komponist wird gewählt, nicht erfühlt: er bleibt, bis ein anderer an der Reihe ist
  waehle(id) { this.wunsch = id; }
  // Jede Gruppe kann normal mitspielen, vortreten oder schweigen. Zwei dürfen gleichzeitig vorn stehen: die erste führt, die zweite antwortet
  zustand(id) { return this.vorn.includes(id) ? 'vorn' : this.aus.has(id) ? 'aus' : 'an'; }
  an(id) { return !this.aus.has(PLATZ[id] || id) && this.klang.has(id); }
  schalte(id, z = { an: 'vorn', vorn: 'aus', aus: 'an' }[this.zustand(id)]) {
    const t = this.klang.ctx.currentTime; if (this.vorn.includes(id)) { this.vorn = this.vorn.filter(x => x !== id); if (this.m.solo?.platz !== id) this.klang.naehe(id, 0, t, .5); } this.aus.delete(id);
    if (z === 'vorn') { this.vorn.push(id); if (this.vorn.length > 2) { const x = this.vorn.shift(); this.klang.naehe(x, 0, t, .5); } this.klang.naehe(id, .6, t, .4); this.extra[id] = 1; this.lied_ = {}; }
    if (z === 'aus') { this.aus.add(id); for (const x in this.klang.voices) if ((PLATZ[x] || x) === id) { for (const e of this.held[x] || []) e.bis = Math.min(e.bis, t + .3); this.held[x] = []; for (const v of this.klang.voices[x]) if (v.ende > t) v.end(t, .45); } if (this.g[id]) this.g[id].bis = t; } return z;
  }
  alleAn() { for (const id of [...this.vorn, ...this.aus]) this.schalte(id, 'an'); }
  spielbar(id) { return (BRAUCHT[id] || []).every(x => this.klang.has(x)); }
  naechster() { return this.wunsch && this.spielbar(this.wunsch) ? this.wunsch : this.stil || 'debussy'; }

  beginne(t, stil = this.naechster()) { this.phase = 'spielt'; this.t = t; this.f = { ...this.soll }; this.uhr = null; this.m.frei = t + 24; this._pegel(t, .1); this._uebergang(stil); }

  // Der Fahrplan: alles planen, was bis zum Zeitpunkt bis beginnt
  advance(bis) {
    const jetzt = this.klang.ctx.currentTime, dt = this.uhr == null ? 0 : jetzt - this.uhr; this.uhr = jetzt; const q = 1 - Math.exp(-dt / .45); for (const g of GEFUEHLE) this.f[g.id] += (this.soll[g.id] - this.f[g.id]) * q; this.welle_ *= Math.exp(-dt / 1.6); for (const k in this.extra) this.extra[k] *= Math.exp(-dt / 1.8);
    if (this.phase === 'aus') return; this._pegel(jetzt, .16); const w = this.phase === 'spielt' ? this.naechster() : this.stil; if (w === this.stil) this.naechst = null; else if (this.naechst?.id !== w) this.naechst = { id: w, seit: jetzt }; this.m.tick(jetzt, dt);
    if (this.t < jetzt && !this.m.halt && (this.phase === 'spielt' || this.phase === 'schluss')) this.t = jetzt + .06; // Kam der Rechner nicht nach, holt niemand hastig Takte auf: Das Orchester atmet kurz und spielt weiter
    let n = 0; while ((this.phase === 'spielt' || this.phase === 'schluss') && !this.m.halt && this.t < bis && n++ < 40) this._schlag();
  }

  _schlag() {
    const X = this.m;
    const tempo = this.werk.tempo(this.f), halb = this.b > 0 && this.werk.n === 4 && (tempo < 96 || this.b === 2 && tempo < 140); // langsame Musik darf auch mitten im Takt weiterwandern
    if (this.b === 0 || halb) { if (this.phase === 'schluss') { this._schluss(); return; } if (this.naechst && this.takte.length > this.seit) { this._uebergang(this.naechst.id); return; } if (!halb) { if (X.solo && X.solo.rest-- <= 0) X.endeSolo(this.t); if (X.faellig()) { X.beginneHalt(this.t); return; } const W = this._anderesWerk(); if (W) { this._scharnier(W); return; } this._taktbeginn(); } }
    const N = this.werk, f = this.f, takt = this.takt, b = this.b, n = N.n, d = this._dauer(), H = N.h[takt], je = n / H.length, hi = Math.min(H.length - 1, Math.floor(b / je + 1e-6)), ch = H[hi], allein = !!X.solo, T = b === 0 ? (this.T = X.solo ? X._linie(takt) : N.m[takt]) : this.T, jetzt = q => q[0] >= b - 1e-6 && q[0] < b + 1 - 1e-6;
    const mel = T.filter(jetzt).map(q => { const i = T.indexOf(q), z = T[i + 1] || N.m[N.folge(takt)][0]; return { at: q[0] - b, d: q[1], m: q[2], tr: q[3], danach: z?.[2] }; });
    const k = { K: this, t: this.t, d, b, n, takt, f, ch, begleitet: allein, teil: name => (allein && name === 'm' ? [] : (N.p[name]?.[takt] || []).filter(jetzt)), runde: this.runde, vor: hi ? H[hi - 1] : N.h[mod(takt - 1, N.takte)].at(-1), nach: H[hi + 1] || N.h[N.folge(takt)][0], neu: Math.abs(b - hi * je) < 1e-6, rest: (hi + 1) * je - b, mel: allein ? [] : mel, fremd: [], fremdLang: [], pause: !T.some(q => q[0] < b + 1 && q[0] + q[1] > b + .01), stimme: this.stimme, zuletzt: this.zuletzt };
    for (const q of T) if (!ch.pcs.includes(q[2] % 12)) { const von = q[0] - b, bis = von + q[1]; if (von < 1 && bis > 0 && q[1] > .3) k.fremd.push({ m: q[2], von, bis }); if (q[1] >= .9 && bis > 0 && von < k.rest) k.fremdLang.push(q[2]); }
    k.echt = []; for (const x in N.p) for (const [p, l, , , ms] of N.p[x][takt] || []) if (p + l > b && p < b + k.rest) for (const m of ms) k.echt.push({ m, von: p - b, bis: p + l - b }); // was in der Partitur steht, solange dieser Akkord liegt
    if (k.neu) this.neben = {}; this.dyn = dynamik(N.dyn, takt + b / n); this.schlaege.push({ t: this.t, d, b, n }); this.k = k; if (this.eigen(k)) for (const id of ['violinen', 'celli']) for (const [p, l, m] of this._stimme(id)[takt]) if (p + l > b && p < b + k.rest) k.echt.push({ m, von: p - b, bis: p + l - b }); for (const [p, l, m] of this.chor.plan(k)) if (p + l > b && p < b + k.rest) k.echt.push({ m, von: p - b, bis: p + l - b }); N.spiele(this, k); this.chor.singt(k, mel); this._schweben(k); if (!allein) { this._vorne(k, mel); if (this.fluegelsingt) this._antwortet(k); else this._schwelgt(k, mel); } if (X.solo) X.singe(k, mel); if (mel.length) this.zuletzt = mel.at(-1).m;
    this.t += d; if (++this.b >= n) { this.b = 0; const z = N.folge(this.takt); if (z <= this.takt) this.runde++; this.takt = z; }
  }
  _dauer() { // Zeitmaß mit Atem: Phrasen drängen in der Mitte und lassen sich am Ende Zeit. Dazu die Fermaten der Partitur
    const f = this.f, N = this.werk, n = N.n, je = 60 / N.tempo(f), allein = this.m.solo, r = N.rubato * 1.3 * f.sehn ** 1.2 * (1 - .55 * f.wind), takt = mod(this.takt - N.lied, 8), p = (takt + this.b / n) / 8, q = (takt % 4 + this.b / n) / 4; let x = 1 + r * (.05 - .11 * Math.sin(Math.PI * p)); if (p > .955) x += r * .24; else if (q > .93) x += r * .1; if (n === 3) x *= 1 + r * [-.07, .08, -.01][this.b];
    if (!allein) x /= 1 + (dynamik(N.fluss, this.takt + this.b / n) - 1) * (.6 + .57 * f.sehn); if (N.atem) x *= 1 + (N.atem[this.b] - 1) * f.sehn * 1.43 * (1 - .55 * f.wind);
    if (!allein && N.dehn?.[this.takt]) x *= N.dehn[this.takt][this.b]; if (this.m.bremst(this.takt, (n - this.b) * je)) x *= 1.04 + .2 * ((this.b + 1) / n) ** 2; return je * x;
  }
  // Licht und Wind bestimmen das Stück. Ein anderes beginnt an einer Taktgrenze, wenn das alte seinen Gedanken zu Ende gebracht hat
  _anderesWerk() {
    const X = this.m; if (this.phase !== 'spielt' || X.beschaeftigt || this.t < this.werkSeit + 5) return null;
    const W = waehleWerk(this.stil, this.f, this.werk), lang = this.werk.n * 60 / this.werk.tempo(this.f); if (W === this.werk || waehleWerk(this.stil, this.soll, this.werk) !== W) return null; return mod(this.takt - this.werk.lied, lang < 1.2 ? 4 : lang < 2.1 ? 2 : 1) === 0 ? W : null;
  }
  _nimm(W, t, takt = 0) { Object.assign(this, { werk: W, modus: W.modus, takt, b: 0, runde: 0, werkSeit: t, t, zuletztBei: {}, gegenTon: {}, lied_: {}, zuletzt: 69 }); }
  _scharnier(W) { const t = this.t, T = 1.45 + .35 * this.f.sehn; this._sammeln(W, t, T); this.losAlle(t + .05, .55); this._nimm(W, t + T); }
  _taktbeginn() { this.takte.push({ t: this.t, stil: this.stil, werk: this.werk.id, modus: this.modus, takt: this.takt }); }

  // Lautstärken: Glut gibt den Grund, Sehnsucht lässt die Phrasen schwellen, Berührungen schlagen Wellen
  _pegel(t, tau) {
    const f = this.f, mx = this.werk?.mix || {}, n = this.werk?.n || 4, p = (mod(this.takt - (this.werk?.lied || 0), 8) + this.b / n) / 8, bogen = this.phase === 'fermate' ? 0 : (.02 + .2 * f.sehn ** 1.4) * (Math.sin(Math.PI * p) - .45), P = this.pegel_ = .37 + .42 * f.glut ** .9 - (this.werk?.dick || 0) * f.glut * f.wind + (this.werk?.kraft || 0) * (1 - f.glut) + bogen + this.welle_ * .13;
    for (const id in this.klang.bus) { const v = clamp(P + (mx[id] || 0) + (this.extra[PLATZ[id] || id] || 0) * .2 + this.m.pegel(id) + this._rang(id), .05, 1), b = this.klang.bus[id]; if (Math.abs(b.level - v) > .008) this.klang.level(id, v, t, tau); this.klang.matt?.(id, (this.werk?.matt?.[id] || 0) * (1 - .75 * f.glut), t); }
    const d = this.nebel = f.dampf, W = this.werk; if (this._d == null || Math.abs(this._d - d) > .01 || Math.abs(this._s - f.sehn) > .02 || this._raum !== W) { this._d = d; this._s = f.sehn; this._raum = W; this.klang.dampf(d, t, .5, W?.saal, W?.glanz); this.klang.waerme(f.sehn, t); }
    for (const s of SECTIONS) { const g = this.g[s.id]; g.eff = g.bis > t - .12 ? this.klang.bus[s.id].level : 0; g.motion = f.wind; }
  }
  welle(id, stark = 1) { if (id) { this.extra[id] = Math.min(1.2, (this.extra[id] || 0) + .7 * stark); this.welle_ = Math.min(1, this.welle_ + .25 * stark); } else this.welle_ = Math.min(1.2, this.welle_ + .7 * stark); }

  // ---- Bausteine für die Handschriften
  // Ton im laufenden Schlag: at und d in Schlägen, ohne d klingt er natürlich aus
  ton(id, art, m, { at = 0, d = 0, v = .6, r = 0, t0 = this.k.t, je = this.k.d, ...o } = {}) {
    if (!Number.isFinite(m) || !this.klang.has(id) ) return null; const { fuehrt, ...rest } = o; o = rest;
    if (this.aus.has(PLATZ[id] || id)) { const E = r === 1 && (this.fluegelsingt ? BLAESER : VERTRITT).find(x => this.an(x) && !this.vorn.includes(x)); if (!E) return null; if (d) art = E === 'fluegel' ? 'ton' : E === 'harfe' ? 'pluck' : 'sus'; else if (E === 'chor') { if (je < .2) return null; art = 'sus'; d = .6; } else art = E === 'fluegel' ? 'ton' : E === 'harfe' ? 'pluck' : STREICHER.has(E) ? 'spic' : 'stac'; id = E; m = this._in(E, m); if (E === 'fluegel') o = { choke: true, rel: .3 }; } if (this.vorn.length && r === 1 && !fuehrt && !this.m.beschaeftigt) v *= this.fluegelsingt && EIGEN[this.vorn[0]] ? .85 : .42; // vorn singt schon jemand
    const D = this.nebel; if (D > .15) { if (ZUPFT.has(id)) o.a = Math.max(o.a || 0, .045 * D * D); else if (art === 'sus' || art === 'trem') { const x = (r === 1 ? .07 : .2) * D * D; o.a = (o.a ?? .06) + (d ? Math.min(x, d * je * .3) : x); if (o.rel) o.rel += .25 * D * D; } } // im Dampf verlieren die Töne ihren Anfang
    if (!r && !o.lang) { m = this._rein(m, at, d || (id === 'cembalo' || id === 'harfe' ? 1 : 0)); if (m == null) return null; } if (!d && (id === 'harfe' || id === 'celesta' || id === 'cembalo') && this.k.rest) { d = Math.max(.3, this.k.rest - at) + .08; o = { rel: id === 'cembalo' ? .2 : .45, ...o, choke: true }; } // wechselt der Akkord, dämpft die Hand die Saiten
    const t = Math.max(at < 0 ? this.klang.ctx.currentTime : t0, t0 + at * je + rnd(d && d < .4 ? .004 : .009)), dur = d ? d * je : 0, vv = clamp(v * this.dyn * (1 + rnd(.06)), .02, 1.1), h = this.klang.note(id, art, m, t, { ...o, v: vv, dur: dur || undefined });
    return this._melde({ t, id: PLATZ[id] || id, m, v: vv, bis: dur ? t + dur : o.lang ? Infinity : t + .8, art, r, h, solo: id === 'solovioline' });
  }
  _melde(e) { this.ereignisse.push(e); if (e.m && this.noten.push(e) > 400) this.noten.splice(0, 200); const g = this.g[e.id]; if (g) g.bis = Math.max(g.bis, e.bis); return e; }
  // Was die Lampen dazugeben, weicht der Partitur aus: kein Halbton neben einem Ton, der dort gerade steht. Findet sich keiner, schweigt die Stimme
  _rein(m, at, d) {
    const k = this.k; if (m < 43 || !k.fremd) return m; const bis = at + clamp(d || .5, .12, 1), nah = [...k.fremd, ...k.echt].filter(n => at < n.bis - .05 && bis > n.von + .05), beisst = x => nah.some(n => { const q = mod(x - n.m, 12); return q === 1 || q === 11; }); if (!beisst(m)) return m;
    for (const w of [-2, 2, -3, 3, -4, 4, -5, 5]) if (k.ch.pcs.includes(mod(m + w, 12)) && !beisst(m + w)) return m + w; return null;
  }
  lage(name, pcs, lo, hi, n) { const q = name + n; return (this.neben[q] = this.lagen[q] = lage(this.lagen[q], pcs, lo, hi, n, Object.entries(this.neben).flatMap(([x, y]) => (x === q ? [] : y)))); }
  halte(id, art, ms, { v = .5, a = .3, rel = .42, reibt = .3 } = {}) { // liegender Klang: gleiche Töne bleiben, nur was sich ändert, wird neu angestrichen
    const k = this.k, rein = m => m < 43 || !k.fremd || !k.fremdLang.some(n => [1, 11].includes(mod(m - n, 12))) && k.echt.reduce((s, n) => s + ([1, 11].includes(mod(m - n.m, 12)) ? (Math.min(n.bis, k.rest) - Math.max(0, n.von)) * k.d : 0), 0) < reibt; ms = [...new Set(ms.map(m => (rein(m) ? m : [-2, 2, -3, 3, -4, 4, -5, 5].map(w => m + w).find(x => k.ch.pcs.includes(mod(x, 12)) && rein(x)))).filter(m => m != null))]; const alt = this.held[id] || [], treu = h => h.art === art && ms.includes(h.m) && h.alter < 3, bleibt = alt.filter(treu); for (const h of alt) if (treu(h)) h.alter++; else this._ende(h, k.t + (ms.includes(h.m) ? .25 : .06), rel);
    for (const m of ms) if (!bleibt.some(h => h.m === m)) { const h = this.ton(id, art, m, { v, a, lang: true, leg: a < .2 }); if (h) { h.alter = 1; bleibt.push(h); } } this.held[id] = bleibt;
  }
  los(id, t = this.k.t, rel = .5) { for (const h of this.held[id] || []) this._ende(h, t, rel); this.held[id] = []; }
  _ende(e, t, rel) { e.bis = Math.min(e.bis, t + rel * .5); e.h.end(t, rel); const g = this.g[e.id]; if (g && g.bis === Infinity) g.bis = Math.max(t, ...this.noten.slice(-60).filter(x => x.id === e.id && x.bis !== Infinity).map(x => x.bis), ...Object.values(this.held).flat().filter(x => x !== e && x.id === e.id).map(x => x.bis)); }
  losAlle(t, rel) { for (const id in this.held) this.los(id, t, rel); }
  // Eine Gruppe singt die Melodie. Gleiche Töne hintereinander werden neu angestrichen, alles andere gebunden. Die Sehnsucht entscheidet, wie: streng setzt sie
  // Ton neben Ton, schwärmend fließen sie ineinander, gleiten über die Sprünge, schwellen und beben
  sing(id, k, { okt = 0, v = .8, schwung = 0, still = false, art, kurz = false, fuehrt = false } = {}) {
    if (!this.klang.has(id)) { if (still) return; id = ['violinen', 'floeten', 'oboen'].find(x => this.klang.has(x)); if (!id) return; okt = 0; }
    const S = this.f.sehn, streng = clamp(1 - S / .3), innig = clamp((S - .3) / .7), sw = clamp(Math.max(schwung, schwung ? innig : innig * .6)), Z = this.zuletztBei[id + okt + fuehrt] ||= { t: 0, m: 0 }, lagen = SEC[PLATZ[id] || id].lage; for (const n of k.mel) {
      let m = n.m + okt; while (m > lagen[1] + 3) m -= 12; while (m < lagen[0] - 5) m += 12; const t = k.t + n.at * k.d, lang = n.d * k.d, sprung = m - Z.m, bindet = !art && Math.abs(t - Z.t) < .09 && sprung !== 0, nochmal = n.danach === n.m, knapp = kurz && n.d < .6 && innig < .5, hoehe = clamp((m - lagen[2]) / 24, -.5, .5) * .16, a = art || 'sus';
      const gl = !kurz && bindet && lang > .24 && Math.abs(sprung) > 1 && innig > .12 ? -Math.sign(sprung) * Math.min(STREICHER.has(id) ? 2.6 : .7, Math.abs(sprung) * .45) * innig : 0, bindung = (kurz ? 0 : nochmal ? 0 : .045 + .12 * innig) / k.d, gate = kurz ? (n.d < .6 ? (innig > .5 ? .92 : .7) : n.d < 1.1 ? this.werk.trenn + (1 - this.werk.trenn) * innig * .7 : 1) : nochmal ? .92 : 1 - .16 * streng;
      if (n.tr && a === 'sus') { triller(this, k, id, m, 1, n.tr + m - n.m, { at: n.at, d: n.d, v: v * .9, r: still ? 2 : 1 }); Z.t = t + lang; Z.m = m; continue; }
      this.ton(id, a, m, { at: n.at, d: a === 'spic' ? 0 : n.d * gate + (knapp || streng ? 0 : Math.min(n.d * .35, bindung)), v: v * (1 + hoehe) * (n.at === 0 ? (k.b === 0 ? 1.06 : 1) : .93), r: still ? 2 : 1, fuehrt, leg: bindet, a: Math.min((bindet ? .045 : .07) + .05 * innig * (lang > .4), lang * .3), rel: knapp ? .12 : clamp(lang * .5, .09, .3 + .18 * innig), swell: lang > .36 ? (.1 + .62 * sw) * (1 - streng) : 0, gliss: gl || undefined, gleit: .03 + .045 * innig, vib: lang > .34 ? (BEBT[id] || 0) * innig : 0 }); Z.t = t + lang; Z.m = m;
    }
  }
  // Wer vorn steht, bekommt das Licht der anderen
  _rang(id) { if (!this.vorn.length || this.m.beschaeftigt) return 0; const i = this.vorn.indexOf(PLATZ[id] || id); return i === 0 ? .15 : i === 1 ? .1 : id === 'schwebe' ? 0 : -.085; }
  // Die Oktave, in der eine Gruppe die Melodie dieses Stücks am schönsten singt
  _oktave(id) {
    const c = this.lied_ ||= {}; if (c[id] != null) return c[id]; const M = this.werk.m.flat().map(q => q[2]).sort((a, b) => a - b), L = SEC[id].lage; if (!M.length) return (c[id] = 0); const lo = M[Math.floor(M.length * .05)], hi = M[Math.floor(M.length * .95)], mi = M[M.length >> 1]; let best = 1e9;
    for (const o of [24, 12, 0, -12, -24, -36]) { const q = Math.max(0, hi + o - L[1]) * 2 + Math.max(0, L[0] - lo - o) * 2 + Math.abs(mi + o - L[2] - 2) * .5; if (q < best) { best = q; c[id] = o; } } return c[id];
  }
  // Vorn: Die erste Gruppe übernimmt die Melodie, in ihrer Lage und auf ihre Art, und füllt die Atempausen. Die zweite singt dagegen an. Streicher neben dem Flügel von Chopin und Debussy treten mit ihrer eigenen Stimme vor
  _vorne(k, mel) {
    const alt = k.mel, f = this.f, v0 = .92; this.vorn.forEach((id, nr) => {
      if (!this.klang.has(id)) return; const o = { r: 1, fuehrt: true }, okt = this._oktave(id), L = SEC[id].lage, drei = k.ch.pcs.slice(0, 4);
      if (id === 'chor') return; // was er dann singt, steht in chor.js
      if (id === 'pauken') { const p = k.ch.pcs.includes(2) ? 50 : 45, tr = k.d > .5 ? [0, 1 / 3, 2 / 3] : [0, .5]; if (k.b === k.n - 1 && k.takt % 4 === 3) this.ton(id, 'roll', 45, { d: .96, v: .8, a: .1, swell: .9, choke: true, rel: .15, ...o }); else (k.b % 2 === (nr ? 1 : 0) ? tr : [0]).forEach((at, i) => this.ton(id, 'hit', i % 2 ? (p === 50 ? 45 : 50) : p, { at, v: i ? .55 : .85, ...o })); return; }
      if (id === 'harfe') { const Q = leiter(drei, 48, 91), je = k.d > .55 ? 6 : 4; for (let i = 0; i < je; i++) { const z = 2 * Math.min(12, Q.length) - 2, x = (k.b * je + i) % z; this.ton(id, 'pluck', Q[x < z / 2 + 1 ? x : z - x], { at: i / je, v: i ? .62 : .85, ...o }); } for (const n of mel) if (n.d * k.d > .3 && !nr) this.ton(id, 'pluck', this._in(id, n.m + 12), { at: n.at, v: .95, ...o }); return; }
      if (id === 'glocken') { for (const n of mel) if (n.d * k.d > .16) this.ton(id, 'glock', this._in(id, n.m + 24), { at: n.at, v: .85, ...o }); if (k.neu && !mel.length) this.ton(id, 'glock', this._in(id, drei[1] + 84), { v: .5, ...o }); if (k.b === 0 && k.takt % 4 === 0) this.ton(id, 'tri', 0, { v: .5, ...o }); return; }
      if (id === 'fluegel') { for (const n of mel) for (const x of nr ? [12] : [0, 12]) this.ton(id, 'ton', this._in(id, n.m + x), { at: n.at, d: n.d + .12, v: x ? .72 : .95, choke: true, rel: .3, ...o }); const Q = leiter(drei, 45, 81); for (let i = 0; i < 4; i++) this.ton(id, 'ton', Q[(k.b * 4 + i) % Q.length], { at: i / 4, d: .7, v: .42, r: 2, choke: true, rel: .3 }); return; }
      if (this.fluegelsingt && EIGEN[id]) { this.eigenes(id, k, { v: .95, fuehrt: true }); return; }
      if (nr) { k.mel = mel; if (k.b % 2 === 0 || k.neu) this.gegen(id, k, Math.max(L[0], L[2] - 8), Math.min(L[1], L[2] + 9), { d: Math.min(2, k.n - k.b) + .05, v: .9, swell: .35 + .3 * f.sehn, r: 1, fuehrt: true }); k.mel = alt; return; }
      const flink = FLINK.has(id), eng = this.werk.m[k.takt]?.some(q => q[1] * k.d < (flink ? .1 : .19)), T = eng ? gesang(this.werk.m[k.takt], k.n) : null; k.mel = T ? T.filter(q => q[0] >= k.b - 1e-6 && q[0] < k.b + 1 - 1e-6).map(q => ({ at: q[0] - k.b, d: q[1], m: q[2] })) : mel; this.sing(id === 'celli' && this.klang.has('solocello') ? 'solocello' : id, k, { okt, v: v0, schwung: .35 + .6 * f.sehn, fuehrt: true });
      if (!k.mel.length && k.pause && k.d > .28) { const Q = leiter(k.ch.leiter, L[2] - 6, L[2] + 12), i0 = (k.takt * 2 + k.b) % 4; [0, 1, 2, 4].forEach((x, i) => this.ton(id, 'sus', Q[Math.min(Q.length - 1, i0 + (k.b % 2 ? 4 - x : x))], { at: i / 4, d: .27, v: .62, leg: i > 0, a: .03, rel: .1, r: 1, fuehrt: true })); } k.mel = alt; // die Pause füllt eine kleine Antwort
    });
  }
  // Schwärmend: Die Celli nehmen die Melodie eine Oktave tiefer auf und tragen sie mit
  _schwelgt(k, mel) { const x = clamp((this.f.sehn - .62) / .38), id = this.vorn.includes('celli') || this.aus.has('celli') ? 'bratschen' : 'celli'; if (x <= 0 || !mel.length || this.aus.has(id) || mel.some(n => n.d * k.d < .22)) return; this.sing(id, k, { okt: -12, v: .2 + .34 * x, schwung: 1, still: true }); }
  // Chopin und Debussy: Der Flügel hat die Melodie für sich. Nach vier Takten setzen die Violinen mit ihrer eigenen Stimme ein, mit Glut und Sehnsucht auch die Celli
  get fluegelsingt() { return this.stil === 'chopin' || this.stil === 'debussy'; }
  eigen(k) { return this.fluegelsingt && !k.begleitet && (k.takt >= this.werk.lied + 4 || this.runde > 0 || this.f.glut > .45); }
  _stimme(id) { return eigeneStimme(this.werk, id); }
  _antwortet(k) {
    if (!this.eigen(k)) return; const { glut: G, sehn: S } = this.f; this.eigenes('violinen', k, { v: .3 + .36 * G + .14 * S }); if (S > .5 || G > .5) this.eigenes('celli', k, { v: .2 + .3 * G + .24 * clamp((S - .4) / .6) });
  }
  eigenes(id, k, { v = .5, fuehrt = false } = {}) {
    if (!fuehrt && this.vorn.includes(id)) return; const innig = clamp((this.f.sehn - .3) / .7), T = this._stimme(id), Z = this.zuletztBei['eigen' + id] ||= { t: 0, m: 0 }, wer = fuehrt && id === 'celli' && this.klang.has('solocello') ? 'solocello' : id;
    for (const [p, d, m] of T[k.takt]) if (p >= k.b - 1e-6 && p < k.b + 1 - 1e-6) { const t = k.t + (p - k.b) * k.d, lang = d * k.d, sprung = m - Z.m, bindet = Math.abs(t - Z.t) < .1 && sprung !== 0; this.ton(wer, 'sus', m, { at: p - k.b, d: d + Math.min(d * .3, (.05 + .1 * innig) / k.d), v, r: fuehrt ? 1 : 2, fuehrt, leg: bindet, a: Math.min(bindet ? .07 : .14, lang * .3), rel: clamp(lang * .5, .12, .5), swell: lang > .5 ? .22 + .4 * innig : .1, gliss: bindet && Math.abs(sprung) > 2 && innig > .3 ? -Math.sign(sprung) * Math.min(1.6, Math.abs(sprung) * .3) * innig : undefined, gleit: .06, vib: (BEBT[wer] || 0) * innig }); Z.t = t + lang; Z.m = m; }
  }
  // Dampf: Hoch über dem Orchester steht ein Schleier aus Flageoletten. Seine Töne kommen aus dem Nichts, bleiben über den Akkordwechsel hinweg liegen und tragen Farben hinein, die nicht in der Partitur stehen
  _schweben(k) {
    const D = clamp((this.nebel - .22) / .78), jetzt = k.t, H = this.schleier_ ||= []; if (!k.neu) return; const bunt = [...new Set([...k.ch.pcs, mod(k.ch.w + 2, 12), ...(k.ch.leiter.includes(mod(k.ch.w + 9, 12)) ? [mod(k.ch.w + 9, 12)] : [])])].filter(p => k.ch.leiter.includes(p) || k.ch.pcs.includes(p)), stoert = m => [...k.fremdLang, ...k.echt.filter(n => n.bis - n.von > .4).map(n => n.m)].some(n => [1, 11].includes(mod(m - n, 12)));
    for (let i = H.length - 1; i >= 0; i--) { const h = H[i]; if (!D || stoert(h.m) || !bunt.includes(h.m % 12) || jetzt - h.t > 7 + 4 * D || h.v < .2 * D) { h.h.end(jetzt + .15, 1.6 + 1.6 * D); H.splice(i, 1); } } if (!D || !this.klang.has('schwebe')) return;
    const L = leiter(bunt, 74, 74 + 12 + 10 * D).filter(m => !stoert(m) && !H.some(h => Math.abs(h.m - m) < 3)), soll = 1 + Math.round(2.4 * D); while (H.length < soll && L.length) { const m = L.splice(Math.floor(this.wuerfel() * L.length), 1)[0]; for (let i = L.length - 1; i >= 0; i--) if (Math.abs(L[i] - m) < 3) L.splice(i, 1); const v = .3 + .7 * D; H.push({ m, t: jetzt, v, h: this.klang.note('schwebe', 'sus', m, jetzt + .3 * this.wuerfel(), { v, a: .7 + 1.5 * D, phase: this.wuerfel() }) }); }
    if (D > .5 && this.f.glut < .75 && k.b === 0 && k.takt % 2 === 0 && this.klang.has('celesta')) this.ton('celesta', 'ton', leiter(bunt.filter(p => !stoert(p)), 84, 96)[Math.floor(this.wuerfel() * 4)] ?? 86, { at: .5, v: .16 + .2 * D });
  }
  _lichte(t, rel = 1.4) { for (const h of this.schleier_ || []) h.h.end(t, rel); this.schleier_ = []; }
  // Eine Gegenstimme aus Leittönen, möglichst gegen die Richtung der Melodie
  gegen(id, k, lo, hi, { d = 2, v = .5, swell = .35, r = 2, fuehrt } = {}) {
    const z = this.gegenTon[id] ?? (lo + hi) / 2, mm = k.mel[0]?.m ?? k.zuletzt ?? 74, richt = Math.sign((k.zuletzt ?? mm) - mm), L = leiter(k.ch.pcs, lo, hi); let b = L[0], c = 1e9; for (const m of L) { const i = k.ch.pcs.indexOf(m % 12), q = Math.abs(m - z) * .8 + (m === z ? 2.2 : 0) + (m % 12 === mm % 12 ? 2.5 : 0) + [1.4, 0, 1.2, .1, .4, .8][i] - (Math.sign(m - z) === richt ? .8 : 0); if (q < c) { c = q; b = m; } }
    this.gegenTon[id] = b; this.los(id); this.ton(id, 'sus', b, { d, v, r, fuehrt, leg: true, a: .12, rel: .35, swell, vib: (BEBT[id] || 0) * clamp((this.f.sehn - .3) / .7) });
  }
  harfe(k, v = .45) { leiter(k.ch.pcs, 45, 88).forEach((m, i) => this.ton('harfe', 'pluck', m, { at: i * .09, v })); }

  // Zeitpunkt außerhalb der Schläge, für alles, was die Hand auslöst
  _k(t) { this.k = { t, d: 1 }; this.neben = {}; this.dyn = 1; }
  _in(id, m) { const l = SEC[PLATZ[id] || id].lage; while (m > l[1] + 3) m -= 12; while (m < l[0] - 5) m += 12; return m; }
  _auftakt(W, t) { if (!W.auftakt) return; const [id, m, l] = W.auftakt, d = clamp(l * 60 / W.tempo(this.f), .14, .7); this.ton(id, id === 'fluegel' ? 'ton' : 'sus', m, { t0: t, je: 1, at: -d, d: d * .96, v: .8, r: 1, a: .04, choke: true, rel: .15 }); }
  _uebergang(neu) {
    const erst = !this.stil, t = this.t, W = waehleWerk(neu, this.soll, null), T = erst ? 1.9 : 1.75 + .4 * this.f.sehn; if (!erst) { this.m.raeume(t); this.losAlle(t + .06, .7); } this._sammeln(W, t, T); if (!erst) this._gruss(neu, t, T);
    Object.assign(this, { stil: neu, naechst: null, seit: this.takte.length }); this._nimm(W, t + T); this.onStil(neu, t + T);
  }
  // Zu Beginn und zwischen zwei Stücken sammelt sich alles auf dem A und die Harfe rauscht hinauf
  _sammeln(W, t, T) {
    const f = this.f, G = f.glut, beb = f.wind > .5 ? 'trem' : 'sus', O = { t0: t, je: 1 }, s = (id, art, m, o) => this.ton(id, art, m, { ...O, ...o }); this._k(t);
    for (const [m, v] of [[57, .5], [69, .45]]) s(m === 57 ? 'bratschen' : 'violinen', beb, m, { d: T - .06, v, a: .5, swell: .5, rel: .3 }); s('celli', 'sus', 45, { d: T - .06, v: .55, a: .4, swell: .5, rel: .3 }); s('kontrabass', 'sus', 33, { d: T - .06, v: .5, a: .4, swell: .5, rel: .3 }); s('violinen', beb, 73, { at: T * .45, d: T * .55 - .06, v: .42, a: .3, swell: .5, rel: .25 }); for (const m of [57, 69]) s('chor', 'sus', m, { at: T * .12, d: T * .88 - .06, v: .34, a: .5, swell: .5, rel: .35 }); s('klarinetten', 'sus', 64, { at: T * .3, d: T * .7 - .08, v: .45, a: .4, rel: .25 });
    if (G > .3) { s('pauken', 'roll', 45, { d: T - .04, v: .3 + .4 * G, a: .3, swell: .9, choke: true, rel: .25 }); s('hoerner', 'sus', 57, { d: T - .05, v: .5, a: .5, swell: .5, rel: .3 }); s('glocken', 'swells', 0, { at: Math.max(0, T - GIPFEL), v: .22 + .45 * G }); }
    const L = leiter([9, 11, 1, 2, 4, 7], 45, 93); L.forEach((m, i) => s('harfe', 'pluck', m, { at: T - 1.15 + 1.1 * i / L.length, v: .25 + .3 * i / L.length })); this._auftakt(W, t + T);
  }
  // Der neue Komponist grüßt schon aus dem alten Klang heraus: Über dem A erklingt, woran man ihn erkennt, und mündet in seinen ersten Takt
  _gruss(neu, t, T) {
    const G = this.f.glut, v = .34 + .3 * G, lauf = (id, art, M, von, o = {}) => M.forEach((m, i) => this.ton(id, art, m, { t0: t, je: 1, at: von + (T - .04 - von) * i / M.length, d: (T - von) / M.length + (o.nach || .04), v: v * (.75 + .5 * i / M.length), a: .02, rel: .12, leg: i > 0, r: 2, ...o })), a = T * .4;
    if (neu === 'vivaldi') { lauf('cembalo', 'ton', [57, 61, 64, 69, 73, 76, 73, 76, 81], a, { choke: true, nach: .3 }); lauf('violinen', 'spic', [69, 69, 73, 73, 76, 76, 79, 79], a); }
    else if (neu === 'beethoven') { lauf('hoerner', 'stac', [57, 57, 57], T * .62); lauf('celli', 'spic', [45, 45, 45, 45, 47, 49, 52, 49], a); lauf('fagotte', 'stac', [45, 45, 45], T * .62); }
    else if (neu === 'chopin') lauf('fluegel', 'ton', [45, 52, 57, 61, 64, 67, 70, 73, 76, 79, 82, 81], a * .8, { choke: true, nach: .5 });
    else if (neu === 'tschaikowski') { lauf('klarinetten', 'sus', [57, 59, 61, 62, 64, 65, 67, 69, 70, 73], a); lauf('floeten', 'sus', [73, 74, 76, 77, 79, 81, 82, 85], T * .55); }
    else if (neu === 'debussy') { lauf('floeten', 'sus', [81, 79, 77, 75, 73, 75, 77, 79], a, { v: v * .8 }); lauf('celesta', 'ton', [81, 85, 87, 91, 93, 97], T * .5, { choke: true, nach: .5, v: v * .8 }); }
    else if (neu === 'glass') lauf('fluegel', 'ton', [57, 61, 64, 57, 61, 64, 57, 61, 64, 57, 61, 64], a * .8, { choke: true, nach: .2 });
  }

  // ---- Schluss: Kadenz, Fermate, Abschlag
  schliesse() { if (this.phase !== 'spielt') return; this.phase = 'schluss'; const X = this.m, j = this.klang.ctx.currentTime; if (X.halt) { this.t = Math.max(j + .15, X.halt.t + .3); this.b = 0; } X.raeume(Math.max(j, Math.min(this.t, j + .5))); }
  _schluss() {
    const f = this.f, G = f.glut, dur = f.licht > .42, t0 = this.t, md = dur ? 'dur' : 'moll', je = .72 + .3 * f.sehn, C = [AKK(dur ? 'Em7/G' : 'Gm6', md), AKK('A7', md)], O = { t0, je }; this.k = { t: t0, d: je }; this.dyn = 1; this.losAlle(t0 + .08, .8); this._lichte(t0 + .5);
    const s = (id, art, m, o) => this.ton(id, art, m, { ...O, ...o }), hell = dur ? 6 : 5, mel = [[0, 1, 79], [1, 1, 72 + hell], [2, 1.5, 76], [3.5, .75, 73]], T = 4.3; C.forEach((ch, i) => { const at = i * 2, d = i ? 2.26 : 2.04, v = .55; for (const [id, lo, hi, n] of [['violinen', 62, 76, 2], ['bratschen', 53, 67, 2], ['celli', 43, 57, 2], ['klarinetten', 57, 70, 2], ['chor', 48, 74, 4], ['fagotte', 41, 55, 1], ...(G > .35 ? [['hoerner', 50, 66, 3]] : []), ...(G > .7 ? [['posaunen', 45, 60, 3], ['trompeten', 62, 74, 2]] : [])]) for (const m of this.lage('schl' + id, ch.pcs, lo, hi, n)) s(id, 'sus', m, { at, d, v, a: .12, swell: .3 }); s('kontrabass', 'sus', ab(ch.bass, 28), { at, d, v: .6, a: .1 }); });
    for (const [at, d, m] of mel) { s('violinen', 'sus', m, { at, d: d + .06, v: .9, r: 1, leg: at > 0, a: .06, swell: .3 }); if (f.licht > .4) s('floeten', 'sus', m + 12, { at, d: d + .05, v: .6, leg: at > 0 }); if (this.stil === 'chopin' || this.stil === 'glass') s('fluegel', 'ton', m, { at, d: d + .3, v: .7, choke: true }); } if (G > .3) s('pauken', 'roll', 45, { at: 2, d: 2.28, v: .3 + .4 * G, a: .2, swell: .9, choke: true, rel: .2 }); if (G > .25) s('glocken', 'swells', 0, { at: T - GIPFEL / je, v: .25 + .5 * G });
    // Der letzte Akkord liegt, bis der Taktstock sinkt
    const t = this.schlussZeit = t0 + T * je, z = dur ? 6 : 5, F = (id, art, ms, v, o) => ms.forEach(m => { const h = this.ton(id, art, m, { t0: t, je: 1, v, lang: true, a: .1, ...o }); if (h) { h.alter = 1; (this.held[id] ||= []).push(h); } }); this.held = {};
    F('kontrabass', 'sus', [38, 26], .7); F('celli', 'sus', [45, 50], .65); F('bratschen', 'sus', [57, 60 + z], .6); F('violinen', 'sus', [69, 74, 72 + z, ...(f.licht > .5 ? [86] : [])], .6); F('klarinetten', 'sus', [62, 60 + z], .55); F('fagotte', 'sus', [38, 50], .55); F('floeten', 'sus', [81, 84 + z], .5); F('oboen', 'sus', [74], .5); F('chor', 'sus', [50, 57, 62, 60 + z, 69, 74], .7, { a: .16 }); if (G > .22) F('hoerner', 'sus', [50, 57, 48 + z], .6); if (G > .55) { F('trompeten', 'sus', [62, 69, 60 + z], .55); F('posaunen', 'sus', [45, 50, 57], .6); F('orgel', 'sus', [38, 50, 57, 62], .5); }
    if (G > .3) F('pauken', 'roll', [50], .4 + .3 * G, { swell: 0 }); if (G > .6) this.ton('glocken', 'crash', 0, { t0: t, v: .5 + .4 * G }); this.ton('fluegel', 'ton', 38, { t0: t, v: .6 }); this.ton('fluegel', 'ton', 26, { t0: t, v: .6 }); leiter([2, 9, z], 45, 93).forEach((m, i) => this.ton('harfe', 'pluck', m, { t0: t, je: 1, at: i * .055, v: .5 })); if (f.licht > .5) [86, 84 + z, 93, 98].forEach((m, i) => this.ton('celesta', 'ton', m, { t0: t, je: 1, at: .3 + i * .16, v: .5 }));
    this.modus = md; this.phase = 'fermate'; this.t = t;
  }
  abschlag(t) { this.phase = 'aus'; this.losAlle(t, .34); for (const id in this.klang.voices) for (const v of this.klang.voices[id]) if (v.ende === Infinity || v.ende > t + 1) v.end(t, .34); }
}
