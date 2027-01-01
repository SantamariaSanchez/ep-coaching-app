"""Regarder une vidéo de référence comme on l'entend : chaque image, et dessous le mot dit à cet instant (en jaune quand il commence).

python mot_image.py video.mp4 planche.jpg [--ips 5] [--colonnes 14] [--de 0] [--a 11] [--large 140] [--cadre 1006:566:111:0]

C'est comme ça qu'on a vu, le 31/12/2026, que le texte arrive avant la voix. Les vidéos et les planches restent hors du dépôt.
"""
import argparse, json, pathlib, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ICI = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ICI))


def mots_de(video):
    garde = pathlib.Path(str(video) + ".mots.json")
    if not garde.exists():
        import transcrire
        garde.write_text(json.dumps(transcrire.entendre(str(video)), ensure_ascii=False))
    return json.loads(garde.read_text())


def planche(video, sortie, ips=5, colonnes=14, de=0.0, a=11.0, large=140, cadre=None):
    infos = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:stream_side_data=rotation", "-of", "json", video], capture_output=True, text=True, check=True)
    s = json.loads(infos.stdout)["streams"][0]
    l, h = s["width"], s["height"]
    if any(abs(int(d.get("rotation", 0))) == 90 for d in s.get("side_data_list", [])):
        l, h = h, l
    coupe = ""
    if cadre:  # un enregistrement d'écran : on ne garde que la vidéo (l:h:x:y)
        l, h = map(int, cadre.split(":")[:2])
        coupe = f"crop={cadre},"
    haut = round(large * h / l / 2) * 2
    brut = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(de), "-t", str(a - de), "-i", video, "-vf", f"{coupe}fps={ips},scale={large}:{haut}", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    vues, mots, pas = np.frombuffer(brut, np.uint8).reshape(-1, haut, large, 3), mots_de(video), haut + 20
    police = ImageFont.truetype(str(next(pathlib.Path("/usr/share/fonts").rglob("DejaVuSans-Bold.ttf"))), 13)
    im = Image.new("RGB", (colonnes * large, -(-len(vues) // colonnes) * pas), "black")
    d = ImageDraw.Draw(im)
    for i, v in enumerate(vues):
        t, x, y = de + i / ips, i % colonnes * large, i // colonnes * pas
        im.paste(Image.fromarray(v), (x, y))
        m = [k for k in mots if k["debut"] <= t + 0.5 / ips and t < k["fin"] + 0.05]
        neuf = m and m[-1]["debut"] > t - 0.5 / ips
        d.text((x + 2, y + pas - 18), f"{t:.1f} {m[-1]['texte'] if m else '...'}", font=police, fill="#ffdd33" if neuf else "#999")
    im.save(sortie, quality=82)
    return im.size


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("video"), p.add_argument("sortie")
    p.add_argument("--ips", type=float, default=5), p.add_argument("--colonnes", type=int, default=14)
    p.add_argument("--de", type=float, default=0), p.add_argument("--a", type=float, default=11)
    p.add_argument("--large", type=int, default=140), p.add_argument("--cadre")
    o = p.parse_args()
    print(o.sortie, planche(o.video, o.sortie, o.ips, o.colonnes, o.de, o.a, o.large, o.cadre))
