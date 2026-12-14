"""Erzeugt eine synthetische Test-Akte für den Blatt-Verlinker.

Aufbau (PDF-Seiten 1-basiert):
  Leitakte (LA)     S. 1–40   Blatt 1–24, dann Sprung: 26–41 (Blatt 25 fehlt); Blatt 10–13 nur Scan
  Fallakte (FA)     S. 41–60  Blatt 1–10, Rückseiten mitgescannt (2 Seiten/Blatt)
  Sonderheft 1      S. 61–68  Blatt 1–8, komplett Scan (keine Textebene)
  Band II           S. 69–83  Blatt 201–215
  Abschlussbericht  S. 84–85  Fußnoten mit Blattverweisen
Erwartete Linkziele stehen in test/expected.json.
"""
import json
import sys
from pathlib import Path

import pymupdf

W, H = 595, 842
out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
doc = pymupdf.open()
toc = []


def text_page(lines, stamp=None, extra=None):
    page = doc.new_page(width=W, height=H)
    if stamp is not None:
        page.insert_text((W - 70, 40), str(stamp), fontsize=14, fontname="hebo")
    if extra:
        for pos, s in extra:
            page.insert_text(pos, s, fontsize=11)
    y = 120
    for line in lines:
        page.insert_text((60, y), line, fontsize=11)
        y += 16
    return page


def scan_page(lines, stamp=None):
    tmp = pymupdf.open()
    p = tmp.new_page(width=W, height=H)
    if stamp is not None:
        p.insert_text((W - 70, 40), str(stamp), fontsize=14, fontname="hebo")
    y = 120
    for line in lines:
        p.insert_text((60, y), line, fontsize=11)
        y += 16
    pix = p.get_pixmap(dpi=60)
    page = doc.new_page(width=W, height=H)
    page.insert_image(page.rect, pixmap=pix)
    return page


# Leitakte
toc.append([1, "Leitakte", 1])
la_blaetter = list(range(1, 25)) + list(range(26, 42))
for n in la_blaetter:
    lines = [f"Leitakte – Schriftstück auf Blatt {n}", "Lorem ipsum dolor sit amet."]
    if 10 <= n <= 13:
        scan_page(lines, stamp=n)
    elif n == 20:
        # Störzahl oben rechts (weiter von der Ecke entfernt als der Stempel)
        text_page(lines, stamp=n, extra=[((W - 200, 70), "99")])
    else:
        text_page(lines, stamp=n, extra=[((W / 2, H - 40), "3")])  # Seitenzahl unten: darf nicht stören

# Fallakte mit Rückseiten
toc.append([1, "Fallakte", doc.page_count + 1])
for n in range(1, 11):
    text_page([f"Fallakte Blatt {n} – Vorderseite"], stamp=n)
    text_page([f"Fallakte Blatt {n} – Rückseite"])

# Sonderheft 1 – reiner Scan
toc.append([1, "Sonderheft 1", doc.page_count + 1])
for n in range(1, 9):
    scan_page([f"Sonderheft 1 Blatt {n}"], stamp=n)

# Band II
toc.append([1, "Band II", doc.page_count + 1])
for n in range(201, 216):
    text_page([f"Band II Blatt {n}"], stamp=n)

# Abschlussbericht
toc.append([1, "Abschlussbericht", doc.page_count + 1])
p = doc.new_page(width=W, height=H)
p.insert_text((60, 80), "Abschlussbericht", fontsize=16, fontname="hebo")
body = [
    "Der Beschuldigte wurde vernommen.1 Die Durchsuchung ergab Hinweise.2",
    "Weitere Zeugen wurden gehört.3 Die Akte enthält einen Vermerk.4",
    "Ein Sonderband wurde nicht angelegt.5 Ein Vermerk liegt als Scan vor.6",
]
y = 120
for line in body:
    p.insert_text((60, y), line, fontsize=11)
    y += 16
footnotes = [
    "1 LA Bl. 12; FA Bl. 3R, 5 f.; SH 1 Bl. 2-4.",
    "2 Bd. II Bl. 207 ff.",
    "3 LA Bl. 30, 32, 40.",
    "4 Vgl. Bl. 15 d.A.",
    "5 SB II Bl. 3.",
    "6 Vermerk vom 3.4.2020, LA Bl. 11 (Scan).",
]
y = 700
p.draw_line((60, y - 14), (250, y - 14), width=0.5)
for fn in footnotes:
    p.insert_text((60, y), fn, fontsize=8)
    y += 11

p = doc.new_page(width=W, height=H)
lines = [
    "Fortsetzung des Berichts. Siehe hierzu die Leitakte",
    "Bl. 26 sowie Band II, Bl. 210 und LA Bl. 25.7",
]
y = 120
for line in lines:
    p.insert_text((60, y), line, fontsize=11)
    y += 16
p.insert_text((60, 760), "7 Zur Rückseite: Bl. 5 R; LA Bd. II Bl. 9.", fontsize=8)

doc.set_toc(toc)
pdf_path = out_dir / "test_akte.pdf"
doc.save(pdf_path)


def la(n):
    return n if n <= 24 else n - 1


expected = {
    # PDF-Seite der Fundstelle -> Liste (Verweistext, Zielseite oder None)
    "84": [["LA 12", la(12)], ["FA 3R", 41 + 2 * 2 + 1], ["FA 5", 41 + 2 * 4], ["SH1 2", 62], ["SH1 4", 64],
           ["BdII 207", 69 + 6], ["LA 30", la(30)], ["LA 32", la(32)], ["LA 40", la(40)], ["Std 15", 15],
           ["SB II 3", None], ["LA 11", 11]],
    "85": [["LA 26", la(26)], ["BdII 210", 69 + 9], ["LA 25 (unklar)", 25], ["Std 5R", 5], ["LA Bd II 9", None]],
}
(out_dir / "expected.json").write_text(json.dumps(expected, indent=1))
print(pdf_path, doc.page_count, "Seiten")

# Variante: Schlussdokument nur als Scan (Bild ohne Textebene), für den OCR-Test.
# Leicht gedreht und in Graustufen bei 200 dpi – wie ein echter Bürokopierer.
scan = pymupdf.open(pdf_path)
for pno in (83, 84):
    pix = scan[pno].get_pixmap(dpi=200, colorspace=pymupdf.csGRAY)
    page = scan.new_page(pno=pno, width=W, height=H)
    page.insert_image(page.rect, pixmap=pix, rotate=0)
    scan.delete_page(pno + 1)
scan.set_toc(toc)
scan_path = out_dir / "test_akte_scan.pdf"
scan.save(scan_path)
print(scan_path, scan.page_count, "Seiten (Schlussdokument gescannt)")
