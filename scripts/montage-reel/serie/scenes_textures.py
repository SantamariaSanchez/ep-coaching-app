"""Les formats « textures » (référence aashna.talks, 25/12/2026). 1 matière par idée, 1 seule couleur vive, 2 écritures : c'est ce qui tient l'ensemble.

Lui à l'image :
    @numero 10 : exercices | haltere | machine | chrono      un nombre géant sort du flou sur sa poitrine, des étiquettes floues flottent derrière lui
    @numero 1 | haltere:le squat                             le numéro puis 1 étiquette blanche qui se colle dessus
    @bon ta séance : 45 minutes                              un papier gravé, comme un chèque, glisse devant lui
Il disparaît, 1 à 4 secondes :
    @clair même si t'as / juste / *20 minutes                papier clair, les mots sortent du flou, le mot fort est surligné
    @points fusee:envie > progres:résultats                  des milliers de points se rassemblent en objet, puis en un autre
    @cases Ta semaine | haltere:séance | lune:repos | bol:repas        des cases blanches, chacune se colore quand il la nomme
    @anneau 70 : des débutantes : haltere                    un anneau se remplit jusqu'au pourcentage dit
    @portrait haltere : HIP THRUST : fessiers                un tirage photo sur papier, le nom en très grand, une étiquette
    @article Le titre avec un *mot fort | petite ligne       une page de couleur pleine, le feutre passe sur le mot
"""
import math

import cv2
import numpy as np
import skia

from outils import *  # noqa: F403
from fiche import nu
from outils import SERRE, _i
from scenes import fuite, instants, items
from scenes_cartes import sombre, tuile
from scenes_studio import ENCRE, polygone, seul

PAPIER = "#F2F3EA"


# --- Les matières
def grain(c, a=.05, graine=1):
    """Un grain de papier, fixe : il se voit sans faire trembler l'image."""
    k = ("grain", graine)
    if k not in _i:
        r = np.random.default_rng(graine)
        n = cv2.GaussianBlur(r.normal(0, 1, (960, 540)).astype(np.float32), (0, 0), .7)
        n = np.clip(n / n.std() * 60, -127, 127)
        im = np.zeros((960, 540, 4), np.uint8)
        im[..., :3] = np.where(n > 0, 255, 0)[..., None]
        im[..., 3] = np.abs(n)
        _i[k] = skia.Image.fromarray(im.copy(), skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType)
    c.drawImageRect(_i[k], skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.FilterMode.kLinear), pinceau(BLANC, a))


def feuille_claire(c, t, coul=PAPIER):
    """Papier clair, gaufré de grands arcs à peine visibles."""
    c.drawRect(skia.Rect.MakeWH(W, H), pinceau(coul))
    c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(540, 820), 1150, [skia.Color(255, 255, 255, 150), skia.Color(90, 95, 70, 8)])))
    for i in range(5):
        for d, q, a in ((3, BLANC, .24), (0, "#6B6F58", .035)):
            c.drawCircle(860 + d, 420 + d + t * 6, 260 + i * 150, pinceau(q, a, 26))
    grain(c, .07)


def noir_grave(c, acc):
    """Presque noir, dans la teinte du reel, avec une trame de points."""
    c.drawRect(skia.Rect.MakeWH(W, H), pinceau(sombre(acc, .09)))
    if "trame" not in _i:
        _i["trame"] = [skia.Point(x, y) for x in range(12, W, 24) for y in range(12, H, 24)]
    c.drawPoints(skia.Canvas.PointMode.kPoints_PointMode, _i["trame"], pinceau(acc, .13, 3))
    c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(540, 800), 1100, [skia.Color(0, 0, 0, 0), skia.Color(0, 0, 0, 170)])))


def flou(c, sigma, a=1.):
    c.saveLayer(None, skia.Paint(ImageFilter=skia.ImageFilters.Blur(sigma, sigma), Alphaf=a) if sigma > .3 else skia.Paint(Alphaf=a))


def etiquette(c, x, y, l, h, im, nom, rot=0., k=1.):
    """Un autocollant blanc, avec l'objet et son nom."""
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(k, k)
    boite(c, -l / 2, -h / 2, l, h, 30, BLANC, 1, .4)
    z = h * (.66 if nom else .84)
    coller(c, im, 0, -h * .1 if nom else 0, l * .85, z * (1.12 if nom else 1))
    if nom:
        ecrire(c, nom, 0, h / 2 - 24, tenir(nom, "titre", 52, l - 50), "titre", ENCRE, ombre=0)
    c.restore()


def feutre(c, x, y, l, h, v, acc):
    """Un coup de feutre fluo, bords irréguliers, qui avance de gauche à droite."""
    if v <= 0:
        return
    c.save()
    c.clipRect(skia.Rect.MakeXYWH(x - 30, y - 30, (l + 60) * v, h + 60))
    p = pinceau(acc, .95)
    p.setPathEffect(skia.DiscretePathEffect.Make(26, 4, 7))
    polygone(c, [(x - 14, y + 5), (x + l + 16, y - 6), (x + l + 11, y + h + 2), (x - 10, y + h + 8)], p)
    c.restore()


# --- Avec lui
def numero(s, acc, g):
    tete, *l = items(s["arg"])
    n, _, mot = (x.strip() for x in tete.partition(":"))
    l = [(x.partition(":")[0].strip(), x.partition(":")[2].strip()) for x in l]
    q = instants(s, [n] + ([mot] if mot else []) + ([l[0][1] or l[0][0]] if len(l) == 1 else []))
    a0, a1 = q[0], q[1] if mot else 0
    px = tenir(n, "serif", 400, 620)

    def dessous(c, t):
        if len(l) < 2:
            return
        f, (haut, menton) = fuite(s, t, .25), g(t)
        flou(c, 7 + 14 * f, 1 - f)
        for i, (im, _) in enumerate(l * (1 if len(l) > 5 else 2 if len(l) > 2 else 3)):
            if i > 6:
                break
            x, y = [(150, -40), (930, -20), (540, -150), (70, 330), (1010, 300), (170, 640), (930, 620)][i]
            u = ressort((t - s["a"] - i * .05) / .5) if s["a"] > .5 else 1.
            etiquette(c, x, haut + y + math.sin(t * 1.1 + i * 2) * 12, 270, 170, im, "", [-6, 7, 0, 8, -7, -5, 6][i], u)
        c.restore()

    def dessus(c, t):
        f, Y = fuite(s, t, .16), g(t)[1] + 330
        sortir_du_flou(c, n, 540, Y, px, "serif", t - a0 + .08, f, BLANC, "c", .6)
        if mot:
            sortir_du_flou(c, mot, 540, Y + 135, tenir(mot, "titre", 140, 900), "titre", t - a1 + .06, f, acc, "c", .6)
        if len(l) == 1 and t > q[-1]:
            u = (t - q[-1]) / .35
            etiquette(c, 540, Y + (300 if mot else 170) + f * 500, 560, 330, *l[0], -3 + (1 - ressort(u)) * 12, .6 + .4 * ressort(u))
    return {"zone": "torse", "cible": 280, "derriere": dessous, "devant": dessus, "sans": True, "sons": [(a0, "souffle", .8)] + ([(a1, "pose", .8)] if mot else []) + ([(q[-1], "choc", .6)] if len(l) == 1 else [])}


def bon(s, acc, g):
    titre, _, val = (x.strip() for x in s["arg"].partition(":"))
    q = instants(s, [titre, val or titre])
    L, h, clair, fonce = 900, 430, "#CFEBD6", "#2F6B4A"

    def dessus(c, t):
        u, f = (t - s["a"]) / .45, fuite(s, t, .25)
        k = ressort(u)
        c.save()
        c.translate(540 + (1 - k) * 700, min(g(t)[1] + 330, 1330) + f * 700)
        c.rotate(-2.5 + (1 - k) * 9 + math.sin(t * 1.5) * .8)
        boite(c, -L / 2, -h / 2, L, h, 8, clair, 1, .45)
        c.clipRect(skia.Rect.MakeXYWH(-L / 2, -h / 2, L, h), True)
        # La gravure : des ondes entrelacées, comme sur un billet.
        if "guilloche" not in _i:
            d = ""
            for j in range(26):
                d += "M" + "L".join(f"{x} {math.sin(x / 62 + j * .24) * (60 + j * 4) + math.sin(x / 23 + j * .5) * 9:.1f}" for x in range(-460, 470, 10))
            _i["guilloche"] = chemin(d)
        c.drawPath(_i["guilloche"], pinceau(fonce, .16, 1.4))
        c.drawRect(skia.Rect.MakeXYWH(-L / 2 + 18, -h / 2 + 18, L - 36, h - 36), pinceau(fonce, .8, 3))
        c.drawRect(skia.Rect.MakeXYWH(-L / 2 + 18, -h / 2 + 18, 70, h - 36), pinceau(fonce, .28))
        for j in range(9):
            c.drawCircle(-L / 2 + 53, -h / 2 + 45 + j * 43, 17, pinceau(clair, .9, 4))
        px = tenir(titre, "serif", 104, L - 200)
        ecrire(c, titre, -L / 2 + 124, -34, px, "serif", "#17382A", 1, "g", ombre=0, n=1 + len(titre) * borne((t - q[0]) / .35))
        c.drawLine(-L / 2 + 124, 0, L / 2 - 60, 0, pinceau(fonce, .7, 2.5))
        if val:
            w = large(val, "titre", tenir(val, "titre", 78, L - 260)) + 56
            c.drawRect(skia.Rect.MakeXYWH(L / 2 - 60 - w, 42, w, 112), pinceau(BLANC, .6))
            c.drawRect(skia.Rect.MakeXYWH(L / 2 - 60 - w, 42, w, 112), pinceau(fonce, .9, 3))
            ecrire(c, val, L / 2 - 60 - w / 2, 126, tenir(val, "titre", 78, L - 260), "titre", "#17382A", borne((t - q[1]) * 12), ombre=0)
        c.restore()
    return seul(s, titre + " " + val, {"zone": "torse", "cible": 280, "devant": dessus, "texte": 1610, "sons": [(s["a"], "papier", 1.)]})


# --- Plein écran
def clair(s, acc, g):
    l = [x.strip() for x in s["arg"].split("/")]
    q = instants(s, [x.replace("*", "") for x in l])
    # Chaque mot à son instant : on suit sa voix dans l'ordre.
    dits, L, y = list(s["dits"]), [], 0
    for x, a in zip(l, q):
        fort = "*" in x
        x = x.replace("*", "")
        nom = "titre" if fort else "serif"
        px = tenir(x, nom, 210 if fort else 118, 860)
        y += px * (1.04 if fort else 1.02)
        mots, X = [], 540 - large(x, nom, px) / 2
        for m in x.split():
            i = next((i for i, (d, _) in enumerate(dits) if d == nu(m)), None)
            if i is not None:
                a = dits[i][1]
                dits = dits[i + 1:]
            mots.append((m, X, a))
            X += large(m + " ", nom, px) + px * SERRE[nom]
        L.append((mots, y, px, nom, fort))
        y += 26 if fort else 0
    Y0 = 760 - y / 2

    def dessus(c, t):
        feuille_claire(c, t)
        fini = t - max(m[-1][2] for m, *_ in L)
        # Le point bat, et prend la couleur quand la phrase est posée.
        for i in range(4):
            r = 40 + i * 62 + (t * 46) % 62
            c.drawCircle(540, 1330, r, pinceau("#2A2C20", .26 * max(0, 1 - r / 290), 2.5))
        c.drawCircle(540, 1330, 17 + 6 * math.exp(-5 * max(0, fini)) * (fini > 0), pinceau(acc if fini > 0 else ENCRE))
        c.drawCircle(540, 1330, 38, pinceau(ENCRE, .8, 2.5))
        for mots, y, px, nom, fort in L:
            if fort:
                m, X, a = mots[-1]
                feutre(c, mots[0][1], Y0 + y - px * .76, X + large(m, nom, px) - mots[0][1], px * .94, vite((t - a - .16) / .28), acc)
            for m, X, a in mots:
                sortir_du_flou(c, m, X, Y0 + y, px, nom, t - a + .06, 0, ENCRE, "g", 0)
    fort = [m[-1][2] + .16 for m, *_, f in L if f]
    return seul(s, s["arg"].replace("*", ""), {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("livre", 1500, False), "sons": [(s["a"], "volet", .8)] + [(a, "mine", .9) for a in fort]})


N = 6500


def nuage_de(nom):
    """L'objet en points : (x, y, force) dans une boîte de 700, sa trame et ses contours."""
    k = ("points", nom)
    if k not in _i:
        z = 176
        surf = skia.Surface(z, z)
        with surf as c:
            c.clear(0)
            coller(c, nom, z / 2, z / 2, z - 8, z - 8)
        im = surf.toarray(colorType=skia.kRGBA_8888_ColorType).astype(np.float32) / 255
        lum, al = im[..., :3] @ np.float32([.3, .59, .11]), im[..., 3]
        bord = cv2.morphologyEx(lum * al, cv2.MORPH_GRADIENT, np.ones((3, 3)))
        yy, xx = np.mgrid[:z, :z]
        trame = ((xx % 2 == 0) & (yy % 2 == 0)).astype(np.float32)
        force = al * (trame * (.12 + .5 * (1 - lum) + .25 * lum) + bord * 1.5)
        p = np.flatnonzero(force.ravel() > .1)
        r = np.random.default_rng(3)
        w = force.ravel()[p]
        i = r.choice(p, N, replace=len(p) < N, p=w / w.sum())
        _i[k] = np.stack([(i % z - z / 2) * 700 / z, (i // z - z / 2) * 700 / z, np.clip(force.ravel()[i], .2, 1)], 1)
    return _i[k]


def points(s, acc, g):
    l = [(x.partition(":")[0].strip(), x.partition(":")[2].strip()) for x in s["arg"].split(">")]
    q = instants(s, [b or a for a, b in l])
    q[0] = min(q[0], s["a"] + .35)
    r = np.random.default_rng(8)
    ang, dist, ret = r.uniform(0, 6.283, N), r.gamma(2., 95, N), r.uniform(0, .3, N)
    jet = np.stack([np.cos(ang) * dist, np.sin(ang) * dist * .8], 1)

    def dessus(c, t):
        noir_grave(c, acc)
        i = max([k for k, a in enumerate(q) if t >= a - .3] or [0])
        a, b = nuage_de(l[max(0, i - 1)][0]), nuage_de(l[i][0])
        u = np.clip((t - q[i] + .3 - ret) / .5, 0, 1)
        e = (1 - (1 - u) ** 3)[:, None]
        # Au départ des grains dispersés, ensuite l'objet d'avant qui se défait.
        vent = jet * (np.sin(np.pi * np.clip(u, 0, 1))[:, None] * .9 if i else (1 - e) * 1.6)
        p = (a[:, :2] if i else b[:, :2] * .5) * (1 - e) + b[:, :2] * e + vent
        p = p * (1 + .012 * (t - q[i])) + np.stack([np.sin(t * 2 + ang * 3), np.cos(t * 1.7 + ang * 5)], 1) * 1.6
        p[:, 1] += 700
        p[:, 0] += 540
        f = b[:, 2] * (.35 + .65 * e[:, 0]) * (.8 + .2 * np.sin(t * 5 + ang * 9))
        for bas, haut, al, z in ((0, .35, .42, 2.6), (.35, .65, .75, 3.2), (.65, 9, 1., 3.9)):
            m = p[(f >= bas) & (f < haut)]
            if len(m):
                c.drawPoints(skia.Canvas.PointMode.kPoints_PointMode, [skia.Point(float(x), float(y)) for x, y in m], pinceau(BLANC, al, z))
        for j, (_, nom) in enumerate(l):
            if not nom or j < i - 1 or j > i:
                continue
            v = doux((t - q[j] + .1) / .35)
            sort = doux((t - q[j + 1] + .3) / .35) if j + 1 < len(l) else 0
            px = tenir(nom, "serif", 170, 860)
            ecrire(c, nom, 540 + (1 - v) * 500 - sort * 1100, 1290, px, "serif", BLANC if j and j == len(l) - 1 else acc, v * (1 - sort), flou=((1 - v + sort) * 20, 0), ombre=0)
        if i:  # les chevrons passent avec le changement
            v = (t - q[i] + .35) / .5
            if 0 < v < 1:
                for k in range(5):
                    x = 1150 - v * 1500 + k * 58
                    c.drawPath(chemin(f"M{x:.0f} 1212l26 26l-26 26"), pinceau(BLANC, .85 - k * .14, 11))
    return seul(s, " ".join(b for _, b in l), {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("mono", 1480, True), "sons": [(a - .25, "souffle", .9) for a in q]})


def cases(s, acc, g):
    titre, *l = items(s["arg"])
    l = [(x.partition(":")[0].strip(), x.partition(":")[2].strip()) for x in l]
    # Une case jamais nommée reste blanche : l'allumer ferait croire qu'il l'a dite.
    mots = {m for m, _ in s["dits"]}
    vus = [any(nu(m) in mots for m in (b or a).split() if len(nu(m)) > 2) for a, b in l]
    n = len(l)
    dits = iter(instants(s, [b or a for (a, b), v in zip(l, vus) if v]))
    q = [next(dits) if v else 1e9 for v in vus]
    col = 2 if n > 1 else 1
    rang = math.ceil(n / col)
    h = min(330, 900 / rang - 28)

    def dessus(c, t):
        feuille_claire(c, t, "#FFFFFF")
        c.save()
        z = 1.0 + .014 * (t - s["a"])
        c.translate(540, 800)
        c.scale(z, z)
        c.translate(-540, -800)
        ecrire(c, titre, 76, 330, tenir(titre, "titre", 112, 900), "titre", ENCRE, 1, "g", ombre=0)
        c.drawRect(skia.Rect.MakeXYWH(76, 366, 928, 5), pinceau(ENCRE))
        for i, ((im, nom), a) in enumerate(zip(l, q)):
            w = 450 if col == 2 else 928
            x, y = 76 + (i % 2) * 478, 410 + (i // 2) * (h + 28)
            u = t - a
            k = 1 + .05 * math.sin(math.pi * borne(u / .25))
            c.save()
            c.translate(x + w / 2, y + h / 2)
            c.scale(k, k)
            c.translate(-w / 2, -h / 2)
            c.drawRect(skia.Rect.MakeWH(w, h), pinceau(BLANC))
            if u > 0:
                c.drawRect(skia.Rect.MakeWH(w * vite(u / .28), h), pinceau(acc))
            c.drawRect(skia.Rect.MakeWH(w, h), pinceau(ENCRE, .9 if u > 0 else .28, 4))
            v = .45 + .55 * borne(u / .2)
            coller(c, im, w / 2, h * .42, w * .7, h * .62, v)
            ecrire(c, nom or im, w / 2, h - 26, tenir(nom or im, "titre", 56, w - 50), "titre", ENCRE, v, ombre=0)
            c.restore()
        c.restore()
    return {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("livre", 1470, False), "sons": [(a, "touche", .9) for a in q if a < 1e8]}


def anneau(s, acc, g):
    n, mot, im = ([x.strip() for x in s["arg"].split(":")] + ["", ""])[:3]
    v0 = float(n.replace("%", "").replace(",", ".").strip())
    q = instants(s, [n.replace("%", "").strip()] + ([mot] if mot else []))
    debut = max(s["a"], q[0] - .15)

    def dessus(c, t):
        feuille_claire(c, t, "#FFFFFF")
        if im:  # la foule en fond, floue et pâle
            flou(c, 8, .16)
            for i in range(30):
                coller(c, im, 90 + (i % 5) * 225, 190 + (i // 5) * 290 - (t - s["a"]) * 26, 170, 170)
            c.restore()
        v = v0 * doux((t - debut) / .9)
        X, Y, R = 540, 900, 330
        # Une ombre longue, en biais.
        polygone(c, [(X + R * .7, Y - R * .7), (X + R * .7 + 700, Y), (X - R * .7 + 700, Y + 1400), (X - R * .7, Y + R * .7)], skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(X, Y), skia.Point(X + 420, Y + 420)], [skia.Color(20, 22, 10, 80), skia.Color(20, 22, 10, 0)])))
        c.drawCircle(X, Y, R, pinceau(sombre(acc, .1)))
        c.drawCircle(X, Y, R - 66, pinceau(BLANC))
        b = skia.Rect.MakeXYWH(X - R + 66, Y - R + 66, 2 * R - 132, 2 * R - 132)
        c.drawArc(b, -90, 3.6 * v, True, pinceau(acc))
        c.drawCircle(X, Y, 104, pinceau(BLANC))
        c.drawCircle(X, Y, 104, pinceau(ENCRE, 1, 7))
        if im:
            coller(c, im, X, Y, 134, 134)
        txt = f"{v:.0f}" if v0 == int(v0) else f"{v:.1f}".replace(".", ",")
        ecrire(c, txt, 110, 400, 220, "titre", ENCRE, 1, "g", ombre=0)
        ecrire(c, "%", 122 + large(txt, "titre", 220), 318, 96, "titre", ENCRE, 1, "g", ombre=0)
        # Le fil relie le nombre à la part.
        a = math.radians(-90 + 1.8 * v0)
        bx, by = X + math.cos(a) * 180, Y + math.sin(a) * 180
        k, coin = doux((t - debut - .5) / .4), min(bx + 40, 900)
        k1, k2 = borne(k * 2), borne(k * 2 - 1)
        if k1:
            c.drawLine(112, 446, 112 + (coin - 112) * k1, 446, pinceau(ENCRE, 1, 6))
        if k2:
            c.drawLine(coin, 446, coin + (bx - coin) * k2, 446 + (by - 446) * k2, pinceau(ENCRE, 1, 6))
        if t > debut + .5:
            c.drawCircle(112, 446, 11, pinceau(ENCRE))
        if t > debut + .85:
            c.drawCircle(bx, by, 13, pinceau(ENCRE))
        if mot:
            sortir_du_flou(c, mot, 112, 530, tenir(mot, "serif", 78, min(bx, 860) - 130 if bx > 500 else 800), "serif", t - q[1] + .06, 0, ENCRE, "g", 0)
    return {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("livre", 1440, False), "sons": [(debut, "remplit", .9)]}


def portrait(s, acc, g):
    im, nom, tag = ([x.strip() for x in s["arg"].split(":")] + ["", ""])[:3]
    q = instants(s, [nom or im] + ([tag] if tag else []))

    def dessus(c, t):
        feuille_claire(c, t)
        # La même image, énorme et pâle, derrière.
        flou(c, 5, .07)
        coller(c, im, 700, 820, 1700, 1700)
        c.restore()
        u = t - s["a"]
        v = vite(u / .4)
        flou(c, (1 - v) * 24, borne(u * 6 + .15))
        c.translate(540, 700)
        c.rotate(-3.5 + (1 - v) * 7 + .25 * u)
        c.scale(1.12 - .12 * v, 1.12 - .12 * v)
        boite(c, -300, -390, 600, 780, 4, BLANC, 1, .4)
        c.translate(-274, -364)
        c.clipRect(skia.Rect.MakeWH(548, 728), True)
        tuile(c, s, im, 548, 728, t, u, 1)
        c.restore()
        px = tenir(nom.upper(), "serif", 190, 880)
        sortir_du_flou(c, nom.upper(), 540, 1130 + px * .85, px, "serif", t - q[0] + .06, 0, ENCRE, "c", 0)
        if tag and t > q[1]:
            y, p = 1130 + px * .85 + 48, tenir(tag.upper(), "titre", 50, 800)
            w, k = large(tag.upper(), "titre", p) + 44, ressort((t - q[1]) / .3)
            c.save()
            c.translate(540, y + 36)
            c.scale(k, 1)
            boite(c, -w / 2, -36, w, 72, 8, sombre(acc, .22))
            ecrire(c, tag.upper(), 0, p * .36, p, "titre", acc, ombre=0)
            c.restore()
    return seul(s, nom + " " + tag, {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("livre", 1530, False), "sons": [(s["a"], "photo", .9), (q[0], "pose", .7)]})


def article(s, acc, g):
    titre, *bas = items(s["arg"])
    brut = titre.replace("*", "")
    forts = {nu(m) for m in titre.split() if m.startswith("*")}
    px = 128 if len(brut) < 44 else 104
    l = couper(brut, "titre", px, 880)
    dits = dict(reversed([(d, a) for d, a in s["dits"]]))
    fond = sombre(acc, .62)

    def dessus(c, t):
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau(fond))
        for x in range(0, W, 14):  # des côtes, comme un tissu
            c.drawRect(skia.Rect.MakeXYWH(x, 0, 6, H), pinceau("#000000", .02 + .07 * x / W))
        c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(300, 700), 1300, [skia.Color(255, 255, 255, 16), skia.Color(0, 0, 0, 90)])))
        grain(c, .1, 2)
        c.save()
        z = 1 + .014 * (t - s["a"])
        c.scale(z, z)
        y = 760 - len(l) * px * .56
        c.drawRect(skia.Rect.MakeXYWH(90, y - 70, 120, 14), pinceau(acc))
        for x in l:
            y += px * 1.1
            X = 90
            for m in x.split():
                w = large(m, "titre", px)
                v = vite((t - dits.get(nu(m), s["a"]) - .05) / .3) if nu(m) in forts else 0
                feutre(c, X, y - px * .8, w, px, v, acc)
                ecrire(c, m, X, y, px, "titre", ENCRE if v > .5 else BLANC, 1, "g", ombre=0)
                X += large(m + " ", "titre", px) + px * SERRE["titre"]
        if bas:
            ecrire(c, bas[0], 90, y + 110, tenir(bas[0], "leger", 58, 880), "leger", BLANC, .85, "g", ombre=0)
        c.restore()
        # Le bas de la page commence, déchiré en marche.
        polygone(c, [(0, 1650), (620, 1650), (620, 1700), (W, 1700), (W, H), (0, H)], pinceau(PAPIER))
    return seul(s, brut, {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("mono", 1520, True), "sons": [(s["a"], "papier", .9)] + [(dits[m], "mine", .9) for m in forts if m in dits]})


FORMATS = {f.__name__: f for f in (numero, bon, clair, points, cases, anneau, portrait, article)}
