"""Le moteur de série : un reel fini à partir d'une fiche courte.

    P=~/.cache/ep-montage/venv/bin/python
    $P monter.py entendre video.mp4 [script.txt] [...]    transcrit et écrit une fiche de départ à côté : video.fiche.txt
    $P monter.py planche video.mp4                        24 images du reel fini sur une seule planche : video.planche.jpg
    $P monter.py rendre video.mp4 [video2.mp4 ...]        le ou les reels finis : video.monte.mp4
    $P monter.py son video.mp4 [...]                      refait seulement la bande son d'un reel monté (5 secondes)
    $P monter.py refaire video.mp4 122 136 [150 160 ...]  refait seulement ces passages (secondes) d'un reel monté, le reste est recollé tel quel
    $P monter.py clip nom fichier.mp4|adresse "consigne"   range un clip IA dans la réserve, prêt pour « @ia nom » (voir IA.md)
    $P monter.py broll nom fichier.mp4 [debut fin]        range une vraie image filmée, prête pour « @broll nom »

La voix, la durée et les coupes ne changent pas. Détourage, dessin et encodage se font d'un seul passage, sur tous les cœurs.
"""
import re
import difflib
import json
import math
import os
import pathlib
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor

ICI = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import cv2  # noqa: E402
import numpy as np  # noqa: E402
from fiche import nu  # noqa: E402
import skia  # noqa: E402

import fiche as F  # noqa: E402
from outils import *  # noqa: E402,F403
from outils import _mode  # noqa: E402
from scenes_epure import FORMATS as EPURES  # noqa: E402
from scenes_cartes import FORMATS as CARTES  # noqa: E402
from scenes_direct import FORMATS as DIRECTS  # noqa: E402
from scenes_studio import CARTE, FORMATS as STUDIO  # noqa: E402
from scenes_textures import FORMATS as TEXTURES  # noqa: E402
from scenes_trait import FORMATS as TRAITS  # noqa: E402
from scenes_fins import FORMATS as FINES  # noqa: E402
from scenes_idees import FORMATS as IDEES  # noqa: E402
from scenes_motion import FORMATS as MOTION  # noqa: E402
from scenes_reference import FORMATS as REFERENCE  # noqa: E402
from scenes_identite import FORMATS as IDENTITE  # noqa: E402
from scenes_compo import FORMATS as COMPO  # noqa: E402
from scenes_marque import FORMATS as MARQUE_, REMPLACE  # noqa: E402
from scenes_tableau import FORMATS as TABLEAUX  # noqa: E402
MARQUE = {**MARQUE_, **TABLEAUX}
from marque import UNIVERS  # noqa: E402
from legendes import NOMS as LEGENDES, Legendes  # noqa: E402

FORMATS = {**EPURES, **STUDIO, **CARTES, **TEXTURES, **TRAITS, **DIRECTS, **FINES, **IDEES, **MOTION, **REFERENCE, **IDENTITE, **COMPO}
# Dans un univers de la marque : ses 6 formats, et ceux qui vont avec tous. Les autres datent d'avant, ils restent pour refaire un ancien reel.
PARTAGES = ("geste", "programme", "fiche", "pastilles", "duplex", "autour", "mur", "feuillet", "maillons", "paliers", "allure", "etapes", "broll", "ia")
CADRES = {"coupe", "fenetre", "carte"}  # l'écran change : coupe franche, pas d'étiquette, il descend plus bas

MODELES = pathlib.Path.home() / ".cache/ep-montage/modeles"
FPS, CHAUFFE = 30, 10
CIBLE = {"bloc": 500, "haut": 560, "torse": 330, "ecran": 620, "coupe": 940, "fenetre": 905, "carte": 985}  # où tombe le sommet du crâne, en pixels
STYLE = {"n": ("fin", 92, 800, .82), "_": ("italique", 88, 800, .82), "#": ("gras", 300, 940, .8), "*": ("serif", 300, 900, .8)}
CHIC = {"n": ("leger", 64, 820, 1.16), "_": ("chicit", 104, 860, 1.), "#": ("chic", 230, 900, .86), "*": ("chicit", 230, 900, .86)}
EPURE = {"n": ("leger", 60, 800, 1.18), "_": ("chicit", 84, 820, 1.), "#": ("chic", 136, 860, .9), "*": ("chicit", 136, 860, .9)}


def chemins(v):
    v = pathlib.Path(v)
    return {k: v.with_name(v.stem + s) for k, s in {"mots": ".mots.json", "fiche": ".fiche.txt", "visage": ".visage.json", "planche": ".planche.jpg", "monte": ".monte.mp4", "tmp": ".tmp"}.items()}


def duree(v):
    return float(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration", "-of", "csv=p=0", v], capture_output=True, text=True, check=True).stdout.strip().strip(","))


def lire_images(v, de, n, fps=FPS, l=W, h=H, fils=1, net=False):
    """Les images à partir de la seconde de, remplies en 1080 × 1920."""
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-threads", str(fils), "-ss", f"{max(0, de - .0005):.5f}", "-i", str(v), "-vf", f"fps={fps},scale={l}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={l}:{h}" + (",unsharp=7:7:.7:5:5:0" if l == W and net else ""), "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE, bufsize=l * h * 3)
    while True:
        b = p.stdout.read(l * h * 3)
        if len(b) < l * h * 3:
            break
        yield np.frombuffer(b, np.uint8).reshape(h, l, 3)
    p.stdout.close()
    p.wait()


def balance(v):
    """Sa lampe jaunit tout : visage à 24-28 de jaune, contre 16 en moyenne chez les 23 références mesurées le 29/12/2026. On rend du bleu à toute l'image, visage et mur pareil, jusqu'à 19, jamais plus."""
    d, px = None, []
    for t in (2, 9, 16):
        for im in lire_images(v, t, 1, l=540, h=960):
            d = d or cv2.FaceDetectorYN.create(str(MODELES / "yunet.onnx"), "", (540, 960), .7)
            f = d.detect(im)[1]
            if f is not None:
                x, y, l, h = f[0][:4].astype(int)
                px.append(im[max(0, y + h // 4): y + 3 * h // 4, max(0, x + l // 4): x + 3 * l // 4].reshape(-1, 3))
    if not px:
        return [1., 1., 1.]
    m = np.median(np.concatenate(px), 0)
    for k in np.arange(1, 1.27, .02):
        g = np.float32([k, 1, k ** -.3])
        if cv2.cvtColor(np.float32([[m * g / 255]]).clip(0, 1), cv2.COLOR_BGR2LAB)[0, 0, 2] <= 19:
            break
    return [float(q) for q in g]


class Detoure:
    def __init__(self, fils=1):
        import onnxruntime as o
        so = o.SessionOptions()
        so.intra_op_num_threads = fils
        self.s = o.InferenceSession(str(MODELES / "rvm.onnx"), so, providers=["CPUExecutionProvider"])
        self.e = [np.zeros((1, 1, 1, 1), np.float32)] * 4

    def __call__(self, im):
        p = cv2.cvtColor(cv2.resize(im, (540, 960), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
        x = (p.astype(np.float32) / 255).transpose(2, 0, 1)[None]
        _, a, *self.e = self.s.run(None, dict(src=x, r1i=self.e[0], r2i=self.e[1], r3i=self.e[2], r4i=self.e[3], downsample_ratio=np.array([.4], np.float32)))
        return a[0, 0]


def depart(v):
    """Le sommet du crâne 10 fois par seconde au tout début, sans lissage : il démarre souvent penché vers la caméra."""
    d, out = Detoure(4), []
    for im in lire_images(v, 0, 16, 10, 540, 960, 4):
        d.e = [np.zeros((1, 1, 1, 1), np.float32)] * 4
        li = np.where((d(im) > .5).sum(1) > 40)[0]
        out.append(float(li[0] * 2) if len(li) else out[-1] if out else 250.)
    return out


def visage(v):
    """Sommet du crâne et menton toutes les demi-secondes, lissés."""
    c = chemins(v)["visage"]
    if c.exists():
        out = json.loads(c.read_text())
        for q in ("depart", "blancs"):
            if q not in out:
                # Dans un programme à part : les fils de ces mesures bloqueraient ceux du rendu.
                out[q] = json.loads(subprocess.run([sys.executable, __file__, q, str(v)], check=True, capture_output=True, text=True).stdout.splitlines()[-1])
                c.write_text(json.dumps(out))
        return out
    d, y, out = Detoure(4), cv2.FaceDetectorYN.create(str(MODELES / "yunet.onnx"), "", (360, 640), .6), []
    for im in lire_images(v, 0, 9999, 2, 540, 960, 4):
        d.e = [np.zeros((1, 1, 1, 1), np.float32)] * 4
        a = d(im)
        _, f = y.detect(cv2.resize(im, (360, 640)))
        li = np.where((a > .5).sum(1) > 40)[0]
        f = max(f, key=lambda q: q[2] * q[3])[:4] * 3 if f is not None else None
        out.append([float(li[0] * 2) if len(li) else None, float(f[1] + f[3]) if f is not None else None])
    r = []
    for j in (0, 1):
        q = [o[j] for o in out]
        bons = [x for x in q if x is not None] or [(250., 1050.)[j]]
        m = float(np.median(bons))
        q = [m if x is None else x for x in q]
        r.append([float(np.median(q[max(0, i - 1): i + 2])) for i in range(len(q))])
    out = {"haut": r[0], "menton": r[1], "depart": depart(v), "blancs": balance(v)}
    c.write_text(json.dumps(out))
    return out


class Reel:
    def __init__(self, v):
        preparer_polices()
        c = chemins(v)
        self.v, self.mots = str(v), json.loads(c["mots"].read_text())
        regl, self.blocs, scenes, self.oublis, self.corriges = F.lire(c["fiche"].read_text(), self.mots)
        self.encre, self.ciel = regl["encre"] == "noire", regl["place"] == "ciel"
        habiller(regl["lettres"], self.encre, self.encre and not self.ciel)
        self.allume = regl["arrivee"] == "allume"
        self.acc, self.titre, self.mur, self.d = regl["accent"], regl["titre"], regl["mur"], duree(self.v)
        self.vis, self.epure = visage(v), regl["style"] == "epure"
        self.chic, self.boite = self.epure or regl["style"] == "chic", regl["legende"] == "boite"
        self.duo = regl["legende"] == "duo"
        self.regl = regl
        _mode["sans_icones"], _mode["univers"] = self.epure, regl["univers"]
        # Un haut clair (maillot rose et blanc) mange le texte blanc : on assombrit sous le menton, comme en chic.
        im = next(iter(lire_images(v, self.d / 2, 1, FPS, 540, 960, 4)))
        m = int(np.median(self.vis["menton"])) // 2
        self.haut_clair = float(np.median(cv2.cvtColor(im[m + 60: m + 260, 150:390], cv2.COLOR_BGR2GRAY))) > 105
        noms, v0 = [], None
        for s in scenes:
            if regl["univers"]:
                s["nom"] = REMPLACE.get(s["nom"], s["nom"])
                s["univers"] = regl["univers"]
            formats = {**{k: FORMATS[k] for k in PARTAGES}, **MARQUE} if regl["univers"] else FORMATS
            if s["nom"] not in formats:
                raise SystemExit(f"Ligne {s['ligne']} : format inconnu @{s['nom']}. Au choix : {', '.join(formats)}")
            if regl["univers"] and s["a"] < .3 and s["nom"] not in MARQUE:
                raise SystemExit(f"Ligne {s['ligne']} : un reel ouvre sur le format de son univers, @{UNIVERS[regl['univers']]['format']}, sinon ils commencent tous pareil")
            s["z"], s["dossier"] = min(s["z"], self.d + 1), pathlib.Path(v).parent
            s["fin"] = self.d
            s["no"] = noms.count(s["nom"])  # combien de fois ce format est déjà passé : la carte change de couleur
            s["acc2"] = regl["accent2"]
            hx = self.vis["haut"]  # le plus haut de ses cheveux pendant ce passage : un mot court ne se cache jamais derrière
            s["sommet"] = min(np.interp(q * 2, range(len(hx)), hx) for q in np.arange(max(0, s["a"]), s["z"] + .25, .25))
            noms.append(s["nom"])
            s["glisse"] = lambda t, s=s: (1. if s["a"] < .3 or s.get("avant") else doux((t - s["a"]) / .42)) * (1 - doux((t - s["z"] + .34) / .34) if s["z"] < self.d - .1 and not s.get("lie") else 1.)
            s["assis"] = float(np.median(self.vis["menton"])) < 1000
            if regl["univers"] and s["a"] < .3:
                s["titre"] = self.titre
                fin = nu(regl["jusque"])
                s["jusque_"] = next((v[1] for b in self.blocs for p in b["parts"] for g in p for m, v in zip(g["mots"], g["t"]) if fin and nu(m) == fin), None)
            s.update(formats[s["nom"]](s, self.acc, lambda t, s=s: self.appui(t, s)))
            # 2 tableaux de suite : la page reste, la scène suivante pousse l'autre. Elle ne remonte pas pour redescendre aussitôt.
            if s.get("tableau") and v0 and v0.get("tableau") and s["a"] - v0["z"] < .3:
                s["avant"], v0["lie"], v0["z"] = v0, True, s["a"]
                s["sons"] = [(q[0], "souffle", .9) if q[1] == "volet" and q[0] < s["a"] else q for q in s["sons"]]
            v0 = s
            if s.get("titre_dedans"):
                self.titre = ""  # le titre est dans la page de l'univers, pas dans une boîte
        self.scenes = scenes
        self.reperes()
        self.plans()
        self.poser()

    def reperes(self):
        """Ce qui reste à l'écran tout le reel : `camps` (2 étiquettes, celle dont il parle grandit) et `chapitres` (le numéro et le nom du point en cours)."""
        def lire_(cle):
            out = []
            for x in filter(None, (q.strip() for q in self.regl[cle].split("|"))):
                nom, _, mots = x.partition("=")
                out.append((nom.strip(), [m.strip() for m in mots.split(",") if m.strip()] or [nom.strip()]))
            return out
        from bande_son import trouver
        quand = lambda m: self.mots[trouver(self.mots, m)]["debut"] - .06
        self.camps, self.bascules = [n for n, _ in lire_("camps")], []
        if self.camps:
            if len(self.camps) != 2:
                raise SystemExit("camps : il en faut 2, « je garde = les œufs, le riz | je jette = le jus »")
            self.bascules = sorted((quand(m), i) for i, (_, l) in enumerate(lire_("camps")) for m in l)
        self.chapitres = [(quand(l[0]), n) for n, l in lire_("chapitres")]
        for cle in ("silence", "etouffe", "ouvre"):  # une faute ici se voit tout de suite, pas après 4 minutes de rendu
            if self.regl[cle]:
                quand(self.regl[cle])

    def rappel(self, c, t):
        if self.camps:
            q = [k for k in range(len(self.bascules)) if t >= self.bascules[k][0]]
            i, u = (self.bascules[q[-1]][1], t - self.bascules[q[-1]][0]) if q else (None, 9)
            av = self.bascules[q[-2]][1] if len(q) > 1 else None
            y = max(262, self.geo(t)[0] - 70)
            for j, nom in enumerate(self.camps):
                but, dep = (1.22 if j == i else .8 if i is not None else 1.), (1.22 if j == av else .8 if av is not None else 1.)
                k = dep + (but - dep) * ressort(u / .4)
                x, px = nom.upper(), 46
                w = large(x, "cap", px) + 44
                k *= min(1, 390 / w)
                c.save()
                c.translate(285 if j == 0 else 795, y)
                c.scale(k, k)
                c.rotate((2 if j else -2) * (j == i) * math.exp(-u * 3))
                boite(c, -w / 2, -42, w, 78, 14, BLANC, 1 if j == i or i is None else .82, .3)
                ecrire(c, x, 0, 14, px, "cap", NOIR, ombre=0)
                c.restore()
        q = [k for k, x in enumerate(self.chapitres) if t >= x[0]]
        if q:
            (a, nom), n = self.chapitres[q[-1]], q[-1] + 1
            v = ressort((t - a) / .45)
            w = large(nom, "gras", 42) + 44
            c.save()
            c.translate(108, 262)
            boite(c, 20, -34, 40 + w * vite((t - a - .1) / .3), 68, 34, "#0B0A0D", .78)
            if t - a > .25:
                ecrire(c, nom, 58, 15, 42, "gras", BLANC, borne((t - a - .25) * 6), "g", ombre=0)
            c.scale(v, v)
            c.drawCircle(0, 0, 46, pinceau(self.acc))
            ecrire(c, str(n), 0, 21, 60, "noir", BLANC, ombre=.2)
            c.restore()

    # Style épuré, mesuré sur 9 vidéos de Leila Hormozi (30/12/2026) : le menton ne bouge jamais de plus de 1 à 3 % de l'écran, l'image avance de 4 à 9 % en 8 secondes. Le dessin se pose sur le buste, la caméra ne lui fait jamais de place.
    def sur_buste(self, s):
        return bool(self.epure and s and s["zone"] in ("haut", "ecran"))

    def appui(self, t, s):
        """Ce sur quoi un dessin s'appuie : ses cheveux, ou en épuré une ligne fixe sur son buste."""
        haut, menton = self.geo(t)
        if self.ciel and self.sur_buste(s):
            return self.toit(t) - 70, self.toit(t) - 650
        bas = menton + 85 * self.encre  # à l'encre : sous le col, souvent noir
        return (min(bas + 580, 1500 if menton < 1000 else 1650), bas) if self.sur_buste(s) else (haut, menton)

    def dessous(self, s):
        """Pendant l'accroche, la boîte blanche tient le haut : le dessin se pose sous les mots."""
        if self.menton < 1000:
            return bool(self.leg_ou and not self.ciel and not s.get("devant") and s.get("derriere"))
        return bool(self.leg_ou and self.titre and s["a"] < self.fin_titre - .1 and not self.ciel)

    def perche(self, s):
        if self.ciel or s.get("sans") or s.get("devant") or not self.leg:
            return None
        if self.menton < 1000:
            # Assis, filmé de plus loin : les mots sous le menton, le dessin juste en dessous, sur le pull. Jamais l'un sur l'autre.
            if "perche" not in s:
                v = self.vis["menton"]
                bas = max(np.interp(q * 2, range(len(v)), v) for q in np.arange(max(0, s["a"]), min(self.d, s["z"]) + .25, .25))
                s["perche"] = (min(max(bas, self.menton) + (120 if s.get("muet") else 215), 1200) + s.get("h", 420) * .45, .88)
            return s["perche"]
        if self.dessous(s):
            # La boîte de l'accroche tient le haut : le dessin se pose sous les mots, comme la voiture sous « Lamborghini ».
            return 1600, .8
        if "perche" not in s:
            v = self.vis["haut"]
            # `stable` : une scène qui revient (la liste) garde la même place et la même taille tout le reel.
            tours = [x for x in self.scenes if x["nom"] == s["nom"]] if s.get("stable") else [s]
            place = min(np.interp(q * 2, range(len(v)), v) for x in tours for q in np.arange(max(0, x["a"]), min(self.d, x["z"]) + .25, .25)) - 70
            h = s.get("h", 420)
            k = borne(place / h, .72, 1.1 if h == 420 else 1.)
            s["perche"] = (max(75 + place / 2, 80 + h * .48 * k), k)
        return s["perche"]

    def toit(self, t):
        """`place: ciel` : la dernière ligne, juste au-dessus du point le plus haut de ses cheveux pendant ce passage. Elle ne bouge pas tant que la phrase est là."""
        b = next((b for b in self.blocs if b["a"] - .2 <= t < b["z"]), self.blocs[-1])
        b = b["scene"] or b
        if "toit" not in b:
            v, ts = self.vis["haut"], np.arange(max(0, b["a"]), min(self.d, b["z"]) + .25, .25)
            hs = [np.interp(q * 2, range(len(v)), v) for q in ts]
            b["toit"] = max(430., min(h * z + dy for h, (z, dy, _) in zip(hs, map(self.cadre, ts))) - 62)
        return b["toit"]

    def calme(self):
        m = self.vis["menton"]
        # Il marche, téléphone à la main : on se cale sur ses passages les plus bas, les mots ne touchent jamais sa bouche.
        self.menton = float(np.percentile(m, 70 if np.percentile(m, 90) - np.percentile(m, 10) < 110 else 90))
        self.crane = float(np.median(self.vis["haut"]))
        self.p, large_ = [], True
        for i, b in enumerate(self.blocs):
            zone = b["scene"]["zone"] if b["scene"] else "torse"
            ecran = zone in CADRES
            der = self.p[-1] if self.p else None
            change = der is None or ecran != der["ecran"] or ecran and b["scene"] is not der["scene"]
            # Un nouveau plan : à son signal (« !+ », serré sur une phrase forte), ou à une nouvelle idée après 7 secondes. Une coupe nette, jamais un glissé.
            if not change and not ecran:
                change = b["serre"] or der["serre"] and b["coupe"] or b["coupe"] and b["a"] - der["a"] > 7
            if change:
                large_ = not large_ if not b["serre"] else large_
                self.p.append({"a": 0. if i == 0 else b["a"] - .04, "zone": zone if ecran else "torse", "scene": b["scene"], "ecran": ecran, "serre": b["serre"], "z": 1., "franc": True, "eclat": False, "y": self.crane})
                if ecran:
                    self.p[-1]["dy"] = borne((b["scene"].get("cible") or CIBLE[zone]) - self.crane, 0, 900)

    # La caméra des autres styles : un cadre par passage, qui avance à peine. Elle change franchement sur une nouvelle idée, glisse sinon.
    def plans(self):
        if self.epure:
            return self.calme()
        self.p, z, fort = [], 1., False
        for i, b in enumerate(self.blocs):
            zone = b["scene"]["zone"] if b["scene"] else "torse" if self.chic or self.duo else "bloc"
            # Écran coupé, tableau : on y entre et on en sort d'une coupe franche.
            franc = i == 0 or b["coupe"] or zone != self.p[-1]["zone"] and bool({zone, self.p[-1]["zone"]} & CADRES)
            if franc and i:
                fort = not fort
            z = (1.06 if self.epure else 1.09) if fort and zone in ("bloc", "torse") else 1.
            if i == 0 or franc or zone != self.p[-1]["zone"]:
                self.p.append({"a": 0. if i == 0 else b["a"] - .04, "zone": zone, "cible": b["scene"] and b["scene"].get("cible"), "z": z, "franc": franc, "eclat": b["coupe"] and i > 0 and not self.epure})
        for i, p in enumerate(self.p):
            fin = self.p[i + 1]["a"] if i + 1 < len(self.p) else self.d
            k = range(int(p["a"] * 2), max(int(p["a"] * 2) + 1, int(fin * 2) + 1))
            hs = [self.vis["haut"][min(q, len(self.vis["haut"]) - 1)] for q in k]
            p["y"] = float(np.percentile(hs, 25))
            # Jamais plus de 380 px de mur ajouté, jamais de vide sous la personne.
            p["dy"] = borne((p["cible"] or CIBLE[p["zone"]]) - p["y"] * p["z"], H - H * p["z"], 900 if p["zone"] in CADRES else 380 if p["y"] > 60 else 0)

    def cadre(self, t):
        i = max(j for j, p in enumerate(self.p) if t >= p["a"] or j == 0)
        p, u = self.p[i], t - self.p[i]["a"]
        if self.epure:
            fin = self.p[i + 1]["a"] if i + 1 < len(self.p) else self.d
            if p["ecran"]:
                k = p["scene"]["glisse"](t) if p["scene"] and p["scene"].get("coupe2") else 1.  # écran coupé : il glisse sous la page, il ne saute pas
                return p["z"], p["dy"] * k - (p["z"] - 1) * self.crane, 0.
            return 1., 0., 0.
        z, dy = p["z"], p["dy"]
        if i and not p["franc"]:
            k = vite(u / .45)
            z, dy = self.p[i - 1]["z"] + (z - self.p[i - 1]["z"]) * k, self.p[i - 1]["dy"] + (dy - self.p[i - 1]["dy"]) * k
        k = 1 + .006 * min(6, u)
        return z * k, dy - (k - 1) * 700 + self.elan(t), np.exp(-u * 9) if p["eclat"] else 0.

    def elan(self, t):
        """Il démarre souvent penché vers la caméra : on descend le cadre la 1re seconde, sinon sa tête cache le titre sur la 1re image."""
        if t > 1.5:
            return 0.
        q = self.vis["depart"]
        q = np.convolve(np.pad(q, 1, "edge"), [.25, .5, .25], "valid")
        h = np.interp(max(0, t) * 10, range(len(q)), q)
        return borne((self.p[0]["y"] - h) * self.p[0]["z"], 0, 320) * (1 - doux(t - .5))

    def geo(self, t):
        """Sommet du crâne et menton à l'écran."""
        z, dy, _ = self.cadre(t)
        if self.epure:
            return self.crane * z + dy, self.menton * z + dy
        i = max(j for j, p in enumerate(self.p) if t >= p["a"] or j == 0)
        q = min(max(0, t * 2), len(self.vis["menton"]) - 1)
        m = np.interp(q, range(len(self.vis["menton"])), self.vis["menton"])
        # Une main devant le visage trompe la mesure : le menton ne s'éloigne jamais beaucoup de sa place.
        q = float(np.median(self.vis["menton"]))
        return self.p[i]["y"] * z + dy - self.elan(t), borne(float(m), q - 80, q + 100) * z + dy

    def poser(self):
        """Les sous-titres : le bloc empilé derrière la tête, ou une petite ligne sur la poitrine quand un format parle."""
        self.sons = []
        self.leg_ou = self.regl["legende"] in LEGENDES
        self.fin_titre = 0.
        if self.titre:
            m = [v for b in self.blocs for p in b["parts"] for g in p for v in zip(g["mots"], g["t"])]
            fin = nu(self.regl["jusque"])
            self.fin_titre = next((v[1] for x, v in m if fin and nu(x) == fin), 5.)
        self.leg = Legendes(self, self.regl["legende"]) if self.regl["legende"] in LEGENDES else None
        _mode["vif"] = bool(self.leg)
        self.sons += self.leg.sons if self.leg else []
        self.duo = self.duo and not self.leg
        for i, b in enumerate(self.blocs):
            s = b["scene"]
            b["sens"] = 1 if i % 2 else -1
            if s:
                if s.get("sans"):
                    b["petits"] = []
                    continue
                w = [(m, *v, st) for p in b["parts"] for g in p for m, v, st in zip(g["mots"], g["t"], g["marques"])]
                b["petits"], q = [], []
                if s.get("legende"):
                    # 1 à 3 mots à la fois.
                    for m in w:
                        if q and (s["legende"][0] in ("mot", "seul") or len(q) == 3 or len(" ".join(x[0] for x in q)) + len(m[0]) > (15 if s["legende"][0] == "mono" else 24) or q[-1][0][-1] in ".?!,"):
                            b["petits"].append(q)
                            q = []
                        q.append(m)
                    b["petits"].append(q)
                    continue
                if self.epure:
                    # Des lignes de même longueur : jamais un mot seul à la fin.
                    tout = " ".join(x[0] for x in w)
                    n = -(-len(tout) // 23)
                    for m in w:
                        fait = len(" ".join(x[0] for x in sum(b["petits"], []) + q))
                        if q and len(b["petits"]) < n - 1 and fait + len(m[0]) / 2 > len(tout) * (len(b["petits"]) + 1) / n:
                            b["petits"].append(q)
                            q = []
                        q.append(m)
                    b["petits"].append(q)
                    continue
                for m in w:
                    if q and (len(q) == (5 if self.chic else 3) or len(" ".join(x[0] for x in q)) + len(m[0]) > (22 if self.chic else 17)):
                        b["petits"].append(q)
                        q = []
                    q.append(m)
                b["petits"].append(q)
                continue
            if self.duo:
                self.composer_duo(b)
                continue
            if self.chic:
                self.composer(b)
                if b["coupe"] and i and not self.epure:
                    self.sons.append((b["a"], "souffle", .45))
                continue
            for j, p in enumerate(b["parts"][:2]):
                y = 0.
                for g in p:
                    nom, px, maxi, h = STYLE[g["st"]]
                    x = " ".join(g["mots"]).strip(" .,;:")
                    px = tenir(x, nom, px * (.62 if j and px > 200 else 1), maxi)
                    g.update(x=x, nom=nom, px=px, y=y, h=h, a=g["t"][0][0] - .07)
                    y += px * h
                der = p[-1]
                b["bas" if j else "haut"] = der["y"] + der["px"] * .8
                if der["st"] in "#*" and (i % 2 == 0 or b["coupe"]):
                    self.sons.append((der["a"] + .05, "volet" if j else "pose", .6))
            if b["coupe"] and i:
                self.sons.append((b["a"], "souffle", .55))
        if self.leg:
            # Les motions d'abord, puis les mots forts là où il reste de la place : 1 bruitage toutes les 1,2 à 2 secondes, pas une mitraillette.
            pris, forts = [q for s in self.scenes for q in s["sons"]], self.sons
            self.sons = []
            for q in sorted(forts, key=lambda q: (-q[2], q[0])):
                if all(abs(q[0] - w[0]) > .55 for w in pris) and all(abs(q[0] - w[0]) > 1.7 for w in self.sons):
                    self.sons.append(q)
        for s in self.scenes:
            self.sons += s["sons"]
        # Peu de bruitages : les plus marquants d'abord, 1 toutes les 1,6 s au plus.
        rang = {"choc": 0, "tinte": 0, "bouton": 1, "papier": 1, "punaise": 1, "casse": 0, "souffle": 2, "volet": 3, "touche": 2, "clic": 4, "pose": 5, "bascule": 0, "imprime": 1, "remplit": 1, "glisse": 1, "clavier": 1, "envoi": 1, "verre": 3, "mine": 3, "photo": 2, "monte": 1, "inverse": 1, "pop": 2, "etincelle": 0, "monnaie": 1, "tic": 4, "feutre": 1, "tension": 0, "relief": 0}
        g = []
        for q in sorted(self.sons, key=lambda q: (rang[q[1]], q[0])):
            if 0 <= q[0] < self.d - .1 and all(abs(q[0] - x[0]) > (.42 if self.leg else .8 if self.epure else 1.6) for x in g):
                g.append((round(float(q[0]), 3), q[1], q[2]))
        self.sons = sorted(g)

    def composer_duo(self, b):
        """`legende: duo` : une petite ligne blanche en capitales, puis LE mot en grande italique colorée. 5 mots au plus par page."""
        w = []
        for g in (g for p in b["parts"] for g in p):
            if g["st"] == "*":  # le groupe marqué reste entier : « avec moi »
                w.append((" ".join(g["mots"]).strip(".,;:"), g["t"][0][0], "*"))
            else:
                w += [(m.strip(".,;:"), v[0], g["st"]) for m, v in zip(g["mots"], g["t"])]
        pages, q = [], []
        for i, m in enumerate(w):
            q.append(m)
            if m[2] == "*" or len(q) >= 5 or (len(q) >= 3 and F.nu(m[0]) not in F.VIDES and len(w) - i - 1 != 1 and not (i + 1 < len(w) and w[i + 1][2] == "*")) or i == len(w) - 1:
                pages.append(q)
                q = []
        if len(pages) > 1 and len(pages[-1]) == 1 and len(pages[-2]) < 5 and pages[-2][-1][2] != "*":
            pages[-2] += pages.pop()
        b["duo"] = []
        for q in pages:
            haut, bas = [x[0].upper() for x in q[:-1]], q[-1]
            pt = tenir(" ".join(haut), "capfin", 56, 800) if haut else 0
            l, X = [], 540 - large(" ".join(haut), "capfin", pt) / 2 if haut else 0
            for i, x in enumerate(haut):
                l.append((x, X + large(" ".join(haut[: i + 1]), "capfin", pt) - large(x, "capfin", pt), 0, pt, "capfin", BLANC, q[i][1]))
            pg = tenir(bas[0], "serif", 150, 860)
            l.append((bas[0], 540 - large(bas[0], "serif", pg) / 2, pg * .82, pg, "serif", self.acc, bas[1]))
            b["duo"].append(l)

    def pose_duo(self, c, t, b):
        for i, l in enumerate(b["duo"]):
            a = l[0][-1] - .06
            z = b["duo"][i + 1][0][-1] - .06 if i + 1 < len(b["duo"]) else b["z"]
            if a <= t < z:
                Y = min(self.geo(t)[1] + 150 + 75 * self.encre, 1400)  # sous le col, quand il est filmé de près
                for m, x, y, px, nom, coul, q in l:
                    sortir_du_flou(c, m, x, Y + y, px, nom, t - q + .06, borne((t - z + .1) / .1), coul, ombre=.65)

    def composer(self, b):
        """Style chic : petites et grandes lignes empilées sur la poitrine, chaque mot à sa place et à son instant."""
        b["places"], y = [], 0.
        for g in (g for p in b["parts"] for g in p):
            nom, px, maxi, h = (EPURE if self.epure else CHIC)[g["st"]]
            x = [m.strip(".,;:") for m in g["mots"]]
            px = tenir(" ".join(x), nom, px, maxi)
            y += px * h
            X = 540 - large(" ".join(x), nom, px) / 2
            for i, (m, v) in enumerate(zip(x, g["t"])):
                b["places"].append((m, X + large(" ".join(x[: i + 1]), nom, px) - large(m, nom, px), y, px, nom, v[0]))
        b["haut"] = y

    def pose_chic(self, c, t, b):
        # Jamais sur la bouche ni sous les boutons d'Instagram : un bloc trop haut rétrécit pour tenir entre les 2.
        if "k" not in b:
            d = b["places"][0][5]
            bas = max(self.geo(d + (b["z"] - d) * i / 6)[1] for i in range(7)) + 50
            b["k"] = max(.62, min(1, (1560 - bas) / b["haut"]))
        f, Y = borne((t - b["z"] + .16) / .16), min(self.geo(t)[1] + 105, 1560 - b["haut"] * b["k"])
        if self.ciel:
            b["k"] = min(1, (self.toit(t) - 210) / b["haut"])
            Y = self.toit(t) - b["haut"] * b["k"]
        c.save()
        c.translate(540, Y if self.ciel else max(Y, self.geo(t)[1] + 50))
        c.scale(b["k"], b["k"])
        c.translate(-540, 0)
        for m, x, y, px, nom, a in b["places"]:
            if self.allume:
                u = t - b["places"][0][5] + .06
                ecrire(c, m, x, y, px, nom, BLANC, borne(u * 8) * (1 - f) * (.3 + .7 * borne((t - a + .06) / .12)), "g", ombre=.5)
                continue
            sortir_du_flou(c, m, x, y, px, nom, t - a + .06, f)
        c.restore()

    def bloc(self, c, t, b, j):
        if j >= len(b["parts"]):
            return
        p = b["parts"][j]
        if t < p[0]["a"] or t >= b["z"]:
            return
        s = borne((t - b["z"] + .13) / .13)
        s *= s
        haut, menton = self.geo(t)
        if j:
            Y = min(menton + 110, 1530 - b["bas"])
        else:
            # Un mot large passe derrière les cheveux. Un mot court y disparaîtrait : il se pose au-dessus.
            passe = borne((large(p[-1]["x"], p[-1]["nom"], p[-1]["px"]) - 560) / 260)
            Y = max(175, haut + min(92, p[-1]["px"] * .33) * passe - 14 * (1 - passe) - b["haut"])
        for i, g in enumerate(sorted(p, key=lambda g: g["st"] != "*")):
            i = p.index(g)
            u = (t - g["a"]) / .36
            if u <= 0:
                continue
            e, dv = vite(u), vite(u + .07) - vite(u)
            cote = j == 1 and g["st"] != "*"
            d = 900 if cote else max(150, g["px"] * .8)
            pousse = 0 if j else sum((1 - vite((t - q["a"]) / .5)) * q["px"] * q["h"] * .42 for q in p[i + 1:])
            fl = dv * d * .45
            fx, fy = (fl if cote else 0) + (s * 55 if s < 1 else 0), 0 if cote else fl
            ecrire(c, g["x"], 540 + ((e - 1) * d * b["sens"] if cote else 0) + s * 1250 * b["sens"], Y + g["y"] + g["px"] * .74 + pousse + (0 if cote else (1 - e) * d), g["px"], g["nom"], self.acc if g["st"] == "*" else BLANC, borne(u * 3.2) * (1 - s * .6), flou=(fx, fy))

    def etiquette(self, c, x, y, r=0):
        """Des mots noirs sur une petite étiquette blanche."""
        x, nom = x.strip(".,;:"), "gras" if r else "leger"
        w = large(x, nom, 54) + (52 if r else 26)
        boite(c, 540 - w / 2, y - 52, w, 74, 16 if r else 3, BLANC, 1, .25)
        ecrire(c, x, 540, y, 54, nom, NOIR, ombre=0)

    def en_boite(self, c, t, b):
        """`legende: boite` : 1 à 3 mots à la fois, net, sans mouvement."""
        if "boites" not in b:
            w, b["boites"], q = [(m, v[0]) for p in b["parts"] for g in p for m, v in zip(g["mots"], g["t"])], [], []
            for m in w:
                if q and (len(q) == 3 or sum(len(x[0]) + 1 for x in q) + len(m[0]) > 18 or q[-1][0][-1] in ".?!,"):
                    b["boites"].append(q)
                    q = []
                q.append(m)
            b["boites"].append(q)
        q = [x for x in b["boites"] if x and x[0][1] - .04 <= t]
        if q and t < b["z"] - .04:
            self.etiquette(c, " ".join(m for m, _ in q[-1]), min(self.geo(t)[1] + 130, 1500))

    def petit(self, c, t, b):
        for i, q in enumerate(b["petits"]):
            fin = b["petits"][i + 1][0][1] if i + 1 < len(b["petits"]) else b["z"]
            if not q[0][1] - .04 <= t < fin - .04:
                continue
            u = t - q[0][1] + .04
            if b["scene"].get("legende"):
                nom, y, fond = b["scene"]["legende"]
                if nom == "mot":
                    self.etiquette(c, " ".join(m for m, *_ in q), y, 1)
                    continue
                if nom == "titre":
                    ecrire(c, " ".join(m for m, *_ in q).strip(",;:"), 44, y, 62, "titre", NOIR, borne(u * 20), "g", ombre=0)
                    continue
                if nom == "seul":  # 1 mot à la fois, grand, sur sa poitrine
                    m, st = q[0][0].strip(".,;:"), q[0][3]
                    y = min(self.geo(t)[1] + 190, y)
                    ecrire(c, m, 540, y, tenir(m, "titre", 104, 860) * (.9 + .1 * vite(u / .12)), "titre", self.acc if st in "#*" else BLANC, borne(u * 20), ombre=.7)
                    continue
                if nom == "gris":  # italique noire, écrite à la machine, sur la page de studio
                    x = " ".join(m for m, *_ in q).strip(",;:")
                    ecrire(c, x, 540, y, tenir(x, "chicit", 84, 900), "chicit", NOIR, ombre=0, n=max(1, (u + .03) * 42))
                    continue
                x = " ".join(m for m, *_ in q).strip(",;:")
                x, px = (x.upper(), 46) if nom == "mono" else (x, 58)
                if fond:
                    w = large(x, nom, px) + 36
                    boite(c, 540 - w / 2, y - px * .92, w, px * 1.3, 4, "#0B0A0D", .86)
                ecrire(c, x, 540, y, px, nom, NOIR if nom == "livre" else BLANC, borne(u * 20), ombre=0 if nom == "livre" else .8)
                continue
            y = self.toit(t) if self.ciel else b["scene"].get("texte") or min(self.geo(t)[1] + 100, 1500)
            l = [(m.strip(".,;:"), st) for m, _, _, st in q]
            px, nom = (60 if self.epure else 70, "leger") if self.chic else (66, "gras")
            esp = px * .24
            x = 540 - (sum(large(m, nom, px) for m, _ in l) + esp * (len(l) - 1)) / 2
            for (m, st), (_, a, _, _) in zip(l, q):
                v = vite((t - a + .06) / .18)
                ecrire(c, m, x, y + (1 - v) * 14 * (not self.allume), px, nom, self.acc if st in "#*" and v > .3 and not self.chic else BLANC, borne(u * 14) * (.25 + .75 * v), "g", ombre=.6)
                x += large(m, nom, px) + esp

    def titre_haut(self, c, t):
        """L'étiquette du sujet, tant que le premier passage dure."""
        z = min([s["a"] for s in self.scenes] + [4.2])
        if self.leg:
            return self.boite_accroche(c, t)
        if not self.titre or t > z or z < 1:
            return
        f = borne((t - z + .15) / .15)
        if "*" in self.titre:
            # « Tu perds *5 semaines par an » : 1 seule boîte, les mots forts en capitales, sous les sous-titres.
            x = " ".join(m[1:].upper() if m[0] == "*" else m for m in self.titre.split())
            l = couper(x, "cap", 60, 760)
            px = min(tenir(q, "cap", 60, 760) for q in l)
            w, h = max(large(q, "cap", px) for q in l) + 64, len(l) * px * 1.16 + 46
            y = min(self.geo(t)[1] + 330, 1600 - h) + f * 60
            boite(c, 540 - w / 2, y, w, h, 18, BLANC, 1 - f, .3)
            for i, q in enumerate(l):
                ecrire(c, q, 540, y + 23 + px * (.86 + i * 1.16), px, "cap", NOIR, 1 - f, ombre=0)
            return
        l = couper(self.titre, "gras", 58, 800)
        for i, x in enumerate(l):
            w, y = large(x, "gras", 58) + 48, min(self.geo(t)[1] + 330, 1540 - 80 * len(l)) + i * 78
            boite(c, 540 - w / 2, y - 58 + f * 60, w, 84, 14, BLANC, 1 - f)
            ecrire(c, x, 540, y + f * 60, 58, "gras", NOIR, 1 - f, ombre=0)

    def boite_accroche(self, c, t):
        """La boîte blanche de Marvin Ndiaye : au-dessus de sa tête, là dès la 1re image, le temps de l'accroche."""
        z = self.fin_titre
        if not self.titre or t > z:
            return
        l = [" ".join(m[1:].upper() if m[0] == "*" else m for m in q.split()) for q in self.titre.split(" / ")]
        px = min(tenir(q, "titre", 62, 820) for q in l)
        w, h = max(large(q, "titre", px) for q in l) + 60, len(l) * px * 1.2 + 40
        if "haut_titre" not in self.__dict__:
            v = self.vis["haut"]
            self.haut_titre = min(np.interp(q * 2, range(len(v)), v) for q in np.arange(0, z + .25, .25))
        y = max(120, self.haut_titre - 50 - h)
        s = 1 + .16 * pose(t + .02) - .25 * borne((t - z + .14) / .14)
        a = 1 - borne((t - z + .14) / .14)
        c.save()
        c.translate(540, y + h / 2)
        c.scale(s, s)
        boite(c, -w / 2, -h / 2, w, h, 16, BLANC, a, .35)
        # Le mot fort prend un coup de surligneur dans la 1re demi-seconde : l'accroche bouge toute seule.
        z = vite((t - .22) / .32)
        # Plusieurs mots forts qui se suivent (« *prise *de *tête ») prennent le même trait.
        fort = next(((i, q, " ".join(k[1:] for k in g.group().split()).upper()) for i, (q, o) in enumerate(zip(l, self.titre.split(" / "))) for g in [re.search(r"\*\S+(?: \*\S+)*", o)] if g), None)
        if fort and z > 0:
            i, q, m = fort
            x0 = large(q[: q.index(m)], "titre", px) - large(q, "titre", px) / 2
            yb = -h / 2 + 20 + px * (.9 + i * 1.2)
            boite(c, x0 - 8, yb - px * .34, (large(m, "titre", px) + 16) * z, px * .44, 6, self.acc, a)
        for i, q in enumerate(l):
            ecrire(c, q, 0, -h / 2 + 20 + px * (.9 + i * 1.2), px, "titre", NOIR, a, ombre=0)
        c.restore()

    def ombrer(self, c, dessine, zone, coul):
        """Le dessin et son ombre, une large et une serrée. L'ombre se calcule au quart de la taille : 20 ms au lieu de 600 avec le filtre de Skia, et l'œil n'y voit rien (31/12/2026)."""
        if "calque" not in self.__dict__:
            self.calque, self.petit_ = skia.Surface(W, H), skia.Surface(W // 4, H // 4)
        k = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)
        with self.calque as q:
            q.save()
            q.clear(0)
            q.setMatrix(c.getTotalMatrix())
            q.clipRect(zone)
            dessine(q)
            q.restore()
        im = self.calque.makeImageSnapshot()
        with self.petit_ as q:
            q.clear(0)
            q.drawImageRect(im, skia.Rect.MakeWH(W // 4, H // 4), k)
        a = self.petit_.makeImageSnapshot().toarray()[..., 3]
        q = teinte(coul)
        a = cv2.max(cv2.convertScaleAbs(cv2.GaussianBlur(a, (0, 0), 3.5), alpha=190 / 255), cv2.convertScaleAbs(cv2.GaussianBlur(a, (0, 0), .8), alpha=200 / 255))
        o = np.dstack([cv2.convertScaleAbs(a, alpha=v / 255) for v in (q & 255, q >> 8 & 255, q >> 16 & 255)] + [a])
        c.save()
        c.resetMatrix()
        c.drawImageRect(skia.Image.fromarray(np.ascontiguousarray(o), skia.kBGRA_8888_ColorType), skia.Rect.MakeXYWH(0, 3, W, H), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kNone))
        c.drawImage(im, 0, 0)
        c.restore()

    def derriere_lui(self, s):
        """Le détourage ne sert que si quelque chose passe vraiment derrière lui."""
        return bool(s and s.get("derriere") and not self.sur_buste(s) and not s.get("plein"))

    def vignette(self, c, im, s, t):
        """Il se réduit en une petite carte dans un coin, comme si la page l'avait poussé."""
        X, Y, l, h = s["vignette"]
        k = vite((t - s["a"]) / .45)
        i = min(int(max(0, t) * 2), len(self.vis["haut"]) - 1)
        ha, me = self.vis["haut"][i], self.vis["menton"][i]
        c0 = (me - ha) * 1.55  # de quoi voir la tête et le col
        sx, sy, sl, sh = 540 - c0 / 2, max(0, ha - c0 * .16), c0, c0 * h / l
        src = [a + (b - a) * k for a, b in zip((0, 0, W, H), (sx, sy, sl, sh))]
        x, y, w, v = [a + (b - a) * k for a, b in zip((0, 0, W, H), (X, Y, l, h))]
        g = skia.Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGR2BGRA), skia.kBGRA_8888_ColorType)
        r = 38 * k
        boite(c, x, y, w, v, r, NOIR, 1, .25)
        c.save()
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, v), r, r), True)
        c.drawImageRect(g, skia.Rect.MakeXYWH(*src), skia.Rect.MakeXYWH(x, y, w, v), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        c.restore()

    def image(self, im, al, t):
        z, dy, ecl = self.cadre(t)
        s = next((s for s in self.scenes if s["a"] - .02 <= t < s["z"]), None)
        a = cv2.resize(al, (W, H), interpolation=cv2.INTER_LINEAR) if al is not None else None
        M = np.float32([[z, 0, 540 * (1 - z)], [0, z, dy]])
        # Emmanuel, 30/12/2026 : « ton job c'est pas l'image de base ». En épuré, son image passe telle quelle, au pixel près.
        if z == 1 and round(dy) >= 0:  # il glisse seulement vers le bas : on déplace ses pixels tels quels, sans les recalculer (et 40 ms de gagnées par image)
            f, n = im, round(dy)
            if n:
                f = np.empty_like(im)
                f[n:], f[:n] = im[: H - n], im[0]
        else:
            f = cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_CUBIC if self.epure else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if a is not None:
            a = cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_LINEAR)
        if dy > 1:
            # Le mur continue au-dessus : ses lignes en miroir, 1 seule fois si possible : plusieurs reflets font un kaléidoscope. On s'arrête juste avant les cheveux. Ni flou ni étirement, un mur peint le montrerait.
            n = min(int(dy) + 1, H // 2)
            src = max(8, int(min(self.vis["haut"] + self.vis["depart"]) * z * .93) - 8)
            p = np.arange(n) % (2 * src)
            f[: n] = f[n + np.minimum(p, 2 * src - 1 - p)][::-1]
        if a is not None:
            a = cv2.min(cv2.max(cv2.addWeighted(a, 1 / .88, a, 0, -.06 / .88), 0), 1)
        if self.epure:
            fond = f.copy()
            # Une main rapide devant le torse troue le détourage : au milieu du buste, c'est toujours lui.
            y = int(self.geo(t)[1]) + 130
            if a is not None and y < H:
                a[y:] = np.maximum(a[y:], boucher(a[y:]))
                a[y:, 330:750] = np.maximum(a[y:, 330:750], np.clip(np.arange(H - y) / 60, 0, 1)[:, None].astype(np.float32))
        elif self.mur:
            q = teinte(self.mur)
            fond = cv2.multiply(cv2.convertScaleAbs(f, alpha=1.35), (q & 255, q >> 8 & 255, q >> 16 & 255, 0), scale=1 / 255)
        else:
            fond = cv2.convertScaleAbs(f, alpha=.8)
        fl = 0.
        if s and s.get("flou"):
            fl = vite((t - s["a"]) / .25) * (1 - borne((t - s["z"] + .2) / .2))
        k4 = cv2.cvtColor(fond, cv2.COLOR_BGR2BGRA)
        surf = skia.Surface(k4, colorType=skia.kBGRA_8888_ColorType)
        with surf as c:
            for b in self.blocs:
                if not b["scene"] and not self.chic and not self.boite and not self.duo and b["a"] - .2 < t < b["z"]:
                    self.bloc(c, t, b, 0)
            if s and s.get("derriere") and not self.sur_buste(s):
                s["derriere"](c, t)
            # La personne revient par-dessus. Dans le tableau, elle tient dans sa carte et seule la tête dépasse en haut.
            c.save()
            if s and s.get("carte"):
                x, y, l, h, r = s["carte"]
                c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, l, h), r, r), True)
            elif s and s["zone"] == "fenetre":
                c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(CARTE[0], 0, CARTE[0] + CARTE[2], CARTE[1] + CARTE[3]), 34, 34), True)
            if s and s.get("silhouette") and s["a"] > .5 and t - s["a"] < .3:
                # Il arrive en silhouette dans la couleur du reel, puis ses vraies couleurs reviennent.
                q, k = teinte(self.acc), (1 - (t - s["a"]) / .3) ** 2
                f = cv2.addWeighted(f, 1 - k, np.full_like(f, (q & 255, q >> 8 & 255, q >> 16 & 255)), k, 0)
            if a is not None and (not self.epure or self.derriere_lui(s)):
                c.drawImage(skia.Image.fromarray(cv2.merge([f, cv2.convertScaleAbs(a, alpha=255)]), skia.kBGRA_8888_ColorType, copy=False), 0, 0)
            c.restore()
        k3 = k4
        if fl > 0:
            q = cv2.GaussianBlur(cv2.resize(k3, (270, 480), interpolation=cv2.INTER_AREA), (0, 0), .5 + 2.5 * fl)
            k3 = cv2.addWeighted(k3, 1 - borne(fl * 1.6), cv2.resize(q, (W, H)), .82 * borne(fl * 1.6), 0)
        if ecl > .03:
            k3 = cv2.convertScaleAbs(k3, alpha=1 + .5 * ecl)
        if k3 is not k4:
            k4[:] = k3
        surf.notifyContentWillChange(skia.Surface.ContentChangeMode.kRetain_ContentChangeMode)
        with surf as c:
            sombre = not self.epure and not (s and (s.get("plein") or s["zone"] in ("fenetre", "carte")))
            if sombre and not (s and s.get("clair")):
                c.drawRect(skia.Rect.MakeXYWH(0, 1050, W, H - 1050), OMBRE)
            if sombre and (self.chic or self.haut_clair) and not (s and s.get("clair")):
                # Seul ce qui est sous le menton s'assombrit, jamais le visage.
                c.save()
                c.translate(0, self.geo(t)[1] - 30)
                c.drawRect(skia.Rect.MakeWH(W, H), NUIT if self.chic else SOIR)
                c.restore()
            if self.sur_buste(s) and s.get("derriere"):
                # Le dessin porte sa propre ombre, l'image dessous n'est pas touchée.
                haut, bas = (0, self.toit(t)) if self.ciel else (self.geo(t)[1] + 20, 1760)
                c.save()
                if self.perche(s):
                    # Filmé de près, le buste n'a de place que pour les mots : le dessin se pose au-dessus de sa tête, à la taille du vide.
                    haut, bas = 0, H
                    y, k = self.perche(s)
                    c.translate(540, y)
                    c.scale(k, k)
                    c.translate(-540, -(self.appui(t, s)[0] - 270))
                c.clipRect(skia.Rect.MakeLTRB(0, haut, W, bas))
                if s.get("ombre", 1):
                    self.ombrer(c, lambda q: s["derriere"](q, t), skia.Rect.MakeLTRB(0, haut, W, bas), "#FFFFFF" if self.encre else "#05070C")
                else:
                    s["derriere"](c, t)
                c.restore()
            if not (s and (s["nom"] == "plein" or s.get("plein") or s["zone"] in CADRES)):
                self.titre_haut(c, t)
            if s and s.get("plein"):
                # Il disparaît : la scène d'abord, les mots dessus.
                s["devant"](c, t)
                if s.get("vignette"):
                    self.vignette(c, im, s, t)
            elif not (s and (s["zone"] in CADRES or s["zone"] == "haut")):
                self.rappel(c, t)
            if self.leg:
                self.leg.dessiner(c, t)
            for b in self.blocs:
                if self.leg and not (b["scene"] and b["scene"].get("legende")):
                    continue
                if b["a"] - .2 < t < b["z"] and (not (s and s.get("legende")) or b["scene"] is s):
                    self.en_boite(c, t, b) if self.boite and not (b["scene"] and (b["scene"].get("legende") or b["scene"].get("sans"))) else self.petit(c, t, b) if b["scene"] else self.pose_duo(c, t, b) if self.duo else self.pose_chic(c, t, b) if self.chic else self.bloc(c, t, b, 1)
            if s and s.get("devant") and not s.get("plein"):
                s["devant"](c, t)
        return k4


# La lumière tombe derrière la tête, les bords s'éteignent.
def boucher(a):
    """Les trous dans son maillot (chiffres blancs devant un mur clair) : tout ce que sa silhouette entoure est à lui."""
    p = cv2.resize(a, (W // 4, a.shape[0] // 4), interpolation=cv2.INTER_AREA)
    m = cv2.copyMakeBorder((p > .35).astype(np.uint8), 0, 14, 14, 14, cv2.BORDER_CONSTANT)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    m[-14:, 50 + 14:W // 4 - 50 + 14] = 1  # le bas de l'image ferme la silhouette
    plein = np.zeros_like(m)
    cv2.drawContours(plein, cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], -1, 1, -1)
    q = cv2.erode(plein, np.ones((5, 5), np.uint8))[:-14, 14:-14].astype(np.float32)
    q[:, :40] = q[:, -40:] = 0
    q *= np.clip(np.arange(len(q)) / 15, 0, 1)[:, None].astype(np.float32)
    return cv2.resize(cv2.GaussianBlur(q, (0, 0), 1.6), (W, a.shape[0]), interpolation=cv2.INTER_LINEAR)


OMBRE = skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 1050), skia.Point(0, 1750)], [skia.Color(10, 4, 8, 0), skia.Color(10, 4, 8, 107)]))

NUIT = skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, 330)], [skia.Color(8, 8, 12, 0), skia.Color(8, 8, 12, 92)]))
SOIR = skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, 330)], [skia.Color(8, 8, 12, 0), skia.Color(8, 8, 12, 96)]))


def morceau(arg):
    v, i, de, n = arg
    cv2.setNumThreads(1)
    r, d, av = Reel(v), Detoure(1), min(de, CHAUFFE)
    sortie = chemins(v)["tmp"] / f"{i:03d}.mp4"
    e = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-threads", "1", "-preset", "veryfast", "-crf", "19", "-maxrate", "14M", "-bufsize", "20M", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", str(sortie)], stdin=subprocess.PIPE)
    dern, k = None, 0
    avant = attente = None
    sans = r.epure and not any(r.derriere_lui(s) and s["a"] - .1 < (de + n) / FPS and s["z"] + .1 > de / FPS for s in r.scenes)
    flux = enumerate(lire_images(v, (de - av) / FPS, n + av, net=not r.epure))

    def sortir(k, im, al):
        nonlocal dern
        if k >= av:
            dern = r.image(im, al, (de + k - av) / FPS)
            e.stdin.write(dern.data)
    # Une image sur 2 passe dans le modèle, celle du milieu prend la moyenne de ses voisines : 2 fois plus vite, rien ne se voit.
    utile = [(s["a"] - 1.1, s["z"] + .1) for s in r.scenes if r.derriere_lui(s)]
    for k, im in flux:
        if sans or r.epure and not any(x < (de + k - av) / FPS < y for x, y in utile):  # rien ne passe derrière lui : pas de détourage
            if attente is not None:
                sortir(k - 1, attente, None)
                attente = None
            sortir(k, im, None)
            continue
        if k % 2:
            attente = im
            continue
        al = d(im)
        avant = al if avant is None else avant
        if attente is not None:
            sortir(k - 1, attente, cv2.addWeighted(avant, .5, al, .5, 0))
        sortir(k, im, al)
        avant, attente = al, None
    if attente is not None:
        sortir(k, attente, avant)
    for _ in range(n + av - k - 1):  # une dernière image manquante se répète, la durée reste celle du rush
        e.stdin.write(dern.tobytes())
    e.stdin.close()
    if e.wait():
        raise RuntimeError("encodage")
    return str(sortie)


def rendre(v):
    cv2.setNumThreads(1)  # OpenCV ouvre des fils dans le parent, et les processus lancés ensuite restaient bloqués au 2e ou 3e reel (31/12/2026)
    t0, c = time.time(), chemins(v)
    r = Reel(v)
    N = round(r.d * FPS)
    # Répétition à vide, quelques secondes : un nom d'image faux se voit ici, pas après 5 minutes de rendu.
    vide = skia.Surface(W, H).getCanvas()
    for s in r.scenes:
        for q in ("derriere", "devant"):
            for u in np.arange(s["a"], s["z"], .5) if callable(s.get(q)) else ():
                s[q](vide, float(u))
    c["tmp"].mkdir(exist_ok=True)
    k = os.cpu_count() or 4
    pas = [round(N * i / k) for i in range(k + 1)]
    with ProcessPoolExecutor(k) as e:
        l = list(e.map(morceau, [(v, i, pas[i], pas[i + 1] - pas[i]) for i in range(k)]))
    (c["tmp"] / "l.txt").write_text("".join(f"file '{pathlib.Path(x).resolve()}'\n" for x in l))
    img = c["tmp"] / "image.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(c["tmp"] / "l.txt"), "-i", str(v), "-map", "0:v", "-map", "1:a", "-c", "copy", str(img)], check=True)
    import bande_son
    bande_son.poser(str(v), r.sons, r.mots, r.regl, str(c["monte"]), str(img))
    # Contrôle : autant d'images que prévu, son de la même durée que le rush.
    q = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,nb_frames,duration", "-of", "json", str(c["monte"])], capture_output=True, text=True).stdout)["streams"]
    im = next(x for x in q if x["codec_type"] == "video")
    assert abs(int(im["nb_frames"]) - N) <= 1, f"{im['nb_frames']} images au lieu de {N}"
    for x in c["tmp"].iterdir():
        x.unlink()
    c["tmp"].rmdir()
    print(f"{c['monte']}  {r.d:.1f} s de vidéo, {len(r.sons)} bruitages, monté en {time.time() - t0:.0f} s")


def muets(r):
    """Les mots qu'il dit et que personne ne voit : ni dans un sous-titre, ni dans le dessin à l'écran."""
    if not r.leg:
        return
    vus = [(nu(m[0]), m[2]) for p in r.leg.pages for m in p["mots"]]
    trous = []
    for b in r.blocs:
        s = b["scene"]
        texte = {nu(m) for m in re.split(r"[^\w'’%-]+", s["arg"])} if s else set()
        for p in b["parts"]:
            for g in p:
                for m, t in zip(g["mots"], g["t"]):
                    x = nu(m)
                    if not x or x in texte or any(x == y and abs(z - t[1]) < .02 for y, z in vus):
                        continue
                    if trous and t[0] - trous[-1][1] < .8:
                        trous[-1][1] = t[1]
                        trous[-1][2].append(m)
                    else:
                        trous.append([t[0], t[1], [m]])
    for a, z, l in trous:
        if len(l) > 1:
            print(f"Sans sous-titre : {a:.1f} à {z:.1f} s « {' '.join(l)} »")


def refaire(v, *t):
    """Refait 1 ou plusieurs passages (a b a b …, en secondes) d'un reel déjà monté. Le reste est recollé tel quel, sans être réencodé."""
    cv2.setNumThreads(1)
    t0, c = time.time(), chemins(v)
    r, m = Reel(v), str(c["monte"])
    N = round(r.d * FPS)
    q = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-skip_frame", "nokey", "-show_entries", "frame=pts_time", "-of", "csv=p=0", m], capture_output=True, text=True, check=True).stdout.split()
    cles = [round(float(x.strip(",")) * FPS) for x in q] + [N]
    # On ne peut recoller que sur une image clé : chaque passage s'élargit jusqu'à la sienne, et ceux qui se touchent n'en font qu'un.
    zones = []
    for a, b in sorted(zip(t[::2], t[1::2])):
        de, fin = max(x for x in cles if x <= a * FPS), min([x for x in cles if x >= b * FPS] or [N])
        if zones and de <= zones[-1][1]:
            zones[-1][1] = max(fin, zones[-1][1])
        else:
            zones.append([de, fin])
    c["tmp"].mkdir(exist_ok=True)
    k = os.cpu_count() or 4
    bouts = []  # des bouts de même longueur, pour occuper tous les cœurs jusqu'à la fin
    pas_ = max(150, sum(f - d for d, f in zones) // (k * 2))
    for z, (de, fin) in enumerate(zones):
        n = max(1, round((fin - de) / pas_))
        bouts += [(z, de + (fin - de) * i // n, de + (fin - de) * (i + 1) // n) for i in range(n)]
    with ProcessPoolExecutor(k) as e:
        neufs = list(e.map(morceau, [(v, i, a, b - a) for i, (_, a, b) in enumerate(bouts)]))
    bornes = sorted({x for z in zones for x in z if 0 < x < N})
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", m, "-map", "0:v", "-c", "copy", "-f", "segment", "-segment_times", ",".join(f"{(x - .5) / FPS:.4f}" for x in bornes), "-reset_timestamps", "1", str(c["tmp"] / "g%d.mp4")], check=True)
    suite = []
    for i, a in enumerate([0] + bornes):
        z = next((z for z, (de, _) in enumerate(zones) if de == a), None)
        suite += [str(c["tmp"] / f"g{i}.mp4")] if z is None else [x for x, y in zip(neufs, bouts) if y[0] == z]
    (c["tmp"] / "l.txt").write_text("".join(f"file '{pathlib.Path(x).resolve()}'\n" for x in suite))
    img, neuf = c["tmp"] / "image.mp4", c["monte"].with_suffix(".neuf.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(c["tmp"] / "l.txt"), "-i", str(v), "-map", "0:v", "-map", "1:a", "-c", "copy", str(img)], check=True)
    import bande_son
    bande_son.poser(str(v), r.sons, r.mots, r.regl, str(neuf), str(img))
    n = int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=nb_frames", "-of", "csv=p=0", str(neuf)], capture_output=True, text=True).stdout.strip().strip(","))
    assert abs(n - N) <= 1, f"{n} images au lieu de {N}"
    neuf.replace(c["monte"])
    for x in c["tmp"].iterdir():
        x.unlink()
    c["tmp"].rmdir()
    print(f"{c['monte']}  refait {', '.join(f'{a / FPS:.1f} à {b / FPS:.1f} s' for a, b in zones)} en {time.time() - t0:.0f} s")


def rythme(r):
    """Les références changent d'image toutes les 1 à 2 secondes et jamais 2 fois de suite de mise en page. Ce qui s'en écarte s'affiche avant le rendu."""
    fait, t = [], 0.
    for s in r.scenes:
        if s["a"] - t > 3:
            fait.append(f"  {t:.1f} à {s['a']:.1f} s : {s['a'] - t:.1f} s sans rien de neuf")
        t = max(t, s["z"])
        n = len([x for x in s["sons"] if s["a"] - .1 <= x[0]]) or 1
        if (s["z"] - s["a"]) / n > 3.2:
            fait.append(f"  {s['a']:.1f} à {s['z']:.1f} s : @{s['nom']} reste {s['z'] - s['a']:.1f} s pour {n} temps forts")
    if r.d - t > 3:
        fait.append(f"  {t:.1f} à {r.d:.1f} s : la fin est nue")
    for a, b in zip(r.scenes, r.scenes[1:]):
        if a["nom"] == b["nom"] and a.get("quoi") == b.get("quoi"):
            fait.append(f"  {b['a']:.1f} s : 2 @{a['nom']} de suite")
    if r.regl["univers"]:
        fait += marque_tenue(r)
    print("Rythme : " + ("rien à redire" if not fait else f"{len(fait)} creux\n" + "\n".join(fait)))


def marque_tenue(r):
    """Ce qui fait la marque (marque.py) : l'univers tient tout le reel, 1 seule chose en relief à la fois, et des moments à nu entre 2 temps forts (23 % du temps chez les références, mesuré le 31/12/2026)."""
    n, fait = r.regl["univers"], []
    fmt = UNIVERS[n]["format"]
    fois = [s for s in r.scenes if s["nom"] == fmt]
    tab = [s for s in r.scenes if s["nom"] == "tableau"]
    ecrits = [s for s in r.scenes if s["nom"] not in ("tableau", "broll", "ia")]
    if len(ecrits) > max(2, len(tab)):
        fait.append(f"  {len(ecrits)} scènes avec du texte pour {len(tab)} tableaux : les mots sont déjà dans les sous-titres, remplace par @tableau")
    if not tab and len(fois) < max(2, r.d / 30):
        fait.append(f"  univers {n} : @{fmt} n'est là que {len(fois)} fois, il doit porter le reel (1 fois toutes les 30 s au moins)")
    autres = {u["format"] for k, u in UNIVERS.items() if k != n} - {"relief"}
    fait += [f"  {s['a']:.1f} s : @{s['nom']} vient d'un autre univers" for s in r.scenes if s["nom"] in autres]
    a = 0.
    for s, suite in zip(r.scenes, r.scenes[1:] + [None]):
        b = suite["a"] if suite else r.d
        if b - s["z"] >= .9:
            a = b
        elif b - a > 20 and suite:
            fait.append(f"  {a:.1f} à {b:.1f} s : pas 1 seconde à nu, laisse-le parler")
            a = b
    nu_ = max(0., 1 - sum(s["z"] - s["a"] for s in r.scenes) / r.d)
    # Un grand changement : la page descend ou repart, le mur prend tout l'écran, une page s'arrache.
    g = sum(2 - (s["a"] < .3) - bool(s.get("avant")) + (max(0, s["arg"].count("|")) if s["nom"] in ("carnet", "loupe") else len(s.get("quoi", "").split()) - 1 if s.get("quoi") else 0) for s in r.scenes if s.get("coupe2") or s.get("plein")) * 10 / r.d
    print(f"Marque : univers {n} ({UNIVERS[n]['pour']}), à nu {nu_ * 100:.0f} % du temps (vise 20 à 35), {g:.1f} grands changements par 10 s (vise 1,5 à 2,5)".replace(".", ","))
    if g < 1.2:
        fait.append(f"  {g:.1f} grands changements par 10 s : remplace une carte par @paroi, @duplex{", @" + fmt if fmt in ("carnet", "ticket", "loupe") else ""}")
    # Les 2 derniers reels du dossier dans le même univers : on change.
    l = sorted((p for p in pathlib.Path(r.v).resolve().parent.glob("*.fiche.txt") if not p.name.startswith(pathlib.Path(r.v).stem)), key=lambda p: -p.stat().st_mtime)[:2]
    if len(l) == 2 and all(re.search(rf"^univers ?: *{n}\b", p.read_text(), re.M) for p in l):
        fait.append(f"  univers {n} : déjà celui des 2 derniers reels, prends-en un autre si le sujet le permet")
    return fait


def son(v):
    """Refait seulement la bande son d'un reel déjà monté."""
    import bande_son
    c, r = chemins(v), Reel(v)
    neuf = c["monte"].with_suffix(".neuf.mp4")
    bande_son.poser(str(v), r.sons, r.mots, r.regl, str(neuf), str(c["monte"]))
    neuf.replace(c["monte"])


def une(arg):
    v, t = arg
    cv2.setNumThreads(1)
    global _R
    if "_R" not in globals() or _R[0] != v:
        _R = (v, Reel(v), Detoure(1))
    _, r, d = _R
    d.e = [np.zeros((1, 1, 1, 1), np.float32)] * 4
    im = next(lire_images(v, t, 1))
    d(im)
    return cv2.resize(r.image(im, d(im), t)[..., :3], (270, 480), interpolation=cv2.INTER_AREA)


def planche(v, ts=None):
    cv2.setNumThreads(1)
    t0, r = time.time(), Reel(v)
    if not ts:
        # La fin de chaque bloc ou scène, là où tout est écrit.
        z = sorted({round(b["z"] - .22, 2) for b in r.blocs if b["z"] < r.d} | {round(r.d - .3, 2)})
        ts = [z[round(i * (len(z) - 1) / 23)] for i in range(24)] if len(z) > 24 else z
    ts = [min(t, r.d - .15) for t in ts]
    with ProcessPoolExecutor(4) as e:
        l = list(e.map(une, [(v, t) for t in ts], chunksize=max(1, len(ts) // 4)))
    l += [np.zeros_like(l[0])] * (-len(l) % 8)
    for im, t in zip(l, ts):
        cv2.putText(im, f"{t:.1f}", (6, 472), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(str(chemins(v)["planche"]), np.vstack([np.hstack(l[i:i + 8]) for i in range(0, len(l), 8)]))
    for x in r.corriges:
        print("À relire :", x)
    for x in r.oublis:
        print("Pas écrit :", x)
    muets(r)
    if r.epure:
        rythme(r)
    print(chemins(v)["planche"], f"{time.time() - t0:.0f} s")


def clip(nom, source, consigne=""):
    """Range un clip fait par IA : 1080 × 1920 au plus, 30 images par seconde, sans son. La consigne est notée dans ia/index.json."""
    from scenes_studio import BIBLIO
    BIBLIO.mkdir(parents=True, exist_ok=True)
    brut, fini = BIBLIO / f"{nom}.brut", BIBLIO / f"{nom}.mp4"
    if source.startswith("https://"):
        subprocess.run(["curl", "-fsSL", "--max-time", "120", "-o", str(brut), source], check=True)
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(brut if brut.exists() else source), "-an", "-vf", "fps=30,scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", "-c:v", "libx264", "-crf", "17", "-g", "15", "-pix_fmt", "yuv420p", str(fini)])
    brut.unlink(missing_ok=True)
    if r.returncode:
        raise SystemExit(f"Clip illisible : {source}")
    p = pathlib.Path(__file__).resolve().parents[1] / "ia/index.json"
    p.parent.mkdir(exist_ok=True)
    d = json.loads(p.read_text()) if p.exists() else {}
    d[nom] = {"consigne": consigne or d.get(nom, {}).get("consigne", ""), "duree": round(duree(str(fini)), 1)}
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n")
    print(fini, d[nom])


def broll(nom, source, de=None, a=None):
    """Range une vraie image filmée par Emmanuel : 30 images par seconde, sans son, couleurs du téléphone conservées."""
    from scenes_studio import BROLLS
    BROLLS.mkdir(parents=True, exist_ok=True)
    fini = BROLLS / f"{nom}.mp4"
    # Un téléphone filme en HDR : sans conversion, l'image sort grise et terne.
    hdr = "smpte2084" in (q := subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_transfer", "-of", "csv=p=0", source], capture_output=True, text=True).stdout) or "arib-std-b67" in q
    couleur = "zscale=t=linear:npl=220,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p," if hdr else ""
    bout = ["-ss", de] if de else []
    bout += ["-t", str(float(a) - float(de or 0))] if a else []
    subprocess.run(["ffmpeg", "-v", "error", "-y", *bout, "-i", source, "-an", "-vf", f"{couleur}fps=30,scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", "-c:v", "libx264", "-crf", "17", "-g", "15", "-pix_fmt", "yuv420p", str(fini)], check=True)
    print(fini, f"{duree(str(fini)):.1f} s")


def entendre(l):
    import transcrire
    for i, v in enumerate(l):
        if v.endswith(".txt"):
            continue
        c, script = chemins(v), l[i + 1] if i + 1 < len(l) and l[i + 1].endswith(".txt") else None
        m = transcrire.entendre(v)
        fr = [x for x in transcrire.francais(v).split() if F.nu(x)]
        # L'oreille des instants décroche parfois sur un long passage : on la fait réécouter par morceaux plus courts et on garde la meilleure.
        accord = lambda x: difflib.SequenceMatcher(None, [F.nu(q) for q in fr], [F.nu(q["texte"]) for q in x], autojunk=False).ratio()
        for bloc in (20, 12, 7):
            if not fr or accord(m) > .88:
                break
            m = max(m, transcrire.entendre(v, bloc), key=accord)
        if fr:
            m = [{"texte": x, "debut": round(a, 2), "fin": round(b, 2)} for x, (a, b) in zip(fr, F.caler(fr, m)[0])]
        if script:
            m = transcrire.corriger(m, pathlib.Path(script).read_text())
        c["mots"].write_text(json.dumps(m, ensure_ascii=False))
        if not c["fiche"].exists():
            c["fiche"].write_text(F.brouillon(m))
        visage(v)
        print(f"--- {c['fiche']} ({duree(v):.0f} s, {len(m)} mots)")
        print(" ".join(f"[{x['debut']:.0f}s] {x['texte']}" if k % 12 == 0 else x["texte"] for k, x in enumerate(m)))


if __name__ == "__main__":
    quoi, l = (sys.argv + ["", ""])[1], sys.argv[2:]
    if quoi == "entendre" and l:
        entendre(l)
    elif quoi == "depart" and l:
        print(json.dumps(depart(l[0])))
    elif quoi == "blancs" and l:
        print(json.dumps(balance(l[0])))
    elif quoi == "planche" and l:
        planche(l[0], [float(x) for x in l[1:]])
    elif quoi == "clip" and len(l) > 1:
        clip(*l[:3])
    elif quoi == "broll" and len(l) > 1:
        broll(*l[:4])
    elif quoi == "son" and l:
        for v in l:
            son(v)
    elif quoi == "refaire" and len(l) > 2 and len(l) % 2:
        refaire(l[0], *map(float, l[1:]))
    elif quoi == "rendre" and l:
        rates = 0
        for v in l:
            try:
                rendre(v)
            except (Exception, SystemExit) as x:
                rates += 1
                print("RATÉ", v, x)
        sys.exit(rates > 0)
    else:
        print(__doc__)
