"""Prépare un rush pour le plateau : les images, sa silhouette découpée, son visage et le son.

    ~/.cache/ep-montage/venv/bin/python scripts/montage-reel/plateau/preparer.py rush.mp4 dossier [de] [a]

Crée dossier/f (images), dossier/m (silhouettes), dossier/son.wav et dossier/rush.json.
Le découpage suit la personne d'une image à l'autre : on ne saute aucune image.
"""
import json
import pathlib
import subprocess
import sys

import cv2
import numpy as np
import onnxruntime as o

C = pathlib.Path.home() / ".cache/ep-montage/modeles"
W, H, FPS = 1080, 1920, 30


def visage(d, n):
    """Le haut des cheveux vient de la silhouette, le menton du visage : c'est ce qui cadre la carte."""
    det = cv2.FaceDetectorYN.create(str(C / "yunet.onnx"), "", (540, 960), 0.7)
    r = []
    for i in range(1, n + 1, max(1, n // 24)):
        _, f = det.detect(cv2.resize(cv2.imread(str(d / f"f/{i:05d}.jpg")), (540, 960)))
        if f is None:
            continue
        x, y, w, h = max(f, key=lambda q: q[2])[:4] * 2
        m = cv2.imread(str(d / f"m/{i:05d}.webp"), cv2.IMREAD_UNCHANGED)[..., 3]
        m = cv2.resize(m, (W, H))
        c = np.where((m[:, int(x + w * .25):int(x + w * .75)] > 128).mean(1) > .3)[0]
        r.append((x + w / 2, c[0] if len(c) else y - h * .3, y + h))
    if not r:
        sys.exit("Aucun visage trouvé : vérifie que la vidéo est debout.")
    x, haut, menton = np.median(r, 0)
    return dict(x=round(float(x)), cheveux=round(float(haut)), menton=round(float(menton)))


def main(rush, dossier, de=0., a=None):
    d = pathlib.Path(dossier)
    for s in "fm":
        (d / s).mkdir(parents=True, exist_ok=True)
    coupe = ["-ss", str(de)] + (["-t", str(float(a) - float(de))] if a else [])
    subprocess.run(["ffmpeg", "-v", "error", "-y", *coupe, "-i", rush, "-vf", f"fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}", "-q:v", "2", str(d / "f/%05d.jpg")], check=True)
    if "audio" in subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv", rush], capture_output=True, text=True).stdout:
        subprocess.run(["ffmpeg", "-v", "error", "-y", *coupe, "-i", rush, "-vn", "-ac", "2", "-ar", "48000", str(d / "son.wav")], check=True)
    fs = sorted((d / "f").glob("*.jpg"))
    s = o.InferenceSession(str(C / "rvm.onnx"), providers=["CPUExecutionProvider"])
    e = [np.zeros((1, 1, 1, 1), np.float32)] * 4
    for f in fs:
        im = cv2.imread(str(f))
        x = (cv2.cvtColor(cv2.resize(im, (W // 2, H // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32) / 255).transpose(2, 0, 1)[None]
        _, m, *e = s.run(None, dict(src=x, r1i=e[0], r2i=e[1], r3i=e[2], r4i=e[3], downsample_ratio=np.array([.5], np.float32)))
        m = np.clip((m[0, 0] - .06) / .88, 0, 1)  # le bord un peu resserré : pas de liseré du mur autour des cheveux
        z = np.zeros((*m.shape, 4), np.uint8)
        z[..., 3] = (m * 255).astype(np.uint8)
        cv2.imwrite(str(d / f"m/{f.stem}.webp"), z, [cv2.IMWRITE_WEBP_QUALITY, 92])
    r = dict(images=len(fs), duree=len(fs) / FPS, visage=visage(d, len(fs)))
    (d / "rush.json").write_text(json.dumps(r))
    print(r)


if __name__ == "__main__":
    main(*sys.argv[1:])
