#!/usr/bin/env python3
"""Packs the game as brushstrings.zip for itch.io. Usage: python3 packen.py [target.zip]"""
import pathlib, re, sys, zipfile

hier = pathlib.Path(__file__).resolve().parent
ziel = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else hier.parent / 'brushstrings.zip')
dateien = [hier / 'index.html', hier / 'stil.css'] + [f for d in ('js', 'samples', 'schrift') for f in sorted((hier / d).iterdir()) if f.is_file() and not f.name.startswith('.')]
with zipfile.ZipFile(ziel, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for f in dateien:
        inhalt = f.read_bytes()
        if f.name == 'index.html':  # this entry only matters on claude.ai
            inhalt = re.sub(rb'<meta name="claude:[^\n]*\n', b'', inhalt)
        z.writestr(f.relative_to(hier).as_posix(), inhalt)
print(ziel, len(dateien), 'files', round(ziel.stat().st_size / 1e6, 1), 'MB')
