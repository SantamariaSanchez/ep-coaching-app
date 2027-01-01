"""Ce qui a été repris des 6 références du 30/12/2026 (Marvin Ndiaye en pub, artzenmedia, realskytan, alexgodlewsky, longevitypenguin). La forme, jamais leurs images.

    @compose si ton / téléphone ne sonne / *pas                 sa phrase composée au-dessus de sa tête, 3 tailles décalées, chaque ligne tombe quand il la dit ; `*` = énorme, orange. Remplace le sous-titre
    @chapitre gère / *l'équilibre | curseur=augmenter,manager   un petit mot sur ruban, un grand mot, et dessous un outil qui marche pour de vrai :
            curseur=mots   une réglette qui avance à chaque mot · cadran=mots   une graduation qui défile · choix a,b=mots   2 boutons, celui dont il parle s'allume · feutre=mot   le grand mot se souligne
    @maillons plan=plan | action=appliques | réglage=ajuster    les étapes reliées par un fil, chacune s'allume au mot dit ; à remettre quand il change d'étape
    @verdict logbook:tout refaire=changer | reglages:1 réglage=réglage   2 tuiles : l'ancienne se grise et prend une croix, l'autre s'allume et prend une coche (la bonne est la 2e, sinon « + » devant son nom)
    @paliers la marche=marche | la salle=salle | le repos=dormir          des blocs de plus en plus hauts, le dernier est entouré au feutre
    @allure regulier=régulier | yoyo=yo-yo | monte=montant | descend=descendant   une ligne tracée en direct sous une cible : régulière, elle l'atteint ; en yo-yo, jamais
"""
import math

import skia

from outils import *  # noqa: F403
from scenes import fuite, instants, items
from scenes_motion import nommes, scene
from scenes_trait import depuis

NUIT, TRAIT = "#14151A", "#FFFFFE"


def premier(s, q):
    """Une scène ouverte à 0 s est déjà en place sur la 1re image."""
    return [-9. if i == 0 and s["a"] < .3 else x for i, x in enumerate(q)]


def verre(c, x, y, l, h, r, a=1., bord=None):
    boite(c, x, y, l, h, r, NUIT, a * .9, 0, 4, bord or "#FFFFFE")


def compose(s, acc, g):
    l = [x.strip() for x in s["arg"].split("/")]
    q = premier(s, instants(s, [x.replace("*", "") for x in l]))
    lignes, y = [], 0
    for i, x in enumerate(l):
        fort = x[0] == "*"
        x = x.lstrip("*").strip()
        x = x.upper() if fort else x
        px = tenir(x, "capit", 205 if fort else 118 if i == 0 else 84, 850 if fort else 900)
        y += px * (.8 if i == 0 else .86) + (34 if fort else 16) * (i > 0)
        lignes.append((x, fort, px, y))
    H0 = y + 10
    decale = [0] if len(l) == 1 else [-45 + 90 * i / (len(l) - 1) for i in range(len(l))]

    def dessin(c, t):
        f, Y = fuite(s, t, .14), g(t)[0] - 270
        for (x, fort, px, y), a, dx in zip(lignes, q, decale):
            u = t - a
            if u <= 0:
                continue
            v = pose(u)
            X = 540 + max(-(930 - large(x, "capit", px)) / 2, min(dx, (930 - large(x, "capit", px)) / 2))
            # Il monte d'un coup dans un flou de vitesse, puis continue de se poser tout doucement.
            k = 1 + (.16 if fort else .07) * v
            c.save()
            c.translate(X, Y - H0 / 2 + y + 95 * v - f * 40)
            c.scale(k, k)
            ecrire(c, x, 0, 0, px, "capit", acc if fort else TRAIT, borne(.35 + u * 14) * (1 - f), flou=(file(u, 5) + f * 4, file(u, 26) + f * 16), ombre=0)
            c.restore()
    return {**scene(dessin, [(max(0, a), "choc" if x[0] == "*" else "souffle", 1. if x[0] == "*" else .7) for x, a in zip(l, q) if a > .3]), "h": H0 + 60, "muet": True}


def chapitre(s, acc, g):
    titre, _, outil = s["arg"].partition("|")
    petit, _, grand = titre.partition("/")
    petit, grand = petit.strip(), grand.replace("*", "").strip().upper()
    nom, _, m = outil.strip().partition("=")
    nom, _, choix = nom.strip().partition(" ")
    choix = [x.strip() for x in choix.split(",")] if choix else []
    q = instants(s, [x.strip() for x in m.split(",")]) if m else []
    px = tenir(grand, "cap", 168, 880)
    lg, lp = large(grand, "cap", px), large(petit, "serif", 84)

    def cran(t):
        """Où en est l'outil : 1 cran par mot dit, avec un petit rebond."""
        return sum(ressort((t - x) / .5) for x in q if t > x)

    def dessin(c, t):
        f, Y, u = fuite(s, t, .18), g(t)[0] - 270, depuis(s, t) if s["a"] > .3 else 9.
        a = 1 - f
        c.save()
        c.translate(540, Y)
        # Le ruban, posé un peu de travers.
        e = vite((u - .04) / .25)
        c.save()
        c.translate(0, -165)
        c.rotate(-2)
        c.clipRect(skia.Rect.MakeLTRB(-lp / 2 - 34, -90, -lp / 2 - 34 + (lp + 68) * e, 60))
        boite(c, -lp / 2 - 34, -62, lp + 68, 92, 6, acc, a)
        ecrire(c, petit, 0, 4, 84, "serif", "#1B0D04", a, ombre=0)
        c.restore()
        # D'abord le petit mot, puis le grand 0,1 s après : il arrive trop grand et rétrécit longtemps.
        v = pose(u - .1)
        if u > .1:
            c.save()
            c.scale(1 + .2 * v, 1 + .2 * v)
            ecrire(c, grand, 0, 10, px, "cap", TRAIT, a * borne(.35 + (u - .1) * 14), flou=(file(u - .1, 12) + f * 10, file(u - .1, 12) + f * 10), ombre=0)
            c.restore()
        w = 1 - pose(u - .18)
        if nom and u > .18:
            c.translate(0, 125 + (1 - w) * 60)
            c.scale(.9 + .1 * w, .9 + .1 * w)
            k = cran(t)
            if nom == "feutre":
                z = vite((t - q[0]) / .35) if q else e
                if z > 0:
                    p = pinceau(acc, a, 24)
                    p.setStrokeCap(skia.Paint.kRound_Cap)
                    d = skia.Path()
                    d.moveTo(-lg / 2, -72)
                    d.cubicTo(-lg / 6, -92, lg / 6, -54, -lg / 2 + lg * z, -80)
                    c.drawPath(d, p) if z > .1 else None
            elif nom == "curseur":
                verre(c, -330, -48, 660, 96, 48, a)
                z = borne(.2 + .62 * k / max(1, len(q)))
                boite(c, -270, -9, 540, 18, 9, "#4A4C57", a)
                boite(c, -270, -9, 540 * z, 18, 9, acc, a)
                c.drawCircle(-270 + 540 * z, 0, 30, pinceau(TRAIT, a))
            elif nom == "cadran":
                verre(c, -330, -58, 660, 116, 34, a)
                c.save()
                c.clipRect(skia.Rect.MakeLTRB(-316, -58, 316, 58))
                for i in range(-40, 60):
                    x = i * 26 - k * 104 - math.sin(t * 2) * 3
                    if abs(x) < 316:
                        gros = i % 5 == 0
                        c.drawLine(x, -26, x, 26 if gros else 6, pinceau(TRAIT, a * (1 - abs(x) / 380), 6 if gros else 4))
                c.restore()
                c.drawLine(0, -44, 0, 44, pinceau(acc, a, 9))
            elif nom == "choix":
                ici = sum(t > x for x in q) - 1
                n, L = len(choix), 660
                verre(c, -L / 2, -52, L, 104, 52, a)
                z = (max(0, ici - 1) + ressort((t - q[ici]) / .35) * min(1, ici)) if ici >= 0 else 0
                P = L / n
                boite(c, -L / 2 + 8 + z * P, -44, P - 16, 88, 44, TRAIT, a)
                for i, x in enumerate(choix):
                    ecrire(c, x, -L / 2 + P * (i + .5), 18, tenir(x, "sous", 52, P - 50), "sous", "#111015" if abs(i - z) < .5 else TRAIT, a, ombre=0)
        c.restore()
    son = {"curseur": "glisse", "cadran": "tic", "choix": "bouton", "feutre": "feutre"}.get(nom, "clic")
    return {**scene(dessin, [(s["a"], "souffle", .8), (s["a"] + .16, "pop", .7)] + [(x, son, 1.) for x in q]), "h": 470}


def maillons(s, acc, g):
    l = [(x.partition("=")[0].strip(), (x.partition("=")[2] or x).strip()) for x in items(s["arg"])]
    q = instants(s, [m for _, m in l])
    px = min([58] + [tenir(" ".join(x for x, _ in l), "sous", 58, 1000 - 110 * len(l))])
    L = [large(x, "sous", px) + 64 for x, _ in l]
    trou = min(80, (1010 - sum(L)) / max(1, len(l) - 1))
    X0 = [540 - (sum(L) + trou * (len(l) - 1)) / 2 + sum(L[:i]) + trou * i for i in range(len(l))]

    def dessin(c, t):
        f, Y, u = fuite(s, t, .18), g(t)[0] - 270, depuis(s, t) if s["a"] > .3 else 9.
        a = 1 - f
        ici = sum(t > x for x in q) - 1
        for i in range(len(l) - 1):
            x0, x1 = X0[i] + L[i], X0[i + 1]
            c.drawLine(x0, Y, x1, Y, pinceau("#FFFFFE", a * .55 * borne(u * 6 - i * .5), 6))
            z = vite((t - q[i + 1] + .16) / .2)
            if z > 0:
                c.drawLine(x0, Y, x0 + (x1 - x0) * z, Y, pinceau(acc, a, 10))
        for i, (x, _) in enumerate(l):
            e = ressort((u - i * .07) / .35)
            v = ressort((t - q[i]) / .35) if t > q[i] else 0.
            if u < i * .07:
                continue
            k = (.7 + .3 * e) * (1 + .1 * v * (i == ici))
            c.save()
            c.translate(X0[i] + L[i] / 2, Y)
            c.scale(k, k)
            allume = v > .3
            boite(c, -L[i] / 2, -52, L[i], 104, 30, acc if allume and i == ici else NUIT, a * (1 if allume and i == ici else .92), 0, 5, acc if allume else "#FFFFFE")
            ecrire(c, x, 0, px * .35, px, "sous", "#1B0D04" if allume and i == ici else TRAIT, a * (1 if allume else .75), ombre=0)
            c.restore()
    return {**scene(dessin, [(max(0, x), "clic" if i < len(l) - 1 else "pop", 1.) for i, x in enumerate(q)]), "h": 300}


def verdict(s, acc, g):
    l = nommes(s)[:2]
    ok = next((i for i, (_, nom, _) in enumerate(l) if nom[0] == "+"), 1)
    l = [(o, nom.lstrip("+"), m) for o, nom, m in l]
    q = premier(s, instants(s, [m[0] for *_, m in l]))

    def dessin(c, t):
        f, Y = fuite(s, t, .2), g(t)[0] - 270
        juge = t - q[1] - .12
        for i, (o, nom, _) in enumerate(l):
            u = t - q[i]
            if u <= 0:
                continue
            e, k = ressort(u / .42), borne(juge / .25)
            # Seule au départ, l'ancienne se pousse quand l'autre arrive.
            x = 540 + (240 * (1 if i else -1)) * (1 if i else ressort(max(0, t - q[1]) / .4))
            z = (.6 + .4 * e) * (1 - .1 * k if i != ok else 1 + .04 * k)
            c.save()
            c.translate(x, Y + (1 - e) * 130 + f * 160)
            c.rotate((1 - e) * (10 if i else -10))
            c.scale(z, z)
            a = (1 - f) * borne(u * 10)
            if i == ok and k:
                p = pinceau(acc, a * .75 * k)
                p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
                c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-212, -192, 424, 384), 48, 48), p)
            boite(c, -205, -185, 410, 370, 44, "#FFFFFE", a, 0, 9 if i == ok and k else 0, acc)
            coller(c, o, 0, -42, 300, 215, a * (1 - .55 * k * (i != ok)))
            ecrire(c, nom, 0, 146, tenir(nom, "sous", 60, 370), "sous", "#111015", a * (1 - .45 * k * (i != ok)), ombre=0)
            if juge > 0:
                b = ressort((juge - i * .1) / .3)
                if juge > i * .1:
                    c.translate(160, -150)
                    c.scale(2 - b, 2 - b)
                    c.drawCircle(0, 0, 56, pinceau("#FFFFFE", a))
                    c.drawCircle(0, 0, 49, pinceau("#1FA74A" if i == ok else "#E5322D", a))
                    p = pinceau("#FFFFFE", a, 12)
                    p.setStrokeCap(skia.Paint.kRound_Cap)
                    for w in ((-20, 0, -5, 16), (-5, 16, 21, -15)) if i == ok else ((-17, -17, 17, 17), (-17, 17, 17, -17)):
                        c.drawLine(*w, p)
            c.restore()
    return {**scene(dessin, [(max(0, q[0]), "pose", .8), (q[1], "volet", .9), (q[1] + .55, "pop", 1.)]), "h": 470}


def paliers(s, acc, g):
    l = [(x.partition("=")[0].strip(), (x.partition("=")[2] or x).strip()) for x in items(s["arg"])]
    q, n = instants(s, [m for _, m in l]), len(l)
    w = min(300, (1010 - 18 * (n - 1)) / n)
    px = min(tenir(x, "titre", 56, w - 36) for x, _ in l)

    def dessin(c, t):
        f, Y = fuite(s, t, .2), g(t)[0] - 270
        bas = Y + 200
        for i, (x, _) in enumerate(l):
            u = t - q[i]
            if u <= 0:
                continue
            e = ressort(u / .45)
            h = (130 + 260 * (i / max(1, n - 1)) ** 1.15) * e
            X = 540 + (i - n / 2) * (w + 18) + 9
            der = i == n - 1
            a = (1 - f) * borne(u * 10)
            boite(c, X, bas - h, w, h, 28, NUIT if der else acc if i else "#FFFFFE", a)
            if e > .3:
                ecrire(c, x, X + w / 2, bas - h + 82, px, "titre", TRAIT if der else "#1B0D04", a, ombre=0)
            z = vite((u - .4) / .4)
            if der and z > 0:
                p = pinceau(acc, a, 9)
                p.setStrokeCap(skia.Paint.kRound_Cap)
                d = skia.Path()
                lx = min(w - 14, large(x, "titre", px) + 50)
                d.addArc(skia.Rect.MakeXYWH(X + w / 2 - lx / 2, bas - h + 22, lx, 88), -200, 359 * z)
                c.drawPath(d, p)
    return {**scene(dessin, [(max(0, x), "pose", 1.) for x in q] + [(q[-1] + .45, "feutre", 1.)]), "h": 440}


def allure(s, acc, g):
    """Elle se dessine pendant qu'il parle, la dernière position au bout : on voit la conséquence, pas un schéma."""
    l = [(x.partition("=")[0].strip(), (x.partition("=")[2] or x).strip()) for x in items(s["arg"])]
    q = instants(s, [m for _, m in l])
    HAUT, PAS = -165, 1 / 60
    # La position se calcule une fois pour toutes : 0 au milieu, HAUT = la cible.
    n0, ys, y, v = -int(3 / PAS), [], 120., 0.
    for i in range(n0, int((s["z"] - s["a"] + .5) / PAS)):
        t = s["a"] + i * PAS
        k = next((j for j in reversed(range(len(l))) if t > q[j]), None)
        nom, u = (l[k][0], t - q[k]) if k is not None else ("", 0)
        but = {"yoyo": 55 + 105 * math.sin(u * 8.2), "monte": -75, "descend": 170, "regulier": max(HAUT, 120 - 118 * u + 9 * math.sin(u * 12))}.get(nom, 120 + 10 * math.sin(t * 3))
        v += ((but - y) * 170 - v * 24) * PAS
        y += v * PAS
        ys.append(max(HAUT, y))

    def dessin(c, t):
        f, Y, e = fuite(s, t, .2), g(t)[0] - 270, vite(depuis(s, t) / .3) if s["a"] > .3 else 1.
        i1 = min(len(ys) - 1, int((t - s["a"]) / PAS) - n0)
        X1, A = 760, 1 - f
        p = pinceau("#FFFFFE", A * e, 9)
        p.setPathEffect(skia.DashPathEffect.Make([22, 16], 0))
        c.drawLine(90, Y + HAUT, 90 + 760 * e, Y + HAUT, p)
        z = 1 + .16 * max(0., 1 - abs(ys[i1] - HAUT) / 14)
        for r_, k_ in ((80, "#FFFFFE"), (56, acc), (32, "#FFFFFE"), (12, "#131217")):
            c.drawCircle(930, Y + HAUT, r_ * z, pinceau(k_, A * e))
        d = skia.Path()
        for j in range(max(0, i1 - 190), i1 + 1):
            pt = X1 - (i1 - j) * 3.4, Y + ys[j]
            d.lineTo(*pt) if not d.isEmpty() else d.moveTo(*pt)
        k = next((l[j][0] for j in reversed(range(len(l))) if t > q[j]), "")
        coul = acc if k == "regulier" else "#FFFFFE"
        p = pinceau(coul, A * e, 20)
        p.setStrokeCap(skia.Paint.kRound_Cap)
        p.setStrokeJoin(skia.Paint.kRound_Join)
        c.drawPath(d, p)
        c.drawCircle(X1, Y + ys[i1], 34, pinceau("#FFFFFE", A * e))
        c.drawCircle(X1, Y + ys[i1], 21, pinceau(acc, A * e))
    son = {"yoyo": "bascule", "monte": "monte", "descend": "souffle", "regulier": "glisse"}
    return {**scene(dessin, [(max(0, a), son.get(n, "clic"), 1.) for (n, _), a in zip(l, q)] + [(a + 2.5, "tinte", .8) for (n, _), a in zip(l, q) if n == "regulier" and a + 2.6 < s["z"]]), "h": 440}


FORMATS = {f.__name__: f for f in (compose, chapitre, maillons, verdict, paliers, allure)}
