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

function recognize({ rgba, w, h, dpi, psm = 3 }) {
  // RGBA -> Graustufen
  const px = new Uint8Array(rgba);
  const n = w * h;
  const ptr = TM._malloc(n);
  const heap = TM.HEAPU8;
  for (let i = 0, j = 0; i < n; i++, j += 4) heap[ptr + i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
  try {
    api.SetPageSegMode(psm); // 3 = ganze Seite (Layout), 11 = verstreuter Text (Stempel)
    api.SetImage(ptr, w, h, 1, w);
    api.SetSourceResolution(dpi);
    api.Recognize(null);
    return api.GetTSVText(0);
  } finally {
    api.Clear();
    TM._free(ptr);
  }
}

self.onmessage = async (e) => {
  const { id, type } = e.data;
  try {
    if (type === 'init') { await init(e.data.lang); self.postMessage({ id, ok: true }); }
    else if (type === 'ocr') self.postMessage({ id, ok: true, tsv: recognize(e.data) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
