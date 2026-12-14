#!/usr/bin/env bash
# Erzeugt aus test/test_akte.pdf typische „Drucken als PDF“-Varianten (braucht Ghostscript + Python mit pymupdf, pikepdf):
#   v1_ps2pdf.pdf          PDF → PostScript → PDF (wie ein PostScript-Druckertreiber), ohne Lesezeichen
#   v2_kurven.pdf          Text als Kurven (keine Textebene), mit Lesezeichen
#   v3_ohne_tounicode.pdf  eingebettete Schrift ohne Zeichentabelle → „Zeichensalat“ beim Kopieren
#   v4_kurven_ohne_lesezeichen.pdf  wie v2, aber ohne Lesezeichen (realistischster Fall)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p print
gs -q -dNOPAUSE -dBATCH -sDEVICE=ps2write -sOutputFile=print/akte.ps test_akte.pdf
gs -q -dNOPAUSE -dBATCH -sDEVICE=pdfwrite -sOutputFile=print/v1_ps2pdf.pdf print/akte.ps
gs -q -dNOPAUSE -dBATCH -sDEVICE=pdfwrite -dNoOutputFonts -sOutputFile=print/v2_kurven.pdf test_akte.pdf
python3 - <<'PY'
import glob, pymupdf, pikepdf
ttf = sorted(glob.glob('/usr/share/fonts/**/LiberationSans-Regular.ttf', recursive=True) + glob.glob('/usr/share/fonts/**/DejaVuSans.ttf', recursive=True))[0]
src = pymupdf.open('test_akte.pdf'); out = pymupdf.open()
for pno in range(src.page_count):
    p = src[pno]; np = out.new_page(width=p.rect.width, height=p.rect.height)
    if p.get_images() or not p.get_text().strip():
        np.show_pdf_page(np.rect, src, pno); continue
    for b in p.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            for s in l['spans']:
                np.insert_text(s['origin'], s['text'], fontsize=s['size'], fontname='drv', fontfile=ttf)
out.set_toc(src.get_toc()); out.save('print/tmp_tt.pdf', garbage=3, deflate=True)
pdf = pikepdf.open('print/tmp_tt.pdf')
for obj in pdf.objects:
    if isinstance(obj, pikepdf.Dictionary) and obj.get('/Type') == '/Font' and '/ToUnicode' in obj:
        del obj['/ToUnicode']
pdf.save('print/v3_ohne_tounicode.pdf')
d = pymupdf.open('print/v2_kurven.pdf'); d.set_toc([]); d.save('print/v4_kurven_ohne_lesezeichen.pdf')
PY
rm -f print/akte.ps print/tmp_tt.pdf
ls -la print
# Beispiel: STAMP_OCR=1 LABELS="LA,FA,SH 1,Bd. II" node e2e.mjs print/v4_kurven_ohne_lesezeichen.pdf /tmp/out.pdf
