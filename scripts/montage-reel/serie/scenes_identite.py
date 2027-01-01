"""Les 9 références du 31/12/2026 (ariane.gif, markynv, bae_leyjohnson, joanna.stoffregen, un créateur en voiture, Charlie Cuning, itsmariahbrunner), mesurées image par image. La forme, jamais leurs images.

Leur point commun, et maintenant le nôtre : un gras très serré + 1 mot en italique à empattements. 1 seul élément arrive à la fois, sur le mot dit, avec son bruit.

    @geste barres tu manges > tu dépenses=manges,dépenses | tu prends du *poids      1 grande carte blanche qui rejoue la phrase, sa légende dessous (les gestes : voir gestes.py ; après `=`, les mots qui font avancer le geste)
    @programme 3 *idées | barres tu manges > tu dépenses:manger=manges | semaine 4:bouger=-      la liste s'allume point par point à gauche, à droite la carte rejoue le point en cours
            `=ok` : déjà vu, resté allumé   `=-` : pas encore dit, reste une barre grise. On remet la même liste à chaque point : c'est elle qui tient le reel
    @fiche numéro 1 / Plan alimentaire / il doit être *adapté      une carte blanche penchée derrière sa tête : elle se pose vide, puis ses lignes montent une à une
    @pastilles repas fixes=fixes | -diète figée=figée | +plus flexible=flexible     des pastilles qui éclosent ; `-` barrée avec une croix, `+` validée dans la couleur du reel
    @creme à *découvrir | matieres:tes textures=textures | cote chaud > froid:le froid=froid      page crème plein écran : 1 à 4 cartes qui jouent chacune leur geste, étiquettes en ruban qui arrivent en retard
    @feuillet les *5 bases | dormir=dormir | marcher=marcher | …       papier déchiré, la ligne dont il parle se surligne
    @rupture alors là, tu dois / passer / *en salle     la phrase du reel plein écran, orange, le mot fort en très grand. 1 ou 2 par reel, 1 à 3 s
    @vogue arrête de / *chercher / la diète / *parfaite              gras blanc serré et italique crème qui se chevauchent, derrière sa tête. Remplace le sous-titre
    @empile classe=classe | cultivée=cultivée | visible=visible     ses mots forts empilés en grand, italique et romain alternés. Remplace le sous-titre
"""
import math

import skia

from outils import *  # noqa: F403
from gestes import BRUITS, geste, teintes
from scenes import fuite, instants, items
from scenes_motion import grain, nommes, scene
from scenes_reference import NUIT, TRAIT, premier
from scenes_trait import depuis

def tenue(q, z, d=1.):
    """Le dernier élément reste lisible au moins `d` seconde : s'il est dit trop tard, il arrive un peu avant."""
    n = len(q)
    return [min(x, z - d - (n - 1 - i) * .2) for i, x in enumerate(q)]


CREME, ENCRE_, BEURRE = "#F4EFE4", "#131217", "#F6E9BF"


def souple(u, f=2.1, z=.6):
    """Un vrai ressort : (où il en est, sa vitesse). Il dépasse de 9 % puis se pose, comme la palette de Joanna Stoffregen (31/12/2026)."""
    if u <= 0:
        return 0., 0.
    w = 2 * math.pi * f
    d = w * math.sqrt(1 - z * z)
    e = math.exp(-z * w * u)
    return 1 - e * (math.cos(d * u) + z * w / d * math.sin(d * u)), e * w * w / d * math.sin(d * u) / w


def eclot(u):
    """Une pastille naît à 40 % de sa taille, dépasse de 6 % et se pose en 0,3 s (mesuré sur ariane.gif)."""
    return 0. if u <= 0 else .4 + .6 * souple(u, 2.6, .66)[0]


def monter_ligne(c, txt, x, y, px, nom, coul, u, a=1., pos="g", d=.24):
    """Une ligne monte de sous un cache, comme « video-use » : 3 images et un souffle au-dessus de sa place."""
    if u <= 0:
        return
    e, _ = souple(u, 2.4, .74)
    w = large(txt, nom, px) + 40
    x0 = x - {"g": 20, "c": w / 2, "d": w - 20}[pos]
    c.save()
    c.clipRect(skia.Rect.MakeXYWH(x0, y - px * 1.05, w, px * 1.42), True)
    ecrire(c, txt, x, y + (1 - e) * px * 1.25, px, nom, coul, a, pos, ombre=0)
    c.restore()


def melange(txt):
    """« il doit être *adapté » ou « l'*environnement » → [(texte, fort)]. Le mot fort passe en gras dans une phrase italique, et l'inverse dans un titre."""
    return [(x.lstrip("*"), x[0] == "*") for x in txt.replace("'*", "' *").split()]


def ligne_mixte(c, txt, x, y, px, base, fort, coul, cf, a=1., pos="g", kf=1., porte=False):
    """Une ligne où les *mots changent d'écriture. Rend sa largeur."""
    l = melange(txt)
    L = [large(m, fort if f else base, px * (kf if f else 1)) for m, f in l]
    esp = [0 if m[-1] in "'’" else px * .24 for m, _ in l[:-1]] + [0]  # « l'environnement » reste collé
    W_ = sum(L) + sum(esp)
    x -= {"g": 0, "c": .5, "d": 1}[pos] * W_
    if c is not None:
        for (m, f), w, b in zip(l, L, esp):
            if porte:
                porter(c, m, x, y, px * (kf if f else 1), fort if f else base, a, "g")
            ecrire(c, m, x, y, px * (kf if f else 1), fort if f else base, cf if f else coul, a, "g", ombre=0)
            x += w + b
    return W_


def carton(c, x, y, l, h, r, coul="#FFFFFE", a=1., ombre=.34):
    """Une carte qui a du poids : une ombre serrée et une large. Dans un univers, une carte blanche prend sa matière."""
    import outils
    if outils._mode.get("univers") and coul in ("#FFFFFE", "#FFFFFF"):
        from scenes_marque import matiere
        return matiere(c, outils._mode["univers"], x, y, l, h, r, a, ombre)
    q = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, l, h), r, r)
    for dy, s, k in ((26, 34, ombre), (5, 7, ombre * .6)):
        o = pinceau("#05070C", a * k)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, s))
        c.drawRRect(q.makeOffset(0, dy), o)
    c.drawRRect(q, pinceau(coul, a))


def derriere(s, f, sons, h, muet=False):
    """Filmé de près, le dessin passe derrière sa tête. Assis, il se pose sur le buste, sous les mots."""
    r = {"sons": sons, "h": h, "muet": muet}
    return {**r, "zone": "ecran", "derriere": f} if s.get("assis") else {**r, "zone": "fond", "derriere": f, "legende": None}


def centre(s, g, t, h, mord):
    """Le milieu du dessin : fixe, 1 fois pour toute la scène. `mord` : ce qui passe derrière ses cheveux."""
    if s.get("assis"):
        return g(t)[0] - 270
    if "milieu" not in s:
        s["milieu"] = max(150 + h / 2, g(s["a"] + .01)[0] + mord - h / 2)
    return s["milieu"]


def fiche(s, acc, g):
    texte, _, obj = s["arg"].partition("|")
    l, obj = [x.strip() for x in texte.split("/")], obj.strip()
    petit, grand, bas = l[0], l[1], l[2] if len(l) > 2 else ""
    lo = 340 if obj else 0
    px = tenir(grand, "titre", 118, 800 - lo)
    L = max(large(grand, "titre", px), large(petit, "chicit", 74), ligne_mixte(None, bas, 0, 0, 56, "chicit", "titre", 0, 0, kf=.86) if bas else 0)
    k2 = min(1, (800 - lo) / L)
    larg, haut_ = L * k2 + 120 + lo, 330 if bas else 260
    q = instants(s, [grand, (bas or grand).replace("*", "")])
    t1 = min(q[0], s["a"] + .5)
    t2 = max(t1 + .28, min(q[1] - .1, s["z"] - 1.1))

    def dessin(c, t):
        f, u = fuite(s, t, .2), depuis(s, t)
        a, Y = 1 - f, centre(s, g, t, haut_, 70)
        e, v = souple(u, 1.9, .62)
        c.save()
        c.translate(540, Y + (1 - e) * 210 - f * 60)
        c.rotate(-1.8 + (1 - e) * 7)
        k = (.86 + .14 * e) * (1 - .05 * f)
        c.scale(k * (1 - borne(v * .05, -.03, .05)), k * (1 + borne(v * .07, -.03, .07)))
        a *= borne(u * 9)
        carton(c, -larg / 2, -haut_ / 2, larg, haut_, 34, a=a)
        X = -larg / 2 + 58
        ecrire(c, petit, X, -haut_ / 2 + 88, 74 * k2, "chicit", acc, a * borne((u - .1) * 7), "g", ombre=0)
        monter_ligne(c, grand, X - 3, -haut_ / 2 + 92 + px * .92, px * k2, "titre", ENCRE_, t - t1 if s["a"] > .3 else 9., a)
        w = 1 - pose(t - t2) if t > t2 else 0.
        if bas and w > 0:
            ligne_mixte(c, bas, X, -haut_ / 2 + 92 + px * .92 + 76 + (1 - w) * 26, 56 * k2, "chicit", "titre", "#4A4854", ENCRE_, a * borne((t - t2) * 8), kf=.86)
        if obj:
            geste(c, obj, larg / 2 - 190, 0, 330, 210, t - t1 - .12 if s["a"] > .3 else 9., acc, a)
        c.restore()
    sons = [(s["a"], "pose", .9), (t1, "volet", .7)] + ([(t1 + .3, BRUITS.get(obj.split()[0], "pop"), .8)] if obj else []) + ([(t2, "tic", .8)] if bas else [])
    return derriere(s, dessin, sons, haut_ + 40)


def pastilles(s, acc, g):
    l = [(x.partition("=")[0].strip(), (x.partition("=")[2] or x.partition("=")[0].lstrip("+-")).strip()) for x in items(s["arg"])]
    q = premier(s, instants(s, [m for _, m in l]))
    n = len(l)
    px = 74 if n < 4 else 62
    H_ = px * 1.62
    H0 = n * (H_ + 20) - 20
    COUL = [("#FFFFFE", ENCRE_), (acc, "#1B0D04"), (NUIT, TRAIT)]

    def dessin(c, t):
        f, Y = fuite(s, t, .18), g(t)[0] - 270
        # Tant que la suite n'est pas dite, la pile reste centrée : elle se pousse à chaque arrivée.
        vus = sum(souple(t - x, 2.2, .8)[0] for x in q if t > x)
        for i, ((nom, _), t0) in enumerate(zip(l, q)):
            u = t - t0
            if u <= 0:
                continue
            signe, nom = (nom[0], nom[1:].strip()) if nom[0] in "+-" else ("", nom)
            fond, encre = (acc, "#1B0D04") if signe == "+" else ("#FFFFFE", ENCRE_) if signe else COUL[i % 3]
            ecr = "chicit" if not signe and i % 3 == 2 else "titre"
            p = tenir(nom, ecr, px * (1.18 if ecr == "chicit" else 1), 760)
            jug = borne((u - .34) / .16) if signe else 0
            w = large(nom, ecr, p) + 84 + (86 * vite((u - .2) / .25) if signe else 0)
            k = eclot(u - i * .02) * (1 - .06 * f)
            c.save()
            c.translate(540, Y + (i - (vus - 1) / 2) * (H_ + 20) - f * 30)
            c.rotate((-3.2, 2.4, -1.4, 2.8)[i % 4] * (1.8 - .8 * min(1, k)))
            c.scale(k, k)
            a = 1 - f
            if signe == "+" and s.get("univers"):  # ce qu'il faut retenir sort du mur, comme le mot fort
                from marque import CREUX, ROSE_BAS, bloc, melanger, sort
                p_ = skia.Path()
                p_.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-w / 2, -H_ / 2, w, H_), H_ / 2, H_ / 2))
                bloc(c, p_, 15, sort(u - .2), a, fond, ROSE_BAS, melanger(ROSE_BAS, CREUX, .5))
            else:
                carton(c, -w / 2, -H_ / 2, w, H_, H_ / 2, fond, a, .3)
            barre = signe == "-"
            ecrire(c, nom, -w / 2 + 42, p * .35, p, ecr, encre, a * (1 - .55 * jug * barre), "g", ombre=0)
            if signe and jug > 0:
                x = w / 2 - 66
                pt = pinceau("#8B8992" if barre else encre, a, 11)
                pt.setStrokeCap(skia.Paint.kRound_Cap)
                z = vite(jug)
                if barre:
                    c.drawLine(x - 17, -17, x - 17 + 34 * z, -17 + 34 * z, pt)
                    c.drawLine(x + 17, -17, x + 17 - 34 * z, -17 + 34 * z, pt)
                    c.drawLine(-w / 2 + 38, 0, -w / 2 + 38 + (large(nom, ecr, p) + 8) * z, 0, pinceau(ENCRE_, a, 7))
                else:
                    d = skia.Path()
                    d.moveTo(x - 20, 1)
                    d.lineTo(x - 5, 17)
                    if z > .45:
                        d.lineTo(x - 5 + 27 * (z - .45) / .55, 17 - 34 * (z - .45) / .55)
                    c.drawPath(d, pt)
            c.restore()
    sons = [(max(0, x), "pop", 1.) for x in q] + [(max(0, x) + .36, "feutre" if n_[0] == "-" else "clic", .8) for (n_, _), x in zip(l, q) if n_[0] in "+-"]
    return {**scene(dessin, sons), "h": H0 + 60}


def programme(s, acc, g):
    tete, *_ = items(s["arg"])
    titre = "" if "=" in tete else tete
    s2 = {**s, "arg": s["arg"].partition("|")[2]} if titre else s
    l = nommes(s2)
    dits = iter(premier(s, instants(s, [m[0] for *_, m in l if m[0] not in ("ok", "-")])))
    q = [-9. if m[0] == "ok" else 1e9 if m[0] == "-" else next(dits) for *_, m in l]
    n = len(l)
    px = min([46] + [tenir(nom, "sous", 46, 372) for _, nom, _ in l])
    pas = min(72, 320 / n)
    HP = max(300, n * pas + 56)
    haut_ = HP + (110 if titre else 0)

    def dessin(c, t):
        f, Y, u = fuite(s, t, .2), g(t)[0] - 270, depuis(s, t)
        a = 1 - f
        ici = sum(t > x for x in q) - 1
        y0 = Y - haut_ / 2 + f * 40
        if titre:
            w = 1 - pose(u)
            ligne_mixte(c, titre, 540, y0 + 58 + (1 - w) * 24, 80, "titre", "chicit", TRAIT, TRAIT, a * borne(u * 8), "c", 1.14, True)
            y0 += 110
        # La liste arrive d'abord, la carte 0,1 s après : jamais 2 choses d'un coup.
        for k, (x, L, sens) in enumerate(((40, 470, -1), (532, 508, 1))):
            v = u - .08 - k * .1
            if v <= 0:
                continue
            e, _ = souple(v, 2., .7)
            c.save()
            c.translate(sens * (1 - e) * 130, 0)
            b = a * borne(v * 9)
            if k == 0:
                boite(c, x, y0, L, HP, 34, NUIT, b * .92, 0, 3, "#5A5C66")
                for i, (_, nom, _) in enumerate(l):
                    y = y0 + HP / 2 + (i - (n - 1) / 2) * pas
                    z = vite((t - q[i]) / .22) if t > q[i] else 0.
                    clair = acc if i == ici else TRAIT
                    ecrire(c, str(i + 1), x + 52, y + px * .35, px * .84, "sous", clair if z else "#8A8C96", b, "d", ombre=0)
                    if z < 1:  # pas encore dit : une barre grise, on voit qu'il en reste
                        boite(c, x + 72, y - 8, (150 + hasard(i) * 130) * (1 - z), 16, 8, "#4A4C57", b)
                    if z:
                        c.save()
                        c.clipRect(skia.Rect.MakeXYWH(x + 64, y - pas / 2, (L - 80) * z, pas))
                        ecrire(c, nom, x + 72, y + px * .35, px, "sous", clair, b, "g", ombre=0)
                        c.restore()
            else:
                carton(c, x, y0, L, HP, 38, a=b)
                if ici < 0:  # le 1er point n'est pas encore dit : son geste joue déjà, la carte n'est jamais vide
                    geste(c, l[0][0], x + L / 2, y0 + HP / 2, L - 10, HP, v - .1, acc, b)
                if ici >= 0:
                    c.save()
                    c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y0, L, HP), 38, 38), True)
                    v2 = t - q[ici]
                    if ici and v2 < .16:  # l'ancien part vers le haut pendant que le nouveau monte
                        c.save()
                        c.translate(0, -HP * 1.1 * doux(v2 / .16))
                        geste(c, l[ici - 1][0], x + L / 2, y0 + HP / 2, L - 10, HP, 9., acc, b)
                        c.restore()
                    geste(c, l[ici][0], x + L / 2, y0 + HP / 2, L - 10, HP, v2 - (.08 if ici else 0), acc, b)
                    c.restore()
            c.restore()
    return {**scene(dessin, [(s["a"], "volet", .7)] + [(max(0, x) + .04, BRUITS.get(o.split()[0], "pop"), 1.) for x, (o, *_) in zip(q, l) if -1 < x < 1e6]), "h": haut_ + 50, "stable": True}


def empile(s, acc, g):
    l = [(x.partition("=")[0].strip(), (x.partition("=")[2] or x).strip()) for x in items(s["arg"])]
    q = premier(s, instants(s, [m for _, m in l]))
    n = len(l)
    px = min([190 if n < 4 else 150] + [tenir(x, "chicit" if i % 2 == 0 else "chic", 190, 900) for i, (x, _) in enumerate(l)])
    pas = px * .86

    def dessin(c, t):
        f, Y = fuite(s, t, .22), g(t)[0] - 270
        for i, ((x, _), t0) in enumerate(zip(l, q)):
            u = t - t0
            if u <= 0:
                continue
            v = pose(u)
            c.save()
            # Il arrive un peu bas, dans un voile, et finit de se poser tout doucement.
            c.translate(540 + (-1, 1)[i % 2] * 26, Y + (i - (n - 1) / 2) * pas + px * .3 + v * 46 - f * 26)
            c.scale(1 + .05 * v, 1 + .05 * v)
            ecrire(c, x, 0, 0, px, "chicit" if i % 2 == 0 else "chic", BEURRE if i == n - 1 else TRAIT, borne(u * 8) * (1 - f), flou=(file(u, 9) + f * 8,) * 2, ombre=0)
            c.restore()
    return {**scene(dessin, [(max(0, x), "souffle" if i < n - 1 else "tinte", .8) for i, x in enumerate(q)]), "h": pas * n + 60, "muet": True}


def vogue(s, acc, g):
    l = [x.strip() for x in s["arg"].split("/")]
    q = premier(s, tenue(instants(s, [x.replace("*", "") for x in l]), min(s["z"], s["fin"]), .9))
    lignes, y = [], 0.
    for i, x in enumerate(l):
        it = x[0] == "*"
        x = x.replace("*", "")
        px = tenir(x, "serif" if it else "titre", 178 if it else 128, 960)
        # Les lignes se mordent : c'est ce chevauchement qui fait l'affiche.
        y += px * (.74 if it else .7 if lignes[-1][1] else .88) if i else px * .8
        lignes.append((x, it, px, y))
    H0 = y + 40
    L = [large(x, "serif" if it else "titre", px) for x, it, px, _ in lignes]
    # Décalées l'une à gauche, l'autre à droite, sans jamais toucher le bord.
    dx = [max(-(980 - w) / 2, min((980 - w) / 2, (-1, 1)[i % 2] * 70)) for i, w in enumerate(L)]

    def dessin(c, t):
        f, Y = fuite(s, t, .18), centre(s, g, t, H0, 55)
        if not s.get("assis"):
            # Le dernier mot doit se lire : ses lettres s'arrêtent à la racine des cheveux, l'ensemble rapetisse s'il manque de place.
            pied = g(s["a"] + .01)[0] - 8
            K = s.setdefault("taille", min(1., (pied - 135) / (H0 - 40)))
            Y = pied - (H0 / 2 - 40) * K
        else:
            K = 1.
        c.save()
        c.translate(540, Y)
        c.scale(K, K)
        c.translate(-540, -Y)
        ordre = sorted(range(len(lignes)), key=lambda i: lignes[i][1])  # l'italique toujours au-dessus du gras
        for i in ordre:
            (x, it, px, y), u = lignes[i], t - q[i]
            if u <= 0:
                continue
            v = pose(u)
            c.save()
            c.translate(540 + dx[i] + (-1, 1)[i % 2] * v * 60, Y - H0 / 2 + y - f * 30)
            k = 1 + .1 * v
            c.scale(k, k)
            nom, coul = ("serif", BEURRE) if it else ("titre", TRAIT)
            a = borne(.3 + u * 12) * (1 - f)
            if not s.get("assis"):
                porter(c, x, 0, 0, px, nom, a * .55)
            ecrire(c, x, 0, 0, px, nom, coul, a, flou=(file(u, 20) + f * 10, file(u, 4) + f * 4), ombre=0)
            c.restore()
        c.restore()
    return derriere(s, dessin, [(max(0, a), "choc" if x[0] == "*" else "souffle", .9 if x[0] == "*" else .7) for x, a in zip(l, q) if a > .3], H0 + 30, True)


def creme(s, acc, g):
    titre, _, reste = s["arg"].partition("|")
    l = nommes({**s, "arg": reste})
    q = tenue(instants(s, [m[0] for *_, m in l]), s["z"], 1.2)
    n = len(l)
    pt = titre.strip()
    px = min(112, 112 * 940 / ligne_mixte(None, pt, 0, 0, 112, "titre", "chicit", 0, 0, kf=1.16))
    # 1 à 3 cartes l'une sous l'autre, 4 en carré.
    if n < 4:
        L, HC = 760, (560, 430, 340)[n - 1]
        pos = [(540 + ((-1, 1)[i % 2] * 24 if n > 1 else 0), 1000 + (i - (n - 1) / 2) * (HC + 62)) for i in range(n)]
    else:
        L, HC = 480, 372
        pos = [(540 + (-1, 1)[i % 2] * 252, 1000 + (i // 2 - ((n - 1) // 2) / 2) * (HC + 90)) for i in range(n)]

    def page(c, t):
        u, f = t - s["a"], fuite(s, t, .24)
        if s["a"] < .3:
            u += 9
        # Le papier monte comme une feuille qu'on tire, et repart par le haut : la même direction à l'aller et au retour.
        y = (1 - vite(u / .34)) * H - vite(f) * H * 1.02
        c.save()
        c.translate(0, y)
        o = pinceau("#05070C", .35)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 40))
        c.drawRect(skia.Rect.MakeXYWH(0, -10, W, H + 20), o)
        c.drawRect(skia.Rect.MakeXYWH(0, 0, W, H), pinceau(CREME))
        for i in range(0, W + 1, 90):  # le quadrillage à peine visible du carnet
            c.drawLine(i, 0, i, H, pinceau("#1B1610", .045, 2))
        for i in range(0, H + 1, 90):
            c.drawLine(0, i, W, i, pinceau("#1B1610", .045, 2))
        v = pose(u - .16)
        haut = min(y_ for _, y_ in pos) - HC / 2 - 90
        if u > .16:
            ligne_mixte(c, pt, 540, haut + v * 50, px, "titre", "chicit", ENCRE_, acc, borne((u - .16) * 9), "c", 1.16)
        for i, (o_, nom, _) in enumerate(l):
            w, (x, y1) = t - q[i], pos[i]
            if w <= 0:
                continue
            e, vit = souple(w, 2., .66)
            c.save()
            c.translate(x, y1 + (1 - e) * 420)
            c.rotate((-1.6, 1.4, 1.1, -1.3)[i % 4] * e + (1 - e) * 7)
            k = borne(vit * .06, -.03, .06)
            c.scale(1 - k * .7, 1 + k)
            carton(c, -L / 2, -HC / 2, L, HC, 36, ombre=.16)
            geste(c, o_, 0, 0, L - 20, HC - 24, w - .14, acc)
            c.restore()
            # L'étiquette part plus tard, monte trop haut, puis retombe : l'inertie.
            w -= .13
            if nom and w > 0:
                e, _ = souple(w, 1.8, .5)
                p = tenir(nom, "sous", 46, L - 60)
                l_ = large(nom, "sous", p) + 44
                c.save()
                c.translate(x, y1 + HC / 2 + 8 + (1 - e) * 230)
                c.rotate((-2.5, 2, 2, -2)[i % 4] + (1 - e) * 10)
                boite(c, -l_ / 2, -36, l_, 72, 6, ENCRE_, borne(w * 12))
                ecrire(c, nom, 0, p * .35, p, "sous", CREME, borne(w * 12), ombre=0)
                c.restore()
        c.restore()
    sons = [(s["a"], "papier", 1.), (s["a"] + .18, "pose", .6)] + [(x + .14, BRUITS.get(o.split()[0], "pop"), 1.) for x, (o, *_) in zip(q, l)] + [(s["z"] - .24, "souffle", .7)]
    return {"zone": "torse", "plein": True, "devant": page, "sons": sons, "muet": True}


def scene_geste(s, acc, g):
    """1 grande carte blanche, 1 geste, et sa légende dessous : la phrase se comprend sans le son."""
    corps, _, leg = s["arg"].partition("|")
    quoi, _, m = corps.strip().rpartition("=") if "=" in corps else (corps, "", "")
    quoi, leg = quoi.strip(), leg.strip()
    q = premier(s, instants(s, [x.strip() for x in m.split(",")])) if m else [s["a"]]
    if s["a"] < .3:
        q[0] = -1.
    E = tuple(x - q[0] for x in q)
    # La carte entre avec son geste : jamais une carte vide à l'écran. Blanche, noire, puis dans la couleur du reel.
    entre, theme = max(s["a"], q[0] - .16) if s["a"] > .3 else s["a"], ("clair", "noir", "accent")[s.get("no", 0) % 3]
    fond = teintes(theme, acc)[0]
    L, HC = 720, 400
    H0 = HC + (112 if leg else 0)

    def dessin(c, t):
        f, Y, u = fuite(s, t, .2), g(t)[0] - 270, t - entre if s["a"] > .3 else 9.
        if u <= 0:
            return
        a, (e, v) = 1 - f, souple(u, 2., .66)
        c.save()
        c.translate(540, Y - H0 / 2 + HC / 2 + (1 - e) * 190 - f * 50)
        c.rotate((1 - e) * 5 - .8)
        k = borne(v * .06, -.03, .06)
        c.scale((.88 + .12 * e) * (1 - k * .7), (.88 + .12 * e) * (1 + k))
        b = a * borne(u * 9)
        carton(c, -L / 2, -HC / 2, L, HC, 42, fond, b)
        geste(c, quoi, 0, 0, L, HC, t - q[0], acc, b, E, theme)
        c.restore()
        if leg and u > .2:
            w = pose(u - .2)
            ligne_mixte(c, leg, 540, Y + H0 / 2 - 14 + w * 26, 74, "titre", "chicit", TRAIT, TRAIT, a * borne((u - .2) * 8), "c", 1.16, True)
    br = BRUITS.get(quoi.split()[0], "pop")
    return {**scene(dessin, [(entre, "pose", .9)] + [(max(0, x) + .1, br, 1.) for x in q]), "h": H0 + 40}


def rupture(s, acc, g):
    """La phrase du reel, seule, plein écran : chaque ligne monte quand il la dit, le mot fort en très grand."""
    l = [x.strip() for x in s["arg"].split("/")]
    q = tenue(instants(s, [x.replace("*", "") for x in l]), min(s["z"], s["fin"]), .8)
    lignes, y = [], 0.
    for i, x in enumerate(l):
        it, x = x[0] == "*", x.replace("*", "")
        px = tenir(x, "chicit" if it else "titre", 330 if it else 138, 940)
        y += px * (.82 if it else 1.02) if i else px * .8
        lignes.append((x, it, px, y))

    def page_(c, t):
        u, f = t - s["a"], fuite(s, t, .22)
        c.save()
        c.translate(0, (1 - vite(u / .26)) * H - vite(f) * H * 1.02)  # elle monte et repart par le haut, comme la page crème
        c.drawRect(skia.Rect.MakeXYWH(0, 0, W, H), pinceau(acc))
        for (x, it, px, y0), t0 in zip(lignes, q):
            v = t - max(t0, s["a"] + .12)
            if v > 0:
                nom = "chicit" if it else "titre"
                e, _ = souple(v, 2.2, .74)
                Y, L = 900 - y / 2 + y0, large(x, nom, px) + 60
                c.save()
                c.clipRect(skia.Rect.MakeXYWH(540 - L / 2, Y - px * 1.02, L, px * 1.36), True)
                ecrire(c, x, 540, Y + (1 - e) * px * 1.2, px, nom, CREME if it else ENCRE_, ombre=0)
                c.restore()
        grain(c, .16)
        c.restore()
    return {"zone": "ecran", "plein": True, "devant": page_, "sans": True, "sons": [(s["a"] - 1.02, "tension", .9)] * (s["a"] > 2) + [(max(0, s["a"] - .04), "souffle", 1.)] + [(x, "choc" if it else "pose", .9) for (_, it, _, _), x in zip(lignes, q)]}


def feuillet(s, acc, g):
    titre, _, reste = s["arg"].partition("|")
    l = [(x.partition("=")[0].strip(), (x.partition("=")[2] or x).strip()) for x in items(reste)]
    q = tenue(instants(s, [m for _, m in l]), s["z"])
    n = len(l)
    pas = min(92, 460 / n)
    HP = 190 + n * pas
    px = min([pas * .64] + [tenir(x, "titre", pas * .64, 760) for x, _ in l])
    pt = min(78, 78 * 830 / ligne_mixte(None, titre.strip(), 0, 0, 78, "titre", "chicit", 0, 0, kf=1.16))
    X, L = 50, 980

    def bord(d):
        p = skia.Path()
        p.moveTo(X, 40 + d)
        for i in range(1, 41):  # la déchirure : des dents irrégulières, les mêmes à chaque image
            p.lineTo(X + L * i / 40, 40 + d + (hasard(i * 3 + d) - .5) * 34)
        p.lineTo(X + L, HP + 40)
        p.lineTo(X, HP + 40)
        p.close()
        return p
    blanc, creme_ = bord(-16), bord(6)

    def dessin(c, t):
        f, Y, u = fuite(s, t, .24), g(t)[0] - 270, depuis(s, t)
        e, _ = souple(u, 1.8, .7)
        ici = sum(t > x for x in q) - 1
        c.save()
        c.translate(0, Y - HP / 2 - 20 + (1 - e) * 700 + vite(f) * 900)
        c.rotate((1 - e) * 5 - .5, 540, HP / 2)
        o = pinceau("#05070C", .32)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
        c.save()
        c.translate(0, 18)
        c.drawPath(blanc, o)
        c.restore()
        c.drawPath(blanc, pinceau("#FFFFFE"))
        c.drawPath(creme_, pinceau(CREME))
        ligne_mixte(c, titre.strip(), X + 60, 146, pt, "titre", "chicit", ENCRE_, acc, 1., "g", 1.16)
        # La bande glisse d'une ligne à l'autre, elle ne clignote pas.
        if ici >= 0:
            z = ici - 1 + souple(t - q[ici], 2.4, .8)[0] if ici else 0
            w = vite((t - q[0]) / .3)
            boite(c, X + 34, 186 + z * pas, (L - 68) * w, pas - 10, 16, acc)
        for i, (x, _) in enumerate(l):
            y = 186 + i * pas + (pas - 10) / 2
            a = 1. if i == ici else .42 if i > ici else .85
            ecrire(c, f"{i + 1}", X + 92, y + px * .35, px * .8, "chicit", ENCRE_, a, "c", ombre=0)
            ecrire(c, x, X + 140, y + px * .35, px, "titre", ENCRE_, a, "g", ombre=0)
        c.restore()
    return {**scene(dessin, [(s["a"], "papier", 1.)] + [(x, "feutre" if not i else "tic", .9) for i, x in enumerate(q)]), "h": HP + 40, "muet": True}


FORMATS = {f.__name__: f for f in (fiche, pastilles, programme, empile, vogue, creme, feuillet, rupture)}
FORMATS["geste"] = scene_geste
