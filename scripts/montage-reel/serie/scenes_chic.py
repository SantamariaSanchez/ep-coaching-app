"""Les formats élégants (références du 25/12/2026 : Leila Hormozi, agence immobilière, ThePrepDad). Ils vont avec `style: chic`, et marchent aussi sans.

    @arc texte                               la phrase en arc au-dessus de sa tête, mot par mot
    @citation texte                          entre guillemets, en italique, sur la poitrine
    @semaine haltere:séance>1,3,5 | lune:repos>7             une semaine sur la poitrine, les cases se remplissent au mot dit (1 = lundi)
    @colonnes elle | toi : 3 séances / 1 séance | ...        2 colonnes au trait fin, au-dessus de la tête
    @egal 2 séances = 1 habitude             une égalité, moitié par moitié
    @separe la faim | l'envie                1 goutte qui se coupe en 2 (1 ou 2 mots de chaque côté)
    @carte haltere:hip thrust:fessiers | ... 1 seule carte en haut, son contenu change à chaque nom dit
    @moitie bol:ton assiette | ...           le bas de l'écran devient une image, elle change au mot dit (ecran-seance marche)
    @document une phrase avec des *mots surlignés            une grande page derrière lui, le feutre passe quand il le dit
    @ruban bougé                             un mètre ruban passe autour de lui, puis se bloque au mot dit (jamais de chiffre dessus)
    @couches muscle | gras                   le muscle gonfle au 1er mot dit, le gras au-dessus s'affine au 2e
    @ralenti ralentissent                    un haltère monte et descend, les 3 dernières répétitions ralentissent au mot dit
    @repete la phrase                        la phrase se répète et envahit tout le mur derrière lui
    @amuses compter                          un plateau de petits-fours, chacun reçoit son numéro au mot dit
    @buches bûche glacée | bûche pâtissière  2 moitiés de mur, 2 bûches dessinées (Noël), chacune à son mot
    @halo mot                                1 mot énorme, une explosion de couleur floue derrière
    @blanc c'est pas ton corps               écran blanc, un mot à la fois, le dernier change d'écriture
"""
import math
import re

import skia

from outils import *  # noqa: F403
from scenes import FORMATS as AUTRES
from scenes import HAUT_LIBRE, fuite, instants, items, mix


def mots(s, texte):
    w = re.sub(r" ([?!:;»])", r"\1", texte).split()  # un « ? » ne part jamais seul à la ligne
    return list(zip([m.lstrip("*") for m in w], instants(s, [m.lstrip("*") for m in w]), [m[0] == "*" for m in w]))


def nappe(l, nom, px, maxi):
    """Range les mots en lignes équilibrées : mot, x (depuis le centre), numéro de ligne, instant, marqué."""
    lignes, k, out = couper(" ".join(m for m, _, _ in l), nom, px, maxi), 0, []
    for n, x in enumerate(lignes):
        av = ""
        for m in x.split():
            _, a, fort = l[k]
            out.append((m, large((av + " " + m).strip(), nom, px) - large(m, nom, px) - large(x, nom, px) / 2, n, a, fort))
            av, k = (av + " " + m).strip(), k + 1
    return out, len(lignes)


def arc(s, acc, g):
    l, nom, R = mots(s, s["arg"]), "chic", 430
    x = " ".join(m for m, _, _ in l)
    px = tenir(x, nom, 150, R * math.pi * .74)
    L = large(x, nom, px)

    def dessous(c, t):
        f, haut = fuite(s, t), g(t)[0]
        cy, av = haut - 46 + R, ""
        for m, a, _ in l:
            u = t - a
            if u > 0:
                for i in range(len(m)):
                    p = large((av + " " + m[: i + 1]).strip(), nom, px) - large(m[i], nom, px) / 2 - L / 2
                    c.save()
                    c.translate(540, cy)
                    c.rotate(math.degrees(p / R))
                    sortir_du_flou(c, m[i], 0, -R, px, nom, u - i * .012, f, pos="c")
                    c.restore()
            av = (av + " " + m).strip()
    return {"zone": "ecran", "derriere": dessous, "sons": [(l[0][1], "volet", .5)]}


def citation(s, acc, g):
    nom, px = "chicit", 118 if len(s["arg"]) < 46 else 96
    l, n = nappe(mots(s, s["arg"]), nom, px, 860)

    def dessus(c, t):
        f, y = fuite(s, t), min(g(t)[1] + 215, 1540 - n * px)
        sortir_du_flou(c, "“ ”", 540, y, 150, "chicit", t - s["a"] + .1, f, pos="c")
        for m, x, k, a, _ in l:
            sortir_du_flou(c, m, 540 + x, y + 52 + k * px * .98, px, nom, t - a, f)
    return {"zone": "torse", "devant": dessus, "sans": True, "sons": [(s["a"], "papier", .5)]}


def semaine(s, acc, g):
    e = [x.rsplit(">", 1) for x in items(s["arg"])]
    q = instants(s, [n.split(":")[-1] for n, _ in e])
    L, H, P = 940, 310, 940 / 7
    cases = []
    for k, ((n, js), a) in enumerate(zip(e, q)):
        for i, j in enumerate(js.split(",")):
            j = int(j) - 1
            pris = sum(1 for z in cases if z[0] == j)
            h = 146 + 14 * hasard(k * 7 + j)
            cases.append((j, 10 + pris * 168, h, n.strip(), a + i * .09, k))

    def dessus(c, t):
        u, f = t - s["a"], fuite(s, t)
        o = vite(u / .5) * (1 - f)
        c.save()
        c.translate(540, 1300 + (1 - o) * 60)
        c.concat(skia.Matrix.MakeAll(1, .04, 0, -.035, 1, 0, .00016, 0, 1))
        c.translate(-L / 2, 0)
        for j in range(8):
            v = vite((u - j * .03) / .5) * (1 - f)
            c.drawLine(j * P, 0, j * P, H * v, pinceau(BLANC, .34 * o, 2))
        for j in range(5):
            c.drawLine(0, j * H / 4, L * vite((u - j * .03) / .5), j * H / 4, pinceau(BLANC, .22 * o, 2))
        for j, x in enumerate("LMMJVSD"):
            ecrire(c, x, (j + .5) * P, -18, 36, "fin", a=.8 * o, ombre=.5)
        for j, y, h, n, a, k in cases:
            v = t - a
            if v <= 0:
                continue
            z = ressort(v / .5)
            c.save()
            c.translate((j + .5) * P, y + h / 2)
            c.scale(z, z)
            lueur = pinceau(BLANC if k % 2 else acc, .75 * borne(1 - v / .7) * (1 - f))
            lueur.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
            r = skia.Rect.MakeXYWH(-P / 2 + 7, -h / 2, P - 14, h)
            c.drawRoundRect(r, 14, 14, lueur)
            boite(c, -P / 2 + 7, -h / 2, P - 14, h, 14, BLANC if k % 2 else acc, .96 * (1 - f), .3)
            im, _, n = n.rpartition(":")
            if im:
                coller(c, im, 0, -16, 92, 92, 1 - f)
            ecrire(c, n, 0, h / 2 - 16 if im else 11, tenir(n, "gras", 34, P - 26), "gras", NOIR if k % 2 else BLANC, 1 - f, ombre=0)
            c.restore()
        c.restore()
    return {"zone": "torse", "devant": dessus, "texte": 1190, "sons": [(s["a"], "volet", .5)] + [(a, "pose", 1.) for a in q]}


def colonnes(s, acc, g):
    tete, _, corps = s["arg"].partition(":")
    A = items(tete)
    L = [[x.strip() for x in l.split("/")] for l in items(corps)]
    q = instants(s, [x for l in L for x in l])

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        n = len(L)
        y = max(HAUT_LIBRE + 60, g(t)[0] - 70 - n * 128)
        o = vite(u / .5) * (1 - f)
        c.drawLine(540 - 440 * o, y + 26, 540 + 440 * o, y + 26, pinceau(BLANC, .7 * o, 3))
        c.drawLine(540, y + 26, 540, y + 26 + (n * 128 + 20) * o, pinceau(BLANC, .7 * o, 3))
        for j, x in enumerate(A[:2]):
            z = " ".join(x.upper())
            ecrire(c, z, 320 + j * 440, y, tenir(z, "leger", 46, 410), "leger", a=.85 * o)
        for i, l in enumerate(L):
            for j, x in enumerate(l[:2]):
                sortir_du_flou(c, x, 320 + j * 440, y + 134 + i * 124, tenir(x, "chicit", 128, 425), "chicit", t - q[i * 2 + j], f, pos="c")
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"], "volet", .5)]}


def egal(s, acc, g):
    A, B = items(s["arg"], "=")
    a, b = instants(s, [A, B])
    def places(px):
        la, le, lb, e = large(A, "chicit", px), large("=", "chic", px), large(B, "chic", px), px * .26
        return la + le + lb + 2 * e, la + e, la + le + 2 * e
    px = 170 * min(1, 960 / places(170)[0])
    l, xe, xb = places(px)
    X = 540 - l / 2

    def dessous(c, t):
        f, y = fuite(s, t), max(HAUT_LIBRE + px, g(t)[0] - 50)
        sortir_du_flou(c, A, X, y, px, "chicit", t - a, f)
        sortir_du_flou(c, "=", X + xe, y, px, "chic", t - b + .22, f)
        sortir_du_flou(c, B, X + xb, y, px, "chic", t - b, f)
    return {"zone": "haut", "derriere": dessous, "sons": [(b, "tinte", .5)]}


# Un flou puis un seuil : 2 formes proches se collent comme 2 gouttes.
GOUTTE = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 24, -10]


def separe(s, acc, g):
    A, B = items(s["arg"])
    a, b = instants(s, [A, B])
    nom, px = "gras", 84
    px = min(tenir(x, nom, px, 370) for x in (A, B))

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        k, m = ressort(u / .5) * (1 - f), doux((t - max(a, s["a"] + .45)) / .55)
        y, la, lb = g(t)[0] - 130, large(A, nom, px) + 90, large(B, nom, px) + 90
        e = (la + lb) / 2 + 46
        xa, xb = 540 - m * (e - (lb - la) / 2) / 2 - m * (lb - la) / 4, 540 + m * (e + (lb - la) / 2) / 2 - m * (lb - la) / 4
        d = 540 - ((xa - la / 2) + (xb + lb / 2)) / 2 if m else 0
        p = skia.Paint(ImageFilter=skia.ImageFilters.ColorFilter(skia.ColorFilters.Matrix(GOUTTE), skia.ImageFilters.Blur(20, 20)))
        c.saveLayer(skia.Rect.MakeXYWH(0, y - 260, W, 520), p)
        for x, l, coul in ((xa + d, mix(260, la, m), BLANC), (xb + d, mix(260, lb, m), BLANC)):
            h = 150 * k
            c.drawRoundRect(skia.Rect.MakeXYWH(x - l * k / 2, y - h / 2, l * k, h), h / 2, h / 2, pinceau(coul))
        c.restore()
        for x, z, q in ((xa + d, A, a), (xb + d, B, b)):
            ecrire(c, z, x, y + px * .34, px, nom, NOIR, borne((t - max(q, a + .3)) * 5) * m * (1 - f), ombre=0)
    return {"zone": "haut", "derriere": dessous, "sons": [(a + .3, "clic", 1.)]}


def carte(s, acc, g):
    e = [[y.strip() for y in x.split(":")] + ["", ""] for x in items(s["arg"])]
    q = instants(s, [x[1] for x in e])
    q[0] = s["a"]

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        j = max(k for k in range(len(e)) if q[k] <= t or k == 0)
        v = t - q[j]
        k, y = ressort(u / .5), max(HAUT_LIBRE + 130, g(t)[0] - 150)
        c.save()
        c.translate(540, y - f * 500)
        z = k * (1 + .035 * math.sin(math.pi * borne(v / .3)))
        c.scale(z, z)
        boite(c, -430, -125, 860, 250, 44, "#121016", .94, .5, 3, "#6B6675")
        coller(c, e[j][0], -290, 0, 200 * ressort(v / .5), 200 * ressort(v / .5))
        for i, (x, nom, px, yy) in enumerate(((e[j][1], "gras", 78, 0 if not e[j][2] else -14), (e[j][2], "leger", 50, 58))):
            w = v - .05 * i
            sortir_du_flou(c, x, -160, yy + (26 if not e[j][2] else 0), tenir(x, nom, px, 540), nom, w, 0, ombre=0)
        for i in range(len(e)):
            c.drawCircle(392, -(len(e) - 1) * 14 + i * 28, 8, pinceau(acc if i == j else BLANC, 1 if i == j else .4))
        c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(x, "volet", .7) for x in q]}


def moitie(s, acc, g):
    e = [[y.strip() for y in x.split(":")] + [""] for x in items(s["arg"])]
    q = instants(s, [x[1] or x[0] for x in e])
    q[0] = s["a"]
    Y = 1235

    def dessus(c, t):
        u, f = t - s["a"], fuite(s, t, .22)
        h = (1 - vite(u / .4) + f * f) * (H - Y)
        c.save()
        c.translate(0, h)
        c.clipRect(skia.Rect.MakeXYWH(0, Y, W, H - Y))
        for j, x in enumerate(e):
            v = t - q[j]
            if v <= 0 or j + 1 < len(e) and t > q[j + 1] + .4:
                continue
            c.save()
            c.translate((1 - vite(v / .4)) * W if j else 0, 0)
            c.drawRect(skia.Rect.MakeXYWH(0, Y, W, H - Y), pinceau(acc if j % 2 == 0 else "#17141D"))
            c.drawRect(skia.Rect.MakeXYWH(0, Y, W, H - Y), skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(540, Y + 190), 760, [skia.Color(255, 255, 255, 60), skia.Color(0, 0, 0, 70)])))
            r = 1 + .02 * v
            if x[0].startswith("ecran-"):
                im = image(x[0])
                l = 760 * r
                c.save()
                c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(540 - l / 2, Y + 60, l, 1200), 60, 60), True)
                c.drawImageRect(im, skia.Rect.MakeXYWH(540 - l / 2, Y + 60, l, l * im.height() / im.width()), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
                c.restore()
            else:
                z = 400 * ressort(v / .55) * r
                coller(c, x[0], 540, Y + 215, z, z)
            c.restore()
        c.restore()
    return {"zone": "torse", "devant": dessus, "texte": Y - 36, "sons": [(x, "volet", .8) for x in q]}


def document(s, acc, g):
    nom, px = "chic", 104 if len(s["arg"]) < 60 else 84
    l, n = nappe(mots(s, s["arg"]), nom, px, 800)

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        o = vite(u / .5)
        c.save()
        c.translate(540, max(HAUT_LIBRE, g(t)[0] - 100 - n * px) + (1 - o) * 1300 + f * f * 1500)
        c.rotate(-2.4 + 5 * (1 - o))
        boite(c, -470, 0, 940, 1500, 10, "#FBF8F1", 1, .5)
        for m, x, k, a, fort in l:
            y = 70 + (k + .74) * px
            if fort:
                v = vite((t - a) / .3)
                w = large(m, nom, px) + 26
                c.drawRect(skia.Rect.MakeXYWH(x - 13, y - px * .7, w * v, px * .9), pinceau("#FFE14A", .95))
            ecrire(c, m, x, y, px, nom, NOIR, .3 + .7 * borne((t - a) * 6), "g", ombre=0)
        for i in range(14):
            y = 130 + n * px + i * 58
            c.drawRoundRect(skia.Rect.MakeXYWH(-400, y, 800 - 260 * (hasard(i) if i % 4 == 3 else .1 * hasard(i)), 16), 8, 8, pinceau("#CFC9BC"))
        c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"], "papier", 1.)]}


def halo(s, acc, g):
    x = s["arg"]
    p = tenir(x, "noir", 560, 900)
    a0 = instants(s, [x])[0]

    def dessous(c, t):
        u, f = t - a0, fuite(s, t)
        if u <= 0:
            return
        y = max(HAUT_LIBRE + p * .74, g(t)[0] + p * .16)
        L = large(x, "noir", p)
        b = pinceau(acc, 1 - f)
        b.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
        for i in range(16):
            v = vite((u - .1 - .012 * i) / .5)
            r = (p * .2 + p * .2 * hasard(i)) * v * (1 + .05 * math.sin(t * 2 + i))
            w = i * math.tau / 16
            if r > 1:
                c.drawCircle(540 + math.cos(w) * L * .47 * v, y - p * .34 + math.sin(w) * p * .4 * v, r, b)
        k = .6 + .4 * ressort(u / .5)
        c.save()
        c.translate(540, y - p * .34)
        c.scale(k, k)
        ecrire(c, x, 0, p * .34, p, "noir", BLANC, borne(u * 8) * (1 - f), ombre=.25)
        c.restore()
    return {"zone": "haut", "derriere": dessous, "sons": [(a0 + .05, "choc", .9)]}


def ruban(s, acc, g):
    a0 = instants(s, [s["arg"]])[0]
    Y, RX, RY, E = 1330, 590, 120, 54

    def dessus(c, t):
        u, f, v = t - s["a"], fuite(s, t), t - a0
        o = vite(u / .7) * (1 - f)
        if o <= 0:
            return
        # Il glisse, puis se bloque net avec un petit tremblement.
        tour = u * 1.5 if v < 0 else (a0 - s["a"]) * 1.5 + .05 * math.exp(-v * 7) * math.sin(v * 38)
        fin = -math.pi / 2 + math.pi * o

        def pt(w, k):
            return 540 + RX * math.sin(w), Y + RY * math.cos(w) + k * E
        n = 60
        w = [-math.pi / 2 + (fin + math.pi / 2) * i / n for i in range(n + 1)]
        b = skia.PathBuilder().moveTo(*pt(w[0], -1))
        for q in w[1:]:
            b.lineTo(*pt(q, -1))
        for q in reversed(w):
            b.lineTo(*pt(q, 1))
        b = b.close().detach()
        o1 = pinceau("#000000", .45)
        o1.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 22))
        c.save()
        c.translate(0, 16)
        c.drawPath(b, o1)
        c.restore()
        c.drawPath(b, skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(1080, 0)], [skia.Color(196, 156, 34), skia.Color(255, 222, 92), skia.Color(255, 232, 128), skia.Color(255, 222, 92), skia.Color(196, 156, 34)])))
        pas = math.pi / 42
        for i in range(-60, 200):
            q = i * pas - tour
            if -math.pi / 2 < q < fin:
                l = 1. if i % 10 == 0 else .62 if i % 5 == 0 else .36
                x, y = pt(q, -1)
                c.drawLine(x, y, x, y + 2 * E * l * .8, pinceau(NOIR, .9, (7 if i % 10 == 0 else 5) * max(.35, math.cos(q))))
        if v > .1:
            k = ressort((v - .1) / .5) * (1 - f)
            c.save()
            c.translate(540, Y + RY)
            c.scale(k, k)
            c.drawCircle(0, 0, 74, pinceau(BLANC))
            c.drawCircle(0, 0, 62, pinceau("#22C55E"))
            c.drawPath(skia.PathBuilder().moveTo(-27, 2).lineTo(-7, 23).lineTo(29, -20).detach(), pinceau(BLANC, 1, 14))
            c.restore()
    return {"zone": "torse", "devant": dessus, "texte": 1190, "sons": [(s["a"], "papier", .7), (a0 + .1, "bouton", 1.)]}


def couches(s, acc, g):
    A, B = items(s["arg"])
    a, b = instants(s, [A, B])

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        o, m, n = vite(u / .5) * (1 - f), ressort((t - a) / .7), doux((t - b) / .8)
        base, hm, hg = g(t)[0] + 70, mix(150, 262, m) * o, mix(104, 30, n) * o

        def bosse(h, k=1.):
            p = skia.PathBuilder().moveTo(540 - 470 * k, base)
            for i in range(41):
                x = i / 40
                p.lineTo(540 + (x * 2 - 1) * 470 * k, base - h * math.sin(math.pi * x) ** .55)
            return p
        ombre = pinceau("#000000", .35 * o)
        ombre.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 24))
        c.drawPath(bosse(hm + hg).close().detach(), ombre)
        c.drawPath(bosse(hm + hg).close().detach(), pinceau("#FFE7AE", o))
        c.drawPath(bosse(hm, .965).close().detach(), pinceau("#E4475B", o))
        for i in range(1, 7):
            c.drawPath(bosse(hm * i / 7, .965).detach(), pinceau("#FFFFFF", .2 * o, 5))
        z = .8 + .2 * m
        ecrire(c, A, 540, base - hm * .5 + 14, tenir(A, "gras", 92, 600) * z, "gras", BLANC, o * borne((t - a) * 6), ombre=.25)
        ecrire(c, B, 540, base - hm - hg - 24, 88, "main", "#FFE7AE", o * borne((t - b) * 6), ombre=.5)
    return {"zone": "ecran", "derriere": dessous, "sons": [(a, "pose", .9), (b, "souffle", .6)]}


def ralenti(s, acc, g):
    r = instants(s, [s["arg"]])[0]
    n, d1 = 7, max(.6, r - s["a"] - .25)
    d2 = max(.5, (s["z"] - .25 - r) / 3)

    def fait(t):
        """Combien de répétitions sont faites à cet instant."""
        if t < r:
            return min(n, max(0, t - s["a"] - .25) / d1 * n)
        return n + min(3, (t - r) / d2)

    def dessous(c, t):
        u, f, x = t - s["a"], fuite(s, t), fait(t)
        haut = math.sin(math.pi * (x % 1)) if x < 10 else 0
        dur = x >= n
        y = g(t)[0] - 110 - 210 * haut
        k = ressort(u / .5) * (1 - f)
        c.save()
        # Il tremble quand ça devient dur, et il descend de travers.
        c.translate(540 + (7 * math.sin(t * 47) * haut if dur else 0), y)
        c.rotate(4 * math.sin(t * 31) * haut if dur else 0)
        coller(c, "haltere", 0, 0, 330 * k, 330 * k)
        c.restore()

    def dessus(c, t):
        u, f, x = t - s["a"], fuite(s, t), fait(t)
        y = g(t)[1] + 215
        for i in range(10):
            k = ressort((u - i * .025) / .4) * (1 - f)
            l, h = 66, 104 if i >= n else 74
            X = 540 + (i - 4.5) * 88
            boite(c, X - l / 2 * k, y - h / 2 * k, l * k, h * k, 20, "#121016", .8, .3)
            v = borne(x - i)
            if v > 0:
                c.save()
                c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(X - l / 2 * k, y - h / 2 * k, l * k, h * k), 20, 20), True)
                c.drawRect(skia.Rect.MakeXYWH(X - l / 2, y + h / 2 - h * v, l, h * v), pinceau(acc if i >= n else BLANC, 1 - f))
                c.restore()
    return {"zone": "haut", "derriere": dessous, "devant": dessus, "sons": [(s["a"], "clic", .6)] + [(r + i * d2, "pose", .8) for i in range(3)]}


def repete(s, acc, g):
    x, px, n = s["arg"] + "   ", 92, 17
    L = large(x, "gras", px)
    d = max(.8, min(s["z"] - s["a"] - .4, 2.6))

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#0E0C13", .62 * borne(u * 3) * (1 - f)))
        for i in range(n):
            # Au milieu d'abord, puis partout, de plus en plus vite.
            j = abs(i - 4) * 2 + (i > 4)
            v = u - d * (j / n) ** .6
            if v <= 0:
                continue
            y = 170 + i * 112
            pas = (t * (90 + 50 * hasard(i)) * (1 if i % 2 else -1) + hasard(i + 9) * L) % L
            for k in range(-1, int(W / L) + 2):
                ecrire(c, x, k * L + pas, y, px, "gras", acc if i % 4 == 0 else BLANC, borne(v * 6) * (1 - f) * (.95 if i % 4 == 0 else .62), "g", ombre=0)
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"] + d * (abs(i - 4) * 2 / n) ** .6, "touche", .5) for i in (4, 5, 7, 9)]}


def amuses(s, acc, g):
    a = instants(s, [s["arg"]])[0]
    N, T = 10, 150

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        y0 = max(HAUT_LIBRE + 90, g(t)[0] - 270)
        o = ressort(u / .5)
        c.save()
        c.translate(540, y0 + 85 - (1 - o) * 500 - f * 700)
        boite(c, -455, -165, 910, 345, 60, "#F4F1EA", 1, .45, 6, "#D9B65A")
        for i in range(N):
            x, y = (i % 5 - 2) * 172, (i // 5) * 160 - 74
            k = ressort((u - .1 - i * .03) / .4)
            c.save()
            c.translate(x, y)
            c.scale(k, k)
            c.drawCircle(0, 6, 62, pinceau("#000000", .16))
            c.drawCircle(0, 0, 60, pinceau("#D99A4E"))
            c.drawCircle(0, -4, 52, pinceau(("#F7EBCB", "#F2A48C", "#A9CF83")[i % 3]))
            if i % 3 == 0:
                c.drawCircle(-14, -8, 18, pinceau("#E4475B"))
                c.drawCircle(16, 4, 15, pinceau("#E4475B"))
            elif i % 3 == 1:
                c.drawOval(skia.Rect.MakeXYWH(-34, -20, 68, 28), pinceau("#FF7F5C"))
                c.drawCircle(8, -14, 9, pinceau("#4E8B3A"))
            else:
                c.drawCircle(0, -6, 24, pinceau("#FFF7E0"))
                c.drawCircle(0, -6, 12, pinceau("#F5B731"))
            c.restore()
            v = t - a - i * .13
            if v > 0:
                z = ressort(v / .35)
                c.drawCircle(x + 44, y - 42, 34 * z, pinceau(NOIR))
                ecrire(c, str(i + 1), x + 44, y - 27, 42 * z + .1, "gras", BLANC, ombre=0)
        c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"], "volet", .6)] + [(a + i * .13, "clic", .45) for i in range(0, N, 2)]}


def buche(c, x, y, l, glacee):
    """Une bûche de Noël vue de trois quarts, avec le même contour blanc que les autres images."""
    corps, bord, coupe, creme = ("#BFE6F5", "#8CC7E0", "#FFF6F9", "#F58FB4") if glacee else ("#6B3E26", "#4A2817", "#E9C391", "#6B3E26")
    c.save()
    c.translate(x, y)
    c.scale(l / 400, l / 400)
    r = skia.Rect.MakeXYWH(-190, -75, 330, 150)
    bout = skia.Rect.MakeXYWH(78, -75, 112, 150)
    b = pinceau(BLANC, 1, 30)
    for coul, q in (("#000000", None), (BLANC, b)):
        if q is None:
            q = pinceau(coul, .4, 34)
            q.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 14))
        c.drawRoundRect(r, 60, 74, q)
        c.drawOval(bout, q)
        c.drawCircle(-60, -92, 24, q)
    c.drawRoundRect(r, 60, 74, pinceau(corps))
    c.save()
    c.clipRRect(skia.RRect.MakeRectXY(r, 60, 74), True)
    for i in range(6):
        yy = -58 + i * 25
        c.drawPath(skia.PathBuilder().moveTo(-190, yy).cubicTo(-90, yy - 12, -10, yy + 14, 140, yy).detach(), pinceau(bord, .9, 7))
    # La neige : du sucre glace, ou de la chantilly.
    p = skia.PathBuilder().moveTo(-200, -90)
    for i in range(7):
        X = -200 + i * 52
        p.quadTo(X + 13, -20 - 16 * (i % 2), X + 52, -44)
    p.lineTo(170, -90)
    c.drawPath(p.close().detach(), pinceau("#FFFFFF"))
    c.restore()
    c.drawOval(bout, pinceau(bord))
    c.drawOval(bout.makeInset(9, 11), pinceau(coupe))
    sp = skia.PathBuilder().moveTo(134, 0)
    for i in range(1, 90):
        w, q = i * .17, i / 90
        sp.lineTo(134 + 42 * q * math.cos(w), 56 * q * math.sin(w))
    c.drawPath(sp.detach(), pinceau(creme, 1, 11))
    # Le houx.
    for sens in (-1, 1):
        c.save()
        c.translate(-60, -78)
        c.rotate(24 * sens)
        c.drawOval(skia.Rect.MakeXYWH(0 if sens > 0 else -78, -17, 78, 34), pinceau("#2F8F4E"))
        c.drawLine(0, 0, 66 * sens, 0, pinceau("#1F6B38", 1, 4))
        c.restore()
    for dx, dy in ((-12, -84), (10, -88), (-1, -70)):
        c.drawCircle(-60 + dx, dy, 13, pinceau("#E0263C"))
        c.drawCircle(-64 + dx, dy - 4, 4, pinceau(BLANC, .8))
    c.restore()


def buches(s, acc, g):
    A, B = items(s["arg"])
    a, b = instants(s, [A, B])
    a = min(a, b - .35)

    def dessous(c, t):
        f = fuite(s, t)
        for i, (x, q, coul) in enumerate(((A, a, "#2FA8D8"), (B, b, "#B4703A"))):
            u = t - q
            if u <= 0:
                continue
            o, sens = vite(u / .4) * (1 - f), -1 if i == 0 else 1
            c.save()
            c.translate(sens * 560 * (1 - o), 0)
            c.drawRect(skia.Rect.MakeXYWH(i * 540, 0, 540, H), pinceau(coul))
            c.drawRect(skia.Rect.MakeXYWH(i * 540, 0, 540, H), skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, H)], [skia.Color(255, 255, 255, 40), skia.Color(0, 0, 0, 90)])))
            X, y, k = 270 + i * 540, max(HAUT_LIBRE + 100, g(t)[0] - 270), ressort((u - .1) / .55)
            c.save()
            c.translate(X, y)
            c.rotate(3 * math.sin(t * 2.2 + i * 2) + (1 - k) * 30 * sens)
            if k > 0:
                buche(c, 0, 0, 400 * k, i == 0)
            c.restore()
            sortir_du_flou(c, x, X, y + 172, tenir(x, "noir", 84, 480), "noir", u - .1, f, pos="c")
            c.restore()
        if t > b:
            c.drawRect(skia.Rect.MakeXYWH(536, 0, 8, H * vite((t - b) / .4)), pinceau(BLANC, 1 - f))
    return {"zone": "ecran", "derriere": dessous, "sons": [(a, "volet", .9), (b, "volet", .9)]}


def blanc(s, acc, g):
    l = mots(s, s["arg"])
    q = pinceau(acc).getColor()
    clair = sum(((q >> k) & 255) * p for k, p in ((16, .3), (8, .59), (0, .11))) > 165  # du jaune sur blanc ne se lit pas
    tours = ("noir", "chicit", "main", "gras", "serif", "noir")

    def dessus(c, t):
        u, f = t - s["a"], fuite(s, t, .1)
        if u < 0:
            return
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#FDFDFD", 1 - f))
        j = max(k for k in range(len(l)) if l[k][1] <= t or k == 0)
        m, a, _ = l[j]
        v = t - a
        nom = "noir" if j < len(l) - 1 or v > .6 else tours[min(5, int(v / .1))]
        px = tenir(m, nom, 330, 900) * (1 + .04 * v + .16 * (1 - vite(v / .25)))
        ecrire(c, m, 540, 900 + px * .34, px, nom, NOIR if j < len(l) - 1 or clair else acc, 1 - f, ombre=0)
    return {"zone": "bloc", "devant": dessus, "sans": True, "sons": [(s["a"], "souffle", .8), (l[-1][1], "choc", .8)]}


FORMATS = {**AUTRES, **{f.__name__: f for f in (arc, citation, semaine, colonnes, egal, separe, carte, moitie, document, halo, ruban, couches, ralenti, repete, amuses, buches, blanc)}}
