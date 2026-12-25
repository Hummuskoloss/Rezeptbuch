// Eine zweite Stimme zu einem fertigen Stück. Sie sagt nie dasselbe wie die Melodie: Hält die Melodie einen Ton, geht sie weiter, läuft die Melodie, hält sie still.
// Gesucht wird der ganze Weg auf einmal, vom ersten bis zum letzten Takt: lieber Schritte als Sprünge, lieber gegen die Melodie als mit ihr,
// keine Einklänge, keine parallelen Quinten und Oktaven, und nichts, was sich an der Partitur reibt.

const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// W: das Stück. von, bis, mitte: die Lage der Stimme. dazu: weitere Stimmen, denen sie ausweicht. Ergebnis je Takt: [Schlag, Länge, Ton]
export function gegenstimme(W, { von, bis, mitte = (von + bis) / 2, dazu = [], ruhig = 1 }) {
  const n = W.n, B = W.takte * n, sek = 60 / W.tempo({ wind: W.windmitte ?? .5 }), akkord = x => { const H = W.h[Math.floor(x / n)], j = n / H.length; return H[Math.min(H.length - 1, Math.floor(mod(x, n) / j + 1e-6))]; };
  const flach = P => P.flatMap((T, t) => (T || []).map(q => ({ a: t * n + q[0], b: t * n + q[0] + q[1], m: q[2], alle: q[4] || [q[2]] }))), mel = flach(W.m).sort((p, q) => p.a - q.a), rest = [...Object.entries(W.p).filter(([k]) => k !== 'm').flatMap(([, P]) => flach(P)), ...dazu.flatMap(flach)];
  // Wie lang ein Ton atmet: etwa anderthalb Sekunden, immer im Raster des Taktes
  const raster = (n === 3 ? [1, 3, 6] : [1, 2, 4, 8]).reduce((a, b) => (Math.abs(Math.log(b * sek / (1.55 * ruhig))) < Math.abs(Math.log(a * sek / (1.55 * ruhig))) ? b : a)), teil = raster === 3 || raster === 6 ? raster / 3 : raster / 2;
  const Z = []; for (let x = 0; x < B; x += raster) {
    const e = Math.min(B, x + raster), an = mel.filter(q => q.a > x + .05 && q.a < e - .05).length, still = an <= (raster * sek > 1.8 ? 1 : 0) && teil * sek >= .34, schnitte = new Set([x]); for (let y = x + 1; y < e; y++) if (akkord(y) !== akkord(y - .5)) schnitte.add(y);
    if (still) { if (n === 3 && raster >= 3) (x / raster % 2 ? [teil * 2] : [teil, teil * 2]).forEach(y => schnitte.add(x + y)); else if (x / raster % 4 === 3 && teil * sek > .7) [teil, teil * 1.5].forEach(y => schnitte.add(x + y)); else schnitte.add(x + teil); }
    const S = [...schnitte].filter(y => y < e).sort((p, q) => p - q).filter((y, i, A) => !i || y - A[i - 1] > .2); S.forEach((y, i) => Z.push({ a: y, b: S[i + 1] ?? e, schwer: i === 0 || akkord(y) !== akkord(y - .5) }));
  }
  const K = Z.map((z, i) => {
    const ch = akkord(z.a), L = z.b - z.a, unter = P => P.filter(q => q.a < z.b - .04 && q.b > z.a + .04), M = unter(mel), R = unter(rest).map(q => [q, Math.min(q.b, z.b) - Math.max(q.a, z.a)]), beginn = mel.find(q => Math.abs(q.a - z.a) < .06) || M[0], bogen = Math.sin(Math.PI * mod(z.a / n, 8) / 8) * 3.2 - 1, o = [];
    for (let m = von; m <= bis; m++) {
      const p = m % 12, g = ch.pcs.indexOf(p); if (g < 0 && !ch.leiter.includes(p)) continue; let c = g < 0 ? (z.schwer ? 3.4 : L * sek > .9 ? 2.2 : .7) : [.75, 0, .55, .15, .5, .9][g] ?? 1;
      for (const q of M) { const l = Math.min(q.b, z.b) - Math.max(q.a, z.a), w = Math.min(1, l / Math.min(L, 1)), d = Math.abs(m - q.m), k = d % 12; if (l * sek < .07) continue; c += w * (d === 0 ? 7 : k === 0 ? 3.2 : k === 1 || k === 11 ? (q.m % 12 !== p && ch.pcs.includes(q.m % 12) ? 4.5 : 2.2) : d === 2 ? 2 : k === 2 || k === 10 ? .5 : k === 6 ? .5 : [3, 4, 8, 9].includes(k) ? -.35 : 0); if (d < 3) c += .8 * w; }
      for (const [q, l] of R) for (const x of q.alle) { const k = Math.abs(m - x) % 12; if ((k === 1 || k === 11) && l * sek > .1) c += Math.min(1, l * sek / .4) * (g < 0 ? 2.4 : 1.5); }
      o.push({ m, c: c + .10 * Math.abs(m - mitte - bogen) + (m < von + 2 || m > bis - 2 ? .4 : 0) });
    }
    if (!o.length) o.push({ m: Math.round(mitte), c: 9 }); return { ...z, o, mel: beginn?.m, L };
  });
  // Der billigste Weg. Der Zustand ist der Ton samt der Richtung, aus der er kam: Nach einem Sprung geht es am liebsten im Schritt zurück
  let A = K[0].o.map(q => ({ m: q.m, s: 0, c: q.c, vor: null })); for (let i = 1; i < K.length; i++) {
    const k = K[i], v = K[i - 1], dm = Math.sign((k.mel ?? 0) - (v.mel ?? 0)), neu = new Map(); for (const q of k.o) for (const a of A) {
      const s = q.m - a.m, w = Math.abs(s); let c = a.c + q.c + (w === 0 ? (k.schwer ? 1 : 1.7) : w < 3 ? 0 : w < 5 ? .45 : w === 5 || w === 7 ? 1.1 : w < 10 ? 1.7 : w === 12 ? 2.2 : 5); if (Math.abs(a.s) > 4 && (Math.sign(s) === Math.sign(a.s) || w > 2)) c += 1.6; if (s && dm) c += Math.sign(s) === dm ? .35 : -.45;
      if (k.mel != null && v.mel != null && s && k.mel !== v.mel) { const e = Math.abs(q.m - k.mel) % 12, f = Math.abs(a.m - v.mel) % 12; if (e === f && (e === 0 || e === 7)) c += 3.5; } const key = q.m * 32 + clamp(s, -9, 9) + 12, z = neu.get(key); if (!z || c < z.c) neu.set(key, { m: q.m, s, c, vor: a });
    }
    A = [...neu.values()].sort((p, q) => p.c - q.c).slice(0, 42);
  }
  let e = A[0]; const W_ = []; for (let i = K.length - 1; i >= 0; i--, e = e.vor) W_.unshift([K[i].a, K[i].b, e.m]);
  // Gleiche Nachbarn wachsen zusammen, wenn der Ton dabei nicht zu lang wird. Alle acht Takte holt die Stimme Luft
  const aus = Array.from({ length: W.takte }, () => []); let vor = null; for (const [a, b, m] of W_) { if (vor && vor[2] === m && (vor[1] + b - a) * sek < 3.4 && mod(a, 4 * n) > .01) { vor[1] += b - a; continue; } const t = Math.floor(a / n); vor = [a - t * n, b - a, m]; aus[t].push(vor); }
  for (let t = 7; t < W.takte; t += 8) { const q = aus[t].at(-1); if (q && q[1] * sek > .8) q[1] -= Math.min(q[1] * .3, .45 / sek); } return aus;
}
