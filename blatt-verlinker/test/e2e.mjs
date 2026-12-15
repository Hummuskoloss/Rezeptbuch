// Ende-zu-Ende-Test: node test/e2e.mjs <pdf> <out.pdf> [screenshot.png] [--no-stamps]
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }

const dir = dirname(fileURLToPath(import.meta.url));
const [pdfPath, outPath, shotPath] = process.argv.slice(2);
const html = pathToFileURL(process.env.HTML ? resolve(process.env.HTML) : resolve(dir, '../dist/blatt-verlinker.html')).href;

const browser = await chromium.launch({ headless: !process.env.HEADED }); // HEADED=1 (mit xvfb-run) für echtes Hintergrund-Verhalten
const ctx = await browser.newContext({ viewport: { width: 1360, height: 1000 }, acceptDownloads: true });
const page = await ctx.newPage();
const external = [], errors = [];
page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) external.push(r.url()); });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('dialog', (d) => { console.log('Dialog:', d.message().split('\n')[0]); d.accept(); });
// Optionen per Umgebungsvariablen: STAMP_OCR=1, LABELS=LA,FA,... (ohne Lesezeichen), TARGET=84-85, DIAG=1

// THROTTLE=1: Verhalten eines Chrome-Hintergrund-Tabs nachstellen (kein requestAnimationFrame, Timer ≥ 1 s)
if (process.env.THROTTLE) {
  await page.addInitScript(() => {
    window.__throttle = false;
    const raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window);
    window.requestAnimationFrame = (cb) => (window.__throttle ? 0 : raf(cb));
    window.setTimeout = (cb, ms, ...a) => st(cb, window.__throttle ? Math.max(1000, ms || 0) : ms, ...a);
  });
}
if (process.env.NO_PREFETCH) await page.addInitScript(() => { window.__noPrefetch = true; }); // reine Suchzeit messen
await page.goto(html);
await page.setInputFiles('#fileInput', resolve(pdfPath));
await page.waitForFunction(() => document.querySelector('#analyzeInfo').textContent.includes('Textebene'), null, { timeout: 120000 });
console.log('Analyse:', await page.textContent('#analyzeInfo'));
const parts0 = await page.evaluate(() => window.__blattVerlinker.state.parts.map((p) => `${p.label}:${p.from}-${p.to}`));
console.log('Aktenteile aus Lesezeichen:', parts0.join(' | '));

if (process.env.TARGET) {
  const [a, b] = process.env.TARGET.split('-');
  await page.fill('#targetFrom', a); await page.fill('#targetTo', b);
  await page.dispatchEvent('#targetTo', 'change');
}
if (process.env.STAMP_OCR) {
  const t0 = Date.now();
  console.log('Stempel-OCR-Hinweis:', await page.textContent('#stampOcrInfo'));
  await page.click('#stampOcrBtn');
  await page.waitForFunction(() => /Blattnummern per OCR: \d+ von/.test(document.querySelector('#partsStatus').textContent), null, { timeout: 900000 });
  console.log('Stempel-OCR:', await page.textContent('#partsStatus'), `(${Math.round((Date.now() - t0) / 1000)} s)`);
}
if (process.env.LABELS) {
  await page.click('#fromNumbering');
  console.log('Aus Blattnummern:', await page.evaluate(() => window.__blattVerlinker.state.parts.map((p) => `${p.label}:${p.from}-${p.to} ab Bl. ${p.first}${p.backs ? ' (Rücks.)' : ''}`).join(' | ')));
  const labels = process.env.LABELS.split(',');
  for (let i = 0; i < labels.length; i++) {
    const sel = `#partsBody tr:nth-child(${i + 1}) input[data-f="label"]`;
    if (await page.$(sel)) { await page.fill(sel, labels[i]); await page.dispatchEvent(sel, 'change'); }
  }
  await page.selectOption('#defaultPart', labels[0]);
}
await page.click('#fromStamps');
console.log('Vorschlag:', await page.textContent('#partsStatus'));

// Tester
await page.selectOption('#testPart', { index: 0 });
await page.fill('#testBlatt', process.env.TEST_BLATT || '30');
await page.waitForFunction(() => document.querySelector('#testOut').textContent.trim(), null, { timeout: 5000 }).catch(() => {});
console.log(`Test LA Bl. ${process.env.TEST_BLATT || 30}:`, await page.textContent('#testOut'));

if (process.env.OCR_REGION) await page.selectOption('#ocrRegion', process.env.OCR_REGION);
// HIDDEN=1: Blatt-Verlinker-Tab liegt während der Suche im Hintergrund (anderer Tab im Vordergrund)
let other = null;
if (process.env.PREFETCH_WAIT) await page.waitForTimeout(+process.env.PREFETCH_WAIT);
if (process.env.THROTTLE) await page.evaluate(() => { window.__throttle = true; });
const tFind = Date.now();
await page.click('#findBtn');
if (process.env.HIDDEN) { if (process.env.HEADED) { // Fenster minimieren – wie „Chrome in den Hintergrund gelegt“
    const cdp = await ctx.newCDPSession(page);
    const { windowId } = await cdp.send('Browser.getWindowForTarget');
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
  } else { other = await ctx.newPage(); await other.goto('about:blank'); await other.bringToFront(); }
  await page.waitForTimeout(300); console.log('Sichtbarkeit:', await page.evaluate(() => document.visibilityState)); }
await page.waitForFunction(() => /Verweise gefunden|Bitte gültige|Abgebrochen/.test(document.querySelector('#refsStatus').textContent), null, { timeout: +(process.env.FIND_TIMEOUT || 600000), polling: 250 });
console.log(`Dauer „Verweise suchen“: ${((Date.now() - tFind) / 1000).toFixed(1)} s` + (process.env.HIDDEN ? ' (Tab im Hintergrund)' : ''));
if (other) { await other.close(); await page.bringToFront(); }
if (process.env.THROTTLE) await page.evaluate(() => { window.__throttle = false; });
if (!(await page.textContent('#refsStatus')).includes('Verweise gefunden')) { console.log('Suche:', await page.textContent('#refsStatus')); await browser.close(); process.exit(3); }
console.log('Suche:', await page.textContent('#refsStatus'));
const refs = await page.evaluate(() => window.__blattVerlinker.state.refs.map((r) => ({
  page: r.page, key: r.prefixKey, blatt: r.blatt + (r.side === 'R' ? 'R' : ''), target: r.target, status: r.status, enabled: r.enabled,
  msg: r.err || r.warn || '', rect: r.rect && r.rect.map((v) => Math.round(v)),
})));
if (process.env.EXPECT) {
  const exp = JSON.parse((await import('node:fs')).readFileSync(process.env.EXPECT, 'utf8'));
  const got = refs.filter((r) => r.page >= exp.from && r.page <= exp.to).map((r) => r.target).sort((a, b) => a - b);
  const want = [...exp.targets];
  let hit = 0; const g = [...got];
  for (const t of want) { const i = g.indexOf(t); if (i >= 0) { hit++; g.splice(i, 1); } }
  const st = refs.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});
  console.log(`Erwartung: ${hit}/${want.length} Linkziele getroffen, ${g.length} zusätzliche/falsche, Status ${JSON.stringify(st)}`);
} else for (const r of refs) console.log(JSON.stringify(r));

if (process.env.REPROPOSE) { // wie beim Nutzer: Aktenteile nach der Suche neu vorschlagen, ohne neu zu suchen
  await page.click('#fromNumbering');
  const rs = await page.evaluate(() => window.__blattVerlinker.state.refs.map((r) => ({ key: r.prefixKey, status: r.status, msg: r.err || r.warn || '' })));
  console.log('Nach neuem Vorschlag:', await page.textContent('#refsStatus'), '| Knopf:', await page.textContent('#findBtn'));
  console.log('  „nicht eingerichtet“:', rs.filter((r) => /nicht eingerichtet/.test(r.msg)).length, '· Kürzel:', [...new Set(rs.map((r) => r.key))].join(','),
    '· Status', JSON.stringify(rs.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {})));
  console.log('  Standard-Hinweis:', await page.textContent('#defaultInfo'));
}
if (process.env.FULLPAGE) { // eine Seite vollständig nachlesen
  await page.fill('#fullPageNo', process.env.FULLPAGE);
  await page.click('#fullPageBtn');
  await page.waitForFunction(() => /ergänzt|keine weiteren|Fehler/.test(document.querySelector('#fullPageInfo').textContent), null, { timeout: 120000 });
  console.log('Seite vollständig:', await page.textContent('#fullPageInfo'));
  await page.click('#refsBody tr:nth-child(1)');
  await page.click('#textView summary');
  await page.waitForTimeout(500);
  console.log('Erkannter Text (Ausschnitt):', (await page.textContent('#textViewPre')).slice(0, 160).replace(/\n/g, ' ⏎ '), '| markiert:', await page.locator('#textViewPre mark').count());
}
await page.click('#refsBody tr:nth-child(2)');
await page.waitForTimeout(800);
if (shotPath) await page.screenshot({ path: shotPath, fullPage: true });

const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#saveBtn')]);
await dl.saveAs(resolve(outPath));
console.log('Speichern:', await page.textContent('#saveStatus'));
console.log('Externe Anfragen:', external.length ? external : 'keine');
console.log('Konsolenfehler:', errors.length ? errors : 'keine');
if (process.env.DIAG) { await page.click('#diag summary'); console.log(await page.textContent('#diagText')); }
await browser.close();
if (external.length) process.exit(2);
