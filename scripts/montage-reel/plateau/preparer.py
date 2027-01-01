"""Prépare un rush pour le plateau : les images, sa silhouette découpée, son visage et le son.

    ~/.cache/ep-montage/venv/bin/python scripts/montage-reel/plateau/preparer.py rush.mp4 dossier [de] [a] [--moments 0-3,24.2-28]

Crée dossier/f (images), dossier/m (silhouettes), dossier/son.wav et dossier/rush.json.
Le découpage suit la personne d'une image à l'autre : on ne saute aucune image.
--moments : découper seulement quand un texte passe derrière sa tête (les pièces « derriere » de film.js). 
"""
import json
import multiprocessing
import os
import pathlib
import subprocess
import sys

import cv2
import numpy as np
import onnxruntime as o

C = pathlib.Path.home() / ".cache/ep-montage/modeles"
W, H, FPS = 1080, 1920, 30


def decouper(lot):
    """Un morceau de la silhouette. 10 images d'élan avant : la découpe a besoin d'en voir quelques-unes pour être nette."""
    d, x, y = pathlib.Path(lot[0]), lot[1], lot[2]
    cv2.setNumThreads(1)
    q = o.SessionOptions()
    q.intra_op_num_threads = q.inter_op_num_threads = 1
    s = o.InferenceSession(str(C / "rvm.onnx"), q, providers=["CPUExecutionProvider"])
    e = [np.zeros((1, 1, 1, 1), np.float32)] * 4
    for i in range(max(0, x - 10), y):
        im = cv2.imread(str(d / f"f/{i + 1:05d}.jpg"), cv2.IMREAD_REDUCED_COLOR_2)
        _, m, *e = s.run(None, dict(src=(cv2.cvtColor(im, cv2.COLOR_BGR2RGB).astype(np.float32) / 255).transpose(2, 0, 1)[None], r1i=e[0], r2i=e[1], r3i=e[2], r4i=e[3], downsample_ratio=np.array([.5], np.float32)))
        if i < x:
            continue
        m = np.clip((m[0, 0] - .06) / .88, 0, 1)  # le bord un peu resserré : pas de liseré du mur autour des cheveux
        z = np.zeros((*m.shape, 4), np.uint8)
        z[..., 3] = (m * 255).astype(np.uint8)
        cv2.imwrite(str(d / f"m/{i + 1:05d}.webp"), z, [cv2.IMWRITE_WEBP_QUALITY, 92])


def visage(d, n, ici):
    """Le haut des cheveux vient de la silhouette, le menton du visage : c'est ce qui cadre la carte."""
    det = cv2.FaceDetectorYN.create(str(C / "yunet.onnx"), "", (540, 960), 0.7)
    r = []
    for i in ici[::max(1, len(ici) // 24)]:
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


def main(rush, dossier, de=0., a=None, moments=None):
    d = pathlib.Path(dossier)
    for s in "fm":
        (d / s).mkdir(parents=True, exist_ok=True)
    coupe = ["-ss", str(de)] + (["-t", str(float(a) - float(de))] if a else [])
    subprocess.run(["ffmpeg", "-v", "error", "-y", *coupe, "-i", rush, "-vf", f"fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}", "-q:v", "2", str(d / "f/%05d.jpg")], check=True)
    if "audio" in subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv", rush], capture_output=True, text=True).stdout:
        subprocess.run(["ffmpeg", "-v", "error", "-y", *coupe, "-i", rush, "-vn", "-ac", "2", "-ar", "48000", str(d / "son.wav")], check=True)
    fs = sorted((d / "f").glob("*.jpg"))
    plages = [(int(float(x) * FPS), min(len(fs), int(float(y) * FPS) + 3)) for x, y in (m.split("-") for m in moments.split(","))] if moments else [(0, len(fs))]
    ici = sorted({i for x, y in plages for i in range(x, y)})
    # 4 morceaux à la fois, 1 cœur chacun : 2 à 3 fois plus rapide qu'1 seul calcul sur 4 cœurs.
    lots = [(str(d), x + k, min(y, x + k + 120)) for x, y in plages for k in range(0, y - x, 120)]
    with multiprocessing.Pool(min(4, os.cpu_count())) as p:
        p.map(decouper, lots, chunksize=1)
    r = dict(images=len(fs), decoupe=plages, duree=len(fs) / FPS, visage=visage(d, len(fs), [i + 1 for i in ici]))
    (d / "rush.json").write_text(json.dumps(r))
    print(r)


if __name__ == "__main__":
    A = sys.argv[1:]
    m = A.index("--moments") if "--moments" in A else len(A)
    main(*A[:m], moments=A[m + 1] if m < len(A) else None)
