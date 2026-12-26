"""Le moteur YouTube : 1 vidéo couchée (1920 × 1080) à partir d'une ou plusieurs vidéos déjà coupées, dans l'ordre.

    P=~/.cache/ep-montage/venv/bin/python
    $P youtube.py preparer dossier 1.mp4 2.mp4 ...   écoute, met bout à bout, passe en 1080p, détoure (1 fois par vidéo)
    $P youtube.py planche dossier [secondes ...]     1 image par scène sur des planches : dossier/planche-1.jpg ...
    $P youtube.py rendre dossier                     dossier/finie.mp4
    $P youtube.py son dossier                        refait seulement la bande son

Dans le dossier : mots.json (relire et corriger « texte »), fiche.txt (les scènes, voir scenes_youtube.py) et son.json (les musiques).
La voix, les coupes et la durée ne changent pas.
"""
import json
import os
import pathlib
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor

ICI = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import cv2  # noqa: E402
import numpy as np  # noqa: E402
import skia  # noqa: E402

import scenes_youtube as Y  # noqa: E402
from fiche import nu  # noqa: E402
from outils import *  # noqa: E402,F403

L, H, FPS = 1920, 1080, 30
MODELES = pathlib.Path.home() / ".cache/ep-montage/modeles"
AW, AH = 480, 270  # taille du détourage


# --- Préparer
def ecouter(v):
    """1 temps par mot. 2 écoutes par petits blocs (elles se complètent) donnent les instants, le modèle français donne le texte."""
    import transcrire
    from recaler import caler, petits_blocs
    fr = [x for x in transcrire.francais(v).split() if nu(x)]
    ecoutes = [petits_blocs(v, 9), petits_blocs(v, 13)]
    return caler(fr, ecoutes) if fr else ecoutes[0]


def grandir(a):
    v, s = a
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", v, "-an", "-vf", f"fps={FPS},hqdn3d=1.2:1.2:3:3,scale={L}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={L}:{H},unsharp=7:7:0.75:5:5:0,format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "13", "-g", str(FPS), "-threads", "2", s], check=True)


def lire(v, de, n, l=L, h=H, pix="bgr24"):
    k = 3 if pix == "bgr24" else 1
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-threads", "1", "-ss", f"{max(0, de / FPS - .0005):.5f}", "-i", str(v), "-vf", f"scale={l}:{h}:flags=area" if (l, h) != (L, H) else "null", "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", pix, "-"], stdout=subprocess.PIPE, bufsize=l * h * k)
    while True:
        b = p.stdout.read(l * h * k)
        if len(b) < l * h * k:
            break
        yield np.frombuffer(b, np.uint8).reshape((h, l, 3) if k == 3 else (h, l))
    p.stdout.close()
    p.wait()


def compte(v):
    return int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(v)], capture_output=True, text=True, check=True).stdout.strip().strip(","))


def detourer(a):
    """Le masque de la personne en petit film gris, et la place de sa tête toutes les demi-secondes."""
    v, de, n, s = a
    import onnxruntime as o
    cv2.setNumThreads(1)
    so = o.SessionOptions()
    so.intra_op_num_threads = 1
    m = o.InferenceSession(str(MODELES / "rvm.onnx"), so, providers=["CPUExecutionProvider"])
    y = cv2.FaceDetectorYN.create(str(MODELES / "yunet.onnx"), "", (AW, AH), .6)
    r, tete, av = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [], min(de, 8)
    e = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{AW}x{AH}", "-r", str(FPS), "-i", "-", "-c:v", "ffv1", "-threads", "1", s], stdin=subprocess.PIPE)
    prec = attente = None
    for k, im in enumerate(lire(v, de - av, n + av, AW, AH)):
        if k >= av and (de + k - av) % 15 == 0:
            f = y.detect(im)[1]
            q = max(f, key=lambda q: q[2] * q[3])[:4] if f is not None else None
            tete.append([de + k - av] + ([float(q[0] + q[2] / 2) * 4, float(q[1]) * 4, float(q[1] + q[3]) * 4] if q is not None else [None] * 3))
        if k % 2 and k + 1 < n + av:
            attente = True
            continue
        x = (cv2.cvtColor(im, cv2.COLOR_BGR2RGB).astype(np.float32) / 255).transpose(2, 0, 1)[None]
        _, al, *r = m.run(None, dict(src=x, r1i=r[0], r2i=r[1], r3i=r[2], r4i=r[3], downsample_ratio=np.array([.6], np.float32)))
        al = (al[0, 0] * 255).astype(np.uint8)
        if attente and k - 1 >= av:
            e.stdin.write(cv2.addWeighted(prec if prec is not None else al, .5, al, .5, 0).tobytes())
        if k >= av:
            e.stdin.write(al.tobytes())
        prec, attente = al, None
    e.stdin.close()
    e.wait()
    return s, tete


def bord_propre(im, al, tete):
    """Au bord de sa tête, un montant de porte ou un mur crème reste parfois collé. On l'ôte à sa couleur : clair et beige, ni peau (rouge), ni cheveux (sombres), ni pull (froid)."""
    b, g, r = [x.astype(np.float32) for x in cv2.split(cv2.GaussianBlur(im, (0, 0), .8))]
    lum = .114 * b + .587 * g + .299 * r
    u = lambda x, a, z: np.clip((x - a) / (z - a), 0, 1)
    decor = u(lum, 62, 85) * u(r - b, 2, 10) * u(30 - (r - g), 0, 10)
    bord = 1 - cv2.erode((al > 128).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23)))
    # Autour de la tête seulement : jamais les mains ni les épaules.
    x, menton = tete[0] / 4, tete[2] / 4
    X, Y_ = np.arange(AW, dtype=np.float32)[None], np.arange(AH, dtype=np.float32)[:, None]
    decor *= u(78 - np.abs(X - x), 0, 12) * u(menton + 10 - Y_, 0, 8)
    decor = cv2.dilate(decor * bord, np.ones((3, 3), np.uint8)) * bord
    return (al * (1 - cv2.GaussianBlur(decor, (0, 0), .8))).astype(np.uint8)


def preparer(d, l):
    d.mkdir(exist_ok=True)
    grands = [str(d / f"{i}.grand.mp4") for i in range(len(l))]
    faire = [(v, g) for v, g in zip(l, grands) if not pathlib.Path(g).exists()]
    with ProcessPoolExecutor(3) as e:
        list(e.map(grandir, faire))
    ns = [compte(g) for g in grands]
    N, dep = sum(ns), np.cumsum([0] + ns)
    (d / "l.txt").write_text("".join(f"file '{pathlib.Path(g).resolve()}'\n" for g in grands))
    if not (d / "base.mp4").exists():
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(d / "l.txt"), "-c", "copy", str(d / "base.mp4")], check=True)
    import bande_son as B
    voix = []
    for v, n in zip(l, ns):  # chaque voix dure exactement ses images
        x, k = B.lire(v), n * B.SR // FPS
        voix.append(np.pad(x[:k], ((0, max(0, k - len(x))), (0, 0))))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(B.SR), "-i", "-", "-c:a", "pcm_f32le", str(d / "voix.wav")], input=np.concatenate(voix).astype(np.float32).tobytes(), check=True)
    if not (d / "mots.json").exists():
        mots = [{**m, "debut": round(m["debut"] + dep[i] / FPS, 2), "fin": round(m["fin"] + dep[i] / FPS, 2)} for i, v in enumerate(l) for m in ecouter(v)]
        (d / "mots.json").write_text("[\n" + ",\n".join(json.dumps(m, ensure_ascii=False) for m in mots) + "\n]")
    if not (d / "masque.mkv").exists():
        k = 8
        p = [N * i // k // 2 * 2 for i in range(k)] + [N]
        with ProcessPoolExecutor(4) as e:
            r = list(e.map(detourer, [(str(d / "base.mp4"), p[i], p[i + 1] - p[i], str(d / f"m{i}.mkv")) for i in range(k)]))
        (d / "l.txt").write_text("".join(f"file '{pathlib.Path(s).resolve()}'\n" for s, _ in r))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(d / "l.txt"), "-c", "copy", str(d / "masque.mkv")], check=True)
        (d / "tete.json").write_text(json.dumps([t for _, q in r for t in q]))
        for s, _ in r:
            pathlib.Path(s).unlink()
    print(f"{N / FPS:.1f} s, {N} images, raccords à {[round(x / FPS, 2) for x in dep[1:-1]]} s")


# --- La fiche
def fiche(txt, mots, D):
    """@format "premiers mots" > "derniers mots" +1.5 | réglages"""
    import re
    dits = [nu(m["texte"]) for m in mots]
    out, cur = [], 0

    def cherche(ph, i, li):
        c = [q for q in map(nu, ph.split()) if q]
        j = next((j for j in range(i, len(dits)) if dits[j: j + len(c)] == c), None)
        if j is None:
            raise SystemExit(f"Ligne {li} : « {ph} » introuvable après {mots[i]['debut']} s : {' '.join(m['texte'] for m in mots[i:i + 14])}")
        return j, j + len(c) - 1
    for li, x in enumerate(txt.splitlines(), 1):
        if not x.startswith("@"):
            continue
        m = re.match(r'@(\w+) "([^"]+)"(?: > "([^"]+)")?(?: ([+-][\d.]+))?(?: \| ?(.*))?$', x)
        if not m:
            raise SystemExit(f"Ligne {li} illisible : {x}")
        nom, a, z, plus, arg = m.groups()
        i, j = cherche(a, cur, li)
        k = cherche(z, i, li)[1] if z else j
        cur = i + 1
        if nom not in Y.FORMATS:
            raise SystemExit(f"Ligne {li} : format inconnu @{nom}. Au choix : {', '.join(Y.FORMATS)}")
        out.append({"nom": nom, "a": max(0, mots[i]["debut"] - .1) if i else 0., "z": min(D, mots[k]["fin"] + .12 + float(plus or 0)), "arg": arg or "", "i": i, "k": k})
    for s, u in zip(out, out[1:]):
        s["z"] = min(s["z"], u["a"])
        if 0 < u["a"] - s["z"] < .45:  # jamais un éclair de visage entre 2 scènes
            s["z"] = u["a"]
    for s in out:
        s["dits"] = [(dits[q], mots[q]["debut"]) for q in range(s["i"], len(mots)) if mots[q]["debut"] < s["z"]]
    return out


class Film:
    def __init__(self, d):
        cv2.setNumThreads(1)
        preparer_polices()
        self.d = pathlib.Path(d)
        self.mots = json.loads((self.d / "mots.json").read_text())
        self.N = compte(self.d / "base.mp4")
        self.D = self.N / FPS
        self.scenes = fiche((self.d / "fiche.txt").read_text(), self.mots, self.D)
        for s in self.scenes:
            s.update(Y.FORMATS[s["nom"]](s))
        t = json.loads((self.d / "tete.json").read_text())
        m = [np.median([q[i] for q in t if q[i] is not None]) for i in (1, 2, 3)]
        self.tt = np.array([q[0] / FPS for q in t])
        self.tete = np.array([[q[i + 1] if q[i + 1] is not None else m[i] for i in range(3)] for q in t])
        k = np.ones(7) / 7
        self.tete = np.stack([np.convolve(np.pad(self.tete[:, i], 3, "edge"), k, "valid") for i in range(3)], 1)
        self.sous()
        self.cadres()

    def sous(self):
        """Les sous-titres : des groupes de 2 à 6 mots, coupés là où il respire."""
        self.st, q = [], []
        for i, m in enumerate(self.mots):
            q.append(m)
            suite = self.mots[i + 1] if i + 1 < len(self.mots) else None
            x = " ".join(w["texte"] for w in q)
            lien = nu(m["texte"]) in LIENS
            if not suite or m["texte"][-1] in ".?!" or m["texte"][-1] in ",:" and len(x) > 14 or suite["debut"] - m["fin"] > .45 or len(x) > 26 and not lien or len(x) + len(suite["texte"]) > 38:
                self.st.append({"a": q[0]["debut"] - .05, "z": min(m["fin"] + .5, suite["debut"] - .05 if suite else 1e9), "mots": q})
                q = []

    def cadres(self):
        """Pendant qu'il parle seul : 2 cadres, qui changent d'un coup au début d'une phrase, toutes les 5 à 11 secondes."""
        self.plans, der = [(0., 1.)], 0.
        fins = [i for i in range(1, len(self.mots)) if self.mots[i - 1]["texte"][-1] in ".?!"]
        pris = [(s["a"], s["z"]) for s in self.scenes]
        for i in fins:
            t = self.mots[i]["debut"] - .06
            if t - der > 5 and not any(a - 1.2 < t < z + .1 for a, z in pris):
                self.plans.append((t, 1.13 if self.plans[-1][1] == 1 else 1.))
                der = t

    def scene(self, t):
        return next((s for s in self.scenes if s["a"] <= t < s["z"]), None)

    def place(self, t):
        """Zoom et décalage de la caméra."""
        i = max(k for k, (a, _) in enumerate(self.plans) if a <= t)
        z = self.plans[i][1] * (1 + .0045 * min(8, t - self.plans[i][0]))
        x = np.interp(t, self.tt, self.tete[:, 0])
        # Il glisse sur le côté pour laisser la place, et revient.
        k = 0.
        for s in self.scenes:
            if s["mode"] == "cote" and s["a"] - .1 < t < s["z"] + .5:
                k = max(k, doux((t - s["a"] + .08) / .5) * (1 - doux((t - s["z"] + .05) / .5)))
        return z, k * (1385 - x), x

    def fond(self, im, al, z, dx):
        """Sa pièce, au second plan : floue, plus sombre. On l'ôte avant le flou, sinon il laisse un halo."""
        p = cv2.resize(im, (AW, AH), interpolation=cv2.INTER_AREA).astype(np.float32)
        v = 1 - cv2.dilate(al, np.ones((13, 13), np.uint8)).astype(np.float32) / 255
        # Le trou qu'il laisse se remplit avec la pièce autour, sinon son fantôme reste quand il glisse sur le côté.
        petit, vp = cv2.resize(p * v[..., None], (120, 68), interpolation=cv2.INTER_AREA), cv2.resize(v, (120, 68), interpolation=cv2.INTER_AREA)
        loin = cv2.GaussianBlur(petit, (0, 0), 14) / (cv2.GaussianBlur(vp, (0, 0), 14)[..., None] + 1e-4)
        q = cv2.GaussianBlur(p * v[..., None] + cv2.resize(loin, (AW, AH)) * (1 - v[..., None]), (0, 0), 5)
        k = L / AW
        M = np.float32([[z, 0, (960 * (1 - z) + dx * .55) / k], [0, z, 0]])  # le fond bouge moins que lui : de la profondeur
        q = cv2.warpAffine(q, M, (AW, AH), borderMode=cv2.BORDER_REFLECT)
        gris = q @ np.float32([.114, .587, .299])
        q = (q * .8 + gris[..., None] * .2) * VOILE
        # Un grain fin, qui bouge : sans lui, le fond flou et sombre se compresse en carrés.
        q = cv2.resize(np.clip(q * 4, 0, 1020).astype(np.int16), (L, H), interpolation=cv2.INTER_LINEAR)
        i = (int(abs(z * 1e5 + float(im[::97, ::89].sum()))) % 7) * 31
        return cv2.convertScaleAbs(cv2.add(q, GRAIN[i: i + H, i: i + L]), alpha=.25)

    def image(self, im, al, t):
        s = self.scene(t)
        mode = s["mode"] if s else ""
        if mode in ("plein", "carte"):
            k4 = np.zeros((H, L, 4), np.uint8)
            k4[..., 3] = 255
        else:
            z, dx, _ = self.place(t)
            k4 = cv2.cvtColor(self.fond(im, al, z, dx), cv2.COLOR_BGR2BGRA)
        surf = skia.Surface(k4, colorType=skia.kBGRA_8888_ColorType)
        with surf as c:
            if mode in ("plein", "carte"):
                s["dessin"](c, t)
                if mode == "carte":
                    x = float(np.interp(t, self.tt, self.tete[:, 0]))
                    Y.carte(c, im, x, t - s["a"])
            else:
                if s and s.get("derriere"):
                    s["derriere"](c, t)
                M = np.float32([[z, 0, 960 * (1 - z) + dx], [0, z, 0]])
                a = cv2.resize(bord_propre(cv2.resize(im, (AW, AH), interpolation=cv2.INTER_AREA), al, [np.interp(t, self.tt, self.tete[:, i]) for i in range(3)]), (L, H), interpolation=cv2.INTER_LINEAR)
                a = np.clip((a.astype(np.float32) - 46) * 1.28, 0, 255).astype(np.uint8)
                f = cv2.warpAffine(cv2.merge([*cv2.split(cv2.LUT(im, CLAIR)), a]), M, (L, H), flags=cv2.INTER_LINEAR)
                c.drawImage(skia.Image.fromarray(f, skia.kBGRA_8888_ColorType, skia.kUnpremul_AlphaType, copy=False), 0, 0)
                c.drawRect(skia.Rect.MakeXYWH(0, 700, L, 380), BAS)
                if mode == "cote":
                    k = doux((t - s["a"]) / .4) * (1 - doux((t - s["z"] + .15) / .15))
                    c.drawRect(skia.Rect.MakeWH(1100, H), skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(500, 0), skia.Point(1100, 0)], [skia.Color(12, 7, 10, int(120 * k)), skia.Color(12, 7, 10, 0)])))
                if s and s.get("dessin"):
                    s["dessin"](c, t)
                Y.fil(c, self.scenes, t)
            if not (s and s.get("muet")):
                self.ecrit(c, t, mode in ("plein", "carte") and not s.get("nuit"), 660 if mode == "carte" else 960)
        return k4

    def ecrit(self, c, t, noir, X):
        q = next((q for q in self.st if q["a"] <= t < q["z"]), None)
        if not q:
            return
        l = [m["texte"].strip(",.;:") if i == len(q["mots"]) - 1 else m["texte"] for i, m in enumerate(q["mots"])]
        px, esp = 52, 13
        ls = [large(x, "leger", px) for x in l]
        x = X - (sum(ls) + esp * (len(l) - 1)) / 2
        for m, w, e in zip(l, ls, q["mots"]):
            v = doux((t - e["debut"] + .07) / .12)
            ecrire(c, m, x, 1006, px, "leger", Y.ENCRE if noir else BLANC, .3 + .7 * v, "g", ombre=0 if noir else .8)
            x += w + esp

    def sons(self):
        """Peu de bruitages : 1 toutes les 0,9 s au plus, les plus marquants d'abord."""
        rang, g = {"choc": 0, "casse": 0, "tinte": 0, "remplit": 1, "papier": 1, "photo": 1, "clavier": 1, "imprime": 1}, []
        for q in sorted((q for s in self.scenes for q in s.get("sons", [])), key=lambda q: (rang.get(q[1], 2), q[0])):
            if 0 <= q[0] < self.D - .1 and all(abs(q[0] - x[0]) > .9 for x in g):
                g.append((round(float(q[0]), 3), q[1], .8 * 10 ** (q[2] / 20)))
        return sorted(g)


LIENS = set("de du des le la les un une et a au aux en sur dans par pour avec sans que qui ce cette ces ton ta tes tu te t il elle on ne pas plus ou si se son sa est es as".split())
g_ = np.mgrid[:AH, :AW]
VOILE = np.float32(.46 + .4 * np.exp(-(((g_[1] - 250) / 210) ** 2 + ((g_[0] - 90) / 150) ** 2)))[..., None]
GRAIN = np.repeat((np.random.default_rng(2).normal(0, 7, (H + 220, L + 220, 1))).astype(np.int16), 3, 2)
CLAIR = (255 * (np.arange(256) / 255) ** .88).astype(np.uint8)  # lui, à peine plus lumineux que sa pièce
BAS = skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 700), skia.Point(0, 1080)], [skia.Color(10, 4, 8, 0), skia.Color(10, 4, 8, 190)]))


def morceau(a):
    d, i, de, n = a
    f = Film(d)
    s = f.d / f"r{i:03d}.mp4"
    e = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{L}x{H}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-threads", "1", "-preset", "veryfast", "-crf", "21", "-maxrate", "8M", "-bufsize", "16M", "-x264-params", "aq-mode=3:aq-strength=1.1:deblock=1,1", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", str(s)], stdin=subprocess.PIPE)
    k = -1
    for k, (im, al) in enumerate(zip(lire(f.d / "base.mp4", de, n), lire(f.d / "masque.mkv", de, n, AW, AH, "gray"))):
        r = f.image(im, al, (de + k) / FPS)
        e.stdin.write(r.data)
    for _ in range(n - k - 1):
        e.stdin.write(r.tobytes())
    e.stdin.close()
    if e.wait():
        raise RuntimeError("encodage")
    return str(s)


def rendre(d, seuls=None):
    t0, f = time.time(), Film(d)
    k = 48  # de petits morceaux : une correction ne refait que les siens
    p = [f.N * i // k for i in range(k + 1)]
    l = [i for i in range(k) if seuls is None or any(p[i] / FPS < z and p[i + 1] / FPS > a for a, z in seuls)]
    with ProcessPoolExecutor(os.cpu_count() or 4) as e:
        for n, _ in enumerate(e.map(morceau, [(d, i, p[i], p[i + 1] - p[i]) for i in l]), 1):
            print(f"{n}/{len(l)}  {time.time() - t0:.0f} s", flush=True)
    (f.d / "l.txt").write_text("".join(f"file '{(f.d / f'r{i:03d}.mp4').resolve()}'\n" for i in range(k)))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(f.d / "l.txt"), "-c", "copy", str(f.d / "image.mp4")], check=True)
    assert compte(f.d / "image.mp4") == f.N, "images manquantes"
    son(d)


def son(d):
    """1 musique par partie (son.json : [["premiers mots", "ambiance ou non", écart en dB], ...]), fondues l'une dans l'autre."""
    import bande_son as B
    f = Film(d)
    voix = B.lire(f.d / "voix.wav")
    n, mus, i = len(voix), np.zeros((len(voix), 2)), 0
    parts = []
    for ph, nom, *ec in json.loads((f.d / "son.json").read_text()):
        c = [nu(x) for x in ph.split()]
        i = next(j for j in range(i, len(f.mots)) if [nu(m["texte"]) for m in f.mots[j: j + len(c)]] == c)
        parts.append((max(0, f.mots[i]["debut"] - .35) if parts else 0., nom, (ec or [0])[0]))
    F = .9
    for (a, nom, ec), z in zip(parts, [p[0] for p in parts[1:]] + [f.D]):
        if nom == "non":
            continue
        fin = min(f.D, z + F)
        m = [{**w, "debut": w["debut"] - a, "fin": w["fin"] - a} for w in f.mots if a <= w["debut"] < fin]
        x, dit = B.musique({"musique": nom}, m, fin - a)
        p = int(a * B.SR)
        x = x[: n - p] * B.db(ec)
        q = int(F * B.SR)
        r = np.sin(np.linspace(0, np.pi / 2, q))[:, None]
        if a:
            x[:q] *= r
        x[-q:] *= r[::-1]
        mus[p: p + len(x)] += x
        print(f"{a:6.1f} s  {dit}")
    s = f.sons()
    neuf = f.d / "finie.neuf.mp4"
    B.poser(str(f.d / "voix.wav"), s, f.mots, {}, str(neuf), str(f.d / "image.mp4"), mus)
    neuf.replace(f.d / "finie.mp4")
    print(f.d / "finie.mp4", f"{f.D:.1f} s, {len(f.scenes)} scènes, {len(s)} bruitages, {(f.d / 'finie.mp4').stat().st_size / 1e6:.0f} Mo")


def une(a):
    d, t = a
    global _F
    if "_F" not in globals():
        _F = Film(d)
    k = min(_F.N - 1, int(t * FPS))
    im, al = next(lire(_F.d / "base.mp4", k, 1)), next(lire(_F.d / "masque.mkv", k, 1, AW, AH, "gray"))
    r = cv2.resize(_F.image(im, al, t)[..., :3], (640, 360), interpolation=cv2.INTER_AREA)
    cv2.putText(r, f"{t:.1f}", (6, 18), cv2.FONT_HERSHEY_SIMPLEX, .5, (0, 0, 255), 1, cv2.LINE_AA)
    return r


def planche(d, ts):
    t0, f = time.time(), Film(d)
    ts = ts or [s["z"] - .25 for s in f.scenes]
    with ProcessPoolExecutor(4) as e:
        l = list(e.map(une, [(d, t) for t in ts], chunksize=2))
    for p in range(0, len(l), 20):
        q = l[p: p + 20]
        q += [np.zeros_like(q[0])] * (-len(q) % 4)
        cv2.imwrite(str(f.d / f"planche-{p // 20 + 1}.jpg"), np.vstack([np.hstack(q[i: i + 4]) for i in range(0, len(q), 4)]))
    print(f"{len(l)} images, {time.time() - t0:.0f} s")


if __name__ == "__main__":
    quoi, l = (sys.argv + ["", ""])[1], sys.argv[2:]
    if quoi == "preparer" and len(l) > 1:
        preparer(pathlib.Path(l[0]), l[1:])
    elif quoi == "planche" and l:
        planche(l[0], [float(x) for x in l[1:]])
    elif quoi == "rendre" and l:
        # rendre dossier 120-135 300-310 : seulement ces passages
        rendre(l[0], [tuple(float(y) for y in x.split("-")) for x in l[1:]] or None)
    elif quoi == "son" and l:
        son(l[0])
    else:
        print(__doc__)
