// Lampen an der Rampe: fünf Flammen, fünf Gefühle. Wer eine Flamme höher zieht, zieht das ganze Orchester mit.
// Darüber der Fries mit den Komponisten: Wer angetippt wird, glüht, und das Orchester spielt in seiner Handschrift weiter.

import { GEFUEHLE, KOMPONISTEN } from './besetzung.js';
import { hex, misch } from './saal.js';
import { fenster, punkt } from './fenster.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const MESSING = hex('#c18a3a'), MHELL = hex('#ffe3a0'), MTIEF = hex('#4a2c16'), HELL = [1, .97, .86], STUFE = { glut: ['zart', 'warm', 'lodernd', 'gewaltig'], wind: ['ruhig', 'bewegt', 'stürmisch'], licht: ['dunkel', 'dämmrig', 'hell', 'strahlend'], dampf: ['klar', 'dunstig', 'verhangen', 'entrückt'], sehn: ['streng', 'gefasst', 'innig', 'schwärmend'] };
// Beim Wind sind es drei Stufen, beim Licht liegt die Mitte zwischen dämmrig und hell: Genau dort wechselt auch das Stück
export const wort = (id, v) => { const S = STUFE[id]; return S[Math.min(S.length - 1, Math.floor(v * S.length))]; };
// Mantel und Spitze jeder Flamme
const FLAMME = { glut: ['#ff6a1f', '#c92c12', '#ffb03a'], wind: ['#8fb7cf', '#5f87a6', '#dcebf0'], licht: ['#ffc83d', '#f08e1c', '#fff0a0'], dampf: ['#e9dfca', '#a9aba6', '#fff8e8'], sehn: ['#f07a8c', '#a82f55', '#ffc2b4'] };

export class Lampen {
  constructor(ort, { zieh = () => {}, fass = () => {}, los = () => {} } = {}) {
    this.l = GEFUEHLE.map((g, i) => {
      const e = document.createElement('div'); e.className = 'lampe'; e.tabIndex = -1; e.dataset.id = g.id; for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': `${g.name}, von ${g.von} bis ${g.bis}`, 'aria-orientation': 'vertical', 'aria-valuemin': 0, 'aria-valuemax': 100 })) e.setAttribute(k, v);
      e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = g.name; ort.append(e); const q = { ...g, i, e, v: 0, z: 0, an: 0, brennt: false, hand: false, ueber: 0, F: FLAMME[g.id].map(hex), ph: i * 1.7, ruf: 0 };
      e.addEventListener('pointerdown', ev => { if (!q.brennt || q.hand) return; ev.preventDefault(); e.focus({ preventScroll: true }); try { e.setPointerCapture(ev.pointerId); } catch {} Object.assign(q, { hand: true, pid: ev.pointerId, y0: ev.clientY, v0: q.v, weit: 0 }); e.classList.add('hand'); fass(q); });
      e.addEventListener('pointermove', ev => { if (!q.hand || ev.pointerId !== q.pid) return; q.weit = Math.max(q.weit, Math.abs(ev.clientY - q.y0)); if (q.weit < 5) return; this.setze(q.id, q.v0 + (q.y0 - ev.clientY) / fenster.s / (this.hub * .92)); zieh(q); });
      const ende = ev => { if (!q.hand || ev.pointerId !== q.pid) return; q.hand = false; e.classList.remove('hand'); if (q.weit < 5 && ev.type === 'pointerup') { const y = this.R.lampen[i].y - punkt(ev)[1]; if (y > 2) { this.setze(q.id, y / this.hub - .12); zieh(q); } } los(q); };
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, ende); e.addEventListener('pointerenter', () => (q.maus = true)); e.addEventListener('pointerleave', () => (q.maus = false)); e.addEventListener('wheel', ev => { if (!q.brennt || !ev.deltaY) return; ev.preventDefault(); this.setze(q.id, q.v - clamp(ev.deltaY * (ev.deltaMode ? 24 : 1), -120, 120) * .0006); fass(q); zieh(q); clearTimeout(q.zeit); q.zeit = setTimeout(() => los(q), 500); }, { passive: false }); // auch das Mausrad dreht die Flamme
      e.addEventListener('keydown', ev => { const s = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .2, PageDown: -.2 }[ev.key], v = ev.key === 'Home' ? 0 : ev.key === 'End' ? 1 : s ? q.v + s : null; if (v == null || !q.brennt) return; ev.preventDefault(); this.setze(q.id, v); zieh(q); clearTimeout(q.zeit); q.zeit = setTimeout(() => los(q), 700); });
      return q;
    });
    this.id = Object.fromEntries(this.l.map(q => [q.id, q]));
  }
  ordne(R) { this.R = R; this.hub = R.lampen[0].hub; for (const q of this.l) { const p = R.lampen[q.i], o = p.y - p.hub - 34; Object.assign(q.e.style, { left: p.x - p.b / 2 + 'px', width: p.b + 'px', top: o + 'px', height: R.h - o + 'px' }); } }
  entzuende(id, v) { const q = this.id[id]; q.brennt = true; q.e.tabIndex = 0; q.e.classList.add('an'); this.setze(id, v); }
  loesche() { for (const q of this.l) { q.brennt = false; q.hand = false; q.ruf = 0; q.e.tabIndex = -1; q.e.classList.remove('an', 'hand'); } }
  setze(id, v) { const q = this.id[id]; q.v = clamp(v); this._sage(q); }
  _sage(q) { const w = wort(q.id, q.v), n = Math.round(q.v * 100); if (q.w !== w) { q.w = w; q.e.lastChild.textContent = w; q.e.setAttribute('aria-valuetext', w); } if (q.n !== n) { q.n = n; q.e.setAttribute('aria-valuenow', n); } }
  get werte() { return Object.fromEntries(this.l.map(q => [q.id, q.v])); }
  tick(dt, uhr) {
    for (const q of this.l) { q.z += (q.v - q.z) * (1 - Math.exp(-dt * (q.hand ? 20 : 9))); q.an += ((q.brennt ? 1 : 0) - q.an) * Math.min(1, dt * 2.4); q.ueber += ((q.hand ? 1 : q.maus || q.e === document.activeElement ? .55 : 0) - q.ueber) * Math.min(1, dt * 8); q.ph += dt * (2.2 + 3.4 * q.z); }
  }
  // sicht 0..1 blendet die ganze Rampe ein und aus
  male(L, uhr, dt, sicht = 1) {
    if (sicht < .02) return; const hub = this.hub, e = hub / 100; for (const q of this.l) {
      const p = this.R.lampen[q.i], x = p.x, y = p.y, a = sicht, an = q.an, S = (x1, y1, w, l, b, c, bi = 0, re = .9, al = 1) => L.strich(x + x1 * e, y - y1 * e, w, l * e, b * e, bi, Math.abs(Math.sin(x1 * 12.9 + y1 * 7.1 + l)) % 1, re, c[0], c[1], c[2], al * a), glanz = .35 + .65 * an * (.4 + .6 * q.z), M = misch(MTIEF, MESSING, glanz), MH = misch(MESSING, MHELL, glanz);
      // Fuß und Schale aus Messing
      S(0, 1, 0, 54, 9, misch(MTIEF, [.08, .05, .05], .4)); S(0, 4, 0, 40, 6, M); S(-6, 5, 0, 20, 2.6, MH, 0, 1); S(0, 10, 1.571, 14, 9, M); S(0, 16, 0, 30, 9, M, .5); S(-5, 18.5, 0, 14, 2.6, MH, .4, 1); S(0, 21, 0, 17, 4.4, misch(M, MHELL, .3 * an));
      // Glaszylinder: zwei weiche Lichtkanten, links heller
      const gl = misch([.42, .36, .32], hex('#f6dcae'), an * .8); for (const s of [-1, 1]) { const al = (s < 0 ? .34 : .17) * (.45 + .55 * an); S(s * 15.5, 38, 1.571 - s * .10, 34, 3, gl, s * .5, .7, al); S(s * 13, 78, 1.571 + s * .02, 74, s < 0 ? 2.8 : 2, gl, 0, .7, al); }
      if (an < .02) continue; if (dt) L.farbfleck(x, y - (24 + 60 * q.z) * e, (16 + 26 * q.z) * e, dt * an * (.25 + .7 * q.z) * sicht, misch(q.F[0], [1, .76, .42], .5));
      this._flamme(q, S, uhr, an);
      if (q.ueber > .03 || q.ruf > 0) { const u = Math.max(q.ueber, q.ruf * (.55 + .45 * Math.sin(uhr * 4))), h = this._hoehe(q); for (const s of [-1, 1]) { S(s * (22 + 3 * u), h, s * -.5, 11, 3.4, MHELL, 0, 1, u); S(s * (22 + 3 * u), h, s * .5, 11, 3.4, MHELL, 0, 1, u); } if (q.ruf) for (let i = 0; i < 3; i++) { const v = (uhr * .7 + i / 3) % 1; S(0, h + 14 + v * 34, 1.571, 9, 4, misch(MHELL, HELL, v), 0, 1, Math.sin(v * Math.PI) * q.ruf); } }
    }
  }
  _hoehe(q) { return 26 + (6 + 88 * q.z) * q.an; }
  _flamme(q, S, uhr, an) {
    const v = q.z, H = this._hoehe(q) - 24, [A, T, K] = q.F, br = (9 + 11 * v) * (.5 + .5 * an), ph = q.ph, id = q.id, n = 6 + Math.round(6 * v); const biege = t => (id === 'wind' ? (.10 + .55 * v) * 26 * t * t : id === 'sehn' ? Math.sin(ph * .55 + t * 2.4) * 9 * t * (.4 + v) : 0) + Math.sin(ph * 1.9 + t * 4.6) * (id === 'glut' ? 3.6 : id === 'wind' ? 3 : 1.8) * t * (.5 + v), form = t => Math.sin(Math.min(1, t * 1.25 + .16) * 2.2) * (1 - t) ** .45, H2 = id === 'dampf' ? Math.min(H, 26) : H;
    for (let lage = 0; lage < 3; lage++) for (let i = 0; i < n; i++) { const t = (i + .5) / n, u = [1, .82, .52][lage]; if (lage === 2 && t > .8) continue; const h = 24 + H2 * u * t, x = biege(t * u), w = 1.571 - Math.atan2(biege(t * u + .05) - biege(t * u - .05), H2 * u * .1) * -1, c = lage === 0 ? misch(T, A, .35 + .4 * Math.sin(i * 5.1 + ph)) : lage === 1 ? misch(A, K, .25 + .5 * (1 - t)) : misch(K, HELL, .75); S(x + Math.sin(i * 7.3 + ph * 2) * br * .12, h, Math.PI - w, H2 * u / n * 2.3 + 5, Math.max(1.6, br * form(t) * [1.5, 1.05, .6][lage]), c, 0, 1, [.72, .95, 1][lage] * an); }
    if (id === 'glut') for (let i = 0; i < 2 + 7 * v; i++) { const u = (uhr * (.34 + .1 * (i % 3)) + i * .37) % 1; S(Math.sin(i * 9.1 + u * 5) * 13 * (.5 + u), 24 + H * (.6 + u * .85), 1.2, 4.5, 3, misch(A, K, 1 - u), 0, 1, an * (1 - u) * .95); }
    if (id === 'licht') for (let i = 0; i < 12; i++) { const w = i / 12 * 6.283 + uhr * .12, r0 = 15 + 6 * v, r = r0 + (5 + 14 * v) * (.7 + .3 * Math.sin(uhr * 2 + i * 2.1)); S(Math.cos(w) * (r0 + r) / 2, 24 + H * .5 + Math.sin(w) * (r0 + r) / 2, -w, r - r0 + 6, 2.8, misch(A, HELL, .6), 0, 1, an * (.25 + .65 * v)); }
    if (id === 'wind') for (let i = 0; i < 2 + 6 * v; i++) { const u = (uhr * (.6 + .9 * v) + i * .29) % 1; S(-24 + 58 * u, 34 + H * ((i * .37) % 1) * .95, .06, 13 + 16 * v, 2, misch(K, HELL, .4), .25, .8, an * Math.sin(u * Math.PI) * (.3 + .55 * v)); }
    if (id === 'dampf') for (let i = 0; i < 6 + 15 * v; i++) { const u = (uhr * .16 + i * .382) % 1, h = 36 + (H - 10) * u, g = 9 + 17 * u * (.45 + .55 * v); if (H < 20) break; S(Math.sin(u * 5 + i * 2.2 + uhr * .5) * (3 + 15 * u) * (.4 + .6 * v), h, .6 * Math.sin(i * 3.1 + uhr * .7), g * 1.35, g * .72, misch(K, T, .15 + .55 * ((i * .71) % 1)), .5, .5, an * .62 * Math.sin(Math.min(1, u * 1.15 + .1) * Math.PI)); }
    if (id === 'sehn') for (let i = 0; i < 2 + 4 * v; i++) { const u = (uhr * .11 + i * .31) % 1; S(Math.sin(u * 4 + i * 1.9) * (8 + 14 * u), 30 + H * (.5 + u * .7), Math.sin(uhr + i) * .9, 8, 4.4, misch(A, K, u), .5, .9, an * Math.sin(u * Math.PI) * .85); }
  }
}

export class Fries {
  constructor(ort, waehle) { this.k = KOMPONISTEN.map((k, i) => { const e = document.createElement('button'); e.type = 'button'; e.dataset.id = k.id; e.textContent = k.name; e.disabled = true; e.onclick = () => waehle(k.id); ort.append(e); return { ...k, i, e, n: 0, soll: 0, da: false, blitz: 0 }; }); this.id = Object.fromEntries(this.k.map(k => [k.id, k])); }
  ordne(R) { this.R = R; for (const k of this.k) { const f = R.fries.felder[k.i]; Object.assign(k.e.style, { left: f.x - f.b / 2 + 'px', top: f.y - f.h / 2 + 'px', width: f.b + 'px', height: f.h + 'px', fontSize: f.gr.toFixed(1) + 'px' }); k.e.textContent = f.name; k.e.setAttribute('aria-label', k.name); } }
  entdecke(id) { const k = this.id[id]; if (k.da) return false; k.da = true; k.blitz = 1; k.e.classList.add('da'); return true; }
  alle() { for (const k of this.k) { k.da = true; k.e.classList.add('da'); } }
  frei(an) { for (const k of this.k) k.e.disabled = !an; }
  // jetzt: wer gerade spielt; gleich: wer als Nächster gewünscht ist, sein Name flackert schon
  tick(dt, jetzt, gleich, uhr = 0) { for (const k of this.k) { const c = k.id === jetzt; k.soll = c ? 1 : k.id === gleich ? .55 + .3 * Math.sin(uhr * 7) : k.da ? .14 : 0; k.n += (k.soll - k.n) * Math.min(1, dt * (k.id === gleich ? 9 : 3)); k.blitz *= Math.exp(-dt * .9); const g = Math.round(clamp(k.n + k.blitz) * 20) / 20; if (g !== k.g) { k.g = g; k.e.style.setProperty('--n', g); } if (c !== k.c) { k.c = c; k.e.setAttribute('aria-pressed', c); } } }
  male(L, uhr) { const e = Math.sqrt(this.R.w * this.R.h) / 930; for (const k of this.k) { const g = clamp(k.n + k.blitz), f = this.R.fries.felder[k.i]; if (g < .05) continue; const n = Math.round(f.b / (9 * e)); for (let i = 0; i < n; i++) { const q = (Math.sin(i * 12.9 + k.i * 3) * .5 + .5), x = f.x - f.b / 2 + f.b * (i + .5) / n, u = 1 - Math.abs(x - f.x) / f.b * 1.5; for (const s of [-1, 1]) L.strich(x, f.y + s * f.h * .5, Math.sin(i * 3.3 + uhr) * .1, (14 + 10 * q) * e, (2.2 + 3.6 * q * g) * e, 0, (i * .37) % 1, 1, ...misch(hex('#ff8a2e'), hex('#fff0b4'), clamp(g * .8 + .3 * Math.sin(i * 2.1 + uhr * 1.6))), clamp(g * u * 1.5)); } } }
}
