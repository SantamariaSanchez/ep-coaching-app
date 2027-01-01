"""La marque d'Emmanuel en vidéo (31/12/2026) : « ce qui compte sort du mur ».

Elle vient de son logo, pas d'une mode : des lettres blanc rosé, noires et italiques, qui sortent d'un mur de plâtre avec un relief rose, toujours vers le bas à droite.
La règle qui tient tout : à l'écran, tout est à plat, et 1 seule chose est en relief. C'est elle qu'il faut retenir.

Ce qui ne change jamais : la lettre du logo pour LE mot (Playfair Display noir italique), le gras serré pour le reste, les sous-titres (legendes.py), les teintes ci-dessous, le geste (ça arrive à plat, puis ça sort du mur avec un « toc »).
Ce qui change d'un reel à l'autre : l'univers, 1 par format du compte (lib/reel-series.ts). Il décide de l'accroche, de la page, de la matière et de la musique.
"""
import math

import numpy as np
import skia

from outils import *  # noqa: F403

# Relevées au pixel dans le logo.
FACE, ROSE, ROSE_BAS, CREUX = "#F8EDEE", "#F0A6AE", "#C4626E", "#3A1218"
VIF = "#E8566B"    # le rose du creux, plus franc : une ligne, un trait, un mot sur du blanc
NUIT, PAGE, PLATRE, JAUNE = "#0F0A0B", "#FBF5F2", "#A9A196", "#FFC53D"

UNIVERS = {
    "mur": {"pour": "Histoire vraie", "format": "relief", "accent": VIF, "accent2": ROSE, "musique": ("tendre", "intime", "espoir"), "sens": "que des mots, énormes, qui sortent du mur. Aucune carte."},
    "carnet": {"pour": "On fait le point", "format": "carnet", "accent": VIF, "accent2": ROSE, "musique": ("clarte", "salle", "elan"), "sens": "sa page de notes : 1 idée par page, dessinée en grand, le numéro en relief."},
    "ticket": {"pour": "Ce qu'on te vend", "format": "ticket", "accent": VIF, "accent2": JAUNE, "musique": ("tranche", "tension", "malice"), "sens": "le ticket de caisse sort ligne par ligne, le vrai total tombe en relief."},
    "bulles": {"pour": "Ça t'est arrivé", "format": "bulles", "accent": VIF, "accent2": ROSE, "musique": ("malice", "intime", "clarte"), "sens": "ce qu'elle se dit, puis ce qu'il lui répond, en grosses bulles épaisses."},
    "loupe": {"pour": "Sous tes yeux", "format": "loupe", "accent": VIF, "accent2": ROSE, "musique": ("clarte", "malice", "salle"), "sens": "1 grande loupe sur le détail que personne ne regarde, ses noms sur des traits fins."},
}


def melanger(a, b, k):
    f = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02X%02X%02X" % tuple(round(x + (y - x) * k) for x, y in zip(f(a), f(b)))


def sort(u):
    """Le geste de la marque. Le mot est là, à plat ; 0,12 s plus tard il sort du mur, dépasse d'un cheveu et se cale."""
    u = (u - .12) / .42
    return 0. if u <= 0 else 1. if u >= 1.6 else 1 - math.exp(-5.6 * u) * math.cos(6.4 * u)


def part(u):
    """Une sortie : elle démarre doucement puis s'échappe (ugoki.ai)."""
    u = borne(u)
    return u * u * (2.2 * u - 1.2) if u > .55 else u * u * .02


def epaisseur(c, dessine, D, k, a=1., haut=ROSE, bas=ROSE_BAS):
    """La tranche : la même forme empilée en biais, claire contre la face, foncée au fond. `dessine(c, dx, pinceau)` la pose."""
    d = D * k
    if d < .6:
        return
    n = max(2, math.ceil(d / 1.4))
    o = pinceau(CREUX, .42 * a * borne(k))
    o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, max(2., D * .5)))
    dessine(c, d * 1.25, o)
    for i in range(n, 0, -1):
        dessine(c, d * i / n, pinceau(melanger(haut, bas, (i / n) ** .8), a))


PLONGE = set("gjpqyç,;Q")


def pied(txt, px):
    """Ce qui descend sous la ligne : un mot avec un p ou un q a besoin de place."""
    return px * (.27 if PLONGE & set(txt) else .02)


def relief(c, txt, x, y, px, k=1., a=1., pos="c", face=FACE, nom="logo", haut=ROSE, bas=ROSE_BAS):
    """Un mot dans la lettre du logo. k : 0 à plat, 1 sorti du mur."""
    if a <= .01 or not txt:
        return
    g, xs = _pos_(txt, nom, px)
    x -= {"g": 0, "c": .5, "d": 1}[pos] * large(txt, nom, px)
    b = skia.TextBlobBuilder()
    b.allocRunPosH(police(nom, px), g, [float(q) for q in xs[: len(g)]], 0)
    b = b.make()
    D = max(5., px * .082)
    if a < .99:
        c.saveLayerAlpha(None, int(255 * a))
    # La face avance vers nous : elle recule d'autant en haut à gauche, le mot reste centré.
    x, y = x - D * k * .45, y - D * k * .45
    epaisseur(c, lambda c, d, p: c.drawTextBlob(b, x + d, y + d, p), D, k, 1., haut, bas)
    c.drawTextBlob(b, x - max(.8, px * .004), y - max(.8, px * .004), pinceau("#FFFFFF"))
    c.drawTextBlob(b, x, y, pinceau(face))
    if a < .99:
        c.restore()


def bloc(c, chemin_, D, k=1., a=1., face=FACE, haut=ROSE, bas=ROSE_BAS):
    """N'importe quelle forme, avec la même tranche que les lettres."""
    def pose_(c, d, p):
        c.save()
        c.translate(d, d)
        c.drawPath(chemin_, p)
        c.restore()
    epaisseur(c, pose_, D, k, a, haut, bas)
    c.drawPath(chemin_, pinceau(face, a))


def _pos_(*a):
    import outils
    return outils._pos(*a)


_mur = {}


def platre(teinte_=PLATRE, force=1.):
    """Le mur du logo : du plâtre taloché, calculé une fois. Ni dégradé, ni grain de cinéma."""
    k = (teinte_, force)
    if k not in _mur:
        r = np.random.default_rng(31)
        h, w = 960, 540
        m = np.zeros((h, w), np.float32)
        for n, v in ((2, 1.), (5, 1.), (11, .8), (24, .6), (60, .38), (150, .25)):
            q = r.random((max(2, n * 16 // 9), n)).astype(np.float32) - .5
            m += cv2.resize(q, (w, h), interpolation=cv2.INTER_CUBIC) * v
        # La taloche : des plaques courtes, dans tous les sens, et des petits trous d'air.
        t = sum(cv2.warpAffine(cv2.GaussianBlur(r.random((h, w)).astype(np.float32) - .5, (0, 0), 7, sigmaY=1.6), cv2.getRotationMatrix2D((w / 2, h / 2), g, 1.5), (w, h), borderMode=cv2.BORDER_REFLECT) for g in (18, -34, 71))
        trous = cv2.GaussianBlur((r.random((h, w)) > .9994).astype(np.float32), (0, 0), 1.1)
        m = m * 17 + t / (t.std() + 1e-6) * 1.7 + (r.random((h, w)).astype(np.float32) - .5) * 4 - trous * 120
        b = np.array([int(teinte_[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
        im = np.clip(b + (m * force)[..., None] * (1., 1., 1.02), 0, 255).astype(np.uint8)
        im = cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC)
        _mur[k] = skia.Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGR2BGRA), skia.kBGRA_8888_ColorType)
    return _mur[k]


def univers(regl):
    """Applique l'univers aux réglages de la fiche. Sans univers, un ancien reel se refait exactement comme avant."""
    n = regl["univers"]
    if not n:
        return None
    if n not in UNIVERS:
        raise SystemExit("univers : au choix " + ", ".join(f"{k} ({v['pour']})" for k, v in UNIVERS.items()))
    u = UNIVERS[n]
    for a in ("accent", "accent2"):
        regl[a] = regl[a] or u[a]
    regl["musique"] = regl["musique"] or u["musique"][0]
    return u
