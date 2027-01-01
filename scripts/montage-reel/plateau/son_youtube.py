"""La bande son d'une vidéo YouTube : python son_youtube.py dossier image.mp4 sons.json sortie.mp4

Les bruitages viennent du moteur, posés sur les gestes (sons.json). Les musiques, 1 par partie, sont dans dossier/son.json :
[["premiers mots", "ambiance ou non", écart en dB], ...]. Dans les références, la musique s'arrête avec l'intro : « non » dès qu'il explique.
"""
import json
import pathlib
import sys

ICI = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(ICI.parent), str(ICI.parent / "serie")]
import bande_son as B  # noqa: E402

d, image, sons, sortie = pathlib.Path(sys.argv[1]), *sys.argv[2:5]
mots, voix, j = json.loads((d / "mots.json").read_text()), str(d / "voix.wav"), d / "son.json"
parts = json.loads(j.read_text()) if j.exists() else []
mus = B.par_parties(parts, mots, len(B.lire(voix)) / B.SR) if parts else None
B.poser(voix, [tuple(x) for x in json.loads(pathlib.Path(sons).read_text())], mots, {"musique": "non"}, sortie, image, mus)
