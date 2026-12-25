// Die Musik: von jedem Komponisten seine berühmten Stücke, Note für Note nach der Partitur (noten.js), alle auf D gestellt.
// So kann man mitten im Stück den Komponisten wechseln. Was im Original steht, ist der Ausgangspunkt. Die fünf Lampen färben es um.
// Philip Glass ist noch geschützt: Von ihm klingt kein Werk, sondern eigene Musik in seiner Art.

import { PARTITUR } from './noten.js';
import { SEC } from './besetzung.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const TYP = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 9: [0, 4, 7, 10, 2], m9: [0, 3, 7, 10, 2], maj9: [0, 4, 7, 11, 2], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim: [0, 3, 6], dim7: [0, 3, 6, 9], hd: [0, 3, 6, 10], '9sus': [0, 5, 7, 10, 2], sus: [0, 5, 7], ganz: [0, 4, 8, 10, 2, 6] };
const pc = s => (PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? 11 : 0)) % 12, midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('Ton ' + s); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
const STATT = { moll: { 1: 0, 8: 7, 11: 10, 3: 4, 6: 5 }, dur: { 3: 4, 8: 7, 10: 11, 0: 1, 5: 6 } };
const LEITER = { moll: [2, 4, 5, 7, 9, 10, 0], dur: [2, 4, 6, 7, 9, 11, 1] };

function akkord(name, modus) {
  const [kopf, bass] = name.split('/'), m = /^([A-G][#b]?)(.*)$/.exec(kopf), w = pc(m[1]), t = TYP[m[2]]; if (!t) throw new Error('Akkord ' + name);
  const pcs = t.map(i => (w + i) % 12), weg = pcs.filter(p => !LEITER[modus].includes(p)).map(p => STATT[modus][p]), l = LEITER[modus].filter(x => !weg.includes(x)); // erhöhte und erniedrigte Akkordtöne verdrängen ihre Nachbarn aus der Leiter
  return { name, w, pcs, bass: bass ? pc(bass) : w, leiter: [...new Set([...l, ...pcs])].sort((a, b) => a - b) };
}
const harmonie = (s, modus) => s.split('|').map(b => b.trim().split(/\s+/).map(a => akkord(a, modus)));
// Für eigene Musik: "F5 2, E5 t, _ 1 | …": Ton und Länge in Schlägen, t = Triolenachtel, _ = Pause
const linie = s => s.split('|').map(b => { let p = 0; const o = []; for (const n of b.split(',')) { const q = n.trim(); if (!q) continue; const [a, l] = q.split(/\s+/), d = l === 't' ? 1 / 3 : l === 'tt' ? 2 / 3 : +l; if (!(d > 0)) throw new Error('Länge ' + n); if (a !== '_') o.push([p, d, midi(a)]); p += d; } o.lang = p; return o; });
const satz = (n, moll, dur) => { const o = { n, moll: { h: harmonie(moll[0], 'moll'), m: linie(moll[1]) }, dur: { h: harmonie(dur[0], 'dur'), m: linie(dur[1]) } }; for (const x of [o.moll, o.dur]) { if (x.h.length !== x.m.length) throw new Error(`Takte ${x.h.length} und ${x.m.length}`); x.m.forEach((b, i) => { if (Math.abs(b.lang - n) > .01) throw new Error('Takt ' + (i + 1) + ' hat ' + b.lang); }); } o.takte = o.moll.h.length; return o; };

// Für Partituren: "0 F5 2,2 E5+G5 1|…": Schlag, Töne, Länge, ~ für den Triller. Daraus wird je Ton [Schlag, Länge, oberster Ton, Nebennote, alle Töne]
const stimme = s => s.split('|').map(b => (b ? b.split(',').map(e => { const [p, t, d] = e.split(' '), [h, neben] = t.split('~'), ms = h.split('+').map(midi); return [+p, +d, Math.max(...ms), neben ? midi(neben) : 0, ms]; }).filter(q => q[0] >= 0) : []));
const OSTINATO = satz(4, [`Dm|Dm|F/C|F/C|Gm/Bb|Gm/Bb|A|A|Bb|Bb|F/A|F/A|Gm|Gm|A7|A7`, `
    F5 4 | F5 2, D5 2 | C5 4 | A4 4 | Bb4 4 | Bb4 2, D5 2 | C#5 4 | E5 4 |
    D5 4 | F5 4 | C5 4 | A4 4 | Bb4 2, D5 2 | G5 4 | E5 4 | C#5 4`],
  [`D|D|F#m/C#|F#m/C#|Bm|Bm|G|A|G|G|D/F#|D/F#|Em|Em|A|A`, `
    F#5 4 | F#5 2, E5 2 | C#5 4 | A4 4 | B4 4 | B4 2, D5 2 | D5 4 | C#5 2, E5 2 |
    D5 4 | B4 4 | A4 4 | D5 2, F#5 2 | G5 4 | E5 4 | E5 4 | C#5 4`]);

export const AKK = (name, modus) => akkord(name, modus);

// ---------------------------------------------------------------- Handwerkszeug
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ab = (p, lo) => lo + (((p - lo) % 12) + 12) % 12, stufen = (x, a, b) => clamp((x - a) / (b - a)), zw = (a, b, x) => a * (b / a) ** x;
export const leiter = (pcs, lo, hi) => { const o = []; for (let m = Math.round(lo); m <= hi; m++) if (pcs.includes(m % 12)) o.push(m); return o; };
const welle = (i, n) => { const p = Math.max(1, 2 * n - 2), k = ((i % p) + p) % p; return k < n ? k : p - k; };
const nahe = (L, m) => { let b = 0; L.forEach((x, i) => { if (Math.abs(x - m) < Math.abs(L[b] - m)) b = i; }); return b; };
// Aus schnellem Figurenwerk wird Gesang: von jedem Schlag bleibt der tragende Ton, gleiche Töne wachsen zusammen
export const gesang = (T, n = 4) => { const o = []; for (let b = 0; b < n; b++) { const q = T.filter(x => x[0] >= b - .01 && x[0] < b + .99); if (!q.length) continue; const springt = q.length > 2 && q.every((x, i) => !i || Math.abs(x[2] - q[i - 1][2]) > 2), m = springt ? Math.max(...q.map(x => x[2])) : q[0][2], [von, d] = q.length === 1 ? q[0] : [b, 1], v = o.at(-1); if (v && v[2] === m && v[1] < 3 && von === v[0] + v[1]) v[1] += d; else o.push([von, d, m]); } return o; };
const sturm = f => stufen(.55 * f.wind + .45 * f.glut, .6, .9); // Wind und Glut zusammen
// Der Akkord ohne die Töne, die im Halbton aneinanderliegen: für Harfe und Wasserfiguren, die ineinander nachklingen
const schwebend = ch => ch.pcs.filter((p, i) => !ch.pcs.some((q, j) => j !== i && (q - p + 12) % 12 === 11 && i === 0 || j !== i && (p - q + 12) % 12 === 11 && i === 4 || j !== i && (q - p + 12) % 12 === 1 && i === 4));
const dominante = ch => ch.w === 9 || ch.w === 4 || ch.pcs.includes(1);


const STREICHT = new Set(['violinen', 'bratschen', 'celli', 'kontrabass', 'solovioline']), KLINGT = { fluegel: 'ton', cembalo: 'ton', celesta: 'ton' };
const KURZ = { violinen: [55, 91], bratschen: [48, 75], celli: [36, 69], kontrabass: [24, 50], floeten: [69, 96], oboen: [58, 83], klarinetten: [50, 76], fagotte: [34, 68], hoerner: [43, 68], trompeten: [55, 80], posaunen: [40, 65] };
const TRILLER = .082;
// Was einem Instrument zu tief liegt, übernimmt der Nachbar, was zu hoch liegt, erklingt eine Oktave tiefer
const GRUND = { violinen: [55, 96, 'bratschen'], solovioline: [55, 96, 'bratschen'], bratschen: [48, 79, 'celli'], celli: [36, 74, 'kontrabass'], kontrabass: [24, 50], harfe: [28, 98], hoerner: [40, 74], klarinetten: [50, 85], fagotte: [34, 74], oboen: [58, 88] };
const sitzt = (id, m) => { const g = GRUND[id]; if (!g) return [id, m]; if (m < g[0]) return g[2] ? [g[2], m] : [id, m + 12]; return [id, m > g[1] ? m - 12 : m]; };
// Wann ein nachklingender Ton weichen muss: sobald ein Nachbar im Halb- oder Ganztonabstand oder er selbst neu anschlägt. So wechselt ein Pianist das Pedal, und so dämpft eine Harfe
function weicht(K, takt, p, d, m) {
  const W = K.werk, A = (W.schlag ||= {})[takt] ||= Object.values(W.p).flatMap(S => (S[takt] || []).flatMap(q => q[4].map(x => [q[0], x]))).sort((a, b) => a[0] - b[0]), q = A.find(([o, x]) => o >= p + Math.min(d, .5) - .02 && o > p + .02 && (Math.abs(x - m) <= (m < 74 ? 2 : 1) || Math.abs(x - m) === 13 && m > 43)); return q ? Math.max(d * .9, q[0] - p) : Infinity;
}
// Eine Gruppe spielt eine Stimme der Partitur im laufenden Schlag, so lang und so gebunden, wie sie dasteht
function folgt(K, k, wer, name, { okt = 0, v = .6, art, kurz = .24, nur, r = 2, a, rel, swell, laenge = 1 } = {}) {
  if (!K.klang.has(wer)) return; const innig = art ? 0 : clamp((K.f.sehn - .35) / .65), trenn = K.werk.trenn + (1 - K.werk.trenn) * innig, knappe = kurz * (1 - (r === 1 ? .5 : .3) * innig); // je mehr Sehnsucht, desto gebundener
  for (const [p, d, , neben, alle] of k.teil(name)) for (const m0 of nur ? alle.filter(nur) : alle) {
    const [id, m] = sitzt(wer, m0 + okt), at = p - k.b, lang = d * k.d; if (id === 'harfe') { const w = weicht(K, k.takt, p, .2, m0); K.ton(id, 'pluck', m, { at, v, r, ...(w * k.d < 1.6 ? { d: w, choke: true, rel: .22 } : {}) }); continue; }
    if (KLINGT[id]) { K.ton(id, 'ton', m, { at, v, d: d * laenge + .05, r, choke: true, rel: .3 }); continue; }
    if (neben && !art) { triller(K, k, id, m, m0 < neben ? 1 : -1, neben + okt, { at, d, v, r }); continue; }
    const u = KURZ[id], knapp = art ? art === 'pizz' || art === 'spic' || art === 'stac' : lang < knappe && u && m >= u[0] - 2 && m <= u[1];
    const n = K.werk.n, z = p + d, wieder = !art && (z > n - .03 ? K.werk.p[name]?.[(k.takt + 1) % K.werk.takte] : K.werk.p[name]?.[k.takt])?.some(q => Math.abs(q[0] - (z > n - .03 ? z - n : z)) < .03 && q[4].includes(m0)); // derselbe Ton noch einmal: Der Bogen setzt neu an
    if (knapp) K.ton(id, art || (STREICHT.has(id) ? 'spic' : 'stac'), m, { at, v, r });
    else K.ton(id, art || 'sus', m, { at, d: wieder ? d * laenge * Math.min(trenn, .9) : d * laenge * (d < 1.1 && trenn < .9 ? trenn : lang < .3 ? .94 + .06 * innig : 1) + (lang > .5 ? .04 / k.d : 0) + Math.min(d * .25, .05 * innig / k.d), v, r, leg: lang > .1, a: a ?? clamp(lang * .14, .012, .12), rel: rel ?? (wieder && lang < .5 ? .1 : clamp(lang * .5, .07, d < 1.1 && trenn < .9 ? .13 : .4)), swell: swell ?? (lang > .9 ? .25 + .3 * innig : lang > .3 ? .28 * innig : 0) });
  }
}
export function triller(K, k, id, m, richtung, neben, { at, d, v, r }) { const n = Math.max(4, Math.round(d * k.d / TRILLER)) | 1, je = d / n; for (let i = 0; i < n; i++) K.ton(id, id === 'fluegel' ? 'ton' : 'sus', i % 2 ? neben : m, { at: at + i * je, d: je * (i === n - 1 ? .95 : 1.15), v: v * (i ? .78 : .95), r, leg: i > 0, a: .01, rel: .06 }); }
// Akkordtöne wandern dorthin, wo sie im Orchester liegen
const LAGE = m => (m >= 66 ? 'violinen' : m >= 55 ? 'bratschen' : m >= 43 ? 'celli' : 'kontrabass');
const verteilt = (K, k, name, o = {}) => { for (const id of ['violinen', 'bratschen', 'celli', 'kontrabass']) folgt(K, k, id, name, { ...o, nur: m => LAGE(m) === id }); };
// Das Klavier mit Pedal: Der Bass trägt, was darüber liegt, schwingt bis zum nächsten Pedalwechsel weiter
function klavier(K, k, name, { v = .5, okt = 0, pedal = 1, bass = 0, r = 2, oktave = 0 } = {}) {
  const f = k.f; for (const [p, d, , neben, ms] of k.teil(name)) for (const m0 of ms) {
    const at = p - k.b, m = m0 + okt, tief = m < 50, halt = pedal ? Math.min(Math.max(d, tief && bass ? bass - p % bass : pedal - p % pedal), weicht(K, k.takt, p, d, m0) + .05) : d, o = { at, d: halt + .04, r, choke: true, rel: .28 + f.dampf * .7 }; if (neben) { triller(K, k, 'fluegel', m, 1, neben + okt, { at, d, v, r }); continue; }
    K.ton('fluegel', 'ton', m, { ...o, v: v * (tief ? 1.12 : p % 1 ? .8 : .9) }); if (oktave && tief && p % oktave === 0 && m > 32) K.ton('fluegel', 'ton', m - 12, { ...o, v: v * .8 });
  }
}
// Die Melodie auf dem Flügel, bei großer Glut in Oktaven
function gesungen(K, k, { v = .72, okt = 0, voll = false } = {}) {
  const P = { choke: true, rel: .3 + k.f.dampf * .5 }; for (const n of k.mel) { const m = n.m + (n.m + okt > 98 ? 0 : okt), vv = v * (n.d * k.d < .13 ? .8 : 1); if (n.tr) { triller(K, k, 'fluegel', m, 1, n.tr + m - n.m, { at: n.at, d: n.d, v: v * .85, r: 1 }); continue; } K.ton('fluegel', 'ton', m, { at: n.at, d: n.d + .1, v: vv, r: 1, ...P }); if (voll && n.d * k.d > .14) K.ton('fluegel', 'ton', m > 84 ? m - 12 : m + 12, { at: n.at + .01, d: n.d + .08, v: vv * .7, ...P }); }
}
// Was die Lampen über die Partitur hinaus aus dem Orchester holen: Hörner, Blech, Pauken, Becken
function pracht(K, k, { singt = true, horn = .5, blech = .72, pauke = .56, okt = 0, hell = true } = {}) {
  const { f, b, ch, takt, n } = k, G = f.glut, St = sturm(f), drei = ch.pcs.slice(0, 4);
  if (k.neu) {
    if (G > horn) K.halte('hoerner', 'sus', K.lage('hr', drei, 52, 67, G > .7 ? 3 : 2), { v: .34 + .3 * G, a: .15 }); else K.los('hoerner'); if (G > blech) K.halte('posaunen', 'sus', K.lage('ps', drei, 45, 60, 3), { v: .42 + .2 * G, a: .1 }); else K.los('posaunen');
    if (G > pauke && dominante(ch) && b > 0 && k.rest > 1) K.ton('pauken', 'roll', 45, { d: k.rest - .1, v: .25 + .3 * G, a: .2, swell: .7, choke: true, rel: .25 });
  }
  if (b === 0 && G > pauke && (ch.pcs.includes(2) || ch.pcs.includes(9))) K.ton('pauken', 'hit', ch.pcs.includes(2) ? 50 : 45, { v: .3 + .45 * G }); if (b === 0 && takt % 8 === 0 && G > .8 && St > .25) K.ton('glocken', 'crash', 0, { v: .35 + .35 * G });
  if (singt && k.mel.length) { if (G > .66) K.sing('trompeten', k, { okt, v: .62 * G, still: true }); if (hell && f.licht > .7) K.sing('floeten', k, { okt: 12, v: .35 + .25 * G, still: true }); if (hell && f.licht > .85) for (const q of k.mel) if (q.d * k.d > .3) K.ton('celesta', 'ton', q.m + 12, { at: q.at + .02, v: .4 }); }
}

// ---------------------------------------------------------------- Wie die Stücke gespielt werden. K: Kapelle, k: der laufende Schlag (siehe kapelle.js)
// Chopin: Der Flügel spielt, was dasteht. Die Streicher legen einen Schein darunter, der mit Glut und Dampf wächst
// In langsamer Musik wandert der Bass der Streicher mit der linken Hand, statt gegen sie liegen zu bleiben
const wandert = (K, k) => { if (k.d < .9 || k.vamp) return null; const T = k.teil('l').filter(q => Math.abs(q[0] - k.b) < .02).flatMap(q => q[4]); const m = T.length ? Math.min(...T) : 99; return m < 50 ? m : null; };
function chopin(K, k, { pedal = 1, bass = 0, voll = .6, links = .2, singt = .78 } = {}) {
  const { f, b, ch, takt } = k, W = f.wind, G = f.glut, S = f.sehn, St = sturm(f), okt = f.licht > .88 ? 12 : f.licht < .12 ? -12 : 0, st = links + (.7 - links) * G, drei = ch.pcs.slice(0, 4);
  klavier(K, k, 'l', { v: st, pedal: pedal + (f.dampf > .7 && k.rest >= 2 ? 1 : 0), bass, oktave: G > .62 ? 2 : 0 }); klavier(K, k, 'x', { v: st * .92, okt, pedal: 0 }); gesungen(K, k, { v: singt + (.96 - singt) * G, okt, voll: G > voll });
  const halo = clamp(.05 + f.dampf * .35 + S * .2 + G * .55), beb = St > .3 && G > .35 ? 'trem' : 'sus', weich = beb === 'trem' ? .2 : .55; if (k.neu) {
    K.halte('bratschen', beb, K.lage('br', drei, 53, 67, 2), { v: .48 * halo + .1, a: weich }); K.halte('celli', beb, [ab(ch.bass, 38), ab(ch.pcs[2], 45)], { v: .48 * halo + .1, a: weich }); if (halo > .35) K.halte('violinen', beb, K.lage('vl', drei, 60, 74, G > .45 ? 3 : 2), { v: .4 * halo + .07, a: weich }); else K.los('violinen'); if (G > .25) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .3 + .4 * G, a: .3 }); else K.los('kontrabass');
  }
  const gang = wandert(K, k); if (gang != null && !(gang % 12 === ch.bass % 12 && k.neu)) { K.halte('celli', beb, [ab(gang % 12, 38), ...(k.neu ? [ab(ch.pcs[2], 45)] : [])], { v: .48 * halo + .1, a: .3 }); if (G > .25) K.halte('kontrabass', 'sus', [ab(gang % 12, 28)], { v: .3 + .4 * G, a: .3 }); }
  if (St > .35 && b % 2 === 0 && k.n === 4) for (const [at, m] of [[0, ab(ch.bass, 36)], [.5, ab(ch.pcs[2], 38)]]) { K.ton('celli', 'spic', m, { at, v: .5 + .3 * St }); K.ton('kontrabass', 'spic', ab(m % 12, 26), { at, v: .45 + .25 * St }); }
  const ruhig = k.mel.every(n => n.d * k.d > .1); if (G > .5 && ruhig) K.sing('violinen', k, { okt, v: .75, schwung: S, still: true }); else if (k.runde % 2 && ruhig) K.sing(f.licht > .5 ? 'floeten' : 'klarinetten', k, { okt: f.licht > .5 ? 12 : 0, v: .42, still: true }); if (S > .8 && St < .6 && b % 2 === 0) K.gegen('celli', k, 50, 65, { d: 2.05, v: .4 + .3 * G }); pracht(K, k, { singt: G > .75 && ruhig, horn: .42, blech: .78, hell: false });
}

// Schwanensee: Die Oboe klagt über bebenden Streichern, die Harfe rollt. Beim zweiten Mal und mit der Glut nimmt es das ganze Orchester auf
function schwanensee(K, k) {
  const { f, b, ch, takt, runde } = k, G = f.glut, W = f.wind, S = f.sehn, tutti = G > .55, beb = W < .12 ? 'sus' : 'trem', vs = .22 + .3 * G;
  if (k.teil('hf').length) folgt(K, k, 'harfe', 'hf', { v: .5 }); else if (!k.vamp && (f.dampf > .3 || G > .4)) { const L = leiter(ch.pcs, 50, 82); for (let i = 0; i < 3; i++) K.ton('harfe', 'pluck', L[welle(b * 3 + i, Math.min(7, L.length))], { at: i / 3, v: .28 + .15 * G }); }
  for (const [p, d, , , ms] of k.teil('s')) { const T = [...new Set(ms)].sort((x, y) => y - x), o = { at: p - b, d: d + .05, v: vs, r: 2, leg: b > 0, a: b ? .06 : .25, rel: .35 }; T.forEach((m, i) => K.ton(i < 2 && m >= 58 ? 'violinen' : m >= 50 ? 'bratschen' : 'celli', beb, m, o)); }
  for (const [p, d, m] of k.teil('b')) { const o = { at: p - b, d: Math.max(d, .9) + .05, v: .5 + .3 * G, r: 2, a: .06, rel: .35 }; K.ton('kontrabass', 'sus', m > 50 ? m - 12 : m, o); K.ton('celli', 'sus', m > 50 ? m : m + 12, o); } if (k.neu && !k.teil('b').length && takt < 9) K.ton('celli', 'pizz', ab(ch.bass, 38), { v: .5 });
  const gross = tutti || runde % 2; if (gross) { K.sing('violinen', k, { v: .92, schwung: S }); K.sing('hoerner', k, { okt: -12, v: .62, still: true }); if (G > .3) K.sing('oboen', k, { v: .5, still: true }); if (tutti) K.sing('violinen', k, { okt: -12, v: .7, still: true, schwung: S }); } else K.sing(f.licht < .2 ? 'klarinetten' : 'oboen', k, { okt: f.licht < .2 ? -12 : 0, v: .92, schwung: S });
  if (f.licht < .3 && !k.begleitet) K.sing('celli', k, { okt: -12, v: .3 + .3 * G, still: true, schwung: S });
  if (G > .68) for (let i = 0; i < 3; i++) for (const m of K.lage('tri', ch.pcs, 55, 69, 3)) K.ton(i % 3 || m < 60 ? 'hoerner' : 'trompeten', 'stac', m, { at: i / 3, v: (i ? .4 : .55) * G }); pracht(K, k, { horn: 2, blech: .74, pauke: .5 }); if (G > .5 && takt % 8 === 0 && b === 2) { K.ton('pauken', 'roll', 45, { d: 1.9, v: .3 + .3 * G, a: .2, swell: .8, choke: true, rel: .2 }); }
}

// Blumenwalzer: vier Hörner, die Klarinette antwortet, dann schwingen sich die Geigen auf
function blumenwalzer(K, k) {
  const { f, b, ch, takt } = k, G = f.glut, W = f.wind, S = f.sehn, St = sturm(f), horn = takt < 11 || takt >= 20 && takt < 27, geigen = takt >= 36, blitz = takt === 39 || takt === 43 || takt === 47, kurz = G > .62 && W > .4 ? 'spic' : 'pizz';
  for (const [p, , m] of k.teil('b')) { const at = p - b; K.ton('kontrabass', kurz, ab(m % 12, 28), { at, v: .66 }); K.ton('celli', kurz, ab(m % 12, 38), { at, v: .66 }); if (G > .45) K.ton('fagotte', 'stac', ab(m % 12, 38), { at, v: .5 }); if (G > .66) K.ton('posaunen', 'tuba', ab(m % 12, 28), { at, d: .9, v: .5 }); }
  for (const [p, d, , , ms] of k.teil('p')) { const at = p - b, v = b === 1 ? .42 : .35, dehnt = d > 1.5; for (const m of ms) { K.ton('bratschen', dehnt ? 'sus' : kurz, m < 48 ? m + 12 : m, { at, d: dehnt ? d : 0, v: dehnt ? .4 : v, r: 2 }); if (!dehnt && G > .22) K.ton('violinen', 'pizz', m < 55 ? m + 12 : m, { at, v: v * .6, r: 2 }); } if (!horn && G > .34 && !dehnt) for (const m of ms.slice(0, 2)) K.ton('hoerner', 'stac', m, { at, v: .36 + .2 * G, r: 2 }); }
  if (b === 0 && (takt % 8 === 4 || f.dampf > .6 && takt % 4 === 0)) leiter(ch.pcs, 50, 84).slice(0, 9).forEach((m, i) => K.ton('harfe', 'pluck', m, { at: i * (W > .7 ? .2 : .32), v: .42 + .02 * i }));
  if (horn) { K.sing('hoerner', k, { v: .92, schwung: S * .5 }); if (!k.begleitet) folgt(K, k, 'hoerner', 'x', { v: .55 }); if (G > .5) K.sing('violinen', k, { okt: 12, v: .8, still: true, schwung: S }); }
  else if (blitz) { K.sing('floeten', k, { v: .75 }); if (!k.begleitet) folgt(K, k, 'klarinetten', 'x', { v: .45, nur: m => m < 82 }); }
  else if (geigen) { K.sing('violinen', k, { v: .95, schwung: Math.max(.4, S) }); if (G > .3) K.sing('violinen', k, { okt: -12, v: .6, still: true, schwung: S }); if (G > .55) K.sing('celli', k, { okt: -12, v: .7, still: true, schwung: S }); } else { K.sing('klarinetten', k, { v: .85, kurz: takt === 15 || takt === 16 }); if (G > .45) K.sing('oboen', k, { okt: 12, v: .5, still: true }); }
  if (S > .75 && b === 0 && geigen) K.gegen('celli', k, 50, 64, { d: 3.05, v: .45, swell: .4 }); if (f.licht > .72 && b > 0) { const L = leiter(ch.pcs, 79, 98); for (let i = 0; i < 2; i++) K.ton('celesta', 'ton', L[(takt * 2 + b * 2 + i) % Math.min(6, L.length)], { at: i / 2, v: .3 + .2 * f.licht }); }
  pracht(K, k, { horn: horn ? 2 : .6, blech: .74, pauke: .5 }); if (St > .35 && takt % 8 === 6 && b === 0) K.ton('glocken', 'swells', 0, { at: 6 - 1.05 / k.d, v: .3 + .3 * G });
}

// Debussy fürs Orchester: Flöten und Klarinetten zeichnen, gedämpfte Streicher halten die Farbe, die Harfe setzt die Lichter
function wasser(K, k, ab_ = .5) { // Der Wind kräuselt die Fläche: Wellen in Harfe und Klarinette, bei Sturm rollen die Celli
  const { f, b, ch, takt } = k, W = f.wind, St = sturm(f), schweb = schwebend(ch); if (W > ab_ && !k.vamp) { const L = leiter(schweb, 55, 88); for (let i = 0; i < 6; i++) K.ton('harfe', 'pluck', L[Math.min(L.length - 1, welle(b * 6 + i, 9))], { at: i / 6, v: i ? .28 : .4 }); }
  if (St > .3) { const R = leiter(schweb, 38, 62); for (let i = 0; i < 6; i++) K.ton('celli', 'sus', R[welle(b * 6 + i, R.length)], { at: i / 6, d: .2, v: .35 + .3 * St, leg: i > 0, a: .02, rel: .1 }); }
  if (k.neu && f.dampf > .5 && b === 0 && takt % 4 === 0) K.ton('glocken', 'swells', 0, { v: .16 + .25 * f.glut }); if (k.neu && f.glut > .35) K.halte('kontrabass', 'sus', [ab(ch.bass, 26)], { v: .3 + .3 * f.glut, a: .5 }); else if (k.neu) K.los('kontrabass');
}
// Debussy schrieb das alles für Klavier. Der Flügel spielt, was dasteht, und das Orchester färbt: Harfe und Streicher als Schein, Holzbläser und Geigen treten mit Licht und Glut hinzu
const amFluegel = (K, k, { links, singt, pedal, x = links, voll = .62, okt = 0 }) => { const G = k.f.glut; klavier(K, k, 'l', { v: links + (.68 - links) * G, pedal }); klavier(K, k, 'x', { v: x + (.68 - x) * G, okt, pedal }); gesungen(K, k, { v: singt + (.96 - singt) * G, okt, voll: G > voll }); };
const harmonisch = (K, k) => k.n / K.werk.h[k.takt].length; // Das Pedal wechselt mit der Harmonie
function clair(K, k) {
  const { f, takt, runde } = k, G = f.glut, S = f.sehn, akkorde = takt >= 14, beb = f.wind > .7 ? 'trem' : 'sus', v = .2 + .36 * G, hoch = f.licht > .8 && takt < 14 ? 12 : 0, farbe = .3 + .4 * G; amFluegel(K, k, { links: .26, singt: .72, x: .34, pedal: harmonisch(K, k), okt: hoch });
  verteilt(K, k, 'l', { v, a: akkorde ? .14 : .3, rel: akkorde ? .3 : .6, art: beb }); folgt(K, k, 'harfe', 'l', { v: .22 + .16 * G }); if (akkorde) verteilt(K, k, 'x', { v: v * .8, a: .12, rel: .3, art: beb }); else if (G > .4 || f.licht > .6) folgt(K, k, 'klarinetten', 'x', { v: farbe, a: .08, nur: m => m < 83 });
  if (takt >= 8 && takt < 14 || runde % 2 || f.licht > .55 || G > .42) K.sing('floeten', k, { okt: hoch, v: farbe + .14, still: true, schwung: S * .4 }); if (G > .42 || takt >= 18) K.sing('violinen', k, { v: .26 + .44 * G, still: true, schwung: S }); if (f.licht > .62) for (const n of k.mel) if (n.d * k.d > .3) K.ton('celesta', 'ton', n.m + 12, { at: n.at + .02, v: .34 });
  wasser(K, k, .52); pracht(K, k, { horn: .5, blech: .78, pauke: .62 });
}
function arabesque(K, k) {
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn; amFluegel(K, k, { links: .28, singt: .74, pedal: harmonisch(K, k) }); folgt(K, k, 'harfe', 'l', { v: .22 + .2 * G });
  if (k.neu) { K.halte('bratschen', 'sus', K.lage('br', ch.pcs, 53, 66, 2), { v: .2 + .28 * G, a: .5 }); K.halte('celli', 'sus', [ab(ch.bass, 38)], { v: .24 + .28 * G, a: .5 }); if (G > .36 || f.dampf > .6) K.halte('violinen', f.wind > .8 ? 'trem' : 'sus', K.lage('vl', ch.pcs, 66, 80, 2), { v: .16 + .26 * G, a: .6 }); else K.los('violinen'); }
  if (takt >= 5) K.sing('klarinetten', k, { v: .34 + .36 * G, still: true, schwung: S * .3 }); if (runde % 2 || f.licht > .55 || takt >= 12 && takt < 24) K.sing('floeten', k, { okt: 12, v: .3 + .3 * G, still: true }); if (G > .45) K.sing('violinen', k, { okt: 12, v: .6, still: true, schwung: S }); wasser(K, k, .82); pracht(K, k, { horn: .5, blech: .78, pauke: .62 });
}
function reverie(K, k) {
  const { f, takt, runde } = k, G = f.glut, S = f.sehn, w = f.licht < .15 ? 'fagotte' : takt < 8 ? (runde % 2 ? 'solovioline' : 'oboen') : takt < 18 ? 'klarinetten' : 'violinen'; amFluegel(K, k, { links: .26, singt: .74, x: k.begleitet ? 0 : .3, pedal: harmonisch(K, k) }); folgt(K, k, 'harfe', 'l', { v: .2 + .2 * G }); verteilt(K, k, 'l', { v: .14 + .3 * G, a: .1, rel: .5, art: 'sus', laenge: 1.15 });
  if (!k.begleitet && G > .4) folgt(K, k, takt < 18 ? 'bratschen' : 'klarinetten', 'x', { v: .4, nur: m => m >= 48 && m < 82 }); if (takt >= 10 || runde % 2 || G > .42 || f.licht < .25) K.sing(w, k, { okt: w === 'fagotte' ? -12 : 0, v: .34 + .42 * G, still: true, schwung: S }); if (G > .45 || takt >= 26) K.sing('floeten', k, { okt: takt >= 18 ? 0 : 12, v: .4, still: true }); if (G > .5 && takt < 18) K.sing('violinen', k, { v: .7, still: true, schwung: S }); if (f.licht < .25) K.sing('celli', k, { okt: -12, v: .36, still: true, schwung: S }); wasser(K, k, .5); pracht(K, k, { horn: .5, blech: .76, pauke: .6 });
}
function passepied(K, k) {
  const { f, takt, b, runde } = k, G = f.glut, S = f.sehn, bogen = G > .6 ? 'spic' : 'pizz'; amFluegel(K, k, { links: .3, singt: .76, x: k.begleitet ? 0 : .32, pedal: 0 }); folgt(K, k, 'celli', 'l', { v: .3 + .34 * G, art: bogen, nur: m => m < 55 }); folgt(K, k, 'bratschen', 'l', { v: .26 + .34 * G, art: bogen, nur: m => m >= 55 }); if (G > .35) folgt(K, k, 'fagotte', 'l', { v: .2 + .3 * G, art: 'stac', nur: m => m < 62 }); if (b % 2 === 0) folgt(K, k, 'kontrabass', 'l', { v: .4, art: 'pizz', okt: 0, nur: m => m < 46 });
  if (!k.begleitet && G > .4) folgt(K, k, 'klarinetten', 'x', { v: .4, nur: m => m >= 50 }); if (takt % 8 > 3 || runde % 2 || G > .4 || f.licht > .3) K.sing('floeten', k, { okt: 12, v: .36 + .34 * G, still: true }); if (runde % 2 || G > .4) K.sing('oboen', k, { okt: 12, v: .42, still: true }); if (G > .42) K.sing('violinen', k, { okt: G > .7 ? 12 : 0, v: .75, still: true, schwung: S }); if (f.licht > .3 && b % 2 === 0) folgt(K, k, 'harfe', 'l', { v: .22 }); wasser(K, k, 2); pracht(K, k, { horn: .5, blech: .74, pauke: .55 });
}

// Vivaldi: Streicher und Cembalo. Leise wird wiederholt, was eben laut war
function continuo(K, k, v = .5, dichte = 1) { const { b, ch } = k, bass = ab(ch.bass, 38); if (b % dichte && !k.neu) return; [bass, ...K.lage('co', ch.pcs, 57, 71, 3)].forEach((m, i) => K.ton('cembalo', 'ton', m, { at: i * .016, v: v * (b % 2 ? .75 : 1) })); }
function orgelpunkt(K, k) { if (!k.neu) return; if (k.f.dampf > .6) K.halte('orgel', 'sus', K.lage('or', k.ch.pcs, 50, 66, 3), { v: .15 + .25 * k.f.dampf, a: .3 }); else K.los('orgel'); }
const echo = t => (t >= 3 && t < 6 || t >= 9 && t < 13 ? .62 : 1);
function fruehling(K, k) {
  const { f, b, takt } = k, G = f.glut, S = f.sehn, l = echo(takt), vogel = takt >= 13 && takt < 27, kurz = .2;
  if (!vogel) { folgt(K, k, 'celli', 'b', { v: .74 * l, okt: -12 }); folgt(K, k, 'kontrabass', 'b', { v: .62 * l, okt: -24 }); folgt(K, k, 'celli', 'wb', { v: .7 }); folgt(K, k, 'kontrabass', 'wb', { v: .6, okt: -12 }); folgt(K, k, 'bratschen', 'va', { v: .62 * l, kurz }); folgt(K, k, 'bratschen', 'w3', { v: .6, kurz }); if (!k.begleitet) { folgt(K, k, 'violinen', 'v2', { v: .5 * l, kurz }); folgt(K, k, 'violinen', 'w0', { v: .55, kurz, nur: m => m >= 55 }); } continuo(K, k, .56 * l); if (G > .5) folgt(K, k, 'fagotte', 'b', { v: .5 * l, okt: -12 }); }
  if (!k.begleitet || vogel) { if (vogel) { if (!k.begleitet) folgt(K, k, 'solovioline', 'w1', { v: .8, r: 1 }); folgt(K, k, 'violinen', 'w2', { v: .55 }); folgt(K, k, f.licht > .6 ? 'floeten' : 'violinen', 'w0', { v: .42, nur: m => m >= 62 }); folgt(K, k, 'solovioline', 'w3', { v: .4 }); } else { K.sing('violinen', k, { v: .9 * l, schwung: S * .3, kurz: true }); K.sing('solovioline', k, { v: .5 * l, still: true, kurz: true }); } }
  if (!vogel && !k.begleitet) { if (G > .4) K.sing('oboen', k, { v: .5 * G + .2, still: true, kurz: true }); if (G > .66) for (const m of K.lage('hrn', k.ch.pcs, 55, 67, 2)) K.ton('hoerner', 'stac', m, { v: .5 * l }); } orgelpunkt(K, k); pracht(K, k, { singt: !vogel, horn: 2, blech: .82, pauke: .62 });
}
function largo(K, k) {
  const { f, b, ch } = k, G = f.glut, S = f.sehn, W = f.wind, tropft = W > .6 ? 'spic' : 'pizz', hoch = f.licht > .85 ? 12 : 0; folgt(K, k, 'violinen', 'v1', { v: .34 + .16 * G, art: tropft }); folgt(K, k, 'violinen', 'v2', { v: .28 + .16 * G, art: tropft }); folgt(K, k, 'celli', 'b', { v: .46 + .2 * G, okt: 0, art: G > .5 ? 'spic' : 'pizz' }); if (k.neu) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .3 + .25 * G, a: .3 }); folgt(K, k, 'bratschen', 'va', { v: .42 + .2 * G, a: .2 });
  if (b % 2 === 0) continuo(K, k, .3, 2); K.sing('solovioline', k, { okt: hoch, v: .92, schwung: S }); if (G > .42) K.sing('violinen', k, { v: .7 * G, still: true, schwung: S }); if (f.dampf > .45 && k.neu) K.halte('orgel', 'sus', K.lage('or', ch.pcs, 50, 65, 2), { v: .1 + .2 * f.dampf, a: .5 }); else if (k.neu) K.los('orgel'); pracht(K, k, { horn: .55, blech: .8, pauke: .62 });
}
function winter(K, k) { // Der Frost: eine Stimme nach der anderen friert ein. Dann fährt der Wind darüber, und alles stampft mit den Füßen
  const { f, b, takt } = k, G = f.glut, S = f.sehn, solo = takt >= 11 && takt < 18, w = takt < 11 ? .34 + .05 * takt : solo ? .55 : .95, kurz = .2, eis = { v: w * .8, kurz };
  folgt(K, k, 'celli', 'b', { ...eis, v: w }); folgt(K, k, 'kontrabass', 'b', { ...eis, okt: -12, v: w * .85, nur: m => m >= 36 }); folgt(K, k, 'bratschen', 'va', eis); folgt(K, k, 'violinen', 'v2', eis); if (!k.begleitet || takt < 11) folgt(K, k, 'violinen', 'v1', { ...eis, v: w * .85 }); if (takt >= 11 || k.vamp || G > .4) continuo(K, k, .3 + .3 * w, 2);
  if (!k.begleitet) { if (solo) folgt(K, k, 'solovioline', 'm', { v: .9, r: 1 }); else if (takt >= 3) folgt(K, k, 'solovioline', 'm', { v: w * .5, r: 1 }); } if (G > .45 && takt >= 18) { folgt(K, k, 'oboen', 'v1', { v: .5 * G, kurz }); folgt(K, k, 'fagotte', 'b', { v: .6 * G, kurz }); } orgelpunkt(K, k); pracht(K, k, { singt: false, horn: .55, blech: .74, pauke: .5 });
}
function sommer(K, k) { // Das Gewitter
  const { f, b, takt } = k, G = f.glut, St = sturm(f), donner = takt < 9; folgt(K, k, 'celli', 'b', { v: .72, nur: m => m >= 36, kurz: .3 }); folgt(K, k, 'kontrabass', 'b', { v: .62, kurz: .3, nur: m => m >= 28 && m < 48 }); if (G > .35) folgt(K, k, 'bratschen', 'b', { v: .5, okt: 12, kurz: .3, nur: m => m >= 48 });
  if (!k.begleitet) { if (donner && takt !== 4) { for (const q of k.mel) { K.ton('violinen', 'trem', q.m, { at: q.at, d: 2.9, v: .95, r: 1, a: .03, rel: .3 }); K.ton(q.m > 66 ? 'violinen' : 'bratschen', 'trem', q.m - 12, { at: q.at, d: 2.9, v: .7, r: 2, a: .03, rel: .3 }); } } else { folgt(K, k, 'violinen', 'm', { v: .9, r: 1, kurz: .3 }); folgt(K, k, 'solovioline', 'm', { v: .45, r: 1 }); folgt(K, k, 'violinen', 'x', { v: .6, kurz: .3 }); } } continuo(K, k, .5);
  if (b === 0 && G > .3 && takt % 4 === 0) K.ton('pauken', 'roll', k.ch.pcs.includes(2) ? 50 : 45, { d: 5.6, v: .2 + .4 * G, a: .2, swell: .5, choke: true, rel: .3 }); if (G > .5 && takt >= 9) folgt(K, k, 'floeten', 'm', { v: .5 * G, okt: 12, nur: m => m >= 57 }); orgelpunkt(K, k); pracht(K, k, { singt: false, horn: .45, blech: .66, pauke: .5 });
}

// Beethoven
function fuenfte(K, k) { // Das ganze Orchester nach der Partitur. Die Glut entscheidet, wie viel die Bläser wiegen
  const { f, b, takt } = k, G = f.glut, S = f.sehn, wucht = .72 + .28 * G, holz = .42 + .45 * G, kurz = .2;
  if (k.vamp) { if (b < 3) for (const at of b ? [0, .5] : [.5]) { K.ton('celli', 'spic', 38, { at, v: .6 }); K.ton('kontrabass', 'spic', 26, { at, v: .5 }); K.ton('bratschen', 'spic', 57, { at, v: .45 }); if (at === .5 && b === 1) break; } if (b === 2) { K.ton('pauken', 'hit', 50, { v: .35 }); K.ton('violinen', 'spic', 69, { at: .5, v: .4 }); } return; }
  if (!k.begleitet) { folgt(K, k, 'violinen', 'v1', { v: wucht, kurz, r: 1, swell: S * .3 }); folgt(K, k, 'violinen', 'v2', { v: wucht * .85, kurz }); } folgt(K, k, 'bratschen', 'va', { v: wucht * .85, kurz }); folgt(K, k, 'celli', 'vc', { v: wucht * .9, kurz }); folgt(K, k, 'kontrabass', 'kb', { v: wucht * .8, okt: -24, kurz });
  for (const [id, x, v, o] of [['floeten', 'fl', .9, 0], ['oboen', 'ob', .9, 0], ['klarinetten', 'kl', 1, 0], ['fagotte', 'fg', .95, 0], ['hoerner', 'hr', 1.05, 0], ['trompeten', 'tr', .9, 0], ['pauken', 'pk', 1.1, 0]]) { if (id === 'pauken') { for (const [p, d, m] of k.teil(x)) K.ton(id, d > 1.5 && G > .5 ? 'roll' : 'hit', ab(m % 12, 41), { at: p - b, d: d > 1.5 && G > .5 ? d : 0, v: .4 + .5 * G }); } else folgt(K, k, id, x, { v: holz * v, okt: o, kurz, nur: id === 'hoerner' ? m => m < 74 : id === 'oboen' ? m => m < 87 : undefined }); }
  if (G > .62 && b % 2 === 0 && !(takt >= 28 && takt < 36)) for (const m of K.lage('psb', k.ch.pcs, 45, 60, 3)) if (k.teil('v1').length || k.teil('fg').length) K.ton('posaunen', 'stac', m, { v: .5 * G }); if (f.licht > .75 && takt >= 29 && takt < 38) K.sing('floeten', k, { okt: 12, v: .5, still: true });
  if (S > .6 && takt >= 29 && takt < 38 && !k.begleitet) K.sing('klarinetten', k, { v: .3 + .2 * S, still: true }); if (b === 0 && G > .8 && takt % 8 === 0) K.ton('glocken', 'crash', 0, { v: .3 + .3 * G });
}
function mondschein(K, k) { // Triolen auf dem Flügel, darunter ein sehr langer Bass, darüber wenige Töne
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, st = .27 + .3 * G; klavier(K, k, 'l', { v: st, pedal: Math.min(2, k.rest + b % 1), r: 2 }); for (const [p, d, , , ms] of k.teil('b')) for (const m of ms) { const o = { at: p - b, d: d + .05, r: 2 }; K.ton('fluegel', 'ton', m, { ...o, v: st * 1.05, choke: true, rel: .6 }); if (m >= 36) K.ton('celli', 'sus', m, { ...o, v: .34 + .3 * G, a: .3, rel: .7 }); if (m < 48) K.ton('kontrabass', 'sus', m < 28 ? m + 12 : m, { ...o, v: .3 + .3 * G, a: .3, rel: .7 }); }
  if (!K.klang.has('fluegel')) folgt(K, k, 'bratschen', 'l', { v: .3, a: .03 }); else if (G > .3 || f.dampf > .4) { if (k.neu) K.halte('bratschen', f.wind > .7 ? 'trem' : 'sus', K.lage('br', ch.pcs, 53, 66, 2), { v: .16 + .25 * G + .1 * f.dampf, a: .6 }); } else K.los('bratschen');
  gesungen(K, k, { v: .56 + .3 * G }); const w = f.licht > .5 ? 'floeten' : takt >= 22 && !(runde % 2) ? 'klarinetten' : 'violinen'; K.sing(w, k, { v: .3 + .5 * G, schwung: S, still: true }); if (f.licht < .2) K.sing('celli', k, { okt: -12, v: .5, still: true, schwung: S }); if (G > .5) { K.sing('violinen', k, { okt: 12, v: .7, still: true, schwung: S }); K.sing('hoerner', k, { okt: -12, v: .5, still: true }); } pracht(K, k, { horn: .45, blech: .72, pauke: .52, singt: G > .7 });
}
function ode(K, k) { // Wie in der Neunten: erst die tiefen Streicher allein, dann Bratschen und Fagott, dann die Geigen, dann alle
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, stufe = G > .55 ? 3 : Math.max(runde % 4, f.licht > .8 ? 2 : 0), kurz = f.wind > .75, vs = .4 + .3 * G;
  if (k.vamp) { if (k.neu) { K.halte('bratschen', 'trem', [57, 62], { v: .35, a: .4 }); K.halte('celli', 'sus', [38, 45], { v: .4, a: .4 }); } if (b % 2 === 0) K.ton('kontrabass', 'pizz', 38, { v: .5 }); return; } if (k.neu && b === 0) { K.los('bratschen'); K.los('celli'); }
  if (stufe === 0 && !k.begleitet) { K.sing('celli', k, { okt: -24, v: .8, schwung: S * .5, kurz }); K.sing('kontrabass', k, { okt: -36, v: .6, still: true }); if (f.licht > .62) K.sing('klarinetten', k, { okt: -12, v: .35, still: true }); return; }
  if (!k.begleitet) { K.sing(stufe === 1 ? 'bratschen' : 'violinen', k, { okt: stufe === 1 ? -12 : 0, v: .85, schwung: S * .5, kurz }); if (stufe === 1) { K.sing('celli', k, { okt: -12, v: .45, still: true, kurz }); folgt(K, k, 'fagotte', 't', { v: .55, okt: 0 }); } }
  if (stufe !== 1 || k.begleitet) { folgt(K, k, 'violinen', 'a', { v: vs }); folgt(K, k, 'bratschen', 't', { v: vs + .05, nur: m => m >= 48 }); folgt(K, k, 'celli', 'b', { v: vs + .1 }); } folgt(K, k, 'kontrabass', 'b', { v: vs, okt: -12, art: stufe === 1 ? 'pizz' : undefined, nur: m => m >= 38 });
  if (stufe >= 2) { folgt(K, k, 'fagotte', 'b', { v: vs }); folgt(K, k, 'klarinetten', 'a', { v: vs * .8, okt: -12, nur: m => m >= 62 }); if (!k.begleitet) K.sing('floeten', k, { okt: 12, v: .3 + .3 * G, still: true }); }
  if (stufe === 3) { if (!k.begleitet) { K.sing('trompeten', k, { okt: -0, v: .5 + .3 * G, still: true, kurz: true }); K.sing('oboen', k, { v: .5, still: true }); K.sing('hoerner', k, { okt: -12, v: .5, still: true }); } if (b % 2 === 0) { K.ton('pauken', 'hit', ch.pcs.includes(2) ? 50 : 45, { v: .4 + .35 * G }); } if (G > .55) for (let i = 0; i < 2; i++) for (const m of K.lage('psb', ch.pcs, 45, 60, 3)) K.ton('posaunen', 'stac', m, { at: i / 2, v: (i ? .3 : .45) * (.6 + .5 * G) }); if (b === 0 && takt % 4 === 0 && G > .5) K.ton('glocken', 'crash', 0, { v: .3 + .4 * G }); }
}

// ---- Die zweite Mappe. Jede Verbindung von Licht und Wind hat ihr eigenes Stück
// Ganze Partituren: Jede Zeile sagt, welche Gruppe welche Stimme spielt. ab: So viel Glut braucht sie, um dazuzukommen
const spielt = (K, k, Z) => { const G = k.f.glut; for (const [wer, name, v, o = {}] of Z) { if (G < (o.ab || 0) || k.begleitet && o.mel) continue; const { ab: _, mel: __, ...q } = o; folgt(K, k, wer, name, { v, ...q }); } };
function walzer(K, k) { chopin(K, k, { bass: 3, links: .2, singt: .76 }); if (k.takt >= 32 && k.takt < 48 && k.f.sehn > .5) K.sing('klarinetten', k, { v: .22 + .2 * k.f.sehn, still: true, kurz: false }); }
function aeolsharfe(K, k) { // Chopins Äolsharfe: Der Wind streicht durch die Saiten, oben schwebt die Melodie. Flügel und Harfe teilen sich die Wellen
  const { f, b, ch } = k, G = f.glut, S = f.sehn, D = f.dampf, st = .17 + .3 * G; klavier(K, k, 'l', { v: st * 1.05, pedal: 1 }); klavier(K, k, 'x', { v: st * .85, pedal: 1 }); gesungen(K, k, { v: .74 + .2 * G, voll: G > .6 }); if (D > .25) folgt(K, k, 'harfe', 'l', { v: .1 + .16 * D, nur: m => m >= 45 });
  if (k.neu) { const drei = ch.pcs.slice(0, 4), h = .1 + .2 * G + .12 * D; K.halte('bratschen', 'sus', K.lage('br', drei, 53, 66, 2), { v: h, a: .6 }); K.halte('celli', 'sus', [ab(ch.bass, 38)], { v: h + .05, a: .5 }); if (G > .35 || D > .55) K.halte('violinen', 'sus', K.lage('vl', drei, 62, 76, 2), { v: h, a: .7 }); else K.los('violinen'); if (G > .3) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .25 + .3 * G, a: .4 }); else K.los('kontrabass'); }
  if (S > .4 || G > .45) K.sing('violinen', k, { v: .2 + .3 * S + .3 * G, still: true, schwung: S }); if (f.licht > .8) K.sing('floeten', k, { okt: 12, v: .34, still: true }); pracht(K, k, { singt: G > .75, horn: .45, blech: .8, hell: false });
}
function herbstlied(K, k) { // Der Oktober aus den Jahreszeiten: Geige und Cello antworten einander
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, v = .3 + .26 * G, duett = takt >= 16 && takt < 25; verteilt(K, k, 'l', { v, a: .16, rel: .5 }); if (f.dampf > .2) folgt(K, k, 'harfe', 'l', { v: .24 + .16 * f.dampf }); if (k.neu && G > .3) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .26 + .3 * G, a: .4 }); else if (k.neu) K.los('kontrabass');
  if (!k.begleitet) { folgt(K, k, 'klarinetten', 'x', { v: .34 + .2 * G, a: .08, nur: m => m >= 52 }); if (runde % 2 && !duett) { K.sing('celli', k, { okt: -12, v: .9, schwung: S }); if (G > .3) K.sing('violinen', k, { v: .4, still: true, schwung: S }); } else K.sing(f.licht < .18 ? 'celli' : 'violinen', k, { okt: f.licht < .18 ? -12 : 0, v: .88, schwung: S }); if (duett && b === 0) K.gegen('celli', k, 50, 65, { d: 2.05, v: .42 + .3 * S, swell: .4 }); if (G > .5) K.sing('oboen', k, { v: .42, still: true, schwung: S }); } pracht(K, k, { horn: .42, blech: .74, pauke: .55 });
}
function andante(K, k) { // Fünfte Sinfonie, zweiter Satz: das Horn über den tiefen Streichern
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, vs = .32 + .3 * G; spielt(K, k, [['violinen', 'v1', vs], ['violinen', 'v2', vs * .9], ['bratschen', 'va', vs], ['celli', 'vc', vs + .06], ['kontrabass', 'kb', vs], ['klarinetten', 'kl', .5], ['oboen', 'ob', .55]]);
  if (!k.begleitet) { K.sing('hoerner', k, { v: .92, schwung: S * .6 }); if (G > .4 || runde % 2) K.sing('celli', k, { v: .45 + .3 * G, still: true, schwung: S }); if (G > .55) K.sing('violinen', k, { okt: 12, v: .8, still: true, schwung: S }); } if (f.dampf > .4 && k.neu) leiter(ch.pcs, 45, 76).slice(0, 7).forEach((m, i) => K.ton('harfe', 'pluck', m, { at: i * .14, v: .22 + .14 * f.dampf })); if (S > .7 && b === 0 && takt > 5) K.gegen('klarinetten', k, 57, 72, { d: 2.05, v: .3, swell: .4 }); pracht(K, k, { horn: 2, blech: .72, pauke: .5 });
}
function trepak(K, k) { // Russischer Tanz: erst die Geigen, dann alle
  const { f, b, ch, takt, runde } = k, G = f.glut, laut = G > .5 || takt >= 28, kurz = .34, w = .62 + .3 * G; spielt(K, k, [['violinen', 'm', w + .08, { kurz, r: 1, mel: 1 }], ['violinen', 'b1', w * .8, { kurz }], ['bratschen', 'b2', w * .8, { kurz }], ['celli', 'b3', w * .85, { kurz }], ['celli', 'b', w * .8, { kurz }], ['kontrabass', 'b', w * .85, { okt: -12, kurz, nur: m => m >= 36 }], ['fagotte', 'b3', w * .7, { kurz, ab: .25 }], ['oboen', 'b1', w * .7, { kurz, ab: .35 }], ['klarinetten', 'b2', w * .7, { kurz, ab: .4 }], ['hoerner', 'b2', w * .75, { kurz, ab: .45 }], ['posaunen', 'b3', w * .7, { kurz, ab: .62 }]]);
  if (!k.begleitet) { if (f.licht > .6 || laut) for (const n of k.mel) K.ton('floeten', 'stac', n.m, { at: n.at, v: .5 + .2 * G, r: 2 }); if (G > .62) for (const n of k.mel) K.ton('trompeten', 'stac', n.m > 81 ? n.m - 12 : n.m, { at: n.at, v: .5, r: 2 }); }
  if (b % 2 === 0) K.ton('pauken', 'hit', ch.pcs.includes(2) ? 50 : 45, { v: (laut ? .4 : .2) + .3 * G }); if (laut) for (const at of [0, .5]) K.ton('glocken', 'tri', 0, { at, v: .24 + .2 * G }); if ((takt === 0 || takt === 28 || takt === 36) && b === 0 && G > .3) K.ton('glocken', 'crash', 0, { v: .3 + .4 * G });
}
function romeo(K, k) { // Romeo und Julia: der Streit der Häuser, mit den Stimmen der Partitur
  const { f, b, takt } = k, G = f.glut, w = .66 + .3 * G, h = .44 + .4 * G, kurz = .24; spielt(K, k, [['violinen', 'v1', w, { kurz, r: 1, mel: 1 }], ['violinen', 'v2', w * .85, { kurz, mel: 1 }], ['bratschen', 'va', w * .85, { kurz }], ['celli', 'vc', w * .9, { kurz }], ['kontrabass', 'kb', w * .85, { okt: -12, kurz, nur: m => m >= 34 }], ['floeten', 'fl', h, { kurz }], ['oboen', 'ob', h * .9, { kurz, nur: m => m < 87 }], ['klarinetten', 'kl', h, { kurz }], ['fagotte', 'fg', h, { kurz }], ['hoerner', 'hr', h * 1.05, { kurz, nur: m => m < 74 }], ['trompeten', 'tr', h, { kurz }], ['posaunen', 'ps', h, { kurz, nur: m => m >= 40 }]]);
  for (const [p, d, m] of k.teil('pk')) K.ton('pauken', d > .9 ? 'roll' : 'hit', ab(m % 12, 41), { at: p - b, d: d > .9 ? d : 0, v: .4 + .5 * G, choke: d > .9 }); for (const [p] of k.teil('bk')) K.ton('glocken', 'crash', 0, { at: p - b, v: .35 + .45 * G });
  if (!K.klang.has('trompeten') && k.neu) K.ton('hoerner', 'stac', 57, { v: .4 }); if (G > .7 && b === 0 && takt % 4 === 0) K.ton('posaunen', 'stac', ab(k.ch.bass, 40), { v: .6 });
}
function vent(K, k) { // Le vent dans la plaine: ein Hauch auf dem Flügel, der nie zur Ruhe kommt. Mit Wind und Glut fahren Holz und Streicher hinein
  const { f, b, ch, takt } = k, G = f.glut, W = f.wind, D = f.dampf, st = .24 + .34 * G, boe = takt >= 8 && takt < 12; klavier(K, k, 'f', { v: st * .8, pedal: 1 }); klavier(K, k, 'x', { v: .34 + .4 * G, pedal: boe ? 2 : 1, r: k.begleitet ? 2 : 2 }); klavier(K, k, 'l', { v: .3 + .4 * G, pedal: 1 }); gesungen(K, k, { v: .7 + .22 * G });
  if (W > .7 || G > .4) folgt(K, k, 'floeten', 'f', { v: .22 + .3 * G, kurz: 0, okt: 12, nur: m => m >= 57 && m < 84 }); if (W > .8 || G > .55) folgt(K, k, 'klarinetten', 'f', { v: .26 + .3 * G, kurz: 0, nur: m => m >= 50 && m < 84 }); if (!k.begleitet && (G > .3 || f.sehn > .5)) K.sing('celli', k, { okt: takt >= 8 && takt < 14 ? -24 : 0, v: .3 + .4 * G, still: true, schwung: f.sehn }); if (!k.begleitet && G > .5) K.sing('oboen', k, { okt: 12, v: .45, still: true });
  if (k.neu) { const h = .14 + .3 * G + .1 * D; K.halte('bratschen', 'trem', K.lage('br', schwebend(ch), 53, 66, 2), { v: h, a: .5 }); if (G > .3 || D > .5) K.halte('violinen', 'trem', K.lage('vl', schwebend(ch), 64, 78, 2), { v: h * .9, a: .6 }); else K.los('violinen'); if (G > .3) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .3 + .3 * G, a: .5 }); else K.los('kontrabass'); }
  if (boe && b === 0 && takt % 2 === 0) { const L = leiter(schwebend(ch), 50, 93).reverse(); L.forEach((m, i) => K.ton('harfe', 'pluck', m, { at: i * 3.6 / L.length, v: .34 + .2 * G })); if (G > .2) K.ton('glocken', 'swells', 0, { v: .16 + .3 * G }); } pracht(K, k, { horn: .5, blech: .76, pauke: .6 });
}
function arabesque2(K, k) { // Die zweite Arabeske: Triolen huschen wie Vögel, das Orchester zupft und tupft
  const { f, b, takt, runde } = k, G = f.glut, S = f.sehn; amFluegel(K, k, { links: .28, singt: .7, pedal: f.dampf > .5 ? 1 : .5 }); folgt(K, k, 'celli', 'l', { v: .26 + .3 * G, art: G > .6 ? 'spic' : 'pizz', nur: m => m < 57 }); folgt(K, k, 'bratschen', 'l', { v: .24 + .3 * G, art: G > .6 ? 'spic' : 'pizz', nur: m => m >= 57 }); folgt(K, k, 'harfe', 'l', { v: .2 + .16 * f.dampf });
  if (!k.begleitet) { const w = takt % 8 < 4 ? 'floeten' : 'klarinetten'; if (takt >= 4 || G > .3) K.sing(w, k, { okt: w === 'floeten' ? 12 : 0, v: .3 + .34 * G, still: true }); if (G > .45) K.sing('violinen', k, { okt: 12, v: .55, still: true, schwung: S * .4, kurz: true }); if (f.licht > .75) for (const n of k.mel) if (n.at % .5 < .02) K.ton('celesta', 'ton', n.m + 12, { at: n.at + .01, v: .3 }); } if (k.neu && (f.dampf > .4 || G > .4)) K.halte('violinen', 'sus', K.lage('vl', k.ch.pcs.slice(0, 4), 66, 79, 2), { v: .14 + .2 * G, a: .5 }); else if (k.neu) K.los('violinen'); pracht(K, k, { horn: .5, blech: .78, pauke: .62 });
}
function allegretto(K, k) { // Siebte Sinfonie, Allegretto: Schicht um Schicht, von den tiefen Streichern bis zum ganzen Orchester
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, stufe = takt < 13 ? 0 : takt < 25 ? 1 : takt < 37 ? 2 : 3, w = .5 + .1 * stufe + .22 * G, lang = { laenge: 1.05 }, gesang_ = takt >= 13;
  if (takt === 0) { if (b === 0) for (const [id, ms] of [['hoerner', [57, 65]], ['klarinetten', [57, 62, 69]], ['oboen', [69, 77]], ['fagotte', [38, 45]]]) for (const m of ms) K.ton(id, 'sus', m, { d: 3.4, v: .62, a: .02, swell: -.5, rel: .5 }); return; }
  spielt(K, k, [['celli', 'vc', w, lang], ['kontrabass', 'vc', w * .85, { okt: -12, nur: m => m >= 36 && m < 62 }], ['bratschen', 'va2', w, { ...lang, r: gesang_ ? 2 : 1, mel: !gesang_ }], ['bratschen', 'va', w, { ...lang, mel: gesang_ && takt < 25 }], ['violinen', 'v2', w * .95, { ...lang, mel: takt >= 25 && takt < 37, swell: S * .4 }], ['violinen', 'v1', w, { ...lang, r: 1, mel: 1, swell: S * .4 }]]);
  if (!k.begleitet && gesang_) K.sing(stufe === 1 ? 'celli' : 'violinen', k, { okt: 0, v: .4 + .3 * S, still: true, schwung: S });
  if (stufe === 3 || G > .5) { const v = .3 + .4 * G + (stufe === 3 ? .1 : 0); if (!k.begleitet && gesang_) { K.sing('klarinetten', k, { okt: stufe === 3 ? -12 : 0, v, still: true }); if (stufe === 3) K.sing('floeten', k, { v, still: true }); K.sing('oboen', k, { okt: stufe === 3 ? -12 : 0, v: v * .8, still: true }); } for (const q of [[0, 1], [1, .5], [1.5, .5], [2, 1], [3, 1]]) if (q[0] >= b && q[0] < b + 1) { for (const m of K.lage('hrA', ch.pcs.slice(0, 3), 52, 67, 2)) K.ton('hoerner', 'stac', m, { at: q[0] - b, v }); if (G > .4) K.ton('fagotte', 'stac', ab(ch.bass, 38), { at: q[0] - b, v }); if (G > .55) { K.ton('trompeten', 'stac', 69, { at: q[0] - b, v }); K.ton('pauken', 'hit', ch.pcs.includes(2) ? 50 : 45, { at: q[0] - b, v }); } } }
}
function adagio(K, k) { // Pathétique, Adagio cantabile: Der Flügel singt, die Streicher atmen mit
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, st = .26 + .3 * G; klavier(K, k, 'x', { v: st, pedal: 1 }); klavier(K, k, 'l', { v: st * 1.08, pedal: 1, bass: 2 }); gesungen(K, k, { v: .72 + .2 * G }); folgt(K, k, 'celli', 'l', { v: .24 + .3 * G, a: .15, rel: .5, nur: m => m < 60 }); if (k.neu && (G > .25 || f.dampf > .4)) K.halte('bratschen', 'sus', K.lage('br', ch.pcs.slice(0, 4), 54, 67, 2), { v: .16 + .26 * G, a: .5 }); else if (k.neu) K.los('bratschen'); if (k.neu && G > .3) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .24 + .3 * G, a: .4 }); else if (k.neu) K.los('kontrabass');
  if (!k.begleitet) { const w = takt < 8 ? 'celli' : takt < 16 ? 'violinen' : 'klarinetten'; if (takt >= 8 || runde || S > .45) K.sing(w, k, { v: .26 + .26 * S + .3 * G, still: true, schwung: S }); if (G > .5) K.sing('violinen', k, { okt: 12, v: .6, still: true, schwung: S }); if (f.licht > .8 && takt >= 8) K.sing('floeten', k, { okt: 12, v: .3, still: true }); } pracht(K, k, { horn: .42, blech: .76, pauke: .58, singt: G > .72 });
}
function pastorale(K, k) { // Sechste Sinfonie: Erwachen heiterer Empfindungen bei der Ankunft auf dem Lande
  const { f, b, takt } = k, G = f.glut, S = f.sehn, w = .56 + .3 * G, h = .44 + .4 * G, kurz = .17; spielt(K, k, [['violinen', 'v1', w, { kurz, r: 1, mel: 1, swell: S * .3 }], ['violinen', 'v2', w * .8, { kurz }], ['bratschen', 'va', w * .8, { kurz }], ['celli', 'vc', w * .9, { kurz }], ['kontrabass', 'kb', w * .8, { okt: -12, kurz, nur: m => m >= 36 }], ['kontrabass', 'kb', w * .8, { kurz, nur: m => m < 36 }], ['floeten', 'fl', h, { kurz }], ['oboen', 'ob', h * .95, { kurz }], ['klarinetten', 'kl', h, { kurz }], ['fagotte', 'fg', h, { kurz }], ['hoerner', 'hr', h, { kurz, nur: m => m >= 43 && m < 74 }]]);
  if (G > .6 && b === 0) K.ton('pauken', 'hit', k.ch.pcs.includes(2) ? 50 : 45, { v: .5 * G }); if (G > .72 && k.neu) for (const m of K.lage('tpp', k.ch.pcs.slice(0, 3), 62, 74, 2)) K.ton('trompeten', 'stac', m, { v: .5 * G }); if (f.licht > .85 && !k.begleitet && takt > 7) K.sing('floeten', k, { okt: 12, v: .34, still: true, kurz: true });
}
function siciliano(K, k) { // Aus L'estro armonico: Die Solovioline wiegt sich über den Streichern
  const { f, b, ch, takt } = k, G = f.glut, S = f.sehn, vs = .34 + .22 * G; if (!k.begleitet || takt < 2) folgt(K, k, 'violinen', 'v1', { v: takt < 2 ? .66 : vs }); folgt(K, k, 'violinen', 'v2', { v: vs * .9 }); folgt(K, k, 'bratschen', 'va', { v: vs }); folgt(K, k, 'celli', 'c', { v: vs + .06 }); folgt(K, k, 'celli', 'b', { v: vs + .06 }); folgt(K, k, 'kontrabass', 'b', { v: vs, okt: -12, nur: m => m >= 36 }); if (b % 2 === 0) continuo(K, k, .26, 2);
  if (!k.begleitet && takt >= 2) { K.sing('solovioline', k, { v: .95, schwung: S }); if (G > .4) K.sing('violinen', k, { v: .7 * G, still: true, schwung: S }); if (G > .55) K.sing('oboen', k, { v: .4, still: true }); } if (k.neu) { if (f.dampf > .45) K.halte('orgel', 'sus', K.lage('or', ch.pcs.slice(0, 3), 50, 65, 2), { v: .1 + .2 * f.dampf, a: .5 }); else K.los('orgel'); } pracht(K, k, { horn: .55, blech: .8, pauke: .62 });
}
function jagd(K, k) { // Der Herbst, dritter Satz: Hörner und Hunde. Die Geigen spielen Hörner nach, hier dürfen echte mitblasen
  const { f, b, takt } = k, G = f.glut, S = f.sehn, solo = !k.vamp && (K.werk.soli ||= K.werk.m.map((T, i) => T.length > 0 && T.map(q => q[0] + ' ' + q[2]).join() !== (K.werk.p.v1[i] || []).map(q => q[0] + ' ' + q[2]).join()))[takt], kurz = .24, w = .74 + .2 * G; if (!k.begleitet) { if (solo) { folgt(K, k, 'solovioline', 'm', { v: .92, r: 1 }); folgt(K, k, 'solovioline', 'x', { v: .6 }); } else { folgt(K, k, 'violinen', 'v1', { v: w, r: 1, kurz }); folgt(K, k, 'violinen', 'v2', { v: w * .85, kurz }); } } else if (!solo) folgt(K, k, 'violinen', 'v2', { v: w * .7, kurz });
  if (solo && !k.begleitet) { folgt(K, k, 'violinen', 'v1', { v: .4, kurz }); folgt(K, k, 'violinen', 'v2', { v: .36, kurz }); } folgt(K, k, 'bratschen', 'va', { v: w * .8, kurz }); folgt(K, k, 'celli', 'b', { v: w * .9, kurz, nur: m => m >= 36 }); folgt(K, k, 'kontrabass', 'b', { v: w * .8, kurz, nur: m => m < 50 }); if (!solo || b === 0) continuo(K, k, .5); if (!solo && !k.begleitet) { if (G > .22 || f.licht > .7) folgt(K, k, 'hoerner', 'v1', { v: .4 + .35 * G, kurz, nur: m => m < 74 }); if (G > .4) folgt(K, k, 'oboen', 'v1', { v: .5 * G + .15, kurz }); if (G > .4) folgt(K, k, 'fagotte', 'b', { v: .55 * G, kurz }); } if (b === 0 && !solo && G > .5) K.ton('pauken', 'hit', k.ch.pcs.includes(2) ? 50 : 45, { v: .55 * G }); orgelpunkt(K, k);
}

// Eigene Musik in der Art von Philip Glass, dazu vier weitere Muster
function kreise(K, k) { // still: gebrochene Akkorde wie Ringe auf dem Wasser, Achtel gegen Triolen
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, D = f.dampf, l = K.lage('gk', ch.pcs, 57, 72, 3), bass = ab(ch.bass, 36), P = { choke: true, rel: .5 + .6 * D }, v = .3 + .3 * G; for (let i = 0; i < 3; i++) K.ton('fluegel', 'ton', l[[0, 1, 2, 1][(b * 3 + i) % 4]] + (f.licht > .75 ? 12 : 0), { at: i / 3, v: v * (i ? .85 : 1), d: 1.4, ...P }); if (b % 2 === 0) K.ton('fluegel', 'ton', b ? ab(ch.pcs[2], 43) : bass, { v: v * 1.1, d: 2, ...P });
  if (k.neu) { K.halte('celli', 'sus', [bass, ab(ch.pcs[2], 43)], { v: .26 + .3 * G, a: .8 }); if (takt > 3 || runde || G > .3) K.halte('bratschen', 'sus', [l[0], l[1]], { v: .22 + .26 * G, a: .9 }); if (D > .4 || G > .5) K.halte('violinen', 'sus', [l[1] + 12, l[2] + 12], { v: .16 + .24 * G, a: 1 }); else K.los('violinen'); if (G > .4) K.halte('hoerner', 'sus', K.lage('hr', ch.pcs, 50, 65, 2), { v: .3 + .3 * G, a: .4 }); else K.los('hoerner'); if (D > .7) K.halte('orgel', 'sus', l, { v: .16 + .14 * D, a: .8 }); else K.los('orgel'); } if (!k.begleitet && (takt > 7 || runde || S > .5)) K.sing(f.licht > .5 ? 'floeten' : 'solovioline', k, { v: .6 + .2 * S, schwung: S * .8 }); if (S > .6 && b === 0 && !k.begleitet) K.gegen('celli', k, 50, 64, { d: 4.05, v: .36, swell: .4 }); pracht(K, k, { singt: false, horn: 2, blech: .75, pauke: .7 });
}
function raeder(K, k) { // schnell: Gruppen aus drei, drei und zwei greifen ineinander wie Räder
  const { f, b, ch, takt, runde } = k, G = f.glut, S = f.sehn, St = sturm(f), l = K.lage('gr', ch.pcs, 57, 72, 3), bass = ab(ch.bass, 36), rr = (takt >> 1) + runde * 3, P = { choke: true, rel: .2 + .4 * f.dampf }, stoss = [0, 1.5, 3, 4, 5.5, 7].map(x => x / 2); for (let i = 0; i < 4; i++) { const n = (b * 4 + i) % 8, g = [0, 1, 2, 0, 1, 2, 0, 1][n]; K.ton('fluegel', 'ton', l[g] + 12 * (f.licht > .5), { at: i / 4, v: (g ? .42 : .58) + .22 * G, d: .3 + f.dampf * .5, ...P }); if (rr % 4 > 0 || G > .4) K.ton('violinen', 'spic', l[2 - g] + 12, { at: i / 4, v: (g ? .4 : .58) + .2 * G }); }
  for (const p of stoss) if (p >= b && p < b + 1) { K.ton('celli', 'spic', bass, { at: p - b, v: .66 + .2 * G }); K.ton('fluegel', 'ton', bass, { at: p - b, v: .5 + .3 * G, d: .4, ...P }); K.ton('kontrabass', 'spic', ab(ch.bass, 26), { at: p - b, v: .6 + .2 * G }); if (G > .5) K.ton('hoerner', 'stac', l[0], { at: p - b, v: .4 + .3 * G }); if (St > .4) K.ton('trompeten', 'stac', l[1] + 12, { at: p - b, v: .4 + .2 * St }); } for (let i = 0; i < 2; i++) K.ton('bratschen', 'spic', l[(b + i) % 2 ? 2 : 1] - (l[1] > 68 ? 12 : 0), { at: i / 2, v: .5 + .2 * G });
  if (rr % 3 > 0) for (let i = 0; i < 3; i++) K.ton(f.licht > .5 ? 'floeten' : 'klarinetten', 'sus', l[i] + (f.licht > .5 ? 24 : 0), { at: i / 3, d: .34, v: .44, a: .015, rel: .07, leg: i > 0 }); if (k.neu) { if (G > .55) K.halte('posaunen', 'sus', K.lage('ps', ch.pcs, 45, 59, 3), { v: .5 + .2 * G, a: .06 }); else K.los('posaunen'); if (f.dampf > .5) K.halte('orgel', 'sus', [bass + 12, ...l], { v: .36, a: .1 }); else K.los('orgel'); } if (b === 0 && G > .5) K.ton('pauken', 'hit', ab(ch.bass, 41), { v: .4 + .3 * G }); if (!k.begleitet && (takt > 7 || runde || S > .4)) { K.sing(G > .6 ? 'trompeten' : 'solovioline', k, { v: .8, schwung: S * .6 }); if (S > .5) K.sing('celli', k, { okt: -12, v: .5, still: true, schwung: S }); }
}

// Glass: gebrochene Dreiklänge, drei gegen zwei, in Blöcken gestuft. Die Sehnsucht legt lange Linien darüber
function ostinato(K, k) {
  const { f, b, ch, takt, runde } = k, W = f.wind, G = f.glut, S = f.sehn, St = sturm(f), tief = f.licht < .22, l = K.lage(tief ? 'gltief' : 'gl', ch.pcs, tief ? 50 : 57, tief ? 65 : 72, 3), bass = ab(ch.bass, 36), rr = (takt >> 1) + runde * 4, P = { choke: true, rel: .25 + .55 * f.dampf };
  // Flügel: Triolen rechts, Achtel links
  for (let i = 0; i < 2; i++) K.ton('fluegel', 'ton', i ? l[0] : bass + 12 < l[0] ? bass + 12 : bass, { at: i / 2, v: .42 + .26 * G, d: .5 + f.dampf, ...P }); if (W > .22) for (let i = 0; i < 3; i++) K.ton('fluegel', 'ton', l[i] + 12 * (f.licht > .6), { at: i / 3, v: (i ? .4 : .52) + .24 * G, d: .4 + f.dampf, ...P }); else K.ton('fluegel', 'ton', l[(b * 2 + 1) % 3] + 12, { at: b % 2 ? .5 : 0, v: .4 + .2 * G, d: 1 + f.dampf, ...P }); if (b === 0) K.ton('fluegel', 'ton', bass - 12, { v: .5 + .3 * G, d: 3.6, ...P });
  // Streicher: Puls und Sechzehntel, Schicht um Schicht
  if (W > .3) { K.los('celli'); for (let i = 0; i < 2; i++) K.ton('celli', 'spic', i ? ab(ch.pcs[2], 43) : bass, { at: i / 2, v: (i ? .52 : .66) + .15 * G }); } else if (k.neu) K.halte('celli', 'sus', [bass, ab(ch.pcs[2], 43)], { v: .45 + .2 * G });
  if (W > .26 && (rr % 4 > 0 || G > .45)) { K.los('bratschen'); for (let i = 0; i < 2; i++) K.ton('bratschen', 'spic', l[(b + i) % 2 ? 2 : 1] - (l[1] > 68 ? 12 : 0), { at: i / 2, v: .5 + .15 * G }); } else if (k.neu && W <= .26) K.halte('bratschen', 'sus', [l[0], l[1]], { v: .4, a: .5 });
  if ((rr % 4 > 1 || G > .55) && W > .45) { K.los('violinen'); const Q = [l[0] + 12, l[1] + 12, l[2] + 12, l[1] + 12]; for (let i = 0; i < 4; i++) K.ton('violinen', 'spic', Q[(i + (takt % 2 ? b : 0)) % 4], { at: i / 4, v: (i ? .42 : .6) + .15 * G }); } else if (k.neu) K.halte('violinen', 'sus', [l[1] + 12, l[2] + 12], { v: .36, a: .3 });
  if (f.licht > .45 && W > .5 && rr % 2) { const gr = [0, 1, 2, 0, 1, 2, 0, 1][(b * 4) % 8]; for (let i = 0; i < 4; i++) K.ton('floeten', 'sus', l[(gr + i) % 3] + 24, { at: i / 4, d: .27, v: .5, a: .015, rel: .07, leg: i > 0 }); } else if (rr % 2 === 0 && W > .4) for (let i = 0; i < 3; i++) K.ton('klarinetten', 'sus', l[2 - i], { at: i / 3, d: .36, v: .5, a: .015, rel: .07, leg: i > 0 });
  if (k.neu) { if (f.dampf > .42 || G > .6) K.halte('orgel', 'sus', [bass + 12, ...l], { v: .4 + .3 * f.dampf, a: .15 }); else K.los('orgel'); if (G > .35) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .6 }); else K.los('kontrabass'); if (G > .45) K.halte('hoerner', 'sus', K.lage('hr', ch.pcs, 50, 65, 3), { v: .5 + .2 * G, a: .1 }); else K.los('hoerner'); if (G > .68) { K.halte('posaunen', 'sus', K.lage('ps', ch.pcs, 45, 59, 3), { v: .6, a: .06 }); if (St < .4) K.halte('trompeten', 'sus', K.lage('tp', ch.pcs, 62, 74, 2), { v: .5, a: .06 }); } else K.los('posaunen'); if (G <= .68 || St >= .4) K.los('trompeten'); }
  if (St >= .4 && G > .55) for (let i = 0; i < 2; i++) for (const m of K.lage('tps', ch.pcs, 64, 76, 2)) K.ton('trompeten', 'stac', m, { at: i / 2 + .25, v: .4 + .2 * St });
  if (b % (St > .5 ? 2 : 4) === 0 && G > .62 && (takt % 2 === 0 || St > .3)) K.ton('pauken', 'hit', ab(ch.bass, 41), { v: .5 + .2 * St }); if (St > .6 && b === 0 && takt % 8 === 0) K.ton('glocken', 'crash', 0, { v: .5 }); if (f.licht > .6 && b % 2 === 0) K.ton('glocken', 'glock', ab(ch.pcs[1], 84), { v: .4 });
  // Der Gedanke in sehr langen Tönen
  if (S > .22 || runde > 0 || takt > 7) { const w = G > .7 ? 'trompeten' : f.licht > .6 ? 'floeten' : tief ? 'hoerner' : 'solovioline'; K.sing(w, k, { okt: w === 'floeten' ? 12 : w === 'hoerner' ? -12 : 0, v: .7 + .12 * S, schwung: S > .4 ? S * .6 : 0 }); if (G > .5) K.sing('violinen', k, { okt: 12, v: .45, still: true }); if (S > .55 && b % 2 === 0) K.gegen(G > .45 ? 'fagotte' : 'hoerner', k, 48, 64, { d: 2.05, v: .4 + .25 * S, swell: .4 * S }); }
}

// ---- Freies Spiel: eigene Musik ohne Vorlage. Jede Gruppe, die mitspielt, bringt ihr eigenes Muster mit, die Lampen stimmen es ab. Die Melodie zeichnet die Hand (frei.js)
function freispiel(K, k) {
  const { f, b, ch, takt, runde, n } = k, W = f.wind, G = f.glut, S = f.sehn, D = f.dampf, an = id => K.an(id) && (id !== K.vorn[0] || !k.mel.length && id !== 'violinen'), v = .4 + .3 * G, drei = ch.pcs.slice(0, 4), bass = ab(ch.bass, 36), still = W < .34, flott = W > .67, P = { choke: true, rel: .35 + .6 * D }, leer = !k.mel.length && k.pause;
  if (an('kontrabass')) { if (still) { if (k.neu) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: v * .9, a: .4 }); } else { K.los('kontrabass'); for (const at of flott ? [0, .5] : [0]) if (flott || b % 2 === 0 || takt % 2) K.ton('kontrabass', flott ? 'spic' : 'pizz', ab(at || b % 2 ? ch.pcs[2] : ch.bass, 28), { at, v: v + .15 }); } } else K.los('kontrabass');
  if (an('celli')) { if (still) { if (k.neu) K.halte('celli', 'sus', [bass, ab(ch.pcs[2], 43)], { v: v * .9, a: .5 }); } else { K.los('celli'); const L = leiter(drei, 38, 62), je = flott ? 3 : 2; for (let i = 0; i < je; i++) K.ton('celli', flott ? 'spic' : 'sus', L[welle(b * je + i, Math.min(6, L.length))], { at: i / je, d: flott ? 0 : 1 / je + .06, v: v + (i ? 0 : .1), leg: !flott && i > 0, a: .03, rel: .12 }); } } else K.los('celli');
  if (an('bratschen')) { const l = K.lage('fb', drei, 53, 67, 2); if (still) { if (k.neu) K.halte('bratschen', 'sus', l, { v: v * .7, a: .7 }); } else { K.los('bratschen'); for (const m of l) for (const at of flott ? [0, .25, .5, .75] : [.5]) K.ton('bratschen', flott ? 'spic' : 'pizz', m, { at, v: v * .75 }); } } else K.los('bratschen');
  if (an('violinen')) { if (k.neu) K.halte('violinen', flott ? 'trem' : 'sus', K.lage('fv', drei, 64, 79, G > .5 ? 3 : 2), { v: v * .7, a: flott ? .2 : .8 }); } else K.los('violinen');
  if (an('fluegel')) { const l = K.lage('ff', drei, 57, 71, 3), je = still ? 2 : flott ? 4 : 3; if (b % 2 === 0) K.ton('fluegel', 'ton', bass, { v, d: 2, ...P }); for (let i = 0; i < je; i++) K.ton('fluegel', 'ton', l[[0, 1, 2, 1][(b * je + i) % 4]] + (f.licht > .6 ? 12 : 0), { at: i / je, v: v * (i ? .75 : .95), d: 1, ...P }); }
  if (an('harfe')) { const L = leiter(drei, 50, 86), je = still ? 2 : 3; for (let i = 0; i < je; i++) K.ton('harfe', 'pluck', L[welle(b * je + i + takt % 2 * 2, Math.min(9, L.length))], { at: i / je, v: .34 + .2 * G }); if (b === 0 && takt % 8 === 0 && runde) leiter(ch.leiter, 55, 93).forEach((m, i, A) => K.ton('harfe', 'pluck', m, { at: -1 + i / A.length, v: .2 + .2 * i / A.length })); }
  if (an('klarinetten')) { const L = leiter(drei, 57, 78); if (still) { if (b === 0) K.gegen('klarinetten', k, 57, 74, { d: n * .97, v: v * .8, swell: .4 }); } else for (let i = 0; i < 3; i++) K.ton('klarinetten', 'sus', L[welle(b * 3 + i, Math.min(5, L.length))], { at: i / 3, d: .36, v: v * .8, leg: i > 0, a: .02, rel: .08 }); }
  if (an('floeten') && (takt % 2 || leer)) { const L = leiter(ch.leiter, 76, 93), q = (takt * 3 + (b >> 1)) % 5, F = [[0, 2, 1, 4], [4, 3, 2, 0], [1, 2, 4, 5], [5, 4, 2, 1], [2, 4, 3, 1]][q]; if (b % 2 === 0) F.forEach((s, i) => K.ton('floeten', 'sus', L[Math.min(L.length - 1, s + 1)], { at: i * (still ? .5 : .25), d: still ? .54 : .28, v: v * .8, leg: i > 0, a: .02, rel: .1 })); }
  if (an('oboen') && b === 0 && (leer || takt % 4 === 2)) { const L = leiter(ch.leiter, 66, 81), i0 = nahe(L, 74); [[0, 1.5, 0], [1.5, .5, 1], [2, 1, 2], [3, 1, 0]].forEach(([at, d, s], i) => K.ton('oboen', 'sus', L[i0 + s] ?? 74, { at, d: d + .05, v: v + .15, leg: i > 0, a: .05, rel: .2, swell: d > .9 ? .2 : 0 })); }
  if (an('fagotte')) for (const at of flott ? [0, .5] : [b % 2 ? .5 : 0]) K.ton('fagotte', 'stac', ab(at ? ch.pcs[2] : ch.bass, 38), { at, v: v + .1 });
  if (an('hoerner')) { if (k.neu) K.halte('hoerner', 'sus', K.lage('fh', drei, 50, 66, G > .5 ? 3 : 2), { v: v * .9, a: .35 }); } else K.los('hoerner');
  if (an('posaunen')) { if (k.neu && !flott) K.halte('posaunen', 'sus', K.lage('fp', drei, 43, 59, 3), { v: v * .85, a: .15 }); else if (flott) { K.los('posaunen'); if (b % 2 === 0) for (const m of K.lage('fp', drei, 43, 59, 3)) K.ton('posaunen', 'stac', m, { v: v + .1 }); } } else K.los('posaunen');
  if (an('trompeten') && takt % 4 === 3) { const L = leiter(drei, 60, 76), F = [[0, 0], [.67, 0], [1, 1], [2, 2], [2.67, 1], [3, 3]]; for (const [p, s] of F) if (p >= b && p < b + 1) K.ton('trompeten', still ? 'mute' : 'stac', L[Math.min(L.length - 1, s)], { at: p - b, d: still ? .6 : 0, v: v + .1 }); }
  if (an('pauken')) { if (b === 0 || flott && b === 2) K.ton('pauken', 'hit', ab(ch.pcs.includes(2) ? 2 : 9, 45), { v: v + .1 }); if (takt % 8 === 7 && b === n - 2) K.ton('pauken', 'roll', 45, { d: 1.95, v: v * .8, swell: .9, choke: true, rel: .2 }); }
  if (an('glocken')) { const L = leiter(drei, 82, 98); if (b % 2 === (takt % 2)) K.ton('glocken', 'glock', L[(takt * 2 + b) % L.length], { at: flott ? .5 : 0, v: v * .8 }); if (b === 0 && takt % 8 === 0 && G > .5) K.ton('glocken', 'crash', 0, { v: .2 + .3 * G }); }
  const singt = K.singt(), O = { fuehrt: true }; if (k.mel.length) {
    if (singt === 'fluegel' || singt === 'harfe' || singt === 'glocken') for (const q of k.mel) K.ton(singt, singt === 'fluegel' ? 'ton' : singt === 'harfe' ? 'pluck' : 'glock', K._in(singt, q.m), { at: q.at, d: singt === 'fluegel' ? q.d + .1 : 0, v: .95, r: 1, choke: true, ...O }); else K.sing(singt, k, { v: .95, schwung: Math.max(.3, S), ...O });
    if (S > .55 && runde && singt !== 'solocello' && an('celli')) K.sing('celli', k, { okt: -12, v: .4, still: true, schwung: S });
  }
  const zwei = K.vorn[1]; if (zwei && !['pauken', 'glocken', 'harfe', 'fluegel'].includes(zwei) && b % 2 === 0) { const L = SEC[zwei].lage; K.gegen(zwei, k, Math.max(L[0], L[2] - 8), Math.min(L[1], L[2] + 8), { d: 2.05, v: .85, r: 1, ...O }); }
}

// ---------------------------------------------------------------- Das Repertoire
// tempo: Schläge je Minute an der ruhigen Grenze seines Windes, in der Mitte und an der stürmischen. lied: Takt, in dem die Melodie beginnt. vamp: Takt, über dem sich ein Übergang einstimmen lässt.
// zurueck: wohin es am Ende geht. fluss: Tempo im Verlauf (Takt, Faktor), atem: Länge der Schläge im Takt, dyn: Lautstärke im Verlauf, bei Chopin und Debussy nach Klavieraufnahmen. dehn: Fermaten. dick: so viel nimmt sich der Satz im vollen Sturm zurück
const MIX = {
  chopin: { fluegel: .16, violinen: -.2, bratschen: -.15, celli: -.09, kontrabass: -.1, floeten: -.12, klarinetten: -.1, hoerner: -.12, harfe: -.1, trompeten: -.1, posaunen: -.12 }, tschaikowski: { violinen: .04, oboen: .06, floeten: -.05, celesta: -.05, harfe: .04, hoerner: .05, bratschen: -.03, trompeten: -.1, posaunen: -.08 },
  debussy: { fluegel: .16, floeten: -.02, oboen: -.02, klarinetten: -.04, violinen: -.14, bratschen: -.12, celli: -.09, harfe: 0, celesta: .02, hoerner: -.08, trompeten: -.14, kontrabass: -.06, posaunen: -.08 }, vivaldi: { violinen: .06, solovioline: .08, cembalo: .06, bratschen: -.02, celli: 0, kontrabass: -.05, oboen: -.1, trompeten: -.12, hoerner: -.12, orgel: -.12, fagotte: -.05 },
  beethoven: { violinen: .06, bratschen: .02, celli: .03, kontrabass: 0, hoerner: 0, trompeten: -.06, posaunen: -.06, pauken: .04, oboen: 0, klarinetten: 0, fagotte: 0, floeten: -.04, fluegel: .1 }, glass: { fluegel: .06, violinen: -.05, bratschen: -.1, celli: -.02, floeten: -.12, klarinetten: -.12, orgel: -.05, hoerner: -.06, trompeten: -.12, posaunen: -.08, solovioline: .02 },
  frei: { solovioline: .1, fluegel: .06, violinen: -.06, bratschen: -.04, celli: .02, harfe: .04, floeten: -.04, trompeten: -.1, posaunen: -.1 },
};
// Dämpfer in Oktaven, sie lösen sich mit der Glut: Unter dem Flügel spielen die Streicher gedeckt
const MATT = { chopin: { violinen: 2.1, bratschen: 1.7, celli: 1.3, fluegel: .8 }, debussy: { violinen: 1.9, bratschen: 1.6, celli: 1.3, fluegel: 2.2, harfe: 1.2, klarinetten: .4, floeten: .4 } };
const zeit = (t, w) => f => { const x = clamp((f.wind - (w + .5) / 3) * 6, -1.15, 1.15); return x < 0 ? zw(t[1], t[0], -x) : zw(t[1], t[2], x); };
// Die Mappe: Zu jedem Licht (dunkel, hell) und jedem Wind (still, bewegt, stürmisch) gehört genau ein Stück
export const MAPPE = {
  vivaldi: [['siciliano', 'winter', 'sommer'], ['largo', 'fruehling', 'jagd']], beethoven: [['mondschein', 'allegretto', 'fuenfte'], ['adagio', 'ode', 'pastorale']], chopin: [['cismoll', 'walzer', 'revolution'], ['nocturne', 'aeolsharfe', 'minute']],
  tschaikowski: [['herbstlied', 'schwanensee', 'romeo'], ['andante', 'blumenwalzer', 'trepak']], debussy: [['reverie', 'passepied', 'vent'], ['clair', 'arabesque', 'arabesque2']], glass: [['glass_dn', 'glass_moll', 'glass_ds'], ['glass_hn', 'glass_dur', 'glass_hs']], frei: [['frei_00', 'frei_01', 'frei_02'], ['frei_10', 'frei_11', 'frei_12']],
};
const WO = {}; for (const k in MAPPE) MAPPE[k].forEach((z, l) => z.forEach((id, w) => { WO[id] = [l, w]; }));
export const WERKE = {}; const werk = (id, stil, titel, tempo, spiele, o = {}) => { const N = o.eigen || (P => ({ n: P.n, modus: P.modus, h: harmonie(P.h, P.modus), p: Object.fromEntries(Object.entries(P.p).map(([k, s]) => [k, stimme(s)])) }))(PARTITUR[id]), m = N.m || N.p.m; WERKE[id] = { id, stil, titel, lied: 0, vamp: o.lied || 0, zurueck: 0, rubato: .5, dick: .06, saal: { vivaldi: .32, beethoven: .55 }[stil] || 1, trenn: { vivaldi: .66, beethoven: .8 }[stil] || .92, mix: MIX[stil], matt: MATT[stil], ...o, n: N.n, modus: N.modus, h: N.h, m, p: N.p || {}, takte: N.h.length, tempo: zeit(tempo, WO[id][1]), spiele, folge(t, i = 1) { let x = t; for (let j = 0; j < i; j++) x = x + 1 < this.takte ? x + 1 : this.zurueck; return x; } }; };

werk('nocturne', 'chopin', 'Nocturne Es-Dur', [28, 36, 47], (K, k) => chopin(K, k), { rubato: 1, atem: [1, 1.05, .97, .98], dick: .1, auftakt: ['fluegel', 69, 1 / 3], dyn: [[0, .9], [8, .95], [10, 1.1], [12, .95], [14, 1.08], [15, .85]] });
werk('minute', 'chopin', 'Minutenwalzer', [204, 240, 288], (K, k) => chopin(K, k, { bass: 3 }), { rubato: .5, dick: .1, lied: 4, vamp: 4, zurueck: 4 });
werk('cismoll', 'chopin', 'Nocturne cis-Moll', [42, 54, 70], (K, k) => chopin(K, k, { pedal: 2, links: .34, singt: .7 }), { rubato: 1, atem: [1.05, .92, .94, 1.09], fluss: [[0, .88], [2, .84], [3, .74], [4, .92], [6, 1.07], [10.9, 1.06], [11, .94], [16, 1.04]], dyn: [[0, 1], [.99, 1], [1, .7], [1.99, .7], [2, 1], [2.99, 1], [3, .62], [3.99, .62], [4, .95], [6, 1.2], [7, .84], [8, 1], [10, 1.2], [11, .84], [12, 1], [14, 1.22], [15, .84], [17, 1.15], [18, .92]], dick: .1, lied: 4, vamp: 4 });
werk('revolution', 'chopin', 'Revolutionsetüde', [122, 144, 172], (K, k) => chopin(K, k, { voll: 2 }), { rubato: .4, dick: .1, lied: 10, vamp: 8 });
werk('schwanensee', 'tschaikowski', 'Schwanensee, Szene', [62, 80, 104], schwanensee, { rubato: .7, lied: 1, vamp: 0, zurueck: 1, mix: { ...MIX.tschaikowski, oboen: .16 }, dyn: [[0, .8], [2, .9], [9, .95], [13, 1.15], [16, 1.25], [18, .95]] });
werk('blumenwalzer', 'tschaikowski', 'Blumenwalzer', [146, 176, 212], blumenwalzer, { rubato: .6, lied: 4, vamp: 0, zurueck: 4, dyn: [[0, .75], [4, .85], [20, .95], [32, 1.1], [36, 1.2], [44, 1.2], [51, 1]] });
werk('clair', 'debussy', 'Clair de lune', [32, 39, 50], clair, { rubato: .8, fluss: [[0, 1], [6.9, .97], [8, .87], [12, .82], [13.9, .7], [14, .88], [16, 1.05], [17, 1.2], [22, 1.38], [24, 1.18], [25.9, .95]], dyn: [[0, .62], [.9, .8], [2.9, .85], [3, .7], [4, 1.06], [6, 1.02], [7.5, .8], [10, .98], [12, 1.02], [13, .8], [14, .8], [18, 1.05], [23, 1.38], [24, 1.05], [25.9, .7]] });
werk('arabesque', 'debussy', 'Arabesque Nr. 1', [78, 96, 120], arabesque, { rubato: .6, atem: [1.02, .96, .94, 1.08], fluss: [[0, 1.05], [3.4, 1], [4, .74], [4.9, .74], [5, .97], [8.5, 1], [10, 1.15], [13.5, 1.26], [14.5, .98], [24, .92], [28, 1.05], [34, .95], [36, .8]], dyn: [[0, .78], [1, 1], [3, 1.02], [4, .8], [6, .98], [9, 1.05], [12.5, 1.28], [14, 1.04], [15, .7], [17, .92], [20, 1], [25, .8], [28, 1.08], [31, 1.05], [35, .8], [37.9, .62]], lied: 5, vamp: 5 });
werk('reverie', 'debussy', 'Rêverie', [70, 88, 108], reverie, { rubato: .7, atem: [1.04, .92, .98, 1.06], dyn: [[0, .74], [2, .85], [5, 1.08], [7, .85], [9, .74], [11, 1], [15, 1.14], [16.9, 1.1], [17, .72], [19, 1.05], [26, 1.1], [30, 1.08], [33, .74]], lied: 2, vamp: 0 });
werk('passepied', 'debussy', 'Passepied', [146, 176, 206], passepied, { rubato: .25, dyn: [[0, .7], [1.99, .7], [2, 1], [22, 1], [24, 1.13], [28, .96], [34, .95], [35, 1.16], [36, .9]], lied: 2, vamp: 0, zurueck: 2 });
werk('fruehling', 'vivaldi', 'Der Frühling, Allegro', [86, 106, 128], fruehling, { rubato: .2, glanz: -4, auftakt: ['violinen', 74, .5] });
werk('largo', 'vivaldi', 'Der Winter, Largo', [35, 45, 58], largo, { rubato: .45, glanz: -3 });
werk('winter', 'vivaldi', 'Der Winter, Allegro', [74, 90, 110], winter, { rubato: .15, glanz: 1, lied: 3, vamp: 0, kraft: .1, mix: { ...MIX.vivaldi, solovioline: .2, violinen: .12, cembalo: .12 } });
werk('sommer', 'vivaldi', 'Der Sommer, Gewitter', [122, 142, 168], sommer, { rubato: .1, vamp: 0, kraft: .08, dyn: [[0, .72]] });
werk('fuenfte', 'beethoven', 'Fünfte Sinfonie, Allegro', [176, 204, 234], fuenfte, { glanz: 3, rubato: .15, dick: .04, dyn: [[0, 1.25], [1.99, 1.25], [2, .72], [6.5, .8], [8, 1.1], [9, 1.25], [10.99, 1.25], [11, .75], [16, .8], [20, 1.15], [22, 1.25], [27.99, 1.25], [28, .78], [36, .9], [42, 1.1], [45, 1.25]], dehn: { 0: [1, 1, 1.5, 1.9], 1: [1, 1, 1.8, 2.3], 9: [1, 1, 1.4, 1.9], 10: [1, 1, 1.6, 2.1] } });
werk('mondschein', 'beethoven', 'Mondscheinsonate, Adagio', [42, 53, 68], mondschein, { rubato: .5, lied: 4, vamp: 0, zurueck: 4 });
werk('ode', 'beethoven', 'Ode an die Freude', [108, 136, 166], ode, { kraft: .08, glanz: 4, rubato: .2 });
werk('siciliano', 'vivaldi', 'L’estro armonico, Siciliano', [27, 35, 46], siciliano, { rubato: .45, glanz: -2, lied: 2, trenn: .94, dyn: [[0, .85], [2, 1]] });
werk('jagd', 'vivaldi', 'Der Herbst, Die Jagd', [152, 184, 222], jagd, { rubato: .1, glanz: -3, trenn: .7 });
werk('allegretto', 'beethoven', 'Siebte Sinfonie, Allegretto', [58, 72, 92], allegretto, { rubato: .25, lied: 1, vamp: 1, zurueck: 1, trenn: .92, glanz: 2, dyn: [[0, 1.1], [.99, 1.1], [1, .72], [13, .78], [25, .88], [36, 1.06], [37, 1.18], [48, 1.1]] });
werk('adagio', 'beethoven', 'Pathétique, Adagio cantabile', [46, 58, 74], adagio, { rubato: .6, saal: .8, trenn: .97 });
werk('pastorale', 'beethoven', 'Pastorale, Erwachen auf dem Lande', [184, 214, 246], pastorale, { rubato: .15, glanz: 2, lied: 2, vamp: 7, zurueck: 2, dehn: { 1: [1, 1, 1.1, 1.7] }, dyn: [[0, .75], [2, .72], [8, .85], [14, 1.1], [20, .8], [24, 1.15], [33, .8], [40, 1.1], [56, 1]] });
werk('walzer', 'chopin', 'Walzer cis-Moll', [128, 158, 196], walzer, { rubato: .7, dick: .1, atem: [1.06, .98, .96], fluss: [[0, 1], [31, .96], [32, 1.22], [47, 1.16], [48, 1.26], [62, 1.1], [63, .9]], dyn: [[0, .92], [16, 1], [32, .86], [48, .72], [63, .8]] });
werk('aeolsharfe', 'chopin', 'Étude „Äolsharfe“', [68, 84, 104], aeolsharfe, { rubato: .5, dick: .1, atem: [1.02, .98, .97, 1.03], dyn: [[0, .8], [8, .85], [14, 1.1], [16, .85], [22, 1.05], [28, 1.2], [32, .95], [35, .75]] });
werk('herbstlied', 'tschaikowski', 'Herbstlied (Oktober)', [44, 58, 76], herbstlied, { rubato: .9, atem: [1.04, .97, .96, 1.05], mix: { ...MIX.tschaikowski, celli: .06, violinen: .08 }, dyn: [[0, .8], [8, .9], [12, 1.05], [16, .9], [20, 1.1], [24, 1], [29, .75]] });
werk('andante', 'tschaikowski', 'Fünfte Sinfonie, Andante', [38, 48, 62], andante, { rubato: .7, lied: 4, vamp: 0, mix: { ...MIX.tschaikowski, hoerner: .16 }, dyn: [[0, .62], [3, .8], [8, .95], [12, 1.05], [17, 1.2], [22, .85]] });
werk('romeo', 'tschaikowski', 'Romeo und Julia, Der Streit', [132, 152, 178], romeo, { rubato: .1, glanz: 1, mix: { ...MIX.tschaikowski, trompeten: -.04, posaunen: -.04, oboen: 0 }, dyn: [[0, 1], [10, .95], [16, 1.05], [28, 1.1], [32, 1.2], [39, 1.1]] });
werk('trepak', 'tschaikowski', 'Nussknacker, Trepak', [132, 156, 186], trepak, { rubato: .08, glanz: 1, trenn: .7, dyn: [[0, .95], [16, .85], [24, .9], [27, 1.05], [28, 1.2], [39, 1.25]] });
werk('vent', 'debussy', 'Le vent dans la plaine', [100, 124, 152], vent, { rubato: .25, dyn: [[0, .62], [7, .7], [8, 1.15], [12, .95], [12.9, .6], [14, .68], [20, .85], [21, .75], [24, 1], [26, .9]], mix: { ...MIX.debussy, floeten: -.1, klarinetten: -.1 } });
werk('arabesque2', 'debussy', 'Arabesque Nr. 2', [118, 142, 172], arabesque2, { rubato: .3, lied: 4, vamp: 4, zurueck: 4, dyn: [[0, .75], [4, .8], [12, 1.05], [14, .8], [20, .95], [26, 1.1], [28, .85], [36, 1]] });
const MUSTER = { kreise: satz(4, [`Dm|Dm|Bbmaj7|Bbmaj7|Gm7|Gm7|A7|A7|Dm/F|Dm/F|Ehd|Ehd|Bb|Gm|A7|A7`, `
    A4 4 | F5 3, E5 1 | D5 4 | F5 4 | D5 3, C5 1 | Bb4 4 | A4 2, C#5 2 | E5 4 |
    F5 4 | A5 3, G5 1 | G5 4 | E5 2, D5 2 | F5 4 | D5 2, Bb4 2 | C#5 4 | A4 4`],
  [`D|D|Bm7|Bm7|Gmaj7|Gmaj7|A|A|D/F#|D/F#|Em7|Em7|G|Bm|A7|A7`, `
    F#5 4 | A5 3, F#5 1 | D5 4 | F#5 4 | B4 3, D5 1 | F#5 4 | E5 4 | C#5 4 |
    A5 4 | F#5 2, D5 2 | G5 4 | E5 3, D5 1 | D5 4 | F#5 4 | E5 2, C#5 2 | E5 4`]),
raeder: satz(4, [`Dm|Dm|Dm|Dm|Bb|Bb|C|C|Dm|Dm|F|F|Gm|Gm|A|A`, `
    D5 1.5, E5 1.5, F5 1 | F5 4 | A5 1.5, G5 1.5, F5 1 | E5 4 | D5 1.5, F5 1.5, D5 1 | Bb4 4 | C5 1.5, E5 1.5, G5 1 | E5 4 |
    F5 1.5, E5 1.5, D5 1 | A4 4 | C5 1.5, F5 1.5, A5 1 | G5 4 | Bb5 1.5, A5 1.5, G5 1 | D5 4 | E5 1.5, C#5 1.5, A4 1 | C#5 4`],
  [`D|D|G|G|Bm|Bm|A|A|D|D|G|G|Em|Em|A|A`, `
    F#5 1.5, E5 1.5, D5 1 | A4 4 | B4 1.5, D5 1.5, G5 1 | F#5 4 | D5 1.5, F#5 1.5, B5 1 | A5 4 | E5 1.5, C#5 1.5, A4 1 | E5 4 |
    A5 1.5, F#5 1.5, D5 1 | F#5 4 | G5 1.5, B5 1.5, G5 1 | D5 4 | E5 1.5, G5 1.5, B5 1 | G5 4 | A5 1.5, E5 1.5, C#5 1 | E5 4`]) };
const eigen = (M, modus) => ({ eigen: { n: 4, modus, ...M[modus] }, eigenes: true, rubato: .12, dick: .11 });
werk('glass_dn', 'glass', 'Stille Kreise', [58, 72, 90], kreise, eigen(MUSTER.kreise, 'moll')); werk('glass_moll', 'glass', 'Dunkler Strom', [88, 108, 134], ostinato, { ...eigen(OSTINATO, 'moll'), vamp: 6 }); werk('glass_ds', 'glass', 'Züge bei Nacht', [128, 146, 168], raeder, eigen(MUSTER.raeder, 'moll'));
werk('glass_hn', 'glass', 'Morgen am Fenster', [58, 72, 90], kreise, eigen(MUSTER.kreise, 'dur')); werk('glass_dur', 'glass', 'Heller Strom', [88, 108, 134], ostinato, { ...eigen(OSTINATO, 'dur'), vamp: 6 }); werk('glass_hs', 'glass', 'Fliegende Räder', [128, 146, 168], raeder, eigen(MUSTER.raeder, 'dur'));
// Der freie Modus: acht Takte Harmonie im Kreis, darüber ist alles offen. Die Melodie gehört der Hand, darum beginnt sie leer
const KREIS = [[`Dm|Bb|Gm|A7|Dm|F|Ehd|A7`, `Dm|C|Bb|F/A|Gm|Dm/F|Ehd|A7`, `Dm|Dm|Bb|C|Dm|F|Gm|A7`], [`D|Gmaj7|D/F#|Em7|Bm|G|Em7|A7`, `D|A/C#|Bm|F#m|G|D/F#|Em7|A7`, `D|G|D|A|Bm|G|Em|A7`]];
[['Nachtwache', 'Unterwegs', 'Aufbruch'], ['Morgenluft', 'Spaziergang', 'Festtag']].forEach((z, l) => z.forEach((t, w) => { const modus = l ? 'dur' : 'moll'; werk(`frei_${l}${w}`, 'frei', t, [[52, 64, 80], [84, 100, 120], [118, 136, 160]][w], freispiel, { eigen: { n: 4, modus, h: harmonie(KREIS[l][w], modus), m: Array.from({ length: 8 }, () => []) }, eigenes: true, frei: true, rubato: .2, dick: .1 }); }));

// Welches Stück gerade gilt, sagen allein Licht und Wind. Nur an der Grenze bleibt das alte noch ein wenig, damit nichts flackert
const zone = (x, grenzen, war) => { let i = 0; for (const [j, g] of grenzen.entries()) if (x > g + (war == null ? 0 : war > j ? -.025 : .025)) i = j + 1; return i; };
export function waehleWerk(stil, f, jetzt) { const war = jetzt?.stil === stil ? WO[jetzt.id] : null; return WERKE[MAPPE[stil][zone(f.licht, [.5], war?.[0])][zone(f.wind, [1 / 3, 2 / 3], war?.[1])]]; }
