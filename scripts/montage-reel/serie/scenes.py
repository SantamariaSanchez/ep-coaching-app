"""Les formats de la série. Chacun reçoit la scène, la couleur du reel et rend ce qu'il dessine derrière ou devant la personne.

    @papier texte | suite                    feuille scotchée au-dessus de la tête, écrite à la main
    @photos chocolat:le chocolat | pates:les pâtes          1 à 3 images scotchées, avec leur nom
    @versus machine | haltère : stable / libre | ...         2 colonnes qui se remplissent ligne après ligne
    @vraifaux faux                           les 2 étiquettes, la bonne grossit quand il le dit
    @tri je garde | je jette : poulet>1 | chocolat>2         chaque image part dans son camp
    @liste point | point | point             liste numérotée sur la poitrine, elle se remplit
    @etape 2/4 texte                         la rangée de numéros, le bon s'allume
    @question texte                          image floue, la question se tape
    @plein 1 : texte                         plein écran de couleur, nombre ou mot géant
    @geant mot                               1 mot énorme derrière la tête
    @compteur 8>12 kg : texte                un nombre qui change (seulement s'il le dit)
    @courbe monte | descend | plat | yoyo : texte            une courbe tracée à la main
    @craie assiette : texte                  un dessin à la craie sur la poitrine (liste : CRAIES)
    @grille poulet | riz | pain x | glace x  4 à 8 images, celles marquées x sont barrées
    @ecran seance                            le vrai écran de l'appli, dans un téléphone, derrière lui
    @messages texte | texte                  des bulles de verre qui s'empilent
    @pile sais>0 | troisième>3 | montes>5    la pile de plaques d'une machine derrière lui : la goupille va au trou dit, la charge monte et descend (0 : elle cherche)
    @froid                                   le mur gèle, il neige, le givre prend les bords
    @batterie 90>6                           une batterie géante derrière la tête, elle se vide (ou se remplit) au mot dit
    @ecart grand>.3 | remontes>.8            2 colonnes derrière lui, ce qu'on dépense et ce qu'on mange : l'écart s'ouvre ou se referme au mot dit
    @objet haltere                           1 objet énorme qui tombe derrière la tête

Un élément apparaît quand un de ses mots est dit. Sinon ils se répartissent dans la scène.
Tous les textes sont ses mots à lui, raccourcis au besoin, jamais inventés.
"""
import math
import re

import skia

from fiche import VIDES, nu
from outils import *  # noqa: F403

CRAIES = {
    "assiette": ["M540 0m-150 160a150 150 0 1 0 300 0a150 150 0 1 0 -300 0", "M540 50a110 110 0 1 0 1 0", "M320 20v90q0 30 25 30v190M345 20v90M370 20v90q0 30 -25 30", "M735 330v-310q-45 40 -40 170h40"],
    "horloge": ["M540 10a155 155 0 1 0 1 0", "M540 165v-100", "M540 165l75 40", "M540 25v18M540 288v18M400 165h18M664 165h18"],
    "maison": ["M390 165L540 20L690 165", "M425 135V315H655V135", "M505 315V215H575V315"],
    "lit": ["M340 60V310M340 250H750V310M750 250V190Q750 160 710 160H470V250", "M370 160h70q20 0 20 25v20h-90z"],
    "coeur": ["M540 310Q350 190 385 85Q430 0 540 100Q650 0 695 85Q730 190 540 310Z"],
    "haltere": ["M430 165H650", "M385 75H430V255H385ZM340 110H385V220H340Z", "M650 75H695V255H650ZM695 110H740V220H695Z"],
    "escalier": ["M330 310H430V240H530V170H630V100H730V30", "M640 60l90 -45M690 5l45 8l-12 45"],
    "calendrier": ["M390 50H690V310H390Z", "M390 120H690", "M455 25V75M625 25V75", "M440 170h30M525 170h30M610 170h30M440 240h30M525 240h30"],
    "balance": ["M540 30V300M450 305H630", "M380 80H700", "M380 80l-55 120h110zM700 80l-55 120h110z"],
    "boucle": ["M680 110A155 155 0 1 0 690 215", "M690 30l-6 85l-84 -8"],
    "coche": ["M400 170L510 280L700 50"],
    "croix": ["M420 50L660 290", "M660 50L420 290"],
    "fleche": ["M330 260Q540 300 720 80", "M620 85L722 76L715 180"],
    "cerveau": ["M540 60Q470 0 420 60Q350 70 370 145Q330 210 395 245Q430 320 540 285V60", "M540 60Q610 0 660 60Q730 70 710 145Q750 210 685 245Q650 320 540 285", "M430 130q40 -10 50 30M650 130q-40 -10 -50 30M440 215q35 15 60 -15M640 215q-35 15 -60 -15"],
    "bouteille": ["M505 20H575V75Q620 100 620 150V290Q620 315 595 315H485Q460 315 460 290V150Q460 100 505 75Z", "M462 190H618"],
}
HAUT_LIBRE = 190  # au-dessus, Instagram pose ses boutons


def items(s, sep="|"):
    return [x.strip() for x in s.split(sep) if x.strip()]


def instants(s, textes):
    """Quand chaque élément est dit."""
    d, z, out, i = s["dits"], s["z"], [], 0
    # « d'écartement » s'écrit « decartement » une fois nettoyé : on l'accepte aussi quand la fiche dit « écartement »
    d = [(x[len(p):] if (p := next((p for p in ("l", "d", "s", "t", "n", "qu") if x.startswith(p) and x[len(p):] in {nu(m) for y in textes for m in y.split()}), "")) else x, v) for x, v in d]
    for k, x in enumerate(textes):
        w = {q for q in map(nu, x.split()) if q and q not in VIDES} or {nu(x)}
        j = next((j for j in range(i, len(d)) if any(d[j][0] == q or len(q) > 4 and d[j][0][:5] == q[:5] for q in w)), None)
        out.append(None if j is None else d[j][1])
        i = i if j is None else j + 1
    n = len(out)
    for k in range(n):
        if out[k] is None:
            av = out[k - 1] if k else None
            su = next((out[q] for q in range(k + 1, n) if out[q] is not None), None)
            out[k] = s["a"] + .05 if av is None else av + min(.55, ((su or z - .5) - av) / 2)
    return [max(s["a"], q - .08) for q in out]


def fuite(s, t, d=.2):
    return borne((t - s["z"] + d) / d)


def feuille(c, x, y, l, h, rot, k=1., a=1., papier="#FBF7EE"):
    """Feuille scotchée, avec son ombre. Rend la main dans le repère de la feuille, centre à 0."""
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(k, k)
    boite(c, -l / 2, -h / 2, l, h, 5, papier, a, .42)
    boite(c, -52, -h / 2 - 24, 104, 40, 3, "#E6D7A4", a * .82)


def papier(s, acc, g):
    l = items(s["arg"])
    q = instants(s, l)
    px = [tenir(x, "main", 118 if i == 0 else 84, 700) for i, x in enumerate(l)]
    lg, ht = max(large(x, "main", p) for x, p in zip(l, px)) + 110, sum(p * .98 for p in px) + 66

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        k = ressort(u / .5)
        y = max(HAUT_LIBRE + ht / 2 + 30, g(t)[0] - ht / 2 - 26)
        feuille(c, 540, y - (1 - vite(u / .3)) * 120 - f * 260, lg, ht, -1.6 + (1 - k) * 9, .86 + .14 * k, borne(u * 9) * (1 - f))
        b = -ht / 2 + 26
        for x, p, a in zip(l, px, q):
            b += p * .92
            v = (t - a) / .28
            ecrire(c, x, 0, b, p, "main", NOIR, borne(v * 1.6) * (1 - f), ombre=0, n=1 + len(x) * borne(v * 1.1))
        c.restore()
    return {"zone": "haut", "derriere": dessous, "sons": [(s["a"], "papier", .8)] + [(a, "clic", .5) for a in q[1:]]}


def photos(s, acc, g):
    l = [(x.split(":") + [""])[:2] for x in items(s["arg"])]
    q, n = instants(s, [b or a for a, b in l]), len(l)
    T = {1: 310, 2: 290, 3: 280}.get(n, 250)
    X = [540 + (i - (n - 1) / 2) * (T + (90 if n == 2 else 34)) for i in range(n)]

    def dessous(c, t):
        f = fuite(s, t)
        for i, ((im, nom), a) in enumerate(zip(l, q)):
            u = t - a
            if u <= 0:
                continue
            k, h = ressort(u / .55), T * 1.08
            y = max(HAUT_LIBRE + h / 2 + 4, g(t)[0] - h / 2 - 26) + (i % 2) * 16
            feuille(c, X[i], y - (1 - vite(u / .28)) * 420 - f * 700, T, h, (-3.2, 2.4, -1.8, 3)[i % 4] + (1 - k) * 16, 1, borne(u * 12))
            boite(c, -T / 2 + 14, -h / 2 + 14, T - 28, T - 62, 3, "#F3D9DF")
            coller(c, im.strip(), 0, -h / 2 + 14 + (T - 62) / 2, T - 60, T - 84)
            ecrire(c, nom.strip(), 0, h / 2 - 22, tenir(nom.strip(), "main", 64, T - 30), "main", NOIR, ombre=0)
            c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(a, "punaise", .8) for a in q]}


def versus(s, acc, g):
    tete, _, corps = s["arg"].partition(":")
    H2, L = items(tete), [[y.strip() for y in x.split("/")] for x in items(corps)]
    plats = [y for x in L for y in x if y]
    q = instants(s, H2 + plats)
    dit = dict(zip(plats, q[2:]))

    def dessous(c, t):
        f, h = fuite(s, t), 110 + 74 * len(L)
        y = max(HAUT_LIBRE + 14, g(t)[0] - h - 6)
        for j, x in enumerate(H2[:2]):
            u, cx = t - s["a"] - j * .12, 300 + j * 480
            k = vite(u / .35)
            b = tenir(x, "gras", 76, 410)
            l = large(x, "gras", b) + 56
            boite(c, cx - l / 2 + (1 - k) * (j * 2 - 1) * 500, y - f * 300, l, 96, 22, acc if j == 0 else BLANC, borne(u * 9) * (1 - f), .3)
            ecrire(c, x, cx + (1 - k) * (j * 2 - 1) * 500, y + 73 - f * 300, b, "gras", BLANC if j == 0 else NOIR, borne(u * 9) * (1 - f), ombre=0)
            for i, r in enumerate(L):
                if j < len(r) and r[j]:
                    v = (t - dit[r[j]]) / .32
                    ecrire(c, r[j], cx, y + 160 + i * 74 + (1 - vite(v)) * 34, tenir(r[j], "fin", 62, 420), "fin", a=borne(v * 2) * (1 - f), flou=(0, (1 - vite(v)) * 8))
        tracer(c, f"M540 {y + 6}V{y + h - 6}", (t - s["a"]) / .5, BLANC, 6, t * 10, .75 * (1 - f))
    return {"zone": "haut", "derriere": dessous, "sons": [(a, "volet", .7) for a in [s["a"]] + q[2:]]}


def vraifaux(s, acc, g):
    bon = 1 if nu(s["arg"]).startswith("faux") else 0
    r = [a for m, a in s["dits"] if m == ("vrai", "faux")[bon]]
    r = (r[-1] if r else s["z"] - .8) - .05

    def dessous(c, t):
        f, y = fuite(s, t), max(HAUT_LIBRE + 80, g(t)[0] - 130)
        v = ressort((t - r) / .5) if t > r else 0
        for j, x in enumerate(("VRAI", "FAUX")):
            u = t - s["a"] - j * .09
            k = ressort(u / .5) * (1 + .42 * v if j == bon else 1 - .34 * v)
            if u <= 0 or f >= 1:
                continue
            c.save()
            c.translate(540 + (j * 2 - 1) * (190 + 24 * v), y - f * 300)
            c.rotate((-4 if j == bon else 3) * v)
            c.scale(k, k)
            coul = (("vert", "rouge")[j] if j == bon and v else BLANC)
            boite(c, -150, -66, 300, 132, 24, coul, 1 - f, .34)
            ecrire(c, x, 0, 34, 96, "noir", BLANC if coul != BLANC else NOIR, (1 - f) * (1 if j == bon else 1 - .45 * v), ombre=0)
            c.restore()
    return {"zone": "haut", "derriere": dessous, "sons": [(s["a"], "volet", .7), (r, "tinte" if bon == 0 else "choc", .8)]}


def tri(s, acc, g):
    tete, _, corps = s["arg"].partition(":")
    noms, L = items(tete), [x.rsplit(">", 1) for x in items(corps)]
    q = instants(s, [a for a, _ in L])

    def dessous(c, t):
        f, y = fuite(s, t), max(HAUT_LIBRE + 60, g(t)[0] - 240)
        u = vite((t - s["a"]) / .4)
        for j, x in enumerate(noms[:2]):
            X = 60 + j * 490 + (1 - u) * (j * 2 - 1) * 600
            boite(c, X, y - f * 500, 470, 210, 30, "#0E0C12", .72 * (1 - f), .3, 5, ("vert", "rouge")[j])
            l = large(x, "gras", 50) + 44
            boite(c, X + 235 - l / 2, y - 36 - f * 500, l, 70, 18, ("vert", "rouge")[j], 1 - f)
            ecrire(c, x, X + 235, y + 15 - f * 500, 50, "gras", a=1 - f, ombre=0)
        rang = [0, 0]
        for i, ((im, camp), a) in enumerate(zip(L, q)):
            j = int(camp) - 1
            r = rang[j]
            rang[j] += 1
            v = t - a
            if v <= 0:
                continue
            p, T = doux((v - .5) / .3), 134 if len(L) < 7 else 100
            x1 = 60 + j * 490 + 80 + r * (T + 14)
            k = ressort(v / .45)
            coller(c, im.strip(), mix(540, x1, p), mix(y + 60, y + 124, p) - f * 500 - math.sin(p * math.pi) * 90, mix(300, T, p) * k, mix(300, T, p) * k, 1 - f)
    return {"zone": "haut", "derriere": dessous, "sons": [(s["a"], "volet", .7)] + [x for a in q for x in ((a, "clic", .8), (a + .74, "pose", .7))]}


def mix(a, b, k):
    return a + (b - a) * k


def liste(s, acc, g):
    l = items(s["arg"])
    q = instants(s, l)

    def dessus(c, t):
        f, y = fuite(s, t), g(t)[1] + 245
        o = vite((t - s["a"]) / .35)
        boite(c, 70 - f * 1100, y - 86 + (1 - o) * 80, 940, 84 * len(l) + 42, 34, "#0E0C12", .62 * o, .25)
        for i, (x, a) in enumerate(zip(l, q)):
            u = vite((t - s["a"] - i * .06) / .4)
            v = (t - a) / .3
            Y, on = y + i * 84, t >= a and (i + 1 >= len(q) or t < q[i + 1])
            X = 110 - (1 - u) * 300 - f * 700
            c.drawCircle(X + 30, Y - 20, 31, pinceau(acc if on else BLANC, (1 if v > 0 else .4) * u))
            ecrire(c, str(i + 1), X + 30, Y - 4, 46, "gras", BLANC if on else NOIR, u, ombre=0)
            if v < 1:
                boite(c, X + 86, Y - 2, 640, 4, 2, BLANC, .35 * u * (1 - borne(v)))
            ecrire(c, x, X + 86, Y, tenir(x, "gras", 60, 720), "gras", a=borne(v * 3), pos="g", n=1 + len(x) * borne(v))
    return {"zone": "torse", "devant": dessus, "sons": [(s["a"], "volet", .6)] + [(a, "touche", .7) for a in q]}


def etape(s, acc, g):
    r, _, x = s["arg"].partition(" ")
    i, n = map(int, r.split("/"))

    def dessus(c, t):
        f, y, u = fuite(s, t), g(t)[1] + 170, t - s["a"]
        for j in range(n):
            k = vite((u - j * .04) / .3)
            on = j + 1 == i and u > .22
            z = 1 + (.35 * ressort((u - .22) / .4) if on else 0)
            X = 540 + (j - (n - 1) / 2) * 98
            boite(c, X - 36 * z, y - 36 * z - (1 - k) * 60, 72 * z, 72 * z, 36 * z, acc if on else "#17141C", k * (1 - f) * (1 if on else .7), .2 if on else 0, 0 if on else 3, "#FFFFFF")
            ecrire(c, str(j + 1), X, y + 17 * z - (1 - k) * 60, 48 * z, "gras", a=k * (1 - f) * (1 if on else .7), ombre=0)
        v = vite((u - .3) / .35)
        ecrire(c, x, 540, y + 150 + (1 - v) * 40, tenir(x, "noir", 104, 860), "noir", a=borne((u - .3) * 6) * (1 - f), flou=(0, (1 - v) * 12))
    return {"zone": "torse", "devant": dessus, "sans": True, "sons": [(s["a"], "volet", .6), (s["a"] + .22, "bouton", .8)]}


def question(s, acc, g):
    l = couper(s["arg"], "gras", 74, 800)
    n = sum(map(len, l))
    d = max(.5, min(s["z"] - s["a"] - .5, n * .05))

    def dessus(c, t):
        f, k = fuite(s, t), n * borne((t - s["a"] - .1) / d)
        for i, x in enumerate(l):
            m = min(len(x), int(k))
            k -= len(x)
            if m > 0:
                w, y = large(x, "gras", 74), 900 + (i - len(l) / 2) * 98
                v = float(large(x[:m], "gras", 74))
                boite(c, 540 - w / 2 - 22, y - 72, v + 44, 98, 12, NOIR, 1 - f)
                ecrire(c, x, 540 - w / 2, y, 74, "gras", a=1 - f, pos="g", ombre=0, n=m)
    return {"zone": "bloc", "devant": dessus, "sans": True, "flou": True, "sons": [(s["a"] + .1 + i * d / 5, "touche", .5) for i in range(5)]}


def plein(s, acc, g):
    gros, _, x = s["arg"].partition(":")
    gros, x = gros.strip(), x.strip()
    p = tenir(gros, "noir", 1500 if len(gros) == 1 else 700, 900)
    q = 92 if len(x) > 14 else tenir(x, "gras", 250, 800) if x else 0
    l = couper(x, "gras", q, 860) if x else []

    def dessus(c, t):
        u, f = t - s["a"], fuite(s, t, .16)
        o = vite(u / .22) * (1 - f)
        if o <= 0:
            return
        c.save()
        c.clipRect(skia.Rect.MakeXYWH(0, H * (1 - vite(u / .22)) - f * H, W, H))
        c.drawPaint(pinceau(acc))
        m = skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(540, 760), 1250, [skia.Color(255, 255, 255, 70), skia.Color(0, 0, 0, 90)]))
        c.drawPaint(m)
        k = 1 + .05 * u + .25 * (1 - vite(u / .45))
        c.save()
        c.translate(540, 900)
        c.scale(k, k)
        ecrire(c, gros, 0, p * .36, p, "noir", BLANC if not x else "#000000", 1 if not x else .24, flou=(max(0, 9 * (1 - u * 3)),) * 2 if u < .33 else (0, 0), ombre=.2)
        c.restore()
        for i, y in enumerate(l):
            v = (u - .16 - i * .1) / .35
            ecrire(c, y, 540, 900 + q * .34 + (i - (len(l) - 1) / 2) * q * 1.08 + (1 - vite(v)) * 70, q, "gras", a=borne(v * 3), flou=(0, (1 - vite(v)) * 16))
        c.restore()
    return {"zone": "bloc", "devant": dessus, "sans": True, "sons": [(s["a"], "souffle", .8), (s["a"] + .16, "choc", .7)]}


def geant(s, acc, g):
    x = s["arg"]
    p = tenir(x, "noir", 760, 1010)
    a0 = instants(s, [x])[0]

    def dessous(c, t):
        u, f = t - a0, fuite(s, t)
        y = max(HAUT_LIBRE + p * .74, g(t)[0] + p * .24)
        X = 540 - large(x, "noir", p) / 2
        for i, l in enumerate(x):
            v = vite((u - i * .035) / .38)
            ecrire(c, l, X + large(x[: i + 1], "noir", p) - large(l, "noir", p), y + (1 - v) * p * .9 - f * 500, p, "noir", acc, borne((u - i * .035) * 10) * (1 - f), "g", (0, (1 - v) * 26 + f * 20))
    return {"zone": "haut", "derriere": dessous, "sons": [(a0, "choc", .8)]}


def compteur(s, acc, g):
    v, _, x = s["arg"].partition(":")
    a, b = v.split(">")
    b = b.strip()
    chiffre = b.split(" ")[0]
    suffixe = b[len(chiffre):]
    A, B = float(a.replace(",", ".")), float(chiffre.replace(",", "."))
    dec = len(chiffre.split(",")[1]) if "," in chiffre else 0
    # Le compte doit être fini avant que le reel se termine.
    t0 = max(s["a"] + .3, min(instants(s, [b])[0], s["dits"][-1][1] - .5))

    def dessus(c, t):
        u, f = t - s["a"], fuite(s, t)
        k, m = ressort(u / .5), doux((t - t0) / .6)
        txt = f"{mix(A, B, m):.{dec}f}".replace(".", ",") + suffixe
        y = g(t)[1] + 256
        z = 1 + .16 * math.sin(math.pi * borne((t - t0 - .45) / .3))
        c.save()
        c.translate(540, y)
        c.scale(k * z, k * z)
        l = large(txt, "noir", 150) + 110
        boite(c, -l / 2, -110, l, 190, 46, acc if m >= 1 else BLANC, 1 - f, .4)
        ecrire(c, txt, 0, 38, 150, "noir", BLANC if m >= 1 else NOIR, 1 - f, ombre=0)
        c.restore()
        ecrire(c, x.strip(), 540, y + 158, tenir(x.strip(), "fin", 64, 800), "fin", a=borne(u * 4) * (1 - f))
    return {"zone": "torse", "devant": dessus, "sons": [(s["a"], "volet", .7), (t0 + .5, "tinte", .8)]}


def courbe(s, acc, g):
    v, _, x = s["arg"].partition(":")
    d = {"monte": "M190 300C330 290 420 250 520 210S700 60 880 20", "descend": "M190 30C330 40 420 110 540 170S760 290 880 300", "plat": "M190 170C330 150 420 190 540 168S760 180 880 170", "yoyo": "M190 170C260 20 300 20 370 170S480 320 550 170S660 20 730 170S830 320 880 190"}[v.strip()]
    fin = {"monte": (880, 20), "descend": (880, 300), "plat": (880, 170), "yoyo": (880, 190)}[v.strip()]
    dur = max(.8, min(2.2, s["z"] - s["a"] - .8))

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        c.save()
        c.translate(0, max(HAUT_LIBRE + 10, g(t)[0] - 330) - f * 400)
        tracer(c, "M150 0V330H930", u / .4, BLANC, 7, t * 8, .8 * (1 - f))
        tracer(c, d, (u - .3) / dur, acc, 20, t * 8, 1 - f)
        if u - .3 > dur:
            c.drawCircle(*fin, 24 * ressort((u - .3 - dur) / .4), pinceau(BLANC, 1 - f))
        c.restore()
        ecrire(c, x.strip(), 540, g(t)[1] + 260, tenir(x.strip(), "main", 110, 800), "main", a=borne((u - .4) * 4) * (1 - f))
    return {"zone": "haut", "derriere": dessous, "sons": [(s["a"], "papier", .6), (s["a"] + .3 + dur, "tinte", .7)]}


def craie(s, acc, g):
    v, _, x = s["arg"].partition(":")
    if v.strip() not in CRAIES:
        raise SystemExit(f"Dessin inconnu : {v.strip()}. Au choix : {', '.join(CRAIES)}")
    d = CRAIES[v.strip()]
    if v.strip() == "horloge" and re.search(r"\b(midi|minuit)\b", x):
        d = [q.replace("l75 40", "l5 -66") for q in d]
    a1 = instants(s, [x])[0] if x.strip() else 0

    def dessus(c, t):
        u, f = t - s["a"], fuite(s, t)
        c.save()
        c.translate(0, g(t)[1] + 120)
        for i, q in enumerate(d):
            tracer(c, q, (u - i * .16) / .5, BLANC if i else acc, 11, t * 8, 1 - f)
        c.restore()
        w = (t - a1) / .35
        ecrire(c, x.strip(), 540, g(t)[1] + 540, tenir(x.strip(), "main", 110, 800), "main", a=borne(w * 2) * (1 - f), n=1 + len(x) * borne(w))
    return {"zone": "torse", "devant": dessus, "sans": True, "sons": [(s["a"] + i * .16, "papier", .5) for i in range(0, len(d), 2)]}


def grille(s, acc, g):
    l = [(x[:-2].strip(), True) if x.endswith(" x") else (x, False) for x in items(s["arg"])]
    q, col = instants(s, [a for a, _ in l]), 4 if len(l) > 6 or len(l) == 4 else 3
    T = 190 if col == 4 else 210

    def dessous(c, t):
        f, li = fuite(s, t), math.ceil(len(l) / col)
        y0 = max(HAUT_LIBRE + 10, g(t)[0] - li * (T + 18) + 40)
        for i, ((im, non), a) in enumerate(zip(l, q)):
            u = t - s["a"] - i * .05
            k = ressort(u / .45)
            x, y = 540 + (i % col - (col - 1) / 2) * (T + 18), y0 + T / 2 + (i // col) * (T + 18) - f * 600
            on = t >= a
            boite(c, x - T / 2 * k, y - T / 2 * k, T * k, T * k, 34, BLANC, (.94 if on else .5) * (1 - f), .25)
            coller(c, im, x, y, (T - 34) * k, (T - 34) * k, (1 if on else .45) * (1 - f))
            if non and on:
                for j, r in enumerate(("M-60 -60L60 60", "M60 -60L-60 60")):
                    c.save()
                    c.translate(x, y)
                    tracer(c, r, (t - a - .12 - j * .1) / .16, "rouge", 20, t * 8, 1 - f)
                    c.restore()
    return {"zone": "haut", "derriere": dessous, "sons": [(s["a"], "volet", .7)] + [(a + .12, "touche" if n else "clic", .7) for a, (_, n) in zip(q, l)]}


def ecran(s, acc, g):
    nom = "ecran-" + s["arg"].split()[0]
    im = image(nom)
    l = 700
    h = l * im.height() / im.width()

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        k = vite(u / .5)
        y = HAUT_LIBRE + 20 + (1 - k) * 900 + f * 1400 - 12 * u
        c.save()
        c.translate(540, y)
        c.rotate((1 - k) * 9 - 2)
        boite(c, -l / 2 - 18, -18, l + 36, h + 36, 84, "#0C0B10", 1, .5, 4, "#5A5560")
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-l / 2, 0, l, h), 68, 68), True)
        c.drawImageRect(im, skia.Rect.MakeXYWH(-l / 2, 0, l, h), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"] + .1, "souffle", .7)]}


def messages(s, acc, g):
    l = items(s["arg"])
    q = instants(s, l)

    def dessous(c, t):
        f = fuite(s, t)
        n = sum(t >= a for a in q)
        for i, (x, a) in enumerate(zip(l, q)):
            u = t - a
            if u <= 0:
                continue
            k = ressort(u / .5)
            apres = sum(vite((t - b) / .4) for b in q[i + 1:])
            y = max(HAUT_LIBRE + 70, g(t)[0] - 80) - apres * 142 - f * 400 + (1 - vite(u / .3)) * 160
            if apres > 2.6:
                continue
            p = tenir(x, "fin", 60, 720)
            w = large(x, "fin", p) + 90
            X = (90 if i % 2 == 0 else 990 - w)
            al = borne(u * 8) * (1 - f)
            boite(c, X, y - 62, w * k, 124, 46, BLANC if i % 2 == 0 else acc, .93 * al, .3, 3, BLANC)
            ecrire(c, x, X + 45, y + p * .34, p, "fin", NOIR if i % 2 == 0 else BLANC, al * borne((u - .08) * 9), "g", ombre=0)
        return n
    return {"zone": "haut", "derriere": dessous, "sons": [(a, "bouton", .8) for a in q]}


def objet(s, acc, g):
    im = s["arg"].split()[0]
    a0 = instants(s, [im])[0]

    def dessous(c, t):
        u, f = t - a0, fuite(s, t)
        if u <= 0:
            return
        T = 620
        ch = min(1, u / .24)
        y = g(t)[0] - 40
        c.save()
        c.translate(540, y - (1 - ch * ch) * 1000 - f * 1200)
        c.rotate(6 * math.sin(u * 1.6) + (1 - ressort(u / .7)) * 22)
        e = .13 * math.exp(-max(0, u - .24) * 8) * math.cos(max(0, u - .24) * 26) if u > .24 else 0
        c.scale(1 + e, 1 - e)
        for i in range(14):
            r = hasard(i)
            p = pinceau(acc if i % 3 else BLANC, borne(2.2 - u * 2) * (u > .24))
            d = 330 + 520 * vite((u - .24) / .8) * (.5 + r)
            c.drawCircle(math.cos(i * .45) * d, math.sin(i * .45) * d * .7, 6 + 14 * r, p)
        coller(c, im, 0, 0, T, T)
        c.restore()
    return {"zone": "haut", "derriere": dessous, "sons": [(a0 + .22, "choc", .9)]}


def pile(s, acc, g):
    e = [(w.strip(), int(n)) for w, n in (x.rsplit(">", 1) for x in items(s["arg"]))]
    q = instants(s, [w for w, _ in e])
    # Si le 2e trou arrive vite, la goupille est déjà dans le 1er quand la pile apparaît.
    q[0] = s["a"] + (0 if not e[0][1] else -.5 if len(e) > 1 and q[1] - s["a"] < 1.6 else .3)
    Y0, P, E, N = 215, 106, 94, 10

    def dessous(c, t):
        f = fuite(s, t, .25)
        j = max([k for k in range(len(e)) if q[k] <= t], default=0)
        n, av, u = e[j][1], e[j - 1][1] if j else e[0][1], t - q[j]
        flotte = 4.5 + 3.4 * math.sin((t - s["a"]) * 4.6)
        if not n:
            niv, sort, pris, haut = flotte, 1, 0, 0
        else:
            niv = mix(av or flotte, n, doux((u - .08) / .28))
            sort = 1 - vite((u - .36) / .14)
            pris = n if u > .42 else 0
            haut = 46 * (.5 - .5 * math.cos(max(0, u - .7) * 5.6))
        for x in (330, 750):
            c.drawRect(skia.Rect.MakeXYWH(x - 9, 0, 18, 1500), pinceau("#D9DCE6", .75 * (1 - f)))
        c.drawRect(skia.Rect.MakeXYWH(535, 0, 10, Y0 - haut), pinceau("#16141C", 1 - f))
        choc = 9 * math.exp(-max(0, u - .42) * 9) * math.sin(max(0, u - .42) * 50) if n else 0
        for i in range(N, 0, -1):
            v = t - s["a"] - (N - i) * .028
            if v <= 0:
                continue
            y = Y0 + (i - 1) * P - (1 - vite(v / .26)) * 900 + f * f * 1700
            on = i <= pris
            y += (choc - haut) if on else 0
            boite(c, 110, y, 860, E, 16, acc if on else "#1B1922", 1, .3)
            c.drawRect(skia.Rect.MakeXYWH(126, y + 5, 828, 4), pinceau(BLANC, .4 if on else .16))
            ecrire(c, str(i), 178, y + 69, 62, "noir", BLANC, 1 if on else .55, ombre=0)
            c.drawCircle(918, y + E / 2, 15, pinceau("#07060A"))
        if t - s["a"] > .3:
            y = Y0 + (niv - 1) * P + E / 2 + f * f * 1700 + (choc - haut if pris else 0)
            x = 918 + sort * 28
            c.drawRoundRect(skia.Rect.MakeXYWH(x, y - 9, 92, 18), 9, 9, pinceau("#E9ECF4"))
            c.drawCircle(x + 92, y, 40, pinceau(BLANC))
            c.drawCircle(x + 92, y, 23, pinceau(acc))
    sons = [(s["a"] + .2, "choc", .7)] + [(x + .42, "bouton", 1.) for x, (_, n) in zip(q, e) if n]
    return {"zone": "ecran", "derriere": dessous, "sons": sons}


def flocon(c, x, y, r, a, tour):
    p = pinceau(BLANC, a, max(2.5, r * .13))
    for k in range(6):
        w = tour + k * math.pi / 3
        dx, dy = math.cos(w), math.sin(w)
        c.drawLine(x, y, x + dx * r, y + dy * r, p)
        for q in (-.7, .7):
            c.drawLine(x + dx * r * .6, y + dy * r * .6, x + dx * r * .6 + math.cos(w + q) * r * .34, y + dy * r * .6 + math.sin(w + q) * r * .34, p)


def froid(s, acc, g):
    def neige(c, t, de, n, bords):
        u, f = t - s["a"], fuite(s, t, .3)
        for i in range(de, de + n):
            r = 14 + 40 * hasard(i + 3) ** 2
            x = 1080 * hasard(i * 7 + 1)
            if bords:
                x = x * .17 if i % 2 else 1080 - x * .17
            y = (hasard(i * 3) * 2100 + u * (260 + 9 * r)) % 2100 - 90
            flocon(c, x + 26 * math.sin(u * 1.7 + i), y, r, .9 * borne(u * 3 - hasard(i)) * (1 - f), u * (.8 if i % 2 else -.8) + i)

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .3)
        k = vite(u / .5) * (1 - f)
        p = skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, 1500)], [skia.ColorSetA(skia.Color(18, 74, 150), int(235 * k)), skia.ColorSetA(skia.Color(120, 196, 240), int(225 * k))]))
        c.drawRect(skia.Rect.MakeWH(1080, 1920), p)
        neige(c, t, 0, 34, False)

    def dessus(c, t):
        k = vite((t - s["a"] - .15) / 1.1) * (1 - fuite(s, t, .3))
        b = skia.ColorSetA(skia.Color(226, 244, 255), int(225 * k))
        for i in range(46):
            # Le givre : des éclats qui poussent depuis les bords.
            h = hasard(i * 5)
            y, r = 1920 * i / 45, (70 + 130 * hasard(i * 11)) * k
            for x, w in ((0, 1), (1080, -1)):
                q = skia.PathBuilder().moveTo(x, y - 46).lineTo(x + w * r, y + 60 * (h - .5)).lineTo(x, y + 46).close().detach()
                c.drawPath(q, skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([skia.Point(x, 0), skia.Point(x + w * 200, 0)], [b, skia.ColorSetA(skia.Color(226, 244, 255), 0)])))
        neige(c, t, 40, 12, True)
    return {"zone": "bloc", "derriere": dessous, "devant": dessus, "sons": [(s["a"], "souffle", 1.)]}


def batterie(s, acc, g):
    a, b = (float(x) for x in s["arg"].split(">"))
    t0 = s["a"] + .35

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t)
        k, n = ressort(u / .5), mix(a, b, doux((t - t0) / .9))
        L, H = 760, 300
        y = max(HAUT_LIBRE + H / 2 + 20, g(t)[0] - H / 2 - 20)
        coul = "#22C55E" if n > 50 else "#FFC91F" if n > 24 else "#F0323C"
        alerte = .5 + .5 * math.sin(t * 11) if n < 24 and b < a else 1
        c.save()
        c.translate(525 + (4 * math.sin(t * 60) if n < 24 and t - t0 < 1.3 else 0), y - f * 700)
        c.scale(k, k)
        boite(c, L / 2 + 14, -55, 40, 110, 16, BLANC, 1, .3)
        boite(c, -L / 2, -H / 2, L, H, 62, "#16141C", .82, .4, 14, BLANC)
        l = max(46, (L - 68) * n / 100)
        boite(c, -L / 2 + 34, -H / 2 + 34, l, H - 68, 34, coul, .35 + .65 * alerte)
        ecrire(c, f"{n:.0f}", 0, 62, 178, "noir", BLANC, ombre=.3)
        c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"], "volet", .8), (t0 + .7, "casse" if b < a else "tinte", .8)]}


def ecart(s, acc, g):
    e = [(w.strip(), float(n)) for w, n in (x.rsplit(">", 1) for x in items(s["arg"]))]
    q = instants(s, [w for w, _ in e])

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .25)
        k, m = vite(u / .5) * (1 - f), .92
        for x, (_, v) in zip(q, e):
            m = mix(m, v, vite((t - x) / .45) if t > x else 0)
        bas, H = 1330, 1010
        for x, h, coul, im in ((60, 1, BLANC, "flamme"), (780, m, acc, "bol")):
            y = bas - H * h * k
            boite(c, x, y, 240, bas - y + 300, 44, coul, 1, .3)
            coller(c, im, x + 120, y + 118, 176, 176)
        haut, y = bas - H * k, bas - H * m * k
        for i in range(27):
            c.drawRoundRect(skia.Rect.MakeXYWH(316 + i * 28, haut - 4, 16, 8), 4, 4, pinceau(BLANC, .9 * k))
        if y - haut > 120:
            x, p = 900, pinceau(BLANC, k, 13)
            a1, a2 = haut + 26, y - 24
            c.drawLine(x, a1, x, a2, p)
            for yy, w in ((a1, 1), (a2, -1)):
                c.drawLine(x, yy, x - 30, yy + w * 32, p)
                c.drawLine(x, yy, x + 30, yy + w * 32, p)
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"], "volet", .8)] + [(x, "souffle", 1.) for x in q]}


FORMATS = {f.__name__: f for f in (papier, photos, versus, vraifaux, tri, liste, etape, question, plein, geant, compteur, courbe, craie, grille, ecran, messages, objet, pile, froid, batterie, ecart)}
