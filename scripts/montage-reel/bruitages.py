"""Pose quelques bruitages discrets sous la voix. Tous fabriqués ici : aucun droit à payer.

    python bruitages.py video.mp4 bruitages.json sortie.mp4

bruitages.json : [[seconde, "nom", volume], ...], volume 1 = réglage normal (environ 14 dB sous la voix).
Noms : clic, volet, touche, pose, choc, punaise, souffle, papier, casse, tinte, bouton.
La voix n'est ni retraitée ni montée ou baissée, l'image est recopiée telle quelle.
"""
import json
import subprocess
import sys

import numpy as np

SR = 48000
hasard = np.random.default_rng(7)


def temps(d):
    return np.arange(int(d * SR)) / SR


def bruit(d, bas, haut):
    """Souffle entre deux fréquences, bords fondus."""
    n = int(d * SR)
    f = np.fft.rfftfreq(n, 1 / SR)
    s = np.fft.rfft(hasard.standard_normal(n)) * np.exp(-((bas / np.maximum(f, 1)) ** 4)) * np.exp(-((f / haut) ** 4))
    x = np.fft.irfft(s, n)
    return x / (np.abs(x).max() + 1e-9)


def ton(d, f, chute, glisse=0.0):
    t = temps(d)
    return np.sin(2 * np.pi * (f * t + glisse * np.exp(-t * 40) / 40)) * np.exp(-t * chute)


def bat(d, chute, bas, haut):
    return bruit(d, bas, haut) * np.exp(-temps(d) * chute)


def souffle(d=0.42, bas=250, haut=2600):
    t = temps(d) / d
    return bruit(d, bas, haut) * np.sin(np.pi * t ** 0.75) ** 2.2


def casse():
    x = np.zeros(int(0.6 * SR))
    for i in range(16):
        e = bat(0.07, 90, 900, 6500) * hasard.uniform(0.25, 1) * np.exp(-i * 0.13)
        p = int((0.42 * (i / 16) ** 1.5) * SR)
        x[p:p + len(e)] += e
    x[: int(0.25 * SR)] += 0.8 * ton(0.25, 95, 18, -90)
    return x


SONS = {
    "clic": lambda: bat(0.03, 220, 1500, 6000),
    "volet": lambda: bat(0.03, 200, 900, 3800) * 0.8 + 0.3 * ton(0.03, 420, 160),
    "touche": lambda: 0.7 * bat(0.09, 85, 700, 4200) + 0.6 * ton(0.09, 190, 55),
    "pose": lambda: 0.8 * ton(0.16, 130, 32, -60) + 0.25 * bat(0.16, 60, 200, 1800),
    "choc": lambda: 1.0 * ton(0.4, 62, 13, -110) + 0.35 * bat(0.4, 38, 120, 1400),
    "punaise": lambda: 0.8 * ton(0.16, 210, 38, -90) + 0.5 * bat(0.16, 90, 800, 4000),
    "souffle": souffle,
    "papier": lambda: souffle(0.3, 1400, 7000),
    "casse": casse,
    "tinte": lambda: 0.6 * ton(0.5, 2350, 11) + 0.35 * ton(0.5, 3710, 16) + 0.2 * ton(0.5, 5230, 24),
    "bouton": lambda: 0.7 * bat(0.35, 95, 600, 3500) + 0.9 * ton(0.35, 80, 13, -70),
}


def main(video, liste, sortie):
    brut = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    voix = np.frombuffer(brut, np.float32).reshape(-1, 2).astype(np.float64)
    mono = voix.mean(1)
    blocs = np.sqrt((mono[: len(mono) // 2400 * 2400].reshape(-1, 2400) ** 2).mean(1))
    parle = np.sqrt((blocs[blocs > np.percentile(blocs, 40)] ** 2).mean())
    fond = np.zeros(len(voix))
    for t, nom, vol in json.load(open(liste)):
        s = SONS[nom]()
        k = min(48, len(s) // 4)
        s[:k] *= np.linspace(0, 1, k)
        s[-k:] *= np.linspace(1, 0, k)
        # Un souffle arrive à son sommet à l'instant demandé, un choc commence dessus.
        p = max(0, int(t * SR) - (len(s) // 2 if nom in ("souffle", "papier") else 0))
        s = s / np.sqrt((s[: int(0.12 * SR)] ** 2).mean() if nom not in ("souffle", "papier") else (s ** 2).mean()) * parle * 0.2 * vol
        s = s[: max(0, len(fond) - p)]
        fond[p:p + len(s)] += s
    mix = voix + fond[:, None]
    pic = np.abs(mix).max()
    print(f"voix {20 * np.log10(parle):.1f} dB, bruitages {20 * np.log10(np.sqrt((fond[fond != 0] ** 2).mean())):.1f} dB, crête {20 * np.log10(pic):.1f} dB (voix seule {20 * np.log10(np.abs(voix).max()):.1f})")
    # Sécurité contre la saturation : ne joue que si une crête dépasse.
    haut = max(0.97, np.abs(voix).max())
    mix = np.clip(mix, -haut, haut)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-", "-i", video, "-map", "1:v", "-map", "0:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", sortie], input=mix.astype(np.float32).tobytes(), check=True)


if __name__ == "__main__":
    main(*sys.argv[1:4])
