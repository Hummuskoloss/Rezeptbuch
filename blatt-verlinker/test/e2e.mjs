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

await page.goto(html);
await page.setInputFiles('#fileInput', resolve(pdfPath));
await page.waitForFunction(() => document.querySelector('#analyzeInfo').textContent.includes('Textebene'), null, { timeout: 120000 });
console.log('Analyse:', await page.textContent('#analyzeInfo'));
const parts0 = await page.evaluate(() => window.__blattVerlinker.state.parts.map((p) => `${p.label}:${p.from}-${p.to}`));
console.log('Aktenteile aus Lesezeichen:', parts0.join(' | '));

await page.click('#fromStamps');
console.log('Vorschlag:', await page.textContent('#partsStatus'));

// Tester
await page.selectOption('#testPart', 'LA');
await page.fill('#testBlatt', '30');
await page.waitForFunction(() => document.querySelector('#testOut').textContent.includes('PDF-Seite'));
console.log('Test LA Bl. 30:', await page.textContent('#testOut'));

if (process.env.OCR_REGION) await page.selectOption('#ocrRegion', process.env.OCR_REGION);
await page.click('#findBtn');
await page.waitForFunction(() => document.querySelector('#refsStatus').textContent.includes('Verweise gefunden'), null, { timeout: 600000 });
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
await browser.close();
if (external.length) process.exit(2);
