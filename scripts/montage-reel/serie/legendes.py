"""Les sous-titres dynamiques (30/12/2026, Emmanuel : « ton job c'est les sous-titres ultra dynamiques, les bruitages et les motions, pas l'image de base »).

`legende:` dans la fiche, 1 famille par reel, jamais 2 fois la même dans un lot :
    pastille   une ligne, une pastille de couleur saute de mot en mot
    rafale     1 ou 2 mots énormes à la fois, ils tombent sur l'image
    empile     des lignes qui arrivent de chaque côté et s'empilent, de tailles très différentes
    tape       tapé à la machine, curseur, le mot fort dans un bloc de couleur
    vague      chaque lettre saute à son tour
    duo        petites capitales, puis LE mot en grande italique de couleur, lettre par lettre
Le mot marqué « * » ou « # » est le mot fort : plus grand, en couleur, avec son bruitage. L'image n'est jamais assombrie : chaque lettre porte sa propre ombre.
"""
import math

from outils import *  # noqa: F403
from outils import _mode
from fiche import VIDES, nu

NOMS = ("pastille", "rafale", "empile", "tape", "vague", "duo")
SONS = {"pastille": ("pop", "clic"), "rafale": ("choc", "touche"), "empile": ("volet", "pose"), "tape": ("bouton", "clavier"), "vague": ("glisse", "etincelle"), "duo": ("volet", "etincelle")}


def net(c, txt, x, y, px, nom, coul=BLANC, a=1., pos="c", flou=(0, 0)):
    """Une lettre lisible sur n'importe quelle image : une ombre serrée, une large, puis la lettre."""
    if a <= .01 or not txt:
        return
    if flou[0] + flou[1] < 3:
        porter(c, txt, x, y, px, nom, a, pos)
    ecrire(c, txt, x, y, px, nom, coul, a, pos, flou, 0)


class Legendes:
    def __init__(self, r, nom):
        self.r, self.nom, self.acc = r, nom, r.acc
        self.pages, self.sons = [], []
        for i, b in enumerate(r.blocs):
            s = b["scene"]
            if s and (s.get("sans") or s.get("legende")):
                continue
            w = []
            for g in (g for p in b["parts"] for g in p):
                marques = g.get("marques") or [g["st"]] * len(g["mots"])
                w += [[m.strip(".,;:«»\""), v[0] - .04, v[1], st in "#*", k == len(g["mots"]) - 1] for k, (m, v, st) in enumerate(zip(g["mots"], g["t"], marques))]
            w = [q for q in w if q[0]]
            if w:
                self.couper(w, b, bool(s), b["coupe"] and i > 0)
        for p, q in zip(self.pages, self.pages[1:] + [None]):
            p["z"] = min(p["z"], q["mots"][0][1]) if q else p["z"]
        for i, p in enumerate(self.pages):
            p["i"], p["a"] = i, p["mots"][0][1]
            if i == 0 and p["a"] < .4:
                p["a"] = -1.
                for m in p["mots"]:
                    m[1] = min(m[1], -1. + .02 * p["mots"].index(m)) if m[1] < .5 else m[1]
            getattr(self, "poser_" + nom)(p)
            fort = next((m for m in p["mots"] if m[3]), None)
            if fort and fort[1] > .1:
                self.sons.append((fort[1] + .04, SONS[nom][0], .9))
            elif p["coupe"]:
                self.sons.append((p["a"] - .05, "souffle", .6))
            elif i % 3 == 1:
                self.sons.append((p["a"] + .03, SONS[nom][1], .5))

    def couper(self, w, b, scene, coupe):
        """Des pages courtes, coupées où il respire."""
        car, nb = {"pastille": (19, 4), "rafale": (11, 2), "empile": (40, 8), "tape": (30, 7), "vague": (17, 3), "duo": (30, 5)}[self.nom]
        if scene:
            car, nb = min(car, 20), min(nb, 4)
        q = []
        def fin():
            nonlocal q
            if q:
                self.pages.append({"mots": q, "z": b["z"], "scene": scene, "coupe": coupe and not any(p.get("b") is b for p in self.pages), "b": b})
                q = []
        for i, m in enumerate(w):
            long = len(" ".join(x[0] for x in q)) + len(m[0])
            if q and (long > car or len(q) >= nb or (self.nom in ("rafale", "vague") and m[3] != q[-1][3] and not nu(q[-1][0]) in VIDES)):
                fin()
            q.append(m)
            reste = len(w) - i - 1
            if self.nom == "duo" and not scene and (m[3] and not (reste and w[i + 1][3])):
                fin()
            elif m[4] and len(q) >= (3 if self.nom in ("empile", "tape") else 2) and reste != 1 and nu(m[0]) not in VIDES and long > car * .55:
                fin()
        # Jamais 1 petit mot tout seul à la fin.
        if len(q) == 1 and self.pages and self.pages[-1]["b"] is b and self.nom != "rafale" and not q[0][3] and len(self.pages[-1]["mots"]) <= nb:
            self.pages[-1]["mots"] += q
            q = []
        fin()

    def ligne(self, mots, nom, px, maxi, haut=False, air=0.):
        """Les mots d'une ligne : texte, x de gauche, largeur, instant, fort."""
        x = [m[0].upper() if haut else m[0] for m in mots]
        tout = " ".join(x)
        n = len(x) - 1
        px = px * min(1, maxi / (large(tout, nom, px) + n * air * px))
        X = 540 - (large(tout, nom, px) + n * air * px) / 2
        return px, [(q, X + i * air * px + large(" ".join(x[: i + 1]), nom, px) - large(q, nom, px), large(q, nom, px), m[1], m[3]) for i, (q, m) in enumerate(zip(x, mots))]

    # ---- une pastille qui saute de mot en mot
    def poser_pastille(self, p):
        p["px"], p["l"] = self.ligne(p["mots"], "titre", 78 if p["scene"] else 100, 900, air=.13)

    def dire_pastille(self, c, t, p, Y):
        px, l = p["px"], p["l"]
        k = max([i for i, m in enumerate(l) if t >= m[3]], default=0)
        v = ressort((t - l[k][3]) / .3)
        m, av = l[k], l[max(0, k - 1)]
        d = px * .17
        x, w = av[1] + (m[1] - av[1]) * v, av[2] + (m[2] - av[2]) * v
        e = ressort((t - p["a"]) / .28)
        c.save()
        c.translate(540, Y)
        c.scale(.8 + .2 * e, .8 + .2 * e)
        c.translate(-540, 0)
        boite(c, x - d, -px * .84, max(20, w + 2 * d), px * 1.16, px * .28, self.acc, borne(e * 3), .35)
        for i, (q, X, W, a, fort) in enumerate(l):
            u = t - a
            s = 1 + (.12 * math.exp(-u * 9) if u > 0 else 0)
            c.save()
            c.translate(X + W / 2, 0)
            c.scale(s, s)
            net(c, q, 0, 0, px, "titre", BLANC, borne(e * 4))
            c.restore()
        c.restore()

    # ---- 1 ou 2 mots énormes
    def poser_rafale(self, p):
        x = " ".join(m[0] for m in p["mots"]).upper()
        fort = any(m[3] for m in p["mots"])
        p["x"], p["fort"] = x, fort
        p["px"] = tenir(x, "affiche", (170 if fort else 120) if p["scene"] else 290 if fort else 190, 920)

    def dire_rafale(self, c, t, p, Y):
        u = t - p["a"]
        v = ressort(u / .26)
        s = (1.7 - .7 * v if p["fort"] else .7 + .3 * v) * (1 + .03 * min(2, u))
        r = (3 if p["i"] % 2 else -3) * p["fort"] * (.35 + .65 * math.exp(-u * 6))
        sec = 14 * math.exp(-u * 11) * math.sin(u * 75) * p["fort"]
        c.save()
        c.translate(540 + sec, Y)
        c.rotate(r)
        c.scale(s, s)
        net(c, p["x"], 0, 0, p["px"], "affiche", self.acc if p["fort"] else BLANC, borne(u * 12), flou=(0, 14 * (1 - v) if v < 1 else 0))
        c.restore()

    # ---- des lignes qui s'empilent
    def poser_empile(self, p):
        l, q = [], []
        for i, m in enumerate(p["mots"]):
            if q and (m[3] or q[-1][3] or len(" ".join(x[0] for x in q)) + len(m[0]) > 15) and not (m[3] and q[-1][3]):
                l.append(q)
                q = []
            q.append(m)
        l.append(q)
        y, p["l"] = 0., []
        for q in l:
            fort = any(m[3] for m in q)
            nom = "cap" if fort else "titre"
            px, w = self.ligne(q, nom, (104 if fort else 74) if p["scene"] else 176 if fort else 84, 900, fort, .1)
            y += px * (.92 if fort else 1.06)
            p["l"].append((y, px, nom, w, fort))
        p["h"] = y

    def dire_empile(self, c, t, p, Y):
        Y -= p["l"][0][1] * .8
        for j, (y, px, nom, l, fort) in enumerate(p["l"]):
            sens = 1 if (j + p["i"]) % 2 else -1
            for q, X, W, a, _ in l:
                u = t - a
                if u <= 0:
                    continue
                v, w = ressort(u / .34), vite(u / .34)
                dv = vite(u / .34 + .12) - w
                net(c, q, X + W / 2 + (1 - v) * 260 * sens, Y + y, px, nom, self.acc if fort else BLANC, borne(u * 9), flou=(dv * 60, 0))

    # ---- tapé à la machine
    def poser_tape(self, p):
        x, L, y = 0, 17 if not p["scene"] else 22, 0
        px = 62 if p["scene"] else 86
        pas = large("mm", "mono", px) - large("m", "mono", px)
        lignes = [[]]
        for m in p["mots"]:
            if lignes[-1] and sum(len(q[0]) + 1 for q in lignes[-1]) + len(m[0]) > L:
                lignes.append([])
            lignes[-1].append(m)
        p["l"], p["px"], p["pas"], p["lig"] = [], px, pas, len(lignes)
        for j, q in enumerate(lignes):
            n = sum(len(m[0]) + 1 for m in q) - 1
            x = 540 - n * pas / 2
            for m in q:
                p["l"].append((m[0], x, j * px * 1.3, m[1], max(.05, min(.28, m[2] - m[1])), m[3]))
                x += (len(m[0]) + 1) * pas

    def dire_tape(self, c, t, p, Y):
        px, pas, cur = p["px"], p["pas"], None
        for q, X, y, a, d, fort in p["l"]:
            u = t - a
            if u <= 0:
                break
            n = min(len(q), int(u / d * len(q)) + 1)
            if fort:
                k = vite(u / .16)
                boite(c, X - pas * .3, Y + y - px * .86, (len(q) + .6) * pas * k, px * 1.18, 8, self.acc, 1, .35)
                if u < .14:
                    for dx, col in ((-9, "#00E5FF"), (9, "#FF2E78")):
                        ecrire(c, q, X + dx, Y + y, px, "mono", col, .8, "g", ombre=0)
                ecrire(c, q, X, Y + y, px, "mono", NOIR, 1, "g", ombre=0)
            else:
                net(c, q[:n], X, Y + y, px, "mono", BLANC, 1, "g")
            cur = (X + n * pas, y)
        if cur and (t * 2.6) % 1 < .62:
            boite(c, cur[0] + pas * .25, Y + cur[1] - px * .76, pas * .62, px * .95, 3, self.acc, 1, .3)

    # ---- chaque lettre saute à son tour
    def poser_vague(self, p):
        fort = any(m[3] for m in p["mots"])
        nom = "serif" if fort else "titre"
        px, l = self.ligne(p["mots"], nom, (112 if fort else 78) if p["scene"] else 190 if fort else 104, 920, air=.05)
        p.update(px=px, police=nom, fort=fort, l=[])
        for q, X, W, a, _ in l:
            for i, x in enumerate(q):
                p["l"].append((x, X + large(q[: i + 1], nom, px) - large(x, nom, px), a + i * .02))

    def dire_vague(self, c, t, p, Y):
        px = p["px"]
        for i, (x, X, a) in enumerate(p["l"]):
            u = t - a
            if u <= 0:
                continue
            v = ressort(u / .36)
            y = Y + (1 - v) * px * .75 - (math.sin((t - p["a"]) * 5 - i * .45) * px * .025 if p["fort"] else 0)
            net(c, x, X, y, px, p["police"], self.acc if p["fort"] else BLANC, borne(u * 10), "g")

    # ---- petites capitales, puis LE mot
    def poser_duo(self, p):
        w = p["mots"]
        k = next((i for i, m in enumerate(w) if m[3]), None)
        if p["scene"]:
            p["px"], p["l"] = self.ligne(w, "capfin", 60, 880, True)
            p["gros"] = None
            return
        if k is None:
            k = max(range(len(w)), key=lambda i: (len(w[i][0]) * (nu(w[i][0]) not in VIDES), i))
            k = len(w) - 1 if nu(w[-1][0]) not in VIDES or k < len(w) - 1 else k
        gros = w[k:]
        p["px"], p["l"] = self.ligne(w[:k], "capfin", 64, 860, True) if k else (0, [])
        x = " ".join(m[0] for m in gros)
        g = tenir(x, "serif", 200 if any(m[3] for m in gros) else 140, 920)
        X, p["gros"], i = 540 - large(x, "serif", g) / 2, [], 0
        for m in gros:
            for j, q in enumerate(m[0]):
                p["gros"].append((q, X + large(x[: i + 1], "serif", g) - large(q, "serif", g), m[1] + j * .018))
                i += 1
            i += 1
        p["g"] = g

    def dire_duo(self, c, t, p, Y):
        for i, (q, X, W, a, _) in enumerate(p["l"]):
            u = t - a
            if u > 0:
                v = ressort(u / .3)
                net(c, q, X + W / 2, Y + (1 - v) * (46 if i % 2 else -46), p["px"], "capfin", BLANC, borne(u * 10))
        for q, X, a in p["gros"] or []:
            u = t - a
            if u > 0:
                v = ressort(u / .4)
                c.save()
                c.translate(X, Y + (p["g"] * .84 if p["l"] else p["g"] * .4))
                c.scale(1.5 - .5 * v, 1.5 - .5 * v)
                net(c, q, 0, 0, p["g"], "serif", self.acc, borne(u * 8), "g", flou=(0, 0) if u > .1 else (6, 6))
                c.restore()

    def haut(self, p):
        """Ce que la page prend sous sa première ligne."""
        return {"empile": lambda: p["h"] - p["l"][0][1] * .8, "tape": lambda: (p["lig"] - 1) * p["px"] * 1.3, "duo": lambda: p["g"] * (.84 if p["l"] else .4) if p["gros"] else 0}.get(self.nom, lambda: 0)() if self.nom in ("empile", "tape", "duo") else 0

    def dessiner(self, c, t):
        p = next((p for p in self.pages if p["a"] <= t < p["z"]), None)
        if not p:
            return
        r = self.r
        if r.ciel:
            Y = r.toit(t) - self.haut(p)
        else:
            gros = p["px"] if "px" in p else p["l"][0][1]
            Y = r.geo(t)[1] + 85 * r.encre + (70 if p["scene"] else 110) + gros * .7
            Y = min(Y, 1530 - self.haut(p))
        getattr(self, "dire_" + self.nom)(c, t, p, Y)
