'use strict';
// Music and sound, all worked out on the spot. One tune runs through the whole game; its first four notes sing "Bin gleich
// zurück". It starts as waiting-room bossa nova and comes back as music box, organ, marimba, disco. Underneath, a clock
// ticks at the speed of time back home.
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

class Band {
  static MAJOR = [0, 2, 4, 5, 7, 9, 11]; static DORIAN = [0, 2, 3, 5, 7, 9, 10]; static LYDIAN = [0, 2, 4, 6, 7, 9, 11]; static MINOR = [0, 2, 3, 5, 7, 8, 10];
  // The tune: eight bars of eight steps, as [step, note of the scale, length]. The last note leads back to the first.
  static TUNE = [[0, 9, 3], [3, 8, 1], [4, 6, 4], [10, 7, 1], [11, 6, 1], [12, 5, 3], [15, 5, 1], [16, 10, 3], [19, 9, 1], [20, 7, 4], [26, 8, 1], [27, 7, 1], [28, 6, 3], [31, 6, 1],
    [32, 11, 3], [35, 10, 1], [36, 8, 4], [42, 9, 1], [43, 8, 1], [44, 7, 3], [47, 5, 1], [48, 10, 2], [50, 9, 2], [52, 8, 2], [54, 7, 2], [56, 6, 2], [58, 5, 1], [59, 4, 4], [63, 4, 1]];

  constructor(ctx, light = false) {                 // light: shorter echo for phones
    this.ctx = ctx; this.skew = 0; this.open = Math.min(19000, ctx.sampleRate / 2.05);
    const g = v => this.gain(v), chain = (...n) => n.reduce((a, b) => (a.connect(b), b));
    this.volume = g(1); this.mix = g(.78); this.limit = ctx.createDynamicsCompressor();
    for (const [k, v] of Object.entries({ threshold: -11, knee: 8, ratio: 9, attack: .003, release: .17 })) this.limit[k].value = v;
    chain(this.mix, this.limit, this.volume, ctx.destination);
    this.noise = this.sheet(2, () => Math.random() * 2 - 1);
    this.hall = ctx.createConvolver(); this.hall.buffer = this.space(light ? 1.6 : 2.6); chain(this.hall, g(.85), this.mix);

    // Music runs through a tape that can be stopped and a door that can be shut. Effects do not.
    this.music = g(.6); this.musicWet = g(.6); this.fx = g(1); this.fxWet = g(1); this.lines = [];
    for (const [from, to] of [[this.music, this.mix], [this.musicWet, this.hall]]) { const tape = ctx.createDelay(4), door = this.filter('lowpass', this.open), stage = g(1); chain(from, tape, door, stage, to); this.lines.push({ tape, door, stage }); }
    this.fx.connect(this.mix); this.fxWet.connect(this.hall);

    // Instruments that many notes share.
    this.strings = this.filter('lowpass', 1500, .4); this.route(this.strings, { wet: .5 });
    this.choir = g(1); for (const [f, q, v] of [[640, 5, 1], [1080, 8, .55], [2650, 9, .2]]) { const n = g(v); chain(this.choir, this.filter('bandpass', f, q), n); this.route(n, { wet: .7 }); }
    const partials = a => ctx.createPeriodicWave(new Float32Array(a.length + 1), new Float32Array([0, ...a]));
    this.pipes = partials([1, .62, .3, .42, 0, .16, 0, .2]); this.flute = partials([1, .5, .12, .06]);
    this.guitarStrings = [45, 52, 59, 66, 73].map(m => this.pluckedString(m));

    // Sounds that never stop and only change their strength: the hole, the engine, the fridge.
    this.droneCut = this.filter('lowpass', 110, 2); this.drone = g(0); chain(this.droneCut, this.drone); this.route(this.drone, { fx: true, wet: .25 });
    this.droneTones = [[1, 'sawtooth', .5], [1.006, 'sawtooth', .5], [.5, 'sine', 1.1]].map(([k, type, v]) => { const o = ctx.createOscillator(), n = g(v); o.type = type; o.k = k; o.frequency.value = 65.4 * k; chain(o, n, this.droneCut); o.start(); return o; });
    this.jet = g(0); const air = ctx.createBufferSource(), putt = ctx.createOscillator(), beat = ctx.createOscillator(), chop = g(.5), depth = g(.5); this.jetCut = this.filter('bandpass', 520, .8);
    air.buffer = this.noise; air.loop = true; chain(air, this.jetCut, g(.9), this.jet); putt.type = 'triangle'; putt.frequency.value = 58; beat.frequency.value = 23; chain(putt, chop, this.jet); chain(beat, depth, chop.gain); this.jet.connect(this.fx);
    for (const n of [air, putt, beat]) n.start();
    this.hum = g(0); const motor = ctx.createOscillator(); motor.type = 'triangle'; motor.frequency.value = 50; chain(motor, this.filter('lowpass', 260), this.hum, this.fx); motor.start();

    this.song = Band.SONGS[7]; this.wish = 7; this.step = 63; this.round = 0; this.t = 0; this.degree = 0; this.changes = [];
    this.pull = .4; this.p = 0; this.ticking = false; this.close = false; this.ticks = 0; this.playing = false; this.shut(true);
  }

  // ---- building blocks ----
  get now() { return this.ctx.currentTime + this.skew; }           // tests schedule ahead with skew
  gain(v) { const n = this.ctx.createGain(); n.gain.value = v; return n; }
  filter(type, f, q = .7) { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  glide(param, value, time = .1, t = this.now) { param.cancelScheduledValues(t); param.setTargetAtTime(value, t, time); }
  sheet(seconds, f, channels = 1) {
    const n = Math.round(seconds * this.ctx.sampleRate), b = this.ctx.createBuffer(channels, n, this.ctx.sampleRate);
    for (let c = 0; c < channels; c++) { const a = b.getChannelData(c); for (let i = 0; i < n; i++) a[i] = f(i / n, i); }
    return b;
  }
  // Echo of a large room: noise that fades and gets duller.
  space(seconds) {
    const b = this.sheet(seconds, k => (Math.random() * 2 - 1) * Math.pow(1 - k, 1.5) * Math.exp(-k * 5.2), 2);
    for (let c = 0; c < 2; c++) { const a = b.getChannelData(c); let y = 0; for (let i = 0; i < a.length; i++) { y += (a[i] - y) * mix(.62, .1, Math.min(1, i / a.length * 2.2)); a[i] = i < 420 ? 0 : y; } }
    return b;
  }
  // A nylon string, sample by sample: a burst of noise that runs in circles and loses its edges.
  pluckedString(m) {
    const rate = this.ctx.sampleRate, n = Math.floor(rate / hz(m)), ring = new Float32Array(n); let y = 0;
    for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .42; ring[i] = y; }
    const hold = Math.pow(.0011, n / rate / 1.5);
    const buffer = this.sheet(1.7, (k, i) => { const j = i % n, v = ring[j]; ring[j] = (v + ring[(j + 1) % n]) * .5 * hold; return v * Math.min(1, (1 - k) * 12); });
    return { buffer, f: rate / (n - .5) };          // averaging with the next sample shortens the loop by half a sample
  }
  route(node, { wet = .2, pan = 0, fx = false, into = null } = {}) {
    if (into) { node.connect(into); return; }
    if (pan) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
    node.connect(fx ? this.fx : this.music);
    if (wet) { const g = this.gain(wet); node.connect(g); g.connect(fx ? this.fxWet : this.musicWet); }
  }
  // Level of one note. hold: full strength for d seconds, then a release. Otherwise it dies away over d seconds.
  shape(param, t, d, g, { a = .004, hold = false, r = .1 }) {
    param.setValueAtTime(0, t); param.linearRampToValueAtTime(g, t + a);
    if (!hold) { param.setTargetAtTime(0, t + a, d / 5); return t + a + d; }
    param.setValueAtTime(g, t + Math.max(a, d)); param.linearRampToValueAtTime(0, t + Math.max(a, d) + r); return t + Math.max(a, d) + r;
  }
  tone(t, f, d, g, o = {}) {
    const c = this.ctx, osc = c.createOscillator(), amp = c.createGain(), end = this.shape(amp.gain, t, d, g, o); let last = osc;
    if (o.wave) osc.setPeriodicWave(o.wave); else osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.over ?? d));
    if (o.detune) osc.detune.setValueAtTime(o.detune, t);
    if (o.vib) { const l = c.createOscillator(), k = c.createGain(); l.frequency.value = o.rate || 5.4; k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(o.vib, t + .32); l.connect(k); k.connect(osc.detune); l.start(t); l.stop(end); }
    if (o.cut) { last = this.filter('lowpass', o.cut, o.q ?? .7); last.frequency.setValueAtTime(o.cut, t); if (o.cutTo) last.frequency.exponentialRampToValueAtTime(o.cutTo, t + (o.cutOver ?? d)); osc.connect(last); }
    last.connect(amp); this.route(amp, o); osc.start(t); osc.stop(end);
    return osc;
  }
  hiss(t, d, g, o = {}) {
    const src = this.ctx.createBufferSource(), q = this.filter(o.type || 'bandpass', o.f || 1000, o.q ?? 1), amp = this.ctx.createGain(), end = this.shape(amp.gain, t, d, g, o);
    src.buffer = this.noise; src.loop = true; q.frequency.setValueAtTime(o.f || 1000, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + (o.over ?? d));
    src.connect(q); q.connect(amp); this.route(amp, o); src.start(t, Math.random() * 1.8); src.stop(end);
  }
  // Anything that is struck: a second tone bends the first one, strongly at first, then less and less.
  bell(t, f, d, g, o = {}) {
    const m = this.ctx.createOscillator(), k = this.ctx.createGain(), fm = f * (o.ratio || 3.5);
    m.frequency.value = fm; k.gain.setValueAtTime(fm * (o.index ?? .7), t); k.gain.setTargetAtTime(0, t, (o.bright ?? d * .3) / 3);
    m.connect(k); k.connect(this.tone(t, f, d, g, o).frequency); m.start(t); m.stop(t + d + .02);
  }

  // ---- instruments: time, note (60 = middle C), length, strength ----
  guitar(t, m, g, o = {}) {
    const s = this.guitarStrings.reduce((a, b) => Math.abs(Math.log(b.f / hz(m))) < Math.abs(Math.log(a.f / hz(m))) ? b : a), src = this.ctx.createBufferSource(), amp = this.gain(g);
    src.buffer = s.buffer; src.playbackRate.value = hz(m) / s.f; if (o.d) amp.gain.setTargetAtTime(0, t + o.d, .04);
    src.connect(amp); this.route(amp, { wet: .16, ...o }); src.start(t); src.stop(t + (o.d ? o.d + .3 : 1.6));
  }
  strum(t, notes, g, d) { notes.forEach((m, i) => this.guitar(t + i * .009, m, g, { d, pan: (i - 1.5) * .12 })); }
  whistle(t, m, d, g) { this.tone(t, hz(m) * .97, d * .93, g, { to: hz(m), over: .05, a: .035, hold: true, r: .09, vib: 16, wet: .42 }); this.hiss(t, d * .9, g * .1, { f: hz(m), q: 6, a: .03, hold: true, wet: .1 }); }
  box(t, m, d, g, o = {}) { this.bell(t, hz(m), 1.5, g, { ratio: 5.4, index: .35, bright: .12, wet: .42, ...o }); this.tone(t, hz(m) * 2, .5, g * .22, { wet: .2 }); }
  vibes(t, m, d, g, o = {}) { this.bell(t, hz(m), Math.max(1, d * 1.6), g, { ratio: 4, index: .22, bright: .2, wet: .34, ...o }); }
  organ(t, m, d, g, o = {}) { this.tone(t, hz(m), d, g, { wave: this.pipes, a: .03, hold: true, r: .14, wet: .5, ...o }); }
  reed(t, m, d, g) { this.tone(t, hz(m), d * .9, g, { type: 'square', cut: 900, cutTo: 2100, cutOver: .09, a: .02, hold: true, r: .07, vib: 9, wet: .4 }); }
  ocarina(t, m, d, g) { this.tone(t, hz(this.lastNote || m), d * .95, g, { wave: this.flute, to: hz(m), over: .085, a: .05, hold: true, r: .16, vib: 26, rate: 6, wet: .6 }); this.lastNote = m; }
  horns(t, m, d, g) { for (const x of [-7, 6]) this.tone(t, hz(m), d * .92, g, { type: 'sawtooth', detune: x, cut: 700, cutTo: 2700, cutOver: .09, a: .025, hold: true, r: .1, vib: 7, wet: .32, pan: x * .03 }); }
  marimba(t, m, g, o = {}) { this.tone(t, hz(m), .55, g, { wet: .26, ...o }); this.tone(t, hz(m) * 3.98, .1, g * .32, { wet: .1, ...o }); }
  pad(t, notes, d, g, into = this.strings, type = 'sawtooth') { for (const m of notes) for (const x of [-8, 7]) this.tone(t, hz(m), d, g, { type, detune: x, a: Math.min(.5, d * .3), hold: true, r: .7, into }); }
  bass(t, m, d, g, o = {}) { this.tone(t, hz(m), d, g * .62, { type: 'triangle', cut: 620, cutTo: 240, a: .008, hold: true, r: .07, wet: .04, ...o }); }
  kick(t, g) { this.tone(t, 128, .26, g * .7, { to: 43, over: .1, wet: .03 }); this.hiss(t, .02, g * .16, { f: 1800, wet: 0 }); }
  rim(t, g) { this.tone(t, 1720, .035, g, { wet: .2 }); this.hiss(t, .025, g * .8, { f: 2500, q: 2.5, wet: .15 }); }
  brush(t, g, d = .16) { this.hiss(t, d, g, { f: 2300, q: .6, a: .01, wet: .2 }); }
  shaker(t, g) { this.hiss(t, .06, g, { type: 'highpass', f: 6200, a: .014, wet: .06, pan: .3 }); }
  drum(t, f, g) { this.tone(t, f * 1.5, .34, g, { to: f, over: .06, wet: .3 }); this.hiss(t, .05, g * .22, { f: f * 6, wet: .2 }); }
  tower(t, m, g, o = {}) { for (const [k, v, d] of [[.5, .5, 4.5], [1, 1, 3.4], [1.19, .5, 2.6], [1.5, .3, 2.2], [2, .55, 1.8], [2.74, .28, 1], [4.1, .16, .6]]) this.tone(t, hz(m) * k, d, g * v, { wet: .5, ...o }); }

  // ---- harmony ----
  pitch(n) { return this.song.key + this.song.mode[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7); }
  // The chord of this moment, packed into the octave above lo; rung climbs through it, octave after octave.
  tones(lo, n = 4, degree = this.degree) { const out = []; for (let i = 0; i < n; i++) out.push(lo + (((this.pitch(degree + i * 2) - lo) % 12) + 12) % 12); return out.sort((a, b) => a - b); }
  rung(lo, i, degree) { const c = this.tones(lo, 4, degree); return c[((i % 4) + 4) % 4] + 12 * Math.floor(i / 4); }
  get root() { return 34 + (((this.pitch(this.degree) - 34) % 12) + 12) % 12; }
  // The chord that is sounding right now, not the one written ahead.
  heard() { const t = this.now; while (this.changes.length > 1 && this.changes[1].t <= t) this.changes.shift(); return this.changes[0]?.degree ?? 0; }

  // ---- the player: writes notes a little ahead of time ----
  write(until) {
    if (!this.playing) return;
    if (this.t < this.now - .05) this.t = this.now + .05;
    while (this.t < until) {
      if (this.step % 8 === 0) {
        if (Band.SONGS[this.wish] !== this.song) { this.song = Band.SONGS[this.wish]; this.step = this.round = 0; this.tune(); }
        this.degree = this.song.chords[this.step / 8]; this.changes.push({ t: this.t, degree: this.degree });
      }
      const s = 30 / this.song.bpm / (this.ticking ? 1 + .05 * (this.pull - .3) : 1), i = this.step, t = this.t;
      this.song.play(this, i, t, s);
      if (this.round % 3 < 2 || this.wish === 7) for (const [at, n, d] of Band.TUNE) if (at === i) this.song.lead(this, t, this.pitch(n), d * s);
      if (this.ticking) this.pendulum(i, t, s);
      if (this.close) { if (i % 2 === 0) this.tone(t, 62, .16, .5, { to: 38, fx: true, wet: 0 }); if (i % 2 === 0) this.tone(t + .16, 54, .16, .34, { to: 34, fx: true, wet: 0 }); }
      this.t += s; if (++this.step === 64) { this.step = 0; this.round++; }
    }
  }
  tune() { for (const o of this.droneTones) this.glide(o.frequency, hz(24 + (this.song.key % 12) + 12) * o.k, .6, this.t); }
  // The clock at home. The deeper the ship, the more often it ticks between two beats.
  pendulum(i, t, s) {
    const q = this.pull, n = this.song === Band.SONGS[6] ? Math.max(2, q > 2.1 ? 4 : 2) : q > 2.1 ? 4 : q > 1.35 ? 2 : q > .8 ? 1 : q > .48 ? (i % 2 ? 0 : 1) : (i % 4 ? 0 : 1);
    for (let k = 0; k < n; k++) {
      const at = t + s * k / n, high = this.ticks++ % 2 === 0, g = (.05 + .018 * q) * (n > 2 ? .62 : n > 1 ? .8 : 1);
      this.tone(at, high ? 2350 : 1760, .03, g, { fx: true, wet: .1 }); this.hiss(at, .018, g * .8, { f: high ? 4200 : 3100, q: 3, fx: true, wet: .06 });
    }
    // Close to the hole home begins to glitter.
    if (q > 1) for (let k = 0; k < 2; k++) this.bell(t + s * k / 2, hz(this.rung(79, [0, 2, 1, 3, 2, 4, 3, 5][(i * 2 + k) % 8])), .3, .014 * Math.min(2, q - .9), { ratio: 7, index: .2, wet: .5, pan: k ? .5 : -.5 });
  }

  // ---- state ----
  begin(delay) { const t = this.now; this.playing = true; this.song = Band.SONGS[this.wish]; this.step = 63; this.round = 0; this.t = t + delay; this.changes = []; this.degree = this.song.chords[7]; this.lastNote = 0; this.tune(); }
  era(i) {
    this.wish = i;
    if (this.playing && this.ticking) { const s = Band.SONGS[i]; for (let k = 0; k < i; k++) this.tower(this.now + .04 + k * .46, 48 + (s.key % 12), .15, { fx: true }); }    // the clock strikes
  }
  // door: how much of the music comes through, as cut-off frequency. stage: how loud.
  through(door, stage, time = .25, t = this.now) { for (const l of this.lines) { this.glide(l.door.frequency, door, time, t); this.glide(l.stage.gain, stage, time, t); } }
  shut(on) { this.behind = on; if (on) this.through(950, .6, .18); else this.through(this.close ? 750 : this.open, 1, .2); }
  depth(pull, h, p) {
    this.pull = pull; this.p = p; if (this.now - (this.told ?? -1) < .09) return; this.told = this.now;
    this.drone.gain.setTargetAtTime(.02 + .034 * pull, this.now, .12); this.droneCut.frequency.setTargetAtTime(80 + 115 * pull, this.now, .12); this.jetCut.frequency.setTargetAtTime(380 + 520 * h, this.now, .1);
  }
  launch(sign) {
    const t = this.now; this.ticking = true; this.close = false; this.stopTape(false); this.shut(false); this.begin(sign ? 2.25 : 1.05); this.thrust(false);
    this.glide(this.drone.gain, .05, .8);
    if (sign) {                                      // the door sign falls: slide whistle and a gulp
      this.tone(t + .1, 1250, 2.05, .13, { to: 150, a: .05, hold: true, r: .04, vib: 40, rate: 7, fx: true, wet: .35 });
      this.tone(t + 2.2, 95, .3, .5, { to: 330, over: .12, fx: true, wet: .4 }); this.hiss(t + .2, 2, .06, { f: 500, to: 2600, a: 1.6, fx: true, wet: .4 });
    } else { this.hiss(t, 1.1, .13, { f: 260, to: 2400, a: .75, fx: true, wet: .4 }); this.tone(t, 70, 1, .16, { to: 420, a: .6, type: 'triangle', cut: 900, fx: true, wet: .4 }); }
  }
  thrust(on) { this.glide(this.jet.gain, on ? .115 : 0, on ? .03 : .08); if (on) this.hiss(this.now, .12, .07, { f: 900, to: 300, fx: true, wet: .1 }); }
  edge(on) { this.close = on; if (!this.behind) this.through(on ? 750 : this.open, 1, on ? .12 : .3); }
  pause(on) { this.ticking = !on; if (on) this.thrust(false); this.glide(this.drone.gain, on ? 0 : .05, .2); this.shut(on); }
  stopTape(on) {                                     // a tape that runs slower and slower: everything sinks
    const t = this.now, T = 2.7;
    for (const { tape: { delayTime: d } } of this.lines) { d.cancelScheduledValues(t); d.setValueAtTime(0, t); if (on) for (let i = 1; i <= 24; i++) d.linearRampToValueAtTime(.94 * T * Math.pow(i / 24, 2) / 2, t + T * i / 24); }
  }
  // Menu music: the same tune, heard through a closed door.
  wait(delay = .1) { this.ticking = this.close = false; this.wish = 7; this.stopTape(false); this.shut(true); this.begin(delay); this.glide(this.drone.gain, 0, .3); }

  // ---- what happens in flight ----
  pearl(streak) {
    const k = (streak - 1) % 18, i = k < 11 ? k : 21 - k, m = this.rung(67, i, this.heard()), t = this.now, pan = ((i % 5) - 2) * .12;
    this.bell(t, hz(m), .5, .19, { ratio: 2, index: .5, bright: .09, fx: true, wet: .36, pan }); this.tone(t, hz(m) * 3, .16, .045, { fx: true, wet: .3, pan });
  }
  shield() { [0, 2, 4, 6].forEach((k, i) => this.bell(this.now + i * .07, hz(this.rung(72, k, this.heard())), .8, .16, { ratio: 3, index: .4, fx: true, wet: .5 })); }
  dish() {
    const t = this.now, d = this.heard(); this.ding(t, .2);
    [0, 1, 2, 3, 4, 5, 7].forEach((k, i) => this.bell(t + .1 + i * .065, hz(this.rung(60, k, d)), .6, .13, { ratio: 2, index: .6, bright: .1, fx: true, wet: .4 }));
    for (const x of [.02, .2]) this.bell(t + x, 3100 + x * 1500, .25, .05, { ratio: 1.47, index: 1.2, fx: true, wet: .3 });       // fork on plate
  }
  near() { const t = this.now; this.hiss(t, .3, .6, { f: 3000, to: 420, q: 1.4, a: .05, fx: true, wet: .3 }); this.tone(t, 880, .22, .11, { to: 1760, over: .12, fx: true, wet: .3 }); }
  hit() {
    const t = this.now; this.tone(t, 190, .5, .75, { to: 38, over: .24, fx: true, wet: .2 }); this.hiss(t, .28, .5, { f: 900, to: 240, q: .6, fx: true, wet: .35 });
    for (const [k, f] of [[0, 1130], [.03, 1670], [.075, 940]]) this.bell(t + k, f, .4, .11, { ratio: 1.41, index: 2.2, fx: true, wet: .3 });
    this.through(420, .8, .01); this.through(this.close ? 750 : this.open, 1, .35, t + .5);
  }
  rescue() {
    const t = this.now; this.hiss(t, 1, .7, { f: 220, to: 3400, over: .7, a: .12, q: .7, fx: true, wet: .4 }); this.tone(t, 60, .9, .4, { to: 620, over: .7, type: 'sawtooth', cut: 300, cutTo: 2600, a: .06, fx: true, wet: .4 });
    [0, 2, 4, 5].forEach((k, i) => this.bell(t + .28 + i * .06, hz(this.rung(67, k, this.heard())), .5, .1, { ratio: 2, fx: true, wet: .5 }));
  }
  crash() {
    const t = this.now; this.playing = this.ticking = this.close = false; this.tone(t, 150, 1.6, .8, { to: 24, over: .7, fx: true, wet: .4 }); this.hiss(t, 1.3, .6, { f: 1400, to: 110, q: .5, fx: true, wet: .6 });
    for (let i = 0; i < 9; i++) this.bell(t + Math.random() * .5, 700 + Math.random() * 2600, .5, .07, { ratio: 1.41, index: 2, fx: true, wet: .5, pan: Math.random() * 1.4 - .7 });
    this.through(380, .7, .02); this.glide(this.jet.gain, 0, .03);
  }
  fall() {
    const t = this.now; this.playing = this.ticking = this.close = false; this.glide(this.jet.gain, 0, .05); this.stopTape(true);
    for (const l of this.lines) this.glide(l.stage.gain, 0, .55, t + 1.3);
    this.tone(t, 520, 3.4, .13, { to: 26, a: .1, vib: 24, rate: 4, fx: true, wet: .6 }); this.hiss(t, 3.6, .2, { f: 1700, to: 60, a: .5, q: .8, fx: true, wet: .7 });
    this.glide(this.drone.gain, .14, .8); this.glide(this.drone.gain, 0, .9, t + 2.3);
    this.later = t + 5.2;                            // after a moment of silence the waiting music is back, far away
  }

  // ---- mail: the bell of the shop door, then something of the sender ----
  shop(t, g = 1) { const d = this.heard(), a = hz(this.rung(84, 2, d)), b = hz(this.rung(84, 3, d)); [[0, a, 1], [.07, b, .7], [.15, a, .5], [.21, b, .32]].forEach(([k, f, v]) => this.bell(t + k, f, .9, .15 * v * g, { ratio: 2.76, index: .5, fx: true, wet: .5, pan: -.4 })); }
  ding(t, g) { this.bell(t, 2093, 1.8, g, { ratio: 2.41, index: .35, bright: .5, fx: true, wet: .4 }); this.tone(t, 4186, .7, g * .25, { fx: true, wet: .3 }); }
  mail(from) { const t = this.now; this.shop(t, from === 'kim' || from === 'enkelin' ? 1 : .6); this[`mail_${from}`]?.(t + .26); }
  mail_enkelin(t) { [0, 2, 4].forEach((k, i) => this.box(t + i * .13, this.rung(72, k, this.heard()), .3, .12, { fx: true })); }
  mail_post(t) { this.bell(t, 659, 1.1, .17, { ratio: 2, index: .3, fx: true }); this.bell(t + .34, 523, 1.4, .17, { ratio: 2, index: .3, fx: true }); }
  mail_bib(t) { for (let i = 0; i < 7; i++) this.hiss(t + i * .085 + Math.random() * .03, .03, .55, { f: 1500 + Math.random() * 1500, q: 2, fx: true, wet: .1 }); this.bell(t + .72, 2637, .7, .08, { ratio: 2.4, fx: true }); }
  mail_haus(t) { for (const k of [0, .19]) for (let i = 0; i < 9; i++) this.bell(t + k * 2.2 + i * .036, i % 2 ? 1480 : 1245, .12, .11, { ratio: 1.5, index: .6, fx: true, wet: .2 }); }
  mail_museum(t) { this.tone(t, 110, 2.6, .22, { fx: true, wet: .6 }); this.bell(t, 164, 2.8, .16, { ratio: 1.42, index: 1.1, bright: 2, fx: true, wet: .6 }); }
  mail_kult(t) { this.tower(t, 48 + (this.song.key % 12), .13, { fx: true }); this.pad(t + .1, this.tones(60, 3, this.heard()), 1.5, .05, this.choir); }
  mail_katzen(t) {                                   // meow
    const o = this.ctx.createOscillator(), amp = this.gain(0), end = this.shape(amp.gain, t, .42, .5, { a: .07, hold: true, r: .2 }); o.type = 'sawtooth';
    o.frequency.setValueAtTime(430, t); o.frequency.linearRampToValueAtTime(730, t + .2); o.frequency.linearRampToValueAtTime(410, end);
    for (const [q, v, ...f] of [[5, 1, 420, 1050, 480], [8, .5, 2100, 1750, 1000]]) { const b = this.filter('bandpass', f[0], q), g = this.gain(v); b.frequency.setValueAtTime(f[0], t); b.frequency.linearRampToValueAtTime(f[1], t + .22); b.frequency.linearRampToValueAtTime(f[2], end); o.connect(b); b.connect(g); g.connect(amp); }
    this.route(amp, { fx: true, wet: .25 }); o.start(t); o.stop(end);
  }
  mail_kraken(t) { this.bubbles(t, 9, .75, .34); }
  mail_auflauf(t) { this.bubbles(t, 3, .3, .32, .45); this.ding(t + .42, .13); }
  mail_sonne(t) { this.pad(t, this.tones(48, 4, this.heard()), 1.4, .05); this.hiss(t, 1.8, .14, { f: 300, to: 1800, a: .8, fx: true, wet: .6 }); }
  mail_stern(t) { this.bell(t, hz(96), 3, .1, { ratio: 2, index: .15, fx: true, wet: .8 }); this.bell(t + .5, hz(91), 3, .07, { ratio: 2, index: .15, fx: true, wet: .8 }); }
  mail_nachruf(t) { [0, .55].forEach((k, i) => this.tower(t + k, 43 - i * 2, .15, { fx: true })); }
  bubbles(t, n, time, g, low = 1) { for (let i = 0; i < n; i++) { const f = (260 + Math.random() * 420) * low; this.tone(t + i / n * time + Math.random() * .06, f, .11, g * (.6 + Math.random() * .4), { to: f * 2.6, over: .08, fx: true, wet: .25, pan: Math.random() - .5 }); } }

  // ---- fridge door: rubber lip, bottles, compressor ----
  fridge(open) {
    const t = this.now; this.tone(t, open ? 90 : 130, .16, .4, { to: open ? 150 : 60, over: .08, fx: true, wet: .1 }); this.hiss(t, .09, .2, { f: 700, q: .7, fx: true, wet: .1 });
    for (let i = 0; i < 4; i++) this.bell(t + .05 + i * .045, 1900 + Math.random() * 1700, .22, .035, { ratio: 1.6, index: .5, fx: true, wet: .2 });
    this.glide(this.hum.gain, open ? .05 : 0, .25, t + .2);
    if (open) { this.before = this.behind; this.shut(true); } else this.shut(this.before);
  }

  // ---- the end of everything ----
  evaporate() {
    const t = this.now; this.playing = this.ticking = this.close = false; this.through(this.open, .9, .1); this.glide(this.jet.gain, 0, .05); this.glide(this.drone.gain, .2, 1); this.rising = [];
    for (const [i, k] of [0, 2, 4, 6, 7, 9, 11].entries()) for (const x of [-9, 8]) this.rising.push(this.tone(t + i * .1, hz(this.pitch(k) - 12), 3.2 - i * .1, .045, { type: 'sawtooth', to: hz(this.pitch(k) + 12), detune: x, a: 2.4, hold: true, r: .02, cut: 400, cutTo: 7000, fx: true, wet: .4 }));
    this.hiss(t, 3.25, .3, { f: 400, to: 9000, a: 3, hold: true, r: .02, q: .8, fx: true, wet: .3 });
  }
  hush() { this.glide(this.drone.gain, 0, .02); this.through(this.open, 0, .02); this.ding(this.now, .05); }
  // The four notes, but the last one is missing.
  motif() { const t = this.now; this.song = Band.SONGS[0]; [[0, 4], [.42, 9], [1.35, 8]].forEach(([k, n]) => this.box(t + k, this.pitch(n) + 12, 1, .11, { fx: true, wet: .7 })); }
  simmer() { const t = this.now; for (let i = 0; i < 6; i++) this.bubbles(t + i * .62, 2, .3, .1, .5); this.tone(t, 98, 3.4, .1, { a: 1, hold: true, r: .3, fx: true, wet: .3 }); }
  pling() { this.ding(this.now, .34); }
  kindle() {
    const t = this.now; this.swell = this.gain(1); this.swell.connect(this.fx); const wet = this.gain(.4); this.swell.connect(wet); wet.connect(this.fxWet); const into = this.swell;
    this.hiss(t, 2.55, .5, { f: 90, to: 5200, a: 2.5, hold: true, r: .3, q: .5, into }); this.tone(t, 32, 2.55, .5, { to: 130, a: 2.2, hold: true, r: .3, into });
    [0, 4, 7, 9, 11, 14].forEach((n, i) => this.tone(t + i * .16, hz(this.pitch(n) - 12), 2.5 - i * .16, .06, { type: 'sawtooth', a: 1.9 - i * .16, hold: true, r: .3, cut: 200, cutTo: 6000, into }));
  }
  bang() {
    const t = this.now; if (this.swell) this.glide(this.swell.gain, 0, .03);
    this.tone(t, 120, 4.5, .75, { to: 20, over: 2, fx: true, wet: .3 }); this.hiss(t, 3.6, .42, { type: 'lowpass', f: 9000, to: 120, q: .4, fx: true, wet: .7 });
    this.song = Band.SONGS[0]; this.degree = 0; for (const [i, k] of [-14, -7, 0, 2, 4, 7, 9, 11, 14].entries()) for (const x of [-7, 6]) this.tone(t + .02, hz(this.pitch(k)), 3.8, .034, { type: 'sawtooth', detune: x, a: .02, cut: 5200, cutTo: 300, fx: true, wet: .6, pan: ((i % 3) - 1) * .5 });
    for (let i = 0; i < 26; i++) this.bell(t + .5 + i * .085, hz(this.rung(72, i % 13, 0)), .8, .05 * (1 - i / 34), { ratio: 3, index: .3, fx: true, wet: .8, pan: Math.sin(i) * .7 });
    this.wish = 0; this.behind = false; this.stopTape(false); this.through(this.open, 0, .01); this.begin(3.1); this.through(this.open, .85, .7, t + 3);
  }
}

// How the tune is dressed in each chapter. play writes the accompaniment for one step, i = 0 to 63; lead plays the tune.
Band.SONGS = [
  { // Waiting-room bossa nova
    bpm: 126, key: 60, mode: Band.MAJOR, chords: [0, 5, 1, 4, 2, 5, 1, 4], lead: (b, t, m, d) => b.whistle(t, m + 12, d, .085),
    play(b, i, t, s) {
      const k = i % 8;
      if ([0, 3, 6, 10, 13].includes(i % 16)) { b.strum(t, b.tones(55, 4), .3, s * 1.5); b.rim(t, .05); }
      if (k === 0 || k === 4) b.bass(t, b.root + (k ? 7 : 0), s * 2.5, .34); if (k === 3 || k === 7) b.bass(t, b.root + (k === 3 ? 7 : 0), s * .8, .24);
      b.shaker(t, k % 4 ? .035 : .06); b.shaker(t + s / 2, .024); if (k === 0) b.kick(t, .3);
    },
  },
  { // A lifetime: guitar, strings and a glockenspiel
    bpm: 106, key: 63, mode: Band.MAJOR, chords: [0, 3, 1, 4, 2, 5, 3, 4], lead: (b, t, m, d) => b.box(t, m + 12, d, .1),
    play(b, i, t, s) {
      const k = i % 8; b.guitar(t, b.rung(51, [0, 2, 3, 4, 5, 4, 3, 2][k]), .3, { pan: -.25 });
      if (k === 0) { b.pad(t, b.tones(55, 4), s * 7.4, .02); b.bass(t, b.root, s * 3.4, .32); b.kick(t, .24); } if (k === 4) b.bass(t, b.root + 7, s * 2.4, .25); if (k === 5) b.kick(t, .16);
      if (k === 2 || k === 6) b.brush(t, .1); if (k === 7) b.brush(t, .05, .08);
    },
  },
  { // History: a procession with organ, choir and reed pipe
    bpm: 100, key: 62, mode: Band.DORIAN, chords: [0, 3, 1, 6, 4, 3, 3, 4], lead: (b, t, m, d) => b.reed(t, m, d, .05),
    play(b, i, t, s) {
      const k = i % 8;
      if (k === 0) { for (const m of b.tones(55, 3)) b.organ(t, m, s * 7.6, .05); b.organ(t, b.root, s * 7.6, .09); if (i >= 32) b.pad(t, b.tones(62, 3), s * 7, .07, b.choir); }
      if (k === 0 || k === 4) b.drum(t, 74, .4); if (k === 3 || k === 6 || k === 7 && i % 16 > 8) b.drum(t, 128, .2);
      if (k === 4) b.bell(t, 3520, 1.2, .022, { ratio: 1.5, index: .4, wet: .6, pan: .4 }); if (i === 0) b.tower(t, b.root + 12, .1);
    },
  },
  { // After the humans: marimba, bubbles and something that sings in the dark
    bpm: 118, key: 64, mode: Band.LYDIAN, chords: [0, 1, 1, 0, 2, 5, 1, 4], lead: (b, t, m, d) => b.ocarina(t, m, d, .11),
    play(b, i, t, s) {
      const k = i % 8, six = [0, 3, 1, 4, 2, 5];
      for (const j of [0, 1]) b.marimba(t + j * s / 2, b.rung(52, six[(i * 2 + j) % 6]), (i * 2 + j) % 3 ? .09 : .15, { pan: j ? .3 : -.3 });
      if (k === 0) { b.pad(t, b.tones(52, 3), s * 7.4, .022); b.tone(t, hz(b.root + 12) * 1.1, s * 3, .22, { to: hz(b.root), over: .12, wet: .1 }); } if (k === 5) b.tone(t, hz(b.root + 7), s * 1.6, .17, { wet: .1 });
      if (k === 2 || k === 6) b.rim(t, .03); if (Math.random() < .14) { const f = 420 + Math.random() * 500; b.tone(t + Math.random() * s, f, .1, .07, { to: f * 2.4, over: .08, wet: .5, pan: Math.random() * 1.4 - .7 }); }
      if (i % 32 === 20) b.tone(t, 330, s * 9, .06, { to: 196, a: s * 3, vib: 40, rate: 3.4, wet: 1.2 });       // far away, something large
    },
  },
  { // The Sun closes: last orders at the disco
    bpm: 128, key: 60, mode: Band.MINOR, chords: [0, 5, 3, 6, 2, 5, 3, 4], lead: (b, t, m, d) => b.horns(t, m, d, .05),
    play(b, i, t, s) {
      const k = i % 8;
      if (k % 2 === 0) b.kick(t, .5); else b.hiss(t, .09, .09, { type: 'highpass', f: 7000, wet: .05, pan: -.2 }); if (k === 2 || k === 6) b.brush(t, .2, .2);
      b.tone(t, hz(b.root + (k % 2 ? 12 : 0)), s * .8, .15, { type: 'sawtooth', cut: 900, cutTo: 200, a: .004, hold: true, r: .04, wet: .03 });
      if (k === 0) b.pad(t, b.tones(58, 4), s * 7.6, .024); if (k === 3 || k === 6) for (const m of b.tones(67, 4)) b.tone(t, hz(m), .2, .04, { type: 'sawtooth', cut: 3200, cutTo: 700, wet: .3 });
    },
  },
  { // The last light: a music box in an empty universe
    bpm: 82, key: 56, mode: Band.MAJOR, chords: [5, 3, 1, 4, 2, 5, 3, 0], lead: (b, t, m, d) => b.box(t, m + 12, d, .15, { wet: .8 }),
    play(b, i, t, s) {
      const k = i % 8;
      if (k === 0) { b.vibes(t, b.root + 12, s * 6, .15, { wet: .6 }); b.pad(t, b.tones(51, 4), s * 7.8, .016); } if (k === 4) b.vibes(t, b.rung(55, 2), s * 3, .06, { wet: .7, pan: .3 });
      if (i % 16 === 0) b.hiss(t, s * 14, .035, { f: 420, to: 900, a: s * 7, q: 2.4, wet: .8 }); if (k === 0) b.kick(t, .16);
    },
  },
  { // The hole evaporates: a kitchen timer, and it is getting warm
    bpm: 140, key: 60, mode: Band.MAJOR, chords: [0, 5, 1, 4, 2, 5, 1, 4], lead: (b, t, m, d) => { b.box(t, m + 12, d, .1); if (b.p > 6.35) b.horns(t, m, d, .035); },
    play(b, i, t, s) {
      const k = i % 8, w = clamp(b.p - 6), low = 43;
      b.bass(t, low + (k % 4 === 3 ? 12 : 0), s * .72, .2 + .12 * w); if (k === 0) { b.pad(t, b.tones(55, 4), s * 7.6, .018 + .022 * w); if (w > .3) b.pad(t, b.tones(62, 3), s * 7, .05 + .05 * w, b.choir); }
      if (k % 4 === 0) b.kick(t, .3 + .2 * w); if (w > .5 && k % 2) b.shaker(t, .07); if (w > .72) for (const j of [0, 1]) b.brush(t + j * s / 2, .16 * (w - .66) * 3, .1);
      b.guitar(t, b.rung(60, [0, 2, 1, 3, 2, 4, 3, 5][k]), .15 + .1 * w, { pan: k % 2 ? .4 : -.4 });
    },
  },
  { // Menus: the same bossa nova on a home organ, on hold
    bpm: 112, key: 60, mode: Band.MAJOR, chords: [0, 5, 1, 4, 2, 5, 1, 4], lead: (b, t, m, d) => b.vibes(t, m, d, .2),
    play(b, i, t, s) {
      const k = i % 8; if ([0, 3, 6, 10, 13].includes(i % 16)) for (const m of b.tones(55, 3)) b.organ(t, m, s * .7, .06, { wet: .3 });
      if (k === 0 || k === 4) b.bass(t, b.root + (k ? 7 : 0), s * 2.5, .3); if (k === 3 || k === 7) b.bass(t, b.root + (k === 3 ? 7 : 0), s * .8, .2); b.shaker(t, k % 4 ? .03 : .05);
    },
  },
];

// The switch between the game and the band: no sound before the first click, none in the background, none when turned off.
const Sound = (() => {
  let ctx = null, band = null, on = false, away = false, era = 7, flying = false;
  function open() {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); band = new Band(ctx, matchMedia('(pointer: coarse)').matches); } catch { ctx = band = null; return; }
    setInterval(() => {
      if (!on || away || ctx.state !== 'running') return;
      if (band.later && band.now > band.later - .4) { const wait = band.later - band.now; band.later = 0; band.wait(Math.max(.05, wait)); }
      band.write(ctx.currentTime + .3);
    }, 70);
  }
  // Fades in or out, then lets the audio hardware rest.
  function apply() {
    if (!ctx) return;
    const live = on && !away; band.volume.gain.setTargetAtTime(live ? 1 : 0, ctx.currentTime, .06);
    if (live) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (!band.playing && !band.later) join(); }
    else setTimeout(() => { if (!on || away) ctx.suspend().catch(() => {}); }, 350);
  }
  // Finds its way into whatever the game is doing right now.
  function join() { if (!flying) { band.wait(); return; } band.wish = era; band.ticking = true; band.stopTape(false); band.shut(false); band.begin(.1); }
  function start(want) {
    const fresh = want && !on; on = want;
    if (on && !ctx) open();
    if (ctx && fresh && flying) join();
    apply();
  }
  const api = { start, sleep(hidden) { if (away !== hidden) { away = hidden; apply(); } }, get band() { return band; } };
  // Everything else goes straight to the band while it can be heard.
  for (const name of ['era', 'launch', 'thrust', 'mail', 'pearl', 'shield', 'dish', 'near', 'hit', 'rescue', 'edge', 'crash', 'fall', 'depth', 'pause', 'evaporate', 'hush', 'motif', 'simmer', 'pling', 'kindle', 'bang', 'fridge'])
    api[name] = (...a) => {
      if (name === 'era') era = a[0]; if (name === 'launch') flying = true; if (name === 'crash' || name === 'fall' || name === 'evaporate') flying = false;
      if (name === 'launch' && band) band.later = 0;
      if (on && !away && band) band[name](...a);
    };
  return api;
})();
