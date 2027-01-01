"""Sort de la vidéo couchée les images dont le montage a besoin, et sa silhouette là où un mot passe derrière lui.

    ~/.cache/ep-montage/venv/bin/python images_youtube.py base.mp4 dossier '{"images": [[0, 900]], "masques": [[120, 180]]}'

Les nombres sont des numéros d'images. Ce qui existe déjà n'est pas refait.
"""
import json
import pathlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np

L, H, FPS, ECHAUFFE = 1920, 1080, 30, 12  # le découpage a besoin de quelques images d'avant pour se caler


def sortir(a):
    base, d, i, j = a
    faire = [k for k in range(i, j) if not (d / f"f/{k + 1:06d}.jpg").exists()]
    if faire:  # les couleurs : la vidéo est en bt709, un jpg se lit en bt601
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(0, faire[0] / FPS - .0005):.5f}", "-i", str(base), "-frames:v", str(faire[-1] + 1 - faire[0]), "-vf", "scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj444p", "-q:v", "2", "-start_number", str(faire[0] + 1), str(d / "f/%06d.jpg")], check=True)


def decouper(d, i, j):
    import onnxruntime as o
    if all((d / f"m/{k + 1:06d}.webp").exists() for k in range(i, j)):
        return
    s, e = o.InferenceSession(str(pathlib.Path.home() / ".cache/ep-montage/modeles/rvm.onnx"), providers=["CPUExecutionProvider"]), [np.zeros((1, 1, 1, 1), np.float32)] * 4
    for k in [i] * ECHAUFFE + list(range(i, j)):
        x = cv2.resize(cv2.imread(str(d / f"f/{k + 1:06d}.jpg")), (L // 2, H // 2), interpolation=cv2.INTER_AREA)
        x = (cv2.cvtColor(x, cv2.COLOR_BGR2RGB).astype(np.float32) / 255).transpose(2, 0, 1)[None]
        _, m, *e = s.run(None, dict(src=x, r1i=e[0], r2i=e[1], r3i=e[2], r4i=e[3], downsample_ratio=np.array([.5], np.float32)))
        z = np.zeros((H // 2, L // 2, 4), np.uint8)
        z[..., 3] = np.clip((m[0, 0] - .06) / .88, 0, 1) * 255
        cv2.imwrite(str(d / f"m/{k + 1:06d}.webp"), z, [cv2.IMWRITE_WEBP_QUALITY, 92])


if __name__ == "__main__":
    base, d, plan = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), json.loads(sys.argv[3])
    for s in "fm":
        (d / s).mkdir(parents=True, exist_ok=True)
    bouts = [(base, d, k, min(j, k + 300)) for i, j in plan["images"] for k in range(i, j, 300)]
    with ThreadPoolExecutor(3) as e:
        list(e.map(sortir, bouts))
    for i, j in plan["masques"]:
        decouper(d, i, j)
