"""Les formats « cartes » (8 références du 25/12/2026 au soir). Marchent avec tous les styles.

    @accroche ce que je fais / pour *progresser / à la #salle      LE titre de l'accroche, empilé au-dessus de sa tête, déjà là à la 1re image
                                             (sans marque : fine italique, « * » : gras coloré, « # » : énorme)
    @fond nuit | salle=séance                le mur derrière lui devient une scène teintée, elle change au mot dit
    @collage haltere | bol=assiette | nuit   fond blanc, les images tombent l'une sur l'autre, lui dans une carte en bas (4 à 8 images)
    @vitrine Ton appli | ecran-seance:séance | ecran-repas:repas       fond crème, des cartes arrivent en éventail sous une étiquette, lui en bas
    @carre                                   lui dans un carré arrondi, le reste de l'écran en couleur sombre, ses mots en 3 tailles

Images : un objet, un décor (montagne, nuit, mer, horloge, salle, rayons:objet), un écran de l'appli, un clip IA.
"""
import math

import skia

from outils import *  # noqa: F403
from scenes import HAUT_LIBRE, fuite, instants, items
from scenes_studio import COUTURE, DECORS, clip_de, decors, degrade, montrer, polygone

BAS = (40, 930, 1000, 830)  # sa carte sous le collage
CARRE = (40, 400, 1000, 1060)
PASTELS = [("#F7C9B6", "#E98B6D"), ("#BFD3F2", "#7C9BD6"), ("#F6E3A8", "#E3B94F"), ("#CFE3C8", "#8DB583"), ("#E3CDEB", "#A987C2"), ("#26242B", "#0F0E12")]


def sombre(coul, k):
    """La couleur du reel, presque noire."""
    q = teinte(coul)
    return "#" + "".join(f"{int(v * k):02x}" for v in (q >> 16 & 255, q >> 8 & 255, q & 255))


def tuile(c, s, nom, l, h, t, u, i):
    """Remplit la boîte 0, 0, l, h. Un objet seul reçoit un fond de couleur, un écran de l'appli se cale en haut."""
    brut = nom.partition(":")[0].strip()
    if brut.startswith("ecran-"):
        coller(c, brut, l / 2, h / 2, l, h, 1, True)
    elif brut in DECORS or clip_de(s, brut):
        montrer(c, s, nom, l, h, t, u, 6)
    else:
        a, b = PASTELS[i % len(PASTELS)]
        c.drawRect(skia.Rect.MakeWH(l, h), degrade(0, h, a, b))
        z = min(l, h) * .8 * (1 + .015 * min(3, max(0, u)))
        coller(c, brut, l / 2, h / 2, z, z)


def etoile(c, x, y, r, t, i):
    """Une étincelle à 4 branches qui respire."""
    k = r * (1 + .12 * math.sin(t * 3 + i * 2))
    p = [(x + math.cos(j * math.pi / 4 + .12) * k * (1 if j % 2 == 0 else .2), y + math.sin(j * math.pi / 4 + .12) * k * (1 if j % 2 == 0 else .2)) for j in range(8)]
    polygone(c, p, pinceau(BLANC, .95))


def accroche(s, acc, g):
    l = []
    for x in s["arg"].split("/"):
        x = x.strip()
        st = "#" if "#" in x else "*" if "*" in x else "n"
        l.append((x.replace("#", "").replace("*", ""), st))
    # Au début du reel, tout est là dès la 1re image : c'est elle qu'on voit en scrollant.
    q = [-1.] * len(l) if s["a"] < 1.2 else instants(s, [x for x, _ in l])
    if s["a"] < 1.2:
        s["a"] = 0.
    nom = {"#": "titre", "*": "titre", "n": "chicit"}
    px = [tenir(x, nom[st], {"#": 178, "*": 142, "n": 92}[st], 900) for x, st in l]
    pas = [p * (.86 if st != "n" else 1.) for p, (_, st) in zip(px, l)]
    k = min(1, 440 / sum(pas))
    px, pas = [p * k for p in px], [p * k for p in pas]
    L = [large(x, nom[st], p) for (x, st), p in zip(l, px)]
    # Décalées à gauche, au centre, à droite : l'escalier de la référence.
    X = [540 - w / 2 + (i - (len(l) - 1) / 2) * min(46, (960 - max(L)) / max(1, len(l) - 1)) for i, w in enumerate(L)]

    def dessous(c, t):
        f = fuite(s, t, .16)
        y = max(HAUT_LIBRE + 10, g(t)[0] + 26 - sum(pas)) - f * 80
        for i, ((x, st), p, h, a) in enumerate(zip(l, px, pas, q)):
            y += h
            v = vite((t - a) / .3)
            if t > a:
                c.save()
                c.skew(-.1 if st != "n" else 0, 0)
                ecrire(c, x, X[i] + (y * .1 if st != "n" else 0), y + (1 - v) * 50, p, nom[st], acc if st == "*" else BLANC, v * (1 - f), "g", ombre=.55)
                c.restore()
        if t > q[0]:
            haut = max(HAUT_LIBRE + 10, g(t)[0] + 26 - sum(pas))
            etoile(c, min(1010, X[0] + L[0] + 70), haut + pas[0] * .55, 44 * (1 - f), t, 0)
            etoile(c, max(56, X[-1] - 52), y - pas[-1] * .3, 30 * (1 - f), t, 1)
    return {"zone": "haut", "cible": 640, "derriere": dessous, "sons": [(max(.05, a), "pose", .8) for a in q[:1]]}


def fond(s, acc, g):
    F = decors(s, items(s["arg"]))

    def dessous(c, t):
        i = max([k for k, x in enumerate(F) if t >= x[1]] or [0])
        for j in range(max(0, i - 1), i + 1):
            k = 1 if j < i or i == 0 else borne((t - F[i][1]) / .22)
            if j < i and t - F[i][1] > .22:
                continue
            c.saveLayerAlpha(None, int(255 * k))
            z = 1.06 + .012 * (t - F[j][1])
            c.translate(540, 960)
            c.scale(z, z)
            c.translate(-540, -960)
            if F[j][0].partition(":")[0].strip() in DECORS or clip_de(s, F[j][0]):
                montrer(c, s, F[j][0], W, H, t, t - F[j][1], s["z"] - F[j][1])
            else:  # un objet : il se répète sur tout le mur
                c.drawRect(skia.Rect.MakeWH(W, H), pinceau(sombre(acc, .8)))
                for u in range(5):
                    for v in range(8):
                        coller(c, F[j][0].strip(), 40 + u * 270 + (v % 2) * 135 - (t * 26) % 270, 90 + v * 250, 170, 170, .75)
            c.restore()
        # Teinté dans la couleur du reel et assombri : le mur raconte, lui reste devant.
        v = pinceau(acc, .42)
        v.setBlendMode(skia.BlendMode.kMultiply)
        c.drawRect(skia.Rect.MakeWH(W, H), v)
        c.drawRect(skia.Rect.MakeWH(W, H), pinceau("#0B0A0D", .3))
    return {"zone": "bloc", "derriere": dessous, "silhouette": True, "sons": [(a, "souffle" if not i else "volet", .8) for i, (_, a) in enumerate(F)]}


# Où tombe chaque image du collage : x, y, largeur, hauteur. Elles débordent les unes sur les autres.
PLACES = [(50, 190, 390, 400), (420, 175, 450, 370), (250, 400, 400, 410), (610, 440, 420, 380), (40, 500, 340, 320), (300, 180, 380, 330), (700, 250, 340, 400), (180, 330, 420, 370)]


def collage(s, acc, g):
    l = decors(s, items(s["arg"]))

    def dessous(c, t):
        q = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(*BAS), 10, 10)
        c.drawDRRect(skia.RRect.MakeRect(skia.Rect.MakeWH(W, H)), q, pinceau("#FBFAF8"))
        for i, (nom, a) in enumerate(l):
            u = t - a
            if u < 0:
                continue
            x, y, w, h = PLACES[i % len(PLACES)]
            k = 1 + .1 * (1 - vite(u / .16))  # net, presque sans mouvement : c'est le rythme qui compte
            c.save()
            c.translate(x + w / 2, y + h / 2)
            c.scale(k, k)
            c.translate(-w / 2, -h / 2)
            boite(c, 0, 0, w, h, 2, BLANC, 1, .16)
            c.clipRect(skia.Rect.MakeWH(w, h), True)
            tuile(c, s, nom, w, h, t, u, i)
            c.restore()
    return {"zone": "carte", "carte": (*BAS, 10), "derriere": dessous, "legende": ("titre", 895, False), "sons": [(a, "photo" if i % 2 == 0 else "pose", .6) for i, (_, a) in enumerate(l)]}


def vitrine(s, acc, g):
    titre, *l = items(s["arg"])
    l = [(x.partition(":")[0].strip(), x.partition(":")[2].strip()) if not x.startswith("rayons:") else (x, "") for x in l]
    q = instants(s, [b or a for a, b in l])
    q[0] = s["a"]
    n = len(l)

    def dessous(c, t):
        c.drawRect(skia.Rect.MakeWH(W, COUTURE), degrade(0, COUTURE, "#F6F2EA", "#E9E3D7"))
        for u in range(28):
            for v in range(24):
                c.drawCircle(u * 40 + 10, v * 40 + 10, 1.8, pinceau("#CFC7B8", .6))
        i = max([k for k, a in enumerate(q) if t >= a] or [0])
        c.save()
        c.clipRect(skia.Rect.MakeWH(W, COUTURE))
        # La dernière arrivée est au milieu, les autres s'écartent en éventail derrière elle.
        for j in range(i + 1):
            u, d = t - q[j], i - j
            e, r = vite(u / .45), vite((t - q[i]) / .4)
            ec = (d - 1 + r) if d else 0
            sens = -1 if j % 2 == 0 else 1
            w, h = 460, 500
            z = (1.04 + .01 * min(3, t - q[i])) if d == 0 else .9 - .04 * min(3, ec)
            for p, al in ((.05, .25), (.025, .4), (0, 1.)) if u < .25 and j else ((0, 1.),):  # un filé pendant qu'elle arrive
                e2 = vite((u - p) / .45)
                c.saveLayerAlpha(None, int(255 * al))
                c.translate(540 + sens * min(2, ec) * 175 + (1 - e2) * 620, 575 + (1 - e2) * 420 + abs(ec) * 10)
                c.rotate(sens * min(2, ec) * 6 + (1 - e2) * 22)
                c.scale(z, z)
                c.translate(-w / 2, -h / 2)
                boite(c, 0, 0, w, h, 24, BLANC, 1, .3)
                c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeWH(w, h), 24, 24), True)
                tuile(c, s, l[j][0], w, h, t, u, j)
                c.restore()
        c.restore()
        px = tenir(titre, "titre", 62, 700)
        w, k = large(titre, "titre", px) + 76, ressort((t - s["a"]) / .45)
        c.save()
        c.translate(540, 268)
        c.scale(.8 + .2 * k, .8 + .2 * k)
        boite(c, -w / 2, -56, w, 112, 26, BLANC, 1, .2)
        ecrire(c, titre, 0, px * .35, px, "titre", NOIR, ombre=0)
        c.restore()
    return {"zone": "coupe", "derriere": dessous, "legende": ("mot", COUTURE + 4, True), "sons": [(a, "volet", .8) for a in q]}


def carre(s, acc, g):
    pages = []
    for b in s["blocs"]:
        for p in b["parts"]:
            w = [(m.strip(".,;:"), v[0], st) for x in p for m, v, st in zip(x["mots"], x["t"], x["marques"])]
            # 6 mots par page au plus, sans jamais laisser 1 mot seul à la fin.
            n = max(1, math.ceil(len(w) / 6))
            pages += [w[len(w) * i // n: len(w) * (i + 1) // n] for i in range(n)]
    pages = [p for p in pages if p]
    mises = []
    for p in pages:
        # Le mot marqué, sinon le plus long, prend toute la place. Les autres restent petits, avant et après.
        i = next((k for k, x in enumerate(p) if x[2] in "#*"), max(range(len(p)), key=lambda k: len(p[k][0])))
        m = []
        gros = tenir(p[i][0], "gras", 250, 860)
        for grp, dy in ((p[:i], -gros * .74 - 22), (p[i + 1:], 98)):
            px = tenir(" ".join(x[0] for x in grp), "chicit", 92, 860) if grp else 0
            x = 540 - large(" ".join(x[0] for x in grp), "chicit", px) / 2 if grp else 0
            for w, a, _ in grp:
                m.append((w, x, dy, px, "chicit", a))
                x += large(w + " ", "chicit", px) + px * .02
        m.append((p[i][0], 540 - large(p[i][0], "gras", gros) / 2, 0, gros, "gras", p[i][1]))
        mises.append(m)
    nuit = sombre(acc, .13)

    def dessous(c, t):
        q = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(*CARRE), 70, 70)
        c.drawDRRect(skia.RRect.MakeRect(skia.Rect.MakeWH(W, H)), q, pinceau(nuit))

    def dessus(c, t):
        i = max([k for k, p in enumerate(pages) if t >= p[0][1] - .06] or [0])
        c.save()
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(*CARRE), 70, 70), True)
        c.drawRect(skia.Rect.MakeXYWH(0, 960, W, 520), skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 960), skia.Point(0, 1460)], [teinte(nuit, 0), teinte(nuit, .85)])))
        c.restore()
        fin = pages[i + 1][0][1] - .06 if i + 1 < len(pages) else s["z"]
        Y = max(1290, g(t)[1] + 285)
        for m, x, dy, px, nom, a in mises[i]:
            sortir_du_flou(c, m, x, Y + dy, px, nom, t - a + .06, borne((t - fin + .1) / .1), ombre=.6)
    return {"zone": "carte", "cible": 480, "carte": (*CARRE, 70), "derriere": dessous, "devant": dessus, "sans": True, "sons": [(s["a"], "souffle", .7)] + [(m[-1][5], "pose", .7) for m in mises]}


FORMATS = {f.__name__: f for f in (accroche, fond, collage, vitrine, carre)}
