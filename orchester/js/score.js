// Die Komposition: fünf Bilder zu je 16 Takten, jeder Takt hat 6 Achtel.
// Der Dirigent bestimmt durch sein Arrangement, welches Bild als nächstes kommt.

const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

// Akkordtypen: Töne in der Reihenfolge ihrer Bedeutung, dazu ein klangsicherer Vorrat für Läufe und Harfenglissandi.
const TYPES = {
  maj9: { t: [0, 4, 7, 11, 2], g: [0, 2, 4, 7, 9, 11] },
  'maj9#11': { t: [0, 4, 7, 11, 2, 6], g: [0, 2, 4, 6, 7, 9, 11] },
  maj7: { t: [0, 4, 7, 11], g: [0, 2, 4, 7, 9, 11] },
  '6/9': { t: [0, 4, 7, 9, 2], g: [0, 2, 4, 7, 9] },
  add9: { t: [0, 4, 7, 2], g: [0, 2, 4, 7, 9] },
  m9: { t: [0, 3, 7, 10, 2], g: [0, 2, 3, 5, 7, 10] },
  m11: { t: [0, 3, 7, 10, 2, 5], g: [0, 2, 3, 5, 7, 10] },
  m7: { t: [0, 3, 7, 10], g: [0, 3, 5, 7, 10] },
  madd9: { t: [0, 3, 7, 2], g: [0, 2, 3, 7] },
  '9sus4': { t: [0, 5, 7, 10, 2], g: [0, 2, 5, 7, 9, 10] },
  '13sus': { t: [0, 5, 7, 10, 2, 9], g: [0, 2, 5, 7, 9, 10] },
  '7b9': { t: [0, 4, 7, 10, 1], g: [0, 1, 4, 7, 10] },
  '9': { t: [0, 4, 7, 10, 2], g: [0, 2, 4, 7, 9, 10] },
  '9#11': { t: [0, 4, 7, 10, 2, 6], g: [0, 2, 4, 6, 8, 10] },
  m7b5: { t: [0, 3, 6, 10], g: [0, 3, 5, 6, 10] },
};

export function chord(name) {
  const [head, bass] = name.split('/').length === 2 && !name.endsWith('6/9') ? name.split('/') : [name, null];
  const m = /^([A-G][b#]?)(.*)$/.exec(head);
  const root = PC[m[1]], type = TYPES[m[2]];
  if (!type) throw new Error('Unbekannter Akkord ' + name);
  return {
    name, root, bass: bass ? PC[bass] : root,
    pcs: type.t.map(i => (root + i) % 12),
    run: type.g.map(i => (root + i) % 12).sort((a, b) => a - b),
    dark: /m|7b9|b5/.test(m[2]) && !/maj/.test(m[2]),
  };
}

// Notation: "Ab4 1.5, Bb4 .5, - 2" -> [[Beginn, Dauer, Midi], …] in Achteln
export function line(str) {
  let t = 0; const out = [];
  for (const part of str.split(',')) {
    const [n, d] = part.trim().split(/\s+/); const dur = parseFloat(d);
    if (n !== '-') { const m = /^([A-G][b#]?)(\d)$/.exec(n); out.push([t, dur, PC[m[1]] + 12 * (+m[2] + 1)]); }
    t += dur;
  }
  if (Math.abs(t - 6) > 1e-6) throw new Error('Takt hat nicht 6 Achtel: ' + str);
  return out;
}

const up = (bars, n) => bars.map(b => b.map(([t, d, m]) => [t, d, m + n]));

// ---------------------------------------------------------------- Thema I (Nebel, kehrt in Licht wieder)
const themaA = [
  'Ab4 1.5, Bb4 .5, Ab4 1, F5 3',
  'Eb5 2, Db5 1, C5 3',
  'Db5 1.5, Eb5 .5, Db5 1, Ab5 3',
  'Gb5 2, F5 1, Db5 3',
  'Bb4 1.5, Db5 .5, Eb5 1, Gb5 2, F5 1',
  'Eb5 3, Bb4 3',
  'C5 1.5, Db5 .5, C5 1, Ab4 3',
  'Bb4 4, - 2',
  'Ab4 1.5, Bb4 .5, Ab4 1, F5 3',
  'E5 2, C#5 1, G#4 3',
  'B4 1.5, C#5 .5, B4 1, F#5 3',
  'F5 2, Db5 1, Bb4 3',
  'Bb4 1.5, Db5 .5, Eb5 1, Gb5 2, Ab5 1',
  'Ab5 2, F5 1, C5 3',
  'Bb4 1.5, C5 .5, Db5 1, F5 2, Eb5 1',
  'Eb5 4, - 2',
].map(line);
const gegenA = [
  'F4 3, Eb4 3', 'F4 3, Gb4 1, Ab4 2', 'F4 3, Eb4 1, Db4 2', 'Bb3 3, Db4 1, F4 2',
  'Gb4 3, Eb4 3', 'Db4 3, Eb4 1, Gb4 2', 'Ab4 3, F4 1, Eb4 2', 'Db4 2, F4 1, Ab4 2, Bb4 1',
  'F4 3, Eb4 1, Db4 2', 'C#4 3, E4 3', 'G#4 3, F#4 1, D#4 2', 'Db4 3, F4 1, Ab4 2',
  'Gb4 3, Eb4 3', 'Db4 3, F4 1, Ab4 2', 'Db4 3, Ab4 3', 'Db4 2, Eb4 1, Gb4 2, Ab4 1',
].map(line);

// ---------------------------------------------------------------- Bilder
export const SCENES = {
  nebel: {
    name: 'Nebel', zusatz: 'sehr ruhig, wie aus der Ferne', key: 1, group: 3, tempo: 150, pivot: 'Ab9sus4', final: 'Db6/9',
    ort: [0.30, 0.18],
    chords: ['Dbmaj9', 'Dbmaj9', 'Bbm9', 'Gbmaj9', 'Ebm9', 'Ab9sus4', 'Fm7', 'Gbmaj7/Ab', 'Dbmaj9', 'Amaj7', 'Emaj9', 'Gbmaj9', 'Ebm9', 'Bbm9', 'Gbmaj9#11', 'Ab9sus4'],
    mel: themaA, geg: gegenA,
  },
  licht: {
    name: 'Licht', zusatz: 'breit, strahlend', key: 2, group: 3, tempo: 156, pivot: 'A9sus4', final: 'D6/9',
    ort: [0.86, 0.30],
    chords: ['Dmaj9', 'Dmaj9', 'Bm9', 'Gmaj9', 'Em9', 'A9sus4', 'F#m7', 'Gmaj7/A', 'Dmaj9', 'Bbmaj7', 'Fmaj9', 'Gmaj9', 'Em9', 'Bm9', 'Gmaj9#11', 'A9sus4'],
    mel: up(themaA, 1), geg: up(gegenA, 1),
  },
  garten: {
    name: 'Garten', zusatz: 'anmutig bewegt', key: 9, group: 3, tempo: 190, pivot: 'E9sus4', final: 'A6/9',
    ort: [0.55, 0.42],
    chords: ['Amaj9', 'F#m9', 'Dmaj9#11', 'E9sus4', 'C#m7', 'F#m9', 'Bm9', 'E13sus', 'Fmaj9#11', 'G6/9', 'Amaj9', 'F#m9', 'Dmaj9', 'C#m7', 'Bm11', 'E9sus4'],
    mel: [
      'E5 1.5, F#5 .5, E5 1, C#6 1, B5 1, A5 1', 'G#5 2, A5 1, E5 3',
      'F#5 1.5, G#5 .5, F#5 1, E6 1, C#6 1, A5 1', 'B5 2, A5 1, F#5 3',
      'E5 1.5, F#5 .5, G#5 1, B5 1, G#5 1, E5 1', 'A5 2, G#5 1, C#5 3',
      'D5 1, E5 1, F#5 1, A5 2, F#5 1', 'F#5 3, E5 1, - 2',
      'E5 1.5, G5 .5, E5 1, C6 1, B5 1, A5 1', 'B5 2, A5 1, D5 3',
      'E5 1.5, F#5 .5, E5 1, C#6 1, B5 1, A5 1', 'G#5 2, E5 1, C#5 3',
      'F#5 1.5, E5 .5, F#5 1, A5 2, C#6 1', 'B5 2, G#5 1, E5 3',
      'D5 1, E5 1, F#5 1, B5 1, A5 1, F#5 1', 'E5 4, - 2',
    ].map(line),
    geg: [
      'C#4 2, E4 2, F#4 2', 'C#4 3, E4 1, A4 2', 'F#4 2, E4 2, C#4 2', 'D4 3, E4 1, F#4 2',
      'G#4 3, F#4 1, E4 2', 'C#4 2, E4 2, A4 2', 'B3 3, D4 1, F#4 2', 'A4 2, B4 1, C#5 2, B4 1',
      'C4 2, E4 2, G4 2', 'B4 3, A4 1, G4 2', 'C#4 2, E4 2, F#4 2', 'C#4 3, E4 1, F#4 2',
      'D4 2, F#4 2, E4 2', 'G#4 3, E4 1, C#4 2', 'F#4 2, E4 2, D4 2', 'B3 2, D4 1, F#4 2, A4 1',
    ].map(line),
  },
  nacht: {
    name: 'Nacht', zusatz: 'geheimnisvoll, dunkel', key: 5, group: 2, tempo: 134, pivot: 'C9sus4', final: 'Fadd9',
    ort: [0.32, -0.42],
    chords: ['Fm9', 'Fm9', 'Dbmaj9', 'Bbm9', 'Fm9', 'Abmaj9', 'Gbmaj9#11', 'C9sus4', 'Abmaj9', 'Emaj7', 'Fm9', 'Bb9', 'Dbmaj9', 'Abmaj9/C', 'Bbm9', 'C7b9'],
    mel: [
      'C5 3, Bb4 1, Ab4 2', 'G4 4, C4 2', 'F4 3, G4 1, Ab4 2', 'C5 4, Db5 2',
      'Eb5 3, C5 1, Ab4 2', 'G4 3, Ab4 1, Bb4 2', 'C5 3, Bb4 1, F4 2', 'G4 4, - 2',
      'Eb5 3, F5 1, G5 2', 'G#5 4, D#5 2', 'C5 3, Eb5 1, G5 2', 'F5 4, D5 2',
      'Eb5 3, C5 1, Ab4 2', 'Bb4 4, Ab4 2', 'F4 2, Ab4 2, C5 2', 'Db5 3, Bb4 1, G4 2',
    ].map(line),
    geg: [
      'Ab3 4, C4 2', 'Eb4 4, Ab3 2', 'C4 4, Eb4 2', 'Ab4 3, F4 1, Db4 2',
      'C4 2, Eb4 2, F4 2', 'Eb4 3, C4 3', 'Ab4 3, F4 1, Db4 2', 'F4 3, D4 1, Bb3 2',
      'C4 3, Eb4 3', 'B3 3, D#4 1, G#4 2', 'Ab4 3, G4 1, Eb4 2', 'D4 3, F4 1, Ab4 2',
      'Ab4 3, F4 3', 'Eb4 3, C4 3', 'Db4 3, F4 1, Ab4 2', 'E4 4, C4 2',
    ].map(line),
  },
  sturm: {
    name: 'Brandung', zusatz: 'stürmisch, mit Gewalt', key: 2, group: 3, tempo: 212, pivot: 'A7b9', final: 'Dmadd9',
    ort: [0.80, -0.30],
    chords: ['Dm9', 'Bbmaj9#11', 'Gm9', 'A7b9', 'Dm9', 'Ebmaj9#11', 'Em7b5', 'A7b9', 'Bb9#11', 'Ab9#11', 'Gb9#11', 'F9#11', 'Gm9', 'Bbmaj9', 'Em7b5', 'A7b9'],
    mel: [
      'D5 1.5, E5 .5, D5 1, A5 3', 'G5 2, F5 1, D5 3', 'Bb4 1.5, C5 .5, D5 1, G5 3', 'F5 2, E5 1, C#5 3',
      'D5 1.5, E5 .5, F5 1, A5 2, C6 1', 'Bb5 2, A5 1, G5 3', 'Bb5 1.5, A5 .5, G5 1, E5 2, D5 1', 'C#5 4, - 2',
      'C5 1.5, D5 .5, E5 1, Ab5 3', 'Gb5 2, Eb5 1, D5 3', 'Bb4 1.5, C5 .5, Db5 1, E5 3', 'Eb5 2, C5 1, B4 3',
      'Bb4 1.5, C5 .5, D5 1, F5 2, G5 1', 'A5 2, F5 1, D5 3', 'Bb5 2, G5 1, E5 2, D5 1', 'C#5 1, E5 1, G5 1, Bb5 2, A5 1',
    ].map(line),
    geg: [
      'F4 3, E4 3', 'D4 3, E4 1, F4 2', 'D4 3, Bb3 3', 'G4 3, E4 3',
      'A4 3, F4 3', 'G4 3, D4 3', 'G4 3, Bb4 3', 'E4 1, G4 1, Bb4 1, G4 3',
      'E4 3, D4 1, C4 2', 'C4 3, Bb3 3', 'E4 3, C4 3', 'A4 3, G4 1, Eb4 2',
      'D4 3, F4 3', 'F4 3, A4 3', 'D4 3, G4 3', 'A4 1, G4 1, E4 1, C#4 3',
    ].map(line),
  },
};
for (const s of Object.values(SCENES)) { s.ch = s.chords.map(chord); s.pivotCh = chord(s.pivot); s.finalCh = chord(s.final); }

// ---------------------------------------------------------------- Instrumentengruppen
// hell: dunkel (-1) bis hell (+1), mel: bequeme Lage für die Melodie, farbe: Klangfarbe auf der Leinwand
export const SECTIONS = [
  { id: 'violinen', name: 'Violinen', eine: 'die Violinen', wem: 'den Violinen', hell: .55, mel: [62, 93, 77], farbe: '#f4a73c', pl: 1 },
  { id: 'bratschen', name: 'Bratschen', eine: 'die Bratschen', wem: 'den Bratschen', hell: -.15, mel: [52, 76, 63], farbe: '#d86a3d', pl: 1 },
  { id: 'celli', name: 'Celli', eine: 'die Celli', wem: 'den Celli', hell: -.55, mel: [45, 72, 60], farbe: '#c33a55', pl: 1 },
  { id: 'kontrabass', name: 'Kontrabässe', eine: 'die Kontrabässe', wem: 'den Kontrabässen', hell: -1, mel: [31, 57, 45], farbe: '#6a4fc0', pl: 1 },
  { id: 'harfe', name: 'Harfe', eine: 'die Harfe', wem: 'der Harfe', hell: .35, mel: [55, 92, 74], farbe: '#f6c3d6' },
  { id: 'floeten', name: 'Flöten', eine: 'die Flöten', wem: 'den Flöten', hell: 1, mel: [67, 94, 79], farbe: '#8ed4f5', pl: 1 },
  { id: 'oboen', name: 'Oboen', eine: 'die Oboen', wem: 'den Oboen', hell: .3, mel: [62, 86, 74], farbe: '#d3d94f', pl: 1 },
  { id: 'klarinetten', name: 'Klarinetten', eine: 'die Klarinetten', wem: 'den Klarinetten', hell: -.1, mel: [52, 82, 68], farbe: '#36b3a0', pl: 1 },
  { id: 'fagotte', name: 'Fagotte', eine: 'die Fagotte', wem: 'den Fagotten', hell: -.7, mel: [43, 70, 58], farbe: '#b08a3e', pl: 1 },
  { id: 'hoerner', name: 'Hörner', eine: 'die Hörner', wem: 'den Hörnern', hell: -.15, mel: [48, 76, 64], farbe: '#3f9a63', pl: 1 },
  { id: 'trompeten', name: 'Trompeten', eine: 'die Trompeten', wem: 'den Trompeten', hell: .75, mel: [57, 84, 73], farbe: '#ff5a3c', pl: 1 },
  { id: 'posaunen', name: 'Posaunen', eine: 'die Posaunen', wem: 'den Posaunen', hell: -.6, mel: [43, 69, 57], farbe: '#b0458f', pl: 1 },
  { id: 'pauken', name: 'Pauken', eine: 'die Pauken', wem: 'den Pauken', hell: -.8, mel: [41, 55, 48], farbe: '#3f63c9', pl: 1 },
  { id: 'glocken', name: 'Glockenspiel', eine: 'das Glockenspiel', wem: 'dem Glockenspiel', hell: 1, mel: [79, 108, 92], farbe: '#fff0a8' },
];
export const SEC = Object.fromEntries(SECTIONS.map((s, i) => [s.id, Object.assign(s, { i })]));

// Oktavlage, in der eine Gruppe eine Linie bequem spielt
export function octaveFor(sec, bars) {
  let lo = 200, hi = 0, sum = 0, n = 0;
  for (const b of bars) for (const [, d, m] of b) { lo = Math.min(lo, m); hi = Math.max(hi, m); sum += m * d; n += d; }
  const [a, z, c] = sec.mel, mean = sum / n; let best = 0, score = 1e9;
  for (let k = -4; k <= 3; k++) {
    const o = k * 12, out = Math.max(0, a - (lo + o)) + Math.max(0, hi + o - z), s = out * 4 + Math.abs(mean + o - c);
    if (s < score) { score = s; best = o; }
  }
  return best;
}
