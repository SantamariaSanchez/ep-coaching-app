#!/usr/bin/env python3
"""Le détourage de Reels Edit hors Mac. Ses styles appellent un petit programme Apple Vision : W H, des images BGRA en entrée, 1 masque gris par image en sortie.
Celui-ci répond pareil avec notre modèle (rvm.onnx). `installer.sh` le pose là où Reels Edit cherche le sien ; rien n'est changé chez lui."""
import os
import pathlib
import sys

VENV = pathlib.Path.home() / ".cache/ep-montage/venv/bin/python"
if VENV.exists() and pathlib.Path(sys.prefix) != VENV.parent.parent:
    os.execv(VENV, [str(VENV), __file__, *sys.argv[1:]])

import numpy as np  # noqa: E402
import onnxruntime as o  # noqa: E402

W, H = int(sys.argv[1]), int(sys.argv[2])
so = o.SessionOptions()
so.intra_op_num_threads = 2
s = o.InferenceSession(str(pathlib.Path.home() / ".cache/ep-montage/modeles/rvm.onnx"), so, providers=["CPUExecutionProvider"])
e, avant = [np.zeros((1, 1, 1, 1), np.float32)] * 4, None
ratio = np.array([min(1., 384 / max(W, H))], np.float32)
while True:
    b = sys.stdin.buffer.read(W * H * 4)
    if len(b) < W * H * 4:
        break
    im = np.frombuffer(b, np.uint8).reshape(H, W, 4)[..., 2::-1].astype(np.float32) / 255
    petit = im[::16, ::16]
    if avant is not None and np.abs(petit - avant).mean() > .06:  # une coupe : on oublie l'image d'avant
        e = [np.zeros((1, 1, 1, 1), np.float32)] * 4
    avant = petit
    _, a, *e = s.run(None, dict(src=im.transpose(2, 0, 1)[None], r1i=e[0], r2i=e[1], r3i=e[2], r4i=e[3], downsample_ratio=ratio))
    sys.stdout.buffer.write((np.clip(a[0, 0], 0, 1) * 255).astype(np.uint8).tobytes())
    sys.stdout.buffer.flush()
