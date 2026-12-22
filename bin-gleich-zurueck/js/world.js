'use strict';
// The rules of the game, without any drawing. The ship circles the hole; one button pushes it outwards, gravity pulls
// it in. Everything else drifts towards it along the disk. Angles are measured ahead of the ship, radii from the hole.
class World {
  static AHEAD = 3.35; static BEHIND = 2.7;
  static SHIP = { half: .44, r: .2 };
  static INNER = 2.1; static OUTER = 9;

  // Height in the lane (0 = edge of no return, 1 = rim) to radius. Bent so that equal steps look equal on screen.
  static radius(h) { return h >= 0 ? World.INNER + (World.OUTER - World.INNER) * (1 - Math.pow(1 - Math.min(h, 1), 1.45)) : World.INNER + h * 4; }
  static height(R) { return 1 - Math.pow(1 - clamp((R - World.INNER) / (World.OUTER - World.INNER)), 1 / 1.45); }

  // Time runs faster at home the deeper the ship flies: about 1 in the middle of the lane, 3 at the edge.
  static pull(h) { return .32 + 2.7 * Math.pow(1 - clamp(h), 1.9); }

  constructor({ seed = Date.now(), from = 0, ease = 0, seen = new Set(), flat = .62 } = {}) {
    this.rand = random(seed);
    this.ease = ease;                                // 0 = normal, up to 1 = gentler after several crashes
    this.flat = flat;                                // how much the slanted view shortens distances towards the hole
    this.p = from; this.from = from;                 // progress through the chapters, 0 to 7
    this.t = 0; this.s = 0; this.scale = 1;          // own time, distance flown (radians), slow motion
    this.h = .62; this.v = 0; this.hold = false; this.waiting = true;
    this.shield = 3; this.safe = 0; this.charge = 0; this.streak = 0; this.streakLeft = 0;
    this.pearls = 0; this.near = 0; this.dishes = 0; this.deepest = 1;
    this.things = []; this.events = [];
    this.way = [{ s: -1, h: .62 }, { s: 1.2, h: .6 }];
    this.nextRow = 3.1; this.nextPearls = 1.5; this.dishDone = new Set(); this.calm = 0;
    this.notes = Notes.choose(from, seen, this.rand);
    this.over = null; this.end = 0;
  }

  get era() { return Math.min(6, Math.floor(this.p)); }
  get R() { return World.radius(this.h); }
  get level() {
    const k = clamp((this.p - this.ease * 1.2) / 7);
    // Steering moves the ship along the radius, so the gaps have to be equally wide there in every window shape.
    return { speed: mix(.5, .84, k) * (1 - .1 * this.ease), row: mix(1.35, .66, Math.pow(k, .75)) * (1 + .25 * this.ease), gap: mix(.72, .4, k) * (1 + .3 * this.ease) * this.flat / .61, wild: mix(.22, .42, k), pair: mix(.12, .6, k) };
  }
  // Years at home per own second, as log10; what the small line under the clock shows.
  get rate() {
    const step = this.gain * 1e-3, a = Eras.logYears(this.p), b = Eras.logYears(Math.min(7, this.p + step));
    return b > a ? b + Math.log10(1 - Math.pow(10, a - b)) + 3 : a;
  }
  get gain() { return World.pull(this.h) / 40 * (1 + .25 * Math.min(1, this.streak / 24)); }

  tell(type, data = {}) { this.events.push({ type, ...data }); }

  // The line that is always free of obstacles. The generator builds everything around it.
  path(s) {
    while (this.way[this.way.length - 1].s < s) this.extend();
    let i = this.way.length - 1; while (i > 1 && this.way[i - 1].s > s) i--;
    const a = this.way[i - 1], b = this.way[i];
    return mix(a.h, b.h, smooth(a.s, b.s, s));
  }
  extend(to = null) {
    const l = this.level, last = this.way[this.way.length - 1], time = mix(1.1, 2.1, this.rand());
    let h = to;
    if (h === null) {
      const reach = l.wild * time, low = Math.max(.17, last.h - reach), high = Math.min(.9, last.h + reach);
      h = this.rand() < .5 ? mix(low, last.h, this.rand() * .7) : mix(high, last.h, this.rand() * .7);
    }
    this.way.push({ s: last.s + Math.max(time, Math.abs(h - last.h) / l.wild) * l.speed, h });
    if (this.way.length > 40) this.way.splice(0, 12);
  }

  add(thing) { this.things.push({ a: 9, spin: (this.rand() - .5) * 2.4, turn: this.rand() * TAU, axis: norm([this.rand() - .5, this.rand() - .5, this.rand() - .5]), pace: 1, seed: this.rand(), ...thing }); }

  spawn() {
    const l = this.level, era = this.era, info = Eras.list[era], ahead = this.s + World.AHEAD, r = this.rand;
    // Once per chapter a dish of casserole floats close to the edge.
    if (!this.dishDone.has(era) && this.p - era > .34 && this.p < 6.9) {
      this.dishDone.add(era);
      while (this.way[this.way.length - 1].s < ahead) this.extend();
      this.extend(.5); this.extend(.15);
      const at = this.way[this.way.length - 1].s;
      this.extend(.42);
      this.add({ kind: 'dish', type: 'casserole', S: at, R: World.radius(.13), r: .5, spin: .5 });
      for (let i = 1; i < 8; i++) this.pearl(at - .11 * i - .1);
      this.nextPearls = Math.max(this.nextPearls, at + .8);
    }
    while (this.nextPearls < ahead) {
      const n = 5 + Math.floor(r() * 6);
      for (let i = 0; i < n; i++) this.pearl(this.nextPearls + i * .1);
      this.nextPearls += n * .1 + mix(1, 2.2, r()) * l.speed;
    }
    while (this.nextRow < ahead) {
      const S = this.nextRow;
      this.nextRow += l.row * l.speed * mix(.8, 1.25, r());
      if (this.calm > 0) { this.calm--; continue; }
      const free = World.radius(this.path(S));
      if (r() < (info.arcs || 0)) { this.arc(S, free, l); continue; }
      const type = info.kinds[Math.floor(r() * info.kinds.length)];
      const up = free < 5 ? r() < .72 : free > 7.4 ? r() < .15 : r() < .5;
      this.block(type, S, free, up ? 1 : -1, l);
      if (r() < l.pair) this.block(type, S + (r() - .5) * .16, free, up ? -1 : 1, l);
    }
  }
  pearl(S) { if (!this.things.some(q => q.kind === 'pearl' && Math.abs(q.S - S) < .05)) this.add({ kind: 'pearl', S, R: World.radius(this.path(S)), r: .17 }); }

  // One obstacle beside the free line, on the given side; sometimes a second one further out.
  block(type, S, free, side, l) {
    const r = this.rand, big = { planet: 1.35, deadStar: 1.3, bell: 1.15, shard: .5 }[type] || 1;
    const size = mix(.42, .64, r()) * big, sway = type === 'bell' ? mix(.35, .75, r()) : this.p > 1 && r() < .22 ? mix(.3, .6, r()) : 0;
    const pace = type === 'shard' ? mix(1.9, 2.5, r()) : 1;
    const R = free + side * ((World.SHIP.r + size + l.gap + r() * r() * 1.1) / this.flat + sway);
    if (R < 2.4 || R > 9.5) return;
    this.add({ kind: 'block', type, S, R, home: R, r: size, sway, beat: mix(1.3, 2.4, r()), pace, spin: type === 'bell' ? 0 : (r() - .5) * 2.2 });
    const next = R + side * (size * 2 + mix(.5, 1.2, r())) / this.flat;
    if (r() < .45 && next > 2.4 && next < 9.4) this.add({ kind: 'block', type, S: S + (r() - .5) * .2, R: next, home: next, r: size * mix(.7, 1.05, r()), sway: 0, beat: 1, pace });
  }

  // Glowing arcs: a wall with a gap at the free line, or a bar that turns on the spot.
  arc(S, free, l) {
    const r = this.rand, space = (World.SHIP.r + l.gap * 1.15) / this.flat;
    if (r() < .55) {
      const inner = free - space, outer = free + space, both = r() < l.pair;
      if (inner > 3 && (both || r() < .5)) this.add({ kind: 'arc', S, R0: 1.9, R1: inner, lean: 0, r: .1 });
      if (outer < 8.6 && (both || inner <= 3 || !this.things.some(q => q.kind === 'arc' && q.S === S))) this.add({ kind: 'arc', S, R0: outer, R1: 9.6, lean: 0, r: .1 });
      return;
    }
    const half = mix(.8, 1.25, r()), side = free < 5.2 ? 1 : free > 6.6 ? -1 : r() < .5 ? 1 : -1, R = free + side * (space + half / this.flat);
    if (R - half < 2 || R + half > 9.8) return;
    this.add({ kind: 'bar', S, R, half, r: .1, turn: r() * TAU, spin: (r() < .5 ? -1 : 1) * mix(1, 1.9, r()) });
  }

  // Distance between the ship (a short rod) and a point or rod, in screen-like units.
  gapTo(q) {
    const { half } = World.SHIP, R = this.R, f = this.flat;
    if (q.kind === 'arc') {
      const x = q.a * (R + (q.R0 + q.R1) / 2) / 2, y0 = (q.R0 - R) * f, y1 = (q.R1 - R) * f;
      return Math.hypot(Math.max(0, Math.abs(x) - half), y0 > 0 ? y0 : y1 < 0 ? -y1 : 0);
    }
    const x = q.a * (R + q.R) / 2, y = (q.R - R) * f;
    if (q.kind === 'bar') {
      let best = 9; const c = Math.cos(q.turn) * q.half, s = Math.sin(q.turn) * q.half * f;
      for (let i = -4; i <= 4; i++) best = Math.min(best, Math.hypot(Math.max(0, Math.abs(x + c * i / 4) - half), y + s * i / 4));
      return best;
    }
    return Math.hypot(Math.max(0, Math.abs(x) - half), y);
  }

  step(dt, hold) {
    this.events.length = 0;
    if (this.over) { this.end += dt; if (this.over === 'fall') { this.v = Math.max(this.v - 1.5 * dt, -.6); this.h += this.v * dt * .5; } this.move(dt * mix(1, .1, clamp(this.end * 2))); return; }
    if (hold && this.waiting) { this.waiting = false; this.tell('launch'); }
    if (hold !== this.hold && !this.waiting) this.tell(hold ? 'thrust' : 'coast');
    this.hold = hold;
    // Close to the edge the world holds its breath, so a late rescue is possible.
    const want = this.safe > 1.35 ? .35 : this.h < .11 && this.v < .05 ? .5 : 1;
    this.scale = ease(this.scale, want, want < this.scale ? 14 : 5, dt);
    const d = dt * this.scale, l = this.level;
    this.t += d; this.safe = Math.max(0, this.safe - dt);

    if (this.waiting) { this.h = .62 + .012 * Math.sin(this.t * 2); this.v = 0; }
    else {
      const deep = 1 - clamp(this.h);
      const g = (.95 + 1.15 * deep * deep) * (1 - .12 * this.ease) * smooth(-1.5, 2, this.t - (this.began ??= this.t));
      this.v += ((hold ? 2.35 : 0) - g) * d;
      this.v = clamp(this.v * Math.exp(-.75 * d), -.92, .82);
      this.h += this.v * d;
      if (this.h > 1) { this.h = 1; this.v = Math.min(0, this.v); }
      this.deepest = Math.min(this.deepest, this.h);
      const before = this.era;
      this.p = Math.min(7, this.p + this.gain * d);
      if (this.era !== before) { this.calm = 2; this.streakLeft += 2; this.tell('era', { era: this.era }); }
    }
    this.s += l.speed * d * (this.waiting ? .6 : 1);
    this.streakLeft -= d; if (this.streakLeft < 0) this.streak = 0;
    if (!this.waiting) { this.spawn(); this.nextNote(); }
    this.move(d);
    if (this.waiting) return;
    this.touch();
    if (this.over) return;

    const edge = this.h < .17;
    if (edge !== this.edge) { this.edge = edge; this.tell(edge ? 'edge' : 'clear'); }
    if (this.p >= 7) { this.over = 'end'; this.tell('end'); }
    else if (this.h <= 0) {
      if (this.shield > 0) {                         // emergency boost: costs one light, throws the ship back out
        this.shield--; this.h = .004; this.v = .8; this.safe = 1.6; this.streak = 0; this.tell('rescue');
      } else { this.over = 'fall'; this.tell('fall'); }
    }
  }

  nextNote() {
    while (this.notes.length && this.notes[0].last) this.notes.shift();
    if (this.notes.length && this.p >= this.notes[0].p && this.t - (this.lastNote ?? -9) > 4.6) { this.lastNote = this.t; this.tell('note', { note: this.notes.shift() }); }
  }

  move(d) {
    for (const q of this.things) {
      q.a = (q.S - this.s) * q.pace;
      q.turn += q.spin * d;
      if (q.sway) q.R = q.home + q.sway * Math.sin(this.t * q.beat + q.seed * TAU);
    }
    if (this.things.some(q => q.a < -World.BEHIND || q.gone)) this.things = this.things.filter(q => q.a >= -World.BEHIND && !q.gone);
  }

  touch() {
    for (const q of this.things) {
      if (Math.abs(q.a) > .8) continue;
      const gap = this.gapTo(q) - q.r - World.SHIP.r;
      if (q.kind === 'pearl') {
        if (gap < .3) {
          q.gone = true; this.pearls++; this.streak++; this.streakLeft = 2.6; this.p = Math.min(7, this.p + .0022);
          this.tell('pearl', { q, streak: this.streak });
          if (this.shield < 3 && ++this.charge >= 18) { this.charge = 0; this.shield++; this.tell('shield'); }
        }
      } else if (q.kind === 'dish') {
        if (gap < .35) { q.gone = true; this.dishes++; this.shield = 3; this.charge = 0; this.tell('dish', { q }); }
      } else if (gap < 0 && !this.safe) {
        this.shield--; this.safe = 1.6; this.streak = 0; q.hit = true;
        this.v = Math.max(this.v, .32);              // a push away from the hole, never into it
        if (this.shield < 0) { this.over = 'crash'; this.tell('crash', { q }); return; }
        this.tell('hit', { q });
      } else {
        q.min = Math.min(q.min ?? 9, gap);
        if (!q.passed && q.a < -.12) { q.passed = true; if (!q.hit && q.min < .24 && q.min > 0) { this.near++; this.p = Math.min(7, this.p + .008); this.tell('near', { q }); } }
      }
    }
  }
}
