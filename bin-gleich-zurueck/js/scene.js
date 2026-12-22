'use strict';
// Turns the state of the world into lists the renderer can draw: models, sprites, ribbons and marks in the gas.
// Positions are given as angle around the hole, radius, and height above the disk.
class Scene {
  static SPRITES = 1400; static RIBBON = 6000;
  // Model size for a collision radius of 1.
  static SIZE = { rock: 1, satellite: 1.5, fridge: 1.75, gnome: 1.3, parcel: 2, washer: 2.05, column: 1.25, pyramid: 1.55, planet: 1.02, crystal: 1.45, deadStar: 1.03, shard: 2.6, bell: 1.35, casserole: 1.25 };

  // Things with a front, and how far they tip towards the camera.
  static FRONT = { fridge: .2, gnome: .15, parcel: .3, washer: .15, column: .25, pyramid: .55, satellite: .2, crystal: .1 };

  constructor() {
    this.sprites = new Float32Array(Scene.SPRITES * 12); this.ribbon = new Float32Array(Scene.RIBBON * 8);
    this.strokes = new Float32Array(32); this.inks = new Float32Array(32); this.rings = new Float32Array(16);
    this.az = -.28;                                  // where the ship sits, seen from the camera
    this.eye = [0, -8, 12];                          // camera position, set by the view
    this.reset();
    const r = random(7);
    this.motes = Array.from({ length: 110 }, () => ({ az: (r() - .5) * TAU, R: mix(2.6, 11, r()), y: (r() - .5) * 3.4, pace: mix(.75, 1.5, r()), size: mix(.010, .028, r() * r()), glow: mix(.15, .75, r()) }));
  }
  reset() { this.parts = []; this.trail = []; this.waves = []; this.shake = 0; this.pitch = 0; this.flame = 0; this.time = 0; }

  sprite(kind, az, R, y, size, color, alpha = 1, angle = 0, stretch = 1) {
    if (this.nSprites >= Scene.SPRITES) return;
    this.sprites.set([az, R, y, size, color[0], color[1], color[2], alpha, kind, angle, stretch, 0], this.nSprites++ * 12);
  }
  // points: [angle, radius, height, half width, colour strength]
  band(points, color, cover) {
    for (let i = 1; i < points.length; i++) {
      if (this.nRibbon + 6 > Scene.RIBBON) return;
      const a = points[i - 1], b = points[i];
      // Widen across the direction of the line within the disk.
      const side = p => { const dx = (b[0] - a[0]) * (a[1] + b[1]) / 2, dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * p[3] / p[1], dx / l * p[3]]; };
      const sa = a.side || (a.side = side(a)), sb = b.side = side(b);
      const put = (p, s, e) => this.ribbon.set([p[0] + s[0] * e, p[1] + s[1] * e, p[2], e, color[0] * p[4], color[1] * p[4], color[2] * p[4], cover * p[4]], this.nRibbon++ * 8);
      put(a, sa, -1); put(a, sa, 1); put(b, sb, -1); put(b, sb, -1); put(a, sa, 1); put(b, sb, 1);
    }
    for (const p of points) p.side = null;
  }

  // Local axes at a point of the disk: x along the flight, y away from the hole, z towards the camera's side.
  static frame(az, R, y, scale, rot) {
    const c = Math.cos(az), s = Math.sin(az), X = [c, 0, -s], Y = [s, 0, c], Z = [0, -1, 0], m = new Float32Array(16);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) m[k * 4 + i] = (X[i] * rot[k][0] + Y[i] * rot[k][1] + Z[i] * rot[k][2]) * scale;
    m.set([s * R, y, c * R, 1], 12);
    return m;
  }
  // Like frame, but z points at the camera, so the recognisable side of a thing stays visible while it tumbles.
  facing(az, R, y, scale, rot) {
    const P = [Math.sin(az) * R, y, Math.cos(az) * R], Z = norm(this.eye.map((v, i) => v - P[i])), out = norm(P), X = norm(cross(out, Z)), Y = cross(Z, X), m = new Float32Array(16);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) m[k * 4 + i] = (X[i] * rot[k][0] + Y[i] * rot[k][1] + Z[i] * rot[k][2]) * scale;
    m.set([...P, 1], 12);
    return m;
  }
  static spun(axis, angle) {
    const [x, y, z] = axis, c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
    return [[t * x * x + c, t * x * y + s * z, t * x * z - s * y], [t * x * y - s * z, t * y * y + c, t * y * z + s * x], [t * x * z + s * y, t * y * z - s * x, t * z * z + c]];
  }
  static twist(a, b) { return a.map(r => [0, 1, 2].map(i => r[0] * b[0][i] + r[1] * b[1][i] + r[2] * b[2][i])); }

  burst(n, az, R, color, { speed = 1, size = .05, life = .8, kind = 0, y = 0, stretch = 1, alpha = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * Math.sqrt(Math.random());
      this.parts.push({ az, R, y, va: Math.cos(a) * v / R, vR: Math.sin(a) * v, vy: (Math.random() - .5) * speed * .8, size: size * mix(.5, 1.3, Math.random()), life, left: life * mix(.4, 1, Math.random()), color, kind, stretch, alpha });
    }
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
  }
  wave(az, R, power) { this.waves.push({ az, R, age: 0, power }); if (this.waves.length > 4) this.waves.shift(); }

  // Reactions to what just happened in the world.
  react(e, world, look) {
    const az = this.az, R = Math.max(world.R, 1.6), at = e.q ? [az + e.q.a, e.q.R ?? R] : [az, R];
    if (e.type === 'pearl') { this.burst(7, ...at, look.pearl, { speed: 1.4, size: .06, life: .5 }); this.sprite(2, ...at, 0, .4, look.pearl); }
    if (e.type === 'dish') { this.burst(50, ...at, look.pearl, { speed: 3, size: .09, life: 1.2 }); this.wave(...at, 1.3); }
    if (e.type === 'near') this.burst(10, az, R, look.spark, { speed: 2.2, size: .04, life: .4 });
    if (e.type === 'shield') this.burst(16, az, R, [.8, 1.6, 2], { speed: 1.5, size: .06, life: .7 });
    if (e.type === 'hit' || e.type === 'rescue') { this.shake = 1; this.wave(az, R, 2.2); this.burst(46, az, R, look.spark, { speed: 3.6, size: .08, life: .9 }); this.burst(12, az, R, [.05, .04, .06], { speed: 1.2, size: .3, life: 1, kind: 3, alpha: .55 }); }
    if (e.type === 'crash') { this.shake = 1.6; this.wave(az, R, 3.4); this.burst(130, az, R, look.spark, { speed: 5, size: .1, life: 1.5 }); this.burst(26, az, R, [.05, .04, .06], { speed: 1.8, size: .4, life: 1.5, kind: 3, alpha: .6 }); }
  }

  build(world, dt, look, danger) {
    const az = this.az, w = world, flow = w.level.speed * w.scale * (w.over ? .25 : w.waiting ? .6 : 1), d = dt * w.scale;
    this.time += d; this.shake = Math.max(0, this.shake - dt * 2.4);
    this.nSprites = 0; this.nRibbon = 0; this.models = [];
    this.strokes.fill(0); this.inks.fill(0);
    const R = Math.max(w.R, 1.25), falling = w.over === 'fall' || w.over === 'crash';

    // Dust shows the speed.
    for (const m of this.motes) {
      m.az -= flow * m.pace * dt; if (m.az < -Math.PI) m.az += TAU;
      this.sprite(0, m.az, m.R, m.y, m.size * (1 + flow), look.spark, m.glow, 0, 1 + 9 * flow * m.pace);
    }

    // Trail: where the ship has been, carried along by the disk all the way round the hole.
    const tail = [az - .54 / R, R - this.pitch * .25, 0];
    for (const p of this.trail) p[0] -= flow * dt;
    if (!w.over && (!this.trail.length || this.trail[this.trail.length - 1][0] < tail[0] - .022)) this.trail.push([...tail, 0, 0, this.flame]);
    while (this.trail.length && this.trail[0][0] < az - 5) this.trail.shift();
    if (this.trail.length > 1) {
      const n = this.trail.length, list = w.over ? this.trail : [...this.trail, [...tail, 0, 0, this.flame]];
      const wide = [], core = [];
      for (const p of list) {
        const age = clamp((az - p[0]) / 4.6), fade = Math.pow(1 - age, 1.6) * smooth(0, .03, age + .012);
        wide.push([p[0], p[1], p[2], .1 + .34 * age, fade * (.10 + .16 * p[5])]);
        core.push([p[0], p[1], p[2], .028 + .05 * age, fade * (.5 + .5 * p[5])]);
      }
      this.band(wide, look.wake, .3); this.band(core, look.wake.map(v => v * .8), .55);
    }

    for (const p of this.parts) {
      p.left -= d; p.az += (p.va - flow * .55) * d; p.R = Math.max(1.4, p.R + p.vR * d); p.y += p.vy * d;
      const drag = Math.exp(-1.6 * d); p.va *= drag; p.vR = p.vR * drag - .25 * d;
      const f = clamp(p.left / p.life);
      if (p.left > 0) this.sprite(p.kind, p.az, p.R, p.y, p.size * (p.kind === 3 ? 1.7 - f : .5 + f * .7), p.color, (p.kind === 3 ? f * f : Math.min(1, f * 2)) * p.alpha, 0, p.stretch);
    }
    this.parts = this.parts.filter(p => p.left > 0);

    for (const v of this.waves) { v.age += d; v.az -= flow * d; }
    this.waves = this.waves.filter(v => v.age < 2);
    this.rings.fill(0); this.waves.forEach((v, i) => this.rings.set([v.az, v.R, v.age, v.power], i * 4));

    this.things(w, look, danger, d);
    if (w.ghost) return;
    this.ship(w, look, R, falling, flow, d, dt);
  }

  ship(w, look, R, falling, flow, d, dt) {
    const az = this.az, push = w.hold && !w.over ? 1 : w.waiting ? .45 : .12;
    this.flame = ease(this.flame, push, 14, dt); this.pitch = ease(this.pitch, clamp(w.v * .75, -.6, .6), 9, dt);
    this.tumble = falling ? (this.tumble || 0) + d * 3.4 : 0;
    const lift = Scene.spun([0, 0, 1], this.pitch + this.tumble), roll = Scene.spun([1, 0, 0], .5 + this.pitch * .5 + this.tumble * .6);
    const shrink = falling ? clamp(1.15 - w.end * .32, .05, 1) : 1, blink = w.safe > 0 && !w.over ? .35 * (Math.sin(w.safe * 34) > 0 ? 1 : 0) : 0;
    const y = this.y = falling ? 0 : .04 * Math.sin(this.time * 2.1);
    this.models.push({ mesh: 'rocket', m: Scene.frame(az, R, y, .52 * shrink, Scene.twist(roll, lift)), tint: [1, 1, 1, blink] });

    // Exhaust: a few stretched lights and sparks that are left behind.
    const c = Math.cos(this.pitch), s = Math.sin(this.pitch), f = this.flame, flick = .85 + .3 * Math.random();
    const back = k => [az - c * k / R, R - s * k, y];
    if (!w.over) {
      this.sprite(0, ...back(.68), .17 + .08 * f, [3.2, 2.5, 1.6], .9 * flick, this.pitch, 1.6 + f);
      this.sprite(0, ...back(.8 + .28 * f), .2 + .2 * f, look.wake, (.35 + .65 * f) * flick, this.pitch, 2 + 1.4 * f);
      this.sprite(0, ...back(.2), .9, look.wake, .05 + .07 * f);
      if (Math.random() < (10 + 80 * f) * d) this.parts.push({ az: back(.6)[0], R: back(.6)[1], y, va: -(1 + Math.random()) * f * .5 / R, vR: (Math.random() - .5) * .7 - s * f, vy: (Math.random() - .5) * .5, size: .035 + .05 * Math.random(), life: .7, left: .35 + .35 * Math.random(), color: look.spark, kind: 0, stretch: 1, alpha: 1 });
      this.strokes.set([az - .45 / R, R, az - .45 / R - flow * dt * 1.5 - .02, R - s * .2], 0); this.inks.set([(.7 + 4.4 * f) * dt, .4 * dt, 0, .16 + .1 * f], 0);
    } else if (falling && this.parts.length < 500) this.burst(2, az, R, look.spark, { speed: .9, size: .05, life: .9 });

    // The remaining lights circle the ship.
    for (let k = 0; k < w.shield && !w.over; k++) {
      const a = this.time * 2.3 + k * TAU / 3;
      const at = [az + Math.cos(a) * .8 / R, R + Math.sin(a) * .42, y - Math.sin(a) * .42];
      this.sprite(1, ...at, .21, [.8, 1.3, 1.5], 1); this.sprite(0, ...at, .26, [.6, 1.2, 1.5], .55);
    }
    if (w.safe > 0 && !w.over) this.sprite(2, az, R, y, .82, [.7, 1.3, 1.6], w.safe / 1.6);
  }

  things(w, look, danger, d) {
    const near = [];
    for (const q of w.things) {
      const az = this.az + q.a, grow = smooth(World.AHEAD, World.AHEAD - .45, q.a) * smooth(-World.BEHIND, -World.BEHIND + .4, q.a);
      if (az > Math.PI + .4 || grow <= 0) continue;
      if (q.kind === 'pearl') { this.sprite(1, az, q.R, .03 * Math.sin(this.time * 3 + q.S * 9), .3 * grow, look.pearl, .8); continue; }
      if (q.kind === 'dish') {
        const rot = Scene.twist(Scene.spun([0, 1, 0], q.turn), Scene.spun([1, 0, 0], .95 + .12 * Math.sin(this.time)));
        this.sprite(0, az, q.R, .3, 1.7 * grow, look.pearl, .4 + .1 * Math.sin(this.time * 4));
        this.models.push({ mesh: 'casserole', m: this.facing(az, q.R, 0, q.r * Scene.SIZE.casserole * grow, rot), tint: [1, 1, 1, 0] });
        if (Math.random() < 12 * d) this.parts.push({ az: az + (Math.random() - .5) * .6 / q.R, R: q.R + .25, y: -.2, va: 0, vR: .75, vy: -.1, size: .22, life: 1.1, left: 1.1, color: [.9, .88, .85], kind: 3, stretch: 1, alpha: .28 });
        continue;
      }
      if (q.kind === 'arc' || q.kind === 'bar') { if (Math.abs(q.a) < 2.6) this.bolt(q, az, danger, grow); continue; }
      const s = q.r * Scene.SIZE[q.type] * grow;
      if (q.type === 'bell') { this.jelly(q, az, s, look, danger); continue; }
      const mesh = q.type === 'rock' ? 'rock' + Math.floor(q.seed * 4) : q.type;
      let rot = Scene.spun(q.axis, q.turn), place = Scene.frame;
      if (Scene.FRONT[q.type]) { rot = Scene.twist(Scene.twist(Scene.spun([0, 1, 0], .7 * Math.sin(q.turn * 1.3 + q.seed * 9) - .2), Scene.spun([1, 0, 0], Scene.FRONT[q.type] + .25 * Math.sin(q.turn))), Scene.spun([0, 0, 1], q.turn)); place = this.facing.bind(this); }
      if (q.type === 'shard') { rot = Scene.spun([1, 0, 0], q.turn * 3); this.sprite(0, az, q.R, 0, .34 * grow, look.spark, .5, 0, 3.4); }
      else near.push([Math.abs(q.a), q, az]);
      this.models.push({ mesh, m: place(az, q.R, 0, s, rot), tint: [1, 1, 1, 0] });
      if (q.type === 'planet') this.sprite(0, az, q.R, 0, q.r * 2.1 * grow, [1.6, .5, .15], .5);
    }
    // The closest obstacles plough dark lanes into the gas.
    near.sort((a, b) => a[0] - b[0]).slice(0, 7).forEach(([, q, az], i) => { this.strokes.set([az, q.R, az + .05, q.R], (i + 1) * 4); this.inks.set([0, 2.6 * d, 0, q.r * 1.15], (i + 1) * 4); });
  }

  bolt(q, az, color, grow) {
    const n = 15, ends = q.kind === 'arc' ? [[az, q.R0], [az, q.R1]] : [-1, 1].map(s => [az + s * Math.cos(q.turn) * q.half / q.R, q.R + s * Math.sin(q.turn) * q.half]);
    const tick = Math.floor(this.time * 16), rnd = random(tick * 131 + (q.seed * 1e6 | 0)), [a, b] = ends;
    const line = k => Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, bend = Math.sin(t * Math.PI) * k;
      const R = mix(a[1], b[1], t);
      return [mix(a[0], b[0], t) + (rnd() - .5) * bend / R, R + (rnd() - .5) * bend, 0, 0, 1];
    });
    const main = line(.34), side = line(.7), set = (l, w, k) => l.map(p => [p[0], p[1], p[2], w * grow, k]);
    this.band(set(main, .3, .55), color.map(v => v * .12), .75);
    this.band(set(main, .17, 1), color.map(v => v * .75), .35);
    this.band(set(side, .035, .7), color, .1);
    this.band(set(main, .05, 1), [2.6, 2.6, 2.6].map((v, i) => mix(v, color[i], .25)), .9);
    for (const e of ends) this.sprite(4, ...e, 0, .5 * grow * (.9 + .25 * rnd()), color.map(v => v * .9 + .5), 1, .4);
  }

  jelly(q, az, s, look, color) {
    const beat = Math.sin(this.time * q.beat * 1.6 + q.seed * TAU), lean = .35 * Math.sin(this.time * .7 + q.seed * 9);
    const tint = q.seed < .5 ? color : [1.5, .9, 1.9];
    this.sprite(3, az, q.R - s * .5, 0, s * 1.9, tint.map(v => v * .06), .5); this.sprite(0, az, q.R, 0, s * 1.8, tint, .3);
    for (let k = 0; k < 6; k++) {
      const x0 = (k / 5 - .5) * 1.1 * (1 + beat * .15), pts = [];
      for (let i = 0; i <= 9; i++) {
        const t = i / 9, wave = Math.sin(this.time * 2.6 - i * .75 + k * 1.3 + q.seed * 20) * .22 * t;
        pts.push([az + (x0 * (1 - t * .45) + wave - lean * t * 1.2) * s / q.R, q.R - (.05 + t * (1.5 + .5 * (k % 3))) * s, 0, .075 * s * (1.15 - t), Math.pow(1 - t, .6)]);
      }
      this.band(pts, tint, .5);
    }
    this.models.push({ mesh: 'bell', m: Scene.frame(az, q.R, 0, s, Scene.twist(Scene.spun([0, 1, 0], q.seed * 9), Scene.spun([0, 0, 1], -lean))), tint: [...tint, 1], ghost: true, pulse: beat * .17 });
  }
}
