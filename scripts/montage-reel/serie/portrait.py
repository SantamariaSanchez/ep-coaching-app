"""Une image de sa vidéo, agrandie 4 fois et détourée, pour une miniature (environ 60 s par image).

    python portrait.py video.mp4 1090 personne.png        1090 : numéro de l'image, regard caméra, geste net

Agrandissement : Real-ESRGAN x4plus (BSD 3 clauses), à mettre une fois dans ~/.cache/ep-montage/modeles/x4.onnx :
    https://huggingface.co/latentdivergence/realesrgan-x4plus-onnx/resolve/main/real-esrgan-x4plus-128.onnx
Il invente un peu de détail : on garde 28 % de l'agrandissement simple, pour que son visage reste le sien.
"""
import pathlib
import sys

import cv2
import numpy as np
import onnxruntime

M = pathlib.Path.home() / ".cache/ep-montage/modeles"


def modele(nom):
    return onnxruntime.InferenceSession(str(M / nom), providers=["CPUExecutionProvider"])


def agrandir(im):
    s, bord, pas = modele("x4.onnx"), 16, 96
    n, (h, w) = s.get_inputs()[0].name, im.shape[:2]
    q = cv2.copyMakeBorder(im, bord, bord + pas, bord, bord + pas, cv2.BORDER_REFLECT)
    out = np.zeros((h * 4 + pas * 4, w * 4 + pas * 4, 3), np.float32)
    for y in range(0, h, pas):
        for x in range(0, w, pas):
            t = q[y:y + 128, x:x + 128, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
            r = s.run(None, {n: t})[0][0].transpose(1, 2, 0)[:, :, ::-1]
            out[y * 4:(y + pas) * 4, x * 4:(x + pas) * 4] = r[bord * 4:-bord * 4, bord * 4:-bord * 4]
    simple = cv2.resize(im, (w * 4, h * 4), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    return np.clip(out[:h * 4, :w * 4] * 255 * .72 + simple * .28, 0, 255).astype(np.uint8)


def detourer(im):
    s = modele("isnet.onnx")
    x = cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32) / 255 - .5
    a = s.run(None, {s.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
    a = cv2.resize((a - a.min()) / (a.max() - a.min()), (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC)
    return np.dstack([im, (np.clip(a, 0, 1) * 255).astype(np.uint8)])


if __name__ == "__main__":
    v = cv2.VideoCapture(sys.argv[1])
    v.set(cv2.CAP_PROP_POS_FRAMES, int(sys.argv[2]))
    ok, im = v.read()
    if not ok:
        sys.exit("Image introuvable dans la vidéo.")
    w = im.shape[1]
    cv2.imwrite(sys.argv[3], detourer(agrandir(im[:, int(w * .14):int(w * .86)])))
