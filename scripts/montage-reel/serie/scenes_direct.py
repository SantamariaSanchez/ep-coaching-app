"""Les formats « direct » (15 références du 29/12/2026) et les vraies images d'Emmanuel. Marchent avec tous les styles.

Ses b-rolls (voir « brolls » dans SKILL.md) :
    @broll oeufs | bol=yaourt                    ses images en plein écran, coupées au mot dit (« nom:nb » : en noir et blanc)
    @mosaique ta / *semaine | oeufs | bol | nuit | haltere      un mur d'images qui changent en rafale, le titre par-dessus (1 à 2 s)
Lui à l'image :
    @panneau 3 repas *simples | oeufs | bol=yaourt       le haut devient une page blanche quadrillée, 1 carte, 1 titre ; lui en bas, 1 mot à la fois
    @verre 40 : séances | haltere | machine | bol        3 photos s'ouvrent en éventail derrière lui, puis une plaque de verre où le nombre dit défile
    @relief personne / ne te le dit                      1 mot immense en relief derrière sa tête, le reste en travers de sa poitrine
    @sommaire 9 aliments *à garder | les œufs | le riz | …       une liste numérotée se remplit derrière lui (5 à 12 choses ; « dormir=dors » : arrive à ce mot-là)
    @dechire 5 choses *à faire | dormir | marcher | …     papier déchiré en bas, le surligneur descend sur la ligne qu'il dit
    @cas                                                  la situation entière d'un coup, sur fond noir : on la lit avant sa réponse
Il se réduit dans un coin (page grise de studio) :
    @dossier 1 : ton corps / tes règles | bol:manger | lune:dormir      la carte numérotée se retourne, s'ouvre, puis se range en haut
"""
import math

import cv2
import numpy as np
import skia

from outils import *  # noqa: F403
from outils import _i
from scenes import HAUT_LIBRE, fuite, instants, items
from scenes_cartes import PASTELS, sombre, tuile
from scenes_studio import DECORS, clip_de, decors, degrade, montrer

GRIS_NB = skia.ColorFilters.Matrix([.32, .6, .12, 0, 0] * 3 + [0, 0, 0, 1, 0])
VERRE = (640, 250)  # la plaque de verre


def fort(titre):
    """« 3 repas *simples » : les mots, et lesquels sont en couleur."""
    return [(m.lstrip("*"), m.startswith("*")) for m in titre.split()]


def cles(l):
    """« ton retour=prévois » : le texte affiché, et le mot dit qui le déclenche."""
    l = [[z.strip() for z in x.partition("=")[::2]] for x in l]
    return [x for x, _ in l], [m or x for x, m in l]


def lisible(acc):
    """Une couleur douce, foncée juste ce qu'il faut pour se lire sur une page claire."""
    k = skia.Color4f(teinte(acc))
    return sombre(acc, .62) if .3 * k.fR + .59 * k.fG + .11 * k.fB > .62 else acc


def titre_mixte(c, titre, x, y, px, acc, a=1., encre=NOIR, maxi=900):
    """Un titre sur 1 ligne : gras, et le mot fort en italique colorée."""
    w = fort(titre)
    f = lambda k: [large(m, "serif" if s else "titre", px * k) for m, s in w]
    k = min(1, maxi / max(1, sum(f(1)) + px * .24 * (len(w) - 1)))
    px, l = px * k, f(k)
    x -= (sum(l) + px * .24 * (len(w) - 1)) / 2
    for (m, s), q in zip(w, l):
        ecrire(c, m, x, y, px, "serif" if s else "titre", acc if s else encre, a, "g", ombre=0)
        x += q + px * .24


def etire(c, txt, x, y, px, kx, ky, dessin):
    """Le même texte, plus large (kx) ou plus haut (ky). dessin(c) écrit à l'origine."""
    c.save()
    c.translate(x, y)
    c.scale(kx, ky)
    dessin(c)
    c.restore()


def capitales(c, txt, x, y, px, coul=NOIR, a=1., maxi=900, pos="c"):
    """Grasses et larges, tout en capitales."""
    txt = txt.upper()
    px = min(px, px * maxi / max(1, large(txt, "cap", px) * 1.16))
    etire(c, txt, x, y, px, 1.16, 1, lambda q: ecrire(q, txt, 0, 0, px, "cap", coul, a, pos, ombre=0))
    return px


def studio_gris(c):
    """Page de studio photo, claire au centre, plus sombre en bas."""
    if "studio" not in _i:
        y, x = np.mgrid[:480, :270].astype(np.float32)
        v = 232 - 26 * np.hypot((x - 135) / 135, (y - 190) / 240) ** 2 - 70 * np.clip((y - 250) / 230, 0, 1) ** 1.6
        im = cv2.resize(v, (W, H), interpolation=cv2.INTER_CUBIC) + np.random.default_rng(4).normal(0, 2.2, (H, W)).astype(np.float32)
        im = np.clip(im, 0, 255).astype(np.uint8)
        _i["studio"] = skia.Image.fromarray(np.dstack([im, im, im, np.full_like(im, 255)]).copy(), skia.kBGRA_8888_ColorType)
    c.drawImage(_i["studio"], 0, 0)


def plan(c, s, nom, l, h, t, u, dure, i=0):
    """Une image dans la boîte 0, 0, l, h, « :nb » en noir et blanc."""
    nb = nom.endswith(":nb")
    nom = nom[:-3] if nb else nom
    if nb:
        c.saveLayer(None, skia.Paint(ColorFilter=GRIS_NB))
    if nom.partition(":")[0] in DECORS or clip_de(s, nom):
        montrer(c, s, nom, l, h, t, u, dure)
    else:
        c.save()
        c.clipRect(skia.Rect.MakeWH(l, h), True)
        tuile(c, s, nom, l, h, t, u, i)
        c.restore()
    if nb:
        c.restore()


def broll(s, acc, g):
    l = decors(s, items(s["arg"]))
    for nom, _ in l:
        if not clip_de(s, nom.removesuffix(":nb")):
            raise SystemExit(f"B-roll introuvable : {nom}. Le ranger avec « monter.py broll nom fichier.mp4 », ou le reprendre dans Notion (SKILL.md, « Ses b-rolls »).")

    def dessus(c, t):
        i = max([k for k, x in enumerate(l) if t >= x[1]] or [0])
        fin = l[i + 1][1] if i + 1 < len(l) else s["z"]
        plan(c, s, l[i][0], W, H, t, t - l[i][1], fin - l[i][1])
        # Le bas s'assombrit juste assez pour lire.
        c.drawRect(skia.Rect.MakeXYWH(0, 1000, W, H - 1000), skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 1000), skia.Point(0, H)], [skia.Color(8, 6, 8, 0), skia.Color(8, 6, 8, 170)])))
    return {"zone": "bloc", "plein": True, "devant": dessus, "legende": ("gras", 1390, False), "sons": [(a, "souffle" if not i else "volet", .7) for i, (_, a) in enumerate(l)]}


def mosaique(s, acc, g):
    titre, *l = items(s["arg"])
    lignes = [x.strip() for x in titre.split("/")]
    q = instants(s, [x.replace("*", "") for x in lignes])
    l = l or list(DECORS)
    col, rang = 3, 6
    cw, ch = W / col, H / rang

    def dessus(c, t):
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau(NOIR))
        for k in range(col * rang):
            # Chaque case change à son tour, 5 fois par seconde au plus : une rafale, sans clignoter toute ensemble.
            n = int((t - s["a"]) * 2.6 + hasard(k) * 3)
            nom = l[(k * 2 + n) % len(l)]
            v = hasard(k * 7 + n)
            c.save()
            c.translate((k % col) * cw + 3, (k // col) * ch + 3)
            c.clipRect(skia.Rect.MakeWH(cw - 6, ch - 6))
            plan(c, s, nom.removesuffix(":nb") + (":nb" if v < .4 else ""), cw - 6, ch - 6, t, t - s["a"], 3, k)
            if v > .72:
                p = pinceau(acc, .85)
                p.setBlendMode(skia.BlendMode.kMultiply)
                c.drawRect(skia.Rect.MakeWH(cw, ch), p)
            c.restore()
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#08060A", .34))
        y = 1010 - 80 * (len(lignes) - 1)
        for x, a in zip(lignes, q):
            m, st = x.replace("*", ""), "*" in x
            nom = "serif" if st else "noir"
            px = tenir(m, nom, 290 if st else 230, 940)
            sortir_du_flou(c, m, 540, y, px, nom, t - a + .06, 0, acc if st else BLANC, "c", .6)
            y += px * .72
    return {"zone": "bloc", "plein": True, "devant": dessus, "sans": True, "sons": [(s["a"], "photo", .9)] + [(a, "pose", .8) for a in q[1:]]}


def panneau(s, acc, g):
    titre, *l = items(s["arg"])
    l, acc_ = decors(s, l), lisible(acc)
    BAS, L, h0 = 860, 860, 470

    def dessous(c, t):
        v = (1 if s["a"] < .3 else vite((t - s["a"]) / .3)) * (1 - fuite(s, t, .12))  # en ouverture : déjà là à la 1re image
        c.saveLayerAlpha(None, int(255 * v))
        c.drawRect(skia.Rect.MakeWH(W, BAS + 240), skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, BAS + 240)], [teinte("#F7F6F3"), teinte("#F7F6F3"), teinte("#F7F6F3", 0)], [0, (BAS - 40) / (BAS + 240), 1])))
        for i in range(1, 27):
            c.drawLine(i * 40, 0, i * 40, BAS, pinceau("#1A1A22", .045, 2))
        for i in range(1, 22):
            c.drawLine(0, i * 40, W, i * 40, pinceau("#1A1A22", .045, 2))
        i = max([k for k, x in enumerate(l) if t >= x[1]] or [0])
        u = t - l[i][1] + (9 if not i and s["a"] < .3 else 0)
        e = ressort(u / .5)
        c.save()
        c.translate(540, 200 + h0 / 2 + (1 - vite(u / .4)) * 60)
        c.scale(.94 + .06 * e, .94 + .06 * e)
        c.rotate((1 - e) * (3 if i % 2 else -3))
        c.translate(-L / 2, -h0 / 2)
        boite(c, 0, 0, L, h0, 22, BLANC, 1, .2)
        c.translate(16, 16)
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeWH(L - 32, h0 - 32), 12, 12), True)
        plan(c, s, l[i][0], L - 32, h0 - 32, t, u, (l[i + 1][1] if i + 1 < len(l) else s["z"]) - l[i][1], i)
        c.restore()
        titre_mixte(c, titre, 540, 768, 66, acc_, 1 if s["a"] < .3 else vite((t - s["a"] - .15) / .3))
        c.restore()
    return {"zone": "coupe", "cible": 830, "derriere": dessous, "legende": ("seul", 1500, False), "sons": [(a, "pop", .8) for _, a in l]}


def verre(s, acc, g):
    n, *photos = items(s["arg"])
    n, _, nom = (x.strip() for x in n.partition(":"))
    vrai = int("".join(q for q in n if q.isdigit()) or 0)
    a = instants(s, [n])[0]
    if photos and a - s["a"] < .5:
        a = s["a"] + .5
    L, h = VERRE

    def dessous(c, t):
        f = fuite(s, t, .18)
        Y = max(HAUT_LIBRE + 150, g(t)[0] - 135) - f * 60
        c.saveLayerAlpha(None, int(255 * (1 - f)))
        for i, p in enumerate(photos[:3]):
            u = t - s["a"] - .1 * i
            e, k = vite(u / .5), i - (min(3, len(photos)) - 1) / 2
            if u <= 0:
                continue
            c.save()
            c.translate(540 + k * 285 * (.4 + .6 * e), Y - 10 + abs(k) * 26 + (1 - e) * 120)
            c.rotate(k * 7 * e)
            c.scale(.7 + .3 * e, .7 + .3 * e)
            boite(c, -135, -165, 270, 330, 30, BLANC, e, .3)
            c.translate(-124, -154)
            c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeWH(248, 308), 22, 22), True)
            plan(c, s, p, 248, 308, t, u, 4, i)
            c.restore()
        u = t - a
        if u > 0:
            e = ressort(u / .55)
            c.save()
            c.translate(540, Y)
            c.scale(.8 + .2 * e, .8 + .2 * e)
            r = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-L / 2, -h / 2, L, h), 44, 44)
            c.save()
            c.clipRRect(r, True)
            # Gardés dans des noms : Skia les relit après coup, un objet déjà jeté fait tomber le programme.
            bords, vide, trouble = skia.Rect.MakeXYWH(-L / 2, -h / 2, L, h), skia.Paint(), skia.ImageFilters.Blur(22, 22)
            rec = skia.Canvas.SaveLayerRec(bords, vide, trouble, 0)
            c.saveLayer(rec)  # le verre brouille ce qui est derrière
            c.drawRect(skia.Rect.MakeXYWH(-L / 2, -h / 2, L, h), pinceau(BLANC, .52))
            c.drawRect(skia.Rect.MakeXYWH(-L / 2, -h / 2, L, h), skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(-L / 2, -h / 2), skia.Point(L / 2, h / 2)], [teinte(acc, .12), teinte(acc, .5)])))
            c.restore()
            c.restore()
            c.drawRRect(r, pinceau(BLANC, .85, 4))
            v = n.replace("".join(q for q in n if q.isdigit()), str(round(vrai * vite(u / .9)))) if vrai else n
            px = tenir(n, "chic", 190, L - 90)
            ecrire(c, v, 0, 34, px, "chic", "#1A1016", 1, ombre=0)
            capitales(c, nom, 0, 90, 34, "#1A1016", .9, L - 80)
            c.restore()
        c.restore()
    return {"zone": "haut", "cible": 600, "derriere": dessous, "sons": [(s["a"], "photo", .7), (a, "remplit", .8)]}


def relief(s, acc, g):
    gros, _, petit = (x.strip().replace("*", "") for x in s["arg"].partition("/"))
    q = instants(s, [gros] + ([petit] if petit else []))
    X = gros.upper()
    px = tenir(X, "affiche", 330, 960)
    haut = police("affiche", px).getMetrics().fCapHeight
    ky = borne(430 / haut, 1, 2.6)

    def dessous(c, t):
        u, f = t - q[0], fuite(s, t, .16)
        if u <= 0:
            return
        Y = max(HAUT_LIBRE + haut * ky, g(t)[0] + 150)
        x = 540 - large(X, "affiche", px) / 2
        for i, m in enumerate(X):
            # Les lettres montent l'une après l'autre.
            e = vite((u - i * .035) / .4)
            if e > 0:
                X0 = x + large(X[: i + 1], "affiche", px) - large(m, "affiche", px)
                c.save()
                c.translate(X0, Y + (1 - e) * 260 - f * 60)
                c.scale(1, ky)
                fl = (0, (1 - e) * 26)
                for k in range(9, 0, -1):
                    ecrire(c, m, k * 1.7, k * 1.1, px, "affiche", sombre(acc, .34 + .02 * (9 - k)), borne(e * 2) * (1 - f), "g", fl, 0)
                ecrire(c, m, 0, 0, px, "affiche", acc, borne(e * 2) * (1 - f), "g", fl, 0)
                c.restore()

    def dessus(c, t):
        if not petit or t < q[1]:
            return
        u, f = t - q[1], fuite(s, t, .16)
        p = tenir(petit, "italique", 96, 860)
        y = min(g(t)[1] + 190, 1500)
        L = large(petit, "italique", p) + 130
        # Un trait de lumière passe derrière la phrase.
        b = pinceau(BLANC, .5 * (1 - f))
        b.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
        w = L * vite(u / .35)
        c.drawRect(skia.Rect.MakeXYWH(540 - w / 2, y - p * .42, w, p * .22), b)
        sortir_du_flou(c, petit, 540, y, p, "italique", u + .04, f, BLANC, "c", .7)
    return {"zone": "haut", "cible": 600, "derriere": dessous, "devant": dessus, "sans": True, "sons": [(q[0], "choc", .8)] + [(a, "souffle", .6) for a in q[1:]]}


def sommaire(s, acc, g):
    titre, *l = items(s["arg"])
    l, m = cles(l)
    q, acc = instants(s, m), lisible(acc)
    col = 3 if len(l) > 8 else 2 if len(l) > 5 else 1
    rang = math.ceil(len(l) / col)
    cw, pas = 940 / col, min(104 if col == 1 else 84, 440 / rang)
    px = min(64 if col == 1 else 42, pas * .62)
    x0 = 70 if col > 1 else max(90, 540 - max(large(x, "titre", px) + 90 for x in l) / 2)

    def dessous(c, t):
        v = vite((t - s["a"]) / .3) * (1 - fuite(s, t))
        # Une page claire remplace le mur : la liste se lit d'un coup d'œil.
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#F4F1EA", v))
        titre_mixte(c, titre, 540, HAUT_LIBRE + 96, 74, acc, v)
        i = max([k for k, a in enumerate(q) if t >= a] or [-1])
        for k, (x, a) in enumerate(zip(l, q)):
            X, Y = x0 + (k // rang) * cw, HAUT_LIBRE + 190 + (k % rang) * pas
            ecrire(c, f"{k + 1}.", X, Y, px, "titre", acc, v * (1 if k <= i else .45), "g", ombre=0)
            u = t - a
            if u > 0:
                m = large(f"{k + 1}.", "titre", px) + 14
                p = tenir(x, "titre", px, cw - m - 26)
                ecrire(c, x, X + m, Y + (1 - vite(u / .25)) * 12, p, "titre", acc if k == i else NOIR, borne(u * 7) * v * (1 if k == i else .72), "g", ombre=0)
    return {"zone": "coupe", "cible": 790, "derriere": dessous, "clair": True, "legende": ("seul", 1500, False), "sons": [(a, "tic", .8) for a in q]}


def bord_dechire(y, graine=5, x0=-20):
    """Le bord d'un papier arraché à la main."""
    q = skia.PathBuilder()
    q.moveTo(x0, H + 20)
    for i in range(121):
        x = i * 9.4 - 20
        q.lineTo(x, y + 16 * math.sin(i * .31 + graine) + 9 * math.sin(i * .83 + graine * 2) + 11 * hasard(i + graine * 40))
    q.lineTo(W + 20, H + 20)
    q.close()
    return q.detach()


def dechire(s, acc, g):
    titre, *l = items(s["arg"])
    l, m = cles(l)
    q, acc = instants(s, m), lisible(acc)
    haut = 1035
    pas = min(112, (1640 - haut - 190) / max(1, len(l)))
    px = min(68, pas * .62)

    def dessus(c, t):
        f = fuite(s, t, .2)
        e = vite((t - s["a"]) / .45) if s["a"] > .3 else 1
        c.save()
        c.translate(0, (1 - e) * 900 + f * f * 900)
        o = pinceau("#000000", .45)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 20))
        c.drawPath(bord_dechire(haut - 8), o)
        c.drawPath(bord_dechire(haut - 14, 9), pinceau(BLANC))
        c.drawPath(bord_dechire(haut), pinceau("#F5EEDD"))
        titre_mixte(c, titre, 540, haut + 122, 78, acc)
        i = max([k for k, a in enumerate(q) if t >= a] or [-1])
        for k, x in enumerate(l):
            y = haut + 190 + pas * (k + .7)
            p = tenir(x, "titre", px, 800)
            if k == i:
                w = (large(x, "titre", p) + 44) * vite((t - q[k]) / .28)
                c.save()
                c.rotate(-.5, 150, y)
                boite(c, 138, y - p * .86, w, p * 1.16, 6, "#FFE23F")
                c.restore()
            ecrire(c, str(k + 1), 96, y, p * .62, "titre", acc if k <= i else "#A79F8E", 1, "c", ombre=0)
            ecrire(c, x, 160, y, p, "titre", NOIR if k == i else "#8D8676" if k < i else "#4A453B", 1, "g", ombre=0)
        c.restore()
    return {"zone": "torse", "cible": 240, "devant": dessus, "sans": True, "sons": [(s["a"], "papier", 1.)] + [(a, "mine", .7) for a in q]}


def cas(s, acc, g):
    """Le texte entier arrive au 1er mot : elle lit la situation pendant qu'il la dit."""
    pages = []
    for b in s["blocs"]:
        x = " ".join(m for p in b["parts"] for q in p for m in q["mots"])
        pages.append((couper(x, "leger", 62, 860), b["a"]))

    def dessus(c, t):
        i = max([k for k, p in enumerate(pages) if t >= p[1] - .05] or [0])
        l, y = pages[i][0], min(g(t)[1] + 150, 1560 - 78 * len(pages[i][0]))
        for k, x in enumerate(l):
            w = large(x, "leger", 62) + 28
            boite(c, 540 - w / 2, y + k * 78 - 58, w, 80, 4, "#000000", .94)
        for k, x in enumerate(l):
            ecrire(c, x, 540, y + k * 78, 62, "leger", BLANC, ombre=0)
    return {"zone": "torse", "devant": dessus, "sans": True, "sons": [(s["a"], "clic", .8)]}


def dossier(s, acc, g):
    tete, *l = items(s["arg"])
    num, _, titre = (x.strip() for x in tete.partition(":"))
    lignes = [x.strip() for x in titre.split("/")]
    q = instants(s, lignes + [x.partition(":")[2] or x.partition(":")[0] for x in l])
    qt, qo = q[: len(lignes)], q[len(lignes):]
    d = s["a"] + .3
    qt = [max(d + .35, a) for a in qt]
    range_ = min(qo) - .35 if qo else 9e9

    def dessus(c, t):
        studio_gris(c)
        u = t - d
        # Le dos de verre se retourne : la tranche, puis la face noire, qui s'élargit.
        tour = doux((t - s["a"]) / .55)
        e, r = vite((u - .25) / .4), doux((t - range_) / .45)
        L, h = 300 + 620 * e, 460 - 50 * e
        k = 1 - .42 * r
        c.save()
        c.translate(540, 900 - 240 * r)
        c.scale(k * max(.04, abs(math.cos(tour * math.pi))), k)
        noir_ = tour > .5
        boite(c, -L / 2, -h / 2, L, h, 26, "#0C0B0D" if noir_ else BLANC, 1 if noir_ else .35, .3, 5, BLANC)
        if noir_:
            capitales(c, num.zfill(2), 0, -h / 2 + 84, 50, BLANC)
            for i, (x, a) in enumerate(zip(lignes, qt)):
                v = vite((t - a) / .25)
                if v > 0:
                    capitales(c, x, 0, 34 + i * 92 - (40 if len(lignes) > 1 else 0) + (1 - v) * 14, 78, BLANC, v, 800)
        c.restore()
        n = len(l)
        for i, (x, a) in enumerate(zip(l, qo)):
            nom, _, mot = (y.strip() for y in x.partition(":"))
            u = t - a
            if u <= 0:
                continue
            v, X = ressort(u / .5), 540 + (i - (n - 1) / 2) * min(330, 900 / n)
            z = min(270, 820 / n)
            c.save()
            c.translate(X, 960)
            c.scale(v, v)
            c.drawCircle(0, 10, z / 2 + 6, pinceau("#000000", .12))
            c.drawCircle(0, 0, z / 2, pinceau(BLANC))
            p = skia.PathBuilder()
            p.addCircle(0, 0, z / 2 - 8)
            c.clipPath(p.detach(), True)
            c.translate(-z / 2, -z / 2)
            c.saveLayer(None, skia.Paint(ColorFilter=GRIS_NB))
            if clip_de(s, nom) or nom in DECORS:
                montrer(c, s, nom, z, z, t, u, 4)
            else:
                c.drawRect(skia.Rect.MakeWH(z, z), pinceau("#ECEBE9"))
                coller(c, nom, z / 2, z / 2, z * .68, z * .68)
            c.restore()
            c.restore()
            capitales(c, mot, X, 960 + z / 2 + 66, 42, NOIR, borne(u * 5), 300 if n > 1 else 700)
    return {"zone": "bloc", "plein": True, "devant": dessus, "vignette": (700, 210, 300, 300), "legende": ("gris", 1400, False), "sons": [(s["a"], "souffle", .8), (d + .05, "volet", .8)] + [(a, "pop", .8) for a in qo]}


FORMATS = {f.__name__: f for f in (broll, mosaique, panneau, verre, relief, sommaire, dechire, cas, dossier)}
