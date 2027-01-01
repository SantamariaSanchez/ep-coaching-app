"""La bande son d'un reel : sa voix telle quelle, une musique dessous, de vrais bruitages sur les gestes de l'image.

Appelée par serie/monter.py (`rendre`, ou `son` pour refaire le son seul).

Ce que la musique fait (détail et sources dans STYLE.md) :
- elle reste 19 dB sous la voix, mesurée sur ce qu'un téléphone sait rendre, remonte dans les silences, et s'écarte dans la zone où l'on comprend les mots (2 à 4 kHz) ;
- `silence` : elle se coupe juste avant la phrase forte, puis repart sur un 1er temps à la phrase suivante ;
- `etouffe` / `ouvre` : derrière une porte pendant le problème, grande ouverte à la solution.
La voix n'est jamais touchée : si ça sature, c'est la musique qui baisse.
"""
import json
import pathlib
import subprocess
import sys

import numpy as np

ICI = pathlib.Path(__file__).resolve().parent
KIT = pathlib.Path.home() / ".cache/ep-montage/sons"
SR = 48000
# nom : (fichiers du kit Wyzowl CC0, écart en dB). Plusieurs fichiers : on change à chaque fois, 2 fois le même son s'entend.
SONS = {
    "clic": (["click-tap-medium", "click-rocker-soft", "click-tap-soft"], 0),
    "volet": (["swish-soft", "foley-card-slide", "swish-medium"], -2),
    "touche": (["click-snap-soft", "click-latch-medium", "click-snap-medium"], 1),
    "pose": (["foley-card-touch", "impact-light-soft", "foley-paper-touch"], 0),
    "choc": (["impact-medium-soft", "impact-deep-soft"], -2),
    "punaise": (["impact-light-firm", "impact-light-soft"], 2),
    "souffle": (["whoosh-medium-soft", "whoosh-fast-soft", "swish-soft"], -1),
    "papier": (["foley-paper-slide", "props-page-turn"], 1),
    "casse": (["notification-failure-thud", "impact-heavy-soft"], -1),
    "tinte": (["tone-ding-low", "tone-ding-mid"], -4),
    "bouton": (["mechanical-switch-light", "click-toggle-on-medium"], 2),
    "bascule": (["mechanical-switch-heavy", "mechanical-switch-light"], 2),
    "imprime": (["foley-paper-slide", "foley-card-slide", "foley-paper-touch"], 2),
    "mine": (["writing-pencil-draw", "writing-pen-draw", "writing-pencil-write"], 1),
    "remplit": (["data-countup-medium", "data-countup-short"], -2),
    "glisse": (["foley-plastic-slide", "foley-glass-slide"], 2),
    "verre": (["foley-glass-touch", "foley-plastic-slide"], -3),
    "clavier": (["keyboard-typing-quick-short"], 0),
    "envoi": (["whoosh-fast-soft", "swish-soft"], 0),
    "photo": (["mechanical-shutter-light", "mechanical-shutter-heavy"], 1),
    "vibre": (["phone-vibrate-table"], 0),
    "monte": (["riser-1s-soft", "riser-2s-soft"], -3),
    "inverse": (["reverse-whoosh-medium-soft", "reverse-whoosh-short-soft"], -2),
    "pop": (["pop-small-in", "pop-medium-in", "pop-small-bubble"], -2),
    "etincelle": (["shimmer-short-sparkle", "shimmer-short-soft"], -4),
    "monnaie": (["money-coin-drop", "money-coin-stack"], -3),
    "tic": (["data-tick", "writing-marker-tick"], 0),
    "feutre": (["writing-marker-underline", "writing-marker-draw"], 2),
    "tension": (["riser-1s-soft"], -4),  # monte 1 s et s'arrête pile sur la rupture plein écran
    "craie": (["writing-chalk-draw", "writing-chalk-write"], 1),
}


def toc(k):
    """Le son de la marque : une lettre qui sort du mur. Un coup de bois sourd, le plâtre qui frotte, rien d'aigu. Fabriqué ici, il n'est à personne d'autre (31/12/2026). 3 hauteurs très proches, pour ne jamais entendre 2 fois le même."""
    t = np.arange(int(.42 * SR)) / SR
    h = (1., 1.06, .95)[k % 3]
    corps = np.sin(2 * np.pi * (78 * h * t + 34 / 38 * (1 - np.exp(-38 * t)))) * np.exp(-t * 17)
    bois = sum(a * np.sin(2 * np.pi * f * h * t + i) * np.exp(-t * d) for i, (f, a, d) in enumerate(((238, .45, 42), (431, .62, 55), (702, .5, 70), (1180, .26, 95))))
    r = np.random.default_rng(5 + k % 3).standard_normal(len(t))
    f = np.fft.rfftfreq(len(t), 1 / SR)
    frotte = np.fft.irfft(np.fft.rfft(r) * np.exp(-((500 / np.maximum(f, 1)) ** 4)) * np.exp(-((f / 2600) ** 2)), len(t))
    frotte = frotte / np.abs(frotte).max() * (.16 * np.exp(-t * 26) + .05 * np.exp(-((t - .11) / .05) ** 2))
    x = corps * .5 + bois + frotte * 1.4  # un téléphone ne rend rien sous 300 Hz : c'est le bois qu'on y entend
    x *= np.minimum(1, t / .0015) * np.minimum(1, (t[-1] - t) / .03)
    # Rangé à la force d'un « choc » du kit : -15 dB de crête pour une voix à -16 LUFS.
    x = x / np.abs(x).max() * db(-15)
    return np.stack([x, np.roll(x, 9) * .96], 1)


def lire(p, filtre=None):
    r = ["ffmpeg", "-v", "error", "-i", str(p), "-vn"] + (["-af", filtre] if filtre else []) + ["-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    return np.frombuffer(subprocess.run(r, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)


def db(x):
    return 10 ** (x / 20)


def lisser(x, monte, descend):
    """Suit une courbe de volume : baisse en `descend` secondes, remonte en `monte` secondes, au pas de 5 ms."""
    y, v = np.empty_like(x), x[0]
    for i, q in enumerate(x):
        v += (q - v) * (1 - np.exp(-.005 / (monte if q > v else descend)))
        y[i] = v
    return y


def trouver(mots, phrase):
    """L'instant où ces mots sont dits."""
    from fiche import nu
    c = [q for q in map(nu, phrase.split()) if q]
    d = [nu(m["texte"]) for m in mots]
    i = next((i for i in range(len(d)) if d[i: i + len(c)] == c), None)
    if i is None:
        raise SystemExit(f"Musique : « {phrase} » n'est pas dans ce qu'il dit.")
    return i


def musique(regl, mots, d):
    """La musique du reel, déjà calée et dosée, au niveau de référence 0 dB = la voix."""
    nom = regl.get("musique") or "clarte"
    if nom == "non":
        return None, ""
    B = json.loads((ICI / "musiques/musiques.json").read_text())
    if nom not in B:
        raise SystemExit(f"Musique inconnue : {nom}. Au choix : {', '.join(B)}, non")
    m, p = B[nom], ICI / f"musiques/{nom}.opus"
    mes, E = 240 / m["bpm"], list(m["mesures"])
    while E[-1] < np.median(E) - 5:  # la fin qui s'éteint ne sert jamais
        E.pop()
    # La place de la voix : moins de grave (un téléphone ne le rend pas), un creux là où l'on comprend les mots.
    clair = lire(p, "highpass=f=70,bass=g=-6:f=130:w=.7,equalizer=f=2600:t=q:w=.8:g=-5")
    sourd = lire(p, "highpass=f=70,bass=g=-6:f=130:w=.7,lowpass=f=520:p=2,lowpass=f=900:p=1,volume=3dB")
    n = int(d * SR)
    coupe, reprise = None, None
    if regl.get("silence"):
        i = trouver(mots, regl["silence"])
        coupe = max(mots[i - 1]["fin"] if i else 0, mots[i]["debut"] - .55)
        # Elle revient au 1er mot de la phrase d'après.
        j = next((k for k in range(i, len(mots) - 1) if mots[k]["texte"][-1:] in ".?!" or mots[k + 1]["debut"] - mots[k]["fin"] > .4), None)
        reprise = mots[j + 1]["debut"] if j is not None else None
        # Jamais plus de 3 secondes environ sans musique, même si la phrase est longue ou sans point.
        suite = next((w["debut"] for w in mots if w["debut"] >= coupe + 2.5), None)
        reprise = min((z for z in (reprise, suite) if z is not None), default=None)
    ouvre = mots[trouver(mots, regl["ouvre"])]["debut"] if regl.get("ouvre") else None
    etouffe = mots[trouver(mots, regl["etouffe"])]["debut"] if regl.get("etouffe") else None

    def bande(x, a, z, pivot):
        """Remplit de a à z, un 1er temps tombe sur pivot. On part de l'endroit le plus vivant, et on boucle de mesure en mesure."""
        avant = int(np.ceil((pivot - a) / mes))
        faut = int(np.ceil((z - a) / mes)) + 1
        k = max(range(avant, max(avant + 1, len(E) - max(0, faut - avant))), key=lambda k: np.mean(E[k - avant: k - avant + 2]) - .02 * k) if len(E) > avant else avant
        t = np.arange(int(a * SR), int(z * SR)) / SR - pivot + k * mes  # temps depuis le 1er temps du morceau
        tour = len(E) * mes
        deb = m["t0"] + np.mod(t, tour)
        i = np.minimum((deb * SR).astype(int), len(x) - 1)
        y = x[i]
        # Raccord de boucle : 30 ms fondues.
        bord = np.minimum(np.mod(t, tour), tour - np.mod(t, tour))
        return y * np.clip(bord / .015, 0, 1)[:, None]
    out = np.zeros((n, 2))
    mor = [(0, coupe or d, ouvre if ouvre and (not coupe or ouvre < coupe) else 0)]
    if reprise:
        mor.append((reprise, d, reprise))
    porte = np.ones(n // 240 + 2)
    tt = np.arange(len(porte)) * .005
    if etouffe is not None:
        porte[(tt >= etouffe) & (tt < (ouvre if ouvre and ouvre > etouffe else d))] = 0
    porte = np.interp(np.arange(n) / SR, tt, lisser(porte, .05, .18))[:, None]
    for a, z, piv in mor:
        i, j = int(a * SR), min(n, int(z * SR))
        c, s = bande(clair, a, z, piv)[: j - i], bande(sourd, a, z, piv)[: j - i]
        y = c * porte[i:j] + s * (1 - porte[i:j])
        k = min(len(y), int(.012 * SR))
        y[:k] *= np.linspace(0, 1, k)[:, None]
        k = min(len(y), int(.09 * SR if z != d else .35 * SR))
        y[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
        out[i:j] = y
    # Sous les mots, elle s'efface ; dans les silences d'au moins 0,35 s elle respire.
    v = np.full(int(d / .005) + 2, -15.)
    tt = np.arange(len(v)) * .005
    parts = []
    for w in mots:
        if parts and w["debut"] - parts[-1][1] < .35:
            parts[-1][1] = w["fin"]
        else:
            parts.append([w["debut"], w["fin"]])
    for a, z in parts:
        v[(tt >= a - .12) & (tt <= z + .05)] = -19.
    if ouvre:
        v[tt >= ouvre] += 1.5
    v = np.interp(np.arange(n) / SR, tt, lisser(v, .32, .1))
    return out * db(v - m["tel"])[:, None], f"musique {nom}, {m['bpm']} bpm" + (f", silence {coupe:.1f} à {reprise or d:.1f} s" if coupe else "")


def bruitages(l, n):
    J = {pathlib.Path(s["file"]).stem: s for s in json.loads((KIT / "sounds.json").read_text())["sounds"]}
    out, vus = np.zeros((n, 2)), {}
    for t, nom, vol in l:
        if nom == "relief":
            k = vus[nom] = vus.get(nom, -1) + 1
            x, p = toc(k), max(0, int(t * SR))
            x = x[: max(0, n - p)]
            out[p:p + len(x)] += x * db(16 - 1) * vol
            continue
        choix, ecart = SONS[nom]
        choix = [c for c in choix if c in J]
        k = vus[nom] = vus.get(nom, -1) + 1
        s = J[choix[k % len(choix)]]
        x = lire(KIT / s["file"])
        # Le point de synchro du son tombe sur le geste ; un tracé dure ce que dure le trait.
        p = int((t - (s["sync"].get("at") or 0)) * SR)
        if nom in ("mine", "craie"):
            x = x[: int(.8 * SR)].copy()
            x[-9600:] *= np.linspace(1, 0, 9600)[:, None]
        if p < 0:
            x, p = x[-p:], 0
        x = x[: max(0, n - p)]
        # Dans le kit, chaque son est déjà à sa juste force pour une voix à -16.
        out[p:p + len(x)] += x * db(16 + ecart - 1) * vol
    return out


def par_parties(parts, mots, D):
    """1 ambiance par partie : [["premiers mots", "ambiance ou non", écart en dB], ...], fondues l'une dans l'autre."""
    from fiche import nu
    n, i, l, F = int(round(D * SR)), 0, [], .9
    for ph, nom, *ec in parts:
        c = [nu(x) for x in ph.split()]
        i = next((j for j in range(i, len(mots)) if [nu(m["texte"]) for m in mots[j: j + len(c)]] == c), None)
        if i is None:
            sys.exit(f"son.json : « {ph} » introuvable, ou pas dans l'ordre")
        l.append((max(0, mots[i]["debut"] - .35) if l else 0., nom, (ec or [0])[0]))
    mus = np.zeros((n, 2))
    for (a, nom, ec), z in zip(l, [p[0] for p in l[1:]] + [D]):
        if nom == "non":
            continue
        fin = min(D, z + F)
        x, dit = musique({"musique": nom}, [{**w, "debut": w["debut"] - a, "fin": w["fin"] - a} for w in mots if a <= w["debut"] < fin], fin - a)
        p = int(a * SR)
        x = x[: n - p] * db(ec)
        q = int(F * SR)
        r = np.sin(np.linspace(0, np.pi / 2, q))[:, None]
        if a:
            x[:q] *= r
        x[-q:] *= r[::-1]
        mus[p: p + len(x)] += x
        print(f"{a:6.1f} s  {dit}")
    return mus


def poser(video, sons, mots, regl, sortie, image=None, mus=None):
    """La voix vient de video, l'image de image (ou de video)."""
    sys.path.insert(0, str(ICI / "serie"))
    voix = lire(video)
    n = len(voix)
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", video, "-vn", "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    force = float(r.split("Integrated loudness:")[1].split("I:")[1].split("LUFS")[0])
    # Une vidéo longue arrive avec sa musique déjà assemblée, 1 ambiance par partie.
    mus, dit = (mus, "musique par parties") if mus is not None else musique(regl, mots, (n + .01) / SR)  # n / SR * SR peut retomber sur n - 1
    sfx = bruitages(sons, n) * db(force)
    fond = sfx + (mus[:n] * db(force) if mus is not None else 0)
    # Place restante au-dessus de la voix, image par image de 1 ms : c'est le fond qui cède, jamais elle.
    haut = .985
    P = 48
    q = n // P
    libre = haut - np.abs(voix[: q * P]).reshape(q, -1).max(1)
    veut = np.abs(fond[: q * P]).reshape(q, -1).max(1) + 1e-9
    g = np.minimum(1, np.maximum(libre, 0) / veut)
    g = np.minimum.reduce([np.roll(g, i) for i in range(-6, 7)])
    g = np.convolve(np.pad(g, 6, "edge"), np.hanning(15)[1:-1] / np.hanning(15).sum(), "valid")
    fond *= np.interp(np.arange(n), np.arange(q) * P + P / 2, g)[:, None]
    mix = np.clip(voix + fond, -haut, haut)
    # Tout descend ensemble quand sa voix arrive trop fort : -13 LUFS au plus, et 1 dB de marge. Le timbre et l'équilibre ne bougent pas.
    # Le sommet se lit sans les 5 ms les plus fortes de la vidéo : 17 points isolés, inaudibles, baissaient tout le reel de 3,5 dB (31/12/2026).
    sommet = np.partition(np.abs(mix).max(1), -240)[-240]
    mix = np.clip(mix * min(db(min(0, -13 - force)), .89 / max(.89, sommet)), -.89, .89)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-", "-i", image or video, "-map", "1:v", "-map", "0:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", sortie], input=mix.astype(np.float32).tobytes(), check=True)
    e = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
    print(f"voix {force:.1f} LUFS, {dit or 'sans musique'}" + (f" ({e(mus[:n]) + force:.1f} dB en moyenne)" if mus is not None else "") + f", {len(sons)} bruitages, fond baissé au plus de {-20 * np.log10(g.min() + 1e-9):.1f} dB")

