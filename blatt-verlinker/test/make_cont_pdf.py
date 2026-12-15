"""Durchgehende Akte (ein Aktenteil) mit Blattzahl im schwarzen Kasten – mit typischen Störungen:
  * Lücken in der Blattzählung (Bl. 41–45 fehlen, Bl. 120–122 fehlen)
  * einzelne Seiten ohne Kasten (nur „Seite k“, z. B. eingeheftete Anlagen)
  * ein Deckblatt mitten in der Akte mit eigener „1“ im Kasten (Ausreißer)
Schlussbericht: Randverweise untereinander links neben dem Fließtext („Bl. 150“, „Bl. 102“, „Bl. 144, 146“, „Bl. 5“) und Fußnoten.

  python3 test/make_cont_pdf.py → test/print/cont_kurven.pdf (Text als Kurven, ohne Lesezeichen) + cont.json
"""
import json
import subprocess
from pathlib import Path

import pymupdf

W, H = 595, 842
here = Path(__file__).parent
out = here / "print"
out.mkdir(exist_ok=True)
doc = pymupdf.open()


def page(box=None, seite=None, title=""):
    p = doc.new_page(width=W, height=H)
    if box is not None:
        r = pymupdf.Rect(W - 100, 20, W - 30, 46)
        p.draw_rect(r, color=(0, 0, 0), fill=(0, 0, 0))
        s = str(box)
        tw = pymupdf.get_text_length(s, fontname="hebo", fontsize=15)
        p.insert_text((r.x0 + (r.width - tw) / 2, r.y1 - 7), s, fontsize=15, fontname="hebo", color=(1, 1, 1))
    if seite is not None:
        p.insert_text((W - 100, 66), f"Seite {seite}", fontsize=10)
    p.insert_text((60, 110), title, fontsize=13, fontname="hebo")
    y = 140
    for _ in range(12):
        p.insert_text((60, y), "Lorem ipsum dolor sit amet, consectetur adipiscing elit.", fontsize=11)
        y += 16


blaetter = [b for b in range(1, 171) if not (41 <= b <= 45 or 120 <= b <= 122)]
page_of = {}
seite = 1
for i, b in enumerate(blaetter):
    if b == 60:
        page(box=1, title="Deckblatt Beiakte (eigene Zählung)")  # Ausreißer
    if b in (30, 31, 77, 140):
        page(box=None, seite=seite, title=f"Anlage zu Blatt {b}")  # ohne Kasten
        seite += 1
    page(box=b, seite=seite, title=f"Schriftstück, Blatt {b}")
    page_of[b] = doc.page_count
    seite = 1 if seite >= 3 else seite + 1

first = doc.page_count + 1
targets = []
margin_sets = [["Bl. 150", "Bl. 102", "Bl. 144, 146"], ["Bl. 5", "Bl. 60", "Bl. 123 f."], ["Bl. 47", "Bl. 40, 46", "Bl. 170"]]
for k in range(3):
    p = doc.new_page(width=W, height=H)
    p.insert_text((W / 2 - 10, 50), f"- {k + 1} -", fontsize=10)
    y = 100
    for i in range(38):
        p.insert_text((150, y), "aufgrund des Haftbefehls wurde der Beschuldigte am Folgetag vorgeführt", fontsize=11)
        if i in (2, 14, 26):
            txt = margin_sets[k][(i - 2) // 12]
            p.insert_text((48, y), txt, fontsize=9)
            for part in txt.replace("Bl. ", "").replace(" f.", "").split(", "):
                targets.append(page_of[int(part)])
        y += 15
    y = 735
    p.draw_line((150, y - 12), (340, y - 12), width=0.5)
    for j, ref in enumerate([("Bl. 12", 12), ("Bl. 88", 88), ("Bl. 160", 160)]):
        p.insert_text((150, y), f"{k * 3 + j + 1} Vgl. {ref[0]} d.A.", fontsize=8)
        targets.append(page_of[ref[1]])
        y += 10
doc.save(out / "cont_text.pdf")
subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dNoOutputFonts",
                f"-sOutputFile={out / 'cont_kurven.pdf'}", str(out / "cont_text.pdf")], check=True)
(out / "cont.json").write_text(json.dumps({"from": first, "to": first + 2, "targets": sorted(targets)}))
print("Akte", first - 1, "Seiten; Schlussbericht", first, "–", first + 2, ";", len(targets), "Verweise")
