#!/usr/bin/env python3
"""Schreibt bilder/masse.json: Seitenverhältnis (Höhe/Breite) jedes Fotos.
Braucht die Hütten-Ansicht, um die Plakatwand vorab zu berechnen.
Nach neuen Fotos ausführen:  python3 werkzeug/masse.py"""
import glob, json, os
from PIL import Image, ImageOps
os.chdir(os.path.join(os.path.dirname(__file__), ".."))
m = {}
for f in sorted(glob.glob("bilder/**/*.*", recursive=True)):
    if f.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
        w, h = ImageOps.exif_transpose(Image.open(f)).size
        m["/" + f] = round(h / w, 4)
open("bilder/masse.json", "w").write(json.dumps(m, ensure_ascii=False, indent=0) + "\n")
print(len(m), "Fotos")
