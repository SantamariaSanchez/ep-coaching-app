"""Détoure la personne sur toute la vidéo, pour poser des mots et des objets derrière elle.

    python detourer.py reel [première dernière [épaules]]      images de reel/f/rush, numérotées à partir de 1

Environ 0,6 s par image : le lancer dès que le rush arrive, pendant l'écriture du montage.
Épaules : la ligne, en pixels, où commence le col de la veste (900 par défaut).
Sorties : reel/f/cut/0001.webp (la personne seule) et reel/contour.json (le tour de sa silhouette).
"""
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

MODELES = os.path.expanduser("~/.cache/ep-montage/modeles/")
S = {}


def brut(lot):
    """1 image sur 2 passe dans le modèle fin, les autres prennent la moyenne des voisines."""
    import onnxruntime as o
    so = o.SessionOptions()
    so.intra_op_num_threads = 2
    s = o.InferenceSession(MODELES + "isnet.onnx", so, providers=["CPUExecutionProvider"])
    nom = s.get_inputs()[0].name
    for q in lot:
        if os.path.exists(f"f/alpha/{q:04d}.png"):
            continue
        im = cv2.resize(cv2.imread(f"f/rush/{q:04d}.jpg"), (1024, 1024), interpolation=cv2.INTER_AREA)
        p = cv2.cvtColor(im, cv2.COLOR_BGR2RGB).astype(np.float32) / 255 - 0.5
        m = np.squeeze(s.run(None, {nom: p.transpose(2, 0, 1)[None]})[0])
        cv2.imwrite(f"f/alpha/{q:04d}.png", ((m - m.min()) / (m.max() - m.min() + 1e-6) * 255).astype(np.uint8))


def corps(im):
    """Le modèle fin oublie parfois la veste : celui-ci voit tout le corps, utile sous les épaules seulement."""
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision as v
    if "s" not in S:
        S["s"] = v.ImageSegmenter.create_from_options(v.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path=MODELES + "selfie.tflite"), output_confidence_masks=True))
    r = S["s"].segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(im, cv2.COLOR_BGR2RGB)))
    return cv2.resize(np.squeeze(r.confidence_masks[-1].numpy_view()).astype(np.float32), (1080, 1920))


def alpha(n, a, b):
    n = min(b, max(a, n))
    v = [x for x in (n, n - 1, n + 1) if os.path.exists(f"f/alpha/{x:04d}.png")]
    v = v[:1] if v and v[0] == n else v
    return sum(cv2.imread(f"f/alpha/{x:04d}.png", 0).astype(np.float32) for x in v) / len(v) / 255


def finir(arg):
    q, A, B, epaules = arg
    cv2.setNumThreads(1)
    m = 0.6 * alpha(q, A, B) + 0.2 * alpha(q - 1, A, B) + 0.2 * alpha(q + 1, A, B)
    im = cv2.imread(f"f/rush/{q:04d}.jpg")
    a = np.clip((cv2.resize(m, (1080, 1920), interpolation=cv2.INTER_CUBIC) - 0.3) / 0.6, 0, 1)
    _, l, s, _ = cv2.connectedComponentsWithStats((a > 0.4).astype(np.uint8))
    a *= cv2.dilate((l == 1 + int(np.argmax(s[1:, 4]))).astype(np.uint8), np.ones((25, 25)))
    c = np.clip((cv2.GaussianBlur(corps(im), (0, 0), 5) - 0.45) / 0.25, 0, 1)
    # Fondu de 60 lignes sous la mâchoire, puis tout ce qui est sous la veste est la veste.
    a = np.maximum(a, c * np.clip((np.arange(1920) - epaules) / 60, 0, 1)[:, None])
    a[epaules + 260:] = np.maximum.accumulate(a[epaules + 260:], 0)
    # La couleur du mur reste dans les cheveux et les bords : on la remplace par celle de la personne, prise juste à côté.
    f = im.astype(np.float32)
    d = cv2.erode((a > 0.97).astype(np.uint8), np.ones((7, 7))).astype(np.float32)
    flou = lambda x: cv2.resize(cv2.GaussianBlur(cv2.resize(x, (540, 960)), (0, 0), 4.5), (1080, 1920))
    num, den = flou(f * d[..., None]), flou(d)[..., None]
    w = (np.clip((1 - a) * 1.7, 0, 1) * (den[..., 0] > 0.004))[..., None]
    propre = np.where(den > 0.004, num / np.maximum(den, 1e-4), f)
    cv2.imwrite(f"f/cut/{q:04d}.webp", np.dstack([(f * (1 - w) + propre * w).clip(0, 255), a * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    e = cv2.GaussianBlur(cv2.dilate((a > 0.5).astype(np.uint8) * 255, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61))), (0, 0), 16)
    c = max(cv2.findContours((e > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[:, 0]
    c = c[(c[:, 1] < epaules + 250) & (c[:, 0] > 2) & (c[:, 0] < 1077)]
    t = c[c[:, 1].argmin(), 0]
    g, r = c[c[:, 0] <= t], c[c[:, 0] > t]
    x = np.vstack([g[np.argsort(-g[:, 1], kind="stable")], r[np.argsort(r[:, 1], kind="stable")]])
    return q, x[np.linspace(0, len(x) - 1, 46).astype(int)].tolist()


if __name__ == "__main__":
    os.chdir(sys.argv[1])
    A, B = map(int, sys.argv[2:4]) if len(sys.argv) > 3 else (1, len(os.listdir("f/rush")))
    E = int(sys.argv[4]) if len(sys.argv) > 4 else 900
    for x in ("f/alpha", "f/cut"):
        os.makedirs(x, exist_ok=True)
    L = sorted({*range(A, B + 1, 2), B})
    with ProcessPoolExecutor(2) as e:
        list(e.map(brut, [L[: len(L) // 2], L[len(L) // 2:]]))
    with ProcessPoolExecutor(4) as e:
        json.dump(dict(e.map(finir, [(q, A, B, E) for q in range(A, B + 1)], chunksize=8)), open("contour.json", "w"))
    print(B - A + 1, "images détourées")
