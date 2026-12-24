// Spuren: jeder Ton wird zu Farbe. Striche lösen sich von den Instrumenten, treiben durch den Saal und fließen in die Landschaft.

import { SEC } from './score.js';
import { hex, misch } from './saal.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = a => (Math.random() * 2 - 1) * a;
export const GOLD = hex('#ffcf4d'), SILBER = hex('#cfe4ff'), WEISS = [1, .98, .88];

export class Spuren {
  constructor(L, raum, max = 760) { this.L = L; this.raum = raum; this.max = max; this.p = []; this.klang = []; this.takt = 0; }
  stroemung(x, y, t) { const R = this.raum, k = 6.2 / Math.min(R.w, R.h * 1.4), a = x * k + t * .13, b = y * k - t * .1; return [Math.cos(b * 1.3 + Math.sin(a * .7)) * .8 + Math.sin(a * .5 + b * 1.1 + t * .2) * .6, -Math.sin(a * 1.1 + t * .15) * .7 - Math.cos(a * .6 + b * .8) * .5]; }
  strich(o) { if (this.p.length >= this.max) { let w = 0, r = 9; for (let i = 0; i < 12; i++) { const j = Math.floor(Math.random() * this.p.length), q = this.p[j], z = (q.gold ? 1 : 0) + 1 - q.a / q.l; if (z < r) { r = z; w = j; } } this.p[w] = o; } else this.p.push(o); return o; }
  // Ein Ton erklingt
  ton(e, ort, jetzt) {
    const s = SEC[e.id]; if (!s) return; const F = hex(s.farbe), hoch = clamp((e.m - 36) / 60), e0 = Math.sqrt(this.raum.w * this.raum.h) / 930, gold = e.r === 1, silber = e.r === 2; const n = gold ? 3 : silber ? 2 : Math.max(1, Math.round(e.v * 2 + Math.random())); for (let i = 0; i < n; i++) this._los(e, ort, F, hoch, e0, gold, silber, 1);
    if (e.bis - jetzt > .5) this.klang.push({ e, ort, F, hoch, e0, gold, silber, n: jetzt + .18 });
  }
  _los(e, ort, F, hoch, e0, gold, silber, kraft) {
    const f = gold ? misch(GOLD, Math.random() < .35 ? WEISS : hex('#ff9f2e'), Math.random() * .6) : silber ? misch(SILBER, hex('#8fb4ff'), Math.random() * .6) : misch(F, Math.random() < .5 ? misch(F, [1, 1, .9], .7) : misch(F, [.2, .1, .5], .5), Math.random() * .7), v = (46 + 70 * hoch) * e0 * kraft;
    this.strich({ x: ort[0] + rnd(ort[2] * .28), y: ort[1] + rnd(ort[2] * .12), vx: rnd(.5) * v, vy: -v * (.7 + Math.random() * .6), a: 0, l: (gold ? 4.6 : 2.6 + (1 - hoch) * 1.6) * (.75 + Math.random() * .5), f, b: (gold ? 6.6 : 8.6 - 4.6 * hoch) * e0 * (.75 + Math.random() * .5), len: (gold ? 27 : 21) * e0 * (.7 + Math.random() * .6), s: Math.random(), gold, m: hoch, w: null });
  }
  funke(x, y, f, g = 1, l = 1.2, v = 40) { const e0 = Math.sqrt(this.raum.w * this.raum.h) / 930, a = Math.random() * 6.283; this.strich({ x, y, vx: Math.cos(a) * v * e0, vy: Math.sin(a) * v * e0, a: 0, l: l * (.6 + Math.random() * .8), f, b: 5 * g * e0, len: 15 * g * e0, s: Math.random(), frei: 1, m: .5, w: null }); }
  male(t, dt, laut) {
    const R = this.raum, L = this.L, B = R.bogen, zx = B.x, zy = (B.o * .45 + R.horizont * .55); this.klang = this.klang.filter(k => k.e.bis > t); for (const k of this.klang) if (t >= k.n) { k.n = t + (k.gold ? .11 : .26 + Math.random() * .3); this._los(k.e, k.ort, k.F, k.hoch, k.e0, k.gold, k.silber, .8); }
    const q = this.p; for (let i = q.length - 1; i >= 0; i--) {
      const p = q[i]; p.a += dt; if (p.a >= p.l) { q[i] = q[q.length - 1]; q.pop(); continue; }
      const [sx, sy] = this.stroemung(p.x, p.y, t), z = p.a / p.l, k = R.h * .23 * (.6 + laut * 1.3); let ax = sx * k, ay = sy * k; if (!p.frei) { const dx = zx - p.x, dy = zy - (p.m - .5) * R.h * .16 - p.y, d = Math.hypot(dx, dy) + 1, zug = R.h * .25 * clamp(.2 + z * 1.4), u = p.x / R.w, dreh = p.gold ? .15 : .55 * clamp(1 - d / (R.h * .5)); ax += dx / d * zug - dy / d * zug * dreh; ay += dy / d * zug + dx / d * zug * dreh - R.h * .08 * (1 - z); ax += R.h * .55 * (clamp(.18 - u, 0, .18) - clamp(u - .82, 0, .18)) / .18; }
      if (p.g) { p.vy += p.g * dt; ax = ay = 0; } const br = p.g ? 1 : Math.exp(-dt * 1.5); p.vx = p.vx * br + ax * (1 - br) * 1.0; p.vy = p.vy * br + ay * (1 - br); p.x += p.vx * dt; p.y += p.vy * dt; const v = Math.hypot(p.vx, p.vy), wi = Math.atan2(p.vy, p.vx), bg = p.w == null ? 0 : Math.max(-.8, Math.min(.8, (Math.atan2(Math.sin(wi - p.w), Math.cos(wi - p.w))) * 9)); p.w = p.w == null ? wi : p.w + Math.atan2(Math.sin(wi - p.w), Math.cos(wi - p.w)) * .25;
      const ein = Math.min(1, p.a / .16), au = 1 - clamp((z - .68) / .32), br2 = p.b * Math.sqrt(au) * (.4 + .6 * ein); L.strich(p.x, p.y, wi, p.len * (.35 + .65 * ein) * (.7 + v / (R.h * .32)), br2, bg, p.s, .95, p.f[0], p.f[1], p.f[2], .94);
    }
  }
  // Das wandernde Licht der Melodie (gold) oder der Gegenstimme (silber): kurze Striche im Kreis, wie ein gemalter Stern
  licht(x, y, t, stark, silber = false, gross = 1) {
    const L = this.L, e = Math.max(.62, Math.sqrt(this.raum.w * this.raum.h) / 930) * gross, r0 = (15 + stark * 7) * e, F = silber ? SILBER : GOLD, H = silber ? [1, 1, 1] : [1, 1, .86], T = silber ? hex('#6f9cf0') : hex('#ff9a2a');
    for (let ring = 2; ring >= 0; ring--) { const n = [9, 13, 16][ring], r = r0 * [.42, 1, 1.75][ring] * (1 + .06 * Math.sin(t * 3 + ring)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + t * [.9, -.5, .32][ring] + Math.sin(i * 7.3) * .2, w = a + (ring === 2 ? 0 : 1.57), c = misch([H, F, T][ring], WEISS, (i * 37 % 10) / 10 * .4), l = [11, 14, 12][ring] * e * (1 + stark * .5); L.strich(x + Math.cos(a) * r, y + Math.sin(a) * r, w, l, [8, 6.4, 4.2][ring] * e, ring === 1 ? .7 : 0, (i * .137 + ring * .31) % 1, 1, ...c, ring === 2 ? .82 : .97); } }
    for (let i = 0; i < 5; i++) L.strich(x + Math.sin(i * 2.4) * 3.5 * e, y + Math.cos(i * 2.4) * 3.5 * e, i * 1.3 + t, 13 * e, 8 * e, .2, i * .19, 1, ...H, 1);
  }
  // Umriss einer Gruppe als Kranz aus Strichen
  kranz(g, f, t, a = 1, voll = 1) { const L = this.L, rx = g.rx * 1.04, ry = g.ry * 1.06, n = Math.round(12 + (rx + ry) / 14), e = Math.sqrt(this.raum.w * this.raum.h) / 930; for (let i = 0; i < n * voll; i++) { const w = i / n * 6.283 - 1.571, q = 1 + .03 * Math.sin(i * 5.1 + t * 2), x = g.x + Math.cos(w) * rx * q, y = g.y + Math.sin(w) * ry * q; L.strich(x, y, Math.atan2(Math.cos(w) * ry, -Math.sin(w) * rx), Math.hypot(Math.sin(w) * rx, Math.cos(w) * ry) * 6.283 / n * .82, 4.6 * e, .35, (i * .173) % 1, 1, ...misch(f, WEISS, .25 + .25 * Math.sin(i * 3.7)), a); } }
  // Feiner Lichtkranz um die Gruppe, die ein Licht trägt: am Licht hell, rundherum verklingend
  saum(g, ort, silber, t, a = 1, weite = 1.1) {
    const L = this.L, F = silber ? SILBER : GOLD, T = silber ? hex('#7ea4f4') : hex('#ff9326'), rx = g.rx * weite, ry = g.ry * weite, e = Math.max(.62, Math.sqrt(this.raum.w * this.raum.h) / 930), n = Math.max(14, Math.round((rx + ry) / (8.5 * e))), w0 = Math.atan2((ort[1] - g.y) / ry, (ort[0] - g.x) / rx);
    for (let i = 0; i < n; i++) { const w = i / n * 6.283 + t * .11, h = (.5 + .5 * Math.cos(w - w0)) ** 1.6, q = 1 + .025 * Math.sin(i * 4.3 + t * 1.7), l = Math.hypot(Math.sin(w) * rx, Math.cos(w) * ry) * 6.283 / n * (.55 + .3 * h); L.strich(g.x + Math.cos(w) * rx * q, g.y + Math.sin(w) * ry * q, Math.atan2(Math.cos(w) * ry, -Math.sin(w) * rx), l, (3.3 + 2.5 * h) * e, .3, (i * .211) % 1, 1, ...misch(T, misch(F, WEISS, .35), Math.min(1, .35 + h)), a * (.62 + .36 * h)); }
  }
}
