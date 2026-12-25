// Spuren: jeder Ton wird zu Farbe. Striche lösen sich von den Instrumenten und steigen wie warme Luft: tiefe Töne nur ein Stück, hohe weit hinauf.
// Oben sammeln sie sich zum Licht im Bogen hin. So steht über dem Orchester immer ein Bild davon, was gerade klingt.

import { SEC } from './besetzung.js';
import { hex, misch } from './saal.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = a => (Math.random() * 2 - 1) * a;
export const GOLD = hex('#ffcf4d'), SILBER = hex('#cfe4ff'), WEISS = [1, .98, .88];

export class Spuren {
  constructor(L, raum, max = 760) { this.L = L; this.raum = raum; this.max = max; this.p = []; this.klang = []; this.takt = 0; }
  stroemung(x, y, t) { const R = this.raum, k = 6.2 / Math.min(R.w, R.h * 1.4), a = x * k + t * .13, b = y * k - t * .1; return [Math.cos(b * 1.3 + Math.sin(a * .7)) * .8 + Math.sin(a * .5 + b * 1.1 + t * .2) * .6, -Math.sin(a * 1.1 + t * .15) * .7 - Math.cos(a * .6 + b * .8) * .5]; }
  strich(o) { if (this.p.length >= this.max) { let w = 0, r = 9; for (let i = 0; i < 12; i++) { const j = Math.floor(Math.random() * this.p.length), q = this.p[j], z = (q.gold ? 1 : 0) + 1 - q.a / q.l; if (z < r) { r = z; w = j; } } this.p[w] = o; } else this.p.push(o); return o; }
  // Ein Ton erklingt
  ton(e, ort, jetzt) {
    const s = SEC[e.id]; if (!s) return; const F = hex(s.farbe), hoch = clamp((e.m - 36) / 60), e0 = Math.sqrt(this.raum.w * this.raum.h) / 930, gold = e.r === 1, silber = e.r === 2; const n = gold ? 3 : silber ? 2 : Math.max(1, Math.round(e.v * 2 + Math.random())); // Bei schnellen Läufen wird es weniger je Ton, sonst steht da eine Wolke statt einer Bewegung
    const D = (this.dicht ||= {})[e.id] ||= { t: jetzt, n: 0 }; D.n = D.n * Math.exp(-Math.max(0, jetzt - D.t) / .8) + 1; D.t = jetzt; const p = Math.min(1, 4 / D.n); for (let i = 0; i < n; i++) if (p > .99 || Math.random() < p) this._los(e, ort, F, hoch, e0, gold, silber, 1);
    if (e.bis - jetzt > .5) this.klang.push({ e, ort, F, hoch, e0, gold, silber, n: jetzt + .18 });
  }
  _los(e, ort, F, hoch, e0, gold, silber, kraft) {
    const f = gold ? misch(GOLD, Math.random() < .35 ? WEISS : hex('#ff9f2e'), Math.random() * .6) : silber ? misch(SILBER, hex('#8fb4ff'), Math.random() * .6) : misch(misch(F, [.80, .62, .36], .56), Math.random() < .55 ? [1, .95, .8] : [.36, .24, .2], Math.random() * .6), v = (46 + 70 * hoch) * e0 * kraft;
    this.strich({ x: ort[0] + rnd(ort[2] * .28), y: ort[1] + rnd(ort[2] * .12), vx: rnd(.32) * v, vy: -v * (.7 + Math.random() * .6), y0: ort[1], st: Math.random(), a: 0, l: (gold ? 4.6 : 2.6 + (1 - hoch) * 1.6) * (.75 + Math.random() * .5), f, b: (gold ? 5.5 : 7 - 3.7 * hoch) * e0 * (.75 + Math.random() * .5), len: (gold ? 25 : 18.5) * e0 * (.7 + Math.random() * .6), s: Math.random(), gold, m: hoch, w: null });
  }
  funke(x, y, f, g = 1, l = 1.2, v = 40) { const e0 = Math.sqrt(this.raum.w * this.raum.h) / 930, a = Math.random() * 6.283; this.strich({ x, y, vx: Math.cos(a) * v * e0, vy: Math.sin(a) * v * e0, a: 0, l: l * (.6 + Math.random() * .8), f, b: 5 * g * e0, len: 15 * g * e0, s: Math.random(), frei: 1, m: .5, w: null }); }
  male(t, dt, laut, wind = .3) {
    const R = this.raum, L = this.L, B = R.bogen, zx = B.x; this.klang = this.klang.filter(k => k.e.bis > t); for (const k of this.klang) if (t >= k.n) { k.n = t + (k.gold ? .11 : .26 + Math.random() * .3); this._los(k.e, k.ort, k.F, k.hoch, k.e0, k.gold, k.silber, .8); }
    const q = this.p; for (let i = q.length - 1; i >= 0; i--) {
      const p = q[i]; p.a += dt; if (p.a >= p.l) { q[i] = q[q.length - 1]; q.pop(); continue; }
      const [sx] = this.stroemung(p.x, p.y, t), z = p.a / p.l, auf = .75 + laut * .9; let ax, ay;
      if (p.frei) { ax = sx * R.h * .1; ay = -R.h * (.05 + .1 * z); }
      else { // die Tonhöhe sagt, wie hoch es geht: von knapp über den Köpfen bis unter den Bogen. Nachbarn wiegen sich im selben Luftzug
        const unten = p.y0 - R.h * .09, oben = Math.min(unten - R.h * .12, B.o + R.h * .05), ziel = unten + (oben - unten) * clamp(p.m * 1.15 + (p.st - .5) * .16), rest = p.y - ziel, u = p.x / R.w; ay = -Math.max(R.h * .028, Math.min(R.h * .30, rest * 1.25)) * auf; ax = Math.sin(p.y / R.h * 9 + t * .55 + p.x / R.w * 2.2) * R.h * (.030 + .075 * wind) + sx * R.h * .03 + (zx - p.x) * (.05 + .42 * z * z) * (p.gold ? .8 : 1); ax += R.h * .4 * (clamp(.12 - u, 0, .12) - clamp(u - .88, 0, .12)) / .12;
      }
      if (p.g) { p.vy += p.g * dt; ax = ay = 0; } const br = p.g ? 1 : Math.exp(-dt * 1.5); p.vx = p.vx * br + ax * (1 - br) * 1.0; p.vy = p.vy * br + ay * (1 - br); if (!p.frei && !p.g && p.vy > -R.h * .012) p.vy = -R.h * .012; p.x += p.vx * dt; p.y += p.vy * dt; const v = Math.hypot(p.vx, p.vy), wi = Math.atan2(p.vy, p.vx), bg = p.w == null ? 0 : Math.max(-.8, Math.min(.8, (Math.atan2(Math.sin(wi - p.w), Math.cos(wi - p.w))) * 9)); p.w = p.w == null ? wi : p.w + Math.atan2(Math.sin(wi - p.w), Math.cos(wi - p.w)) * .25;
      const ein = Math.min(1, p.a / .16), au = 1 - clamp((z - .68) / .32), br2 = p.b * Math.sqrt(au) * (.4 + .6 * ein); L.strich(p.x, p.y, wi, p.len * (.35 + .65 * ein) * (.7 + v / (R.h * .32)), br2, bg, p.s, .95, p.f[0], p.f[1], p.f[2], p.g ? .94 : p.gold ? .84 : .74);
    }
  }
  // Umriss einer Gruppe als Kranz aus Strichen
  kranz(g, f, t, a = 1, voll = 1) { if (g.teile) { for (const q of g.teile) this.kranz({ ...q, teile: null }, f, t, a, voll); return; } const L = this.L, rx = g.rx * 1.04, ry = g.ry * 1.06, n = Math.round(12 + (rx + ry) / 14), e = Math.sqrt(this.raum.w * this.raum.h) / 930; for (let i = 0; i < n * voll; i++) { const w = i / n * 6.283 - 1.571, q = 1 + .03 * Math.sin(i * 5.1 + t * 2), x = g.x + Math.cos(w) * rx * q, y = g.y + Math.sin(w) * ry * q; L.strich(x, y, Math.atan2(Math.cos(w) * ry, -Math.sin(w) * rx), Math.hypot(Math.sin(w) * rx, Math.cos(w) * ry) * 6.283 / n * .82, 4.6 * e, .35, (i * .173) % 1, 1, ...misch(f, WEISS, .25 + .25 * Math.sin(i * 3.7)), a); } }
  // Regen und Funken quer durchs Bild, auf derselben Schräge wie im Motiv
  regen(uhr, wind, hell, glut) {
    const L = this.L, { w, h } = this.raum, e = Math.sqrt(w * h) / 930, n = Math.round(110 * wind * wind); for (let i = 0; i < n; i++) { const q = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1, r = Math.abs(Math.sin(i * 12.9898) * 24634.6345) % 1, u = (uhr * (.55 + .8 * wind) * (.7 + .6 * r) + q * 7) % 1, y = -h * .1 + u * h * 1.05, x = ((r * 1.7 + Math.floor(uhr * (.55 + .8 * wind) * (.7 + .6 * r) + q * 7) * .37) % 1) * w * 1.5 - w * .45 + u * h * .56, a = Math.sin(u * Math.PI) * (.16 + .3 * r) * (.4 + .6 * wind); L.strich(x, y, 1.08, (34 + 60 * r) * e * (.7 + .6 * wind), (1.3 + 1.3 * q) * e, .02, q, .8, ...misch([.60, .62, .64], [1, .96, .84], clamp(hell * .8 + q * .4)), a); }
    const m = Math.round(26 * glut * glut); for (let i = 0; i < m; i++) { const q = Math.abs(Math.sin(i * 41.7) * 9471.3) % 1, u = (uhr * (.10 + .08 * q) + q * 5) % 1, x = this.raum.feuer[0] + (q - .5) * w * .5 + Math.sin(u * 7 + i) * 30 * e + u * wind * 140 * e, y = this.raum.feuer[1] - u * h * .34; L.strich(x, y, -1 + Math.sin(uhr * 2 + i), 7 * e, 3.2 * e, 0, q, 1, ...misch([1, .36, .08], [1, .86, .5], 1 - u), Math.sin(u * Math.PI) * .9); }
  }
}
