"""Benchmark für Schritt 3: Akte aus test_akte.pdf (S. 1–83) + 17-seitiges Schlussdokument
mit dichtem Fließtext (≈ 45 Zeilen) und 6 Fußnoten je Seite. Danach mit Ghostscript als
„Text als Kurven“ (keine Textebene, wie viele „Drucken als PDF“-Treiber) ausgeben.

  python3 test/make_bench_pdf.py        → test/print/bench_17.pdf (+ bench_17.json mit Erwartung)
  python3 test/make_bench_pdf.py rand   → test/print/bench_rand.pdf: zusätzlich Randverweise links neben dem
                                          Fließtext; Seiten teils mit, teils ohne Fußnoten bzw. Randverweise
Voraussetzung: test/make_test_pdf.py lief vorher (test/test_akte.pdf).
"""
import json
import random
import subprocess
import sys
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
RAND = len(sys.argv) > 1 and sys.argv[1] == "rand"
NAME = "bench_rand" if RAND else "bench_17"
rnd = random.Random(7)
W, H = 595, 842
toc.append([1, "Schlussbericht", doc.page_count + 1])
first = doc.page_count + 1
expected = []
fn_no = 1
for k in range(17):
    p = doc.new_page(width=W, height=H)
    # Rand-Variante: k % 4 == 0 Fußnoten + Rand, 1 nur Rand, 2 nur Fußnoten, 3 weder noch (außer letzte Seite)
    has_fn = not RAND or k % 4 in (0, 2)
    has_rand = RAND and k % 4 in (0, 1)
    x_body = 150 if RAND else 60
    if k == 0:
        p.insert_text((x_body, 70), "Schlussbericht", fontsize=16, fontname="hebo")
    y = 100
    marks = []
    for i in range(44):
        line = " ".join(rnd.choice(WORDS) for _ in range(11))
        if has_fn and i % 7 == 3 and len(marks) < 6:
            line += f" {fn_no + len(marks)}"
            marks.append(1)
        p.insert_text((x_body, y), line[:72 if RAND else 88], fontsize=11)
        if has_rand and i % 9 == 4:
            a = rnd.choice(POOL)
            p.insert_text((48, y), a[0].replace(" d.A.", ""), fontsize=8)
            expected.append([doc.page_count, "R", a[1]])
        y += 14
    if has_fn:
        y = 735
        p.draw_line((x_body, y - 12), (x_body + 190, y - 12), width=0.5)
        for j in range(6):
            a, b = rnd.sample(POOL, 2)
            txt = f"{fn_no} Vgl. {a[0]}; {b[0]}."
            p.insert_text((x_body, y), txt, fontsize=8)
            expected.append([doc.page_count, fn_no, a[1], b[1]])
            fn_no += 1
            y += 10
    p.insert_text((W / 2 - 5, 820), str(k + 1), fontsize=9)
doc.set_toc(toc)
out = here / "print"
out.mkdir(exist_ok=True)
doc.save(out / f"{NAME}_text.pdf")
subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dNoOutputFonts",
                f"-sOutputFile={out / (NAME + '.pdf')}", str(out / f"{NAME}_text.pdf")], check=True)
targets = sorted(t for e in expected for t in e[2:])
(out / f"{NAME}.json").write_text(json.dumps({"from": first, "to": first + 16, "targets": targets}))
print(NAME, "– Schlussdokument: PDF-Seiten", first, "bis", first + 16, "–", len(targets), "Verweise",
      f"(davon Rand: {sum(1 for e in expected if e[1] == 'R')})")
