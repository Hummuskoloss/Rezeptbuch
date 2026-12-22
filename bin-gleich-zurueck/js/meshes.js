'use strict';
// Every model is built from a few round and boxy parts. No files to load.
// A vertex carries position, normal and colour; the fourth colour value is the material:
// 0 to 1 = matte to glossy, above 1 = glows by itself.
const Meshes = (() => {
  class Shape {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
    point(p, n, c, m) { this.pos.push(...p); this.nor.push(...n); this.col.push(c[0], c[1], c[2], m); return this.pos.length / 3 - 1; }
    add(other) {
      const base = this.pos.length / 3;
      for (const k of ['pos', 'nor', 'col']) for (const v of other[k]) this[k].push(v);
      for (const i of other.idx) this.idx.push(i + base);
      return this;
    }
    each(fp, fn = fp) {
      for (let i = 0; i < this.pos.length; i += 3) {
        const p = fp(this.pos.slice(i, i + 3), i / 3), n = fn(this.nor.slice(i, i + 3), i / 3);
        for (let k = 0; k < 3; k++) { this.pos[i + k] = p[k]; this.nor[i + k] = n[k]; }
      }
      return this;
    }
    move(x, y, z) { return this.each(p => [p[0] + x, p[1] + y, p[2] + z], n => n); }
    scale(x, y = x, z = x) { return this.each(p => [p[0] * x, p[1] * y, p[2] * z], n => norm([n[0] / x, n[1] / y, n[2] / z])); }
    turn(axis, angle) {
      const c = Math.cos(angle), s = Math.sin(angle), [a, b] = [[1, 2], [2, 0], [0, 1]][axis];
      return this.each(p => { const q = p.slice(); q[a] = p[a] * c - p[b] * s; q[b] = p[a] * s + p[b] * c; return q; });
    }
    paint(f) { for (let i = 0; i < this.pos.length / 3; i++) { const c = f(this.pos.slice(i * 3, i * 3 + 3), this.col.slice(i * 4, i * 4 + 4), this.nor.slice(i * 3, i * 3 + 3)); if (c) for (let k = 0; k < c.length; k++) this.col[i * 4 + k] = c[k]; } return this; }
    // Work the normals out again from the surface, shared between corners at the same place.
    round() {
      const at = new Map(), key = i => [0, 1, 2].map(k => Math.round(this.pos[i * 3 + k] * 500)).join();
      for (let i = 0; i < this.idx.length; i += 3) {
        const t = [0, 1, 2].map(k => this.idx[i + k]), p = t.map(j => this.pos.slice(j * 3, j * 3 + 3));
        const n = cross(p[1].map((v, k) => v - p[0][k]), p[2].map((v, k) => v - p[0][k]));
        for (const j of t) { const k = key(j), m = at.get(k) || [0, 0, 0]; at.set(k, m.map((v, q) => v + n[q])); }
      }
      for (let i = 0; i < this.pos.length / 3; i++) { const n = norm(at.get(key(i)) || [0, 1, 0]); for (let k = 0; k < 3; k++) this.nor[i * 3 + k] = n[k]; }
      return this;
    }
    // Give every triangle its own corners and one flat normal.
    flat() {
      const s = new Shape();
      for (let i = 0; i < this.idx.length; i += 3) {
        const t = [0, 1, 2].map(k => this.idx[i + k]), p = t.map(j => this.pos.slice(j * 3, j * 3 + 3));
        const n = norm(cross(p[1].map((v, k) => v - p[0][k]), p[2].map((v, k) => v - p[0][k])));
        const c = [0, 1, 2, 3].map(k => (this.col[t[0] * 4 + k] + this.col[t[1] * 4 + k] + this.col[t[2] * 4 + k]) / 3);
        s.idx.push(...p.map(q => s.point(q, n, c, c[3])));
      }
      return s;
    }
  }

  // Turned on a lathe around x. Profile rows: [x, radius, colour, material]. A row given twice makes a hard edge.
  function lathe(rows, seg = 22, wave = null) {
    const s = new Shape();
    for (let i = 0; i < rows.length; i++) {
      const at = k => rows[clamp(k, 0, rows.length - 1)];
      const same = (a, b) => a[0] === b[0] && a[1] === b[1];
      const p = same(at(i - 1), at(i)) ? at(i) : at(i - 1), q = same(at(i), at(i + 1)) ? at(i) : at(i + 1);
      const dx = q[0] - p[0], dr = q[1] - p[1], l = Math.hypot(dx, dr) || 1;
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * TAU, c = Math.cos(a), n = Math.sin(a), r = rows[i][1] * (wave ? wave(a, i) : 1);
        s.point([rows[i][0], r * c, r * n], [-dr / l, dx / l * c, dx / l * n], rows[i][2], rows[i][3] || 0);
      }
      if (i && !same(at(i - 1), at(i))) for (let j = 0; j < seg; j++) { const a = (i - 1) * (seg + 1) + j, b = a + seg + 1; s.idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    return s;
  }

  // Box with rounded edges of width b.
  function box(w, h, d, b, color, mat = 0, n = 5) {
    const s = new Shape(), half = [w / 2, h / 2, d / 2];
    for (let f = 0; f < 6; f++) {
      const ax = f >> 1, sg = f & 1 ? -1 : 1, u = (ax + 1) % 3, v = (ax + 2) % 3, base = s.pos.length / 3;
      const steps = k => { const e = half[k] - b; return n < 2 ? [-half[k], half[k]] : [-half[k], -e - b * .4, -e, e, e + b * .4, half[k]]; };
      const us = steps(u), vs = steps(v);
      for (const y of vs) for (const x of us) {
        const c = [0, 0, 0]; c[ax] = sg * half[ax]; c[u] = x; c[v] = y;
        const core = c.map((q, k) => clamp(q, -half[k] + b, half[k] - b)), dir = norm(c.map((q, k) => q - core[k]));
        s.point(core.map((q, k) => q + dir[k] * b), dir, color, mat);
      }
      const m = us.length;
      for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < m - 1; i++) {
        const a = base + j * m + i;
        s.idx.push(...(sg > 0 ? [a, a + 1, a + m, a + m, a + 1, a + m + 1] : [a, a + m, a + 1, a + 1, a + m, a + m + 1]));
      }
    }
    return s;
  }

  function ball(level, color, mat = 0) {
    const t = (1 + Math.sqrt(5)) / 2, s = new Shape();
    let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let k = 0; k < level; k++) {
      const seen = new Map(), next = [];
      const mid = (a, b) => { const key = a < b ? a + '_' + b : b + '_' + a; if (!seen.has(key)) { seen.set(key, v.length); v.push(norm([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]])); } return seen.get(key); };
      for (const [a, b, c] of f) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); next.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
      f = next;
    }
    for (const p of v) s.point(p, p, color, mat);
    s.idx = f.flat();
    return s;
  }

  // Smooth repeatable bumps for rocks and crusts.
  const bump = (p, seed) => {
    let s = 0, a = .5, f = 1.3;
    for (let k = 0; k < 4; k++) { s += a * Math.sin(p[0] * f * 1.7 + seed * 1.3 + k) * Math.sin(p[1] * f * 1.9 + seed * 2.1 + k * 2) * Math.sin(p[2] * f * 1.5 + seed * .7 + k * 3); a *= .55; f *= 1.9; }
    return s;
  };

  const C = {
    cream: rgb('#fff1d9'), red: rgb('#dd3327'), dark: rgb('#2a2430'), steel: rgb('#8d8c98'), brass: rgb('#e2a83a'), light: rgb('#ffdf9a'),
    stone: rgb('#6b5a5e'), stone2: rgb('#3d3340'), gold: rgb('#e8b04a'), panel: rgb('#24408f'), white: rgb('#f3efe8'), glass: rgb('#7fb6c4'),
    blue: rgb('#2f62ad'), skin: rgb('#f2b48c'), card: rgb('#c08a55'), tape: rgb('#e9cf9a'), marble: rgb('#e6dcc8'), moss: rgb('#8a9a63'), crust: rgb('#d98526'), cheese: rgb('#ffd276'), lava: rgb('#ff6a1f'), ice: rgb('#bfe6f5'), black: rgb('#141019'), green: rgb('#3f7f56'),
  };

  function rocket() {
    const s = lathe([
      [-1.02, .0, C.dark, .4], [-1.02, .2, C.dark, .4], [-1.02, .2, C.steel, .7], [-.8, .13, C.steel, .7], [-.8, .13, C.red, .6], [-.8, .24, C.red, .6], [-.8, .24, C.red, .7], [-.7, .29, C.red, .7], [-.7, .29, C.cream, .7],
      [-.45, .375, C.cream, .7], [-.15, .415, C.cream, .7], [.15, .405, C.cream, .7], [.42, .35, C.cream, .7], [.5, .325, C.cream, .7], [.5, .325, C.red, .8], [.72, .225, C.red, .8], [.9, .11, C.red, .8], [.98, .045, C.red, .8], [1.0, .035, C.brass, .9], [1.13, .022, C.brass, .9], [1.14, 0, C.brass, .9],
    ], 26);
    // Three swept fins.
    for (let k = 0; k < 3; k++) {
      const fin = new Shape(), out = [[-.42, .30], [-.72, .56], [-1.12, .74], [-1.02, .5], [-.86, .27]];
      for (const side of [1, -1]) {
        const base = fin.pos.length / 3;
        out.forEach(([x, y]) => fin.point([x, y, side * .028], [0, .15, side], C.red, .7));
        const mid = fin.point([-.8, .46, side * .045], [0, .1, side], C.red, .7);
        out.forEach((_, i) => { const a = base + i, b = base + (i + 1) % out.length; fin.idx.push(...(side > 0 ? [mid, b, a] : [mid, a, b])); });
      }
      s.add(fin.turn(0, Math.PI / 2 * [0, 1.34, 2.66][k]));
    }
    // A porthole on both flanks, warmly lit.
    for (const side of [1, -1]) {
      const w = lathe([[0, .175, C.brass, .9], [.035, .175, C.brass, .9], [.05, .16, C.brass, .9], [.05, .13, C.brass, .9], [.03, .125, C.brass, .9], [.03, .125, C.light, 2.2], [.045, .06, C.light, 2.4], [.05, 0, C.light, 2.4]], 18);
      s.add(w.turn(1, -Math.PI / 2 * side).move(.12, 0, side * .372));
    }
    return s;
  }

  function rock(seed) {
    const s = ball(2, C.stone, .08), squash = [1 + .25 * Math.sin(seed * 3.1), 1 + .22 * Math.sin(seed * 5.3), 1 + .25 * Math.sin(seed * 7.7)];
    s.each(p => { const r = 1 + bump(p, seed) * .62; return p.map((v, k) => v * r * squash[k] * .92); }, n => n);
    s.paint(p => [...mix3(C.stone2, C.stone, clamp(.5 + bump(p.map(v => v * 2.1), seed + 4) * 1.5)), .08]);
    return s.flat();
  }

  function satellite() {
    const s = box(.62, .62, .62, .06, C.gold, .85);
    for (const side of [1, -1]) {
      s.add(box(.2, .05, .05, .02, C.steel, .6, 1).move(side * .4, 0, 0));
      for (let k = 0; k < 3; k++) s.add(box(.3, .62, .03, .01, C.panel, .9, 1).move(side * (.66 + k * .33), 0, 0));
    }
    s.add(lathe([[0, .04, C.steel, .5], [.16, .05, C.steel, .5], [.18, .12, C.white, .4], [.27, .27, C.white, .4], [.36, .36, C.white, .4], [.35, .33, C.steel, .3], [.26, .22, C.steel, .3], [.2, .02, C.steel, .3]], 16).turn(1, -Math.PI / 2).move(0, 0, .28));
    return s.scale(.86);
  }

  function fridge() {
    const s = box(.86, 1.5, .78, .11, C.glass, .75);
    s.paint(p => p[1] > .19 && p[1] < .25 && p[2] > 0 ? [...C.dark, .3] : null);
    s.add(box(.8, .035, .06, .01, C.dark, .2, 1).move(0, .22, .37));
    s.add(box(.06, .3, .09, .03, C.white, .95).move(-.3, .43, .42)).add(box(.06, .42, .09, .03, C.white, .95).move(-.3, -.1, .42));
    s.add(box(.17, .17, .02, .005, C.tape, .1, 1).turn(2, .15).move(.12, .42, .395)).add(box(.17, .17, .02, .005, rgb('#ff9fb0'), .1, 1).turn(2, -.12).move(.2, -.12, .395));
    return s.scale(.86);
  }

  function gnome() {
    return lathe([
      [-.86, 0, C.dark, .5], [-.86, .34, C.dark, .5], [-.7, .36, C.dark, .5], [-.68, .3, C.dark, .5], [-.68, .33, C.blue, .6], [-.4, .37, C.blue, .6], [-.38, .385, C.dark, .6], [-.28, .385, C.dark, .6], [-.28, .37, C.blue, .6], [-.05, .3, C.blue, .6], [.03, .2, C.blue, .6],
      [.03, .2, C.skin, .5], [.1, .27, C.skin, .5], [.2, .29, C.skin, .5], [.3, .26, C.skin, .5], [.3, .34, C.red, .7], [.36, .33, C.red, .7], [.6, .2, C.red, .7], [.85, .09, C.red, .7], [1.02, .025, C.red, .7], [1.05, 0, C.red, .7],
    ], 20).turn(2, Math.PI / 2)
      .add(ball(1, C.white, .3).scale(.25, .3, .13).move(0, -.02, .26)).add(ball(1, C.skin, .6).scale(.07).move(0, .2, .31))
      .add(ball(1, C.skin, .4).scale(.09).move(.3, -.22, .24)).add(ball(1, C.skin, .4).scale(.09).move(-.3, -.22, .24)).scale(.95);
  }

  function parcel() {
    const s = box(1.05, .74, .8, .025, C.card, .12);
    s.add(box(1.07, .76, .15, .01, C.tape, .5, 1)).add(box(.3, .2, .012, .003, C.white, .1, 1).move(.25, .1, .405)).add(box(.15, .15, .012, .003, C.red, .1, 1).turn(2, .785).move(-.28, -.12, .405));
    return s.scale(.92);
  }

  function washer() {
    const s = box(.94, 1.04, .84, .06, C.white, .7);
    s.add(lathe([[0, .33, C.steel, .9], [.05, .33, C.steel, .9], [.07, .27, C.steel, .9], [.04, .25, C.dark, .9], [.04, .25, C.glass, .95], [.09, .14, C.glass, .95], [.11, 0, C.glass, .95]], 22).turn(1, -Math.PI / 2).move(0, -.09, .42));
    s.add(box(.2, .07, .03, .01, C.blue, .4, 1).move(-.28, .4, .425)).add(lathe([[0, .055, C.dark, .6], [.05, .05, C.dark, .6], [.05, 0, C.dark, .6]], 12).turn(1, -Math.PI / 2).move(.3, .4, .42));
    return s.scale(.88);
  }

  function column() {
    const base = lathe([[-1.05, 0, C.marble, .2], [-1.05, .44, C.marble, .2], [-.95, .44, C.marble, .2], [-.95, .44, C.marble, .2], [-.9, .4, C.marble, .2], [-.87, .34, C.marble, .2], [-.84, .31, C.marble, .2]], 36);
    const rows = [];
    for (let k = 0; k <= 10; k++) rows.push([-.86 + k * .17, .3 - k * .006, mix3(C.marble, C.moss, k > 7 ? .35 : 0), .12]);
    rows.push([.84, .12, C.stone, .05], [.8, 0, C.stone, .05]);
    const shaft = lathe(rows, 60, (a, i) => i < rows.length - 2 ? 1 - .13 * Math.pow(Math.abs(Math.sin(a * 5)), .7) : 1);
    shaft.each(p => p[0] > .7 ? [p[0] + (bump([p[1] * 7, p[2] * 7, 1], 3) - .1) * .5 + p[1] * .35, p[1], p[2]] : p, n => n).round();
    return base.add(shaft).turn(2, Math.PI / 2).scale(.95);
  }

  function pyramid() {
    const s = new Shape(), steps = 6;
    for (let k = 0; k < steps; k++) { const w = 1.5 - k * .24; s.add(box(w, .17, w, .015, mix3(C.gold, C.marble, .45 + .1 * (k % 2)), .08, 1).move(0, -.45 + k * .165, 0)); }
    return s.add(box(.14, .2, .14, .02, C.gold, .95, 1).move(0, .55, 0)).scale(.88);
  }

  function planet() {                                // cooling lump of a world; material 5 = cracks drawn by the shader
    return ball(3, C.stone2, 5).each(p => p.map(v => v * (1 + bump(p, 9) * .16)), n => n).round();
  }

  function crystal() {
    const s = new Shape(), deep = rgb('#4d8fc4');
    [[0, 0, 0, 1.12, .27], [.95, .3, .1, .86, .21], [-.85, -.2, .2, .9, .22], [.35, 1, -.2, .7, .19], [-.4, -1, 0, .74, .19], [2.6, .4, 0, .6, .2], [-2.4, .3, .2, .66, .2]].forEach(([tilt, lean, slide, len, r]) => {
      const one = lathe([[-.1, 0, deep, .9], [0, r * .9, deep, .9], [len * .72, r, C.ice, .95], [len, 0, C.white, .95]], 6).flat();
      s.add(one.turn(2, Math.PI / 2 + tilt * .8).turn(1, lean).move(slide * .2, -.15, 0));
    });
    return s.scale(.92);
  }

  const deadStar = () => ball(3, C.black, .9).paint((p, c) => [...mix3(C.black, C.stone2, clamp(.4 + bump(p.map(v => v * 1.4), 5) * 2)), .85]);

  const shard = () => lathe([[-1.2, 0, C.white, 2.6], [-.1, .26, C.white, 2.2], [.1, .26, C.white, 2.2], [1.2, 0, C.white, 2.6]], 5).flat();

  function bell() {                                  // jellyfish body, open below
    const rows = [], n = 14, v = C.white;
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * .56; rows.push([Math.cos(a) * .78, Math.sin(a) * .8 + (k > n - 3 ? (k - n + 3) * .03 : 0), v, 0]); }
    for (let k = n; k >= 0; k -= 2) { const a = k / n * Math.PI * .52; rows.push([Math.cos(a) * .52 - .02, Math.sin(a) * .66, v, .5]); }
    return lathe(rows, 28, (a, i) => 1 + .045 * Math.sin(a * 8) * smooth(6, n, i > n ? n - (i - n) * 2 : i)).turn(2, Math.PI / 2);
  }

  function casserole() {
    const dish = rgb('#2c5fa8'), inside = rgb('#f4efe4');
    const s = lathe([
      [-.3, 0, dish, .8], [-.3, .56, dish, .8], [-.26, .62, dish, .85], [0, .72, dish, .85], [.17, .78, dish, .85], [.2, .83, dish, .9], [.25, .84, inside, .9], [.27, .8, inside, .9], [.25, .76, inside, .8], [.12, .73, inside, .8],
    ], 34);
    const top = new Shape(), rings = 9, seg = 34;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const r = i / rings * .74, a = j / seg * TAU, y = r * Math.cos(a), z = r * Math.sin(a), b = bump([y * 5, z * 5, 2], 6), c = bump([y * 9, z * 9, 1], 3);
      top.point([.2 + b * .16 + c * .06 + .05 * (1 - r), y, z], norm([1, -b * .9, c * .9]), mix3(mix3(C.crust, C.cheese, clamp(.5 + b * 3)), rgb('#8a4312'), clamp(c * 2.4 - .25)), .55);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; top.idx.push(a, b, a + 1, a + 1, b, b + 1); }
    s.add(top).turn(2, Math.PI / 2).scale(1.28, 1, 1);
    for (const side of [1, -1]) s.add(box(.24, .1, .5, .045, dish, .9).move(side * 1.1, .18, 0));
    return s.scale(.82);
  }

  // A flat sheet that can be bent; carries texture coordinates in its colour.
  function sheet(nx, ny) {
    const s = new Shape();
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) s.point([i / nx - .5, .5 - j / ny, 0], [0, 0, 1], [i / nx, j / ny, 0], 0);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; s.idx.push(a, b, a + 1, a + 1, b, b + 1); }
    return s;
  }

  const build = {
    rocket, rock0: () => rock(1), rock1: () => rock(2.7), rock2: () => rock(5.2), rock3: () => rock(8.9), satellite, fridge, gnome, parcel, washer, column, pyramid, planet, crystal, deadStar, shard, bell, casserole,
    sheet: () => sheet(28, 20),
  };
  return { build, Shape, lathe, box, ball };
})();
