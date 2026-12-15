"""Testakte mit Blattzahl im schwarzen Kasten oben rechts (weiße Ziffern) und darunter „Seite k“
(Seite innerhalb des einzelnen Schriftstücks – darf NICHT als Blattzahl gelten).

  python3 test/make_box_pdf.py  → test/print/box_text.pdf   (mit Textebene)
                                  test/print/box_kurven.pdf (Text als Kurven, wie „Drucken als PDF“)
                                  test/print/box_scan.pdf   (Seiten als Bild, 200 dpi)
                                  test/print/box.json       (erwartete Linkziele)
Aufbau: LA S. 1–29 = Bl. 1–14, 16–30 (Bl. 15 fehlt) · Bd. II S. 30–44 = Bl. 201–215 · Schlussbericht S. 45–47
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
rnd = random.Random(3)
doc = pymupdf.open()
toc = []


def akte_page(blatt, seite, title):
    p = doc.new_page(width=W, height=H)
    # schwarzer Kasten mit weißer Blattzahl
    box = pymupdf.Rect(W - 100, 20, W - 30, 46)
    p.draw_rect(box, color=(0, 0, 0), fill=(0, 0, 0))
    s = str(blatt)
    tw = pymupdf.get_text_length(s, fontname="hebo", fontsize=15)
    p.insert_text((box.x0 + (box.width - tw) / 2, box.y1 - 7), s, fontsize=15, fontname="hebo", color=(1, 1, 1))
    # darunter die Seitenzahl des Schriftstücks
    p.insert_text((W - 100, 66), f"Seite {seite}", fontsize=10)
    p.insert_text((60, 110), title, fontsize=13, fontname="hebo")
    y = 140
    for _ in range(18):
        p.insert_text((60, y), "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod.", fontsize=11)
        y += 16


def akte(blaetter, label):
    toc.append([1, label, doc.page_count + 1])
    i = 0
    nr = 1
    while i < len(blaetter):
        n = rnd.randint(1, 4)  # Schriftstück mit 1–4 Seiten
        for k in range(n):
            if i >= len(blaetter):
                break
            akte_page(blaetter[i], k + 1, f"{label} – Schriftstück {nr}")
            i += 1
        nr += 1


la = list(range(1, 15)) + list(range(16, 31))
akte(la, "Leitakte")
akte(list(range(201, 216)), "Band II")
page_of = {("LA", b): i + 1 for i, b in enumerate(la)}
page_of.update({("BD2", b): 30 + (b - 201) for b in range(201, 216)})

refs = [("LA Bl. 12", ("LA", 12)), ("LA Bl. 20", ("LA", 20)), ("Bd. II Bl. 205", ("BD2", 205)),
        ("LA Bl. 30", ("LA", 30)), ("Bl. 16 d.A.", ("LA", 16)), ("Bd. II Bl. 214", ("BD2", 214)),
        ("LA Bl. 25", ("LA", 25)), ("LA Bl. 3", ("LA", 3))]
toc.append([1, "Schlussbericht", doc.page_count + 1])
first = doc.page_count + 1
targets = []
fn = 1
for k in range(3):
    p = doc.new_page(width=W, height=H)
    y = 100
    for _ in range(30):
        p.insert_text((60, y), "Der Zeuge bestätigte die Angaben im Wesentlichen; insoweit besteht Tatverdacht.", fontsize=11)
        y += 15
    y = 735
    p.draw_line((60, y - 12), (250, y - 12), width=0.5)
    for j in range(4):
        a, b = refs[(k * 4 + j) % len(refs)], refs[(k * 4 + j + 3) % len(refs)]
        p.insert_text((60, y), f"{fn} Vgl. {a[0]}; {b[0]}.", fontsize=8)
        targets += [page_of[a[1]], page_of[b[1]]]
        fn += 1
        y += 10
doc.set_toc(toc)
doc.save(out / "box_text.pdf")
subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dNoOutputFonts",
                f"-sOutputFile={out / 'box_kurven.pdf'}", str(out / "box_text.pdf")], check=True)
scan = pymupdf.open()
for pg in doc:
    pix = pg.get_pixmap(dpi=200, colorspace=pymupdf.csGRAY)
    sp = scan.new_page(width=W, height=H)
    sp.insert_image(sp.rect, pixmap=pix)
scan.set_toc(toc)
scan.save(out / "box_scan.pdf", deflate=True)
(out / "box.json").write_text(json.dumps({"from": first, "to": first + 2, "targets": sorted(targets)}))
print("Akte", doc.page_count, "Seiten; Schlussbericht ab", first, "–", len(targets), "Verweise")
