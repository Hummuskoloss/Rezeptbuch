/* OCR-Worker: läuft in einem eigenen Thread. Davor wird der Tesseract-Kern
 * (tesseract-core-simd-lstm.wasm.js, WebAssembly eingebettet) in denselben Blob gehängt.
 * Kein Netzzugriff: das Sprachpaket kommt als Nachricht vom Hauptfenster. */
/* global TesseractCore */
'use strict';
let TM = null, api = null;

async function gunzip(bytes) {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function init(langGz) {
  TM = await TesseractCore({ print: () => {}, printErr: () => {} });
  TM.FS.writeFile('/deu.traineddata', await gunzip(langGz));
  api = new TM.TessBaseAPI();
  const rc = api.Init('/', 'deu', TM.OEM_LSTM_ONLY);
  if (rc !== 0) throw new Error('Tesseract konnte das Sprachpaket nicht laden');
  api.SetVariable('debug_file', '/dev/null');
  api.SetVariable('tessedit_do_invert', '0'); // keine Suche nach weißer Schrift auf dunklem Grund – spart Zeit
}

const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

/**
 * Bereiche mit Verweisen finden (ohne Texterkennung, nur Pixel zählen – wenige Millisekunden):
 * Fußnoten:
 *   1. Fußnotenstrich: kurze, dünne, waagrechte Linie in der unteren Seitenhälfte mit Text darunter.
 *   2. sonst: Zeilen am Seitenende stehen deutlich enger als der Fließtext (kleinere Schrift).
 * Randverweise: Text links neben der linken Kante des Fließtexts.
 * Liefert { foot: {top, bottom, left, right, how} | null, margin: {…} | null }.
 */
function findAreas(ptr, w, h, dpi) {
  const heap = TM.HEAPU8, dark = 150;
  const rowInk = new Uint32Array(h), rowMin = new Int32Array(h), rowMax = new Int32Array(h);
  const x0 = Math.floor(w * 0.03), x1 = Math.ceil(w * 0.97); // Lochung/Scanränder ignorieren
  for (let y = 0; y < h; y++) {
    let n = 0, mn = -1, mx = -1;
    const o = ptr + y * w;
    // nur Pixel zählen, deren rechter Nachbar auch dunkel ist: einzelne Staubpunkte im Scan fallen weg
    for (let x = x0; x < x1; x++) if (heap[o + x] < dark && heap[o + x + 1] < dark) { n++; if (mn < 0) mn = x; mx = x; }
    rowInk[y] = n; rowMin[y] = mn; rowMax[y] = mx;
  }
  const minInk = Math.max(3, Math.round(w * 0.003)), gap = Math.max(1, Math.round(dpi / 150));
  const bands = [];
  let cur = null;
  for (let y = 0; y < h; y++) {
    if (rowInk[y] >= minInk) {
      if (cur && y - cur.b <= gap + 1) { cur.b = y; }
      else { cur = { t: y, b: y }; bands.push(cur); }
    }
  }
  for (const b of bands) {
    let mn = w, mx = 0, peak = 0;
    for (let y = b.t; y <= b.b; y++) { if (rowMin[y] >= 0 && rowMin[y] < mn) mn = rowMin[y]; if (rowMax[y] > mx) mx = rowMax[y]; if (rowInk[y] > peak) peak = rowInk[y]; }
    b.h = b.b - b.t + 1; b.l = mn; b.r = mx; b.ext = Math.max(1, mx - mn + 1); b.peak = peak;
  }
  /** Linie (auch leicht schräg gescannt): längster zusammenhängender Lauf von Spalten mit Tinte,
   *  je Spalte nur wenige Pixel – Staubpunkte daneben stören nicht */
  const isRule = (b) => {
    if (b.h > dpi * 0.07 || b.ext < w * 0.08) return false;
    let best = 0, bestInk = 0, run = 0, runInk = 0, miss = 0;
    for (let x = b.l; x <= b.r + 1; x++) {
      let c = 0;
      if (x <= b.r) for (let y = b.t; y <= b.b; y++) if (heap[ptr + y * w + x] < dark) c++;
      if (c) { run += 1 + miss; runInk += c; miss = 0; }
      else if (run && ++miss > 3) {
        if (run > best) { best = run; bestInk = runInk; }
        run = runInk = miss = 0;
      }
    }
    if (run > best) { best = run; bestInk = runInk; }
    return best >= w * 0.08 && bestInk / best <= dpi * 0.025;
  };
  const lineMin = dpi * 0.04; // ≥ ca. 3 pt hoch: Textzeile (kein Staub)
  const text = bands.filter((b) => b.h >= lineMin && b.h <= dpi * 0.6);
  // links/rechts auf die Textbreite darunter zuschneiden (mit etwas Rand)
  const area = (top, how) => {
    let l = w, r = 0;
    for (const t of text) if (t.t >= top) { if (t.l < l) l = t.l; if (t.r > r) r = t.r; }
    const pad = Math.round(dpi * 0.08);
    if (r <= l) { l = 0; r = w - 1; }
    return { top, bottom: h, left: Math.max(0, l - pad), right: Math.min(w, r + pad + 1), how };
  };
  const foot = findFoot();
  return { foot, margin: findMargin(foot ? foot.top : h) };

  /** Randspalte: Zeilen, die links deutlich vor der Fließtextkante Tinte haben */
  function findMargin(bodyBottom) {
    const body = text.filter((t) => t.b < bodyBottom);
    if (body.length < 4) return null;
    const L = median(body.map((t) => t.l));               // linke Kante des Fließtexts
    const limit = L - Math.round(dpi * 0.06);              // mind. ~1,5 mm Abstand zum Fließtext
    if (limit < x0 + dpi * 0.15) return null;              // kein nennenswerter linker Rand
    const minInk = dpi * 0.25;                             // auch kurze Notizen („Bl. 5“); Staub zählt nicht (Paarfilter)
    let top = h, bottom = 0, left = w, n = 0;
    for (const t of body) {
      if (t.l >= limit) continue;
      let c = 0, mn = w;
      for (let y = t.t; y <= t.b; y++) {
        const o = ptr + y * w;
        for (let x = x0; x < limit; x++) if (heap[o + x] < dark && heap[o + x + 1] < dark) { c++; if (x < mn) mn = x; }
      }
      if (c < minInk) continue;
      n++; top = Math.min(top, t.t); bottom = Math.max(bottom, t.b); left = Math.min(left, mn);
    }
    if (!n) return null;
    const pad = Math.round(dpi * 0.06);
    return { top: Math.max(0, top - pad), bottom: Math.min(h, bottom + pad), left: Math.max(0, left - pad), right: L - Math.round(dpi * 0.03), how: 'rand', lines: n };
  }

  function findFoot() {
  // 1. Fußnotenstrich
  for (let i = bands.length - 1; i >= 0; i--) {
    const b = bands[i];
    if (b.t < h * 0.4) continue;                                   // nur untere 60 % der Seite
    if (!text.some((t) => t.t > b.b)) continue;                    // darunter steht Text
    if (!isRule(b)) continue;                                      // durchgezogene dünne Linie, mind. ~1,6 cm lang
    const above = text.filter((t) => t.b < b.t);
    if (above.length && b.ext > w * 0.75) {                        // lange Linie: nur, wenn sie nicht Teil einer Tabelle ist
      const near = above[above.length - 1];
      if (b.t - near.b < dpi * 0.05) continue;
    }
    return area(Math.max(0, b.t - Math.round(dpi * 0.03)), 'strich');
  }
  // 2. engere Zeilen am Seitenende
  if (text.length >= 6) {
    const pitch = [];
    for (let i = 1; i < text.length; i++) pitch.push(text[i].t - text[i - 1].t);
    const body = median(pitch);
    let j = text.length - 1;
    // einzelne Seitenzahl ganz unten überspringen
    if (j > 0 && text[j].t - text[j - 1].t > body * 1.8 && text[j].ext < w * 0.15) j--;
    let k = j;
    while (k > 0 && text[k].t - text[k - 1].t <= body * 0.82) k--;
    if (j - k >= 1 && text[k].t > h * 0.3) return area(Math.max(0, text[k].t - Math.round((text[k + 1].t - text[k].t) * 0.5)), 'zeilen');
  }
  return null;
  }
}

/**
 * Schwarze Kästen (weiße Schrift auf Schwarz, z. B. Blattzahl-Stempel) finden: Blöcke von ca. 8×8 px, die überwiegend schwarz sind,
 * zusammenhängend und ihr Umrissrechteck gut füllend. Liefert Rechtecke in Pixeln.
 */
function findBoxes(ptr, w, h, dpi) {
  const heap = TM.HEAPU8, black = 110, bs = Math.max(4, Math.round(dpi / 40));
  const gw = Math.ceil(w / bs), gh = Math.ceil(h / bs), solid = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let n = 0, d = 0;
    for (let y = gy * bs; y < Math.min(h, gy * bs + bs); y++) for (let x = gx * bs; x < Math.min(w, gx * bs + bs); x++) { n++; if (heap[ptr + y * w + x] < black) d++; }
    solid[gy * gw + gx] = d >= n * 0.6 ? 1 : 0;
  }
  const seen = new Uint8Array(gw * gh), boxes = [];
  for (let i = 0; i < solid.length; i++) {
    if (!solid[i] || seen[i]) continue;
    const st = [i]; seen[i] = 1;
    let cnt = 0, x0 = gw, x1 = 0, y0 = gh, y1 = 0;
    while (st.length) {
      const j = st.pop(), x = j % gw, y = (j / gw) | 0;
      cnt++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const k of [j - 1, j + 1, j - gw, j + gw]) {
        if (k < 0 || k >= solid.length || seen[k] || !solid[k]) continue;
        if ((k === j - 1 && x === 0) || (k === j + 1 && x === gw - 1)) continue;
        seen[k] = 1; st.push(k);
      }
    }
    const bw = (x1 - x0 + 1) * bs, bh = (y1 - y0 + 1) * bs;
    if (bw < dpi * 0.12 || bh < dpi * 0.1 || bw > dpi * 2.5 || bh > dpi * 0.8) continue; // ca. 3 mm … 6 cm × 2 cm
    if (cnt < (x1 - x0 + 1) * (y1 - y0 + 1) * 0.55) continue;                         // füllt sein Rechteck nicht → kein Kasten
    // Kanten pixelgenau: Spalten/Zeilen, die zu ≥ 70 % schwarz sind
    const colDark = (x, ya, yb) => { let d = 0; for (let y = ya; y < yb; y++) if (heap[ptr + y * w + x] < black) d++; return d / Math.max(1, yb - ya); };
    const rowDark = (y, xa, xb) => { let d = 0; for (let x = xa; x < xb; x++) if (heap[ptr + y * w + x] < black) d++; return d / Math.max(1, xb - xa); };
    let L = Math.max(0, x0 * bs - bs), R = Math.min(w - 1, (x1 + 1) * bs + bs), T = Math.max(0, y0 * bs - bs), B = Math.min(h - 1, (y1 + 1) * bs + bs);
    const yA = y0 * bs + bs, yB = Math.max(yA + 1, (y1 + 1) * bs - bs), xA = x0 * bs + bs, xB = Math.max(xA + 1, (x1 + 1) * bs - bs);
    while (L < R && colDark(L, yA, yB) < 0.7) L++;
    while (R > L && colDark(R, yA, yB) < 0.7) R--;
    while (T < B && rowDark(T, xA, xB) < 0.7) T++;
    while (B > T && rowDark(B, xA, xB) < 0.7) B--;
    if (R - L < dpi * 0.1 || B - T < dpi * 0.08) continue;
    boxes.push({ l: L, t: T, r: R, b: B });
  }
  return boxes;
}

/** Inhalt eines schwarzen Kastens umgekehrt (schwarz auf weiß) erkennen; Koordinaten seitenbezogen */
function readBox(ptr, w, box, dpi) {
  const inset = Math.max(2, Math.round(dpi / 100)), pad = Math.round(dpi / 15);
  const l = box.l + inset, t = box.t + inset, cw = box.r - box.l - 2 * inset, ch = box.b - box.t - 2 * inset;
  if (cw < 8 || ch < 8) return '';
  const W2 = cw + 2 * pad, H2 = ch + 2 * pad, q = TM._malloc(W2 * H2);
  try {
    const heap = TM.HEAPU8; // erst nach _malloc lesen: der WebAssembly-Speicher kann dabei wachsen
    heap.fill(255, q, q + W2 * H2);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) heap[q + (y + pad) * W2 + x + pad] = 255 - heap[ptr + (t + y) * w + l + x];
    for (const psm of [7, 6]) {
      api.SetPageSegMode(psm);
      api.SetImage(q, W2, H2, 1, W2);
      api.SetSourceResolution(dpi);
      api.Recognize(null);
      const tsv = api.GetTSVText(0);
      api.Clear();
      const lines = tsv.split('\n').filter((x) => x.startsWith('5\t'));
      if (!lines.some((x) => /\d/.test(x.split('\t').slice(11).join(' ')))) continue;
      // Wortkoordinaten auf die Seite zurückrechnen
      return lines.map((x) => { const c = x.split('\t'); c[6] = String(+c[6] - pad + l); c[7] = String(+c[7] - pad + t); return c.join('\t'); }).join('\n');
    }
    return '';
  } finally { TM._free(q); }
}

/** Wörter einer TSV-Ausgabe (Ebene 5) mit Box */
function tsvWords(tsv) {
  const out = [];
  for (const l of tsv.split('\n')) {
    const c = l.split('\t');
    if (c.length >= 12 && c[0] === '5' && c.slice(11).join(' ').trim()) out.push({ c, l: +c[6], t: +c[7], r: +c[6] + +c[8], b: +c[7] + +c[9] });
  }
  return out;
}
/** zweiter Durchgang „verstreuter Text“ (PSM 11): nur Zeilen übernehmen, in denen ein Wort neu ist (nicht vom ersten Durchgang überdeckt) */
function sparseExtra(firstTsv, rect = null, off = 5000) {
  api.SetPageSegMode(11);
  if (rect) api.SetRectangle(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top);
  api.Recognize(null);
  const have = tsvWords(firstTsv);
  const covered = (x) => have.some((y) => {
    const iw = Math.min(x.r, y.r) - Math.max(x.l, y.l), ih = Math.min(x.b, y.b) - Math.max(x.t, y.t);
    return iw > 0 && ih > 0 && iw * ih > 0.4 * (x.r - x.l) * (x.b - x.t);
  });
  const lines = new Map();
  for (const x of tsvWords(api.GetTSVText(0))) {
    const k = x.c.slice(2, 5).join('.');
    if (!lines.has(k)) lines.set(k, { words: [], fresh: false });
    const L = lines.get(k);
    L.words.push(x);
    if (!covered(x)) L.fresh = true;
  }
  const out = [];
  for (const L of lines.values()) {
    if (!L.fresh) continue;
    for (const x of L.words) { const c = [...x.c]; c[2] = String(+c[2] + off); out.push(c.join('\t')); }
  }
  return out.join('\n');
}

function recognize({ rgba, w, h, dpi, psm = 3, foot = false, boxes = false, areas: wantAreas = false, sparse = false }) {
  // RGBA -> Graustufen
  const px = new Uint8Array(rgba);
  const n = w * h;
  const ptr = TM._malloc(n);
  const heap = TM.HEAPU8;
  for (let i = 0, j = 0; i < n; i++, j += 4) heap[ptr + i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
  try {
    const t0 = Date.now();
    // Stempel: zuerst schwarze Kästen umgekehrt lesen, danach wie gewohnt den ganzen Ausschnitt
    const boxTsv = boxes ? findBoxes(ptr, w, h, dpi).map((b) => readBox(ptr, w, b, dpi)).filter(Boolean) : [];
    // Fußnoten-/Randbereich: im Modus „Fußnoten“ zum Lesen, sonst nur zur Anzeige in der Vorschau und für die Diagnose
    const found = foot || wantAreas ? findAreas(ptr, w, h, dpi) : null;
    const layoutMs = Date.now() - t0;
    const allAreas = found ? [found.margin, found.foot].filter(Boolean) : [];
    const rects = allAreas.map((a) => ({ kind: a.how === 'rand' ? 'rand' : 'fuss', px: [a.left, a.top, a.right, a.bottom] }));
    const areas = foot ? allAreas : [];
    // Modus „Fußnoten und Randverweise“, aber nichts davon erkennbar: Seite nicht erkennen (spart die teure Volltext-OCR)
    if (foot && !areas.length) return { tsv: '', area: null, skipped: true, layoutMs, ms: 0 };
    // PSM 3 auch für Ausschnitte: genauso schnell wie PSM 6, aber robuster bei verrauschten Scans
    api.SetPageSegMode(psm); // 3 = automatisches Layout, 6 = ein Block, 7 = eine Zeile, 11 = verstreuter Text (Stempel)
    api.SetImage(ptr, w, h, 1, w);
    api.SetSourceResolution(dpi);
    const t1 = Date.now();
    if (!areas.length) {
      api.Recognize(null);
      let tsv = api.GetTSVText(0);
      // zweiter Durchgang „verstreuter Text“: das automatische Seitenlayout (PSM 3) übergeht kleine, abgesetzte
      // Zeilen wie Fußnoten gelegentlich ganz – daher für Fußnoten/Rand (ohne erkannten Strich: unteres Seitendrittel)
      // bzw. bei „Seite vollständig lesen“ für die ganze Seite
      const extraRects = sparse ? [null] : allAreas.length && found.foot ? allAreas
        : [...allAreas, { left: 0, top: Math.floor(h * 0.65), right: w, bottom: h }];
      extraRects.forEach((r, i) => { const extra = sparseExtra(tsv, r, 5000 + 1000 * i); if (extra) tsv += '\n' + extra; });
      return { tsv, boxTsv, area: rects.length ? { how: found.foot ? found.foot.how : 'ohne', rand: !!found.margin, frac: 1, rects } : null, layoutMs, ms: Date.now() - t1 };
    }
    const parts = [];
    let frac = 0;
    areas.forEach((a, i) => {
      api.SetPageSegMode(psm);
      api.SetRectangle(a.left, a.top, a.right - a.left, a.bottom - a.top); // Koordinaten im Ergebnis bleiben seitenbezogen
      api.Recognize(null);
      // Blocknummern je Ausschnitt versetzen, damit Zeilen verschiedener Ausschnitte getrennt bleiben
      const tsv = api.GetTSVText(0).split('\n').map((l) => {
        const c = l.split('\t');
        if (c.length >= 12 && i) c[2] = String(+c[2] + 1000 * i);
        return c.join('\t');
      }).join('\n');
      parts.push(tsv);
      const extra = sparseExtra(tsv, a, 5000 + 1000 * i); // zweiter Durchgang „verstreuter Text“ im selben Ausschnitt
      if (extra) parts.push(extra);
      frac += ((a.right - a.left) * (a.bottom - a.top)) / (w * h);
    });
    return { tsv: parts.join('\n'), area: { how: found.foot ? found.foot.how : 'ohne', rand: !!found.margin, frac, rects }, layoutMs, ms: Date.now() - t1 };
  } finally {
    api.Clear();
    TM._free(ptr);
  }
}

self.onmessage = async (e) => {
  const { id, type } = e.data;
  try {
    if (type === 'init') { await init(e.data.lang); self.postMessage({ id, ok: true }); }
    else if (type === 'ocr') self.postMessage({ id, ok: true, ...recognize(e.data) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
