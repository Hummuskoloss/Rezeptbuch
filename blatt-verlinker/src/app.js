/* Blatt-Verlinker – macht Blattverweise in einer Akten-PDF klickbar.
 * Läuft komplett lokal im Browser (pdf.js zum Lesen, pdf-lib zum Schreiben). */
'use strict';
(() => {
  const pdfjsLib = window.pdfjsLib;
  // pdf.js in einem eigenen Thread: Worker direkt übergeben (bei file:// verweigert pdf.js sonst
  // wegen des „null“-Ursprungs den Worker und rechnet alles langsam im Hauptfenster)
  const pdfWorkerUrl = URL.createObjectURL(new Blob([window.__PDFJS_WORKER_SRC__], { type: 'text/javascript' }));
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  try { pdfjsLib.GlobalWorkerOptions.workerPort = new Worker(pdfWorkerUrl); } catch (_) { /* Rückfall: pdf.js entscheidet selbst */ }
  const { PDFDocument, PDFName, PDFArray, PDFDict, PDFRef, PDFString, PDFHexString } = window.PDFLib;

  const DEFAULT_PREFIX = String.raw`LA|FA|SH\s*\d+|SB\s*(?:[IVX]+|\d+)|Bd\.?\s*(?:[IVX]+|\d+)|Band\s*(?:[IVX]+|\d+)|Leitakte|Fallakte|Sonderheft\s*\d+|Sonderband\s*(?:[IVX]+|\d+)`;
  const LINK_TAG = 'blatt-verlinker:';

  const state = {
    file: null, pdf: null, numPages: 0,
    pages: [],            // 1-basiert: {hasText, cands:[{n, side, fx, fy}]}
    analyzed: false,
    outline: [],          // {title, page, level}
    parts: [],            // {label, from, to, first, backs, corr}
    defaultPart: '',
    useStamps: true,
    stampRegion: 'tr',
    prefixPattern: DEFAULT_PREFIX,
    target: { from: '', to: '' },
    underline: true,
    ocrOn: true, ocrRegion: 'foot', ocrForce: false,
    ocrCache: new Map(),   // "page:seite:bereich" -> OCR-Textstrom
    textFix: { fonts: new Map(), shifts: {} }, diag: null,
    refs: [],
    resolvers: new Map(),
    filter: 'all',
    selectedRef: -1,
  };

  // ---------- kleine Helfer ----------
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };
  const LETTER = 'A-Za-zÄÖÜäöüß';

  function romanToInt(s) {
    const v = { I: 1, V: 5, X: 10, L: 50, C: 100 };
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const a = v[s[i]], b = v[s[i + 1]] || 0;
      total += a < b ? -a : a;
    }
    return total;
  }
  const WORD_MAP = { LEITAKTE: 'LA', FALLAKTE: 'FA', SONDERHEFT: 'SH', SONDERBAND: 'SB', BAND: 'BD', BD: 'BD', BAD: 'BD', BOD: 'BD' };
  /** "Bd. II" -> "BD2", "SH 3" -> "SH3", "Leitakte" -> "LA" */
  function normKey(label) {
    if (!label) return '';
    const toks = String(label).replace(/([A-Za-zÄÖÜäöü])(\d)/g, '$1 $2').toUpperCase()
      .split(/[\s.,:;\-_/]+/).filter(Boolean);
    return toks.map((t) => {
      if (WORD_MAP[t]) return WORD_MAP[t];
      if (/^[IVX]+$/.test(t)) return String(romanToInt(t));
      return t;
    }).join('');
  }
  function guessLabel(title) {
    const t = String(title).replace(/\bLeitakte\b/gi, 'LA').replace(/\bFallakte\b/gi, 'FA')
      .replace(/\bSonderheft\b/gi, 'SH').replace(/\bSonderband\b/gi, 'SB').replace(/\bBand\b/gi, 'Bd.');
    const m = t.match(new RegExp(`^\\s*(${prefixChainSrc()})`, 'u'));
    return m ? m[1].trim() : String(title).trim();
  }
  function prefixWordSrc(ocrTolerant = false) {
    let pat = state.prefixPattern || DEFAULT_PREFIX;
    // OCR liest „Bd.“ bei kleiner Schrift gern als „Bad.“/„Bod.“
    if (ocrTolerant) pat = pat.replace(/Bd\\\.\?/g, '(?:B[ao]?d\\.?|Ba\\.)');
    return `(?<![${LETTER}])(?:${pat})(?![${LETTER}])`;
  }
  function prefixChainSrc(ocrTolerant = false) {
    const w = prefixWordSrc(ocrTolerant);
    return `${w}(?:\\s*,?\\s*${w})*`;
  }

  /** Kurz an die Oberfläche abgeben, ohne setTimeout: Chrome drosselt Timer in Hintergrund-Tabs auf 1 s bis 1 min */
  const yieldChan = new MessageChannel(), yieldQ = [];
  yieldChan.port1.onmessage = () => { const r = yieldQ.shift(); if (r) r(); };
  const yieldToUi = () => new Promise((r) => { yieldQ.push(r); yieldChan.port2.postMessage(0); });
  /** Anzahl OCR-Worker: Kerne − 1, höchstens 6; bei wenig Arbeitsspeicher weniger */
  function ocrWorkerCount() {
    const cores = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory || 8;
    return Math.max(1, Math.min(cores - 1, 6, mem <= 2 ? 1 : mem <= 4 ? 2 : 6));
  }

  function setStatus(sel, msg, kind = '') {
    const n = $(sel);
    n.className = 'status ' + kind;
    n.innerHTML = msg;
  }

  // ---------- 1. PDF laden ----------
  async function loadFile(file) {
    if (!file) return;
    prefetch.gen++;
    if (ocr.jobs.size) stopOcrWorkers(); // laufende Erkennung der vorigen Datei beenden
    if (state.pdf) { try { await state.pdf.destroy(); } catch (_) { /* egal */ } }
    Object.assign(state, { file, pdf: null, numPages: 0, pages: [], analyzed: false, outline: [], refs: [], selectedRef: -1, ocrCache: new Map(),
      textFix: { fonts: new Map(), shifts: {} }, diag: newDiag() });
    $('#fileInfo').textContent = `Lade „${file.name}“ …`;
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      state.pdf = await pdfjsLib.getDocument({
        data, isEvalSupported: false, disableAutoFetch: true, disableStream: true, stopAtErrors: false,
        // Schriftdaten, die pdf.js sonst aus dem Netz holen würde, kommen aus der Datei selbst
        useWorkerFetch: false, cMapUrl: 'eingebettet/', cMapPacked: true, standardFontDataUrl: 'eingebettet/',
        CMapReaderFactory: EmbeddedCMapFactory, StandardFontDataFactory: EmbeddedFontFactory,
      }).promise;
    } catch (e) {
      $('#fileInfo').innerHTML = `<span class="err">Die PDF konnte nicht geöffnet werden: ${esc(e.message || e)}</span>`;
      return;
    }
    state.numPages = state.pdf.numPages;
    $('#fileInfo').innerHTML = `<b>${esc(file.name)}</b> · ${state.numPages} Seiten · ${(file.size / 1048576).toFixed(1)} MB`;
    document.body.classList.add('has-pdf');
    $('#resultBox').hidden = true;

    await readOutline();
    const saved = loadConfigFromStorage();
    if (saved) {
      applyConfig(saved);
      setStatus('#partsStatus', 'Zuordnung vom letzten Mal für diese Datei wiederhergestellt.', 'ok');
    } else {
      state.parts = [];
      state.target = { from: '', to: '' };
      if (state.outline.length) partsFromOutline(false);
      if (!state.parts.length) state.parts.push({ label: 'LA', from: 1, to: state.numPages, first: 1, backs: false, corr: '' });
      if (!state.defaultPart) state.defaultPart = state.parts[0].label;
    }
    renderParts();
    renderTarget();
    renderRefs();
    renderFindBtn();
    await analyzePages();
  }

  async function readOutline() {
    state.outline = [];
    let outline = null;
    try { outline = await state.pdf.getOutline(); } catch (_) { outline = null; }
    if (!outline || !outline.length) return;
    // Hat die PDF nur einen Wurzel-Eintrag, nehmen wir dessen Kinder.
    let level = outline;
    if (level.length === 1 && level[0].items && level[0].items.length > 1) level = level[0].items;
    for (const it of level) {
      const page = await destToPage(it.dest);
      if (page) state.outline.push({ title: it.title || '', page });
    }
    state.outline.sort((a, b) => a.page - b.page);
  }
  async function destToPage(dest) {
    try {
      if (!dest) return null;
      if (typeof dest === 'string') dest = await state.pdf.getDestination(dest);
      if (!Array.isArray(dest)) return null;
      const ref = dest[0];
      if (typeof ref === 'number') return ref + 1;
      return (await state.pdf.getPageIndex(ref)) + 1;
    } catch (_) { return null; }
  }
  function partsFromOutline(notify = true) {
    if (!state.outline.length) {
      if (notify) setStatus('#partsStatus', 'Die PDF enthält keine Lesezeichen.', 'warn');
      return;
    }
    const ol = state.outline;
    const parts = [];
    for (let i = 0; i < ol.length; i++) {
      const to = i + 1 < ol.length ? Math.max(ol[i].page, ol[i + 1].page - 1) : state.numPages;
      parts.push({ label: guessLabel(ol[i].title), title: ol[i].title, from: ol[i].page, to, first: 1, backs: false, corr: '' });
    }
    // Letztes Lesezeichen = Schlussdokument (Vorschlag)
    const last = parts.pop();
    state.parts = parts.length ? parts : [last];
    if (parts.length) state.target = { from: last.from, to: last.to };
    if (notify) setStatus('#partsStatus', `${state.parts.length} Aktenteile aus den Lesezeichen übernommen – bitte Kürzel und Blatt-Startwerte prüfen.`, 'ok');
  }

  // ---------- eingebettete Schriftdaten für pdf.js ----------
  const assetCache = new Map();
  function embeddedAsset(kind, name) {
    const src = (window.__PDFJS_ASSETS__ || {})[kind] || {};
    const key = kind + '/' + name;
    if (!assetCache.has(key)) {
      if (!src[name]) throw new Error(`Schriftdaten „${name}“ nicht eingebettet`);
      assetCache.set(key, b64ToBytes(src[name]));
    }
    return assetCache.get(key);
  }
  class EmbeddedCMapFactory {
    async fetch({ name }) {
      state.diag.assets.add('CMap ' + name);
      return { cMapData: embeddedAsset('cmaps', name + '.bcmap'), compressionType: 1 /* BINARY */ };
    }
  }
  class EmbeddedFontFactory {
    async fetch({ filename }) {
      state.diag.assets.add('Schrift ' + filename);
      return embeddedAsset('fonts', filename);
    }
  }

  // ---------- Textebene prüfen und „Zeichensalat“ reparieren ----------
  // Druckertreiber betten Schriften oft ohne Zeichentabelle (ToUnicode) ein. Dann liefert die
  // Textebene z. B. „/HLWDNWH“ statt „Leitakte“ – meist eine konstante Verschiebung je Schrift.
  const COMMON_WORDS = new Set(('der die das und in zu den von mit des ist nicht sich auf für dem ein eine einer im als auch ' +
    'es an bei wurde wurden werden wird aus nach oder bl vgl sowie hat zur zum am über vom durch dass sie er war').split(' '));
  const RE_LETTER = /[A-Za-zÄÖÜäöüß]/, RE_VOWEL = /[aeiouyäöüAEIOUYÄÖÜ]/, RE_GOODSYM = /[0-9.,;:()§\-–—„“"'’/!?%&+*[\]]/;
  function textQuality(str) {
    let total = 0, good = 0, letters = 0, vowels = 0;
    for (const ch of str) {
      if (/\s/.test(ch)) continue;
      total++;
      if (RE_LETTER.test(ch)) { letters++; good++; if (RE_VOWEL.test(ch)) vowels++; }
      else if (RE_GOODSYM.test(ch)) good++;
    }
    if (total < 12) return null; // zu wenig, um es zu beurteilen
    const words = str.toLowerCase().match(/[a-zäöüß]{2,}/g) || [];
    const common = words.filter((w) => COMMON_WORDS.has(w)).length;
    const vr = letters ? vowels / letters : 0;
    return (good / total) * (letters < 8 || (vr > 0.2 && vr < 0.65) ? 1 : 0.4) *
      (0.6 + Math.min(0.4, words.length ? (2 * common) / words.length : 0));
  }
  function shiftStr(str, k) {
    let o = '';
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i), n = c + k;
      o += c < 0x100 && n >= 32 && n < 127 ? String.fromCharCode(n) : str[i];
    }
    return o; // gleiche Länge → Positionen bleiben gültig
  }
  function decideShift(sample) {
    const q0 = textQuality(sample);
    if (q0 === null || q0 >= 0.5) return 0;
    let best = 0, bq = q0;
    for (let k = -64; k <= 64; k++) {
      if (!k) continue;
      const q = textQuality(shiftStr(sample, k));
      if (q !== null && q > bq) { bq = q; best = k; }
    }
    return bq >= 0.55 && bq > q0 + 0.2 ? best : 0;
  }
  const isCtrlHeavy = (str) => { let c = 0, n = 0; for (let i = 0; i < str.length; i++) { const x = str.charCodeAt(i); if (x === 32) continue; n++; if (x < 32) c++; } return n > 0 && c / n > 0.5; };
  /** Textebene einer Seite lesen, reparieren und bewerten: quality = ok | bad | empty */
  async function readText(page) {
    const tc = await page.getTextContent();
    const items = tc.items.filter((it) => typeof it.str === 'string');
    const fx = state.textFix;
    const byFont = new Map();
    for (const it of items) byFont.set(it.fontName, (byFont.get(it.fontName) || '') + it.str + ' ');
    let repaired = false;
    for (const [font, txt] of byFont) {
      let f = fx.fonts.get(font);
      if (!f) { f = { sample: '', shift: 0, decided: false }; fx.fonts.set(font, f); }
      if (!f.decided) {
        f.sample = (f.sample + txt).slice(0, 800);
        if (f.sample.replace(/\s/g, '').length >= 40) {
          f.shift = decideShift(f.sample); f.decided = true;
          if (f.shift) fx.shifts[f.shift] = (fx.shifts[f.shift] || 0) + 1;
        }
      }
      let k = f.shift;
      if (!k && isCtrlHeavy(txt)) { // kurze Schrift (z. B. nur Ziffern des Blattstempels): häufigste Verschiebung im Dokument
        const top = Object.entries(fx.shifts).sort((a, b) => b[1] - a[1])[0];
        if (top) k = +top[0];
      }
      if (k) {
        repaired = true;
        for (const it of items) if (it.fontName === font) it.str = shiftStr(it.str, k);
      }
    }
    const all = items.map((it) => it.str).join(' ');
    let quality = 'empty';
    if (all.trim()) {
      const q = textQuality(all);
      quality = (q !== null && q < 0.4) || isCtrlHeavy(all) ? 'bad' : 'ok';
    }
    return { items, styles: tc.styles, quality, repaired };
  }

  // ---------- Diagnose (ohne Akteninhalt) ----------
  function newDiag() {
    return { ok: [], repaired: [], bad: [], empty: [], error: [], errors: new Map(), warnings: new Set(), fonts: new Map(), assets: new Set(),
      ocr: { pages: 0, renderMs: 0, ocrMs: 0, workerMs: 0, cached: 0, hidden: 0, area: { strich: 0, zeilen: 0, ohne: 0, rand: 0 }, fracSum: 0, fracN: 0, img: '', runs: [], refsBy: { fuss: 0, rand: 0, seite: 0 }, blMissed: 0, footPages: 0, footWords: 0, readPages: 0 }, stamp: { pages: 0, renderMs: 0, ocrMs: 0, cached: 0, found: 0, box: 0 } };
  }
  const _log = console.log.bind(console), _warn = console.warn.bind(console);
  const capture = (args) => { const m = args.map(String).join(' '); if (/^(Warning|Error)/.test(m) && state.diag) state.diag.warnings.size < 30 && state.diag.warnings.add(m.slice(0, 200)); };
  console.log = (...a) => { capture(a); _log(...a); };
  console.warn = (...a) => { capture(a); _warn(...a); };
  async function collectFonts(page) {
    try {
      const ops = await page.getOperatorList();
      const names = new Set();
      for (let i = 0; i < ops.fnArray.length; i++) if (ops.fnArray[i] === pdfjsLib.OPS.setFont) names.add(ops.argsArray[i][0]);
      for (const n of names) {
        if (!page.commonObjs.has(n)) continue;
        const f = page.commonObjs.get(n);
        const name = String(f.name || f.loadedName || n).replace(/^[A-Z]{6}\+/, '');
        const fix = state.textFix.fonts.get(n);
        state.diag.fonts.set(name, [f.isType3Font ? 'Type3' : '', f.missingFile ? 'nicht eingebettet' : '', fix && fix.shift ? `verschoben ${fix.shift > 0 ? '+' : ''}${fix.shift} (repariert)` : '']
          .filter(Boolean).join(', ') || 'ok');
      }
    } catch (e) { state.diag.errors.set('Schriften: ' + (e.message || e), (state.diag.errors.get('Schriften: ' + (e.message || e)) || 0) + 1); }
  }
  function ranges(list) {
    const out = [];
    for (const p of list) { const l = out[out.length - 1]; if (l && l[1] === p - 1) l[1] = p; else out.push([p, p]); }
    const str = out.map(([a, b]) => (a === b ? a : `${a}–${b}`));
    return str.length > 12 ? str.slice(0, 12).join(', ') + ` … (+${str.length - 12})` : str.join(', ');
  }
  function diagReport() {
    const d = state.diag, n = state.numPages;
    const ms = (o) => (o.pages || o.cached ? `${o.pages} Seiten neu gelesen` +
      (o.pages ? ` (Rendern Ø ${Math.round(o.renderMs / o.pages)} ms, Erkennen Ø ${Math.round(o.ocrMs / o.pages)} ms)` : '') + `, ${o.cached} aus Zwischenspeicher` : '–');
    const lines = [
      'Blatt-Verlinker – Diagnose (enthält keinen Akteninhalt)',
      `Version: ${window.__BUILD_INFO__ || '?'} · Browser: ${navigator.userAgent}`,
      `PDF: ${n} Seiten, ${(state.file ? state.file.size / 1048576 : 0).toFixed(1)} MB, Lesezeichen: ${state.outline.length}`,
      `Textebene ok: ${d.ok.length}${d.repaired.length ? ` (davon Zeichensalat repariert: ${d.repaired.length})` : ''}`,
      `Textebene unbrauchbar: ${d.bad.length}${d.bad.length ? ' – Seiten ' + ranges(d.bad) : ''}`,
      `ohne Text: ${d.empty.length}${d.empty.length ? ' – Seiten ' + ranges(d.empty) : ''}`,
      `Lesefehler: ${d.error.length}${d.error.length ? ' – Seiten ' + ranges(d.error) : ''}`,
      `Blattnummern erkannt: ${state.pages.filter((x) => x && pickStamp(x)).length} Seiten (davon per OCR: ${d.stamp.found})`,
      `Schriften (Stichprobe): ${[...d.fonts].map(([k, v]) => `${k} [${v}]`).join('; ') || '–'}`,
      `Nachgeladene Schriftdaten: ${[...d.assets].join(', ') || '–'}`,
      `OCR Schlussdokument (Bereich ${state.ocrRegion}): ${ms(d.ocr)}` +
        (d.ocr.area.strich + d.ocr.area.zeilen + d.ocr.area.ohne ? ` · Fußnoten gefunden per Strich ${d.ocr.area.strich}, per Zeilenabstand ${d.ocr.area.zeilen}, keine Fußnoten ${d.ocr.area.ohne} · Randverweise auf ${d.ocr.area.rand} Seiten` : '') +
        (d.ocr.fracN ? ` · Ausschnitt Ø ${Math.round((100 * d.ocr.fracSum) / d.ocr.fracN)} % der Seite` : '') +
        (d.ocr.pages ? ` · reine Erkennung Ø ${Math.round(d.ocr.workerMs / d.ocr.pages)} ms · Bild ${d.ocr.img}` : '') +
        (d.ocr.hidden ? ` · ${d.ocr.hidden} Seiten im Hintergrund gelesen` : ''),
      `Suchläufe: ${d.ocr.runs.join(' | ') || '–'}`,
      `OCR-Verweise: Fußnoten ${d.ocr.refsBy.fuss}, Rand ${d.ocr.refsBy.rand}, übrige Seite ${d.ocr.refsBy.seite} · „Bl.“-ähnlich ohne Verweis: ${d.ocr.blMissed}`,
      `Fußnotenbereich: auf ${d.ocr.footPages} von ${d.ocr.readPages} Seiten erkannt, dort ${d.ocr.footWords} Wörter gelesen`,
      `OCR Blattnummern: ${ms(d.stamp)}${d.stamp.box ? ` · davon im schwarzen Kasten gelesen: ${d.stamp.box}` : ''}`,
      `Geschwindigkeit: ${speedText()}`,
      `OCR-Worker: ${ocr.workers.length || '–'} (Kerne ${navigator.hardwareConcurrency || '?'}, Speicher ${navigator.deviceMemory || '?'} GB) · Zwischenspeicher: ${idb.ok === false ? 'nicht verfügbar' : 'IndexedDB'}`,
      `Fehler: ${[...d.errors].map(([k, v]) => `${k} (${v}×)`).join(' | ') || '–'}`,
      `pdf.js-Meldungen: ${[...d.warnings].join(' | ') || '–'}`,
    ];
    return lines.join('\n');
  }
  function renderDiag() { if (state.diag) $('#diagText').textContent = diagReport(); }

  // Alle Seiten nach Textebene und gestempelten Blattnummern durchsuchen
  async function analyzePages() {
    const prog = $('#analyzeProgress');
    prog.hidden = false; prog.max = state.numPages; prog.value = 0;
    const pdf = state.pdf;
    let withText = 0;
    for (let p = 1; p <= state.numPages; p++) {
      if (pdf !== state.pdf) return; // neue Datei geladen
      let info = { hasText: false, quality: 'error', cands: [] };
      try {
        const page = await pdf.getPage(p);
        const vp = page.getViewport({ scale: 1 });
        const tc = await readText(page);
        info.quality = tc.quality;
        info.hasText = tc.quality === 'ok';
        (tc.quality === 'ok' ? (tc.repaired ? state.diag.repaired : state.diag.ok) : state.diag[tc.quality]).push(p);
        if (tc.repaired && tc.quality === 'ok') state.diag.ok.push(p);
        if (p === 1 || p === Math.ceil(state.numPages / 2) || p === state.numPages || (tc.quality !== 'ok' && state.diag.fonts.size < 6 && tc.quality !== 'empty')) await collectFonts(page);
        const its = (tc.quality === 'ok' ? tc.items : []).filter((x) => x.str && x.str.trim());
        for (let ii = 0; ii < its.length; ii++) {
          const it = its[ii];
          const m = it.str.match(/^\s*(?:Bl(?:att|\.)?\s*)?(\d{1,5})\s*(Rs\.?|R|r|v)?\s*$/);
          if (!m) continue;
          // „Seite 3“ / „3 von 7“ (Seitenzahl des Schriftstücks) ist keine Blattzahl
          const sz = Math.hypot(it.transform[2], it.transform[3]) || 10;
          const near = (o) => o && Math.abs(o.transform[5] - it.transform[5]) < sz * 0.6;
          if ((near(its[ii - 1]) && PAGE_WORD.test(its[ii - 1].str.trim())) || (near(its[ii + 1]) && OF_WORD.test(its[ii + 1].str.trim()))) continue;
          const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
          const fx = x / vp.width, fy = y / vp.height;
          if (fy < 0.22 || fy > 0.8) info.cands.push({ n: +m[1], side: sideOf(m[2]), fx, fy });
        }
        page.cleanup();
      } catch (e) {
        const msg = String((e && e.message) || e).slice(0, 160);
        state.diag.error.push(p);
        state.diag.errors.set(msg, (state.diag.errors.get(msg) || 0) + 1);
      }
      if (info.hasText) withText++;
      state.pages[p] = info;
      if (p % 5 === 0 || p === state.numPages) {
        prog.value = p;
        $('#analyzeInfo').textContent = `Seiten analysieren … ${p}/${state.numPages}`;
        await yieldToUi();
      }
    }
    prog.hidden = true;
    state.analyzed = true;
    const d = state.diag;
    const stampCount = state.pages.filter((x) => x && pickStamp(x)).length;
    let html = `${withText} von ${state.numPages} Seiten haben eine brauchbare Textebene` +
      (d.repaired.length ? ` (bei ${d.repaired.length} davon wurde Zeichensalat aus dem PDF-Drucker automatisch repariert)` : '') +
      `; auf ${stampCount} Seiten wurde eine Blattnummer im gewählten Bereich erkannt.`;
    const problems = [];
    if (d.empty.length) problems.push(`${d.empty.length} Seiten ohne Text`);
    if (d.bad.length) problems.push(`${d.bad.length} Seiten mit unlesbarer Textebene`);
    if (d.error.length) problems.push(`<span class="err">${d.error.length} Seiten mit Lesefehler</span>`);
    if (problems.length) html += `<br><span class="warn">${problems.join(', ')}</span> (z. B. durch „Drucken als PDF“) – solche Seiten liest die Texterkennung (OCR); ` +
      'für die Blattnummern dort den Knopf „Blattnummern per OCR lesen“ in Schritt 2 nutzen.';
    $('#analyzeInfo').innerHTML = html;
    renderParts();
    if (!suggestTarget()) startPrefetch();
    renderDiag();
  }

  /** Ohne Lesezeichen: Schlussdokument = Seiten nach der letzten erkannten Blattnummer (Vorschlag) */
  function suggestTarget() {
    if (int(state.target.from)) return false;
    let last = 0;
    for (let p = state.numPages; p >= 1; p--) if (pickStamp(state.pages[p])) { last = p; break; }
    if (!last || last >= state.numPages) return false;
    state.target = { from: last + 1, to: state.numPages };
    renderTarget();
    startPrefetch();
    setStatus('#refsStatus', `Vorschlag: Das Schlussdokument beginnt vermutlich auf PDF-Seite ${last + 1} (nach der letzten erkannten Blattnummer) – bitte prüfen.`, 'warn');
    return true;
  }

  function sideOf(s) { return s && /^(R|Rs\.?|v)$/.test(s) ? 'R' : 'V'; }

  // ---------- 2. Aktenteile / Blatt → Seite ----------
  const REGIONS = {
    tr: (c) => c.fy < 0.22 && c.fx > 0.5, tl: (c) => c.fy < 0.22 && c.fx < 0.5,
    br: (c) => c.fy > 0.8 && c.fx > 0.5, top: (c) => c.fy < 0.22, any: () => true,
  };
  const CORNERS = { tr: [1, 0], tl: [0, 0], br: [1, 1], top: [0.5, 0], any: [1, 0] };
  function pickStamp(info) {
    if (!info || !info.cands.length) return null;
    let ok = info.cands.filter(REGIONS[state.stampRegion] || REGIONS.tr);
    if (!ok.length) return null;
    if (ok.some((c) => c.box)) ok = ok.filter((c) => c.box); // Blattzahl im schwarzen Kasten hat Vorrang
    const [cx, cy] = CORNERS[state.stampRegion] || [1, 0];
    ok.sort((a, b) => Math.hypot(a.fx - cx, a.fy - cy) - Math.hypot(b.fx - cx, b.fy - cy));
    return ok[0];
  }
  /** erkannte Stempel im Bereich, nur die streng aufsteigende Folge (filtert Fehltreffer) */
  function stampsInRange(from, to) {
    const seq = [];
    for (let p = from; p <= to; p++) {
      const s = pickStamp(state.pages[p]);
      if (s) seq.push({ page: p, blatt: s.n, side: s.side, v: s.n * 2 + (s.side === 'R' ? 1 : 0) });
    }
    // längste streng steigende Teilfolge
    const tails = [], prev = new Array(seq.length), tailIdx = [];
    for (let i = 0; i < seq.length; i++) {
      let lo = 0, hi = tails.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (tails[mid] < seq[i].v) lo = mid + 1; else hi = mid; }
      tails[lo] = seq[i].v; tailIdx[lo] = i; prev[i] = lo > 0 ? tailIdx[lo - 1] : -1;
    }
    const out = [];
    for (let i = tails.length ? tailIdx[tails.length - 1] : -1; i >= 0; i = prev[i]) out.push(seq[i]);
    return out.reverse();
  }
  function parseCorr(s) {
    const out = [];
    const re = /(\d{1,5})\s*(Rs\.?|R|v)?\s*(?:=>|->|→|=|:)\s*(?:S\.?\s*)?(\d{1,6})/gi;
    let m;
    while ((m = re.exec(s || ''))) out.push({ blatt: +m[1], side: sideOf(m[2] && m[2].replace(/^r$/, 'R')), page: +m[3] });
    return out;
  }
  function buildResolvers() {
    const res = new Map();
    if (state.defaultPart && state.parts.length && !state.parts.some((p) => p.label === state.defaultPart)) {
      const first = state.parts.find((p) => normKey(p.label));
      state.defaultPart = first ? first.label : '';
    }
    for (const p of state.parts) {
      const key = normKey(p.label);
      if (!key) continue;
      const from = int(p.from) || 1, to = int(p.to) || state.numPages;
      const anchors = [];
      if (int(p.first) !== null) anchors.push({ blatt: int(p.first), side: 'V', page: from, prio: 1, src: 'Startwert' });
      for (const c of parseCorr(p.corr)) anchors.push({ ...c, prio: 3, src: 'Korrektur' });
      if (state.useStamps && state.analyzed) {
        for (const s of stampsInRange(from, to)) anchors.push({ ...s, prio: 2, src: 'Stempel' });
      }
      if (!res.has(key)) res.set(key, { part: p, key, from, to, ppb: p.backs ? 2 : 1, anchors });
    }
    state.resolvers = res;
    return res;
  }
  function resolveBlatt(r, blatt, side) {
    const best = (list) => list.reduce((a, b) => (!a || b.prio > a.prio ? b : a), null);
    const exact = best(r.anchors.filter((a) => a.blatt === blatt && a.side === side));
    let out;
    if (exact) out = { page: exact.page, how: exact.src };
    else if (side === 'R') {
      const v = resolveBlatt(r, blatt, 'V');
      if (!v.page) return v;
      out = r.ppb === 2 ? { page: v.page + 1, how: v.how, warn: v.warn }
        : { page: v.page, how: v.how, warn: 'Rückseite nicht als eigene Seite eingestellt – Vorderseite verlinkt' };
    } else {
      const vs = r.anchors.filter((a) => a.side === 'V');
      if (!vs.length) return { page: null, err: 'Für diesen Aktenteil fehlt „Blatt auf erster Seite“' };
      let below = null, above = null;
      for (const a of vs) {
        if (a.blatt <= blatt && (!below || a.blatt > below.blatt || (a.blatt === below.blatt && a.prio > below.prio))) below = a;
        if (a.blatt > blatt && (!above || a.blatt < above.blatt)) above = a;
      }
      const page = below ? below.page + (blatt - below.blatt) * r.ppb : above.page - (above.blatt - blatt) * r.ppb;
      out = { page, how: (below || above).src + ' + gezählt' };
      if (below && above && page >= above.page) out.warn = `Zählung unklar: Blatt ${above.blatt} liegt schon auf Seite ${above.page}`;
    }
    if (out.page < 1 || out.page > state.numPages) return { page: null, err: `ergibt Seite ${out.page} – existiert nicht` };
    if (out.page < r.from || out.page > r.to) out.warn = `Seite ${out.page} liegt außerhalb des Aktenteils (S. ${r.from}–${r.to})`;
    return out;
  }
  function suggestFromStamps() {
    if (!state.analyzed) { setStatus('#partsStatus', 'Die Seitenanalyse läuft noch – bitte kurz warten.', 'warn'); return; }
    const notes = [];
    for (const p of state.parts) {
      const from = int(p.from) || 1, to = int(p.to) || state.numPages;
      const st = stampsInRange(from, to).filter((s) => s.side === 'V');
      if (st.length < 2) { notes.push(`${esc(p.label)}: keine Stempel erkannt`); continue; }
      // Seiten pro Blatt: häufigster Abstand
      const diffs = {};
      for (let i = 1; i < st.length; i++) {
        const db = st[i].blatt - st[i - 1].blatt, dp = st[i].page - st[i - 1].page;
        if (db > 0 && dp % db === 0) { const k = dp / db; diffs[k] = (diffs[k] || 0) + 1; }
      }
      const ppb = (+Object.keys(diffs).sort((a, b) => diffs[b] - diffs[a])[0]) === 2 ? 2 : 1;
      const s0 = st[0];
      const first = s0.blatt - Math.floor((s0.page - from) / ppb);
      if (first < 0) { notes.push(`${esc(p.label)}: Stempel passen nicht zum Seitenbereich – bitte von Hand prüfen`); continue; }
      p.backs = ppb === 2;
      p.first = first;
      notes.push(`${esc(p.label)}: Blatt ${p.first} auf S. ${from}${ppb === 2 ? ', Rückseiten mitgescannt' : ''} (${st.length} Stempel)`);
    }
    renderParts();
    setStatus('#partsStatus', 'Vorschlag aus erkannten Blattnummern: ' + notes.join(' · '), 'ok');
    saveConfigToStorage();
  }

  function renderParts() {
    const tb = $('#partsBody');
    tb.innerHTML = state.parts.map((p, i) => {
      const from = int(p.from) || 1, to = int(p.to) || state.numPages;
      const n = state.analyzed ? stampsInRange(from, to).length : '…';
      return `<tr data-i="${i}">
        <td><input data-f="label" value="${esc(p.label)}" placeholder="z. B. LA" title="${esc(p.title || '')}" class="w-label"></td>
        <td><input data-f="from" type="number" min="1" value="${esc(p.from)}" class="w-num"></td>
        <td><input data-f="to" type="number" min="1" value="${esc(p.to)}" class="w-num"></td>
        <td><input data-f="first" type="number" value="${esc(p.first)}" class="w-num"></td>
        <td class="c"><input data-f="backs" type="checkbox" ${p.backs ? 'checked' : ''}></td>
        <td><input data-f="corr" value="${esc(p.corr)}" placeholder="z. B. 26=31, 40=46" class="w-corr"></td>
        <td class="c muted">${n}</td>
        <td><button data-act="del" class="ghost" title="Zeile löschen">✕</button></td></tr>`;
    }).join('');
    const sel = $('#defaultPart');
    sel.innerHTML = `<option value="">– keiner (nur Verweise mit Kürzel) –</option>` +
      state.parts.map((p) => `<option ${p.label === state.defaultPart ? 'selected' : ''}>${esc(p.label)}</option>`).join('');
    const tsel = $('#testPart');
    const cur = tsel.value;
    tsel.innerHTML = state.parts.map((p) => `<option>${esc(p.label)}</option>`).join('');
    if (state.parts.some((p) => p.label === cur)) tsel.value = cur;
    $('#useStamps').checked = state.useStamps;
    $('#stampRegion').value = state.stampRegion;
    $('#prefixPattern').value = state.prefixPattern;
    updateStampOcrInfo();
    $('#outlineInfo').textContent = state.outline.length
      ? `Lesezeichen in der PDF: ${state.outline.map((o) => `${o.title} (S. ${o.page})`).join(' · ')}`
      : 'Die PDF enthält keine Lesezeichen (typisch nach „Drucken als PDF“) – Seitenbereiche von Hand eintragen oder nach dem Erkennen der Blattnummern „Aktenteile aus Blattnummern vorschlagen“ nutzen.';
  }

  async function runTester() {
    if (!state.pdf) return;
    buildResolvers();
    const label = $('#testPart').value, blatt = int($('#testBlatt').value);
    const side = $('#testBack').checked ? 'R' : 'V';
    const r = state.resolvers.get(normKey(label));
    if (!r || blatt === null) { $('#testOut').textContent = ''; return; }
    const res = resolveBlatt(r, blatt, side);
    if (!res.page) { $('#testOut').innerHTML = `<span class="err">${esc(res.err)}</span>`; clearCanvas('#testCanvas'); return; }
    const st = pickStamp(state.pages[res.page]);
    $('#testOut').innerHTML = `→ <b>PDF-Seite ${res.page}</b> <span class="muted">(${esc(res.how)}${st ? `; auf der Seite erkannte Blattnummer: ${st.n}${st.side === 'R' ? 'R' : ''}` : ''})</span>` +
      (res.warn ? `<br><span class="warn">${esc(res.warn)}</span>` : '');
    await renderPage(res.page, $('#testCanvas'), 340);
  }

  // ---------- Seitenvorschau ----------
  const renderTasks = new WeakMap();
  async function renderPage(pageNum, canvas, width, highlight, areas) {
    const old = renderTasks.get(canvas);
    if (old) { try { old.cancel(); } catch (_) { /* egal */ } }
    try {
      const page = await state.pdf.getPage(pageNum);
      const base = page.getViewport({ scale: 1 });
      const dpr = window.devicePixelRatio || 1;
      const vp = page.getViewport({ scale: (width / base.width) * dpr });
      canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
      canvas.style.width = width + 'px';
      const ctx = canvas.getContext('2d');
      const task = page.render({ canvasContext: ctx, viewport: vp });
      renderTasks.set(canvas, task);
      await task.promise;
      // per OCR gelesene Bereiche (Fußnoten/Rand) gestrichelt einrahmen
      for (const a of areas || []) {
        const [x1, y1, x2, y2] = vp.convertToViewportRectangle(a.rect);
        ctx.save();
        ctx.setLineDash([6 * dpr, 4 * dpr]); ctx.lineWidth = 1.5 * dpr;
        ctx.strokeStyle = a.kind === 'rand' ? 'rgba(130,60,200,.9)' : 'rgba(29,95,209,.9)';
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        ctx.fillStyle = ctx.strokeStyle; ctx.font = `${11 * dpr}px sans-serif`;
        ctx.fillText(a.kind === 'rand' ? 'OCR Rand' : 'OCR Fußnoten', Math.min(x1, x2) + 3 * dpr, Math.min(y1, y2) - 3 * dpr);
        ctx.restore();
      }
      if (highlight) {
        const [x1, y1, x2, y2] = vp.convertToViewportRectangle(highlight);
        ctx.fillStyle = 'rgba(255,200,0,.35)'; ctx.strokeStyle = 'rgba(220,120,0,.9)'; ctx.lineWidth = 2 * dpr;
        const r = [Math.min(x1, x2) - 2, Math.min(y1, y2) - 2, Math.abs(x2 - x1) + 4, Math.abs(y2 - y1) + 4];
        ctx.fillRect(...r); ctx.strokeRect(...r);
      }
    } catch (e) {
      if (e && e.name === 'RenderingCancelledException') return;
      console.warn(e);
    }
  }
  function clearCanvas(sel) { const c = $(sel); c.width = 0; c.height = 0; }

  // ---------- 3. Verweise finden ----------
  /** Text einer Seite als durchgehende Zeichenkette mit Zeichen→Position-Zuordnung */
  async function pageStream(pageNum) {
    const page = await state.pdf.getPage(pageNum);
    const tc = await readText(page);
    const items = tc.quality === 'ok' ? tc.items : [];
    let text = '';
    const mi = [], mo = [];
    const push = (ch, k, o) => { text += ch; mi.push(k); mo.push(o); };
    let prev = null;
    for (let k = 0; k < items.length; k++) {
      const it = items[k];
      if (prev) {
        const fs = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
        const dy = Math.abs(it.transform[5] - prev.transform[5]);
        const last = text[text.length - 1];
        if (prev.hasEOL || dy > fs * 0.6) { if (last !== '\n') push('\n', -1, 0); }
        else if (it.str && !/\s$/.test(text) && !/^\s/.test(it.str)) {
          const gap = it.transform[4] - (prev.transform[4] + prev.width);
          if (gap > fs * 0.12) push(' ', -1, 0);
        }
      }
      for (let c = 0; c < it.str.length; c++) push(it.str[c], k, c);
      if (it.str || it.hasEOL) prev = it;
    }
    page.cleanup();
    return { text, mi, mo, items, quality: tc.quality };
  }
  function rectFor(stream, a, b) {
    let r = null;
    const addPt = (x, y) => {
      if (!r) r = [x, y, x, y];
      else { r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); }
    };
    for (let i = a; i < b; i++) {
      const k = stream.mi[i];
      if (k < 0) continue;
      const it = stream.items[k];
      if (it.px) { // OCR-Wort: Pixelbox anteilig zerschneiden, dann in PDF-Koordinaten umrechnen
        const [l, t, rr, bb] = it.px, len = it.str.length || 1, wpx = rr - l;
        const x0 = l + wpx * (stream.mo[i] / len), x1 = l + wpx * ((stream.mo[i] + 1) / len);
        for (const [x, y] of [[x0, t], [x1, bb]]) addPt(...stream.vp.convertToPdfPoint(x, y));
        continue;
      }
      const t = it.transform, len = it.str.length || 1;
      const sx = Math.hypot(t[0], t[1]) || 1;
      const ux = t[0] / sx, uy = t[1] / sx;               // Richtung der Grundlinie
      const fs = Math.hypot(t[2], t[3]) || it.height || 10; // Schriftgröße
      const vx = t[2] / fs, vy = t[3] / fs;               // „nach oben“
      const w0 = it.width * (stream.mo[i] / len), w1 = it.width * ((stream.mo[i] + 1) / len);
      const pts = [];
      for (const w of [w0, w1]) for (const h of [-0.22 * fs, 0.85 * fs]) pts.push([t[4] + ux * w + vx * h, t[5] + uy * w + vy * h]);
      for (const [x, y] of pts) addPt(x, y);
    }
    return r && [r[0] - 0.5, r[1] - 0.5, r[2] + 0.5, r[3] + 0.5];
  }

  function parseRefs(stream, pageNum, defaultKey) {
    const text = stream.text;
    const out = [];
    const blRe = new RegExp(`(?<![${LETTER}])(?:Bll?\\.|Blatt|Bl(?=\\s*\\d))\\s*`, 'gu');
    const prefRe = new RegExp(`(${prefixChainSrc(!!stream.ocr)})[\\s,:]*$`, 'u');
    // sieht aus wie ein (nicht erkanntes) Kürzel direkt vor „Bl.“: römische Zahl oder GROSSBUCHSTABEN-Abkürzung
    const unknownPrefRe = new RegExp(`(?:^|[^${LETTER}])((?:[A-Za-zÄÖÜäöü]+\\.?\\s*)?(?:[IVX]{1,5}|[A-ZÄÖÜ]{2,4}\\.?(?:\\s*\\d{1,3})?))[\\s,:]*$`, 'u');
    const NUM = /(\d{1,5})(?:\s?(Rs\.?|R(?![\wÄÖÜäöüß])|r(?![\wÄÖÜäöüß])|v(?![.\wÄÖÜäöüß])))?/y;
    const RANGE = /\s*[-–—]\s*(?=\d)/y;
    const FF = /\s*ff?\.?(?![\wÄÖÜäöüß])/y;
    const SEP = /\s*(?:,|;|\bund\b|\bu\.|\/|&)\s*(?=\d)/y;
    const CARRY = /^[\s,;]*(?:und|sowie|u\.|bzw\.)?[\s,;]*$/;
    let lastEnd = -1, lastPrefix = null, m;
    while ((m = blRe.exec(text))) {
      const blStart = m.index;
      let pos = blRe.lastIndex;
      // Kürzel direkt davor?
      const look = text.slice(Math.max(0, blStart - 50), blStart);
      const pm = look.match(prefRe);
      let prefixLabel, prefixKey, how, unknownPrefix = null;
      if (pm) {
        prefixLabel = pm[1].replace(/\s+/g, ' ').trim();
        if (stream.ocr) prefixLabel = prefixLabel.replace(/(?<![A-Za-zÄÖÜäöü])B(?:[ao]?d|a)\.?(?=\s*(?:[IVX]+|\d+)(?![A-Za-z]))/g, 'Bd.');
        prefixKey = normKey(prefixLabel); how = 'Kürzel';
      }
      else if (lastPrefix && lastEnd >= 0 && CARRY.test(text.slice(lastEnd, blStart))) {
        ({ prefixLabel, prefixKey } = lastPrefix); how = lastPrefix.how === 'Standard' ? 'Standard' : 'Kürzel davor';
      } else {
        prefixLabel = state.defaultPart || ''; prefixKey = defaultKey; how = 'Standard';
        const um = look.match(unknownPrefRe);
        if (um) unknownPrefix = um[1].trim();
      }
      let any = false;
      for (;;) {
        NUM.lastIndex = pos;
        const nm = NUM.exec(text);
        if (!nm) break;
        any = true;
        const numStart = pos, numEnd = NUM.lastIndex;
        out.push({ page: pageNum, start: numStart, end: numEnd, blatt: +nm[1], side: sideOf(nm[2] === 'r' ? '' : nm[2]),
          prefixLabel, prefixKey, how, unknownPrefix, rect: rectFor(stream, numStart, numEnd),
          ocr: !!stream.ocr, conf: stream.ocr ? ocrConf(stream, numStart, numEnd) : null });
        pos = numEnd;
        RANGE.lastIndex = pos;
        if (RANGE.exec(text)) { pos = RANGE.lastIndex; continue; }
        FF.lastIndex = pos;
        if (FF.exec(text)) pos = FF.lastIndex;
        SEP.lastIndex = pos;
        if (SEP.exec(text)) { pos = SEP.lastIndex; continue; }
        break;
      }
      if (any) { lastEnd = pos; lastPrefix = { prefixLabel, prefixKey, how }; blRe.lastIndex = pos; }
    }
    for (const r of out) {
      const a = Math.max(0, r.start - 45), b = Math.min(text.length, r.end + 25);
      r.ctxHtml = (a > 0 ? '…' : '') + esc(text.slice(a, r.start)).replace(/\n/g, ' ') +
        `<mark>${esc(text.slice(r.start, r.end))}</mark>` + esc(text.slice(r.end, b)).replace(/\n/g, ' ') + (b < text.length ? '…' : '');
    }
    return out;
  }

  // ---------- OCR: Texterkennung für gescannte Seiten (Tesseract, lokal) ----------
  const OCR_DPI = 300, OCR_MIN_CONF = 80;
  // Schlussdokument: 400 dpi – kleine Fußnotenschrift (Text als Kurven, z. B. „Print 2 PDF“) wird so zuverlässiger gelesen.
  // Gescannte Seiten nicht über ihre eigene Auflösung hinaus hochrechnen (das verschlechtert die Erkennung): 300–400 dpi
  const OCR_DPI_TEXT = 400;
  async function textOcrDpi(p) {
    try {
      const page = await state.pdf.getPage(p);
      const ops = await page.getOperatorList({ intent: 'print' });
      const OPS = pdfjsLib.OPS;
      let maxW = 0;
      ops.fnArray.forEach((fn, i) => {
        if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
          const a = ops.argsArray[i];
          const w = fn === OPS.paintImageXObject ? a[1] : a[0] && a[0].width;
          if (w > maxW) maxW = w;
        }
      });
      if (maxW < 600) return OCR_DPI_TEXT; // keine (große) Rastergrafik: Vektor-/Kurvenseite
      const native = maxW / (page.view[2] - page.view[0]) * 72;
      return Math.round(Math.max(OCR_DPI, Math.min(OCR_DPI_TEXT, native)));
    } catch (_) { return OCR_DPI; }
  }
  const ocr = { workers: [], ready: null, seq: 0, pending: new Map(), waiters: [], cancel: false, jobs: new Map() };
  const prefetch = { gen: 0, pages: [], total: 0, done: 0 };
  const ocrAvailable = () => !!window.__OCR_CORE_SRC__ && typeof WebAssembly === 'object' && typeof DecompressionStream === 'function';
  function b64ToBytes(b64) {
    const s = atob(b64), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function ocrCall(w, msg, transfer = []) {
    const id = ++ocr.seq;
    return new Promise((resolve, reject) => {
      ocr.pending.set(id, { resolve, reject, w });
      w.postMessage({ ...msg, id }, transfer);
    });
  }
  function stopOcrWorkers() {
    for (const w of ocr.workers) w.terminate();
    for (const p of ocr.pending.values()) p.reject(new Error('OCR beendet'));
    ocr.workers = []; ocr.pending.clear(); ocr.ready = null;
    for (const x of ocr.waiters.splice(0)) x.r(); // Wartende merken selbst, dass kein Worker mehr da ist
    ocr.jobs.clear();
    prefetch.pages = []; prefetch.total = 0;
    renderPrefetch();
  }
  function startOcr() {
    if (ocr.ready) return ocr.ready;
    const n = ocrWorkerCount();
    const url = URL.createObjectURL(new Blob([window.__OCR_CORE_SRC__, '\n', window.__OCR_WORKER_SRC__], { type: 'text/javascript' }));
    const lang = b64ToBytes(window.__OCR_LANG_B64__);
    const inits = [];
    for (let i = 0; i < n; i++) {
      const w = new Worker(url);
      w.busy = false;
      w.onmessage = (e) => {
        const p = ocr.pending.get(e.data.id);
        if (!p) return;
        ocr.pending.delete(e.data.id);
        if (e.data.ok) p.resolve(e.data); else p.reject(new Error(e.data.error));
      };
      w.onerror = (e) => {
        e.preventDefault();
        for (const [id, p] of ocr.pending) if (p.w === w) { ocr.pending.delete(id); p.reject(new Error(e.message || 'OCR-Worker abgestürzt')); }
      };
      ocr.workers.push(w);
      inits.push(ocrCall(w, { type: 'init', lang: lang.slice() }));
    }
    ocr.ready = Promise.all(inits).catch((err) => { stopOcrWorkers(); throw err; });
    ocr.ready.then(() => ocrCalibrate(), () => {});
    return ocr.ready;
  }
  // ---------- Geschwindigkeitstest: erkennt gebremste Browser (z. B. Edge „Sicherheit im Web verbessern“) ----------
  const speed = { js: null, ocr: null, slowJs: false, slowOcr: false };
  const SLOW_JS_MS = 60, SLOW_OCR_MS = 1500; // normal ca. 5–20 ms bzw. 100–300 ms; ohne JIT ca. 190 ms bzw. mehrere Sekunden
  function jsBench() {
    const a = new Uint8Array(1 << 16);
    for (let i = 0; i < a.length; i++) a[i] = (i * 31) & 255;
    let best = Infinity, sum = 0;
    for (let r = 0; r < 3; r++) {
      const t0 = performance.now();
      for (let k = 0; k < 120; k++) for (let i = 0; i < a.length; i++) sum += a[i] < 128 ? 1 : 0;
      best = Math.min(best, performance.now() - t0);
      if (best > 600) break; // sehr langsam: nicht weiter messen
    }
    speed.js = Math.round(best); speed.sink = sum; // sum verhindert, dass die Schleife wegoptimiert wird
    speed.slowJs = speed.js > SLOW_JS_MS;
    renderSlowWarn();
  }
  async function ocrCalibrate() {
    if (speed.ocr !== null || speed.calibrating) return;
    speed.calibrating = true;
    try {
      const c = document.createElement('canvas');
      c.width = 1000; c.height = 80;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#000'; g.font = '40px Arial, Helvetica, sans-serif'; g.textBaseline = 'middle';
      g.fillText('LA Bl. 123; FA Bl. 4R; SH 1 Bl. 2', 20, 40);
      const img = g.getImageData(0, 0, c.width, c.height);
      const res = await withWorker((w) => ocrCall(w, { type: 'ocr', rgba: img.data.buffer, w: c.width, h: c.height, dpi: 300, psm: 7 }, [img.data.buffer]));
      speed.ocr = res.ms;
      speed.slowOcr = speed.ocr > SLOW_OCR_MS;
    } catch (_) { /* egal – nur Hinweis */ } finally { speed.calibrating = false; }
    renderSlowWarn();
    renderDiag();
  }
  function speedText() {
    return `JavaScript-Test ${speed.js ?? '–'} ms (normal unter ${SLOW_JS_MS}), OCR-Test ${speed.ocr === null ? 'noch nicht gemessen' : speed.ocr + ' ms'} (normal unter ${SLOW_OCR_MS})` +
      (speed.slowJs || speed.slowOcr ? ' → STARK GEBREMST' : speed.ocr !== null ? ' → normal' : '');
  }
  function renderSlowWarn() {
    const el = $('#slowWarn');
    if (!el) return;
    const slow = speed.slowJs || speed.slowOcr || window.__forceSlow;
    el.hidden = !slow;
    if (!slow) return;
    const edge = /Edg\//.test(navigator.userAgent);
    el.innerHTML = '<b>Der Browser rechnet hier stark gebremst</b> – die Texterkennung dauert dadurch etwa 10- bis 60-mal länger als nötig.' +
      (edge ? ' Ursache ist sehr wahrscheinlich die Edge-Einstellung <b>„Sicherheit im Web verbessern“</b>: Sie schaltet die schnelle Ausführung ' +
        'von JavaScript und WebAssembly ab – bei dieser lokalen Datei auch dann, wenn sie unter „Ausnahmen“ eingetragen ist.' +
        '<ol><li><b>Empfohlen:</b> den Blatt-Verlinker in <b>Firefox</b> öffnen (Datei per Rechtsklick → „Öffnen mit“ → Firefox). Dort läuft die Texterkennung in voller Geschwindigkeit.</li>' +
        '<li>Oder in Edge: Menü <b>…</b> → <b>Einstellungen</b> → <b>Datenschutz, Suche und Dienste</b> → <b>„Sicherheit im Web verbessern“</b> ausschalten, ' +
        'diese Seite neu laden (F5) und danach die Einstellung wieder einschalten.</li></ol>' +
        'Der Blatt-Verlinker bleibt in jedem Fall offline – er hat keinen Netzzugang.'
        : ' Mögliche Ursachen: ein Sicherheits- oder Energiesparmodus des Browsers oder des Rechners. Ein anderer Browser (z. B. Firefox) ist meist deutlich schneller.') +
      `<div class="muted small">Messung: ${speedText()}</div>`;
  }

  /** freien Worker belegen; prio 0 = sofort gebraucht, 1 = Vorab-Erkennung im Hintergrund */
  async function withWorker(fn, prio = 0) {
    let w;
    while (!(w = ocr.workers.find((x) => !x.busy))) {
      if (!ocr.workers.length) throw new Error('OCR beendet');
      await new Promise((r) => {
        const i = ocr.waiters.findIndex((x) => x.prio > prio);
        ocr.waiters.splice(i < 0 ? ocr.waiters.length : i, 0, { r, prio });
      });
    }
    w.busy = true;
    try { return await fn(w); } finally { w.busy = false; const x = ocr.waiters.shift(); if (x) x.r(); }
  }
  /** Ausschnitt einer Seite (Bruchteile 0..1 der Seite) für die OCR rendern – nur dieser Teil wird gerastert */
  async function renderRegion(pageNum, box, dpi = OCR_DPI) {
    const t0 = performance.now();
    const page = await state.pdf.getPage(pageNum);
    let scale = dpi / 72;
    let full = page.getViewport({ scale });
    const area = full.width * full.height * (box[2] - box[0]) * (box[3] - box[1]);
    const maxPx = 36e6; // Speicher schonen bei Übergrößen
    if (area > maxPx) { scale *= Math.sqrt(maxPx / area); full = page.getViewport({ scale }); }
    const x0 = Math.floor(full.width * box[0]), y0 = Math.floor(full.height * box[1]);
    const w = Math.max(1, Math.ceil(full.width * (box[2] - box[0]))), h = Math.max(1, Math.ceil(full.height * (box[3] - box[1])));
    const vp = page.getViewport({ scale, offsetX: -x0, offsetY: -y0 });
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    // intent 'print': pdf.js zeichnet dann ohne requestAnimationFrame – sonst bleibt die OCR stehen,
    // sobald Chrome/Edge im Hintergrund liegt oder das Fenster verdeckt ist
    await page.render({ canvasContext: ctx, viewport: vp, intent: 'print' }).promise;
    const img = ctx.getImageData(0, 0, w, h);
    canvas.width = canvas.height = 0;
    page.cleanup();
    return { rgba: img.data.buffer, w, h, x0, y0, W: full.width, H: full.height, vp, scale, dpi: Math.round(72 * scale), ms: performance.now() - t0 };
  }
  // foot = Fußnotenbereich wird im Worker automatisch gesucht (Rückfall: ganze Seite)
  // full = „Seite vollständig lesen“: höhere Auflösung und zusätzlich „verstreuter Text“ (findet kleine, abgesetzte Zeilen)
  const OCR_BOX = { foot: [0, 0, 1, 1], page: [0, 0, 1, 1], bottom: [0, 0.5, 1, 1], full: [0, 0, 1, 1] };
  const OCR_AREAS = ['foot', 'page', 'bottom'];
  // Schlüssel im Zwischenspeicher; „foot2“: seit Fußnoten *und* Randverweise gelesen werden (ältere Einträge ohne Rand nicht verwenden)
  // „page2“: seit auch bei der ganzen Seite der Fußnotenbereich (für Vorschau/Diagnose) mitgespeichert wird
  // „…3“: seit Fußnoten- und Randbereich zusätzlich im Modus „verstreuter Text“ gelesen werden (ältere Einträge neu lesen)
  const OCR_KEYS = { foot: 'foot3', page: 'page3', bottom: 'bottom2', full: 'full' };
  const ocrKey = (p, region = state.ocrRegion) => `page:${p}:${OCR_KEYS[region] || region}`;

  // ---------- dauerhafter OCR-Zwischenspeicher (IndexedDB, bleibt auf diesem Rechner) ----------
  const idb = { db: null, ok: null };
  function idbOpen() {
    if (idb.ok === false) return Promise.resolve(null);
    if (idb.db) return Promise.resolve(idb.db);
    return new Promise((res) => {
      try {
        const rq = indexedDB.open('blatt-verlinker', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('ocr');
        rq.onsuccess = () => { idb.db = rq.result; idb.ok = true; res(idb.db); };
        rq.onerror = () => { idb.ok = false; res(null); };
        rq.onblocked = () => { idb.ok = false; res(null); };
      } catch (_) { idb.ok = false; res(null); }
    });
  }
  const fileKey = () => `${state.file.name}|${state.file.size}|${state.file.lastModified}`;
  async function cacheGet(key) {
    const db = await idbOpen();
    if (!db) return undefined;
    return new Promise((res) => {
      try { const rq = db.transaction('ocr').objectStore('ocr').get(fileKey() + '|' + key); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(undefined); }
      catch (_) { res(undefined); }
    });
  }
  async function cachePut(key, val) {
    const db = await idbOpen();
    if (!db) return;
    try { db.transaction('ocr', 'readwrite').objectStore('ocr').put(val, fileKey() + '|' + key); } catch (_) { /* egal */ }
  }
  async function cacheClear() {
    state.ocrCache = new Map();
    const db = await idbOpen();
    if (db) { try { db.transaction('ocr', 'readwrite').objectStore('ocr').clear(); } catch (_) { /* egal */ } }
  }

  /** typische OCR-Verwechsler korrigieren – immer gleich lang, damit Positionen stimmen */
  function fixOcrWords(words) {
    for (let i = 0; i < words.length; i++) {
      let s = words[i].str;
      const prev = i > 0 ? words[i - 1].str : '';
      s = s.replace(/^B[I1|](?=\.|$)/, 'Bl').replace(/B[I1|]\./g, 'Bl.');     // „BI.“ → „Bl.“ (auch „LABI.“)
      // weitere Lesefehler von „Bl.“ vor einer Zahl: „BL.“, „Bi.“, „8l.“, „81.“, „Bl,“, „Bl:“ (gleich lang, damit Positionen stimmen)
      const next = i + 1 < words.length ? words[i + 1].str : '';
      // („81.“ bleibt eine Zahl – könnte das Ende einer Aufzählung sein)
      const BL = /^(?:B[lLiI1|]|8[lLiI|])/;
      if (BL.test(s) && /^..[.,:]$/.test(s) && /^\d/.test(next)) s = 'Bl.';
      else if (/^(?:B[lLiI1|]|8[lLiI|])$/.test(s) && /^\d/.test(next)) s = 'Bl';                  // „BL 387“, „Bi 387“ (ohne Punkt)
      else if (/^(?:(?:B[lLiI|]|8[lLiI|])[.,:]?|B1[.,:])\d/.test(s)) s = s.replace(BL, 'Bl').replace(/^Bl[,:]/, 'Bl.'); // „B12“ bleibt
      // an ein Wort geklebt: „Leitakte,BL.387“, „(Bi.12“, „LA;8l 5“ → „…Bl.“ (gleich lang)
      s = s.replace(/([^A-Za-zÄÖÜäöüß0-9])(?:(?:B[lLiI|]|8[lLiI|])([.,:]?)|B1([.,:]))(?=\d)/g, (_, a, b, c) => a + 'Bl' + (b || c ? '.' : ''));
      if (/^\d/.test(next)) s = s.replace(/([^A-Za-zÄÖÜäöüß0-9])(?:B[lLiI1|]|8[lLiI|])([.,:]?)$/, (_, a, b) => a + 'Bl' + (b ? '.' : ''));
      // „Bd. Il“ / „Bad. I!“ → „Bd. II“ (Bandnummer in römischen Ziffern)
      if (/^(?:B[ao]?d\.?|Ba\.|SB|Band)$/.test(prev) && /^[Il1|!]{1,4}[.,;:]?$/.test(s) && /[l|!]/.test(s)) s = s.replace(/[Il1|!]/g, 'I');
      s = s.replace(/^[\dOoIl|]+/, (m) => (/\d/.test(m) ? m.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1') : m)); // „1O“ → „10“
      words[i].str = s;
    }
  }
  function ocrStream(tsv, y0, vp) {
    const words = [];
    for (const line of tsv.split('\n')) {
      const c = line.split('\t');
      if (c.length < 12 || c[0] !== '5') continue; // Ebene 5 = Wort
      const str = c.slice(11).join(' ').trim();
      if (!str) continue;
      words.push({ key: `${c[2]}.${c[3]}.${c[4]}`, l: +c[6], t: +c[7] + y0, w: +c[8], h: +c[9], conf: +c[10], str });
    }
    fixOcrWords(words);
    // an „Bl.“ geklebte Kürzel trennen: „LABl.“ / „LA’Bl.12“ → „LA“ + „Bl.12“ (Box anteilig teilen)
    for (let i = 0; i < words.length; i++) {
      const wd = words[i];
      const m = wd.str.match(/^(.*?[A-Za-zÄÖÜäöü0-9])[’'`´‚,;]?(Bl(?:\.|(?=\d)|$).*)$/);
      if (!m || (m[2] === 'Bl' && !/^\d/.test(words[i + 1] ? words[i + 1].str : ''))) continue;
      const L = wd.str.length, a = m[1].length, b = L - m[2].length;
      const xa = wd.l + wd.w * (a / L), xb = wd.l + wd.w * (b / L);
      words.splice(i, 1,
        { ...wd, str: m[1], w: xa - wd.l },
        { ...wd, str: m[2], l: xb, w: wd.l + wd.w - xb });
      i++;
    }
    let text = '';
    const mi = [], mo = [], items = [];
    let prevKey = null;
    for (const wd of words) {
      if (prevKey !== null) { text += wd.key === prevKey ? ' ' : '\n'; mi.push(-1); mo.push(0); }
      const k = items.length;
      items.push({ str: wd.str, px: [wd.l, wd.t, wd.l + wd.w, wd.t + wd.h], conf: wd.conf });
      for (let i = 0; i < wd.str.length; i++) { text += wd.str[i]; mi.push(k); mo.push(i); }
      prevKey = wd.key;
    }
    return { text, mi, mo, items, vp, ocr: true };
  }
  /** dieselbe Stelle aus beiden OCR-Durchgängen (Layout + „verstreuter Text“) nur einmal */
  function dedupeRefs(list) {
    const out = [];
    for (const f of list) {
      if (!out.some((r) => r.blatt === f.blatt && r.side === f.side && r.rect && f.rect &&
        Math.abs(r.rect[0] - f.rect[0]) < 4 && Math.abs(r.rect[1] - f.rect[1]) < 4)) out.push(f);
    }
    return out;
  }
  /** Anzahl erkannter Wörter innerhalb der Bereiche einer Art (nur für Diagnose/Hinweise, kein Inhalt) */
  function wordsInArea(stream, kind) {
    const areas = (stream.areas || []).filter((a) => a.kind === kind);
    if (!areas.length || !stream.vp) return null;
    let n = 0;
    for (const it of stream.items) {
      const [x, y] = stream.vp.convertToPdfPoint((it.px[0] + it.px[2]) / 2, (it.px[1] + it.px[3]) / 2);
      if (areas.some((a) => x >= a.rect[0] && x <= a.rect[2] && y >= a.rect[1] && y <= a.rect[3])) n++;
    }
    return n;
  }
  function ocrConf(stream, a, b) {
    let c = 100;
    for (let i = a; i < b; i++) if (stream.mi[i] >= 0) c = Math.min(c, stream.items[stream.mi[i]].conf);
    return c;
  }
  /** OCR einer Seite (bzw. ihrer unteren Hälfte) – mit Zwischenspeicher */
  async function ocrPageStream(p, w, region = state.ocrRegion) {
    const key = ocrKey(p, region);
    if (state.ocrCache.has(key)) return state.ocrCache.get(key);
    const box = OCR_BOX[region] || OCR_BOX.page;
    const hit = await cacheGet(key);
    let stream;
    if (hit) {
      const page = await state.pdf.getPage(p);
      const vp = page.getViewport({ scale: hit.scale, offsetX: -hit.x0, offsetY: -hit.y0 });
      stream = ocrStream(hit.tsv, 0, vp);
      stream.skipped = !!hit.skipped;
      stream.areas = hit.areas || null;
      state.diag.ocr.cached++;
    } else {
      if (ocr.cancel) return null;
      const full = region === 'full';
      const img = await renderRegion(p, box, full ? OCR_DPI_TEXT : await textOcrDpi(p));
      const t1 = performance.now();
      const foot = region === 'foot';
      const res = await ocrCall(w, { type: 'ocr', rgba: img.rgba, w: img.w, h: img.h, dpi: img.dpi, psm: 3, foot, areas: region !== 'bottom', sparse: full }, [img.rgba]);
      const d = state.diag.ocr;
      Object.assign(d, { pages: d.pages + 1, renderMs: d.renderMs + img.ms, ocrMs: d.ocrMs + performance.now() - t1, workerMs: d.workerMs + (res.ms || 0) });
      d.img = `${img.w}×${img.h} px, ${img.dpi} dpi`;
      if (foot) { d.area[res.area ? res.area.how : 'ohne']++; if (res.area && res.area.rand) d.area.rand++; }
      if (foot && res.area) { d.fracSum += res.area.frac; d.fracN++; }
      if (document.hidden) d.hidden++;
      stream = ocrStream(res.tsv, 0, img.vp);
      stream.skipped = !!res.skipped;
      // gelesene Bereiche in PDF-Koordinaten (für die Vorschau)
      stream.areas = res.area && res.area.rects ? res.area.rects.map((a) => {
        const [x1, y1] = img.vp.convertToPdfPoint(a.px[0], a.px[1]), [x2, y2] = img.vp.convertToPdfPoint(a.px[2], a.px[3]);
        return { kind: a.kind, rect: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)] };
      }) : null;
      cachePut(key, { tsv: res.tsv, scale: img.scale, x0: img.x0, y0: img.y0, skipped: !!res.skipped, areas: stream.areas });
    }
    state.ocrCache.set(key, stream);
    return stream;
  }
  function etaText(done, total, t0) {
    if (!done || done >= total) return '';
    const rest = Math.round(((performance.now() - t0) / done) * (total - done) / 1000);
    return ` – noch ca. ${rest < 90 ? rest + ' s' : Math.round(rest / 60) + ' min'}`;
  }
  /** OCR einer Seite als gemeinsamer Auftrag: Vorab-Erkennung und „Verweise suchen“ teilen sich dieselbe Arbeit */
  function ocrJob(p, prio, gen) {
    const region = state.ocrRegion, key = ocrKey(p, region);
    if (state.ocrCache.has(key)) return Promise.resolve(state.ocrCache.get(key));
    let j = ocr.jobs.get(key);
    if (j) { if (!prio) j.want = true; else j.gen = gen; return j.promise; }
    j = { want: !prio, gen };
    j.promise = withWorker((w) => {
      if (!j.want && j.gen !== prefetch.gen) return null; // Vorab-Auftrag inzwischen überholt (anderer Seitenbereich)
      return ocrPageStream(p, w, region);
    }, prio).finally(() => { if (ocr.jobs.get(key) === j) ocr.jobs.delete(key); });
    ocr.jobs.set(key, j);
    return j.promise;
  }
  /** Seiten des Schlussdokuments, die per OCR gelesen werden müssen */
  function ocrTargetPages() {
    const from = int(state.target.from), to = int(state.target.to) || state.numPages;
    if (!state.analyzed || !from || from > to || to > state.numPages) return [];
    const out = [];
    for (let p = from; p <= to; p++) {
      const info = state.pages[p];
      if (state.ocrForce || !info || !info.hasText) out.push(p);
    }
    return out;
  }
  /** Vorab-Erkennung: sobald das Schlussdokument bekannt ist, liest die OCR es im Hintergrund schon mit */
  async function startPrefetch() {
    const gen = ++prefetch.gen;
    prefetch.pages = []; prefetch.total = 0; prefetch.done = 0;
    if (!state.pdf || !state.ocrOn || !ocrAvailable() || prefetch.off || window.__noPrefetch) { renderPrefetch(); return; }
    const pages = ocrTargetPages().filter((p) => !state.ocrCache.has(ocrKey(p)));
    if (!pages.length || pages.length > 120) { renderPrefetch(); return; } // sehr großer Bereich: erst auf Klick (mit Rückfrage)
    prefetch.pages = pages; prefetch.total = pages.length;
    renderPrefetch();
    try { await startOcr(); } catch (_) { return; }
    if (gen !== prefetch.gen) return;
    ocr.cancel = false;
    await Promise.all(pages.map((p) => ocrJob(p, 1, gen).then((st) => {
      if (gen !== prefetch.gen || !st) return;
      prefetch.done++; renderPrefetch();
    }, () => {})));
    if (gen === prefetch.gen) { renderPrefetch(); renderDiag(); }
  }
  function renderPrefetch() {
    const el = $('#prefetchInfo');
    if (!el) return;
    if (!prefetch.total) { el.textContent = ''; return; }
    el.textContent = prefetch.done >= prefetch.total
      ? `Texterkennung des Schlussdokuments vorab erledigt (${prefetch.total} Seiten) – „Verweise suchen“ ist sofort fertig.`
      : `Texterkennung läuft schon im Hintergrund: ${prefetch.done}/${prefetch.total} Seiten …`;
  }
  async function runOcr(pages, defaultKey, refs) {
    const result = { failed: [], empty: [], skipped: [], cancelled: false };
    setStatus('#refsStatus', 'Starte Texterkennung (OCR) …');
    await startOcr();
    ocr.cancel = false;
    $('#ocrCancel').hidden = false;
    const prog = $('#ocrProgress');
    prog.hidden = false; prog.max = pages.length; prog.value = 0;
    let done = 0;
    const t0 = performance.now();
    await Promise.all(pages.map(async (p) => {
      let stream;
      try {
        stream = await ocrJob(p, 0);
      } catch (e) { if (!ocr.cancel) { console.warn('OCR Seite', p, e); result.failed.push(p); } return; }
      if (!stream) { result.cancelled = true; return; }
      done++;
      prog.value = done;
      setStatus('#refsStatus', `Texterkennung (OCR): ${done}/${pages.length} Seiten${etaText(done, pages.length, t0)}`);
      if (stream.skipped) result.skipped.push(p);
      else if (!stream.text.trim()) result.empty.push(p);
      const found = dedupeRefs(parseRefs(stream, p, defaultKey));
      refs.push(...found);
      // Diagnose (nur Zahlen): Verweise je Bereich und „Bl.“-ähnliche Wörter, aus denen kein Verweis wurde
      const d = state.diag.ocr;
      for (const r of found) {
        const a = r.rect && (stream.areas || []).find((x) => r.rect[0] >= x.rect[0] - 2 && r.rect[2] <= x.rect[2] + 2 && r.rect[1] >= x.rect[1] - 2 && r.rect[3] <= x.rect[3] + 2);
        d.refsBy[a ? a.kind : 'seite']++;
      }
      d.readPages++;
      const fw = wordsInArea(stream, 'fuss');
      if (fw !== null) { d.footPages++; d.footWords += fw; }
      const blLike = /(?:^|[\s(])[B8][lLiI1|]\.?\s*\d/g;
      let bm;
      while ((bm = blLike.exec(stream.text))) if (!found.some((r) => r.start >= bm.index && r.start <= bm.index + 12)) d.blMissed++;
    }));
    prog.hidden = true;
    $('#ocrCancel').hidden = true;
    renderDiag();
    return result;
  }

  // ---------- Blattnummern (Stempel) per OCR lesen ----------
  const STAMP_BOXES = {
    tr: [[0.5, 0, 1, 0.22]], tl: [[0, 0, 0.5, 0.22]], br: [[0.5, 0.8, 1, 1]],
    top: [[0, 0, 1, 0.22]], any: [[0, 0, 1, 0.22], [0, 0.8, 1, 1]],
  };
  const STAMP_WORD = /^(?:Bl\.?|Blatt)?(\d{1,5})(Rs\.?|R)?[.,:;]?$/;
  const PAGE_WORD = /(?:^|\s)(?:Seite|S\.|Page|Pag\.?|Bl\.?\s*\/\s*Seite)\s*:?$/i, OF_WORD = /^(?:von|v\.|of|\/)/i;
  /** Zahl ist eine Seitenzahl („Seite 3“, „3 von 7“), wenn davor „Seite“ bzw. dahinter „von“ in derselben Zeile steht */
  function isPageNo(prev, wd, next) {
    const sameLine = (a) => a && Math.abs((a.t + a.h / 2) - (wd.t + wd.h / 2)) < wd.h * 0.8 && Math.abs(a.l + a.w - wd.l) < wd.h * 4;
    const sameLineR = (a) => a && Math.abs((a.t + a.h / 2) - (wd.t + wd.h / 2)) < wd.h * 0.8 && Math.abs(a.l - (wd.l + wd.w)) < wd.h * 4;
    return (sameLine(prev) && PAGE_WORD.test(prev.str)) || (sameLineR(next) && OF_WORD.test(next.str));
  }
  function stampOcrPages() {
    const tf = int(state.target.from), tt = int(state.target.to) || state.numPages;
    const out = [];
    for (let p = 1; p <= state.numPages; p++) {
      if (tf && p >= tf && p <= tt) continue; // Schlussdokument hat keine Blattstempel
      const info = state.pages[p];
      if (info && info.ocrStampRegion !== state.stampRegion && !pickStamp(info)) out.push(p);
    }
    return out;
  }
  async function stampCandsFor(p, w) {
    const key = `stamp2:${p}:${state.stampRegion}`; // stamp2: mit Kästen, ohne „Seite N“
    let cands = await cacheGet(key);
    if (cands) { state.diag.stamp.cached++; return cands; }
    cands = [];
    for (const box of STAMP_BOXES[state.stampRegion] || STAMP_BOXES.tr) {
      if (ocr.cancel) return null;
      const img = await renderRegion(p, box);
      const rgba = img.rgba;
      // PSM 6 (Textblock) liest auch einzelne Ziffern zuverlässig; PSM 11 (verstreuter Text) als Rückfall
      for (const psm of [6, 11]) {
      const t1 = performance.now();
      const res = await ocrCall(w, { type: 'ocr', rgba: rgba.slice(0), w: img.w, h: img.h, dpi: img.dpi, psm, boxes: psm === 6 });
      // Blattzahl im schwarzen Kasten (weiße Schrift, umgekehrt gelesen) – hat Vorrang vor allen anderen Zahlen
      for (const bt of res.boxTsv || []) {
        const bw = [];
        for (const line of bt.split('\n')) {
          const c = line.split('\t');
          const str = c.slice(11).join(' ').trim();
          if (c.length >= 12 && str) bw.push({ str, l: +c[6], t: +c[7], w: +c[8], h: +c[9], conf: +c[10] });
        }
        fixOcrWords(bw);
        for (const wd of bw) {
          const m = wd.str.match(STAMP_WORD);
          if (!m || wd.conf < 40) continue;
          cands.push({ n: +m[1], side: sideOf(m[2]), fx: (img.x0 + wd.l + wd.w / 2) / img.W, fy: (img.y0 + wd.t + wd.h / 2) / img.H, conf: Math.round(wd.conf), box: true });
          state.diag.stamp.box++;
        }
      }
      Object.assign(state.diag.stamp, { renderMs: state.diag.stamp.renderMs + (psm === 6 ? img.ms : 0), ocrMs: state.diag.stamp.ocrMs + performance.now() - t1 });
      const before = cands.length;
      const words = [];
      for (const line of res.tsv.split('\n')) {
        const c = line.split('\t');
        if (c.length < 12 || c[0] !== '5') continue;
        const str = c.slice(11).join(' ').trim();
        if (str) words.push({ str, l: +c[6], t: +c[7], w: +c[8], h: +c[9], conf: +c[10] });
      }
      fixOcrWords(words);
      for (let i = 0; i < words.length; i++) {
        const wd = words[i];
        // „Bl. 12“ als zwei Wörter → Zahl nehmen; „12“ allein ebenso
        const m = wd.str.match(STAMP_WORD);
        if (!m || wd.conf < 40) continue;
        if (isPageNo(words[i - 1], wd, words[i + 1])) continue; // „Seite 3“ / „3 von 7“: Seitenzahl des Schriftstücks, keine Blattzahl
        cands.push({ n: +m[1], side: sideOf(m[2]), fx: (img.x0 + wd.l + wd.w / 2) / img.W, fy: (img.y0 + wd.t + wd.h / 2) / img.H, conf: Math.round(wd.conf) });
      }
      if (cands.length > before) break;
      }
    }
    state.diag.stamp.pages++;
    cachePut(key, cands);
    return cands;
  }
  async function runStampOcr() {
    if (!state.analyzed) return;
    const pages = stampOcrPages();
    if (!pages.length) { setStatus('#partsStatus', 'Auf allen Aktenseiten ist bereits eine Blattnummer erkannt.', 'ok'); return; }
    $('#stampOcrBtn').disabled = true;
    try {
      setStatus('#partsStatus', 'Starte Texterkennung (OCR) für die Blattnummern …');
      await startOcr();
    } catch (e) {
      setStatus('#partsStatus', 'Texterkennung konnte nicht starten: ' + esc(e.message || e), 'err');
      $('#stampOcrBtn').disabled = false; return;
    }
    ocr.cancel = false;
    $('#stampOcrCancel').hidden = false;
    const prog = $('#stampOcrProgress');
    prog.hidden = false; prog.max = pages.length; prog.value = 0;
    let done = 0, found = 0, failed = 0;
    const t0 = performance.now();
    await Promise.all(pages.map(async (p) => {
      let cands;
      try { cands = await withWorker((w) => stampCandsFor(p, w)); } catch (e) { if (!ocr.cancel) failed++; return; }
      if (!cands) return;
      const info = state.pages[p] || (state.pages[p] = { hasText: false, cands: [] });
      info.cands = info.cands.filter((c) => c.conf === undefined).concat(cands); // alte OCR-Treffer ersetzen
      info.ocrStampRegion = state.stampRegion;
      if (pickStamp(info)) found++;
      done++;
      prog.value = done;
      if (done % 3 === 0 || done === pages.length) {
        setStatus('#partsStatus', `Blattnummern per OCR: ${done}/${pages.length} Seiten, ${found} Nummern gefunden${etaText(done, pages.length, t0)}`);
      }
    }));
    state.diag.stamp.found += found;
    prog.hidden = true;
    $('#stampOcrCancel').hidden = true;
    $('#stampOcrBtn').disabled = false;
    renderParts();
    refreshResolution();
    if (!suggestTarget()) startPrefetch();
    renderDiag();
    setStatus('#partsStatus', `Blattnummern per OCR: ${found} von ${done} Seiten erkannt` + (failed ? `, ${failed} Fehler` : '') +
      (done < pages.length ? ' (abgebrochen)' : '') +
      (state.outline.length ? '. Jetzt „Startwerte aus erkannten Blattnummern“ klicken.' : '. Jetzt „Aktenteile aus Blattnummern vorschlagen“ oder „Startwerte aus erkannten Blattnummern“ klicken.'),
      found ? 'ok' : 'warn');
  }
  function updateStampOcrInfo() {
    const btn = $('#stampOcrBtn');
    if (!state.analyzed) { btn.disabled = true; $('#stampOcrInfo').textContent = ''; return; }
    const n = stampOcrPages().length;
    btn.disabled = !n || !ocrAvailable();
    const perPage = state.diag.stamp.pages ? (state.diag.stamp.renderMs + state.diag.stamp.ocrMs) / state.diag.stamp.pages / 1000 : 0.1;
    const est = Math.ceil((n * perPage) / ocrWorkerCount() / 60);
    $('#stampOcrInfo').textContent = n ? `${n} Aktenseiten ohne erkannte Blattnummer – geschätzt ca. ${est} min (Ergebnisse werden für diese Datei gespeichert).`
      : (() => {
        const none = state.pages.filter((x) => x && x.ocrStampRegion && !pickStamp(x)).length;
        return none ? `Blattnummern-OCR erledigt – auf ${none} Seiten wurde keine Nummer gefunden (z. B. Rückseiten, Deckblätter oder unscharfe Stempel; diese werden über die Zählung zugeordnet).`
          : 'Alle Aktenseiten haben eine erkannte Blattnummer.';
      })();
    $('#stampOcrRow').classList.toggle('attention', n > state.numPages * 0.3);
  }
  /** Aktenteile anhand von Neustarts der Blattzählung vorschlagen (z. B. 240 → 1) */
  function partsFromNumbering() {
    const seq = [];
    for (let p = 1; p <= state.numPages; p++) {
      const st = pickStamp(state.pages[p]);
      if (st && st.side === 'V') seq.push({ page: p, n: st.n });
    }
    if (seq.length < 3) { setStatus('#partsStatus', 'Zu wenige Blattnummern erkannt – zuerst „Blattnummern per OCR lesen“.', 'warn'); return; }
    // Neuer Teil nur bei bestätigtem Neustart (Zählung beginnt wieder klein) oder bestätigtem großem Sprung (z. B. Bd. II ab Bl. 201).
    // Bestätigt = die nächsten Stempel setzen die neue Zählung stetig fort. Einzelne Ausreißer (Deckblatt mit eigener „1“,
    // Störzahl auf einer Anlage) und Lücken in der Zählung bleiben im selben Teil.
    const CONFIRM = 3;
    const fits = (a, b) => b.n > a.n && b.n - a.n <= (b.page - a.page) * 2 + 3;         // passt zur stetigen Zählung
    const confirmed = (i, last) => {
      let prev = seq[i], k = 0;
      for (let j = i + 1; j < seq.length && k < CONFIRM; j++) {
        if (fits(prev, seq[j])) { prev = seq[j]; k++; continue; }
        if (last && seq[j].n > last.n && seq[j].n - last.n <= (seq[j].page - last.page) * 2 + 50) return false; // alte Zählung läuft weiter
      }
      return k >= Math.min(CONFIRM, seq.length - 1 - i);
    };
    const starts = [0], isJump = [false];
    let last = seq[0];
    for (let i = 1; i < seq.length; i++) {
      const cur = seq[i], dp = cur.page - last.page;
      if (cur.n > last.n && cur.n - last.n <= dp * 2 + 50) { last = cur; continue; }  // normale Fortsetzung (auch mit Lücke)
      const restart = cur.n <= last.n, bigJump = cur.n > last.n;
      if ((restart || bigJump) && seq.length - 1 - i >= 1 && confirmed(i, last)) {
        starts.push(i); isJump.push(!restart); last = cur;
      } // sonst Ausreißer: ignorieren
    }
    const tf = int(state.target.from);
    // fortlaufende Zählung (Sprung nach oben): Teil beginnt mit dem ersten gestempelten Blatt
    const froms = starts.map((si, k) => (k === 0 ? 1 : isJump[k] ? seq[si].page : Math.max(seq[si - 1].page + 1, seq[si].page - (seq[si].n - 1))));
    const parts = starts.map((si, k) => {
      const from = froms[k];
      let to = k + 1 < froms.length ? froms[k + 1] - 1 : state.numPages;
      if (tf && to >= tf) to = tf - 1;
      const first = seq[si].n - (seq[si].page - from);
      return { label: `Teil ${k + 1}`, from, to, first: Math.max(0, first), backs: false, corr: '' };
    }).filter((x) => x.from <= x.to);
    state.parts = parts;
    state.defaultPart = parts[0] ? parts[0].label : '';
    renderParts();
    suggestFromStamps();
    if (parts.length === 1) parts[0].label = state.defaultPart = 'LA';
    if (parts.length === 1) renderParts();
    setStatus('#partsStatus', parts.length === 1
      ? 'Durchgehende Blattzählung erkannt – ein Aktenteil („LA“, Kürzel bei Bedarf ändern). Lücken und einzelne Ausreißer überbrückt die Zuordnung über die erkannten Blattnummern.'
      : `${parts.length} Aktenteile anhand der Blattzählung vorgeschlagen (die Zählung beginnt ${parts.length - 1}× neu oder springt deutlich). <b>Bitte die Kürzel eintragen</b> (z. B. LA, FA, SH 1) – „Teil 1“ usw. sind nur Platzhalter.`, 'ok');
    saveConfigToStorage();
  }

  async function findRefs() {
    if (!state.pdf) return;
    readTargetInputs();
    const tStart = performance.now();
    prefetch.off = false;
    const from = int(state.target.from), to = int(state.target.to) || state.numPages;
    if (!from || from > to || to > state.numPages) {
      setStatus('#refsStatus', 'Bitte gültige PDF-Seiten für das Schlussdokument angeben.', 'err'); return;
    }
    buildResolvers();
    const defaultKey = normKey(state.defaultPart);
    const refs = [], noText = [], ocrPages = [];
    const useOcr = state.ocrOn && ocrAvailable();
    $('#findBtn').disabled = true;
    for (let p = from; p <= to; p++) {
      setStatus('#refsStatus', `Durchsuche Seite ${p} (${p - from + 1}/${to - from + 1}) …`);
      const s = await pageStream(p);
      const hasText = s.quality === 'ok' && !!s.text.trim();
      if (useOcr && (!hasText || state.ocrForce)) { ocrPages.push(p); continue; }
      if (!hasText) noText.push(p);
      refs.push(...parseRefs(s, p, defaultKey));
      if ((p - from) % 5 === 4) await yieldToUi();
    }
    let ocrRes = null, ocrErr = null;
    const uncached = ocrPages.filter((p) => !state.ocrCache.has(ocrKey(p))).length;
    if (uncached > 40) {
      const per = state.diag.ocr.pages ? (state.diag.ocr.renderMs + state.diag.ocr.ocrMs) / state.diag.ocr.pages / 1000 : (state.ocrRegion === 'page' ? 3 : 0.6);
      const min = Math.ceil((uncached * per) / ocrWorkerCount() / 60);
      if (!window.confirm(`${uncached} Seiten (PDF-Seite ${from}–${to}) haben keinen lesbaren Text und müssen per Texterkennung gelesen werden.\n` +
        `Geschätzte Dauer: ca. ${min} min (bereits gelesene Seiten werden gespeichert).\n\n` +
        'Stimmt der Seitenbereich des Schlussdokuments?' + (state.ocrRegion === 'page' ? ' Tipp: „Bereich: nur Fußnoten“ ist etwa zwanzigmal schneller.' : '') + '\n\nJetzt starten?')) {
        $('#findBtn').disabled = false;
        setStatus('#refsStatus', 'Abgebrochen – bitte Seitenbereich prüfen.', 'warn');
        return;
      }
    }
    if (ocrPages.length) {
      try { ocrRes = await runOcr(ocrPages, defaultKey, refs); } catch (e) { ocrErr = e; noText.push(...ocrPages); console.error(e); }
    }
    $('#findBtn').disabled = false;
    refs.sort((a, b) => a.page - b.page || a.start - b.start);
    for (const r of refs) resolveRef(r);
    state.refs = refs;
    state.selectedRef = -1;
    renderRefs();
    renderFindBtn();
    const c = countRefs();
    let msg = `<b>${refs.length}</b> Verweise gefunden: ${c.ok} eindeutig, ${c.warn} zum Prüfen, ${c.err} nicht zuordenbar.`;
    if (ocrPages.length && !ocrErr) msg += `<br>${ocrPages.length} Seite(n) per Texterkennung (OCR) gelesen – OCR-Treffer sind in der Liste markiert.`;
    if (ocrErr) msg += `<br><span class="err">Texterkennung fehlgeschlagen: ${esc(ocrErr.message || ocrErr)}</span>`;
    if (ocrRes && ocrRes.cancelled) msg += '<br><span class="warn">Texterkennung abgebrochen – nicht alle Seiten wurden gelesen.</span>';
    if (ocrRes && ocrRes.failed.length) msg += `<br><span class="warn">OCR fehlgeschlagen auf Seite(n): ${ocrRes.failed.join(', ')}</span>`;
    if (ocrRes && ocrRes.empty.length) msg += `<br><span class="warn">OCR fand keinen Text auf Seite(n): ${ocrRes.empty.join(', ')}</span>`;
    if (ocrRes && ocrRes.skipped.length) {
      ocrRes.skipped.sort((a, b) => a - b);
      msg += `<br><span class="warn">Ohne erkennbare Fußnoten oder Randverweise, daher nicht gelesen: Seite(n) ${ocrRes.skipped.join(', ')}</span>` +
        ' – stehen dort Verweise im Fließtext, „Bereich: ganze Seite“ wählen und erneut suchen.';
    }
    const secs = (performance.now() - tStart) / 1000;
    state.diag.ocr.runs.push(`${to - from + 1} S./${ocrPages.length} OCR/${state.ocrRegion}: ${secs.toFixed(1)} s`);
    if (state.diag.ocr.runs.length > 5) state.diag.ocr.runs.shift();
    msg += `<br><span class="muted small">fertig in ${secs < 10 ? secs.toFixed(1) : Math.round(secs)} s` +
      (ocrPages.length && state.ocrRegion === 'foot' ? ' · OCR liest nur Fußnoten und Randverweise – für Verweise im Fließtext „Bereich: ganze Seite“ wählen' : '') + '</span>';
    renderDiag();
    if (noText.length) {
      msg += `<br><span class="warn">Seiten ohne Textebene (Verweise dort nicht erkennbar): ${noText.join(', ')}` +
        (!useOcr ? (ocrAvailable() ? ' – schalte die Texterkennung (OCR) ein.' : ' – dieser Browser unterstützt die Texterkennung nicht.') : '') + '</span>';
    }
    setStatus('#refsStatus', msg, refs.length ? 'ok' : 'warn');
    saveConfigToStorage();
  }
  /** eine einzelne Seite vollständig (ganze Seite) per OCR lesen und neue Verweise ergänzen */
  async function readFullPage() {
    const p = int($('#fullPageNo').value);
    if (!state.pdf || !p || p < 1 || p > state.numPages) { $('#fullPageInfo').textContent = 'Bitte eine gültige PDF-Seite angeben.'; return; }
    if (!ocrAvailable()) { $('#fullPageInfo').textContent = 'Texterkennung in diesem Browser nicht verfügbar.'; return; }
    $('#fullPageBtn').disabled = true;
    $('#fullPageInfo').textContent = `Lese Seite ${p} vollständig …`;
    try {
      await startOcr();
      ocr.cancel = false;
      buildResolvers();
      const stream = await withWorker((w) => ocrPageStream(p, w, 'full'));
      const found = parseRefs(stream, p, normKey(state.defaultPart));
      // schon vorhandene Verweise (gleiche Stelle auf der Seite) nicht doppelt aufnehmen – auch nicht aus beiden Durchgängen
      const near = (a, b) => a.rect && b.rect && Math.abs(a.rect[0] - b.rect[0]) < 6 && Math.abs(a.rect[1] - b.rect[1]) < 6;
      const same = (r, f) => r.page === p && r.blatt === f.blatt && r.side === f.side && near(r, f);
      const fresh = [];
      for (const f of found) if (!state.refs.some((r) => same(r, f)) && !fresh.some((r) => same(r, f))) fresh.push(f);
      for (const r of fresh) resolveRef(r);
      state.refs.push(...fresh);
      state.refs.sort((a, b) => a.page - b.page || (b.rect ? b.rect[1] : 0) - (a.rect ? a.rect[1] : 0) || a.start - b.start);
      renderRefs();
      const fw = wordsInArea(stream, 'fuss');
      $('#fullPageInfo').textContent = (fresh.length ? `Seite ${p}: ${fresh.length} weitere Verweise ergänzt.` : `Seite ${p}: keine weiteren Verweise gefunden.`) +
        (fw === null ? ' Einen Fußnotenbereich (Strich über den Fußnoten) hat die Erkennung auf dieser Seite nicht gefunden.' : ` Im Fußnotenbereich wurden ${fw} Wörter gelesen.`) +
        ' Den erkannten Text zeigt „Erkannten Text anzeigen“ unter der Vorschau.';
      state.textView = p;
      if ($('#textView').open) showPageText();
      saveConfigToStorage();
    } catch (e) {
      $('#fullPageInfo').textContent = 'Fehler: ' + (e.message || e);
    } finally { $('#fullPageBtn').disabled = false; renderDiag(); }
  }
  function resolveRef(r) {
    r.err = r.warn = null;
    // ohne eigenes Kürzel: immer der *aktuelle* Standard-Teil (auch nach Umbenennen / neuem Vorschlag der Aktenteile)
    if (r.how === 'Standard') { r.prefixLabel = state.defaultPart || ''; r.prefixKey = normKey(state.defaultPart); }
    let res = r.prefixKey ? state.resolvers.get(r.prefixKey) : null;
    let only = null;
    // nur ein Aktenteil eingerichtet (durchgehende Akte): Verweise mit anderem Kürzel gehören trotzdem dorthin
    if (!res && r.prefixKey && state.resolvers.size === 1) { res = [...state.resolvers.values()][0]; only = res.part.label; }
    if (!res) {
      r.target = null;
      r.err = r.prefixKey ? `Aktenteil „${r.prefixLabel}“ ist nicht eingerichtet` : 'Kein Kürzel und kein Standard-Aktenteil';
    } else {
      let x = resolveBlatt(res, r.blatt, r.side);
      // ohne eigenes Kürzel und außerhalb des Standard-Teils: den Teil nehmen, dessen Blattnummern die Zahl enthalten
      if (r.how !== 'Kürzel' && (x.err || (x.warn && /außerhalb/.test(x.warn)))) {
        const alt = [];
        for (const o of state.resolvers.values()) {
          if (o === res) continue;
          const bl = o.anchors.filter((a) => a.side === 'V').map((a) => a.blatt);
          if (!bl.length || r.blatt < Math.min(...bl) || r.blatt > Math.max(...bl)) continue;
          const y = resolveBlatt(o, r.blatt, r.side);
          if (y.page && !y.err && !y.warn) alt.push({ o, y });
        }
        if (alt.length === 1) x = { ...alt[0].y, warn: `ohne Kürzel – im Aktenteil „${alt[0].o.part.label}“ gefunden (Blattnummern passen dort)` };
      }
      r.target = x.page; r.how2 = x.how; r.err = x.err || null; r.warn = x.warn || null;
      if (only && !r.err) r.warn = `Kürzel „${r.prefixLabel}“ ist nicht eingerichtet – einziger Aktenteil „${only}“ verwendet` + (r.warn ? '; ' + r.warn : '');
    }
    if (!r.rect) r.err = r.err || 'Position im Text nicht bestimmbar';
    if (r.unknownPrefix && !r.err && !r.manual) {
      r.warn = `Vor „Bl.“ steht „${r.unknownPrefix}“ – kein bekanntes Kürzel, Standard-Aktenteil angenommen` + (r.warn ? '; ' + r.warn : '');
    }
    if (r.ocr && r.conf !== null && r.conf < OCR_MIN_CONF && !r.err) {
      r.warn = `per OCR gelesen, unsicher (${Math.round(r.conf)} %) – Blattnummer bitte prüfen` + (r.warn ? '; ' + r.warn : '');
    }
    if (r.manual) r.target = r.manual;
    r.status = r.manual ? 'ok' : r.err ? 'err' : r.warn ? 'warn' : 'ok';
    if (r.enabled === undefined) r.enabled = r.status !== 'err';
    if (!r.target) r.enabled = false;
  }
  function countRefs() {
    const c = { ok: 0, warn: 0, err: 0 };
    for (const r of state.refs) c[r.status]++;
    return c;
  }
  function renderRefs() {
    const tb = $('#refsBody');
    $('#refsTable').hidden = !state.refs.length;
    const rows = [];
    state.refs.forEach((r, i) => {
      if (state.filter === 'problems' && r.status === 'ok') return;
      const st = r.status === 'ok' ? '<span class="pill ok">ok</span>'
        : r.status === 'warn' ? `<span class="pill warn" title="${esc(r.warn)}">prüfen</span>`
          : `<span class="pill err" title="${esc(r.err)}">fehlt</span>`;
      rows.push(`<tr data-i="${i}" class="r-${r.status}${i === state.selectedRef ? ' sel' : ''}">
        <td class="c"><input type="checkbox" data-f="enabled" ${r.enabled ? 'checked' : ''} ${r.target ? '' : 'disabled'}></td>
        <td class="c">${r.page}</td>
        <td class="ctx">${r.ctxHtml}</td>
        <td>${esc(r.prefixLabel || '–')}<div class="muted small">${esc(r.how)}${r.ocr ? ' · <b class="ocrtag">OCR</b>' : ''}</div></td>
        <td class="c">${r.blatt}${r.side === 'R' ? 'R' : ''}</td>
        <td><input type="number" data-f="target" min="1" max="${state.numPages}" value="${r.target || ''}" class="w-num"></td>
        <td>${st}<div class="muted small">${esc(r.manual ? 'Zielseite von Hand gesetzt' : r.err || r.warn || r.how2 || '')}</div></td></tr>`);
    });
    tb.innerHTML = rows.join('');
    $('#saveBtn').disabled = !state.refs.some((r) => r.enabled && r.target);
  }
  /** erkannter Text der Fundstellen-Seite (zuletzt „vollständig gelesen“, sonst normale OCR bzw. Textebene), Verweise markiert */
  async function showPageText() {
    const p = state.textView;
    const pre = $('#textViewPre');
    if (!p || !state.pdf) { pre.textContent = ''; return; }
    let s = state.ocrCache.get(ocrKey(p, 'full')) || state.ocrCache.get(ocrKey(p));
    let src = s ? (state.ocrCache.get(ocrKey(p, 'full')) === s ? 'OCR, vollständig gelesen' : 'OCR') : 'Textebene';
    if (!s) s = await pageStream(p);
    if (!s || !s.text.trim()) { pre.textContent = `PDF-Seite ${p}: kein Text erkannt.`; return; }
    const refs = parseRefs(s, p, '').map((r) => [r.start, r.end]); // Positionen gelten nur für genau diesen Text
    let html = '', pos = 0;
    for (const [a, b] of refs) { if (a < pos) continue; html += esc(s.text.slice(pos, a)) + '<mark>' + esc(s.text.slice(a, b)) + '</mark>'; pos = b; }
    html += esc(s.text.slice(pos));
    pre.innerHTML = `<b>PDF-Seite ${p} (${src})</b>\n` + html;
  }
  async function selectRef(i) {
    state.selectedRef = i;
    document.querySelectorAll('#refsBody tr.sel').forEach((t) => t.classList.remove('sel'));
    const tr = document.querySelector(`#refsBody tr[data-i="${i}"]`);
    if (tr) tr.classList.add('sel');
    const r = state.refs[i];
    $('#previewPanel').hidden = false;
    $('#srcTitle').textContent = `Fundstelle – PDF-Seite ${r.page}`;
    const st = r.ocr ? state.ocrCache.get(ocrKey(r.page, 'full')) || state.ocrCache.get(ocrKey(r.page)) : null;
    renderPage(r.page, $('#srcCanvas'), 330, r.rect, st && st.areas);
    $('#fullPageNo').value = r.page;
    state.textView = r.page;
    if ($('#textView').open) showPageText();
    if (r.target) {
      const st = pickStamp(state.pages[r.target]);
      $('#dstTitle').textContent = `Ziel – PDF-Seite ${r.target}` + (st ? ` (erkannte Blattnummer: ${st.n}${st.side === 'R' ? 'R' : ''})` : '');
      renderPage(r.target, $('#dstCanvas'), 330);
    } else { $('#dstTitle').textContent = 'Ziel – nicht zugeordnet'; clearCanvas('#dstCanvas'); }
  }

  // ---------- 4. Speichern ----------
  async function savePdf() {
    const links = state.refs.filter((r) => r.enabled && r.target && r.rect);
    if (!links.length) return;
    $('#saveBtn').disabled = true;
    setStatus('#saveStatus', 'Erstelle verlinkte PDF … (bei großen Dateien kann das etwas dauern)');
    await new Promise((r) => setTimeout(r, 30));
    try {
      const orig = new Uint8Array(await state.file.arrayBuffer());
      const { bytes, mode } = await buildLinkedPdf(orig, links, state.underline);
      const name = state.file.name.replace(/\.pdf$/i, '') + '_verlinkt.pdf';
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = $('#downloadLink');
      if (a.href) URL.revokeObjectURL(a.href);
      a.href = url; a.download = name; a.textContent = `⬇ ${name} herunterladen (${(bytes.length / 1048576).toFixed(1)} MB)`;
      $('#resultBox').hidden = false;
      setStatus('#saveStatus', `Fertig: ${links.length} Links eingefügt (${mode}).`, 'ok');
      a.click();
    } catch (e) {
      console.error(e);
      setStatus('#saveStatus', 'Fehler beim Erstellen: ' + esc(e.message || e), 'err');
    }
    $('#saveBtn').disabled = false;
  }

  async function buildLinkedPdf(orig, links, underline) {
    const doc = await PDFDocument.load(orig, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
    const ctx = doc.context;
    const pages = doc.getPages();
    if (pages.length !== state.numPages) throw new Error(`Seitenzahl stimmt nicht überein (${pages.length} statt ${state.numPages})`);
    const tail = findTrailerInfo(orig);
    if (tail.size) ctx.largestObjectNumber = Math.max(ctx.largestObjectNumber, tail.size - 1);

    const changed = new Map(); // objectNumber -> [ref, obj]
    const mark = (ref, obj) => changed.set(ref.objectNumber + ' ' + ref.generationNumber, [ref, obj]);
    const byPage = new Map();
    for (const l of links) { if (!byPage.has(l.page)) byPage.set(l.page, []); byPage.get(l.page).push(l); }
    const ANNOTS = PDFName.of('Annots'), NM = PDFName.of('NM');
    let counter = 0;
    for (const [pageNum, list] of byPage) {
      const page = pages[pageNum - 1];
      const node = page.node;
      const raw = node.get(ANNOTS);
      let arr;
      if (raw instanceof PDFRef) { arr = ctx.lookup(raw); if (!(arr instanceof PDFArray)) { arr = ctx.obj([]); node.set(ANNOTS, arr); mark(page.ref, node); } else mark(raw, arr); }
      else if (raw instanceof PDFArray) { arr = raw; mark(page.ref, node); }
      else { arr = ctx.obj([]); node.set(ANNOTS, arr); mark(page.ref, node); }
      // frühere Links dieses Werkzeugs entfernen (falls die PDF erneut bearbeitet wird)
      for (let i = arr.size() - 1; i >= 0; i--) {
        const a = arr.lookup(i);
        const nm = a instanceof PDFDict ? a.lookup(NM) : null;
        const s = nm && (nm instanceof PDFString || nm instanceof PDFHexString) ? nm.decodeText() : '';
        if (s.startsWith(LINK_TAG)) arr.remove(i);
      }
      for (const l of list) {
        const dest = pages[l.target - 1].ref;
        const d = {
          Type: 'Annot', Subtype: 'Link', Rect: l.rect.map((v) => Math.round(v * 100) / 100), F: 4,
          Dest: [dest, 'XYZ', null, null, null], P: page.ref,
          NM: PDFString.of(`${LINK_TAG}${pageNum}-${++counter}`),
        };
        if (underline) { d.BS = { W: 0.8, S: 'U' }; d.C = [0, 0.3, 0.85]; d.Border = [0, 0, 0.8]; }
        else d.Border = [0, 0, 0];
        const ref = ctx.register(ctx.obj(d));
        arr.push(ref);
        mark(ref, ctx.lookup(ref));
      }
    }
    try {
      return { bytes: writeIncremental(orig, ctx, [...changed.values()], tail), mode: 'Original unverändert, Links angehängt' };
    } catch (e) {
      console.warn('Inkrementelles Speichern fehlgeschlagen, speichere komplett neu:', e);
      return { bytes: await doc.save({ useObjectStreams: false, updateFieldAppearances: false }), mode: 'komplett neu geschrieben' };
    }
  }

  const latin1 = (bytes, a, b) => { let s = ''; for (let i = a; i < b; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(b, i + 8192))); return s; };
  function findTrailerInfo(orig) {
    const tailStart = Math.max(0, orig.length - 4096);
    const tailStr = latin1(orig, tailStart, orig.length);
    const k = tailStr.lastIndexOf('startxref');
    if (k < 0) throw new Error('startxref nicht gefunden');
    const prev = parseInt(tailStr.slice(k + 9).trim(), 10);
    if (!Number.isFinite(prev) || prev <= 0 || prev >= orig.length) throw new Error('ungültiges startxref');
    const at = latin1(orig, prev, Math.min(orig.length, prev + 4096));
    const isTable = /^\s*xref/.test(at);
    let size = null;
    const m1 = tailStr.slice(0, k).match(/\/Size\s+(\d+)(?![\s\S]*\/Size)/);
    if (isTable && m1) size = +m1[1];
    else { const m2 = at.match(/\/Size\s+(\d+)/); if (m2) size = +m2[1]; }
    return { prev, isTable, size };
  }
  function writeIncremental(orig, ctx, objs, tail) {
    const enc = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
    const chunks = [];
    let offset = orig.length;
    const add = (b) => { chunks.push(b); offset += b.length; };
    add(enc('\n'));
    const entries = [];
    objs.sort((a, b) => a[0].objectNumber - b[0].objectNumber);
    for (const [ref, obj] of objs) {
      entries.push({ num: ref.objectNumber, gen: ref.generationNumber, off: offset });
      add(enc(`${ref.objectNumber} ${ref.generationNumber} obj\n`));
      const body = new Uint8Array(obj.sizeInBytes());
      obj.copyBytesInto(body, 0);
      add(body);
      add(enc('\nendobj\n'));
    }
    const ti = ctx.trailerInfo;
    const trailerParts = (size) => {
      let s = `/Size ${size} /Root ${ti.Root.toString()}`;
      if (ti.Info) s += ` /Info ${ti.Info.toString()}`;
      if (ti.Encrypt) s += ` /Encrypt ${ti.Encrypt.toString()}`;
      if (ti.ID) s += ` /ID ${ti.ID.toString().replace(/\s+/g, ' ')}`;
      return s + ` /Prev ${tail.prev}`;
    };
    const subsections = (list) => {
      const subs = [];
      for (const e of list) {
        const last = subs[subs.length - 1];
        if (last && last.start + last.items.length === e.num) last.items.push(e);
        else subs.push({ start: e.num, items: [e] });
      }
      return subs;
    };
    let maxNum = Math.max(ctx.largestObjectNumber, ...entries.map((e) => e.num), (tail.size || 1) - 1);
    if (tail.isTable) {
      const xrefOff = offset;
      let s = 'xref\n';
      for (const sub of subsections(entries)) {
        s += `${sub.start} ${sub.items.length}\n`;
        for (const e of sub.items) s += `${String(e.off).padStart(10, '0')} ${String(e.gen).padStart(5, '0')} n\r\n`;
      }
      s += `trailer\n<< ${trailerParts(maxNum + 1)} >>\nstartxref\n${xrefOff}\n%%EOF\n`;
      add(enc(s));
    } else {
      const num = maxNum + 1; maxNum = num;
      const xrefOff = offset;
      entries.push({ num, gen: 0, off: xrefOff });
      entries.sort((a, b) => a.num - b.num);
      const subs = subsections(entries);
      const data = new Uint8Array(entries.length * 7);
      let i = 0;
      for (const sub of subs) for (const e of sub.items) {
        data[i++] = 1;
        data[i++] = (e.off >>> 24) & 255; data[i++] = (e.off >>> 16) & 255; data[i++] = (e.off >>> 8) & 255; data[i++] = e.off & 255;
        data[i++] = (e.gen >>> 8) & 255; data[i++] = e.gen & 255;
      }
      const index = subs.map((x) => `${x.start} ${x.items.length}`).join(' ');
      add(enc(`${num} 0 obj\n<< /Type /XRef ${trailerParts(num + 1)} /W [1 4 2] /Index [${index}] /Length ${data.length} >>\nstream\n`));
      add(data);
      add(enc(`\nendstream\nendobj\nstartxref\n${xrefOff}\n%%EOF\n`));
    }
    if (offset > 0xffffffff) throw new Error('Datei zu groß für inkrementelles Speichern');
    const out = new Uint8Array(offset);
    out.set(orig, 0);
    let p = orig.length;
    for (const c of chunks) { out.set(c, p); p += c.length; }
    return out;
  }

  // ---------- Zuordnung speichern/laden ----------
  function configObj() {
    return {
      version: 1, file: state.file ? state.file.name : '',
      parts: state.parts.map(({ label, from, to, first, backs, corr }) => ({ label, from, to, first, backs, corr })),
      defaultPart: state.defaultPart, useStamps: state.useStamps, stampRegion: state.stampRegion,
      prefixPattern: state.prefixPattern, target: state.target, underline: state.underline,
      ocrOn: state.ocrOn, ocrArea: state.ocrRegion, ocrForce: state.ocrForce,
    };
  }
  function applyConfig(c) {
    if (!c || !Array.isArray(c.parts)) throw new Error('Keine gültige Zuordnungsdatei');
    state.parts = c.parts.map((p) => ({ label: p.label || '', from: p.from ?? '', to: p.to ?? '', first: p.first ?? '', backs: !!p.backs, corr: p.corr || '' }));
    state.defaultPart = c.defaultPart || '';
    state.useStamps = c.useStamps !== false;
    state.stampRegion = c.stampRegion || 'tr';
    state.prefixPattern = c.prefixPattern || DEFAULT_PREFIX;
    state.target = c.target || { from: '', to: '' };
    state.underline = c.underline !== false;
    state.ocrOn = c.ocrOn !== false;
    state.ocrRegion = OCR_AREAS.includes(c.ocrArea) ? c.ocrArea : 'foot'; // ältere Einstellungen: neuer Standard „Fußnoten“
    state.ocrForce = !!c.ocrForce;
  }
  const storageKey = () => state.file && `blatt-verlinker:${state.file.name}:${state.file.size}`;
  function saveConfigToStorage() {
    try { if (storageKey()) localStorage.setItem(storageKey(), JSON.stringify(configObj())); } catch (_) { /* z. B. privat */ }
  }
  function loadConfigFromStorage() {
    try { const s = storageKey() && localStorage.getItem(storageKey()); return s ? JSON.parse(s) : null; } catch (_) { return null; }
  }
  function downloadConfig() {
    const blob = new Blob([JSON.stringify(configObj(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (state.file ? state.file.name.replace(/\.pdf$/i, '') : 'akte') + '_zuordnung.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  function readTargetInputs() {
    state.target = { from: $('#targetFrom').value, to: $('#targetTo').value };
  }
  function renderTarget() {
    $('#targetFrom').value = state.target.from || '';
    $('#targetTo').value = state.target.to || '';
    $('#underline').checked = state.underline;
    $('#ocrOn').checked = state.ocrOn;
    $('#ocrRegion').value = state.ocrRegion;
    $('#ocrForce').checked = state.ocrForce;
    if (!ocrAvailable()) { $('#ocrOn').checked = false; $('#ocrOn').disabled = true; $('#ocrHint').textContent = 'Dieser Browser unterstützt die Texterkennung nicht (aktuelles Chrome, Edge, Firefox oder Safari nötig).'; }
  }
  function refreshResolution() {
    renderFindBtn();
    if (!state.refs.length) return;
    buildResolvers();
    for (const r of state.refs) { const keep = r.manual ? r.enabled : undefined; r.enabled = keep; resolveRef(r); }
    renderRefs();
    if ([...$('#defaultPart').options].some((o) => o.value === state.defaultPart)) $('#defaultPart').value = state.defaultPart;
    renderFindBtn();
    const c = countRefs();
    setStatus('#refsStatus', `Verweise den geänderten Aktenteilen neu zugeordnet: ${c.ok} eindeutig, ${c.warn} zum Prüfen, ${c.err} nicht zuordenbar. ` +
      'Neu suchen ist dafür nicht nötig.', c.err ? 'warn' : 'ok');
  }
  /** Knopfbeschriftung „Verweise suchen“ / „erneut suchen“ und Hinweis auf den Standard-Aktenteil */
  function renderFindBtn() {
    $('#findBtn').textContent = state.refs.length ? 'Verweise erneut suchen' : 'Verweise suchen';
    const n = $('#defaultInfo');
    if (n) n.innerHTML = state.defaultPart ? `„Bl. …“ ohne Kürzel gehört zum Aktenteil <b>${esc(state.defaultPart)}</b> (Standard, in Schritt 2 änderbar).` : '';
  }

  // ---------- Ereignisse ----------
  function wire() {
    setTimeout(jsBench, 300); // kurzer Rechentest nach dem Laden (ca. 50 ms)
    const drop = $('#drop');
    $('#fileInput').addEventListener('change', (e) => loadFile(e.target.files[0]));
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); loadFile(e.dataTransfer.files[0]); });
    // ganze Seite als Ablagefläche, damit der Browser die PDF nicht stattdessen öffnet
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); });

    $('#partsBody').addEventListener('input', (e) => {
      const tr = e.target.closest('tr'); if (!tr) return;
      const p = state.parts[+tr.dataset.i], f = e.target.dataset.f;
      if (!p || !f) return;
      const old = p.label;
      p[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (f === 'label' && state.defaultPart === old) state.defaultPart = p.label;
      saveConfigToStorage();
    });
    // erst nach dem Ereignis neu zeichnen: „change“ kommt oft beim Verlassen des Feldes (blur) – die Tabelle
    // darf dann nicht mitten im Fokuswechsel ersetzt werden (sonst bricht Chrome die Aktualisierung ab)
    $('#partsBody').addEventListener('change', () => setTimeout(() => { renderParts(); refreshResolution(); runTester(); }, 0));
    $('#partsBody').addEventListener('click', (e) => {
      if (e.target.dataset.act !== 'del') return;
      state.parts.splice(+e.target.closest('tr').dataset.i, 1);
      renderParts(); saveConfigToStorage(); refreshResolution();
    });
    $('#addPart').addEventListener('click', () => {
      const last = state.parts[state.parts.length - 1];
      const from = last ? (int(last.to) || 0) + 1 : 1;
      state.parts.push({ label: '', from, to: state.numPages, first: 1, backs: false, corr: '' });
      renderParts();
    });
    $('#fromOutline').addEventListener('click', () => { partsFromOutline(true); renderParts(); renderTarget(); saveConfigToStorage(); refreshResolution(); });
    $('#fromStamps').addEventListener('click', () => { suggestFromStamps(); refreshResolution(); });
    $('#defaultPart').addEventListener('change', (e) => { state.defaultPart = e.target.value; saveConfigToStorage(); refreshResolution(); });
    $('#useStamps').addEventListener('change', (e) => { state.useStamps = e.target.checked; saveConfigToStorage(); refreshResolution(); runTester(); });
    $('#stampRegion').addEventListener('change', (e) => { state.stampRegion = e.target.value; renderParts(); saveConfigToStorage(); refreshResolution(); runTester(); });
    $('#prefixPattern').addEventListener('change', (e) => {
      try { new RegExp(e.target.value, 'u'); state.prefixPattern = e.target.value.trim() || DEFAULT_PREFIX; setStatus('#partsStatus', 'Kürzel-Muster übernommen – bitte Verweise neu suchen.', 'ok'); } catch (err) { setStatus('#partsStatus', 'Ungültiges Muster: ' + esc(err.message), 'err'); }
      saveConfigToStorage();
    });
    $('#resetPrefix').addEventListener('click', () => { state.prefixPattern = DEFAULT_PREFIX; renderParts(); saveConfigToStorage(); });
    $('#saveConfig').addEventListener('click', downloadConfig);
    $('#loadConfig').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { applyConfig(JSON.parse(await f.text())); renderParts(); renderTarget(); saveConfigToStorage(); setStatus('#partsStatus', 'Zuordnung geladen.', 'ok'); refreshResolution(); }
      catch (err) { setStatus('#partsStatus', 'Datei konnte nicht gelesen werden: ' + esc(err.message), 'err'); }
      e.target.value = '';
    });
    for (const id of ['#testPart', '#testBlatt', '#testBack']) $(id).addEventListener('input', runTester);

    $('#findBtn').addEventListener('click', findRefs);
    for (const id of ['#targetFrom', '#targetTo']) $(id).addEventListener('change', () => { readTargetInputs(); saveConfigToStorage(); startPrefetch(); });
    $('#filter').addEventListener('change', (e) => { state.filter = e.target.value; renderRefs(); });
    $('#allOn').addEventListener('click', () => { state.refs.forEach((r) => { if (r.target) r.enabled = true; }); renderRefs(); });
    $('#allOff').addEventListener('click', () => { state.refs.forEach((r) => { r.enabled = false; }); renderRefs(); });
    $('#refsBody').addEventListener('change', (e) => {
      const tr = e.target.closest('tr'); if (!tr) return;
      const r = state.refs[+tr.dataset.i];
      if (e.target.dataset.f === 'enabled') r.enabled = e.target.checked;
      if (e.target.dataset.f === 'target') {
        const v = int(e.target.value);
        r.manual = v && v >= 1 && v <= state.numPages ? v : null;
        r.enabled = undefined; resolveRef(r); if (r.manual) r.enabled = true;
        renderRefs(); selectRef(+tr.dataset.i);
        return;
      }
      $('#saveBtn').disabled = !state.refs.some((x) => x.enabled && x.target);
    });
    $('#refsBody').addEventListener('click', (e) => {
      if (e.target.tagName === 'INPUT') return;
      const tr = e.target.closest('tr'); if (tr) selectRef(+tr.dataset.i);
    });
    $('#ocrOn').addEventListener('change', (e) => { state.ocrOn = e.target.checked; saveConfigToStorage(); startPrefetch(); });
    $('#ocrRegion').addEventListener('change', (e) => { state.ocrRegion = e.target.value; saveConfigToStorage(); startPrefetch(); });
    $('#ocrForce').addEventListener('change', (e) => { state.ocrForce = e.target.checked; saveConfigToStorage(); startPrefetch(); });
    $('#fullPageBtn').addEventListener('click', readFullPage);
    $('#textView').addEventListener('toggle', () => { if ($('#textView').open) showPageText(); });
    $('#ocrCancel').addEventListener('click', () => { ocr.cancel = true; prefetch.off = true; stopOcrWorkers(); });
    $('#stampOcrBtn').addEventListener('click', runStampOcr);
    $('#stampOcrCancel').addEventListener('click', () => { ocr.cancel = true; stopOcrWorkers(); });
    $('#fromNumbering').addEventListener('click', () => { partsFromNumbering(); refreshResolution(); });
    $('#diagCopy').addEventListener('click', async () => {
      const txt = diagReport();
      try { await navigator.clipboard.writeText(txt); }
      catch (_) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
      $('#diagCopy').textContent = 'Kopiert ✓'; setTimeout(() => { $('#diagCopy').textContent = 'Diagnose kopieren'; }, 2000);
    });
    $('#diag').addEventListener('toggle', renderDiag);
    $('#cacheClear').addEventListener('click', async () => { await cacheClear(); $('#cacheClear').textContent = 'Geleert ✓'; });
    $('#underline').addEventListener('change', (e) => { state.underline = e.target.checked; saveConfigToStorage(); });
    $('#saveBtn').addEventListener('click', savePdf);
  }

  wire();
  renderParts();
  renderTarget();
  window.__blattVerlinker = { state, normKey, parseCorr, buildResolvers, resolveBlatt,
    // nur für Tests/Fehlersuche: rohe OCR-Ausgabe einer Stempel-Ecke
    fixOcrWords: (strs) => { const w = strs.map((str) => ({ str })); fixOcrWords(w); return w.map((x) => x.str); },
    // nur für Tests: eine OCR-Zeile (Wörter) wie aus Tesseract parsen → [Kürzel, Blatt]
    parseOcrWords: (strs) => {
      let x = 0;
      const tsv = strs.map((str) => { const l = `5\t1\t1\t1\t1\t1\t${x}\t100\t${str.length * 20}\t30\t95\t${str}`; x += str.length * 20 + 15; return l; }).join('\n');
      const st = ocrStream(tsv, 0, { convertToPdfPoint: (a, b) => [a, b] });
      return parseRefs(st, 1, 'X').map((r) => `${r.how === 'Standard' ? '-' : r.prefixKey} ${r.blatt}`);
    },
    debugRender: async (p) => { const img = await renderRegion(p, [0, 0, 1, 1]); const u = new Uint8Array(img.rgba), g = new Uint8Array(img.w * img.h);
      for (let i = 0; i < g.length; i++) g[i] = (u[4 * i] * 77 + u[4 * i + 1] * 150 + u[4 * i + 2] * 29) >> 8;
      let b = ''; for (let i = 0; i < g.length; i += 0x8000) b += String.fromCharCode.apply(null, g.subarray(i, i + 0x8000)); return { w: img.w, h: img.h, b64: btoa(b) }; },
    debugStampOcr: async (p, psm = 11, box = STAMP_BOXES.tr[0]) => { await startOcr(); return withWorker(async (w) => {
      const img = await renderRegion(p, box);
      return (await ocrCall(w, { type: 'ocr', rgba: img.rgba, w: img.w, h: img.h, dpi: img.dpi, psm }, [img.rgba])).tsv
        .split('\n').filter((l) => l.startsWith('5\t')).map((l) => { const c = l.split('\t'); return `${c[11]}(${Math.round(c[10])})`; }).join(' ');
    }); } };
})();
