// Finale: aus dem Mitschnitt der Aufführung entsteht ein Gemälde, dazu Titel und Kritik.

import { SECTIONS, SEC, SCENES } from './score.js';
import { hex, misch, wuerfel, maleLandschaft } from './saal.js';
import { Leinwand } from './leinwand.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), WEISS_ = [1, .97, .88];
const TON = { violinen: 'Bernstein', bratschen: 'Kupfer', celli: 'Karmin', kontrabass: 'Violett', harfe: 'Rosé', floeten: 'Himmelblau', oboen: 'Lindgrün', klarinetten: 'Türkis', fagotte: 'Ocker', hoerner: 'Smaragd', trompeten: 'Zinnober', posaunen: 'Purpur', pauken: 'Nachtblau', glocken: 'Elfenbein' };
const FORM = { nebel: 'Impression', garten: 'Arabeske', nacht: 'Nocturne', sturm: 'Rhapsodie', licht: 'Symphonie' };
const ZAHL = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn'], zahl = n => ZAHL[n] ?? String(n), gross = s => s[0].toUpperCase() + s.slice(1);
const IN = { nebel: 'im Nebel', garten: 'im Garten', nacht: 'in der Nacht', sturm: 'in der Brandung', licht: 'im Licht' };
const HIN = { nebel: 'in den Nebel', garten: 'in den Garten', nacht: 'in die Nacht', sturm: 'in die Brandung', licht: 'ins Licht' }, HER = { nebel: 'Aus dem Nebel', garten: 'Aus dem Garten', nacht: 'Aus der Nacht', sturm: 'Aus der Brandung', licht: 'Aus dem Licht' };
const NAME = { nebel: 'dem Nebel', garten: 'dem Garten', nacht: 'der Nacht', sturm: 'der Brandung', licht: 'dem Licht' }, SIEG = { nebel: 'der Nebel', garten: 'der Garten', nacht: 'die Nacht', sturm: 'die Brandung', licht: 'das Licht' }, bei_ = id => 'bei ' + SEC[id].wem, beim = id => bei_(id).replace('bei dem ', 'beim ');
const liste = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' und ' + a.at(-1) : a[0]), einzahl = id => id === 'harfe' || id === 'glocken';

export function auswertung(d, fermate) {
  const N = d.noten, T = d.takte, ende = d.ende_ ?? T.at(-1)?.t ?? 1, last = {}, solo = {}, zeit = {}, folge = []; for (const s of SECTIONS) last[s.id] = 0;
  const spielt = new Set(); for (const e of N) if (SEC[e.id] && e.t < ende) { spielt.add(e.id); if (e.r === 1) solo[e.id] = (solo[e.id] || 0) + Math.min(6, Math.max(.2, Math.min(e.bis, ende) - e.t)); }
  let wechsel = 0, alt = null, laut = T[0], leise = null; for (let i = 0; i < T.length; i++) { const t = T[i], l = (T[i + 1]?.t ?? ende) - t.t; zeit[t.b] = (zeit[t.b] || 0) + l; SECTIONS.forEach((s, j) => (last[s.id] += t.l[j] * l * (t.mel === s.id ? 1.7 : s.id === 'harfe' ? .7 : 1))); if (folge.at(-1) !== t.b) folge.push(t.b); if (t.mel && t.mel !== alt) { if (alt) wechsel++; alt = t.mel; } t.n = t.l.filter(x => x > .05).length; t.s = t.l.reduce((a, x) => a + x, 0); if (t.s > laut.s || laut.s == null) laut = t; if (i > 5 && t.n > 0 && (!leise || t.n < leise.n || (t.n === leise.n && t.s < leise.s))) leise = t; }
  const rang = Object.entries(last).sort((a, b) => b[1] - a[1]), dauer = ende - d.beginn; return { last, solo, zeit, folge, wechsel, laut, leise, rang, dauer, fermate, ende, stumm: SECTIONS.filter(s => !spielt.has(s.id)).map(s => s.id), saat: N.length, haupt: Object.entries(zeit).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'nebel' };
}
export function titel(a) { const [x, y] = a.rang; const form = Object.keys(a.zeit).length >= 4 ? 'Arrangement' : FORM[a.haupt]; return `${form} in ${TON[x[0]]}` + (y && y[1] > x[1] * .3 ? ` und ${TON[y[0]]}` : ''); }
export const minuten = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return (m ? (m === 1 ? '1 Minute' : `${m} Minuten`) + (r ? ' ' : '') : '') + (r || !m ? (r === 1 ? '1 Sekunde' : `${r} Sekunden`) : ''); };

export function kritik(a) { // nur, was wirklich zu hören war
  const S = [], w = (...v) => v[a.saat % v.length], f = a.folge, so = Object.entries(a.solo).sort((p, q) => q[1] - p[1])[0], arten = Object.keys(a.zeit).length;
  if (f.length === 1) S.push(w(`Ein Abend ganz ${IN[f[0]]}.`, `${gross(IN[f[0]])} blieb es den ganzen Abend.`));
  else if (f.length === 2) S.push(`${HER[f[0]]} ging es ${HIN[f[1]]}.`); else if (f.length <= 4) S.push(`${HER[f[0]]} ging es ${HIN[f[1]]}${f.length === 4 ? `, dann ${f[2] === f[0] ? 'wieder ' : ''}${HIN[f[2]]}` : ''} und zuletzt ${f.slice(0, -1).includes(f.at(-1)) ? 'wieder ' : ''}${HIN[f.at(-1)]}.`); else if (arten === 2) S.push(`Der Abend schwankte zwischen ${NAME[f[0]]} und ${NAME[f[1]]}, am Ende gewann ${SIEG[f.at(-1)]}.`);
  else S.push(`${HER[f[0]]} zog der Abend durch ${zahl(arten)} Bilder, manche kamen wieder, und am Ende stand das Orchester ${IN[f.at(-1)]}.`);
  if (!so) S.push('Eine Melodie gab es nicht, nur Farbe. Auch das muss man sich trauen.'); else if (a.wechsel === 0) S.push(`Die Melodie blieb von Anfang bis Ende ${beim(so[0])}, und niemand hat sich beschwert.`);
  else if (a.wechsel < 4) S.push(`Die Melodie wechselte ${['', 'einmal', 'zweimal', 'dreimal'][a.wechsel]} die Gruppe und lag am längsten ${beim(so[0])}.`); else S.push(`Die Melodie wanderte ${a.wechsel < 15 ? zahl(a.wechsel) + 'mal' : a.wechsel + '-mal'} weiter, am längsten blieb sie ${beim(so[0])}.`);
  const n = a.laut?.n ?? 0; if (n >= 12) S.push(`${gross(IN[a.laut.b])} spielten ${zahl(n)} Gruppen zugleich, ${w('da wackelten die Kronleuchter', 'das war bis auf die Straße zu hören', 'da hielten sich die hinteren Reihen fest')}.`); else if (n >= 8) S.push(`Am vollsten klang es ${IN[a.laut.b]}, mit ${zahl(n)} Gruppen zugleich.`); else if (n > 2) S.push(`Mehr als ${zahl(n)} Gruppen zugleich brauchte es dafür nie.`); else if (n) S.push(n === 1 ? 'Eine einzige Gruppe genügte dafür.' : 'Zwei Gruppen genügten dafür.');
  if (a.leise && n > 3 && a.leise.n <= 3 && a.leise.n < n) { const id = SECTIONS.filter((_, i) => a.leise.l[i] > .05).map(s => s.id), da = id.length > 1 || !einzahl(id[0]) ? 'waren' : 'war'; S.push(w(`Das Publikum hielt den Atem an, als nur noch ${liste(id.map(i => SEC[i].eine))} zu hören ${da}.`, `Am schönsten war es vielleicht, als nur noch ${liste(id.map(i => SEC[i].eine))} zu hören ${da}.`)); }
  if (!a.stumm.length) { if (n < 14) S.push(w('Alle vierzehn Gruppen kamen zu Wort.', 'Keine der vierzehn Gruppen saß umsonst auf der Bühne.')); } else if (a.stumm.length <= 3) S.push(`${gross(liste(a.stumm.map(i => SEC[i].eine)))} ${a.stumm.length > 1 || !einzahl(a.stumm[0]) ? 'warten' : 'wartet'} noch auf den Einsatz.`);
  const z = Math.round(a.fermate || 0); if (z >= 5) S.push(`Der Schlussakkord stand ${zahl(z)} Sekunden im Saal, danach war es einen Moment lang ganz still.`); else if (z && z <= 2) S.push('Der Schlussakkord war kurz, der Applaus nicht.'); return S.join(' ');
}

const W = 1080, H = 720, Y0 = H * .52; // Bildmaß und Horizont
const ort = (cx, sx = cx) => ({ w: W, h: H, hoch: false, horizont: Y0, sonne: { x: sx, y: Y0 - H * .19 }, fw: { x: cx, y: Y0 }, wand: { b: H * .46, o: H * .04, u: H * .68 }, bogen: { x: cx, b: H * .37, o: H * .07, u: H * .68 } });

// Das Gemälde: Zeit läuft von links nach rechts. Die besuchten Bilder gehen als eine Landschaft ineinander über,
// darin liegt jede Gruppe als Farbe auf ihrer Tonhöhe, die Melodie als goldenes Band, der Schlussakkord als Licht am Ende.
export class Blatt {
  constructor(canvas, d, a, dpr) {
    const L = this.L = new Leinwand(canvas), r = wuerfel(Math.round(a.dauer * 1000) || 7), z = (p, q) => p + (q - p) * r(); L.max = 5200; L.blatt(W, H, dpr); this.warte = [];
    const T = d.takte, naht = [[d.beginn, 0]]; // kurze Besuche bekommen etwas mehr Platz auf der Leinwand
    T.forEach((t, i) => { const e = T[i + 1]?.t ?? a.ende; if (i && T[i - 1].b === t.b) naht.at(-1)[0] = e; else naht.push([e, 0]); }); for (let i = 1, q = 0; i < naht.length; i++) naht[i][1] = q += Math.max(1, naht[i][0] - naht[i - 1][0]) ** .6; const ganz = naht.at(-1)[1] || 1;
    const X = t => { let i = 1; while (i < naht.length - 1 && naht[i][0] < t) i++; const [t0, x0] = naht[i - 1], [t1, x1] = naht[i]; return W * (.03 + .90 * (x0 + (x1 - x0) * clamp((t - t0) / Math.max(.01, t1 - t0))) / ganz); }, Y = m => H * (.95 - .87 * clamp((m - 30) / 68)), rein = (o, ...s) => this.warte.push([o, s]), sx = W * .865, sy = Y0 - H * .19;
    // Abschnitte: wo im Bild welche Landschaft liegt
    const teile = []; T.forEach((t, i) => { const e = T[i + 1]?.t ?? a.ende; if (teile.at(-1)?.b === t.b) teile.at(-1).x1 = X(e); else teile.push({ b: t.b, x0: X(t.t), x1: X(e) }); }); teile[0].x0 = -40; teile.at(-1).x1 = W + 40; const zuletzt = teile.at(-1).b, V = {};
    for (const id of new Set(teile.map(t => t.b))) { const g = teile.filter(t => t.b === id).sort((p, q) => q.x1 - q.x0 - p.x1 + p.x0)[0], m = clamp((g.x0 + g.x1) / 2, W * .2, W * .8), letzte = id === zuletzt; const v = maleLandschaft(id, id === 'licht' && letzte ? ort(sx) : id === 'sturm' && letzte ? ort(sx + H * .1) : ort(m, letzte ? sx : m)), lies = c => c.getContext('2d').getImageData(0, 0, c.width, c.height); V[id] = { f: lies(v.farbe), a: lies(v.art) }; }
    const grenze = teile.map(t => t.x1), bei = (x, y) => { const q = x + Math.sin(y * .011 + 1) * 34 + Math.sin(y * .041 + x * .01) * 15 + (r() + r() - 1) * 78; let i = 0; while (i < grenze.length - 1 && q > grenze[i]) i++; return V[teile[i].b]; };
    const lies = (v, x, y) => { const { width: w, height: h } = v.f, i = (Math.round(clamp(y / H) * (h - 1)) * w + Math.round(clamp(x / W) * (w - 1))) * 4, f = v.f.data, q = v.a.data; return [f[i] / 255, f[i + 1] / 255, f[i + 2] / 255, -Math.atan2(q[i + 1] / 127.5 - 1, q[i] / 127.5 - 1) / 2, q[i + 2] / 255]; };
    // Grund in drei Lagen, von grob nach fein
    [[25, 84, 25, .17, .05], [13.5, 42, 11, .10, .06], [8, 23, 5.6, .05, .05]].forEach(([g, l, b, vor, streu], lage) => {
      for (let y = -g / 2; y < H + g; y += g) for (let x = -g / 2; x < W + g; x += g) {
        const px = x + z(-.6, .6) * g, py = y + z(-.6, .6) * g, c = lies(bei(px, py), px, py); if (lage === 2 && r() > .16 + c[4] * 1.1) continue; const h = z(-streu, streu), nah = .8 + .35 * clamp((py - Y0) / (H - Y0));
        rein(px / W - vor + z(-.03, .03), px, py, c[3] + z(-.14, .14) + (py < Y0 ? Math.sin(px * .012 + py * .021) * .24 * (1 - c[4]) : 0), l * nah * z(.62, 1.45), b * nah * z(.75, 1.3) * (1 - c[4] * .3), z(-.22, .22), r(), z(.6, 1), c[0] + h + z(-.02, .02), c[1] + h + z(-.02, .02), c[2] + h + z(-.02, .02), .97);
      }
    });
    // Begleitung: jede Gruppe färbt die Landschaft auf ihrer Tonhöhe
    const N = d.noten.filter(e => SEC[e.id] && e.t < a.ende && !e.r).map(e => [e, Math.min(3, Math.max(.3, Math.min(e.bis, a.ende) - e.t)) * (.25 + e.v)]), summe = N.reduce((q, n) => q + n[1], 0) || 1, ziel = Math.min(3400, 900 + N.length * .5);
    for (const [e, g] of N) { let n = g / summe * ziel; while (n > 0) { if (r() > n) break; n--; const i = SEC[e.id].i, x = X(e.t) + z(-9, 9), y = Y(e.m) + Math.sin(x * .013 + i * 1.7) * 13 + z(-9, 9), c = lies(bei(x, y), x, y), F = misch(misch(hex(SEC[e.id].farbe), c, z(.05, .34)), WEISS_, r() < .3 ? z(.15, .45) : 0), l = z(17, 30) + g * 7, h = z(-.05, .05); rein(x / W + z(0, .02), x, y, y > Y0 ? z(-.12, .12) : c[3] + z(-.25, .25), l, (3.2 + 5 * e.v) * z(.75, 1.2), z(-.3, .3), r(), 1, F[0] + h, F[1] + h, F[2] + h, .95); } }
    // Melodie und Gegenstimme: geglättete Linien mit einem Saum in der Farbe der Gruppe, die sie trägt
    for (const R of [2, 1]) {
      const M = d.noten.filter(e => e.r === R && e.t < a.ende).map(e => ({ x: X(e.t + .3), m: e.m, id: e.id, v: e.v, t: e.t })).sort((p, q) => p.t - q.t); if (M.length < 2) continue; let vor = null, alt = null; const br = R === 1 ? 1 : .6, mitte = M.reduce((q, m) => q + m.m, 0) / M.length;
      for (let x = M[0].x; x <= M.at(-1).x + 8; x += 3.6) { // geglättete Tonhöhe, weite Sprünge werden zu Bögen
        let w = 0, m0 = 0, w2 = 0, m1 = 0, n = null, dn = 1e9; for (const m of M) { const q = Math.abs(m.x - x); if (q > 110) continue; const g = Math.exp(-q * q / 180), g2 = Math.exp(-q * q / 2600); w += g; m0 += g * m.m; w2 += g2; m1 += g2 * m.m; if (q < dn) { dn = q; n = m; } } if (!n || dn > 26) { vor = null; continue; }
        const lang = m1 / w2, kurz = m0 / w - lang, y = Y(mitte + (lang - mitte) * .78 + kurz * .75) + Math.sin(x * .021 + R * 2) * 7 + Math.sin(x * .053) * 3; if (n.id !== alt) alt = n.id;
        if (vor) { const dx = x - vor.x, dy = y - vor.y, w = Math.atan2(dy, dx), le = Math.min(26, Math.hypot(dx, dy)), o = x / W + .035, F = hex(SEC[n.id].farbe), st = br * (.62 + .55 * n.v + .22 * Math.sin(x * .037)), quer = q => [x - Math.sin(w) * q + z(-3, 3), y + Math.cos(w) * q + z(-1.5, 1.5)];
          if (r() < .8) rein(o - .012, ...quer(7.5 * st), w + z(-.16, .16), le + z(14, 26), z(5, 9) * st, z(-.2, .2), r(), 1, ...misch(F, [.12, .08, .16], z(0, .3)), .92); if (r() < .6) rein(o - .006, ...quer(-6 * st), w + z(-.16, .16), le + z(12, 22), z(4, 7) * st, z(-.2, .2), r(), 1, ...misch(F, WEISS_, z(.25, .6)), .9);
          if (r() < .86) rein(o, ...quer(z(-2.2, 2.2) * st), w + z(-.13, .13), le + z(9, 19), z(4.6, 8.4) * st, z(-.2, .2), r(), 1, ...(R === 1 ? misch(hex('#ffbe2b'), hex('#fff6cf'), r()) : misch(hex('#a9c1f2'), [1, 1, 1], r())), .97);
          if (r() < .34) { const q = z(-1, 1), f = Math.sign(q) * (10 + Math.abs(q) ** 2 * 34); rein(o + .002, ...quer(f), w + z(-.5, .5), z(7, 14), z(2.6, 5) * br, 0, r(), 1, ...(R === 1 ? misch(hex('#ffcf4d'), F, r() * .5) : misch([.86, .92, 1], F, r() * .4)), .95); } }
        vor = { x, y };
      }
    }
    // Schlussakkord: jede beteiligte Gruppe strahlt vom Licht aus
    const wer = SECTIONS.filter((q, i) => (a.schlussL ?? T.at(-1).l)[i] > .05), nacht = zuletzt === 'nacht', gr = 21 + 2.2 * wer.length; wer.forEach((q, k) => { for (let i = 0; i < 15; i++) { const an = (k + i * wer.length + z(-.4, .4)) / (wer.length * 15) * 6.283 * 7, ra = gr * z(1.15, 3.3); rein(1.02 + ra / 900, sx + Math.cos(an) * ra, sy + Math.sin(an) * ra, nacht ? an + 1.571 : an, z(16, 34), z(4, 7.5), z(-.2, .2), r(), 1, ...misch(hex(q.farbe), hex('#ffe08a'), clamp(1.25 - ra / gr * .42)), .95); } });
    for (let i = 0; i < 120; i++) { const an = z(0, 6.283), q = Math.sqrt(r()), ra = gr * q; rein(1.07 + r() * .03, sx + Math.cos(an) * ra, sy + Math.sin(an) * ra, an + 1.571, z(12, 22), z(6, 10), z(-.3, .3), r(), 1, ...misch(nacht ? hex('#fff6cc') : hex('#fff4c4'), zuletzt === 'nebel' ? hex('#f4511e') : hex('#ffb52e'), clamp(q * 1.3 - .25 + z(-.2, .2))), .98); }
    for (let i = 0; i < 90; i++) { const t = r() ** 1.3, g = .6 + t * 1.7; rein(1.08 + t * .06, sx + z(-15, 15) * (.7 + t * 3.4), Y0 + 6 + t * (H - Y0) * .8, z(-.1, .1), z(14, 34) * g, z(3.5, 6) * g, z(-.15, .15), r(), 1, ...misch(zuletzt === 'nebel' ? hex('#f47a3c') : hex('#ffd05a'), hex('#fff2c0'), r() * .7), .95 - t * .25); }
    this.warte.sort((p, q) => p[0] - q[0]); this.n = 0; this.summe = this.warte.length;
  }
  weiter(anteil) { const bis = Math.min(this.summe, Math.ceil(this.summe * anteil)); while (this.n < bis) { let k = 0; while (this.n < bis && k < 5000) { this.L.strich(...this.warte[this.n++][1]); k++; } this.L.blattMale(); } this.L.blattZeige(7); return this.n >= this.summe; }
  datei() { this.weiter(1); return new Promise((ok, no) => this.L.canvas.toBlob(b => (b ? ok(b) : no(new Error('leer'))), 'image/jpeg', .93)); }
  frei() { this.L.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
