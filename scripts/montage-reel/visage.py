"""Trouve le visage (4 fois par seconde) et les coupes déjà faites. Appelé par render.ts.

    python visage.py rush.mp4 filtre sortie.json 1080 1920
"""
import json
import pathlib
import re
import subprocess
import sys
import threading

import cv2
import numpy as np



def main(rush: str, filtre: str, sortie: str, largeur: str, hauteur: str) -> None:
    W, H = int(largeur) // 4, int(hauteur) // 4
    det = cv2.FaceDetectorYN.create(str(pathlib.Path.home() / ".cache/ep-montage/modeles/yunet.onnx"), "", (W, H), 0.7)
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", rush, "-map", "0:v:0", "-vf", f"{filtre},fps=4,scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    q = subprocess.Popen(["ffmpeg", "-i", rush, "-map", "0:v:0", "-vf", "scale=120:-2,select='gt(scene,0.05)',showinfo", "-f", "null", "-"], stderr=subprocess.PIPE, stdin=subprocess.DEVNULL, text=True)
    coupes = []
    fil = threading.Thread(target=lambda: coupes.extend(float(x) for x in re.findall(r"pts_time:([\d.]+)", q.stderr.read())))
    fil.start()
    out, i = [], 0
    while len(b := p.stdout.read(W * H * 3)) == W * H * 3:
        _, f = det.detect(np.frombuffer(b, np.uint8).reshape(H, W, 3))
        if f is not None:
            x, y, w, h = max(f, key=lambda r: r[2] * r[3])[:4] * 4
            out.append([i / 4, *(round(float(v)) for v in (x, y, w, h))])
        i += 1
    fil.join()
    pathlib.Path(sortie).write_text(json.dumps({"vus": out, "images": i, "coupes": coupes}))


if __name__ == "__main__":
    main(*sys.argv[1:6])
