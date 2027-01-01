"""Les outils de dessin du moteur de série : mouvements, textes, polices, images."""
import math
import os
import pathlib

import cv2
import numpy as np
import skia

ICI = pathlib.Path(__file__).resolve().parent.parent
CACHE = pathlib.Path.home() / ".cache/ep-montage/polices"
W, H = 1080, 1920
BLANC, NOIR = "#FFFFFF", "#111014"
COULEURS = {"rose": "#FF2E78", "vert": "#22C55E", "bleu": "#2F6BFF", "orange": "#FF7A1A", "jaune": "#FFC91F", "violet": "#8B5CF6", "rouge": "#F0323C"}
POLICES = {"fin": ("inter-tight", 620), "italique": ("inter-tight-italic", 520), "gras": ("inter-tight", 800), "noir": ("inter-tight", 900), "serif": ("playfair-italic", 640), "main": ("caveat", 700), "leger": ("inter-tight", 500), "heure": ("inter-tight", 360), "chic": ("instrument-serif", 400), "chicit": ("instrument-serif-italic", 400), "affiche": ("anton", 400), "mono": ("space-mono", 700), "pinceau": ("amatic", 700), "livre": ("source-serif", 700), "roman": ("source-serif", 500), "machine": ("space-mono", 400), "titre": ("inter-tight", 800), "cap": ("inter-tight", 900), "capfin": ("inter-tight", 700), "sous": ("inter-tight", 700), "capit": ("inter-tight-italic", 800), "logo": ("playfair-italic", 900)}
SERRE = {"fin": -.045, "italique": -.045, "gras": -.06, "noir": -.065, "serif": -.04, "main": 0, "leger": -.035, "heure": -.045, "chic": -.03, "chicit": -.03, "affiche": -.005, "mono": -.02, "pinceau": -.01, "livre": -.035, "roman": -.02, "machine": -.05, "titre": -.042, "cap": .012, "capfin": .015, "sous": -.012, "capit": -.018, "logo": -.022}
_f, _i = {}, {}

# `lettres:` dans la fiche : tout le reel change d'écriture, sous-titres et dessins ensemble. (police prise à la place, taille, en capitales ?)
LETTRES = {"fine": {},
           "livre": {"leger": ("roman", .96, 0), "chicit": ("serif", .84, 0), "chic": ("serif", .84, 0)},
           "affiche": {"leger": ("capfin", .74, 1), "chicit": ("affiche", .86, 1), "chic": ("affiche", .86, 1)},
           "machine": {"leger": ("machine", .82, 0), "chicit": ("mono", .74, 0), "chic": ("mono", .74, 0)},
           "main": {"leger": ("leger", 1., 0), "chicit": ("main", 1.12, 0), "chic": ("main", 1.12, 0)}}
_mode = {}
ENCRE = {"#FFFFFF": ("#14161C", 1.), "#05070C": ("#FFFFFE", .5), "#14040A": ("#FFFFFE", 1.6), "#000000": ("#FFFFFE", .4), "#0A0C11": ("#F4F5F7", 1.), "#C9CBD1": ("#6B6F78", 1.)}


def habiller(nom, encre=False, veste=False):
    if nom not in LETTRES:
        raise SystemExit(f"lettres : au choix {', '.join(LETTRES)}")
    if _mode.get("nom", "fine") != nom:
        for k in [k for k in _i if len(k) == 3 and isinstance(k, tuple)]:
            del _i[k]
    _mode.update(nom=nom, a=LETTRES[nom], encre=encre, veste=veste)


def preparer_polices():
    """Skia ne lit pas le woff2 variable : on fabrique une fois chaque graisse dont on a besoin."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    CACHE.mkdir(parents=True, exist_ok=True)
    for nom, (src, w) in POLICES.items():
        p = CACHE / f"{nom}.ttf"
        if not p.exists():
            f = TTFont(ICI / "fonts" / f"{src}.woff2")
            f = instantiateVariableFont(f, {"wght": w}) if "fvar" in f else f
            if nom == "logo":  # des chiffres à hauteur de capitale : « 120 g » en relief se lit d'un coup
                noms = "zero one two three four five six seven eight nine".split()
                for t in f["cmap"].tables:
                    t.cmap.update({k: v + ".lf" for k, v in t.cmap.items() if v in noms})
            f.flavor = None
            f.save(str(p) + f".{os.getpid()}")
            os.replace(str(p) + f".{os.getpid()}", p)


def borne(x, a=0., b=1.):
    return a if x < a else b if x > b else x


def vite(x):
    return 0. if x <= 0 else 1. if x >= 1 else 1 - (1 - x) ** 4.2


def doux(x):
    x = borne(x)
    return x * x * (3 - 2 * x)


def ressort(x):
    """Dépasse à peine (3 %), puis se pose : un gros rebond fait amateur, aucune référence n'en a."""
    return 0. if x <= 0 else 1. if x >= 1 else 1 - math.exp(-6.5 * x) * math.cos(5 * x)


def pose(u):
    """Ce qui reste à parcourir, de 1 à 0 (mesuré image par image sur Marvin Ndiaye et artzenmedia le 30/12/2026).
    3 images pour faire l'essentiel, puis un dernier dixième qui s'éteint en 1 à 2 s : ça ne rebondit jamais et ça ne se fige jamais."""
    return 1. if u <= 0 else .82 * math.exp(-u * 17) + .18 * math.exp(-u * 1.9)


def file(u, px):
    """Le flou de vitesse des 3 premières images."""
    return max(0., 1 - u / .1) * px


def hasard(i):
    x = math.sin(i * 127.1 + 311.7) * 43758.5453
    return x - math.floor(x)


def teinte(h, a=1.):
    if _mode.get("encre"):  # `encre: noire` : le blanc devient de l'encre, les ombres deviennent un léger halo clair
        h, a = ENCRE.get(h, (h, 1.))[0], a * ENCRE.get(h, (h, 1.))[1]
    h = COULEURS.get(h, h).lstrip("#")
    return skia.Color(int(h[:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(255 * borne(a)))


def pinceau(c, a=1., trait=0, **k):
    p = skia.Paint(AntiAlias=True, Color=teinte(c, a))
    if trait:
        p.setStyle(skia.Paint.kStroke_Style)
        p.setStrokeWidth(trait)
        p.setStrokeCap(skia.Paint.kRound_Cap)
        p.setStrokeJoin(skia.Paint.kRound_Join)
    return p


def police(nom, px):
    nom, e, _ = _mode.get("a", {}).get(nom, (nom, 1., 0))
    px *= e
    k = (nom, round(px, 1))
    if k not in _f:
        if nom not in _f:
            _f[nom] = skia.Typeface.MakeFromFile(str(CACHE / f"{nom}.ttf"))
        f = skia.Font(_f[nom], k[1])
        f.setSubpixel(True)
        f.setEdging(skia.Font.Edging.kAntiAlias)
        _f[k] = f
    return _f[k]


def _pos(txt, nom, px):
    k = (txt, nom, round(px, 1))
    if k not in _i:
        f = police(nom, px)
        vrai, e, cap = _mode.get("a", {}).get(nom, (nom, 1., 0))
        g = f.textToGlyphs(txt.upper() if cap else txt)
        l = np.array(f.getWidths(g)) + SERRE[vrai] * px * e
        _i[k] = (g, np.concatenate([[0], np.cumsum(l)]))
    return _i[k]


def large(txt, nom, px):
    return float(_pos(txt, nom, px)[1][-1] - SERRE[nom] * px) if txt else 0.


def tenir(txt, nom, px, maxi):
    """La plus grande taille qui tient dans la largeur."""
    return min(px, px * maxi / max(1, large(txt, nom, px)))


def couper(txt, nom, px, maxi):
    """Coupe en lignes équilibrées."""
    mots, n = txt.split(), max(1, math.ceil(large(txt, nom, px) / maxi))
    for k in (1.04, 1.14, 1.26, 1.42, 9):
        # On élargit jusqu'à tenir dans le nombre de lignes prévu : pas de mot seul à la fin.
        l, cible = [], large(txt, nom, px) / n * k
        for m in mots:
            if l and large(l[-1] + " " + m, nom, px) <= min(maxi, max(cible, large(m, nom, px))):
                l[-1] += " " + m
            else:
                l.append(m)
        if len(l) <= n:
            break
    return l


def ecrire(c, txt, x, y, px, nom="fin", coul=BLANC, a=1., pos="c", flou=(0, 0), ombre=.35, n=None):
    """y = ligne de base. n = nombre de lettres visibles (écriture à la machine)."""
    if a <= .01 or not txt:
        return
    g, xs = _pos(txt, nom, px)
    x -= {"g": 0, "c": .5, "d": 1}[pos] * large(txt, nom, px)
    if n is not None:
        g = g[: int(n)]
        if not len(g):
            return
    f = police(nom, px)
    b = skia.TextBlobBuilder()
    b.allocRunPosH(f, g, [float(q) for q in xs[: len(g)]], 0)
    b = b.make()
    if ombre and flou[0] + flou[1] < 2:
        o = pinceau("#14040A", a * ombre)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, max(1., px * .05) if not _mode.get("encre") else 13.))
        c.drawTextBlob(b, x, y + px * .025, o)
    p = pinceau(coul, a)
    if flou[0] + flou[1] > .6:
        p.setImageFilter(skia.ImageFilters.Blur(flou[0], flou[1]))
    c.drawTextBlob(b, x, y, p)


def porter(c, txt, x, y, px, nom, a, pos="c"):
    """L'ombre d'un texte posé sur une image qu'on n'assombrit pas : serrée pour le contour, large pour le détacher."""
    g, xs = _pos(txt, nom, px)
    x -= {"g": 0, "c": .5, "d": 1}[pos] * large(txt, nom, px)
    b = skia.TextBlobBuilder()
    b.allocRunPosH(police(nom, px), g, [float(q) for q in xs[: len(g)]], 0)
    b = b.make()
    for s, k, dy in ((px * .16, .55, .05), (max(1.5, px * .035), .85, .02)):
        o = pinceau("#05070C", a * k)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, s))
        c.drawTextBlob(b, x, y + px * dy, o)


def sortir_du_flou(c, txt, x, y, px, nom, u, f=0., coul=BLANC, pos="g", ombre=.5):
    """Un mot naît d'un flou, se pose, puis repart dans le flou (u : temps depuis qu'il est dit, f : 0 à 1 à la sortie)."""
    if u <= 0:
        return
    v = vite(u / .42)
    q = ((1 - v) + f) * px * .16
    ecrire(c, txt, x, y + (1 - v) * px * .2 - f * px * .1, px, nom, coul, borne(u * 5) * (1 - f), pos, (q, q), ombre)


def boite(c, x, y, l, h, r, coul, a=1., ombre=.0, trait=0, tcoul=None):
    q = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, l, h), r, r)
    if ombre:
        o = pinceau("#000000", a * ombre)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 16))
        c.drawRRect(q.makeOffset(0, 12), o)
    if coul:
        c.drawRRect(q, pinceau(coul, a))
    if trait:
        c.drawRRect(q, pinceau(tcoul or BLANC, a, trait))


def image(nom):
    """Un nom de objets/, un écran de l'appli (ecran-accueil, ecran-seance, ecran-repas, ecran-semaine) ou un fichier."""
    if nom not in _i:
        p = ICI / "objets" / f"{nom}.webp"
        if _mode.get("sans_icones") and p.exists():
            raise SystemExit(f"« {nom} » est une icône : plus aucune dans un reel (31/12/2026, « dans tes références y a pas ça »). Prends @geste, @programme ou @creme avec un geste de gestes.py")
        if nom.startswith("ecran-"):
            p = ICI.parent.parent / "public/landing" / f"v5-{nom[6:]}.webp"
        if not p.exists():
            p = pathlib.Path(nom).expanduser()
        if not p.exists():
            raise SystemExit(f"Image inconnue : {nom}. Voir la liste dans {ICI / 'objets'}")
        _i[nom] = skia.Image.open(str(p)).convert(alphaType=skia.kPremul_AlphaType, colorType=skia.kN32_ColorType)
    return _i[nom]


def coller(c, nom, x, y, l, h, a=1., remplir=False, r=0):
    """Centré en x, y, dans une boîte l × h."""
    im = image(nom)
    k = (max if remplir else min)(l / im.width(), h / im.height())
    w, v = im.width() * k, im.height() * k
    c.save()
    if remplir:
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - l / 2, y - h / 2, l, h), r, r), True)
    c.drawImageRect(im, skia.Rect.MakeXYWH(x - w / 2, y - h / 2 if remplir else y - v / 2, w, v), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), pinceau(BLANC, a))
    c.restore()


def chemin(d):
    from fontTools.pens.basePen import BasePen
    from fontTools.svgLib.path import parse_path
    q = skia.PathBuilder() if hasattr(skia, "PathBuilder") else skia.Path()

    class Plume(BasePen):
        def _moveTo(self, p):
            q.moveTo(*p)

        def _lineTo(self, p):
            q.lineTo(*p)

        def _curveToOne(self, a, b, p):
            q.cubicTo(*a, *b, *p)

        def _closePath(self):
            q.close()
    parse_path(d, Plume(None))
    return q.detach() if hasattr(q, "detach") else q


def tracer(c, d, a, coul=BLANC, trait=9, boil=0, alpha=1.):
    """Un tracé SVG qui se dessine de 0 à 1, avec un léger tremblement de main."""
    if a <= 0:
        return
    k = ("tr", d)
    if k not in _i:
        _i[k] = chemin(d)
    p = pinceau(coul, alpha, trait)
    e = skia.DiscretePathEffect.Make(26, 2.4, int(boil) % 3 + 1)
    # Skia ne rend rien quand il n'y a presque rien à couper : le trait est alors entier.
    bout = skia.TrimPathEffect.Make(0, a, skia.TrimPathEffect.Mode.kNormal) if a < 1 else None
    p.setPathEffect(skia.PathEffect.MakeCompose(e, bout) if bout else e)
    c.drawPath(_i[k], p)


def sans_lui(p, v):
    """La pièce sans la personne (v : 1 = pièce, 0 = lui). Le trou se remplit de proche en proche avec ce qui le touche : au bord, la couleur est celle du mur juste à côté, donc aucune silhouette ne reste."""
    h, w = v.shape
    k = max(w, h) // 160
    m, n = (w // k, h // k)
    q, u = cv2.resize(p * v[..., None], (m, n), interpolation=cv2.INTER_AREA), cv2.resize(v, (m, n), interpolation=cv2.INTER_AREA)
    r = np.zeros_like(q)
    for s in (40, 16, 7, 3, 1.3):
        g = cv2.GaussianBlur(u, (0, 0), s)
        x = np.clip(g / .12, 0, 1)[..., None]
        r = r * (1 - x) + x * cv2.GaussianBlur(q, (0, 0), s) / (g[..., None] + 1e-4)
    return p * v[..., None] + cv2.resize(r, (w, h), interpolation=cv2.INTER_CUBIC) * (1 - v[..., None])
