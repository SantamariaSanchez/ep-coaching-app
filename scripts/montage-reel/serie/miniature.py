"""Miniatures YouTube, 1920 x 1080 (26/12/2026, exemples d'Alex Hormozi choisis par Emmanuel).

1 idée par miniature, 2 à 4 mots, lui au milieu et ses cheveux qui touchent le texte. Le coin en bas à droite reste vide : YouTube y pose la durée.

    python miniature.py personne.png dossier       personne.png : lui détouré, fond transparent, 1500 px de haut au moins

    tableau    fond blanc, croquis au feutre autour de lui (« IDIOT PROOF », « Stop Being Nice »)
    fleche     un objet, une flèche, un autre objet, sur fond sombre (« go fast »)
    phrase     la phrase qu'on se dit, le mot qui fait mal barré (« be the exception »)
"""
import math
import pathlib
import sys

import cv2
import numpy as np
import skia

from outils import *  # noqa: F403

L, H_ = 1920, 1080
ENCRE, ROSE = "#111116", "#FF2E78"


def calmer(im):
    """Ôte les taches de couleur laissées par la compression, sans toucher aux formes ni au grain."""
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)
    lisse = cv2.GaussianBlur(cv2.medianBlur(lab, 21), (0, 0), 7)
    lab[..., 1:] = (lab[..., 1:] * .25 + lisse[..., 1:] * .75).astype(np.uint8)
    # Les rouges très vifs (lèvres) redescendent : le contraste ajouté après les remonte.
    a = lab[..., 1].astype(np.float32)
    lab[..., 1] = np.where(a > 146, 146 + (a - 146) * .45, a).astype(np.uint8)
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)


def photo(f, eclat=1.1, sature=1.03):
    q = cv2.imread(str(f), cv2.IMREAD_UNCHANGED)
    y = np.where(q[..., 3].max(1) > 30)[0]
    q = q[y[0]:]
    hsv = cv2.cvtColor(calmer(q[..., :3].copy()), cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * sature, 0, 255)
    im = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32) / 255
    # Un peu de contraste et de netteté : à la taille d'un timbre, c'est ce qui le fait sortir.
    im = np.clip((im - .5) * 1.07 + .5, 0, 1) ** (1 / eclat)
    im = np.clip(im + .3 * (im - cv2.GaussianBlur(im, (0, 0), 3)), 0, 1)
    a = np.clip((q[..., 3:].astype(np.float32) / 255 - .22) / .7, 0, 1)
    # Une mèche coupée par le haut du cadre s'efface au lieu de finir net.
    a[:40] *= (np.linspace(0, 1, 40, dtype=np.float32) ** 1.5)[:, None, None]
    return skia.Image.fromarray((np.dstack([im * a, a]) * 255).astype(np.uint8).copy(), colorType=skia.kBGRA_8888_ColorType)


def poser_photo(c, im, x, y, h, ombre="#000000", force=.4, flou=34, contour=0):
    """x : milieu, y : haut des cheveux, h : hauteur (il sort par le bas)."""
    k = h / im.height()
    r = skia.Rect.MakeXYWH(x - im.width() * k / 2, y, im.width() * k, h)
    s = skia.SamplingOptions(skia.CubicResampler.Mitchell())
    p = skia.Paint(AntiAlias=True, ColorFilter=skia.ColorFilters.Blend(teinte(ombre, force), skia.BlendMode.kSrcIn), ImageFilter=skia.ImageFilters.Blur(flou, flou))
    c.drawImageRect(im, r, s, p)
    if contour:
        q = skia.Paint(AntiAlias=True, ColorFilter=skia.ColorFilters.Blend(teinte("#FFFFFF"), skia.BlendMode.kSrcIn), ImageFilter=skia.ImageFilters.Dilate(contour, contour))
        c.drawImageRect(im, r, s, q)
    c.drawImageRect(im, r, s, None)


def feutre(c, pts, coul=ENCRE, trait=6, ferme=False, graine=1, a=1.):
    """Une ligne à main levée : les points tremblent un peu, le trait passe par tous."""
    if ferme:
        pts = list(pts) + [pts[0]]
    p, n = skia.PathBuilder(), 0
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        m = max(2, int(math.hypot(x2 - x1, y2 - y1) / 26))
        for i in range(m + 1):
            v = i / m
            x, y = x1 + (x2 - x1) * v + (hasard(graine * 31 + n) - .5) * 3, y1 + (y2 - y1) * v + (hasard(graine * 57 + n) - .5) * 3
            p.lineTo(x, y) if n else p.moveTo(x, y)
            n += 1
    c.drawPath(p.detach(), pinceau(coul, a, trait))


def ovale(c, x, y, rx, ry, coul=ENCRE, trait=6, graine=1, tour=1.04):
    feutre(c, [(x + rx * math.cos(-1.4 + z / 40 * 2 * math.pi * tour), y + ry * math.sin(-1.4 + z / 40 * 2 * math.pi * tour)) for z in range(41)], coul, trait, graine=graine)


def fleche_main(c, x1, y1, x2, y2, bosse, coul=ENCRE, trait=8, tete=30):
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2 - bosse
    pts = [((1 - v) ** 2 * x1 + 2 * v * (1 - v) * mx + v * v * x2, (1 - v) ** 2 * y1 + 2 * v * (1 - v) * my + v * v * y2) for v in (i / 16 for i in range(17))]
    feutre(c, pts, coul, trait, graine=int(x1))
    r = math.atan2(y2 - my, x2 - mx)
    for s in (-.55, .55):
        feutre(c, [(x2, y2), (x2 - tete * math.cos(r + s), y2 - tete * math.sin(r + s))], coul, trait, graine=3)


def main(c, txt, x, y, px, coul=ENCRE, pos="c"):
    ecrire(c, txt, x, y, px, "main", coul, 1, pos, ombre=0)


def titre(c, morceaux, y, larg, x=L / 2, nom="gras", ombre=0.):
    """1 ligne, plusieurs couleurs, à la largeur voulue. Rend la taille."""
    # Une espace plus large que celle de la police : en petit, les mots se collaient.
    px = 100 * larg / (sum(large(t, nom, 100) for t, _ in morceaux) + 27 * (len(morceaux) - 1))
    X = x - larg / 2
    for t, coul in morceaux:
        ecrire(c, t, X, y, px, nom, coul, 1, "g", ombre=ombre)
        X += large(t, nom, px) + px * .27 if t != morceaux[-1][0] else 0
    return px


def fond_radial(c, a, b, x=.5, y=.42, r=1150):
    c.drawPaint(skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(L * x, H_ * y), r, [teinte(a), teinte(b)])))


def croquis(c):
    """Le trajet de la vidéo, au feutre : 18:00, le sac, le canapé ; puis les 7 questions, la batterie, l'agenda."""
    # L'heure
    ovale(c, 150, 385, 78, 78)
    feutre(c, [(150, 385), (150, 335)], trait=7)
    feutre(c, [(150, 385), (150, 432)], ROSE, 7)
    for z in range(12):
        r = z * math.pi / 6
        c.drawCircle(150 + 62 * math.cos(r), 385 + 62 * math.sin(r), 3, pinceau(ENCRE))
    main(c, "18h", 150, 520, 66)
    fleche_main(c, 246, 370, 330, 372, 26)
    # Le sac
    feutre(c, [(356, 362), (560, 352), (574, 462), (366, 470)], ferme=True, graine=2)
    feutre(c, [(410, 360), (424, 300), (492, 296), (508, 354)], graine=4)
    feutre(c, [(388, 396), (544, 388)], graine=5)
    feutre(c, [(414, 362), (418, 468)], ROSE, 5, graine=6)
    feutre(c, [(510, 354), (518, 464)], ROSE, 5, graine=7)
    main(c, "prêt", 464, 524, 60)
    fleche_main(c, 440, 556, 372, 640, -20)
    # Le canapé
    feutre(c, [(96, 740), (92, 660), (118, 634), (398, 630), (424, 656), (420, 738)], graine=8)
    feutre(c, [(62, 712), (98, 706), (108, 792), (410, 790), (418, 704), (456, 710), (458, 852), (62, 856)], ferme=True, graine=9)
    feutre(c, [(258, 634), (258, 790)], graine=10, trait=5)
    for x in (92, 428):
        feutre(c, [(x, 856), (x, 884)], graine=x)
    main(c, "20 min", 258, 948, 66, ROSE)
    for i, (x, y, px) in enumerate(((300, 604, 44), (336, 574, 56), (382, 536, 68))):
        main(c, "z", x, y, px)
    # Les 7 questions
    for i in range(7):
        x, y = 1398 + (i % 4) * 128 + (64 if i > 3 else 0), 360 + (i // 4) * 122
        ovale(c, x, y, 47, 47, ROSE if i == 4 else ENCRE, 6, graine=20 + i)
        main(c, str(i + 1), x, y + 23, 68, ROSE if i == 4 else ENCRE)
    # La batterie vide
    feutre(c, [(1440, 604), (1656, 600), (1660, 700), (1444, 704)], ferme=True, graine=30)
    feutre(c, [(1660, 634), (1680, 634), (1681, 668), (1661, 669)], graine=31)
    c.drawRoundRect(skia.Rect.MakeXYWH(1456, 617, 30, 72), 5, 5, pinceau(ROSE))
    main(c, "5 %", 1580, 672, 62)
    # L'agenda
    feutre(c, [(1730, 604), (1872, 600), (1876, 724), (1734, 728)], ferme=True, graine=32)
    feutre(c, [(1732, 636), (1874, 632)], graine=33, trait=5)
    for i in range(3):
        x = 1762 + i * 42
        feutre(c, [(x - 12, 668), (x + 12, 692)], ROSE, 6, graine=40 + i)
        feutre(c, [(x + 12, 668), (x - 12, 692)], ROSE, 6, graine=50 + i)
    # La confiance qui descend
    feutre(c, [(1500, 762), (1500, 930), (1640, 930)], graine=34)
    feutre(c, [(1512, 790), (1538, 778), (1562, 812), (1588, 834), (1612, 890), (1634, 908)], ROSE, 8, graine=35)


def tableau(c, im):
    fond_radial(c, "#FFFFFF", "#E9E9EE")
    croquis(c)
    titre(c, [("aucune", ENCRE), ("volonté ?", ROSE)], 218, 1560)
    poser_photo(c, im, 960, 236, 1020, force=.42)


def fleche(c, im):
    fond_radial(c, "#3A1226", "#0B070B", .32, .45, 1250)
    for nom, x, y, l, r in (("sac", 335, 300, 520, -8), ("canape", 335, 800, 600, 0)):
        o = image(nom)
        h = l * o.height() / o.width()
        c.save()
        c.translate(x, y)
        c.rotate(r)
        p = skia.Paint(AntiAlias=True, ColorFilter=skia.ColorFilters.Blend(teinte("#FF5C9A", .55), skia.BlendMode.kSrcIn), ImageFilter=skia.ImageFilters.Blur(46, 46))
        for q in (p, None):
            c.drawImageRect(o, skia.Rect.MakeXYWH(-l / 2, -h / 2, l, h), skia.SamplingOptions(skia.CubicResampler.Mitchell()), q)
        c.restore()
    ecrire(c, "18:00", 670, 350, 175, "gras", "#FFFFFF", 1, "g", ombre=.6)
    ecrire(c, "18:20", 670, 850, 175, "gras", "#FF5C9A", 1, "g", ombre=.8)
    fleche_main(c, 850, 420, 850, 655, 0, "#FFFFFF", 16, 62)
    poser_photo(c, im, 1500, 70, 1140, ombre="#FF2E78", force=.5, flou=60)


def phrase(c, im):
    fond_radial(c, "#4B4B53", "#0D0D11", .5, .4, 1150)
    # Ce qu'on se répète, au fond.
    for i in range(6):
        for j in range(-1, 3):
            titre(c, [(m, "#4A4A53") for m in ("je", "n'ai", "aucune", "volonté")], 120 + i * 130, 900, j * 1010 + (i % 2) * 480)
    poser_photo(c, im, 960, 40, 1190, force=.7, flou=50)
    ombre = skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 560), skia.Point(0, 1080)], [skia.Color(6, 6, 9, 0), skia.Color(6, 6, 9, 235)]))
    c.drawRect(skia.Rect.MakeLTRB(0, 560, L, H_), ombre)
    px, b = 290, "nul"
    lj, ls, lb = (large(m, "gras", px) for m in ("je", "suis", b))
    x0 = 90
    ecrire(c, "je", x0, 985, px, "gras", "#FFFFFF", 1, "g", ombre=.6)
    ecrire(c, "suis", x0 + lj + 72, 985, px, "gras", "#FFFFFF", 1, "g", ombre=.6)
    X = x0 + lj + 72 + ls + 100
    c.drawRect(skia.Rect.MakeXYWH(X - 26, 742, lb + 56, 280), pinceau(ROSE))
    ecrire(c, b, X, 985, px, "gras", "#FFFFFF", 1, "g", ombre=0)
    feutre(c, [(X - 60, 930), (X + lb + 62, 838)], "#0D0D11", 26, graine=5)


MODELES = {"tableau": tableau, "fleche": fleche, "phrase": phrase}


def faire(nom, personne, sortie):
    s = skia.Surface(L, H_)
    with s as c:
        MODELES[nom](c, photo(personne))
    s.makeImageSnapshot().save(str(sortie), skia.kJPEG, 93)


if __name__ == "__main__":
    d = pathlib.Path(sys.argv[2])
    for n in sys.argv[3:] or MODELES:
        faire(n, sys.argv[1], d / f"{n}.jpg")
