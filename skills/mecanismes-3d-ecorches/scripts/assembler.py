#!/usr/bin/env python3
"""Assemble un mécanisme (.js) et le noyau 3D en UN fichier HTML autonome (hors ligne).
Usage : python3 assembler.py mecanisme.js sortie.html"""
import html, pathlib, re, sys

A = pathlib.Path(__file__).resolve().parent.parent / "assets"
if len(sys.argv) != 3:
    sys.exit(__doc__)
src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
if "definirMecanisme(" not in src:
    sys.exit("Le fichier doit appeler definirMecanisme(...) ; voir references/api.md")
m = re.search(r"titre:\s*(['\"`])(.+?)\1", src)
sur = lambda s: re.sub(r"</(script)", r"<\\/\1", s, flags=re.I)
page = (A / "gabarit.html").read_text(encoding="utf-8")
for cle, v in {"{{TITRE}}": html.escape(m[2] if m else "Mécanisme"),
               "{{NOYAU}}": sur((A / "noyau.min.js").read_text(encoding="utf-8")),
               "{{MECANISME}}": sur(src)}.items():
    page = page.replace(cle, v, 1)
s = pathlib.Path(sys.argv[2]); s.parent.mkdir(parents=True, exist_ok=True)
s.write_text(page, encoding="utf-8")
print(f"{s} : {s.stat().st_size/1024:.0f} Ko")
