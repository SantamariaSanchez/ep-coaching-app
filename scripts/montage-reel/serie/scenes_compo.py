"""Les mises en page des références du 31/12/2026, reprises image par image. Emmanuel : « tu dois entrer dans les codes visuels d'Instagram, à partir des références, pas faire comme tu veux toi ».

Leur vrai point commun : la place change sans arrêt. Jamais 2 fois de suite la même composition, jamais plus de 3 secondes sans rien de neuf.

    @duplex choix a, b > b:Same *prompt=mot,mot2 | geste:titre=mot | …
            joanna.stoffregen : l'écran se coupe. Une page de carnet descend, il glisse en dessous. 1 grande carte et son titre, qui se remplacent à chaque idée
    @autour disques:la charge=charge | pieds:les pieds=pieds | …
            markynv et ariane.gif : 2 à 4 tuiles colorées et numérotées sortent de derrière lui, de chaque côté de sa tête
    @mur barres a > b:le poids=mot | …
            joanna.stoffregen, l'accroche : 3 à 6 visuels qui jouent tous en même temps, sous les mots
    @affiche tu connais déjà // *les / *mouvements
            markynv : un bloc de mots au-dessus de sa tête (il passe devant), l'autre en grand sur le buste. Remplace le sous-titre
"""
import math

import skia

from outils import *  # noqa: F403
from gestes import BRUITS, geste, teintes
from scenes import fuite, instants, items
from scenes_identite import BEURRE, CREME, ENCRE_, carton, eclot, ligne_mixte, monter_ligne, souple, tenue
from scenes_motion import nommes, scene
from scenes_reference import TRAIT, premier
from scenes_trait import depuis

CYCLE = ("accent", "clair", "noir", "clair2")


def tous(s, l):
    """Les instants de tous les mots de toutes les cartes, cherchés dans l'ordre où il parle."""
    q = iter(instants(s, [m for *_, ms in l for m in ms]))
    return [[next(q) for _ in ms] for *_, ms in l]


def second(s, theme, acc):
    return s.get("acc2") or "#FFC53D" if theme == "clair2" else acc


def tuile(c, s, quoi, nom, no, x, y, L, H_, theme, acc, u, k=1., rot=0., a=1., pos="g", boucle=0.):
    """Une tuile d'ariane.gif : coin arrondi, numéro en italique, le geste, son nom en gras."""
    th, ac = ("accent", second(s, theme, acc)) if theme == "clair2" else (theme, acc)
    fond, encre, clair, _ = teintes(th, ac)
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(k, k)
    carton(c, -L / 2, -H_ / 2, L, H_, L * .15, fond, a, .3)
    bas = 62 if nom else 0
    c.save()
    c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-L / 2, -H_ / 2, L, H_ - bas), L * .15, L * .15), True)
    geste(c, quoi, 0, -bas / 2 + (14 if no else 0), L - 48, H_ - bas - (52 if no else 24), u, ac, a, (), th, boucle)
    c.restore()
    if no:
        ecrire(c, str(no), -L / 2 + 26, -H_ / 2 + 52, 50, "chicit", encre if th != "clair" else ac, a, "g", ombre=0)
    if nom:
        px = tenir(nom, "titre", 42, L - 44)
        ecrire(c, nom, (-1 if pos == "g" else 1) * (L / 2 - 24), H_ / 2 - 26, px, "titre", encre, a, pos, ombre=0)
    c.restore()


def duplex(s, acc, g):
    l = nommes(s)
    E = tous(s, l)
    # La 1re carte est là dès que la page se pose : jamais une page vide.
    q = [s["a"] + .1] + [max(e[0] - .08, s["a"] + .9 + i * .5) for i, e in enumerate(E[1:])]
    if s["a"] < .3:
        q[0] = -1.
    HP, L, HC = 770, 940, 470
    pt = [min(92, 92 * 960 / ligne_mixte(None, nom or "a", 0, 0, 92, "titre", "chicit", 0, 0, kf=1.16)) for _, nom, _ in l]
    TH = [("clair", "accent", "clair", "noir")[(i + s.get("no", 0)) % 4] for i in range(len(l))]

    def page(c, t):
        k = s["glisse"](t)
        c.save()
        c.translate(0, -(1 - k) * 900)
        # Le carnet finit en fondu, comme chez elle : pas de trait dur au-dessus de ses cheveux.
        p = skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([skia.Point(0, HP - 70), skia.Point(0, HP + 60)], [teinte(CREME), teinte(CREME, 0)]))
        c.drawRect(skia.Rect.MakeLTRB(0, -40, W, HP + 60), p)
        for i in range(0, W + 1, 72):
            c.drawLine(i, 0, i, HP - 60, _fin)
        for i in range(0, HP - 60, 72):
            c.drawLine(0, i, W, i, _fin)
        ici = max([i for i in range(len(l)) if t > q[i]], default=0)
        for i in (ici - 1, ici):
            if i < 0:
                continue
            u, part = t - q[i], borne((t - q[i + 1]) / .26) if i < ici else 0.
            if part >= 1:
                continue
            (o, nom, _), th = l[i], TH[i]
            fond, *_ = teintes(th, acc)
            e, v = souple(u, 2.1, .72) if i or s["a"] > .3 else (1., 0.)
            c.save()
            # L'ancienne part à gauche, la neuve arrive de droite : toujours le même sens, l'œil suit.
            c.translate(540 + (1 - e) * 900 - vite(part) * 1100, 118 + HC / 2)
            c.rotate((1 - e) * 6 - part * 5 + (-.7, .8)[i % 2])
            carton(c, -L / 2, -HC / 2, L, HC, 40, fond, ombre=.2)
            geste(c, o, 0, 0, L - 60, HC - 40, u - (.16 if i else .3 if s["a"] > .3 else -.1), acc, 1., tuple(x - E[i][0] for x in E[i]) if len(E[i]) > 1 else (), th)
            c.restore()
            if nom and part <= 0:
                w = u - .14 if i or s["a"] > .3 else 9.
                r = 1 - souple(w, 2.4, .76)[0] if w > 0 else 1.
                c.save()
                c.clipRect(skia.Rect.MakeXYWH(0, HP - 170, W, 134))
                ligne_mixte(c, nom, 540, HP - 74 + r * 120, pt[i], "titre", "chicit", ENCRE_, acc, 1., "c", 1.16)
                c.restore()
        c.restore()
    sons = [(max(0, s["a"]), "papier", 1.)] + [(max(0, x) + .1, "volet" if i % 2 else "pose", .8) for i, x in enumerate(q)] + [(max(0, x) + .3, BRUITS.get(o.split()[0], "pop"), 1.) for x, (o, *_) in zip(q, l)]
    return {"zone": "coupe", "cible": 850, "devant": page, "sons": sons, "coupe2": True}


_fin = pinceau("#1B1610", .06, 2)


def autour(s, acc, g):
    l = nommes(s)
    n = len(l)
    if not 2 <= n <= 4:
        raise SystemExit(f"@autour : 2 à 4 tuiles, il y en a {n}. Au-delà, @mur")
    q = premier(s, tenue([e[0] for e in tous(s, l)], s["z"], 1.))
    if s["a"] < .3:
        q = [-1. if i < 1 else x for i, x in enumerate(q)]
    T = 266
    pos = [(158, 424), (922, 458), (158, 704), (922, 738)][:n]  # au-dessus des épaules : le nom reste lisible

    def dessin(c, t):
        f = fuite(s, t, .2)
        for i, (o, nom, _) in enumerate(l):
            u, (x, y) = t - q[i], pos[i]
            if u <= 0:
                continue
            e, _ = souple(u, 1.9, .64) if q[i] > 0 else (1., 0.)
            e *= 1 - vite(f)
            # Elle sort de derrière lui et y retourne : c'est la profondeur qui fait le montage.
            tuile(c, s, o, nom, i + 1, 540 + (x - 540) * e, 560 + (y - 560) * e, T, T, ("accent", "clair", "clair2", "noir")[i], acc, u - .12, .5 + .5 * e, (-3.5, 3, 2.5, -3)[i] * e, borne(e * 6), "g" if x < 540 else "d", 3.2)
    return {"zone": "fond", "derriere": dessin, "legende": None, "sons": [(max(0, x), "souffle", .7) for x in q] + [(max(0, x) + .16, BRUITS.get(o.split()[0], "pop"), .9) for x, (o, *_) in zip(q, l)]}


def mur(s, acc, g):
    l = nommes(s)
    n = len(l)
    E = [e[0] for e in tous(s, l)]
    debut = s["a"] < .3
    q = [-1. - i * .4 for i in range(n)] if debut else premier(s, tenue(E, s["z"], 1.))
    col = 3 if n != 4 and n != 2 else 2
    rang = math.ceil(n / col)
    L, HC, e_ = (344, 304, 22) if col == 3 else (524, 330, 24)
    H0 = rang * (HC + e_) - e_
    TH = [("accent", "clair", "noir", "clair2", "noir", "clair")[i % 6] for i in range(n)]

    def dessin(c, t):
        f, Y = fuite(s, t, .2), g(t)[0] - 270
        for i, (o, nom, _) in enumerate(l):
            u = t - q[i]
            if u <= 0:
                continue
            r, k = divmod(i, col)
            m = min(col, n - r * col)
            x, y = 540 + (k - (m - 1) / 2) * (L + e_), Y + (r - (rang - 1) / 2) * (HC + e_)
            e, _ = souple(u, 2.1, .66) if q[i] > 0 else (1., 0.)
            # Celle dont il parle avance d'un pas, les autres restent.
            b = math.exp(-abs(t - E[i] - .25) * 3) * (t > E[i]) if debut else 0
            tuile(c, s, o, nom, 0, x, y + (1 - e) * 260 + f * 90, L, HC, TH[i], acc, u - .1 if q[i] > 0 else u, (.7 + .3 * e) * (1 + .06 * b), (-1.6, 1.2, -1, 1.5, -1.3, 1.1)[i % 6], borne(e * 5) * (1 - f), "g", 2.6 + .3 * i)
    return {**scene(dessin, [(max(0, x), "pop", .8) for x in q if x > 0] + ([(0, "volet", .9)] if debut else [])), "h": H0 + 30}


def affiche(s, acc, g):
    blocs = [[x.strip() for x in b.split("/") if x.strip()] for b in s["arg"].split("//")]
    if len(blocs) == 1:
        blocs.insert(0, [])
    hauts, bas = blocs
    textes = [x.replace("*", "") for x in hauts + bas]
    dit = instants(s, textes)
    # L'affiche ne prend la place des sous-titres que pendant ses propres mots : ce qu'il dit avant et après reste écrit (31/12/2026, 3 secondes sans un mot à l'écran).
    k = next((j for j, (_, t) in enumerate(s["dits"]) if t >= dit[-1] + .07), len(s["dits"]) - 1)
    k = min(len(s["dits"]) - 1, k + len(textes[-1].split()) - 1)
    bout = max(dit[-1] + .9, s["dits"][k][1] + .5) if s["dits"] else s["z"]
    if s["z"] - bout > .45:
        s["z"] = bout
    q = premier(s, tenue(dit, min(s["z"], s["fin"]), .9))

    def monter(l, serif, gras):
        out, y = [], 0.
        for i, x in enumerate(l):
            it, x = x[0] == "*", x.replace("*", "")
            px = tenir(x, "serif" if it else "titre", serif if it else gras, 970)
            y += px * (.76 if it else .72 if out[-1][1] else .86) if i else px * .74
            w = large(x, "serif" if it else "titre", px)
            out.append((x, it, px, y, max(-(1000 - w) / 2, min((1000 - w) / 2, (-1, 1)[i % 2] * 80 * (len(l) > 1)))))
        return out, y
    A, ha = monter(hauts, 150, 124)
    B, hb = monter(bas, 210, 150)

    def pile(c, t, l, qs, Y0, f, ombre):
        for i in sorted(range(len(l)), key=lambda i: l[i][1]):
            (x, it, px, y, dx), u = l[i], t - qs[i]
            if u <= 0:
                continue
            v = pose(u)
            c.save()
            c.translate(540 + dx + (-1, 1)[i % 2] * v * 90, Y0 + y - f * 34)
            c.scale(1 + .12 * v, 1 + .12 * v)
            nom, coul, a = "serif" if it else "titre", BEURRE if it else TRAIT, borne(.3 + u * 12) * (1 - f)
            if ombre:
                porter(c, x, 0, 0, px, nom, a * .7)
            ecrire(c, x, 0, 0, px, nom, coul, a, flou=(file(u, 22) + f * 10, file(u, 4) + f * 4), ombre=0)
            c.restore()

    def derriere(c, t):
        # Au-dessus de sa tête : la dernière ligne touche ses cheveux et passe derrière.
        pile(c, t, A, q[:len(A)], max(100., s["sommet"] + (2 if max(large(x, "serif" if it else "titre", px) for x, it, px, *_ in A) > 640 else -26) - ha), fuite(s, t, .18), True)

    def devant(c, t):
        pile(c, t, B, q[len(A):], g(t)[1] + 150, fuite(s, t, .18), True)
    sons = [(max(0, a), "choc" if x[0] == "*" else "souffle", .9 if x[0] == "*" else .7) for x, a in zip(hauts + bas, q) if a > .3]
    return {"zone": "fond", "derriere": derriere if A else None, "devant": devant, "legende": None, "muet": True, "sons": sons,
            "ecrit": ([x.replace("*", "") for x in hauts], q[0], [x.replace("*", "") for x in bas], q[len(A)])}


FORMATS = {f.__name__: f for f in (duplex, autour, mur, affiche)}
