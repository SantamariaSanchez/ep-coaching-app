"""Pose les calques dessinés sur la vidéo d'origine. Appelé par render.ts.

    python composer.py plan.json              la vidéo entière
    python composer.py plan.json 3.2 a.jpg …  des images fixes
    python composer.py plan.json --part 0 700 un morceau (lancé par la commande du haut, un par cœur)

La vidéo garde ses couleurs, les bords s'assombrissent à peine. Le son est recopié sans être décodé.
"""
import json
import os
import pathlib
import queue
import subprocess
import sys
import threading

import cv2
import numpy as np

W, H = 1080, 1920


class Calques:
    def __init__(self, dossier: str):
        self.d, self.c = pathlib.Path(dossier), {}

    def lire(self, i: int):
        if i not in self.c:
            if len(self.c) > 6:
                self.c.pop(next(iter(self.c)))
            im = cv2.imread(str(self.d / f"{i}.png"), cv2.IMREAD_UNCHANGED)
            if im.shape[2] == 3:  # Calque plein : Chromium n'écrit pas de transparence.
                im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
            x, y, w, h = cv2.boundingRect((im[..., 3] > 0).astype(np.uint8))
            im = im[y:y + h, x:x + w]
            a = im[..., 3:].astype(np.float32) / 255
            plein = w and im[..., 3].min() == 255  # Rien à mélanger : on pose tel quel.
            self.c[i] = (x, y, w, h, im[..., :3] if plein else im[..., :3].astype(np.float32) * a, None if plein else 1 - a) if w else None
        return self.c[i]

    def poser(self, img, i):
        q = self.lire(i) if i >= 0 else None
        if q is None:
            return
        x, y, w, h, prem, inv = q
        if inv is None:
            img[y:y + h, x:x + w] = prem
            return
        z = img[y:y + h, x:x + w]
        img[y:y + h, x:x + w] = cv2.convertScaleAbs(cv2.add(cv2.multiply(z.astype(np.float32), cv2.merge([inv] * 3)), prem))


class Detoureur:
    """Sépare la personne du fond, seulement quand un mot passe derrière elle."""

    def __init__(self):
        import mediapipe as mp
        from mediapipe.tasks.python import BaseOptions, vision
        self.mp, self.avant = mp, None
        self.seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path=str(pathlib.Path.home() / ".cache/ep-montage/modeles/selfie.tflite")), output_confidence_masks=True))

    def __call__(self, img):
        petit = cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
        r = self.seg.segment(self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=cv2.cvtColor(petit, cv2.COLOR_BGR2RGB).copy()))
        m = np.squeeze(r.confidence_masks[-1].numpy_view()).astype(np.float32)
        m = cv2.resize(m, (W // 2, H // 2))
        # Filtre guidé : le bord suit les cheveux, pas la grille du modèle.
        g, k = cv2.cvtColor(petit, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, (25, 25)
        mg, mm = cv2.blur(g, k), cv2.blur(m, k)
        a = (cv2.blur(g * m, k) - mg * mm) / (cv2.blur(g * g, k) - mg * mg + 1e-3)
        b = mm - a * mg
        m = np.clip((cv2.blur(a, k) * g + cv2.blur(b, k) - 0.25) / 0.5, 0, 1)
        self.avant = m = m if self.avant is None else 0.65 * m + 0.35 * self.avant
        return cv2.resize(m, (W, H))[..., None]


def cadrer(img, z, cx, cy):
    if z == 1:
        return img.copy()
    lw, lh = W / z, H / z
    x, y = min(max(cx - lw / 2, 0), W - lw), min(max(cy - lh / 2, 0), H - lh)
    # Linéaire puis un soupçon de netteté : même piqué que le bicubique, 4 fois plus vite.
    r = cv2.warpAffine(img, np.float32([[z, 0, -x * z], [0, z, -y * z]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return cv2.addWeighted(r, 1.45, cv2.GaussianBlur(r, (3, 3), 0), -0.45, 0)


def voiler(img, k):
    """Vidéo floue et assombrie : le regard va sur l'explication, le lieu reste le même."""
    if k <= 0:
        return img
    petit = cv2.GaussianBlur(cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), 9)
    flou = cv2.resize(petit, (W, H), interpolation=cv2.INTER_CUBIC)
    return cv2.addWeighted(img, 1 - k, flou, 0.42 * k, 0)


class Fonds:
    """Fonds pleins dessinés (papier, carte), gardés en mémoire."""

    def __init__(self, calques):
        self.calques, self.c = calques, {}

    def __call__(self, i):
        if i not in self.c:
            if len(self.c) > 3:
                self.c.pop(next(iter(self.c)))
            f = np.full((H, W, 3), 255, np.uint8)
            self.calques.poser(f, i)
            self.c[i] = f
        return self.c[i].copy()


def melange(a, b, m):
    """a là où m vaut 1, b ailleurs."""
    m = cv2.merge([m] * 3) if m.ndim == 2 else m
    return cv2.convertScaleAbs(cv2.add(cv2.multiply(a.astype(np.float32), m), cv2.multiply(b.astype(np.float32), 1 - m)))


def carte(img, fond, masque, k, z, tx, ty):
    """La vidéo se range dans une carte arrondie, la tête dépasse en haut."""
    mix = lambda a, b: a + (b - a) * k
    e, dx, dy = mix(1, z), mix(0, tx), mix(0, ty)
    x0, x1, y0, r = mix(0, 75), mix(W, 1005), mix(0, 1110), max(1, mix(0, 64))
    m = np.float32([[e, 0, dx], [0, e, dy]])
    vue = cv2.warpAffine(img, m, (W, H), flags=cv2.INTER_AREA if e < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    yy, xx = np.ogrid[0:H, 0:W]
    qx = np.maximum(np.maximum(x0 + r - xx, xx - (x1 - 1 - r)), 0).astype(np.float32)
    qy = np.maximum(y0 + r - yy, 0).astype(np.float32)
    dedans = np.clip(r + 0.5 - np.sqrt(qx * qx + qy * qy), 0, 1)
    tete = cv2.warpAffine(cv2.erode(np.clip((masque - 0.75) / 0.22, 0, 1), np.ones((5, 5))), m, (W, H))
    tete[int(y0 + r):] = 0
    tete[:, : int(x0 + r)] = 0
    tete[:, int(x1 - r):] = 0
    return melange(vue, fond, np.maximum(dedans, tete).astype(np.float32))


def decoupe(img, fond, masque, k, z, tx, ty, gris):
    """Personne découpée au ciseau : liseré de papier blanc, ombre portée, posée sur le fond."""
    e = z * (1 + 0.07 * (1 - k))
    m = np.float32([[e, 0, tx - 540 * (e - z)], [0, e, ty - 960 * (e - z)]])
    vue = cv2.warpAffine(img, m, (W, H), flags=cv2.INTER_AREA if e < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    if gris:
        g = cv2.cvtColor(vue, cv2.COLOR_BGR2GRAY)
        vue = cv2.merge([cv2.convertScaleAbs(g, alpha=1.12, beta=-6)] * 3)
    p = cv2.warpAffine(masque, m, (W, H))
    petit = cv2.resize(p, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    n, lab, st, _ = cv2.connectedComponentsWithStats((petit > 0.5).astype(np.uint8))
    plein = (lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.float32) if n > 1 else petit
    bord = cv2.dilate(plein, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
    bord = np.clip((cv2.GaussianBlur(bord, (0, 0), 5) - 0.45) / 0.1, 0, 1)
    ombre = cv2.GaussianBlur(cv2.warpAffine(bord, np.float32([[1, 0, 7], [0, 1, 9]]), (W // 2, H // 2)), (0, 0), 9)
    grand = lambda a: cv2.resize(a, (W, H), interpolation=cv2.INTER_LINEAR)
    out = cv2.convertScaleAbs(cv2.multiply(fond.astype(np.float32), cv2.merge([1 - 0.38 * grand(ombre)] * 3)))
    out = melange(np.full_like(out, 250), out, grand(bord))
    return melange(vue, out, p * grand(cv2.dilate(plein, np.ones((5, 5)))))


class Plans:
    """Photos et vidéos plein écran."""

    def __init__(self, medias):
        self.m, self.photo, self.cap = medias, {}, {}

    @staticmethod
    def remplir(im, z):
        h, w = im.shape[:2]
        e = max(W / w, H / h) * z
        return cv2.warpAffine(im, np.float32([[e, 0, (W - w * e) / 2], [0, e, (H - h * e) / 2]]), (W, H), flags=cv2.INTER_AREA if e < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)

    def __call__(self, i, t, k):
        f = self.m[i]
        if not f["video"]:
            if i not in self.photo:
                im = cv2.imread(f["chemin"])
                e = 1.5 * max(W / im.shape[1], H / im.shape[0])
                self.photo[i] = cv2.resize(im, None, fx=e, fy=e, interpolation=cv2.INTER_AREA) if e < 1 else im
            return self.remplir(self.photo[i], 1 + 0.07 * k)
        if i not in self.cap:
            self.cap[i] = [cv2.VideoCapture(f["chemin"]), -1, None]
        c = self.cap[i]
        but = int(t * (c[0].get(cv2.CAP_PROP_FPS) or 30))
        if but < c[1] or but > c[1] + 60:
            c[0].set(cv2.CAP_PROP_POS_FRAMES, but)
            c[1] = but - 1
        while c[1] < but:
            ok, im = c[0].read()
            c[1] += 1
            if ok:
                c[2] = im
        return self.remplir(c[2], 1)


def affine(im, z, tx, ty, bord=cv2.BORDER_CONSTANT):
    return cv2.warpAffine(im, np.float32([[z, 0, tx], [0, z, ty]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=bord)


def flouter(im, s):
    """Flou large, calculé en petit : même rendu, 10 fois plus vite."""
    if s < 0.6:
        return im
    e = max(1, int(s // 3))
    petit = cv2.GaussianBlur(cv2.resize(im, (W // e, H // e), interpolation=cv2.INTER_AREA), (0, 0), s / e)
    return cv2.resize(petit, (W, H), interpolation=cv2.INTER_LINEAR)


def decor_seul(img, masque):
    """Le lieu flou, sans la personne : la moyenne ne prend que le décor autour d'elle."""
    t = (W // 8, H // 8)
    vide = 1 - cv2.dilate(cv2.resize(masque, t), np.ones((9, 9)))
    v = np.clip(vide, 0, 1)[..., None]
    petit = cv2.resize(img, t, interpolation=cv2.INTER_AREA).astype(np.float32) * v
    somme = sum(cv2.GaussianBlur(petit, (0, 0), s) * f for s, f in ((5, 1), (22, 0.02), (60, 0.002)))
    poids = sum(cv2.GaussianBlur(v, (0, 0), s) * f for s, f in ((5, 1), (22, 0.02), (60, 0.002)))
    return cv2.convertScaleAbs(cv2.resize(cv2.GaussianBlur(somme / (poids[..., None] + 1e-5), (0, 0), 4), (W, H), interpolation=cv2.INTER_CUBIC), alpha=0.5)


def mise_au_point(img, fond, masque, k, z, tx, ty):
    """La personne passe floue au premier plan pendant que l'image derrière devient nette."""
    s = 13 * k * H / 1080 if W > H else 13 * k
    m = affine(np.clip((masque - 0.3) / 0.6, 0, 1), z, tx, ty)
    # On floute la personne sans son décor : son ancien fond ne bave pas autour d'elle.
    p = flouter(affine(img, z, tx, ty).astype(np.float32) * m[..., None], s) * (1 - 0.22 * k)
    f = flouter(fond, 11 * (1 - k)).astype(np.float32) * 0.86
    return cv2.convertScaleAbs(f * (1 - flouter(m, s))[..., None] + p)


def noir_et_blanc(img, masque, k, poser, couleur):
    """Carte de nom : tout passe en gris, le nom se pose derrière, un trait de lumière suit la personne."""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gris = lambda a, b: cv2.merge([cv2.convertScaleAbs(g, alpha=a, beta=b)] * 3)
    fond = gris(0.42, 0)
    poser(fond)
    net = np.clip((masque - 0.45) / 0.3, 0, 1)
    trait = np.clip(cv2.dilate(net, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) - net, 0, 1)
    halo = np.clip(trait + 0.9 * flouter(trait, 12), 0, 1)[..., None]
    out = melange(gris(1.06, -8), fond, net).astype(np.float32)
    out = out * (1 - halo) + np.float32(couleur) * halo
    return cv2.convertScaleAbs(out * k + img.astype(np.float32) * (1 - k))


def passage(img, x):
    """Filé d'un plan à l'autre (x de 0 à 1 puis de -1 à 0), ou éclat de lumière (2 et plus)."""
    if x >= 2:
        return cv2.convertScaleAbs(img, alpha=1 + 1.2 * (x - 2), beta=100 * (x - 2))
    if not x:
        return img
    d = np.float32([[1, 0, -x * W * 0.16], [0, 1, 0]])
    return cv2.blur(cv2.warpAffine(img, d, (W, H), borderMode=cv2.BORDER_REFLECT), (max(1, int(abs(x) * W * 0.13)), 1), borderType=cv2.BORDER_REFLECT)


def bords_sombres(force):
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((x - W / 2) / (W * 0.62)) ** 2 + ((y - H / 2) / (H * 0.62)) ** 2)
    v = 1 - force * np.clip((r - 0.45) / 0.75, 0, 1) ** 1.6
    return cv2.merge([cv2.convertScaleAbs(v * 255)] * 3)


def morceau(plan, de):
    return f"{plan}.{de:06d}.mp4"


def assembler(plan, p, n):
    """Un morceau par cœur, puis bout à bout sans réencoder ; la voix est recopiée d'une pièce."""
    c = max(1, min(os.cpu_count() or 1, 4, n // 60))
    bornes = [round(n * i / c) for i in range(c + 1)]
    parts = [subprocess.Popen([sys.executable, __file__, plan, "--part", str(d), str(a)], stderr=subprocess.PIPE) for d, a in zip(bornes, bornes[1:])]
    for x in parts:
        err = x.communicate()[1].decode()
        if x.returncode:
            raise SystemExit(f"Un morceau n'a pas pu être monté\n{err[-1500:]}")
    liste = pathlib.Path(f"{plan}.txt")
    liste.write_text("".join(f"file '{morceau(plan, d)}'\n" for d in bornes[:-1]))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(liste), *(["-i", p["rush"], "-map", "0:v", "-map", "1:a:0", *p["audio"]] if p["audio"] else []), "-c:v", "copy", "-movflags", "+faststart", p["sortie"]], check=True)


def main(plan: str, *fixes: str) -> None:
    global W, H
    p = json.loads(pathlib.Path(plan).read_text())
    W, H = p["taille"]
    T, fps, n = p["trames"], p["fps"], len(p["trames"])
    calques, plans, detoureur = Calques(p["dossier"]), Plans(p["medias"]), None
    fonds, ombre = Fonds(calques), bords_sombres(p["vignette"]) if p["vignette"] else None

    def composer(img, i):
        nonlocal detoureur
        av, ar, mode, k, z, cx, cy, media, tm, km, fx = T[i]
        if mode in (2, 3):
            detoureur = detoureur or Detoureur()
            m = detoureur(img)[..., 0]
            img = carte(img, fonds(ar), m, k, z, cx, cy) if mode == 2 else decoupe(img, fonds(ar), m, k, z, cx, cy, tm)
            calques.poser(img, av)
            return img
        if mode >= 4:
            detoureur = detoureur or Detoureur()
            m = detoureur(img)[..., 0]
            if mode == 5:
                img = noir_et_blanc(img, m, k, lambda f: calques.poser(f, ar), p["accent"])
            else:
                if media >= 0:
                    fond = plans(media, tm, km)
                else:
                    fond = decor_seul(img, m)
                    calques.poser(fond, ar)
                img = mise_au_point(img, fond, m, k, z, cx, cy)
            ar = -1
        else:
            img = plans(media, tm, km) if media >= 0 else voiler(cadrer(img, z, cx, cy), k)
        if ombre is not None and media < 0:
            img = cv2.multiply(img, ombre, scale=1 / 255)
        if ar >= 0:
            detoureur = detoureur or Detoureur()
            m = detoureur(img)
            fond = img.copy()
            calques.poser(fond, ar)
            img = melange(img, fond, m[..., 0])
        elif detoureur and mode < 4:
            detoureur.avant = None
        img = passage(img, fx)
        calques.poser(img, av)
        return img

    taille = W * H * 3
    if fixes and fixes[0] != "--part":
        for t, nom in zip(fixes[::2], fixes[1::2]):
            i = min(n - 1, int(float(t) * fps))
            b = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(i / fps), "-i", p["rush"], "-map", "0:v:0", "-frames:v", "1", "-vf", f"{p['filtre']},format=bgr24", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
            cv2.imwrite(nom, composer(np.frombuffer(b[:taille], np.uint8).reshape(H, W, 3), i), [cv2.IMWRITE_JPEG_QUALITY, 92])
        if detoureur:
            detoureur.seg.close()
        return

    if not fixes:
        return assembler(plan, p, n)
    # Un morceau : on part quelques images plus tôt, pour que le détourage soit déjà stable à la jointure.
    cv2.setNumThreads(1)
    de, a = int(fixes[1]), int(fixes[2])
    elan = min(de, 6)
    entree = subprocess.Popen(["ffmpeg", "-v", "error", "-i", p["rush"], "-map", "0:v:0", "-vf", f"fps={fps}:start_time=0,trim=start_frame={de - elan}:end_frame={a},setpts=PTS-STARTPTS,{p['filtre']},format=bgr24", "-fps_mode", "passthrough", "-f", "rawvideo", "-"], stdout=subprocess.PIPE, bufsize=taille)
    sortie = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
                               "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-profile:v", "high", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", morceau(plan, de)], stdin=subprocess.PIPE)
    # Lecture et écriture à part : l'image suivante est prête pendant qu'on compose.
    lues, finies = queue.Queue(6), queue.Queue(6)

    def lire():
        while len(b := entree.stdout.read(taille)) == taille:
            lues.put(np.frombuffer(b, np.uint8).reshape(H, W, 3))
        lues.put(None)

    def ecrire():
        while (x := finies.get()) is not None:
            sortie.stdin.write(x.tobytes())
        sortie.stdin.close()

    fils = [threading.Thread(target=f, daemon=True) for f in (lire, ecrire)]
    [f.start() for f in fils]
    img = None
    for i in range(de - elan, a):
        if (x := lues.get()) is None:
            lues.put(None)  # le rush finit une image plus tôt : on tient la dernière
        else:
            img = x
        if img is None:
            raise SystemExit(f"Aucune image lue à partir de {de}")
        x = composer(img, i)
        if i >= de:
            finies.put(x)
    finies.put(None)
    fils[1].join()
    if detoureur:
        detoureur.seg.close()
    entree.kill()
    if sortie.wait():
        raise SystemExit("ffmpeg n'a pas pu écrire la vidéo")


if __name__ == "__main__":
    main(*sys.argv[1:])
