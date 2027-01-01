"""Les 5 univers de la marque (31/12/2026, Emmanuel : « pas rester statique dans un style, une vraie brand et une vraie identité visuelle »). La marque elle-même est dans marque.py.

1 univers par reel, choisi d'après ce que le reel raconte : `univers: mur | carnet | ticket | bulles | loupe` en tête de fiche.
Ouverte à 0 s, la scène de l'univers porte le titre : plus de boîte blanche identique sur tous les reels.

    @relief alors tu dois // *modifier / les réglages      mur : des lignes à plat, et LE mot en relief. Avant `//` : au-dessus de sa tête (un `*mot` y passe derrière lui). Après : sur le buste. Vide à 0 s : le titre
    @carnet pieds:tes *pieds=pieds | amplitude:l'*amplitude=amplitude      carnet : 1 page par idée, le dessin en grand, la page s'arrache pour montrer la suivante
    @ticket un régime=régime | -3 semaines=semaines | *0 résultat=résultat      ticket : une ligne sort à chaque mot. `-` : rayée. `*` : le vrai total, tamponné en relief
    @bulles - je suis nulle=nulle | > t'as juste pas de plan=plan      bulles : `-` ce qu'elle se dit, `>` ce qu'il répond (la seule épaisse). Remplace le sous-titre
    @loupe dossier:le *dossier=dossier | pieds:tes *pieds=pieds      loupe : 1 grand rond, le détail bouge dedans, son nom sort du bord
    @paroi en fait / c'est totalement / *faux      la phrase du reel, seule sur le mur plein écran. 1 ou 2 par reel
`@affiche` et `@rupture` deviennent tout seuls @relief et @paroi dès qu'il y a un univers.
"""
import math

import skia

from outils import *  # noqa: F403
from gestes import BRUITS, geste
from marque import *  # noqa: F403
from marque import bloc as tranche, relief as lettre
from scenes import fuite, instants, items
from scenes_compo import tous
from scenes_identite import melange, monter_ligne, souple
from scenes_motion import nommes

FRANC = {"face": VIF, "haut": ROSE, "bas": melanger(ROSE, ROSE_BAS, .45)}  # sur une page claire, la lettre prend le rose franc
HP = 800  # le bas de la page quand l'écran se coupe


def decouper(titre):
    """« Mal quand tu fais / la *presse *à *cuisse ? » → (« Mal quand tu fais la », « presse à cuisse ? », «  »)."""
    m = [x for x in titre.replace("/", " ").split()]
    i = next((k for k, x in enumerate(m) if x[0] == "*"), len(m) - 1)
    j = i + 1
    while j < len(m) and (m[j][0] == "*" or m[j] in "?!"):
        j += 1
    return " ".join(m[:i]), " ".join(x.lstrip("*") for x in m[i:j]), " ".join(m[j:])


def lignes_relief(txt, px, maxi, lignes=2):
    """LE mot, sur 1 ligne s'il tient, sur 2 s'il est long : toujours le plus grand possible."""
    un = tenir(txt, "logo", px, maxi)
    if un >= px * .62 or " " not in txt or lignes < 2:
        return [txt], un
    m = txt.split()
    k = min(range(1, len(m)), key=lambda k: max(large(" ".join(m[:k]), "logo", px), large(" ".join(m[k:]), "logo", px)))
    l = [" ".join(m[:k]), " ".join(m[k:])]
    return l, min(tenir(x, "logo", px, maxi) for x in l)


def poser_mot(c, txt, x, y, px, u, f=0., pos="c", **k):
    """Il arrive à plat, vite, puis il sort du mur. À la sortie il rentre dedans avant de partir."""
    if u <= 0:
        return
    v = pose(u)
    c.save()
    c.translate(x, y)
    c.scale(1 + .13 * v, 1 + .13 * v)
    lettre(c, txt, 0, 0, px, sort(u) * (1 - borne(f * 2.4)), borne(.3 + u * 12) * (1 - borne(f * 1.6 - .6)), pos, **k)
    c.restore()


def ligne_forte(c, txt, x, y, px, kf, u, coul, maxi=960, **k):
    """« la position des *pieds » : le début en gras à plat, LE mot en relief, sur la même ligne."""
    l = []
    for m, f in melange(txt):
        if l and l[-1][1] == f:
            l[-1][0] += " " + m
        else:
            l.append([m, f])
    larges = lambda p: [large(m, "logo" if f else "titre", p * (kf if f else 1)) for m, f in l]
    esp = lambda p: [0 if m[-1] in "'’" else p * .26 for m, _ in l[:-1]] + [0]
    px = min(px, px * maxi / (sum(larges(px)) + sum(esp(px))))
    X = x - (sum(larges(px)) + sum(esp(px))) / 2
    for (m, f), w, b in zip(l, larges(px), esp(px)):
        if f:
            poser_mot(c, m, X + w / 2, y, px * kf, u - .1, **k)
        else:
            monter_ligne(c, m, X, y, px, "titre", coul, u)
        X += w + b
    return px


def dents(x0, x1, y, h, pas, sens=1, seme=0):
    """Le bord d'un papier : (points) arrachés à la main, ou en dents de scie quand seme = -1."""
    n = max(2, round((x1 - x0) / pas))
    return [(x0 + (x1 - x0) * i / n, y + sens * (h * (i % 2) if seme < 0 else (hasard(i * 3.7 + seme) - .5) * h)) for i in range(n + 1)]


def papier(haut, bas):
    q = skia.Path()
    q.moveTo(*haut[0])
    for p in haut[1:] + bas[::-1]:
        q.lineTo(*p)
    q.close()
    return q


def ombre_de(c, forme, dy=14, flou=22, a=.34):
    o = pinceau("#1A0A0C", a)
    o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, flou))
    c.save()
    c.translate(0, dy)
    c.drawPath(forme, o)
    c.restore()


def matiere(c, nom, x, y, l, h, r, a=1., ombre=.34):
    """La carte blanche des formats communs, dans la matière de l'univers : un morceau de sa page, un bout de ticket, une bulle, un pan de mur."""
    b = skia.Rect.MakeXYWH(x, y, l, h)
    p = skia.Path()
    if nom == "ticket" and h > 150:
        p = papier(dents(x, x + l, y, 13, 19, -1, -1), dents(x, x + l, y + h, 13, 19, 1, -1))
    elif nom == "carnet" and h > 150:
        p = papier([(x, y), (x + l, y)], dents(x, x + l, y + h, 17, 21, 1, 5))
    elif nom == "bulles":
        r = min(58, h / 2)
        q = skia.RRect()
        q.setRectRadii(b, [skia.Point(r, r)] * 3 + [skia.Point(10, 10)])
        p.addRRect(q)
    else:
        p.addRRect(skia.RRect.MakeRectXY(b, *([min(r, 12)] * 2 if nom == "mur" else [r] * 2)))
    ombre_de(c, p, 22, 30, ombre * a)
    fond = {"ticket": "#FFFDFB", "bulles": FACE}.get(nom, PAGE)
    c.drawPath(p, pinceau(fond, a))
    if nom not in ("carnet", "mur"):
        return
    c.save()
    c.clipPath(p, True)
    if nom == "mur":
        c.drawImageRect(platre("#E9DFDA", .6), skia.Rect.MakeXYWH(120, 300, l, h), b, skia.SamplingOptions(skia.FilterMode.kLinear), pinceau("#FFFFFF", a))
    else:
        g = pinceau(melanger(PAGE, ROSE, .42), a, 2)
        for i in range(1, int(l // 54) + 1):
            c.drawLine(x + i * 54, y, x + i * 54, y + h + 20, g)
        for i in range(1, int(h // 54) + 1):
            c.drawLine(x, y + i * 54, x + l, y + i * 54, g)
    c.restore()


def etapes(s, l):
    """Quand chaque idée arrive. À 0 s, le titre tient au moins 1,6 s avant la 1re."""
    E = tous(s, l)
    q = [max(e[0] - .08, s["a"] + .1 + i * .5) for i, e in enumerate(E)]
    if s.get("titre"):
        q = [max(x, 1.6 + i * .6) for i, x in enumerate(q)]
    elif s["a"] < .3:
        q[0] = -1.
    else:
        q[0] = s["a"] + .1
    return E, q


def coupe(s, page, sons):
    # Filmé de près, il remonte sous le bord de la page : sinon le sous-titre lui tombe sur le menton.
    cible = 880 if s.get("assis") else 815
    return {"zone": "coupe", "cible": cible, "devant": page, "coupe2": True, "titre_dedans": bool(s.get("titre")), "sons": sons}


def bruits(l, q):
    return [(max(0, x) + .3, BRUITS.get(o.split()[0], "pop"), .9) for x, (o, *_) in zip(q, l) if o]


# mur ---------------------------------------------------------------
def relief(s, acc, g):
    titre = s.get("titre")
    if titre:
        a, fort, b = decouper(titre)
        hauts = couper(a, "titre", 96, 900) if a else []
        bas = ["*" + fort] + ([b] if b else [])
    else:
        blocs = [[x.strip() for x in b.split("/") if x.strip()] for b in s["arg"].split("//")]
        hauts, bas = blocs if len(blocs) == 2 else ([], blocs[0])
    textes = [x.replace("*", "") for x in hauts + bas]
    if titre:
        q = [-1.] * len(textes)
    else:
        dit = instants(s, textes)
        # Elle ne prend la place des sous-titres que pendant ses propres mots.
        k = next((j for j, (_, t) in enumerate(s["dits"]) if t >= dit[-1] + .07), len(s["dits"]) - 1)
        k = min(len(s["dits"]) - 1, k + len(textes[-1].split()) - 1)
        bout = max(dit[-1] + 1.1, s["dits"][k][1] + .6) if s["dits"] else s["z"]
        if s["z"] - bout > .45:
            s["z"] = bout
        n, z = len(dit), min(s["z"], s["fin"])
        q = [min(x, z - .9 - (n - 1 - i) * .2) for i, x in enumerate(dit)]
        if s["a"] < .3:
            q[0] = -1.

    def monter(l, gros, gras, maxi):
        out, y = [], 0.
        for x in l:
            fort = x[0] == "*"
            for j, (t, px) in enumerate([(t, p) for r, p in [lignes_relief(x.lstrip("*"), gros, maxi, 1 if l is hauts else 2)] for t in r] if fort else [(x, tenir(x, "titre", gras, maxi))]):
                y += px * (.78 if fort else .74) if not out else px * (.8 if fort and out[-1][1] else .92 if fort else .98)
                out.append((t, fort, px, y, len(out) if not fort else -1, l.index(x)))
        return out, y + (pied(out[-1][0], out[-1][2]) if out and out[-1][1] else 0)
    A, ha = monter(hauts, 230, 96, 980)
    B, _ = monter(bas, 330 if not titre else 250, 104, 960)
    der = any(f for _, f, *_ in A)

    def pile(c, t, l, qs, Y, f):
        for x, fort, px, y, _, i in l:
            u = t - qs[i]
            if fort:
                poser_mot(c, x, 540, Y + y, px, u, f)
            elif u > 0:
                c.save()
                c.translate(0, -part(f) * 60)
                L = large(x, "titre", px)
                e, _ = souple(u, 2.3, .8)
                c.clipRect(skia.Rect.MakeXYWH(540 - L / 2 - 40, Y + y - px * 1.02, L + 80, px * 1.4))
                y2 = Y + y + (1 - e) * px * 1.2
                porter(c, x, 540, y2, px, "titre", .8 * (1 - f))
                ecrire(c, x, 540, y2, px, "titre", BLANC, 1 - f, ombre=0)
                c.restore()

    def haut(c, t):
        pile(c, t, A, q, max(96., s["sommet"] + (24 if der else -34) - ha), fuite(s, t + .07, .22))

    def bas_(c, t):
        Y = g(t)[1] + (330 if titre else 120)
        pile(c, t, B, q[len(hauts):], Y, fuite(s, t + .07, .22))

    def devant(c, t):
        if A and not der:
            haut(c, t)
        bas_(c, t)
    sons = [(a + .1, "relief", 1.) if x[0] == "*" else (max(0, a), "volet", .6) for x, a in zip(hauts + bas, q) if a > .3] + ([(.25, "relief", 1.)] if titre else [])
    r = {"zone": "fond", "devant": devant, "sons": sons, "titre_dedans": bool(titre)}
    if der:
        r["derriere"] = haut
    if titre:
        return r
    return {**r, "legende": None, "muet": True, "ecrit": ([x.replace("*", "") for x in hauts], q[0], [x.replace("*", "") for x in bas], q[len(hauts)])}


def paroi(s, acc, g):
    l = [x.strip() for x in s["arg"].split("/")]
    d, n, z = instants(s, [x.replace("*", "") for x in l]), len(l), min(s["z"], s["fin"])
    q = [max(s["a"] + .16, min(x, z - .9 - (n - 1 - i) * .2)) for i, x in enumerate(d)]
    L, y = [], 0.
    for i, x in enumerate(l):
        fort = x[0] == "*"
        r, px = lignes_relief(x.lstrip("*"), 380, 960) if fort else ([x], tenir(x, "titre", 118, 940))
        for t in r:
            y += px * (.9 if fort else 1.04) if L else px * .8
            L.append((t, fort, px, y, i))

    def page(c, t):
        u, f = t - s["a"], fuite(s, t, .2)
        c.save()
        c.translate(0, (1 - vite(u / .3)) * H - part(f) * H * 1.05)
        c.drawImage(platre(), 0, 0)
        for x, fort, px, y0, i in L:
            v = t - q[i] if i or fort else 9.  # la 1re ligne est déjà sur le mur quand il arrive : jamais un mur vide
            if fort:
                poser_mot(c, x, 540, 900 - y / 2 + y0, px, v)
            else:
                monter_ligne(c, x, 540, 900 - y / 2 + y0, px, "titre", NUIT, v, pos="c")
        c.restore()
    return {"zone": "ecran", "plein": True, "devant": page, "sans": True, "sons": [(s["a"] - 1.02, "tension", .9)] * (s["a"] > 2) + [(max(0, s["a"] - .04), "souffle", 1.)] + [(x + .12, "relief", 1.2) if t[0] == "*" else (x, "pose", .6) for t, x in zip(l, q)]}


# carnet ------------------------------------------------------------
def carnet(s, acc, g):
    l = nommes(s)
    E, q = etapes(s, l)
    titre = s.get("titre")
    fibre = papier([(-40, -300), (W + 40, -300)], dents(-40, W + 40, HP + 6, 34, 27, 1, 2))
    feuille_ = papier([(-40, -300), (W + 40, -300)], dents(-40, W + 40, HP - 10, 26, 27, 1, 9))
    ligne = pinceau(melanger(PAGE, ROSE, .42), 1., 2)
    pages = ([-1] if titre else []) + list(range(len(l)))
    debut = [-1.] * bool(titre) + q
    if titre:
        a, fort, b = decouper(titre)
        plats = couper(a, "titre", 82, 980) if a else []
        gros, pg = lignes_relief(fort + (" " + b if b else ""), 186, 900)

    def feuille(c, t, k):
        i, u = pages[k], t - debut[k]
        ombre_de(c, fibre)
        c.drawPath(fibre, pinceau("#FFFFFF"))
        c.save()
        c.clipPath(feuille_, True)
        c.drawColor(teinte(PAGE))
        for x in range(36, W, 72):
            c.drawLine(x, -300, x, HP, ligne)
        for y in range(-276, HP, 72):
            c.drawLine(0, y, W, y, ligne)
        c.restore()
        if i < 0:
            y = 128.
            for x in plats:
                px = tenir(x, "titre", 82, 980)
                ecrire(c, x, 540, y, px, "titre", NUIT, ombre=0)
                y += px * 1.04
            y += pg * .6 if plats else 0
            for j, x in enumerate(gros):
                poser_mot(c, x, 540, y + j * pg * .86, pg, t + .1, **FRANC)
            y += (len(gros) - 1) * pg * .86 + pied(gros[-1], pg)
            geste(c, l[0][0], 540, (y + HP - 40) / 2, 900, max(150, HP - 40 - y), t + .8, acc, 1., (), "clair", 2.8)
            return
        o, nom, _ = l[i]
        geste(c, o, 540, 372 if nom else 420, 900, 460 if nom else 560, u - .12 if debut[k] > 0 else u, acc, 1., tuple(x - E[i][0] for x in E[i]) if len(E[i]) > 1 else ())
        if len(l) > 1:
            ecrire(c, f"{i + 1}", 78, 158, 92, "chicit", melanger(PAGE, NUIT, .55), 1., "c", ombre=0)
        if nom:
            ligne_forte(c, nom, 540, HP - 78, 84, 1.42, u - .06, NUIT, 940, **FRANC)

    def page(c, t):
        c.save()
        c.translate(0, -(1 - s["glisse"](t)) * (HP + 80))
        ici = max(k for k in range(len(pages)) if t >= debut[k] or k == 0)
        feuille(c, t, ici)
        if ici and t - debut[ici] < .5:
            # La page d'avant s'arrache : elle résiste un instant puis part par le haut.
            v = part((t - debut[ici]) / .46)
            c.save()
            c.translate(-30 * v, -v * (HP + 140))
            c.rotate(-7 * v, 0, HP)
            feuille(c, t, ici - 1)
            c.restore()
        c.restore()
    sons = [(max(0, s["a"]), "papier", 1.)] + [(x - .02, "papier", .9) for x in debut[1:]] + [(max(0, x) + .28, "relief", .8) for x, (_, nom, _) in zip(q, l) if "*" in nom] + bruits(l, [x + .15 for x in q])
    return coupe(s, page, sons)


# ticket ------------------------------------------------------------
def ticket(s, acc, g):
    l = []
    for x in items(s["arg"]):
        nom, _, m = x.partition("=")
        signe = nom.strip()[0] if nom.strip()[0] in "-*" else ""
        l.append((signe, nom.strip().lstrip("-* "), (m or nom.strip().lstrip("-* ")).strip()))
    q = [max(x, s["a"] + .35 + i * .35) for i, x in enumerate(instants(s, [m for *_, m in l]))]
    if not s.get("titre"):
        q[0] = s["a"] + .3  # la 1re ligne sort dès que le ticket est là
    X, L, pas, fente = 540, 760, 100, HP - 40
    lignes, y = [], 0.  # (haut, bas, contenu, instant)
    titre = s.get("titre")
    if titre:
        a, fort, b = decouper(titre)
        for x in couper(a, "titre", 90, L - 90) if a else []:
            lignes.append(("plat", x, tenir(x, "titre", 90, L - 90), y + 96, -1.))
            y += 98
        gros, pg = lignes_relief(fort + (" " + b if b else ""), 230, 940)
        for x in gros:
            y += pg * .86
            lignes.append(("fort", x, pg, y + 40, -1.))
        y += 40 + pied(gros[-1], pg) + 34
        q = [max(x, 1.6 + i * .5) for i, x in enumerate(q)]
    else:
        lignes.append(("code", "", 0, 34, -1.))
        y = 150.
    depart_ = y
    for (signe, x, _), t0 in zip(l, q):
        if signe == "*":
            r, px = lignes_relief(x, 210, 900)
            y += 26
            for j, w in enumerate(r):
                y += px * .9
                lignes.append(("fort", w, px, y, t0))
            y += pied(r[-1], px)
        else:
            y += pas
            lignes.append((signe or "ligne", x, tenir(x, "mono", 64, L - 110), y - 26, t0))
    long_ = lambda t: depart_ + sum(d * vite((t - t0) / .34) for d, t0 in pousses)
    pousses, av = [], depart_
    for (signe, *_), t0, b in zip(l, q, [next((z for *_, z, w in lignes if w > t0), y) for t0 in q]):
        bas = next((yy for n_, _, _, yy, w in reversed(lignes) if w == t0), av)
        bas += 34 if signe != "*" else 74
        pousses.append((bas - av, t0))
        av = bas
    r_ = np.random.default_rng(12)
    barres = np.cumsum(r_.choice([5, 8, 12, 17], 60))

    def page(c, t):
        c.save()
        c.translate(0, -(1 - s["glisse"](t)) * (HP + 60))
        o = pinceau("#1A0A0C", .3)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 18))
        c.drawRect(skia.Rect.MakeLTRB(0, HP - 30, W, HP + 10), o)
        c.drawRect(skia.Rect.MakeLTRB(0, -80, W, HP), pinceau(JAUNE))
        boite(c, X - L / 2 - 46, fente - 16, L + 92, 32, 16, NUIT)
        # Le papier monte de la fente : il tremble un rien pendant qu'il avance, comme une vraie imprimante.
        v = sum(borne((t - t0) / .34) * (1 - borne((t - t0) / .34)) for _, t0 in pousses if t > t0)
        haut = fente - long_(t) + math.sin(t * 90) * 2.2 * v * 4
        c.save()
        c.clipRect(skia.Rect.MakeLTRB(-60, -80, W + 60, fente + 2))
        p = papier(dents(X - L / 2, X + L / 2, haut, 20, 25, -1, -1), [(X - L / 2, HP + 60), (X + L / 2, HP + 60)])
        ombre_de(c, p, 10, 18, .28)
        c.drawPath(p, pinceau("#FFFDFB"))
        for sorte, x, px, yy, t0 in lignes:
            Y, u = haut + yy, t - t0
            if Y - 260 > fente or Y < -120:
                continue
            if sorte == "code":
                for i in range(0, len(barres) - 1, 2):
                    if barres[i + 1] < L - 120:
                        c.drawRect(skia.Rect.MakeLTRB(X - L / 2 + 60 + barres[i], Y, X - L / 2 + 60 + barres[i + 1], Y + 78), pinceau(NUIT))
            elif sorte == "plat":
                ecrire(c, x, X, Y, px, "titre", NUIT, ombre=0)
            elif sorte != "fort":
                raye = borne((u - .4) / .22) if sorte == "-" else 0.
                ecrire(c, x, X - L / 2 + 54, Y, px, "mono", NUIT, 1 - .45 * raye, "g", ombre=0)
                w = large(x, "mono", px)
                c.drawLine(X - L / 2 + 40, Y + 34, X + L / 2 - 40, Y + 34, _tirets)
                if raye:
                    d = skia.Path()
                    d.moveTo(X - L / 2 + 40, Y - px * .22)
                    d.quadTo(X - L / 2 + 54 + w * raye * .5, Y - px * .5, X - L / 2 + 54 + (w + 22) * vite(raye), Y - px * .3)
                    c.drawPath(d, pinceau(VIF, .95, 15))
        c.restore()
        # Le total ne sort pas de la fente, il est tamponné : il déborde du papier.
        for sorte, x, px, yy, t0 in lignes:
            if sorte == "fort":
                c.save()
                c.translate(X, haut + yy)
                c.rotate(-3.5)
                poser_mot(c, x, 0, 0, px, t - t0 - (.22 if t0 > 0 else 0), **FRANC)
                c.restore()
        c.restore()
    sons = [(max(0, s["a"]), "volet", .9)] + [(x, "imprime", 1.) for x in q] + [(x + .4, "feutre", .9) for (g_, *_), x in zip(l, q) if g_ == "-"] + [(x + .3, "relief", 1.2) for (g_, *_), x in zip(l, q) if g_ == "*"]
    return coupe(s, page, sons)


_tirets = pinceau(melanger("#FFFDFB", NUIT, .4), 1., 3)
_tirets.setPathEffect(skia.DashPathEffect.Make([3, 13], 0))


# bulles ------------------------------------------------------------
def bulles(s, acc, g):
    l, titre = [], s.get("titre")
    for x in items(s["arg"]):
        nom, _, m = x.partition("=")
        nom = nom.strip()
        l.append((nom[0] == ">", nom.lstrip("-> "), (m or nom.lstrip("-> ")).replace("*", "").strip()))
    # Une phrase courte se lit en entier : la bulle arrive sur son 1er mot, pas sur le dernier.
    q = [max(x, s["a"] + .1 + i * .55) for i, x in enumerate(instants(s, [m for *_, m in l]))]
    if titre:
        q = [max(x, 1.8 + i * .6) for i, x in enumerate(q)]
        l, q = [(False, titre.replace(" /", ""), "")] + l, [-1.] + q
    elif s["a"] < .3:
        q[0] = -1.
    assis = s.get("assis")
    B, y = [], 0.
    for i, (lui, txt, _) in enumerate(l):
        px, mots, L = (80 if titre and not i else 74), [], []
        for z in txt.split():
            f = z[0] == "*"
            z = z.lstrip("*")
            if z in "?!" and mots:
                mots[-1] = (mots[-1][0] + " " + z, mots[-1][1])
            else:
                mots.append((z, f))
        loin = lambda m, p: large(m[0], "logo" if m[1] else "titre", p * (1.08 if m[1] else 1))
        n = max(1, math.ceil(sum(loin(m, px) + px * .25 for m in mots) / 800))
        but = sum(loin(m, px) + px * .25 for m in mots) / n
        for m in mots:  # des lignes de même longueur
            if L and (sum(loin(x, px) + px * .25 for x in L[-1]) + loin(m, px) * .5 < but or len(L) == n):
                L[-1].append(m)
            else:
                L.append([m])
        w = max(sum(loin(m, px) for m in x) + px * .25 * (len(x) - 1) for x in L)
        px, w = px * min(1, 790 / w), min(w, 790)
        h = len(L) * px * 1.16 + 58
        B.append((lui, L, px, w + 100, h, y, loin))
        y += h + 26

    def forme(x, y, w, h, lui):
        r = min(56, h / 2)
        q_ = skia.RRect()
        q_.setRectRadii(skia.Rect.MakeXYWH(x, y, w, h), [skia.Point(r, r), skia.Point(r, r), skia.Point(10 if lui else r, 10 if lui else r), skia.Point(r if lui else 10, r if lui else 10)])
        p = skia.Path()
        p.addRRect(q_)
        return p

    def dessin(c, t):
        f, Y0 = fuite(s, t, .22), g(t)[1] + 235 if assis else 130.
        reste = sum((b[4] + 26) * borne((t - x + .5) / .3) for b, x in zip(B, q))
        monte = max(0., Y0 + reste - 1560)  # trop de bulles : les plus vieilles montent et s'effacent
        c.save()
        c.translate(0, -part(f) * 90)
        for i, ((lui, L, px, w, h, y, loin), t0) in enumerate(zip(B, q)):
            u = t - t0
            attente = titre and i == 1 and u <= 0  # à l'accroche, sa réponse est en train de s'écrire : on reste pour la lire
            if u < -.5 and not attente:
                continue
            e = souple(u, 2., .72)[0] if u > 0 else 0.
            n = 1. if attente else souple(u + .5, 2.4, .7)[0]
            lw, lh = 176 + (w - 176) * e, 104 + (h - 104) * e
            x = 960 - lw if lui else 70
            Y = Y0 + y - monte
            a = (1 - f) * borne((Y - Y0 + 170) / 90)
            c.save()
            c.translate(x + (lw if lui else 0), Y + lh)
            c.scale(.5 + .5 * n, .5 + .5 * n)
            c.translate(-x - (lw if lui else 0), -Y - lh)
            p = forme(x, Y, lw, lh, lui)
            if lui:
                tranche(c, p, 22, .35 + .65 * sort(u) if u > 0 else .35, a, ROSE, ROSE_BAS, "#7C3540")
            else:
                ombre_de(c, p, 12, 20, .3 * a)
                c.drawPath(p, pinceau(FACE, a))
            if u < .1:
                for k in range(3):
                    z = max(0, math.sin((t * 5.2 - k * .75))) if u < 0 else 0
                    c.drawCircle(x + lw / 2 + (k - 1) * 38, Y + lh / 2 - z * 13, 12, pinceau(NUIT, a * (.4 + .5 * z)))
            else:
                c.clipPath(p, True)
                for k, m in enumerate(L):
                    v, xx = u - .06 - k * .06, x + 50
                    yb = Y + 29 + px * (.86 + k * 1.16) + (1 - vite(v / .3)) * 46
                    for z in m:
                        ecrire(c, z[0], xx, yb, px * (1.08 if z[1] else 1), "logo" if z[1] else "titre", VIF if z[1] and not lui else NUIT, a * borne(v * 9), "g", ombre=0)
                        xx += loin(z, px) + px * .25
            c.restore()
        c.restore()
    vus = [(x, t0) for x, t0 in zip(l, q) if t0 > .3]
    sons = [(max(0, t0 - .45), "pop", .6) for _, t0 in vus] + [(t0 + .05, "relief" if x[0] else "envoi", .9) for x, t0 in vus]
    r = {"devant": dessin, "sons": sons, "titre_dedans": bool(titre)}
    dits_ = [x[1].replace("*", "") for x in l[bool(titre):]]
    if dits_:
        r.update(muet=True, legende=None, ecrit=(dits_, max(s["a"], q[bool(titre)] - .5), dits_, q[-1]))
    if assis:
        return {"zone": "fond", **r}

    def page(c, t):
        c.save()
        c.translate(0, -(1 - s["glisse"](t)) * (HP + 60))
        c.drawRect(skia.Rect.MakeLTRB(0, -80, W, HP), pinceau(melanger(ROSE, PAGE, .55)))
        c.restore()
        dessin(c, t)
    return {"zone": "coupe", "cible": 880 if assis else 815, "coupe2": True, **r, "devant": page}


# loupe -------------------------------------------------------------
def loupe(s, acc, g):
    l = nommes(s)
    E, q = etapes(s, l)
    titre = s.get("titre")
    if titre:
        a, fort, b = decouper(titre)
        plats = couper(a, "titre", 84, 960) if a else []
        gros, pg = lignes_relief(fort + (" " + b if b else ""), 178, 900, 1)
    fin_titre = q[0] if titre else -9.

    def verre(c, t, i, x, y, R, u, boucle=0.):
        o, _, _ = l[i]
        c.save()
        rond = skia.Path()
        rond.addCircle(x, y, R * vite(u / .4) if u < .4 else R)
        c.clipPath(rond, True)
        c.drawColor(teinte(NUIT))
        geste(c, o, x, y - R * .1, R * 1.86, R * 1.24, u, acc, 1., tuple(z - E[i][0] for z in E[i]) if len(E[i]) > 1 else (), "noir", boucle)
        c.restore()

    def page(c, t):
        k = s["glisse"](t)
        c.save()
        c.translate(0, -(1 - k) * (HP + 60))  # le mur descend au-dessus de lui : rien ne passe jamais devant son visage
        o = pinceau("#1A0A0C", .34)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 18))
        c.drawRect(skia.Rect.MakeLTRB(0, HP - 30, W, HP + 8), o)
        c.save()
        c.clipRect(skia.Rect.MakeLTRB(0, 0, W, HP))
        c.drawImage(platre(), 0, 0)
        c.restore()
        ici = max(j for j in range(len(l)) if t >= q[j] or j == 0)
        v = souple(t - fin_titre, 1.9, .76)[0] if titre and t > fin_titre else 0. if titre else 1.
        # Au titre elle est plus petite, puis elle grandit : le même rond, jamais remplacé.
        nl = len(plats) if titre else 0
        R0 = (HP - 110 - 60 - nl * 92) / 2
        R, y = R0 + (318 - R0) * v if titre else 318., (70 + nl * 92 + R0) * (1 - v) + 366 * v if titre else 366.
        u = t - q[ici]
        bat = 1 + .035 * math.exp(-max(0, u) * 7) * math.sin(max(0, u) * 22) if u > 0 else 1.
        roule = 1 - souple(t - s["a"] - .12, 1.7, .78)[0] if s["a"] > .3 else 0.
        c.save()
        c.clipRect(skia.Rect.MakeLTRB(0, -60, W, HP + 60))
        c.translate(540 + roule * 900, y)  # la loupe roule depuis la droite et se cale
        c.rotate(roule * 160)
        c.scale(bat, bat)
        c.translate(-540, -y)
        rond = skia.Path()
        rond.addCircle(540, y, R + 12)
        tranche(c, rond, 26, 1.)
        if titre and t < fin_titre:
            verre(c, t, 0, 540, y, R, t + .9, 2.8)
        else:
            if ici and u < .45:
                verre(c, t, ici - 1, 540, y, R, t - q[ici - 1])
            verre(c, t, ici, 540, y, R, u if ici else max(u, .5) if u < .5 else u)
        c.restore()
        if titre and t < fin_titre + .2:
            f = borne((t - fin_titre) / .2)
            for j, x in enumerate(plats):
                ecrire(c, x, 540, 118 + j * 92 - part(f) * 80, tenir(x, "titre", 84, 960), "titre", NUIT, 1 - f, ombre=0)
            for j, x in enumerate(gros):
                poser_mot(c, x, 540, HP - 62 + j * pg * .8, pg, t + .1, f)
        for i, (_, nom, _) in enumerate(l):
            f = borne((t - q[i + 1] + .15) / .16) if i + 1 < len(l) else 0.  # l'ancien nom est parti quand le neuf arrive
            w = t - q[i] - (.08 if q[i] > 0 else -1)
            if not nom or w <= 0 or f >= 1:
                continue
            m = melange(nom)
            plat, fort_ = " ".join(x for x, f_ in m if not f_), " ".join(x for x, f_ in m if f_)
            px = tenir(fort_ or plat, "logo", 190, 900)
            Y = HP - 56
            poser_mot(c, fort_ or plat, 540, Y, px, w - .06, f)
            if plat and fort_:
                lw = large(plat, "titre", 52) + 52
                e = souple(w, 2.4, .72)[0] * (1 - part(f))
                c.save()
                c.translate(540 - large(fort_, "logo", px) / 2 + lw / 2 - 20, Y - px * .98 - 40)
                c.scale(max(.01, e), max(.01, e))
                c.rotate(-3)
                boite(c, -lw / 2, -42, lw, 84, 42, FACE, 1., .3)
                ecrire(c, plat, 0, 18, 52, "titre", NUIT, ombre=0)
                c.restore()
        c.restore()
    sons = [(max(0, s["a"]), "souffle", .9)] + [(max(0, x), "verre", .8) for x in q] + [(max(0, x) + .26, "relief", .8) for x, (_, nom, _) in zip(q, l) if nom] + bruits(l, [x + .16 for x in q])
    return coupe(s, page, sons)


FORMATS = {f.__name__: f for f in (relief, paroi, carnet, ticket, bulles, loupe)}
REMPLACE = {"affiche": "relief", "rupture": "paroi"}
