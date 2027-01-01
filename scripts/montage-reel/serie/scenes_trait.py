"""Scènes épurées, suite (26/12/2026). Même trait que `scenes_epure.py` : 1 objet au-dessus de sa tête, il bouge au mot dit.

    @maison pluie                                  un couvreur sur son toit, sous la pluie (complet dès la 1re image)
    @maison rentrent | voient                      les fenêtres s'allument 1 par 1 à partir du 1er mot, toutes au 2e
    @bulles vétérinaires | footballeurs            des réponses qui fusent, 3 ou 4 bulles
    @bulle tu fais quoi dans la vie ? > change     1 phrase dans une bulle ; au mot après « > », elle est balayée
    @dire 1 | j'ai craqué > j'ai mangé un gâteau   la phrase à arrêter se barre, la nouvelle prend sa place
    @quatre a | b | c | d : arrêter                4 phrases numérotées, barrées à ce mot ; sans mot, un curseur les parcourt
    @cartes 4 : fausses                            4 cartes, 3 se barrent au mot dit, la dernière reste un point d'interrogation
    @cartes 4 > cacher                             les 3 premières s'écartent au mot dit et découvrent la 4e
    @roue exams | vacances | rentrée | exams       on tourne en rond, un point passe de l'un à l'autre
    @piscine nager                                 quelqu'un nage dans le vide, à côté de la piscine
    @seuls presque                                 1 rangée de gens, chacun son casque sur les oreilles
    @noter choisis | écris | rentres               3 lignes dans le téléphone : vides, écrites, cochées
    @apercu ventre à cortisol > vidéo              la vignette d'une vidéo dans un téléphone, elle arrive en défilant
    @signes sucré : envie de sucré | dors : tu dors mal      une liste de cases qui se cochent
    @constellation horoscope | reconnaît           des étoiles se relient, puis tout le ciel s'allume
    @pics stressé : stress | matins : réveil       une courbe calme, 1 pic à chaque mot
    @lien cortisol | poids : petit                 2 mots reliés par un fil très fin
    @serres 15                                     15 personnes serrées dans le même petit carré, ça se bouscule
    @serres 15 > calme                             au mot dit, elles s'en vont, il en reste 2 qui ont la place
    @traine fêtes | janvier | février : traîner    1 trait qui s'étale de mois en mois à partir du mot dit
    @traine fêtes | janvier | février < reviens    le même trait, qui se rétracte au mot dit
    @note 1/5 texte                                une note de téléphone qui s'écrit lettre par lettre, 1 point par note
    @note 2/5 c'est foutu > tu reprends : suivante la 1re ligne se barre au mot dit, la 2e s'écrit dessous
    @curseur 0 | 100 | 50 | 60 | 40                une réglette, le curseur va à chaque nombre quand il est dit
    @pesees 5e jour / son poids *remonte : remonte  le titre d'ouverture et 5 pesées en points, la dernière remonte au mot dit
    @pesees < plus vite : réaugmenté               ce qu'elle attendait en pointillés, puis la vraie pesée, qui remonte au mot dit
    @sens inverse                                  une flèche qui descend, elle se retourne au mot dit
    @jours -1=jour | -2=2 | 14=semaines             des cases, 7 par ligne, qui se remplissent au mot dit (« - » : en blanc, trop court)
    @pesees > moyenne                              2 semaines de pesées qui sautent, puis la moyenne qui descend au mot dit
    @feux verts                                    un feu tricolore, il passe au vert au mot dit
    @piece garde                                   une pièce tourne, puis rentre dans le portefeuille
"""
import math

import skia

from outils import *  # noqa: F403
from scenes import HAUT_LIBRE, fuite, instants, items
from scenes_epure import FIN, ligne, passant


def depuis(s, t):
    """Le temps depuis le début de la scène ; la toute 1re scène du reel est déjà posée à la 1re image."""
    return 9. if s["a"] < .3 else t - s["a"]


def deux_points(s, sep=":"):
    a, _, b = s["arg"].rpartition(sep)
    return (a.strip(), b.strip()) if a else (b.strip(), "")


def fond(dessous, sons):
    return {"zone": "ecran", "derriere": dessous, "sons": sons}


def lumiere(c, x, y, l, h, coul, a):
    """Une fenêtre allumée : la vitre et son halo."""
    if a <= .01:
        return
    o = pinceau(coul, a * .55)
    o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
    c.drawRect(skia.Rect.MakeXYWH(x - 6, y - 6, l + 12, h + 12), o)
    c.drawRect(skia.Rect.MakeXYWH(x, y, l, h), pinceau(coul, a * .92))


def maison(s, acc, g):
    pluie = s["arg"].strip() == "pluie"
    q = [] if pluie else instants(s, items(s["arg"]))

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        a, Y = vite(u / .4) * (1 - f), max(HAUT_LIBRE + 385, g(t)[0] - 26)
        ligne(c, f"M250 {Y - 190:.0f}L540 {Y - 350:.0f}L830 {Y - 190:.0f}", doux(u / .6), BLANC, FIN, a)
        ligne(c, f"M300 {Y - 212:.0f}V{Y:.0f}H780V{Y - 212:.0f}", doux((u - .15) / .6), BLANC, FIN, a)
        for i, x in enumerate((345, 455, 565, 675)):
            y = Y - 150
            if q:
                fin = q[1] if len(q) > 1 else 1e9
                k = max(vite((t - q[0] - i * .3) / .25), vite((t - fin) / .2))
                lumiere(c, x, y, 62, 74, acc, a * k * (.94 + .06 * math.sin(t * 7 + i * 2)))
                if k > .5:  # quelqu'un vit là
                    c.drawCircle(x + 31 + 6 * math.sin(t * 1.3 + i * 2), y + 40, 9, pinceau("#2A1B12", a * k * .8))
                    c.drawRect(skia.Rect.MakeXYWH(x + 20 + 6 * math.sin(t * 1.3 + i * 2), y + 51, 22, 23), pinceau("#2A1B12", a * k * .8))
            ligne(c, f"M{x} {y:.0f}H{x + 62}V{y + 74:.0f}H{x}Z", doux((u - .3 - i * .05) / .4), BLANC, FIN - 1, a)
        if pluie:
            # Le couvreur, à genoux sur la pente, son marteau monte et descend.
            c.save()
            c.translate(430, Y - 290)
            c.scale(1.45, 1.45)
            p, b = pinceau(BLANC, a, FIN), -.9 + 1.1 * abs(math.sin(t * 6.2))
            c.drawCircle(12, -62, 15, p)
            c.drawArc(skia.Rect.MakeLTRB(-8, -84, 32, -46), 180, 180, False, pinceau(acc, a, FIN + 2))
            for x1, y1, x2, y2 in ((8, -46, -10, -12), (-10, -12, 16, -12), (16, -12, 10, 6), (4, -38, 34, -28)):
                c.drawLine(x1, y1, x2, y2, p)
            c.translate(34, -28)
            c.rotate(math.degrees(b) * .7)
            c.drawLine(0, 0, 34, 0, p)
            c.drawLine(34, -11, 34, 13, pinceau(acc, a, FIN + 5))
            c.restore()
            for i in range(46):
                v = (t * (1.25 + .3 * hasard(i)) + hasard(i + 60)) % 1
                x = 170 + 740 * hasard(i + 120) - 26 * v
                toit = Y - 350 + abs(x - 540) * .552 if 250 < x < 830 else Y
                y = Y - 420 + v * 430
                if y < toit - 14:
                    c.drawLine(x, y, x - 5, y + 24, pinceau(BLANC, a * .8 * math.sin(math.pi * min(1, v * 1.6 + .1)), 4))
    return fond(dessous, [(s["a"] + .1, "mine", .8)] if pluie else [(q[0] + i * .3, "bouton", .7) for i in range(3)])


def forme_bulle(x, y, l, h, sens):
    """Une bulle de parole : le tracé, avec sa pointe en bas."""
    r, X = min(h / 2, 46), x + l * (.28 if sens < 0 else .72)
    return (f"M{x + r:.0f} {y:.0f}H{x + l - r:.0f}Q{x + l:.0f} {y:.0f} {x + l:.0f} {y + r:.0f}V{y + h - r:.0f}Q{x + l:.0f} {y + h:.0f} {x + l - r:.0f} {y + h:.0f}"
            f"H{X + 20:.0f}L{X + sens * 14:.0f} {y + h + 30:.0f}L{X - 20:.0f} {y + h:.0f}H{x + r:.0f}Q{x:.0f} {y + h:.0f} {x:.0f} {y + h - r:.0f}V{y + r:.0f}Q{x:.0f} {y:.0f} {x + r:.0f} {y:.0f}Z")


def bulles(s, acc, g):
    l = items(s["arg"])
    q = instants(s, l)
    pos = [(350, 0), (700, 118), (370, 236), (720, 330)]

    def dessous(c, t):
        f, Y = fuite(s, t, .25), max(HAUT_LIBRE + 10, g(t)[0] - 395)
        for i, (x, d) in enumerate(zip(l, q)):
            k = ressort((t - d) / .5)
            if t < d:
                continue
            X, y = pos[i][0], Y + pos[i][1] + 4 * math.sin(t * 1.5 + i * 2)
            L = large(x, "chicit", 70) + 76
            c.save()
            c.translate(X, y + 110)
            c.scale(k, k)
            c.translate(-X, -y - 110)
            a = borne((t - d) / .1) * (1 - f)
            sens = -1 if i % 2 == 0 else 1
            c.drawPath(chemin(forme_bulle(X - L / 2, y, L, 98, sens)), pinceau(BLANC, a * .1))
            ligne(c, forme_bulle(X - L / 2, y, L, 98, sens), 1, acc if i == len(l) - 1 else BLANC, FIN - 1, a)
            ecrire(c, x, X, y + 68, 70, "chicit", BLANC, a)
            c.restore()
    return fond(dessous, [(d, "pose", .9) for d in q])


def bulle(s, acc, g):
    x, _, mot = (z.strip() for z in s["arg"].partition(">"))
    d = instants(s, [mot])[0] if mot else 1e9
    l = couper(x, "chicit", 92, 640)

    def dessous(c, t):
        u, f, v = depuis(s, t), fuite(s, t, .25), vite((t - d) / .4)
        a = vite(u / .35) * (1 - f) * (1 - v)
        if a <= .01:
            return
        L, h = max(large(z, "chicit", 92) for z in l) + 110, 60 + 88 * len(l)
        Y = max(HAUT_LIBRE + 40, g(t)[0] - 90 - h)
        c.save()
        c.translate(v * 520, -v * 40)
        c.rotate(v * 9, 540, Y + h)
        k = .9 + .1 * ressort(u / .5)
        c.translate(540, Y + h)
        c.scale(k, k)
        c.translate(-540, -Y - h)
        c.drawPath(chemin(forme_bulle(540 - L / 2, Y, L, h, 1)), pinceau(BLANC, a * .1))
        ligne(c, forme_bulle(540 - L / 2, Y, L, h, 1), doux(u / .5), BLANC, FIN, a)
        n = u * 34
        for j, z in enumerate(l):
            ecrire(c, z, 540 - L / 2 + 55, Y + 92 + j * 88, 92, "chicit", BLANC, a, "g", n=max(0, min(len(z), n - sum(len(w) for w in l[:j]))))
        c.restore()
    return fond(dessous, [(s["a"] + .02, "pose", .9)] + ([(d, "souffle", .9)] if mot else []))


def rond(c, n, x, y, a, coul, px=46, r=34):
    c.drawCircle(x, y, r, pinceau(coul, a, FIN - 1))
    ecrire(c, str(n), x, y + px * .35, px, "leger", coul, a, ombre=0)


def dire(s, acc, g):
    n, _, reste = (z.strip() for z in s["arg"].partition("|"))
    av, ap = (z.strip() for z in reste.split(">"))
    qa, qb = instants(s, [av, ap])
    la, lb = couper(av, "chicit", 104, 780), couper(ap, "chicit", 112, 800)
    besoin = 60 + (104 + (len(la) - 1) * 98) * .64 + 142 + (len(lb) - 1) * 102

    def dessous(c, t):
        f, Y = fuite(s, t, .25), max(HAUT_LIBRE + 44, g(t)[0] - 372)
        u, v = t - s["a"], doux((t - qb + .22) / .4)
        # Tout tient entre le haut libre et ses cheveux, quel que soit le nombre de lignes.
        e = min(1, (g(s["a"] + .4)[0] - HAUT_LIBRE - 62) / besoin)
        c.save()
        c.translate(540, Y)
        c.scale(e, e)
        c.translate(-540, -Y)
        rond(c, n, 540, Y - (1 - vite(u / .4)) * 20, vite(u / .3) * (1 - f), acc)
        k = 1 - .36 * v  # l'ancienne phrase rapetisse et s'éloigne
        c.save()
        c.translate(540, Y + 60)
        c.scale(k, k)
        for j, x in enumerate(la):
            y = 104 + j * 98
            sortir_du_flou(c, x, 0, y, 104, "chicit", t - qa, f, pos="c")
            w = large(x, "chicit", 104) / 2 + 14
            b = borne((t - qb + .3) / .24 - j * .4)
            if b > 0:
                c.drawLine(-w, y - 30, -w + 2 * w * vite(b), y - 34, pinceau(acc, 1 - f, 8))
        c.restore()
        bas = Y + 60 + (104 + (len(la) - 1) * 98) * k
        for j, x in enumerate(lb):
            sortir_du_flou(c, x, 540, bas + 118 + j * 102, 112, "chicit", t - qb - .04 - j * .12, f, pos="c")
        c.restore()
    return fond(dessous, [(qa, "touche", .7), (qb - .28, "mine", 1.), (qb + .02, "pose", 1.)])


def quatre(s, acc, g):
    l, mot = deux_points(s)
    l = items(l or s["arg"]) if mot else items(s["arg"])
    d = instants(s, [mot])[0] if mot else 1e9

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .25)
        Y = max(HAUT_LIBRE + 60, g(t)[0] - 372)
        # Sans mot, un curseur descend la liste : à elle de choisir.
        i0 = int((t - s["a"]) / .62) % len(l)
        for i, x in enumerate(l):
            y, a = Y + i * 98, vite((u - i * .09) / .35) * (1 - f)
            b = vite((t - d - i * .13) / .22)
            actif = not mot and i == i0
            clair = 1 - .45 * b if mot else (1. if actif else .5)
            px = tenir(x, "chicit", 78, 690)
            rond(c, i + 1, 186, y, a * clair, acc if mot or actif else BLANC, 38, 28)
            ecrire(c, x, 244, y + 22, px, "chicit", BLANC, a * clair, "g")
            if b > 0:
                c.drawLine(236, y - 1, 236 + (large(x, "chicit", px) + 16) * b, y - 4, pinceau(acc, a, 7))
    return fond(dessous, [(d + i * .13, "mine" if i == 0 else "touche", .8) for i in range(len(l))] if mot else [(s["a"] + .05, "pose", .7)])


def cartes(s, acc, g):
    cache = ">" in s["arg"]
    mot = s["arg"].split(">" if cache else ":")[1].strip()
    d = instants(s, [mot])[0]

    def carte(c, x, y, k, rot, txt, coul, a, barre=0.):
        c.save()
        c.translate(x, y)
        c.rotate(rot)
        c.scale(k, k)
        boite(c, -88, -128, 176, 256, 24, "#15131A", a * .9, trait=FIN, tcoul=coul)
        ecrire(c, txt, 0, 46, 140, "chicit", coul, a, ombre=0)
        if barre > 0:
            w = vite(barre)
            c.drawLine(-108, 104, -108 + 216 * w, 104 - 208 * w, pinceau(acc, a, 9))
        c.restore()

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .25)
        Y = max(HAUT_LIBRE + 175, g(t)[0] - 205)
        a = 1 - f
        if cache:
            v = doux((t - d) / .6)
            carte(c, 540, Y, 1 + .16 * v, 0, "4", acc if v > .3 else BLANC, a * vite(u / .3))
            for i, (dx, r) in enumerate(((-300, -16), (300, 14), (-20, 3))):
                y = Y - 8 * i
                if i == 2:  # la dernière tombe, les 2 autres s'écartent
                    carte(c, 540, y + v * 330, 1, r * (1 + 6 * v), "3", BLANC, a * vite(u / .3) * (1 - v))
                else:
                    carte(c, 540 + (i * 2 - 1) * 14 + dx * v, y + 24 * v, 1 - .1 * v, (i * 2 - 1) * 5 + r * v, str(i + 1), BLANC, a * vite(u / .3) * (1 - .45 * v))
            return
        for i in range(4):
            b = (t - d - i * .12) / .25 if i < 3 else 0
            v = vite(b) if i < 3 else 0
            k = vite((u - i * .07) / .4)
            y = Y + (1 - k) * 60 + 5 * math.sin(t * 1.7 + i) + 18 * v
            seul = vite((t - d - .35) / .4) if i == 3 else 0
            carte(c, 228 + i * 208, y - 14 * seul, 1.06 + .1 * seul, (i - 1.5) * 2.4 - 3 * v, "?" if seul > .3 else str(i + 1), acc if seul > .3 else BLANC, a * k * (1 - .5 * v), b)
    return fond(dessous, [(d, "volet", 1.), (d + .35, "tinte", .7)] if cache else [(d + i * .12, "mine" if i == 0 else "touche", .8) for i in range(3)])


def roue(s, acc, g):
    l = items(s["arg"])
    q = instants(s, l)
    n = len(l) - 1
    A = [-90 + 360 * i / n for i in range(n + 1)]

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        X, Y, rx, ry = 540, max(HAUT_LIBRE + 215, g(t)[0] - 205), 225, 142
        a = vite(u / .4) * (1 - f)
        k = sum(doux((t - d + .05) / .45) for d in q[1:])
        for z in range(40):  # le cercle, en pointillés
            r = math.radians(z * 9)
            if z / 40 < doux(u / .7):
                c.drawCircle(X + rx * math.cos(r), Y + ry * math.sin(r), 2.6, pinceau(BLANC, a * .5))
        ov = skia.Rect.MakeLTRB(X - rx, Y - ry, X + rx, Y + ry)
        c.drawArc(ov, -90, 360 * k / n, False, pinceau(acc, a, FIN + 1))
        r = math.radians(-90 + 360 * k / n)
        o = pinceau(acc, a * .6)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 14))
        c.drawCircle(X + rx * math.cos(r), Y + ry * math.sin(r), 24, o)
        c.drawCircle(X + rx * math.cos(r), Y + ry * math.sin(r), 15, pinceau(acc, a))
        for i in range(n):
            r = math.radians(A[i])
            x, y = X + rx * math.cos(r), Y + ry * math.sin(r)
            clair = 1. if round(k) % n == i else .5
            dx, dy, pos = (0, -34, "c") if i == 0 else (26, 62, "c")
            if i == n - 1 and n > 2:
                dx = -26
            sortir_du_flou(c, l[i], x + dx, y + dy, 76, "chicit", depuis(s, t) if i == 0 and s["a"] < .3 else t - q[i], f, teinte_claire(clair), pos)
    return fond(dessous, [(d, "clic" if i < n else "bascule", .9) for i, d in enumerate(q)])


def teinte_claire(k):
    v = int(120 + 135 * k)
    return f"#{v:02X}{v:02X}{v:02X}"


def piscine(s, acc, g):
    d = instants(s, [s["arg"]])[0]

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        a, Y = vite(u / .4) * (1 - f), max(HAUT_LIBRE + 290, g(t)[0] - 120)
        ligne(c, f"M150 {Y:.0f}H560V{Y + 84:.0f}Q560 {Y + 100:.0f} 576 {Y + 100:.0f}H914Q930 {Y + 100:.0f} 930 {Y + 84:.0f}V{Y:.0f}", doux(u / .7), BLANC, FIN, a)
        ligne(c, f"M880 {Y + 62:.0f}V{Y - 66:.0f}Q880 {Y - 92:.0f} 906 {Y - 92:.0f}M836 {Y + 62:.0f}V{Y - 66:.0f}Q836 {Y - 92:.0f} 862 {Y - 92:.0f}M836 {Y - 10:.0f}H880M836 {Y + 32:.0f}H880", doux((u - .2) / .6), BLANC, FIN - 1, a)
        for j in range(3):  # l'eau
            p = skia.PathBuilder()
            for z in range(24):
                x, y = 576 + z * 15, Y + 26 + j * 24 + 6 * math.sin(z * .75 + t * 3 + j * 1.6)
                p.lineTo(x, y) if z else p.moveTo(x, y)
            c.drawPath(p.detach(), pinceau(acc, a * (1 - .28 * j) * borne((u - .3) / .3), FIN - 1))
        # À plat ventre sur un tabouret, au sec : elle fait les gestes.
        v = a * vite((t - d + .1) / .3)
        x, y = 345, Y - 104 + 5 * math.sin(t * 5)
        p, w = pinceau(BLANC, v, FIN + 1), t * 5
        ligne(c, f"M306 {Y - 74:.0f}H384M320 {Y - 74:.0f}L308 {Y:.0f}M370 {Y - 74:.0f}L382 {Y:.0f}", 1, BLANC, FIN - 1, v)
        c.drawLine(x - 62, y + 6, x + 52, y, p)
        c.drawCircle(x + 84, y - 14, 19, p)
        c.drawArc(skia.Rect.MakeLTRB(x + 62, y - 38, x + 106, y + 4), 175, 180, False, pinceau(acc, v, FIN + 2))
        for o in (0, math.pi):
            c.drawLine(x + 46, y, x + 46 + 68 * math.cos(w + o), y + 50 * math.sin(w + o), p)
            c.drawLine(x - 62, y + 6, x - 122, y + 6 + 20 * math.sin(w * 1.6 + o), p)
    return fond(dessous, [(s["a"] + .02, "mine", .8), (d, "pose", .8)])


def seuls(s, acc, g):
    d = instants(s, [s["arg"]])[0]

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        Y = max(HAUT_LIBRE + 330, g(t)[0] - 45)
        for i in range(5):
            v = t - d - i * .16
            a = vite((u - i * .06) / .35) * (1 - f)
            x = 220 + i * 160
            c.save()
            c.translate(x, Y)
            c.scale(1.5, 1.5)
            c.translate(-x, -Y)
            passant(c, x, Y, a, .8, .95 if i % 2 else -.95)
            k = vite(v / .25)
            if k > 0:  # le casque, puis la musique qu'il est seul à entendre
                y = Y - 134
                c.drawArc(skia.Rect.MakeLTRB(x - 23, y - 25, x + 23, y + 21), 180, 180 * k, False, pinceau(acc, a, 5))
                for z in (-1, 1):
                    c.drawRoundRect(skia.Rect.MakeXYWH(x + z * 22 - 5, y - 8, 10, 20), 5, 5, pinceau(acc, a * k))
                w = (t * .7 + i * .31) % 1
                ligne(c, f"M{x + 30} {y - 26 - w * 34:.0f}v-20l12 -4v20", 1, acc, 4, a * k * math.sin(math.pi * w))
                c.drawCircle(x + 26, y - 26 - w * 34, 5, pinceau(acc, a * k * math.sin(math.pi * w)))
                c.drawCircle(x + 38, y - 30 - w * 34, 5, pinceau(acc, a * k * math.sin(math.pi * w)))
            c.restore()
    return fond(dessous, [(d + i * .16, "clic", .55) for i in range(5)])


def noter(s, acc, g):
    q = instants(s, items(s["arg"]))

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        a, L, h = vite(u / .4) * (1 - f), 400, 440
        Y = max(HAUT_LIBRE + 5, g(t)[0] - h + 20) + (1 - vite(u / .4)) * 40
        x0 = 540 - L / 2
        boite(c, x0, Y, L, h, 46, "#0E0D12", a * .75, trait=FIN, tcoul=BLANC)
        c.drawLine(500, Y + 26, 580, Y + 26, pinceau(BLANC, a * .6, FIN))
        for i in range(3):
            y = Y + 98 + i * 106
            r = a * vite((t - q[0] - i * .16) / .3)
            v = vite((t - q[2] - i * .14) / .25)
            c.drawCircle(x0 + 66, y, 24, pinceau(acc if v > .5 else BLANC, r, 0 if v > .5 else FIN - 1))
            if v > .5:
                ligne(c, f"M{x0 + 55:.0f} {y:.0f}l8 9l15 -17", v, "#15131A", 6, r)
            # Écrit à la main : 1 ligne qui ondule, sans inventer de nom de machine.
            k = borne((t - q[1] - i * .22) / .45)
            p = skia.PathBuilder()
            for z in range(int(44 * k) + 1):
                X, yy = x0 + 116 + z * (5.2 - i * .5), y + 9 * math.sin(z * .95 + i) * (.6 + .4 * hasard(z // 5 + i * 9))
                p.lineTo(X, yy) if z else p.moveTo(X, yy)
            if k > 0:
                c.drawPath(p.detach(), pinceau(BLANC, r, FIN - 1))
    return fond(dessous, [(q[0], "pose", .8), (q[1], "mine", 1.), (q[2], "bouton", .8), (q[2] + .28, "tinte", .6)])


def apercu(s, acc, g):
    x, _, mot = (z.strip() for z in s["arg"].partition(">"))
    d = instants(s, [mot])[0] if mot else 1e9
    l = couper(x, "chicit", 84, 290)

    def dessous(c, t):
        f, L, h = fuite(s, t, .28), 330, min(420, g(s["a"] + .4)[0] - HAUT_LIBRE - 14)
        a, Y, x0 = 1 - f, max(HAUT_LIBRE, g(t)[0] - h + 14), 540 - L / 2
        boite(c, x0, Y, L, h, 44, "#0E0D12", a * .85)
        c.save()
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x0, Y, L, h), 44, 44), True)
        # Elle défile et s'arrête sur celle-là : 1 fois au début, 1 petite secousse au mot dit.
        k = (1 - doux(t / .6)) * .3 if s["a"] < .3 else 1 - doux((t - s["a"]) / .6)
        dy = k * h - 26 * math.sin(math.pi * borne((t - d) / .5))
        for j in (-2, -1, 0, 1):
            y = Y + j * h + dy
            if y > Y + h or y < Y - h:
                continue
            c.drawLine(x0, y, x0 + L, y, pinceau(BLANC, a * .4, 3))
            if j == 0:
                haut = y + h / 2 - (len(l) - 1) * 40 + 4
                for i, z in enumerate(l):
                    ecrire(c, z, 540, haut + i * 80, 84, "chicit", BLANC, a)
            else:
                ligne(c, f"M518 {y + h / 2 - 34:.0f}L572 {y + h / 2:.0f}L518 {y + h / 2 + 34:.0f}Z", 1, BLANC, FIN, a * .5)
        c.drawLine(x0 + 30, Y + h - 30, x0 + L - 30, Y + h - 30, pinceau(BLANC, a * .3, 5))
        c.drawLine(x0 + 30, Y + h - 30, x0 + 30 + (L - 60) * borne((t - s["a"]) / max(1, s["z"] - s["a"])), Y + h - 30, pinceau(acc, a, 5))
        c.restore()
        boite(c, x0, Y, L, h, 44, None, trait=FIN, tcoul=BLANC, a=a)
    return fond(dessous, [(s["a"] + .02, "glisse", .9)] + ([(d, "touche", .7)] if mot else []))


def signes(s, acc, g):
    l = [[z.strip() for z in x.split(":")] for x in items(s["arg"])]
    q = instants(s, [x[0] for x in l])

    def dessous(c, t):
        pas = min(98, (g(s["a"] + .4)[0] - HAUT_LIBRE - 50) / len(l))
        f, Y = fuite(s, t, .25), max(HAUT_LIBRE + 34, g(t)[0] - 16 - pas * len(l))
        for i, (x, d) in enumerate(zip(l, q)):
            y, u = Y + i * pas, t - d
            a = borne(u / .12) * (1 - f)
            ligne(c, f"M196 {y - 26:.0f}H240Q248 {y - 26:.0f} 248 {y - 18:.0f}V{y + 18:.0f}Q248 {y + 26:.0f} 240 {y + 26:.0f}H204Q196 {y + 26:.0f} 196 {y + 18:.0f}V{y - 18:.0f}Q196 {y - 26:.0f} 204 {y - 26:.0f}", doux(u / .3), BLANC, FIN - 1, a)
            ligne(c, f"M207 {y:.0f}l12 13l28 -36", doux((u - .2) / .22), acc, FIN + 3, a)
            sortir_du_flou(c, x[-1], 282, y + 24, tenir(x[-1], "chicit", 78, 640), "chicit", u, f)
    return fond(dessous, [(d + .2, "mine" if i % 2 == 0 else "touche", .8) for i, d in enumerate(q)])


def constellation(s, acc, g):
    q = instants(s, items(s["arg"]))
    P = [(196, 150), (330, 70), (468, 128), (590, 236), (742, 200), (866, 300), (700, 350)]

    def etoile(c, x, y, r, a, coul=BLANC):
        o = pinceau(coul, a * .5)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, r * 1.5))
        c.drawCircle(x, y, r * 1.6, o)
        ligne(c, f"M{x:.0f} {y - r * 2:.0f}Q{x:.0f} {y:.0f} {x + r * 2:.0f} {y:.0f}Q{x:.0f} {y:.0f} {x:.0f} {y + r * 2:.0f}Q{x:.0f} {y:.0f} {x - r * 2:.0f} {y:.0f}Q{x:.0f} {y:.0f} {x:.0f} {y - r * 2:.0f}", 1, coul, 4, a)

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        Y, a = max(HAUT_LIBRE - 10, g(t)[0] - 420), 1 - f
        b = vite((t - q[-1]) / .6) if len(q) > 1 else 0
        for i in range(64):  # tout le ciel
            x, y = 90 + 900 * hasard(i + 7), Y + 390 * hasard(i + 300) - 10
            v = .16 * borne(u / .5) + .8 * borne(b * 2.2 - hasard(i + 40) * 1.2)
            c.drawCircle(x, y, 2.4 + 2.6 * hasard(i + 90), pinceau(BLANC, a * v * (.7 + .3 * math.sin(t * 3 + i))))
        for i in range(len(P) - 1):
            (x1, y1), (x2, y2) = P[i], P[i + 1]
            k = doux((t - q[0] - i * .11) / .22)
            c.drawLine(x1, Y + y1, x1 + (x2 - x1) * k, Y + y1 + (y2 - y1) * k, pinceau(acc, a * .9 * borne(k * 4), 4)) if k > 0 else None
        for i, (x, y) in enumerate(P):
            etoile(c, x, Y + y, 10 + 2 * math.sin(t * 2.4 + i * 1.7), a * vite((u - i * .06) / .3))
    return fond(dessous, [(q[0], "tinte", .9)] + ([(q[-1], "monte", .5)] if len(q) > 1 else []))


def pics(s, acc, g):
    l = [[z.strip() for z in x.split(":")] for x in items(s["arg"])]
    q = instants(s, [x[0] for x in l])
    X = [330, 740]

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        a, Y = vite(u / .3) * (1 - f), max(HAUT_LIBRE + 330, g(t)[0] - 60)
        H_ = [230 * ressort((t - d) / .7) if t > d else 0 for d in q]
        p, bout = skia.PathBuilder(), 130 + 820 * doux(u / .9)
        for z in range(0, 165):
            x = 130 + z * 5
            if x > bout:
                break
            y = Y - 6 * math.sin(x * .03 + t * 2) - sum(h * math.exp(-((x - m) / 62) ** 2) for h, m in zip(H_, X))
            p.lineTo(x, y) if z else p.moveTo(x, y)
        p = p.detach()
        o = pinceau(acc, a * .5, 12)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 12))
        c.drawPath(p, o)
        c.drawPath(p, pinceau(acc, a, FIN + 1))
        for (x, m, d) in zip(l, X, q):
            sortir_du_flou(c, x[-1], m, Y - 262, 84, "chicit", t - d - .1, f, pos="c")
    return fond(dessous, [(d, "remplit", .7) for d in q])


def lien(s, acc, g):
    l, mot = deux_points(s)
    l = items(l)
    q, d = instants(s, l), instants(s, [mot])[0]

    def dessous(c, t):
        f, Y = fuite(s, t, .28), max(HAUT_LIBRE + 210, g(t)[0] - 190)
        px = 92
        w = [large(x, "chicit", px) for x in l]
        x1, x2 = 130 + w[0] + 26, 950 - w[1] - 26
        for x, X, pos, k in ((l[0], 130, "g", s["a"]), (l[1], 950, "d", q[1])):
            sortir_du_flou(c, x, X, Y, px, "chicit", t - k, f, pos=pos)
        k = doux((t - d) / .8)
        if k > 0:  # un fil, à peine tendu
            p = skia.PathBuilder()
            for z in range(int(40 * k) + 1):
                v = z / 40
                X, y = x1 + (x2 - x1) * v, Y - 26 + math.sin(math.pi * v) * (34 + 7 * math.sin(t * 2.2))
                p.lineTo(X, y) if z else p.moveTo(X, y)
            c.drawPath(p.detach(), pinceau(acc, 1 - f, 3))
    return fond(dessous, [(d, "mine", .8)])


def piece(s, acc, g):
    d = instants(s, [s["arg"]])[0]

    def dessous(c, t):
        u, f = t - s["a"], fuite(s, t, .28)
        a, Y = vite(u / .35) * (1 - f), max(HAUT_LIBRE + 165, g(t)[0] - 180)
        v = doux((t - d - .1) / .5)
        y, tour = Y - 130 + v * 190 + 6 * math.sin(t * 2), abs(math.cos(t * 4.2 * (1 - .6 * v)))
        c.save()
        c.clipRect(skia.Rect.MakeLTRB(0, 0, W, Y + 6))  # elle passe derrière le bord du portefeuille
        c.translate(540, y)
        c.scale(max(.06, tour), 1)
        c.drawCircle(0, 0, 66, pinceau(acc, a * .16))
        c.drawCircle(0, 0, 66, pinceau(acc, a, FIN + 1))
        c.drawCircle(0, 0, 50, pinceau(acc, a * .6, 3))
        ecrire(c, "€", 0, 26, 74, "leger", acc, a, ombre=0)
        c.restore()
        e = 1 + .03 * math.sin(math.pi * borne((t - d - .5) / .25))
        c.save()
        c.translate(540, Y + 70)
        c.scale(e, 2 - e)
        ligne(c, "M-170 -64H150Q170 -64 170 -44V64Q170 84 150 84H-150Q-170 84 -170 64ZM170 -14H96Q74 -14 74 10T96 34H170", doux(u / .6), BLANC, FIN, a)
        c.drawCircle(102, 10, 6, pinceau(BLANC, a * borne((u - .5) / .2)))
        c.restore()
    return fond(dessous, [(s["a"] + .02, "mine", .7), (d + .45, "tinte", .9)])


def serres(s, acc, g):
    n, _, mot = (z.strip() for z in s["arg"].partition(">"))
    n = int(n)
    d = instants(s, [mot])[0] if mot else 1e9
    col = math.ceil(n / 3)
    restent = {col, 2 * col - 1}  # 1 à chaque bout du rang du milieu

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        Y = max(HAUT_LIBRE + 300, g(t)[0] - 40)
        a = vite(u / .4) * (1 - f)
        large_ = 330
        ligne(c, f"M{540 - large_} {Y:.0f}H{540 + large_}L{540 + large_ - 70} {Y - 74:.0f}H{540 - large_ + 70}Z", vite(u / .5), BLANC, FIN - 1, a * .8)
        for i in range(n):
            r, k = i // col, i % col
            v = vite((u - .035 * i) / .25)
            x = 540 + (k - (col - 1) / 2) * 104 + (r % 2) * 40 - 20
            y = Y - 60 + r * 28
            bouge = 1.
            if t > d and i not in restent:
                e = doux((t - d - hasard(i) * .35) / .6)
                x += (1 if x > 540 else -1) * e * 620
                v *= 1 - e
            elif t > d:
                e = doux((t - d - .3) / .6)
                x += (540 + (-1 if i == col else 1) * 150 - x) * e
                bouge = 1 - e
            # Ça se pousse : chacun remue à son rythme.
            x += math.sin(t * (5 + 2 * hasard(i)) + i * 1.7) * 7 * bouge
            c.save()
            c.translate(x, y)
            c.scale(1.35, 1.35)
            c.translate(-x, -y)
            passant(c, x, y, a * v, .8, .95 if i % 2 else -.95)
            c.restore()
    return fond(dessous, [(s["a"] + .05, "pop", .8)] + ([(d, "souffle", .8)] if mot else []))


def traine(s, acc, g):
    retour = "<" in s["arg"]
    tete, _, mot = (z.strip() for z in s["arg"].partition("<" if retour else ":"))
    l = items(tete)
    d = instants(s, [mot])[0]
    X = [190 + i * 700 / (len(l) - 1) for i in range(len(l))]

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        a, Y = vite(u / .4) * (1 - f), max(HAUT_LIBRE + 170, g(t)[0] - 130)
        ligne(c, f"M120 {Y:.0f}H960", vite(u / .5), BLANC, FIN - 2, a * .55)
        k = doux((t - d) / 1.1)
        k = 1 - k if retour else k
        bout = X[0] + 26 + (X[-1] - X[0]) * k
        # Une vague qui coule le long des mois.
        p = skia.PathBuilder()
        for z in range(int((bout - 150) / 6) + 1):
            x = 150 + z * 6
            y = Y - 12 * math.sin(z * .13 - t * 5) * min(1, z / 6)
            p.lineTo(x, y) if z else p.moveTo(x, y)
        q = p.detach()
        h = pinceau(acc, a * .6, 34)
        h.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 22))
        c.drawPath(q, h)
        c.drawPath(q, pinceau(acc, a, 15))
        for x, n in zip(X, l):
            pris = bout > x
            ligne(c, f"M{x:.0f} {Y - 34:.0f}V{Y + 34:.0f}", 1, BLANC, FIN - 1, a * (.95 if pris else .5))
            ecrire(c, n, x, Y - 66, tenir(n, "chicit", 84, 300), "chicit", BLANC, a * (1 if pris else .5))
    return fond(dessous, [(d, "inverse" if retour else "glisse", .9)])


def note(s, acc, g):
    n, _, txt = s["arg"].partition(" ")
    i, tot = map(int, n.split("/"))
    change = ">" in txt
    un, _, reste = txt.partition(">")
    deux_, _, mot = reste.partition(":")
    l = [un.strip()] + ([deux_.strip()] if change else [])
    d = instants(s, [mot.strip()])[0] if change else 1e9
    px = min(tenir(z, "chicit", 78, 600) for z in l)

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        k = vite(u / .4)
        a, L, h = k * (1 - f), 720, 196 + 96 * (len(l) - 1)
        x0, Y = 540 - L / 2, max(HAUT_LIBRE + 5, g(t)[0] - h - 26) + (1 - k) * 40
        boite(c, x0, Y, L, h, 40, "#0E0D12", a * .78, trait=FIN - 1, tcoul=BLANC)
        for z in range(tot):  # 1 point par note : les passées pleines, celle-ci plus large
            la = 44 if z == i - 1 else 14
            x = x0 + 48 + z * 30 + (30 if z > i - 1 else 0)
            c.drawRoundRect(skia.Rect.MakeXYWH(x, Y + 38, la, 14), 7, 7, pinceau(acc if z == i - 1 else BLANC, a * (1 if z < i else .35)))
        for j, z in enumerate(l):
            q = (u - .15) if j == 0 else t - d
            nb = int(borne(q / (len(z) * .032)) * len(z))
            y = Y + 138 + j * 96
            b = vite((t - d) / .25) if change and j == 0 else 0
            if nb:
                ecrire(c, z[:nb], x0 + 48, y, px, "chicit", acc if j else BLANC, a * (1 - .5 * b), "g")
            fini = large(z[:nb], "chicit", px) if nb else 0
            if b > 0:
                c.drawLine(x0 + 42, y - 20, x0 + 42 + (fini + 14) * b, y - 24, pinceau(acc, a, 7))
            if q > 0 and (j == len(l) - 1 or t < d) and (nb < len(z) or math.sin(t * 8) > -.2):
                c.drawLine(x0 + 58 + fini, y - 52, x0 + 58 + fini, y + 8, pinceau(acc, a, 5))
    return fond(dessous, [(s["a"] + .05, "pose", .7)] + ([(d, "mine", .9)] if change else []))


def curseur(s, acc, g):
    l = items(s["arg"])
    q, v = instants(s, l), [float(z) for z in l]

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        a, Y = vite(u / .4) * (1 - f), max(HAUT_LIBRE + 215, g(t)[0] - 95)
        k = v[0] + sum((v[i] - v[i - 1]) * doux((t - q[i] + .06) / .32) for i in range(1, len(l)))
        X = lambda z: 190 + 7 * z
        for z in range(0, 101, 10):
            h = 26 if z % 50 == 0 else 13
            c.drawLine(X(z), Y - h, X(z), Y + h, pinceau(BLANC, a * vite((u - z * .003) / .3) * .6, FIN - 2))
        c.drawLine(X(0), Y, X(100), Y, pinceau(BLANC, a * .45, FIN - 1))
        c.drawLine(X(0), Y, X(k), Y, pinceau(acc, a, 9))
        o = pinceau(acc, a * .6)
        o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 16))
        c.drawCircle(X(k), Y, 32, o)
        c.drawCircle(X(k), Y, 21, pinceau(acc, a))
        ecrire(c, str(round(k)), X(k), Y - 62, 170, "chicit", BLANC, a)
    return fond(dessous, [(z, "clic" if i else "pose", .9) for i, z in enumerate(q)])


def pesees(s, acc, g):
    moy, att = s["arg"].startswith(">"), s["arg"].startswith("<")
    nom, mot = ("", s["arg"][1:].strip()) if moy else deux_points(s)
    nom = nom.lstrip("< ")
    petit, _, gros = (q.strip() for q in nom.partition("/"))
    d = instants(s, [mot])[0]
    debut = s["a"] < .3
    # Des points sans chiffre : on ne lui invente pas de poids.
    P = [30, 62, 44, 96, 70, 128, 92, 104, 150, 122, 176, 148, 196, 180] if moy else [30, 44, 58, 70, 20] if att else [30, 66, 104, 140, 78]
    L = 720 if moy else 560
    pxt = tenir(gros.replace("*", ""), "titre", 150, 930) if gros else 0
    pas, x0 = L / (len(P) - 1), 540 - L / 2

    def dessous(c, t):
        u, f = depuis(s, t) + (9 if debut else 0), fuite(s, t, .28)
        a, Y = 1 - f, max(HAUT_LIBRE + (250 if gros else 40), g(t)[0] - 300)
        if gros:  # le texte d'abord : c'est lui qu'on lit en premier (Kallaway)
            ecrire(c, petit, 540, Y - 180, 78, "chicit", BLANC, a, ombre=.6)
            x = 540 - large(gros.replace("*", ""), "titre", pxt) / 2
            for m in gros.split():
                fort = m[0] == "*"
                ecrire(c, m.strip("*"), x, Y - 48, pxt, "titre", acc if fort else BLANC, a, "g", ombre=.6)
                x += large(m.strip("*") + " ", "titre", pxt)
        if att:
            n = int(12 * doux((u - .2) / .7))
            for q in range(n):
                xa, ya = 540 - L / 2 + q * L / 12, Y + 30 + q * 16
                c.drawLine(xa, ya, xa + 24, ya + 8.5, pinceau(BLANC, a * .8, FIN - 1))
            if n > 11:
                ecrire(c, petit, x0 + 24, Y + 208, 70, "chicit", BLANC, a * borne((u - .9) * 4) * .9, "g", ombre=.6)
        k = doux((t - d) / .8) if moy else 0
        gris = a * (1 - .5 * k)
        if not gros:
            c.drawLine(x0 - 30, Y + 236, x0 + L + 30, Y + 236, pinceau(BLANC, a * vite(u / .4) * .55, FIN - 1))
        Q = [(x0 + i * pas, Y + y) for i, y in enumerate(P)]
        for i, (x, y) in enumerate(Q):
            fin = not moy and i == len(Q) - 1
            v = vite((t - d + .1) / .35) if fin else vite((u - i * .06) / .3)
            if i and v > 0:
                x1, y1 = Q[i - 1]
                c.drawLine(x1, y1, x1 + (x - x1) * v, y1 + (y - y1) * v, pinceau(acc if fin else BLANC, gris if moy else a, 8 if fin else FIN - 1))
            if v > .6:
                if fin:
                    o = pinceau(acc, a * .6)
                    o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 14))
                    c.drawCircle(x, y, 30 + 5 * math.sin(t * 5), o)
                c.drawCircle(x, y, 17 if fin else 9 if moy else 12, pinceau(acc if fin else BLANC, gris if moy else a))
                if fin and nom and not gros and not att:
                    ecrire(c, nom, x + 8, y - 44, 84, "chicit", BLANC, a)
        if k > 0:  # la moyenne : 1 trait calme qui descend
            q = skia.PathBuilder()
            for z in range(int(40 * k) + 1):
                x, y = x0 + L * z / 40, Y + 40 + 150 * z / 40 + 5 * math.sin(z * .35)
                q.lineTo(x, y) if z else q.moveTo(x, y)
            q = q.detach()
            o = pinceau(acc, a * .55, 26)
            o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 16))
            c.drawPath(q, o)
            c.drawPath(q, pinceau(acc, a, 12))
            ecrire(c, "la moyenne", x0 + L, Y + 62, 80, "chicit", acc, a * borne((k - .6) * 3), "d")
    o = fond(dessous, [(d, "monte" if moy else "pop", .8)])
    if gros:
        o["cible"] = 780
        o["texte"] = 1530  # le titre est sous le menton : les mots passent dessous
    return o


def sens(s, acc, g):
    d = instants(s, [s["arg"]])[0]

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        k, v = vite(u / .4), doux((t - d + .1) / .45)
        a, Y = k * (1 - f), max(HAUT_LIBRE + 130, g(t)[0] - 190)
        c.save()
        c.translate(540, Y)
        c.rotate(180 * v)
        for coul, q in ((BLANC, 1 - v), (acc, v)):
            p = pinceau(coul, a * q, 13)
            c.drawLine(0, -110, 0, -110 + 220 * k, p)
            c.drawLine(-62, 48, 0, 110, p)
            c.drawLine(62, 48, 0, 110, p)
        c.restore()
    return fond(dessous, [(d, "souffle", .7)])


def jours(s, acc, g):
    l = [q.strip().partition("=") for q in s["arg"].split("|")]
    n = [(int(a.strip("- ")), a.strip()[0] == "-") for a, _, _ in l]
    q = instants(s, [m for _, _, m in l])
    lignes = -(-max(a for a, _ in n) // 7)
    T, E = 78, 98

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        a = vite(u / .35) * (1 - f)
        Y = max(HAUT_LIBRE + 10, g(t)[0] - 50 - lignes * E)
        for i in range(lignes * 7):
            x, y, v, blanc = 540 - 3.5 * E + 10 + i % 7 * E, Y + i // 7 * E, 0., False
            for j, ((m, b), z) in enumerate(zip(n, q)):
                avant = n[j - 1][0] if j else 0
                if i < m and t > z:
                    w = vite((t - z - max(0, i - avant) * .045) / .25)
                    if w > v or not b:
                        v, blanc = max(v, w), b
            r = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, T, T), 20, 20)
            c.drawRRect(r, pinceau("#0B0A10", a * .35))
            c.drawRRect(r, pinceau(BLANC, a * .55, FIN - 2))
            if v > 0:
                c.save()
                c.translate(x + T / 2, y + T / 2)
                c.scale(.7 + .3 * v, .7 + .3 * v)
                c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-T / 2, -T / 2, T, T), 20, 20), pinceau(BLANC if blanc else acc, a * v * (.8 if blanc else 1)))
                c.restore()
    return fond(dessous, [(z, "clic", .8) for z in q])


def feux(s, acc, g):
    d = instants(s, [s["arg"]])[0]

    def dessous(c, t):
        u, f = depuis(s, t), fuite(s, t, .28)
        k = vite(u / .4)
        a, l, h = k * (1 - f), 170, 400
        X, Y = 540, max(HAUT_LIBRE - 10, g(t)[0] - h - 24) + (1 - k) * 40
        boite(c, X - l / 2, Y, l, h, 60, "#0E0D12", a * .8, trait=FIN - 1, tcoul=BLANC)
        v = vite((t - d) / .3)
        for i, coul in enumerate(("#FF6B5E", "#FFC857", "#5EE08A")):
            y = Y + 82 + i * 118
            e = (1 - v) if i == 0 else v if i == 2 else 0
            c.drawCircle(X, y, 44, pinceau(BLANC, a * .35, FIN - 2))
            if e > 0:
                o = pinceau(coul, a * e * .7)
                o.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26))
                c.drawCircle(X, y, 54, o)
                c.drawCircle(X, y, 40, pinceau(coul, a * e))
    return fond(dessous, [(d, "clic", .9), (d + .12, "tinte", .7)])


FORMATS = {f.__name__: f for f in (maison, bulles, bulle, dire, quatre, cartes, roue, piscine, seuls, noter, apercu, signes, constellation, pics, lien, piece, serres, traine, note, curseur, pesees, sens, jours, feux)}
