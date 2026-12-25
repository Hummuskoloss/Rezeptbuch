// Die Bühne ist für den Computer gebaut: immer breit, nie hochkant. Ein kleines oder schmales Fenster zeigt dieselbe Bühne verkleinert,
// ein sehr großes vergrößert sie, ein sehr breites lässt links und rechts dunklen Saal stehen. Alles andere rechnet nur in den Maßen der Bühne.

const BREIT = 1180, HOCH = 660, GROSS = 1120, SCHMALST = 1.42, BREITEST = 2.5;
export const fenster = { w: 0, h: 0, s: 1, x: 0, y: 0 };

export function miss(ort) {
  const W = innerWidth, H = innerHeight, s = Math.min(Math.max(1, H / GROSS), W / BREIT, H / HOCH), w = Math.min(W / s, H / s * BREITEST), h = Math.min(H / s, w / SCHMALST);
  Object.assign(fenster, { w: Math.round(w), h: Math.round(h), s, x: Math.round((W - w * s) / 2), y: Math.round((H - h * s) / 2) }); const { x, y } = fenster;
  Object.assign(ort.style, { width: fenster.w + 'px', height: fenster.h + 'px', transform: s === 1 && !x && !y ? 'none' : `translate(${x}px, ${y}px) scale(${s})` }); return fenster;
}
// Wo liegt der Zeiger auf der Bühne?
export const punkt = e => [(e.clientX - fenster.x) / fenster.s, (e.clientY - fenster.y) / fenster.s];

// Ein Telefon ohne Maus bekommt kein halbes Orchester, sondern einen Hinweis
export const telefon = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches && Math.min(screen.width, screen.height) < 620;
