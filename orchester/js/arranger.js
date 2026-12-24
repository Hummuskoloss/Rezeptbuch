// Arrangeur: macht aus den Gesten am Pult Musik.
// Jede Gruppe hat eine Lautstärke (level) und eine Bewegung (motion). Aus der Bewegung wird eine von vier Spielweisen,
// aus dem Gesamtklang ergibt sich, welches Bild als nächstes kommt.

import { SCENES, SECTIONS, SEC, octaveFor } from './score.js';

const TAKT = 12; // Sechzehntel pro Takt
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mod = (a, n) => ((a % n) + n) % n;
const rnd = a => (Math.random() * 2 - 1) * a;
const ab = (pc, lo) => lo + mod(pc - lo, 12); // tiefster Ton dieser Tonklasse ab lo
const nah = (pc, m) => { const d = mod(pc - m, 12); return m + (d > 6 ? d - 12 : d); };
const leiter = (pcs, lo, hi) => { const o = []; for (let m = Math.round(lo); m <= hi; m++) if (pcs.includes(m % 12)) o.push(m); return o; };
const welle = (i, n) => { const p = Math.max(1, 2 * n - 2), k = mod(i, p); return k < n ? k : p - k; }; // 0 1 2 3 2 1 …

// Akkordlage mit wenig Bewegung zur vorigen; Terz und Septime sind wichtiger als der Grundton
const GEWICHT = [1.6, 0, 1.1, .2, .5, 1.1];
function lage(prev, pcs, lo, hi, n) {
  const p = leiter(pcs, lo, hi), mitte = (lo + hi) / 2; let best = null, cost = 1e9; const c = [];
  const go = (i, k, s) => {
    if (s >= cost) return;
    if (k === n) {
      let q = s, sum = 0; for (let j = 0; j < n; j++) { sum += c[j]; if (prev && prev.length === n) { const d = Math.abs(c[j] - prev[j]); q += d * .55 + (d > 5 ? 2 : 0); } }
      q += Math.abs(sum / n - mitte) * .16; if (q < cost) { cost = q; best = c.slice(); } return;
    }
    for (let j = i; j < p.length; j++) {
      const m = p[j], gap = k ? m - c[k - 1] : 9; let e = GEWICHT[pcs.indexOf(m % 12)] ?? 1;
      if (k) { if (gap < 2) e += 5; if (gap === 2) e += .5; if (gap > 12) e += 3; if (c[k - 1] < 53 && gap < 5) e += 3; for (let q = 0; q < k; q++) { if (c[q] % 12 === m % 12) e += 3; if (m - c[q] === 13) e += 4; } }
      c[k] = m; go(j + 1, k + 1, s + e);
    }
  };
  go(0, 0, 0); return best || p.slice(0, n);
}

// ---------------------------------------------------------------- Eine Instrumentengruppe
class Gruppe {
  constructor(d, sec) {
    Object.assign(this, { d, sec, id: sec.id, on: false, level: .5, motion: .1, akt: false, stufe: 0, held: [], lagen: {}, licht: 0, eff: 0, zuletzt: -1e3, seit: 0, puls: 0 });
  }
  satz(ch, lo, hi, n, name = 'a') { return (this.lagen[name] = lage(this.lagen[name], ch.pcs, lo, hi, n)); }

  // Ton ab Schritt at (in Sechzehnteln), Länge d in Sechzehnteln; ohne d klingt er aus oder bis ende()
  ton(k, art, m, { at = 0, d = 0, v = .7, r = 0, ...o } = {}) {
    if (!Number.isFinite(m)) return { m: 0, art, bis: 0, h: { end() {} } }; // ein fehlender Ton hält nie das Orchester auf
    const t = Math.max(k.t, k.t + at * k.d + rnd(d && d < 1.5 ? .006 : .011)), dur = d ? d * k.d : 0;
    const vv = v * k.v * (1 + rnd(.07)), h = this.d.klang.note(this.id, art, m, t, { ...o, v: vv, dyn: this.eff, dur: dur || undefined });
    return this.d.melde({ t, id: this.id, m, v: vv, bis: dur ? t + dur : o.lang ? Infinity : t + .9, art, r, h });
  }
  zeile(k, m, { art = 'sus', at = 0, d = 2, v = .6, ...o } = {}) { // gebundene Linie
    return this.ton(k, art, m, { at, d: d + .12, v, leg: true, a: .035, rel: .13, ...o });
  }
  // Liegender Klang: gleiche Töne bleiben liegen, nur was sich ändert, wird neu angestrichen
  halte(k, art, ms, { v = .6, a = .22, rel = .6, ...o } = {}) {
    const treu = h => h.art === art && ms.includes(h.m) && h.alter < 3; const bleibt = this.held.filter(treu);
    for (const h of this.held) { if (treu(h)) h.alter++; else this.ende(h, k.t + (h.alter >= 3 ? .2 : .07), rel); }
    this.held = bleibt;
    for (const m of ms) if (!bleibt.some(h => h.m === m)) { const h = this.ton(k, art, m, { v, a, lang: true, leg: a < .3, ...o }); h.alter = 1; this.held.push(h); }
  }
  ende(ev, t, rel = .4) { ev.bis = Math.min(ev.bis, t + rel * .5); ev.h.end(t, rel); }
  los(t, rel = .45) { for (const h of this.held) this.ende(h, t, rel); this.held = []; }
}

// ---------------------------------------------------------------- Spielweisen: ruhig, wiegend, fließend, erregt
const bassTon = (k, lo) => ab(k.ch.bass, lo);
const quinte = k => k.ch.pcs[2];
const flaeche = (k, lo, hi) => (k.oben >= 74 ? [Math.max(lo - 7, k.oben - 21), Math.max(hi - 13, k.oben - 2)] : [lo, hi]); // Flächen weichen der Melodie aus

const SATZ = {
  violinen: [
    (g, k) => { if (k.neu) g.halte(k, 'sus', g.satz(k.ch, ...flaeche(k, 71, 91), 3), { v: .5, pult: 2, a: .4 }); },
    (g, k) => {
      if (k.neu) { g.w = g.satz(k.ch, ...flaeche(k, 67, 88), 3); g.halte(k, 'sus', [g.w[2]], { v: .5, pult: 2 }); }
      if (k.st % 2 === 0) g.zeile(k, g.w[(k.st / 2) % 2], { v: k.schwer ? .5 : .42, pult: 2, a: .06 });
    },
    (g, k) => {
      if (k.st % 2) return; const L = leiter(k.ch.pcs, 62, 91), i = Math.min(L.length - 4, (k.takt % 2) * 2 + [0, 2, 4, 5, 3, 1][k.st / 2]);
      g.ton(k, 'pizz', L[i + 1], { v: k.schwer ? .62 : .44 }); if (k.schwer) g.ton(k, 'pizz', L[i + 3], { v: .45 });
    },
    (g, k) => {
      if (k.neu) g.halte(k, 'trem', g.satz(k.ch, ...flaeche(k, 68, 91), 3), { v: .52, a: .12 });
      if (g.eff > .42) { const L = leiter(k.ch.pcs, 66, 90), i = 2 + welle(k.st + (k.takt % 2) * 3, 5); g.ton(k, 'spic', L[i], { v: k.schwer ? .7 : .42, d: 1 }); }
    },
  ],
  bratschen: [
    (g, k) => { if (k.neu) g.halte(k, 'sus', g.satz(k.ch, 53, 70, 2), { v: .62, pult: 2, a: .35 }); },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 53, 71, 2); if (k.st % 2 === 0) g.zeile(k, g.w[k.drei ? +(k.st % 6 > 0) : (k.st / 2) % 2], { v: k.schwer ? .62 : .5, pult: 2, a: .06 }); },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 55, 73, 2); if (k.nach) for (const m of g.w) g.ton(k, 'pizz', m, { v: .5 }); },
    (g, k) => {
      if (k.neu) { g.w = g.satz(k.ch, 53, 72, 2); if (g.eff < .5) g.halte(k, 'trem', g.w, { v: .6, a: .12 }); else g.los(k.t); }
      if (g.eff >= .3) g.ton(k, 'spic', g.w[k.st % 4 === 2 || k.st % 6 === 5 ? 1 : 0], { v: k.schwer ? .75 : .45, d: 1 });
    },
  ],
  celli: [
    (g, k) => { if (k.neu) { const b = bassTon(k, 36), f = ab(quinte(k), b + 3); g.halte(k, 'sus', k.tief ? [f, ab(k.ch.pcs[1], f + 3)] : [b, f], { v: .62, pult: 2, a: .3 }); } },
    (g, k) => {
      const b = bassTon(k, 36), f = ab(quinte(k), b + 3), z = ab(k.ch.pcs[1], b + 12), n = ab(k.ch.pcs[4] ?? k.ch.pcs[3], z - 3);
      const p = k.drei ? { 0: [b, 2], 2: [f, 2], 4: [z, 5], 9: [n, 1], 10: [f + 12, 2] } : { 0: [b, 2], 2: [f, 2], 4: [z, 4], 8: [n, 4] };
      if (p[k.st]) g.zeile(k, p[k.st][0], { d: p[k.st][1], v: k.st ? .6 : .68, pult: 2, a: .05 });
    },
    (g, k) => {
      const b = bassTon(k, 36), f = ab(quinte(k), b + 3), z = ab(k.ch.pcs[1], b + 12), p = k.drei ? { 0: b, 4: f, 6: b + 12, 10: z } : { 0: b, 4: f, 6: b + 12, 8: z };
      if (p[k.st]) g.ton(k, 'pizz', p[k.st], { v: k.st ? .6 : .78 });
    },
    (g, k) => {
      const b = bassTon(k, 36), f = ab(quinte(k), b + 3), p = k.drei ? [b, b, f, b, b + 12, f, b, b, f, b, b + 12, b + 13] : [b, b, f, b, b + 12, f, b, f, b + 12, f, b, b + 1];
      g.ton(k, 'spic', p[k.st], { v: k.schwer ? .85 : .52, d: 1 }); if (k.neu && g.eff < .4) g.halte(k, 'trem', [b], { v: .5, a: .15 });
    },
  ],
  kontrabass: [
    (g, k) => { if (k.neu) g.halte(k, 'sus', [bassTon(k, 28)], { v: .8, pult: 2, a: .3 }); },
    (g, k) => { const b = bassTon(k, 28); if (k.st === 0) g.ton(k, 'pizz', b, { v: .85 }); if (k.st === (k.drei ? 6 : 8)) g.ton(k, 'pizz', ab(quinte(k), 31), { v: .55 }); },
    (g, k) => {
      const b = bassTon(k, 28), z = ab(k.nx.bass, 28), p = k.drei ? { 0: b, 4: ab(quinte(k), 31), 6: b + 12, 10: z + (z > b ? -1 : 1) } : { 0: b, 4: ab(quinte(k), 31), 8: z + (z > b ? -2 : 2) };
      if (p[k.st]) g.ton(k, 'pizz', p[k.st], { v: k.schwer ? .85 : .62 });
    },
    (g, k) => { const b = bassTon(k, 28); if (k.neu) g.halte(k, 'trem', [b], { v: .75, a: .1 }); if (k.schwer || k.st === 10) g.ton(k, 'spic', k.st === 10 ? b + 12 : b, { v: .85, d: 1.5 }); },
  ],
  harfe: [
    (g, k) => {
      const b = bassTon(k, 33);
      if (k.neu) [b, ab(quinte(k), b + 4), ...g.satz(k.ch, 57, 80, 4)].forEach((m, i) => g.ton(k, 'pluck', m, { at: i * .055 / k.d, v: .62 - i * .03 }));
      else if (k.st === 8 && k.takt % 2) leiter(k.ch.pcs, 80, 95).slice(0, 2).forEach((m, i) => g.ton(k, 'pluck', m, { at: i * 2, v: .34 }));
    },
    (g, k) => { if (k.st % 2) return; const b = bassTon(k, 36), L = [b, ...leiter(k.ch.pcs, b + 7, 88)], i = [0, 1, 3, 5, 4, 2][k.st / 2]; g.ton(k, 'pluck', L[i + (k.takt % 2 && i > 1 ? 1 : 0)], { v: k.schwer ? .66 : .5 }); },
    (g, k) => { const b = bassTon(k, 36), L = [b, ...leiter(k.ch.pcs, b + 7, 91)]; g.ton(k, 'pluck', L[Math.min(L.length - 1, welle(k.st, 7) + (k.st ? k.takt % 2 : 0))], { v: k.schwer ? .66 : .42 }); if (k.st === 0) g.ton(k, 'pluck', b + 12, { v: .5 }); },
    (g, k) => {
      if (k.takt % 2 && k.st >= 6) { const R = leiter(k.ch.run, 55, 96), n = R.length / 6; for (let i = Math.floor((k.st - 6) * n), e = Math.floor((k.st - 5) * n), j = 0; i < e; i++, j++) g.ton(k, 'pluck', R[i], { at: j / n, v: .3 + .03 * (k.st - 6) }); return; }
      SATZ.harfe[2](g, k); if (k.schwer) g.ton(k, 'pluck', leiter(k.ch.pcs, 84, 97)[0], { v: .5 });
    },
  ],
  floeten: [
    (g, k) => { if (k.neu) g.halte(k, 'sus', g.satz(k.ch, ...(k.oben >= 78 ? [67, 82] : [76, 91]), 2), { v: .55, a: .25 }); },
    (g, k) => {
      if (k.neu) g.w = g.satz(k.ch, 76, 93, 3); const ruf = k.takt % 2 === 0, p = ruf ? { 6: [1, 1.5], 8: [2, 1.5], 10: [0, 2] } : { 0: [0, 6], 6: [1, 4] };
      if (p[k.st]) g.zeile(k, g.w[p[k.st][0]], { d: p[k.st][1], v: .6 }); if (!ruf && k.st === 0) g.zeile(k, g.w[2], { d: 10, v: .4 });
    },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 74, 88, 1); const R = leiter(k.ch.run, g.w[0] - 5, 97), i = k.takt % 2 ? welle(k.st + 3, 7) : welle(k.st, 5); g.zeile(k, R[Math.min(R.length - 1, i)], { d: 1, v: k.schwer ? .86 : .68, a: .02, rel: .08 }); },
    (g, k) => {
      if (k.neu) g.w = g.satz(k.ch, 79, 93, 2); const R = leiter(k.ch.run, 72, 98);
      if (k.st < 7) { const a = g.w[1], b = R.find(m => m > a) ?? a + 2; for (let i = 0; i < 2; i++) g.zeile(k, i ? b : a, { at: i / 2, d: .5, v: .8, a: .014, rel: .06 }); if (k.st === 0) g.zeile(k, g.w[0], { d: 7, v: .4 }); }
      else { const i0 = R.findIndex(m => m >= g.w[0] - 7) + (k.st - 7) * 2; for (let i = 0; i < 2; i++) if (R[i0 + i]) g.zeile(k, R[i0 + i], { at: i / 2, d: .5, v: .8, a: .014, rel: .07 }); }
    },
  ],
  oboen: [
    (g, k) => { if (k.neu) g.halte(k, 'sus', g.satz(k.ch, 66, 79, 1), { v: .6, a: .2 }); },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 67, 83, 2); const R = leiter(k.ch.run, 60, 90), a = g.w[0], b = R.find(m => m > g.w[1]) ?? a, p = { 0: [a, 6], 6: [g.w[1], 3], 9: [b, 1], 10: [g.w[1], 2] }[k.st]; if (p) g.zeile(k, p[0], { d: p[1], v: .58 }); },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 67, 84, 2); if ([0, 3, 4, 6, 9, 10].includes(k.st)) { g.ton(k, 'stac', g.w[1], { v: k.schwer ? .52 : .36 }); if (k.st % 6 !== 3) g.ton(k, 'stac', g.w[0], { v: .32 }); } },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 70, 86, 2); if (k.st % 6 !== 1 && k.st % 6 !== 5) for (const m of g.w) g.ton(k, 'stac', m, { v: k.schwer ? .5 : .34 }); },
  ],
  klarinetten: [
    (g, k) => { if (k.neu) g.halte(k, 'sus', g.satz(k.ch, 52, 68, 2), { v: .6, a: .25 }); },
    (g, k) => { if (k.st % 2) return; const L = leiter(k.ch.pcs, 53, 80), i = (k.takt % 2) + [0, 1, 2, 4, 3, 1][k.st / 2]; g.zeile(k, L[i], { v: k.schwer ? .82 : .7 }); },
    (g, k) => { if (k.neu) { g.w = g.satz(k.ch, 57, 74, 4); g.halte(k, 'sus', [g.w[0]], { v: .42 }); } g.zeile(k, g.w[welle(k.st + (k.drei ? 0 : k.takt % 2), 4)], { d: 1, v: k.schwer ? .72 : .58, a: .02, rel: .09 }); },
    (g, k) => {
      const R = leiter(k.ch.run, 55, 86), auf = k.takt % 2 === 0, n = 1.35, q = i => R[clamp(Math.floor(auf ? i * n : R.length - 1 - i * n), 0, R.length - 1)];
      for (let i = 0; i < 2; i++) { const m = q(k.st + i / 2), last = q(k.st + i / 2 - .5); if (m !== last || (!k.st && !i)) g.zeile(k, m, { at: i / 2, d: .7, v: .56 + .018 * (auf ? k.st : 11 - k.st), a: .016, rel: .07 }); }
      if (k.neu) g.halte(k, 'sus', g.satz(k.ch, 53, 66, 1), { v: .45 });
    },
  ],
  fagotte: [
    (g, k) => { if (k.neu) { const b = bassTon(k, 36); g.halte(k, 'sus', [b, ab(quinte(k), b + 5)], { v: .6, a: .2 }); } },
    (g, k) => { if (k.schwer) g.ton(k, 'stac', k.st ? ab(quinte(k), 41) : bassTon(k, 36), { v: k.st ? .6 : .75 }); if (k.st === 10) g.ton(k, 'stac', bassTon(k, 48), { v: .45 }); },
    (g, k) => { if (k.st % 2) return; const b = bassTon(k, 36), L = [b, ...leiter(k.ch.pcs, b + 5, 70)]; g.ton(k, 'stac', L[[0, 2, 3, 4, 3, 1][k.st / 2]], { v: k.schwer ? .75 : .55 }); },
    (g, k) => { const b = bassTon(k, 36), f = ab(quinte(k), b + 3); if (k.st % 6 !== 2 && k.st % 6 !== 3) g.ton(k, 'stac', k.st % 6 > 3 ? (k.st > 6 ? b + 12 : f) : b, { v: k.schwer ? .8 : .55 }); },
  ],
  hoerner: [
    (g, k) => { if (k.neu) g.halte(k, 'sus', g.satz(k.ch, 51, 69, 3), { v: .55, a: .3 }); },
    (g, k) => {
      if (k.neu) g.halte(k, 'sus', g.satz(k.ch, 51, 63, 2), { v: .42, a: .3 }); if (k.takt % 2) return;
      const a = ab(quinte(k), 56), b = ab(k.ch.root, a + 2), c = ab(k.ch.pcs[4] ?? quinte(k), b + 1), p = { 6: [a, 2], 8: [b, 2], 10: [c > 76 ? c - 12 : c, 11] }[k.st];
      if (p) g.zeile(k, p[0], { d: p[1], v: .72, swell: .25 });
    },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 53, 70, 3); if (k.nach) for (const m of g.w) g.ton(k, 'stac', m, { v: .36 }); },
    (g, k) => {
      if (k.neu) g.w = g.satz(k.ch, 55, 72, 3); const p = { 0: 3, 3: 1, 4: 2, 6: 6 }[k.st]; if (!p) return;
      for (const m of g.w) p > 2 ? g.ton(k, 'sus', m, { d: p * .95, v: k.schwer ? .62 : .52, leg: true, a: .03, rel: .14 }) : g.ton(k, 'stac', m, { v: .42 });
    },
  ],
  trompeten: [
    (g, k) => { if (k.neu) g.halte(k, 'mute', g.satz(k.ch, 62, 77, 2), { v: .55, a: .2 }); },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 65, 79, 2); if (k.takt % 2 === 0) { const p = { 4: 1, 5: 1, 6: 8 }[k.st]; if (p) for (const m of p > 1 ? g.w : [g.w[1]]) g.ton(k, 'mute', m, { d: p * .9, v: .62, leg: true, a: .02, swell: p > 1 ? .2 : 0, rel: .2 }); } },
    (g, k) => { if (k.neu) g.w = g.satz(k.ch, 65, 80, 2); if ([0, 3, 4, 6, 9, 10].includes(k.st)) for (const m of g.w) g.eff > .55 ? g.ton(k, 'stac', m, { v: k.schwer ? .7 : .48 }) : g.ton(k, 'mute', m, { d: .9, v: k.schwer ? .75 : .55, leg: true, a: .015, rel: .1 }); },
    (g, k) => {
      if (k.neu) g.w = g.satz(k.ch, 64, 82, 3); const p = { 0: 3, 3: 1, 4: 2, 6: 4, 10: 1, 11: 1 }[k.st]; if (!p) return;
      for (const m of g.w) p > 2 ? g.ton(k, 'sus', m, { d: p * .92, v: .58, leg: true, a: .02, rel: .13 }) : g.ton(k, 'stac', m, { v: .44 });
    },
  ],
  posaunen: [
    (g, k) => { if (k.neu) { g.halte(k, 'sus', g.satz(k.ch, 46, 65, 3), { v: .5, a: .3 }); g.tuba(k, 'tuba', { d: 11.6, v: .5 }); } },
    (g, k) => { if (k.st % 6 === 0 && (k.st === 0 || k.drei)) { for (const m of g.satz(k.ch, 46, 65, 3)) g.ton(k, 'sus', m, { d: k.drei ? 5.7 : 11.5, v: .42, a: .3, swell: .55, rel: .3 }); if (!k.st) g.tuba(k, 'tuba', { d: 11, v: .5 }); } },
    (g, k) => { if (k.schwer) { for (const m of g.satz(k.ch, 46, 65, 3)) g.ton(k, 'stac', m, { v: k.st ? .5 : .66 }); g.tuba(k, 'tubastac', { v: .6 }); } },
    (g, k) => {
      const b = bassTon(k, 40), f = ab(quinte(k), b), z = ab(k.nx.bass, 40), p = { 0: b, 4: f, 6: b + 12, 8: f, 10: z + (z > b ? -1 : 1) }[k.st]; if (!p) return;
      g.ton(k, 'stac', p, { v: k.schwer ? .85 : .66 }); g.ton(k, 'tubastac', p - 12, { v: .7 }); if (k.schwer) for (const m of g.satz(k.ch, 52, 67, 2)) g.ton(k, 'stac', m, { v: .5 });
    },
  ],
  pauken: [
    (g, k) => { if (k.st === 0) g.ton(k, 'hit', g.fell(k), { v: .6 }); },
    (g, k) => { if (k.st === 0) g.ton(k, 'hit', g.fell(k), { v: .72 }); if (k.st === 10) g.ton(k, 'hit', g.fell(k), { v: .4 }); },
    (g, k) => { const p = { 0: .85, 3: .4, 4: .5, 6: .7, 10: .55 }[k.st]; if (p) g.ton(k, 'hit', k.st === 6 ? g.fell(k, 1) : g.fell(k), { v: p }); },
    (g, k) => { if (k.st === 0) g.ton(k, 'hit', g.fell(k), { v: .9 }); if (k.st === 0 || k.st === 6) g.ton(k, 'roll', g.fell(k), { d: 6, a: .12, v: .5, swell: k.st ? .5 : .1, choke: true, rel: .3 }); },
  ],
  glocken: [
    (g, k) => { if (k.st === 0 && k.takt % 2 === 0) g.ton(k, 'tri', 84, { v: .35 }); if (k.takt % 2 && (k.st === 6 || k.st === 8)) g.ton(k, 'glock', leiter(k.ch.pcs, 86, 103)[k.st === 6 ? 2 : 1], { v: .34 }); },
    (g, k) => { const L = leiter(k.ch.pcs, 84, 103), i = k.drei ? { 0: 2, 4: 1, 6: 3, 10: 2 }[k.st] : { 0: 2, 4: 3, 8: 1 }[k.st]; if (i != null) g.ton(k, 'glock', L[i + (k.takt % 2)], { v: k.schwer ? .5 : .36 }); },
    (g, k) => { if (k.st % 2 === 0) g.ton(k, 'glock', leiter(k.ch.pcs, 82, 103)[welle(k.st / 2 + k.takt, 5)], { v: k.schwer ? .5 : .36 }); if (k.st === 0) g.ton(k, 'tri', 84, { v: .3 }); },
    (g, k) => {
      g.ton(k, 'glock', leiter(k.ch.pcs, 82, 106)[welle(k.st + k.takt * 2, 6)], { v: k.schwer ? .5 : .3 }); const p = k.takt % 8;
      if (k.st === 0 && p === 0) { if (g.eff > .5) { g.ton(k, 'crash', 60, { v: .75 }); g.ton(k, 'bd', 36, { v: .8 }); } } else if (k.st === 0 && p === 4) g.ton(k, 'swells', 60, { v: .5 });
    },
  ],
};
Gruppe.prototype.tuba = function (k, art, o) { this.ton(k, art, ab(k.ch.bass, 29), { a: .06, rel: .25, ...o }); };
Gruppe.prototype.fell = function (k, zweite) { const p = [k.ch.bass, quinte(k), k.ch.root, k.ch.pcs[3]].map(q => ab(q, 41)).filter(m => m <= 54); return p[zweite && p.length > 1 ? 1 : 0] ?? 45; };

const STAC = { floeten: .8, oboen: .44, klarinetten: .8, fagotte: .6 }; // kurze Töne sprechen je nach Rohrblatt lauter an

// ---------------------------------------------------------------- Dirigat
export class Dirigat {
  constructor(klang, { onTakt = () => {}, onBild = () => {} } = {}) {
    Object.assign(this, { klang, onTakt, onBild, next: 0, st: 0, takt: 0, bild: null, ziel: null, E: 0, B: 0, runden: 0, ereignisse: [], noten: [], takte: [], phase: 'aus', vorspiel: false });
    this.g = Object.fromEntries(SECTIONS.map(s => [s.id, new Gruppe(this, s)])); this.gruppen = Object.values(this.g);
    this.lichter = { mel: { soll: null, id: null, ton: null }, geg: { soll: null, id: null, ton: null } }; this.orgel = new Gruppe(this, { id: 'orgel' }); this.beginn = 0;
  }
  melde(ev) { ev.b = this.bild?.id; this.ereignisse.push(ev); if (this.beginn != null && this.phase !== 'aus') this.noten.push(ev); return ev; }

  // ------------------------------------------------ Gesten
  jetzt() { return this.offline ? this.next : this.klang.ctx.currentTime; }
  _pegel(g, t = this.jetzt(), tau) {
    const hat = this.lichter.mel.id === g.id || this.lichter.mel.soll === g.id, zwei = this.lichter.geg.id === g.id || this.lichter.geg.soll === g.id;
    const e = Math.max(g.on ? g.level : 0, hat ? Math.max(.6, g.on ? g.level : 0) : 0, zwei ? .5 : 0);
    if (Math.abs(e - g.eff) > .002) { g.eff = e; this.klang.level(g.id, e, t, tau ?? (e > .01 ? .09 : .3)); }
  }
  setze(id, { level, motion, on }) {
    const g = this.g[id]; if (level != null) { g.level = clamp(level); if (on == null) g.on = g.level > .03; } if (motion != null) g.motion = clamp(motion); if (on != null) { g.on = on; if (on && g.level < .12) g.level = .5; }
    this._pegel(g);
  }
  leuchte(id, welche = 'mel') { const L = this.lichter[welche]; if (L.soll === id) return; const alt = L.soll; L.soll = id; if (id) this._pegel(this.g[id]); if (alt) this._pegel(this.g[alt]); }

  beginne(t, bild = 'nebel') { this._bild(bild); Object.assign(this, { next: t, st: 0, takt: 0, phase: 'spielt', beginn: t, vorspiel: true, runden: 0 }); for (const g of this.gruppen) { g.eff = -1; this._pegel(g); } }
  schliesse() { if (this.phase === 'spielt') this.phase = 'schluss'; }
  _bild(id) { this.bild = Object.assign(SCENES[id], { id }); this.oktav = {}; this.onBild(id); }

  // Klangfülle und Helligkeit des Augenblicks, geglättet
  lage() {
    let e = 0, w = 0, b = 0; for (const g of this.gruppen) { if (g.eff < .02) continue; const x = g.eff * (.35 + .65 * g.motion); e += x; w += g.eff; b += g.eff * g.sec.hell; }
    const E = 1 - Math.exp(-e / 2.6); return [E, w ? (b / w) * clamp(E / .32) : 0];
  }
  _waehle() {
    const [E, B] = [this.E, this.B]; let best = this.bild.id, d0 = 9;
    for (const [id, s] of Object.entries(SCENES)) {
      let d = Math.hypot((E - s.ort[0]) * 1.15, B - s.ort[1]); if (id === this.bild.id) d = d * .85 + Math.max(0, this.runden - 2) * .3; else if (id === this.vorher) d += .05;
      if (d < d0) { d0 = d; best = id; }
    }
    return best;
  }

  // ------------------------------------------------ Uhr
  advance(bis) {
    while (this.next < bis && (this.phase === 'spielt' || this.phase === 'schluss')) {
      const still = !this.gruppen.some(g => g.on || g.eff > .02);
      if (still && this.st === 0 && this.phase === 'spielt') { for (const g of this.gruppen) g.los(this.next); this.next = bis; this.wartet = true; return; }
      this.wartet = false; const d = this._dauer(); this._schritt(this.next, d); this.next += d;
      if (++this.st === TAKT) { this.st = 0; if (this.vorspiel) this.vorspiel = false; else this.takt++; }
    }
  }
  _dauer() {
    const s = 30 / this.bild.tempo, p = this.st / TAKT;
    if (this.phase === 'schluss' && this.kadenz) return s * (1 + .75 * p * p);
    if (this.ziel) { const z = 30 / SCENES[this.ziel].tempo; return (s + (z - s) * p * p) * (1 + .2 * Math.sin(Math.PI * p) * p); }
    return s * (1 + (this.takt % 8 === 7 ? .05 * p : 0));
  }

  _schritt(t, d) {
    const st = this.st, drei = this.bild.group === 3; if (st === 0) this._taktbeginn(t); if (this.phase === 'fermate') return;
    const takt = this.takt, ch = this.ch, k0 = { t, st, d, ch, nx: this.nx, takt, drei, schwer: drei ? st % 6 === 0 : st % 4 === 0, nach: drei ? st % 6 === 2 || st % 6 === 4 : st === 4 || st === 8 };
    k0.v = .9 + .12 * Math.sin(Math.PI * ((takt % 8) + st / TAKT) / 8); k0.tief = this.g.kontrabass.akt || this.g.posaunen.akt;
    this._licht('mel', k0); this._licht('geg', k0);
    k0.oben = this.lichter.mel.ton ? this.lichter.mel.ton.klingt : 0;
    for (const g of this.gruppen) {
      const will = g.on && !g.licht, stufe = Math.min(3, Math.floor(g.motion * 4)); let neu = st === 0;
      if (will && !g.akt && (st % 2 === 0 || stufe === 0)) { g.akt = true; g.stufe = stufe; neu = true; g.seit = t; this._auftritt(g, k0); }
      else if (!will && g.akt) { g.akt = false; g.los(t, g.licht ? .25 : .6); }
      else if (g.akt && stufe !== g.stufe && (drei ? st % 6 === 0 : st % 4 === 0)) { g.stufe = stufe; g.los(t, .3); neu = true; }
      if (g.akt) { g.zuletzt = t; SATZ[g.id][g.stufe](g, { ...k0, neu }); }
    }
    if (st === 0) this._orgel(k0);
  }

  _taktbeginn(t) {
    const n = this.takt % 8, [E, B] = this.lage(), f = this.takte.length ? .42 : 1; this.E += (E - this.E) * f; this.B += (B - this.B) * f;
    if (this.kadenz) { this._fermate(t); return; }
    if (n === 0 && this.takt && !this.vorspiel) { // neue Phrase
      if (this.ziel) { this.vorher = this.bild.id; this._bild(this.ziel); this.ziel = null; this.takt = 0; this.runden = 0; } else { this.runden++; this.oktav = {}; if (this.takt >= 16) this.takt = 0; }
    }
    const c = this.bild.ch, i = this.takt % 16; this.ch = this.vorspiel ? c[0] : c[i]; this.nx = this.vorspiel ? c[0] : c[(i + 1) % 16];
    if (this.phase === 'schluss') { this.kadenz = true; this.ziel = null; this.ch = this.bild.pivotCh; this.nx = this.bild.finalCh; }
    else if (n === 7) { const z = this._waehle(); if (z !== this.bild.id) { this.ziel = z; this.ch = SCENES[z].pivotCh; this.nx = SCENES[z].ch[0]; this._uebergang(t); } }
    this.takte.push({ t, b: this.bild.id, i, E: this.E, B: this.B, mel: this.lichter.mel.soll, geg: this.lichter.geg.soll, l: this.gruppen.map(g => g.eff), m: this.gruppen.map(g => g.motion) });
    // die Gruppen atmen unabhängig voneinander; Begleitung lässt der Melodie Platz
    const solo = !!this.lichter.mel.soll; this.voll = clamp((this.gruppen.filter(g => g.eff > .05).length - 6) / 7); /* im Tutti macht das Orchester der Melodie Platz */ for (const g of this.gruppen) this.klang.duck(g.id, (solo && this.lichter.mel.soll !== g.id ? .8 - .15 * this.voll : 1) * (1 + .09 * Math.sin(this.takte.length * .9 + g.sec.i * 1.7)), t);
    this.onTakt(this.takte.at(-1));
  }

  _auftritt(g, k) { // kleine Geste zum Einsatz
    if (g.id === 'harfe' && k.st % 6 === 0) { const R = leiter(k.ch.run, 60, 91); R.forEach((m, i) => g.ton(k, 'pluck', m, { at: i * .034 / k.d, v: .22 + .2 * i / R.length })); }
    if (g.id === 'glocken') g.ton(k, 'tri', 84, { v: .4 });
    if (g.id === 'pauken' && k.st) g.ton(k, 'roll', g.fell(k), { d: TAKT - k.st, a: .1, v: .3, swell: .9, choke: true, rel: .2 });
  }
  _uebergang(t) { // Harfe, Becken und Pauke führen in das neue Bild
    const L = 30 / this.bild.tempo * 13, G = this.g, k = { t, d: 30 / this.bild.tempo, v: 1, ch: this.ch };
    if (G.glocken.on) { const w = G.glocken.eff > .55 ? 'swell' : 'swells', p = this.gipfel?.[w] ?? (w === 'swell' ? 2.6 : 1); G.glocken.ton({ ...k, t: Math.max(t, t + L - p) }, w, 60, { v: .7 }); }
    if (G.pauken.on) G.pauken.ton({ ...k, t: t + L * .45 }, 'roll', G.pauken.fell(k), { d: 6.5, a: .3, v: .35, swell: 1, choke: true, rel: .25 });
    if (G.harfe.on) { const R = leiter(this.ch.run, 52, 96); R.forEach((m, i) => G.harfe.ton(k, 'pluck', m, { at: 7.5 + 4.6 * i / R.length, v: .25 + .25 * i / R.length })); }
  }
  _orgel(k) {
    const n = this.gruppen.filter(g => g.eff > .4).length, will = this.E > .78 && n >= 8, o = this.orgel; o.eff = will ? .35 + .5 * clamp((n - 7) / 6) : 0;
    this.klang.level('orgel', o.eff, k.t, .5); if (will) { o.halte(k, 'sus', o.satz(k.ch, 55, 79, 4), { v: .5, a: .3 }); o.ton(k, 'pedal', ab(k.ch.bass, 24), { d: 11.8, v: .6, a: .15 }); } else o.los(k.t, 1.2);
  }

  // ------------------------------------------------ Melodie und Gegenstimme wandern mit dem Licht
  _licht(w, k) {
    const L = this.lichter[w], sechz = k.st, wechsel = L.soll !== L.id; let ton = L.ton;
    if (ton && ton.rest <= 0) ton = L.ton = null;
    if (wechsel) {
      if (ton?.ev) { for (const e of ton.ev) this.ende(e, k.t + .05); ton.ev = null; }
      const alt = L.id; L.id = L.soll; if (alt) { const g = this.g[alt]; g.licht = this._traegt(alt); this._pegel(g, k.t + .1, .35); } if (L.id) { this.g[L.id].licht = 1; this._pegel(this.g[L.id], k.t); }
    }
    const neu = this._noten(w).find(n => n[0] * 2 === sechz);
    if (neu) { if (ton?.ev) for (const e of ton.ev) this.ende(e, k.t + .03, .12); ton = L.ton = { m: neu[2], rest: neu[1] * 2, ev: null, frisch: !ton }; }
    if (ton && !ton.ev && L.id && (neu || ton.rest >= 2)) { ton.ev = this._singe(this.g[L.id], w, ton, k); ton.klingt = Math.max(...ton.ev.map(e => e.m)); }
    if (ton) ton.rest--;
  }
  ende(e, t, rel = .3) { e.bis = Math.min(e.bis, t); e.h.end(t, rel); }
  _traegt(id) { return +(this.lichter.mel.id === id || this.lichter.geg.id === id); }
  _noten(w) {
    if (this.vorspiel || this.kadenz === undefined && this.phase === 'aus') return [];
    if (this.ziel || this.kadenz) { const m = this.lichter[w].letzt ?? 72, z = leiter(this.ch.pcs, m - 7, m + 7).sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0]; return [[0, this.kadenz ? 6 : 5, z ?? m]]; }
    return this.bild[w][this.takt % 16] || [];
  }
  _singe(g, w, ton, k) {
    const teil = this.takt % 16 < 8 ? 0 : 8, key = w + g.id + teil, o = (this.oktav[key] ??= octaveFor(g.sec, this.bild[w].slice(teil, teil + 8))), s = Math.min(3, Math.floor(g.motion * 4)), out = [];
    this.lichter[w].letzt = ton.m; let m = ton.m + o; const r = w === 'mel' ? 1 : 2, d = ton.rest, v0 = (w === 'mel' ? 1.05 : .85) * (1 + .28 * (this.voll || 0)), P = (art, mm, x) => out.push(g.ton(k, art, mm, { r, ...x })), lang = d >= 4;
    const sing = (art, mm, v, x = {}) => P(art, mm, { d: d + .15, v, leg: !ton.frisch, a: ton.frisch ? .07 : .035, rel: .16, swell: lang ? .18 : 0, ...x });
    const wdh = (art, mm, v, n) => { for (let i = 0; i < d * n; i++) P(art, mm, { at: i / n, v: v * (i ? .72 : 1), d: 1 / n }); };
    const voll = s >= 2 || g.eff > .7;
    switch (g.id) {
      case 'violinen': case 'bratschen': case 'celli': if (s === 3) { sing('trem', m, v0 * .95, { a: .05 }); sing('sus', m, v0 * .5, { pult: 2 }); } else sing('sus', m, v0, { pult: 2 }); if (voll) sing('sus', g.id === 'celli' ? m - 12 : m + (m > 81 ? -12 : 12), v0 * .5, { pult: 2 }); break;
      case 'kontrabass': s >= 2 ? P('pizz', m, { v: v0 * 1.05 }) : sing('sus', m, v0 * 1.15, { pult: 2 }); break;
      case 'harfe': P('pluck', m, { v: v0 * .95 }); P('pluck', m - 12, { v: v0 * .6 }); if (s && d >= 3) for (let i = 2; i < d; i += 2 / Math.min(s, 2)) P('pluck', i % 2 ? m - 12 : m, { at: i, v: .42 }); if (s < 3) break; for (const [i, x] of leiter(k.ch.run, m - 14, m - 1).entries()) if (lang) P('pluck', x, { at: -.01 + i * .3, v: .25 }); break;
      case 'glocken': P('glock', m, { v: .9 }); if (s) P('glock', m + (m > 96 ? -12 : 12), { v: .4 }); if (s === 3 && d >= 2) for (let i = 1; i < d; i++) P('glock', m, { at: i, v: .4 }); break;
      case 'pauken': P('hit', g.fell(k, ton.m < 70), { v: v0 * (ton.frisch || d > 3 ? .65 : .48) }); break;
      case 'trompeten': if (s === 3 && d >= 2) wdh('stac', m, v0 * .8, 1); else sing(g.eff < .42 ? 'mute' : 'sus', m, v0 * .95); if (voll && s < 3) sing('sus', this._zweite(k.ch, m), v0 * .5); break;
      case 'hoerner': case 'posaunen': if (s === 3 && d >= 2) wdh('stac', m, v0 * .7, 1); else sing('sus', m, v0); if (voll) sing('sus', this._zweite(k.ch, m), v0 * .55); break;
      default: if (s === 3 && d >= 2) wdh('stac', m, v0 * STAC[g.id], 1); else sing('sus', m, v0); if (voll) (s === 3 ? wdh('stac', this._oktave(g, m), v0 * STAC[g.id] * .6, 1) : sing('sus', this._oktave(g, m), v0 * .5));
    }
    return out;
  }
  _zweite(ch, m) { const L = leiter(ch.pcs, m - 10, m - 3); return L.at(-1) ?? m - 12; } // zweite Stimme eine Terz bis Sext darunter
  _oktave(g, m) { return m + 12 <= g.sec.mel[1] + 5 ? m + 12 : m - 12; }

  // ------------------------------------------------ Schluss
  _fermate(t) {
    this.phase = 'fermate'; this.ch = this.bild.finalCh; this.schlussZeit = t; const k = { t, d: 30 / this.bild.tempo, st: 0, ch: this.ch, nx: this.ch, v: 1, takt: 0, drei: true, neu: true, schwer: true };
    for (const L of Object.values(this.lichter)) { if (L.ton?.ev) for (const e of L.ton.ev) this.ende(e, t + .05); if (L.id) { const g = this.g[L.id]; if (!g.on) { g.level = .55; g.on = true; } } L.ton = null; }
    const W = { violinen: [74, 98, 3], bratschen: [57, 74, 2], floeten: [81, 96, 2], oboen: [72, 86, 2], klarinetten: [60, 77, 2], hoerner: [53, 72, 3], trompeten: [65, 82, 3], posaunen: [46, 65, 3] };
    for (const g of this.gruppen) {
      g.los(t, .1); if (!g.on) continue; const b = ab(this.ch.root, { celli: 36, kontrabass: 28, fagotte: 36 }[g.id] ?? 36);
      if (W[g.id]) { const [lo, hi, n] = W[g.id]; g.halte(k, g.id === 'trompeten' && g.eff < .42 ? 'mute' : 'sus', g.satz(this.ch, lo, hi, n, 'z'), { v: .62, a: .14, pult: g.id === 'violinen' || g.id === 'bratschen' ? 2 : 1 }); }
      if (g.id === 'celli' || g.id === 'fagotte') g.halte(k, 'sus', [b, b + 7], { v: .7, pult: g.id === 'celli' ? 2 : 1 }); if (g.id === 'kontrabass') g.halte(k, 'sus', [b], { v: .85, pult: 2 });
      if (g.id === 'posaunen') g.halte(k, 'tuba', [ab(this.ch.root, 29)], { v: .5 });
      if (g.id === 'harfe') [b, b + 7, ...leiter(this.ch.pcs, b + 14, 98)].forEach((m, i) => g.ton(k, 'pluck', m, { at: i * .05 / k.d, v: .55 }));
      if (g.id === 'pauken') { g.ton(k, 'hit', g.fell(k), { v: .95 }); g.held.push(g.ton(k, 'roll', g.fell(k), { v: .5, a: .2, lang: true })); }
      if (g.id === 'glocken') { g.ton(k, 'tri', 84, { v: .5 }); if (g.eff > .55) g.ton(k, 'crash', 60, { v: .8 }); leiter(this.ch.pcs, 86, 104).forEach((m, i) => g.ton(k, 'glock', m, { at: 1 + i, v: .4 })); }
    }
    if (this.orgel.held.length) { this.orgel.halte(k, 'sus', this.orgel.satz(this.ch, 55, 79, 4), { v: .5 }); this.orgel.held.push(this.orgel.ton(k, 'pedal', ab(this.ch.root, 24), { v: .6, lang: true })); }
  }
  abschlag(t = this.jetzt()) { if (this.phase !== 'fermate') return; this.phase = 'aus'; this.ende_ = t; for (const g of [...this.gruppen, this.orgel]) g.los(t, .28); this.klang.stille(t, .32); }

  // Welche Gruppe würde dem Klang jetzt guttun?
  wunsch(t = this.jetzt()) {
    const [E, B] = this.lage(), still = this.gruppen.filter(g => !g.on && !g.licht); if (!still.length) return null;
    const gern = { nebel: ['violinen', 'harfe', 'klarinetten', 'hoerner', 'celli'], garten: ['floeten', 'harfe', 'oboen', 'violinen', 'glocken'], nacht: ['celli', 'bratschen', 'klarinetten', 'fagotte', 'kontrabass'], sturm: ['pauken', 'posaunen', 'hoerner', 'kontrabass', 'trompeten'], licht: ['trompeten', 'glocken', 'hoerner', 'violinen', 'posaunen'] }[this.bild?.id ?? 'nebel'];
    const wert = g => (gern.includes(g.id) ? 1.4 - gern.indexOf(g.id) * .15 : 0) + clamp((t - g.zuletzt) / 40) - Math.abs(clamp(g.sec.hell * -B, -1, 0)) * .5 + Math.random() * .5;
    return still.map(g => [wert(g), g.id]).sort((a, b) => b[0] - a[0])[0][1];
  }
}
