// Klang: lädt die Orchesteraufnahmen, spielt Töne mit nahtlosen Schleifen und stellt jede Gruppe in den Saal.

// Platz im Saal: pan links/rechts, tiefe vorn/hinten, breite (Streicher sitzen als Gruppe), g Grundlautstärke, hell Filterbereich
const PLACES = {
  violinen: { pan: -.52, tiefe: .12, breite: .26, g: 1.0, hz: [2400, 17000] },
  bratschen: { pan: .14, tiefe: .2, breite: .2, g: 1.05, hz: [1700, 13000] },
  celli: { pan: .5, tiefe: .12, breite: .2, g: 1.05, hz: [1300, 11000] },
  kontrabass: { pan: .74, tiefe: .36, breite: .12, g: 1.25, hz: [900, 7000] },
  harfe: { pan: -.74, tiefe: .34, breite: .16, g: .62, hz: [3200, 16000] },
  floeten: { pan: -.16, tiefe: .44, breite: .08, g: 1.02, hz: [3600, 17000] },
  oboen: { pan: .14, tiefe: .44, breite: .06, g: .95, hz: [2600, 15000] },
  klarinetten: { pan: -.2, tiefe: .54, breite: .07, g: 1, hz: [1900, 13000] },
  fagotte: { pan: .2, tiefe: .54, breite: .06, g: .98, hz: [1500, 10000] },
  hoerner: { pan: -.5, tiefe: .72, breite: .12, g: 1.2, hz: [1000, 9500] },
  trompeten: { pan: .24, tiefe: .74, breite: .08, g: .98, hz: [2000, 15000] },
  posaunen: { pan: .54, tiefe: .72, breite: .1, g: .92, hz: [900, 11000] },
  pauken: { pan: .04, tiefe: .78, breite: .05, g: 1.35, hz: [900, 9000] },
  glocken: { pan: -.36, tiefe: .7, breite: .12, g: 1.05, hz: [7000, 18000] },
  orgel: { pan: 0, tiefe: .95, breite: .4, g: .7, hz: [1800, 12000] },
};
// Instrumente ohne nennenswerte Höhen liegen mit halber Abtastrate im Speicher
const HALB = new Set(['kontrabass', 'pauken', 'fagotte', 'hoerner', 'posaunen', 'celli', 'klarinetten', 'orgel', 'harfe']);
const MAXV = { harfe: 26, floeten: 14, klarinetten: 14, violinen: 22, glocken: 16 };

const ORDNER = new URL('../samples/', import.meta.url);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const levelGain = v => (v <= .004 ? 0 : 10 ** ((-25 + 25 * Math.pow(v, .8)) / 20));

function halfband(src) {
  const T = 11, taps = [];
  for (let k = 1; k <= T; k += 2) taps.push([k, Math.sin(Math.PI * k / 2) / (Math.PI * k) * (.54 + .46 * Math.cos(Math.PI * k / (T + 1)))]);
  const n = src.length >> 1, out = new Float32Array(n);
  for (let i = T; i < n - T; i++) {
    const c = i * 2; let s = src[c] * .5;
    for (const [k, h] of taps) s += h * (src[c - k] + src[c + k]);
    out[i] = s;
  }
  return out;
}

export class Klang {
  constructor(ctx, { sparsam = false } = {}) {
    this.ctx = ctx; this.sparsam = sparsam; this.inst = {}; this.voices = {}; this.bus = {};
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.musik = g(.95); this.hallIn = g(1); this.hallOut = g(1.15); this.trocken = g(1); this.raum = g(1);
    const c = this.comp = ctx.createDynamicsCompressor(); c.threshold.value = -20; c.knee.value = 18; c.ratio.value = 2.7; c.attack.value = .02; c.release.value = .32;
    const l = this.limit = ctx.createDynamicsCompressor(); l.threshold.value = -4; l.knee.value = 2; l.ratio.value = 18; l.attack.value = .002; l.release.value = .14;
    this.master = g(.9); this.aus = g(1);
    this.trocken.connect(this.musik); this.hallOut.connect(this.musik); this.musik.connect(c); c.connect(l); this.raum.connect(l); l.connect(this.master); this.master.connect(this.aus); this.aus.connect(ctx.destination);
    this.pegel = ctx.createAnalyser(); this.pegel.fftSize = 1024; this.pegel.smoothingTimeConstant = .6; this.master.connect(this.pegel); this._buf = new Float32Array(1024);
    for (const [id, p] of Object.entries(PLACES)) {
      const b = this.bus[id] = { p, level: 0, solo: 1 };
      b.filt = ctx.createBiquadFilter(); b.filt.type = 'lowpass'; b.filt.Q.value = .3; b.filt.frequency.value = p.hz[0];
      b.lev = g(0); b.duck = g(1); b.in = [-1, 1].map(s => { const q = ctx.createStereoPanner(); q.pan.value = clamp(p.pan + s * p.breite, -1, 1); q.connect(b.filt); return q; });
      b.filt.connect(b.lev); b.lev.connect(b.duck);
      b.dry = g(p.g * (1 - .42 * p.tiefe)); b.wet = g(p.g * (.16 + .34 * p.tiefe)); b.duck.connect(b.dry); b.duck.connect(b.wet); b.dry.connect(this.trocken); b.wet.connect(this.hallIn);
      this.voices[id] = [];
    }
  }

  async load({ onBytes = () => {}, onReady = () => {}, order } = {}) {
    const ri = await fetch(new URL('index.json', ORDNER)); if (!ri.ok) throw new Error('Klangverzeichnis fehlt');
    const idx = this.idx = await ri.json();
    const names = order || Object.keys(idx), total = names.reduce((a, n) => a + idx[n].b, 0); let done = 0;
    const queue = names.slice(), ready = {};
    const get = async n => {
      const r = await fetch(new URL(idx[n].f, ORDNER)); if (!r.ok) throw new Error('Datei fehlt: ' + idx[n].f);
      if (!r.body) { const a = await r.arrayBuffer(); done += a.byteLength; onBytes(done / total); return a; }
      const rd = r.body.getReader(), parts = []; let len = 0;
      for (;;) { const { done: d, value } = await rd.read(); if (d) break; parts.push(value); len += value.length; done += value.length; onBytes(Math.min(1, done / total)); }
      const out = new Uint8Array(len); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
    };
    // drei Downloads gleichzeitig, aber immer nur eine Datei auf einmal entpacken: das schont den Speicher auf Handys
    let gate = Promise.resolve();
    const worker = async () => { while (queue.length) { const n = queue.shift(); const data = await get(n); gate = gate.then(() => this._unpack(n, data)).then(() => { ready[n] = 1; onReady(n); }); await gate; } };
    await Promise.all([worker(), worker(), worker()]);
  }

  async _unpack(name, data) {
    const ctx = this.ctx; const full = await new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); });
    const x = full.getChannelData(0), sr = full.sampleRate; let k = 0, m = 0;
    for (let i = 0; i < sr * .45; i++) { const a = Math.abs(x[i]); if (a > m) { m = a; k = i; } }
    const off = k / sr - .2; // jeder Browser schneidet MP3-Anfänge anders, das Klicksignal zeigt den wahren Versatz
    if (name === 'saal') return this._saal(full, off);
    let buf = full;
    if (HALB.has(name) || (this.sparsam && name !== 'glocken')) { const h = halfband(x); buf = ctx.createBuffer(1, h.length, sr / 2); buf.copyToChannel(h, 0); }
    const arts = {};
    for (const z of this.idx[name].z) ((arts[z.a] ||= [])[z.l] ||= []).push(z);
    for (const a of Object.values(arts)) for (const l of a) l && l.sort((p, q) => p.m - q.m);
    this.inst[name] = { buf, off, arts };
  }

  _saal(full, off) {
    const ctx = this.ctx, z = Object.fromEntries(this.idx.saal.z.map(q => [q.a, q])), sr = full.sampleRate;
    const cut = q => { const a = Math.round((q.s + off) * sr), n = Math.round(q.d * sr), b = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) b.copyToChannel(full.getChannelData(Math.min(c, full.numberOfChannels - 1)).subarray(a, a + n), c); return b; };
    this.saal = { ir: cut(z.ir), murmur: cut(z.murmur), applaus: cut(z.applaus), tap: cut(z.tap), loop: [z.murmur.ls - z.murmur.s, z.murmur.le - z.murmur.s] };
    this._raum();
  }
  _raum() { this.conv = this.ctx.createConvolver(); this.conv.buffer = this.saal.ir; this.hallIn.connect(this.conv); this.conv.connect(this.hallOut); }
  teile(k) { this.idx = k.idx; this.inst = k.inst; this.saal = k.saal; this._raum(); } // gleiche Aufnahmen in einem zweiten Kontext nutzen

  has(id) { return !!this.inst[id]; }
  zone(id, art, layer, m, nth = 0) {
    const A = this.inst[id].arts[art]; if (!A) return null; const L = A[layer] || A[0]; let best = null, sec = null;
    for (const z of L) { const d = Math.abs(z.m - m); if (!best || d < Math.abs(best.m - m)) { sec = best; best = z; } else if (!sec || d < Math.abs(sec.m - m)) sec = z; }
    return nth && sec && Math.abs(sec.m - m) < 5 ? sec : best;
  }

  // Ein einzelner Ton. dur fehlt: er klingt, bis end() gerufen wird.
  _one(id, art, midi, t, v, layer, o) {
    const I = this.inst[id], z = this.zone(id, art, layer, midi, o.nth), ctx = this.ctx; if (!z) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain(), loop = z.ls != null; s.buffer = I.buf;
    const rate = 2 ** ((midi - z.m) / 12 + (o.cents || 0) / 1200); s.playbackRate.value = rate; t = Math.max(t, ctx.currentTime);
    let from = z.s + I.off, a = o.a ?? (loop ? .07 : .002);
    if (loop) { s.loop = true; s.loopStart = z.ls + I.off; s.loopEnd = z.le + I.off; if (o.leg) from += Math.max(0, (z.at || 0) - .035); if (o.phase) from = z.ls + I.off + o.phase * (z.le - z.ls); }
    if (o.dur) a = Math.min(a, o.dur * .6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (o.swell && o.dur > a) { const w = o.dur - a; g.gain.setTargetAtTime(v * (1 + o.swell), t + a, w * .28); g.gain.setTargetAtTime(v * (1 - o.swell * .3), t + a + w * .62, w * .25); }
    s.connect(g); g.connect(this.bus[id].in[o.side ?? (Math.random() < .5 ? 0 : 1)]);
    s.start(t, from); if (!loop) s.stop(t + Math.min(z.d / rate, (o.dur && o.choke ? o.dur + .3 : 99)));
    const voice = { s, g, t, v, id, midi, art, ende: loop ? Infinity : t + z.d / rate, rate };
    voice.end = (te, rel = .25) => { if (voice.aus && voice.aus <= te) return; voice.aus = te = Math.max(te, t + a, ctx.currentTime); g.gain.cancelScheduledValues(te); g.gain.setTargetAtTime(0, te, rel / 3); try { s.stop(te + rel * 1.7); } catch {} voice.ende = Math.min(voice.ende, te + rel * 1.7); };
    voice.cents = (c, tt = ctx.currentTime, tau = .04) => s.playbackRate.setTargetAtTime(rate * 2 ** (c / 1200), tt, tau);
    if (o.dur && (loop || o.choke)) voice.end(t + o.dur, o.rel ?? .22);
    const list = this.voices[id]; list.push(voice); if (list.length > 8) this._trim(id, t); return voice;
  }
  _trim(id, t) {
    const list = this.voices[id] = this.voices[id].filter(v => v.ende > t), max = MAXV[id] || 16;
    if (list.length > max) for (const v of list.filter(q => !q.aus && q.ende !== Infinity).slice(0, list.length - max)) v.end(t, .12);
  }

  // Ton mit Lautstärkeschichten und, bei Streichern, zwei leicht verstimmten Pulten
  note(id, art, midi, t, o = {}) {
    if (!this.inst[id] || !this.inst[id].arts[art]) return { end() {} };
    const dyn = o.dyn ?? this.bus[id].level, L = this.inst[id].arts[art].length, v = (o.v ?? 1), hi = L > 1 ? smooth(.45, .74, dyn) : 0, out = [];
    const layers = L > 1 ? (hi < .03 ? [[0, 1]] : hi > .97 ? [[1, 1]] : [[0, Math.sqrt(1 - hi)], [1, Math.sqrt(hi)]]) : [[0, 1]];
    const pult = o.pult ?? 1;
    for (const [ly, w] of layers) for (let p = 0; p < pult; p++) {
      const q = pult > 1 ? { ...o, nth: p, side: p, cents: (o.cents || 0) + (p ? 5.5 : -5.5) + (Math.random() - .5) * 4, phase: art === 'trem' ? Math.random() * .8 : 0 } : { ...o, cents: (o.cents || 0) + (Math.random() - .5) * 3 };
      out.push(this._one(id, art, midi, t + (p ? .008 + Math.random() * .014 : 0), v * w * (pult > 1 ? .72 : 1), ly, q));
    }
    return { midi, voices: out, end: (te, rel) => { for (const x of out) x && x.end(te + Math.random() * .012, rel); } };
  }

  level(id, v, t = this.ctx.currentTime, tau = .12) {
    const b = this.bus[id], p = b.p; b.level = v; b.lev.gain.cancelScheduledValues(t); b.filt.frequency.cancelScheduledValues(t); b.lev.gain.setTargetAtTime(levelGain(v), t, tau);
    b.filt.frequency.setTargetAtTime(p.hz[0] * (p.hz[1] / p.hz[0]) ** clamp(v ** .9 + (b.hell || 0)), t, tau * 1.3);
  }
  duck(id, v, t = this.ctx.currentTime) { const g = this.bus[id].duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .25); }

  // Nebengeräusche des Saals
  murmeln(on, t = this.ctx.currentTime, fade = 2.5, v = .5) {
    if (!this.saal) return; const c = this.ctx;
    if (on && !this._mur) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.saal.murmur; s.loop = true; [s.loopStart, s.loopEnd] = this.saal.loop; g.gain.value = 0; s.connect(g); g.connect(this.raum); s.start(t, Math.random() * 8); this._mur = { s, g }; }
    if (this._mur) { this._mur.g.gain.cancelScheduledValues(t); this._mur.g.gain.setTargetAtTime(on ? v : 0, t, fade / 3); if (!on) { this._mur.s.stop(t + fade * 2); this._mur = null; } }
  }
  geraeusch(name, t = this.ctx.currentTime, v = 1, rate = 1) {
    if (!this.saal) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.saal[name]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(this.raum); s.start(t);
    return { end: (te, r = 1) => { g.gain.setTargetAtTime(0, te, r / 3); s.stop(te + r * 2); } };
  }
  klopfen() { const t = this.ctx.currentTime; this.geraeusch('tap', t, .5); }
  laut() { this.pegel.getFloatTimeDomainData(this._buf); let s = 0; for (const x of this._buf) s += x * x; return Math.sqrt(s / this._buf.length); }
  stille(t = this.ctx.currentTime, rel = .3) { for (const id in this.voices) { for (const v of this.voices[id]) v.end(t, rel); } }
}
