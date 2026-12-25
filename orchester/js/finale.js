// Finale: aus dem Mitschnitt der Aufführung entsteht ein Gemälde, dazu Titel und Kritik.

import { SECTIONS, SEC, KOMP, GEFUEHLE } from './besetzung.js';
import { hex, misch, wuerfel, maleLandschaft } from './saal.js';
import { Leinwand } from './leinwand.js';
import { SOLO } from './momente.js';
import { WERKE } from './stile.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), WEISS_ = [1, .97, .88], OCKER = hex('#c79a52');
const FORM = { nocturne: 'Nocturne', cismoll: 'Nocturne', minute: 'Walzer', revolution: 'Etüde', schwanensee: 'Ballett', blumenwalzer: 'Walzer', clair: 'Suite', arabesque: 'Arabeske', reverie: 'Träumerei', passepied: 'Tanz', fruehling: 'Concerto', largo: 'Largo', winter: 'Concerto', sommer: 'Concerto', fuenfte: 'Sinfonie', mondschein: 'Sonate', ode: 'Ode', glass_moll: 'Ostinato', glass_dur: 'Ostinato' };
const STOFF = { glut: ['Asche', 'Feuer'], wind: ['Stille', 'Regen'], licht: ['Schatten', 'Gold'], dampf: ['Glas', 'Dampf'], sehn: ['Stein', 'Rosé'] };
const ZAHL = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn'], zahl = n => ZAHL[n] ?? String(n), mal = n => (n === 1 ? 'einmal' : n < 13 ? zahl(n) + 'mal' : n + '-mal'), gross = s => s[0].toUpperCase() + s.slice(1);

export function auswertung(d, fermate) {
  const T = d.takte, ende = d.ende_ ?? T.at(-1)?.t ?? 1, zeit = {}, werke = {}, folge = [], mittel = {}, hoch = {}, tief = {}; let summe = 0, auf = 0, ab = 0; for (const g of GEFUEHLE) { mittel[g.id] = 0; hoch[g.id] = { v: -1 }; tief[g.id] = { v: 2 }; }
  T.forEach((t, i) => { const l = (T[i + 1]?.t ?? ende) - t.t; if (l <= 0) return; zeit[t.stil] = (zeit[t.stil] || 0) + l; werke[t.werk] = (werke[t.werk] || 0) + l; summe += l; if (folge.at(-1) !== t.stil) folge.push(t.stil); if (i && T[i - 1].modus !== t.modus) t.modus === 'dur' ? auf++ : ab++; for (const g of GEFUEHLE) { const v = t.f[g.id]; mittel[g.id] += v * l; if (v > hoch[g.id].v) hoch[g.id] = { v, stil: t.stil }; if (v < tief[g.id].v) tief[g.id] = { v, stil: t.stil }; } });
  for (const g of GEFUEHLE) mittel[g.id] /= summe || 1; const rang = GEFUEHLE.map(g => [g.id, mittel[g.id] - .5]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  return { zeit, werke, folge, mittel, hoch, tief, auf, ab, rang, buch: d.m.buch, wellen: d.wellen, dauer: ende - d.beginn, ende, fermate, saat: d.noten.length, haupt: Object.entries(zeit).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'chopin' };
}
export function titel(a) { const w = ([id, v]) => STOFF[id][v >= 0 ? 1 : 0], n = Object.keys(a.zeit).length; return `${n >= 4 ? 'Fantasie' : FORM[Object.entries(a.werke).filter(([w]) => WERKE[w].stil === a.haupt).sort((p, q) => q[1] - p[1])[0]?.[0]] ?? 'Fantasie'} in ${w(a.rang[0])} und ${w(a.rang[1])}`; }
// Was gespielt wurde, in der Reihenfolge des Abends. Sehr kurze Anfänge zählen nicht
export function programm(a) {
  const lang = Object.entries(a.werke).filter(([, l]) => l > 6), W = lang.length ? lang : Object.entries(a.werke), je = {}; for (const [id] of W) (je[WERKE[id].stil] ||= []).push(WERKE[id].titel);
  return 'Gespielt: ' + Object.entries(je).map(([s, t]) => `${KOMP[s].name}, ${[...new Set(t)].join(' und ')}`).join('. ') + '.';
}
export const minuten = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return (m ? (m === 1 ? '1 Minute' : `${m} Minuten`) + (r ? ' ' : '') : '') + (r || !m ? (r === 1 ? '1 Sekunde' : `${r} Sekunden`) : ''); };

export function kritik(a) { // nur, was wirklich zu hören war
  const S = [], w = (...v) => v[a.saat % v.length], N = id => KOMP[id].name, f = a.folge, n = Object.keys(a.zeit).length, H = a.hoch, T = a.tief;
  if (f.length === 1) S.push(w(`Ein ganzer Abend bei ${N(f[0])}, und niemand wollte woandershin.`, `Von der ersten bis zur letzten Note blieb es bei ${N(f[0])}.`)); else if (f.length === 2) S.push(`Es begann bei ${N(f[0])} und endete bei ${N(f[1])}.`); else if (f.length <= 4) S.push(`Von ${N(f[0])} ging es über ${f.slice(1, -1).map(N).join(' und ')} ${f.at(-1) === f[0] ? 'zurück zu' : 'zu'} ${N(f.at(-1))}.`);
  else S.push(`Der Abend begann bei ${N(f[0])}, wechselte ${mal(f.length - 1)} die Handschrift und endete ${f.at(-1) === f[0] ? 'wieder dort' : 'bei ' + N(f.at(-1))}.`); if (n > 1) S.push(`Am längsten blieb das Orchester bei ${N(a.haupt)}.`);
  const B = [[H.glut.v - .72, `Als die Glut bei ${N(H.glut.stil)} am höchsten stand, ${w('wackelten die Kronleuchter', 'war es bis auf die Straße zu hören', 'hielten sich die hinteren Reihen fest')}.`], [.22 - T.glut.v, `Bei ${N(T.glut.stil)} wurde es so leise, dass man die Lampen brennen hörte.`], [H.wind.v - .78, `Bei ${N(H.wind.stil)} trieb der Wind so sehr, dass die Notenblätter flogen.`], [.12 - T.wind.v, `Einmal stand die Musik fast still, und keiner hustete.`], [H.dampf.v - .8, `Zwischendurch war vor lauter Dampf kaum noch ein Musiker zu sehen, nur zu hören.`], [H.licht.v - .8, `Bei ${N(H.licht.stil)} ging mitten im Saal die Sonne auf.`], [.14 - T.licht.v, `Dunkler als bei ${N(T.licht.stil)} war es hier lange nicht.`], [H.sehn.v - .86, `Bei ${N(H.sehn.stil)} wurden in Reihe sieben Taschentücher gereicht.`], [.1 - T.sehn.v, `Bei ${N(T.sehn.stil)} erlaubte sich das Orchester keinen einzigen Seufzer.`]].filter(b => b[0] > 0).sort((p, q) => q[0] - p[0]).slice(0, 2); B.forEach((b, i) => { S.push(n === 1 || (i && B[0][1].slice(0, 9) === b[1].slice(0, 9)) ? b[1].replace(/^Bei (Philip )?\S+ /, i ? 'Und einmal ' : 'Einmal ') : b[1]); });
  if (!B.length) S.push('Nichts wurde übertrieben, alles blieb in der Schwebe. Auch das ist eine Kunst.'); if (a.auf) S.push(`${gross(mal(a.auf))} schlug Moll in Dur um${a.ab ? '' : ', und dabei blieb es'}.`);
  const halt = a.buch.filter(b => b.art === 'halt' && b.hand).map(b => b.wie.toLowerCase()), solo = a.buch.filter(b => b.art === 'solo' && b.hand && b.schnitt > .6).sort((p, q) => q.schnitt - p.schnitt)[0];
  if (halt.length) S.push(halt.length === 1 ? `Einmal hielt das Orchester inne und ging dann ${halt[0]} weiter.` : halt.length === 2 ? `Zweimal hielt das Orchester inne und ging ${halt[0] === halt[1] ? `beide Male ${halt[0]}` : `erst ${halt[0]}, dann ${halt[1]}`} weiter.` : `${gross(mal(halt.length))} hielt das Orchester inne, zuletzt ging es ${halt.at(-1)} weiter.`);
  if (solo) S.push(`Als bei ${N(solo.stil)} ${SOLO[solo.wer].eine} ${SOLO[solo.wer].viele ? 'vortraten' : 'vortrat'}, waren Taktstock und Melodie kaum auseinanderzuhalten.`);
  const z = Math.round(a.fermate || 0); if (z >= 5) S.push(`Der Schlussakkord stand ${zahl(z)} Sekunden im Saal, danach war es einen Moment lang ganz still.`); else if (z && z <= 2) S.push('Der Schlussakkord war kurz, der Applaus nicht.'); return S.join(' ');
}

const W = 1080, H = 720, Y0 = H * .52; // Bildmaß und Horizont
const ort = (cx, sx = cx) => ({ w: W, h: H, hoch: false, zugNah: true, horizont: Y0, sonne: { x: sx, y: Y0 - H * .19 }, fw: { x: cx, y: Y0 }, wand: { b: H * .46, o: H * .04, u: H * .68 }, bogen: { x: cx, b: H * .37, o: H * .07, u: H * .68 } });

// Das Gemälde: Zeit läuft von links nach rechts. Die Aussichten der besuchten Komponisten gehen ineinander über,
// darüber liegen Regen, Feuer und Dampf, wie die Lampen sie befohlen haben, die Melodie als goldenes Band und der Schlussakkord als Sonne.
export class Blatt {
  constructor(canvas, d, a, dpr) {
    const L = this.L = new Leinwand(canvas), r = wuerfel(Math.round(a.dauer * 1000) || 7), z = (p, q) => p + (q - p) * r(); L.max = 5200; L.blatt(W, H, dpr); this.warte = [];
    const T = d.takte, naht = [[d.beginn, 0]]; // kurze Besuche bekommen etwas mehr Platz auf der Leinwand
    T.forEach((t, i) => { const e = T[i + 1]?.t ?? a.ende; if (i && T[i - 1].stil === t.stil) naht.at(-1)[0] = e; else naht.push([e, 0]); }); for (let i = 1, q = 0; i < naht.length; i++) naht[i][1] = q += Math.max(1, naht[i][0] - naht[i - 1][0]) ** .6; const ganz = naht.at(-1)[1] || 1;
    const X = t => { let i = 1; while (i < naht.length - 1 && naht[i][0] < t) i++; const [t0, x0] = naht[i - 1], [t1, x1] = naht[i]; return W * (.03 + .90 * (x0 + (x1 - x0) * clamp((t - t0) / Math.max(.01, t1 - t0))) / ganz); }, Y = m => H * (.95 - .87 * clamp((m - 30) / 68)), rein = (o, ...s) => this.warte.push([o, s]), sx = W * .865, sy = Y0 - H * .19;
    // Abschnitte: wo im Bild welche Landschaft liegt
    const teile = []; T.forEach((t, i) => { const e = T[i + 1]?.t ?? a.ende; if (teile.at(-1)?.b === t.stil) teile.at(-1).x1 = X(e); else teile.push({ b: t.stil, x0: X(t.t), x1: X(e) }); }); teile[0].x0 = -40; teile.at(-1).x1 = W + 40; const zuletzt = teile.at(-1).b, V = {};
    for (const id of new Set(teile.map(t => t.b))) { const g = teile.filter(t => t.b === id).sort((p, q) => q.x1 - q.x0 - p.x1 + p.x0)[0], m = clamp((g.x0 + g.x1) / 2, W * .2, W * .8), letzte = id === zuletzt; const v = maleLandschaft(id, id === 'tschaikowski' && letzte ? ort(sx) : id === 'beethoven' && letzte ? ort(sx + H * .1) : id === 'glass' ? ort(m, m) : ort(m, letzte ? sx : m)), lies = c => c.getContext('2d').getImageData(0, 0, c.width, c.height); V[id] = { f: lies(v.farbe), a: lies(v.art) }; }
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
    const N = d.noten.filter(e => SEC[e.id] && e.t < a.ende && !e.r).map(e => [e, Math.min(3, Math.max(.3, Math.min(e.bis, a.ende) - e.t)) * (.25 + e.v)]), summe = N.reduce((q, n) => q + n[1], 0) || 1, ziel = Math.min(2400, 600 + N.length * .35);
    for (const [e, g] of N) { let n = g / summe * ziel; while (n > 0) { if (r() > n) break; n--; const i = SEC[e.id].i, x = X(e.t) + z(-9, 9), y = Y(e.m) + Math.sin(x * .013 + i * 1.7) * 13 + z(-9, 9), c = lies(bei(x, y), x, y), F = misch(misch(hex(SEC[e.id].farbe), r() < .5 ? OCKER : c, z(.45, .8)), WEISS_, r() < .3 ? z(.15, .45) : 0), l = z(17, 30) + g * 7, h = z(-.05, .05); rein(x / W + z(0, .02), x, y, y > Y0 ? z(-.12, .12) : c[3] + z(-.25, .25), l, (3.2 + 5 * e.v) * z(.75, 1.2), z(-.3, .3), r(), 1, F[0] + h, F[1] + h, F[2] + h, .95); } }
    // Wetter der Gefühle: Dampf als Schwaden, Regen als schräge Bahnen, Glut als Feuer am Horizont, Licht als Aufhellung
    const F_ = x => { let i = 0; while (i < T.length - 1 && X(T[i + 1].t) < x) i++; return T[i].f; };
    for (let i = 0; i < 1500; i++) { const x = z(-20, W + 20), f = F_(x), o = x / W; if (r() < f.dampf ** 1.5 * .9) { const y = Y0 + z(-1, 1) * z(0, .34) * H, hell = clamp(f.licht * .8 + z(0, .4)); rein(o + z(.02, .06), x, y, Math.sin(x * .013 + y * .02) * .6 + z(-.3, .3), z(26, 70), z(10, 24), z(-.5, .5), r(), z(.5, .9), ...misch([.62, .63, .64], [1, .95, .84], hell), z(.16, .42)); }
      if (r() < f.wind ** 2 * .85) rein(o + z(.05, .09), x + z(-20, 20), z(-10, H * .92), 1.08 + z(-.06, .06), z(34, 110), z(1.4, 3.4), 0, r(), .9, ...misch([.52, .55, .58], [1, .96, .85], clamp(f.licht * .7 + r() * .5)), z(.25, .6));
      if (r() < f.glut ** 2.2) { const u = r() ** 2, y = Y0 + 8 - u * 62 * (r() < .7 ? 1 : -1.4); rein(o + z(.03, .07), x, y, z(-.7, .7) + (u > .4 ? 1.2 : 0), z(9, 26) * (1.2 - u * .6), z(4, 9), z(-.4, .4), r(), 1, ...misch(misch(hex('#c8361a'), hex('#ff8a2a'), r()), hex('#ffe0a0'), r() < .25 ? z(.3, .8) : 0), .9); } }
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
    const am = new Set(d.noten.filter(e => e.t >= a.ende - .05).map(e => e.id)), wer = SECTIONS.filter(q => am.has(q.id)), nacht = zuletzt === 'chopin', gr = 21 + 2.2 * wer.length; wer.forEach((q, k) => { for (let i = 0; i < 15; i++) { const an = (k + i * wer.length + z(-.4, .4)) / (wer.length * 15) * 6.283 * 7, ra = gr * z(1.15, 3.3); rein(1.02 + ra / 900, sx + Math.cos(an) * ra, sy + Math.sin(an) * ra, nacht ? an + 1.571 : an, z(16, 34), z(4, 7.5), z(-.2, .2), r(), 1, ...misch(misch(hex(q.farbe), hex('#e0a048'), .5), hex('#ffe08a'), clamp(1.25 - ra / gr * .42)), .95); } });
    for (let i = 0; i < 120; i++) { const an = z(0, 6.283), q = Math.sqrt(r()), ra = gr * q; rein(1.07 + r() * .03, sx + Math.cos(an) * ra, sy + Math.sin(an) * ra, an + 1.571, z(12, 22), z(6, 10), z(-.3, .3), r(), 1, ...misch(nacht ? hex('#fff6cc') : hex('#fff4c4'), zuletzt === 'vivaldi' || zuletzt === 'beethoven' ? hex('#f07a2e') : hex('#ffb52e'), clamp(q * 1.3 - .25 + z(-.2, .2))), .98); }
    for (let i = 0; i < 90; i++) { const t = r() ** 1.3, g = .6 + t * 1.7; rein(1.08 + t * .06, sx + z(-15, 15) * (.7 + t * 3.4), Y0 + 6 + t * (H - Y0) * .8, z(-.1, .1), z(14, 34) * g, z(3.5, 6) * g, z(-.15, .15), r(), 1, ...misch(zuletzt === 'vivaldi' ? hex('#f2a04c') : hex('#ffd05a'), hex('#fff2c0'), r() * .7), .95 - t * .25); }
    this.warte.sort((p, q) => p[0] - q[0]); this.n = 0; this.summe = this.warte.length;
  }
  weiter(anteil) { const bis = Math.min(this.summe, Math.ceil(this.summe * anteil)); while (this.n < bis) { let k = 0; while (this.n < bis && k < 5000) { this.L.strich(...this.warte[this.n++][1]); k++; } this.L.blattMale(); } this.L.blattZeige(7); return this.n >= this.summe; }
  datei() { this.weiter(1); return new Promise((ok, no) => this.L.canvas.toBlob(b => (b ? ok(b) : no(new Error('leer'))), 'image/jpeg', .93)); }
  frei() { this.L.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
