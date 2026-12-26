// Besetzung: die Gruppen des Orchesters mit dem Chor, die fünf Gefühle und die sechs Komponisten. Alles ist frei kombinierbar.

export const SECTIONS = [
  { id: 'violinen', name: 'Violins', eine: 'the violins', farbe: '#f4a73c', lage: [62, 91, 76] },
  { id: 'bratschen', name: 'Violas', eine: 'the violas', farbe: '#d86a3d', lage: [52, 76, 63] },
  { id: 'celli', name: 'Cellos', eine: 'the cellos', farbe: '#c33a55', lage: [45, 67, 58] },
  { id: 'kontrabass', name: 'Double basses', eine: 'the double basses', farbe: '#6a4fc0', lage: [28, 50, 38] },
  { id: 'harfe', name: 'Harp', eine: 'the harp', einzeln: true, farbe: '#f6c3d6', lage: [50, 92, 70] },
  { id: 'fluegel', name: 'Piano', eine: 'the piano', einzeln: true, farbe: '#e9dcc0', lage: [48, 88, 70] },
  { id: 'floeten', name: 'Flutes', eine: 'the flutes', farbe: '#8ed4f5', lage: [67, 94, 79] },
  { id: 'oboen', name: 'Oboes', eine: 'the oboes', farbe: '#d3d94f', lage: [62, 86, 74] },
  { id: 'klarinetten', name: 'Clarinets', eine: 'the clarinets', farbe: '#36b3a0', lage: [52, 82, 68] },
  { id: 'fagotte', name: 'Bassoons', eine: 'the bassoons', farbe: '#b08a3e', lage: [38, 67, 53] },
  { id: 'hoerner', name: 'Horns', eine: 'the horns', farbe: '#3f9a63', lage: [48, 73, 60] },
  { id: 'trompeten', name: 'Trumpets', eine: 'the trumpets', farbe: '#ff5a3c', lage: [57, 82, 71] },
  { id: 'posaunen', name: 'Trombones', eine: 'the trombones', farbe: '#b0458f', lage: [43, 67, 55] },
  { id: 'pauken', name: 'Timpani', eine: 'the timpani', farbe: '#3f63c9', lage: [41, 54, 47] },
  { id: 'glocken', name: 'Glockenspiel', eine: 'the glockenspiel', einzeln: true, farbe: '#fff0a8', lage: [79, 100, 90] },
  { id: 'chor', name: 'Choir', eine: 'the choir', einzeln: true, farbe: '#c9b1f5', lage: [58, 81, 69] },
];
export const SEC = Object.fromEntries(SECTIONS.map((s, i) => [s.id, Object.assign(s, { i })]));
// Wer mitspielt, aber keinen eigenen Platz auf dem Bild hat
export const PLATZ = { solovioline: 'violinen', solocello: 'celli', cembalo: 'fluegel', celesta: 'glocken' };

export const GEFUEHLE = [
  { id: 'glut', name: 'Fire', von: 'tender', bis: 'mighty', farbe: '#ff7a2e' },
  { id: 'wind', name: 'Wind', von: 'calm', bis: 'stormy', farbe: '#9fc4d8' },
  { id: 'licht', name: 'Light', von: 'dark', bis: 'radiant', farbe: '#ffd95e' },
  { id: 'dampf', name: 'Steam', von: 'clear', bis: 'dreamlike', farbe: '#e6e2da' },
  { id: 'sehn', name: 'Longing', von: 'strict', bis: 'rapturous', farbe: '#f08a9c' },
];

export const KOMPONISTEN = [
  { id: 'vivaldi', name: 'Vivaldi' },
  { id: 'beethoven', name: 'Beethoven' },
  { id: 'chopin', name: 'Chopin' },
  { id: 'tschaikowski', name: 'Tchaikovsky' },
  { id: 'debussy', name: 'Debussy' },
  { id: 'glass', name: 'Philip Glass', eigen: 'original music in his style' },
];
export const KOMP = Object.fromEntries(KOMPONISTEN.map((k, i) => [k.id, Object.assign(k, { i })]));
// So stehen die Flammen, wenn man das Einstimmen überspringt: Jeder Komponist beginnt mit seinem bekanntesten Stück, wie es in den Noten steht
export const ANFANG = { glut: .3, wind: .35, licht: .5, dampf: .45, sehn: .7 };
