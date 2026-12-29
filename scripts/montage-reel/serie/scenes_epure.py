"""Les formats épurés (25/12/2026 : « Leila Hormozi c'est minimaliste et parfait, Marvin c'est beau et technique mais simple »). Avec `style: epure`.

Un seul objet au trait fin au-dessus de sa tête, qui joue ce qu'il dit. Pas de carte, pas de gros mot, 1 couleur douce au plus.

    @heure 26 décembre | 8:59 > 9:00          l'écran verrouillé du téléphone, sa tête passe devant l'heure, elle change au mot dit (« 9h », ou « > 0:00=décompte »)
    @ticket gratin = ×2 | à payer = tapis     un ticket s'imprime ligne à ligne, chaque ligne à son mot
    @dessin gratin | salade                   un objet se dessine au mot dit, le suivant le remplace (gratin, salade, haltere, lune, bol, assiette, basket)
    @choix oui : ta séance normale | sinon : pyjama      un trait se sépare en 2, chaque branche s'allume au mot dit
    @pot riche en protéines > derrière        un pot tourne sur lui-même au mot dit et montre son dos (sans > : il reste de face, « * » souligne)
    @part 20 : 20%                            un anneau se remplit jusqu'à 20 % au mot dit
    @part 20 > 45 : largement : fromage blanc nature     l'anneau dépasse le repère des 20 %, avec le nom au milieu, sans chiffre
    @deux protéiné | normal : compares | vraie | 2 g     2 pots, leur niveau monte, grand écart au 2e mot, petit écart écrit au 3e
    @commente 770                             le champ de commentaire, le code s'écrit
    @toile 60 $                               une toile au mur et son étiquette de prix qui se balance
    @toile 60 $ > 200 000 $ : plus            l'étiquette se retourne au mot dit et le prix grimpe
    @toile 60 $ + Banksy : signés             la toile reçoit sa signature au mot dit
    @signature Banksy                         1 nom écrit à la main, derrière sa tête
    @stand passent | 2>2 | 4>4                un petit stand, les gens passent devant ; au mot dit, quelqu'un s'arrête et repart avec des toiles
"""
import math

import skia

from outils import *  # noqa: F403
from outils import _i
from scenes import HAUT_LIBRE, fuite, instants, items
from scenes_chic import FORMATS as AUTRES

FIN = 6  # épaisseur des traits


def trace_de(d):
    if ("tr", d) not in _i:
        _i[("tr", d)] = chemin(d)
    return _i[("tr", d)]


def ligne(c, d, k, coul=BLANC, trait=FIN, a=1.):
    """Un tracé net qui se dessine de 0 à 1, avec une ombre légère pour se lire sur n'importe quel mur."""
    if k <= 0 or a <= .01:
        return
    q = trace_de(d)
    bout = skia.TrimPathEffect.Make(0, k, skia.TrimPathEffect.Mode.kNormal) if k < 1 else None
    for ombre in (True, False):
        p = pinceau("#05070C" if ombre else coul, a * (.35 if ombre else 1), trait + (5 if ombre else 0))
        if ombre:
            p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 5))
        if bout:
            p.setPathEffect(bout)
        c.drawPath(q, p)


def verre(c, d, a, fond=.12):
    """L'intérieur d'un objet au trait : à peine plus clair que le mur."""
    q = trace_de(d)
    c.drawPath(q, pinceau(BLANC, a * fond))


# Dessins dans une boîte de 240 × 170, centrés en 120, 85. (tracé, couleur vive ?)
DESSINS = {
    "gratin": [("M212 78C212 95 171 108 120 108S28 95 28 78S69 48 120 48S212 61 212 78Z", 0),
               ("M196 78C196 88 162 96 120 96S44 88 44 78S78 60 120 60S196 68 196 78Z", 1),
               ("M28 80C30 112 52 132 92 134H148C188 132 210 112 212 80", 0), ("M30 72C6 66 2 92 31 95", 0), ("M210 72C234 66 238 92 209 95", 0),
               ("M62 78C70 70 82 71 88 79M100 72C108 65 122 66 128 74M140 80C148 73 160 74 166 81M92 88C100 83 110 84 115 89M128 88C136 83 146 83 151 88", 1)],
    "salade": [("M34 80H206C206 122 168 148 120 148S34 122 34 80Z", 0), ("M70 80C42 62 40 34 58 14C84 28 94 56 86 80M60 24C70 42 75 60 77 80", 1),
               ("M104 80C90 52 98 20 122 4C146 22 152 54 138 80M122 14V80", 1), ("M156 80C148 56 158 28 184 14C200 36 198 62 172 80M182 24C172 42 166 60 163 80", 1), ("M58 100C64 118 78 130 96 136", 0)],
    "haltere": [("M84 85H156", 0), ("M60 45H84V125H60ZM36 60H60V110H36ZM22 74H36V96H22Z", 0), ("M156 45H180V125H156ZM180 60H204V110H180ZM204 74H218V96H204Z", 0)],
    "lune": [("M150 40C112 44 88 74 94 106C100 136 132 152 164 142C140 170 86 160 72 118C58 76 98 30 150 40Z", 0), ("M176 58l5 14l14 5l-14 5l-5 14l-5 -14l-14 -5l14 -5z", 1), ("M204 96l3 9l9 3l-9 3l-3 9l-3 -9l-9 -3l9 -3z", 1)],
    "bol": [("M34 80H206C206 122 168 148 120 148S34 122 34 80Z", 0), ("M58 100C64 118 78 130 96 136", 0)],
    "assiette": [("M120 23C154 23 182 51 182 85S154 147 120 147S58 119 58 85S86 23 120 23Z", 0), ("M120 45C142 45 160 63 160 85S142 125 120 125S80 107 80 85S98 45 120 45Z", 1),
                 ("M22 24V56Q22 66 32 66V146M32 24V66M42 24V56Q42 66 32 66", 0), ("M210 146V24Q194 40 196 88H210", 0)],
    "basket": [("M26 128V60Q26 50 36 52Q48 66 66 58L84 42L132 84Q146 94 174 96Q214 100 214 128Z", 0), ("M26 128H214V142Q214 148 208 148H34Q26 148 26 140Z", 0), ("M92 50L76 66M106 62L90 78M120 74L104 90", 1)],
    "goutte": [("M120 10C144 48 172 76 172 108C172 138 149 160 120 160S68 138 68 108C68 76 96 48 120 10Z", 0), ("M90 110C91 128 103 139 118 141", 1)],
    "coupe": [("M78 18H162V62C162 92 145 108 120 108S78 92 78 62Z", 0), ("M78 32H48C48 62 60 78 82 80M162 32H192C192 62 180 78 158 80", 0), ("M120 108V136M92 150H148M100 150C100 140 108 136 120 136S140 140 140 150", 0),
              ("M120 38l6 13l14 2l-10 10l3 14l-13 -7l-13 7l3 -14l-10 -10l14 -2z", 1)],
}
VAPEUR = ("gratin", "bol")


def objet(c, nom, x, y, k, coul, u, t, a=1.):
    """Dessine un objet au trait : u, le temps depuis qu'il est dit."""
    c.save()
    c.translate(x - 120 * k, y - 85 * k)
    c.scale(k, k)
    verre(c, DESSINS[nom][0][0], a * doux(u / .8), .1)
    for i, (d, vif) in enumerate(DESSINS[nom]):
        ligne(c, d, doux((u - i * .05) / .42), coul if vif else BLANC, FIN / k, a)
    if nom in VAPEUR:
        for i in range(3):
            v = ((t * .42 + i * .37) % 1)
            q, X = math.sin(v * math.pi) * a * borne((u - .35) / .4), 88 + i * 32
            Y, o = 40 - v * 34, math.sin(t * 2.1 + i * 2) * 5
            p = skia.PathBuilder()
            p.moveTo(X, Y)
            p.cubicTo(X - 10 + o, Y - 11, X + 10 + o, Y - 21, X + o, Y - 32)
            c.drawPath(p.detach(), pinceau(BLANC, q * .75, FIN / k))
    c.restore()


def heure(s, acc, g):
    jour, h = items(s["arg"])
    av, _, ap = (x.strip() for x in h.partition(">"))
    # Au mot « 9h » : on cherche les heures écrites sans les minutes.
    ap, _, mot = (x.strip() for x in ap.partition("="))
    t0 = instants(s, [mot or ap.split(":")[0] + "h"])[0] + .04 if ap else 1e9

    def dessous(c, t):
        # Déjà en place à la 1re image du reel : c'est elle qu'on voit avant de lancer la vidéo.
        u, f, y = (9. if s["a"] < .15 else t - s["a"]), fuite(s, t), g(t)[0] + 62
        a, m = vite(u / .5) * (1 - f), f * 14
        ecrire(c, jour, 540, y - 292 - f * 12, 50, "leger", BLANC, a * .92, flou=(m, m), ombre=.4)
        k, px, nom = vite((t - t0) / .42), 356, "heure"
        for x, p, sens in ((av, 1 - k, -1), (ap, k, 1)) if ap else ((av, 1., 1),):
            if p <= .01:
                continue
            q = (1 - p) * 26 + m
            ecrire(c, x, 540, y + sens * (1 - p) * 60, tenir(x, nom, px, 900), nom, BLANC, a * p, flou=(0, q) if q > .5 else (0, 0), ombre=.3)
    return {"zone": "bloc", "derriere": dessous, "sons": [(t0, "bascule", 1.)] if ap else [(s["a"] + .02, "bascule", .8)]}


def ticket(s, acc, g):
    l = [[x.strip() for x in q.split("=")] for q in items(s["arg"])]
    q = instants(s, [x[0] for x in l])

    def dessous(c, t):
        f, haut = fuite(s, t), g(t)[0]
        n = sum(vite((t - a) / .4) for a in q)
        L, h = 480, 46 + n * 104
        c.save()
        y0 = haut - 40 - (46 + len(l) * 104) * 1.24 - f * 60
        c.translate(540, y0)
        c.scale(1.24, 1.24)
        c.translate(0, -y0)
        a = (1 - f) * borne((t - q[0]) / .12)
        p = skia.PathBuilder()
        p.moveTo(-L / 2, y0)
        p.lineTo(L / 2, y0)
        p.lineTo(L / 2, y0 + h)
        for i in range(20):  # le bord déchiré
            p.lineTo(L / 2 - (i + .5) * L / 20, y0 + h + 11)
            p.lineTo(L / 2 - (i + 1) * L / 20, y0 + h)
        p.close()
        p = p.detach()
        o = pinceau("#000000", a * .45)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 22))
        c.save()
        c.translate(0, 14)
        c.drawPath(p, o)
        c.restore()
        c.drawPath(p, pinceau("#FAF8F2", a))
        c.save()
        c.clipPath(p, True)
        for i, (x, d) in enumerate(zip(l, q)):
            y = y0 + 82 + i * 104
            v = a * borne((t - d - .12) / .15)
            fin = i == len(l) - 1
            if i:
                for z in range(24):
                    c.drawLine(-L / 2 + 36 + z * 17.5, y - 68, -L / 2 + 44 + z * 17.5, y - 68, pinceau("#1B1A1F", v * .35, 2.5))
            ecrire(c, x[0], -L / 2 + 36, y, 50, "leger", "#1B1A1F", v, "g", ombre=0)
            if len(x) > 1:
                ecrire(c, x[1], L / 2 - 36, y + (4 if fin else 0), 72 if fin else 50, "chicit" if fin else "leger", "#1B1A1F", v, "d", ombre=0)
        c.restore()
        c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(q[0], "imprime", 1.)] + [(a, "imprime", .8) for a in q[1:]]}


def dessin(s, acc, g):
    l = items(s["arg"])
    # « nom=mot » : l'objet arrive à ce mot-là, sinon à son nom.
    l = [(x.split("=")[0].strip(), x.split("=")[-1].strip()) for x in l]
    q = instants(s, [m for _, m in l])

    def dessous(c, t):
        f = fuite(s, t, .3)
        i = max([k for k, a in enumerate(q) if t >= a], default=None)
        if i is None:
            return
        for j in (i - 1, i):
            if j < 0:
                continue
            u, k = t - q[j], 2.35
            part = vite((t - q[i]) / .35) if j < i else f
            a = 1 - part
            if a > .01:
                y = max(HAUT_LIBRE + 190, g(t)[0] - 225) + math.sin(t * 1.4) * 5 - part * 40
                objet(c, l[j][0], 540, y, k, acc, u, t, a)
    return {"zone": "ecran", "derriere": dessous, "sons": [(a, "mine", 1.) for a in q]}


def choix(s, acc, g):
    l = [[x.strip() for x in q.split(":")] for q in items(s["arg"])][:2]
    l = [p if len(p) > 1 else p + [""] for p in l]
    q = [a for a in instants(s, [p[0] for p in l]) for _ in (0, 1)] if not any(p[1] for p in l) else instants(s, [x for p in l for x in p])
    d = ["M540 0V52Q540 92 500 92H310Q270 92 270 132V170", "M540 0V52Q540 92 580 92H770Q810 92 810 132V170"]

    def dessous(c, t):
        f, Y = fuite(s, t, .25), max(HAUT_LIBRE - 20, g(t)[0] - 430)
        c.save()
        c.translate(0, Y - f * 24)
        for i, x in enumerate(l):
            a0, a1, autre = q[2 * i], q[2 * i + 1], q[2] if i == 0 else 1e9
            clair = 1 - .62 * vite((t - autre) / .4)
            ligne(c, d[i], doux((t - a0 + .1) / .5), BLANC, FIN, clair * (1 - f))
            X = 270 + 540 * i
            c.saveLayerAlpha(None, int(255 * clair)) if clair < 1 else c.save()
            sortir_du_flou(c, x[0], X, 250, tenir(x[0], "chicit", 122, 440), "chicit", t - a0 - .12, f, pos="c")
            for j, z in enumerate(couper(x[1], "leger", 54, 440)):
                sortir_du_flou(c, z, X, 318 + j * 58, tenir(z, "leger", 54, 440), "leger", t - a1, f, pos="c")
            c.restore()
        c.restore()
    return {"zone": "ecran", "derriere": dessous, "sons": [(q[0], "mine", .9), (q[2], "touche", .7)]}


def pot_dessine(c, x, y, k, a, tour=0., devant="", acc=None, niveau=None, trace=1., souligne=0., nom=""):
    """Un pot au trait, 250 × 300, centré en bas. tour : 0 de face, 1 de dos."""
    if a <= .01:
        return
    corps = "M-118 -262L-98 -24Q-95 0 -70 0H70Q95 0 98 -24L118 -262Z"
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    q = trace_de(corps)
    g = skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([skia.Point(-118, 0), skia.Point(118, 0)], [teinte(BLANC, .07 * a), teinte(BLANC, .30 * a), teinte(BLANC, .07 * a)], [0, .38, 1]))
    c.drawPath(q, g)
    c.save()
    c.clipPath(q, True)
    if niveau is not None:
        h = 236 * niveau
        c.drawRect(skia.Rect.MakeLTRB(-130, -h, 130, 10), pinceau(acc, a * .82))
        c.drawLine(-130, -h, 130, -h, pinceau(BLANC, a * .9, 3))
    for face, phi in ((0, 0.), (1, math.pi)):
        if not devant:
            break
        w = phi - tour * math.pi
        if math.cos(w) <= .02:
            continue
        c.save()
        c.translate(104 * math.sin(w), 0)
        c.scale(math.cos(w), 1)
        v = a * borne(math.cos(w) * 1.6)
        if face == 0:
            m = devant.split()
            b = max(m, key=len)
            pe = " ".join(z for z in m if z != b)
            ecrire(c, pe, 0, -156, 40, "leger", BLANC, v, ombre=.2)
            ecrire(c, b, 0, -98, tenir(b, "chicit", 74, 206), "chicit", BLANC, v, ombre=.2)
            if souligne:
                c.drawLine(-88, -78, -88 + 176 * souligne, -78, pinceau(acc, v, 5))
        else:
            for i in range(6):
                Y = -214 + i * 34
                vif = i == 3
                if vif:
                    boite(c, -92, Y - 22, 184, 34, 8, acc, v * .95)
                    ecrire(c, "protéines", -82, Y + 4, 27, "gras", NOIR, v, "g", ombre=0)
                else:
                    boite(c, -84, Y - 9, (74, 58, 90, 0, 66, 50)[i], 8, 4, BLANC, v * .6)
                boite(c, 54, Y - 9, 30, 8, 4, NOIR if vif else BLANC, v * .6)
        c.restore()
    c.restore()
    ligne(c, corps, trace, BLANC, FIN / k, a)
    if trace > .5:
        boite(c, -130, -286, 260, 26, 13, BLANC, a * .16, trait=FIN / k, tcoul=BLANC)
    c.restore()
    if nom:
        ecrire(c, nom, x, y + 58, 50, "chicit", BLANC, a, ombre=.4)


def pot(s, acc, g):
    x, _, mot = (z.strip() for z in s["arg"].partition(">"))
    souligne, x = x.endswith("*"), x.rstrip("* ")
    d = instants(s, [mot or x])[0] if mot or souligne else 1e9

    def dessous(c, t):
        u, f = (9. if s["a"] < .15 else t - s["a"]), fuite(s, t, .28)
        tour = doux((t - d) / .8) if mot else 0.
        k = 1.3
        pot_dessine(c, 540, max(HAUT_LIBRE + 350, g(t)[0] - 14) - f * 30, k, vite(u / .4) * (1 - f), tour, x, acc, trace=doux(u / .7), souligne=vite((t - s["a"] - .5) / .5) if souligne else 0.)
    return {"zone": "ecran", "derriere": dessous, "sons": [(d + .3, "glisse", 1.)] if mot else [(s["a"], "pose", .8)] + ([(s["a"] + .5, "mine", .7)] if souligne else [])}


def part(s, acc, g):
    A = [x.strip() for x in s["arg"].split(":")]
    de, _, vers = (x.strip() for x in A[0].partition(">"))
    de, vers = float(de), float(vers or 0)
    d = instants(s, [A[1]])[0]

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        R, a = 176, vite(u / .5) * (1 - f)
        x, y = 540, max(HAUT_LIBRE + R + 10, g(t)[0] - R - 36) - f * 26
        r = skia.Rect.MakeXYWH(x - R, y - R, 2 * R, 2 * R)
        c.drawArc(r, -90, 360 * doux(u / .8), False, pinceau(BLANC, a * .26, 10))
        k = doux((t - d + .1) / (.6 if vers else 1.))
        v = k * vers if vers else k * de
        if v > .2:
            c.drawArc(r, -90, 3.6 * v, False, pinceau(acc, a, 22))
        if vers:
            w = math.radians(-90 + 3.6 * de)
            p = pinceau(BLANC, a, 6)
            c.drawLine(x + (R - 26) * math.cos(w), y + (R - 26) * math.sin(w), x + (R + 26) * math.cos(w), y + (R + 26) * math.sin(w), p)
            ecrire(c, f"{de:g}%", x + (R + 78) * math.cos(w), y + (R + 78) * math.sin(w) + 14, 44, "leger", BLANC, a)
            z = couper(A[2], "chicit", 66, 250) if len(A) > 2 else []
            for i, q in enumerate(z):
                ecrire(c, q, x, y + 20 + (i - (len(z) - 1) / 2) * 62, 66, "chicit", BLANC, a)
        else:
            ecrire(c, f"{v:.0f}%", x, y + 44, 136, "chic", BLANC, a * borne((t - d + .15) / .2))
    return {"zone": "ecran", "derriere": dessous, "sons": [(d, "remplit", 1.)]}


def deux(s, acc, g):
    A, B = (x.strip() for x in s["arg"].split(":"))
    A, B = items(A), items(B)
    a = instants(s, A)
    m, e1, e2 = instants(s, [B[0], B[1], B[2].replace(" ", "")])

    def dessous(c, t):
        f, Y = fuite(s, t, .28), max(HAUT_LIBRE + 330, g(t)[0] - 60)
        k = doux((t - m) / .9)
        n1 = .62 * k
        n2 = (.52 - .24 * doux((t - e1) / .7) + .24 * doux((t - e2) / .7)) * k
        for i, (x, n) in enumerate(zip((226, 854), (n1, n2))):
            u = t - a[i]
            pot_dessine(c, x, Y - f * 26, .98, vite(u / .4) * (1 - f), acc=acc, niveau=n if k > .01 else None, trace=doux(u / .7), nom=A[i])
        # Le petit écart, mesuré entre les 2 niveaux.
        o = vite((t - e2 - .05) / .35) * (1 - f)
        if o > .01:
            h = lambda n: Y - 236 * .98 * n
            for n in (n1, n2):
                for z in range(int(13 * o)):
                    c.drawLine(372 + z * 27, h(n), 386 + z * 27, h(n), pinceau(BLANC, .8, 3))
            ecrire(c, B[2], 540, h(max(n1, n2)) - 40, 128, "chicit", BLANC, o)
    return {"zone": "ecran", "derriere": dessous, "sons": [(a[0], "verre", .8), (a[1], "verre", .8), (m, "remplit", .9), (e2 + .2, "touche", .8)]}


def commente(s, acc, g):
    x = s["arg"]
    d = instants(s, [x])[0]

    def dessus(c, t):
        f, u = fuite(s, t), t - s["a"]
        a, y = vite(u / .45) * (1 - f), min(g(t)[1] + 160, 1420) + (1 - vite(u / .45)) * 30
        boite(c, 210, y, 660, 118, 59, "#0B0D14", a * .5, trait=3, tcoul=BLANC)
        n = int(borne((t - d) / .45) * len(x) + .01) if t >= d else 0
        ecrire(c, x, 262, y + 80, 66, "leger", BLANC, a, "g", n=max(0, n), ombre=0)
        if t * 2 % 1 < .6 and n < len(x):
            X = 262 + (large(x[:n], "leger", 66) + 8 if n else 0)
            c.drawLine(X, y + 32, X, y + 86, pinceau(BLANC, a, 3))
        v = vite((t - d - .55) / .3)
        c.drawCircle(806, y + 59, 41 - 5 * math.sin(math.pi * borne((t - d - .8) / .25)), pinceau(acc if v > .5 else "#6B6E78", a))
        c.save()
        c.translate(806, y + 59)
        ligne(c, "M0 17V-17M-14 -3L0 -17L14 -3", 1, NOIR if v > .5 else BLANC, 5, a)
        c.restore()
    return {"zone": "torse", "devant": dessus, "sons": [(d, "clavier", 1.), (d + .85, "envoi", .9)]}



def etiquette(c, x, y, txt, a, rot=0., l=None, k=1.):
    """Une étiquette de prix au bout de son fil."""
    L = l or large(txt, "chicit", 92) + 96
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.drawLine(0, 0, 0, 44, pinceau(BLANC, a * .9, 4))
    c.scale(1, max(.02, k))
    boite(c, -L / 2, 44, L, 124, 16, "#FAF8F2", a, .4)
    c.drawCircle(0, 64, 8, pinceau("#20242E", a))
    ecrire(c, txt, 0, 146, 92, "chicit", "#1B1A1F", a, ombre=0)
    c.restore()


def tableau(c, x, y, k, a, trace=1., signe="", s=0.):
    """Une toile au trait, 300 × 230, centrée. Le sujet est dessiné par nous : un ballon et une main d'enfant, sans plus."""
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    boite(c, -150, -115, 300, 230, 4, BLANC, a * .1)
    ligne(c, "M-150 -115H150V115H-150Z", trace, BLANC, FIN / k, a)
    ligne(c, "M-136 -101H136V101H-136Z", trace, BLANC, 2.5 / k, a * .5)
    ligne(c, "M-96 70C-70 20 -50 34 -32 4C-14 -26 6 10 30 -22C52 -52 74 -30 98 -66", borne(trace * 1.3 - .3), BLANC, FIN / k, a * .85)
    ligne(c, "M-84 -58A17 17 0 1 0 -50 -58A17 17 0 1 0 -84 -58Z", borne(trace * 1.6 - .6), BLANC, FIN / k, a * .85)
    if signe and s > 0:
        c.save()
        c.clipRect(skia.Rect.MakeLTRB(-20, 0, -20 + 170 * s, 110))
        ecrire(c, signe, 130, 82, 66, "main", BLANC, a, "d", ombre=.3)
        c.restore()
    c.restore()


def toile(s, acc, g):
    x, _, mot = (z.strip() for z in s["arg"].partition(":"))
    x, _, signe = (z.strip() for z in x.partition("+"))
    x, _, prix = (z.strip() for z in x.partition(">"))
    d = instants(s, [mot])[0] if mot else 1e9
    n = [int("".join(q for q in z if q.isdigit()) or 0) for z in (x, prix)]

    def dessous(c, t):
        u, f = (9. if s["a"] < .15 else t - s["a"]), fuite(s, t, .28)
        a, y = vite(u / .45) * (1 - f), max(HAUT_LIBRE + 170, g(t)[0] - 218) - f * 28
        tableau(c, 540, y, 1.45, a, doux(u / .7), signe, doux((t - d) / .7))
        v = t - s["a"]
        rot = 7 * math.exp(-v * .9) * math.sin(v * 5.2 + .9) + 1.2 * math.sin(t * 1.7)
        txt, k = x, 1.
        if prix and t > d - .12:
            w = borne((t - d + .12) / .24)
            k = abs(math.cos(math.pi * w))
            m = doux((t - d) / .75)
            txt = x if w < .5 else f"{round((n[0] + (n[1] - n[0]) * m) / (1000 if 0 < m < 1 else 1)) * (1000 if 0 < m < 1 else 1):,}".replace(",", " ") + " $"
        o = a * vite((u - .25) / .3)
        L = large(x, "chicit", 92) + 96
        if prix:
            L += (large(prix, "chicit", 92) + 96 - L) * vite((t - d) / .3)
        if not signe:
            etiquette(c, 742, y - 20, txt, o, rot, L, k)
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"] + .02, "pose", .9)] + ([(d, "bouton" if not prix else "remplit", 1.)] if mot and not signe else [(d, "mine", 1.)] if signe else [])}


def signature(s, acc, g):
    x = s["arg"]
    d = instants(s, [x])[0]

    def dessous(c, t):
        f, L = fuite(s, t, .28), large(x, "main", 300)
        px = 300 * min(1, 760 / L)
        l, y = large(x, "main", px), g(t)[0] + px * .1
        k = doux((t - d + .04) / .55)
        c.save()
        c.clipRect(skia.Rect.MakeLTRB(540 - l / 2 - 40, 0, 540 - l / 2 - 40 + (l + 80) * k, H))
        ecrire(c, x, 540, y - f * 26, px, "main", BLANC, 1 - f, ombre=.35)
        c.restore()
    return {"zone": "haut", "derriere": dessous, "sons": [(d, "mine", 1.3)]}


def passant(c, x, y, a, marche, pas):
    """Une silhouette au trait, 150 px de haut, les pieds en y."""
    b = math.sin(pas) * 15 * marche
    y -= abs(math.cos(pas)) * 4 * marche
    p = pinceau(BLANC, a, FIN)
    c.drawCircle(x, y - 134, 16, p)
    for x1, y1, x2, y2 in ((x, y - 114, x, y - 52), (x, y - 52, x + b, y), (x, y - 52, x - b, y), (x, y - 104, x - b * .9, y - 66), (x, y - 104, x + b * .9, y - 66)):
        c.drawLine(x1, y1, x2, y2, p)


def stand(s, acc, g):
    l = [(x.split(">") + ["0"])[:2] for x in items(s["arg"])]
    q = instants(s, [m for m, _ in l])
    prises = [(a, int(n)) for a, (_, n) in zip(q, l) if int(n)]
    flux = next((a for a, (_, n) in zip(q, l) if not int(n)), s["a"])
    arret = prises[0][0] - 2.4 if prises else 1e9

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        a, Y = vite(u / .45) * (1 - f), max(HAUT_LIBRE + 330, g(t)[0] - 34)
        k = doux(u / .7)
        # Le stand : une table, un auvent, 8 petites toiles.
        ligne(c, f"M330 {Y - 92:.0f}H750M350 {Y - 92:.0f}V{Y:.0f}M730 {Y - 92:.0f}V{Y:.0f}", k, BLANC, FIN, a)
        ligne(c, f"M330 {Y - 330:.0f}H750L776 {Y - 276:.0f}H304ZM350 {Y - 276:.0f}V{Y - 92:.0f}M730 {Y - 276:.0f}V{Y - 92:.0f}", k, BLANC, FIN, a)
        ordre = [(d, j) for d, n in prises for j in range(n)]
        for z in range(8):
            x, y = 392 + (z % 4) * 82, Y - 222 + (z // 4) * 76
            d, j = ordre[z] if z < len(ordre) else (1e9, 0)
            v = doux((t - d - j * .13) / .5)
            o = a * borne((u - .25 - z * .04) / .25) * (1 - v)
            if o > .01:
                boite(c, x + v * 330, y - v * 60, 58, 56, 3, BLANC, o * .16, trait=4, tcoul=BLANC)
                c.drawLine(x + 12 + v * 330, y + 38 - v * 60, x + 46 + v * 330, y + 20 - v * 60, pinceau(BLANC, o * .8, 4))
        # Ceux qui passent sans s'arrêter.
        for z in range(7):
            v = t - flux - z * .62
            sens = 1 if z % 3 else -1
            if v > 0 and flux + z * .62 < arret:
                x = 540 - sens * (640 - v * (300 + 50 * (z % 2)))
                o = a * borne((560 - abs(x - 540)) / 90)
                if o > .01:
                    passant(c, x, Y + 4, o, 1, v * 9 + z)
        # Celui qui s'arrête, puis repart avec ses toiles.
        for d, n in prises:
            v = t - d + 1.5
            if v > 0:
                x = 1060 - 220 * doux(v / .7) + 300 * doux((t - d - .55) / .9)
                o = a * borne((1040 - x) / 70)
                if o > .01:
                    passant(c, x, Y + 4, o, 1 if v < .7 or t > d + .55 else 0, v * 9)
    return {"zone": "ecran", "derriere": dessous, "sons": [(s["a"], "mine", .9)] + [(d, "imprime", 1.) for d, _ in prises]}


FORMATS = {**AUTRES, **{f.__name__: f for f in (heure, ticket, dessin, choix, pot, part, deux, commente, toile, signature, stand)}}
