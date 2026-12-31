"""La fille qui s'entraîne : un personnage dessiné, articulé, sans visage, qui fait le vrai mouvement (31/12/2026).

Demande d'Emmanuel : « tu dois pas être trop verbeux dans les motion design, arrête les cards blanches, fais du vrai travail ». Elle montre ce que la phrase dit, sans l'écrire.
Vue de côté, tournée vers la droite. Les longueurs sont celles d'un vrai corps (8 têtes), les angles ceux du mouvement bien fait : la barre reste au-dessus du milieu du pied.
Une pose = les points du corps ; un mouvement = une fonction de k (0 : départ, 1 : bout du mouvement).
"""
import math

import numpy as np
import skia

from marque import *  # noqa: F403
from outils import *  # noqa: F403

PEAU, PEAU_B, CHEVEU, CHEVEU_B = "#E9B49A", "#CE8E76", "#2B1416", "#46232A"
LEG, LEG_B = "#7A2233", "#571523"          # le legging
HAUT_, HAUT_B = "#FBF3F0", "#E2BFBF"       # le débardeur : clair, il se voit sur tous les fonds
CHAUSSE, SEMELLE = "#FBF5F2", "#E8566B"
TIBIA, CUISSE, TRONC, BRAS, AVANT = 23.5, 24.5, 27., 15., 13.5


def _v(a, l):
    """Un vecteur de longueur l, angle a en degrés depuis la verticale, vers l'avant."""
    return np.array([math.sin(math.radians(a)) * l, -math.cos(math.radians(a)) * l])


def deux_os(a, b, l1, l2, sens):
    """Le coude ou le genou, entre a et b."""
    d = b - a
    n = max(1e-6, min(math.hypot(*d), l1 + l2 - .05))
    q = math.acos(borne((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), -1, 1)) * sens
    g = math.atan2(d[1], d[0]) + q
    return a + np.array([math.cos(g), math.sin(g)]) * l1


def forme(a, b, av, ar, n=18):
    """Un membre : du point a au point b, avec son épaisseur devant (av) et derrière (ar), à intervalles réguliers. C'est là que se voient le mollet, la cuisse, le fessier."""
    d = b - a
    u = d / max(1e-6, math.hypot(*d))
    p = np.array([-u[1], u[0]])  # à gauche du sens de marche
    t = np.linspace(0, 1, n)
    x = np.linspace(0, 1, len(av))

    def lisse(v):
        # Catmull-Rom : pas d'angle entre 2 épaisseurs.
        v = np.r_[2 * v[0] - v[1], v, 2 * v[-1] - v[-2]]
        i = np.minimum((t * (len(x) - 1)).astype(int), len(x) - 2)
        f = t * (len(x) - 1) - i
        q0, q1, q2, q3 = v[i], v[i + 1], v[i + 2], v[i + 3]
        return .5 * (2 * q1 + (q2 - q0) * f + (2 * q0 - 5 * q1 + 4 * q2 - q3) * f ** 2 + (3 * q1 - q0 - 3 * q2 + q3) * f ** 3)
    A, B = lisse(np.array(av, float)), lisse(np.array(ar, float))
    c = a + d * t[:, None]
    q = np.vstack([c + p * A[:, None], (c - p * B[:, None])[::-1]])
    s = skia.Path()
    s.addPoly([skia.Point(float(i), float(j)) for i, j in q], True)
    for o, r in ((a, (av[0] + ar[0]) / 2), (b, (av[-1] + ar[-1]) / 2)):
        m = o + p * ((av[0] - ar[0]) if o is a else (av[-1] - ar[-1])) / 2
        r_ = skia.Path()
        r_.addCircle(float(m[0]), float(m[1]), float(r))
        s = skia.Op(s, r_, skia.PathOp.kUnion_PathOp) or s
    return s


def _p(c, forme_, coul, ombre=None, dx=0., dy=0.):
    """La forme et son ombre portée sur elle-même, du côté opposé à la lumière (en bas à droite, comme le logo)."""
    c.drawPath(forme_, pinceau(coul))
    if ombre:
        c.save()
        c.clipPath(forme_, True)
        q = skia.Path(forme_)
        q.offset(dx, dy)
        m = skia.Path()
        m.addRect(skia.Rect.MakeLTRB(-200, -200, 200, 200))
        c.drawPath(skia.Op(m, q, skia.PathOp.kDifference_PathOp), pinceau(ombre))
        c.restore()


def jambe(c, h, g, ch, loin=False, pied_=0., muscle=0.):
    l, lb = (LEG_B, "#430F1B") if loin else (LEG, LEG_B)
    pied(c, ch, loin, pied_)
    _p(c, forme(g, ch, [4.1, 3.1, 2.6, 2.3, 2.1], [3.9, 5.2, 4.9, 3., 2.2]) if ch[1] > g[1] - 3 else forme(g, ch, [3.9, 5.2, 4.9, 3., 2.2], [4.1, 3.1, 2.6, 2.3, 2.1]), l, lb, -1.5, -.6)
    _p(c, forme(h, g, [6.1, 6.9, 6.3, 5.1, 4.1], [7., 7.1, 6., 4.8, 3.9]), l, lb, -1.8, -1.2)


def pied(c, ch, loin, a=0.):
    c.save()
    c.translate(float(ch[0]), float(ch[1]))
    c.rotate(a)
    p = chemin("M -4.6 -1.6 C -5.2 1.2 -5.2 3.4 -4.6 4.4 L 10.8 4.4 C 11.6 3.4 11 1.8 8.8 1.1 C 5.6 .2 4 -1.6 2.6 -3.2 C .4 -4 -3 -3.6 -4.6 -1.6 Z")
    c.drawPath(p, pinceau("#C9BBB6" if loin else CHAUSSE))
    c.drawPath(chemin("M -5 3.2 L 11.4 3.2 C 11.6 4.4 11.2 5.2 10.4 5.2 L -4.2 5.2 C -5 5 -5.2 4.2 -5 3.2 Z"), pinceau("#8E3040" if loin else SEMELLE))
    c.restore()


def bras(c, s, co, m, loin=False):
    p, b = (PEAU_B, "#B2745F") if loin else (PEAU, PEAU_B)
    _p(c, forme(co, m, [2.5, 2.6, 2.1, 1.5], [2.5, 2.5, 1.9, 1.5]), p, b, -.9, -.6)
    _p(c, forme(s, co, [3.7, 3.5, 2.9, 2.5], [3.7, 3.4, 2.8, 2.5]), p, b, -1.1, -.8)
    c.drawCircle(float(m[0]), float(m[1]), 2.2, pinceau(p))


def tronc(c, h, s, muscle=0.):
    # devant : ventre, taille, poitrine ; derrière : fessier, creux du dos, dos
    t = forme(h, s, [7.6, 8.4, 6.4, 5.8, 7., 5.2, 3.4], [6.6, 5.4, 4.6, 5.2, 6.6, 6.4, 3.8])
    _p(c, t, HAUT_, HAUT_B, -1.7, -1.4)
    # la ceinture du legging
    c.save()
    c.clipPath(t, True)
    u = (s - h) / math.hypot(*(s - h))
    p = np.array([-u[1], u[0]])
    q = [h - u * 14 + p * 14, h + u * 6.5 + p * 14, h + u * 6.5 - p * 14, h - u * 14 - p * 14]
    m = skia.Path()
    m.addPoly([skia.Point(float(i), float(j)) for i, j in q], True)
    c.drawPath(m, pinceau(LEG))
    c.restore()


def tete(c, s, a, queue=(0., 0.), tourne=None):
    """Le cou, la tête, la queue de cheval. a : l'inclinaison. queue : d'où elle vient (elle traîne derrière le mouvement)."""
    n = s + _v(a, 6.6)
    t = n + _v(a, 7.4) + np.array([1.2, 0])
    _p(c, forme(s + _v(a, -1.5), n + _v(a, 3), [2.9, 2.6, 2.6], [3.1, 2.7, 2.8], 8), PEAU, PEAU_B, -1.1, 0)
    c.save()
    c.translate(float(t[0]), float(t[1]))
    c.rotate(a * .55 if tourne is None else tourne)
    # la queue, derrière la tête, en 1 seule courbe souple
    qx, qy = queue
    q = skia.Path()
    q.moveTo(-5.6, -4.8)
    q.cubicTo(-11 + qx * .3, -7.4 + qy * .2, -14.6 + qx * .7, -1 + qy * .6, -13.4 + qx, 9.6 + qy)
    q.cubicTo(-11.6 + qx * .9, 7.6 + qy, -9.4 + qx * .6, 3.2 + qy * .5, -5. , .4)
    q.close()
    c.drawPath(q, pinceau(CHEVEU))
    # le visage : un profil simple, front, nez, menton
    v = chemin("M -3.6 -7 C 1.6 -8.6 5.4 -6.4 5.7 -2.6 C 5.8 -1.6 5.9 -1.1 6.6 -.1 C 7.1 .6 6.9 1.1 6 1.2 C 6.1 2.4 5.9 3.4 5.4 4.6 C 4.8 6.2 3 6.8 .6 6.2 C -1.4 5.8 -3 4.2 -3.8 2 Z")
    _p(c, v, PEAU, PEAU_B, -1.3, -.3)
    # les cheveux tirés en arrière
    c.drawPath(chemin("M 4.6 -5.9 C 2.4 -9.4 -3.4 -9.8 -6.2 -6.6 C -8.4 -4 -8 .4 -5.6 2.6 C -4.6 3.4 -3.6 3 -3.2 1.8 C -2.8 .2 -2.4 -1 -1.2 -2 C .8 -3.6 3.2 -4 4.6 -5.9 Z"), pinceau(CHEVEU))
    c.drawPath(chemin("M 2.6 -6.6 C -.4 -8 -4 -7.4 -5.6 -4.8"), pinceau(CHEVEU_B, 1., .7))
    c.drawCircle(-6.3, -4.6, 1.5, pinceau(VIF))  # l'élastique
    c.drawOval(skia.Rect.MakeXYWH(-2.7, -1.6, 2.3, 3.3), pinceau(PEAU_B))  # l'oreille
    c.restore()


def disque(c, x, y, r, k=1.):
    """Un disque de fonte vu de face. Le seul objet en relief de la scène : la tranche rose du logo."""
    p = skia.Path()
    p.addCircle(0, 0, r)
    c.save()
    c.translate(float(x), float(y))
    bloc(c, p, r * .16, k, 1., NUIT)
    for q, coul, tr in ((.86, "#3B2A2C", .035), (.58, "#3B2A2C", .03)):
        c.drawCircle(0, 0, r * q, pinceau(coul, 1., r * tr * 2))
    for i in range(3):  # les poignées
        c.save()
        c.rotate(i * 120 + 30)
        c.drawRoundRect(skia.Rect.MakeXYWH(-r * .2, -r * .79, r * .4, r * .12), r * .06, r * .06, pinceau("#3B2A2C"))
        c.restore()
    c.drawCircle(0, 0, r * .2, pinceau(FACE))
    c.drawCircle(0, 0, r * .1, pinceau("#A9A0A0"))
    c.restore()


def squat(k):
    """La barre reste au-dessus du milieu du pied, les cuisses descendent à l'horizontale, le talon ne bouge pas."""
    ch = np.array([-2., -4.6])
    g = ch + _v(2 + 33 * k, TIBIA)
    h = g + _v(-(1 + 91 * k), CUISSE)
    lean = math.degrees(math.asin(borne((2.2 - h[0] - 1.6) / TRONC, -1, .82)))
    s = h + _v(lean, TRONC)
    barre = s + np.array([-3.6, -1.2])
    m = barre + np.array([2.4, 1.2])
    return {"ch": ch, "g": g, "h": h, "s": s, "co": deux_os(s, m, BRAS, AVANT, 1), "m": m, "barre": barre, "tete": 8 + lean * .35, "disque": 10.5}


def pont(k):
    """Hip thrust : le haut du dos sur le banc, les tibias verticaux en haut, le menton rentré."""
    s = np.array([-25., -25.5])
    ch = np.array([25.5, -4.6])
    a = math.radians(30 * (1 - k) - 1 * k)
    h = s + np.array([math.cos(a), math.sin(a)]) * TRONC
    g = deux_os(h, ch, CUISSE, TIBIA, -1)
    n = np.array([math.sin(a), -math.cos(a)])
    barre = h + n * 9.5 + np.array([1.5, 0])
    m = barre + np.array([-3, -1.])
    return {"ch": ch, "g": g, "h": h, "s": s, "co": deux_os(s, m, BRAS, AVANT, 1), "m": m, "barre": barre, "tete": -78 + 12 * (1 - k), "tourne": -52 - 14 * k, "disque": 10.5, "queue": (7., 7.)}


def tirage(k):
    """Tirage vertical : assise, les coudes descendent le long du corps, la poitrine vient vers la barre."""
    h = np.array([-9., -20.])
    ch = np.array([13., -4.6])
    s = h + _v(-3 - 9 * k, TRONC)
    m = np.array([6.5, -76.]) * (1 - k) + np.array([4.5, -50.]) * k
    return {"ch": ch, "g": deux_os(h, ch, CUISSE, TIBIA, -1), "h": h, "s": s, "co": (s + m) / 2 * (1 - k) + (s + np.array([1.5, 14.6])) * k, "m": m, "barre": m, "tete": 4 - 10 * k, "disque": 0}


def marche(p):
    """La marche. p : en pas (1 = 1 pas)."""
    f = p * math.pi

    def une(f):
        a = 25 * math.sin(f)
        plie = 46 * max(0., math.cos(f)) ** 1.6 + 6  # le genou plie quand la jambe revient devant
        return a, a - plie
    h = np.array([0., -(CUISSE + TIBIA + 3.) + 1.3 * abs(math.sin(f))])
    q = {}
    for n, x in (("", f), ("2", f + math.pi)):
        a, b = une(x)
        q["g" + n] = h + _v(180 - a, CUISSE)
        q["ch" + n] = q["g" + n] + _v(180 - b, TIBIA)
        q["p" + n] = -borne(b * .7, -18, 40) * -1 if b < 0 else -b * .5
    s = h + _v(5, TRONC)
    for n, x in (("", f + math.pi), ("2", f)):
        a = 27 * math.sin(x)
        q["co" + n] = s + _v(180 - a + 6, BRAS)
        q["m" + n] = q["co" + n] + _v(180 - a - 42, AVANT)
    return {**q, "h": h, "s": s, "tete": 5, "disque": 0}


def pousse(p):
    """Elle pousse une charge lourde : le corps en ligne, les bras tendus. p : en pas."""
    f = p * math.pi
    h = np.array([-22., -36 + .8 * math.sin(2 * f)])
    s = h + _v(56, TRONC)
    m = s + _v(99, BRAS + AVANT - .3)  # bras tendus
    q = {"h": h, "s": s, "m": m, "co": deux_os(s, m, BRAS, AVANT, 1), "tete": 44, "tourne": 26, "disque": 0}
    for n, x in (("", f), ("2", f + math.pi)):
        u = (x / math.pi) % 2
        # au sol, le pied recule ; en l'air, il revient devant
        if u < 1.2:
            z = np.array([-4 - 46 * u / 1.2, -4.6])
            a = 34 * u / 1.2
        else:
            v = (u - 1.2) / .8
            z = np.array([-50 + 46 * v, -4.6 - 11 * math.sin(math.pi * v)])
            a = 34 * (1 - v)
        q["ch" + n], q["p" + n] = z, a
        q["g" + n] = deux_os(h, z, CUISSE, TIBIA, -1)
    return q


def pompe(k):
    """La pompe, le corps en 1 seule ligne. k : 0 en haut, 1 la poitrine au sol."""
    ch = np.array([-44., -8.])
    y = -29.5 + 20.5 * k
    n = CUISSE + TIBIA + TRONC
    s = np.array([ch[0] + math.sqrt(n * n - (y - ch[1]) ** 2), y])
    d = (s - ch) / n
    m = np.array([31., -2.2])
    a = math.degrees(math.atan2(d[0], -d[1]))
    return {"ch": ch, "g": ch + d * TIBIA, "h": ch + d * (TIBIA + CUISSE), "s": s, "co": deux_os(s, m, BRAS, AVANT, 1), "m": m, "tete": a - 14, "tourne": a - 24, "disque": 0, "p": 62, "queue": (4., 5.)}


def debout(k):
    """Elle attend, elle hésite : le poids passe d'une jambe à l'autre."""
    b = math.sin(k * 2 * math.pi)
    h = np.array([.8 * b, -(TIBIA + CUISSE + 3.6)])
    s = h + _v(3 + 1.5 * b, TRONC)
    m = s + np.array([2.5 + b, 27.6])
    return {"ch": np.array([-1.5, -4.6]), "g": deux_os(h, np.array([-1.5, -4.6]), CUISSE, TIBIA, -1), "h": h, "s": s, "co": deux_os(s, m, BRAS, AVANT, 1), "m": m, "tete": 4 + 5 * b, "disque": 0}


def fille(c, x, y, taille_, k, pose=squat, queue=(0., 0.), rk=1., barre=True):
    """x, y : le milieu du pied, au sol. taille_ : sa hauteur debout, en pixels."""
    q = pose(k)
    z = taille_ / 100
    c.save()
    c.translate(x, y)
    c.scale(z, z)
    o = np.array([2.4, -.5])  # la jambe et le bras du fond, un peu plus loin
    n = "2" if "g2" in q else ""
    d = o if not n else np.zeros(2)
    jambe(c, q["h"] + o * .6, q["g" + n] + d, q["ch" + n] + d, True, q.get("p" + n, 0.))
    n = "2" if "co2" in q else ""
    bras(c, q["s"] + o * .5, q["co" + n] + o * .6, q["m" + n] + o * .4, True)
    qx, qy = q.get("queue", (0., 0.))
    tete(c, q["s"], q["tete"], (queue[0] + qx, queue[1] + qy), q.get("tourne"))
    tronc(c, q["h"], q["s"])
    jambe(c, q["h"], q["g"], q["ch"], False, q.get("p", 0.))
    if q["disque"] and barre and pose is pont:
        disque(c, *q["barre"], q["disque"], rk)
        bras(c, q["s"], q["co"], q["m"])
    else:
        bras(c, q["s"], q["co"], q["m"])
        if q["disque"] and barre:
            disque(c, *q["barre"], q["disque"], rk)
    c.restore()
    return q
