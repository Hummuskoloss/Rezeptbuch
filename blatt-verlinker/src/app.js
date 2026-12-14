/* Blatt-Verlinker – macht Blattverweise in einer Akten-PDF klickbar.
 * Läuft komplett lokal im Browser (pdf.js zum Lesen, pdf-lib zum Schreiben). */
'use strict';
(() => {
  const pdfjsLib = window.pdfjsLib;
  pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(
    new Blob([window.__PDFJS_WORKER_SRC__], { type: 'text/javascript' }));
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
  const WORD_MAP = { LEITAKTE: 'LA', FALLAKTE: 'FA', SONDERHEFT: 'SH', SONDERBAND: 'SB', BAND: 'BD', BD: 'BD' };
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
  function prefixWordSrc() {
    return `(?<![${LETTER}])(?:${state.prefixPattern || DEFAULT_PREFIX})(?![${LETTER}])`;
  }
  function prefixChainSrc() {
    const w = prefixWordSrc();
    return `${w}(?:\\s*,?\\s*${w})*`;
  }

  function setStatus(sel, msg, kind = '') {
    const n = $(sel);
    n.className = 'status ' + kind;
    n.innerHTML = msg;
  }

  // ---------- 1. PDF laden ----------
  async function loadFile(file) {
    if (!file) return;
    if (state.pdf) { try { await state.pdf.destroy(); } catch (_) { /* egal */ } }
    Object.assign(state, { file, pdf: null, numPages: 0, pages: [], analyzed: false, outline: [], refs: [], selectedRef: -1 });
    $('#fileInfo').textContent = `Lade „${file.name}“ …`;
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      state.pdf = await pdfjsLib.getDocument({
        data, isEvalSupported: false, disableAutoFetch: true, disableStream: true, stopAtErrors: false,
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

  // Alle Seiten nach Textebene und gestempelten Blattnummern durchsuchen
  async function analyzePages() {
    const prog = $('#analyzeProgress');
    prog.hidden = false; prog.max = state.numPages; prog.value = 0;
    const pdf = state.pdf;
    let withText = 0;
    for (let p = 1; p <= state.numPages; p++) {
      if (pdf !== state.pdf) return; // neue Datei geladen
      let info = { hasText: false, cands: [] };
      try {
        const page = await pdf.getPage(p);
        const vp = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        for (const it of tc.items) {
          if (!it.str || !it.str.trim()) continue;
          info.hasText = true;
          const m = it.str.match(/^\s*(?:Bl(?:att|\.)?\s*)?(\d{1,5})\s*(Rs\.?|R|r|v)?\s*$/);
          if (!m) continue;
          const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
          const fx = x / vp.width, fy = y / vp.height;
          if (fy < 0.22 || fy > 0.8) info.cands.push({ n: +m[1], side: sideOf(m[2]), fx, fy });
        }
        page.cleanup();
      } catch (_) { /* Seite überspringen */ }
      if (info.hasText) withText++;
      state.pages[p] = info;
      if (p % 5 === 0 || p === state.numPages) {
        prog.value = p;
        $('#analyzeInfo').textContent = `Seiten analysieren … ${p}/${state.numPages}`;
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    prog.hidden = true;
    state.analyzed = true;
    const stampCount = state.pages.filter((x) => x && pickStamp(x)).length;
    $('#analyzeInfo').innerHTML = `${withText} von ${state.numPages} Seiten haben eine Textebene; ` +
      `auf ${stampCount} Seiten wurde eine Blattnummer im gewählten Bereich erkannt.` +
      (withText < state.numPages ? ' Seiten ohne Text (reine Scans) werden über Startwert und Korrekturpunkte zugeordnet.' : '');
    renderParts();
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
    const ok = info.cands.filter(REGIONS[state.stampRegion] || REGIONS.tr);
    if (!ok.length) return null;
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
    $('#outlineInfo').textContent = state.outline.length
      ? `Lesezeichen in der PDF: ${state.outline.map((o) => `${o.title} (S. ${o.page})`).join(' · ')}`
      : 'Die PDF enthält keine Lesezeichen – Seitenbereiche bitte von Hand eintragen.';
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
  async function renderPage(pageNum, canvas, width, highlight) {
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
    const tc = await page.getTextContent();
    const items = tc.items.filter((it) => typeof it.str === 'string');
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
    return { text, mi, mo, items };
  }
  function rectFor(stream, a, b) {
    let r = null;
    for (let i = a; i < b; i++) {
      const k = stream.mi[i];
      if (k < 0) continue;
      const it = stream.items[k], t = it.transform, len = it.str.length || 1;
      const sx = Math.hypot(t[0], t[1]) || 1;
      const ux = t[0] / sx, uy = t[1] / sx;               // Richtung der Grundlinie
      const fs = Math.hypot(t[2], t[3]) || it.height || 10; // Schriftgröße
      const vx = t[2] / fs, vy = t[3] / fs;               // „nach oben“
      const w0 = it.width * (stream.mo[i] / len), w1 = it.width * ((stream.mo[i] + 1) / len);
      const pts = [];
      for (const w of [w0, w1]) for (const h of [-0.22 * fs, 0.85 * fs]) pts.push([t[4] + ux * w + vx * h, t[5] + uy * w + vy * h]);
      for (const [x, y] of pts) {
        if (!r) r = [x, y, x, y];
        else { r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); }
      }
    }
    return r && [r[0] - 0.5, r[1] - 0.5, r[2] + 0.5, r[3] + 0.5];
  }

  function parseRefs(stream, pageNum, defaultKey) {
    const text = stream.text;
    const out = [];
    const blRe = new RegExp(`(?<![${LETTER}])(?:Bll?\\.|Blatt|Bl(?=\\s*\\d))\\s*`, 'gu');
    const prefRe = new RegExp(`(${prefixChainSrc()})[\\s,:]*$`, 'u');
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
      let prefixLabel, prefixKey, how;
      if (pm) { prefixLabel = pm[1].replace(/\s+/g, ' ').trim(); prefixKey = normKey(prefixLabel); how = 'Kürzel'; }
      else if (lastPrefix && lastEnd >= 0 && CARRY.test(text.slice(lastEnd, blStart))) {
        ({ prefixLabel, prefixKey } = lastPrefix); how = 'Kürzel davor';
      } else { prefixLabel = state.defaultPart || ''; prefixKey = defaultKey; how = 'Standard'; }
      let any = false;
      for (;;) {
        NUM.lastIndex = pos;
        const nm = NUM.exec(text);
        if (!nm) break;
        any = true;
        const numStart = pos, numEnd = NUM.lastIndex;
        out.push({ page: pageNum, start: numStart, end: numEnd, blatt: +nm[1], side: sideOf(nm[2] === 'r' ? '' : nm[2]),
          prefixLabel, prefixKey, how, rect: rectFor(stream, numStart, numEnd) });
        pos = numEnd;
        RANGE.lastIndex = pos;
        if (RANGE.exec(text)) { pos = RANGE.lastIndex; continue; }
        FF.lastIndex = pos;
        if (FF.exec(text)) pos = FF.lastIndex;
        SEP.lastIndex = pos;
        if (SEP.exec(text)) { pos = SEP.lastIndex; continue; }
        break;
      }
      if (any) { lastEnd = pos; lastPrefix = { prefixLabel, prefixKey }; blRe.lastIndex = pos; }
    }
    for (const r of out) {
      const a = Math.max(0, r.start - 45), b = Math.min(text.length, r.end + 25);
      r.ctxHtml = (a > 0 ? '…' : '') + esc(text.slice(a, r.start)).replace(/\n/g, ' ') +
        `<mark>${esc(text.slice(r.start, r.end))}</mark>` + esc(text.slice(r.end, b)).replace(/\n/g, ' ') + (b < text.length ? '…' : '');
    }
    return out;
  }

  async function findRefs() {
    if (!state.pdf) return;
    readTargetInputs();
    const from = int(state.target.from), to = int(state.target.to) || state.numPages;
    if (!from || from > to || to > state.numPages) {
      setStatus('#refsStatus', 'Bitte gültige PDF-Seiten für das Schlussdokument angeben.', 'err'); return;
    }
    buildResolvers();
    const defaultKey = normKey(state.defaultPart);
    const refs = [], noText = [];
    $('#findBtn').disabled = true;
    for (let p = from; p <= to; p++) {
      setStatus('#refsStatus', `Durchsuche Seite ${p} (${p - from + 1}/${to - from + 1}) …`);
      const s = await pageStream(p);
      if (!s.text.trim()) noText.push(p);
      refs.push(...parseRefs(s, p, defaultKey));
      if ((p - from) % 5 === 4) await new Promise((r) => setTimeout(r, 0));
    }
    $('#findBtn').disabled = false;
    for (const r of refs) resolveRef(r);
    state.refs = refs;
    state.selectedRef = -1;
    renderRefs();
    const c = countRefs();
    let msg = `<b>${refs.length}</b> Verweise gefunden: ${c.ok} eindeutig, ${c.warn} zum Prüfen, ${c.err} nicht zuordenbar.`;
    if (noText.length) msg += `<br><span class="warn">Seiten ohne Textebene (Verweise dort nicht erkennbar): ${noText.join(', ')}</span>`;
    setStatus('#refsStatus', msg, refs.length ? 'ok' : 'warn');
    saveConfigToStorage();
  }
  function resolveRef(r) {
    r.err = r.warn = null;
    const res = r.prefixKey ? state.resolvers.get(r.prefixKey) : null;
    if (!res) {
      r.target = null;
      r.err = r.prefixKey ? `Aktenteil „${r.prefixLabel}“ ist nicht eingerichtet` : 'Kein Kürzel und kein Standard-Aktenteil';
    } else {
      const x = resolveBlatt(res, r.blatt, r.side);
      r.target = x.page; r.how2 = x.how; r.err = x.err || null; r.warn = x.warn || null;
    }
    if (!r.rect) r.err = r.err || 'Position im Text nicht bestimmbar';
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
        <td>${esc(r.prefixLabel || '–')}<div class="muted small">${esc(r.how)}</div></td>
        <td class="c">${r.blatt}${r.side === 'R' ? 'R' : ''}</td>
        <td><input type="number" data-f="target" min="1" max="${state.numPages}" value="${r.target || ''}" class="w-num"></td>
        <td>${st}<div class="muted small">${esc(r.err || r.warn || r.how2 || '')}</div></td></tr>`);
    });
    tb.innerHTML = rows.join('');
    $('#saveBtn').disabled = !state.refs.some((r) => r.enabled && r.target);
  }
  async function selectRef(i) {
    state.selectedRef = i;
    document.querySelectorAll('#refsBody tr.sel').forEach((t) => t.classList.remove('sel'));
    const tr = document.querySelector(`#refsBody tr[data-i="${i}"]`);
    if (tr) tr.classList.add('sel');
    const r = state.refs[i];
    $('#previewPanel').hidden = false;
    $('#srcTitle').textContent = `Fundstelle – PDF-Seite ${r.page}`;
    renderPage(r.page, $('#srcCanvas'), 330, r.rect);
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
  }
  function refreshResolution() {
    if (!state.refs.length) return;
    buildResolvers();
    for (const r of state.refs) { r.enabled = undefined; resolveRef(r); }
    renderRefs();
  }

  // ---------- Ereignisse ----------
  function wire() {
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
    $('#partsBody').addEventListener('change', () => { renderParts(); refreshResolution(); runTester(); });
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
    $('#fromOutline').addEventListener('click', () => { partsFromOutline(true); renderParts(); renderTarget(); saveConfigToStorage(); });
    $('#fromStamps').addEventListener('click', () => { suggestFromStamps(); refreshResolution(); });
    $('#defaultPart').addEventListener('change', (e) => { state.defaultPart = e.target.value; saveConfigToStorage(); });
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
    for (const id of ['#targetFrom', '#targetTo']) $(id).addEventListener('change', () => { readTargetInputs(); saveConfigToStorage(); });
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
    $('#underline').addEventListener('change', (e) => { state.underline = e.target.checked; saveConfigToStorage(); });
    $('#saveBtn').addEventListener('click', savePdf);
  }

  wire();
  renderParts();
  window.__blattVerlinker = { state, normKey, parseCorr, buildResolvers, resolveBlatt };
})();
