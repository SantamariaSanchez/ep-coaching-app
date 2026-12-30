"""Les motions en couleur (30/12/2026 : « des motion design en plusieurs styles »). Rien n'assombrit l'image : chaque objet se détache tout seul.

    @lancer poulet=poulet | legume=brocoli | laitage=yaourt     les objets sont lancés un par un au mot dit, les précédents se poussent
    @tourne fruit=pizza | bol=resto                             1 seul grand objet, il se retourne comme une carte et devient le suivant
    @refus laitage : non                                        l'objet tremble, un trait le barre au mot dit
    @duel poulet=riz | glace=glace                              2 objets : celui dont il parle grandit, l'autre se retire
    @pluie chocolat | glace | fromage : évader                  il en pleut de chaque côté au mot dit, jamais devant son visage
    @bat coeur : cœur                                           l'objet bat, des ondes partent
    @pages temps                                                un calendrier dont les pages s'arrachent
    @minuteur repos                                             un anneau qui se vide, le temps de repos
    @bascule culpabiliser                                       un interrupteur qu'on éteint au mot dit
    @reseau gens | proximité                                    des gens reliés un par un
    @foule plupart                                              une foule de points, la plupart s'allument
    @series combien                                             les séries d'une machine, cochées une par une (« combien *» : toutes se cochent)
    @monte valeur                                               une courbe pleine qui grimpe et dépasse le cadre
    @cartes machine:métabolisme=métabolisme | haltere:séance=salle   des cartes « ? » au-dessus de lui, chacune se retourne au mot dit, avec son nom dessous
    @photo riz=prendre | huile=manger                           1 carte blanche, son objet dedans, elle change au mot dit
    @plateaux bol:tu manges=mangés,apportes | haltere:tu dépenses=dépense   une balance : le côté dont il parle descend, 2 étiquettes
"""
import math

import skia

from outils import *  # noqa: F403
from scenes import fuite, instants, items
from scenes_trait import depuis


def scene(f, sons):
    return {"zone": "ecran", "derriere": f, "sons": sons}


def paires(s):
    a, _, fin = s["arg"].partition(" : ")
    l = [(x.partition("=")[0].strip(), (x.partition("=")[2] or x).strip()) for x in items(a)]
    return l, fin.strip()


def poser_objet(c, nom, x, y, h, rot=0, a=1., sx=1.):
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(sx, 1)
    coller(c, nom, 0, 0, h, h, a)
    c.restore()


def lancer(s, acc, g):
    l, _ = paires(s)
    q = instants(s, [m for _, m in l])
    n = len(l)
    if s["a"] < .3:
        q[0] = -9.

    def dessin(c, t):
        f, Y = fuite(s, t, .22), g(t)[0] - 270
        ici = [i for i in range(n) if t > q[i] - .05]
        if not ici:
            return
        def place(k):
            h = min(430, 1040 / k)
            return h, [540 + (i - (k - 1) / 2) * h * .88 for i in range(k)]
        k = len(ici)
        v = ressort((t - q[k - 1]) / .45)
        h1, x1 = place(k)
        h0, x0 = place(max(1, k - 1))
        for i in ici:
            nv = i == k - 1
            u = ressort((t - q[i] + .05) / .5)
            h = h1 if nv else h0 + (h1 - h0) * v
            x = x1[i] if nv else x0[i] + (x1[i] - x0[i]) * v
            sens = 1 if i % 2 else -1
            y = Y + (1 - u) * 700 + math.sin(t * 2.2 + i * 1.7) * 9 + f * f * 500
            poser_objet(c, l[i][0], x + (1 - u) * 240 * sens, y, h, sens * (5 + (1 - u) * 70) + math.sin(t * 1.6 + i) * 2, 1 - f)
    return scene(dessin, [(x, "pop", 1.) for x in q if x > 0])


def tourne(s, acc, g):
    l, _ = paires(s)
    q = instants(s, [m for _, m in l])
    q[0] = -9. if s["a"] < .3 else min(q[0], s["a"] + .1)

    def dessin(c, t):
        f, Y = fuite(s, t, .22), g(t)[0] - 270
        k = max([i for i in range(len(l)) if t >= q[i]], default=-1)
        if k < 0:
            return
        u = (t - q[k]) / .42
        e = ressort(u) if k == 0 else 1
        ang = 1 if k == 0 or u >= 1 else math.cos(math.pi * vite(u))  # -1 → 1 : il se retourne
        nom = l[k - 1][0] if k and vite(u) < .5 else l[k][0]
        # Un disque de couleur derrière, qui respire.
        r = 215 * e * (1 + .03 * math.sin(t * 3)) * (1 - f)
        c.drawCircle(540, Y, max(0, r), pinceau(acc, .95 * (1 - f)))
        poser_objet(c, nom, 540, Y - 8, 430 * (.5 + .5 * e) * (1 - .3 * f), math.sin(t * 1.7) * 4, 1 - f, max(.02, abs(ang)))
    return scene(dessin, [(x, "volet" if i else "pop", 1.) for i, x in enumerate(q) if x > 0])


def refus(s, acc, g):
    l, mot = paires(s)
    q = instants(s, [mot or l[0][1]])[0]

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 270, depuis(s, t)
        e, w = ressort(u / .5), t - q
        sec = 22 * math.exp(-w * 6) * math.sin(w * 48) if w > 0 else 0
        k = borne(w / .22)
        poser_objet(c, l[0][0], 540 + sec, Y + (1 - e) * 500, 400 * (1 - .1 * vite(w / .3) if w > 0 else 1), sec * .5, 1 - f)
        if k > 0:
            for i, (a, b) in enumerate((((-170, -170), (170, 170)), ((170, -170), (-170, 170)))):
                k2 = vite((w - i * .12) / .2)
                if k2 > 0:
                    c.drawLine(540 + sec + a[0], Y + a[1], 540 + sec + a[0] + (b[0] - a[0]) * k2, Y + a[1] + (b[1] - a[1]) * k2, pinceau(acc, 1 - f, 34))
    return scene(dessin, [(q, "casse", 1.), (s["a"] + .05, "pop", .7)])


def duel(s, acc, g):
    l, _ = paires(s)
    q = instants(s, [m for _, m in l])

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 270, depuis(s, t)
        ici = 1 if t >= q[1] else 0 if t >= q[0] else None
        v = ressort((t - (q[ici] if ici is not None else 0)) / .45)
        for i in (0, 1):
            e = ressort((u - i * .1) / .5)
            but, av = (430 if i == ici else 230 if ici is not None else 320), (320 if ici != 1 else 430 if i == 0 else 230)
            h = av + (but - av) * v
            x = 540 + (-235 if i == 0 else 235)
            poser_objet(c, l[i][0], x + (1 - e) * (-600 if i == 0 else 600), Y + math.sin(t * 2 + i * 2) * 8, h, (-6 if i == 0 else 6) + 10 * (1 - v) * (i == ici), (1 - f) * (1 if ici in (None, i) else .8))
    return scene(dessin, [(q[0], "pose", .8), (q[1], "choc", 1.)])


def pluie(s, acc, g):
    l, mot = paires(s)
    q = instants(s, [mot])[0] if mot else s["a"]

    def dessin(c, t):
        f = fuite(s, t, .3)
        for i in range(16):
            u = t - q - hasard(i) * 1.1
            if u <= 0:
                continue
            cote = i % 2
            x = 70 + hasard(i + 40) * 170 if cote else 1010 - hasard(i + 40) * 170
            y = -160 + 900 * u + 500 * u * u
            if y < 2000:
                poser_objet(c, l[i % len(l)][0], x, y, 190 + 90 * hasard(i + 9), (hasard(i + 3) - .5) * 60 + u * 90 * (1 if cote else -1), 1 - f)
    return {"zone": "ecran", "devant": dessin, "sons": [(q, "monnaie" if l[0][0] == "or" else "pop", 1.), (q + .5, "pop", .7), (q + 1., "pop", .6)]}


def bat(s, acc, g):
    l, mot = paires(s)
    q = instants(s, [mot or l[0][1]])[0]

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 270, depuis(s, t)
        e = ressort(u / .5)
        w = (t - q) % .86 if t > q else 9
        b = 1 + .16 * math.exp(-w * 9) + .1 * math.exp(-abs(w - .2) * 14)
        for k in range(3):
            r = (t - q - k * .29) % .86 / .86 if t > q + k * .29 else 0
            if r > 0:
                c.drawCircle(540, Y, 150 + 260 * r, pinceau(acc, (1 - r) ** 1.5 * (1 - f), 12 * (1 - r) + 2))
        poser_objet(c, l[0][0], 540, Y, 380 * e * b, math.sin(t * 2) * 3, 1 - f)
    return scene(dessin, [(q, "choc", .8), (q + .86, "choc", .5)])


def pages(s, acc, g):
    q = instants(s, [s["arg"]])[0]
    n = 6

    def dessin(c, t):
        f, Y, u = fuite(s, t, .25), g(t)[0] - 260, depuis(s, t)
        e = ressort(u / .5)
        L, HH = 330, 330
        c.save()
        c.translate(540, Y + (1 - e) * 500)
        c.rotate(-4)
        boite(c, -L / 2 + 10, -HH / 2 + 12, L, HH, 34, "#E9E6E0", 1 - f)
        def page(a, chute):
            c.save()
            if chute > 0:
                c.translate(420 * chute, -260 * chute + 900 * chute * chute)
                c.rotate(75 * chute)
            boite(c, -L / 2, -HH / 2, L, HH, 34, "#FFFFFE", a)
            c.save()
            c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-L / 2, -HH / 2, L, HH), 34, 34), True)
            c.drawRect(skia.Rect.MakeXYWH(-L / 2, -HH / 2, L, 88), pinceau(acc, a))
            c.restore()
            for i in range(12):
                c.drawCircle(-L / 2 + 60 + (i % 4) * 70, -HH / 2 + 145 + i // 4 * 62, 15, pinceau("#D8D4CD", a))
            c.restore()
        k = max(0., (t - q + .1) / .24)
        page(1 - f, 0)
        for i in range(n):
            z = borne((k - i) / 2.6)
            if 0 < z < 1:
                page((1 - f) * (1 - z), z)
        for x in (-80, 80):
            boite(c, x - 11, -HH / 2 - 30, 22, 62, 11, "#3A3D45", 1 - f)
        c.restore()
    return scene(dessin, [(q - .1 + i * .24, "imprime" if i % 2 else "papier", .8) for i in range(0, n, 2)])


def minuteur(s, acc, g):
    q = instants(s, [s["arg"]])[0]

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 270, depuis(s, t)
        e = ressort(u / .5)
        r = 165 * e * (1 - .3 * f)
        k = 1 - .82 * doux((t - q) / max(.8, s["z"] - q))
        c.drawCircle(540, Y, r + 34, pinceau("#0B0D12", .92 * (1 - f)))
        c.drawCircle(540, Y, r, pinceau("#3A3F4A", 1 - f, 26))
        c.drawArc(skia.Rect.MakeXYWH(540 - r, Y - r, 2 * r, 2 * r), -90, 360 * k, False, pinceau(acc, 1 - f, 26))
        a = math.radians(-90 + 360 * k)
        c.drawCircle(540 + r * math.cos(a), Y + r * math.sin(a), 24, pinceau("#FFFFFF", 1 - f))
        for d in (-26, 26):  # pause
            boite(c, 540 + d - 15, Y - 48 * e, 30, 96 * e, 10, "#FFFFFF", 1 - f)
    return scene(dessin, [(s["a"] + .05, "bouton", .9)] + [(q + i * .5, "tic", .7) for i in range(4) if q + i * .5 < s["z"]])


def bascule(s, acc, g):
    q = instants(s, [s["arg"]])[0]

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 270, depuis(s, t)
        e, v = ressort(u / .5), ressort((t - q) / .3)
        L, HH = 420, 210
        c.save()
        c.translate(540, Y)
        c.scale(e * (1 - .3 * f), e * (1 - .3 * f))
        boite(c, -L / 2, -HH / 2, L, HH, HH / 2, acc, (1 - f))
        boite(c, -L / 2, -HH / 2, L, HH, HH / 2, "#4A4E58", (1 - f) * borne(v))
        x = 105 - 210 * v
        c.drawCircle(x, 0, 84, pinceau("#FFFFFF", 1 - f))
        c.restore()
    return scene(dessin, [(q, "bascule", 1.2), (s["a"] + .05, "pop", .6)])


def reseau(s, acc, g):
    l = items(s["arg"])
    q = instants(s, l)
    P = [(0, 0, 74), (-300, -80, 48), (300, -60, 48), (-190, 130, 44), (200, 140, 44), (-400, 90, 34), (400, 90, 34), (0, -170, 40), (0, 190, 38)]

    def bonhomme(c, x, y, r, coul, a):
        c.drawCircle(x, y, r, pinceau(coul, a))
        c.save()
        c.clipPath(skia.Path.Circle(x, y, r), True) if hasattr(skia.Path, "Circle") else c.clipRRect(skia.RRect.MakeOval(skia.Rect.MakeXYWH(x - r, y - r, 2 * r, 2 * r)), True)
        c.drawCircle(x, y - r * .22, r * .34, pinceau("#FFFFFF", a))
        c.drawOval(skia.Rect.MakeXYWH(x - r * .6, y + r * .24, r * 1.2, r * 1.3), pinceau("#FFFFFF", a))
        c.restore()

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 270, depuis(s, t)
        serre = 1 - .22 * ressort((t - q[-1]) / .6) if len(l) > 1 else 1
        for i, (x, y, r) in enumerate(P[1:], 1):
            k = vite((t - q[0] - i * .09) / .3)
            if k > 0:
                c.drawLine(540, Y, 540 + x * k * serre, Y + y * k * serre, pinceau(acc, 1 - f, 9))
        for i, (x, y, r) in enumerate(P):
            e = ressort((u if i == 0 else t - q[0] - i * .09 - .1) / .4)
            if e > 0:
                bonhomme(c, 540 + x * serre, Y + y * serre, r * e, acc if i == 0 else "#2B2F38", 1 - f)
    return scene(dessin, [(q[0], "pop", 1.), (q[0] + .45, "pop", .7)] + ([(q[-1], "glisse", 1.)] if len(l) > 1 else []))


def foule(s, acc, g):
    q = instants(s, [s["arg"]])[0]
    C, R = 11, 5

    def dessin(c, t):
        f, Y, u = fuite(s, t, .25), g(t)[0] - 270, depuis(s, t)
        for i in range(C * R):
            x, y = 540 + (i % C - (C - 1) / 2) * 78, Y + (i // C - (R - 1) / 2) * 78
            e = ressort((u - hasard(i) * .35) / .4)
            on = hasard(i + 77) < .84
            k = ressort((t - q - (i % C) * .035) / .35) if on else 0
            c.drawCircle(x, y, max(0, (17 + 9 * k) * e * (1 - f)), pinceau("#FFFFFF" if k < .5 else acc, 1 - f))
    return scene(dessin, [(q, "remplit", 1.)])


def series(s, acc, g):
    q, tout = instants(s, [s["arg"].strip("* ")])[0], 4 if "*" in s["arg"] else 2

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 250, depuis(s, t)
        for i in range(4):
            e = ressort((u - i * .07) / .45)
            x = 540 + (i - 1.5) * 200
            k = ressort((t - q - i * .3) / .3) if i < tout else 0
            boite(c, x - 84 * e, Y - 84 * e, 168 * e, 168 * e, 44, "#FFFFFF" if k <= 0 else acc, 1 - f)
            if k > 0:
                c.save()
                c.translate(x, Y)
                c.scale(k, k)
                c.drawLine(-38, 4, -10, 32, pinceau("#FFFFFF", 1 - f, 20))
                c.drawLine(-10, 32, 42, -30, pinceau("#FFFFFF", 1 - f, 20))
                c.restore()
            else:
                ecrire(c, str(i + 1), x, Y + 34, 96, "noir", "#14161C", e * (1 - f), ombre=0)
    return scene(dessin, [(q + i * .45, "touche", 1.) for i in range(tout // 2 + 1)])


def monte(s, acc, g):
    q = instants(s, [s["arg"]])[0]

    def dessin(c, t):
        f, Y, u = fuite(s, t, .22), g(t)[0] - 110, depuis(s, t)
        for i in range(6):
            e = ressort((u - i * .05) / .4)
            k = ressort((t - q - i * .06) / .55)
            h = (50 + i * 12) * e + (i + 1) ** 1.7 * 15 * k
            boite(c, 540 + (i - 2.5) * 128 - 50, Y - h, 100, h, 22, acc if i == 5 else "#FFFFFF", 1 - f)
    return scene(dessin, [(q, "monte", .9), (q + .5, "etincelle", 1.)])


def nommes(s):
    """« objet:étiquette=mot,mot » : l'étiquette et les mots qui déclenchent."""
    l = []
    for x in items(s["arg"]):
        g, _, m = x.partition("=")
        o, _, e = g.partition(":")
        l.append((o.strip(), e.strip(), [q.strip() for q in (m or o).split(",")]))
    return l


def cartes(s, acc, g):
    l = nommes(s)
    n = len(l)
    q = instants(s, [m[0] for *_, m in l])
    if s["a"] < .3:
        q = [-9. if x < .5 else x for x in q]
    w = min(300, (1010 - 24 * (n - 1)) / n)
    h = min(w * .92, 270)
    px = min([tenir(e, "sous", 46, w + 16) for _, e, _ in l if e] or [42])

    def dessin(c, t):
        f, Y, u = fuite(s, t, .2), g(t)[0] - 270, depuis(s, t) if s["a"] > .3 else 9.
        ici = max([i for i in range(n) if t > q[i]], key=lambda i: q[i], default=None)
        for i, (o, e, _) in enumerate(l):
            x = 540 + (i - (n - 1) / 2) * (w + 24)
            a = ressort((u - i * .06) / .4)
            r = (t - q[i]) / .36  # elle se retourne
            k = abs(math.cos(math.pi * borne(r))) if 0 < r < 1 else 1.
            z = 1 + (.09 * ressort((t - q[i]) / .4) if i == ici else 0)
            c.save()
            c.translate(x, Y - 30 + (1 - a) * -260 + f * -200)
            c.scale(max(.02, k) * z, z)
            if r > .5:
                boite(c, -w / 2, -h / 2, w, h, 26, "#FFFFFE", 1 - f, .4)
                coller(c, o, 0, 0, w * .98, h * .98, 1 - f)
            else:
                boite(c, -w / 2, -h / 2, w, h, 26, "#17181D", (1 - f) * .94, .4, 4, "#FFFFFE")
                ecrire(c, "?", 0, h * .16, h * .5, "titre", "#FFFFFE", 1 - f, ombre=0)
            c.restore()
            if e and r > .5:
                v = ressort((r - .5) * .36 / .3)
                porter(c, e, x, Y - 30 + h / 2 + 56 + (1 - v) * 24, px, "sous", (1 - f) * borne(v * 2))
                ecrire(c, e, x, Y - 30 + h / 2 + 56 + (1 - v) * 24, px, "sous", BLANC, (1 - f) * borne(v * 2), ombre=0)
    return {**scene(dessin, [(x, "papier" if i % 2 else "pop", 1.) for i, x in enumerate(q) if x > 0]), "h": h + 100}


def photo(s, acc, g):
    l = nommes(s)
    q = instants(s, [m[0] for *_, m in l])
    if s["a"] < .3:
        q[0] = -9.

    def dessin(c, t):
        f, Y = fuite(s, t, .2), g(t)[0] - 270
        ici = max([i for i in range(len(l)) if t > q[i]], key=lambda i: q[i], default=None)
        if ici is None:
            return
        o, e, _ = l[ici]
        v = ressort((t - q[ici]) / .42)
        c.save()
        c.translate(540, Y + (1 - v) * 240 + f * 300)
        c.rotate((-3 if ici % 2 else 3) + (1 - v) * 14)
        c.scale(.75 + .25 * v, .75 + .25 * v)
        boite(c, -270, -205, 540, 410, 34, "#FFFFFE", 1 - f, .4)
        coller(c, o, 0, -40 if e else 0, 500, 340 if e else 390, 1 - f)
        if e:
            ecrire(c, e, 0, 172, tenir(e, "sous", 58, 480), "sous", "#111015", 1 - f, ombre=0)
        c.restore()
    return scene(dessin, [(x, "pop", 1.) for x in q if x > 0])


def plateaux(s, acc, g):
    """Une balance : elle penche du côté dont il parle, et reste droite avant."""
    l = nommes(s)[:2]
    bascules = sorted((x, i) for i, (_, _, m) in enumerate(l) for x in instants(s, m))
    def angle(t):
        a = 0.
        for x, i in bascules:
            if t > x:
                u = t - x
                a += ((13 if i else -13) - a) * (1 - math.exp(-u * 7) * math.cos(u * 11))
        return a

    def dessin(c, t):
        f, Y, u = fuite(s, t, .2), g(t)[0] - 270, depuis(s, t) if s["a"] > .3 else 9.
        e = ressort(u / .5)
        r = math.radians(angle(t))
        ici = next((i for x, i in reversed(bascules) if t > x), None)
        c.saveLayerAlpha(None, int(255 * (1 - f)))
        c.translate(540, Y + (1 - e) * -300)
        for coul, tr, dy in (("#05070C", 26, 6), ("#FFFFFE", 14, 0)):
            p = pinceau(coul, .35 if dy else 1, tr)
            p.setStrokeCap(skia.Paint.kRound_Cap)
            c.drawLine(0, -170 + dy, 0, 205 + dy, p)
            c.drawLine(-95, 205 + dy, 95, 205 + dy, p)
            c.drawLine(-300 * math.cos(r), -170 - 300 * math.sin(r) + dy, 300 * math.cos(r), -170 + 300 * math.sin(r) + dy, p)
        c.drawCircle(0, -170, 24, pinceau(acc))
        for i, (o, nom, _) in enumerate(l):
            k = 1 if i else -1
            x, y = k * 300 * math.cos(r), -170 + k * 300 * math.sin(r)
            for d in (-120, 120):
                c.drawLine(x, y, x + d, y + 190, pinceau("#FFFFFE", 1, 6))
            z = 1.12 if i == ici else .92
            coller(c, o, x, y + 118, 250 * z, 200 * z)
            boite(c, x - 195, y + 200, 390, 98, 20, "#FFFFFE" if i != ici else acc, 1, .35)
            ecrire(c, nom, x, y + 268, tenir(nom, "sous", 66, 350), "sous", "#111015", 1, ombre=0)
        c.restore()
    return scene(dessin, [(x, "bascule", 1.) for x, _ in bascules])


FORMATS = {f.__name__: f for f in (lancer, tourne, refus, duel, pluie, bat, pages, minuteur, bascule, reseau, foule, series, monte, cartes, photo, plateaux)}
