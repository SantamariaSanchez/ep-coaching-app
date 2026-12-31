"""Ce qui bouge dans les cartes : de petites interfaces et des schémas dessinés, jamais une icône ni un objet 3D (Emmanuel, 31/12/2026 : « arrête avec tes emoji et icônes, dans tes références y a pas ça »).

Relevé sur le créateur aux 10 principes et ariane.gif : chaque carte rejoue ce que dit la phrase. Coupe le son, tu comprends encore. Les mots écrits dedans sont les siens.

    barres tu manges > tu dépenses      2 barres : la 1re dépasse l'autre, ce qui dépasse passe en couleur (`<` : elle reste en dessous, `~` : elles s'égalent)
    trop mot, mot, mot…                 les étiquettes s'accumulent jusqu'au trop-plein, puis tout s'efface : il reste 1, 2, 3 (2 mots déclencheurs)
    choix fixe, flexible, … > flexible  des options, 1 seule grandit et s'allume, les autres s'effacent
    coches a, b, c                      une liste qui se coche toute seule
    semaine 4                           les 7 jours, 4 se remplissent
    recherche une diète fixe            une barre de recherche où le mot se tape ; `barre` en 2e déclencheur : il est rayé
    inter figé > flexible               un interrupteur qui bascule
    reglage a, b, c                     3 réglettes qui se calent l'une après l'autre
    cote chaud < froid                  un curseur qui va d'un bord à l'autre (`<` : vers la gauche)
    matieres a, b, c                    3 pastilles de matière : grains, vagues, fils
    assiette a, b, c                    une assiette vue du dessus qui se partage en parts
    repas 4                             les assiettes de la journée arrivent une à une sur une ligne
    compte 5 > 1                        un nombre qui défile (`0 > 100 %` : avec sa barre ; `60 > 120 g` ; 2e déclencheur : il part)
    disques                             les disques glissent sur la barre un par un
    escalier                            un peu plus à chaque fois, la charge qui monte
    amplitude                           la petite course, puis la course entière
    trajet                              une machine : 1 seul chemin, puis son angle (2e déclencheur)
    dossier                             le dossier d'une machine s'incline cran par cran
    pieds | pieds ecart                 les pieds montent sur la plateforme, ou s'écartent
    cale une plaque                     trop petite : une plaque se glisse derrière elle et la rapproche (2e déclencheur)
    plafond maison > salle              ça monte puis ça bute ; 2e déclencheur : la ligne casse le plafond
    courbe regulier | yoyo              une ligne qui se trace
    app repas                           un vrai écran de l'appli (accueil, seance, repas, semaine) qui défile
"""
import math

import skia

from outils import *  # noqa: F403

NOIR_, GRIS, PALE, CREME = "#131217", "#8B8992", "#E9E7EC", "#F4EFE4"

# Une carte peut être blanche, noire ou dans la couleur du reel, comme les tuiles d'ariane.gif : le même geste se redessine avec les teintes de sa carte.
_T = {}
_pinceau, _boite, _ecrire = pinceau, boite, ecrire


def pinceau(coul, *a, **k):
    return _pinceau(_T.get(coul, coul), *a, **k)


def boite(c, x, y, l, h, r, coul, *a, **k):
    _boite(c, x, y, l, h, r, _T.get(coul, coul), *a, **k)


def ecrire(c, txt, x, y, px, nom="fin", coul=BLANC, *a, **k):
    _ecrire(c, txt, x, y, px, nom, _T.get(coul, coul), *a, **k)


def fondre(a, b, k):
    f = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02X%02X%02X" % tuple(round(x + (y - x) * k) for x, y in zip(f(a), f(b)))


def teintes(theme, acc):
    """(le fond de la carte, son encre, l'accent, ce qui se remplace)"""
    if theme == "noir":
        return "#141319", "#FFFFFD", acc, {NOIR_: "#FFFFFD", "#FFFFFE": "#2B2933", PALE: "#34323D", "#CFCDD4": "#5A5763", "#4A4854": "#C9C7D0", "#D8D5DC": "#4A4753", "#A9A7B0": "#7A7785"}
    if theme == "clair":
        return "#FFFFFE", NOIR_, acc, {}
    o = acc
    lum = sum(int(acc[i:i + 2], 16) * k for i, k in ((1, .3), (3, .59), (5, .11)))
    return acc, NOIR_ if lum > 150 else "#FFFFFD", "#FFFFFD", {"#FFFFFE": fondre(acc, "#FFFFFF", .3), PALE: fondre(o, "#000000", .16), "#CFCDD4": fondre(o, "#000000", .28), GRIS: fondre(o, "#000000", .5), "#D8D5DC": fondre(o, "#000000", .24), "#A9A7B0": fondre(o, "#000000", .36), "#4A4854": fondre(o, "#000000", .7)}


def rond(c, x, y, r, coul, a=1., trait=0):
    c.drawCircle(x, y, r, pinceau(coul, a, trait))


def mots_(arg):
    return [x.strip() for x in arg.split(",") if x.strip()]


def mot(c, t, x, y, px, a=1., coul=NOIR_, nom="sous", pos="c", maxi=440):
    px = tenir(t, nom, px, maxi)
    ecrire(c, t, x, y + px * .35, px, nom, coul, a, pos, ombre=0)
    return large(t, nom, px)


def coche(c, x, y, k, coul, a, z=1.):
    p = pinceau(coul, a, k * .32)
    d = skia.Path()
    d.moveTo(x - k * .5, y + k * .03)
    m = borne(z / .4)
    d.lineTo(x - k * .5 + k * .37 * m, y + k * .03 + k * .37 * m)
    if z > .4:
        w = (z - .4) / .6
        d.lineTo(x - k * .13 + k * .65 * w, y + k * .4 - k * .8 * w)
    c.drawPath(d, p)


def fleche(c, x, y, a, k=1.):
    """Le pointeur : c'est lui qui cause le geste."""
    d = skia.Path()
    for i, (u, v) in enumerate(((0, 0), (0, 44), (11, 34), (19, 52), (28, 48), (20, 31), (34, 30))):
        d.lineTo(x + u * k, y + v * k) if i else d.moveTo(x, y)
    d.close()
    c.drawPath(d, pinceau("#FFFFFE", a, 7 * k))
    c.drawPath(d, pinceau(NOIR_, a))


def ressort_(u, f=2.4, z=.72):
    if u <= 0:
        return 0.
    w = 2 * math.pi * f
    d = w * math.sqrt(1 - z * z)
    return 1 - math.exp(-z * w * u) * (math.cos(d * u) + z * w / d * math.sin(d * u))


def barres(c, arg, u, acc, a, E):
    s = next((x for x in "<~" if x in arg), ">")
    n1, n2 = [x.strip() for x in arg.split(s)]
    repere = 210
    z2, z1 = vite((u - .1) / .4), vite((u - (E[1] if len(E) > 1 else .35)) / .8)
    fin = {">": 400, "<": 118, "~": repere}[s]
    for y, nom, w, coul in ((-62, n1, fin * z1, NOIR_), (62, n2, repere * z2, GRIS)):
        mot(c, nom, -200, y - 42, 36, a * borne(u * 8), NOIR_, pos="g", maxi=400)
        boite(c, -200, y - 16, 400, 46, 14, PALE, a)
        if w > 4:
            c.save()
            c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-200, y - 16, 400, 46), 14, 14), True)
            boite(c, -200, y - 16, w, 46, 14 if w > 30 else 0, coul, a)
            if y < 0 and w > repere:  # ce qui dépasse change de couleur au moment où ça dépasse
                c.drawRect(skia.Rect.MakeXYWH(-200 + repere, y - 16, w - repere, 46), pinceau(acc, a))
            c.restore()
    z = vite((u - .5) / .3)
    p = pinceau(NOIR_, a * .8, 4)
    p.setPathEffect(skia.DashPathEffect.Make([10, 9], 0))
    c.save()
    c.clipRect(skia.Rect.MakeLTRB(-240, 0, 240, 40), skia.ClipOp.kDifference)  # il ne raye pas les mots
    c.drawLine(-200 + repere, 104, -200 + repere, 104 - 194 * z, p)
    c.restore()


def trop(c, arg, u, acc, a, E):
    l = mots_(arg)
    t1 = E[1] if len(E) > 1 else 1.
    t2 = E[2] if len(E) > 2 else 1e9
    f = vite((u - t2) / .3) if u > t2 else 0.
    c.save()
    c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-246, -146, 492, 292), 24, 24), True)
    for i in range(18):
        # Ça commence calme, puis ça s'emballe : les écarts se resserrent.
        t0 = -1. if i < 2 else t1 - .1 + (i - 2) ** .72 * .13
        v = u - t0
        if v <= 0 or f >= 1:
            continue
        m = l[i % len(l)]
        r, col = divmod(i, 3) if i > 1 else (2, i)
        x = (col - 1) * 158 + (hasard(i * 7) - .5) * 46 + (90 if i < 2 else 0)
        y = (r - 2.4) * 58 + (hasard(i * 3 + 1) - .5) * 26 + (30 if i < 2 else 0)
        k = .5 + .5 * ressort_(v, 2.8, .66)
        fond = (NOIR_, "#FFFFFE", PALE, acc)[(i * 5 + 1) % 4]
        px = 32
        w = large(m, "sous", px) + 40
        c.save()
        # À la fin tout est aspiré vers le centre.
        c.translate(x * (1 - f), y * (1 - f))
        c.rotate((hasard(i * 11) - .5) * 16)
        c.scale(k * (1 - f), k * (1 - f))
        boite(c, -w / 2, -26, w, 52, 26, fond, a, .16, 3 if fond == "#FFFFFE" else 0, PALE)
        ecrire(c, m, 0, px * .35, px, "sous", "#FFFFFE" if fond == NOIR_ else NOIR_, a, ombre=0)
        c.restore()
    c.restore()
    for i in range(3):
        v = u - t2 - .16 - (0, .11, .19)[i]
        if v > 0:
            k = ressort_(v, 2.4, .62)
            c.save()
            c.translate((i - 1) * 146, 0)
            c.scale(k, k)
            boite(c, -60, -76, 120, 152, 26, acc if i == 0 else PALE, a)
            ecrire(c, str(i + 1), 0, 36, 104, "titre", NOIR_, a, ombre=0)
            c.restore()


def choix(c, arg, u, acc, a, E):
    g, _, bon = arg.partition(">")
    l, bon = mots_(g), bon.strip()
    n = len(l)
    t1 = E[1] if len(E) > 1 else .6
    s = ressort_(u - t1, 2.4, .68)
    for i, m in enumerate(l):
        ici = m == bon
        y = (i - (n - 1) / 2) * (268 / n)
        v = u - (0, .06, .1, .13)[min(i, 3)]
        if v <= 0:
            continue
        H = 236 / n
        k = 1 + (.07 * s if ici else -.05 * s)
        c.save()
        c.translate(0, y + 26 * pose(v))
        c.scale(k, k)
        b = a * borne(v * 9) * (1 if ici else 1 - .62 * borne(s))
        boite(c, -212, -H / 2, 424, H, min(24, H / 2), "#FFFFFE", b, .1, 3, PALE)
        if ici and s > .02:
            c.save()
            c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-212, -H / 2, 424, H), min(24, H / 2), min(24, H / 2)), True)
            rond(c, -168, 0, 460 * borne(s), acc, b)  # la couleur part du bouton
            c.restore()
        rond(c, -168, 0, 17, NOIR_ if ici and s > .3 else "#C9C7CE", b, 5)
        if ici and s > .3:
            coche(c, -168, 0, 19, NOIR_, b, borne((u - t1 - .1) / .15))
        mot(c, m, -132, 0, min(44, H * .5), b, pos="g", maxi=320)
        c.restore()


def coches(c, arg, u, acc, a, E):
    l = mots_(arg)
    n = len(l)
    for i, m in enumerate(l):
        y = (i - (n - 1) / 2) * (264 / n)
        t = E[i] if len(E) == n and n > 1 else .3 + i * .28 - i * i * .02
        z = borne((u - t) / .22)
        b = a * borne((u - i * .04) * 9)
        k = 30
        boite(c, -205, y - k, 2 * k, 2 * k, 16, "#FFFFFE", b, 0, 5, "#C9C7CE")
        if z:
            e = ressort_(u - t, 2.8, .66)
            c.save()
            c.translate(-205 + k, y)
            c.scale(.5 + .5 * e, .5 + .5 * e)
            boite(c, -k - 2, -k - 2, 2 * k + 4, 2 * k + 4, 17, acc, b)
            coche(c, 0, 0, 30, NOIR_, b, z)
            c.restore()
        mot(c, m, -122, y, 44, b * (1 if z else .45), pos="g", maxi=330)


def semaine(c, arg, u, acc, a, E):
    n = int(arg or 4)
    pris = {1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5]}.get(n, list(range(n)))
    for i, j in enumerate("LMMJVSD"):
        x = (i - 3) * 64
        b = a * borne((u - i * .025) * 9)
        ecrire(c, j, x, -44, 36, "sous", GRIS, b, ombre=0)
        boite(c, x - 27, -18, 54, 96, 27, PALE, b)
        if i in pris:
            v = u - .35 - pris.index(i) * .2
            z = ressort_(v, 2.2, .75)
            if z > 0:
                boite(c, x - 27, 78 - max(54, 96 * z), 54, max(54, 96 * z), 27, acc, b * borne(v * 14))
                coche(c, x, 51, 22, NOIR_, b, borne((v - .12) / .16))


def recherche(c, arg, u, acc, a, E):
    n = int(max(0, (u - .15) * 17))
    t1 = E[1] if len(E) > 1 else 1e9
    boite(c, -225, -96, 450, 92, 46, "#FFFFFE", a, .14, 4, PALE)
    rond(c, -178, -54, 14, GRIS, a, 6)
    c.drawLine(-167, -43, -156, -32, pinceau(GRIS, a, 7))
    px = tenir(arg, "sous", 44, 320)
    w = large(arg, "sous", px)
    ecrire(c, arg, -132, -50 + px * .35, px, "sous", NOIR_, a, "g", ombre=0, n=min(n, len(arg)))
    if u > t1:
        c.drawLine(-138, -48, -138 + (w + 12) * vite((u - t1) / .25), -48, pinceau(acc, a, 10))
    elif int(u * 2.4) % 2 == 0 or n < len(arg):
        x = -132 + (large(arg[:n], "sous", px) if n else 0) + 6
        c.drawLine(x, -72, x, -30, pinceau(acc, a, 5))
    for i, k in enumerate((330, 250, 290)):
        v = u - .3 - i * .07
        b = a * borne(v * 7) * (1 - .7 * vite((u - t1) / .3) if u > t1 else 1)
        boite(c, -190, 34 + i * 42, k, 20, 10, PALE, b)


def inter(c, arg, u, acc, a, E):
    n1, _, n2 = [x.strip() for x in arg.partition(">")]
    t1 = E[1] if len(E) > 1 else .55
    z = ressort_(u - t1, 2.6, .7) - .1 * math.sin(borne((u - t1 + .16) / .16) * math.pi) * (u < t1)
    boite(c, -115, -84, 230, 112, 56, "#CFCDD4", a)
    boite(c, -115, -84, 230, 112, 56, acc, a * borne(z))
    e = 1 + .35 * math.sin(borne(z) * math.pi)  # le bouton s'étire pendant qu'il file
    x = -59 + 118 * z
    boite(c, x - 46 * e, -74, 92 * e, 92, 46, "#FFFFFE", a, .22)
    mot(c, n1, -130, 84, 46, a * (1 - .6 * borne(z)), maxi=220)
    mot(c, n2, 130, 84, 46, a * (.4 + .6 * borne(z)), maxi=220)


def reglage(c, arg, u, acc, a, E):
    l = mots_(arg)
    n = len(l)
    for i, m in enumerate(l):
        y = (i - (n - 1) / 2) * 92 + 16
        but = (.78, .42, .64, .5)[i % 4]
        v = u - .15 - (0, .22, .38, .5)[i % 4]
        z = .12 + (but - .12) * ressort_(v, 1.7, .6)
        b = a * borne((u - i * .04) * 9)
        mot(c, m, -205, y - 26, 32, b, pos="g")
        boite(c, -205, y + 4, 410, 16, 8, PALE, b)
        boite(c, -205, y + 4, 410 * z, 16, 8, acc if i == 0 else NOIR_, b)
        boite(c, -205 + 410 * z - 21, y - 9, 42, 42, 21, "#FFFFFE", b, .3, 4, acc if i == 0 else NOIR_)


def cote(c, arg, u, acc, a, E):
    s = "<" if "<" in arg else ">"
    n1, n2 = [x.strip() for x in arg.split(s)]
    z = .5 + (.4 if s == ">" else -.4) * ressort_(u - .25, 1.8, .6)
    tons = [skia.Color(255, 122, 40), skia.Color(255, 214, 160), skia.Color(120, 178, 235)] if "chaud" in arg else [skia.Color(233, 231, 236), skia.Color(255, 214, 160), teinte(acc)]
    p = skia.Paint(AntiAlias=True, Alphaf=a, Shader=skia.GradientShader.MakeLinear([skia.Point(-205, 0), skia.Point(205, 0)], tons))
    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-205, -8, 410, 44), 22, 22), p)
    x = -205 + 410 * z
    boite(c, x - 34, -20, 68, 68, 34, "#FFFFFE", a, .34)
    px = min(tenir(n1, "sous", 54, 192), tenir(n2, "sous", 54, 192))  # la même taille des 2 côtés
    mot(c, n1, -205, -66, px, a * (1 - .6 * z), pos="g")
    mot(c, n2, 205, -66, px, a * (.4 + .6 * z), pos="d")


def matieres(c, arg, u, acc, a, E):
    for i in range(3):
        v = u - (0, .1, .17)[i]
        if v <= 0:
            continue
        k = ressort_(v, 2.4, .66)
        c.save()
        c.translate((i - 1) * 152, 0)
        c.scale(k, k)
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-66, -84, 132, 168), 30, 30), True)
        c.drawColor(teinte((acc, "#3B3B47" if NOIR_ in _T else NOIR_, "#F0D9B5")[i], a))
        q = pinceau((NOIR_, "#FFFFFE", acc)[i], a * .9, 9)
        gl = v * 26  # la matière continue de défiler doucement
        for j in range(-1, 9):
            if i == 0:
                for w in range(5):
                    rond(c, -62 + w * 32 + (j % 2) * 16, -100 + j * 30 + gl % 60, 7, NOIR_, a)
            elif i == 1:
                d = skia.Path()
                for w in range(15):
                    pt = -72 + w * 11, -110 + j * 30 + gl % 30 + math.sin(w * .9) * 9
                    d.lineTo(*pt) if w else d.moveTo(*pt)
                c.drawPath(d, q)
            else:
                c.drawLine(-120 + j * 34 + gl % 34, 100, -20 + j * 34 + gl % 34, -100, q)
        c.restore()


def assiette(c, arg, u, acc, a, E):
    l = mots_(arg)
    n = max(1, len(l))
    e = ressort_(u, 2.2, .7)
    X = -118 if l else 0
    rond(c, X, 0, 122 * e, "#FFFFFE", a)
    rond(c, X, 0, 122 * e, "#D8D5DC", a, 5)
    parts, debut = ([.4, .33, .27] if n == 3 else [1 / n] * n), -90.
    for i, k in enumerate(parts):
        z = vite((u - .25 - i * .2) / .35)
        coul = (acc, NOIR_, "#F0D9B5", GRIS)[i % 4]
        if z:
            c.drawArc(skia.Rect.MakeLTRB(X - 92, -92, X + 92, 92), debut + 3, (360 * k - 6) * z, True, pinceau(coul, a))
            if l:
                y = (i - (n - 1) / 2) * 72
                boite(c, 34, y - 13, 26, 26, 9, coul, a * z)
                mot(c, l[i], 74, y, 38, a * z, pos="g", maxi=165)
        debut += 360 * k


def repas(c, arg, u, acc, a, E):
    n = int(arg or 4)
    P = min(112, 440 / n)
    c.drawLine(-(n - 1) / 2 * P, 74, -(n - 1) / 2 * P + (n - 1) * P * vite(u / (.3 + n * .2)), 74, pinceau("#CFCDD4", a, 6))
    for i in range(n):
        v = u - .12 - i * .2 + i * i * .012
        if v <= 0:
            continue
        k, x = ressort_(v, 2.5, .62), (i - (n - 1) / 2) * P
        R = P * .43
        c.save()
        c.translate(x, -22)
        c.scale(k, k)
        rond(c, 0, 0, R, "#FFFFFE", a)
        rond(c, 0, 0, R, NOIR_, a, 5)
        c.drawArc(skia.Rect.MakeLTRB(-R * .66, -R * .66, R * .66, R * .66), -90, 210, True, pinceau(acc, a))
        c.drawArc(skia.Rect.MakeLTRB(-R * .66, -R * .66, R * .66, R * .66), 126, 138, True, pinceau("#F0D9B5", a))
        c.restore()
        rond(c, x, 74, 11 * min(1, k), acc, a)


def compte(c, arg, u, acc, a, E):
    arg, _, unite = arg.strip().rpartition(" ") if arg.strip()[-1] in "%gk" else (arg, "", "")
    pc = unite == "%"
    suite = " " + unite if unite else ""
    fois = arg.split(">")[0].strip() if arg.strip()[0] == "x" else ""  # « x2 > 120 g » : le calcul d'abord, le résultat au mot dit
    de, fin = [float(x.replace(",", ".")) for x in (arg.replace(fois, "0", 1) if fois else arg).split(">")]
    n, t0 = int(abs(fin - de)) or 1, E[1] if len(E) > 1 else .15
    if n > 12:  # un grand nombre défile d'un trait, une barre le suit
        z = vite((u - t0) / .9)
        v = de + (fin - de) * z
        t = f"{v:.0f}" + suite
        if fois:
            q = 1 - doux((u - t0) / .25)
            if q > .01:
                ecrire(c, fois, 0, 74 - (1 - q) * 60, 235, "titre", acc, a * q, ombre=0)
            a *= 1 - q
            if a < .01:
                return
        k = 1 + .06 * math.sin(borne((u - t0 - .55) / .3) * math.pi)
        c.save()
        c.translate(0, 30)
        c.scale(k, k)
        ecrire(c, t, 0, 2 if unite in "gk" and unite else 24, tenir(f"{fin:.0f}" + suite, "titre", 190, 400), "titre", NOIR_, a, ombre=0)
        c.restore()
        boite(c, -205, 86, 410, 26, 13, PALE, a)
        z = v / max(de, fin)
        if z > .01:
            boite(c, -205, 86, max(26, 410 * z), 26, 13, acc, a)
        return
    z = doux((u - t0) / min(1.1, .35 + n * .12)) * n
    c.save()
    c.clipRect(skia.Rect.MakeLTRB(-240, -120, 240, 120))
    i, r = int(z), z - int(z)
    for j, dy in ((i, 0), (i + 1, 1)):  # un rouleau : l'ancien monte, le nouveau suit
        if j <= n:
            v = de + (j if fin > de else -j)
            ecrire(c, f"{v:.0f}", 0, 84 + (dy - doux(r)) * 235, 235, "titre", acc if j == n else NOIR_, a, ombre=0)
    c.restore()


def disques(c, arg, u, acc, a, E):
    """Une barre vue de face, les disques glissent dessus un par un, des 2 côtés à la fois."""
    plie = 0.
    for i, (hd, ld) in enumerate(((168, 30), (168, 30), (126, 24), (92, 20))):
        plie += borne((u - .3 - i * .24) / .2)
    if u > 1.5:  # chargée, elle se soulève : une vraie répétition
        c.translate(0, -34 * (.5 - .5 * math.cos((u - 1.5) * 3.4)))
        plie += 1.6 * math.sin((u - 1.5) * 3.4)
    p = pinceau(NOIR_, a, 13)
    d = skia.Path()
    d.moveTo(-228, plie * 3)
    d.quadTo(0, -plie * 5, 228, plie * 3)  # elle plie un peu sous la charge
    c.drawPath(d, p)
    for i, (hd, ld) in enumerate(((168, 30), (168, 30), (126, 24), (92, 20))):
        v = u - .15 - i * .24
        if v <= 0:
            continue
        e = 1 - math.exp(-v * 13)
        x0 = 78 + sum(((30, 30, 24, 20)[k] + 7) for k in range(i))
        for sg in (-1, 1):
            x = sg * (x0 + ld / 2 + (1 - e) * 150)
            boite(c, x - ld / 2, -hd / 2, ld, hd, 9, (acc, NOIR_, acc, NOIR_)[i], a * borne(v * 12))


def escalier(c, arg, u, acc, a, E):
    """Un peu plus à chaque fois : c'est la marche d'avant qui pousse la suivante."""
    n = 6
    c.drawLine(-210, 116, 210, 116, pinceau("#CFCDD4", a, 5))
    for i in range(n):
        v = u - .1 - i * .17 + i * i * .008
        if v <= 0:
            continue
        h, x = (46 + i * 33) * ressort_(v, 2.2, .68), -204 + i * 69
        boite(c, x, 114 - h, 58, h, 13, acc if i == n - 1 else NOIR_ if i % 2 else "#4A4854", a)
    z = doux((u - .5) / .9)
    if z > 0:
        x1, y1 = -186 + 352 * z, 34 - 150 * z
        c.drawLine(-186, 34, x1, y1, pinceau(acc, a, 8))
        g = math.atan2(-150, 352)
        for q in (2.6, -2.6):
            c.drawLine(x1, y1, x1 + 26 * math.cos(g + q), y1 + 26 * math.sin(g + q), pinceau(acc, a, 8))


def amplitude(c, arg, u, acc, a, E):
    """Un bras de levier : la petite course d'abord, puis la course entière."""
    X, Y, R = 0, 96, 196
    z1 = .5 - .5 * math.cos(borne((u - .1) / .7) * math.pi * 2)  # un petit aller-retour
    z2 = doux((u - .95) / .8)
    g = -170 + 48 * z1 * (1 - z2) + 160 * z2
    if u > 1.95:  # puis des répétitions complètes
        g = -10 - 160 * (.5 - .5 * math.cos((u - 1.95) * 2.6))
    c.drawArc(skia.Rect.MakeLTRB(X - R, Y - R, X + R, Y + R), -170, 48, True, pinceau(PALE, a))
    if z2 > 0:
        c.drawArc(skia.Rect.MakeLTRB(X - R, Y - R, X + R, Y + R), -170, 160 * z2, True, pinceau(acc, a * .9))
    c.drawArc(skia.Rect.MakeLTRB(X - R, Y - R, X + R, Y + R), -170, 160, False, pinceau("#CFCDD4", a, 5))
    w = math.radians(g)
    c.drawLine(X, Y, X + R * math.cos(w), Y + R * math.sin(w), pinceau(NOIR_, a, 20))
    rond(c, X + R * math.cos(w), Y + R * math.sin(w), 25, NOIR_, a)
    rond(c, X, Y, 19, "#FFFFFE", a)
    rond(c, X, Y, 19, NOIR_, a, 9)


def trajet(c, arg, u, acc, a, E):
    """Une machine : 1 seul chemin possible, la poignée monte et descend toujours sur le même rail."""
    A, B = (-150, 104), (130, -98)
    p = pinceau("#D8D5DC", a, 36)
    c.drawLine(*A, *B, p)
    z = .5 - .5 * math.cos(max(0, u - .15) * 3.1)
    x, y = A[0] + (B[0] - A[0]) * z, A[1] + (B[1] - A[1]) * z
    tr = 1. if u > 1.2 else z
    c.drawLine(*A, A[0] + (B[0] - A[0]) * tr, A[1] + (B[1] - A[1]) * tr, pinceau(acc, a, 12))
    boite(c, x - 30, y - 30, 60, 60, 30, NOIR_, a, .3)
    rond(c, x, y, 11, "#FFFFFE", a)
    k = vite((u - (E[1] if len(E) > 1 else 1.1)) / .4)
    if k > 0:  # l'angle se marque quand il le dit
        c.drawLine(A[0], A[1], A[0] + 190 * k, A[1], pinceau(NOIR_, a, 6))
        c.drawArc(skia.Rect.MakeLTRB(A[0] - 108, A[1] - 108, A[0] + 108, A[1] + 108), 0, -35.8 * k, False, pinceau(NOIR_, a, 8))


def dossier(c, arg, u, acc, a, E):
    """Un siège vu de côté : le dossier s'incline cran par cran jusqu'au bon."""
    X, Y, R = -30, 84, 196
    z = (doux((u - .25) / .45) + doux((u - .95) / .45)) / 2
    if u > 1.9:
        z = .5 + .5 * math.cos((u - 1.9) * 1.9)
    g = math.radians(-98 - 46 * z)
    boite_ = skia.Rect.MakeLTRB(X - R, Y - R, X + R, Y + R)
    c.drawArc(boite_, -144, 46, False, pinceau("#CFCDD4", a, 5))
    for k in range(3):  # les crans
        w = math.radians(-98 - 23 * k)
        rond(c, X + R * math.cos(w), Y + R * math.sin(w), 9, acc if z * 2 >= k - .05 else "#CFCDD4", a)
    c.drawLine(X, Y, X + 168, Y, pinceau(NOIR_, a, 30))
    c.drawLine(X, Y, X + (R - 34) * math.cos(g), Y + (R - 34) * math.sin(g), pinceau(acc, a, 34))
    rond(c, X, Y, 12, "#FFFFFE", a)


def pieds(c, arg, u, acc, a, E):
    """La plateforme vue de face : les 2 pieds montent, ou s'écartent (`pieds ecart`)."""
    boite(c, -205, -116, 410, 232, 26, PALE, a)
    for k in range(1, 4):
        c.drawLine(-180, -116 + 58 * k, 180, -116 + 58 * k, pinceau("#D8D5DC", a, 3))
    z = doux((u - .35) / .7)
    if u > 1.4:
        z = .5 + .5 * math.cos((u - 1.4) * 2.2)
    ec, dy = (52 + 72 * z, 0) if "ecart" in arg else (72, 46 - 80 * z)
    for sg in (-1, 1):
        c.save()
        c.translate(sg * ec, dy)
        c.rotate(sg * (6 + 12 * z * ("ecart" in arg)))
        boite(c, -23, -52, 46, 104, 23, NOIR_, a, .3)
        c.restore()
    if "ecart" in arg and z > .05:
        c.drawLine(-ec + 40, 84, ec - 40, 84, pinceau(acc, a * z, 8))
        for sg in (-1, 1):
            for q in (-1, 1):
                c.drawLine(sg * (ec - 40), 84, sg * (ec - 58), 84 + q * 14, pinceau(acc, a * z, 8))


def cale(c, arg, u, acc, a, E):
    """Assise sur une presse, trop petite : une plaque se glisse derrière elle (2e déclencheur) et la rapproche de la plateforme."""
    t1 = E[1] if len(E) > 1 else 1.2
    z = vite((u - t1) / .5)
    dx, trait = 50 * vite((u - t1 - .22) / .4), lambda pts, coul, w, k=1.: c.drawPath(skia.Path().addPoly([skia.Point(*q) for q in pts], False), pinceau(coul, a * k, w))
    trait([(-206, -92), (-150, 78), (-20, 78)], "#A9A7B0", 24)          # le siège
    trait([(158, -104), (204, 66)], "#A9A7B0", 24)                      # la plateforme
    if u > t1:
        h = -190 * (1 - z)
        trait([(-172, -88 + h), (-122, 62 + h)], acc, 30, borne((u - t1) * 9))
        if arg.strip():
            mot(c, arg.strip(), 0, 124, 40, a * z, maxi=420)
    trait([(-134 + dx, -40), (-100 + dx, 44)], NOIR_, 46)               # le buste
    rond(c, -154 + dx, -98, 29, NOIR_, a)
    trait([(-100 + dx, 44), (4 + dx, -46), (108 + dx, -14)], NOIR_, 32)  # la cuisse, le genou, le mollet
    trait([(108 + dx, -34), (118 + dx, 6)], NOIR_, 24)                  # le pied à plat
    if dx < 40:
        p = pinceau(acc, a, 7)
        p.setPathEffect(skia.DashPathEffect.Make([7, 9], 0))
        c.drawLine(134 + dx, -16, 166, -16, p)


def plafond(c, arg, u, acc, a, E):
    """Ça monte, puis ça bute. Avec un 2e mot déclencheur, la ligne casse le plafond."""
    n1, _, n2 = [x.strip() for x in arg.partition(">")]
    t1 = E[1] if len(E) > 1 else 1e9
    y0 = -28
    c.drawLine(-210, 118, 210, 118, pinceau("#CFCDD4", a, 5))
    z, casse = borne(u / 1.5), vite((u - t1) / .6) if u > t1 else 0.
    p = pinceau(NOIR_, a * (1 - .6 * casse), 5)
    p.setPathEffect(skia.DashPathEffect.Make([13, 11], 0))
    c.drawLine(-210, y0 - 16, -210 + 420 * vite(u / .4), y0 - 16, p)
    d = skia.Path()
    for i in range(91):
        w = i / 90 * z
        pt = -196 + 250 * w, 96 - (96 - y0) * (1 - math.exp(-w * 5.2))
        d.lineTo(*pt) if i else d.moveTo(*pt)
    c.drawPath(d, pinceau("#4A4854" if casse else NOIR_, a, 16))
    if n1:
        mot(c, n1, -200, y0 - 48, 38, a * vite((u - .3) / .3) * (1 - .55 * casse), pos="g", maxi=240)
    if casse:
        d = skia.Path()
        d.moveTo(*pt)
        for i in range(1, 41):
            w = i / 40 * casse
            pt = 54 + 140 * w, y0 - 100 * w ** 1.25
            d.lineTo(*pt)
        c.drawPath(d, pinceau(acc, a, 18))
        if n2:
            mot(c, n2, 60, 60, 46, a * borne(casse * 1.6 - .4), pos="g", maxi=150)
    elif z >= 1:  # il tape contre le plafond, sans passer
        k = u - 1.5
        pt = pt[0], pt[1] - 9 * abs(math.sin(k * 5)) * math.exp(-k * 1.6)
    rond(c, *pt, 23, "#FFFFFE", a)
    rond(c, *pt, 23, acc if casse else NOIR_, a, 9)


def courbe(c, arg, u, acc, a, E):
    yoyo = "yoyo" in arg
    c.drawLine(-205, 118, 205, 118, pinceau("#CFCDD4", a, 5))
    c.drawLine(-205, 118, -205, -122, pinceau("#CFCDD4", a, 5))
    z, d = doux(u / 1.1), skia.Path()
    for i in range(81):
        w = i / 80 * z
        y = 92 - (70 + 80 * math.sin(w * 19)) * min(1, w * 4) if yoyo else 92 - 180 * (1 - (1 - w) ** 1.7) + math.sin(w * 17) * 7
        pt = -190 + 380 * w, y
        d.lineTo(*pt) if i else d.moveTo(*pt)
    c.drawPath(d, pinceau(NOIR_ if yoyo else acc, a, 15))
    if u > 1.1:  # le point bat : la courbe est vivante
        rond(c, *pt, 22 + 26 * ((u * 1.1) % 1), acc, a * .5 * (1 - (u * 1.1) % 1))
    rond(c, *pt, 22, "#FFFFFE", a)
    rond(c, *pt, 22, NOIR_, a, 8)


def app(c, arg, u, acc, a, E):
    im = image(f"ecran-{arg or 'repas'}")
    L = 260
    H = im.height() * L / im.width()
    e = ressort_(u, 2., .74)
    c.save()
    c.translate(0, (1 - e) * 200)
    r = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-L / 2, -128, L, 420), 30, 30)
    c.save()
    c.clipRRect(r, True)
    dy = -max(0, min(H - 280, 170)) * doux((u - .5) / 1.6)
    c.drawImageRect(im, skia.Rect.MakeXYWH(-L / 2, -128 + dy, L, H), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), pinceau(BLANC, a))
    c.restore()
    c.drawRRect(r, pinceau(NOIR_, a, 7))
    c.restore()


GESTES = {f.__name__: f for f in (barres, trop, choix, coches, semaine, recherche, inter, reglage, cote, matieres, assiette, repas, compte, disques, escalier, amplitude, trajet, dossier, pieds, cale, plafond, courbe, app)}
BRUITS = {"barres": "monte", "trop": "pop", "choix": "bouton", "coches": "clic", "semaine": "clic", "recherche": "clavier", "inter": "bascule", "reglage": "glisse", "cote": "glisse", "matieres": "pop", "assiette": "volet", "repas": "pose", "compte": "remplit", "disques": "pose", "escalier": "monte", "amplitude": "glisse", "trajet": "glisse", "dossier": "clic", "pieds": "glisse", "cale": "pose", "plafond": "mine", "courbe": "mine", "app": "souffle"}


VIVANTS = {"disques", "amplitude", "trajet", "dossier", "pieds", "courbe"}  # ils continuent de bouger tant que la carte est là


def geste(c, quoi, x, y, l, h, u, acc, a=1., E=(), theme="clair", boucle=0.):
    """Le geste dans une boîte l × h, u secondes après son mot. E : les instants des mots suivants, comptés depuis le premier."""
    nom, _, arg = quoi.strip().partition(" ")
    if nom not in GESTES:
        raise SystemExit(f"« {quoi} » : plus d'icône ni d'objet dans les reels. Un geste au choix : {', '.join(GESTES)}")
    if u <= 0:
        return
    if boucle and nom not in VIVANTS and u > boucle:  # dans un mur, chaque visuel rejoue : rien ne reste figé
        u = u % boucle
        a *= borne(min(u, boucle - u) * 9)
        u += .02
    k = min(l / 500, h / 300)
    _, _, acc, remplace = teintes(theme, acc)
    _T.update(remplace)
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    GESTES[nom](c, arg.strip(), u, acc, a, E or (0.,))
    c.restore()
    _T.clear()
