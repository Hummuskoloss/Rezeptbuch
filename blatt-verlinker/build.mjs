// Baut dist/blatt-verlinker.html: eine einzige, offline lauffähige Datei.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(dir, p), 'utf8');
const safe = (js) => js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const pdfjs = read('node_modules/pdfjs-dist/legacy/build/pdf.min.js');
const worker = read('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.js');
const pdflib = read('node_modules/pdf-lib/dist/pdf-lib.min.js');
const app = read('src/app.js');
const favicon = 'data:image/svg+xml,' + encodeURIComponent(
  read('src/favicon.svg').replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim());
const ocrCore = read('node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js');
const ocrWorker = read('src/ocr-worker.js');
const ocrLang = readFileSync(join(dir, 'node_modules/@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz')).toString('base64');
for (const [n, s] of Object.entries({ pdfjs, pdflib, app })) {
  if (/<\/script|<!--/i.test(s)) console.warn(`Hinweis: ${n} enthält </script oder <!-- – wird maskiert`);
}

// Schriftdaten, die pdf.js sonst nachladen würde (CMaps, Standardschriften) – für Druckertreiber-PDFs
const assetDir = (d, filter) => Object.fromEntries(readdirSync(join(dir, d)).filter(filter)
  .map((f) => [f, readFileSync(join(dir, d, f)).toString('base64')]));
const pdfAssets = {
  cmaps: assetDir('node_modules/pdfjs-dist/cmaps', (f) => f.endsWith('.bcmap')),
  fonts: assetDir('node_modules/pdfjs-dist/standard_fonts', (f) => /\.(pfb|ttf)$/.test(f)),
};
const buildInfo = `${JSON.parse(read('package.json')).version || '1'} vom ${new Date().toISOString().slice(0, 10)}`;

const libs = [
  `<script>${safe(pdfjs)}</script>`,
  `<script>${safe(pdflib)}</script>`,
  `<script>window.__PDFJS_WORKER_SRC__ = ${safe(JSON.stringify(worker))};</script>`,
  `<script>window.__OCR_CORE_SRC__ = ${safe(JSON.stringify(ocrCore))};</script>`,
  `<script>window.__OCR_WORKER_SRC__ = ${safe(JSON.stringify(ocrWorker))};</script>`,
  `<script>window.__OCR_LANG_B64__ = "${ocrLang}";</script>`,
  `<script>window.__PDFJS_ASSETS__ = ${JSON.stringify(pdfAssets)}; window.__BUILD_INFO__ = ${JSON.stringify(buildInfo)};</script>`,
].join('\n');

const html = read('src/app.html')
  .replace('<!--LIBS-->', () => libs)
  .replace('<!--FAVICON-->', () => `<link rel="icon" type="image/svg+xml" href="${favicon}">`)
  .replace('<!--LOGO_SRC-->', () => favicon)
  .replace('/*APP*/', () => safe(app));

mkdirSync(join(dir, 'dist'), { recursive: true });
writeFileSync(join(dir, 'dist/blatt-verlinker.html'), html);
console.log(`dist/blatt-verlinker.html: ${(html.length / 1048576).toFixed(2)} MB`);
