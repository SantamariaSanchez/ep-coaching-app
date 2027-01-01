"""Les scènes fines, posées sur son buste (30/12/2026 : « ses motion designs sont hyper simples et fins, minimalistes donc pro »).

    @mots un médicament / #15% / de son poids | pourquoi / #payer un coach ?     petites lignes et 1 grande, page par page (1re page : là dès la 1re image)
    @balance baisser                    un pèse-personne, l'aiguille retombe au mot dit
    @semaines 68 | alimentation : bol | activité : basket      autant de points que de semaines, ils s'allument ; puis 1 objet par mot
    @reprise arrêté | repris | tiers : 2/3      une courbe qui descend, l'arrêt en pointillés, la remontée et sa part
    @ordonnance prescrit                une feuille, les lignes s'écrivent, puis la signature au mot dit
    @trio chrono=horaire | haltere=exercice | lune=fatigue     3 objets en ligne, chacun à son mot ; le mot en cours est clair, les autres s'effacent
"""
import math

import skia

from outils import *  # noqa: F403
from outils import _mode
from scenes import fuite, instants, items
from scenes_epure import DESSINS, FIN, ligne, trace_de, verre
from scenes_trait import depuis, fond

FINS = {**DESSINS,
        "chrono": [("M120 34C156 34 184 62 184 98S156 162 120 162S56 134 56 98S84 34 120 34Z", 0), ("M108 14H132M120 14V34M172 46L182 36", 0), ("M120 98V62M120 98L144 110", 1)]}


def objet(c, nom, x, y, larg, k, a, acc):
    """Un dessin au trait, centré en x, y. L'épaisseur du trait ne dépend pas de sa taille."""
    e = larg / 240
    c.save()
    c.translate(x - larg / 2, y - 85 * e)
    c.scale(e, e)
    for d, vif in FINS[nom]:
        ligne(c, d, k, acc if vif else BLANC, FIN / e, a)
    c.restore()


def mots(s, acc, g):
    pages, tete = [], []
    for p in items(s["arg"]):
        l = [x.strip() for x in p.split("/")]
        pages.append([(x.lstrip("#"), x[0] == "#") for x in l])
        tete.append(pages[-1][0][0])
    q = instants(s, tete)
    if s["a"] < .3:
        q[0] = -9.
    P = []
    for l in pages:
        r, y = [], 0.
        for x, gros in l:
            nom = ("serif" if _mode.get("veste") or _mode.get("vif") and _mode.get("nom") == "fine" else "chicit") if gros else "titre" if _mode.get("veste") else "leger"
            px = tenir(x, nom, 300 if len(x) < 5 else 172, 900) if gros else 62
            y += px * (.8 if gros else 1.12) + (18 if gros and r else 0)
            r.append((x, nom, px, y))
            y += px * .12 if gros else 0
        P.append((r, y))

    def dessous(c, t):
        f, menton = fuite(s, t, .3), g(t)[1]
        for i, (l, h) in enumerate(P):
            fin = q[i + 1] - .02 if i + 1 < len(P) else 1e9
            k = max(f, vite((t - fin) / .22))
            if t < q[i] or k >= 1:
                continue
            Y = min(menton + 330 - h / 2, 1500 - h)
            Y = max(Y, menton + (125 if _mode.get("veste") else 70))  # à l'encre sur la veste : sous le col noir
            for j, (x, nom, px, y) in enumerate(l):
                sortir_du_flou(c, x, 540, Y + y, px, nom, t - q[i] - j * .09, k, pos="c", coul=acc if nom != "titre" and nom != "leger" and _mode.get("vif") and _mode.get("nom") != "main" or nom == "serif" else BLANC)
    return {"zone": "haut", "derriere": dessous, "sans": True, "sons": [(max(.05, a), "volet", .6) for a in q]}


def balance(s, acc, g):
    d = instants(s, [s["arg"]])[0]

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .3)
        a, Y, k = 1 - f, g(t)[0] - 400, doux(u / .8)
        X = 540
        # Vu de haut : le plateau, et sa fenêtre en arc où l'aiguille se balance.
        p = f"M{X - 130} {Y}H{X + 130}Q{X + 185} {Y} {X + 185} {Y + 55}V{Y + 315}Q{X + 185} {Y + 370} {X + 130} {Y + 370}H{X - 130}Q{X - 185} {Y + 370} {X - 185} {Y + 315}V{Y + 55}Q{X - 185} {Y} {X - 130} {Y}Z"
        verre(c, p, a * k, .07)
        ligne(c, p, k, BLANC, FIN, a)
        cy, R = Y + 178, 128
        for i in range(13):
            an = math.radians(-60 + i * 10)
            r1 = R - (26 if i % 3 == 0 else 15)
            o = a * borne((u - .35 - i * .025) / .2)
            c.drawLine(X + math.sin(an) * r1, cy - math.cos(an) * r1, X + math.sin(an) * R, cy - math.cos(an) * R, pinceau(BLANC, o * .85, 4))
        # L'aiguille retombe, dépasse un peu, puis se pose : elle a un poids.
        v = max(0, t - d)
        an = math.radians(38 - 82 * (1 - math.exp(-v * 4.2) * math.cos(v * 7.5)) + 1.2 * math.sin(t * 2.1))
        o = a * borne((u - .4) / .3)
        c.drawLine(X, cy, X + math.sin(an) * (R - 34), cy - math.cos(an) * (R - 34), pinceau(acc, o, 9))
        c.drawCircle(X, cy, 13, pinceau(acc, o))
        ligne(c, f"M{X - 90} {Y + 262}H{X + 90}M{X - 60} {Y + 302}H{X + 60}", borne(k * 1.3 - .3), BLANC, FIN - 1, a * .5)
    return fond(dessous, [(d, "inverse", .8)])


def semaines(s, acc, g):
    l = items(s["arg"])
    N, obj = int(l[0]), [[x.strip() for x in q.split(":")] for q in l[1:]]
    q = instants(s, [l[0]] + [m for m, _ in obj])
    dur = max(1.4, (q[1] if obj else s["z"]) - q[0] - .3)
    col = 17 if N > 40 else 10
    E = 660 / col

    def dessous(c, t):
        f, Y = fuite(s, t, .3), g(t)[0] - 400
        a, u = 1 - f, depuis(s, t)
        n = N * min(1, max(0, t - q[0]) / dur)
        for i in range(N):
            x, y = 540 - col * E / 2 + (i % col) * E, Y + i // col * E
            o = a * borne((u - (i % col) * .012 - i // col * .04) / .25)
            v = borne(n - i)
            # Des points, pas des pavés : la dernière semaine remplie garde la couleur, les autres passent au blanc.
            c.drawCircle(x + E / 2, y + E / 2, 7, pinceau(BLANC, o * (.28 + .62 * v)))
            if v > 0 and n - i < 4:
                c.drawCircle(x + E / 2, y + E / 2, 7 + 4 * v, pinceau(acc, o * borne((4 - n + i) / 3) * v))
        y = Y + -(-N // col) * E + 130
        for i, (_, nom) in enumerate(obj):
            objet(c, nom, 540 + (i - (len(obj) - 1) / 2) * 280, y, 210, doux((t - q[i + 1]) / .6), a, acc)
    return {"zone": "ecran", "derriere": dessous, "sons": [(q[0], "remplit", .8)] + [(x, "mine", .7) for x in q[1:]]}


def reprise(s, acc, g):
    m, _, part = s["arg"].partition(":")
    q = instants(s, items(m))
    A, B, xa, xb, xm = 0, 270, 200, 880, 520

    def dessous(c, t):
        f, Y = fuite(s, t, .3), g(t)[0] - 400
        a, u = 1 - f, depuis(s, t)
        ligne(c, f"M{xa - 30} {Y + B + 50}H{xb + 30}", vite(u / .5), BLANC, FIN - 2, a * .45)
        ligne(c, f"M{xa} {Y + A}C{xa + 130} {Y + A + 20} {xa + 170} {Y + B} {xm} {Y + B}", doux(u / 1.), BLANC, FIN + 1, a)
        # L'arrêt : une ligne en pointillés, comme une page qu'on tourne.
        n = int(14 * vite((t - q[0]) / .5))
        for i in range(n):
            y = Y - 30 + i * 27
            c.drawLine(xm, y, xm, y + 14, pinceau(BLANC, a * .75, 4))
        k, haut = doux((t - q[1]) / 1.2), Y + B - (B - A) * 2 / 3
        ligne(c, f"M{xm} {Y + B}C{xm + 120} {Y + B} {xm + 180} {haut} {xb} {haut}", k, acc, FIN + 4, a)
        if k > .02:
            c.drawCircle(xm, Y + B, 11, pinceau(BLANC, a))
        v = t - q[2]
        if v > 0:
            c.drawCircle(xb, haut, 15 * ressort(v / .4), pinceau(acc, a))
            sortir_du_flou(c, part.strip(), xb - 40, haut - 46, 150, "chicit", v, f, pos="c")
    return fond(dessous, [(q[0], "mine", .8), (q[1], "monte", .8), (q[2], "tinte", .6)])


def ordonnance(s, acc, g):
    d = instants(s, [s["arg"]])[0]

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .3)
        k, a = vite(u / .5), 1 - f
        c.save()
        c.translate(540, g(t)[0] - 215 + (1 - k) * 50)
        c.rotate(-3)
        p = "M-150 -205H96L150 -151V205H-150Z"
        verre(c, p, a * k, .1)
        ligne(c, p + "M96 -205V-151H150", doux(u / .7), BLANC, FIN, a)
        ligne(c, "M-112 -150V-94M-140 -122H-84", doux((u - .3) / .4), acc, FIN + 2, a)  # la croix
        for i, l in enumerate((205, 160, 220)):
            ligne(c, f"M-108 {-40 + i * 46}H{-108 + l}", doux((u - .45 - i * .14) / .35), BLANC, FIN - 1, a * .7)
        ligne(c, "M-10 150C10 108 26 108 22 142S38 160 52 128S66 150 80 140S96 130 116 146", doux((t - d) / .7), acc, FIN + 1, a)
        c.restore()
    return fond(dessous, [(s["a"], "papier", .6), (d, "mine", .9)])


def trio(s, acc, g):
    l = [[x.strip() for x in q.split("=")] for q in items(s["arg"])]
    q = instants(s, [m for _, m in l])

    def dessous(c, t):
        f, Y, n = fuite(s, t, .3), g(t)[0] - 235, len(l)
        for i, (nom, _) in enumerate(l):
            su = q[i + 1] if i + 1 < n else 1e9
            o = 1 - .5 * vite((t - su) / .35)
            v = doux((t - q[i]) / .65)
            if t > q[i]:
                objet(c, nom, 540 + (i - (n - 1) / 2) * 290, Y + (1 - vite((t - q[i]) / .5)) * 26, 236, v, o * (1 - f), acc)
    return fond(dessous, [(a, "mine", .8) for a in q])


FORMATS = {f.__name__: f for f in (mots, balance, semaines, reprise, ordonnance, trio)}
