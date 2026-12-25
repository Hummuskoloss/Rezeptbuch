// Besetzung: die Gruppen des Orchesters, die fünf Gefühle und die sechs Komponisten. Beides ist frei kombinierbar.

export const SECTIONS = [
  { id: 'violinen', name: 'Violinen', eine: 'die Violinen', wem: 'den Violinen', farbe: '#f4a73c', lage: [62, 91, 76] },
  { id: 'bratschen', name: 'Bratschen', eine: 'die Bratschen', wem: 'den Bratschen', farbe: '#d86a3d', lage: [52, 76, 63] },
  { id: 'celli', name: 'Celli', eine: 'die Celli', wem: 'den Celli', farbe: '#c33a55', lage: [45, 70, 58] },
  { id: 'kontrabass', name: 'Kontrabässe', eine: 'die Kontrabässe', wem: 'den Kontrabässen', farbe: '#6a4fc0', lage: [28, 50, 38] },
  { id: 'harfe', name: 'Harfe', eine: 'die Harfe', wem: 'der Harfe', farbe: '#f6c3d6', lage: [50, 92, 70] },
  { id: 'fluegel', name: 'Flügel', eine: 'der Flügel', wem: 'dem Flügel', farbe: '#e9dcc0', lage: [48, 88, 70] },
  { id: 'floeten', name: 'Flöten', eine: 'die Flöten', wem: 'den Flöten', farbe: '#8ed4f5', lage: [67, 94, 79] },
  { id: 'oboen', name: 'Oboen', eine: 'die Oboen', wem: 'den Oboen', farbe: '#d3d94f', lage: [62, 86, 74] },
  { id: 'klarinetten', name: 'Klarinetten', eine: 'die Klarinetten', wem: 'den Klarinetten', farbe: '#36b3a0', lage: [52, 82, 68] },
  { id: 'fagotte', name: 'Fagotte', eine: 'die Fagotte', wem: 'den Fagotten', farbe: '#b08a3e', lage: [38, 67, 53] },
  { id: 'hoerner', name: 'Hörner', eine: 'die Hörner', wem: 'den Hörnern', farbe: '#3f9a63', lage: [48, 73, 60] },
  { id: 'trompeten', name: 'Trompeten', eine: 'die Trompeten', wem: 'den Trompeten', farbe: '#ff5a3c', lage: [57, 82, 71] },
  { id: 'posaunen', name: 'Posaunen', eine: 'die Posaunen', wem: 'den Posaunen', farbe: '#b0458f', lage: [43, 67, 55] },
  { id: 'pauken', name: 'Pauken', eine: 'die Pauken', wem: 'den Pauken', farbe: '#3f63c9', lage: [41, 54, 47] },
  { id: 'glocken', name: 'Glockenspiel', eine: 'das Glockenspiel', wem: 'dem Glockenspiel', farbe: '#fff0a8', lage: [79, 100, 90] },
];
export const SEC = Object.fromEntries(SECTIONS.map((s, i) => [s.id, Object.assign(s, { i })]));
// Wer mitspielt, aber keinen eigenen Platz auf dem Bild hat
export const PLATZ = { solovioline: 'violinen', cembalo: 'fluegel', celesta: 'glocken' };

export const GEFUEHLE = [
  { id: 'glut', name: 'Glut', von: 'zart', bis: 'gewaltig', farbe: '#ff7a2e' },
  { id: 'wind', name: 'Wind', von: 'ruhend', bis: 'treibend', farbe: '#9fc4d8' },
  { id: 'licht', name: 'Licht', von: 'dunkel', bis: 'strahlend', farbe: '#ffd95e' },
  { id: 'dampf', name: 'Dampf', von: 'klar', bis: 'verhangen', farbe: '#e6e2da' },
  { id: 'sehn', name: 'Sehnsucht', von: 'streng', bis: 'schwärmend', farbe: '#f08a9c' },
];

export const KOMPONISTEN = [
  { id: 'vivaldi', name: 'Vivaldi', jahre: '1678 bis 1741', ab: [.42, .75], satz: ['Largo, cantabile', 'Concerto, allegro', 'Tempesta, presto'] },
  { id: 'beethoven', name: 'Beethoven', jahre: '1770 bis 1827', ab: [.36, .75], satz: ['Adagio, sostenuto', 'Sinfonie, con brio', 'Sinfonie, con fuoco'] },
  { id: 'chopin', name: 'Chopin', jahre: '1810 bis 1849', ab: [.5, .72], satz: ['Nocturne, cantabile', 'Ballade, con moto', 'Etüde, con fuoco'] },
  { id: 'tschaikowski', name: 'Tschaikowski', jahre: '1840 bis 1893', ab: [.28, .72], satz: ['Walzer, malinconico', 'Walzer, con anima', 'Walzer, con fuoco'] },
  { id: 'debussy', name: 'Debussy', jahre: '1862 bis 1918', ab: [.45, .72], satz: ['Prélude, dans la brume', 'Arabesque, animé', 'Marine, tumultueux'] },
  { id: 'glass', name: 'Philip Glass', jahre: 'geboren 1937', ab: [.3, .72], satz: ['Ostinato, sospeso', 'Ostinato, perpetuo', 'Ostinato, vorticoso'] },
];
export const KOMP = Object.fromEntries(KOMPONISTEN.map((k, i) => [k.id, Object.assign(k, { i })]));
// Unter dem Namen steht, was der Wind gerade aus ihm macht
export const satz = (id, wind) => { const k = KOMP[id]; return k.satz[wind < k.ab[0] ? 0 : wind < k.ab[1] ? 1 : 2]; };
// So stehen die Flammen, wenn man das Einstimmen überspringt
export const ANFANG = { glut: .3, wind: .35, licht: .4, dampf: .45, sehn: .7 };
