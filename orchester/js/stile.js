// Die Musik: ein Gedanke (Quinte, Terz, zwei Schritte hinab, die Quinte) in sechs Handschriften.
// Alles steht auf D, in Moll und in Dur. So kann man mitten im Stück den Komponisten wechseln.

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
// "F5 2, E5 t, _ 1 | …": Ton und Länge in Schlägen, t = Triolenachtel, _ = Pause
const linie = s => s.split('|').map(b => { let p = 0; const o = []; for (const n of b.split(',')) { const q = n.trim(); if (!q) continue; const [a, l] = q.split(/\s+/), d = l === 't' ? 1 / 3 : l === 'tt' ? 2 / 3 : +l; if (!(d > 0)) throw new Error('Länge ' + n); if (a !== '_') o.push([p, d, midi(a)]); p += d; } o.lang = p; return o; });
const satz = (n, moll, dur) => { const o = { n, moll: { h: harmonie(moll[0], 'moll'), m: linie(moll[1]) }, dur: { h: harmonie(dur[0], 'dur'), m: linie(dur[1]) } }; for (const x of [o.moll, o.dur]) { if (x.h.length !== x.m.length) throw new Error(`Takte ${x.h.length} und ${x.m.length}`); x.m.forEach((b, i) => { if (Math.abs(b.lang - n) > .01) throw new Error('Takt ' + (i + 1) + ' hat ' + b.lang); }); } o.takte = o.moll.h.length; return o; };

export const NOTEN = {
  chopin: satz(4, [`Dm | Gm/D | A7/C# | Dm | Bb | Gm | Dm/A A7 | Dm | F | C7/E | Dm | A7/C# | Bb | Gm | Ehd A7 | Dm`, `
    F5 2, E5 tt, D5 tt, A4 tt | Bb4 1.5, A4 .5, G4 1, Bb4 1 | A4 1, C#5 1, E5 1, G5 1 | F5 2.5, E5 .5, D5 1 |
    D5 1, F5 1, Bb5 1.5, A5 .5 | G5 2, F5 tt, E5 tt, D5 tt | F5 1, D5 1, C#5 1, E5 1 | D5 3, A4 1 |
    A5 2, G5 tt, F5 tt, C5 tt | E5 2, D5 1, Bb4 1 | A4 1, D5 1, F5 1, A5 1 | G5 2, F5 1, E5 1 |
    F5 1.5, D5 .5, Bb4 1, D5 1 | G5 1.5, D5 .5, Bb4 2 | E5 1, G5 1, C#5 1, E5 1 | D5 3, A4 1`],
  [`D | G/D | A7/C# | D | G | Em7 | D/A A7 | D | Bm | F#m | G | D/F# | Em7 | E7/G# | A7 | D`, `
    F#5 2, E5 tt, D5 tt, A4 tt | B4 1.5, A4 .5, G4 1, B4 1 | A4 1, C#5 1, E5 1, G5 1 | F#5 2.5, E5 .5, D5 1 |
    D5 1, G5 1, B5 1.5, A5 .5 | G5 2, F#5 tt, E5 tt, D5 tt | F#5 1, D5 1, C#5 1, E5 1 | D5 3, A4 1 |
    F#5 2, E5 tt, D5 tt, B4 tt | C#5 2, B4 tt, A4 tt, F#4 tt | B4 1, D5 1, G5 1, B5 1 | A5 2, F#5 1, D5 1 |
    E5 1.5, G5 .5, B5 1, G5 1 | E5 2, D5 1, B4 1 | A4 1, C#5 1, E5 1, G5 1 | F#5 3, A4 1`]),

  tschaikowski: satz(3, [`Dm|Dm|Gm|Gm|A7|A7|Dm|A7|Dm|D7/F#|Gm|Gm|Dm/A|A7|Dm|Dm|F|F|C7|C7/E|Gm|A7/C#|Dm|A7`, `
    F5 2, E5 1 | D5 2, A4 1 | Bb4 2, D5 1 | G5 3 | F5 1, E5 2 | C#5 2, E5 1 | D5 3 | _ 2, A4 1 |
    F5 2, E5 1 | D5 2, A5 1 | Bb5 3 | A5 1, G5 1, D5 1 | F5 2, D5 1 | E5 2, C#5 1 | D5 3 | _ 2, A5 1 |
    A5 1, G5 1, F5 1 | C6 2, A5 1 | Bb5 1.5, A5 .5, G5 1 | E5 2, G5 1 | D5 2, G5 1 | E5 1, A5 1, G5 1 | F5 2, D5 1 | E5 1, C#5 1, A4 1`],
  [`D|D|G|G|A7|A7|D|A7|D|D7|G|Em|D/A|A7|D|D|Bm|Bm|F#m|F#m|G|D/F#|Em7|A7`, `
    F#5 2, E5 1 | D5 2, A4 1 | B4 2, D5 1 | G5 3 | F#5 1, E5 2 | C#5 2, E5 1 | D5 3 | _ 2, A4 1 |
    F#5 2, E5 1 | D5 2, A5 1 | B5 3 | A5 1, G5 1, E5 1 | F#5 2, D5 1 | E5 2, C#5 1 | D5 3 | _ 2, F#5 1 |
    F#5 1, E5 1, D5 1 | B5 2, F#5 1 | A5 1.5, G#5 .5, F#5 1 | C#5 2, F#5 1 | B5 2, G5 1 | A5 2, F#5 1 | G5 1, E5 1, B4 1 | C#5 1, E5 1, G5 1`]),

  debussy: satz(4, [`Dm9 | Bbmaj9/D | Dm9 | G9/D | Ebmaj9 | Db9 | C9 | A9`, `
    F5 1.5, E5 .25, D5 .25, A4 2 | C5 t, D5 t, F5 t, A5 3 | F5 1.5, E5 .25, D5 .25, C5 .5, A4 .5, F4 1 | B4 1, D5 .5, F5 .5, A5 2 |
    G5 1.5, F5 .25, D5 .25, Bb4 2 | Ab5 .5, F5 .5, Eb5 .5, Db5 .5, B4 2 | G4 .5, Bb4 .5, C5 .5, D5 .5, E5 2 | G5 tt, E5 tt, C#5 tt, B4 1, A4 1`],
  [`Dmaj9 | Gmaj9/D | Dmaj9 | E9/D | Bbmaj9 | C9 | A9sus | A9`, `
    F#5 1.5, E5 .25, D5 .25, A4 2 | B4 t, D5 t, E5 t, F#5 1, A5 2 | F#5 1.5, E5 .25, D5 .25, B4 .5, A4 .5, F#4 1 | G#4 1, B4 .5, D5 .5, F#5 2 |
    A5 1.5, F5 .25, D5 .25, C5 2 | G5 .5, E5 .5, D5 .5, C5 .5, Bb4 2 | A4 .5, B4 .5, D5 .5, E5 .5, G5 2 | E5 1, C#5 1, B4 2`]),

  glass: satz(4, [`Dm|Dm|F/C|F/C|Gm/Bb|Gm/Bb|A|A|Bb|Bb|F/A|F/A|Gm|Gm|A7|A7`, `
    F5 4 | F5 2, D5 2 | C5 4 | A4 4 | Bb4 4 | Bb4 2, D5 2 | C#5 4 | E5 4 |
    D5 4 | F5 4 | C5 4 | A4 4 | Bb4 2, D5 2 | G5 4 | E5 4 | C#5 4`],
  [`D|D|F#m/C#|F#m/C#|Bm|Bm|G|A|G|G|D/F#|D/F#|Em|Em|A|A`, `
    F#5 4 | F#5 2, E5 2 | C#5 4 | A4 4 | B4 4 | B4 2, D5 2 | D5 4 | C#5 2, E5 2 |
    D5 4 | B4 4 | A4 4 | D5 2, F#5 2 | G5 4 | E5 4 | E5 4 | C#5 4`]),

  vivaldi: satz(4, [`Dm | A/C# | Dm Gm | A | Dm Gm | C F | Bb Ehd | A7 Dm | F | C/E | Dm | A7/C# | Dm Gm | C F | Bb Gm | A7`, `
    A4 .5, F5 .5, F5 .25, E5 .25, D5 .25, E5 .25, F5 .5, D5 .5, A5 .5, F5 .5 | E5 .5, C#5 .5, E5 .25, D5 .25, C#5 .25, D5 .25, E5 .5, A4 .5, A5 .5, E5 .5 |
    F5 .25, E5 .25, F5 .25, G5 .25, A5 .5, F5 .5, G5 .25, F5 .25, G5 .25, A5 .25, Bb5 .5, G5 .5 | A5 .25, G5 .25, F5 .25, E5 .25, C#5 .5, E5 .5, A4 1, _ 1 |
    D5 .25, F5 .25, A5 .25, F5 .25, D5 .25, F5 .25, A5 .25, F5 .25, D5 .25, G5 .25, Bb5 .25, G5 .25, D5 .25, G5 .25, Bb5 .25, G5 .25 |
    C5 .25, E5 .25, G5 .25, E5 .25, C5 .25, E5 .25, G5 .25, E5 .25, C5 .25, F5 .25, A5 .25, F5 .25, C5 .25, F5 .25, A5 .25, F5 .25 |
    Bb4 .25, D5 .25, F5 .25, D5 .25, Bb4 .25, D5 .25, F5 .25, D5 .25, Bb4 .25, E5 .25, G5 .25, E5 .25, Bb4 .25, E5 .25, G5 .25, E5 .25 |
    A4 .25, C#5 .25, E5 .25, C#5 .25, G5 .25, E5 .25, C#5 .25, E5 .25, D5 1, _ 1 |
    A5 2, F5 1, A5 1 | G5 2, E5 2 | F5 1.5, E5 .5, D5 2 | E5 1, C#5 1, A4 2 | A5 2, Bb5 1.5, A5 .5 | G5 2, A5 1.5, G5 .5 | F5 2, G5 1.5, F5 .5 | E5 2, C#5 1, E5 1`],
  [`D | A/C# | D G | A | D G | C#dim F#m | Bm Em | A7 D | Bm | F#m/A | G | D/F# | Em A7 | D G | Em E7 | A7`, `
    A4 .5, F#5 .5, F#5 .25, E5 .25, D5 .25, E5 .25, F#5 .5, D5 .5, A5 .5, F#5 .5 | E5 .5, C#5 .5, E5 .25, D5 .25, C#5 .25, D5 .25, E5 .5, A4 .5, A5 .5, E5 .5 |
    F#5 .25, E5 .25, F#5 .25, G5 .25, A5 .5, F#5 .5, G5 .25, F#5 .25, G5 .25, A5 .25, B5 .5, G5 .5 | A5 .25, G5 .25, F#5 .25, E5 .25, C#5 .5, E5 .5, A4 1, _ 1 |
    D5 .25, F#5 .25, A5 .25, F#5 .25, D5 .25, F#5 .25, A5 .25, F#5 .25, D5 .25, G5 .25, B5 .25, G5 .25, D5 .25, G5 .25, B5 .25, G5 .25 |
    C#5 .25, E5 .25, G5 .25, E5 .25, C#5 .25, E5 .25, G5 .25, E5 .25, C#5 .25, F#5 .25, A5 .25, F#5 .25, C#5 .25, F#5 .25, A5 .25, F#5 .25 |
    B4 .25, D5 .25, F#5 .25, D5 .25, B4 .25, D5 .25, F#5 .25, D5 .25, B4 .25, E5 .25, G5 .25, E5 .25, B4 .25, E5 .25, G5 .25, E5 .25 |
    A4 .25, C#5 .25, E5 .25, C#5 .25, G5 .25, E5 .25, C#5 .25, E5 .25, D5 1, _ 1 |
    F#5 2, D5 1, F#5 1 | C#5 2, A4 2 | B4 1.5, C#5 .5, D5 2 | F#5 1, D5 1, A4 2 | G5 2, C#5 1.5, E5 .5 | F#5 2, B5 1.5, A5 .5 | G5 2, G#5 1.5, F#5 .5 | E5 2, C#5 1, E5 1`]),

  beethoven: satz(4, [`Dm | Dm | Edim7/G | A7/C# | Dm | Bb Gm | Dm/A A7 | Dm | F | Bb/F | C7/E | F | Dm | Gm | Edim7 | A7`, `
    _ .5, A4 .5, A4 .5, A4 .5, F5 2 | _ .5, F5 .5, E5 .5, D5 .5, A4 2 | _ .5, Bb4 .5, Bb4 .5, Bb4 .5, G5 2 | _ .5, G5 .5, F5 .5, E5 .5, C#5 2 |
    _ .5, D5 .5, E5 .5, F5 .5, A5 2 | _ .5, A5 .5, Bb5 .5, A5 .5, G5 1, D5 1 | F5 1, D5 1, C#5 .5, D5 .5, E5 .5, C#5 .5 | D5 1, D5 .5, D5 .5, D5 1, _ 1 |
    C5 2, A5 1.5, G5 .5 | F5 1, D5 1, Bb4 1, D5 1 | C5 2, Bb5 1.5, A5 .5 | A5 1, G5 .5, F5 .5, C5 2 |
    D5 1, F5 1, A5 1.5, G5 .5 | G5 1, F5 .5, D5 .5, Bb4 2 | E5 1, G5 1, Bb5 1, G5 1 | A5 .5, A5 .5, A5 .5, A5 .5, A4 1, _ 1`],
  [`D | D | Em | A7/C# | D | G Em | D/A A7 | D | G | D/F# | Em | D/F# | Bm | G | E7/G# | A7`, `
    _ .5, A4 .5, A4 .5, A4 .5, F#5 2 | _ .5, F#5 .5, E5 .5, D5 .5, A4 2 | _ .5, B4 .5, B4 .5, B4 .5, G5 2 | _ .5, G5 .5, F#5 .5, E5 .5, C#5 2 |
    _ .5, D5 .5, E5 .5, F#5 .5, A5 2 | _ .5, A5 .5, B5 .5, A5 .5, G5 1, E5 1 | F#5 1, D5 1, C#5 .5, D5 .5, E5 .5, C#5 .5 | D5 1, D5 .5, D5 .5, D5 1, _ 1 |
    B4 2, G5 1.5, F#5 .5 | F#5 1, D5 1, A4 1, D5 1 | E5 2, B5 1.5, A5 .5 | A5 1, F#5 .5, E5 .5, D5 2 |
    D5 1, F#5 1, B5 1.5, A5 .5 | G5 1, F#5 .5, E5 .5, D5 2 | E5 1, G#5 1, B5 1, G#5 1 | A5 .5, A5 .5, A5 .5, A5 .5, A4 1, _ 1`]),
};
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

// ---------------------------------------------------------------- Handschriften. K: Kapelle, k: der laufende Schlag (siehe kapelle.js)
// dick: so viel nimmt sich der Satz im vollen Sturm zurück, damit alle Stile gleich laut bleiben.
// Jede Handschrift muss alles können: ruhend und treibend, zart und gewaltig, dunkel und strahlend. Und dabei sie selbst bleiben.
export const STILE = {
  // Nocturne bis Revolutionsetüde: der Flügel singt über der linken Hand, die Streicher legen einen Schein darunter
  chopin: {
    takt: 4, tempo: f => zw(42, 106, f.wind), rubato: 1, dick: .1, mix: { fluegel: .16, violinen: -.1, bratschen: -.08, celli: -.03, kontrabass: -.08, floeten: -.12, hoerner: -.12, harfe: -.1, trompeten: -.1, posaunen: -.12 },
    spiele(K, k) {
      const { f, b, ch, takt } = k, W = f.wind, G = f.glut, S = f.sehn, St = sturm(f), dunkel = f.licht < .2, hoch = f.licht > .8 ? 12 : dunkel ? -12 : 0, bass = ab(ch.bass, dunkel ? 28 : 31), l = K.lage(dunkel ? 'linkstief' : 'links', ch.pcs, dunkel ? 43 : 50, dunkel ? 60 : 68, 3), ped = k.rest + f.dampf * .3, P = { choke: true, rel: .3 + f.dampf * .75 }, st = .3 + .4 * G;
      const oktaven = G > .5; if (b % 2 === 0) { K.ton('fluegel', 'ton', bass, { v: st + .14, d: ped, ...P }); if (oktaven) K.ton('fluegel', 'ton', bass + 12, { v: st, d: ped, ...P }); }
      // Linke Hand: vom ruhigen Akkord über Triolen bis zur Brandung über drei Oktaven
      let Q; if (W < .2) Q = b % 2 || G > .6 ? [[0, l[0]], [.02 + .02 * S, l[1]], [.04 + .04 * S, l[2]]] : [];
      else if (W > .72) { const L = leiter(ch.pcs, bass + 5, bass + 36), i0 = (b % 4) * 6; Q = Array.from({ length: 6 }, (_, i) => [i / 6, L[welle(i0 + i, L.length)]]).slice(b % 2 ? 0 : 1); }
      else if (W > .5) Q = (b % 2 ? [l[2], l[1], l[2], l[1], l[0], l[1]] : [null, bass + 12 < l[0] ? bass + 12 : l[0], l[0], l[1], l[2], l[1]]).map((m, i) => [i / 6, m]); else Q = (b % 2 ? [l[2], l[1], l[0]] : [null, l[0], l[1]]).map((m, i) => [i / 3, m]);
      for (const [at, m] of Q) if (m) K.ton('fluegel', 'ton', m, { at, v: st * (at ? .74 : .86) * (W > .72 ? 1.12 : 1), d: Math.min(ped - at, W > .72 ? 1.2 + f.dampf * 2 : 9), ...P });
      // Rechte Hand: je sehnsüchtiger, desto mehr Vorschläge, Doppelschläge und Läufe; mit der Glut kommen Oktaven und volle Griffe
      const sing = .6 + .34 * G;
      for (const n of k.mel) {
        const m = n.m + hoch; K.ton('fluegel', 'ton', m, { at: n.at, v: sing + (n.at || b % 2 ? 0 : .05), d: n.d + .15, r: 1, ...P }); if (oktaven) K.ton('fluegel', 'ton', m + (hoch > 0 ? -12 : 12), { at: n.at + .012, v: sing * .74, d: n.d + .12, ...P });
        if (G > .72 && n.d >= .9) { const u = leiter(ch.pcs, m + (hoch > 0 ? -10 : 2), m + (hoch > 0 ? -2 : 10)); for (const x of u.filter((_, i) => i % 2 === 0).slice(0, 2)) K.ton('fluegel', 'ton', x, { at: n.at + .006, v: sing * .55, d: n.d, ...P }); }
        const L = leiter(ch.leiter, m - 14, m + 16), i = nahe(L, m); if (S > .35 && St < .5 && n.d >= .9 && K.wuerfel() < S * .5) K.ton('fluegel', 'ton', L[i + 1], { at: n.at - .085, v: sing * .55, d: .1, ...P, rel: .1 });
        if (n.d >= 2 && S > .5 && (k.runde || takt > 7 || W > .5) && K.wuerfel() < S) { // Verzierung auf dem langen Ton
          const lauf = St > .4 || K.wuerfel() < .55, F = St > .4 ? [7, 6, 5, 4, 3, 2, 1, 0, -1, 0, 1, 2] : lauf ? [0, 1, 2, 4, 6, 5, 4, 3, 2, 1] : [1, 0, -1, 0, 1], von = n.at + n.d - (lauf ? 1.25 : .9), je = (lauf ? 1.15 : .75) / F.length; F.forEach((s, j) => L[i + s] && K.ton('fluegel', 'ton', L[i + s], { at: von + j * je, v: sing * (.5 + .14 * Math.sin(j / F.length * 3.1)), d: je * 1.4, r: 1, ...P, rel: .15 }));
        }
      }
      // Orchester: ein Schein in der Stille, Tremolo und Blech im Sturm
      const halo = clamp(.08 + f.dampf * .4 + S * .28 + G * .55), beb = St > .3 && G > .35 ? 'trem' : 'sus', weich = beb === 'trem' ? .2 : .6;
      if (k.neu) {
        K.halte('bratschen', beb, K.lage('br', ch.pcs, 53, 67, 2), { v: .5 * halo + .1, a: weich }); K.halte('celli', beb, [ab(ch.bass, 38), ab(ch.pcs[2], 45)], { v: .5 * halo + .1, a: weich }); if (halo > .35) K.halte('violinen', beb, K.lage('vl', ch.pcs, 62, 77, G > .4 ? 3 : 2), { v: .42 * halo + .08, a: weich }); else K.los('violinen');
        if (G > .25) K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .5 }); else K.los('kontrabass'); if (G > .42) K.halte('hoerner', 'sus', K.lage('hr', ch.pcs, 52, 66, 2), { v: .55, a: .3 }); else K.los('hoerner'); if (G > .8) K.halte('posaunen', 'sus', K.lage('ps', ch.pcs, 45, 60, 3), { v: .55, a: .1 }); else K.los('posaunen');
        if (G > .62 && St > .3 && dominante(ch)) K.ton('pauken', 'roll', 45, { d: k.rest - .1, v: .3 + .3 * G, a: .2, swell: .7, choke: true, rel: .25 }); if (G > .85 && St > .5 && takt % 8 === 0) K.ton('glocken', 'crash', 0, { v: .5 });
      }
      if (St > .35 && b % 2 === 0) for (const [at, m] of [[0, ab(ch.bass, 36)], [.5, ab(ch.pcs[2], 38)]]) { K.ton('celli', 'spic', m, { at, v: .55 + .3 * St }); K.ton('kontrabass', 'spic', ab(m % 12, 26), { at, v: .5 + .25 * St }); }
      if (G > .5) K.sing('violinen', k, { okt: hoch, v: .8, schwung: S }); else if (k.runde % 2 && f.licht > .55) K.sing('floeten', k, { okt: 12, v: .5 }); else if (dunkel && S > .3) K.sing('celli', k, { okt: -12, v: .55, schwung: S }); else if (k.runde % 2) K.sing('klarinetten', k, { okt: 0, v: .5 });
      if (S > .5 && St < .6 && b % 2 === 0 && takt % 8 > 1) K.gegen('celli', k, 50, 65, { d: 2.05, v: .5 + .3 * G }); if (f.dampf > .7 && k.neu && b === 0) K.harfe(k, .35); if (f.licht > .7 && k.mel.length && b % 2 === 0) K.ton('celesta', 'ton', k.mel[0].m + 12, { at: k.mel[0].at + .02, v: .4 });
      if (G > .7) { if (b === 0) K.ton('pauken', 'hit', ab(ch.bass, 41), { v: .4 + .25 * G }); K.sing('trompeten', k, { okt: 0, v: .55, still: true }); }
    },
  },

  // Walzer: Bass eins, Hörner und Bratschen zwei und drei, darüber die große Linie. Von der Valse triste bis zum Ballsaal im Wirbel
  tschaikowski: {
    takt: 3, tempo: f => zw(88, 232, f.wind), rubato: .7, mix: { violinen: .06, floeten: -.05, celesta: -.05, harfe: .02, hoerner: -.04, bratschen: -.04, trompeten: -.1, posaunen: -.08 },
    spiele(K, k) {
      const { f, b, ch, takt } = k, G = f.glut, W = f.wind, S = f.sehn, St = sturm(f), ruhig = W < .28, wurz = takt % 2 && ch.name === k.vor?.name ? ab(ch.pcs[2], 31) : ab(ch.bass, 31);
      if (b === 0) {
        const bog = G > .62 && W > .4 ? 'spic' : 'pizz'; if (ruhig) { K.ton('kontrabass', 'sus', ab(wurz, 28), { v: .5, d: 2.6, a: .15 }); K.ton('celli', 'pizz', wurz + 12, { v: .6 }); } else { K.ton('kontrabass', bog, wurz, { v: .85 }); K.ton('celli', bog, wurz + 12, { v: .7 }); }
        if (G > .5) K.ton('fagotte', 'stac', wurz + 12, { v: .6 }); if (G > .55 && (takt % 4 === 0 || G > .85)) K.ton('pauken', 'hit', ab(ch.bass, 41), { v: .5 + .3 * G }); if (G > .66) K.ton('posaunen', 'tuba', ab(ch.bass, 28), { v: .55, d: .9 });
        if ((G > .3 || f.dampf > .4 || ruhig) && (takt % 4 === 0 || f.dampf > .65 || ruhig && takt % 2 === 0)) { const L = leiter(ch.pcs, 50, 84), je = W > .7 ? .2 : .32; L.slice(0, 9).forEach((m, i) => K.ton('harfe', 'pluck', m, { at: i * je, v: .5 + .02 * i })); }
        if (G > .72 && (takt === 0 || takt === 10 || takt === 16 || St > .6 && takt % 8 === 0)) K.ton('glocken', 'crash', 0, { v: .5 + .4 * G }); if (St > .35 && takt % 8 === 6) { K.ton('pauken', 'roll', 45, { d: 5.6, v: .35 + .25 * G, swell: .8, choke: true, rel: .2 }); K.ton('glocken', 'swells', 0, { at: 6 - 1.05 / k.d, v: .3 + .3 * G }); }
      } else {
        const a = K.lage('nach', ch.pcs, 54, 68, 3); if (G > .3) for (const m of a.slice(0, 2)) K.ton('hoerner', 'stac', m, { v: .5 + .2 * G }); for (const m of a) K.ton('bratschen', G > .6 ? 'spic' : 'pizz', m, { v: b === 1 ? .62 : .54 }); if (G > .22) for (const m of K.lage('nach2', ch.pcs, 60, 73, 2)) K.ton('violinen', 'pizz', m, { v: b === 1 ? .4 : .34 }); if (G < .4 && !ruhig) K.ton('klarinetten', 'stac', a[2], { v: .4 });
      }
      // Ein liegender Schleier für die langsamen und die verhangenen Walzer
      if (b === 0) { if (ruhig || f.dampf > .6) { K.halte('bratschen', 'sus', K.lage('br', ch.pcs, 53, 67, 2), { v: .32 + .15 * f.dampf, a: .5 }); K.halte('celli', 'sus', [ab(ch.bass, 41)], { v: .36, a: .5 }); } else { K.los('bratschen'); K.los('celli'); } }
      // Wer singt
      const B = takt >= 16; if (G > .52) { K.sing('violinen', k, { v: .95, schwung: S }); K.sing('violinen', k, { okt: f.licht > .75 ? 12 : -12, v: .6, still: true, schwung: S }); if (G > .7) { K.sing('celli', k, { okt: -12, v: .8, still: true }); K.sing('trompeten', k, { v: .55 * G, still: true }); } if (G > .6 && f.licht > .5) K.sing('floeten', k, { okt: 12, v: .6, still: true }); if (f.licht < .25) K.sing('posaunen', k, { okt: -12, v: .5, still: true }); }
      else { const wahl = f.licht > .6 ? ['floeten', 'solovioline', 'oboen'] : f.licht < .36 ? ['celli', 'klarinetten', 'hoerner'] : ['violinen', 'oboen', 'solovioline', 'klarinetten'], w = wahl[(k.runde * 2 + B) % wahl.length]; K.sing(w, k, { okt: { floeten: 12, celli: -12, hoerner: -12, klarinetten: f.licht < .36 ? -12 : 0 }[w] ?? 0, v: .85, schwung: S }); if (G > .35 && w !== 'violinen') K.sing('violinen', k, { v: .5, still: true }); }
      if (G > .56 && b === 0) { K.halte('hoerner', 'sus', K.lage('hrs', ch.pcs, 52, 67, 3), { v: .42 + .25 * G, a: .1 }); if (G > .74) K.halte('posaunen', 'sus', K.lage('ps', ch.pcs, 45, 60, 3), { v: .55, a: .08 }); else K.los('posaunen'); } else if (b === 0) { K.los('hoerner'); K.los('posaunen'); }
      if (S > .45 && b === 0) K.gegen(G > .5 && f.licht < .5 ? 'hoerner' : ruhig ? 'fagotte' : 'celli', k, 50, 67, { d: 3.05, v: .55 + .3 * S, swell: .5 * S });
      // Glitzern und Wirbel
      if (f.licht > .58 && b > 0) { const L = leiter(ch.pcs, 79, 100); for (let i = 0; i < 2; i++) K.ton('celesta', 'ton', L[(takt * 2 + b * 2 + i) % Math.min(7, L.length)], { at: i / 2, v: .42 + .25 * f.licht }); }
      if (W > .55 && (takt % 4 === 3 || k.pause || St > .5 && takt % 2)) { const n = W > .75 ? 3 : 4, L = leiter(ch.leiter, 74, 98), id = takt % 8 === 3 || takt % 4 === 1 ? 'klarinetten' : 'floeten', o = id === 'floeten' ? 0 : -12, ab_ = takt % 4 === 1; for (let i = 0; i < n; i++) { const j = b * n + i; K.ton(id, 'sus', L[ab_ ? Math.max(0, 3 * n - 1 - j) : Math.min(L.length - 1, j)] + o, { at: i / n, d: 1.2 / n, v: .55 + .1 * G, leg: i > 0, a: .015, rel: .07 }); } }
    },
  },

  // Prélude: Akkorde wandern als Farben, die Flöte zieht eine Arabeske, darunter Wasser: vom Spiegel bis zur schweren See
  debussy: {
    takt: 4, tempo: f => zw(42, 102, f.wind), rubato: .55, mix: { floeten: .06, violinen: -.09, bratschen: -.08, celli: -.06, harfe: .1, celesta: .02, hoerner: -.08, trompeten: -.14, klarinetten: -.1, kontrabass: -.06, posaunen: -.08 },
    spiele(K, k) {
      const { f, b, ch, takt } = k, G = f.glut, W = f.wind, St = sturm(f), schweb = schwebend(ch);
      if (k.neu) {
        const beb = W > .55 || f.dampf > .8 && takt % 2; K.halte('violinen', beb ? 'trem' : 'sus', K.lage('vl', ch.pcs, 66 + 5 * f.licht, 83 + 5 * f.licht, 3), { v: .42 + .2 * G, a: .8 }); K.halte('bratschen', beb ? 'trem' : 'sus', K.lage('br', ch.pcs, 54, 68, 2), { v: .5, a: .7 }); if (St < .3) K.halte('celli', 'sus', [ab(ch.bass, 38), ab(ch.pcs[2], 45)], { v: .52, a: .7 }); else K.los('celli'); K.halte('kontrabass', St > .5 ? 'trem' : 'sus', [ab(ch.bass, 26)], { v: .55, a: .6 });
        if (G > .26) K.halte('hoerner', 'sus', K.lage('hr', ch.pcs, 52, 67, G > .5 ? 4 : 2), { v: .42 + .2 * G, a: .6 }); else K.los('hoerner'); if (G > .58) K.halte('trompeten', f.dampf > .5 ? 'mute' : 'sus', K.lage('tp', ch.pcs, 62, 77, 3), { v: .5, a: .4 }); else K.los('trompeten'); if (G > .74) K.halte('posaunen', 'sus', K.lage('ps', ch.pcs, 45, 60, 3), { v: .5, a: .4 }); else K.los('posaunen');
        if (takt % 4 === 0 && (f.dampf > .35 || G > .5)) K.ton('glocken', 'swells', 0, { v: .28 + .3 * G }); if (takt === 0 && f.dampf > .6) K.ton('glocken', 'gong', 0, { v: .22 + .3 * G }); if (G > .72 && St > .3 && takt % 4 === 0) K.ton('glocken', 'crash', 0, { v: .4 + .4 * St }); if (G > .55 && takt % 2) K.ton('pauken', 'roll', ab(ch.bass, 41), { d: 3.7, v: .25 + .3 * G, a: .5, swell: .9, choke: true, rel: .4 });
      }
      // Schwere See: Celli und Bässe rollen
      if (St > .3) { const R = leiter(schweb, 38, 62); for (let i = 0; i < 6; i++) K.ton('celli', 'sus', R[welle(b * 6 + i, R.length)], { at: i / 6, d: .2, v: .4 + .3 * St, leg: i > 0, a: .02, rel: .1 }); }
      // Harfe: Akkordbrechung, Wellen oder ein Glissando in den nächsten Takt
      const L = leiter(schweb, 48, 88); if (b === 3 && (f.dampf > .5 || W > .5) && takt % 2) { const N = leiter(schweb, 50, 93); N.forEach((m, i) => K.ton('harfe', 'pluck', m, { at: .15 + i / N.length * .85, v: .3 + .22 * i / N.length })); }
      else if (W > .34) for (let i = 0; i < 6; i++) K.ton('harfe', 'pluck', L[Math.min(L.length - 1, 1 + welle(b * 6 + i, 11))], { at: i / 6, v: i ? .38 : .5 }); else if (b % 2 === 0) L.slice(b ? 4 : 0, b ? 9 : 5).forEach((m, i) => K.ton('harfe', 'pluck', m, { at: i * .16, v: .5 }));
      // Wasser in den Klarinetten und Flöten
      if (W > .28) { const id = b % 2 ? 'klarinetten' : G > .4 || k.stimme !== 'floeten' ? 'floeten' : 'klarinetten', R = leiter(schweb, id === 'floeten' ? 76 : 62, id === 'floeten' ? 90 : 78), n = W > .6 && W < .85 ? 8 : 6; for (let i = 0; i < n; i++) K.ton(id, 'sus', R[welle(i + takt, Math.min(4, R.length))], { at: i / n, d: 1.15 / n, v: .34 + .1 * W, leg: i > 0, a: .02, rel: .12 }); }
      // Die Arabeske
      const wahl = f.licht < .2 ? ['fagotte', 'klarinetten', 'celli'] : f.licht < .4 ? ['klarinetten', 'oboen', 'solovioline'] : ['floeten', 'oboen', 'floeten', 'solovioline'], w = wahl[k.runde % wahl.length]; K.stimme = w; K.sing(w, k, { okt: w === 'floeten' && f.licht > .7 ? 12 : w === 'fagotte' || w === 'celli' ? -12 : 0, v: .85, schwung: f.sehn }); if (G > .5) { K.sing('violinen', k, { okt: 12, v: .7, still: true, schwung: f.sehn }); K.sing('violinen', k, { v: .6, still: true }); if (G > .75) K.sing('trompeten', k, { v: .55, still: true }); }
      if (f.licht > .55) for (const n of k.mel) if (n.d >= .5) K.ton('celesta', 'ton', n.m + 12, { at: n.at + .02, v: .5 }); if (f.sehn > .6 && St < .3 && b % 2 === 0) K.gegen('celli', k, 52, 67, { d: 2.05, v: .5 });
    },
  },

  // Muster: gebrochene Dreiklänge, drei gegen zwei, in Blöcken gestuft. Die Sehnsucht legt lange Linien darüber
  glass: {
    takt: 4, tempo: f => zw(63, 168, f.wind), rubato: .12, dick: .11, mix: { fluegel: .06, violinen: -.05, bratschen: -.1, celli: -.02, floeten: -.12, klarinetten: -.12, orgel: -.05, hoerner: -.06, trompeten: -.12, posaunen: -.08, solovioline: .02 },
    spiele(K, k) {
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
    },
  },

  // Concerto: Motorik, Quintfälle, Continuo. Ruhig wird es zum Largo mit Regentropfen, im Sturm zum Sommergewitter
  vivaldi: {
    takt: 4, tempo: f => zw(44, 134, f.wind), rubato: .25, dick: .06, linie: (T, f) => (f.wind < .42 && T.length > 6 ? gesang(T) : T), mix: { violinen: .06, solovioline: .08, cembalo: .06, bratschen: -.06, celli: 0, kontrabass: -.05, oboen: -.1, trompeten: -.12, hoerner: -.12, orgel: -.12, fagotte: -.05 },
    spiele(K, k) {
      const { f, b, ch, takt } = k, G = f.glut, W = f.wind, S = f.sehn, St = sturm(f), solo = takt >= 8, bass = ab(ch.bass, 36), l = K.lage('co', ch.pcs, 57, 71, 3), leise = solo ? .72 : 1, largo = W < .42, hoch = f.licht > .75 && solo && takt < 12 ? 12 : f.licht < .2 ? -12 : 0;
      // Continuo
      const cem = [bass - (bass > 43 ? 12 : 0), ...l]; if (!largo || k.neu || b % 2 === 0) cem.forEach((m, i) => K.ton('cembalo', 'ton', m < 36 ? m + 12 : m, { at: i * (largo ? .07 : .018), v: (b % 2 ? .5 : .66) * leise })); if (!largo) K.ton('cembalo', 'ton', l[(b + takt) % 3] + 12 > 80 ? l[0] : l[(b + takt) % 3] + 12, { at: .5, v: .36 * leise });
      if (k.neu) { if (f.dampf > .5) K.halte('orgel', 'sus', [ab(ch.bass, 48), ...l.slice(1)], { v: .2 + .3 * f.dampf, a: .3 }); else K.los('orgel'); }
      if (largo) {
        // Largo: liegende Bässe, darüber tropfende Pizzicati, die Solovioline singt und verziert
        if (k.neu) { K.halte('celli', 'sus', [bass], { v: .42 + .3 * G, a: .25 }); K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .36 + .3 * G, a: .25 }); if (W < .16 || f.dampf > .55 || G > .45) { K.halte('bratschen', 'sus', K.lage('br', ch.pcs, 53, 67, 2), { v: .32 + .3 * G, a: .5 }); K.halte('violinen', 'sus', K.lage('vs', ch.pcs, 62, 74, 2), { v: .26 + .25 * G, a: .5 }); } else { K.los('bratschen'); K.los('violinen'); } if (G > .55) K.halte('hoerner', 'sus', K.lage('hr', ch.pcs, 52, 65, 2), { v: .5, a: .15 }); else K.los('hoerner'); }
        if (W >= .16) { const n = W > .28 ? 4 : 2; for (let j = 0; j < n; j++) { K.ton('bratschen', 'pizz', l[welle(b * n + j, 3)], { at: j / n, v: .36 + .2 * G }); if (j % 2 === 0) K.ton('violinen', 'pizz', l[welle(b * n + j + 1, 3)] + 12, { at: j / n + .5 / n, v: .22 + .2 * G }); } }
        for (const n of k.mel) { const m = n.m + hoch; K.ton('solovioline', 'sus', m, { at: n.at, d: n.d * 1.02, v: .86, r: 1, leg: true, a: .05, rel: .22, swell: n.d >= 1 ? .2 + .4 * S : 0 }); if (G > .42) K.ton('violinen', 'sus', m, { at: n.at, d: n.d, v: .75 * G, leg: true, a: .07, swell: .2 }); if (G > .7) K.ton('oboen', 'sus', m > 86 ? m - 12 : m, { at: n.at, d: n.d, v: .5, leg: true }); if (hoch < 0) K.ton('celli', 'sus', m, { at: n.at, d: n.d, v: .5, leg: true });
          if (S > .35 && n.d >= 1 && K.wuerfel() < .35 + .6 * S) { const L = leiter(ch.leiter, m - 5, m + 9), i = nahe(L, m), F = n.d >= 2 ? [1, 0, 1, 0, 1, 0, -1, 0] : [1, 0, -1, 0], je = .5 / F.length, von = n.at + n.d - .56; F.forEach((s, j) => L[i + s] && K.ton('solovioline', 'sus', L[i + s], { at: von + j * je, d: je * 1.1, v: .55, r: 1, a: .012, rel: .05, leg: true })); } }
        if (G > .62 && b % 2 === 0) { K.ton('pauken', 'hit', ab(ch.pcs.includes(2) ? 2 : 9, 41), { v: .35 + .2 * G }); K.ton('trompeten', 'sus', K.lage('tp', ch.pcs, 64, 76, 1)[0], { d: 1.4, v: .45, a: .05 }); } return;
      }
      if (k.neu) { K.los('celli'); K.los('kontrabass'); K.los('hoerner'); }
      if (!solo || G > .4 || b % 2 === 0) { const L = leiter(ch.leiter, bass - 5, bass + 12), i = nahe(L, bass), Z = k.rest <= 1 && k.nach ? ab(k.nach.bass, bass - 6) : null, zwi = Z != null && Math.abs(Z - bass) > 2 ? L[nahe(L, Z + (Z > bass ? -2 : 2))] : b % 2 ? L[i + 2] ?? bass : bass; for (let j = 0; j < 2; j++) { const m = j ? zwi : b % 2 ? (solo ? ab(ch.pcs[2], 38) : bass) : bass; K.ton('celli', solo && G < .5 ? 'pizz' : 'spic', m, { at: j / 2, v: (j ? .56 : .74) * leise }); if (!j || G > .5) K.ton('kontrabass', solo && G < .7 ? 'pizz' : 'spic', ab(m % 12, 28), { at: j / 2, v: (j ? .45 : .7) * leise }); } if (G > .55) K.ton('fagotte', 'stac', bass, { v: .5 }); }
      // Mittelstimmen: Achtel, im Gewitter bebende Sechzehntel
      const blitz = St > .35; if (!solo || G > .6) { const n = blitz ? 4 : 2; for (let j = 0; j < n; j++) { K.ton('bratschen', 'spic', l[1] > 66 ? l[1] - 12 : l[1], { at: j / n, v: (j ? .42 : .56) * leise * (1 + .3 * St) }); if (G > .35) K.ton('violinen', 'spic', l[2], { at: j / n, v: (j ? .32 : .44) * leise * (1 + .3 * St) }); } K.los('bratschen'); } else if (k.neu) K.los('bratschen');
      // Oberstimmen
      const kurz = (id, o, v) => { for (const n of k.mel) { const m = n.m + o, lang = n.d > .6; K.ton(id, id === 'solovioline' || lang ? 'sus' : 'spic', m, { at: n.at, d: id === 'solovioline' || lang ? n.d * (lang ? .96 : .82) : 0, v: v * (n.at === 0 ? 1.06 : .9), a: .012, rel: lang ? .2 : .07, leg: id === 'solovioline' || lang, r: 1, swell: lang ? .3 * S : 0 }); if (n.d >= 1.5 && lang && S > .15) { const L = leiter(ch.leiter, m, m + 4), N = S > .6 ? 7 : 5; for (let j = 0; j < N; j++) K.ton(id, id === 'solovioline' ? 'sus' : 'spic', j % 2 ? m : L[1] ?? m, { at: n.at + n.d - .05 - N * .115 + j * .115, d: .13, v: v * .55, a: .01, rel: .05, leg: true }); } } };
      if (!solo) { if (G > .3) kurz('violinen', 0, .82); kurz('solovioline', 0, G > .3 ? .42 : .8); if (f.licht > .55 && G > .35) K.sing('oboen', k, { v: .5, still: true, kurz: true }); if (f.licht > .75) K.sing('floeten', k, { okt: 12, v: .45, still: true, kurz: true }); if (G > .55 || f.licht < .2) K.sing('violinen', k, { okt: -12, v: .4, still: true, art: 'spic' }); if (k.neu) K.los('violinen'); }
      else {
        kurz('solovioline', hoch, .85); if (W > .7 && !k.mel.length && !k.begleitet) { const L = leiter(ch.pcs, 67 + hoch / 2, 88), i0 = nahe(L, (k.zuletzt ?? 76) + hoch); for (let j = 0; j < 4; j++) K.ton('solovioline', 'sus', L[clamp(i0 + [0, -1, -2, -1][j] + (b % 2), 0, L.length - 1)], { at: j / 4, d: .2, v: .55, a: .01, rel: .06, leg: true }); }
        if (blitz) { K.los('violinen'); const L = leiter(ch.leiter, 67, 91), o = b % 2 ? -1 : 1, i0 = nahe(L, b % 2 ? 86 : 74); for (let j = 0; j < 4; j++) K.ton('violinen', 'spic', L[clamp(i0 + o * j, 0, L.length - 1)], { at: j / 4, v: (j ? .5 : .66) + .15 * St }); } else if (k.neu) K.halte('violinen', 'sus', K.lage('vs', ch.pcs, 64, 77, 2), { v: .3 + .2 * f.dampf, a: .2 });
      }
      if (G > .64 && (!solo || St > .4) && (b === 0 || b === 2)) { K.ton('trompeten', 'stac', K.lage('tp', ch.pcs, 66, 78, 1)[0], { v: .6 }); K.ton('hoerner', 'stac', l[0], { v: .55 }); if (ch.w === 2 || ch.w === 9) K.ton('pauken', 'hit', ab(ch.w, 41), { v: .5 }); } if (St > .4 && b === 0 && takt % 4 === 3) K.ton('pauken', 'roll', 45, { d: 3.8, v: .3 + .3 * G, swell: .8, choke: true, rel: .2 });
    },
  },

  // Sinfonie: ein kurzes Motiv, Sforzati, repetierende Streicher; das Seitenthema gehört den Bläsern. Ruhig wird daraus ein Adagio über Triolen
  beethoven: {
    takt: 4, tempo: f => zw(56, 188, f.wind ** .85), rubato: .3, dick: .05, mix: { violinen: .06, bratschen: 0, celli: .02, kontrabass: 0, hoerner: 0, trompeten: -.06, posaunen: -.04, pauken: .04, oboen: 0, klarinetten: 0, fagotte: 0, floeten: -.04 },
    spiele(K, k) {
      const { f, b, ch, takt } = k, G = f.glut, W = f.wind, S = f.sehn, St = sturm(f), adagio = W < .36, lyr = takt >= 8 && takt < 14, auf = takt >= 14, bass = ab(ch.bass, 36), l = K.lage('rep', ch.pcs, 57, 72, 3), voll = clamp((G - .45) / .3), dunkel = f.licht < .25;
      if (!lyr) {
        // Das Motiv in allen Streichern, im Tutti mit Bläsern
        const kopf = (id, o, v) => { for (const n of k.mel) { const m = n.m + o, lang = n.d > .6; if (adagio) K.ton(id, 'sus', m, { at: n.at, d: n.d * (lang ? 1.02 : .86), v: v * (lang ? 1 : .86), a: .05, rel: .22, leg: true, r: id === 'violinen' && !o ? 1 : 0, swell: lang ? .15 + .4 * S : 0 }); else K.ton(id, lang ? 'sus' : 'spic', m, { at: n.at, d: lang ? n.d * .95 : 0, v: v * (lang ? 1 : .92), a: .02, rel: .16, r: id === 'violinen' && !o ? 1 : 0, swell: lang ? -.35 + .5 * S * (1 - G) : 0 }); } };
        if (adagio && G < .4 && dunkel) kopf('celli', -12, .95); kopf('violinen', 0, dunkel && adagio ? .6 : .95); if (G > .35) kopf('violinen', takt % 8 === 4 || f.licht > .7 ? 12 : -12, .6); if (G > .25 || !adagio) kopf('bratschen', -12, .75);
        if (!adagio && takt % 8 < 5) { for (const n of k.mel) if (n.d <= .6) { K.ton('celli', 'spic', n.m - 24 < 36 ? n.m - 12 : n.m - 24, { at: n.at, v: .7 }); K.ton('kontrabass', 'spic', ab(n.m % 12, 28), { at: n.at, v: .6 }); } }
        if (voll > 0) for (const [id, o] of [['oboen', 0], ['klarinetten', 0], ['floeten', 12], ['fagotte', -24]]) for (const n of k.mel) { const m = n.m + o; if (n.d > .6 || adagio) K.ton(id, 'sus', m < 36 ? m + 12 : m, { at: n.at, d: n.d * .93, v: .7 * voll, a: .02, rel: .14 }); else if (id !== 'klarinetten' || m < 76) K.ton(id, 'stac', m < 34 ? m + 12 : m, { at: n.at, v: .6 * voll }); }
        if (adagio) {
          // Triolen wie im Mondlicht, darunter ein liegender Bass
          for (let i = 0; i < 3; i++) K.ton(b % 2 && G < .5 ? 'klarinetten' : 'bratschen', 'sus', l[i], { at: i / 3, d: .36, v: .34 + .16 * G, leg: i > 0, a: .025, rel: .12 }); if (k.neu) { K.halte('celli', 'sus', [bass], { v: .45 + .3 * G, a: .3 }); K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .42 + .3 * G, a: .3 }); if (f.dampf > .5) K.halte('hoerner', 'sus', K.lage('hl', ch.pcs, 52, 65, 2), { v: .25 + .2 * f.dampf, a: .5 }); }
        } else {
          if (k.neu) { K.los('celli'); K.los('kontrabass'); }
          // Unter den langen Tönen brodelt es
          if (b >= 2 || auf || takt % 8 > 4 || St > .5) { const viel = W > .5; for (let i = 0; i < (viel ? 4 : 2); i++) { const at = i / (viel ? 4 : 2); K.ton('bratschen', 'spic', l[i % 2], { at, v: i ? .42 : .6 }); if (G > .3) K.ton('violinen', 'spic', l[2], { at, v: i ? .34 : .5 }); } for (let i = 0; i < 2; i++) { K.ton('celli', 'spic', bass, { at: i / 2, v: i ? .55 : .72 }); K.ton('kontrabass', 'spic', ab(ch.bass, 28), { at: i / 2, v: i ? .45 : .66 }); } }
        }
        // Schläge
        const schlag = (b === 2 && takt % 8 < 5) || (takt % 8 > 4 && b % 2 === 0) || (takt === 7 && b < 3); if (schlag && G > .42) { for (const m of K.lage('hrb', ch.pcs, 52, 67, 3)) K.ton('hoerner', b === 2 || adagio ? 'sus' : 'stac', m, { d: b === 2 || adagio ? 1.7 : 0, v: .55 + .3 * voll, a: .02, rel: .2, swell: -.4 }); if (G > .55 && (ch.pcs.includes(2) || ch.pcs.includes(9))) for (const m of [ch.pcs.includes(9) ? 69 : 62, ch.pcs.includes(2) ? 74 : 76]) if (ch.pcs.includes(m % 12)) K.ton('trompeten', b === 2 ? 'sus' : 'stac', m, { d: b === 2 ? 1.6 : 0, v: .5 + .3 * voll, a: .015, rel: .16, swell: -.45 }); if (G > .5) K.ton('pauken', 'hit', ch.pcs.includes(2) ? 50 : 45, { v: .6 + .35 * voll }); if (G > .78) for (const m of K.lage('psb', ch.pcs, 45, 60, 3)) K.ton('posaunen', b === 2 || adagio ? 'sus' : 'stac', m, { d: b === 2 || adagio ? 1.5 : 0, v: .6, a: .02, rel: .2, swell: -.4 }); }
        if (takt === 14 && b === 0 && G > .45) K.ton('pauken', 'roll', 45, { d: 7.6, v: .35 + .3 * G, swell: .8, choke: true, rel: .3 }); if (!(adagio && f.dampf > .5)) K.los('hoerner');
      } else {
        // Seitenthema
        const wahl = f.licht > .5 ? ['floeten', 'oboen', 'violinen'] : ['klarinetten', 'oboen', 'celli'], w = wahl[(k.runde + (takt > 11)) % 3]; K.sing(w, k, { okt: { floeten: 12, celli: -12 }[w] ?? 0, v: .85, schwung: S }); if (G > .5 && w !== 'violinen') K.sing('violinen', k, { v: .55, still: true, schwung: S }); if (G > .75) K.sing('trompeten', k, { v: .5, still: true }); K.sing('fagotte', k, { okt: -12, v: .45, still: true });
        if (k.neu && !adagio) { K.los('celli'); K.los('kontrabass'); } if (k.neu && adagio) { K.halte('celli', 'sus', [bass], { v: .42 + .25 * G, a: .3 }); K.halte('kontrabass', 'sus', [ab(ch.bass, 28)], { v: .4, a: .3 }); }
        if (adagio) for (let i = 0; i < 3; i++) K.ton('bratschen', 'sus', l[i], { at: i / 3, d: .36, v: .32 + .14 * G, leg: i > 0, a: .025, rel: .12 }); else { const F = [l[0], l[2], l[1], l[2]], n = W > .5 ? 4 : 2; for (let i = 0; i < n; i++) K.ton('bratschen', 'spic', F[i], { at: i / n, v: (i ? .36 : .5) + .15 * St }); if (b % 2 === 0) { K.ton('celli', G > .7 ? 'spic' : 'pizz', bass, { v: .7 }); K.ton('kontrabass', G > .7 ? 'spic' : 'pizz', ab(ch.bass, 28), { v: .65 }); } if (St > .5) for (let i = 0; i < 4; i++) K.ton('violinen', 'spic', l[2], { at: i / 4, v: .4 }); }
        if (k.neu) K.halte('hoerner', 'sus', K.lage('hl', ch.pcs, 52, 65, 2), { v: .32 + .2 * G, a: .25 }); if (S > .5 && b % 2 === 0 && !adagio) K.gegen('celli', k, 50, 64, { d: 2, v: .5 }); if (G > .6 && b === 0 && St > .3) K.ton('pauken', 'hit', ch.pcs.includes(2) ? 50 : 45, { v: .5 });
      }
    },
  },
};
