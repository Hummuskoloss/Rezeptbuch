"""Benchmark für Schritt 3: Akte aus test_akte.pdf (S. 1–83) + 17-seitiges Schlussdokument
mit dichtem Fließtext (≈ 45 Zeilen) und 6 Fußnoten je Seite. Danach mit Ghostscript als
„Text als Kurven“ (keine Textebene, wie viele „Drucken als PDF“-Treiber) ausgeben.

  python3 test/make_bench_pdf.py   → test/print/bench_17.pdf (+ bench_17.json mit Erwartung)
Voraussetzung: test/make_test_pdf.py lief vorher (test/test_akte.pdf).
"""
import json
import random
import subprocess
from pathlib import Path

import pymupdf

here = Path(__file__).parent
src = pymupdf.open(here / "test_akte.pdf")
doc = pymupdf.open()
doc.insert_pdf(src, from_page=0, to_page=82)
toc = [t for t in src.get_toc() if t[2] <= 83]

POOL = [  # (Fußnotentext, erwartete Zielseite)
    ("LA Bl. 12", 12), ("FA Bl. 3R", 46), ("SH 1 Bl. 2", 62), ("Bd. II Bl. 207", 75),
    ("LA Bl. 30", 29), ("LA Bl. 40", 39), ("Bl. 15 d.A.", 15), ("LA Bl. 11", 11),
    ("Bd. II Bl. 210", 78), ("LA Bl. 26", 25), ("FA Bl. 5", 49), ("SH 1 Bl. 4", 64),
]
WORDS = ("der die das und Beschuldigte Zeuge Vernehmung Ermittlungen ergaben dass am Tag "
         "Durchsuchung Wohnung sichergestellt wurde Vermerk Polizei Staatsanwaltschaft Aussage "
         "nach Angaben des gegenüber bestätigt Unterlagen Konto Überweisung Zeitraum jedoch "
         "nicht weiter vorliegend insoweit hinreichend Tatverdacht Gericht Antrag").split()
rnd = random.Random(7)
W, H = 595, 842
toc.append([1, "Schlussbericht", doc.page_count + 1])
first = doc.page_count + 1
expected = []
fn_no = 1
for k in range(17):
    p = doc.new_page(width=W, height=H)
    if k == 0:
        p.insert_text((60, 70), "Schlussbericht", fontsize=16, fontname="hebo")
    y = 100
    marks = []
    for i in range(44):
        line = " ".join(rnd.choice(WORDS) for _ in range(11))
        if i % 7 == 3 and len(marks) < 6:
            line += f" {fn_no + len(marks)}"
            marks.append(1)
        p.insert_text((60, y), line[:88], fontsize=11)
        y += 14
    y = 735
    p.draw_line((60, y - 12), (250, y - 12), width=0.5)
    for j in range(6):
        a, b = rnd.sample(POOL, 2)
        txt = f"{fn_no} Vgl. {a[0]}; {b[0]}."
        p.insert_text((60, y), txt, fontsize=8)
        expected.append([doc.page_count, fn_no, a[1], b[1]])
        fn_no += 1
        y += 10
    p.insert_text((W / 2 - 5, 820), str(k + 1), fontsize=9)
doc.set_toc(toc)
out = here / "print"
out.mkdir(exist_ok=True)
doc.save(out / "bench_17_text.pdf")
subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dNoOutputFonts",
                f"-sOutputFile={out / 'bench_17.pdf'}", str(out / "bench_17_text.pdf")], check=True)
(out / "bench_17.json").write_text(json.dumps({"from": first, "to": first + 16,
                                               "targets": sorted(t for e in expected for t in e[2:])}))
print("Schlussdokument: PDF-Seiten", first, "bis", first + 16, "–", len(expected) * 2, "Verweise")
