"""Les sous-titres du compte : toujours les mêmes (30/12/2026, Emmanuel : « tu dois pas changer de sous-titres tous les 4 matins, laisse les polices qui fonctionnent, copie les références »).

31/12/2026, « dans les références les sous-titres sont bien faits, tu dois copier » : le gras serré de Marvin Ndiaye, et le mot clé en italique fine dans la même ligne, mot par mot, comme ariane.gif. Toujours blanc, toujours à la même place sous le menton.
    mot normal    blanc, gras serré, 78 px, chaque mot apparaît quand il est dit
    *mot fort     italique à empattements, un peu plus grand, sur la même ligne (« takes out the pauses »)
    #mot clé      noir dans une boîte blanche (« PARTIE 1 »), 3 par reel au plus
Rien d'autre : ni couleur, ni 3e police, ni bas ou haut de l'écran. Ce qui change d'un reel à l'autre, c'est l'accroche et les dessins.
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
            ecrit = s.get("ecrit") if s else None
            if s and (s.get("sans") or s.get("legende") or s.get("muet") and not ecrit):
                continue
            w = []
            for g in (g for p in b["parts"] for g in p):
                marques = g.get("marques") or [g["st"]] * len(g["mots"])
                w += [[m.strip(".,;:«»\""), v[0] - .04, v[1], st if st in "#*" else "", k == len(g["mots"]) - 1] for k, (m, v, st) in enumerate(zip(g["mots"], g["t"], marques))]
            w = [q for q in w if q[0]]
            if ecrit:
                # Une affiche dit une partie de la phrase : ses mots à elle ne se répètent pas, tout le reste garde son sous-titre.
                hauts, a, bas, z = ecrit
                hauts, bas = ({nu(m) for x in l for m in x.split()} for l in (hauts, bas))
                avant = [m for m in w if m[1] < z - .1 and not (m[1] > a - .2 and nu(m[0]) in hauts)]
                k = max([j for j, m in enumerate(w) if z - .1 <= m[1] < s["z"] and nu(m[0]) in bas], default=-1)
                apres = [m for m in w[k + 1:] if m[1] >= z - .1]
                for m in apres:
                    m[1] = max(m[1], s["z"] + .02)
                for l, fin in ((avant, z - .05), (apres, b["z"])):
                    if l:
                        self.couper(l, {**b, "z": min(fin, b["z"])}, b["coupe"] and i > 0 and l is avant)
                continue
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
            for m in (l := [m for m in p["mots"] if m[3]]):
                m[1] = l[0][1]  # « du poids » arrive d'un bloc, pas « du » puis « poids »
            self.poser(p)
            fort = next((m for m in p["mots"] if m[3]), None)
            if fort and fort[1] > .1:
                self.sons.append((fort[1] + .04, "choc" if fort[3] == "*" else "pose", .8))
            elif p["coupe"]:
                self.sons.append((p["a"] - .05, "souffle", .6))
            elif i % 4 == 1:
                self.sons.append((p["a"] + .03, "touche", .5))

    def couper(self, w, b, coupe):
        """Des groupes de 2 à 4 mots qui veulent dire quelque chose : jamais « du » ou « qui » tout seul, jamais une page qui finit sur « de »."""
        def cout(l, reste):
            calme = [m for m in l if not m[3]]
            fort = [m for m in l if m[3]]
            c = " ".join(m[0] for m in calme)
            if any(not m[3] and any(q[3] for q in l[:k]) for k, m in enumerate(l)) or len({m[3] for m in fort}) > 1 or len(" ".join(m[0] for m in fort)) > 20:
                return 1e6  # le mot fort ferme toujours sa page
            v = max(0, len(c) - 19) * 6. + max(0, len(calme) - 4) * 12 + 5
            v += 9 * (len(l) == 1 and not fort) + 14 * (len(l) == 1 and nu(l[0][0]) in VIDES) + 5 * (len(c) < 6 and not fort)
            v += 11 * (reste and not l[-1][3] and nu(l[-1][0]) in VIDES) + 9 * (reste and l[-1][0].endswith("'"))
            v += 14 * sum(b[1] - a[2] > .3 for a, b in zip(l, l[1:]))  # il a respiré au milieu
            v += 16 * sum(a[4] for a in l[:-1] if not a[3])  # « / » dans la fiche : on coupe là
            v += 8 * (l[-1][2] - l[0][1] < .35)
            return v
        n = len(w)
        best = [(0., 0)] + [(1e9, 0)] * n
        for z in range(1, n + 1):
            best[z] = min((best[a][0] + cout(w[a:z], z < n), a) for a in range(max(0, z - 8), z))
        z, pages = n, []
        while z:
            a = best[z][1]
            pages.append(w[a:z])
            z = a
        for k, l in enumerate(reversed(pages)):
            self.pages.append({"mots": l, "z": b["z"], "coupe": coupe and k == 0, "b": b})

    def poser(self, p):
        """Chaque mot : texte, x du milieu, y, taille, police, instant, style."""
        def mixte(l, px, y, maxi=880):
            """1 ligne où le mot fort passe en italique fine, un peu plus grand, comme « takes out the pauses » (ariane.gif)."""
            st = [("chicit", px * 1.3) if m[3] == "*" else ("titre", px) for m in l]
            L = [large(m[0], n, p_) for m, (n, p_) in zip(l, st)]
            tot = sum(L) + px * .23 * (len(l) - 1)
            k = min(1, maxi / tot)
            X, o = 540 - tot * k / 2, []
            for m, (n, p_), w in zip(l, st, L):
                o.append((m[0], X + w * k / 2, y, p_ * k, n, m[1], m[3]))
                X += (w + px * .23) * k
            return tot, o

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
            p["l"], p["boite"] = mixte(p["mots"], 80, 0)[1], None
            return
        calme, fort = [m for m in p["mots"] if not m[3]], [m for m in p["mots"] if m[3]]
        p["l"], p["boite"] = [], None
        if not any(m[3] == "#" for m in fort):
            tot, o = mixte(p["mots"], 78, 0)
            if tot <= 880 or not fort or not calme:
                p["l"] = o
            else:  # trop long : le mot fort descend, collé sous la ligne
                p["l"] = mixte(calme, 78, 0)[1] + mixte(fort, 100, 100)[1]
            return
        if calme:
            p["l"] += ligne(calme, "titre", 78, 0)[1]
        if fort and fort[0][3] == "#":
            for m in fort:
                m[0] = m[0].upper()
            px, o = ligne(fort, "titre", 74, 104 if calme else 8)
            p["l"] += o
            w = large(" ".join(m[0] for m in fort), "titre", px)
            p["boite"] = (540 - w / 2 - 28, o[0][2] - px * .72 - 18, w + 56, px * .72 + 36, fort[0][1])

    def dessiner(self, c, t):
        p = next((p for p in self.pages if p["a"] <= t < p["z"]), None)
        if not p:
            return
        r = self.r
        Y = p["b"]["scene"]["sous"] if p["b"]["scene"] and p["b"]["scene"].get("sous") else r.toit(t) - (112 if len(p["l"]) > 1 and any(q[2] for q in p["l"]) else 26) if r.ciel else min(r.geo(t)[1] + 165, (1530 if p["b"]["scene"].get("assis", True) or not r.regl["univers"] else 1580) if p["b"]["scene"] and p["b"]["scene"].get("coupe2") else 1420)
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
            # Chaque mot apparaît quand il est dit, à sa place définitive : la ligne ne bouge pas.
            u = t - max(p["a"], a)
            if u <= 0:
                continue
            r_ = pose(u)
            s = 1 + (.08 if st == "*" else .02) * r_
            c.save()
            c.translate(x, Y + y + (0 if st == "#" else (20 if st == "*" else 12) * r_))
            c.scale(s, s)
            b = (file(u, 3), file(u, 9 if st == "*" else 5))
            if st == "#":
                ecrire(c, q, 0, 0, px, nom, NOIR, borne(u * 12), ombre=0)
            else:
                net(c, q, 0, 0, px, nom, BLANC, borne(.35 + u * 14), flou=b)
            c.restore()
