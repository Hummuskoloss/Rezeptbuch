// Klang: lädt die Orchesteraufnahmen, spielt Töne mit nahtlosen Schleifen und stellt jede Gruppe in den Saal.

// Platz im Saal: pan links/rechts, tiefe vorn/hinten, breite (nur Einzelinstrumente, die Gruppen sind stereo aufgenommen), g Grundlautstärke, hz Filterbereich von leise bis laut, hall mehr oder weniger Saal, luft Bogengeräusch und Glanz in den Höhen (dB), nase der enge Ton um 1,5 kHz (dB), bauch die Wärme um 350 Hz (dB), steg das Strahlen um 2,8 kHz, an dem man eine Geige erkennt (dB), gemessen an Originalaufnahmen derselben Stücke
const PLACES = {
  violinen: { pan: -.34, tiefe: .16, g: 1.2, hz: [8000, 17000], hall: 1.3, luft: -3.2, nase: -2, steg: 2 },
  bratschen: { pan: .16, tiefe: .26, g: 0.85, hz: [5200, 16000], hall: 1.3, luft: 1 },
  celli: { pan: .36, tiefe: .16, g: 0.84, hz: [4200, 14000], hall: 1.25, luft: 1 },
  kontrabass: { pan: .5, tiefe: .38, g: 0.74, hz: [1600, 8000] },
  solovioline: { pan: -.2, tiefe: .06, breite: 0, g: 1.2, hz: [5400, 14500], hall: 1.4, luft: -8, nase: -4, bauch: 1.4, steg: 1.2 },
  solocello: { pan: .3, tiefe: .06, breite: 0, g: 1.5, hz: [3400, 11000], hall: 1.35, luft: -4, bauch: 1.5 },
  schwebe: { pan: 0, tiefe: .42, breite: .6, g: .38, hz: [4200, 12000], hall: 1.1 },
  harfe: { pan: -.62, tiefe: .36, breite: .16, g: 0.56, hz: [3600, 15000] },
  fluegel: { pan: -.12, tiefe: .1, g: 1.15, hz: [1700, 16000], luft: -4 },
  cembalo: { pan: .06, tiefe: .3, breite: .12, g: 0.42, hz: [4500, 14000] },
  celesta: { pan: -.42, tiefe: .5, breite: .1, g: 0.66, hz: [4600, 16000] },
  floeten: { pan: -.14, tiefe: .46, breite: .07, g: 1.15, hz: [4600, 14000], bauch: 1 },
  oboen: { pan: .12, tiefe: .46, breite: .05, g: 1.2, hz: [3400, 11000], nase: -4.5, bauch: 1.5 },
  klarinetten: { pan: -.17, tiefe: .55, breite: .06, g: 1.25, hz: [2800, 10000], nase: -3, bauch: 1.5 },
  fagotte: { pan: .18, tiefe: .55, breite: .06, g: 1.05, hz: [2300, 9000], nase: -3.5, bauch: 1 },
  hoerner: { pan: -.4, tiefe: .74, g: 0.8, hz: [1700, 10000] },
  trompeten: { pan: .2, tiefe: .76, g: 1.15, hz: [2400, 12000], nase: -2.5, bauch: 1 },
  posaunen: { pan: .44, tiefe: .74, g: 0.95, hz: [1500, 11000] },
  pauken: { pan: .04, tiefe: .8, breite: .05, g: 1.15, hz: [1100, 9000] },
  glocken: { pan: -.34, tiefe: .72, breite: .12, g: .9, hz: [7000, 17000] },
  chor: { pan: 0, tiefe: .84, breite: .34, teilt: 62, g: 1, hz: [850, 15000], hall: 1.25 }, // Frauen links, Männer rechts. Leise schließt der Filter den Mund zum Summen
  orgel: { pan: 0, tiefe: .95, breite: .4, g: .7, hz: [1800, 10000] },
};
// Instrumente ohne nennenswerte Höhen liegen mit halber Abtastrate im Speicher. Der Browser rechnet sie schon beim Entpacken um, nebenher, ohne das Spiel aufzuhalten
const HALB = new Set(['kontrabass', 'pauken', 'fagotte', 'hoerner', 'posaunen', 'celli', 'klarinetten', 'orgel', 'harfe', 'bratschen', 'fluegel', 'trompeten', 'solocello', 'saal', 'chor']);
const MAXV = { harfe: 26, chor: 24, floeten: 14, klarinetten: 14, violinen: 22, glocken: 16, fluegel: 34, cembalo: 18, solovioline: 5, solocello: 5, schwebe: 9 };
const REIHUM = new Set(['spic', 'pizz']); // bei kurzen Tönen sind die beiden Lagen zwei verschiedene Bogenstriche, keine Lautstärken

const ORDNER = new URL('../samples/', import.meta.url);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// Ein Filter, der seine Kurve nur einmal je Block neu berechnet (375-mal in der Sekunde) statt für jeden Abtastwert: nicht zu hören, aber viel billiger
const sparsam = f => { for (const p of [f.frequency, f.detune, f.Q, f.gain]) try { p.automationRate = 'k-rate'; } catch {} return f; };
export const levelGain = v => (v <= .004 ? 0 : 10 ** ((-25 + 25 * Math.pow(v, .8)) / 20));

// Fouriertransformation an Ort und Stelle, Winkel und Reihenfolge aus Tabellen
function fourier(N) {
  const C = new Float64Array(N / 2), S = new Float64Array(N / 2), U = new Uint32Array(N); for (let i = 0; i < N / 2; i++) { C[i] = Math.cos(2 * Math.PI * i / N); S[i] = -Math.sin(2 * Math.PI * i / N); } for (let i = 1; i < N; i++) U[i] = U[i >> 1] >> 1 | (i & 1 ? N >> 1 : 0);
  return (re, im) => {
    for (let i = 1; i < N; i++) { const j = U[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let h = 1, z = N >> 1; h < N; h <<= 1, z >>= 1) for (let a = 0; a < N; a += h << 1) for (let k = 0, w = 0; k < h; k++, w += z) { const i = a + k, j = i + h, x = re[j] * C[w] - im[j] * S[w], y = re[j] * S[w] + im[j] * C[w]; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
  };
}

// Der Nachhall eines großen Saals: dichtes Rauschen, das in jeder Tonlage anders lange ausklingt, links und rechts unabhängig.
// Bewusst ohne einzelne Echos: die färben Streicher metallisch.
function saalantwort(ctx, { sek, bis, vor, auf, rt, ton }) { // bis: danach ist der Hall zu leise, um ihn noch zu rechnen
  const sr = ctx.sampleRate, n = Math.round(sek * sr), m = Math.round(bis * sr), b = ctx.createBuffer(2, m, sr), HZ = [90, 180, 355, 710, 1400, 2800, 5600, 11000], GLEICH = [.7, .5, .25, .1, 0, 0, 0, 0]; let s = 20260;
  const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; }, i0 = Math.round(vor * sr), aus = [new Float32Array(n), new Float32Array(n)];
  HZ.forEach((hz, k) => {
    if (hz > sr * .45) return; const w = 2 * Math.PI * hz / sr, al = Math.sin(w) / (2 * 1.41), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, g = 10 ** (ton[k] / 20), ab = Math.exp(-6.91 / (rt[k] * sr)), au = Math.exp(-1 / (auf * sr)), ge = GLEICH[k], u = Math.sqrt(1 - ge * ge);
    const X1 = [0, 0], X2 = [0, 0], Y1 = [0, 0], Y2 = [0, 0]; let e = g, h = 1;
    for (let i = i0; i < n; i++) { const m = r(), ein = e * (1 - h); e *= ab; h *= au; for (let c = 0; c < 2; c++) { const x = m * ge + r() * u, y = b0 * (x - X2[c]) - a1 * Y1[c] - a2 * Y2[c]; X2[c] = X1[c]; X1[c] = x; Y2[c] = Y1[c]; Y1[c] = y; aus[c][i] += y * ein; } }
  });
  let q = 0; for (const a of aus) for (let i = 0; i < n; i++) q += a[i] * a[i]; q = 1 / Math.sqrt(q / 2); aus.forEach((a, c) => { const z = b.getChannelData(c); for (let i = 0; i < m; i++) z[i] = a[i] * q * Math.min(1, (m - i) / (sr * .3)); }); return b;
}

export class Klang {
  constructor(ctx) {
    this.ctx = ctx; this.inst = {}; this.voices = {}; this.bus = {}; this.rr = 0;
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; }, tief = (typ, hz, db) => { const f = ctx.createBiquadFilter(); f.type = typ; f.frequency.value = hz; if (db != null) f.gain.value = db; else f.Q.value = .4; return sparsam(f); };
    this.musik = g(.5); this.hallIn = g(1); this.hallOut = g(1); this.fernOut = g(0); this.trocken = g(1); this.raum = g(1); this.schleier = tief('lowpass', 18000); this.luft = tief('highshelf', 6500, -.5); this.glut = tief('peaking', 330, 0); this.glut.Q.value = .5; this.hallTon = tief('lowpass', 16000);
    const c = this.comp = ctx.createDynamicsCompressor(); c.threshold.value = -17; c.knee.value = 20; c.ratio.value = 1.9; c.attack.value = .03; c.release.value = .4;
    const l = this.limit = ctx.createDynamicsCompressor(); l.threshold.value = -4; l.knee.value = 2; l.ratio.value = 18; l.attack.value = .002; l.release.value = .14;
    this.master = g(.9); this.aus = g(1);
    this.trocken.connect(this.schleier); this.schleier.connect(this.luft); this.hallOut.connect(this.hallTon); this.fernOut.connect(this.hallTon); this.hallTon.connect(this.luft); this.luft.connect(this.glut); this.glut.connect(this.musik);
    // Dampf: Der Klang läuft zweimal, ganz langsam gegeneinander wandernd, durch den Nebel. So verliert er seine Umrisse, ohne in Hall zu versinken
    const lfo = (hz, tiefe, ziel) => { const o = ctx.createOscillator(), w = g(tiefe); o.frequency.value = hz; o.connect(w); w.connect(ziel); o.start(); return w; }; this.wolke = g(0); this.neblig = g(1); const fern = tief('lowpass', 3000), hoch = tief('highpass', 170); this.nebelEin = hoch; hoch.connect(this.wolke); for (const [seite, zeit, hz, weg] of [[-.8, .023, .109, .0034], [.8, .037, .079, .0046]]) { const d = ctx.createDelay(.1), q = ctx.createStereoPanner(); d.delayTime.value = zeit; q.pan.value = seite; lfo(hz, weg, d.delayTime); this.wolke.connect(d); d.connect(q); q.connect(fern); } fern.connect(this.neblig); this.ziehen = lfo(.063, 0, this.schleier.detune); this.ziehen.disconnect(); this._enger(this.musik, c, .86, .14); c.connect(l); this.raum.connect(l); l.connect(this.master); this.master.connect(this.aus); this.aus.connect(ctx.destination);
    this.pegel = ctx.createAnalyser(); this.pegel.fftSize = 1024; this.pegel.smoothingTimeConstant = .6; this.master.connect(this.pegel); this._buf = new Float32Array(1024);
    // Der Hall füllt den ganzen Raum: jede Seite bekommt auch einen Teil der anderen
    const sp = ctx.createChannelSplitter(2), me = this.hallMix = ctx.createChannelMerger(2); this.hallIn.channelCount = 2; this.hallIn.channelCountMode = 'explicit'; this.hallIn.connect(sp); for (const a of [0, 1]) for (const z of [0, 1]) { const q = g(a === z ? .84 : .54); sp.connect(q, a); q.connect(me, 0, z); }
    for (const [id, p] of Object.entries(PLACES)) {
      const b = this.bus[id] = { p, level: 0 };
      b.filt = ctx.createBiquadFilter(); b.filt.type = 'lowpass'; b.filt.Q.value = .3; b.filt.frequency.value = p.hz[0]; sparsam(b.filt);
      b.lev = g(0); b.duck = g(1); b.in = (p.breite ? [-1, 1] : [0]).map(s => { const q = ctx.createStereoPanner(); q.pan.value = clamp(p.pan + s * (p.breite || 0), -1, 1); q.connect(b.filt); return q; });
      let ende = b.filt; if (p.bauch) { const w = tief('peaking', 350, p.bauch); w.Q.value = .6; ende.connect(w); ende = w; } if (p.luft) { const h = tief('highshelf', 4600, p.luft); ende.connect(h); ende = h; } if (p.steg) { const s = tief('peaking', 2800, p.steg); s.Q.value = .8; ende.connect(s); ende = s; } if (p.nase) { const n = tief('peaking', 1550, p.nase); n.Q.value = 1.8; ende.connect(n); ende = n; } ende.connect(b.lev); b.lev.connect(b.duck);
      b.dry = g(p.g * (.92 - .42 * p.tiefe)); b.wet = g(p.g * (p.hall || 1) * (.34 + .34 * p.tiefe)); b.duck.connect(b.dry); b.duck.connect(b.wet); b.dry.connect(this.trocken); b.wet.connect(this.hallIn);
      this.voices[id] = [];
    }
  }

  // Ein Rest jeder Seite gehört auch der anderen, wie bei zwei Mikrofonen über dem Dirigenten
  _enger(von, nach, a, b) { const c = this.ctx, sp = c.createChannelSplitter(2), me = c.createChannelMerger(2); von.channelCount = 2; von.channelCountMode = 'explicit'; von.connect(sp); for (const i of [0, 1]) for (const j of [0, 1]) { const g = c.createGain(); g.gain.value = i === j ? a : b; sp.connect(g, i); g.connect(me, 0, j); } me.connect(nach); }

  // Lädt die ersten Aufnahmen und kehrt zurück; der Rest kommt im Hintergrund nach (this.rest)
  async load({ onBytes = () => {}, onReady = () => {}, order, erst } = {}) {
    const ri = await fetch(new URL('index.json', ORDNER)); if (!ri.ok) throw new Error('Sample index missing');
    const idx = this.idx = await ri.json(), names = order || Object.keys(idx), vorn = names.slice(0, erst || names.length), total = vorn.reduce((a, n) => a + idx[n].b, 0); let done = 0;
    this._raum();
    const holen = async n => {
      const zaehlt = vorn.includes(n), r = await fetch(new URL(idx[n].f, ORDNER)); if (!r.ok) throw new Error('File missing: ' + idx[n].f);
      if (!r.body) { const a = await r.arrayBuffer(); if (zaehlt) onBytes((done += a.byteLength) / total); return a; }
      const rd = r.body.getReader(), parts = []; let len = 0;
      for (;;) { const { done: d, value } = await rd.read(); if (d) break; parts.push(value); len += value.length; if (zaehlt) onBytes(Math.min(1, (done += value.length) / total)); }
      const out = new Uint8Array(len); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
    };
    // drei Downloads gleichzeitig, aber immer nur eine Datei auf einmal entpacken, das schont den Speicher
    let gate = Promise.resolve(); const lauf = async liste => { const queue = liste.slice(), worker = async () => { while (queue.length) { const n = queue.shift(); let data; try { data = await holen(n); } catch (e) { data = await holen(n); } gate = gate.then(() => this._unpack(n, data)).then(() => onReady(n)); await gate; } }; await Promise.all([worker(), worker(), worker()]); };
    await lauf(vorn); this.rest = lauf(names.slice(vorn.length)); this.rest.catch(() => {});
  }

  async _unpack(name, data) {
    const ctx = this.ctx, halb = HALB.has(name) && ctx.sampleRate > 40000, werk = halb ? new OfflineAudioContext(2, 1, ctx.sampleRate / 2) : ctx; const full = await new Promise((ok, no) => { const p = werk.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); });
    const x = full.getChannelData(0), sr = full.sampleRate; let k = 0, m = 0;
    for (let i = 0; i < sr * .45; i++) { const a = Math.abs(x[i]); if (a > m) { m = a; k = i; } }
    const off = k / sr - .2; // jeder Browser schneidet MP3-Anfänge anders, das Klicksignal zeigt den wahren Versatz
    const ein = this.idx[name].k === 1 || full.numberOfChannels < 2;
    let buf = full; if (ein && full.numberOfChannels > 1) { buf = ctx.createBuffer(1, full.length, sr); buf.copyToChannel(x, 0); }
    if (name === 'saal') return this._saal(buf, off);
    const arts = {}; for (const z of this.idx[name].z) ((arts[z.a] ||= [])[z.l] ||= []).push(z);
    for (const a of Object.values(arts)) for (const l of a) l && l.sort((p, q) => p.m - q.m);
    this.inst[name] = { buf, off, arts }; if (name === 'violinen') this.traum = this._schwebe().catch(() => {});
  }

  _saal(full, off) {
    const ctx = this.ctx, sr = full.sampleRate, S = this.saal = {};
    for (const q of this.idx.saal.z) { const a = Math.round((q.s + off) * sr), n = Math.round(q.d * sr), b = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) b.copyToChannel(full.getChannelData(Math.min(c, full.numberOfChannels - 1)).subarray(a, a + n), c); S[q.a] = b; if (q.a === 'murmur') S.loop = [q.ls - q.s, q.le - q.s]; }
  }
  _raum() {
    const ctx = this.ctx, falt = o => { const c = ctx.createConvolver(); c.normalize = false; c.buffer = saalantwort(ctx, o); return c; };
    this.conv = falt({ sek: 2.7, bis: 2.4, vor: .016, auf: .02, rt: [2.4, 2.35, 2.25, 2.1, 1.95, 1.6, 1.1, .65], ton: [-2, -1, 0, 0, -.5, -2, -5.5, -11] }); this.hallMix.connect(this.conv); this.conv.connect(this.hallOut);
    this.fern = falt({ sek: 5.4, bis: 4.4, vor: .04, auf: .11, rt: [5, 5, 4.8, 4.4, 3.6, 2.4, 1.2, .6], ton: [-4, -1, 0, 0, -2, -7, -14, -22] }); this.fern.connect(this.fernOut); this.fernAn = false;
  }
  // Dampf rückt alles hinter einen Schleier: Die Kanten verschwinden, der Klang wandert langsam in sich, und der Saal bleibt dabei fast so trocken wie zuvor.
  // saal unter 1 ist ein kleinerer Raum mit weniger Nachhall, glanz hebt oder senkt die Höhen (dB)
  dampf(x, t = this.ctx.currentTime, tau = .5, saal = 1, glanz = 0) {
    this._saal = saal; const S = saal + (1 - saal) * .4 * x ** 3, laut = 1 + .55 * (1 - S), p = (n, v) => { n.cancelScheduledValues(t); n.setTargetAtTime(v, t, tau); }, q = x * x; this._licht = [glanz, x]; p(this.trocken.gain, laut * (1 - .32 * q)); p(this.wolke.gain, .74 * x ** 1.6);
    p(this.hallOut.gain, laut * S * (.8 - .06 * x)); p(this.fernOut.gain, this.sparen ? 0 : .13 * clamp((q - .25) / .75)); this._nebel(x, t); p(this.schleier.frequency, 18000 * .115 ** (x ** 1.5)); p(this.hallTon.frequency, 16000 * .16 ** x); p(this.ziehen.gain, 1100 * q); this._farbe(t, tau);
  }
  // Wolke und Fernhall rechnen auch, wenn niemand sie hört. Deshalb hängen sie nur am Klang, solange Dampf da ist
  _nebel(x, t) {
    const W = x > .02 && !(this.sparen > 1), F = x > .5 && !this.sparen; if (W && !this.wolkeAn) { this.trocken.connect(this.nebelEin); this.neblig.connect(this.luft); this.ziehen.connect(this.schleier.detune); } if (F && !this.fernAn) this.hallMix.connect(this.fern); if (W) this.wolkeAn = true; if (F) this.fernAn = true; this._klar = W && F ? 0 : t + 3;
  }
  _lichten(t) { if (!this._klar || t < this._klar) return; const x = this._licht?.[1] || 0; this._klar = 0; if (this.wolkeAn && (x <= .02 || this.sparen > 1)) { this.trocken.disconnect(this.nebelEin); this.neblig.disconnect(); this.ziehen.disconnect(); this.wolkeAn = false; } if (this.fernAn && (x <= .5 || this.sparen)) { this.hallMix.disconnect(this.fern); this.fernAn = false; } }
  // Reißt der Ton ab, weil der Rechner nicht nachkommt, gibt der Klang etwas Glanz auf: erst den Fernhall, dann die Wolke, und weniger Töne klingen übereinander aus. Der Browser zählt die Lücken mit, wo er es kann
  wache(t = this.ctx.currentTime) {
    this._lichten(t); const s = this.ctx.playbackStats, n = s?.underrunEvents ?? s?.fallbackFramesEvents; if (n == null || t < (this._wt || 0)) return; this._wt = t + 1.5; const neu = n - (this._wn ?? n); this._wn = n; if (neu > 2 && (this.sparen || 0) < 2) { this.sparen = (this.sparen || 0) + 1; const [glanz, x] = this._licht || [0, 0]; this.dampf(x, t, .8, this._saal, glanz); }
  }
  // Sehnsucht: streng klingt schlank und hell, schwärmend dunkel und voll
  waerme(x, t = this.ctx.currentTime, tau = .5) { this._sehn = x; this._farbe(t, tau); }
  _farbe(t, tau) { const [glanz, d] = this._licht || [0, 0], x = this._sehn ?? .4, p = (n, v) => { n.cancelScheduledValues(t); n.setTargetAtTime(v, t, tau); }; p(this.luft.gain, glanz + .6 - 1.7 * x); p(this.glut.gain, -1.4 + 3.6 * x + .8 * d); }

  // Ein Schleier aus Flageoletten für den Dampf, aus den echten Geigen gewonnen: Ihr Obertonbild bleibt, der Bogenstrich löst sich auf (Phasen zufällig, Ränder schließen nahtlos)
  async _schwebe() {
    const I = this.inst.violinen; if (!I || this.inst.schwebe) return; const ctx = this.ctx, sr = I.buf.sampleRate, N = sr > 30000 ? 16384 : 8192, hop = N / 4, L = hop * Math.round(sr * 5.5 / hop), Z = I.arts.sus[0].filter(z => z.m > 72), buf = ctx.createBuffer(2, L * Z.length, sr), zonen = [], fen = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
    const fft = fourier(N), re = new Float32Array(N), im = new Float32Array(N), pause = () => new Promise(r => (typeof document !== 'undefined' && !(ctx instanceof OfflineAudioContext) ? setTimeout(r) : r()));
    for (const [n, z] of Z.entries()) {
      const x = I.buf.getChannelData(0), von = Math.round((z.ls + I.off) * sr), weit = Math.max(1, Math.round((z.le - z.ls) * sr) - N), f0 = 440 * 2 ** ((z.m - 69) / 12), B = [];
      for (let a = 0; a < 6; a++) { const o = von + Math.round(weit * a / 5); for (let i = 0; i < N; i++) re[i] = (x[o + i] || 0) * fen[i]; im.fill(0); fft(re, im); const m = new Float32Array(N / 2); for (let i = 1; i < N / 2; i++) { const h = i * sr / N / f0; m[i] = h < .7 ? 0 : Math.hypot(re[i], im[i]) * Math.min(1, h ** -.9); } B.push(m); } await pause();
      // Links und rechts sind zwei reelle Klänge: Einer reist im Realteil, der andere im Imaginärteil derselben Transformation
      const s0 = n * L, Y = [buf.getChannelData(0), buf.getChannelData(1)]; for (let a = 0; a * hop < L; a++) {
        const p = B[a * 5 % 6], q = B[(a * 5 + 2) % 6]; re[0] = im[0] = re[N / 2] = im[N / 2] = 0; for (let i = 1; i < N / 2; i++) { const v = Math.random() * 6.2832, w = Math.random() * 6.2832, a1 = p[i] * Math.cos(v), b1 = p[i] * Math.sin(v), a2 = q[i] * Math.cos(w), b2 = q[i] * Math.sin(w); re[i] = a1 - b2; im[i] = b1 + a2; re[N - i] = a1 + b2; im[N - i] = a2 - b1; }
        fft(re, im); for (let i = 0; i < N; i++) { const j = s0 + (a * hop + i) % L; Y[0][j] += re[i] * fen[i]; Y[1][j] += im[i] * fen[i]; } if (!(a % 5)) await pause();
      }
      for (const y of Y) { let q = 0; for (let i = 0; i < L; i++) q += y[s0 + i] ** 2; q = .085 / Math.sqrt(q / L + 1e-20); for (let i = 0; i < L; i++) y[s0 + i] *= q;
      } zonen.push({ a: 'sus', l: 0, m: z.m, s: n * L / sr, d: L / sr, ls: n * L / sr, le: (n + 1) * L / sr });
    }
    this.inst.schwebe = { buf, off: 0, arts: { sus: [zonen] } };
  }

  teile(k) { this.idx = k.idx; this.inst = k.inst; this.saal = k.saal; this._raum(); this.rest = Promise.resolve(); } // gleiche Aufnahmen in einem zweiten Kontext nutzen

  has(id) { return !!this.inst[id]; }
  zone(id, art, layer, m) { const A = this.inst[id].arts[art]; if (!A) return null; const L = A[layer] || A[0]; let best = null; for (const z of L) if (!best || Math.abs(z.m - m) < Math.abs(best.m - m)) best = z; return best; }

  // Ein einzelner Ton. dur fehlt: er klingt, bis end() gerufen wird.
  _one(id, art, midi, t, v, layer, o) {
    const I = this.inst[id], z = this.zone(id, art, layer, midi), ctx = this.ctx; if (!z) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain(), loop = z.ls != null; s.buffer = I.buf;
    const rate = 2 ** ((midi - z.m) / 12 + (o.cents || 0) / 1200); t = Math.max(t, ctx.currentTime);
    if (o.gliss) { s.playbackRate.setValueAtTime(rate * 2 ** (o.gliss / 12), t); s.playbackRate.setTargetAtTime(rate, t + .02, o.gleit || .035); } else s.playbackRate.value = rate;
    let from = z.s + I.off, a = o.a ?? (loop ? .07 : .002);
    if (loop) { s.loop = true; s.loopStart = z.ls + I.off; s.loopEnd = z.le + I.off; const at = z.at || 0; from += Math.max(0, at - (o.leg ? .04 : Math.max(a, Math.min(.34, (o.dur ?? 2) * .16)))); if (z.rs && o.leg) from += Math.random() * .8; if (o.phase) from = z.ls + I.off + o.phase * (z.le - z.ls); }
    if (o.dur) a = Math.min(a, o.dur * .6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (o.swell && o.dur > a) { const w = o.dur - a; g.gain.setTargetAtTime(v * (1 + o.swell), t + a, w * .28); g.gain.setTargetAtTime(v * (1 - o.swell * .3), t + a + w * .62, w * .25); }
    const eing = this.bus[id].in, P = this.bus[id].p, ein = eing[(o.side ?? (P.teilt ? +(midi < P.teilt) : Math.random() < .5 ? 0 : 1)) % eing.length]; s.connect(g); g.connect(ein);
    s.start(t, from); if (!loop) s.stop(t + Math.min(z.d / rate, (o.dur && o.choke ? o.dur + (o.rel ?? .3) * 2 : 99)));
    let beb; if (o.vib && o.dur > .4) { beb = ctx.createOscillator(); const w = ctx.createGain(), ab = t + Math.min(.32, o.dur * .3); beb.frequency.value = 4.9 + Math.random() * .7; w.gain.setValueAtTime(0, ab); w.gain.linearRampToValueAtTime(rate * o.vib * .000578, ab + .45); beb.connect(w); w.connect(s.playbackRate); beb.start(ab); beb.stop(t + o.dur + 1.6); }
    const voice = { s, g, t, v, id, midi, art, ende: loop ? Infinity : t + z.d / rate, rate };
    voice.end = (te, rel = .25) => {
      if (voice.aus && voice.aus <= te) return; voice.aus = te = Math.max(te, t + a, ctx.currentTime); const echt = z.rs && rel > .1; g.gain.cancelScheduledValues(te); g.gain.setTargetAtTime(0, te, echt ? .045 + rel * .12 : rel / 3); const bis = te + (echt ? .3 + rel * .7 : rel * 1.7); try { s.stop(bis); } catch {} voice.ende = Math.min(voice.ende, bis);
      if (voice.kling) { try { voice.kling.stop(); } catch {} voice.kling = null; } if (echt) voice.kling = this._ausklang(I, z, rate, g, ein, te, v, rel);
    };
    voice.cents = (c, tt = ctx.currentTime, tau = .04) => s.playbackRate.setTargetAtTime(rate * 2 ** (c / 1200), tt, tau);
    if (o.dur && (loop || o.choke)) voice.end(t + o.dur, o.rel ?? .24);
    const list = this.voices[id]; list.push(voice); if (list.length > 8) this._trim(id, t); return voice;
  }
  // Das echte Ende des Tons: der Bogen verlässt die Saite, sie schwingt noch nach. Kurzes Loslassen nimmt nur ein wenig davon
  _ausklang(I, z, rate, haupt, ziel, te, v, rel) {
    const ctx = this.ctx, s = ctx.createBufferSource(), g = ctx.createGain(), L = z.rl / rate, kurz = clamp(rel / .3, .35, 1); s.buffer = I.buf; s.playbackRate.value = rate; g.gain.setValueAtTime(0, te); g.gain.linearRampToValueAtTime(v * (kurz < .6 ? .7 * kurz : .42 + .36 * kurz), te + .05);
    if (kurz < 1) g.gain.setTargetAtTime(0, te + (kurz < .6 ? .06 : .1), .05 + .2 * kurz); s.connect(g); g.connect(ziel); s.start(te, z.rs + I.off); s.stop(te + (kurz < 1 ? Math.min(L, .1 + 6 * (.05 + .2 * kurz)) : L)); return s;
  }
  _trim(id, t) {
    const list = this.voices[id] = this.voices[id].filter(v => v.ende > t), max = MAXV[id] || 16;
    if (list.length > max) for (const v of list.filter(q => !q.aus && q.ende !== Infinity).slice(0, list.length - max)) v.end(t, .12);
  }

  // Ton mit Lautstärkeschichten: leise und laute Aufnahme gehen ineinander über, nur der Flügel wechselt den Anschlag
  note(id, art, midi, t, o = {}) {
    if (!this.inst[id] || !this.inst[id].arts[art]) return { end() {}, voices: [] };
    const L = this.inst[id].arts[art].length, v = o.v ?? 1, dyn = o.dyn ?? this.bus[id].level * (.7 + .3 * v), out = []; let layers = [[0, 1]];
    if (L > 1) { if (REIHUM.has(art)) layers = [[this.rr ^= 1, 1]]; else if (id === 'fluegel' || id === 'pauken') layers = [[dyn * v > (id === 'fluegel' ? .6 : .4) ? 1 : 0, 1]]; else { const hi = smooth(.46, .76, dyn); layers = hi < .08 ? [[0, 1]] : hi > .92 ? [[1, 1]] : [[0, Math.sqrt(1 - hi)], [1, Math.sqrt(hi)]]; } }
    for (const [ly, w] of layers) out.push(this._one(id, art, midi, t, v * w, ly, { ...o, cents: (o.cents || 0) + (Math.random() - .5) * 3 }));
    return { midi, voices: out, end: (te, rel) => { for (const x of out) x && x.end(te + Math.random() * .012, rel); } };
  }

  level(id, v, t = this.ctx.currentTime, tau = .12) {
    const b = this.bus[id], p = b.p; b.level = v; b.lev.gain.cancelScheduledValues(t); b.filt.frequency.cancelScheduledValues(t); b.lev.gain.setTargetAtTime(levelGain(v), t, tau);
    b.filt.frequency.setTargetAtTime(p.hz[0] * (p.hz[1] / p.hz[0]) ** clamp(v ** .9 + (b.hell || 0)) * 2 ** -(b.matt || 0), t, tau * 1.3);
  }
  // Dämpfer aufsetzen: so viele Oktaven tiefer schließt der Filter. Für den Streicherschein unter dem Flügel und dessen weichen Anschlag
  matt(id, x, t = this.ctx.currentTime, tau = .4) { const b = this.bus[id]; if (Math.abs((b.matt || 0) - x) < .04) return; b.matt = x; this.level(id, b.level, t, tau); }
  // Nur dem Ohr näher holen oder wegrücken, unabhängig von der gespielten Lautstärke (Lausch-Licht beim Einspielen)
  naehe(id, v, t = this.ctx.currentTime, tau = .25) { const b = this.bus[id], p = b.p, a = b.nah ?? 0; if (Math.abs(a - v) < .02) return; b.nah = v; for (const [n, z] of [[b.dry.gain, p.g * (.92 - .42 * p.tiefe) * (1 + 1.1 * v)], [b.wet.gain, p.g * (p.hall || 1) * (.34 + .34 * p.tiefe) * (1 - .35 * v)]]) { n.cancelScheduledValues(t); n.setTargetAtTime(z, t, tau); } }
  duck(id, v, t = this.ctx.currentTime) { const g = this.bus[id].duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .25); }

  // Nebengeräusche des Saals
  murmeln(on, t = this.ctx.currentTime, fade = 2.5, v = .5) {
    if (!this.saal) return; const c = this.ctx;
    if (on && !this._mur) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.saal.murmur; s.loop = true; [s.loopStart, s.loopEnd] = this.saal.loop; g.gain.value = 0; s.connect(g); g.connect(this.raum); s.start(t, Math.random() * 8); this._mur = { s, g }; }
    if (this._mur) { this._mur.g.gain.cancelScheduledValues(t); this._mur.g.gain.setTargetAtTime(on ? v : 0, t, fade / 3); if (!on) { this._mur.s.stop(t + fade * 2); this._mur = null; } }
  }
  geraeusch(name, t = this.ctx.currentTime, v = 1, { rate = 1, pan = 0, ab = 0, dur, ein = 0 } = {}) {
    if (!this.saal?.[name]) return { end() {} }; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.saal[name]; s.playbackRate.value = rate; if (ein) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + ein); } else g.gain.value = v; s.connect(g); if (pan) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.raum); } else g.connect(this.raum); s.start(t, ab); if (dur) { g.gain.setTargetAtTime(0, t + dur, .12); s.stop(t + dur + .8); }
    return { end: (te, r = 1) => { g.gain.cancelScheduledValues(te); g.gain.setTargetAtTime(0, te, r / 3); s.stop(te + r * 2); } };
  }
  laut() { this.pegel.getFloatTimeDomainData(this._buf); let s = 0; for (const x of this._buf) s += x * x; return Math.sqrt(s / this._buf.length); }
  stille(t = this.ctx.currentTime, rel = .3) { for (const id in this.voices) { for (const v of this.voices[id]) v.end(t, rel); } }
}
