"""Durchgehende Akte (Bl. 370–440, schwarzer Kasten) und ein Schlussdokument im Stil eines Word-Dokuments:
serifenlose Schrift, Fußnoten mit Trennstrich und hochgestellten Ziffern („³ Leitakte, Bl. 387“,
„⁵ Leitakte, Bl. 421-424 m.w.N.“ – verlinkt werden Anfang und Ende eines Bereichs), Fußnotenzeichen im Fließtext.

  python3 test/make_fuss_pdf.py → test/print/fuss_kurven.pdf (Text als Kurven), fuss_scan.pdf (Bild, leicht verrauscht), fuss.json
"""
import json
import random
import subprocess
from pathlib import Path

import pymupdf

W, H = 595, 842
here = Path(__file__).parent
out = here / "print"
out.mkdir(exist_ok=True)
doc = pymupdf.open()
FONT = "helv"

page_of = {}
for b in range(370, 441):
    p = doc.new_page(width=W, height=H)
    r = pymupdf.Rect(W - 100, 20, W - 30, 46)
    p.draw_rect(r, color=(0, 0, 0), fill=(0, 0, 0))
    s = str(b)
    tw = pymupdf.get_text_length(s, fontname="hebo", fontsize=15)
    p.insert_text((r.x0 + (r.width - tw) / 2, r.y1 - 7), s, fontsize=15, fontname="hebo", color=(1, 1, 1))
    p.insert_text((W - 100, 66), f"Seite {(b % 3) + 1}", fontsize=10)
    p.insert_text((70, 110), f"Vermerk zu Blatt {b}", fontsize=13, fontname="hebo")
    for i in range(10):
        p.insert_text((70, 140 + i * 16), "Es wird mitgeteilt, dass die Unterlagen vollständig vorliegen.", fontsize=11)
    page_of[b] = doc.page_count

foot_sets = [
    [("Leitakte, Bl. 387", [387]), ("Leitakte, Bl. 389", [389]), ("Leitakte, Bl. 421-424 m.w.N.", [421, 424]),
     ("Leitakte, Bl. 421-424 m.w.N.", [421, 424])],
    [("Leitakte, Bl. 375 f.", [375]), ("Vgl. Leitakte, Bl. 401, 403", [401, 403]), ("Leitakte, Bl. 433", [433])],
    [("Leitakte, Bl. 390; Leitakte, Bl. 412", [390, 412]), ("So bereits Leitakte, Bl. 440", [440]),
     ("Leitakte, Bl. 380 und 381", [380, 381]), ("Leitakte, Bl. 399", [399]), ("Leitakte, Bl. 415-416", [415, 416])],
]
first = doc.page_count + 1
targets = []
fn = 3
for k, feet in enumerate(foot_sets):
    p = doc.new_page(width=W, height=H)
    p.insert_text((W / 2 - 4, 50), str(k + 2), fontsize=11, fontname=FONT)
    y = 90
    marks = {4 + 6 * j: j for j in range(len(feet))}
    for i in range(30):
        line = "Die Ermittlungen haben ergeben, dass der Beschuldigte die Zahlungen veranlasste"
        p.insert_text((70, y), line, fontsize=12, fontname=FONT)
        if i in marks:
            x = 70 + pymupdf.get_text_length(line, fontname=FONT, fontsize=12) + 1
            p.insert_text((x, y - 4.5), str(fn + marks[i]), fontsize=7.5, fontname=FONT)
        y += 18
    fy = H - 40 - len(feet) * 12
    p.draw_line((70, fy - 12), (210, fy - 12), width=0.6)
    for j, (txt, bl) in enumerate(feet):
        p.insert_text((70, fy - 3.5), str(fn), fontsize=6.5, fontname=FONT)
        p.insert_text((76, fy), txt, fontsize=10, fontname=FONT)
        targets += [page_of[b] for b in bl]
        fy += 12
        fn += 1
doc.save(out / "fuss_text.pdf")
subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dNoOutputFonts",
                f"-sOutputFile={out / 'fuss_kurven.pdf'}", str(out / "fuss_text.pdf")], check=True)

# Scan: Graustufenbild 300 dpi, etwas Rauschen und leichte Unschärfe, als JPEG
random.seed(4)
scan = pymupdf.open()
for pg in doc:
    pix = pg.get_pixmap(dpi=300, colorspace=pymupdf.csGRAY)
    buf = bytearray(pix.samples)
    for _ in range(len(buf) // 400):
        i = random.randrange(len(buf))
        buf[i] = max(0, buf[i] - random.randrange(60, 160))
    pix2 = pymupdf.Pixmap(pymupdf.csGRAY, pix.width, pix.height, bytes(buf), False)
    np = scan.new_page(width=W, height=H)
    np.insert_image(np.rect, stream=pix2.tobytes("jpeg", jpg_quality=70))
scan.save(out / "fuss_scan.pdf", deflate=True)
(out / "fuss.json").write_text(json.dumps({"from": first, "to": first + len(foot_sets) - 1, "targets": sorted(targets)}))
print("Akte", first - 1, "Seiten; Schluss", first, "–", first + len(foot_sets) - 1, ";", len(targets), "Linkziele")
