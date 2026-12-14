// Ende-zu-Ende-Test: node test/e2e.mjs <pdf> <out.pdf> [screenshot.png] [--no-stamps]
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }

const dir = dirname(fileURLToPath(import.meta.url));
const [pdfPath, outPath, shotPath] = process.argv.slice(2);
const html = pathToFileURL(resolve(dir, '../dist/blatt-verlinker.html')).href;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 1000 }, acceptDownloads: true });
const external = [], errors = [];
page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) external.push(r.url()); });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('dialog', (d) => { console.log('Dialog:', d.message().split('\n')[0]); d.accept(); });
// Optionen per Umgebungsvariablen: STAMP_OCR=1, LABELS=LA,FA,... (ohne Lesezeichen), TARGET=84-85, DIAG=1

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
await page.selectOption('#testPart', 'LA');
await page.fill('#testBlatt', '30');
await page.waitForFunction(() => document.querySelector('#testOut').textContent.includes('PDF-Seite'));
console.log('Test LA Bl. 30:', await page.textContent('#testOut'));

if (process.env.OCR_REGION) await page.selectOption('#ocrRegion', process.env.OCR_REGION);
await page.click('#findBtn');
await page.waitForFunction(() => /Verweise gefunden|Bitte gültige|Abgebrochen/.test(document.querySelector('#refsStatus').textContent), null, { timeout: 600000 });
if (!(await page.textContent('#refsStatus')).includes('Verweise gefunden')) { console.log('Suche:', await page.textContent('#refsStatus')); await browser.close(); process.exit(3); }
console.log('Suche:', await page.textContent('#refsStatus'));
const refs = await page.evaluate(() => window.__blattVerlinker.state.refs.map((r) => ({
  page: r.page, key: r.prefixKey, blatt: r.blatt + (r.side === 'R' ? 'R' : ''), target: r.target, status: r.status, enabled: r.enabled,
  msg: r.err || r.warn || '', rect: r.rect && r.rect.map((v) => Math.round(v)),
})));
for (const r of refs) console.log(JSON.stringify(r));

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
