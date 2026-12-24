// Der Saal: Sitzordnung und Perspektive, dazu die gemalten Vorlagen für Architektur und die fünf Landschaften.

import { SECTIONS } from './score.js';

const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const misch = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
const css = (c, a = 1) => `rgba(${c.map(x => Math.round(clamp(x) * 255)).join(',')},${a})`;
export function wuerfel(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- Stimmungen
export const STIMMUNG = {
  nebel: { schatten: [.23, .25, .46], licht: [1, .88, .78], ton: [.92, .40, 1.14, 0] },
  garten: { schatten: [.10, .28, .26], licht: [1, .96, .68], ton: [1.08, .26, 1.2, 0] },
  nacht: { schatten: [.06, .08, .34], licht: [1, .82, .44], ton: [.95, .44, .96, 0] },
  sturm: { schatten: [.06, .15, .22], licht: [.90, .90, .74], ton: [.86, .36, 1, 0] },
  licht: { schatten: [.44, .12, .20], licht: [1, .91, .46], ton: [1.2, .26, 1.32, 0] },
};
for (const [id, s] of Object.entries(STIMMUNG)) s.id = id;

// ---------------------------------------------------------------- Sitzplätze. Breitbild: Halbkreis (Winkel, Radius, Podest); Hochformat: vier Reihen (x, z, Podest)
const BREIT = {
  violinen: { h: 0, p: [[-81, 3.8], [-60, 3.7], [-40, 3.8], [-84, 5.6], [-70, 5.7], [-56, 5.7], [-42, 5.7], [-28, 5.6], [-40, 7.3], [-52, 7.4]] },
  bratschen: { h: 0, p: [[-8, 4.3], [12, 4.2], [-14, 6], [0, 6], [14, 5.9], [27, 5.7]] },
  celli: { h: 0, p: [[38, 3.9], [58, 3.8], [79, 3.9], [43, 5.9], [57, 5.9], [71, 5.9]] },
  kontrabass: { h: .35, p: [[56, 8.2], [66, 8.2], [76, 8.1], [86, 7.9]] },
  harfe: { h: .3, p: [[-66, 7.7], [-77, 7.9]] },
  floeten: { h: .55, p: [[-21, 7.8], [-13, 7.8], [-5, 7.8]] },
  oboen: { h: .55, p: [[4.5, 7.8], [12.5, 7.8], [20.5, 7.8]] },
  klarinetten: { h: 1.25, p: [[-18, 9.9], [-11, 9.9], [-4, 9.9]] },
  fagotte: { h: 1.25, p: [[4, 9.9], [11, 9.9], [18, 9.9]] },
  hoerner: { h: 1.1, p: [[-48, 10.4], [-41, 10.4], [-34, 10.4], [-27, 10.4]] },
  trompeten: { h: 2.1, p: [[17, 12.2], [23.5, 12.2], [30, 12.2]] },
  posaunen: { h: 1.5, p: [[36, 10.8], [43, 10.8], [50, 10.8], [57, 10.8, 'tuba']] },
  pauken: { h: 2.7, p: [[-1, 13]] },
  glocken: { h: 2.3, p: [[-26, 12.6], [-17, 12.8, 'becken']] },
};
const HOCH = {
  violinen: { h: 0, p: [[-3.9, 1.1], [-2.65, 1.5], [-1.5, 2.3], [-4.1, 3], [-2.9, 3.3], [-1.75, 3.9]] },
  bratschen: { h: 0, p: [[-.45, 3.3], [.65, 3.2], [-.5, 4.9], [.7, 4.9]] },
  celli: { h: 0, p: [[1.75, 2.1], [3, 1.4], [1.95, 3.8], [3.25, 3.1], [4.25, 2.5]] },
  kontrabass: { h: .5, p: [[2.75, 6], [3.65, 5.7], [4.5, 5.3]] },
  harfe: { h: .45, p: [[-3.6, 5.6]] },
  floeten: { h: .6, p: [[-1.85, 6.8], [-.8, 6.9]] },
  oboen: { h: .6, p: [[.45, 6.9], [1.5, 6.8]] },
  klarinetten: { h: 1.5, p: [[-1.7, 9.4], [-.7, 9.5]] },
  fagotte: { h: 1.5, p: [[.5, 9.5], [1.5, 9.4]] },
  hoerner: { h: 1.4, p: [[-4.45, 8.4], [-3.55, 8.7], [-2.65, 9]] },
  posaunen: { h: 1.4, p: [[2.6, 9], [3.5, 8.8], [4.4, 8.4, 'tuba']] },
  glocken: { h: 2.6, p: [[-3.3, 12], [-2.1, 12.2, 'becken']] },
  pauken: { h: 2.8, p: [[0, 12.6]] },
  trompeten: { h: 2.6, p: [[2, 12.2], [2.95, 12], [3.9, 11.8]] },
};

export class Raum {
  constructor(w, h) {
    Object.assign(this, { w, h }); const v = w / h, hoch = this.hoch = v < 1.15, k = this.k = clamp((1.15 - v) / .65); // k: 0 quadratisch, 1 schmales Telefon
    const cam = this.cam = hoch ? { y: 14, z: -11, ty: 1, tz: 6 } : { y: 9.2, z: -13.5, ty: 1.1, tz: 5.6 }; const dy = cam.ty - cam.y, dz = cam.tz - cam.z, l = Math.hypot(dy, dz); this.sp = -dy / l; this.cp = dz / l;
    this.F = 1; this.ox = 0; this.oy = 0; const plan = hoch ? HOCH : BREIT, roh = []; this.sitze = [];
    for (const s of SECTIONS) for (const [a, b, art] of plan[s.id].p) { const x = hoch ? a : Math.sin(a * Math.PI / 180) * b * 1.16, z = hoch ? b - .05 * a * a : Math.cos(a * Math.PI / 180) * b * .98; this.sitze.push({ id: s.id, i: s.i, x, y: plan[s.id].h, z, art }); roh.push(this.P(x, plan[s.id].h, z), this.P(x, plan[s.id].h + 1.5, z)); }
    roh.push(this.P(0, 0, -.6)); const x0 = Math.min(...roh.map(p => p[0])), x1 = Math.max(...roh.map(p => p[0])), y0 = Math.min(...roh.map(p => p[1])), y1 = Math.max(...roh.map(p => p[1]));
    // Orchester in sein Feld einpassen
    const feld = hoch ? { x: .055, o: mix(.36, .385, k), u: mix(.84, .80, k) } : { x: clamp(.5 - .73 * h / w, .05, .3), o: .335, u: .862 }; const fx = w * (1 - 2 * feld.x) / (x1 - x0), fy = h * (feld.u - feld.o) / (y1 - y0);
    this.F = Math.min(fx, fy * 1.16); const sy = Math.min(1.25, h * (feld.u - feld.o) / ((y1 - y0) * this.F)); this.sy = sy; this.ox = w / 2 - (x0 + x1) / 2 * this.F * (hoch ? 1 : .6); this.oy = h * feld.u - y1 * this.F * sy; this.fig = hoch ? 1.48 : 1.55;
    for (const s of this.sitze) { [s.sx, s.sy, s.s] = this.P(s.x, s.y, s.z); s.s *= this.fig; const r = Math.hypot(s.x, s.z); s.blick = clamp(-s.x / r * 1.05, -1, 1); }
    this.sitze.sort((a, b) => a.sy - b.sy || a.sx - b.sx); this.gruppen = {};
    for (const s of SECTIONS) { const q = this.sitze.filter(t => t.id === s.id), cx = q.reduce((a, t) => a + t.sx, 0) / q.length, cy = q.reduce((a, t) => a + t.sy - t.s * .75, 0) / q.length; this.gruppen[s.id] = { x: cx, y: cy, s: q[0].s, sitze: q, r: Math.max(...q.map(t => Math.hypot(t.sx - cx, t.sy - t.s * .75 - cy))) + q[0].s * .7, rx: Math.max(...q.map(t => Math.abs(t.sx - cx))) + q[0].s * .62, ry: Math.max(...q.map(t => Math.abs(t.sy - t.s * .75 - cy))) + q[0].s * .66 }; }
    this.pult = [w / 2, h * (hoch ? .868 : .905), this.P(0, 0, -.6)[2] * this.fig * (hoch ? 1.02 : .95)]; this.fw = { x: .5 * w, y: h * (hoch ? .355 : .40) }; // Fluchtpunkt des Saals
    this.wand = hoch ? { b: mix(.33, .40, k) * w, o: mix(.12, .135, k) * h, u: .43 * h } : { b: clamp(.44 * h, .2 * w, .30 * w), o: .125 * h, u: .47 * h };
    const b = this.wand; this.bogen = { x: this.fw.x, b: b.b * (hoch ? .70 : .60), o: mix(b.o, b.u, .07), u: b.u }; this.horizont = mix(b.o, b.u, hoch ? .60 : .56); this.sonne = { x: this.fw.x + b.b * .2, y: this.horizont - (b.u - b.o) * .2 };
    for (const id in this.gruppen) this._lichtplatz(id);
  }
  P(x, y, z) { const Y = y - this.cam.y, Z = z - this.cam.z, d = Z * this.cp - Y * this.sp, u = Y * this.cp + Z * this.sp, s = this.F / d; return [x * s + this.ox, -u * s * (this.sy || 1) + this.oy, s]; }
  // Wo sitzen goldenes und silbernes Licht auf dem Kranz einer Gruppe? Dort, wo sie niemand anderen verdecken.
  _lichtplatz(id) {
    const g = this.gruppen[id], rand = 34, weit = (x, y, eigene) => { let m = 1e9; for (const t of this.sitze) if ((t.id === id) === eigene) m = Math.min(m, Math.hypot(x - t.sx, y - (t.sy - t.s * .7))); return m; }, orte = [];
    for (let a = 0; a < 360; a += 10) for (const f of [1.02, 1.12]) { const x = g.x + Math.cos(a * Math.PI / 180) * g.rx * f, y = g.y + Math.sin(a * Math.PI / 180) * g.ry * f; if (x < rand || x > this.w - rand || y < rand) continue; const fremd = Math.min(weit(x, y, false), Math.hypot(x - this.pult[0], y - this.pult[1] + this.pult[2] * .9) * .8), eigen = weit(x, y, true); orte.push([x, y, Math.min(fremd, g.s) + Math.min(eigen, g.s * .5) * .8 - Math.max(0, eigen - g.s * .9) * 1.5 + (g.y - y) / g.s * 11]); }
    const bester = wert => orte.reduce((b, o) => (wert(o) > wert(b) ? o : b)); const L = g.licht = bester(o => o[2]); g.licht2 = bester(o => o[2] + Math.min(Math.hypot(o[0] - L[0], o[1] - L[1]), g.s * 1.1) * 1.2);
  }
  // Seitenwand: seite ±1, q Höhe 0..1, k Tiefe (1 = Rückwand, größer = näher)
  W(seite, q, k) { const w = this.wand; return [this.fw.x + seite * w.b * k, this.fw.y + (mix(w.u, w.o, q) - this.fw.y) * k]; }
  D(u, k) { const w = this.wand; return [this.fw.x + u * w.b * k, this.fw.y + (w.o - this.fw.y) * k]; }
  // Welche Gruppe liegt unter dem Zeiger?
  treffer(x, y, grob = 0, nah = 1.05) {
    let best = null, d0 = 1e9; for (const s of this.sitze) { const br = s.id === 'pauken' ? .5 : s.id === 'harfe' ? .75 : 1, dx = (x - s.sx) * br, dy = (y - (s.sy - s.s * .7)) * .82, d = Math.hypot(dx, dy) / s.s; if (d < d0) { d0 = d; best = s; } }
    const grenze = nah + grob / best.s; return d0 < grenze ? best.id : null;
  }
}

// ---------------------------------------------------------------- Vorlagen: drei Zeichenflächen gleichzeitig (Farbe, Strichrichtung + Feinheit, Maske)
class Vorlage {
  constructor(raum, saat) {
    this.r = wuerfel(saat); const v = raum.w / raum.h, W = this.W = Math.round(Math.sqrt(300000 * v)), H = this.H = Math.round(W / v); this.k = W / raum.w; const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { alpha: false }); x.lineCap = 'round'; x.lineJoin = 'round'; return x; };
    this.f = mk(); this.a = mk(); this.m = mk(); this.m.fillStyle = '#000'; this.m.fillRect(0, 0, W, H); this.mk = W / 730; // Strichmaß relativ zur Vorlage
  }
  richt(w, fein) { const q = -2 * w; return css([Math.cos(q) * .5 + .5, Math.sin(q) * .5 + .5, fein]); }
  _pfad(c, p) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0] * this.k, q[1] * this.k) : c.moveTo(q[0] * this.k, q[1] * this.k))); c.closePath(); }
  flaeche(p, farbe, { w = 0, fein = 0, offen, licht, puls = 0, a = 1 } = {}) { // Vieleck in Bildschirmpixeln
    this._pfad(this.f, p); this.f.globalAlpha = a; this.f.fillStyle = Array.isArray(farbe) ? css(farbe) : farbe; this.f.fill(); this.f.globalAlpha = 1; this._pfad(this.a, p); this.a.fillStyle = this.richt(w, fein); this.a.fill();
    if (offen != null) { this._pfad(this.m, p); this.m.fillStyle = css([offen, licht ?? 1, puls]); this.m.fill(); }
  }
  tupf(x, y, w, l, b, farbe, { fein = 0, a = 1, bieg = 0, maske } = {}) { // ein Pinseltupfer
    const k = this.k, dx = Math.cos(w) * l / 2 * k, dy = Math.sin(w) * l / 2 * k, X = x * k, Y = y * k, zieh = c => { c.lineWidth = Math.max(.6, b * k); c.beginPath(); c.moveTo(X - dx, Y - dy); bieg ? c.quadraticCurveTo(X - dy * bieg, Y + dx * bieg, X + dx, Y + dy) : c.lineTo(X + dx, Y + dy); c.stroke(); };
    this.f.globalAlpha = a; this.f.strokeStyle = css(farbe); zieh(this.f); this.f.globalAlpha = 1; this.a.strokeStyle = this.richt(w, fein); zieh(this.a); if (maske) { this.m.strokeStyle = css(maske); zieh(this.m); }
  }
  z(a, b) { return a + (b - a) * this.r(); }
  aus(pal, streu = .06) { const c = pal[Math.floor(this.r() * pal.length)], h = (this.r() - .5) * streu * 2; return c.map(x => x + h + (this.r() - .5) * streu); }
  fertig(maske) { const o = { farbe: this.f.canvas, art: this.a.canvas }; if (maske) o.maske = this.m.canvas; return o; }
}
const PAL = (...h) => h.map(hex);

export function maleSaal(R) {
  const V = new Vorlage(R, 41), { w, h, fw, wand } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930, zum = (x, y) => Math.atan2(y - fw.y, x - fw.x);
  const GOLD = PAL('#e0a94a', '#c98a34', '#f0c878', '#b4742c', '#dcb06a'), TIEF = PAL('#6a3426', '#4c2836', '#7a4428', '#3c2744'), CREME = PAL('#f0d9a6', '#e6c48a', '#d9b683', '#f5e4bd'), BLAU = PAL('#4a6a9a', '#6f8fb8', '#3d5488', '#8aa4bf'), ROT = PAL('#9c2a2c', '#7e1f30', '#b8402f', '#5e1a34');
  V.flaeche([[0, 0], [w, 0], [w, h], [0, h]], hex('#5a3a30'), { offen: .1, licht: 1 });
  const ks = [1, 1.16, 1.36, 1.62, 1.98, 2.5, 3.3, 4.8, 8];
  // Decke mit Kassetten
  for (let i = 0; i < ks.length - 1; i++) for (let j = 0; j < 5; j++) {
    const u0 = -1 + j * .4, u1 = u0 + .4, k0 = ks[i], k1 = ks[i + 1], p = [R.D(u0, k0), R.D(u1, k0), R.D(u1, k1), R.D(u0, k1)], m = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], wi = zum(...m); if (m[1] < -h * .3) continue;
    V.flaeche(p, V.aus(GOLD), { w: wi, fein: .3, offen: .66, licht: 1 }); const q = (a, b) => R.D(mix(u0, u1, a), mix(k0, k1, b)); const innen = [q(.16, .18), q(.84, .18), q(.84, .82), q(.16, .82)]; V.flaeche(innen, V.aus((i + j) % 2 ? BLAU : TIEF), { w: wi + 1.2, fein: .25, offen: .8, licht: 1 });
    for (let n = 0; n < 7; n++) { const c = q(z(.25, .75), z(.28, .72)); V.tupf(...c, wi + z(-.9, .9), 20 * e * k0, 7 * e * k0, V.aus((i + j) % 2 ? PAL('#e9c9a8', '#d58f7c', '#8fb0c9', '#f3e2c2') : PAL('#c9843e', '#8a4a5c', '#e2b46a')), { fein: .3 }); }
  }
  // Seitenwände mit zwei Rängen
  for (const s of [-1, 1]) for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i], b = ks[i + 1], P = (q, t) => R.W(s, q, mix(a, b, t)), feld = (q0, q1, t0 = 0, t1 = 1) => [P(q0, t0), P(q0, t1), P(q1, t1), P(q1, t0)], n = e * a, X = P(.5, .5)[0]; if (X < -w * .3 || X > w * 1.3) continue; const lauf = q => Math.atan2(P(q, 1)[1] - P(q, 0)[1], P(q, 1)[0] - P(q, 0)[0]);
    V.flaeche(feld(-.6, .30), V.aus(TIEF), { w: Math.PI / 2, fein: .1, offen: .3, licht: .8 }); V.flaeche(feld(.30, .42), V.aus(ROT), { w: lauf(.36), fein: .4, offen: .3, licht: .85 }); V.flaeche(feld(.42, .74), misch(hex('#8a5230'), hex('#d49a4e'), z(.2, .7)), { w: Math.PI / 2, fein: .15, offen: .42, licht: 1 }); V.flaeche(feld(.74, 1), V.aus(CREME), { w: Math.PI / 2, fein: .15, offen: .56, licht: 1 });
    const fenster = feld(.77, .97, .28, .74); V.flaeche(fenster, V.aus(PAL('#6f93b8', '#8db0c4', '#54719e')), { w: Math.PI / 2, fein: .3, offen: .9, licht: .6 }); V.flaeche(feld(.45, .70, .26, .78), V.aus(TIEF), { w: Math.PI / 2, fein: .2, offen: .42, licht: 1 });
    for (let t = .3; t < .78; t += .16) for (const q of [.345, .5]) { const c = P(q + z(-.01, .02), t); V.tupf(c[0], c[1], Math.PI / 2, 9 * n, 8 * n, V.aus(PAL('#d9a184', '#c98a72', '#e8c0a0', '#6a3040')), { fein: .7 }); V.tupf(c[0], c[1] + 11 * n, Math.PI / 2, 12 * n, 12 * n, V.aus(PAL('#2a2340', '#3a2034', '#1f2a48', '#c9b8a8')), { fein: .6 }); } // Publikum in den Rängen
    for (const q of [.30, .42, .74, .995]) for (let t = 0; t < 1; t += .12) { const c = P(q, t + z(0, .1)); V.tupf(...c, lauf(q), 26 * n, (q === .42 ? 7 : 5) * n, V.aus(GOLD, .1), { fein: .55 }); } // Gesimse
    for (let t = .04; t < 1; t += .09) { const c = P(.36, t); V.tupf(...c, Math.PI / 2, 15 * n, 4 * n, V.aus(GOLD, .12), { fein: .6 }); }
    for (const t of [0, .94]) for (const [q0, q1] of [[-.25, .3], [.44, .73], [.75, 1]]) for (let j = 0; j < 9; j++) { const c = P(z(q0, q1), t + z(-.02, .05)); V.tupf(...c, Math.PI / 2 + z(-.06, .06), 34 * n, 7 * n, V.aus(CREME.concat(GOLD), .1), { fein: .5 }); } // Säulen
    const la = P(.56, .06); for (let j = 0; j < 6; j++) V.tupf(la[0] + z(-5, 5) * n, la[1] + z(-7, 5) * n, z(0, 3), 9 * n, 7 * n, V.aus(PAL('#fff3c8', '#ffe39a', '#ffd070')), { fein: .7, maske: [.2, .8, .9] }); // Wandleuchten
  }
  // Rückwand, Orgeltürme und der große Bogen
  const L = fw.x - wand.b, RR = fw.x + wand.b, B = R.bogen, hh = wand.u - wand.o; V.flaeche([[L, wand.o], [RR, wand.o], [RR, h * .7], [L, h * .7]], hex('#b57a3c'), { w: Math.PI / 2, fein: .2, offen: .22, licht: .9 });
  for (let i = 0; i < 260; i++) V.tupf(z(L, RR), z(wand.o, wand.u + hh * .4), Math.PI / 2 + z(-.2, .2), 30 * e, 10 * e, V.aus(GOLD.concat(CREME, PAL('#8a4c30'))), { fein: .25 });
  const bog = (b, o) => { const p = [], rr = Math.min(b, (B.u - o) * .75); p.push([B.x - b, B.u + hh * .5]); for (let i = 0; i <= 24; i++) { const a = Math.PI * (1 + i / 24); p.push([B.x + Math.cos(a) * b, o + rr + Math.sin(a) * rr]); } p.push([B.x + b, B.u + hh * .5]); return p; };
  for (const [db, dо, c] of [[24 * e, -20 * e, '#7a4424'], [17 * e, -14 * e, '#f0cf86'], [6 * e, -5 * e, '#a8682c']]) V.flaeche(bog(B.b + db, B.o + dо), hex(c), { w: 0, fein: .5, offen: .1, licht: .95 });
  V.flaeche(bog(B.b, B.o), hex('#9fb0b8'), { w: 0, fein: .1, offen: 1, licht: .3 }); const rr = Math.min(B.b, (B.u - B.o) * .75); for (let i = 0; i < 80; i++) { const a = Math.PI * (1 + i / 80), x = B.x + Math.cos(a) * (B.b + 13 * e), y = B.o + rr + Math.sin(a) * (rr + 11 * e); V.tupf(x, y, Math.atan2(Math.cos(a) * rr, -Math.sin(a) * B.b), 13 * e, 7 * e, V.aus(PAL('#ffe2a0', '#d99a40', '#f5c96a', '#9c5a28')), { fein: .7 }); }
  for (const s of [-1, 1]) { // Orgelpfeifen links und rechts vom Bogen
    const x0 = B.x + s * (B.b + 28 * e), x1 = fw.x + s * wand.b * .985, n = 11; for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = mix(x0, x1, t), br = Math.abs(x1 - x0) / n, spitz = Math.sin(t * Math.PI) * .5 + .28 + .1 * (i % 2), y0 = mix(wand.u, wand.o, clamp(spitz + .18)), y1 = wand.u + hh * .1; V.flaeche([[x - br * .46, y0], [x + br * .46, y0], [x + br * .46, y1], [x - br * .46, y1]], hex('#8a5a3a'), { w: Math.PI / 2, fein: .75, offen: .12, licht: .95 }); V.tupf(x - br * .1, (y0 + y1) / 2, Math.PI / 2, y1 - y0, br * .5, V.aus(PAL('#d8c49a', '#c9ad78', '#e6d6ae')), { fein: .75 }); V.tupf(x - br * .2, (y0 + y1) / 2 - 6 * e, Math.PI / 2, (y1 - y0) * .8, br * .16, V.aus(PAL('#fff4d2', '#f7e6b8')), { fein: .8 }); }
    for (let i = 0; i < 26; i++) V.tupf(mix(x0, x1, V.r()), wand.u - z(-6, 14) * e, 0, 18 * e, 6 * e, V.aus(GOLD), { fein: .5 });
  }
  // Bühnenboden mit Podesten
  const ring = (r, y, n = 30) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, a = t * 1.62; p.push(R.hoch ? R.P(t * 9, y, r - .05 * 81 * t * t) : R.P(Math.sin(a) * r * 1.2, y, Math.cos(a) * r)); } return p; }, unten = [[w * 1.2, h * 1.1], [-w * .2, h * 1.1]];
  const stufen = R.hoch ? [[14.3, 2.7], [10.9, 1.45], [8, .55], [5.9, 0]] : [[14.6, 2.6], [11.5, 1.7], [9, .8], [7.1, 0]];
  stufen.forEach(([r, y], i) => { const p = ring(r, y).map(q => [q[0], q[1]]); V.flaeche([...p, ...unten], misch(hex('#6a4444'), hex('#b07a54'), i / 3), { w: 0, fein: .2, offen: .24, licht: .8 }); for (let j = 0; j < p.length - 1; j++) { const w0 = Math.atan2(p[j + 1][1] - p[j][1], p[j + 1][0] - p[j][0]), l = Math.hypot(p[j + 1][1] - p[j][1], p[j + 1][0] - p[j][0]); V.tupf((p[j][0] + p[j + 1][0]) / 2, (p[j][1] + p[j + 1][1]) / 2 + 5 * e, w0, l * 1.2, 9 * e, V.aus(PAL('#5a2e24', '#472438', '#6e3a26')), { fein: .5 }); V.tupf((p[j][0] + p[j + 1][0]) / 2, (p[j][1] + p[j + 1][1]) / 2 - 1.5 * e, w0, l * 1.1, 4 * e, V.aus(PAL('#f0c07a', '#e2a050')), { fein: .55 }); } });
  for (let i = 0; i < 700; i++) { const x = z(-.02, 1.02) * w, y = mix(R.pult[1] - (R.pult[1] - wand.u) * .9, h * .93, V.r()), a = zum(x, y), nah = clamp(1 - Math.hypot((x - fw.x) / (w * .42), (y - R.pult[1] + 60 * e) / (h * .3))); if (!R.hoch && Math.abs(x - fw.x) > w * .5) continue; V.tupf(x, y, V.r() < .6 ? a : z(-.15, .15), 34 * e, 9 * e, misch(V.aus(PAL('#9a6148', '#8c5562', '#6a4c78', '#b07850', '#7d6c9c', '#7a5064', '#a8846a')), V.aus(PAL('#f7d29a', '#eab274', '#dd9a78', '#c79aa0', '#f0bf80')), nah * V.r() * 1.1), { fein: .15, a: .85 }); }
  // Rampe und Parkett
  const ry = h * (R.hoch ? .885 : .915); V.flaeche([[0, ry], [w, ry], [w, h], [0, h]], hex('#2a1626'), { w: 0, fein: .3, offen: 0, licht: .7 }); for (let i = 0; i < 90; i++) V.tupf(z(0, w), ry + z(-5, 5) * e, 0, 40 * e, 7 * e, V.aus(PAL('#d9994e', '#a8622e', '#f0c070', '#6e3a30')), { fein: .45 });
  for (let i = 0; i < 300; i++) V.tupf(z(0, w), z(ry + 10 * e, h), z(-.3, .3), 34 * e, 13 * e, V.aus(PAL('#33182c', '#4a1c30', '#241a3c', '#5e2230', '#1c1630')), { fein: .3 });
  // Kronleuchter
  R.leuchter = []; for (const [u, k, g] of R.hoch ? [[-.5, 1.32, 1], [.5, 1.32, 1], [-.62, 2.1, 1.7], [.62, 2.1, 1.7]] : [[-.52, 1.24, .8], [.52, 1.24, .8], [-.86, 1.75, 1.25], [.86, 1.75, 1.25]]) { const d = R.D(u, k), y = d[1] + (R.hoch ? 74 : 62) * e * g, gr = 30 * e * g; if (y < gr * .4) continue; R.leuchter.push([d[0], y, gr]);
    V.tupf(d[0], (d[1] + y) / 2 - gr * .3, Math.PI / 2, y - d[1], 2.5 * e, hex('#a87a3a'), { fein: .6 }); for (let i = 0; i < 90; i++) { const a = z(0, Math.PI * 2), q = Math.sqrt(V.r()), x = d[0] + Math.cos(a) * gr * q * 1.05, yy = y + Math.sin(a) * gr * .62 * q + gr * .25 * (1 - q); V.tupf(x, yy, z(1.1, 2), z(5, 13) * e * g, z(3, 6) * e * g, V.aus(PAL('#fff6d6', '#ffe6a0', '#ffd778', '#f2b04c', '#cfd8e6'), .08), { fein: .7, maske: [.05, .75, 1] }); } }
  return V.fertig(true);
}

// ---------------------------------------------------------------- Landschaften: fünf Hommagen, jede füllt das ganze Bild; der Bogen zeigt ihr Herzstück
const LAND = {
  nebel(V, R) { // Hafen im Morgendunst
    const { w, h, horizont: y0, sonne: S } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930; himmel(V, R, [[0, '#6c86a6'], [.45, '#9fb0bb'], [.8, '#d8bda8'], [1, '#e2a988']], y0);
    for (let i = 0; i < 1500; i++) { const y = y0 * V.r() ** .7, x = z(0, w), n = clamp(1 - Math.hypot(x - S.x, (y - S.y) * 1.3) / (h * .30)); V.tupf(x, y, z(-.28, .12), z(26, 60) * e, z(7, 14) * e, misch(V.aus(PAL('#7e97b2', '#9aaebc', '#b9b9bd', '#8c93b4', '#a7a3bd')), V.aus(PAL('#f0a27c', '#f4bf98', '#e88f72', '#f5d2ae')), n * .85), { a: .7 }); }
    for (let i = 0; i < 70; i++) { const s = V.r() < .5 ? -1 : 1, x = R.fw.x + s * z(.12, 1.15) * R.wand.b * (V.r() < .5 ? 1 : 2.2), hh = z(18, 74) * e; V.tupf(x, y0 - hh * .45, Math.PI / 2 + z(-.05, .05), hh, z(2, 6) * e, V.aus(PAL('#5d7392', '#6d7f9c', '#7c86a6')), { a: .62, fein: .45 }); if (V.r() < .4) V.tupf(x, y0 - hh * .8, z(-.5, .5), 26 * e, 2.4 * e, hex('#62789a'), { a: .55, fein: .5 }); }
    for (let i = 0; i < 160; i++) V.tupf(z(0, w), y0 + z(-9, 3) * e, z(-.1, .1), 40 * e, 9 * e, V.aus(PAL('#6f86a0', '#8091aa', '#7a8fa2')), { a: .6 });
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#6d8d9a'), { w: 0 }); for (let i = 0; i < 2600; i++) { const t = V.r() ** 1.3, y = y0 + t * (h - y0), g = .45 + t * 2.2; V.tupf(z(0, w), y, z(-.1, .1), z(18, 44) * e * g, z(4, 7) * e * g, V.aus(PAL('#5b7f90', '#7f9ea6', '#4d6c86', '#93aab0', '#6a7fa0', '#a9b5b4'), .05), { a: .8 }); }
    for (let i = 0; i < 210; i++) { const t = V.r() ** 1.5, y = y0 + 5 * e + t * (h - y0) * .8, g = .5 + t * 1.9; V.tupf(S.x + z(-14, 14) * e * (.6 + t * 3), y, z(-.12, .12), z(12, 30) * e * g, z(3.4, 5.6) * e * g, V.aus(PAL('#f0703a', '#f59a5c', '#e85a30', '#f8b98a')), { fein: .5, a: clamp(1.25 - t * 1.3) }); }
    scheibe(V, S.x, S.y, 15 * e, PAL('#f2541f', '#f56a30', '#ee4a1c')); for (const [bx, by, g] of [[-.24, .13, 1], [-.42, .06, .62], [.62, .1, .8]]) { const x = R.fw.x + bx * R.wand.b, y = y0 + by * (R.wand.u - y0) * 2.2; V.tupf(x, y, 0, 46 * e * g, 8 * e * g, hex('#2c4458'), { fein: .7, bieg: .3 }); V.tupf(x - 6 * e * g, y - 10 * e * g, 1.5, 17 * e * g, 6 * e * g, hex('#2f4356'), { fein: .7 }); V.tupf(x + 12 * e * g, y - 8 * e * g, 1.2, 12 * e * g, 5 * e * g, hex('#34506a'), { fein: .7 }); V.tupf(x + 4 * e * g, y + 9 * e * g, 0, 40 * e * g, 5 * e * g, hex('#466478'), { a: .7, fein: .5 }); }
  },
  garten(V, R) { // Seerosenteich mit Brücke
    const { w, h, horizont: y0 } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930, yw = mix(y0, R.wand.u, .1); himmel(V, R, [[0, '#7fb0c8'], [.5, '#a8cda8'], [1, '#c9d98a']], yw);
    for (let i = 0; i < 2600; i++) { const x = z(0, w), y = z(0, yw + 8 * e), t = y / yw, li = Math.sin(x / (70 * e) + Math.sin(y / (50 * e)) * 1.4) * .5 + .5; V.tupf(x, y, Math.PI / 2 + z(-.7, .7) + (x - R.fw.x) / w * .6, z(14, 34) * e, z(6, 12) * e, li * V.r() > .42 ? V.aus(PAL('#d9e58a', '#f0efab', '#b5d67a', '#fbe9a0', '#a6d4c4')) : V.aus(PAL('#4d8f56', '#2f6d58', '#6fae62', '#3a7d7a', '#86bd6c', '#28566a')), { a: .85, fein: .08 }); }
    for (let i = 0; i < 520; i++) { const x = z(0, w), l = z(50, 130) * e; V.tupf(x, z(0, yw * .7), Math.PI / 2 + z(-.12, .12), l, z(3, 6) * e, V.aus(PAL('#8fc06a', '#5e9c58', '#c6db7c', '#447f62')), { a: .75, bieg: z(-.2, .2), fein: .15 }); }
    V.flaeche([[0, yw], [w, yw], [w, h], [0, h]], hex('#4a7d74'), { w: Math.PI / 2 }); for (let i = 0; i < 2300; i++) { const t = V.r() ** 1.2, g = .5 + t * 2; V.tupf(z(0, w), yw + t * (h - yw), V.r() < .55 ? Math.PI / 2 + z(-.12, .12) : z(-.1, .1), z(16, 40) * e * g, z(5, 9) * e * g, V.aus(PAL('#3c7068', '#5d9a7c', '#7fb4a4', '#5a6fa8', '#8f86c0', '#2f5a6c', '#a7cba0')), { a: .8 }); }
    const by = mix(R.bogen.o, yw, .80), bb = R.bogen.b * 1.02; for (const [dy, d, c] of [[0, 9, PAL('#3f7f86', '#2f6a78', '#58989a')], [-17, 4.6, PAL('#7cc0b4', '#5aa6a6', '#a4d8c4')], [-29, 4, PAL('#a4d8c4', '#7cc0b4', '#d6efd0')]]) for (let i = 0; i <= 34; i++) { const t = i / 34 * 2 - 1; V.tupf(R.fw.x + t * bb, by + dy * e + t * t * 30 * e, Math.atan(t * .24), 26 * e, d * e, V.aus(c), { fein: .6 }); }
    for (let i = 0; i <= 13; i++) { const t = i / 13 * 2 - 1; V.tupf(R.fw.x + t * bb * .97, by - 14 * e + t * t * 30 * e, Math.PI / 2, 27 * e, 3.4 * e, V.aus(PAL('#8fd0c4', '#5aa6a6')), { fein: .65 }); }
    for (let i = 0; i < 170; i++) { const t = V.r() ** 1.25, y = yw + 12 * e + t * (h - yw) * .95, g = .5 + t * 2.6, x = z(0, w); for (let j = 0; j < 3; j++) V.tupf(x + z(-9, 9) * e * g, y + z(-2, 2) * e * g, 0, z(18, 30) * e * g, 5.5 * e * g, V.aus(PAL('#7fb56a', '#a9cf80', '#4f8f62', '#8cc4a0')), { fein: .4 }); if (V.r() < .62) for (let j = 0; j < 4; j++) V.tupf(x + z(-5, 5) * e * g, y - 4 * e * g + z(-3, 2) * e * g, z(-1, 1), 8 * e * g, 5.5 * e * g, V.aus(PAL('#ffd9e2', '#f48fb1', '#fff4ef', '#e8608e', '#fbe08a')), { fein: .65 }); }
    for (let i = 0; i < 300; i++) V.tupf(z(0, w), h * z(.86, 1), Math.PI / 2 + z(-.4, .4), 34 * e, 7 * e, V.aus(PAL('#e5482f', '#8f5bb5', '#f07850', '#4a8a4a', '#6d4aa8', '#7fb05a')), { fein: .3 });
  },
  nacht(V, R) { // Sternennacht am Fluss
    const { w, h, horizont: y0, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930; himmel(V, R, [[0, '#0d1440'], [.55, '#1c2f74'], [1, '#3a62a0']], y0);
    const st = []; for (const [a, b, g] of [[.3, .42, 1.25], [-.34, .3, 1.05], [-.02, .64, .8], [-.46, .72, .7], [.44, .82, .75]]) st.push([fw.x + a * R.wand.b, mix(R.bogen.o, y0, b), g]); for (let i = 0; i < 30; i++) st.push([z(0, w), y0 * z(.02, .9), z(.6, 1.5)]);
    const feld = (x, y) => { let a = Math.sin(x / (150 * e) + 1.3) * .55 + Math.cos(y / (90 * e)) * .4, n = 0; for (const [sx, sy, g] of st) { const d = Math.hypot(x - sx, y - sy) / (62 * e * g); if (d < 1.5) { const q = Math.atan2(y - sy, x - sx) + Math.PI / 2; if (1.5 - d > n) { n = 1.5 - d; a = q; } } } return a; };
    for (let i = 0; i < 3400; i++) { const x = z(0, w), y = z(0, y0), hell = clamp((y / y0) * .6 + Math.sin(x / (120 * e) + y / (46 * e)) * .3); V.tupf(x, y, feld(x, y) + z(-.12, .12), z(18, 40) * e, z(5, 9) * e, misch(V.aus(PAL('#14205c', '#1d3580', '#101a48', '#27408f')), V.aus(PAL('#5b8ac4', '#3f6cb4', '#86b3cf', '#5fa0b8')), hell * V.r()), { a: .9 }); }
    for (const [x, y, g] of st) { for (let i = 0; i < 34 * g; i++) { const a = z(0, 6.283), d = Math.sqrt(V.r()) * 30 * e * g; V.tupf(x + Math.cos(a) * d, y + Math.sin(a) * d, a + Math.PI / 2, 12 * e * g, 4.4 * e * g, d < 13 * e * g ? V.aus(PAL('#fff3b0', '#ffd84f', '#fffbe0')) : V.aus(PAL('#e9e07a', '#8fc0a8', '#d9c04c', '#6ea4c4')), { fein: .5, a: .9 }); } }
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#16275e'), { w: 0 }); for (let i = 0; i < 2400; i++) { const t = V.r() ** 1.25, g = .5 + t * 2; V.tupf(z(0, w), y0 + t * (h - y0), z(-.09, .09), z(18, 44) * e * g, z(4, 7) * e * g, V.aus(PAL('#13204f', '#1f3c84', '#2b5596', '#0f1a40', '#3f74a8', '#274a8e')), { a: .85 }); }
    for (let i = 0; i < 260; i++) V.tupf(z(0, w), y0 + z(-8, 4) * e, z(-.12, .12), z(20, 50) * e, z(5, 11) * e, V.aus(PAL('#0f1838', '#1b2a56', '#22305a')), { fein: .3 });
    const li = []; for (let i = 0; i < 11; i++) li.push(fw.x + (i - 5) / 5 * R.bogen.b * .95 + z(-10, 10) * e); for (let i = 0; i < 16; i++) li.push(z(0, w)); for (const x of li) { V.tupf(x, y0 - 3 * e, 0, 7 * e, 7 * e, hex('#ffe9a0'), { fein: .7 }); const l = z(.24, .5) * (h - y0); for (let y = y0 + 5 * e; y < y0 + l; y += 7 * e) { const t = (y - y0) / (h - y0); V.tupf(x + z(-3, 3) * e * (1 + t * 5), y, z(-.1, .1), z(10, 20) * e * (1 + t * 2.4), 4 * e * (1 + t * 1.2), V.aus(PAL('#ffcf4a', '#f7a83a', '#ffe38a', '#e08a34')), { fein: .5, a: 1 - t * .9 }); } }
  },
  sturm(V, R) { // Brandung
    const { w, h, horizont: y0, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930; himmel(V, R, [[0, '#262f3c'], [.6, '#54616a'], [1, '#a79f86']], y0); const lx = fw.x - R.wand.b * .22, ly = mix(R.bogen.o, y0, .45);
    for (let i = 0; i < 2600; i++) { const x = z(0, w), y = z(0, y0), n = clamp(1 - Math.hypot((x - lx) * .8, (y - ly) * 1.5) / (h * .2)), b = Math.sin(x / (110 * e) - y / (60 * e)) * .5 + .5; V.tupf(x, y, -.5 + Math.sin(y / (70 * e) + x / (160 * e)) * .55 + z(-.15, .15), z(30, 74) * e, z(8, 16) * e, misch(V.aus(b > .5 ? PAL('#2c3742', '#3b4650', '#23303e', '#4a4a58') : PAL('#6d7a7e', '#5a6870', '#8a8a80', '#4d6068')), V.aus(PAL('#f2dfa4', '#e8c67c', '#f7ecc8', '#d8a868')), n ** .8), { a: .82 }); }
    for (let i = 0; i < 130; i++) V.tupf(lx + z(-.5, 1.4) * 150 * e, ly + z(0, 1) * (y0 - ly), 1.15 + z(-.05, .05), z(40, 100) * e, z(2, 5) * e, V.aus(PAL('#d8d0b0', '#8f9a98', '#eadcae')), { a: .3 });
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#23444a'), { w: 0 }); for (let r = 0; r < 15; r++) { const t = (r / 15) ** 1.5, y = y0 + t * (h - y0), g = .45 + t * 2.5, l = 210 * e * g, ph = r * 2.1; const wy = x => { const u = ((x / l + ph) % 1 + 1) % 1; return [y - Math.pow(Math.sin(u * Math.PI), 2.2) * 34 * e * g, u]; };
      for (let i = 0; i < 230; i++) { const x = z(-20, w + 20), [yy, u] = wy(x), ti = V.r(), wi = Math.atan2(wy(x + 6)[0] - wy(x - 6)[0], 12); V.tupf(x, yy + ti * 42 * e * g, wi * (1 - ti * .6), z(18, 40) * e * g, z(5, 9) * e * g, V.aus(ti < .3 && u > .35 && u < .8 ? PAL('#6fae9c', '#8cc7b0', '#4f9488') : PAL('#1f4048', '#2f5f62', '#173038', '#3d746e', '#28505c')), { a: .92 }); }
      for (let i = 0; i < 90; i++) { const x = z(-20, w + 20), [yy, u] = wy(x); if (u < .34 || u > .74) continue; const wi = Math.atan2(wy(x + 6)[0] - wy(x - 6)[0], 12); V.tupf(x, yy + z(-6, 5) * e * g, wi + z(-.4, .4), z(8, 20) * e * g, z(4, 7) * e * g, V.aus(PAL('#f2f4ea', '#dbe6de', '#ffffff', '#bcd4cc')), { fein: .45 }); } }
    const bx = fw.x + R.wand.b * .3, b0 = y0 + 6 * e; V.tupf(bx, b0, .14, 34 * e, 8 * e, hex('#1a1e28'), { fein: .7, bieg: .3 }); V.tupf(bx - 3 * e, b0 - 21 * e, 1.75, 36 * e, 2.6 * e, hex('#1a1e28'), { fein: .7 }); V.tupf(bx + 8 * e, b0 - 20 * e, 1.9, 26 * e, 11 * e, hex('#cbb98e'), { fein: .7 });
  },
  licht(V, R) { // Sonne über den Feldern
    const { w, h, horizont: y0, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930, sx = fw.x, sy = mix(R.bogen.o, y0, .5), max = Math.hypot(w / 2, h * .6); himmel(V, R, [[0, '#3f9fb8'], [.5, '#f0b84c'], [1, '#ffd45e']], y0);
    const RI = [PAL('#fffbe2', '#fff2b0', '#ffffff'), PAL('#ffe25e', '#fff08c', '#ffd23a'), PAL('#ffc12e', '#ffa62a', '#ffe06a'), PAL('#ff8a2a', '#ffb43c', '#f46a2c'), PAL('#f0603a', '#ffa648', '#e88a9a'), PAL('#58b8b4', '#ffc45a', '#f08a5a'), PAL('#2f9ab4', '#4fb8b0', '#2b78b8', '#f6b25a')];
    for (let i = 0; i < 4200; i++) { const a = z(0, 6.283), d = max * V.r() ** .75, x = sx + Math.cos(a) * d, y = sy + Math.sin(a) * d; if (y > y0 + 4 * e || x < -20 || x > w + 20 || y < -20) continue; const t = Math.pow(d / (h * .62), .62) * RI.length, p = RI[Math.min(RI.length - 1, Math.floor(t + z(-.6, .6) < 0 ? 0 : t + z(-.6, .6)))] || RI[6]; V.tupf(x, y, V.r() < .62 ? a : a + Math.PI / 2, z(18, 46) * e, z(6, 11) * e, V.aus(p, .04), { a: .92 }); }
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#d99a34'), { w: Math.PI / 2 }); for (let i = 0; i < 260; i++) V.tupf(z(0, w), y0 + z(-10, 5) * e, z(-.15, .15), z(20, 52) * e, z(5, 11) * e, V.aus(PAL('#4a64a8', '#6a58a0', '#3f86a0', '#7f8f4a')), { fein: .3 });
    for (let i = 0; i < 2900; i++) { const t = V.r() ** 1.2, x = z(0, w), y = y0 + t * (h - y0), g = .5 + t * 2, a = Math.atan2(y - sy, x - sx); V.tupf(x, y, a + z(-.25, .25), z(20, 44) * e * g, z(4, 8) * e * g, V.aus(Math.abs(x - sx) < (40 + t * 260) * e && V.r() < .55 ? PAL('#fff0a0', '#ffd75a', '#ffe98a') : V.r() < .24 ? PAL('#8a5aa0', '#c0503c', '#5a70b0') : PAL('#e8a02c', '#f6c044', '#d07c28', '#ffd35e', '#c98a30')), { a: .9 }); }
    scheibe(V, sx, sy, 24 * e, PAL('#fffbe6', '#fff6c4', '#ffffff'));
  },
};
function himmel(V, R, st, y0) { const g = V.f.createLinearGradient(0, 0, 0, y0 * V.k); for (const [p, c] of st) g.addColorStop(p, c); V.flaeche([[0, 0], [R.w, 0], [R.w, y0 + 2], [0, y0 + 2]], g, { w: 0 }); }
function scheibe(V, x, y, r, pal) { for (let i = 0; i < 46; i++) { const a = V.z(0, 6.283), d = Math.sqrt(V.r()) * r * .82; V.tupf(x + Math.cos(a) * d, y + Math.sin(a) * d, a + Math.PI / 2, r * .7, r * .42, V.aus(pal, .03), { fein: .6 }); } }
export function maleLandschaft(id, R) { const V = new Vorlage(R, 97 + id.length * 13); LAND[id](V, R); return V.fertig(false); }
