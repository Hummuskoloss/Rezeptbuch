// Goldene Linien: die Geste des Einstimmens, im Vorspiel wie im Konzert dieselbe. Eine bunte Linie schwebt, die Hand zieht sie,
// bis das Schweben aufhört und sie in der goldenen einrastet. Was dabei klingt, steht in momente.js.

import { SEC, PLATZ } from './besetzung.js';
import { hex, misch } from './saal.js';
import { GOLD, WEISS } from './spuren.js';
import { SOLO } from './momente.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), zu = (x, z, dt, v) => x + (z - x) * (1 - Math.exp(-dt * v)), S = x => 1 / (1 + Math.exp(-x));
const BUNT = { violinen: ['#d9482f', '#ee8a3a', '#a92f4a'], oboen: ['#8fae35', '#c3cf4c', '#4f8a45'], fagotte: ['#8b4f2a', '#b5763a', '#5f3322'] }; // diese Gruppen sind selbst fast golden, auf der Linie tragen sie kräftigere Farben
const mass = R => Math.sqrt(R.w * R.h) / 930;

// Breiter warmer Schein, darauf das helle Licht. gelb: das kurze Aufleuchten beim Einrasten
export function goldlinie(L, R, y0, t, { a = 1, gelb = 0, dick = 1, bis = R.w * .96 } = {}) {
  const w = R.w, e = mass(R), n = Math.round(w / (15 * e));
  for (let lage = 0; lage < 2; lage++) for (let i = 0; i < n; i++) {
    const q = Math.sin(i * 12.9 + lage * 4) * .5 + .5, x = w * .04 + (bis - w * .04) * (i + .5) / n, y = y0 + Math.sin(i * 2.7 + t * 1.3) * (lage ? 1.6 : 3.4) * e;
    if (lage) L.strich(x, y, Math.sin(i * 1.9) * .07, (20 + 12 * q) * e, (4.6 + 3 * q + gelb * 5) * e * dick, .1, (i * .37) % 1, 1, ...misch(GOLD, WEISS, clamp(.2 + .5 * q + .2 * Math.sin(i * 5.3 + t) + gelb * .3)), .97 * Math.min(1, a * 1.4)); else L.strich(x, y, Math.sin(i * 1.3) * .12, (26 + 14 * q) * e, (10 + 7 * q + gelb * 14) * e * dick, .15, (i * .61) % 1, .7, ...misch([.86, .46, .14], GOLD, .2 + .5 * q), (.6 + .3 * gelb) * a);
  }
  if (gelb > .08) for (let i = 0; i < 46; i++) { const q = (Math.sin(i * 78.23) * 43758.5) % 1, p = Math.abs(q), z = Math.sin(i * 3.7), x = w * (.04 + .92 * p), y = y0 + z * 46 * e * (1.15 - gelb); L.strich(x, y, i * 1.7, 11 * e, 4.5 * e * gelb, 0, p, 1, ...misch(GOLD, WEISS, p), .95 * gelb); }
}
// Die Linie einer Gruppe in den Farben ihrer Instrumente. am: wie weit sie ausschlägt, ph: ihre Welle, ver: wie kräftig sie noch zu sehen ist
export function schwebelinie(L, R, yy, F, { am, ph, ver = 1, a = 1 }) {
  const w = R.w, e = mass(R), m = Math.round(w / (10 * e)), f = x => Math.sin(x * .021 / e + ph) * am + Math.sin(x * .034 / e - ph * .7) * am * .45; if (ver <= 0) return;
  for (let lage = 0; lage < 2; lage++) for (let i = 0; i < m; i++) {
    const q = Math.sin(i * 7.77 + lage * 2) * .5 + .5, x = w * .05 + w * .90 * (i + .5) / m, y = yy + f(x) + (lage ? 0 : 5 * e), wi = Math.atan2(f(x + 6) - f(x - 6), 12) + Math.sin(i * 3.3) * .1, g = (i / m * F.length * 2.2) % F.length, fa = misch(F[Math.floor(g)], F[(Math.floor(g) + 1) % F.length], clamp((g % 1 + .35 * (q - .5) - .6) * 4));
    if (lage) L.strich(x, y, wi, (17 + 9 * q) * e, (6.5 + 5 * q) * e * ver, .15, (i * .29) % 1, 1, ...misch(fa, WEISS, .08 + .4 * q * q), .97 * a); else L.strich(x, y, wi, 24 * e, 13 * e * ver, .15, (i * .53) % 1, .5, ...misch(fa, [.1, .06, .14], .55), .5 * a);
  }
}

const VOR = 3.1, NACH = 1.6, HIER = .36; // so viele Sekunden Melodie liegen vor und hinter der Hand
export class Linien {
  constructor(feld, { beginnt = () => {}, sitzt = () => {} } = {}) { Object.assign(this, { feld, beginnt, sitzt, art: null, d: null, an: 0, gelb: 0, gelbY: 0, hand: false, tasten: 0, ph: 0, t: 0, verlauf: [], schilder: [] }); for (let i = 0; i < 3; i++) { const s = document.createElement('p'); s.append(document.createElement('b'), document.createElement('span')); feld.append(s); this.schilder.push(s); } }
  // Der Platz im Bogen über dem Fries. Quer auf dem Telefon rückt er bis an den oberen Rand
  _platz() { const b = this.raum.bogen, u = b.u - 12, o = Math.max(26, Math.min(b.o, u - 88)); return { o, u, h: u - o }; }
  get aktiv() { return !!this.art && this.art === this.will; }
  // Wer das Solo spielt, sitzt vorn in seiner Gruppe
  get solist() { return this.art === 'solo' && this.an > .02 ? { id: this.d.platz, sitz: this.raum.gruppen[this.d.platz].sitze.at(-1), a: this.an } : null; }
  get nah() { return this.art === 'solo' ? this.an * (this.wert || 0) * (this.fuehrt || 0) : 0; }
  get dunkel() { return this.art === 'solo' ? this.an : this.art ? this.an * .55 : 0; }

  tick(K, t, dt, raum, uhr) {
    Object.assign(this, { raum, K, t, dt, uhr }); this.gelb *= Math.exp(-dt * 1.5); const X = K?.m, will = this.will = !X || K.phase !== 'spielt' ? null : X.halt && !X.halt.fest && t > X.halt.t ? 'halt' : X.vamp && t > X.vamp.t - .2 && X.vamp.stimmen.some(s => !s.fest) ? 'vamp' : X.solo && t > X.solo.t - 1 ? 'solo' : null;
    const d = will && X[will]; if (will !== this.art || (d && d !== this.d)) { this.an -= dt * (will ? 1.8 : 1.1); if (this.an <= 0 || !this.art) { this.an = 0; this.art = will; this.d = d; if (will) this['_neu_' + will](d); } } else if (this.art) this.an = Math.min(1, this.an + dt * 1.6);
    if (this.art) this['_' + this.art](this.d, dt, this.aktiv); this._beschrifte();
  }

  // ---- Akkorde formen: drei goldene Linien, p ist die Lage der Gruppe zwischen ihnen
  _neu_halt(h) { this.p = 1 + (this.K.m.start === 2 ? .42 : -.42); this.i = 1; this.ruhe = 0; this.angefasst = false; this.ziel = null; this.beginnt('halt', h); }
  _halt(h, dt, an) {
    const X = this.K.m, frei = this.hand; if (this.fest !== h && h.fest) { this.fest = h; this.i = h.i; this.gelb = 1; this.gelbY = this._yHalt(h.i); this.sitzt('halt', h, this.gelbY); } if (h.fest || !an) { this.p = zu(this.p, this.i, dt, 9); this.ph += dt; return; }
    if (this.tasten && this.ziel == null) this.ziel = this.i; if (this.ziel != null) { this.p = zu(this.p, this.ziel, dt, 7); } else if (!this.angefasst) this.p = 1 + (X.start === 2 ? 1 : -1) * (.36 + .07 * Math.sin(this.uhr * 1.1));
    const n = Math.round(clamp(this.p, 0, 2)); if (n !== this.i && Math.abs(this.p - this.i) > .56) { this.i = n; this.ruhe = 0; X.haltZu(n); } const x = this.p - this.i, nah = Math.abs(x) < .17; if (this.angefasst && this.ziel == null && (nah || !frei)) this.p = zu(this.p, this.i, dt, frei ? 3 : 7); X.schwebe(clamp(x, -.5, .5), this.angefasst);
    this.ruhe = this.angefasst && nah ? this.ruhe + dt * (frei ? 1 : 1.7) : 0; if (this.ruhe > (this.ziel != null ? 1.7 : 1)) X.haltFest(undefined, true); this.ph += dt * (1.2 + Math.abs(x) * 12);
  }
  _yHalt(i) { const { u, h } = this._platz(); return u - h * (.06 + .39 * i); }

  // ---- Übergänge stimmen: eine goldene Linie, drei Stimmen finden nacheinander hinein
  _neu_vamp(v) { this.s = v.stimmen.map(s => ({ q: s.q, z: s.q, ruhe: 0, ver: 1 })); this.w = null; this.beginnt('vamp', v); }
  _vamp(v, dt, an) {
    const X = this.K.m; this.ph += dt * 5; this.s.forEach((s, i) => {
      const V = v.stimmen[i], mein = this.w === i && (this.hand || this.tasten); if (V.fest) { if (!s.da) { s.da = 1; this.gelb = Math.max(this.gelb, .75); this.gelbY = this._yVamp(0); if (this.w === i) this.w = null; this.sitzt('vamp', V, this.gelbY); } s.z = zu(s.z, 0, dt, 9); s.ver = Math.max(0, s.ver - dt * .8); return; }
      if (mein && this.tasten) s.q -= Math.sign(s.q) * (this.tasten === -Math.sign(s.q) ? 1 : -1) * .85 * dt; const nah = Math.abs(s.q) < .13; if (nah || Math.abs(s.q) < .34 && !mein && s.beruehrt) s.q = zu(s.q, 0, dt, 5); s.ruhe = nah && s.beruehrt ? s.ruhe + dt : 0; if (an) { X.schwebeVamp(i, s.q, undefined, !mein); if (s.ruhe > .32) X.einrasten(i); } s.z = zu(s.z, s.q + .05 * Math.sin(this.uhr * 1.3 + i * 2) * Math.min(1, Math.abs(s.q) * 3), dt, 16);
    });
  }
  _yVamp(q) { const { o, h } = this._platz(); return o + h * (.5 - .44 * q); }
  _greif(y) { let b = 1e9; this.w = null; this.s.forEach((s, i) => { const a = Math.abs(this._yVamp(s.z) - y); if (!this.d.stimmen[i].fest && a < b) { b = a; this.w = i; } }); if (this.w != null) this.s[this.w].beruehrt = 1; }

  // ---- Solo führen: die goldene Linie ist die Melodie selbst und läuft der Hand entgegen
  _neu_solo(s) { this.y = null; this.verlauf = []; this.neuAb = 0; this.toene = []; this.beginnt('solo', s); }
  _solo(s, dt, an) {
    if (an && this.t > this.neuAb) { this.neuAb = this.t + .09; this.toene = this.K.m.vorschau(this.t + VOR + .8); } const Y = this.soll = this._kontur(this.t); this.ph += dt * 7; const f = this._platz().h; if (this.tasten) { this.y ??= Y; this.y -= this.tasten * f * .75 * dt; } const fuehrt = an && this.t > s.t && this.y != null && (this.hand || this.tasten || this.t - this.zuletzt < .7); if (this.hand || this.tasten) this.zuletzt = this.t;
    if (fuehrt) { const { o, u } = this._platz(), ab = Math.abs(this.y - Y) / f; if (ab < .2) this.y = zu(this.y, Y, dt, 1.3); this.y = clamp(this.y, o - 6, u + 6); this.wert = clamp(1 - (ab - .07) / .26); this.K.m.fuehre(this.wert, true, Math.sign(Y - this.y) * clamp((ab - .08) / .34)); } else { this.wert = 0; if (an) this.K.m.fuehre(.22, false); if (this.y != null && !this.hand) this.y = zu(this.y, Y, dt, 2.5); }
    this.fuehrt = zu(this.fuehrt || 0, fuehrt ? 1 : 0, dt, 5); const l = this.verlauf.at(-1); if (!l || this.t - l.t > .05) this.verlauf.push({ t: this.t, y: this.y ?? Y, a: this.fuehrt, d: this.y == null ? 0 : Math.abs(this.y - Y) / f }); while (this.verlauf[0]?.t < this.t - NACH - .2) this.verlauf.shift();
  }
  // Tonhöhe zu einem Zeitpunkt, zu einer ruhigen Kurve verschliffen
  _kontur(t) { const s = this.d, P = this.toene; if (!P?.length) return this._yTon(s, (s.von + s.bis) / 2); let a = 0, b = 0; for (const n of P) { const x = (t - n.t) / .13, y = (t - n.t - n.d) / .13, w = Math.max(0, S(x) - S(y)) + 2e-4 / (1 + Math.min(x * x, y * y)); a += w * n.m; b += w; } return this._yTon(s, a / b); }
  _yTon(s, m) { const { u, h } = this._platz(), w = Math.max(9, s.bis - s.von); return u - h * (.08 + .84 * clamp((m - (s.von + s.bis) / 2) / w + .5)); }

  // ---- Hand und Tasten
  packe(x, y) { if (!this.aktiv) return false; this.hand = true; if (this.art === 'halt') { this.angefasst = true; this.ziel = null; } else if (this.art === 'vamp') this._greif(y); else { this.y ??= this.soll; if (this.fuehrt < .3) this.y = this.soll; } return true; }
  zieh(dy, y) {
    if (!this.hand || !this.aktiv) return; const { h } = this._platz(); if (this.art === 'halt') this.p = clamp(this.p - dy / (h * .39), -.3, 2.3); else if (this.art === 'vamp') { if (this.w == null) { this.weg = (this.weg || 0) + Math.abs(dy); if (this.weg > 8) { this.weg = 0; this._greif(y); } return; } const s = this.s[this.w]; s.q = clamp(s.q - dy / (h * .44), -1.08, 1.08); } else if (this.y != null) this.y += dy;
  }
  los(kurz, y) { const war = this.hand; this.hand = false; if (war && kurz && this.art === 'halt' && this.aktiv) { let b = 1; for (let i = 0; i < 3; i++) if (Math.abs(this._yHalt(i) - y) < Math.abs(this._yHalt(b) - y)) b = i; if (Math.abs(this._yHalt(b) - y) < this._platz().h * .3) { this.ziel = b; this.ruhe = 0; } } if (this.art === 'vamp') this.w = null; }
  taste(r) { // r: 1 hinauf, -1 hinab
    if (!this.aktiv) return false; if (this.art === 'halt') { this.angefasst = true; this.ziel = clamp((this.ziel ?? this.i) + r, 0, 2); this.ruhe = 0; return true; } if (this.art === 'vamp' && (this.w == null || this.d.stimmen[this.w].fest)) { this.w = this.s.findIndex((s, i) => !this.d.stimmen[i].fest); if (this.w >= 0) this.s[this.w].beruehrt = 1; } this.tasten = r; return true;
  }
  bestaetige() { if (this.art !== 'halt' || !this.aktiv) return false; this.angefasst = true; this.K.m.haltFest(undefined, true); return true; }

  // ---- Bild
  _schreibe(i, x, y, a, name, zusatz, wo) { const s = this.schilder[i]; if (a < .02) { if (s.a) { s.a = 0; s.style.opacity = 0; } return; } const n = name + '|' + zusatz; if (s.n !== n) { s.n = n; s.firstChild.textContent = name; s.lastChild.textContent = zusatz; } s.a = a; s.style.opacity = a.toFixed(2); s.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(${wo === 'r' ? '-100%' : wo === 'm' ? '-50%' : '0'}, -50%)`; }
  _beschrifte() {
    const w = this.raum.w, a = this.an, weit = w >= 700; for (let i = 0; i < 3; i++) {
      if (this.art === 'halt') { const h = this.d, W = h.wege[i], an = this.i === i; this._schreibe(i, w * .5, this._yHalt(i), a * (h.fest && !an ? 0 : 1), W.name, SOLO[W.wer].n, 'm'); this.schilder[i].classList.toggle('an', an); }
      else if (this.art === 'vamp') { const s = this.s[i]; this._schreibe(i, w * (weit ? [.2, .42, .61] : [.03, .5, .97])[i], this._yVamp(s.z), a * clamp(s.ver * 1.6 - .6), this.d.stimmen[i].name, '', weit ? 'm' : 'lmr'[i]); this.schilder[i].classList.remove('an'); }
      else this._schreibe(i, 0, 0, 0);
    }
  }
  male(L, farben, spuren, ruhig) {
    if (!this.art || this.an < .02) { if (this.gelb > .08 && this.raum && this.gelbY) goldlinie(L, this.raum, this.gelbY, this.t, { a: this.gelb, gelb: this.gelb, dick: this.gelb }); return; } const R = this.raum, e = mass(R), a = this.an, k = ruhig ? .5 : 1, t = this.t, bis = R.w * (.04 + .92 * Math.min(1, a * 1.2));
    if (this.art === 'halt') { const h = this.d; for (let i = 0; i < 3; i++) { const an = this.i === i; if (h.fest && !an) continue; goldlinie(L, R, this._yHalt(i), t + i * 3, { a, bis, dick: an ? .8 + .3 * clamp(this.ruhe) : .5, gelb: an ? Math.max(this.gelb, clamp(this.ruhe) * .22) : 0 }); } const x = this.p - this.i, F = this._farben(h.zieht, farben); schwebelinie(L, R, this._yHalt(0) + (this._yHalt(2) - this._yHalt(0)) * this.p / 2, F, { am: Math.min(15, Math.abs(x) * 34) * e * k, ph: this.ph, ver: h.fest ? Math.max(0, 1 - (t - h.fest) * 1.1) : a, a }); }
    else if (this.art === 'vamp') { goldlinie(L, R, this._yVamp(0), t, { a, bis, dick: .85, gelb: this.gelb }); this.s.forEach((s, i) => { const V = this.d.stimmen[i]; schwebelinie(L, R, this._yVamp(s.z), V.ids.filter(x => x !== 'pauken' && x !== 'glocken').map(x => farben[x]), { am: Math.min(12, Math.abs(s.z) * 17) * e * k, ph: this.ph * (.8 + .5 * Math.abs(s.z)) + i * 2, ver: (this.w === i ? .85 : .62) * s.ver * a, a }); }); }
    else this._maleSolo(L, farben, spuren, ruhig, a, e);
  }
  _farben(id, farben) { const p = PLATZ[id] || id, f = farben[p], b = BUNT[p]; return b ? b.map(x => hex(x)) : [f, misch(f, [.12, .08, .16], .22), misch(f, WEISS, .2)]; }
  _maleSolo(L, farben, spuren, ruhig, a, e) {
    const R = this.raum, s = this.d, t = this.t, w = R.w, x0 = w * HIER, v = w * (.97 - HIER) / VOR, F = this._farben(s.id, farben), P = this.toene || [], von = Math.max(s.t - .1, t - NACH), bis = Math.min(t + VOR, P.length ? Math.max(...P.map(n => n.t + n.d)) : t), nah = (this.wert || 0) * this.fuehrt;
    const zug = (raster, f) => { for (let i = Math.ceil(von / raster); i * raster < bis; i++) f(i, i * raster); }, steig = u => Math.atan2(this._kontur(u + .05) - this._kontur(u - .05), .1 * v);
    for (let lage = 0; lage < 2; lage++) zug((lage ? 13 : 17) * e / v, (i, u) => { const q = Math.sin(i * 12.9 + lage * 4) * .5 + .5, x = x0 + (u - t) * v, rand = clamp((bis - u) * 2.5) * clamp((u - t + NACH) * 1.2) * clamp((w * .985 - x) / (w * .06)), y = this._kontur(u) + Math.sin(i * 2.7) * (lage ? 1.3 : 2.8) * e, g = u < t ? nah : 0; if (lage) L.strich(x, y, steig(u), (18 + 10 * q) * e, (4.4 + 2.8 * q + 3 * g) * e, .1, Math.abs(i * .37) % 1, 1, ...misch(GOLD, WEISS, clamp(.2 + .5 * q + .3 * g)), .97 * a * rand); else L.strich(x, y, steig(u), (24 + 12 * q) * e, (10 + 6 * q + 8 * g) * e, .15, Math.abs(i * .61) % 1, .7, ...misch([.86, .46, .14], GOLD, .2 + .5 * q), .6 * a * rand); });
    // Spur der Hand: weit von der Linie weg flattert sie, nahe wird sie still
    const H = this.verlauf, ort = u => { let j = H.length - 1; while (j > 0 && H[j - 1].t > u) j--; const p = H[Math.max(0, j - 1)], q = H[j]; if (!q) return null; const z = q.t > p.t ? clamp((u - p.t) / (q.t - p.t)) : 1; return [p.y + (q.y - p.y) * z, p.a + (q.a - p.a) * z, p.d + (q.d - p.d) * z]; }; if (this.fuehrt > .03 && H.length > 2) zug(9 * e / v, (i, u) => { if (u > t) return; const o = ort(u); if (!o || o[1] < .05) return; const q = Math.sin(i * 7.77) * .5 + .5, x = x0 + (u - t) * v, y = o[0] + Math.sin(u * 16) * Math.min(9, o[2] * 34) * e * (ruhig ? .4 : 1); L.strich(x, y, steig(u) * .6 + Math.sin(i * 3.3) * .1, (16 + 8 * q) * e, (6 + 4 * q) * e, .15, Math.abs(i * .29) % 1, 1, ...misch(F[Math.abs(i) % 3], WEISS, .1 + .35 * q * q), .95 * a * o[1] * clamp((u - t + NACH) * 1.1)); });
    const y = this.y != null ? this.soll + (this.y - this.soll) * this.fuehrt : this.soll, da = a * clamp((t - s.t) * 3 + 1), f = (.8 + .5 * nah) * e; for (let r = 0; r < 3; r++) { const n = [5, 9, 12][r], Q = [3.5, 9, 17][r] * f * (1 + .08 * Math.sin(this.uhr * 7 + r)); for (let i = 0; i < n; i++) { const z = i / n * 6.283 + this.uhr * [.9, -.6, .35][r]; L.strich(x0 + Math.cos(z) * Q, y + Math.sin(z) * Q, r === 2 ? z : z + 1.57, [10, 11, 9][r] * f, [7, 5, 2.8][r] * f, .4, (i * .137) % 1, 1, ...misch(r ? misch(F[0], GOLD, r === 1 ? .35 : .6) : [1, .97, .84], WEISS, (i * 37 % 10) / 20), da * [1, .92, .4 + .5 * nah][r]); } }
    if (!ruhig && nah > .62 && Math.random() < nah * .4) spuren.funke(x0, y, misch(GOLD, WEISS, Math.random()), .8, 1.1, 60); this.kopf = [x0, y];
    // Weiches Licht fällt vom Bogen auf den Solisten
    const S0 = R.gruppen[s.platz].sitze.at(-1), X = S0.sx, Y = S0.sy - S0.s * .5, ox = R.bogen.x + (X - R.bogen.x) * .5, oy = R.fries.y + R.fries.h, hell = this.dt * a * (.7 + .5 * (s.naeh || 0)); for (let i = 0; i < 5; i++) { const u = (i + 1.4) / 6.4; L.farbfleck(ox + (X - ox) * u, oy + (Y - oy) * u, S0.s * (.16 + .34 * u), hell * (.9 + .9 * u), [1, .84, .52]); } L.farbfleck(X, Y, S0.s * .75, hell * 1.8, [1, .82, .48]); L.farbfleck(X, S0.sy, S0.s * .5, hell * 1.6, [1, .76, .4]);
  }
  weg() { this.art = this.will = this.d = null; this.an = this.gelb = 0; this.hand = false; this.tasten = 0; for (const s of this.schilder) { s.a = 0; s.style.opacity = 0; } }
}
