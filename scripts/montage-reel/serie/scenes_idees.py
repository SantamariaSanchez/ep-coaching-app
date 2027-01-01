"""Les scènes faites pour 1 idée (30/12/2026 : « varie les styles, innove, sois subtil »). Au trait, sur le buste, sans sous-titre quand la phrase est déjà dessinée.

    @peau attaches | pousse | bosses     une coupe de peau : les attaches tirent vers le bas, le gras pousse vers le haut, la surface se creuse
    @peau croise | garçons               chez les mecs : les attaches se croisent, la surface reste plate
    @peau muscle                         la même peau, le muscle prend de la place dessous ; les bosses restent un peu, on ne promet rien
    @corrige je fais [que] 2 séances : enlèves      un stylo barre le mot entre crochets au mot dit, et la phrase se referme
    @corrige désolé de te déranger > il te reste combien de séries ?      la phrase se barre, la nouvelle s'écrit à la main quand il la dit
    @envies samedi                       une semaine de plaisirs minuscules et 1 énorme, le samedi, au mot dit
    @envies > semaine                    le gros du samedi se partage entre les 7 jours au mot dit
    @volume volume | calories            un énorme bol, et une jauge qui reste sous la barre (jamais de chiffre)
    @volume > hauts | calories           une petite poignée, et la jauge passe la barre
    @rare rare                           une foule de points pareils, 1 seul s'allume et prend sa place
    @taches tâches | valeur              des lignes qui se cochent toutes seules, et 1 qui attend quelqu'un
"""
import math

import skia

from outils import *  # noqa: F403
from scenes import fuite, instants, items
from scenes_epure import FIN, ligne, verre
from scenes_trait import depuis, fond


def lisse(pts):
    """Une courbe douce qui passe par tous les points."""
    q = skia.PathBuilder() if hasattr(skia, "PathBuilder") else skia.Path()
    q.moveTo(*pts[0])
    for a, b in zip(pts, pts[1:]):
        m = (a[0] + b[0]) / 2
        q.cubicTo(m, a[1], m, b[1], *b)
    return q.detach() if hasattr(q, "detach") else q


def peau(s, acc, g):
    l = items(s["arg"])
    mode = l[0] if l[0] in ("croise", "muscle") else "tire"
    q = instants(s, l if mode != "croise" else l[1:] or l)
    N, L = 4, 640

    def dessous(c, t):
        a, u, Y = 1 - fuite(s, t, .3), depuis(s, t), g(t)[0] - 330
        X, pas = 540 - L / 2, L / N
        k = doux(u / .7)
        if mode == "tire":
            tire = ressort((t - q[0]) / .7)
            pousse = ressort((t - q[min(1, len(q) - 1)]) / .8)
            muscle = 0.
        else:
            tire = pousse = 0. if mode == "croise" else 1.
            muscle = doux((t - q[0]) / 1.4) if mode == "muscle" else 0.
        souffle = 1 + .05 * math.sin(t * 1.7)
        creux, bosse = 24 * tire * (1 - .3 * muscle), 30 * pousse * souffle * (1 - .3 * muscle)
        bas = Y + 250 - 34 * muscle

        def surface(x):
            f = (1 + math.cos(2 * math.pi * (x - X) / pas)) / 2  # 1 sur une attache, 0 entre 2
            return Y + 60 + creux * f ** 3 - bosse * (1 - f) ** 1.4
        c.save()
        c.clipRect(skia.Rect.MakeXYWH(X - 8, Y - 60, (L + 16) * k, 480), True)
        # Le gras : des coussins qui remplissent ce que les attaches leur laissent.
        for i in range(N):
            x0, x1 = X + i * pas + 13, X + (i + 1) * pas - 13
            xs = [x0 + (x1 - x0) * j / 14 for j in range(15)]
            p = skia.PathBuilder() if hasattr(skia, "PathBuilder") else skia.Path()
            p.moveTo(x0, bas - 34)
            for x in xs:
                bord = abs((x - (x0 + x1) / 2) / (x1 - x0) * 2) ** 5
                p.lineTo(x, surface(x) + 24 + 26 * bord)
            p.lineTo(x1, bas - 34)
            p.quadTo(x1, bas - 12, x1 - 24, bas - 12)
            p.lineTo(x0 + 24, bas - 12)
            p.quadTo(x0, bas - 12, x0, bas - 34)
            p.close()
            p = p.detach() if hasattr(p, "detach") else p
            c.drawPath(p, pinceau(acc, a * (.2 + .22 * pousse)))
            c.drawPath(p, pinceau(acc, a * .9, 3.5))
        # La peau : 2 lignes.
        pts = [(X + L * j / 48, surface(X + L * j / 48)) for j in range(49)]
        c.drawPath(lisse(pts), pinceau(BLANC, a, 7))
        c.drawPath(lisse([(x, y + 13) for x, y in pts]), pinceau(BLANC, a * .35, 3))
        # Les attaches.
        for i in range(N + 1):
            x = X + i * pas
            if mode == "croise":
                for d in (-1, 1):
                    if 0 <= i + d <= N:
                        c.drawLine(x, surface(x) + 8, x + d * pas * .9, bas, pinceau(BLANC, a * .85, 4.5))
            else:
                e = tire * 5 * math.sin(t * 2.3 + i) * .4
                c.drawPath(lisse([(x, surface(x) + 6), (x + e, (surface(x) + bas) / 2), (x, bas)]), pinceau(BLANC, a, 5 + 1.5 * tire))
        # Le muscle, dessous, en fibres.
        h = 46 + 62 * muscle
        for j in range(int(h // 15) + 1):
            y = bas + 6 + j * 15
            o = a * (.32 + .55 * muscle) * borne((h - j * 15) / 15)
            c.drawPath(lisse([(X, y), (X + L * .3, y + 5), (X + L * .7, y - 4), (X + L, y)]), pinceau(BLANC, o, 5))
        c.restore()
    return fond(dessous, [(q[0], "glisse", .7)] + ([(q[1], "verre", .8)] if len(q) > 1 else []))


def trait_stylo(c, x0, x1, y, k, a, coul, graine=0):
    """Une rature : 1 aller, puis 1 retour plus court, la main ne va jamais droit."""
    if k <= 0:
        return
    for j, (d, f) in enumerate(((0., .62), (.55, 1.))):
        v = borne((k - d) / (f - d))
        if v <= 0:
            continue
        n, pts = 9, []
        A, B = (x0 - 12, x1 + 14) if j == 0 else (x1 + 6, x0 + (x1 - x0) * .08)
        for i in range(n):
            w = i / (n - 1) * v
            pts.append((A + (B - A) * w, y + 9 * j - 7 * w * (1 - 2 * j) + 5 * (hasard(i * 7 + graine + j * 31) - .5)))
        c.drawPath(lisse(pts), pinceau("#05070C", a * .3, 12))
        c.drawPath(lisse(pts), pinceau(coul, a, 7.5))


def corrige(s, acc, g):
    arg = s["arg"]
    tete = s["a"] < .3
    if "[" in arg:
        phrase, _, mot = arg.rpartition(":")
        av, reste = phrase.split("[")
        trop, ap = (x.strip() for x in reste.split("]"))
        av = av.strip()
        q = instants(s, [mot.strip()])[0]
        px = tenir(f"{av} {trop} {ap}", "chicit", 132, 880)
        esp = px * .24
        la, lt, lp = (large(x, "chicit", px) for x in (av, trop, ap))

        def dessous(c, t):
            f, Y = fuite(s, t, .3), g(t)[0] - 200
            u = 9. if tete else t - s["a"]
            k, r = borne((t - q) / .34), doux((t - q - .5) / .45)
            tot = la + lp + esp + (lt + esp) * (1 - r)
            x = 540 - tot / 2
            sortir_du_flou(c, av, x, Y, px, "chicit", u, f)
            if r < 1:
                ecrire(c, trop, x + la + esp, Y + 26 * r, px, "chicit", BLANC, borne(u * 5) * (1 - f) * (1 - r) * (1 - .35 * k), pos="g")
            sortir_du_flou(c, ap, x + tot - lp, Y, px, "chicit", u - .1, f)
            trait_stylo(c, x + la + esp, x + la + esp + lt, Y - px * .27, k, (1 - f) * (1 - r), acc, 3)
        return {"zone": "ecran", "derriere": dessous, "sons": [(q, "mine", 1.), (q + .55, "glisse", .6)], "sans": True}
    faux, juste = (x.strip() for x in arg.split(">"))
    juste, _, tot = (y.strip() for y in juste.partition(" : "))  # `faux > juste : plutôt` : la réponse s'écrit dès « plutôt », on a le temps de la lire
    qa, qb = instants(s, [faux, tot or juste])
    lf, lj = couper(faux, "chicit", 104, 780), couper(juste, "main", 150, 860)
    pj = min(tenir(x, "main", 150, 860) for x in lj)
    n = sum(map(len, lj))

    def dessous(c, t):
        f, menton = fuite(s, t, .3), g(t)[1]
        v = doux((t - qb + .2) / .4)
        k = 1 - .3 * v
        Y = menton + 210
        for j, x in enumerate(lf):
            y = Y + (j * 100) * k
            e = 9. if tete else t - qa - j * .08
            sortir_du_flou(c, x, 540, y, 104 * k, "chicit", e, f, coul="#FFFFFF" if v < .5 else "#C9CBD1", pos="c")
            w = large(x, "chicit", 104 * k) / 2
            trait_stylo(c, 540 - w, 540 + w, y - 28 * k, borne((t - qb + .42) / .4 - j * .35), 1 - f, acc, j * 5)
        bas, fait = Y + (len(lf) - 1) * 100 * k + 150, 0
        for j, x in enumerate(lj):
            m = (t - qb + .05) * 30 - fait
            fait += len(x)
            if m > 0:
                ecrire(c, x, 540, bas + j * pj * .86, pj, "main", BLANC, 1 - f, n=m, ombre=.6)
        # Le soulignement, une fois la phrase écrite.
        k2 = borne((t - qb - n / 30 - .05) / .3)
        if k2 > 0:
            w, y = large(lj[-1], "main", pj) / 2, bas + (len(lj) - 1) * pj * .86 + 30
            c.drawPath(lisse([(540 - w, y + 4), (540 - w + w * k2, y - 5), (540 - w + 2 * w * k2, y + 2)]), pinceau(acc, 1 - f, 7))
    return {"zone": "ecran", "derriere": dessous, "sans": True, "sons": [(qb - .42, "mine", 1.), (qb + .05, "touche", .5)]}


def envies(s, acc, g):
    partage = s["arg"].startswith(">")
    q = instants(s, [s["arg"].lstrip("> ")])[0]
    J, E = "LMMJVSD", 106

    def dessous(c, t):
        f, Y, u = fuite(s, t, .3), g(t)[0] - 250, depuis(s, t)
        a = 1 - f
        v = ressort((t - q) / .75) if not partage else 1 - doux((t - q) / 1.1)
        x0 = 540 - 3 * E
        petit = 13 + (24 * (1 - v) if partage else 0)  # ce que chaque jour reçoit
        c.drawLine(x0 - 40, Y + 132, x0 + 6 * E + 40, Y + 132, pinceau(BLANC, a * .3 * borne(u / .4), 3))
        for i, j in enumerate(J):
            o = a * borne((u - i * .05) / .3)
            x, r = x0 + i * E, petit
            if i == 5:
                r = petit + (112 - petit) * v
            pose = Y + 118 - r  # tout est posé sur la même ligne : le gros a un poids
            r *= vite((u - i * .05) / .45)
            if r > 2:
                gros = i == 5 or partage
                h = pinceau(acc, o * .35 * gros)
                h.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 18))
                c.drawCircle(x, pose, r, h)
                c.drawCircle(x, pose, r, pinceau(acc if gros else BLANC, o * (.95 if gros else .5)))
            fort = i == 5 and v > .5 or partage and v < .5
            ecrire(c, j, x, Y + 186, 50, "leger", BLANC, o * (1 if fort else .55), ombre=.5)
    return fond(dessous, [(q, "choc" if not partage else "glisse", .75)] + ([(q + .7, "etincelle", .5)] if partage else []))


BOL = "M{a} {y}H{b}C{b} {y1} {c1} {y2} 0 {y2}S{a} {y1} {a} {y}Z"


def volume(s, acc, g):
    petit = s["arg"].startswith(">")
    l = items(s["arg"].lstrip("> "))
    q = instants(s, l)
    qv, qc = q[0], q[-1]

    def dessous(c, t):
        f, Y, u = fuite(s, t, .3), g(t)[0] - 410, depuis(s, t)
        a, k = 1 - f, doux(u / .6)
        # À gauche, ce qu'on voit : un tas de feuilles, ou une poignée.
        X, bas = 385, Y + 380
        v = ressort((t - qv) / .7)
        if petit:
            r, n = 82, 9
        else:
            r, n = 175, 26
        c.save()
        c.translate(X, bas - r * .62)
        for i in range(n):
            w = borne(v * n * .9 - i) if not petit else borne((u - .2 - i * .05) / .25)
            if w <= 0:
                continue
            rang = i % (7 if not petit else 5)
            x = (hasard(i + 3) - .5) * 2 * r * (.86 - .1 * (i // 7))
            y = -8 - (i // (7 if not petit else 5)) * (46 if not petit else 20) - 24 * hasard(i * 5) - (1 - vite(w)) * 90
            c.save()
            c.translate(x, y)
            c.rotate((hasard(i * 9) - .5) * 120)
            e = (.9 + .5 * hasard(i * 2)) * (1 if not petit else .5)
            c.scale(e, e)
            d = "M0 30C-30 10 -28 -26 0 -46C28 -26 30 10 0 30ZM0 30V-24" if not petit else "M0 34C-24 34 -26 6 -14 -4C-22 -30 -8 -40 0 -40S22 -30 14 -4C26 6 24 34 0 34ZM-11 -4Q0 3 11 -4"
            verre(c, d.split("ZM")[0] + "Z", a * borne(w * 2), .16)
            ligne(c, d, 1, acc if petit or rang % 3 == 0 else BLANC, 4 / e, a * borne(w * 2) * .92)
            c.restore()
        d = f"M{-r} 0H{r}C{r} {r * .55} {r * .5} {r * .62} 0 {r * .62}S{-r} {r * .55} {-r} 0Z"
        c.drawPath(chemin(d), pinceau("#0A0C11", a * k * .82))
        ligne(c, d, k, BLANC, FIN, a)
        c.restore()
        # À droite, ce que ça apporte : une jauge et la barre à passer.
        x, h, l_ = 790, 340, 66
        niv = (.9 if petit else .34) * (1 - math.exp(-max(0, t - qc) * 3.2) * math.cos(max(0, t - qc) * 5))
        boite(c, x - l_ / 2, bas - h, l_, h, 33, BLANC, a * k * .1, 0, 5, BLANC)
        c.save()
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - l_ / 2 + 8, bas - h + 8, l_ - 16, h - 16), 25, 25), True)
        c.drawRect(skia.Rect.MakeXYWH(x - l_, bas - 8 - (h - 16) * max(.06, niv), l_ * 2, h), pinceau(acc, a * k))
        c.restore()
        yb = bas - h * .66
        p = pinceau(BLANC, a * k, 5)
        p.setPathEffect(skia.DashPathEffect.Make([14, 12], 0))
        c.drawLine(x - 82, yb, x + 82, yb, p)
    return fond(dessous, [(qv, "pop" if petit else "pose", .7), (qc, "monte" if petit else "remplit", .8)])


def rare(s, acc, g):
    q = instants(s, [s["arg"]])[0]
    C, R, E = 11, 5, 62

    def dessous(c, t):
        f, Y, u = fuite(s, t, .3), g(t)[0] - 320, depuis(s, t)
        a, v = 1 - f, doux((t - q) / .6)
        x0 = 540 - (C - 1) * E / 2
        cx, cy = x0 + 7 * E, Y + 2 * E
        for i in range(C * R):
            x, y = x0 + i % C * E, Y + i // C * E
            o = a * borne((u - math.hypot(x - 540, y - cy) / 900) / .3)
            if abs(x - cx) < 1 and abs(y - cy) < 1:
                r = 9 + 25 * ressort((t - q) / .7)
                h = pinceau(acc, o * .5 * v)
                h.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 24))
                c.drawCircle(x, y, r + 10, h)
                c.drawCircle(x, y, r, pinceau(acc if v > .15 else BLANC, o * (.6 + .4 * v)))
                continue
            # Les autres s'écartent un peu : il prend sa place.
            d = math.hypot(x - cx, y - cy)
            p = 26 * v * math.exp(-d / 95)
            c.drawCircle(x + (x - cx) / d * p, y + (y - cy) / d * p, 9, pinceau(BLANC, o * (.6 - .32 * v)))
    return fond(dessous, [(q, "etincelle", .7)])


def taches(s, acc, g):
    qa, qb = instants(s, items(s["arg"]))

    def dessous(c, t):
        f, Y, u = fuite(s, t, .3), g(t)[0] - 318, depuis(s, t)
        a = 1 - f
        for i, w in enumerate((330, 420, 290, 380)):
            y, o = Y + i * 70, a * borne((u - i * .08) / .3)
            v = doux((t - qa - i * .32) / .28)
            x = 270
            boite(c, x, y - 24, 48, 48, 13, None, o, 0, 5, BLANC)
            if v > 0:
                ligne(c, f"M{x + 11} {y + 1}L{x + 21} {y + 11}L{x + 38} {y - 10}", v, BLANC, 6, o * .8)
            boite(c, x + 84, y - 9, w, 18, 9, BLANC, o * (.75 - .5 * v))
        # Celle que la machine ne coche pas.
        y, v = Y + 4 * 70 + 14, ressort((t - qb) / .6)
        o = a * borne((u - .32) / .3)
        k = 1 + .06 * v * (1 - borne((t - qb - .6) / .5))
        c.save()
        c.translate(540, y)
        c.scale(k, k)
        if v > 0:
            boite(c, -304, -45, 608, 90, 24, acc, a * .16 * v, 0, 4, acc)
        boite(c, -270, -24, 48, 48, 13, None, o, 0, 5, acc if v > .2 else BLANC)
        boite(c, -186, -9, 440, 18, 9, acc if v > .2 else BLANC, o * (.75 + .25 * v))
        c.restore()
    return fond(dessous, [(qa + i * .32, "tic", .6) for i in range(4)] + [(qb, "bouton", .8)])


FORMATS = {f.__name__: f for f in (peau, corrige, envies, volume, rare, taches)}
