"""Les scènes couchées (1920 × 1080) des vidéos YouTube. 1 couleur vive, 2 écritures, papier crème ou noir prune.

1 ligne par scène dans fiche.txt :  @format "premiers mots" > "derniers mots" +0.8 | réglages
Les mots entre guillemets sont les siens, dans l'ordre. Chaque élément arrive quand il le dit. « / » passe à la ligne, « * » = le mot fort.

Il parle, au centre (cadre plein) :
    @geant VOLONTÉ                              1 mot énorme derrière sa tête (1 ou 2 fois par vidéo)
    @bandeau note : Quiz gratuit : dans la description
Il glisse à droite, le dessin prend la gauche :
    @cote D'abord / *la vraie cause             la phrase en bloc
    @objet thermometre : un *symptôme           1 bel objet, 1 mot
    @liste 3 choses | sac:texte | x:texte       « x » = à éviter, « ok » = à garder, sinon un objet ou un numéro
    @confiance + | + | - | -                    la courbe monte et descend à chaque mot dit (+mot, -mot)
    @ecart ce que tu promets | ce que ta vie permet
    @allege =ce qui reste | -ce qui part        la séance qui rétrécit
    @echange 5 : 3 : variante                   1 seule ligne changée sur 5
    @compte 25 : minutes                        1 grand nombre qui défile
    @jauge 100 > 8 : ta réserve d'énergie       la batterie se vide
    @note Plan B | titre : détail | ...         1 note de téléphone qui s'écrit
    @numeros 7                                  1 à 7, il choisit
Son image passe dans une carte à droite (page claire) :
    @annee 5 | 3   puis   @annee vide           50 semaines de séances, en carrés
    @seuil gain | fatigue | 6 à 8 séries        2 courbes et la limite
    @agenda mardi jeudi samedi > lundi          la semaine, les créneaux posés, puis 1 déplacé
Tableau dessiné à la main, lui dans sa carte (29/12/2026) :
    @foule 8 sur 40 : arrêtent                  des petits bonshommes, ceux dont il parle se colorent (seulement un nombre qu'il dit)
    @trous Je m'entraîne > 2 fois | le > mardi  la phrase à compléter, chaque blanc s'écrit quand il le dit
    @dents ta force : tes séances               chaque séance fatigue un peu, puis on remonte plus haut
    @barres *ta séance : 45 : 45 min | la vaisselle : 10 : 10 min
    @part 5 : en ligne                          1 part se détache du rond
Il disparaît, 1 à 6 secondes :
    @partie 1 : titre    @question 1 : titre : objet    @etape 1 : titre : objet
    @clair même si / *20 minutes                papier, surligneur
    @heure 18:00 sac prêt | 18:02 cles clés     l'heure tourne, l'objet change (heure objet mot-dit)
    @rature je suis nul, / aucune volonté > fausse      la phrase, rayée au mot dit
    @duel miroir:toi | carton:toi il y a 4 semaines
    @cases objet:mot | ...                      chaque case se colore quand il la nomme
    @tri 1 5:la tête | 2 3 4:tes séances
Un message sérieux : ne rien écrire du tout, ou @cote sans mot fort.
"""
import math

import cv2
import numpy as np
import skia

from outils import *  # noqa: F403
from outils import _i
from scenes import instants, items

L, H = 1920, 1080
ROSE, FLUO, CREME, ENCRE, PRUNE, BORDEAUX, SABLE = "#FF2E78", "#FF8DB8", "#F6F0E8", "#1B1016", "#160B12", "#7A2F42", "#E6D9CB"
T = "titre"


# --- Matières et petits outils
def grain(c, a=.05):
    if "grainy" not in _i:
        n = cv2.GaussianBlur(np.random.default_rng(3).normal(0, 1, (H // 2, L // 2)).astype(np.float32), (0, 0), .7)
        n = np.clip(n / n.std() * 60, -127, 127)
        im = np.zeros((H // 2, L // 2, 4), np.uint8)
        im[..., :3] = np.where(n > 0, 255, 0)[..., None]
        im[..., 3] = np.abs(n)
        _i["grainy"] = skia.Image.fromarray(im, skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType)
    c.drawImageRect(_i["grainy"], skia.Rect.MakeWH(L, H), skia.SamplingOptions(skia.FilterMode.kLinear), pinceau(BLANC, a))


def rond(c, x, y, r, a, z):
    c.drawRect(skia.Rect.MakeWH(L, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(x, y), r, [a, z])))


def papier(c, coul=CREME):
    c.drawRect(skia.Rect.MakeWH(L, H), pinceau(coul))
    rond(c, 700, 380, 1500, skia.Color(255, 255, 255, 110), skia.Color(120, 80, 60, 26))
    grain(c, .075)


def nuit(c, x=960, y=460):
    c.drawRect(skia.Rect.MakeWH(L, H), pinceau(PRUNE))
    rond(c, x, y, 900, skia.Color(120, 34, 66, 120), skia.Color(120, 34, 66, 0))
    grain(c, .05)


def rose(c):
    c.drawRect(skia.Rect.MakeWH(L, H), pinceau(ROSE))
    rond(c, 1500, 200, 1500, skia.Color(255, 255, 255, 40), skia.Color(120, 0, 50, 60))
    grain(c, .07)


def feutre(c, x, y, l, h, v, coul=FLUO):
    if v <= 0:
        return
    c.save()
    c.clipRect(skia.Rect.MakeXYWH(x - 30, y - 30, (l + 60) * v, h + 60))
    p = pinceau(coul, .95)
    p.setPathEffect(skia.DiscretePathEffect.Make(26, 4, 7))
    q = skia.Path()
    q.addPoly([skia.Point(x - 14, y + 5), skia.Point(x + l + 16, y - 6), skia.Point(x + l + 11, y + h + 2), skia.Point(x - 10, y + h + 8)], True)
    c.drawPath(q, p)
    c.restore()


def zoom(c, k, x=960, y=500):
    c.translate(x, y)
    c.scale(k, k)
    c.translate(-x, -y)


def poser(c, nom, x, y, t, u, a=1., rot=0.):
    """Un objet arrive avec un petit rebond, puis flotte à peine."""
    if u <= 0:
        return
    k = .55 + .45 * ressort(u / .7)
    c.save()
    c.translate(x, y + math.sin(t * 1.5 + x) * 5)
    c.rotate(rot * (1 - .25 * vite(u / .7)))
    c.scale(k, k)
    o = pinceau("#14040A", .32 * a * borne(u * 4))
    o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
    c.drawOval(skia.Rect.MakeXYWH(-t_(nom) * .36, t_(nom) * .4, t_(nom) * .72, t_(nom) * .1), o)
    coller(c, nom.partition("@")[0], 0, 0, t_(nom), t_(nom), a * borne(u * 6))
    c.restore()


def t_(nom):
    return float(nom.partition("@")[2] or 380)


def sortie(s, t, d=.16):
    return borne((t - s["z"] + d) / d)


def calque(c, a):
    c.saveLayer(None, skia.Paint(Alphaf=float(borne(a))))


def lignes(arg):
    return [x.strip() for x in arg.split("/") if x.strip()]


def coche(c, x, y, r, bon, v):
    c.drawCircle(x, y, r * ressort(v), pinceau("#1FA45B" if bon else ROSE))
    d = f"M {x - r * .42} {y + r * .02} L {x - r * .1} {y + r * .34} L {x + r * .44} {y - r * .32}" if bon else f"M {x - r * .34} {y - r * .34} L {x + r * .34} {y + r * .34} M {x + r * .34} {y - r * .34} L {x - r * .34} {y + r * .34}"
    p = pinceau(BLANC, borne(v * 3 - .6), r * .2)
    c.drawPath(chemin_(d), p)


def chemin_(d):
    if ("yt", d) not in _i:
        _i["yt", d] = chemin(d)
    return _i["yt", d]


def carte(c, im, x, u):
    """Lui, dans une carte à droite."""
    l, h, X, Y = 500, 660, 1330, 170
    e = vite(u / .5)
    X += 200 * (1 - e)
    v = 860
    w = v * l / h
    f = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    g = skia.Image.fromarray(f, skia.kBGRA_8888_ColorType, skia.kOpaque_AlphaType, copy=False)
    boite(c, X - 9, Y - 9, l + 18, h + 18, 46, BLANC, e, .28)
    c.save()
    c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(X, Y, l, h), 38, 38), True)
    c.drawImageRect(g, skia.Rect.MakeXYWH(borne(x - w / 2, 0, L - w), 20, w, v), skia.Rect.MakeXYWH(X, Y, l, h), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kNone))
    c.restore()


def fil(c, scenes, t):
    """Pendant les questions : où on en est, en haut à gauche."""
    q = [s for s in scenes if s["nom"] == "question"]
    if not q or t < q[0]["z"]:
        return
    fin = next((s["a"] for s in scenes if s["a"] > q[-1]["z"] and s["nom"] in ("partie", "tri", "cases", "bilan")), q[-1]["z"] + 20)
    if t >= fin:
        return
    n = sum(s["a"] <= t for s in q)
    for i in range(len(q)):
        l = 64 if i + 1 == n else 34
        x = 90 + i * 46 + (30 if i + 1 > n else 0)
        boite(c, x, 56, l, 8, 4, ROSE if i + 1 == n else BLANC, 1 if i + 1 == n else .75 if i + 1 < n else .25)
    ecrire(c, f"Question {n}", 90, 104, 28, "leger", BLANC, .9, "g")


# --- Lui à l'image
def geant(s):
    m = s["arg"].strip()
    q = instants(s, [m])[0]
    px = tenir(m, "affiche", 620, 1800)

    def derriere(c, t):
        u, f = t - q, sortie(s, t, .3)
        if u > 0:
            v = vite(u / .55)
            c.save()
            zoom(c, 1.12 - .12 * v + .01 * u)
            ecrire(c, m, 960, 160 + px * .82, px, "affiche", BLANC, borne(u * 6) * (1 - f), "c", ((1 - v) * 40, (1 - v) * 10), .3)
            c.restore()
    return {"mode": "", "derriere": derriere, "sons": [(q, "choc", 0)]}


def mots_de(q):
    """Les guillemets et la ponctuation restent collés à leur mot."""
    out, avant = [], ""
    for w in q.split():
        if w == "«":
            avant = "« "
        elif w in ("»", "?", ":", "!") and out:
            out[-1] += " " + w
        else:
            out.append(avant + w)
            avant = ""
    return out


def bloc(s, maxi, px, strong, x, centre, claire=False):
    """Des lignes dont chaque mot naît quand il est dit."""
    ls = lignes(s["arg"])
    mots = [w.strip("*") for q in ls for w in mots_de(q)]
    ts = iter(instants(s, mots))
    out, y = [], 0
    for q in ls:
        fort = q.startswith("*")
        q = q.lstrip("*")
        nom = "serif" if fort and not claire else T
        p = tenir(q, nom, strong if fort else px, maxi)
        y += p * (1.0 if fort else 1.02)
        xs, w0 = [], 0.
        for w in mots_de(q):
            xs.append((w, w0, next(ts)))
            w0 += large(w + " ", nom, p) + p * SERRE[nom]
        out.append((q, fort, nom, p, y, xs, w0))
        y += p * .16
    d = centre - y / 2 + 12
    return [(q, f, n, p, d + y_, xs, w0) for q, f, n, p, y_, xs, w0 in out]


def cote(s):
    b = bloc(s, 900, 96, 148, 110, 500)

    def dessin(c, t):
        f = sortie(s, t)
        for q, fort, nom, p, y, xs, _ in b:
            for w, x, tw in xs:
                sortir_du_flou(c, w, 110 + x, y, p, nom, t - tw, f, "#FF7DAD" if fort else BLANC)
    forts = [xs[0][2] for _, f, _, _, _, xs, _ in b if f]
    return {"mode": "cote", "dessin": dessin, "muet": True, "sons": [(q, "souffle", -4) for q in forts[:1]]}


def objet(s):
    nom, _, txt = (x.strip() for x in s["arg"].partition(":"))
    ls = lignes(txt)
    q = s["a"] + .12
    ts = instants(s, [x.replace("*", "") for x in ls])

    def dessin(c, t):
        f = sortie(s, t)
        calque(c, 1 - f)
        rond(c, 540, 400, 460, skia.Color(255, 120, 170, int(70 * borne((t - q) * 3))), skia.Color(255, 120, 170, 0))
        poser(c, f"{nom}@{470 if ls else 600}", 540, 400 if ls else 500, t, t - q, 1, -8)
        y = 770
        for x, tx in zip(ls, ts):
            fort = "*" in x
            p = tenir(x.replace("*", ""), "serif" if fort else T, 104 if fort else 72, 860)
            sortir_du_flou(c, x.replace("*", ""), 540, y, p, "serif" if fort else T, t - tx, 0, "#FF7DAD" if fort else BLANC, "c")
            y += p * (1.4 if not fort else 1.1)
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q, "pose", 0)]}


def liste(s):
    tete, *l = [x.strip() for x in s["arg"].split("|")]
    l = [(x.partition(":")[0].strip(), x.partition(":")[2].strip()) for x in l]
    ts = instants(s, [b for _, b in l])
    h = min(168, 640 / len(l))
    y0 = 540 - h * len(l) / 2 + (40 if tete else 0)

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        if tete:
            ecrire(c, tete, 110, y0 - 44, tenir(tete, "serif", 84, 860), "serif", BLANC, borne((t - s["a"]) * 5), "g")
        der = max([i for i, q in enumerate(ts) if t >= q], default=-1)
        for i, ((ob, tx), q) in enumerate(zip(l, ts)):
            u = t - q
            if u <= 0:
                continue
            v, y = vite(u / .45), y0 + i * h + h / 2
            c.save()
            c.translate(-70 * (1 - v), 0)
            k = 1 - .38 * doux((t - ts[der]) / .3) if i < der else 1
            boite(c, 110, y - h * .43, 850, h * .86, 34, CREME, borne(u * 6) * k, .25)
            r = h * .3
            if ob in ("x", "ok"):
                coche(c, 110 + h * .5, y, r, ob == "ok", (u - .12) / .4)
            elif ob.isdigit():
                c.drawCircle(110 + h * .5, y, r, pinceau(ROSE))
                ecrire(c, ob, 110 + h * .5, y + r * .38, r * 1.1, T, BLANC, 1, "c", ombre=0)
            else:
                coller(c, ob, 110 + h * .52, y, h * .72, h * .72)
            p = tenir(tx, T, h * .37, 850 - h - 50)
            ecrire(c, tx, 110 + h, y + p * .34, p, T, ENCRE, k, "g", ombre=0)
            c.restore()
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q, "casse" if o == "x" else "bouton", -4) for q, (o, _) in zip(ts, l)]}


def confiance(s):
    l = [x.strip() for x in s["arg"].split("|")]
    ts = instants(s, [x[1:].strip() for x in l])
    n = len(l)
    pts, y = [(130, 640)], 640
    for i, x in enumerate(l):
        y += -170 if x[0] == "+" else 200
        pts.append((130 + 780 * (i + 1) / n, y))
    haut = min(p[1] for p in pts)
    pts = [(x, 410 + (y - haut) * 320 / max(1, max(p[1] for p in pts) - haut)) for x, y in pts]

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        boite(c, 80, 170, 900, 660, 44, CREME, vite((t - s["a"]) / .3), .3)
        ecrire(c, "la confiance", 130, 262, 66, "serif", ENCRE, 1, "g", ombre=0)
        for k in range(4):
            c.drawLine(130, 330 + k * 125, 930, 330 + k * 125, pinceau(BORDEAUX, .13, 2))
        q = skia.Path()
        q.moveTo(*pts[0])
        bout = pts[0]
        for i, tx in enumerate(ts):
            v = doux((t - tx) / .55)
            if v <= 0:
                break
            a, b = pts[i], pts[i + 1]
            for j in range(1, 21):
                w = min(v, j / 20)
                bout = (a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * doux(w))
                q.lineTo(*bout)
                if w == v:
                    break
        bas = t >= next((tx for tx, x in zip(ts, l) if x[0] == "-"), 9e9)
        c.drawPath(q, pinceau(ROSE if bas else BORDEAUX, 1, 13))
        c.drawCircle(*bout, 19, pinceau(ROSE if bas else BORDEAUX))
        c.drawCircle(*bout, 8, pinceau(BLANC))
        for i, tx in enumerate(ts):
            if t > tx + .3:
                x, y = pts[i + 1]
                coche(c, x - 46 if l[i][0] == "+" else x + 4, y - 74 if l[i][0] == "+" else y - 78, 28, l[i][0] == "+", (t - tx - .3) / .4)
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q + .1, "tinte" if x[0] == "+" else "casse", -3) for q, x in zip(ts, l)]}


def ecart(s):
    a, b = items(s["arg"])
    q = instants(s, [a, b])
    fin = q[1] + .7

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        for i, (tx, tq, h, coul) in enumerate(((a, q[0], 540, ROSE), (b, q[1], 250, CREME))):
            v = vite((t - tq) / .7)
            if v > 0:
                x = 130 + i * 420
                boite(c, x, 730 - h * v, 330, h * v, 30, coul, 1, .25)
                for k, m in enumerate(couper(tx, T, 44, 360)):
                    ecrire(c, m, x + 165, 795 + k * 50, 44, T, BLANC, v, "c")
        v = doux((t - fin) / .5)
        if v > 0:
            c.drawLine(550, 190, 550 + 330 * v, 190, pinceau(BLANC, .8, 4))
            y = 200 + 270 * v
            c.drawLine(715, 206, 715, y - 4, pinceau("#FF7DAD", 1, 7))
            for yy, d in ((206, 1), (y - 4, -1)):
                c.drawLine(715, yy, 695, yy + 22 * d, pinceau("#FF7DAD", v, 7))
                c.drawLine(715, yy, 735, yy + 22 * d, pinceau("#FF7DAD", v, 7))
            ecrire(c, "l'écart", 750, 356, 84, "serif", BLANC, v, "g")
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q[0], "monte", -4), (q[1], "pose", -2), (fin, "tinte", -4)]}


def allege(s):
    l = [x.strip() for x in items(s["arg"])]
    q = {i: instants(s, [x.split()[-1].lstrip("=-")])[0] for i, x in enumerate(l)}  # le dernier mot dit quand

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        u = t - s["a"]
        parti = {i: doux((t - q[i] - .75) / .5) for i in q if l[i][0] == "-"}
        h = 118
        tot = sum(h * (1 - parti.get(i, 0)) for i in range(len(l)))
        y = 520 - tot / 2
        ecrire(c, "ta séance", 110, y - 36, 84, "serif", BLANC, borne(u * 5), "g")
        for i, x in enumerate(l):
            p, m = parti.get(i, 0), x[0] == "-"
            v = vite((u - i * .07) / .4)
            if p < 1 and v > 0:
                d = t - q[i]
                vif = not m and d > 0
                c.save()
                c.translate(-60 * (1 - v) - 700 * p ** 2, 0)
                boite(c, 110, y, 850, (h - 16), 28, FLUO if vif else CREME, v * (1 - p), .22)
                pp = tenir(x[1:], T, 50, 690)
                ecrire(c, x[1:], 150, y + 68, pp, T, ENCRE, (1 - p) * (.55 if m and d > .2 else 1), "g", ombre=0)
                if m and d > 0:
                    c.drawLine(146, y + 52, 146 + (large(x[1:], T, pp) + 14) * doux(d / .4), y + 50, pinceau(ROSE, 1 - p, 9))
                if vif:
                    coche(c, 900, y + 51, 28, True, d / .4)
                c.restore()
            y += h * (1 - p)
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q[i] + (.75 if l[i][0] == "-" else 0), "glisse" if l[i][0] == "-" else "bouton", -4) for i in q]}


def echange(s):
    n, k, mot = (x.strip() for x in s["arg"].split(":"))
    n, k = int(n), int(k) - 1
    q = instants(s, [mot])[0]

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        for i in range(n):
            v = vite((t - s["a"] - i * .06) / .4)
            y = 190 + i * 128
            f = borne((t - q) / .5) if i == k else 0
            c.save()
            c.translate(535 - 60 * (1 - v), y + 54)
            c.scale(1, max(.02, abs(math.cos(f * math.pi))))
            new = f > .5
            boite(c, -425, -52, 850, 104, 28, ROSE if new else CREME, v * (1 if i == k or t < q else .55), .22)
            if new:
                ecrire(c, mot, -300, 19, 56, T, BLANC, 1, "g", ombre=0)
                coche(c, 360, 0, 28, True, (t - q - .4) / .4)
            else:
                boite(c, -300, -12, (420, 330, 460, 370, 300)[i % 5], 24, 12, BORDEAUX, .28 * v)
            coller(c, ("barre", "machine", "haltere", "kettlebell", "barre")[i % 5], -365, 0, 84, 84, v * (1 if i == k or t < q else .55))
            c.restore()
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q, "bascule", 0)]}


def compte(s):
    n, _, tx = (x.strip() for x in s["arg"].partition(":"))
    q = instants(s, [n.split()[0]])[0]
    v0 = int("".join(x for x in n if x.isdigit()))
    d = .7 if v0 > 9 else .01

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        u = t - q
        if u > 0:
            m = n.replace(str(v0), str(round(v0 * vite(u / d))))
            p = tenir(n, "serif", 460, 860)
            k = ressort(u / .5) if d < .1 else 1
            c.save()
            zoom(c, k, 540, 480)
            ecrire(c, m, 540, 560, p, "serif", "#FF7DAD", borne(u * 6), "c")
            c.restore()
            ls = couper(tx, T, 78, 860) if tx else []
            for i, x in enumerate(ls):
                sortir_du_flou(c, x, 540, 745 + i * 84, 78, T, u - .25, 0, BLANC, "c")
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q, "monte" if d > .1 else "tinte", -4)]}


def jauge(s):
    v, _, tx = (x.strip() for x in s["arg"].partition(":"))
    a, b = (float(x) for x in v.split(">"))

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        n = a + (b - a) * doux((t - s["a"] - .4) / max(1.5, (s["z"] - s["a"]) * .6))
        e = vite((t - s["a"]) / .4)
        x, y, l, h = 190, 340, 640, 300
        boite(c, x, y, l, h, 62, PRUNE, .72 * e, .3, 10, CREME)
        boite(c, x + l + 14, y + 95, 32, 110, 16, CREME, e)
        coul = ROSE if n < 30 else "#1FA45B" if b > 60 else CREME
        boite(c, x + 26, y + 26, max(50, (l - 52) * n / 100), h - 52, 40, coul, e)
        ecrire(c, f"{n:.0f} %", x + l / 2, y + 190, 118, T, ENCRE if n > 55 and coul == CREME else BLANC, e, "c", ombre=0)
        for i, m in enumerate(couper(tx, T, 66, 860)):
            ecrire(c, m, 510, 760 + i * 74, 66, T, BLANC, e, "c")
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(s["a"] + .4, "remplit" if b > a else "inverse", -5)]}


def note(s):
    tete, *l = items(s["arg"])
    l = [tuple(q.strip() for q in x.partition(":"))[::2] for x in l]
    ts = instants(s, [a for a, _ in l])

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        e = vite((t - s["a"]) / .45)
        y0 = 120 + 160 * (1 - e)
        boite(c, 150, y0, 780, 790, 56, "#FFFDF8", e, .35)
        ecrire(c, tete, 210, y0 + 128, tenir(tete, T, 84, 660), T, ENCRE, e, "g", ombre=0)
        boite(c, 210, y0 + 158, 90, 8, 4, ROSE, e)
        h = 590 / max(3, len(l))
        for i, ((a, b), q) in enumerate(zip(l, ts)):
            u = t - q
            if u <= 0:
                continue
            y = y0 + 190 + i * h
            n = u * 32
            p = tenir(a, "leger", 46, 640)
            ecrire(c, a, 210, y + 62, p, "leger", BORDEAUX, 1, "g", ombre=0, n=n)
            if b:
                pb = tenir(b, T, 66, 640)
                feutre(c, 206, y + 84, large(b, T, pb) + 6, 66, doux((u - .7) / .4))
                ecrire(c, b, 210, y + 138, pb, T, ENCRE, 1, "g", ombre=0, n=n - len(a))
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(s["a"], "pose", -3)] + [(q, "clavier", -4) for q in ts]}


def numeros(s):
    n = int(s["arg"])
    q = s["a"] + .2
    d = (s["z"] - s["a"] - .8) / n

    def dessin(c, t):
        calque(c, 1 - sortie(s, t))
        k = int((t - q) / d)
        for i in range(n):
            v = ressort((t - q - i * .07) / .5)
            x, y = 200 + i % 4 * 230 + (115 if i > 3 else 0), 390 + i // 4 * 240
            if v > 0:
                vif = i == min(k, n - 1)
                c.drawCircle(x, y, (104 if vif else 92) * v, pinceau(ROSE if vif else CREME))
                ecrire(c, str(i + 1), x, y + 38, 110 * v, "serif", BLANC if vif else ENCRE, 1, "c", ombre=0)
        c.restore()
    return {"mode": "cote", "dessin": dessin, "sons": [(q, "touche", -3)]}


def bandeau(s):
    ob, tx, sous = (x.strip() for x in s["arg"].split(":"))

    def dessin(c, t):
        e = vite((t - s["a"]) / .5) * (1 - doux((t - s["z"] + .3) / .3))
        l = max(large(tx, T, 52), large(sous, "leger", 36)) + 220
        x = 80 - (l + 120) * (1 - e)
        boite(c, x, 720, l, 160, 40, CREME, 1, .35)
        coller(c, ob, x + 92, 800, 118, 118)
        ecrire(c, tx, x + 172, 792, 52, T, ENCRE, 1, "g", ombre=0)
        ecrire(c, sous, x + 172, 844, 36, "leger", BORDEAUX, 1, "g", ombre=0)
        y = 906 + 7 * math.sin(t * 6)
        for d in (-1, 1):
            c.drawLine(x + 92, y + 26, x + 92 + 24 * d, y, pinceau("#FF7DAD", e, 9))
    return {"mode": "", "dessin": dessin, "sons": [(s["a"], "volet", -2)]}


# --- Page claire, lui dans une carte
def annee(s):
    vide = s["arg"].strip() == "vide"
    r = [5, 3]
    ts = [s["a"] - 5] * 2 if vide else instants(s, ["250", "150"])
    fin = instants(s, ["moins"])[0] if vide else 9e9
    arr = instants(s, ["arrêtes"])[0] if vide else 9e9
    rng = np.random.default_rng(5)
    saute = {(i, j) for j in range(50) for i in range(5) if 20 < j < 29 or i > 2 and j > 8 and rng.random() < .85 or j > 33 and rng.random() < .62}
    saute = sorted(saute, key=lambda q: q[1])
    rang = {q: i / len(saute) for i, q in enumerate(saute)}
    reste = 250 - len(saute)

    def dessin(c, t):
        papier(c)
        for b, (n, y, coul, nom) in enumerate(((r[0], 230, ROSE, "5 séances par semaine"), (r[1], 640, BORDEAUX, "3 séances par semaine"))):
            u = t - ts[b]
            if b and not vide and u < -1.6:
                continue
            v = doux((u + .9) / 1.2)
            perdu = 0
            for j in range(50):
                for i in range(n):
                    k = borne(v * 58 - j) if not vide else 1
                    x_ = 110 + j * 22.6
                    boite(c, x_, y + i * 22.6, 17, 17, 4, SABLE, 1)
                    if k > 0:
                        z = 0
                        if vide and b == 0 and (i, j) in rang:
                            z = borne((t - s["a"] - .3 - rang[i, j] * max(1, fin - s["a"] - .6)) / .25)
                            perdu += z >= .5
                        boite(c, x_, y + i * 22.6, 17, 17, 4, coul, k * (1 - z))
            tot = round(n * 50 * v) if not vide else n * 50 - perdu if b == 0 else 150
            ecrire(c, nom, 110, y - 32, 46, T, ENCRE, 1, "g", ombre=0)
            if b == 0 and vide and t > fin:
                tx = "moins de 150"
            else:
                tx = str(tot)
            ecrire(c, tx, 110 + 50 * 22.6 - 5, y - 26, 92, "serif", coul, 1, "d", ombre=0)
    return {"mode": "carte", "dessin": dessin, "sons": [(fin, "casse", 0), (arr, "inverse", -5)] if vide else [(q - .8, "remplit", -4) for q in ts]}


def seuil(s):
    a, b, m = items(s["arg"])
    q = instants(s, [m, b, a])
    d = s["a"] + .3

    def dessin(c, t):
        papier(c)
        x0, y0, l, h = 130, 800, 1080, 600
        v = doux((t - d) / 1.6)
        c.drawLine(x0, y0, x0 + l, y0, pinceau(ENCRE, .5, 4))
        c.drawLine(x0, y0, x0, y0 - h, pinceau(ENCRE, .5, 4))
        z = doux((t - q[0]) / .5)
        if z > 0:
            boite(c, x0 + l * .5, y0 - h * z, l * .14, h * z, 0, FLUO, .5)
            ecrire(c, m, x0 + l * .57, y0 - h - 26, 56, T, ENCRE, z, "c", ombre=0)
        for nom, coul, f, tq in ((a, BORDEAUX, lambda w: .62 * (1 - math.exp(-4 * w)), q[2]), (b, ROSE, lambda w: .06 + .16 * w + .78 * max(0, w - .5) ** 1.35 * 2.2, q[1])):
            p = skia.Path()
            for i in range(61):
                w = i / 60 * v
                P = (x0 + l * w * .98, y0 - h * min(1, f(w)))
                p.lineTo(*P) if i else p.moveTo(*P)
            c.drawPath(p, pinceau(coul, 1, 12))
            u = borne((t - tq) * 4) * borne((v - .9) * 10)
            ecrire(c, nom, P[0], P[1] + (66 if nom == a else -26), 60, "serif", coul, u, "d", ombre=0)
        ecrire(c, "séries difficiles, même muscle, même séance", x0 + l, y0 + 48, 34, "leger", ENCRE, .75, "d", ombre=0)
    return {"mode": "carte", "dessin": dessin, "sons": [(d, "craie", -4), (q[0], "tinte", -3)]}


JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]


def agenda(s):
    a, _, b = (x.strip() for x in s["arg"].partition(">"))
    l = [JOURS.index(x) for x in a.split()]
    dep = [JOURS.index(x) for x in b.split()]
    ts = instants(s, ["créneaux"])[0] if not dep else s["a"]
    q = instants(s, ["déplaces"])[0] if dep else 9e9
    im = instants(s, ["imprévu"])[0] if dep else 9e9

    def dessin(c, t):
        papier(c)
        ecrire(c, "ta semaine", 110, 200, 92, "serif", ENCRE, 1, "g", ombre=0)
        w = 160
        for i, j in enumerate(JOURS):
            x = 110 + i * w
            boite(c, x, 270, w - 14, 540, 24, BLANC, .8, .06)
            ecrire(c, j[:3], x + (w - 14) / 2, 326, 40, T, BORDEAUX, 1, "c", ombre=0)
        for k, i in enumerate(l):
            u = t - ts - k * .28 if not dep else 9
            if u <= 0:
                continue
            x, y = 110 + i * w, 390 + (k * 120) % 300
            if dep and k == 1:
                m = doux((t - q) / .6)
                x += (dep[0] - i) * w * m
                y -= 90 * math.sin(m * math.pi)
                if t > im:
                    boite(c, 110 + i * w + 6, y + (90 * math.sin(m * math.pi)) - 6, w - 26, 150, 20, ENCRE, borne((t - im) * 5))
                    ecrire(c, "imprévu", 110 + i * w + 73, y + 90 * math.sin(m * math.pi) + 80, 30, T, BLANC, borne((t - im) * 5), "c", ombre=0)
                    y += 152 * (1 - m) * vite((t - im) / .3) if m < 1 else 0
            e = ressort(u / .5)
            boite(c, x + 10, y - 200 * (1 - vite(u / .4)), w - 34, 138 * e, 20, ROSE, 1, .2)
            coller(c, "haltere", x + 73, y + 69 - 200 * (1 - vite(u / .4)), 96 * e, 96 * e)
    return {"mode": "carte", "dessin": dessin, "sons": [(q, "glisse", 0), (im, "casse", -3)] if dep else [(ts, "pose", 0)]}


# --- Pleine page
def carton(s, genre):
    p = [x.strip() for x in s["arg"].split(":")]
    n, titre, ob = p[0], p[1], p[2] if len(p) > 2 else None
    ls = couper(titre, T, 118, 900)
    px = min(tenir(x, T, 118, 900) for x in ls)
    q = s["a"] + .25
    clair = genre == "question"

    def dessin(c, t):
        u = t - s["a"]
        {"partie": rose, "question": papier, "etape": nuit}[genre](c)
        c.save()
        zoom(c, 1 + .012 * u)
        v = vite(u / .5)
        chiffre = {"partie": BLANC, "question": ROSE, "etape": "#FF7DAD"}[genre]
        ecrire(c, n, 380, 760 + 160 * (1 - v), 760, "serif", chiffre, borne(u * 6), "c", (0, 40 * (1 - v)), 0)
        enc = ENCRE if clair else BLANC
        y = 540 - len(ls) * px * .52 + px * .55 + (90 if ob else 0)
        ecrire(c, {"partie": "partie", "question": "question", "etape": "étape"}[genre], 730, y - px * 1.02, 58, "serif", enc if genre != "question" else BORDEAUX, v, "g", ombre=0)
        for i, x in enumerate(ls):
            sortir_du_flou(c, x, 730, y + i * px * 1.06, px, T, t - q - i * .1, 0, enc, "g", 0)
        if ob:
            poser(c, f"{ob}@330", 1560, 290, t, t - q - .15, 1, 10)
        c.restore()
    return {"mode": "plein", "dessin": dessin, "muet": True, "nuit": not clair, "sons": [(s["a"] + .02, "choc" if genre == "partie" else "papier", 0 if genre == "partie" else 2)]}


def partie(s):
    return carton(s, "partie")


def question(s):
    return carton(s, "question")


def etape(s):
    return carton(s, "etape")


def clair(s):
    b = bloc(s, 1560, 128, 190, 0, 500, True)

    def dessin(c, t):
        papier(c)
        c.save()
        zoom(c, 1 + .012 * (t - s["a"]))
        for q, fort, nom, p, y, xs, w0 in b:
            x0 = 960 - w0 / 2
            if fort:
                feutre(c, x0 - 14, y - p * .76, w0, p * .96, doux((t - xs[0][2] - .02) / max(.35, xs[-1][2] - xs[0][2] + .3)))
            for w, x, tw in xs:
                sortir_du_flou(c, w, x0 + x, y, p, nom, t - tw, 0, ENCRE, "g", 0)
        c.restore()
    fort = [xs[0][2] for _, f, _, _, _, xs, _ in b if f]
    return {"mode": "plein", "dessin": dessin, "muet": True, "sons": [(q, "mine", -2) for q in fort[:1]]}


def heure(s):
    titre, _, reste = s["arg"].rpartition("=")
    l = [x.split(None, 2) for x in items(reste)]
    ts = instants(s, [x[2] for x in l])
    ts[0] = s["a"] - .01 if ts[0] < s["a"] + .3 else ts[0]

    def mn(x):
        h, m = x.split(":")
        return int(h) * 60 + int(m)

    def dessin(c, t):
        nuit(c, 1380, 480)
        k = max([i for i, q in enumerate(ts) if t >= q], default=0)
        u = t - ts[k]
        a, b = mn(l[max(0, k - 1)][0]), mn(l[k][0])
        m = a + (b - a) * doux(u / .8)
        c.save()
        d = t - s["a"]
        zoom(c, 1.06 - .06 * vite(d / 1.2) + .012 * d, 960, 480)
        h, mi = f"{int(m) // 60:02d}", f"{int(m) % 60:02d}"
        w = large(h, "heure", 330)
        ecrire(c, h, 100, 590, 330, "heure", BLANC, borne(d * 9 + .3), "g")
        ecrire(c, ":", 100 + w + 6, 578, 330, "heure", BLANC, .25 + .75 * (math.cos(d * math.pi * 2) > -.2), "g")  # les 2 points battent la seconde
        ecrire(c, mi, 100 + w + 92, 590, 330, "heure", BLANC, borne(d * 9 + .3), "g")
        if titre:
            sortir_du_flou(c, titre.strip(), 116, 250, 120, "serif", d + .12, 0, "#FF7DAD", "g")
        rond(c, 1420, 480, 560, skia.Color(255, 130, 170, 60), skia.Color(255, 130, 170, 0))
        if k and u < .22 and l[k][1] != l[k - 1][1]:
            c.save()
            c.translate(-900 * (u / .22) ** 2, 0)
            poser(c, f"{l[k - 1][1]}@640", 1420, 480, t, 9, 1 - u / .22)
            c.restore()
        if not k or l[k][1] != l[k - 1][1]:
            chute = 1 - ressort((u if k else d + .12) / .8)
            c.save()
            c.translate(0, -420 * chute)
            poser(c, f"{l[k][1]}@680", 1420, 480, t, 9, 1, (-10 if k % 2 else 8) + 30 * chute + 2.5 * math.sin(t * 1.1))
            c.restore()
        else:
            poser(c, f"{l[k][1]}@680", 1420, 480, t, 9, 1, 8 + 2.5 * math.sin(t * 1.1))
        c.restore()
    sfx = {"cles": "tinte", "porte": "bascule", "canape": "pose", "sac": "pose"}
    return {"mode": "plein", "dessin": dessin, "nuit": True, "sons": [(max(s["a"] + .03, q), sfx.get(x[1], "bouton"), 0) for q, x in zip(ts, l)]}


def rature(s):
    ph, _, mot = (x.strip() for x in s["arg"].partition(">"))
    ls = lignes(ph)
    q = instants(s, [mot])[0] if mot else 9e9
    px = min(tenir(x, "serif", 170, 1500) for x in ls)
    y0 = 500 - len(ls) * px * .55 + px * .7

    def dessin(c, t):
        papier(c)
        c.save()
        v = doux((t - q) / .7)
        zoom(c, 1 + .012 * (t - s["a"]) + .05 * ressort((t - q) / .5))
        for i, x in enumerate(ls):
            y = y0 + i * px * 1.1
            w = large(x, "serif", px)
            sortir_du_flou(c, x, 960, y, px, "serif", t - s["a"] + .1 - i * .15, 0, ENCRE, "c", 0)
            k = borne(v * len(ls) - i)
            if k > 0:
                p = f"M {960 - w / 2 - 40:.0f} {y - px * .2:.0f} C {960 - w / 5:.0f} {y - px * .42:.0f} {960 + w / 6:.0f} {y - px * .08:.0f} {960 + w / 2 + 40:.0f} {y - px * .32:.0f}"
                tracer(c, p, k, ROSE, 20, 0)
        if t > q + .35:
            sortir_du_flou(c, mot, 960, y0 + len(ls) * px * 1.1 + 70, 130, T, t - q - .35, 0, ROSE, "c", 0)
        c.restore()
    return {"mode": "plein", "dessin": dessin, "muet": not mot, "sons": [(q, "casse", 1)] if mot else []}


def duel(s):
    l = [tuple(q.strip() for q in x.partition(":"))[::2] for x in items(s["arg"])]
    ts = instants(s, [b for _, b in l])

    def dessin(c, t):
        papier(c)
        for i, ((ob, tx), q) in enumerate(zip(l, ts)):
            v = vite((t - (s["a"] + .1 if not i else q)) / .5)
            if v <= 0:
                continue
            x = 210 + i * 780
            c.save()
            c.translate(0, 120 * (1 - v))
            boite(c, x, 130, 720, 740, 50, ROSE if i else BLANC, v, .12)
            poser(c, f"{ob}@430", x + 360, 410, t, 9, v)
            for k, m in enumerate(couper(tx, T, 70, 640)):
                ecrire(c, m, x + 360, 730 + k * 76, 70, T, BLANC if i else ENCRE, v, "c", ombre=0)
            c.restore()
    return {"mode": "plein", "dessin": dessin, "sons": [(s["a"] + .1, "pose", -2), (ts[-1], "choc", -3)]}


def cases(s):
    l = [tuple(q.strip() for q in x.partition(":"))[::2] for x in items(s["arg"])]
    ts = instants(s, [b for _, b in l])
    n = len(l)
    hautes = math.ceil(n / 2) if n > 4 else n
    w, h = min(400, 1660 / hautes), 370 if n > 4 else 520

    def dessin(c, t):
        papier(c)
        for i, ((ob, tx), q) in enumerate(zip(l, ts)):
            r = i >= hautes
            nb = n - hautes if r else hautes
            x = 960 + ((i - hautes if r else i) - (nb - 1) / 2) * w
            y = 500 if n <= 4 else 290 + r * (h + 24)
            v = vite((t - s["a"] - i * .04) / .4)
            u = t - q
            k = ressort(u / .45) if u > 0 else 0
            c.save()
            c.translate(x, y + 60 * (1 - v))
            c.scale(1 + .03 * k, 1 + .03 * k)
            boite(c, -w / 2 + 14, -h / 2, w - 28, h, 38, ROSE if k else BLANC, v, .1)
            coller(c, ob, 0, -h * .11, h * .56, h * .56, v * (1 if k else .3))
            p = tenir(tx, T, 46, w - 60)
            ecrire(c, tx, 0, h / 2 - 42, p, T, BLANC if k else ENCRE, v * (1 if k else .35), "c", ombre=0)
            c.restore()
    return {"mode": "plein", "dessin": dessin, "sons": [(q, "bouton", -2) for q in ts]}


def tri(s):
    l = [tuple(q.strip() for q in x.partition(":"))[::2] for x in items(s["arg"])]
    ts = instants(s, [a.split()[0] for a, _ in l])

    def dessin(c, t):
        papier(c)
        h = 760 / len(l)
        for i, ((ns, tx), q) in enumerate(zip(l, ts)):
            y = 100 + h * i + h / 2
            u = t - q
            c.drawLine(150, y + h / 2, 1770, y + h / 2, pinceau(BORDEAUX, .14, 2))
            for j, m in enumerate(ns.split()):
                k = ressort((u - j * .12) / .5)
                x = 230 + j * h * .82
                c.drawCircle(x, y, h * .35, pinceau(BLANC))
                if k > 0:
                    c.drawCircle(x, y, h * .35 * k, pinceau(ROSE))
                ecrire(c, m, x, y + h * .15, h * .42, "serif", BLANC if k > 0 else ENCRE, 1 if k > 0 else .35, "c", ombre=0)
            if u > 0:
                sortir_du_flou(c, tx, 830, y + 32, tenir(tx, T, 92, 900), T, u - .3, 0, ENCRE, "g", 0)
    return {"mode": "plein", "dessin": dessin, "sons": [(q, "bouton", 0) for q in ts]}


# --- Le tableau dessiné à la main (référence du 29/12/2026) : 1 idée, 1 trait, 2 mots, 1 seule couleur.
def main_(c, txt, x, y, px, coul=ENCRE, a=1., pos="c"):
    ecrire(c, txt, x, y, px, "main", coul, a, pos, ombre=0)


def toile(c):
    papier(c)
    c.drawRect(skia.Rect.MakeWH(L, H), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(660, 480), 1300, [skia.Color(255, 255, 255, 90), skia.Color(120, 100, 80, 20)])))


def foule(s):
    """@foule 8 sur 40 : arrêtent : personnes"""
    n, mot = ([x.strip() for x in s["arg"].split(":")] + [""])[:2]
    k, _, tot = n.partition(" sur ")
    k, tot = int(k), int(tot or 40)
    col = 10 if tot > 12 else tot
    rang = math.ceil(tot / col)
    a = instants(s, [mot or n])[0]
    ordre = sorted(range(tot), key=lambda i: hasard(i + 3))[:k]
    pas = min(108, 1080 / col)

    def dessin(c, t):
        toile(c)
        for i in range(tot):
            v = vite((t - s["a"] - .012 * i) / .3)
            on = i in ordre and t > a + ordre.index(i) * min(.09, .9 / k)
            x, y = 660 + (i % col - (col - 1) / 2) * pas, 330 + (i // col) * pas * 1.12
            p = pinceau(ROSE if on else "#CFC6BA", v)
            c.drawCircle(x, y - pas * .2, pas * .17, p)
            q = skia.PathBuilder()
            q.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - pas * .3, y + pas * .02, pas * .6, pas * .6), pas * .26, pas * .26))
            c.save()
            c.clipRect(skia.Rect.MakeXYWH(x - pas, y - pas, pas * 2, pas * 1.36), True)
            c.drawPath(q.detach(), p)
            c.restore()
        main_(c, mot, 660, 200, tenir(mot, "main", 110, 1000), ROSE, vite((t - a) / .3))
    return {"mode": "carte", "dessin": dessin, "sons": [(s["a"], "remplit", -5), (a, "tinte", -3)]}


def trous(s):
    """@trous Je m'entraîne > 2 fois | le > mardi et jeudi | même si > je dors mal"""
    l = [tuple(y.strip() for y in x.partition(">")[::2]) for x in items(s["arg"])]
    q = instants(s, [b for _, b in l])
    g = max(large(a, "main", 84) for a, _ in l)

    def dessin(c, t):
        toile(c)
        for i, ((a, b), z) in enumerate(zip(l, q)):
            y, v = 540 + (i - (len(l) - 1) / 2) * 190, vite((t - s["a"] - .1 * i) / .3)
            x = 110 + g
            main_(c, a, x, y, 84, ENCRE, v, "d")
            w = max(300, 1210 - x - 40)
            tracer(c, f"M {x + 30} {y + 18} L {x + 30 + w} {y + 14}", v, ROSE, 5)
            if t > z:
                ecrire(c, b, x + 50, y, tenir(b, "main", 90, w - 30), "main", ROSE, 1, "g", ombre=0, n=(t - z) * 34 + 1)
    return {"mode": "carte", "dessin": dessin, "sons": [(a, "mine", -2) for a in q]}


def dents(s):
    """@dents ta force : tes séances     chaque séance fait baisser un peu, puis tu remontes plus haut"""
    ny, _, nx = (x.strip() for x in s["arg"].partition(":"))
    P, x, y = [(0, 0)], 0., 0.
    for i in range(7):
        P += [(x + .035, y + .17 - .008 * i), (x + .14, y + .075)]
        x, y = P[-1][0], P[-1][1] + (.02 if i else 0)
    mx, my = P[-1][0], max(q[1] for q in P)
    d, dur = s["a"] + .5, max(1.2, s["z"] - s["a"] - 1.4)

    def dessin(c, t):
        toile(c)
        v = vite((t - s["a"]) / .5)
        tracer(c, "M 230 860 L 230 190 L 212 222 M 230 190 L 248 222", v, ENCRE, 6)
        tracer(c, "M 230 860 L 1150 860 L 1118 842 M 1150 860 L 1118 878", v, ENCRE, 6)
        main_(c, ny, 230, 150, 70, ENCRE, v)
        main_(c, nx, 1130, 945, 70, ENCRE, v, "d")
        k = doux((t - d) / dur) * (len(P) - 1)
        p, bout = skia.PathBuilder(), P[0]
        X = lambda q: (232 + q[0] / mx * 850, 850 - q[1] / my * 600)
        p.moveTo(*X(P[0]))
        for i in range(1, len(P)):
            if k <= i - 1:
                break
            f = min(1, k - i + 1)
            bout = tuple(P[i - 1][j] + (P[i][j] - P[i - 1][j]) * f for j in (0, 1))
            p.lineTo(*X(bout))
        c.drawPath(p.detach(), pinceau(ROSE, 1, 11))
        for i in range(1, len(P), 2):
            if k >= i:
                c.drawCircle(*X(P[i]), 13, pinceau(ROSE))
        c.drawCircle(*X(bout), 19, pinceau(ROSE))
    return {"mode": "carte", "dessin": dessin, "sons": [(d, "craie", -3), (d + dur, "tinte", -4)]}


def barres(s):
    """@barres ta séance : 45 : 45 min | la vaisselle : 10 : 10 min     « * » devant le nom : en couleur"""
    l = [[y.strip() for y in x.split(":")] for x in items(s["arg"])]
    q = instants(s, [x[0].lstrip("*") for x in l])
    m = max(float(x[1]) for x in l)

    def dessin(c, t):
        toile(c)
        for i, (x, a) in enumerate(zip(l, q)):
            y, v, fort = 540 + (i - (len(l) - 1) / 2) * 240, doux((t - a) / .7), x[0][0] == "*"
            if v <= 0:
                continue
            w = max(16, 980 * float(x[1]) / m * v)
            boite(c, 130, y, w, 96, 10, ROSE if fort else "#8E867C", 1)
            main_(c, x[0].lstrip("*"), 130, y - 24, 78, ROSE if fort else ENCRE, borne(v * 3), "g")
            main_(c, x[2] if len(x) > 2 else x[1], max(130 + w, 420 + large(x[0], "main", 78)), y - 24, 78, ROSE if fort else ENCRE, borne(v * 2 - 1), "d")
    return {"mode": "carte", "dessin": dessin, "sons": [(a, "remplit", -4) for a in q]}


def part(s):
    """@part 5 : en ligne     la part se détache du rond, le nombre dessous (en %)"""
    n, _, mot = (x.strip() for x in s["arg"].partition(":"))
    a = instants(s, [n])[0]
    ang = 3.6 * float(n)

    def dessin(c, t):
        toile(c)
        R, v, e = 270, vite((t - s["a"]) / .5), ressort((t - a) / .6)
        d = -90 + ang / 2
        dx, dy = math.cos(math.radians(d)) * 46 * e, math.sin(math.radians(d)) * 46 * e
        r = skia.Rect.MakeLTRB(660 - R, 430 - R, 660 + R, 430 + R)
        c.drawArc(r, -90 + ang * (t > a), (360 - ang * (t > a)) * v, True, pinceau("#CFC6BA"))
        if t > a:
            c.drawArc(r.makeOffset(dx, dy), -90, ang, True, pinceau(ROSE))
            main_(c, f"{n} %", 660, 850, 170, ROSE, vite((t - a) / .25))
            main_(c, mot, 660, 950, 84, ENCRE, vite((t - a - .15) / .3))
    return {"mode": "carte", "dessin": dessin, "sons": [(a, "pop", 0)]}


FORMATS = {f.__name__: f for f in (geant, bandeau, cote, objet, liste, confiance, ecart, allege, echange, compte, jauge, note, numeros, annee, seuil, agenda, partie, question, etape, clair, heure, rature, duel, cases, tri, foule, trous, dents, barres, part)}
