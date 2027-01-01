"""Les formats « studio » (références du 25/12/2026 : rpn, alexgodlewsky, vibemarketer). Marchent avec tous les styles.

Écran coupé en 2 : une scène animée en haut, lui en bas.
    @affiche ton corps change | montagne | horloge=change | rayons:haltere     le titre se construit mot à mot et déborde sur sa moitié, derrière sa tête ; le décor change dessous
    @pilules haltere:ta séance | lune:ton repos              un objet sort d'une pilule, le texte s'écrit, tout change au mot dit
Tableau : fond blanc, une fenêtre où la caméra voyage, lui dans une carte, la tête qui dépasse.
    @tableau Ta semaine | haltere:séance:3 fois | lune:repos:*8 heures          « * » : entouré au stylo rouge
Plein écran, 1 à 3 secondes, il disparaît :
    @horizon Banksy                          1 mot immense posé sur une ligne d'horizon, les couleurs défilent puis se posent
    @gribouille aucun régime | nuit          des mots peints à la main qui tremblent, sur un décor
    @autour haltere                          ses mots se posent autour d'un objet, la caméra avance d'un cran à chaque bloc (*mot : en italique)
    @ciel haltere : les filles / fortes      un objet sur une colonne dans le ciel, le titre derrière, les nuages passent devant
    @cadres bol:repas | haltere:séance       un mur de cadres dorés, la caméra va de l'un à l'autre au mot dit (objet, décor ou clip)
    @ia nom                                  un clip fait par Higgsfield, en plein écran (voir IA.md) ; « @ia nom haut » : dans la moitié du haut

Décors : montagne, nuit, mer, horloge, salle, rayons (« rayons:objet » met l'objet au milieu).
"""
import math
import pathlib

import cv2
import numpy as np
import skia

from fiche import nu
from outils import *  # noqa: F403
from outils import _i, _pos
from scenes import HAUT_LIBRE, fuite, instants, items

COUTURE = 900  # la ligne entre la scène et lui
FENETRE, CARTE = (40, 215, 1000, 575), (40, 985, 1000, 815)
ENCRE = "#121014"
BIBLIO = pathlib.Path.home() / ".cache/ep-montage/ia"
BROLLS = pathlib.Path.home() / ".cache/ep-montage/brolls"  # ses vraies images, gardées dans Notion


def lettres(c, txt, x, y, px, nom, p):
    """Un texte avec un pinceau libre (contour, dégradé), calé à gauche."""
    if not txt:
        return
    g, xs = _pos(txt, nom, px)
    b = skia.TextBlobBuilder()
    b.allocRunPosH(police(nom, px), g, [float(q) for q in xs[: len(g)]], 0)
    c.drawTextBlob(b.make(), x, y, p)


def capitale(nom, px):
    return police(nom, px).getMetrics().fCapHeight


def degrade(y0, y1, *coul):
    return skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, y0), skia.Point(0, y1)], [teinte(q) for q in coul]))


def polygone(c, pts, p):
    q = skia.PathBuilder()
    q.moveTo(*pts[0])
    for x in pts[1:]:
        q.lineTo(*x)
    q.close()
    c.drawPath(q.detach(), p)


def crete(l, h, base, haut, graine, dx=0.):
    """Une ligne de montagnes, continue d'un bord à l'autre."""
    f = lambda x: sum(math.sin((x + dx) / (l * k) * 6.28 + graine * n) * v for n, (k, v) in enumerate(((1.1, .5), (.47, .3), (.21, .14), (.09, .05)), 1))
    return [(0, h)] + [(l * i / 60, base - haut * (.5 + .5 * f(l * i / 60))) for i in range(61)] + [(l, h)]


def bruit(l, h, graine):
    """Un gros nuage rond : des boules de plus en plus petites vers les bords, rongées par du bruit, clair en haut, bleuté dessous."""
    k = ("nuage", l, h, graine)
    if k not in _i:
        r = np.random.default_rng(graine)
        x, y = np.meshgrid(np.linspace(-1, 1, l // 2, dtype=np.float32), np.linspace(-1, 1, h // 2, dtype=np.float32))
        d = np.zeros_like(x)
        for q in range(26):
            X = r.uniform(-.62, .62)
            R = (.44 - .32 * abs(X)) * r.uniform(.6, 1)
            Y = .42 - r.uniform(0, 1) * (.75 - abs(X))
            d = np.maximum(d, 1 - np.sqrt((x - X) ** 2 * (l / h) ** .7 + (y - Y) ** 2) / R)
        s = sum(cv2.resize(r.random((max(2, h // q), max(2, l // q)), np.float32), (l // 2, h // 2), interpolation=cv2.INTER_CUBIC) * v for q, v in ((90, .5), (44, .28), (20, .15), (9, .07)))
        a = np.clip((d - .1 - (s - .3) * .55) / .3, 0, 1) * np.clip((.8 - y) * 2.6, 0, 1)
        a = cv2.GaussianBlur(a * a * (3 - 2 * a), (0, 0), 1.6)
        o = np.clip(.62 + d * .5 - y * .2 + (s - .5) * .3, 0, 1)[..., None]
        im = np.dstack([np.float32([196, 214, 233]) * (1 - o) + 255 * o, a * 255])
        _i[k] = skia.Image.fromarray(np.clip(im, 0, 255).astype(np.uint8).copy(), skia.kRGBA_8888_ColorType)
    return _i[k]


def nuage(c, x, y, l, h, graine, a=1.):
    c.drawImageRect(bruit(l, h, graine), skia.Rect.MakeXYWH(x, y, l, h), skia.SamplingOptions(skia.FilterMode.kLinear), pinceau(BLANC, a))


# --- Les décors : 2 ou 3 aplats de couleur et 1 seul mouvement. Boîte 0, 0, l, h.
def montagne(c, l, h, t, u, obj):
    c.drawRect(skia.Rect.MakeWH(l, h), degrade(0, h, "#7F93C9", "#C6CEE6"))
    c.drawCircle(l * .68, h * (.62 - .16 * vite(u / 1.6)), h * .27, pinceau("#FFF3D6"))
    for i, (b, k, q) in enumerate(((.9, .42, "#8B9CC9"), (1.0, .38, "#5269A3"), (1.12, .34, "#1F2C58"))):
        polygone(c, crete(l * 1.0, h, h * b, h * k, 3 + i * 2, t * (14 + i * 26)), pinceau(q))


def nuit(c, l, h, t, u, obj):
    c.drawRect(skia.Rect.MakeWH(l, h), degrade(0, h, "#1B1140", "#7A2F86", "#F0795B"))
    for i in range(34):
        c.drawCircle(hasard(i) * l, hasard(i + 50) * h * .55, 1.5 + 2 * hasard(i + 90), pinceau(BLANC, .35 + .5 * abs(math.sin(t * 2 + i))))
    c.drawCircle(l * .64, h * (.4 - .1 * vite(u / 1.4)), h * .13, pinceau("#FFE9B8"))
    for i, (b, k, q) in enumerate(((.92, .3, "#6B2C7E"), (1.02, .28, "#431C5C"), (1.12, .26, "#1D0E33"))):
        polygone(c, crete(l, h, h * b, h * k, 5 + i * 3, t * (10 + i * 22)), pinceau(q))


def mer(c, l, h, t, u, obj, ciel=("#C9B9A6", "#E8B992"), eau=("#5C8EB0", "#2F6188"), H0=.55):
    y0 = h * H0
    c.drawRect(skia.Rect.MakeWH(l, h), degrade(0, y0, *ciel))
    houle = lambda x: math.sin(x / l * 4.2 + t * .9) * 7 + math.sin(x / l * 9 - t * 1.3) * 3
    polygone(c, [(0, h)] + [(l * i / 40, y0 + houle(l * i / 40)) for i in range(41)] + [(l, h)], degrade(y0, h, *eau))
    for i in range(46):
        k = hasard(i) ** 1.5
        y, L = y0 + 14 + k * (h - y0), 40 + 260 * k * hasard(i + 7)
        x = (hasard(i + 31) * (l + 400) + t * (18 + 50 * k)) % (l + 400) - 200
        c.drawLine(x, y, x + L, y + 2, pinceau(BLANC, .05 + .09 * hasard(i + 3), 2 + 5 * k))


def horloge(c, l, h, t, u, obj):
    c.drawRect(skia.Rect.MakeWH(l, h), pinceau("#ECE2D2"))
    x, y, R = l * .5, h * .5, h * .27
    for i in range(28):
        a, v = i / 28 * 6.283, vite((u - i * .012) / .5)
        c.drawLine(x + math.cos(a) * R * 1.18, y + math.sin(a) * R * 1.18, x + math.cos(a) * R * (1.18 + (1.2 + .5 * (i % 2)) * v), y + math.sin(a) * R * (1.18 + (1.2 + .5 * (i % 2)) * v), pinceau("#D93A1F", 1, 4))
    c.drawCircle(x, y, R * 1.1 * ressort(u / .5), pinceau("#D93A1F"))
    c.drawCircle(x, y, R * .95 * ressort(u / .5), pinceau("#FBF6EC"))
    for i in range(12):
        a = i / 12 * 6.283
        c.drawLine(x + math.cos(a) * R * .74, y + math.sin(a) * R * .74, x + math.cos(a) * R * .85, y + math.sin(a) * R * .85, pinceau(ENCRE, 1, 6))
    for v, L, e in ((t * 2.4, .66, 9), (t * .35 + 1, .44, 13)):
        c.drawLine(x, y, x + math.sin(v) * R * L, y - math.cos(v) * R * L, pinceau(ENCRE, 1, e))
    c.drawCircle(x, y, 13, pinceau(ENCRE))


def salle(c, l, h, t, u, obj):
    c.drawRect(skia.Rect.MakeWH(l, h), degrade(0, h, "#F2B705", "#E8890C"))
    c.drawCircle(l * .5, h * .5, h * .4, pinceau("#FFD75E", .6))
    c.drawRect(skia.Rect.MakeXYWH(0, h * .9, l, h * .1), pinceau(ENCRE))
    y, p = h * (.5 - .2 * (.5 - .5 * math.cos(u * 3))), pinceau(ENCRE)  # la barre monte et descend
    for s in (-1, 1):
        c.drawRect(skia.Rect.MakeXYWH(l * .5 + s * l * .2 - 14, h * .16, 28, h * .76), pinceau("#7A3E05"))
        for i, (r, e) in enumerate(((.2, 36), (.16, 30), (.11, 24))):
            c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(l * .5 + s * (l * .3 + i * 42) - e / 2, y - h * r, e, h * r * 2), 9, 9), p)
    c.drawLine(l * .1, y, l * .9, y, pinceau(ENCRE, 1, 16))


def rayons(c, l, h, t, u, obj, coul=("#D93A1F", "#ECE2D2")):
    c.drawRect(skia.Rect.MakeWH(l, h), pinceau(coul[1]))
    R = l + h
    for i in range(16):
        a = i / 16 * 6.283 + t * .12
        polygone(c, [(l / 2, h / 2), (l / 2 + math.cos(a) * R, h / 2 + math.sin(a) * R), (l / 2 + math.cos(a + .196) * R, h / 2 + math.sin(a + .196) * R)], pinceau(coul[0]))
    if obj:
        z = h * .56 * ressort(u / .5)
        c.drawCircle(l / 2, h / 2, z * .62, pinceau(coul[1]))
        coller(c, obj, l / 2, h / 2 + math.sin(t * 2) * 6, z, z)


DECORS = {f.__name__: f for f in (montagne, nuit, mer, horloge, salle, rayons)}


class Clip:
    """Un clip IA lu dans l'ordre. Plus court que la scène : il ralentit pour la remplir."""
    def __init__(self, p):
        self.c = cv2.VideoCapture(str(p))
        self.fps, self.n = self.c.get(cv2.CAP_PROP_FPS) or 30, int(self.c.get(cv2.CAP_PROP_FRAME_COUNT))
        self.i, self.im = -1, None

    def a(self, u, dure):
        k = min(int(u * min(1, self.n / self.fps / max(.1, dure)) * self.fps), self.n - 1)
        if k < self.i or k > self.i + 90:
            self.c.set(cv2.CAP_PROP_POS_FRAMES, k)
            self.i = k - 1
        while self.i < k:
            ok, f = self.c.read()
            self.i += 1
            if ok:
                self.im = skia.Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2BGRA), skia.kBGRA_8888_ColorType)
        return self.im


def clip_de(s, nom):
    """Le clip du reel (dossiers ia/ et brolls/ à côté de la vidéo), sinon la réserve commune."""
    return next((p for p in (s["dossier"] / "ia" / f"{nom}.mp4", s["dossier"] / "brolls" / f"{nom}.mp4", BROLLS / f"{nom}.mp4", BIBLIO / f"{nom}.mp4") if p.exists()), None)


def montrer(c, s, nom, l, h, t, u, dure):
    """Remplit la boîte 0, 0, l, h : décor, clip IA ou objet."""
    nom, _, obj = (x.strip() for x in nom.partition(":"))
    c.save()
    c.clipRect(skia.Rect.MakeWH(l, h), True)
    p = None if nom in DECORS else clip_de(s, nom)
    if nom in DECORS:
        DECORS[nom](c, l, h, t, max(0, u), obj)
    elif p:
        # Un lecteur par clip et par scène : 2 scènes sur le même clip ne se gênent pas.
        im = s.setdefault("clips", {}).setdefault(nom, Clip(p) if nom not in s.get("clips", {}) else None).a(max(0, u), dure)
        if im:
            k = max(l / im.width(), h / im.height()) * (1 + .012 * max(0, u))
            c.drawImageRect(im, skia.Rect.MakeXYWH((l - im.width() * k) / 2, (h - im.height() * k) / 2, im.width() * k, im.height() * k), skia.SamplingOptions(skia.CubicResampler.Mitchell()))
    else:
        c.drawRect(skia.Rect.MakeWH(l, h), degrade(0, h, "#FBF3E4", "#E6CFAE"))
        z = min(l, h) * .74 * (1 + .01 * max(0, u))
        coller(c, nom, l / 2, h / 2, z, z)
    c.restore()


def seul(s, titre, out):
    """Le titre dit déjà tous les mots : pas de sous-titre en double."""
    tout = {nu(x) for x in titre.replace("/", " ").split()}
    return {**out, "sans": True} if all(m in tout for m, _ in s["dits"]) else out


def decors(s, l):
    """Chaque décor arrive à son mot (« horloge=change »), sinon ils se partagent la scène, chacun sur le début d'un mot."""
    n, z, d = len(l), s["z"], [q for _, q in s["dits"]]
    out = []
    for i, x in enumerate(l):
        nom, _, mot = (y.strip() for y in x.partition("="))
        vise = s["a"] + (z - s["a"]) * i / n
        out.append((nom, s["a"] if not i else instants(s, [mot])[0] if mot else min(d, key=lambda q: abs(q - vise))))
    return sorted(out, key=lambda x: x[1])


def affiche(s, acc, g):
    titre, *fonds = items(s["arg"])
    l = [x.strip() for x in titre.split("/")] if "/" in titre else titre.split()
    q, F = instants(s, l), decors(s, fonds or ["montagne", "horloge", "rayons"])
    l = [x.upper() for x in l]
    px = [tenir(x, "affiche", 215 if len(l) < 4 else 178, 640) for x in l]
    # La dernière ligne passe sous la couture, derrière sa tête.
    y, Y = COUTURE + capitale("affiche", px[-1]) * .86, []
    for p in reversed(px):
        Y.append(y)
        y -= capitale("affiche", p) + 24
    Y.reverse()

    def dessous(c, t):
        c.save()
        c.clipRect(skia.Rect.MakeWH(W, COUTURE))
        i = max([k for k, x in enumerate(F) if t >= x[1] - .02] or [0])
        montrer(c, s, F[i][0], W, COUTURE, t, t - F[i][1], 9)
        c.restore()
        f = fuite(s, t, .1)
        for j, (x, p, b, a) in enumerate(zip(l, px, Y, q)):
            u = t - a
            if u <= 0:
                continue
            # D'abord le contour, puis la couleur monte dedans.
            trem = (math.sin(int(t * 12) * 5.1 + j) * 1.6, math.cos(int(t * 12) * 3.7 + j) * 1.6)
            c.save()
            c.translate(44 + trem[0] - (1 - vite(u / .25)) * 60, b + trem[1])
            if u > .1:
                lettres(c, x, 7, 8, p, "affiche", pinceau(ENCRE, 1 - f))
                c.save()
                c.clipRect(skia.Rect.MakeXYWH(-30, 30 - (p * 1.5) * vite((u - .1) / .3), 900, p * 1.6))
                lettres(c, x, 0, 0, p, "affiche", pinceau(BLANC if j == len(l) - 1 and len(l) > 1 else acc, 1 - f))
                c.restore()
            lettres(c, x, 0, 0, p, "affiche", pinceau(ENCRE, 1 - f, 7))
            c.restore()
    return seul(s, titre, {"zone": "coupe", "derriere": dessous, "legende": ("mono", HAUT_LIBRE + 60, True), "sons": [(a, "pose", .9) for a in q] + [(a, "volet", .8) for _, a in F[1:]]})


def pilules(s, acc, g):
    l = [(x.split(":") + [""])[:2] for x in items(s["arg"])]
    l = [(a.strip(), (b or a).strip()) for a, b in l]
    q = instants(s, [b for _, b in l])
    q[0] = min(q[0], s["a"])

    def dessous(c, t):
        c.drawRect(skia.Rect.MakeWH(W, COUTURE), pinceau("#050506"))
        i = max([k for k, a in enumerate(q) if t >= a] or [0])
        im, txt = l[i]
        u, X, Y = t - q[i], 540, 690
        px = tenir(txt, "leger", 66, 700)
        # La pilule change de largeur en douceur d'un texte à l'autre.
        av = large(l[i - 1][1], "leger", tenir(l[i - 1][1], "leger", 66, 700)) if i else 60
        L = (av + (large(txt, "leger", px) - av) * vite(u / .35)) + 110
        saut = abs(math.sin(min(1, u / .4) * math.pi)) * 34
        lueur = pinceau(acc, .3 * vite(u / .5))
        lueur.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 90))
        c.drawCircle(X, Y - 190, 150, lueur)
        # L'objet sort de derrière la pilule, écrasé puis étiré.
        k = ressort(u / .5)
        c.save()
        c.translate(X, Y - 10)
        c.scale(1.18 - .18 * k, .35 + .65 * k)
        c.rotate(math.sin(t * 1.7) * 3 + (1 - k) * -24)
        coller(c, im, 0, -205 - saut, 400, 400, borne(u * 12))
        c.restore()
        y = Y - saut * .25
        boite(c, X - L / 2, y - 66, L, 132, 66, "#17181B", 1, 0, 2, "#33353B")
        ecrire(c, txt, X, y + px * .34, px, "leger", BLANC, 1, "c", ombre=0, n=1 + len(txt) * borne(u / .32))
    return {"zone": "coupe", "derriere": dessous, "legende": ("mono", COUTURE + 14, False), "sons": [(a, "clic", .9) for a in q]}


def tableau(s, acc, g):
    titre, *l = items(s["arg"])
    l = [([y.strip() for y in x.split(":")] + ["", ""])[:3] for x in l]
    q = instants(s, [(x[1] or x[0]) + " " + x[2].lstrip("*") for x in l])
    x0, y0, L, h = FENETRE
    haut = 52
    vue = h - haut
    n, col = len(l), 2 if len(l) in (2, 4) else 3
    places = [((i % col) * 470, 330 + (i // col) * 400) for i in range(n)]
    lt = tenir(titre, "gras", 150, 1200)
    mw, mh = max(large(titre, "gras", lt), min(n, col) * 470 - 50), 330 + ((n - 1) // col + 1) * 400 if n else 260
    # La caméra : le titre, chaque carte à son mot, puis tout le tableau.
    cam = [(-9, large(titre, "gras", lt) / 2, 200, min(1.1, 900 / (large(titre, "gras", lt) + 60)))]
    cam += [(a, X + 210, Y + 172, 1.42) for a, (X, Y) in zip(q, places)]
    if n > 1 and s["z"] - q[-1] > 1.7:
        cam.append((s["z"] - .95, mw / 2, mh / 2, min(L / (mw + 160), vue / (mh + 120))))

    def dessous(c, t):
        r = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(*CARTE), 34, 34)
        c.drawDRRect(skia.RRect.MakeRect(skia.Rect.MakeWH(W, H)), r, pinceau("#F6F5F2"))
        boite(c, x0, y0, L, h, 22, "#FDFDFC", 1, .16)
        c.save()
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x0, y0, L, h), 22, 22), True)
        i = max(k for k, v in enumerate(cam) if t >= v[0])
        a, b = cam[max(0, i - 1)], cam[i]
        k = doux((t - b[0]) / .5)
        cx, cy = a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k
        z = math.exp(math.log(a[3]) * (1 - k) + math.log(b[3]) * k) * (1 - .1 * math.sin(k * math.pi)) * (1 + .012 * min(3, max(0, t - max(b[0], s["a"]))))
        c.save()
        c.translate(x0 + L / 2, y0 + haut + vue / 2)
        c.scale(z, z)
        c.translate(-cx, -cy)
        for u in range(-6, 40):
            for v in range(-6, 26):
                c.drawCircle(u * 60, v * 60, 1.6, pinceau("#D3D0C9"))
        ecrire(c, titre, 0, 190, lt, "gras", ENCRE, 1, "g", ombre=0)
        w = large(titre, "gras", lt)
        tracer(c, f"M4 228Q{w * .5:.0f} 214 {w:.0f} 232", doux((t - s["a"] - .15) / .45), "#D7263D", 9)
        for (im, nom, det), (X, Y), a in zip(l, places, q):
            boite(c, X, Y, 420, 344, 18, BLANC, 1, .1, 2, "#E3E0D9")
            boite(c, X + 14, Y + 14, 392, 196, 10, "#F1ECE2")
            c.save()
            c.translate(X + 14, Y + 14)
            c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeWH(392, 196), 10, 10), True)
            montrer(c, s, im, 392, 196, t, t - a, 6)
            c.restore()
            ecrire(c, nom or im, X + 24, Y + 266, tenir(nom or im, "gras", 46, 372), "gras", ENCRE, 1, "g", ombre=0)
            d = det.lstrip("* ")
            p = tenir(d, "leger", 40, 350)
            ecrire(c, d, X + 24, Y + 318, p, "leger", "#6B675F", 1, "g", ombre=0)
            if det.startswith("*"):
                w = large(d, "leger", p)
                tracer(c, f"M{X + 24 + w * .8:.0f} {Y + 276}Q{X + w * .3:.0f} {Y + 262} {X + 8} {Y + 303}Q{X + 14} {Y + 340} {X + 24 + w * .55:.0f} {Y + 336}Q{X + 48 + w:.0f} {Y + 332} {X + 44 + w:.0f} {Y + 302}Q{X + 34 + w:.0f} {Y + 274} {X + 24 + w * .5:.0f} {Y + 272}", doux((t - a - .55) / .4), "#D7263D", 6)
        c.restore()
        c.drawRect(skia.Rect.MakeXYWH(x0, y0, L, haut), pinceau("#1E1E21"))
        for j, w in enumerate(("#FF5F57", "#FEBC2E", "#28C840")):
            c.drawCircle(x0 + 30 + j * 26, y0 + haut / 2, 8, pinceau(w))
        c.restore()
    sons = [(s["a"] + .15, "mine", 1.)] + [(a, "volet", .7) for a in q] + [(a + .55, "mine", .8) for a, x in zip(q, l) if x[2].startswith("*")]
    return {"zone": "fenetre", "derriere": dessous, "legende": ("livre", 882, False), "sons": sons}


CIELS = [(("#4FA3D1", "#8CCBE6"), ("#8A4B2B", "#5E2F1B")), (("#05050A", "#3A1A7A"), ("#1A0608", "#000000")), (("#2F7D4A", "#D8E84A"), ("#7A2410", "#2A0A06")), (("#C9B9A6", "#E8B992"), ("#5C8EB0", "#2F6188"))]


def horizon(s, acc, g):
    txt = s["arg"].strip()
    a0 = instants(s, [txt])[0]
    px = tenir(txt, "livre", 230, 900)

    def dessus(c, t):
        # 3 ciels en rafale, puis le dernier se pose. Le mot est dessus depuis le début.
        u = t - s["a"]
        i = min(3, int(u / .16))
        mer(c, W, H, t * (1 if i == 3 else 6), u, "", *CIELS[i], .53)
        v = borne((t - min(a0, s["a"] + .3)) / .45)
        x0, y = 540 - large(txt, "livre", px) / 2, H * .53 - 34
        for j, m in enumerate(txt):
            e = vite(v * 2.2 - j / max(1, len(txt)) * 1.2)
            ecrire(c, m, x0 + float(_pos(txt, "livre", px)[1][j]), y, px, "livre", BLANC, e, "g", ((1 - e) * 26, 0), .25)
    return seul(s, txt, {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("mono", 1330, True), "sons": [(s["a"], "souffle", 1.), (s["a"] + .48, "choc", .8)]})


def gribouille(s, acc, g):
    txt, *fond = items(s["arg"])
    l = [x.strip() for x in txt.split("/")] if "/" in txt else txt.split()
    q = instants(s, l)
    px = [tenir(x.upper(), "pinceau", 430, 860) for x in l]
    # Un accent sur une capitale demande de l'air au-dessus.
    pas = [p * (.9 if j and any(m in x.upper() for m in "ÉÈÊËÀÂÎÏÔÛÙ") else .76) for j, (x, p) in enumerate(zip(l, px))]
    ht = sum(pas)

    def dessus(c, t):
        u = t - s["a"]
        if fond:
            montrer(c, s, fond[0], W, H, t, u, s["z"] - s["a"])
            c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#07060A", .45))
        else:
            c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(540, 800), 1100, [teinte("#2A1410"), teinte("#0A0708")])))
        y, boil = 820 - ht / 2, int(t * 10)
        for j, (x, p, a) in enumerate(zip(l, px, q)):
            x, y = x.upper(), y + pas[j]
            v = borne((t - a) / .3)
            if not v:
                continue
            w = large(x, "pinceau", p)
            c.save()
            c.clipRect(skia.Rect.MakeXYWH(540 - w / 2 - 40, y - p * 1.2, (w + 80) * v, p * 1.6))
            # 3 passages de pinceau qui ne tombent jamais au même endroit.
            for k in range(3):
                e = pinceau("#FBF6EE", (.95, .8, .55)[k], p * (.03, .016, .008)[k])
                e.setStyle(skia.Paint.kStrokeAndFill_Style)
                e.setPathEffect(skia.DiscretePathEffect.Make(24, 3 + 1.5 * k, boil * 7 + k))
                lettres(c, x, 540 - w / 2 + (hasard(boil + k * 9 + j) - .5) * 14 * k, y + (hasard(boil + k * 5 + j) - .5) * 14 * k, p, "pinceau", e)
            c.restore()
    return seul(s, txt, {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("mono", 1400, True), "sons": [(a, "mine", 1.) for a in q]})


# Où tombe chaque mot autour de l'objet : (x, y, calage, taille). Le regard fait le tour.
TOUR = {1: [(540, 560, "c", 150)], 2: [(500, 560, "d", 150), (530, 560, "g", 150)],
        3: [(500, 540, "d", 140), (530, 540, "g", 140), (540, 1330, "c", 170)],
        4: [(500, 540, "d", 140), (530, 540, "g", 140), (285, 980, "d", 92), (540, 1330, "c", 170)],
        5: [(500, 540, "d", 140), (530, 540, "g", 140), (285, 960, "d", 92), (795, 960, "g", 92), (540, 1330, "c", 170)],
        6: [(500, 540, "d", 140), (530, 540, "g", 140), (285, 930, "d", 88), (285, 1015, "d", 88), (795, 970, "g", 88), (540, 1330, "c", 170)],
        7: [(500, 540, "d", 140), (530, 540, "g", 140), (285, 930, "d", 88), (285, 1015, "d", 88), (795, 930, "g", 88), (795, 1015, "g", 88), (540, 1330, "c", 170)]}


def autour(s, acc, g):
    obj = s["arg"].strip()
    pages = []
    for b in s["blocs"]:
        w = [(m.strip(".,;:"), v[0], st) for p in b["parts"] for x in p for m, v, st in zip(x["mots"], x["t"], x["marques"])]
        for i in range(0, len(w), 7):
            pages.append(w[i: i + 7])

    def dessus(c, t):
        i = max([k for k, p in enumerate(pages) if t >= p[0][1] - .06] or [0])
        p, u = pages[i], t - (pages[i][0][1] - .06 if i else s["a"])
        # Une table sombre vue de dessus, l'objet au milieu, la caméra saute d'un cran à chaque page.
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#3A2114"))
        z = 1 + .13 * (i % 3) + .012 * u + .05 * (1 - vite(u / .3))
        c.save()
        c.translate(540, 900)
        c.scale(z, z)
        c.translate(-540, -900)
        for k in range(9):
            c.drawRect(skia.Rect.MakeXYWH(-300, -200 + k * 260, 1700, 256), pinceau(("#5A3320", "#64391F", "#532E1C")[k % 3]))
            for j in range(9):
                yy = -190 + k * 260 + j * 28 + hasard(k * 9 + j) * 14
                tracer(c, f"M-300 {yy:.0f}Q{200 + 500 * hasard(j + k):.0f} {yy + 14 * (hasard(j * 3 + k) - .5):.0f} 1400 {yy + 5:.0f}", 1, "#3A2114", 2, 0, .35)
        o = pinceau("#000000", .55)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 34))
        c.drawOval(skia.Rect.MakeXYWH(350, 800, 400, 330), o)
        coller(c, obj, 540, 920, 500, 500)
        c.restore()
        c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(540, 900), 1150, [skia.Color(0, 0, 0, 0), skia.Color(0, 0, 0, 190)])))
        l = []
        for (m, a, st), (x, y, pos, px) in zip(p, TOUR[len(p)]):
            nom = "chicit" if st in "*#" else "gras"
            place = 440 if pos != "c" and px > 100 else 235 if pos != "c" else 900
            l.append([m, a, nom, x, y, pos, tenir(m, nom, px * (1.12 if nom == "chicit" else 1), place)])
        if len(l) > 1:  # les 2 mots du haut se centrent ensemble
            e = (large(l[0][0], l[0][2], l[0][6]) - large(l[1][0], l[1][2], l[1][6])) / 2
            l[0][3], l[1][3] = 525 + e, 555 + e
        for m, a, nom, x, y, pos, px in l:
            sortir_du_flou(c, m, x, y, px, nom, t - a + .06, 0, BLANC, pos, .7)
    return {"zone": "bloc", "plein": True, "devant": dessus, "sans": True, "sons": [(s["a"], "pose", 1.)] + [(p[0][1] - .06, "volet", 1.) for p in pages[1:]]}


def ciel(s, acc, g):
    obj, _, titre = (x.strip() for x in s["arg"].partition(":"))
    l = [x.strip() for x in titre.split("/")] if "/" in titre else titre.split()
    q = instants(s, l)
    l = [x.upper() for x in l]
    px = [tenir(x, "affiche", 330, 900) for x in l]

    def colonne(c, x, y, l0, a=1.):
        p = lambda A, B: skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([skia.Point(A, 0), skia.Point(B, 0)], [teinte(k) for k in ("#B9A88C", "#FBF5E6", "#EADFC8", "#9C8A6D")]))
        for dy, w, h in ((0, 1.5, .16), (.16, 1.28, .12)):
            c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - l0 * w / 2, y + l0 * dy, l0 * w, l0 * h), 6, 6), p(x - l0 * w / 2, x + l0 * w / 2))
        c.drawRect(skia.Rect.MakeXYWH(x - l0 / 2, y + l0 * .28, l0, 1600), p(x - l0 / 2, x + l0 / 2))
        for i in range(1, 7):
            c.drawLine(x - l0 / 2 + l0 * i / 7, y + l0 * .3, x - l0 / 2 + l0 * i / 7, y + 1700, pinceau("#8B7A5E", .4, l0 * .022))

    def dessus(c, t):
        u = t - s["a"]
        c.drawRect(skia.Rect.MakeWH(W, H), degrade(0, 1500, "#1E7FD6", "#7CC4F2", "#E9F6FD"))
        avance = lambda k: 1 + k * (.05 * u + .1 * vite(u / .8))
        for i in range(3):
            nuage(c, -260 + i * 330 + t * (10 + i * 5), 130 + i * 260, 900, 480, 3 + i, .95)
        polygone(c, crete(W, H, 1440, 260, 4), pinceau("#8FB3CF"))
        polygone(c, crete(W, H, 1560, 230, 9), pinceau("#5F8A8C"))
        polygone(c, crete(W, H, 1700, 200, 2), pinceau("#3E6B4C"))
        y = 330
        for x, p, a in zip(l, px, q):
            hc = capitale("affiche", p)
            y += hc
            v = t - a
            if v > 0:
                k = vite(v / .35)
                c.save()
                c.translate(540, y)
                c.scale(avance(.4), avance(.4))
                lettres(c, x, -large(x, "affiche", p) / 2, 5 + (1 - k) * 70, p, "affiche", pinceau("#7DB7E0", .5 * k))
                lettres(c, x, -large(x, "affiche", p) / 2, (1 - k) * 70, p, "affiche", pinceau(BLANC, k))
                c.restore()
            y += 34
        # Ils passent devant le bas du titre, sans le cacher.
        nuage(c, 560 - u * 26, y - 120, 760, 300, 12, .95)
        nuage(c, -330 + u * 30, y - 100, 740, 290, 15, .95)
        for x, Y, k, l0 in ((150, 1300, .8, 110), (930, 1260, .8, 110), (540, 1160, 1, 190)):
            c.save()
            c.translate(540, 1160)
            c.scale(avance(k), avance(k))
            c.translate(-540, -1160)
            colonne(c, x, Y, l0)
            if l0 > 150:
                z = 360 * ressort(u / .6)
                coller(c, obj, 540, Y - 128 + math.sin(t * 1.8) * 5, z, z)
            c.restore()
        nuage(c, -300 + t * 34, 1560, 1100, 520, 21)
        nuage(c, 420 - t * 30, 1620, 1100, 520, 24)
    return seul(s, titre, {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("mono", 1480, True), "sons": [(s["a"], "souffle", .9)] + [(a, "pose", .9) for a in q]})


def cadres(s, acc, g):
    l = [(x.partition(":")[0].strip(), x.partition(":")[2].strip()) for x in items(s["arg"])]
    q = instants(s, [b or a for a, b in l])
    q[0] = s["a"]
    P = [(540 + i * 1010, 860 + (i % 2) * 60) for i in range(len(l))]
    seconds = [(540 + i * 505 + 250, 230 if i % 2 else 1530, .42 + .1 * hasard(i), l[(i + 1) % len(l)][0]) for i in range(-1, len(l) * 2)]

    def cadre(c, nom, w, h, t, u, e=54):
        bord = skia.Rect.MakeXYWH(-w / 2 - e, -h / 2 - e, w + 2 * e, h + 2 * e)
        o = pinceau("#000000", .5)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 22))
        c.drawRect(bord.makeOffset(0, 22), o)
        c.drawRect(bord, skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([skia.Point(-w / 2, -h / 2), skia.Point(w / 2, h / 2)], [teinte(k) for k in ("#F6DC8C", "#A8741E", "#F3CF6B", "#7E5312", "#E7B94F")])))
        for i, (r, k, z) in enumerate(((.18, "#6E470D", 3), (.42, "#FFF0B5", 4), (.78, "#6E470D", 5))):
            c.drawRect(bord.makeInset(e * r, e * r), pinceau(k, .85, z))
        for i in range(int((w + h) / 22)):  # les perles de la moulure
            a = i * 44
            for x, y in ((-w / 2 + a, -h / 2 - e * .6), (-w / 2 + a, h / 2 + e * .6)) if a <= w else ((-w / 2 - e * .6, -h / 2 + a - w), (w / 2 + e * .6, -h / 2 + a - w)) if a - w <= h else ():
                c.drawCircle(x, y, 7, pinceau("#FBE39A"))
        c.save()
        c.translate(-w / 2, -h / 2)
        montrer(c, s, nom, w, h, t, u, 6)
        c.restore()

    def dessus(c, t):
        i = max(k for k, a in enumerate(q) if t >= a or not k)
        k = doux((t - q[i]) / .5) if i else 1.
        a, b = P[max(0, i - 1)], P[i]
        cx, cy = a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k
        z = (1 - .12 * math.sin(k * math.pi)) * (1 + .012 * (t - q[i]))
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#24407E"))
        c.save()
        c.translate(540, 880)
        c.scale(z, z)
        c.translate(-cx, -cy)
        for u in range(int((cx - 700) // 180), int((cx + 900) // 180)):  # le papier peint
            for v in range(-2, 12):
                x, y = u * 180 + (v % 2) * 90, v * 170
                c.save()
                c.translate(x, y)
                ligne = "M0 -62Q44 -30 0 0Q-44 -30 0 -62ZM0 62Q44 30 0 0Q-44 30 0 62ZM-52 0Q-26 -22 0 0Q-26 22 -52 0ZM52 0Q26 -22 0 0Q26 22 52 0Z"
                if ("tr", ligne) not in _i:
                    _i[("tr", ligne)] = chemin(ligne)
                c.drawPath(_i[("tr", ligne)], pinceau("#3557A3", .8))
                c.restore()
        for x, y, r, nom in seconds:
            if abs(x - cx) < 900:
                c.save()
                c.translate(x, y)
                c.scale(r, r)
                cadre(c, nom, 620, 520, t, t - s["a"])
                c.restore()
        for j, ((nom, _), (x, y)) in enumerate(zip(l, P)):
            if abs(x - cx) < 1100:
                v = max(0, t - q[j])
                c.save()
                c.translate(x, y - 330)
                c.rotate(9 * math.exp(-3.2 * v) * math.cos(8 * v))  # il se balance sur son clou
                c.translate(0, 330)
                cadre(c, nom, 720, 520, t, v)
                c.restore()
        c.restore()
        c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(540, 860), 1200, [skia.Color(0, 0, 0, 0), skia.Color(0, 0, 0, 150)])))
    return {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("mono", 1290, True), "sons": [(a, "bascule", .8) for a in q]}


def ia(s, acc, g):
    nom, _, ou = s["arg"].strip().partition(" ")
    if not clip_de(s, nom):
        raise SystemExit(f"Clip IA introuvable : {nom}.mp4, ni dans {s['dossier'] / 'ia'} ni dans {BIBLIO}. Voir scripts/montage-reel/IA.md")
    h = COUTURE if ou.strip() == "haut" else H

    def dessin(c, t):
        montrer(c, s, nom, W, h, t, t - s["a"], s["z"] - s["a"])
    if ou.strip() == "haut":
        return {"zone": "coupe", "derriere": dessin, "legende": ("mono", COUTURE + 14, False), "sons": [(s["a"], "volet", .8)]}
    return {"zone": "bloc", "plein": True, "devant": dessin, "legende": ("mono", 1330, True), "sons": [(s["a"], "souffle", .9)]}


FORMATS = {f.__name__: f for f in (affiche, pilules, tableau, horizon, gribouille, autour, ciel, cadres, ia)}
