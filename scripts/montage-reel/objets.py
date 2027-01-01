"""Refait les autocollants de `objets/` depuis les illustrations de l'appli.

    ~/.cache/ep-montage/venv/bin/python scripts/montage-reel/objets.py

À relancer seulement si `lib/pics.ts` change. Chaque dessin est détouré avec
un liseré blanc : il se lit sur n'importe quelle vidéo.
"""
import os
import pathlib
import re
import subprocess

import cv2
import numpy as np
import onnxruntime as ort

R = pathlib.Path(__file__).resolve().parents[2]
O = R / "scripts/montage-reel/objets"
MODELE = pathlib.Path.home() / ".cache/ep-montage/modeles/isnet.onnx"
if not MODELE.exists():
    subprocess.run(["curl", "-fsSL", "--retry", "3", "-o", str(MODELE), "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx"], check=True)
O.mkdir(exist_ok=True)
S = ort.InferenceSession(str(MODELE))
rond = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
T, B = 512, 26  # taille, marge pour le liseré
for planche, noms in re.findall(r"(\w+): \[([^\]]+)\]", (R / "lib/pics.ts").read_text().split("} as const")[0]):
    noms = re.findall(r'"([\w-]+)"', noms)
    n = round(len(noms) ** 0.5)
    im = cv2.imread(str(R / f"public/pics/{planche}.webp"), cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4:  # planche transparente : posée sur du papier blanc
        a = im[..., 3:].astype(np.float32) / 255
        im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    c = im.shape[0] // n
    for i, nom in enumerate(noms):
        q = cv2.resize(im[i // n * c:(i // n + 1) * c, i % n * c:(i % n + 1) * c], (T - 2 * B, T - 2 * B), interpolation=cv2.INTER_LANCZOS4)
        q = cv2.copyMakeBorder(q, B, B, B, B, cv2.BORDER_CONSTANT, value=(255, 255, 255))
        x = cv2.resize(q, (1024, 1024))[..., ::-1].astype(np.float32) / 255 - 0.5
        m = S.run(None, {S.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
        m = cv2.resize((m - m.min()) / (m.max() - m.min()), (T, T))
        # Le modèle rate les parties blanches : on ajoute tout ce qui n'est pas du papier.
        plein = ((m > 0.4) | (q.min(2) < 205)).astype(np.uint8)
        plein = cv2.morphologyEx(plein, cv2.MORPH_CLOSE, rond(9))
        contours, _ = cv2.findContours(plein, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        plein = cv2.drawContours(np.zeros_like(plein), [k for k in contours if cv2.contourArea(k) > 60], -1, 1, -1)
        a = cv2.GaussianBlur(cv2.dilate(plein, rond(11)).astype(np.float32), (0, 0), 2.6)
        a = np.clip((a - 0.35) / 0.3, 0, 1)
        f = q.astype(np.float32)
        f = np.clip(f + 0.7 * (f - cv2.GaussianBlur(f, (0, 0), 2.2)), 0, 255)
        dedans = cv2.GaussianBlur(cv2.dilate(plein, rond(1)).astype(np.float32), (0, 0), 1.2)[..., None]
        f = f * dedans + 255 * (1 - dedans)
        cv2.imwrite(str(O / f"{nom}.webp"), np.dstack([f, a * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
print(len(list(O.glob("*.webp"))), "autocollants")
