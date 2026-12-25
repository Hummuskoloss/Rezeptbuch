// Der Saal: Sitzordnung und Perspektive, dazu die gemalten Vorlagen für die Architektur und die sieben Aussichten im Dunst.

import { SECTIONS, KOMPONISTEN } from './besetzung.js';

const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const misch = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
const css = (c, a = 1) => `rgba(${c.map(x => Math.round(clamp(x) * 255)).join(',')},${a})`;
export function wuerfel(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- Stimmungen
// Schatten und Licht je Komponist, alle aus Turners Palette: Umbra, Ocker, Rahmgelb, Schieferblau
export const STIMMUNG = {
  vivaldi: { schatten: [.17, .19, .23], licht: [1, .95, .74], ton: [1.05, .42, 1.12, 0], hell: .1 },
  beethoven: { schatten: [.14, .07, .055], licht: [.98, .74, .42], ton: [.95, .55, .98, 0], hell: -.08 },
  chopin: { schatten: [.09, .11, .19], licht: [.92, .87, .72], ton: [.86, .56, .92, 0], hell: -.1 },
  tschaikowski: { schatten: [.25, .10, .09], licht: [1, .88, .60], ton: [1.08, .45, 1.08, 0], hell: .02 },
  debussy: { schatten: [.18, .25, .29], licht: [.99, .96, .84], ton: [.9, .48, 1.12, 0], hell: .08 },
  glass: { schatten: [.12, .125, .14], licht: [.90, .84, .70], ton: [.72, .58, .98, 0], hell: -.03 },
  frei: { schatten: [.20, .22, .30], licht: [1, .96, .80], ton: [.98, .46, 1.10, 0], hell: .06 },
};
for (const [id, s] of Object.entries(STIMMUNG)) s.id = id;

// ---------------------------------------------------------------- Sitzplätze. Breitbild: Halbkreis (Winkel, Radius, Podest); Hochformat: vier Reihen (x, z, Podest)
const BREIT = {
  violinen: { h: 0, p: [[-81, 3.8], [-60, 3.7], [-40, 3.8], [-84, 5.6], [-70, 5.7], [-56, 5.7], [-42, 5.7], [-28, 5.6], [-40, 7.3], [-52, 7.4]] },
  bratschen: { h: 0, p: [[-8, 4.3], [12, 4.2], [-14, 6], [0, 6], [14, 5.9], [27, 5.7]] },
  celli: { h: 0, p: [[38, 3.9], [58, 3.8], [79, 3.9], [43, 5.9], [57, 5.9], [71, 5.9]] },
  kontrabass: { h: .35, p: [[56, 8.2], [66, 8.2], [76, 8.1], [86, 7.9]] },
  harfe: { h: .3, p: [[-86, 7.6]] },
  fluegel: { h: .3, p: [[-69, 8.3]] },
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
  harfe: { h: .45, p: [[-4.45, 5.3]] },
  fluegel: { h: .45, p: [[-3.1, 6.1]] },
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
    const feld = hoch ? { x: .055, o: mix(.375, .40, k), u: mix(.745, .705, k) } : { x: clamp(.5 - .70 * h / w, .05, .3), o: .385, u: .805 }; const fx = w * (1 - 2 * feld.x) / (x1 - x0), fy = h * (feld.u - feld.o) / (y1 - y0);
    this.F = Math.min(fx, fy * 1.16); const sy = Math.min(1.25, h * (feld.u - feld.o) / ((y1 - y0) * this.F)); this.sy = sy; this.ox = w / 2 - (x0 + x1) / 2 * this.F * (hoch ? 1 : .6); this.oy = h * feld.u - y1 * this.F * sy; this.fig = hoch ? 1.48 : 1.55;
    for (const s of this.sitze) { [s.sx, s.sy, s.s] = this.P(s.x, s.y, s.z); s.s *= this.fig; const r = Math.hypot(s.x, s.z); s.blick = clamp(-s.x / r * 1.05, -1, 1); }
    this.sitze.sort((a, b) => a.sy - b.sy || a.sx - b.sx); this.gruppen = {};
    for (const s of SECTIONS) { const q = this.sitze.filter(t => t.id === s.id), cx = q.reduce((a, t) => a + t.sx, 0) / q.length, cy = q.reduce((a, t) => a + t.sy - t.s * .75, 0) / q.length; this.gruppen[s.id] = { x: cx, y: cy, s: q[0].s, sitze: q, r: Math.max(...q.map(t => Math.hypot(t.sx - cx, t.sy - t.s * .75 - cy))) + q[0].s * .7, rx: Math.max(...q.map(t => Math.abs(t.sx - cx))) + q[0].s * .62, ry: Math.max(...q.map(t => Math.abs(t.sy - t.s * .75 - cy))) + q[0].s * .66 }; }
    this.pult = [w / 2, h * (hoch ? mix(.79, .785, k) : .85), this.P(0, 0, -.6)[2] * this.fig * (hoch ? 1.0 : .92)]; this.fw = { x: (hoch ? .47 : .445) * w, y: h * (hoch ? .335 : .385) }; // Fluchtpunkt des Saals, etwas aus der Mitte wie bei Turner
    this.wand = hoch ? { b: mix(.34, .42, k) * w, o: mix(.07, .075, k) * h, u: .42 * h } : { b: clamp(.46 * h, .2 * w, .31 * w), o: .07 * h, u: .45 * h };
    // Fries mit den Namen, wie an der Empore eines alten Konzerthauses: eine Reihe, auf dem Telefon zwei
    const zeilen = hoch ? 2 : 1, fh = hoch ? clamp(.047 * h, 36, 44) : clamp(.055 * h, 32, 48), fb = hoch ? w * .95 : Math.min(w * .88, Math.max(660, h * 1.12)), fu = h * (feld.o - (hoch ? .012 : .022)), fx0 = clamp(this.fw.x - fb / 2, w * .02, w * .98 - fb), felder = [];
    for (let z = 0; z < zeilen; z++) { // jeder Name bekommt so viel Platz, wie er lang ist
      const N = KOMPONISTEN.slice(hoch && z ? 3 : 0, hoch && !z ? 3 : 7).map(k => (hoch && k.kurz) || k.name), br = N.map(n => Math.max(6, n.length) + 2.2), sum = br.reduce((a, b) => a + b); let x = fx0; N.forEach((n, i) => { const b = br[i] / sum * fb; felder.push({ name: n, x: x + b / 2, y: fu - fh * zeilen + (z + .5) * fh, b: b - fb * .008, h: fh * .86 }); x += b; });
    }
    const gr = Math.min(fh * .5, 26, ...felder.map(f => f.b / (f.name.length + 1.1) / .53)); for (const f of felder) f.gr = gr; this.fries = { x: fx0, y: fu - fh * zeilen, b: fb, h: fh * zeilen, felder };
    const b = this.wand; this.bogen = { x: this.fw.x, b: b.b * (hoch ? .74 : .64), o: hoch ? .105 * h : .095 * h, u: this.fries.y }; this.horizont = mix(this.bogen.o, this.bogen.u, .56); this.sonne = { x: this.fw.x + b.b * .12, y: mix(this.bogen.o, this.bogen.u, .46) };
    this.feuer = [this.fw.x + b.b * .04, this.fries.y + this.fries.h + h * (hoch ? .018 : .03)];
    this.lampen = Array.from({ length: 5 }, (_, i) => { const br = Math.min(w / 5.15, 168); return { x: w / 2 + (i - 2) * br, y: h - (h < 480 ? 34 : 50), b: br, hub: clamp(h * .13, 62, 118) }; });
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
    this.r = wuerfel(saat); const v = raum.w / raum.h, W = this.W = Math.round(Math.sqrt(300000 * v)), H = this.H = Math.round(W / v); this.k = W / raum.w; const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { alpha: false, willReadFrequently: true }); x.lineCap = 'round'; x.lineJoin = 'round'; return x; };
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
  schaerfe(stark, kontrast) { // Wo Formen aneinanderstoßen, malt der feine Pinsel: Kanten der Farbe in den Kanal für Feinheit übertragen
    const { W, H } = this, F = this.f.getImageData(0, 0, W, H), d = F.data, A = this.a.getImageData(0, 0, W, H), g = new Float32Array(W * H), k = new Float32Array(W * H), q = 3, r = Math.max(3, Math.round(W / 170)); for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
    for (let y = q; y < H - q; y++) for (let x = q; x < W - q; x++) { const i = y * W + x; k[i] = Math.max(Math.abs(g[i + q] - g[i - q]), Math.abs(g[i + q * W] - g[i - q * W])); }
    const kasten = (k, r) => { const n = 2 * r + 1, t = new Float32Array(W * H), o = new Float32Array(W * H), c = (v, m) => (v < 0 ? 0 : v > m ? m : v); for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += k[y * W + c(x, W - 1)]; for (let x = 0; x < W; x++) { t[y * W + x] = s / n; s += k[y * W + c(x + r + 1, W - 1)] - k[y * W + c(x - r, W - 1)]; } } for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[c(y, H - 1) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s / n; s += t[c(y + r + 1, H - 1) * W + x] - t[c(y - r, H - 1) * W + x]; } } return o; };
    const breit = kasten(g, Math.round(W / 45)), K = kasten(k, r); for (let i = 0; i < g.length; i++) { const v = (g[i] - breit[i]) * 255 * kontrast; for (let c = 0; c < 3; c++) d[i * 4 + c] += v; } this.f.putImageData(F, 0, 0);
    for (let y = 0, i = 0; y < H; y++) { const st = stark(y / this.k); for (let x = 0; x < W; x++, i++) { const v = clamp((K[i] - .045) / .10); A.data[i * 4 + 2] = Math.max(A.data[i * 4 + 2], 255 * st * v * v * (3 - 2 * v)); } } this.a.putImageData(A, 0, 0);
  }
  fertig(maske) { const o = { farbe: this.f.canvas, art: this.a.canvas }; if (maske) o.maske = this.m.canvas; return o; }
}
const PAL = (...h) => h.map(hex);

export function maleSaal(R) {
  const V = new Vorlage(R, 41), { w, h, fw, wand } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930, zum = (x, y) => Math.atan2(y - fw.y, x - fw.x), S = R.sonne;
  const RAHM = PAL('#f5e6bd', '#efd79c', '#f9efd3', '#e6c988'), OCKER = PAL('#cb9c50', '#b5813b', '#dbb36c', '#a7732f', '#c58b3f'), UMBRA = PAL('#5c3b25', '#452b1f', '#6d4c2e', '#37251e', '#7d5732'), SCHIEFER = PAL('#94a3a8', '#adb5b0', '#74868f', '#c3c5b8', '#8796a0'), GLUT = PAL('#c8562a', '#e07a34', '#93401f');
  // Luft: je weiter weg und je näher am Licht, desto mehr verschwindet die Farbe im Dunst
  const dunst = (c, x, y, k) => { const d = Math.hypot((x - S.x) / w * (w / h) * .8, (y - S.y) / h), f = clamp(1.05 - d * 1.35) * .62 + clamp(1.7 - k) * .42; return misch(c, misch(hex('#f7e7bb'), hex('#cdb98c'), clamp(d * 2)), clamp(f, 0, .86)); };
  V.flaeche([[0, 0], [w, 0], [w, h], [0, h]], hex('#b08a50'), { offen: .1, licht: 1 });
  const ks = [1, 1.16, 1.36, 1.62, 1.98, 2.5, 3.3, 4.8, 8];
  // Gewölbe: fast Himmel. Wirbel aus Rahmgelb und Schieferblau, darin die Rippen des Tonnengewölbes
  for (let i = 0; i < 1500; i++) { const x = z(-.02, 1.02) * w, y = z(-.02, .5) * h, d = Math.hypot((x - S.x) * .8, (y - S.y) * 1.2) / h, wi = Math.atan2(y - S.y, x - S.x) + Math.PI / 2 * clamp(1.2 - d) + Math.sin(x / (170 * e) + y / (120 * e)) * .5, n = Math.sin(x / (210 * e) + 1.4) * .5 + Math.cos(y / (90 * e) - x / (330 * e)) * .5 + z(-.5, .5); V.tupf(x, y, wi, z(40, 95) * e, z(12, 24) * e, dunst(V.aus(n > .28 ? SCHIEFER : n > -.35 ? RAHM : OCKER, .04), x, y, 2), { a: .72, maske: [.5, 1, 0] }); }
  for (const k of ks.slice(1, 7)) for (let i = 0; i < 30; i++) { const a = -1 + i / 15, p = R.D(a, k), q = R.D(a + 1 / 15, k), hoch = (1 - a * a) * 34 * e * k, hoch2 = (1 - (a + 1 / 15) ** 2) * 34 * e * k, x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2 - (hoch + hoch2) / 2; if (y < -40) continue; V.tupf(x, y, Math.atan2(q[1] - hoch2 - p[1] + hoch, q[0] - p[0]), Math.hypot(q[0] - p[0], 8) * 1.25, z(5, 9) * e * k ** .5, dunst(V.aus(i % 3 ? OCKER : UMBRA), x, y, k), { fein: .42, a: .8, maske: [.42, 1, 0] }); }
  for (const u of [-.72, -.36, 0, .36, .72]) for (let i = 0; i < 7; i++) { const p = R.D(u, ks[i]), q = R.D(u, ks[i + 1]), H = k => (1 - u * u) * 34 * e * k, x = (p[0] + q[0]) / 2, y = (p[1] - H(ks[i]) + q[1] - H(ks[i + 1])) / 2; if (y < -h * .1) continue; V.tupf(x, y, Math.atan2(q[1] - H(ks[i + 1]) - p[1] + H(ks[i]), q[0] - p[0]), Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.1, 6 * e * ks[i] ** .5, dunst(V.aus(OCKER), x, y, ks[i]), { fein: .4, a: .72, maske: [.42, 1, 0] }); }
  // Seitenwände: zwei Reihen Rundbögen übereinander, die wie ein Viadukt in den Dunst laufen
  for (const s of [-1, 1]) for (let i = ks.length - 2; i >= 0; i--) {
    const a = ks[i], b = ks[i + 1], P = (q, t) => R.W(s, q, mix(a, b, t)), feld = (q0, q1, t0 = 0, t1 = 1) => [P(q0, t0), P(q0, t1), P(q1, t1), P(q1, t0)], n = e * a ** .9, X = P(.5, .5)[0]; if (X < -w * .35 || X > w * 1.35) continue; const lauf = q => Math.atan2(P(q, 1)[1] - P(q, 0)[1], P(q, 1)[0] - P(q, 0)[0]), M = q => P(q, .5), F = (c, q) => dunst(c, ...M(q), a);
    V.flaeche(feld(-.8, .02), F(V.aus(UMBRA), .0), { w: Math.PI / 2, fein: .1, offen: .1, licht: .8 }); V.flaeche(feld(.02, .86), F(V.aus(OCKER), .4), { w: Math.PI / 2, fein: .12, offen: .22, licht: .95 });
    for (let j = 0; j < 26; j++) { const q = z(-.5, .86), c = P(q, z(0, 1)); V.tupf(...c, Math.PI / 2 + z(-.3, .3), 34 * n, 12 * n, dunst(V.aus(q < .05 ? UMBRA : V.r() < .5 ? OCKER : RAHM.concat(SCHIEFER)), ...c, a), { fein: .15, a: .75 }); }
    const bogen = (q0, q1, t0, t1) => { const p = [P(q0, t0)]; for (let j = 0; j <= 10; j++) { const u = Math.PI * (1 - j / 10); p.push(P(mix(q0, q1, .55) + Math.sin(u) * (q1 - q0) * .45, mix(t0, t1, .5 + Math.cos(u) * .5))); } p.push(P(q0, t1)); return p; };
    for (const [q0, q1] of [[-.34, .235], [.40, .80]]) { const bo = bogen(q0, q1, .16, .84); V.flaeche(bo, F(V.aus(q0 < 0 ? PAL('#3a2620', '#4a3020', '#2e2324') : PAL('#6a4a2e', '#7a5a38', '#59402c')), (q0 + q1) / 2), { w: Math.PI / 2, fein: .22, offen: .3, licht: 1 });
      for (let j = 0; j < bo.length - 1; j++) { const p = bo[j], q = bo[j + 1], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; V.tupf(x, y, Math.atan2(q[1] - p[1], q[0] - p[0]), Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.2, 7 * n, dunst(V.aus(RAHM), x, y, a), { fein: .5, a: .9 }); }
      const li = P(mix(q0, q1, .42), .5); for (let j = 0; j < 7; j++) V.tupf(li[0] + z(-9, 9) * n, li[1] + z(-10, 10) * n, z(0, 3), 16 * n, 11 * n, V.aus(PAL('#f7d58a', '#eeb85e', '#f9e6b4')), { fein: .35, a: .55, maske: [.16, .8, .7] }); }
    for (let t = .2; t < .85; t += .13) for (const q of [.275, .47]) { const c = P(q + z(-.01, .02), t); V.tupf(c[0], c[1], Math.PI / 2, 10 * n, 8 * n, dunst(V.aus(PAL('#d9b48c', '#c49a78', '#8a6248')), ...c, a), { fein: .6, a: .85 }); V.tupf(c[0], c[1] + 11 * n, Math.PI / 2, 13 * n, 12 * n, dunst(V.aus(PAL('#33262a', '#41302a', '#2a2a33', '#6d5a4a')), ...c, a), { fein: .5, a: .85 }); } // Publikum auf den Rängen
    for (const q of [.235, .34, .84]) for (let t = 0; t < 1; t += .11) { const c = P(q, t + z(0, .1)); V.tupf(...c, lauf(q), 28 * n, (q === .34 ? 9 : 7) * n, dunst(V.aus(q === .235 ? UMBRA : RAHM, .06), ...c, a), { fein: .55 }); }
    for (let t = .04; t < 1; t += .1) { const c = P(.29, t); V.tupf(...c, Math.PI / 2, 16 * n, 6 * n, dunst(V.aus(OCKER, .1), ...c, a), { fein: .5 }); }
  }
  // Rückwand: der große Bogen steht offen, dahinter nur Licht
  const L = fw.x - wand.b, RR = fw.x + wand.b, B = R.bogen, hh = wand.u - wand.o; V.flaeche([[L, wand.o + 14 * e], [RR, wand.o + 14 * e], [RR, h * .7], [L, h * .7]], dunst(hex('#c79a52'), fw.x, wand.u * .6, 1), { w: Math.PI / 2, fein: .15, offen: .2, licht: .9 });
  for (let i = 0; i < 300; i++) { const x = z(L, RR), y = z(wand.o, wand.u + hh * .3); V.tupf(x, y, Math.PI / 2 + z(-.3, .3), 34 * e, 12 * e, dunst(V.aus(OCKER.concat(RAHM, PAL('#8f6236'))), x, y, 1.25), { fein: .2, a: .8 }); }
  for (const s of [-1, 1]) { const x0 = B.x + s * (B.b + 14 * e), x1 = fw.x + s * wand.b * .97, n = 9; for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = mix(x0, x1, t), br = Math.abs(x1 - x0) / n, y0 = mix(B.u, wand.o, clamp(Math.sin(t * Math.PI) * .42 + .4 + .08 * (i % 2))), c = dunst(V.aus(PAL('#a8823f', '#8f6a34', '#c09a54')), x, y0, 1.3); V.tupf(x, (y0 + B.u) / 2, Math.PI / 2, B.u - y0, br * .8, c, { fein: .6, a: .85 }); V.tupf(x - br * .15, (y0 + B.u) / 2, Math.PI / 2, (B.u - y0) * .9, br * .24, dunst(V.aus(RAHM), x, y0, 1.4), { fein: .65, a: .9 }); } } // Orgelpfeifen
  const bog = (b, o) => { const p = [], rr = Math.min(b, (B.u - o) * .8); p.push([B.x - b, B.u + 8 * e]); for (let i = 0; i <= 24; i++) { const a = Math.PI * (1 + i / 24); p.push([B.x + Math.cos(a) * b, o + rr + Math.sin(a) * rr]); } p.push([B.x + b, B.u + 8 * e]); return p; };
  V.flaeche(bog(B.b + 15 * e, B.o - 12 * e), dunst(hex('#8a5c2e'), B.x, B.o, 1.5), { w: 0, fein: .4, offen: .1, licht: .95 }); V.flaeche(bog(B.b, B.o), hex('#f3dfae'), { w: 0, fein: .05, offen: 1, licht: .5 });
  const rr = Math.min(B.b, (B.u - B.o) * .8); for (let i = 0; i < 90; i++) { const a = Math.PI * (1 + i / 89), x = B.x + Math.cos(a) * (B.b + 8 * e), y = B.o + rr + Math.sin(a) * (rr + 7 * e); V.tupf(x, y, Math.atan2(Math.cos(a) * rr, -Math.sin(a) * B.b), 15 * e, 9 * e, V.aus(PAL('#f6e3b0', '#d9ae62', '#f0cf8a', '#a8773a')), { fein: .55, maske: [.12, 1, .15] }); }
  // Bühne: Podeste als dunkle, feuchte Schienen, auf denen das Licht liegt
  const ring = (r, y, n = 30) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, a = t * 1.62; p.push(R.hoch ? R.P(t * 9, y, r - .05 * 81 * t * t) : R.P(Math.sin(a) * r * 1.2, y, Math.cos(a) * r)); } return p; }, unten = [[w * 1.2, h * 1.1], [-w * .2, h * 1.1]];
  const stufen = R.hoch ? [[14.3, 2.7], [10.9, 1.45], [8, .55], [5.9, 0]] : [[14.6, 2.6], [11.5, 1.7], [9, .8], [7.1, 0]];
  stufen.forEach(([r, y], i) => { const p = ring(r, y).map(q => [q[0], q[1]]); V.flaeche([...p, ...unten], misch(hex('#4a3226'), hex('#8a6038'), i / 3), { w: .12, fein: .2, offen: .08, licht: .8 }); for (let j = 0; j < p.length - 1; j++) { const w0 = Math.atan2(p[j + 1][1] - p[j][1], p[j + 1][0] - p[j][0]), l = Math.hypot(p[j + 1][1] - p[j][1], p[j + 1][0] - p[j][0]), x = (p[j][0] + p[j + 1][0]) / 2, y1 = (p[j][1] + p[j + 1][1]) / 2; V.tupf(x, y1 + 6 * e, w0, l * 1.2, 11 * e, V.aus(PAL('#3a2620', '#4a3020', '#2e2224')), { fein: .5 }); V.tupf(x, y1 - 1.5 * e, w0, l * 1.1, 4 * e, V.aus(PAL('#f0cf8a', '#d9a552', '#f6e3b0')), { fein: .55, a: .4 + .6 * clamp(1 - Math.abs(x - S.x) / (w * .42)) }); } });
  for (let i = 0; i < 760; i++) { const x = z(-.02, 1.02) * w, y = mix(wand.u, h * .97, V.r() ** .9), a = Math.atan2(y - S.y, x - S.x), bahn = clamp(1 - Math.abs(x - S.x - (y - S.y) * .32) / (w * (R.hoch ? .3 : .17))) * V.r(); V.tupf(x, y, V.r() < .65 ? a : z(-.12, .2), 40 * e, 10 * e, misch(V.aus(PAL('#5d4028', '#6e4d30', '#4a3528', '#7f6040', '#585250', '#8a6a42')), V.aus(PAL('#f7e2ac', '#e8bf74', '#fbf0cf', '#d8a45a')), clamp(bahn * 1.2)), { fein: .15, a: .84 }); }
  // Der Fries mit den Namen
  const Q = R.fries; V.flaeche([[Q.x - 10 * e, Q.y - 5 * e], [Q.x + Q.b + 10 * e, Q.y - 5 * e], [Q.x + Q.b + 10 * e, Q.y + Q.h + 5 * e], [Q.x - 10 * e, Q.y + Q.h + 5 * e]], hex('#3d291c'), { w: 0, fein: .35, offen: 0, licht: 1 });
  for (let i = 0; i < 170; i++) V.tupf(z(Q.x, Q.x + Q.b), z(Q.y, Q.y + Q.h), z(-.08, .08), 34 * e, 9 * e, V.aus(PAL('#3f2a1d', '#4d3422', '#33231b', '#5a3e26')), { fein: .35, a: .8 }); for (const f of Q.felder) { const x0 = f.x - f.b / 2, x1 = f.x + f.b / 2, y0 = f.y - f.h / 2, y1 = f.y + f.h / 2; V.flaeche([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], hex('#2b1c17'), { w: 0, fein: .4, offen: 0, licht: 1 }); }
  for (const y of [Q.y - 5 * e, Q.y + Q.h + 5 * e]) for (let x = Q.x - 8 * e; x < Q.x + Q.b + 8 * e; x += 15 * e) V.tupf(x, y + z(-1, 1) * e, z(-.05, .05), 22 * e, 6 * e, V.aus(PAL('#e8c47c', '#c08f45', '#f4dfa8', '#8f6630')), { fein: .55 });
  // Rampe mit Messinggeländer, davor das dunkle Parkett
  const ry = R.lampen[0].y; V.flaeche([[0, ry - 6 * e], [w, ry - 6 * e], [w, h], [0, h]], hex('#231713'), { w: 0, fein: .3, offen: 0, licht: .8 }); for (let i = 0; i < 260; i++) V.tupf(z(0, w), z(ry, h), z(-.12, .12), 36 * e, 13 * e, V.aus(PAL('#2a1b16', '#38241a', '#1d1517', '#46301f')), { fein: .3 }); for (let i = 0; i < 100; i++) V.tupf(z(0, w), ry - 5 * e + z(-2, 3) * e, z(-.03, .03), 44 * e, 6 * e, V.aus(PAL('#c99648', '#8f6230', '#f0d08c', '#5f4024')), { fein: .5 });
  // Kronleuchter: nur noch Lichtknäuel
  R.leuchter = []; for (const [u, k, g] of R.hoch ? [[-.55, 1.5, 1], [.55, 1.5, 1], [-.62, 2.4, 1.6], [.62, 2.4, 1.6]] : [[-.55, 1.34, .8], [.55, 1.34, .8], [-.82, 2, 1.4], [.82, 2, 1.4]]) { const d = R.D(u, k), y = d[1] + (R.hoch ? 52 : 58) * e * g, gr = 27 * e * g; if (y < gr * .4 || d[0] < -gr || d[0] > w + gr) continue; R.leuchter.push([d[0], y, gr]);
    for (let i = 0; i < 30; i++) { const a = z(0, 6.283), q = gr * z(1, 2.1); V.tupf(d[0] + Math.cos(a) * q, y + Math.sin(a) * q * .8, a + 1.57, 24 * e * g, 10 * e * g, V.aus(PAL('#f5e2ae', '#edcb86')), { a: .3, fein: .1, maske: [.2, .8, .5] }); } for (let i = 0; i < 70; i++) { const a = z(0, 6.283), q = Math.sqrt(V.r()); V.tupf(d[0] + Math.cos(a) * gr * q, y + Math.sin(a) * gr * .62 * q + gr * .25 * (1 - q), z(1.1, 2), z(6, 14) * e * g, z(4, 7) * e * g, V.aus(PAL('#fffbe6', '#fff0c0', '#ffe39a', '#f6c873'), .06), { fein: .6, maske: [.05, .75, 1] }); } }
  V.schaerfe(y => (y < wand.u ? .82 : .30), .75); return V.fertig(true);
}

// ---------------------------------------------------------------- Aussichten: was im Dunst hinter dem Bogen auftaucht, je Komponist eine; im Schlussbild füllen sie die Leinwand
const LAND = {
  glass(V, R) { // Regen, Dampf und Geschwindigkeit: der Zug auf dem Viadukt
    const { w, h, horizont: y0, sonne: S, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930, x0 = fw.x + R.wand.b * .02, yk = y0 - 3 * e; himmel(V, R, [[0, '#8d98a0'], [.4, '#c5b88f'], [.8, '#e9d49a'], [1, '#d8b878']], y0);
    for (let i = 0; i < 2600; i++) { const x = z(0, w), y = z(0, y0 + 6 * e), n = clamp(1 - Math.hypot((x - S.x) * .8, (y - S.y) * 1.3) / (h * .34)), q = Math.sin(x / (130 * e) - y / (70 * e)) * .5 + .5; V.tupf(x, y, 1.05 + z(-.25, .25) * (1 + q), z(26, 74) * e, z(8, 18) * e, misch(V.aus(q > .55 ? PAL('#8f9ba2', '#a7adaa', '#7d8a94', '#b8b6a4') : PAL('#c9b27a', '#d9c48e', '#b59a62', '#a8916a')), V.aus(PAL('#fbf0cd', '#f7e2a8', '#fff8e4', '#f1d08a')), n ** .8), { a: .8 }); }
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#a08a5c'), { w: 0 }); for (let i = 0; i < 1900; i++) { const t = V.r() ** 1.25, g = .5 + t * 2; V.tupf(z(0, w), y0 + t * (h - y0), z(-.12, .12), z(18, 46) * e * g, z(4, 8) * e * g, V.aus(PAL('#a8935f', '#c4ae78', '#8d9a94', '#7f7a5e', '#d9c792', '#6f6a58')), { a: .82 }); }
    for (let i = 0; i < 7; i++) { const x = fw.x - R.wand.b * (.95 - i * .15), g = 1.15 - i * .11; for (let j = 0; j < 7; j++) { const a = Math.PI * (1 + j / 6); V.tupf(x + Math.cos(a) * 17 * e * g, y0 - 8 * e * g + Math.sin(a) * 19 * e * g, a + 1.57, 13 * e * g, 6 * e * g, V.aus(PAL('#d8caa2', '#c2b48e', '#b0a684')), { fein: .5, a: .85 }); } } V.tupf(fw.x - R.wand.b * .5, y0 - 31 * e, .02, R.wand.b * 1.05, 8 * e, hex('#c9bb94'), { fein: .5, a: .85 }); // alte Brücke links
    // Das Viadukt stürzt nach rechts unten aus dem Bild
    const zx = fw.x + (w - fw.x) * 1.15, zy = y0 + (h - y0) * .82, P = (t, q) => [mix(x0, zx, t) + q * mix(4, 150, t) * e, mix(yk, zy, t) + Math.abs(q) * mix(1, 34, t) * e]; V.flaeche([P(0, -1), P(1, -1), [zx, h * 1.2], [x0, y0 + 10 * e]], hex('#5b4630'), { w: .7, fein: .2 }); V.flaeche([P(0, -1), P(1, -1), P(1, 1), P(0, 1)], hex('#4a3828'), { w: .55, fein: .4 });
    for (let i = 0; i < 420; i++) { const t = V.r() ** .8, q = z(-1, 1), p = P(t, q), g = .4 + t * 2.6; V.tupf(...p, Math.atan2(zy - yk, zx - x0) + z(-.06, .06), z(16, 34) * e * g, z(3, 6) * e * g, V.aus(PAL('#4b3a2b', '#6a4e34', '#37291f', '#8a6a44', '#5b4a3c')), { fein: .4, a: .88 }); } for (const q of [-.42, .42]) for (let t = .02; t < 1; t += .012 + t * .03) { const p = P(t, q); V.tupf(...p, Math.atan2(zy - yk, zx - x0), 26 * e * (.4 + t * 2.5), 2.4 * e * (.6 + t * 1.6), V.aus(PAL('#e8d6a4', '#c9b27c')), { fein: .65, a: .8 }); }
    for (let i = 1; i < 6; i++) { const t = (i / 6) ** 1.4, p = P(t, -1), g = .5 + t * 3.4; for (let j = 0; j < 6; j++) V.tupf(p[0] - 6 * e * g + z(-7, 7) * e * g, p[1] + (18 + j * 7) * e * g, 1.57, 18 * e * g, 9 * e * g, V.aus(PAL('#2f241d', '#3d2f24', '#281f1c')), { fein: .4, a: .8 }); }
    // Die Lokomotive: Kessel, Schlot, Feuer, dahinter die Wagen im Dampf
    const t0 = R.zugNah ? .30 : .105, [lx, ly] = P(t0, 0), g = R.zugNah ? 1.55 : 1.5, zug = Math.atan2(zy - yk, zx - x0); for (let i = 26; i > 0; i--) { const t = t0 * (i / 27), p = P(t, 0), f = .25 + t / t0 * .9; V.tupf(p[0], p[1] - 13 * e * f, zug, 16 * e * f, 21 * e * f, misch(V.aus(PAL('#4b3a30', '#6a4c36', '#3a2c26')), hex('#d9c79a'), clamp(.75 - t / t0 * .8)), { fein: .55, a: .9 }); }
    V.tupf(lx, ly - 21 * e * g, 1.57, 32 * e * g, 27 * e * g, hex('#1d1614'), { fein: .7 }); V.tupf(lx + 2 * e, ly - 24 * e * g, 0, 25 * e * g, 24 * e * g, hex('#120e0e'), { fein: .75 }); V.tupf(lx + 1 * e, ly - 48 * e * g, 1.57, 28 * e * g, 13 * e * g, hex('#15100f'), { fein: .75 }); V.tupf(lx + 1 * e, ly - 62 * e * g, 0, 23 * e * g, 8 * e * g, hex('#1a1412'), { fein: .75 }); V.tupf(lx, ly - 3 * e * g, 0, 40 * e * g, 9 * e * g, hex('#241a16'), { fein: .7 });
    for (let i = 0; i < 26; i++) V.tupf(lx + z(-9, 9) * e * g, ly - 11 * e * g + z(-6, 6) * e * g, z(0, 3), 10 * e * g, 6 * e * g, V.aus(PAL('#f4702a', '#ffb347', '#e0461e', '#fff0b8')), { fein: .65 }); for (let i = 0; i < 30; i++) V.tupf(lx + z(-14, 20) * e * (1 + i / 12), ly + (6 + i * 3.4) * e, z(-.2, .2), 20 * e, 5 * e, V.aus(PAL('#e8853c', '#f3b765')), { a: .55, fein: .5 });
    for (let i = 0; i < 130; i++) { const t = V.r() ** .7, x = lx - t * R.wand.b * .75, y = ly - 66 * e * g - t * 26 * e + Math.sin(t * 9) * 10 * e + z(-16, 16) * e * (.5 + t * 1.6); V.tupf(x, y, z(-.7, .5), z(18, 40) * e, z(9, 20) * e, V.aus(PAL('#fffaf0', '#f6ecd2', '#ddd6c6', '#fff4d8')), { a: .75 - t * .35, fein: .25 }); }
    for (let i = 0; i < 260; i++) V.tupf(z(0, w), z(0, h), 1.08 + z(-.05, .05), z(50, 130) * e, z(1.6, 3.4) * e, V.aus(PAL('#f7edd0', '#cfc7b0', '#8f958f')), { a: .3 }); // Regen
  },
  vivaldi(V, R) { // Lagune am Morgen
    const { w, h, horizont: y0, sonne: S } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930; himmel(V, R, [[0, '#6c86a6'], [.45, '#9fb0bb'], [.8, '#d8bda8'], [1, '#e2a988']], y0);
    for (let i = 0; i < 1500; i++) { const y = y0 * V.r() ** .7, x = z(0, w), n = clamp(1 - Math.hypot(x - S.x, (y - S.y) * 1.3) / (h * .30)); V.tupf(x, y, z(-.28, .12), z(26, 60) * e, z(7, 14) * e, misch(V.aus(PAL('#7e97b2', '#9aaebc', '#b9b9bd', '#8c93b4', '#a7a3bd')), V.aus(PAL('#f0a27c', '#f4bf98', '#e88f72', '#f5d2ae')), n * .85), { a: .7 }); }
for (const [u, g, art] of [[-.62, 1, 'turm'], [-.42, .8, 'kuppel'], [-.8, .7, 'haus'], [.46, .9, 'kuppel'], [.3, .55, 'turm'], [.66, .8, 'haus'], [.9, 1.1, 'turm'], [-1.3, 1.3, 'kuppel'], [1.4, 1.2, 'kuppel'], [-1.75, 1, 'turm'], [1.9, 1, 'turm'], [-.25, .5, 'haus']]) { // Kuppeln und Türme im Dunst
      const x = R.fw.x + u * R.wand.b, H = 62 * e * g, c = () => V.aus(PAL('#8a94a4', '#9aa0a8', '#a89a90', '#7c8898')); if (art === 'turm') { V.tupf(x, y0 - H * .55, 1.571, H * 1.1, 9 * e * g, c(), { a: .72, fein: .5 }); V.tupf(x, y0 - H * 1.18, 1.571, H * .3, 5 * e * g, c(), { a: .7, fein: .5 }); } else if (art === 'kuppel') { V.tupf(x, y0 - H * .2, 0, 46 * e * g, H * .42, c(), { a: .66, fein: .45 }); for (let j = 0; j < 7; j++) { const a = Math.PI * (1 + j / 6); V.tupf(x + Math.cos(a) * 14 * e * g, y0 - H * .42 + Math.sin(a) * 18 * e * g, a + 1.57, 14 * e * g, 11 * e * g, c(), { a: .7, fein: .5 }); } V.tupf(x, y0 - H * .8, 1.571, 14 * e * g, 4 * e * g, c(), { a: .7, fein: .5 }); } else for (let j = 0; j < 3; j++) V.tupf(x + j * 17 * e * g, y0 - H * z(.12, .24), 0, 20 * e * g, H * z(.3, .5), c(), { a: .6, fein: .4 }); }
    for (let i = 0; i < 160; i++) V.tupf(z(0, w), y0 + z(-9, 3) * e, z(-.1, .1), 40 * e, 9 * e, V.aus(PAL('#6f86a0', '#8091aa', '#7a8fa2')), { a: .6 });
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#6d8d9a'), { w: 0 }); for (let i = 0; i < 2600; i++) { const t = V.r() ** 1.3, y = y0 + t * (h - y0), g = .45 + t * 2.2; V.tupf(z(0, w), y, z(-.1, .1), z(18, 44) * e * g, z(4, 7) * e * g, V.aus(PAL('#5b7f90', '#7f9ea6', '#4d6c86', '#93aab0', '#6a7fa0', '#a9b5b4'), .05), { a: .8 }); }
    for (let i = 0; i < 210; i++) { const t = V.r() ** 1.5, y = y0 + 5 * e + t * (h - y0) * .8, g = .5 + t * 1.9; V.tupf(S.x + z(-14, 14) * e * (.6 + t * 3), y, z(-.12, .12), z(12, 30) * e * g, z(3.4, 5.6) * e * g, V.aus(PAL('#f0703a', '#f59a5c', '#e85a30', '#f8b98a')), { fein: .5, a: clamp(1.25 - t * 1.3) }); }
    scheibe(V, S.x, S.y, 15 * e, PAL('#f2541f', '#f56a30', '#ee4a1c')); for (const [bx, by, g] of [[-.24, .13, 1], [-.42, .06, .62], [.62, .1, .8]]) { const x = R.fw.x + bx * R.wand.b, y = y0 + by * (R.wand.u - y0) * 2.2; V.tupf(x, y, 0, 46 * e * g, 8 * e * g, hex('#2c4458'), { fein: .7, bieg: .3 }); V.tupf(x - 6 * e * g, y - 10 * e * g, 1.5, 17 * e * g, 6 * e * g, hex('#2f4356'), { fein: .7 }); V.tupf(x + 12 * e * g, y - 8 * e * g, 1.2, 12 * e * g, 5 * e * g, hex('#34506a'), { fein: .7 }); V.tupf(x + 4 * e * g, y + 9 * e * g, 0, 40 * e * g, 5 * e * g, hex('#466478'), { a: .7, fein: .5 }); }
  },
  debussy(V, R) { // Seerosenteich mit Brücke
    const { w, h, horizont: y0 } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930, yw = mix(y0, R.wand.u, .1); himmel(V, R, [[0, '#7fb0c8'], [.5, '#a8cda8'], [1, '#c9d98a']], yw);
    for (let i = 0; i < 2600; i++) { const x = z(0, w), y = z(0, yw + 8 * e), t = y / yw, li = Math.sin(x / (70 * e) + Math.sin(y / (50 * e)) * 1.4) * .5 + .5; V.tupf(x, y, Math.PI / 2 + z(-.7, .7) + (x - R.fw.x) / w * .6, z(14, 34) * e, z(6, 12) * e, li * V.r() > .42 ? V.aus(PAL('#d9e58a', '#f0efab', '#b5d67a', '#fbe9a0', '#a6d4c4')) : V.aus(PAL('#4d8f56', '#2f6d58', '#6fae62', '#3a7d7a', '#86bd6c', '#28566a')), { a: .85, fein: .08 }); }
    for (let i = 0; i < 520; i++) { const x = z(0, w), l = z(50, 130) * e; V.tupf(x, z(0, yw * .7), Math.PI / 2 + z(-.12, .12), l, z(3, 6) * e, V.aus(PAL('#8fc06a', '#5e9c58', '#c6db7c', '#447f62')), { a: .75, bieg: z(-.2, .2), fein: .15 }); }
    V.flaeche([[0, yw], [w, yw], [w, h], [0, h]], hex('#4a7d74'), { w: Math.PI / 2 }); for (let i = 0; i < 2300; i++) { const t = V.r() ** 1.2, g = .5 + t * 2; V.tupf(z(0, w), yw + t * (h - yw), V.r() < .55 ? Math.PI / 2 + z(-.12, .12) : z(-.1, .1), z(16, 40) * e * g, z(5, 9) * e * g, V.aus(PAL('#3c7068', '#5d9a7c', '#7fb4a4', '#5a6fa8', '#8f86c0', '#2f5a6c', '#a7cba0')), { a: .8 }); }
    const by = mix(R.bogen.o, yw, .80), bb = R.bogen.b * 1.02; for (const [dy, d, c] of [[0, 9, PAL('#3f7f86', '#2f6a78', '#58989a')], [-17, 4.6, PAL('#7cc0b4', '#5aa6a6', '#a4d8c4')], [-29, 4, PAL('#a4d8c4', '#7cc0b4', '#d6efd0')]]) for (let i = 0; i <= 34; i++) { const t = i / 34 * 2 - 1; V.tupf(R.fw.x + t * bb, by + dy * e + t * t * 30 * e, Math.atan(t * .24), 26 * e, d * e, V.aus(c), { fein: .6 }); }
    for (let i = 0; i <= 13; i++) { const t = i / 13 * 2 - 1; V.tupf(R.fw.x + t * bb * .97, by - 14 * e + t * t * 30 * e, Math.PI / 2, 27 * e, 3.4 * e, V.aus(PAL('#8fd0c4', '#5aa6a6')), { fein: .65 }); }
    for (let i = 0; i < 170; i++) { const t = V.r() ** 1.25, y = yw + 12 * e + t * (h - yw) * .95, g = .5 + t * 2.6, x = z(0, w); for (let j = 0; j < 3; j++) V.tupf(x + z(-9, 9) * e * g, y + z(-2, 2) * e * g, 0, z(18, 30) * e * g, 5.5 * e * g, V.aus(PAL('#7fb56a', '#a9cf80', '#4f8f62', '#8cc4a0')), { fein: .4 }); if (V.r() < .62) for (let j = 0; j < 4; j++) V.tupf(x + z(-5, 5) * e * g, y - 4 * e * g + z(-3, 2) * e * g, z(-1, 1), 8 * e * g, 5.5 * e * g, V.aus(PAL('#ffd9e2', '#f48fb1', '#fff4ef', '#e8608e', '#fbe08a')), { fein: .65 }); }
    for (let i = 0; i < 300; i++) V.tupf(z(0, w), h * z(.86, 1), Math.PI / 2 + z(-.4, .4), 34 * e, 7 * e, V.aus(PAL('#e5482f', '#8f5bb5', '#f07850', '#4a8a4a', '#6d4aa8', '#7fb05a')), { fein: .3 });
  },
  chopin(V, R) { // Sternennacht am Fluss
    const { w, h, horizont: y0, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930; himmel(V, R, [[0, '#0d1440'], [.55, '#1c2f74'], [1, '#3a62a0']], y0);
    const mx = R.sonne.x, my = mix(R.bogen.o, y0, .42); for (let i = 0; i < 3400; i++) { const x = z(0, w), y = z(0, y0 + 4 * e), n = clamp(1 - Math.hypot((x - mx) * .7, y - my) / (h * .30)), wo = Math.sin(x / (120 * e) + y / (46 * e)) * .5 + .5; V.tupf(x, y, Math.sin(x / (190 * e) + 1.3) * .5 + Math.cos(y / (80 * e)) * .35 + z(-.2, .2), z(24, 60) * e, z(7, 14) * e, misch(V.aus(wo > .55 ? PAL('#27304e', '#333a52', '#1d2744') : PAL('#141a38', '#1c2550', '#101630')), V.aus(PAL('#e9e0b4', '#c4c6b2', '#9fa9b0')), n ** 1.6 * (.35 + .65 * V.r())), { a: .86 }); }
    for (let i = 0; i < 46; i++) V.tupf(z(0, w), y0 * z(.02, .8), z(0, 3), 4.5 * e, 3.6 * e, V.aus(PAL('#fff3c8', '#e8d59a')), { fein: .7, a: .8 }); scheibe(V, mx, my, 15 * e, PAL('#fffbe4', '#fff2c4', '#f7ecc4'));
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#16275e'), { w: 0 }); for (let i = 0; i < 2400; i++) { const t = V.r() ** 1.25, g = .5 + t * 2; V.tupf(z(0, w), y0 + t * (h - y0), z(-.09, .09), z(18, 44) * e * g, z(4, 7) * e * g, V.aus(PAL('#13204f', '#1f3c84', '#2b5596', '#0f1a40', '#3f74a8', '#274a8e')), { a: .85 }); }
    for (let i = 0; i < 260; i++) V.tupf(z(0, w), y0 + z(-8, 4) * e, z(-.12, .12), z(20, 50) * e, z(5, 11) * e, V.aus(PAL('#0f1838', '#1b2a56', '#22305a')), { fein: .3 });
    for (let i = 0; i < 260; i++) { const t = V.r() ** 1.4, g = .5 + t * 2.2; V.tupf(mx + z(-16, 16) * e * (.6 + t * 4), y0 + 3 * e + t * (h - y0) * .9, z(-.1, .1), z(12, 30) * e * g, z(3, 5) * e * g, V.aus(PAL('#fff3c4', '#f0d998', '#cfc7a2')), { fein: .5, a: clamp(1.1 - t) }); }
    const li = []; for (let i = 0; i < 7; i++) li.push(fw.x + (i - 3) / 3 * R.bogen.b * .95 + z(-10, 10) * e); for (let i = 0; i < 9; i++) li.push(z(0, w)); for (const x of li) { V.tupf(x, y0 - 3 * e, 0, 7 * e, 7 * e, hex('#ffe9a0'), { fein: .7 }); const l = z(.24, .5) * (h - y0); for (let y = y0 + 5 * e; y < y0 + l; y += 7 * e) { const t = (y - y0) / (h - y0); V.tupf(x + z(-3, 3) * e * (1 + t * 5), y, z(-.1, .1), z(10, 20) * e * (1 + t * 2.4), 4 * e * (1 + t * 1.2), V.aus(PAL('#ffcf4a', '#f7a83a', '#ffe38a', '#e08a34')), { fein: .5, a: 1 - t * .9 }); } }
  },
  beethoven(V, R) { // Brandung
    const { w, h, horizont: y0, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930; himmel(V, R, [[0, '#262f3c'], [.6, '#54616a'], [1, '#a79f86']], y0); const lx = fw.x - R.wand.b * .22, ly = mix(R.bogen.o, y0, .45);
    for (let i = 0; i < 2600; i++) { const x = z(0, w), y = z(0, y0), n = clamp(1 - Math.hypot((x - lx) * .8, (y - ly) * 1.5) / (h * .2)), b = Math.sin(x / (110 * e) - y / (60 * e)) * .5 + .5; V.tupf(x, y, -.5 + Math.sin(y / (70 * e) + x / (160 * e)) * .55 + z(-.15, .15), z(30, 74) * e, z(8, 16) * e, misch(V.aus(b > .5 ? PAL('#2c3742', '#3b4650', '#23303e', '#4a4a58') : PAL('#6d7a7e', '#5a6870', '#8a8a80', '#4d6068')), V.aus(PAL('#f2dfa4', '#e8c67c', '#f7ecc8', '#d8a868')), n ** .8), { a: .82 }); }
    for (let i = 0; i < 130; i++) V.tupf(lx + z(-.5, 1.4) * 150 * e, ly + z(0, 1) * (y0 - ly), 1.15 + z(-.05, .05), z(40, 100) * e, z(2, 5) * e, V.aus(PAL('#d8d0b0', '#8f9a98', '#eadcae')), { a: .3 });
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#23444a'), { w: 0 }); for (let r = 0; r < 15; r++) { const t = (r / 15) ** 1.5, y = y0 + t * (h - y0), g = .45 + t * 2.5, l = 210 * e * g, ph = r * 2.1; const wy = x => { const u = ((x / l + ph) % 1 + 1) % 1; return [y - Math.pow(Math.sin(u * Math.PI), 2.2) * 34 * e * g, u]; };
      for (let i = 0; i < 230; i++) { const x = z(-20, w + 20), [yy, u] = wy(x), ti = V.r(), wi = Math.atan2(wy(x + 6)[0] - wy(x - 6)[0], 12); V.tupf(x, yy + ti * 42 * e * g, wi * (1 - ti * .6), z(18, 40) * e * g, z(5, 9) * e * g, V.aus(ti < .3 && u > .35 && u < .8 ? PAL('#6fae9c', '#8cc7b0', '#4f9488') : PAL('#1f4048', '#2f5f62', '#173038', '#3d746e', '#28505c')), { a: .92 }); }
      for (let i = 0; i < 90; i++) { const x = z(-20, w + 20), [yy, u] = wy(x); if (u < .34 || u > .74) continue; const wi = Math.atan2(wy(x + 6)[0] - wy(x - 6)[0], 12); V.tupf(x, yy + z(-6, 5) * e * g, wi + z(-.4, .4), z(8, 20) * e * g, z(4, 7) * e * g, V.aus(PAL('#f2f4ea', '#dbe6de', '#ffffff', '#bcd4cc')), { fein: .45 }); } }
    const bx = fw.x + R.wand.b * .3, b0 = y0 + 6 * e; V.tupf(bx, b0, .14, 34 * e, 8 * e, hex('#1a1e28'), { fein: .7, bieg: .3 }); V.tupf(bx - 3 * e, b0 - 21 * e, 1.75, 36 * e, 2.6 * e, hex('#1a1e28'), { fein: .7 }); V.tupf(bx + 8 * e, b0 - 20 * e, 1.9, 26 * e, 11 * e, hex('#cbb98e'), { fein: .7 });
  },
  tschaikowski(V, R) { // Sonne über den Feldern
    const { w, h, horizont: y0, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930, sx = fw.x, sy = mix(R.bogen.o, y0, .5), max = Math.hypot(w / 2, h * .6); himmel(V, R, [[0, '#3f9fb8'], [.5, '#f0b84c'], [1, '#ffd45e']], y0);
    const RI = [PAL('#fffbe2', '#fff2b0', '#ffffff'), PAL('#ffe25e', '#fff08c', '#ffd23a'), PAL('#ffc12e', '#ffa62a', '#ffe06a'), PAL('#ff8a2a', '#ffb43c', '#f46a2c'), PAL('#f0603a', '#ffa648', '#e88a9a'), PAL('#e0a85a', '#ffc45a', '#d98a5a', '#b9a07a'), PAL('#8f9a9c', '#a8a08a', '#7f8a94', '#e0b068')];
    for (let i = 0; i < 4200; i++) { const a = z(0, 6.283), d = max * V.r() ** .75, x = sx + Math.cos(a) * d, y = sy + Math.sin(a) * d; if (y > y0 + 4 * e || x < -20 || x > w + 20 || y < -20) continue; const t = Math.pow(d / (h * .62), .62) * RI.length, p = RI[Math.min(RI.length - 1, Math.floor(t + z(-.6, .6) < 0 ? 0 : t + z(-.6, .6)))] || RI[6]; V.tupf(x, y, V.r() < .62 ? a : a + Math.PI / 2, z(18, 46) * e, z(6, 11) * e, V.aus(p, .04), { a: .92 }); }
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#d99a34'), { w: Math.PI / 2 }); for (let i = 0; i < 260; i++) V.tupf(z(0, w), y0 + z(-10, 5) * e, z(-.15, .15), z(20, 52) * e, z(5, 11) * e, V.aus(PAL('#4a64a8', '#6a58a0', '#3f86a0', '#7f8f4a')), { fein: .3 });
    for (let i = 0; i < 2900; i++) { const t = V.r() ** 1.2, x = z(0, w), y = y0 + t * (h - y0), g = .5 + t * 2, a = Math.atan2(y - sy, x - sx); V.tupf(x, y, a + z(-.25, .25), z(20, 44) * e * g, z(4, 8) * e * g, V.aus(Math.abs(x - sx) < (40 + t * 260) * e && V.r() < .55 ? PAL('#fff0a0', '#ffd75a', '#ffe98a') : V.r() < .24 ? PAL('#8a5aa0', '#c0503c', '#5a70b0') : PAL('#e8a02c', '#f6c044', '#d07c28', '#ffd35e', '#c98a30')), { a: .9 }); }
    scheibe(V, sx, sy, 24 * e, PAL('#fffbe6', '#fff6c4', '#ffffff'));
  },
  frei(V, R) { // Sonnenaufgang über dem Fluss, eine blaue Burg, sonst fast nichts: Platz für Eigenes
    const { w, h, horizont: y0, sonne: S, fw } = R, z = (a, b) => V.z(a, b), e = Math.sqrt(w * h) / 930; himmel(V, R, [[0, '#b9cbd6'], [.5, '#f3dfae'], [.85, '#f7e7bd'], [1, '#f0d59a']], y0);
    for (let i = 0; i < 2300; i++) { const x = z(0, w), y = y0 * V.r() ** .8, n = clamp(1 - Math.hypot((x - S.x) * .7, (y - S.y) * 1.2) / (h * .36)); V.tupf(x, y, z(-.3, .3) + (y / y0 - .5) * .5, z(26, 66) * e, z(8, 16) * e, misch(V.aus(y < y0 * .45 ? PAL('#a9c0d0', '#c3d2d6', '#dcdcc8', '#9fb4c8') : PAL('#f2dca6', '#ecd3a0', '#e6c7a4', '#cfd0c4')), V.aus(PAL('#fff6d2', '#ffe9a4', '#fffbe8')), n ** .7), { a: .72, fein: .06 }); }
    const bx = fw.x - R.wand.b * .30; for (let i = 0; i < 420; i++) { const u = z(-1, 1), hoehe = Math.max(0, 1 - Math.abs(u) ** 1.5) * 62 * e, t = V.r(); V.tupf(bx + u * R.wand.b * .74, y0 + 2 * e - hoehe * t, z(-.3, .3) - u * .5, z(16, 38) * e, z(6, 12) * e, V.aus(PAL('#6f93b8', '#86a5c4', '#5f7fa8', '#9db4c6', '#8a8fb0')), { a: .62, fein: .2 }); }
    for (const [dx, br, ho] of [[-.05, 26, 58], [.06, 17, 40], [-.15, 14, 32]]) for (let j = 0; j < 9; j++) V.tupf(bx + dx * R.wand.b + z(-1, 1) * br * .28 * e, y0 - 56 * e - ho * e * z(-.1, .9), Math.PI / 2, z(16, 30) * e, br * .5 * e, V.aus(PAL('#4f74a4', '#5f86b2', '#6b7fae')), { a: .72, fein: .5 });
    V.flaeche([[0, y0], [w, y0], [w, h], [0, h]], hex('#d9cfa8'), { w: 0 }); for (let i = 0; i < 2300; i++) { const t = V.r() ** 1.25, x = z(0, w), y = y0 + t * (h - y0), g = .5 + t * 2, sp = clamp(1 - Math.abs(x - bx) / (R.wand.b * .6)) * clamp(1 - t * 3.2); V.tupf(x, y, z(-.1, .1), z(20, 48) * e * g, z(4, 8) * e * g, misch(V.aus(PAL('#e8d9a8', '#f3e6bd', '#cfd0bc', '#b9c4c4', '#e0c08e', '#d8b98e')), V.aus(PAL('#7f9ec0', '#8fa8c4')), sp * .8), { a: .8, fein: .08 }); }
    for (let i = 0; i < 240; i++) { const t = V.r() ** 1.4, y = y0 + 4 * e + t * (h - y0) * .9, g = .5 + t * 2; V.tupf(S.x + z(-16, 16) * e * (.6 + t * 3.4), y, z(-.1, .1), z(14, 32) * e * g, z(3.4, 6) * e * g, V.aus(PAL('#fff3bf', '#ffe08a', '#fffbe6', '#f7c977')), { fein: .5, a: clamp(1.15 - t) }); }
    for (const s of [-1, 1]) for (let i = 0; i < 260; i++) { const t = V.r(), x = fw.x + s * (R.wand.b * (.55 + t * .4) + V.r() * w * .4), y = mix(y0 + 26 * e, h, t ** 1.3) + z(-10, 10) * e, g = .6 + t * 1.8; V.tupf(x, y, s * z(.0, .3), z(18, 40) * e * g, z(6, 11) * e * g, V.aus(PAL('#b07a48', '#8f6a4a', '#c99a5c', '#7a6a58', '#d8b070')), { a: .66, fein: .15 }); }
    const kx = fw.x + R.wand.b * .16, ky = y0 + 30 * e; V.tupf(kx, ky, 0, 24 * e, 11 * e, hex('#7a3c22'), { fein: .7 }); V.tupf(kx - 13 * e, ky - 4 * e, .3, 9 * e, 7 * e, hex('#6a3420'), { fein: .7 }); for (const d of [-8, -4, 5, 9]) V.tupf(kx + d * e, ky + 9 * e, 1.57, 11 * e, 2.6 * e, hex('#5a2e1e'), { fein: .7 }); V.tupf(kx, ky + 19 * e, 0, 24 * e, 5 * e, hex('#a8795a'), { a: .5, fein: .4 }); // eine Kuh am Ufer
    scheibe(V, S.x, S.y, 17 * e, PAL('#fffdf0', '#fff4c4', '#ffeaa0'));
  },
};
function himmel(V, R, st, y0) { const g = V.f.createLinearGradient(0, 0, 0, y0 * V.k); for (const [p, c] of st) g.addColorStop(p, c); V.flaeche([[0, 0], [R.w, 0], [R.w, y0 + 2], [0, y0 + 2]], g, { w: 0 }); }
function scheibe(V, x, y, r, pal) { for (let i = 0; i < 46; i++) { const a = V.z(0, 6.283), d = Math.sqrt(V.r()) * r * .82; V.tupf(x + Math.cos(a) * d, y + Math.sin(a) * d, a + Math.PI / 2, r * .7, r * .42, V.aus(pal, .03), { fein: .6 }); } }
// Turners Palette über jede Aussicht: Umbra, Ocker, Rahmgelb, ein Rest Schieferblau, und um die Lichtquelle löst sich alles auf
const DUNST = { vivaldi: [.22, .42, .34], beethoven: [.4, .34, .30], chopin: [.42, .42, .16], tschaikowski: [.40, .62, .42], debussy: [.30, .5, .36], glass: [.04, .16, .22], frei: [.14, .30, .40] };
function turner(V, R, id) {
  const [ramp, satt, licht] = DUNST[id], { W, H } = V, b = V.f.getImageData(0, 0, W, H), d = b.data, S = R.sonne, k = V.k, U = [30, 22, 24], O = [158, 120, 72], L = [250, 236, 198], M = [112, 122, 132], sx = S.x * k, sy = S.y * k, r = H * .52;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const g = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255, kalt = clamp((d[i + 2] - d[i]) / 130) * .75, q = Math.hypot((x - sx) * .8, y - sy) / r + Math.sin(x * .031 + y * .017) * .05 + Math.sin(y * .043 - x * .011) * .05, n = clamp(1 - q) ** 1.5 * licht;
    for (let c = 0; c < 3; c++) { const m = O[c] + (M[c] - O[c]) * kalt, z = g < .45 ? U[c] + (m - U[c]) * g / .45 : m + (L[c] - m) * (g - .45) / .55, grau = g * 255; let v = grau + (d[i + c] - grau) * (1 - satt * .55); v += (z - v) * (ramp + .22); d[i + c] = v + (L[c] - v) * n; }
  }
  V.f.putImageData(b, 0, 0); const e = Math.sqrt(R.w * R.h) / 930, z = (a, c) => V.z(a, c); // Schwaden, die quer durchs Bild ziehen
  for (let i = 0; i < 420; i++) { const x = z(-.05, 1.05) * R.w, y = R.horizont + z(-1, 1) * z(0, .3) * R.h, n = clamp(1 - Math.hypot((x - S.x) * .6, y - S.y) / (R.h * .6)); V.f.globalAlpha = 1; V.tupf(x, y, z(-.35, .15), z(50, 120) * e, z(12, 30) * e, V.aus(n > .5 ? PAL('#fbeecb', '#f6e2b0', '#fff6dd') : PAL('#d8cba6', '#c2bda9', '#a9aeac', '#e6d6aa')), { a: (.07 + .16 * n) * (id === 'glass' ? .5 : 1), fein: .08 }); }
}
export function maleLandschaft(id, R) { const V = new Vorlage(R, 97 + id.length * 13); LAND[id](V, R); turner(V, R, id); V.schaerfe(() => .75, 1.1); return V.fertig(false); }
