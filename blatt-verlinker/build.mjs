// Baut dist/blatt-verlinker.html: eine einzige, offline lauffähige Datei.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(dir, p), 'utf8');
const safe = (js) => js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const pdfjs = read('node_modules/pdfjs-dist/legacy/build/pdf.min.js');
const worker = read('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.js');
const pdflib = read('node_modules/pdf-lib/dist/pdf-lib.min.js');
const app = read('src/app.js');
for (const [n, s] of Object.entries({ pdfjs, pdflib, app })) {
  if (/<\/script|<!--/i.test(s)) console.warn(`Hinweis: ${n} enthält </script oder <!-- – wird maskiert`);
}

const libs = [
  `<script>${safe(pdfjs)}</script>`,
  `<script>${safe(pdflib)}</script>`,
  `<script>window.__PDFJS_WORKER_SRC__ = ${safe(JSON.stringify(worker))};</script>`,
].join('\n');

const html = read('src/app.html')
  .replace('<!--LIBS-->', () => libs)
  .replace('/*APP*/', () => safe(app));

mkdirSync(join(dir, 'dist'), { recursive: true });
writeFileSync(join(dir, 'dist/blatt-verlinker.html'), html);
console.log(`dist/blatt-verlinker.html: ${(html.length / 1048576).toFixed(2)} MB`);
