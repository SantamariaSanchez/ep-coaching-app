"""Les tableaux : de vraies scènes dessinées, qui bougent, SANS UN MOT (31/12/2026).

Emmanuel : « dissocie les sous-titres dynamiques des motion design et des transitions, tu dois pas être trop verbeux, sinon ça fait des répétitions nulles, arrête les cards blanches ».
Donc : les mots vont dans les sous-titres, le tableau montre. Ce qu'on y voit fait ce que dit la phrase ; on comprend encore le son coupé.

    @tableau jours > assiette > friction : dans, friction     les scènes s'enchaînent dans la même page, à ces mots-là (1 mot par changement)
    @tableau assiette~flou : choix, protéines, calories, flou  « ~flou » : une vitre dépolie se pose carreau par carreau au dernier mot
    @tableau plein bandes : traquer, peser, séance             « plein » : tout l'écran, le sous-titre continue en bas
    @tableau buste donnees : solide                            « buste » : posé sur son image, sans page

À 0 s, la 1re scène porte le titre : c'est le seul texte permis.
Une scène = une fonction (c, u, E, A) : u, le temps depuis qu'elle est là ; E, les instants de ses mots, comptés pareil ; A, tout le reste (titre, couleur, temps qui reste). Elle dessine dans 1080 x 800.
"""
import functools
import math

import cv2
import numpy as np
import skia

from marque import *  # noqa: F403
from outils import *  # noqa: F403
from perso import *  # noqa: F403
from scenes import fuite, instants
from scenes_identite import souple
from scenes_marque import HP, decouper, lignes_relief

SOIR, BRAISE, VIN, SABLE = "#2A0E13", "#D8616C", "#571523", "#F2D9CF"
NET = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)


def ovale(c, x, y, rx, ry, coul, a=1.):
    c.drawOval(skia.Rect.MakeLTRB(x - rx, y - ry, x + rx, y + ry), pinceau(coul, a))


def pave(c, x, y, l, h, r, coul, a=1.):
    c.drawRoundRect(skia.Rect.MakeXYWH(x, y, l, h), r, r, pinceau(coul, a))


def tache(pts):
    """Une forme molle qui passe par ces points."""
    p, n = skia.Path(), len(pts)
    p.moveTo(*pts[0])
    for i in range(n):
        a, b, d, e = (pts[(i + k) % n] for k in (-1, 0, 1, 2))
        p.cubicTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, *d)
    p.close()
    return p


def sol(c, y, coul):
    c.drawRect(skia.Rect.MakeLTRB(0, y, W, HP + 40), pinceau(coul))


def tombe(u, d=.34):
    """Une chose qui tombe : 0 en l'air, 1 posée. Elle accélère, puis s'écrase d'un cheveu."""
    return borne(u / d) ** 2.2


# la salle, jour et nuit -------------------------------------------
def jours(c, u, E, A):
    """Les jours passent, elle continue, rien ne change."""
    P = 1.5
    q = .5 + .5 * math.cos(2 * math.pi * u / P)      # 1 : midi, 0 : minuit
    j = doux(borne((q - .2) / .6))
    c.drawColor(teinte(melanger("#3A1520", BRAISE, j)))
    x = 800
    # le soleil et la lune se suivent sur le même grand cercle, derrière elle
    for k, coul in ((0, "#FFD9A8"), (.5, FACE)):
        a = 2 * math.pi * (u / P + k)
        X, Y = x - 430 * math.sin(a), 640 - 470 * math.cos(a)
        c.drawCircle(X, Y, 118, pinceau(coul))
        if k:
            c.drawCircle(X + 46, Y - 26, 104, pinceau(melanger("#3A1520", BRAISE, j)))
    sol(c, 726, melanger("#1C080C", "#B4434F", j))
    v = math.sin(2 * math.pi * u / P)
    k = .5 - .5 * math.cos(2 * math.pi * u / P)
    ovale(c, x + 14, 742, 150, 12, "#000000", .28)
    fille(c, x, 742, 610, k, squat, (0, -5 * v), .0)
    titre(c, u, A, 56, 560)


def titre(c, u, A, x, maxi):
    if not A.get("titre"):
        return
    a, fort, b = A["titre"]
    f = borne((u - A["jusque"]) / .2)
    if f >= 1:
        return
    y = 176.
    for l in couper(a, "titre", 92, maxi):
        ecrire(c, l, x - 40 * f, y, 92, "titre", FACE, 1 - f, "g", ombre=.25)
        y += 98
    l, px = lignes_relief(fort + (" " + b if b else ""), 168, maxi)
    y += px * .72
    for i, m in enumerate(l):
        poser(c, m, x, y + i * px * .9, px, u + .14 - .1 * i, f)


def poser(c, m, x, y, px, u, f):
    relief(c, m, x, y, px, sort(u) * (1 - borne(f * 2.4)), 1 - f, "g")


# l'assiette ----------------------------------------------------------
@functools.lru_cache(None)
def grains(n=150, r=104, seme=3):
    g = np.random.default_rng(seme)
    a, d = g.uniform(0, 2 * math.pi, n), r * np.sqrt(g.uniform(0, 1, n))
    return [(float(d[i] * math.cos(a[i])), float(d[i] * .8 * math.sin(a[i])), float(g.uniform(0, 180)), float(g.uniform(0, 1))) for i in range(n)]


def riz(c):
    ovale(c, 6, 10, 122, 98, "#000000", .16)
    c.drawPath(tache([(-116, 6), (-86, -66), (-8, -92), (78, -70), (118, -4), (90, 66), (10, 90), (-80, 68)]), pinceau("#EBD9BC"))
    for x, y, r, k in grains():
        c.save()
        c.translate(x, y)
        c.rotate(r)
        ovale(c, 0, 0, 12, 5, melanger("#FFF8EA", "#E4CFAE", k * .7))
        c.restore()


def poulet(c):
    """La portion de protéines : un blanc de poulet grillé."""
    p = tache([(-128, 14), (-96, -56), (-10, -78), (84, -58), (136, -8), (110, 46), (34, 62), (-58, 66)])
    c.drawPath(p, pinceau("#E3A566"))
    c.save()
    c.clipPath(p, True)
    q = tache([(-140, 40), (-60, 34), (40, 34), (150, 6), (130, 90), (-60, 100)])
    c.drawPath(q, pinceau("#C98747"))
    for i in range(6):
        c.save()
        c.translate(-104 + i * 44, -8 + 3 * i)
        c.rotate(24)
        pave(c, -7, -54, 14, 108, 7, "#7A4422", .9)
        c.restore()
    c.restore()
    c.drawPath(chemin("M-92 -46 C -50 -68 20 -72 74 -54"), pinceau("#F6CB95", .9, 9))


def brocoli(c):
    for x, y, r, z in ((-52, 14, -24, 1.), (44, -16, 18, 1.1), (18, 62, 4, .86)):
        c.save()
        c.translate(x, y)
        c.rotate(r)
        c.scale(z, z)
        c.drawPath(chemin("M-13 10 L-9 56 C-6 62 6 62 9 56 L13 10 Z"), pinceau("#A9C97E"))
        for a, b, k, coul in ((-30, 4, 24, "#3F7A45"), (30, 4, 24, "#3F7A45"), (0, 8, 26, "#3F7A45"), (-20, -18, 25, "#559A55"), (18, -20, 26, "#559A55"), (0, -34, 23, "#6FB565"), (-2, -8, 22, "#6FB565")):
            c.drawCircle(a, b, k, pinceau(coul))
        for a, b in ((-24, -22), (14, -26), (-4, -40), (4, -10), (-34, 0), (32, -2)):
            c.drawCircle(a, b, 6, pinceau("#8ACB7C", .9))
        c.restore()


def tomates(c):
    for x, y, r in ((-40, 6, 34), (30, -20, 31), (24, 42, 32)):
        c.drawCircle(x, y, r, pinceau("#D93B3B"))
        c.drawCircle(x, y, r * .8, pinceau("#F0675C"))
        for i in range(3):
            c.save()
            c.translate(x, y)
            c.rotate(i * 120 + x)
            ovale(c, 0, -r * .42, r * .2, r * .28, "#FFC38A")
            c.restore()


METS = ((riz, -98, -104, 1.), (brocoli, 122, -92, 1.02), (tomates, 128, 92, .98), (poulet, -72, 112, 1.06))


def assiette(c, u, E, A):
    """Le vide, puis les aliments qui se posent (E0), les protéines qui sortent (E1), les calories qui font le tour, à peu près (E2)."""
    c.drawColor(teinte(SOIR))
    E = [min(E[0], 99.) if E and E[0] < 90 else .3] + list(E[1:]) + [99.] * 3
    x, y, R = 540, 402, 300
    # le set de table, tissé
    pave(c, 90, 40, 900, 724, 40, "#3B141B")
    for i in range(12):
        c.drawLine(90, 100 + i * 54, 990, 100 + i * 54, pinceau("#4A1B24", 1., 3))
    for s in (-1, 1):  # les couverts
        X = x + s * 402
        c.drawPath(chemin(f"M{X - 7} 210 L{X + 7} 210 L{X + 10} 640 C{X + 10} 656 {X - 10} 656 {X - 10} 640 Z"), pinceau("#CDBFBC"))
        if s < 0:
            for i in range(4):
                pave(c, X - 25 + i * 14, 120, 8, 84, 4, "#CDBFBC")
            pave(c, X - 25, 180, 50, 42, 18, "#CDBFBC")
        else:
            c.drawPath(chemin(f"M{X - 10} 118 C{X + 30} 130 {X + 30} 270 {X + 8} 330 L{X - 10} 330 Z"), pinceau("#DDD1CE"))
    # à peu près : le tour se remplit et hésite
    v = u - E[2]
    if v > 0:
        r = R + 34
        b = skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r)
        k = .68 * souple(v, .9, .42)[0] + .025 * math.sin(v * 5.2) * borne(v)
        o = pinceau("#5A2430", borne(v * 6), 26)
        c.drawOval(b, o)
        o = pinceau(VIF, 1., 26)
        o.setStrokeCap(skia.Paint.kRound_Cap)
        c.drawArc(b, -90, 360 * k, False, o)
        a = math.radians(-90 + 360 * k)
        c.drawCircle(x + r * math.cos(a), y + r * math.sin(a), 23, pinceau(FACE))
    ovale(c, x + 14, y + 20, R, R, "#000000", .34)
    c.drawCircle(x, y, R, pinceau(FACE))
    c.drawCircle(x, y, R - 6, pinceau("#E8D8D7", 1., 5))
    c.drawCircle(x, y, R * .77, pinceau("#EBDCDB"))
    c.drawCircle(x, y, R * .755, pinceau("#FBF3F2"))
    p = borne((u - E[1]) / .25)
    for i, (f, dx, dy, z) in enumerate(METS):
        w = u - E[0] - i * .16
        if w <= 0:
            continue
        if f is poulet and p > 0:  # tout s'éteint, sauf elle
            c.drawCircle(x, y, R, pinceau(SOIR, .62 * p))
        k = tombe(w, .26)
        s_ = 1 + (1 - k) * .9 - .07 * math.exp(-max(0, w - .26) * 16) * (w > .26)
        c.save()
        c.translate(x + dx * (1 - .5 * p * (f is poulet)), y + dy - (1 - k) * 60 - 92 * doux(p) * (f is poulet) * .9)
        if f is poulet:
            s_ *= 1 + .5 * souple(u - E[1], 2., .55)[0] if p else 1
        c.scale(z * s_, z * s_)
        c.saveLayerAlpha(None, int(255 * borne(w * 9)))
        if f is poulet and p > 0:
            k_ = sort(u - E[1])
            for d in range(12, 0, -1):  # sa tranche, celle du logo
                c.save()
                c.translate(d * 1.5 * k_, d * 1.5 * k_)
                c.drawPath(tache([(-128, 14), (-96, -56), (-10, -78), (84, -58), (136, -8), (110, 46), (34, 62), (-58, 66)]), pinceau(ROSE_BAS if d > 6 else ROSE))
                c.restore()
        f(c)
        c.restore()
        c.restore()


# elle pousse --------------------------------------------------------
def friction(c, u, E, A):
    """Elle pousse un énorme bloc : il avance par à-coups. Dessous, la scène d'avant s'en va avec lui."""
    n = u / .62
    i, f = int(n), n % 1
    av = (i + doux(borne(f / .55))) * 128 * 1.0      # il avance, il cale, il avance
    x = min(210 + av, 900.)
    c.save()
    c.clipRect(skia.Rect.MakeLTRB(0, -60, x + 8, HP + 60))
    c.drawColor(teinte(ROSE))
    c.drawPath(chemin(f"M-10 -60 L{x + 10} -60 L{x + 10} 40 L-10 150 Z"), pinceau("#F6C2C7"))
    sol(c, 706, ROSE_BAS)
    for k in range(int(av // 74) + 1):  # la trace laissée au sol
        pave(c, x - 60 - k * 74, 716, 46, 7, 3, "#A84C59", max(0, .9 - k * .12))
    ovale(c, x - 190, 722, 210, 12, "#000000", .2)
    tremble = 3 * math.sin(u * 60) * (f < .5)
    fille(c, x - 158 + tremble, 722, 640, n * .8, pousse, (-3, 1))
    c.restore()
    # le bloc : la tranche du mur, en relief
    b = skia.Path()
    b.addRect(skia.Rect.MakeXYWH(x, -80, 62, 786))
    bloc(c, b, 26, 1., 1., FACE)
    if f < .5:
        for k in range(5):  # la poussière au pied
            q = (f * 2 + k * .2) % 1
            c.drawCircle(x + 70 + q * 90 + k * 8, 704 - q * (22 + 11 * k), 9 * (1 - q), pinceau(SABLE, .8 * (1 - q)))


# les 3 corvées -----------------------------------------------------
def telephone(c, u):
    """La liste qu'on remplit, encore et encore."""
    c.drawColor(teinte(VIN))
    im = image("ecran-repas")
    L = 430
    H_ = im.height() * L / im.width()
    c.save()
    c.translate(540, 320)
    c.rotate(-7)
    r = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-L / 2 - 14, -280, L + 28, 900), 62, 62)
    p = skia.Path()
    p.addRRect(r)
    bloc(c, p, 30, 1., 1., NUIT)
    c.save()
    c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-L / 2, -266, L, 872), 50, 50), True)
    n = u / .42
    dy = (int(n) + doux(borne((n % 1) / .5))) * 92 % max(1., H_ - 700)
    c.drawImageRect(im, skia.Rect.MakeXYWH(-L / 2, -266 - dy, L, H_), NET)
    c.restore()
    c.restore()


def balance_(c, u):
    """Le poulet tombe sur le plateau, l'aiguille s'affole puis se pose."""
    c.drawColor(teinte(ROSE))
    sol(c, 560, ROSE_BAS)
    w = max(0., u - .3)
    e = souple(w, 1.7, .22)[0] if w else 0.
    ecr = 16 * min(1.2, e)
    x = 540
    c.drawPath(chemin(f"M{x - 190} 590 L{x - 150} 250 L{x + 150} 250 L{x + 190} 590 Z"), pinceau(FACE))
    c.drawPath(chemin(f"M{x + 60} 590 L{x + 60} 250 L{x + 150} 250 L{x + 190} 590 Z"), pinceau("#EBD8D8"))
    pave(c, x - 205, 580, 410, 26, 13, "#A84C59")
    c.drawCircle(x, 420, 118, pinceau(NUIT))
    c.drawCircle(x, 420, 104, pinceau("#FFFFFF"))
    for i in range(25):
        a = math.radians(-225 + i * 11.25)
        g = i % 4 == 0
        c.drawLine(x + 94 * math.cos(a), 420 + 94 * math.sin(a), x + (72 if g else 82) * math.cos(a), 420 + (72 if g else 82) * math.sin(a), pinceau(NUIT, 1., 5 if g else 2.5))
    a = math.radians(-225 + 148 * e)
    o = pinceau(VIF, 1., 9)
    o.setStrokeCap(skia.Paint.kRound_Cap)
    c.drawLine(x - 22 * math.cos(a), 420 - 22 * math.sin(a), x + 82 * math.cos(a), 420 + 82 * math.sin(a), o)
    c.drawCircle(x, 420, 13, pinceau(NUIT))
    pave(c, x - 26, 206 + ecr, 52, 60, 6, "#C9B6B6")
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - 230, 178 + ecr, 460, 34), 17, 17))
    bloc(c, p, 13, 1., 1., "#FFFFFF")
    c.save()
    c.translate(x + 4, 128 + ecr - (1 - tombe(u, .3)) * 420)
    c.rotate(-7 * (1 - tombe(u, .3)))
    c.scale(1.12, 1 - .12 * math.exp(-w * 14) * (w > 0))
    poulet(c)
    c.restore()


def banc(c, x, y, z):
    c.save()
    c.translate(x, y)
    c.scale(z / 100, z / 100)
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-46, -23, 28, 8), 3, 3))
    pave(c, -42, -16, 4, 16, 1, "#5C5054")
    pave(c, -26, -16, 4, 16, 1, "#5C5054")
    c.drawPath(p, pinceau(NUIT))
    c.restore()


def effort(c, u, P=1.6):
    """Hip thrust, propre : elle monte vite, tient, redescend lentement."""
    c.drawColor(teinte("#3A1520"))
    c.drawCircle(560, 330, 330, pinceau("#571F2C"))
    sol(c, 556, "#1C080C")
    f = (u / P) % 1
    k = doux(f / .3) if f < .3 else 1. if f < .55 else 1 - doux((f - .55) / .45)
    banc(c, 560, 576, 700)
    ovale(c, 560, 580, 300, 12, "#000000", .3)
    fille(c, 560, 574, 700, k, pont, (0, 0), 1.)


def bandes(c, u, E, A):
    """Tout l'écran : 1 bande, puis 2, puis 3. Chacune pousse les autres."""
    T = [0.] + [x for x in E[1:]]
    fin = 1430
    c.drawColor(teinte(NUIT))
    n = [1.] + [vite((u - t) / .34) for t in T[1:]]
    h = fin / sum(n)
    y = 0.
    for i, f in enumerate((telephone, balance_, effort)[: len(T)]):
        g = h * n[i]
        if g > 1:
            c.save()
            c.clipRect(skia.Rect.MakeXYWH(0, y, W, g))
            z = max(1., g / 640) if g > 640 else 1.
            c.translate(W / 2, y + g / 2)
            c.scale(z, z)
            c.translate(-W / 2, -(320 if i != 1 else 322))
            f(c, u - (T[i] if i else 0))
            c.restore()
            if i:
                c.drawRect(skia.Rect.MakeXYWH(0, y - 5, W, 10), pinceau(NUIT))
        y += g


# la séance ----------------------------------------------------------
def poulie(c, x, y, z, k):
    """La machine à tirage, de côté : le bloc de poids monte quand la barre descend."""
    c.save()
    c.translate(x, y)
    c.scale(z / 100, z / 100)
    pave(c, 27, -104, 5, 104, 1, "#2A1216")
    pave(c, 2, -106, 30, 5, 1, "#2A1216")
    pave(c, 21, -2, 17, 3, 1, "#2A1216")
    h = 20 * k
    for i in range(7):
        pave(c, 22, -8 - i * 5 - (h if i > 2 else 0), 15, 4.2, 1, VIF if i == 3 else "#8E8286")
    pave(c, -17, -13, 16, 4, 1.5, NUIT)
    pave(c, -11, -10, 4, 10, 1, "#5C5054")
    c.restore()


def seance(c, u, E, A):
    """3 exercises précis, au même rythme (E0), puis les séries se cochent (E1)."""
    P = 1.5
    k0 = (u / P) % 1
    k = doux(k0 / .36) if k0 < .36 else 1. if k0 < .5 else 1 - doux((k0 - .5) / .5)
    v = math.sin(2 * math.pi * k0)
    for i, (coul, bas) in enumerate(((BRAISE, "#A83F4C"), ("#3A1520", "#1C080C"), (ROSE, ROSE_BAS))):
        w = vite((u - .1 - i * .17) / .42)
        c.save()
        c.translate(0, (1 - w) * (HP + 40) * (1 if i % 2 else -1))
        c.clipRect(skia.Rect.MakeXYWH(i * 360, -40, 360, HP + 80))
        c.drawColor(teinte(coul))
        c.translate(i * 360 + 180, 0)
        c.drawRect(skia.Rect.MakeLTRB(-180, 640, 180, HP + 40), pinceau(bas))
        if i == 0:
            fille(c, 8, 656, 520, k, squat, (0, -4 * v), 1.)
        elif i == 1:
            z = 5.
            poulie(c, -14, 656, 500, k)
            m = tirage(k)["m"]
            c.drawLine(-44 + m[0] * z, 656 + m[1] * z, -14 + 5 * z, 656 - 102 * z, pinceau("#BFB2B4", 1., 4))
            fille(c, -44, 656, 500, k, tirage, (0, 2 * v), 1.)
        else:
            banc(c, 22, 656, 370)
            fille(c, 22, 656, 370, k, pont, (0, 0), 1.)
        # les séries
        for j in range(4):
            t = u - (E[1] if len(E) > 1 else 99.) - j * .2 - i * .07
            X, Y = -102 + j * 68, 728
            c.drawCircle(X, Y, 23, pinceau(FACE if i != 2 else "#FFFFFF", .32))
            if t > 0:
                p = skia.Path()
                p.addCircle(0, 0, 23 * min(1.12, .4 + .6 * souple(t, 2.6, .5)[0]))
                c.save()
                c.translate(X, Y)
                bloc(c, p, 9, sort(t), 1., FACE)
                c.restore()
        c.restore()


# prévu d'avance -----------------------------------------------------
def dominos(c, u, E, A):
    """Posés 1 par 1 en amont (E0), puis 1 seule poussée et tout s'enchaîne (E1)."""
    c.drawImage(platre(), 0, -60)  # le vrai mur du logo
    sol(c, 640, "#7E766C")
    c.drawRect(skia.Rect.MakeLTRB(0, 636, W, 646), pinceau("#6A6259"))
    n, H_, e, g = 8, 300, 50, 108
    x0 = 118
    pousse_ = (E[1] if len(E) > 1 else 99.)
    d = .19
    ovale(c, 540, 652, 500, 12, "#000000", .18)
    for i in range(n - 1, -1, -1):
        w = u - i * .2
        if w <= 0:
            continue
        t = u - pousse_ - i * d
        lim = math.degrees(math.asin(borne((g - e * .5) / H_))) + 2.5 * (n - 1 - i)
        lim = 90. if i == n - 1 else min(lim, 62)
        a = 0.
        if t > 0:  # il bascule lentement puis part, et s'arrête sur le suivant
            a = lim * borne((t / (.46 if i < n - 1 else .5))) ** 2.3
        k = tombe(w, .24)
        c.save()
        c.translate(x0 + i * g + e, 640 - (1 - k) * 420)
        c.rotate(a)
        c.scale(1, 1 - .05 * math.exp(-max(0, w - .24) * 18) * (w > .24))
        p = skia.Path()
        p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-e, -H_, e, H_), 9, 9))
        bloc(c, p, 16, 1., 1., FACE)
        c.restore()
    # sa main ? non : un petit coup sec, une bille qui arrive
    b = u - pousse_ + .34
    if 0 < b:
        X = -60 + borne(b / .34) * (x0 + 26) - 60 * doux((b - .34) / .5) * (b > .34)
        c.drawCircle(X, 640 - 210, 34, pinceau(NUIT))
        c.drawCircle(X - 9, 640 - 221, 8, pinceau("#5C4448"))
        c.drawLine(X, 640 - 244, X * .6 + 20, -80, pinceau(NUIT, 1., 5))


# la route ----------------------------------------------------------
def route(c, u, E, A):
    """Elle avance, et chaque dalle se pose juste avant son pas. Le programme (E1) puis la diète (E2) attendent sur le chemin, qui monte."""
    c.drawColor(teinte("#FBE6DA"))
    v = 1.55                      # pas par seconde
    pas = u * v
    L = 236.                      # 1 dalle = 1 pas
    mx = pas * L * .5 * 2 * .5
    monde = mx - 0.
    c.drawCircle(820 - monde * .05, 250, 170, pinceau("#FFC98F"))
    for k, (coul, y, z, par) in enumerate((("#F0A6AE", 470, 130, .16), ("#D8616C", 560, 90, .32))):  # les collines, plus lentes au loin
        p = skia.Path()
        p.moveTo(-20, HP + 40)
        for X in range(-20, W + 60, 20):
            q = (X + monde * par) / 210
            p.lineTo(X, y + z * .5 * math.sin(q) + z * .3 * math.sin(q * 2.1 + k))
        p.lineTo(W + 60, HP + 40)
        p.close()
        c.drawPath(p, pinceau(coul))
    X0 = 360
    haut_ = lambda i: 690 - 26 * max(0, i - 1)       # chaque dalle est un peu plus haute
    ici = monde / (L * .5) / 1.
    ici = monde / 118.
    y_ = lambda s: 690 - 13. * max(0., s - 1)
    cam = y_(ici) - 690
    c.save()
    c.translate(0, -cam)
    for i in range(int(ici) - 5, int(ici) + 9):
        w = (ici + 3.4 - i) / (v)
        if w <= 0 and i > 2:
            continue
        k = 1. if i <= 2 else tombe(w, .34)
        x, y = X0 + i * 118 - monde, y_(i + .5)
        c.save()
        c.translate(x, y + (1 - k) * 260)
        c.rotate((1 - k) * (18 if i % 2 else -14))
        p = skia.Path()
        p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(3, 0, 112, 46), 8, 8))
        bloc(c, p, 20, 1., 1., FACE)
        c.restore()
    for q, quoi in ((E[1] if len(E) > 1 else 99., "barre"), (E[2] if len(E) > 2 else 99., "plat")):
        i = q * v * L * .5 / 118. + 3.1  # là où elle sera un peu après le mot
        x, y = X0 + i * 118 - monde, y_(i)
        s_ = souple(u - q, 2.1, .5)[0] if u > q else 0.
        if s_ and -200 < x < W + 200:
            c.save()
            c.translate(x, y - 8)
            c.scale(s_, s_)
            if quoi == "barre":
                pave(c, -8, -190, 16, 190, 4, NUIT)
                pave(c, -44, -14, 88, 14, 5, NUIT)
                disque(c, 0, -190, 78, 1.)
            else:
                pave(c, -8, -170, 16, 170, 4, NUIT)
                pave(c, -44, -14, 88, 14, 5, NUIT)
                c.translate(0, -230)
                c.scale(.3, .3)
                c.drawCircle(10, 14, 300, pinceau("#000000", .25))
                c.drawCircle(0, 0, 300, pinceau(FACE))
                c.drawCircle(0, 0, 228, pinceau("#EBDCDB"))
                for f, dx, dy, z in METS:
                    c.save()
                    c.translate(dx, dy)
                    f(c)
                    c.restore()
            c.restore()
    fille(c, X0, y_(ici), 470, pas, marche, (-2 + 1.5 * math.sin(pas * math.pi * 2), 0))
    c.restore()


# ses données -------------------------------------------------------
@functools.lru_cache(None)
def points():
    g = np.random.default_rng(11)
    return g.uniform(0, 1, (22, 6))


def donnees(c, u, E, A):
    """Des points partout, au hasard ; au mot « solide », ils s'alignent et montent."""
    k0 = E[0] if E else 99.
    P = points()
    n = len(P)
    l = []
    for i, q in enumerate(P):
        bx, by = 90 + 900 * q[0], 1080 + 470 * q[1]
        bx += 46 * math.sin(u * (1.2 + 2 * q[2]) + 6 * q[3])
        by += 40 * math.cos(u * (1.1 + 2 * q[4]) + 6 * q[5])
        k = souple(u - k0 - i * .016, 1.7, .7)[0] if u > k0 + i * .016 else 0.
        s = i / (n - 1)
        fx, fy = 120 + 840 * s, 1500 - 400 * (s ** 1.25) - 10 * math.sin(s * 9)
        l.append((bx + (fx - bx) * k, by + (fy - by) * k, k))
    a = borne(u / .2) * (1 - A["part"])
    m = borne((u - k0 - .42) / .4)
    if m > 0:
        p = skia.Path()
        p.moveTo(l[0][0], l[0][1])
        f = max(2, int(m * n + .5))
        for x, y, _ in l[1:f]:
            p.lineTo(x, y)
        for d in range(9, 0, -1):
            q = skia.Path(p)
            q.offset(d * 1.4, d * 1.4)
            c.drawPath(q, pinceau(ROSE_BAS if d > 4 else ROSE, a, 15))
        c.drawPath(p, pinceau(FACE, a, 15))
    for i, (x, y, k) in enumerate(l):
        z = vite((u - i * .012) / .22)
        c.drawCircle(x, y, (8 + 8 * P[i][2] * (1 - k) + (2 if i < n - 1 else 16) * k) * z, pinceau(VIF if i % 4 == 0 or k > .5 else FACE, a))


# son commentaire ---------------------------------------------------
def commentaire(c, u, E, A):
    """Le seul mot écrit : celui qu'elle doit taper."""
    x = A["mot"] or "audit"
    d, a = E[0] if E else .3, 1 - A["part"]
    e = souple(u, 2., .66)[0]
    c.save()
    c.translate(540, 1230 + (1 - e) * 500 + 700 * A["part"] ** 2)
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-400, -92, 800, 184), 92, 92))
    bloc(c, p, 24, 1., 1., NUIT)
    n = int(borne((u - d) / .42) * len(x) + .01)
    px = 128
    if n:
        lettre(c, x[:n], -318, 38, px, 1., 1., "g") if n == len(x) and False else relief(c, x[:n], -318, 38, px, sort(u - d - .3), 1., "g")
    if u * 2 % 1 < .6 and u < d + .8:
        X = -318 + (large(x[:n], "logo", px) + 16 if n else 0)
        c.drawLine(X, -46, X, 46, pinceau(FACE, 1., 5))
    b = u - d - .72
    z = 1 - .14 * math.sin(math.pi * borne(b / .24))
    c.save()
    c.translate(306, 0)
    c.scale(z, z)
    c.drawCircle(0, 0, 64, pinceau(VIF if b > 0 else "#4A3A3D"))
    o = pinceau(FACE, 1., 10)
    o.setStrokeCap(skia.Paint.kRound_Cap)
    o.setStrokeJoin(skia.Paint.kRound_Join)
    c.translate(0, -90 * vite((b - .2) / .3) if b > .2 else 0)
    c.drawPath(chemin("M0 26 V-26 M-22 -6 L0 -28 L22 -6"), o)
    c.restore()
    c.restore()


# pas au hasard -----------------------------------------------------
def cible(c, u, E, A):
    """Chaque fléchette se plante au centre. Ce n'est pas de la chance."""
    a = A["part"]
    e = souple(u, 1.9, .6)[0]
    der = max([t for t in E if t <= u], default=-9)
    choc = math.exp(-(u - der) * 22) * math.sin((u - der) * 70) * 7
    c.save()
    c.translate(540 + choc, 1318 + (1 - e) * 760 + 800 * a * a)
    c.rotate((1 - e) * -40)
    p = skia.Path()
    p.addCircle(0, 0, 236)
    bloc(c, p, 34, 1., 1., FACE)
    for r, coul in ((196, VIF), (150, FACE), (104, VIF), (56, FACE), (26, NUIT)):
        c.drawCircle(0, 0, r, pinceau(coul))
    for i, t in enumerate(E[:5]):
        w = u - t + .1
        if w <= 0:
            continue
        k = borne(w / .1)
        x, y = ((-6, 4), (13, -12), (-15, -14), (10, 16), (0, -2))[i]
        z = 1 + 2.2 * (1 - k)
        r = 6 * math.exp(-max(0, w - .1) * 9) * math.sin(w * 60)
        c.save()
        c.translate(x + 420 * (1 - k), y - 520 * (1 - k))
        c.rotate(34 + (-14, 6, -4, 12, 0)[i] + r)
        c.scale(z, z)
        c.drawLine(0, 0, 0, -64, pinceau("#B9ADB0", 1., 5))
        pave(c, -8, -150, 16, 92, 6, NUIT)
        c.drawLine(0, -146, 0, -206, pinceau("#5C4A4E", 1., 6))
        for m in (-1, 1):
            c.drawPath(chemin(f"M0 -176 L{m * 34} -204 L{m * 34} -262 L0 -232 Z"), pinceau(ROSE if m < 0 else ROSE_BAS))
        c.restore()
    c.restore()


# ses réponses ------------------------------------------------------
def reponses(c, u, E, A):
    """3 médaillons qui sortent du mur, chacun avec sa petite scène qui vit : l'assiette, la séance, le chemin."""
    a = A["part"]
    for i, (x, f) in enumerate(((196, assiette), (540, elle), (884, route))):
        w = u - (E[i] if i < len(E) else i * .3)
        if w <= 0:
            continue
        e = souple(w, 2., .55)[0]
        r = 158 * e * (1 - a)
        if r < 2:
            continue
        c.save()
        c.translate(x, 1250 + (24 if i == 1 else 0))
        p = skia.Path()
        p.addCircle(0, 0, r + 9)
        bloc(c, p, 24, sort(w), 1., FACE)
        q = skia.Path()
        q.addCircle(0, 0, r)
        c.clipPath(q, True)
        z = r / 158 * (.5 if i == 0 else .43)
        c.scale(z, z)
        c.translate(-(540 if i < 2 else 420), -(402 if i == 0 else 400 if i == 1 else 440))
        f(c, w, [.1] if i == 0 else [], {"titre": None, "jusque": 0, "mot": "", "part": 0.})
        c.restore()


# maison ou salle ---------------------------------------------------
def chambre(c, x, y, l, h, nuit=0.):
    """Sa chambre, vue de côté : le lit, la fenêtre, la lampe. y : le sol."""
    c.save()
    c.clipRect(skia.Rect.MakeXYWH(x, y - h, l, h + 60))
    c.drawRect(skia.Rect.MakeXYWH(x, y - h, l, h + 60), pinceau(melanger("#F6D9C6", "#4A2A3A", nuit)))
    c.drawRect(skia.Rect.MakeXYWH(x, y, l, 60), pinceau(melanger("#D9A68C", "#2E1822", nuit)))
    z = l / 540
    f = skia.Rect.MakeXYWH(x + l * .56, y - h * .82, 170 * z, 190 * z)
    c.drawRoundRect(f.makeOutset(10 * z, 10 * z), 8, 8, pinceau("#FBF5F2"))
    c.drawRect(f, pinceau(melanger("#BFE0EA", "#1D1530", nuit)))
    if nuit > .5:
        c.drawCircle(f.centerX() + 24 * z, f.centerY() - 34 * z, 26 * z, pinceau(FACE, (nuit - .5) * 2))
    c.drawRect(skia.Rect.MakeXYWH(f.centerX() - 4 * z, f.top(), 8 * z, f.height()), pinceau("#FBF5F2"))
    # le lit, au fond
    X = x + l * .03
    pave(c, X, y - 128 * z, 20 * z, 128 * z, 6 * z, melanger("#A9705A", "#3C1F2A", nuit))
    pave(c, X, y - 62 * z, 235 * z, 44 * z, 8 * z, melanger("#FBF5F2", "#8E7480", nuit))
    pave(c, X + 60 * z, y - 74 * z, 178 * z, 48 * z, 14 * z, melanger("#E58C96", "#6E3448", nuit))
    pave(c, X + 18 * z, y - 84 * z, 56 * z, 30 * z, 12 * z, melanger("#FFFFFF", "#A48E98", nuit))
    pave(c, X, y - 20 * z, 235 * z, 10 * z, 3, melanger("#A9705A", "#3C1F2A", nuit))
    c.restore()


def salle(c, x, y, l, h, allume=1.):
    """La salle : le mur sombre, le miroir, la cage, les disques rangés."""
    c.save()
    c.clipRect(skia.Rect.MakeXYWH(x, y - h, l, h + 60))
    c.drawRect(skia.Rect.MakeXYWH(x, y - h, l, h + 60), pinceau("#3A1520"))
    c.drawRect(skia.Rect.MakeXYWH(x, y, l, 60), pinceau("#1C080C"))
    z = l / 540
    p = skia.Path()
    p.addRect(skia.Rect.MakeXYWH(x + 34 * z, y - h * .86, l - 68 * z, h * .62))
    c.drawPath(p, pinceau("#57202D"))
    c.save()
    c.clipPath(p, True)
    c.drawPath(chemin(f"M{x + 60 * z} {y} L{x + 260 * z} {y - h} L{x + 330 * z} {y - h} L{x + 130 * z} {y} Z"), pinceau("#6B2A39"))
    c.restore()
    for i in range(3):   # les néons, tout droits
        pave(c, x + (60 + i * 160) * z, y - h + 14 * z, 110 * z, 9 * z, 4 * z, melanger("#57202D", "#FFE9DC", allume))
    X = x + l - 96 * z   # le râtelier à disques
    pave(c, X + 22 * z, y - 150 * z, 9 * z, 150 * z, 2, NUIT)
    for i, r in enumerate((34, 28, 22)):
        c.drawCircle(X + 26 * z, y - (38 + i * 50) * z, r * z, pinceau(NUIT))
        c.drawCircle(X + 26 * z, y - (38 + i * 50) * z, r * .62 * z, pinceau("#4A2A33", 1., 4 * z))
        c.drawCircle(X + 26 * z, y - (38 + i * 50) * z, 5 * z, pinceau(FACE))
    c.restore()


def maisonsalle(c, u, E, A):
    """2 pièces, 2 filles, le même temps. À gauche la même pompe ; à droite la barre se charge (E0)."""
    c.drawColor(teinte(VIF if A.get("titre") else "#D8616C"))
    t = bool(A.get("titre")) and u < A["jusque"] + .2
    m = 1. if not A.get("titre") else vite((u - A["jusque"]) / .4)
    y, h = 742, 460 + 236 * m
    P = 1.35
    k = .5 - .5 * math.cos(2 * math.pi * u / P)
    n = sum(1 for e in E if u > e)
    g = 10.5 + sum(2.1 * souple(u - e, 2., .5)[0] for e in E if u > e)
    for x, f in ((22, chambre), (550, salle)):
        p = skia.Path()
        p.addRect(skia.Rect.MakeXYWH(x, y - h, 508, h + 36))
        bloc(c, p, 22, 1., 1., NUIT)
        c.save()
        c.clipPath(p, True)
        f(c, x, y, 508, h, *([doux(u / .9)] if A.get("fin") and f is chambre else []))
        c.restore()
    if not A.get("fin"):
        ovale(c, 290, y + 6, 190 + 40 * m, 8, "#000000", .2)
    if not A.get("fin"):
        fille(c, 296 - 36 * m, y + 8, 400 + 115 * m, k, pompe)
    ovale(c, 760, y + 6, 100, 8, "#000000", .3)

    def lourd(q):
        z = squat(q)
        z["disque"] = g
        return z
    fille(c, 752 + 18 * m, y + 8, 400 + 230 * m, k * (1. if n < 3 else .9), lourd, (0, -4 * math.sin(2 * math.pi * u / P)), 1.)
    if A.get("titre"):
        a, fort, b = A["titre"]
        f = borne((u - A["jusque"]) / .2)
        if f < 1:
            ligne_ = a.rstrip()
            px = 78
            w1, w2 = large(ligne_, "titre", px), large(fort, "logo", 118)
            k_ = min(1., 1000 / (w1 + 26 + w2))
            X = 540 - (w1 + 26 + w2) * k_ / 2
            ecrire(c, ligne_, X, 176 - 60 * f, px * k_, "titre", FACE, 1 - f, "g", ombre=0)
            poser(c, fort, X + (w1 + 26) * k_, 176, 118 * k_, u + .14, f)


def maisonsalle2(c, u, E, A):
    """La réponse au début : la chambre s'éteint, vide ; elle est en salle, la barre est chargée."""
    maisonsalle(c, u + 9, [0, 1, *[e + 9 for e in E]], {**A, "titre": None, "fin": True, "jusque": 0})


# le muscle sous tension --------------------------------------------
def muscle_(c, x, y0, L, l, n, feu=0.):
    """Un muscle, ses fibres, ses 2 tendons. L : sa longueur, l : sa largeur, n : combien de fibres."""
    y1 = y0 + L
    a, b = y0 + L * .16, y1 - L * .16
    p = chemin(f"M{x - 13} {y0} L{x + 13} {y0} C{x + 16} {a} {x + l * .52} {a} {x + l / 2} {(a + b) / 2} C{x + l * .52} {b} {x + 16} {b} {x + 13} {y1} L{x - 13} {y1} C{x - 16} {b} {x - l * .52} {b} {x - l / 2} {(a + b) / 2} C{x - l * .52} {a} {x - 16} {a} {x - 13} {y0} Z")
    c.drawPath(p, pinceau("#A82B3E"))
    c.save()
    c.clipPath(p, True)
    for i in range(n):
        q = (i + .5) / n * 2 - 1
        X = q * l * .5
        o = pinceau(melanger("#E8566B", "#FF8A5C", feu) if i % 2 else melanger("#C93C52", "#F0663E", feu), 1., l / n * .72)
        c.drawPath(chemin(f"M{x + q * 11} {y0} C{x + q * 14} {a} {x + X * 1.04} {a} {x + X} {(a + b) / 2} C{x + X * 1.04} {b} {x + q * 14} {b} {x + q * 11} {y1}"), o)
    c.drawPath(chemin(f"M{x - l * .3} {(a + b) / 2 - L * .12} C{x - l * .34} {(a + b) / 2 - 10} {x - l * .33} {(a + b) / 2 + 20} {x - l * .28} {(a + b) / 2 + L * .1}"), pinceau("#FFC2C0", .55, 10))
    for s0, s1 in ((y0 - 4, y0 + L * .1), (y1 - L * .1, y1 + 4)):  # les tendons
        c.drawRect(skia.Rect.MakeLTRB(x - 60, s0, x + 60, s1), pinceau(SABLE))
    c.restore()


def galette(c, x, y, l, coul):
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - l / 2, y, l, 36), 9, 9))
    bloc(c, p, 9, 1., 1., coul)


def tension(c, u, E, A, depart=1, grossit=False):
    """2 muscles, la même tige. À la maison la charge ne change pas ; en salle les disques s'ajoutent (E), et le muscle répond."""
    c.drawColor(teinte("#F6D9C6"))
    c.drawRect(skia.Rect.MakeXYWH(540, -60, 540, HP + 120), pinceau("#3A1520"))
    E = list(E)
    gros = E.pop(0) if grossit and E else 99.
    for j, x in enumerate((270, 810)):
        base = depart if j and depart > 1 else 1 if depart > 1 else 0      # ce qui pend déjà
        v = [w for w in ([u - .15] if depart == 1 else []) + ([u - e for e in E] if j else []) if w > 0]
        n = base + len(v)
        dl = sum(math.exp(-(w - .2) * 4.2) * math.cos((w - .2) * 17) * 24 for w in v if w > .2)
        g = souple(u - gros, 1.2, .6)[0] if j and u > gros else 0.
        L = 300 + 18 * n + dl
        l = (128 + 6 * n * j + 74 * g) * (318 / L) ** .5
        p = skia.Path()
        p.addRect(skia.Rect.MakeXYWH(x - 180, 18, 360, 34))
        bloc(c, p, 14, 1., 1., NUIT if not j else FACE)
        muscle_(c, x, 52, L, l, 9 if not g else 13, g * .35)
        y = 52 + L
        pave(c, x - 7, y - 6, 14, 58 + 40 * n, 5, "#9C8F92" if j else "#6E5A55")
        pave(c, x - 62, y + 44 + 40 * n, 124, 16, 8, "#9C8F92" if j else "#6E5A55")
        for i in range(n):
            w = v[i - base] if i >= base else 9.
            galette(c, x, y + 44 + 40 * (n - 1 - i) - (1 - tombe(w, .2)) * 900, 150 + 28 * (i % 3) * j, (VIF, NUIT, FACE)[i % 3] if j else NUIT)


def tension2(c, u, E, A):
    """La suite : le muscle a grossi (E0), alors il faut plus de charge (E1, E2)."""
    tension(c, u, E, A, 3, True)


# la pile de la machine ----------------------------------------------
def pile(c, u, E, A):
    """La goupille descend d'un cran, et d'un autre : la même machine, de plus en plus lourd."""
    c.drawColor(teinte(ROSE))
    c.drawPath(chemin("M-10 -60 L700 -60 L240 860 L-10 860 Z"), pinceau("#F6C2C7"))
    P = 1.05
    x, l, h, bas = 540, 470, 44, 742
    for s_ in (-1, 1):
        pave(c, x + s_ * 170 - 7, -60, 14, 860, 5, "#8E3040")
    pave(c, x - 300, bas + 4, 600, 80, 10, "#8E3040")
    n, cran = 13, 2.
    for e in E:
        cran += 3 * souple(u - e, 2.4, .7)[0] if u > e else 0.
    k = .5 - .5 * math.cos(2 * math.pi * u / P)
    act = min(1., min([abs(u - e) for e in E], default=9) / .3)      # elle repose la charge pendant qu'on déplace la goupille
    lev = 150 * k * act
    pr = int(cran + .5)
    haut_ = bas - n * h
    pave(c, x - 5, -60, 10, haut_ - lev + 60, 3, NUIT)
    for i in range(n):
        y = haut_ + i * h
        d = lev if i <= pr else 0.
        p = skia.Path()
        p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - l / 2, y - d + 2, l, h - 5), 7, 7))
        if i <= pr:
            bloc(c, p, 13, 1., 1., NUIT)
        else:
            c.drawPath(p, pinceau("#5B4348"))
        c.drawCircle(x, y - d + h / 2, 8, pinceau("#8A767A" if i <= pr else "#3B2A2E"))
    y = haut_ + cran * h + h / 2 - lev
    s_ = 60 * max(0., 1 - abs(cran - round(cran)) * 0) * (1 - act) * 1.2
    pave(c, x + 4 + s_, y - 7, 250, 14, 6, "#D9CDCF")
    p = skia.Path()
    p.addCircle(x + 282 + s_, y, 32)
    bloc(c, p, 14, 1., 1., VIF)


# jusqu'à l'échec ----------------------------------------------------
def echec(c, u, E, A):
    """Les répétitions ralentissent, tremblent, et la dernière ne passe pas (E0)."""
    c.drawColor(teinte("#D8616C"))
    c.drawCircle(470, 330, 360, pinceau("#E07F86"))
    sol(c, 716, "#8E3040")
    fin = E[0] if E else 2.
    # le temps du mouvement s'étire : 1 rapide, 1 moins, puis bloquée à mi-course
    if u < fin:
        q = u / max(.6, fin / 2.2)
        k = .5 - .5 * math.cos(2 * math.pi * q ** .82)
        tr = 0.
    else:
        w = u - fin
        k = .56 * (1 - math.exp(-w * 2.6)) + .012 * math.sin(w * 62)
        tr = 2.6 * math.sin(u * 71)
    z = 7.6
    X = 560
    poulie(c, X, 734, z * 100, k)
    m = tirage(k)["m"]
    c.drawLine(X - 60 + m[0] * z + tr, 734 + m[1] * z, X + 5 * z, 734 - 102 * z, pinceau("#2A1216", 1., 6))
    fille(c, X - 60 + tr, 734, z * 100, k, tirage, (0, 2 * math.sin(u * 5)), 1.)
    if u > fin:  # l'effort, autour des mains
        for i in range(7):
            a = -math.pi * (.08 + .84 * i / 6)
            r = 58 + 10 * math.sin(u * 30 + i * 2)
            o = pinceau(FACE, borne((u - fin) * 5), 8)
            o.setStrokeCap(skia.Paint.kRound_Cap)
            hx, hy = X - 60 + m[0] * z, 734 + m[1] * z
            c.drawLine(hx + r * math.cos(a), hy + r * math.sin(a), hx + (r + 30) * math.cos(a), hy + (r + 30) * math.sin(a), o)


# les pompes qui n'en finissent plus --------------------------------
def pompes(c, u, E, A):
    """Tout l'écran : elle enchaîne, l'horloge tourne, la nuit tombe, ça brûle (E0), elle s'écroule (E1)."""
    feu, fin = (list(E) + [99., 99.])[:2]
    nuit = doux(borne(u / max(1., min(fin, 7.))))
    c.save()
    c.translate(0, 0)
    chambre(c, 0, 1180, W, 1240, nuit)
    c.drawRect(skia.Rect.MakeLTRB(0, 1180, W, 1430), pinceau(melanger("#D9A68C", "#2E1822", nuit)))
    # le tapis
    c.drawPath(chemin("M70 1330 L160 1240 L1000 1240 L1040 1330 Z"), pinceau(melanger("#C4626E", "#7A2F42", nuit)))
    # l'horloge
    p = skia.Path()
    p.addCircle(300, 400, 150)
    bloc(c, p, 28, 1., 1., FACE)
    for i in range(12):
        a = math.radians(i * 30)
        c.drawCircle(300 + 122 * math.sin(a), 400 - 122 * math.cos(a), 7 if i % 3 else 11, pinceau(NUIT))
    for r, a, e, coul in ((72, u * 118, 13, NUIT), (108, u * 118 * 12, 8, VIF)):
        o = pinceau(coul, 1., e)
        o.setStrokeCap(skia.Paint.kRound_Cap)
        c.drawLine(300, 400, 300 + r * math.sin(math.radians(a)), 400 - r * math.cos(math.radians(a)), o)
    c.drawCircle(300, 400, 13, pinceau(NUIT))
    # elle ralentit
    q = 1.55 * u - .075 * u * u if u < 9 else 7.9
    k = .5 - .5 * math.cos(2 * math.pi * q)
    if u > fin:
        k += (1.12 - k) * doux((u - fin) / .35)
    f = borne((u - feu) / .5) * (.7 + .3 * math.sin(u * 14))
    ovale(c, 540, 1302, 440, 20, "#000000", .22)
    if f > 0:
        o = pinceau("#FF6A3C", .5 * f)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 46))
        z = pompe(min(k, 1.))
        c.drawCircle(520 + z["s"][0] * 9.4, 1302 + (z["s"][1] + 7) * 9.4, 105, o)
    fille(c, 520, 1304, 940, min(k, 1.12), pompe, (0, 3 * math.sin(2 * math.pi * q)))
    c.restore()
    c.drawRect(skia.Rect.MakeLTRB(0, 1430, W, H), pinceau(NUIT))
    c.drawRect(skia.Rect.MakeLTRB(0, 1428, W, 1438), pinceau(ROSE_BAS))


# de la chambre à la salle ------------------------------------------
def traverse(c, u, E, A):
    """Elle sort de sa chambre et elle entre dans la salle, d'une seule traite. E0 : elle est à la porte."""
    t = E[0] if E else 1.6
    X = 90 + u / max(.6, t) * 960                      # où elle est, dans le décor
    la = X > 1560                                       # arrivée : elle s'arrête devant les disques
    X = min(X, 1560.)
    cam = borne(X - 420, 0, 1130)
    c.drawColor(teinte(NUIT))
    c.save()
    c.translate(-cam, 0)
    chambre(c, 0, 716, 1040, 800, .25)
    salle(c, 1100, 716, 1110, 800)
    c.drawRect(skia.Rect.MakeXYWH(1030, -80, 76, 796), pinceau("#C4626E"))
    c.drawRect(skia.Rect.MakeXYWH(1030, 716, 76, 100), pinceau("#8E3040"))
    c.save()
    c.translate(1890, 0)
    disque(c, 0, 640, 74, 1.)
    disque(c, -130, 655, 58, 1.)
    c.restore()
    p = skia.Path()                                       # le mur entre les 2, coupé, avec sa tranche
    p.addRect(skia.Rect.MakeXYWH(1022, -80, 84, 340))
    ovale(c, X, 728, 110, 9, "#000000", .25)
    fille(c, X, 734, 520, u * .4 if la else X / 128, debout if la else marche, (-2 * (not la), 0))
    bloc(c, p, 22, 1., 1., FACE)
    c.restore()


def porte(c, u, E, A, ouvre=False):
    """La porte de la salle. Elle s'arrête devant, elle hésite, elle recule (E0). Ou bien elle y va (« porte2 »)."""
    v = borne((u - E[0]) / .8) if ouvre and E and u > E[0] else 0.
    o_ = doux(v)
    c.drawColor(teinte(melanger("#57202D", "#D8616C", o_)))
    sol(c, 716, melanger("#2A0E13", "#A83F4C", o_))
    x, y, l, h = 640, 716, 300, 610
    if o_ > 0:  # la lumière de la salle sort par la porte
        c.drawPath(chemin(f"M{x} {y} L{x + l} {y} L{x + l - 40} {HP + 60} L{x - 700 * o_} {HP + 60} Z"), pinceau("#FFD9A8", .55 * o_))
        c.drawRect(skia.Rect.MakeXYWH(x, y - h, l, h), pinceau("#FFD9A8"))
        c.save()
        c.clipRect(skia.Rect.MakeXYWH(x, y - h, l, h))
        disque(c, x + 214, y - 92, 84, 1.)
        disque(c, x + 120, y - 60, 56, 1.)
        c.restore()
    p = skia.Path()
    p.addRect(skia.Rect.MakeXYWH(x - 34, y - h - 34, 34, h + 34))
    p.addRect(skia.Rect.MakeXYWH(x + l, y - h - 34, 34, h + 34))
    p.addRect(skia.Rect.MakeXYWH(x - 34, y - h - 34, l + 68, 34))
    bloc(c, p, 20, 1., 1., FACE)
    if o_ < 1:
        w = l * (1 - o_) + 26 * o_
        c.save()
        c.translate(x + l, y - h)
        c.scale(w / l, 1)
        c.translate(-l, 0)
        c.drawRect(skia.Rect.MakeWH(l, h), pinceau("#1C080C"))
        c.drawRect(skia.Rect.MakeXYWH(26, 30, l - 52, 250), pinceau("#34141C"))
        c.drawRect(skia.Rect.MakeXYWH(26, 320, l - 52, 250), pinceau("#34141C"))
        c.drawCircle(38, 316, 17, pinceau(ROSE))
        c.restore()
    if not ouvre:
        a = borne(u / 1.3)
        r = doux((u - E[0]) / .9) if E and u > E[0] else 0.
        X = -60 + 500 * doux(a) - 210 * r
        marche_ = a < 1 or 0 < r < 1
        ovale(c, X, 728, 100, 9, "#000000", .3)
        fille(c, X, 734, 560, (X / 140) if marche_ else u * .45, marche if marche_ else debout, (0, 0))
    else:
        X = 440
        g = max(0., u - (E[0] if E else 9.) - .5)
        if g:
            X += g * 260
        if X < x + 170:
            ovale(c, X, 728, 100, 9, "#000000", .3)
            c.save()
            c.clipRect(skia.Rect.MakeLTRB(-50, -100, x + l, HP + 60))
            fille(c, X, 734, 560 - 40 * borne((X - 600) / 200), X / 140 if g else u * .45, marche if g else debout, (0, 0))
            c.restore()


def porte2(c, u, E, A):
    porte(c, u, E, A, True)


# l'action pèse plus ------------------------------------------------
def bascule(c, u, E, A):
    """Une planche à bascule sur son image : le nuage d'un côté ; le disque tombe de l'autre (E0), le nuage s'envole."""
    a = A["part"]
    e = souple(u, 2., .62)[0]
    w = u - (E[0] if E else .8)
    k = tombe(w + .2, .2) if w > -.2 else 0.
    pen = -13 + 26 * (souple(w, 2.2, .5)[0] if w > 0 else 0.)     # à gauche, le disque
    c.save()
    c.translate(540, 1420 + (1 - e) * 600 + 700 * a * a)
    p = chemin("M0 -10 L74 118 L-74 118 Z")
    bloc(c, p, 22, 1., 1., VIF)
    c.save()
    c.rotate(-pen)
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-420, -34, 840, 34), 17, 17))
    bloc(c, p, 16, 1., 1., FACE)
    if w > -.2:
        disque(c, -300, -34 - 118 - (1 - k) * 760, 118, 1.)
    v = max(0., w)
    c.translate(300 + 680 * v, -34 - 78 - 900 * v * v - 320 * v)
    c.rotate(50 * v)
    if v < 1.2:
        for x, y, r in ((-78, 18, 50), (-28, -24, 66), (44, -14, 58), (88, 22, 44)):
            c.drawCircle(x + 12, y + 14, r, pinceau(ROSE_BAS))
        c.drawRoundRect(skia.Rect.MakeXYWH(-116, 34, 256, 48), 24, 24, pinceau(ROSE_BAS))
        for x, y, r in ((-78, 18, 50), (-28, -24, 66), (44, -14, 58), (88, 22, 44)):
            c.drawCircle(x, y, r, pinceau(FACE))
        c.drawRoundRect(skia.Rect.MakeXYWH(-128, 20, 260, 48), 24, 24, pinceau(FACE))
    c.restore()
    c.restore()


# la vitre dépolie : flou, puis net ---------------------------------
def elle(c, u, E, A):
    """Elle, en grand, au squat."""
    c.drawColor(teinte("#D8616C"))
    c.drawCircle(560, 380, 330, pinceau("#FFD9A8"))
    sol(c, 716, "#8E3040")
    ovale(c, 556, 734, 170, 12, "#000000", .25)
    P = 1.9
    k = .5 - .5 * math.cos(2 * math.pi * u / P)
    fille(c, 540, 734, 650, k, squat, (0, -5 * math.sin(2 * math.pi * u / P)), 1.)


COLS, RANGS = 4, 3


def vitre(c, dessine, P):
    """P(i) : où en est le carreau i. 0 pas là, 1 posé ; au-delà de 1, il tombe."""
    l, h = W / COLS, HP / RANGS
    p = [P(i) for i in range(COLS * RANGS)]
    if max(p) <= 0 or min(p) >= 2:
        return
    s = skia.Surface(270, 200)
    with s as q:
        q.scale(.25, .25)
        dessine(q)
    a = cv2.GaussianBlur(s.makeImageSnapshot().toarray(colorType=skia.kBGRA_8888_ColorType)[..., :3], (0, 0), 8)
    a = cv2.addWeighted(a, .82, np.full_like(a, 236), .18, 0)
    im = skia.Image.fromarray(np.ascontiguousarray(np.dstack([a, np.full(a.shape[:2], 255, np.uint8)])), skia.kBGRA_8888_ColorType)
    for i, k in enumerate(p):
        if k <= 0 or k >= 2:
            continue
        x, y = (i % COLS) * l, (i // COLS) * h
        f = max(0., k - 1)
        z = 1 + .35 * (1 - min(1., k)) ** 2
        c.save()
        c.translate(x + l / 2 + 40 * f, y + h / 2 + 1500 * f * f)
        c.rotate((1 if i % 2 else -1) * 38 * f)
        c.scale(z, z)
        b = skia.Rect.MakeXYWH(-l / 2 + 3, -h / 2 + 3, l - 6, h - 6)
        r = skia.RRect.MakeRectXY(b, 12, 12)
        if k != 1.:
            c.drawRRect(r.makeOffset(14 * abs(1 - min(k, 1.5)) + 6, 18), pinceau("#000000", .25))
        c.save()
        c.clipRRect(r, True)
        c.drawImageRect(im, skia.Rect.MakeXYWH(x / 4, y / 4, l / 4, h / 4), b, NET, pinceau(BLANC, borne(k * 3)))
        c.restore()
        c.drawRRect(r, pinceau(FACE, .75 * borne(k * 3), 4))
        o = pinceau(ROSE_BAS, .8 * borne(k * 3), 7)
        c.drawLine(b.left() + 12, b.bottom(), b.right() - 12, b.bottom(), o)
        c.drawLine(b.right(), b.top() + 12, b.right(), b.bottom() - 12, o)
        c.restore()


ORDRE = (5, 2, 8, 6, 0, 11, 3, 9, 1, 10, 4, 7)      # dans quel ordre se posent les carreaux


# les passages d'une scène à l'autre, dans la même page --------------
def passage(c, u, avant, apres, comment):
    """u : 0 à 1. avant et apres dessinent leur scène."""
    if comment == "disque":  # le disque de la barre grossit, et devient l'assiette
        avant(c)
        k = u ** 2.1
        r = 64 + (820 - 64) * k
        x, y = 782 + (540 - 782) * doux(u), 330 + (402 - 330) * doux(u)
        c.save()
        p = skia.Path()
        p.addCircle(x, y, r)
        disque(c, x, y, r * 1.02, 0.)
        c.clipPath(p, True)
        if u > .3:
            q = skia.Path()
            q.addCircle(x, y, r * doux((u - .3) / .55))
            c.clipPath(q, True)
            z = .5 + .5 * u
            c.translate(x, y)
            c.scale(z, z)
            c.translate(-540, -402)
            apres(c)
        c.restore()
    elif comment == "net":
        apres(c)
    elif comment == "leve":      # la charge monte, et sort par le haut
        k = doux(u)
        for y, f in ((-HP * k, avant), (HP * (1 - k), apres)):
            c.save()
            c.translate(0, y)
            c.clipRect(skia.Rect.MakeXYWH(0, 0, W, HP))
            f(c)
            c.restore()
    else:                       # la scène suivante pousse l'autre, comme un panneau qui coulisse
        k = doux(u)
        c.save()
        c.translate(-W * k, 0)
        avant(c)
        c.restore()
        c.save()
        c.translate(W * (1 - k), 0)
        c.clipRect(skia.Rect.MakeXYWH(0, -60, W, HP + 120))
        apres(c)
        c.restore()


SCENES = {f.__name__: f for f in (jours, assiette, friction, bandes, seance, dominos, route, donnees, commentaire, elle, cible, reponses, maisonsalle, maisonsalle2, tension, tension2, pile, echec, pompes, traverse, porte, porte2, bascule)}
ENCHAINE = {("jours", "assiette"): ("disque", .5), ("pile", "tension2"): ("leve", .42), ("assiette", "friction"): ("net", .01)}


def tableau(s, acc, g):
    arg, _, reste = s["arg"].partition(":")
    lieu = next((x for x in ("plein", "buste") if arg.split()[0] == x), "haut")
    arg = arg.replace(lieu, "", 1) if lieu != "haut" else arg
    noms, flou = [], []
    for x in arg.split(">"):
        n, *k = [q.strip() for q in x.split("~")]
        n, _, mot_ = n.partition(" ")
        if n not in SCENES:
            raise SystemExit(f"@tableau {n} : inconnu. Au choix : {', '.join(SCENES)}")
        noms.append(n)
        flou.append(k[0] if k else "")
    dits = [x.strip() for x in reste.split(",") if x.strip()]
    vrais = [x.rstrip("=") for x in dits if x != "_"]
    l = iter(instants(s, vrais) if vrais else [])
    T = [None if x == "_" else next(l) for x in dits]  # « _ » : cet état-là n'arrive pas ici
    # « dans= » : le mot qui fait passer à la scène suivante. Sans « = », les 1ers mots servent à ça.
    if any(x.endswith("=") for x in dits):
        chg = [t for t, x in zip(T, dits) if x.endswith("=")]
    else:
        chg = T[: len(noms) - 1]
        dits = [x + "=" * (i < len(noms) - 1) for i, x in enumerate(dits)]
    D = [s["a"]] + chg[: len(noms) - 1]
    F = D[1:] + [s["z"]]
    A = {"titre": decouper(s["titre"]) if s.get("titre") and s["a"] < .3 else None, "jusque": (s.get("jusque_") or s["z"]) - s["a"], "mot": "", "part": 0.}
    # Chaque mot va à la scène qui est là quand il est dit ; l'ordre de la fiche fait foi.
    E, i = [[] for _ in noms], 0
    for t, x in zip(T, dits):
        if x.endswith("="):
            i += 1
        else:
            E[i].append(99. if t is None else t - D[i])
    autres = [t for t, x in zip(T, dits) if t is not None and not x.endswith("=")]
    vit = None
    if any(flou):
        i = next(i for i, x in enumerate(flou) if x)
        vit = (i, flou[i], (autres[-1] if autres else s["a"] + .3))
        if flou[i] == "flou":
            E[i] = E[i][:-1]
    if noms[0] == "commentaire":
        A["mot"] = dits[0].rstrip("=") if dits else ""

    def une(i, t):
        return lambda c: SCENES[noms[i]](c, t - D[i], E[i], A)

    def carreau(t):
        """Où en est chaque carreau à cet instant."""
        i, sens, t0 = vit
        def P(k):
            r = ORDRE.index(k)
            if sens == "flou":
                return vite((t - t0 - r * .045) / .26)
            return 1 + borne((t - t0 - r * .11) / .55) if t > t0 + r * .11 else 1.
        return P

    def scene(c, t):
        i = max(k for k, d in enumerate(D) if t >= d - .001 or k == 0)
        comment, d = ENCHAINE.get((noms[i - 1], noms[i]), ("panneau", .42)) if i else ("", 0)
        c.save()
        c.clipRect(skia.Rect.MakeLTRB(0, -60, W, (H if lieu == "plein" else HP) + (0 if lieu == "plein" else 0)))
        if i and noms[i] == "friction":      # la scène d'avant reste derrière le bloc, et part avec lui
            u = t - D[i]
            n = u / .62
            x = min(210 + (int(n) + doux(borne((n % 1) / .55))) * 128, 900.) if u > 0 else 0
            c.save()
            c.translate(x * .55, 0)
            une(i - 1, t)(c)
            c.restore()
            c.save()
            c.translate((vite(u / .5) - 1) * 420, 0)
            une(i, t)(c)
            c.restore()
        elif i and t - D[i] < d:
            passage(c, (t - D[i]) / d, une(i - 1, t), une(i, t), comment)
        else:
            une(i, t)(c)
        if vit and vit[0] == i:
            vitre(c, une(i, t), carreau(t))
        c.restore()

    def page(c, t):
        u, f = t - s["a"], fuite(s, t, .3)
        A["part"] = f
        k = s["glisse"](t)      # le même trajet que son image : sa tête ne passe jamais sous la page
        if k <= 0:
            return
        c.save()
        c.translate(0, -(1 - k) * (HP + 70))
        # le bas de la page : la tranche du mur, celle du logo
        o = pinceau("#1A0A0C", .4)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 16))
        c.drawRect(skia.Rect.MakeLTRB(0, HP, W, HP + 34), o)
        c.drawRect(skia.Rect.MakeLTRB(0, HP - 2, W, HP + 20), pinceau(ROSE_BAS))
        c.drawRect(skia.Rect.MakeLTRB(0, HP - 2, W, HP + 9), pinceau(ROSE))
        v = s.get("avant")
        if v and u < .42:
            c.clipRect(skia.Rect.MakeLTRB(0, -60, W, HP))
            passage(c, borne(u / .42), lambda c: v["tableau"](c, t), lambda c: scene(c, t), ENCHAINE.get((v["quoi"].split()[-1], noms[0]), ("panneau", 0))[0])
        else:
            scene(c, t)
        c.restore()

    def ecran(c, t):
        u, f = t - s["a"], fuite(s, t, .26)
        c.save()
        k = vite(u / .3)
        c.translate((1 - k) * W * 1.02 - part(f) * W * 1.05, 0)
        scene(c, t)
        c.restore()

    def buste(c, t):
        A["part"] = part(fuite(s, t, .3))
        SCENES[noms[0]](c, t - s["a"], E[0], A)

    sons = []
    for i, n in enumerate(noms):
        sons += [q for q in BRUITS.get(n, lambda d, e, z: [])(D[i], [x + D[i] for x in E[i]], F[i]) if q[0] < F[i]]
        if i and n != "friction":
            sons.append((D[i], "souffle", .9))
    if vit:
        _, sens, t0 = vit
        sons += [(t0 + r * (.045 if sens == "flou" else .11), "verre", .55 if r % 2 else .8) for r in range(0, 12, 2 if sens == "flou" else 1)]
    base = {"sons": sons, "quoi": " ".join(noms), "etats": [x + d for d, l_ in zip(D, E) for x in l_ if x < 90] + D[1:], "titre_dedans": bool(A["titre"])}
    if lieu == "plein":
        return {**base, "zone": "ecran", "plein": True, "devant": ecran, "sous": 1548, "sons": sons + [(max(0, s["a"] - .05), "souffle", 1.)]}
    if lieu == "buste":
        return {**base, "zone": "torse", "devant": buste, "sous_haut": True}
    if s["a"] > .3:
        sons.append((s["a"] - .04, "volet", 1.))
    return {**base, "zone": "coupe", "cible": 880 if s.get("assis") else 815, "devant": page, "coupe2": True, "tableau": scene}


def _pas(d, z, p, nom, vol):
    return [(d + i * p, nom, vol) for i in range(int((z - d) / p))]


BRUITS = {
    "jours": lambda d, e, z: _pas(d + .75, z, 1.5, "tic", .45),
    "assiette": lambda d, e, z: [(x + i * .16 + .24, "pose", .8) for x in e[:1] for i in range(4)] + [(x + .1, "relief", 1.) for x in e[1:2]] + [(x, "remplit", .8) for x in e[2:3]],
    "friction": lambda d, e, z: _pas(d + .04, z, .62, "glisse", 1.),
    "bandes": lambda d, e, z: [(d + .1 + i * .42, "clic", .45) for i in range(3)] + [(x - .02, "volet", .9) for x in e[1:]] + [(x + .28, "choc", .8) for x in e[1:2]] + [(x + .5, "pose", .8) for x in e[2:3]],
    "seance": lambda d, e, z: [(d + .1 + i * .17, "volet", .7) for i in range(3)] + [(x + j * .2 + .1, "relief", .5) for x in e[1:2] for j in range(4)],
    "dominos": lambda d, e, z: [(d + i * .2 + .22, "punaise", .55) for i in range(8)] + [(x + i * .19 + .3, "pose", .6) for x in e[1:2] for i in range(8)],
    "route": lambda d, e, z: _pas(d + .2, z, 1.29, "pose", .4) + [(x, "relief", 1.) for x in e[1:3]],
    "donnees": lambda d, e, z: [(d, "pop", .6)] + [(x, "souffle", .8) for x in e[:1]] + [(x + .5, "monte", .8) for x in e[:1]],
    "maisonsalle": lambda d, e, z: _pas(d + .6, z, 1.35, "pose", .35) + [(x, "relief", .9) for x in e],
    "maisonsalle2": lambda d, e, z: [(d + .1, "bouton", 1.)] + _pas(d + .6, z, 1.35, "pose", .4) + [(x, "relief", .9) for x in e],
    "tension": lambda d, e, z: [(d + .33, "choc", .8)] + [(x + .18, "choc", 1.) for x in e] + [(x + .2, "relief", .8) for x in e],
    "tension2": lambda d, e, z: [(x, "monte", .7) for x in e[:1]] + [(x + .18, "choc", 1.) for x in e[1:]],
    "pile": lambda d, e, z: _pas(d + 1.02, z, 1.05, "pose", .55) + [(x + .05, "bascule", 1.) for x in e],
    "echec": lambda d, e, z: [(d + .5, "glisse", .6), (d + 1.2, "glisse", .6)] + [(x, "tension", .7) for x in e[:1]],
    "pompes": lambda d, e, z: _pas(d + .2, z, .5, "tic", .4) + [(x, "monte", .7) for x in e[:1]] + [(x + .3, "choc", 1.1) for x in e[1:2]],
    "traverse": lambda d, e, z: _pas(d + .2, d + 2.4, .42, "punaise", .25) + [(x, "souffle", .8) for x in e[:1]],
    "porte": lambda d, e, z: _pas(d + .15, d + 1.3, .32, "punaise", .3) + [(x, "inverse", .7) for x in e[:1]],
    "porte2": lambda d, e, z: [(x, "bascule", 1.) for x in e[:1]] + [(x + .1, "etincelle", .8) for x in e[:1]] + [(x + .6 + i * .3, "punaise", .3) for x in e[:1] for i in range(4)],
    "bascule": lambda d, e, z: [(d, "volet", .7)] + [(x, "choc", 1.2) for x in e[:1]] + [(x + .03, "relief", 1.) for x in e[:1]] + [(x + .1, "envoi", .8) for x in e[:1]],
    "cible": lambda d, e, z: [(d, "volet", .8)] + [(x - .01, "punaise", 1.2) for x in e[:5]] + [(x, "choc", .5) for x in e[:5]],
    "reponses": lambda d, e, z: [(x, "relief", .9) for x in (e or [d, d + .3, d + .6])[:3]],
    "commentaire": lambda d, e, z: [(d, "volet", .8)] + [(x, "clavier", 1.) for x in e[:1]] + [(x + .45, "relief", 1.) for x in e[:1]] + [(x + .95, "envoi", .9) for x in e[:1]],
}

FORMATS = {"tableau": tableau}
