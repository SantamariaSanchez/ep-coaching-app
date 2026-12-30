"""Les sous-titres du compte : toujours les mêmes (30/12/2026, Emmanuel : « tu dois pas changer de sous-titres tous les 4 matins, laisse les polices qui fonctionnent, copie les références »).

Relevé sur 14 reels de Marvin Ndiaye : 1 à 3 mots blancs, police droite et serrée, une ombre douce, toujours à la même place sous le menton.
    mot normal    blanc, 72 px
    *mot fort     la même police, en gras, plus gros, sur la ligne d'en dessous (« version / restauration. »)
    #mot clé      noir dans une boîte blanche (« PARTIE 1 »), 3 par reel au plus
Rien d'autre : ni couleur, ni autre police, ni bas ou haut de l'écran. Ce qui change d'un reel à l'autre, c'est l'accroche et les dessins.
"""
from outils import *  # noqa: F403
from fiche import VIDES, nu

NOMS = ("blanc",)


def net(c, txt, x, y, px, nom, coul=BLANC, a=1., pos="c", flou=(0, 0)):
    """Un mot lisible sur n'importe quelle image : une ombre serrée, une large, puis le mot."""
    if a <= .01 or not txt:
        return
    if flou[0] + flou[1] < 3:
        porter(c, txt, x, y, px, nom, a, pos)
    ecrire(c, txt, x, y, px, nom, coul, a, pos, flou, 0)


class Legendes:
    def __init__(self, r, nom):
        self.r, self.nom = r, nom
        self.pages, self.sons = [], []
        for i, b in enumerate(r.blocs):
            s = b["scene"]
            if s and (s.get("sans") or s.get("legende")):
                continue
            w = []
            for g in (g for p in b["parts"] for g in p):
                marques = g.get("marques") or [g["st"]] * len(g["mots"])
                w += [[m.strip(".,;:«»\""), v[0] - .04, v[1], st if st in "#*" else "", k == len(g["mots"]) - 1] for k, (m, v, st) in enumerate(zip(g["mots"], g["t"], marques))]
            w = [q for q in w if q[0]]
            if w:
                self.couper(w, b, b["coupe"] and i > 0)
        for p, q in zip(self.pages, self.pages[1:] + [None]):
            p["z"] = min(p["z"], q["mots"][0][1]) if q else p["z"]
        for i, p in enumerate(self.pages):
            p["a"] = p["mots"][0][1]
            if i == 0 and p["a"] < .4:
                p["a"] = -1.
                for m in p["mots"]:
                    m[1] = -1. if m[1] < .5 else m[1]
            self.poser(p)
            fort = next((m for m in p["mots"] if m[3]), None)
            if fort and fort[1] > .1:
                self.sons.append((fort[1] + .04, "choc" if fort[3] == "*" else "pose", .8))
            elif p["coupe"]:
                self.sons.append((p["a"] - .05, "souffle", .6))
            elif i % 4 == 1:
                self.sons.append((p["a"] + .03, "touche", .5))

    def couper(self, w, b, coupe):
        """1 à 3 mots, coupés où il respire. Le mot fort ferme sa page."""
        q, premier = [], True
        def fin():
            nonlocal q, premier
            if q:
                self.pages.append({"mots": q, "z": b["z"], "coupe": coupe and premier, "b": b})
                q, premier = [], False
        for i, m in enumerate(w):
            calme = [x[0] for x in q if not x[3]]
            suite = q and q[-1][3] and m[3] == q[-1][3] and len(" ".join(x[0] for x in q if x[3])) + len(m[0]) < 16
            if q and not suite and (q[-1][3] or (not m[3] and (len(" ".join(calme)) + len(m[0]) > 18 or len(calme) >= 3))):
                fin()
            q.append(m)
            reste = len(w) - i - 1
            if m[4] and not m[3] and len(q) >= 2 and reste > 1 and nu(m[0]) not in VIDES and not w[i + 1][3]:
                fin()
        # Jamais 1 petit mot tout seul à la fin.
        if len(q) == 1 and not q[0][3] and self.pages and self.pages[-1]["b"] is b and not self.pages[-1]["mots"][-1][3]:
            self.pages[-1]["mots"] += q
            q = []
        fin()

    def poser(self, p):
        """Chaque mot : texte, x du milieu, y, taille, police, instant, style."""
        def ligne(l, nom, px, y):
            tout = " ".join(m[0] for m in l)
            px = tenir(tout, nom, px, 880)
            X, o = 540 - large(tout, nom, px) / 2, []
            for i, m in enumerate(l):
                w = large(m[0], nom, px)
                o.append((m[0], X + large(" ".join(x[0] for x in l[: i + 1]), nom, px) - w / 2, y, px, nom, m[1], m[3]))
            return px, o
        s = p["b"]["scene"]
        if s and self.r.dessous(s):
            # Une carte est posée juste sous les mots : tout tient sur 1 ligne.
            p["l"], p["boite"] = ligne(p["mots"], "sous", 80, 0)[1], None
            p["l"] = [q[:6] + ("",) for q in p["l"]]
            return
        calme, fort = [m for m in p["mots"] if not m[3]], [m for m in p["mots"] if m[3]]
        p["l"], p["boite"] = [], None
        if calme:
            p["l"] += ligne(calme, "sous", 74, 0)[1]
        if fort and fort[0][3] == "#":
            for m in fort:
                m[0] = m[0].upper()
            px, o = ligne(fort, "titre", 74, 104 if calme else 8)
            p["l"] += o
            w = large(" ".join(m[0] for m in fort), "titre", px)
            p["boite"] = (540 - w / 2 - 28, o[0][2] - px * .72 - 18, w + 56, px * .72 + 36, fort[0][1])
        elif fort:
            p["l"] += ligne(fort, "cap", 128, 112 if calme else 26)[1]

    def dessiner(self, c, t):
        p = next((p for p in self.pages if p["a"] <= t < p["z"]), None)
        if not p:
            return
        r = self.r
        Y = r.toit(t) - (112 if len(p["l"]) > 1 and any(q[2] for q in p["l"]) else 26) if r.ciel else min(r.geo(t)[1] + 165, 1420)
        if p["boite"]:
            x, y, w, h, a = p["boite"]
            v = ressort((t - a) / .28)
            if t > a:
                c.save()
                c.translate(540, Y + y + h / 2)
                c.scale(.7 + .3 * v, .7 + .3 * v)
                boite(c, -w / 2, -h / 2, w, h, 14, BLANC, borne((t - a) * 14), .35)
                c.restore()
        for q, x, y, px, nom, a, st in p["l"]:
            u = t - a
            if u <= 0:
                continue
            v = ressort(u / (.34 if st else .24))
            s = 1.45 - .45 * v if st == "*" else .78 + .22 * v
            b = max(0., 1 - u / .12) * (16 if st == "*" else 7)
            c.save()
            c.translate(x, Y + y + (0 if st else (1 - v) * 22))
            c.scale(s, s)
            if st == "#":
                ecrire(c, q, 0, 0, px, nom, NOIR, borne(u * 12), ombre=0)
            else:
                net(c, q, 0, 0, px, nom, BLANC, borne(u * 11), flou=(b, b))
            c.restore()
